/* Tessera GIF encoder — median-cut quantizer + LZW, no dependencies.
   T.encodeGIF(frames, {width, height, loop}) where frames = [{data: ImageData, delay: ms}] -> Uint8Array */
(() => {
function medianCut(pixels, maxColors) {
  // pixels: array of [r,g,b] samples
  let boxes = [pixels];
  while (boxes.length < maxColors) {
    let bi = -1, bestRange = -1, ch = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      for (let c = 0; c < 3; c++) { let mn = 255, mx = 0; for (const p of b) { if (p[c] < mn) mn = p[c]; if (p[c] > mx) mx = p[c]; } if (mx - mn > bestRange) { bestRange = mx - mn; bi = i; ch = c; } }
    });
    if (bi < 0 || bestRange <= 0) break;
    const b = boxes[bi]; b.sort((x, y) => x[ch] - y[ch]); const mid = b.length >> 1;
    boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
  }
  return boxes.map(b => { let r = 0, g = 0, bl = 0; for (const p of b) { r += p[0]; g += p[1]; bl += p[2]; } const n = b.length || 1; return [Math.round(r / n), Math.round(g / n), Math.round(bl / n)]; });
}
function quantize(img, transparent) {
  const d = img.data, n = d.length / 4, step = Math.max(1, Math.floor(n / 12000)), samples = [];
  for (let i = 0; i < n; i += step) { const o = i * 4; if (d[o + 3] >= 128) samples.push([d[o], d[o + 1], d[o + 2]]); }
  const max = transparent ? 255 : 256;
  let pal = samples.length ? medianCut(samples, max) : [[0, 0, 0]];
  const cache = new Map(), idx = new Uint8Array(n);
  const tIndex = transparent ? pal.length : -1;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (transparent && d[o + 3] < 128) { idx[i] = tIndex; continue; }
    const key = (d[o] >> 2) << 12 | (d[o + 1] >> 2) << 6 | (d[o + 2] >> 2);
    let v = cache.get(key);
    if (v === undefined) { let best = 0, bd = 1e9; for (let j = 0; j < pal.length; j++) { const p = pal[j], dr = p[0] - d[o], dg = p[1] - d[o + 1], db = p[2] - d[o + 2], dist = dr * dr * 2 + dg * dg * 4 + db * db * 3; if (dist < bd) { bd = dist; best = j; } } v = best; cache.set(key, v); }
    idx[i] = v;
  }
  if (transparent) pal.push([0, 0, 0]);
  let bits = 1; while ((1 << bits) < pal.length) bits++;
  while (pal.length < (1 << bits)) pal.push([0, 0, 0]);
  return { pal, idx, bits, tIndex };
}
function lzw(idx, minCode, out) {
  out.push(minCode);
  const clear = 1 << minCode, eoi = clear + 1;
  let codeSize = minCode + 1, next = eoi + 1, dict = new Map();
  let buf = 0, nb = 0; const block = [];
  const emit = code => { buf |= code << nb; nb += codeSize; while (nb >= 8) { block.push(buf & 255); buf >>= 8; nb -= 8; if (block.length === 255) { out.push(255, ...block); block.length = 0; } } };
  emit(clear);
  let prefix = idx[0];
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], key = prefix * 4096 + k, v = dict.get(key);
    if (v !== undefined) { prefix = v; continue; }
    emit(prefix);
    if (next < 4096) { dict.set(key, next++); if (next > (1 << codeSize) && codeSize < 12) codeSize++; }
    else { emit(clear); dict = new Map(); codeSize = minCode + 1; next = eoi + 1; }
    prefix = k;
  }
  emit(prefix); emit(eoi);
  if (nb > 0) block.push(buf & 255);
  if (block.length) out.push(block.length, ...block);
  out.push(0);
}
T.encodeGIF = (frames, { width, height, loop = 0, transparent = true }) => {
  const out = [];
  const str = s => { for (const ch of s) out.push(ch.charCodeAt(0)); };
  const u16 = v => out.push(v & 255, (v >> 8) & 255);
  str('GIF89a'); u16(width); u16(height); out.push(0x70, 0, 0); // no global color table
  out.push(0x21, 0xff, 11); str('NETSCAPE2.0'); out.push(3, 1); u16(loop); out.push(0);
  for (const f of frames) {
    const q = quantize(f.data, transparent);
    out.push(0x21, 0xf9, 4, (q.tIndex >= 0 ? 1 : 0) | (2 << 2)); u16(Math.round((f.delay || 100) / 10)); out.push(q.tIndex >= 0 ? q.tIndex : 0, 0);
    out.push(0x2c); u16(0); u16(0); u16(width); u16(height); out.push(0x80 | (q.bits - 1));
    for (const p of q.pal) out.push(p[0], p[1], p[2]);
    lzw(q.idx, Math.max(2, q.bits), out);
  }
  out.push(0x3b);
  return new Uint8Array(out);
};
})();

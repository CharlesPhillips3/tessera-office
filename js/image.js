/* Tessera Image Studio — layered graphics editor, filters, thumbnails, GIF maker */
(() => {
const I = T.icons;
const TOOLS = [
  ['move', 'Move (V)', 'v', '<path d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3"/>'],
  ['select', 'Select area (M)', 'm', '<rect x="4" y="4" width="16" height="16" stroke-dasharray="3 3"/>'],
  ['crop', 'Crop (C)', 'c', '<path d="M6 2v16h16M2 6h16v16"/>'],
  ['brush', 'Brush (B)', 'b', '<path d="M18 3l3 3-9 9-3-3zM9 12c-3 0-5 2-5 5 0 2-1 3-2 4 4 0 9-1 9-5"/>'],
  ['eraser', 'Eraser (E)', 'e', '<path d="M16 3l5 5-11 11H5l-3-3zM9 9l6 6M10 19h11"/>'],
  ['fill', 'Paint bucket (G)', 'g', '<path d="M5 11l7-7 8 8-7 7zM12 4L3 13M20 14s2 3 2 4a2 2 0 0 1-4 0c0-1 2-4 2-4"/>'],
  ['magic', 'Magic eraser (W) — remove a colour area', 'w', '<path d="M4 20L15 9M14 4v2M18 6l-1 1M20 10h-2M10 4l1 1M18 14l-1-1"/>'],
  ['gradient', 'Gradient (D)', 'd', '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 21L21 3"/>'],
  ['line', 'Line / arrow (L)', 'l', '<path d="M4 20L20 4M20 4h-6M20 4v6"/>'],
  ['rect', 'Rectangle (R)', 'r', '<rect x="3" y="6" width="18" height="12" rx="1"/>'],
  ['ellipse', 'Ellipse (O)', 'o', '<ellipse cx="12" cy="12" rx="9" ry="6"/>'],
  ['text', 'Text (T)', 't', '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'],
  ['picker', 'Colour picker (I)', 'i', '<path d="M19 3l2 2-4 4 1 1-2 2-1-1-8 8H4v-3l8-8-1-1 2-2 1 1z"/>'],
  ['hand', 'Hand / pan (H or hold Space)', 'h', '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5a1.5 1.5 0 0 1 3 0v8M8 13l-1.5-2a1.6 1.6 0 0 0-2.6 1.8L8 20h9l1-4v-3"/>']
];
const BLENDS = ['source-over', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity'];
const BLEND_NAMES = { 'source-over': 'Normal' };
const PRESETS = [
  ['YouTube thumbnail', 1280, 720], ['Open Graph / link preview', 1200, 630], ['Instagram post', 1080, 1080], ['Instagram / TikTok story', 1080, 1920], ['X (Twitter) post', 1600, 900], ['LinkedIn post', 1200, 627], ['Facebook cover', 1640, 624],
  ['Slide 16:9', 1920, 1080], ['Web hero banner', 1920, 800], ['Blog header', 1600, 840], ['App icon', 1024, 1024], ['Favicon 512', 512, 512], ['Favicon 192', 192, 192], ['Apple touch icon', 180, 180], ['Favicon 48', 48, 48], ['Favicon 32', 32, 32], ['Favicon 16', 16, 16], ['Business card', 1050, 600], ['Letter page (150 dpi)', 1275, 1650]
];
let D, layers = [], active = 0, tool = 'brush', host, view, cvs, ctx, zoom = 1, panX = 0, panY = 0, prim = '#1b1e24', sec = '#ffffff';
let opt = { size: 12, opacity: 1, hard: true, tol: 32, shape: 'stroke', arrow: false, font: 'Figtree' };
let sel = null, cropR = null, temp = null, drag = null, hist = [], fut = [], spaceDown = false, raf = 0, anim = null, preview = null;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const cloneC = c => { const n = mk(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n; };
const L = () => layers[active];
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read that image')); i.src = src; });

const app = {
  id: 'image', name: 'Image Studio', noun: 'image', color: '#d6336c',
  imports: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif'],
  blank: () => ({ w: 1280, h: 720, layers: [{ id: T.uid(), name: 'Background', visible: true, opacity: 1, blend: 'source-over', x: 0, y: 0, fill: '#ffffff' }], frames: {} }),
  exports: [
    { label: 'PNG image', ext: 'png', fn: () => blob('image/png') },
    { label: 'JPEG photo', ext: 'jpg', fn: () => blob('image/jpeg', .92) },
    { label: 'WebP image', ext: 'webp', fn: () => blob('image/webp', .9) },
    { label: 'Animated GIF', ext: 'gif', fn: () => makeGIF() },
    { label: 'Thumbnails (.zip)', ext: 'zip', fn: () => thumbDialog() }
  ],
  getData() {
    return { w: D.w, h: D.h, frames: D.frames || {}, layers: layers.map(l => { const o = { id: l.id, name: l.name, visible: l.visible, opacity: l.opacity, blend: l.blend, x: l.x, y: l.y, delay: l.delay }; if (l.text) o.text = l.text; if (l.dirty || !l.src) { l.src = l.c.toDataURL('image/png'); l.dirty = false; } o.src = l.src; return o; }) };
  },
  async importFile(f) {
    const url = await T.readURL(f); const img = await loadImg(url);
    let w = img.naturalWidth || 800, h = img.naturalHeight || 600; if (f.type === 'image/svg+xml' && w < 50) { w = 1024; h = 1024; }
    return { w, h, frames: {}, layers: [{ id: T.uid(), name: f.name.replace(/\.[^.]+$/, ''), visible: true, opacity: 1, blend: 'source-over', x: 0, y: 0, src: url, natural: true }] };
  },
  async mount(h, d) {
    host = h; D = d && d.layers ? d : app.blank(); hist = []; fut = []; sel = null; cropR = null; active = 0; anim = null;
    host.innerHTML = `<div class="is"><div class="is-tools" id="isTools">${TOOLS.map(([k, n]) => `<button type="button" data-t="${k}" title="${n}" aria-label="${n}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${TOOLS.find(t => t[0] === k)[3]}</svg></button>`).join('')}<div class="is-sw"><input type="color" id="isPrim" value="${prim}" title="Main colour"><input type="color" id="isSec" value="${sec}" title="Second colour"><button type="button" id="isSwap" title="Swap colours (X)">⇄</button></div></div>
      <div class="is-main"><div class="is-opts" id="isOpts"></div><div class="is-view" id="isView"><canvas id="isCanvas"></canvas><div class="is-txt" id="isTxt" hidden></div></div><div class="status"><span id="isInfo"></span><span id="isPos"></span><span class="grow"></span><button type="button" class="rb" id="isZo" title="Zoom out">−</button><span id="isZv">100%</span><button type="button" class="rb" id="isZi" title="Zoom in">+</button><button type="button" class="rb" id="isFit" title="Fit to window (Ctrl+0)">Fit</button></div></div>
      <aside class="is-side"><div class="is-panel"><div class="is-ph"><b>Layers</b><span class="grow"></span><button type="button" class="rb" data-l="add" title="New layer">${I.plus}</button><button type="button" class="rb" data-l="dup" title="Duplicate layer">${I.copy}</button><button type="button" class="rb" data-l="up" title="Move up">${I.up}</button><button type="button" class="rb" data-l="down" title="Move down">${I.down}</button><button type="button" class="rb" data-l="merge" title="Merge down">⤓</button><button type="button" class="rb" data-l="del" title="Delete layer">${I.trash}</button></div><div class="is-lprops" id="isLprops"></div><div id="isLayers" class="is-layers"></div></div>
      <div class="is-panel"><div class="is-ph"><b>History</b></div><div id="isHist" class="is-hist"></div></div></aside></div>`;
    view = T.$('#isView'); cvs = T.$('#isCanvas'); ctx = cvs.getContext('2d');
    await loadLayers(D.layers);
    ribbon(); wire(); setTool(tool); fit(); panels(); record('Open image', true);
  },
  unmount() { cancelAnimationFrame(raf); document.removeEventListener('keydown', keys); document.removeEventListener('keyup', keyup); document.removeEventListener('paste', onPaste); if (anim) clearInterval(anim.t); window.removeEventListener('resize', fitSoon); },
  apply: async d => { D = d; const sx = panX, sy = panY, z = zoom; await loadLayers(d.layers); active = Math.min(active, layers.length - 1); zoom = z; panX = sx; panY = sy; panels(); draw(); }
};
async function loadLayers(list) {
  layers = [];
  for (const l of list) {
    const o = { ...l, visible: l.visible !== false, opacity: l.opacity ?? 1, blend: l.blend || 'source-over', x: l.x || 0, y: l.y || 0 };
    if (l.src) { try { const img = await loadImg(l.src); const w = l.natural ? D.w : img.naturalWidth || D.w, h = l.natural ? D.h : img.naturalHeight || D.h; o.c = mk(w, h); o.c.getContext('2d').drawImage(img, 0, 0, w, h); o.src = l.natural ? null : l.src; o.dirty = !!l.natural; } catch (e) { o.c = mk(D.w, D.h); } }
    else { o.c = mk(D.w, D.h); if (l.fill) { const g = o.c.getContext('2d'); g.fillStyle = l.fill; g.fillRect(0, 0, D.w, D.h); } o.dirty = true; }
    delete o.fill; delete o.natural; layers.push(o);
  }
  if (!layers.length) { layers.push({ id: T.uid(), name: 'Layer 1', visible: true, opacity: 1, blend: 'source-over', x: 0, y: 0, c: mk(D.w, D.h), dirty: true }); }
}
const blob = (type, q) => new Promise(res => flatten().toBlob(b => res(b), type, q));
function flatten(w = D.w, h = D.h) { const c = mk(D.w, D.h), g = c.getContext('2d'); if (D.matte) { g.fillStyle = D.matte; g.fillRect(0, 0, D.w, D.h); } compose(g); if (w === D.w && h === D.h) return c; const o = mk(w, h); o.getContext('2d').drawImage(c, 0, 0, w, h); return o; }
function compose(g, only) {
  layers.forEach((l, i) => { if (!l.visible && only == null) return; if (only != null && i !== only) return; g.save(); g.globalAlpha = l.opacity; g.globalCompositeOperation = l.blend; g.drawImage(preview && preview.i === i ? preview.c : l.c, l.x, l.y);
    if (temp && i === active) { g.globalAlpha = l.opacity * temp.alpha; g.globalCompositeOperation = temp.erase ? 'destination-out' : 'source-over'; if (!temp.erase) g.drawImage(temp.c, 0, 0); }
    g.restore(); });
}

/* ---------- view ---------- */
const fitSoon = T.debounce(() => { resize(); draw(); }, 80);
function resize() { const r = view.getBoundingClientRect(), dpr = devicePixelRatio || 1; cvs.width = Math.max(1, r.width * dpr); cvs.height = Math.max(1, r.height * dpr); cvs.style.width = r.width + 'px'; cvs.style.height = r.height + 'px'; }
function fit() { resize(); const r = view.getBoundingClientRect(); zoom = Math.min((r.width - 40) / D.w, (r.height - 40) / D.h, 4); zoom = Math.max(.02, zoom); panX = (r.width - D.w * zoom) / 2; panY = (r.height - D.h * zoom) / 2; draw(); }
function setZoom(z, cx, cy) { const r = view.getBoundingClientRect(); cx ??= r.width / 2; cy ??= r.height / 2; const dx = (cx - panX) / zoom, dy = (cy - panY) / zoom; zoom = Math.min(32, Math.max(.02, z)); panX = cx - dx * zoom; panY = cy - dy * zoom; draw(); }
const docPt = e => { const r = view.getBoundingClientRect(); return { x: (e.clientX - r.left - panX) / zoom, y: (e.clientY - r.top - panY) / zoom }; };
let checker = null;
function draw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); }
function paint() {
  if (T.cur !== app || !cvs.isConnected) return;
  const dpr = devicePixelRatio || 1; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cvs.width, cvs.height);
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY);
  if (!checker) { const c = mk(16, 16), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#d9dce2'; g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8); checker = ctx.createPattern(c, 'repeat'); }
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 12 / zoom; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, D.w, D.h); ctx.restore();
  ctx.save(); ctx.scale(1 / zoom, 1 / zoom); ctx.fillStyle = checker; ctx.fillRect(0, 0, D.w * zoom, D.h * zoom); ctx.restore();
  ctx.imageSmoothingEnabled = zoom < 2;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, D.w, D.h); ctx.clip(); compose(ctx); if (drag && drag.shape) drawShape(ctx, drag.shape, true); ctx.restore();
  const px = 1 / zoom;
  const l = L(); if (l && tool === 'move') { ctx.strokeStyle = '#2b6cff'; ctx.lineWidth = px; ctx.setLineDash([4 * px, 3 * px]); ctx.strokeRect(l.x, l.y, l.c.width, l.c.height); ctx.setLineDash([]); }
  if (drag && drag.grad) { ctx.strokeStyle = '#2b6cff'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.moveTo(drag.x0, drag.y0); ctx.lineTo(drag.x1, drag.y1); ctx.stroke(); }
  if (sel) ants(sel, px);
  if (cropR) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.rect(-1e5, -1e5, 2e5, 2e5); ctx.rect(cropR.x, cropR.y, cropR.w, cropR.h); ctx.fill('evenodd'); ctx.strokeStyle = '#fff'; ctx.lineWidth = px; ctx.strokeRect(cropR.x, cropR.y, cropR.w, cropR.h); ctx.globalAlpha = .5; for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(cropR.x + cropR.w * i / 3, cropR.y); ctx.lineTo(cropR.x + cropR.w * i / 3, cropR.y + cropR.h); ctx.moveTo(cropR.x, cropR.y + cropR.h * i / 3); ctx.lineTo(cropR.x + cropR.w, cropR.y + cropR.h * i / 3); ctx.stroke(); } ctx.globalAlpha = 1; }
  if (drag && drag.cursor) { ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = px; ctx.beginPath(); ctx.arc(drag.cursor.x, drag.cursor.y, opt.size / 2, 0, 7); ctx.stroke(); }
  T.$('#isZv').textContent = Math.round(zoom * 100) + '%';
  T.$('#isInfo').textContent = `${D.w} × ${D.h} px · ${layers.length} layer${layers.length > 1 ? 's' : ''}${sel ? ` · selection ${Math.round(sel.w)} × ${Math.round(sel.h)}` : ''}`;
}
function ants(r, px) { ctx.lineWidth = px; ctx.strokeStyle = '#000'; ctx.setLineDash([5 * px, 5 * px]); ctx.lineDashOffset = 0; ctx.strokeRect(r.x, r.y, r.w, r.h); ctx.strokeStyle = '#fff'; ctx.lineDashOffset = 5 * px; ctx.strokeRect(r.x, r.y, r.w, r.h); ctx.setLineDash([]); }
const normR = (x0, y0, x1, y1) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) });

/* ---------- history ---------- */
function record(label, initial) {
  const snap = { label, w: D.w, h: D.h, active, layers: layers.map(l => ({ ...l, c: cloneC(l.c) })) };
  if (initial) { hist = [snap]; fut = []; } else { hist.push(snap); if (hist.length > 40) hist.splice(1, 1); fut = []; }
  if (!initial) { T.changed(); }
  histPanel();
}
function restore(snap) { D.w = snap.w; D.h = snap.h; layers = snap.layers.map(l => ({ ...l, c: cloneC(l.c), dirty: true })); active = Math.min(snap.active, layers.length - 1); sel = null; panels(); draw(); T.changed(); }
function undo() { if (hist.length < 2) return; fut.push(hist.pop()); restore(hist[hist.length - 1]); histPanel(); }
function redo() { if (!fut.length) return; const s = fut.pop(); hist.push(s); restore(s); histPanel(); }
function histPanel() { const el = T.$('#isHist'); if (!el) return; el.innerHTML = hist.map((h, i) => `<button type="button" data-h="${i}" class="${i === hist.length - 1 ? 'on' : ''}"></button>`).join('') + fut.slice().reverse().map((h, i) => `<button type="button" class="fut" data-f="${i}"></button>`).join('');
  T.$$('[data-h]', el).forEach((b, i) => b.textContent = hist[i].label); T.$$('[data-f]', el).forEach((b, i) => b.textContent = fut[fut.length - 1 - i].label); el.scrollTop = el.scrollHeight; }
const touched = (lbl, l = L()) => { if (l) { l.dirty = true; l.src = null; } record(lbl); panels(); draw(); };

/* ---------- layers panel ---------- */
const thumbs = T.debounce(() => T.$$('#isLayers canvas').forEach(c => { const l = layers[+c.dataset.i]; if (!l) return; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); const k = Math.min(c.width / D.w, c.height / D.h); g.save(); g.translate((c.width - D.w * k) / 2, (c.height - D.h * k) / 2); g.scale(k, k); g.drawImage(l.c, l.x, l.y); g.restore(); }), 120);
function panels() {
  const el = T.$('#isLayers'); if (!el) return;
  el.innerHTML = layers.map((l, i) => i).reverse().map(i => { const l = layers[i]; return `<div class="is-layer ${i === active ? 'on' : ''}" data-i="${i}"><button type="button" class="is-eye" data-eye="${i}" title="${l.visible ? 'Hide' : 'Show'} layer">${l.visible ? '●' : '○'}</button><canvas width="44" height="32" data-i="${i}"></canvas><span class="nm"></span>${l.text ? '<small>T</small>' : ''}</div>`; }).join('');
  T.$$('.is-layer .nm', el).forEach(n => n.textContent = layers[+n.parentElement.dataset.i].name);
  const l = L();
  T.$('#isLprops').innerHTML = l ? `<label>Opacity <input type="range" min="0" max="100" value="${Math.round(l.opacity * 100)}" id="isLop"></label><select id="isLbl" title="Blend mode">${BLENDS.map(b => `<option value="${b}" ${b === l.blend ? 'selected' : ''}>${BLEND_NAMES[b] || b.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase())}</option>`).join('')}</select>` : '';
  const op = T.$('#isLop'); if (op) { op.oninput = () => { l.opacity = op.value / 100; draw(); }; op.onchange = () => record('Layer opacity'); }
  const bl = T.$('#isLbl'); if (bl) bl.onchange = () => { l.blend = bl.value; draw(); record('Blend mode'); };
  thumbs(); draw();
}
function layerCmd(c) {
  const l = L();
  if (c === 'add') { layers.splice(active + 1, 0, { id: T.uid(), name: 'Layer ' + (layers.length + 1), visible: true, opacity: 1, blend: 'source-over', x: 0, y: 0, c: mk(D.w, D.h), dirty: true }); active++; return touched('New layer'); }
  if (!l) return;
  if (c === 'dup') { layers.splice(active + 1, 0, { ...l, id: T.uid(), name: l.name + ' copy', c: cloneC(l.c), dirty: true, text: l.text ? { ...l.text } : undefined }); active++; return touched('Duplicate layer'); }
  if (c === 'del') { if (layers.length < 2) return T.toast('An image needs at least one layer'); layers.splice(active, 1); active = Math.max(0, active - 1); return touched('Delete layer'); }
  if (c === 'up' && active < layers.length - 1) { [layers[active], layers[active + 1]] = [layers[active + 1], layers[active]]; active++; return touched('Move layer up'); }
  if (c === 'down' && active > 0) { [layers[active], layers[active - 1]] = [layers[active - 1], layers[active]]; active--; return touched('Move layer down'); }
  if (c === 'merge' && active > 0) { const b = layers[active - 1]; const n = mk(D.w, D.h), g = n.getContext('2d'); g.drawImage(b.c, b.x, b.y); g.globalAlpha = l.opacity; g.globalCompositeOperation = l.blend; g.drawImage(l.c, l.x, l.y); b.c = n; b.x = b.y = 0; delete b.text; layers.splice(active, 1); active--; return touched('Merge down', b); }
  if (c === 'flatten') { const n = flatten(); layers = [{ id: T.uid(), name: 'Background', visible: true, opacity: 1, blend: 'source-over', x: 0, y: 0, c: n, dirty: true }]; active = 0; return touched('Flatten image'); }
}
async function renameLayer(i) { const l = layers[i]; const n = await T.ask('Rename layer', 'Layer name', l.name); if (n) { l.name = n; panels(); record('Rename layer'); } }
const rasterize = l => { if (l.text) { delete l.text; l.name = l.name.replace(/^T: /, ''); } };

/* ---------- tools ---------- */
function setTool(t) {
  tool = t; T.$$('#isTools [data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  if (t !== 'crop') cropR = null;
  view.style.cursor = { move: 'move', hand: 'grab', picker: 'crosshair', text: 'text', select: 'crosshair', crop: 'crosshair', fill: 'cell', magic: 'cell', gradient: 'crosshair', line: 'crosshair', rect: 'crosshair', ellipse: 'crosshair' }[t] || 'none';
  const o = T.$('#isOpts'); const sz = `<label>Size <input type="range" min="1" max="300" value="${opt.size}" id="oSize"><span id="oSizeV">${opt.size}px</span></label>`;
  const op = `<label>Opacity <input type="range" min="5" max="100" value="${Math.round(opt.opacity * 100)}" id="oOp"></label>`;
  const tol = `<label>Tolerance <input type="range" min="0" max="150" value="${opt.tol}" id="oTol"><span id="oTolV">${opt.tol}</span></label>`;
  const shp = `<select id="oShape" class="rsel"><option value="stroke">Outline</option><option value="fill">Filled</option><option value="both">Fill + outline</option></select>`;
  o.innerHTML = ({
    move: `<span>Drag to move the selected layer · arrows nudge · double-click text to edit</span><button type="button" class="rb" data-o="center">Center layer</button><button type="button" class="rb" data-o="fitlayer">Fit layer to canvas</button>`,
    select: `<span>Drag to select · Ctrl+A all · Ctrl+D deselect · Delete clears</span><button type="button" class="rb" data-o="cropsel">Crop to selection</button><button type="button" class="rb" data-o="fillsel">Fill with colour</button><button type="button" class="rb" data-o="copysel">Copy to new layer</button><button type="button" class="rb" data-o="desel">Deselect</button>`,
    crop: `<span>Drag the area to keep, then press Enter</span><select id="oRatio" class="rsel"><option value="">Free</option><option value="1">1:1</option><option value="1.7778">16:9</option><option value="1.3333">4:3</option><option value="0.8">4:5</option><option value="0.5625">9:16</option><option value="1.9048">1.91:1 (link)</option></select><button type="button" class="rb" data-o="applycrop">Apply crop</button><button type="button" class="rb" data-o="cancelcrop">Cancel</button>`,
    brush: sz + op + `<label><input type="checkbox" id="oHard" ${opt.hard ? 'checked' : ''}> Hard edge</label>`,
    eraser: sz + op,
    fill: tol + `<span>Click to fill an area with the main colour</span>`,
    magic: tol + `<span>Click a colour to make it transparent — great for removing plain backgrounds</span>`,
    gradient: `<span>Drag to draw a gradient from the main to the second colour (inside the selection if there is one)</span>`,
    line: sz + `<label><input type="checkbox" id="oArrow" ${opt.arrow ? 'checked' : ''}> Arrow head</label><span>Hold Shift to snap angles</span>`,
    rect: sz + shp + `<span>Shift for a square</span>`, ellipse: sz + shp + `<span>Shift for a circle</span>`,
    text: `<span>Click on the image to add text. Double-click a text layer (Move tool) to edit it.</span>`,
    picker: `<span>Click to pick a colour from the image</span>`, hand: `<span>Drag to pan · scroll wheel zooms with Ctrl</span>`
  })[t] || '';
  const bind = (id, fn) => { const e = T.$('#' + id); if (e) e.oninput = e.onchange = () => fn(e); };
  bind('oSize', e => { opt.size = +e.value; T.$('#oSizeV').textContent = e.value + 'px'; }); bind('oOp', e => opt.opacity = e.value / 100); bind('oHard', e => opt.hard = e.checked);
  bind('oTol', e => { opt.tol = +e.value; T.$('#oTolV').textContent = e.value; }); bind('oArrow', e => opt.arrow = e.checked); bind('oShape', e => opt.shape = e.value);
  const sh = T.$('#oShape'); if (sh) sh.value = opt.shape;
  o.onclick = e => { const b = e.target.closest('[data-o]'); if (b) optCmd(b.dataset.o); };
  draw();
}
function optCmd(c) {
  const l = L();
  if (c === 'center') { l.x = Math.round((D.w - l.c.width) / 2); l.y = Math.round((D.h - l.c.height) / 2); return touched('Center layer'); }
  if (c === 'fitlayer') { const k = Math.min(D.w / l.c.width, D.h / l.c.height); const n = mk(l.c.width * k, l.c.height * k); n.getContext('2d').drawImage(l.c, 0, 0, n.width, n.height); l.c = n; rasterize(l); l.x = Math.round((D.w - n.width) / 2); l.y = Math.round((D.h - n.height) / 2); return touched('Fit layer'); }
  if (c === 'cropsel') { if (!sel) return T.toast('Make a selection first'); return doCrop(sel); }
  if (c === 'fillsel') { if (!sel) return T.toast('Make a selection first'); rasterize(l); const g = l.c.getContext('2d'); g.fillStyle = prim; g.fillRect(sel.x - l.x, sel.y - l.y, sel.w, sel.h); return touched('Fill selection'); }
  if (c === 'copysel') return copySel(false);
  if (c === 'desel') { sel = null; return draw(); }
  if (c === 'applycrop') { if (cropR && cropR.w > 2) doCrop(cropR); cropR = null; return draw(); }
  if (c === 'cancelcrop') { cropR = null; return draw(); }
}
function doCrop(r) { const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h); if (w < 1 || h < 1) return; layers.forEach(l => { l.x -= x; l.y -= y; l.dirty = true; }); D.w = w; D.h = h; sel = null; fit(); touched('Crop'); }
function copySel(cut) {
  const l = L(); if (!sel) return T.toast('Make a selection first');
  const n = mk(sel.w, sel.h); n.getContext('2d').drawImage(l.c, l.x - sel.x, l.y - sel.y);
  if (cut) { l.c.getContext('2d').clearRect(sel.x - l.x, sel.y - l.y, sel.w, sel.h); l.dirty = true; }
  layers.splice(active + 1, 0, { id: T.uid(), name: 'Selection', visible: true, opacity: 1, blend: 'source-over', x: Math.round(sel.x), y: Math.round(sel.y), c: n, dirty: true }); active++; touched(cut ? 'Cut to layer' : 'Copy to layer');
}
function brushCtx() { const g = temp.c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; g.lineWidth = opt.size; g.strokeStyle = g.fillStyle = prim; if (!opt.hard) { g.shadowColor = prim; g.shadowBlur = opt.size / 2; g.lineWidth = opt.size * .6; } return g; }
function bakeTemp(label) {
  const l = L(); rasterize(l); const g = l.c.getContext('2d'); g.save(); g.translate(-l.x, -l.y);
  if (sel) { g.beginPath(); g.rect(sel.x, sel.y, sel.w, sel.h); g.clip(); }
  g.globalAlpha = temp.alpha; g.globalCompositeOperation = temp.erase ? 'destination-out' : 'source-over'; g.drawImage(temp.c, 0, 0); g.restore(); temp = null; touched(label);
}
function ensureRasterTarget() { const l = L(); if (l.text) { layerCmd('add'); } }
function down(e) {
  if (e.button === 1 || spaceDown || tool === 'hand') { drag = { pan: true, sx: e.clientX, sy: e.clientY, px: panX, py: panY }; view.style.cursor = 'grabbing'; return; }
  if (e.button !== 0) return;
  const p = docPt(e); const l = L(); view.setPointerCapture(e.pointerId);
  switch (tool) {
    case 'move': drag = { move: true, x0: p.x, y0: p.y, lx: l.x, ly: l.y }; break;
    case 'select': drag = { sel: true, x0: p.x, y0: p.y }; sel = null; break;
    case 'crop': drag = { crop: true, x0: p.x, y0: p.y }; break;
    case 'brush': case 'eraser': { if (tool === 'brush') ensureRasterTarget(); temp = { c: mk(D.w, D.h), alpha: opt.opacity, erase: tool === 'eraser' }; if (temp.erase) { /* erase preview: draw into temp and show by redraw */ } const g = brushCtx(); g.beginPath(); g.arc(p.x, p.y, (opt.hard ? opt.size : opt.size * .6) / 2, 0, 7); g.fill(); drag = { paint: true, last: p, cursor: p }; if (temp.erase) eraseLive(); break; }
    case 'line': case 'rect': case 'ellipse': ensureRasterTarget(); drag = { shape: { t: tool, x0: p.x, y0: p.y, x1: p.x, y1: p.y } }; break;
    case 'gradient': ensureRasterTarget(); drag = { grad: true, x0: p.x, y0: p.y, x1: p.x, y1: p.y }; break;
    case 'fill': case 'magic': flood(p, tool === 'magic'); break;
    case 'picker': { const c = flatten().getContext('2d').getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data; prim = '#' + [c[0], c[1], c[2]].map(v => v.toString(16).padStart(2, '0')).join(''); T.$('#isPrim').value = prim; T.toast('Picked ' + prim); break; }
    case 'text': { const hit = [...layers].reverse().find(x => x.text && x.visible && p.x >= x.x && p.y >= x.y && p.x <= x.x + x.c.width && p.y <= x.y + x.c.height); hit ? textDialog(hit) : textDialog(null, p); break; }
  }
  draw();
}
let erasePrev = null;
function eraseLive() { const l = L(); if (!erasePrev) erasePrev = cloneC(l.c); const g = erasePrev.getContext('2d'); g.clearRect(0, 0, erasePrev.width, erasePrev.height); g.drawImage(l.c, 0, 0); g.save(); g.translate(-l.x, -l.y); if (sel) { g.beginPath(); g.rect(sel.x, sel.y, sel.w, sel.h); g.clip(); } g.globalAlpha = temp.alpha; g.globalCompositeOperation = 'destination-out'; g.drawImage(temp.c, 0, 0); g.restore(); preview = { i: active, c: erasePrev }; }
function move(e) {
  const p = docPt(e); T.$('#isPos').textContent = p.x >= 0 && p.y >= 0 && p.x <= D.w && p.y <= D.h ? `${Math.floor(p.x)}, ${Math.floor(p.y)}` : '';
  if (!drag) { if (tool === 'brush' || tool === 'eraser') { drag = null; cursorOnly = p; draw(); paintCursor(p); } return; }
  if (drag.pan) { panX = drag.px + e.clientX - drag.sx; panY = drag.py + e.clientY - drag.sy; return draw(); }
  const l = L();
  if (drag.move) { l.x = Math.round(drag.lx + p.x - drag.x0); l.y = Math.round(drag.ly + p.y - drag.y0); drag.moved = true; }
  if (drag.sel) sel = normR(drag.x0, drag.y0, clampX(p.x), clampY(p.y));
  if (drag.crop) { let r = normR(drag.x0, drag.y0, clampX(p.x), clampY(p.y)); const ratio = +(T.$('#oRatio')?.value || 0); if (ratio) { r.h = r.w / ratio; if (p.y < drag.y0) r.y = drag.y0 - r.h; } cropR = r; }
  if (drag.paint) { const g = brushCtx(); g.beginPath(); g.moveTo(drag.last.x, drag.last.y); g.lineTo(p.x, p.y); g.stroke(); drag.last = p; drag.cursor = p; if (temp.erase) eraseLive(); }
  if (drag.shape) { let { x0, y0 } = drag.shape, x1 = p.x, y1 = p.y; if (e.shiftKey) { if (drag.shape.t === 'line') { const a = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) * Math.PI / 4, d = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + Math.cos(a) * d; y1 = y0 + Math.sin(a) * d; } else { const s = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x1 = x0 + Math.sign(x1 - x0 || 1) * s; y1 = y0 + Math.sign(y1 - y0 || 1) * s; } } drag.shape.x1 = x1; drag.shape.y1 = y1; }
  if (drag.grad) { drag.x1 = p.x; drag.y1 = p.y; }
  draw();
}
let cursorOnly = null;
function paintCursor(p) { requestAnimationFrame(() => { const dpr = devicePixelRatio || 1; ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY); ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 1 / zoom; ctx.beginPath(); ctx.arc(p.x, p.y, opt.size / 2, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(p.x, p.y, opt.size / 2 + 1 / zoom, 0, 7); ctx.stroke(); }); }
const clampX = x => Math.max(0, Math.min(D.w, x)), clampY = y => Math.max(0, Math.min(D.h, y));
function up() {
  if (!drag) return; const d = drag; drag = null;
  if (d.pan) { setTool(tool); return; }
  if (d.move && d.moved) touched('Move layer');
  if (d.sel && sel && (sel.w < 2 || sel.h < 2)) sel = null;
  if (d.paint && temp) { preview = null; erasePrev = null; bakeTemp(tool === 'eraser' ? 'Erase' : 'Brush stroke'); }
  if (d.shape) { const l = L(); const s = d.shape; if (Math.hypot(s.x1 - s.x0, s.y1 - s.y0) > 1) { const g = l.c.getContext('2d'); g.save(); g.translate(-l.x, -l.y); drawShape(g, s); g.restore(); touched({ line: 'Line', rect: 'Rectangle', ellipse: 'Ellipse' }[s.t]); } }
  if (d.grad) { const l = L(); if (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) > 2) { const g = l.c.getContext('2d'); g.save(); g.translate(-l.x, -l.y); const gr = g.createLinearGradient(d.x0, d.y0, d.x1, d.y1); gr.addColorStop(0, prim); gr.addColorStop(1, sec); g.fillStyle = gr; const r = sel || { x: 0, y: 0, w: D.w, h: D.h }; g.fillRect(r.x, r.y, r.w, r.h); g.restore(); touched('Gradient'); } }
  draw();
}
function drawShape(g, s, prev) {
  g.save(); g.lineWidth = opt.size; g.strokeStyle = prim; g.fillStyle = s.t === 'line' ? prim : sec; g.lineCap = 'round'; g.lineJoin = 'round';
  if (sel) { g.beginPath(); g.rect(sel.x, sel.y, sel.w, sel.h); g.clip(); }
  const r = normR(s.x0, s.y0, s.x1, s.y1);
  if (s.t === 'line') { g.beginPath(); g.moveTo(s.x0, s.y0); g.lineTo(s.x1, s.y1); g.stroke(); if (opt.arrow) { const a = Math.atan2(s.y1 - s.y0, s.x1 - s.x0), hl = Math.max(10, opt.size * 3.2); g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x1 - hl * Math.cos(a - .45), s.y1 - hl * Math.sin(a - .45)); g.lineTo(s.x1 - hl * Math.cos(a + .45), s.y1 - hl * Math.sin(a + .45)); g.closePath(); g.fillStyle = prim; g.fill(); } }
  else { g.beginPath(); if (s.t === 'rect') g.rect(r.x, r.y, r.w, r.h); else g.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, 7); if (opt.shape !== 'stroke') g.fill(); if (opt.shape !== 'fill') g.stroke(); }
  g.restore();
}
function flood(p, erase) {
  const l = L(); rasterize(l); const x0 = Math.floor(p.x - l.x), y0 = Math.floor(p.y - l.y), W = l.c.width, H = l.c.height;
  if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return;
  const g = l.c.getContext('2d'), img = g.getImageData(0, 0, W, H), d = img.data, i0 = (y0 * W + x0) * 4;
  const tr = d[i0], tg = d[i0 + 1], tb = d[i0 + 2], ta = d[i0 + 3], tol = opt.tol * opt.tol * 3;
  const fc = [parseInt(prim.slice(1, 3), 16), parseInt(prim.slice(3, 5), 16), parseInt(prim.slice(5, 7), 16)];
  const sx0 = sel ? Math.max(0, Math.floor(sel.x - l.x)) : 0, sy0 = sel ? Math.max(0, Math.floor(sel.y - l.y)) : 0, sx1 = sel ? Math.min(W, Math.ceil(sel.x + sel.w - l.x)) : W, sy1 = sel ? Math.min(H, Math.ceil(sel.y + sel.h - l.y)) : H;
  const seen = new Uint8Array(W * H), stack = [x0, y0];
  const match = i => { const dr = d[i] - tr, dg = d[i + 1] - tg, db = d[i + 2] - tb, da = d[i + 3] - ta; return dr * dr + dg * dg + db * db + da * da <= tol; };
  while (stack.length) { const y = stack.pop(), x = stack.pop(); let xl = x; while (xl > sx0 && !seen[y * W + xl - 1] && match((y * W + xl - 1) * 4)) xl--; let xr = x; while (xr < sx1 - 1 && !seen[y * W + xr + 1] && match((y * W + xr + 1) * 4)) xr++;
    for (let xx = xl; xx <= xr; xx++) { const k = y * W + xx; if (seen[k]) continue; seen[k] = 1; const i = k * 4; if (erase) d[i + 3] = 0; else { d[i] = fc[0]; d[i + 1] = fc[1]; d[i + 2] = fc[2]; d[i + 3] = 255; }
      if (y > sy0) { const kk = k - W; if (!seen[kk] && match(kk * 4)) stack.push(xx, y - 1); } if (y < sy1 - 1) { const kk = k + W; if (!seen[kk] && match(kk * 4)) stack.push(xx, y + 1); } } }
  g.putImageData(img, 0, 0); touched(erase ? 'Magic erase' : 'Fill');
}

/* ---------- text layers ---------- */
function renderText(l) {
  const t = l.text; const lines = t.value.split('\n'); const font = `${t.italic ? 'italic ' : ''}${t.bold ? 800 : 500} ${t.size}px '${t.font}', sans-serif`;
  const m = mk(4, 4).getContext('2d'); m.font = font; const lh = t.size * 1.2; const pad = Math.ceil((t.stroke || 0) + (t.shadow ? t.size * .25 : 0) + (t.bg ? t.size * .35 : 0) + 4);
  const w = Math.ceil(Math.max(...lines.map(s => m.measureText(s).width), 1)) + pad * 2, h = Math.ceil(lh * lines.length) + pad * 2;
  const c = mk(w, h), g = c.getContext('2d'); g.font = font; g.textBaseline = 'top'; g.textAlign = t.align || 'left';
  if (t.bg) { g.fillStyle = t.bg; const r = Math.min(t.size * .4, h / 2); g.beginPath(); g.roundRect ? g.roundRect(pad / 3, pad / 3, w - pad * 2 / 3, h - pad * 2 / 3, r) : g.rect(pad / 3, pad / 3, w - pad * 2 / 3, h - pad * 2 / 3); g.fill(); }
  const ax = t.align === 'center' ? w / 2 : t.align === 'right' ? w - pad : pad;
  lines.forEach((s, i) => { const y = pad + i * lh + t.size * .08;
    if (t.shadow) { g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = t.size * .18; g.shadowOffsetY = t.size * .06; g.fillStyle = t.color; g.fillText(s, ax, y); g.restore(); }
    if (t.stroke) { g.lineWidth = t.stroke * 2; g.lineJoin = 'round'; g.strokeStyle = t.strokeColor || '#000'; g.strokeText(s, ax, y); }
    g.fillStyle = t.color; g.fillText(s, ax, y); });
  l.c = c; l.dirty = true; l.src = null;
}
async function textDialog(l, p) {
  const t = l ? l.text : { value: 'Your text', font: opt.font, size: Math.round(D.h / 10), color: prim, bold: true, italic: false, align: 'left', stroke: 0, strokeColor: '#000000', shadow: false, bg: '' };
  const fonts = ['Figtree', 'Space Grotesk', 'Source Serif 4', 'Lora', 'IBM Plex Mono', 'Caveat', 'Arial', 'Georgia', 'Impact'];
  const r = await T.modal({ title: l ? 'Edit text' : 'Add text', body: `<div class="field"><label>Text</label><textarea name="value" style="font-family:inherit;font-size:16px;min-height:80px">${T.esc(t.value)}</textarea></div>
    <div class="row2"><div class="field"><label>Font</label><select name="font">${fonts.map(f => `<option ${f === t.font ? 'selected' : ''}>${f}</option>`).join('')}</select></div><div class="field"><label>Size (px)</label><input name="size" type="number" min="6" max="1000" value="${t.size}"></div></div>
    <div class="row2"><div class="field"><label>Colour</label><input name="color" type="color" value="${t.color}"></div><div class="field"><label>Align</label><select name="align">${['left', 'center', 'right'].map(a => `<option ${a === t.align ? 'selected' : ''}>${a}</option>`).join('')}</select></div></div>
    <div class="row2"><div class="field"><label>Outline width</label><input name="stroke" type="number" min="0" max="60" value="${t.stroke}"></div><div class="field"><label>Outline colour</label><input name="strokeColor" type="color" value="${t.strokeColor}"></div></div>
    <div class="row2"><div class="field"><label>Highlight box</label><select name="bgOn"><option value="">None</option><option value="1" ${t.bg ? 'selected' : ''}>Behind text</option></select></div><div class="field"><label>Box colour</label><input name="bg" type="color" value="${t.bg || '#ffe14d'}"></div></div>
    <label><input type="checkbox" name="bold" ${t.bold ? 'checked' : ''}> Bold</label> &nbsp; <label><input type="checkbox" name="italic" ${t.italic ? 'checked' : ''}> Italic</label> &nbsp; <label><input type="checkbox" name="shadow" ${t.shadow ? 'checked' : ''}> Drop shadow</label>`,
    buttons: [...(l ? [{ label: 'Delete', value: 'del', danger: true }] : []), { label: 'Cancel', value: null }, { label: l ? 'Update' : 'Add', value: 'ok', pri: true }] });
  if (!r) return;
  if (r.value === 'del') { active = layers.indexOf(l); return layerCmd('del'); }
  const nt = { value: r.value || ' ', font: r.font, size: Math.max(6, +r.size || 48), color: r.color, align: r.align, stroke: +r.stroke || 0, strokeColor: r.strokeColor, bg: r.bgOn ? r.bg : '', bold: r.bold, italic: r.italic, shadow: r.shadow };
  opt.font = r.font;
  if (document.fonts && document.fonts.load) { try { await document.fonts.load(`${nt.bold ? 800 : 500} ${nt.size}px '${nt.font}'`); } catch (e) { } }
  if (l) { l.text = nt; renderText(l); l.name = 'T: ' + nt.value.split('\n')[0].slice(0, 24); return touched('Edit text', l); }
  const nl = { id: T.uid(), name: 'T: ' + nt.value.split('\n')[0].slice(0, 24), visible: true, opacity: 1, blend: 'source-over', x: Math.round(p.x), y: Math.round(p.y), text: nt };
  renderText(nl); nl.y -= Math.round(nl.c.height / 2); layers.splice(active + 1, 0, nl); active++; touched('Add text', nl); setTool('move');
}

/* ---------- adjustments ---------- */
const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
function boxBlur(img, r) {
  if (r < 1) return img; const { width: W, height: H, data: s } = img; const t = new Uint8ClampedArray(s.length), o = new Uint8ClampedArray(s.length);
  const pass = (src, dst, horiz) => { const len = horiz ? W : H, lines = horiz ? H : W; for (let l = 0; l < lines; l++) { let acc = [0, 0, 0, 0]; const idx = i => horiz ? (l * W + i) * 4 : (i * W + l) * 4;
    for (let i = -r; i <= r; i++) { const k = idx(Math.min(len - 1, Math.max(0, i))); for (let c = 0; c < 4; c++) acc[c] += src[k + c]; }
    for (let i = 0; i < len; i++) { const k = idx(i); for (let c = 0; c < 4; c++) dst[k + c] = acc[c] / (2 * r + 1); const a = idx(Math.min(len - 1, i + r + 1)), b = idx(Math.max(0, i - r)); for (let c = 0; c < 4; c++) acc[c] += src[a + c] - src[b + c]; } } };
  pass(s, t, true); pass(t, o, false); pass(o, t, true); pass(t, o, false);
  return new ImageData(o, W, H);
}
const FILTERS = {
  bc: { name: 'Brightness & contrast', params: [['Brightness', -100, 100, 0], ['Contrast', -100, 100, 0]], fn: (d, [b, c]) => { const f = (259 * (c * 2.55 + 255)) / (255 * (259 - c * 2.55)); for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = clamp(f * (d[i + k] - 128) + 128 + b * 2.55); } },
  hsl: { name: 'Hue & saturation', params: [['Hue', -180, 180, 0], ['Saturation', -100, 100, 0], ['Lightness', -100, 100, 0]], fn: (d, [h, s, l]) => { const a = h * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); const m = [.213 + cs * .787 - sn * .213, .715 - cs * .715 - sn * .715, .072 - cs * .072 + sn * .928, .213 - cs * .213 + sn * .143, .715 + cs * .285 + sn * .14, .072 - cs * .072 - sn * .283, .213 - cs * .213 - sn * .787, .715 - cs * .715 + sn * .715, .072 + cs * .928 + sn * .072]; const S = 1 + s / 100;
    for (let i = 0; i < d.length; i += 4) { let r = d[i], g = d[i + 1], b = d[i + 2]; if (h) { const nr = m[0] * r + m[1] * g + m[2] * b, ng = m[3] * r + m[4] * g + m[5] * b, nb = m[6] * r + m[7] * g + m[8] * b; r = nr; g = ng; b = nb; } const L = .2126 * r + .7152 * g + .0722 * b; r = L + (r - L) * S; g = L + (g - L) * S; b = L + (b - L) * S; if (l) { const k = l / 100; r = k > 0 ? r + (255 - r) * k : r * (1 + k); g = k > 0 ? g + (255 - g) * k : g * (1 + k); b = k > 0 ? b + (255 - b) * k : b * (1 + k); } d[i] = clamp(r); d[i + 1] = clamp(g); d[i + 2] = clamp(b); } } },
  temp: { name: 'Warmth & tint', params: [['Warmth', -100, 100, 0], ['Tint', -100, 100, 0]], fn: (d, [w, t]) => { for (let i = 0; i < d.length; i += 4) { d[i] = clamp(d[i] + w * .6); d[i + 2] = clamp(d[i + 2] - w * .6); d[i + 1] = clamp(d[i + 1] + t * .5); } } },
  exposure: { name: 'Exposure & shadows', params: [['Exposure', -100, 100, 0], ['Shadows', -100, 100, 0], ['Highlights', -100, 100, 0]], fn: (d, [e, sh, hi]) => { const f = 2 ** (e / 50); for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { let v = d[i + k] * f; const n = v / 255; v += sh * 1.2 * (1 - n) ** 2 + hi * 1.2 * n * n; d[i + k] = clamp(v); } } },
  blur: { name: 'Blur', params: [['Radius', 0, 40, 4]], img: (img, [r]) => boxBlur(img, Math.round(r / 2)) },
  sharpen: { name: 'Sharpen', params: [['Amount', 0, 300, 80], ['Radius', 1, 10, 1]], img: (img, [a, r]) => { const b = boxBlur(img, r), d = img.data, bd = b.data, k = a / 100; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = clamp(d[i + c] + (d[i + c] - bd[i + c]) * k); return img; } },
  vignette: { name: 'Vignette', params: [['Strength', 0, 100, 45], ['Size', 10, 100, 60]], img: (img, [s, z]) => { const { width: W, height: H, data: d } = img, cx = W / 2, cy = H / 2, R = Math.hypot(cx, cy); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = Math.max(0, Math.hypot(x - cx, y - cy) / R - z / 100 * .8) / (1 - z / 100 * .8); const f = 1 - (s / 100) * t * t; const i = (y * W + x) * 4; d[i] *= f; d[i + 1] *= f; d[i + 2] *= f; } return img; } },
  noise: { name: 'Film grain', params: [['Amount', 0, 100, 20]], fn: (d, [a]) => { for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * a * 1.6; d[i] = clamp(d[i] + n); d[i + 1] = clamp(d[i + 1] + n); d[i + 2] = clamp(d[i + 2] + n); } } },
  pixelate: { name: 'Pixelate', params: [['Block size', 2, 80, 12]], img: (img, [b]) => { const { width: W, height: H, data: d } = img; b = Math.round(b); for (let y = 0; y < H; y += b) for (let x = 0; x < W; x += b) { const i0 = (y * W + x) * 4; const c = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]]; for (let yy = y; yy < Math.min(H, y + b); yy++) for (let xx = x; xx < Math.min(W, x + b); xx++) { const i = (yy * W + xx) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3]; } } return img; } },
  posterize: { name: 'Posterize', params: [['Levels', 2, 16, 5]], fn: (d, [n]) => { const s = 255 / (Math.round(n) - 1); for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = Math.round(Math.round(d[i + k] / s) * s); } },
  threshold: { name: 'Black & white threshold', params: [['Level', 0, 255, 128]], fn: (d, [t]) => { for (let i = 0; i < d.length; i += 4) { const v = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2] >= t ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; } } },
  grayscale: { name: 'Black & white', fn: d => { for (let i = 0; i < d.length; i += 4) { const v = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = v; } } },
  sepia: { name: 'Sepia', fn: d => { for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; d[i] = clamp(.393 * r + .769 * g + .189 * b); d[i + 1] = clamp(.349 * r + .686 * g + .168 * b); d[i + 2] = clamp(.272 * r + .534 * g + .131 * b); } } },
  invert: { name: 'Invert colours', fn: d => { for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; } } },
  auto: { name: 'Auto fix (levels + colour)', fn: d => { const lo = [255, 255, 255], hi = [0, 0, 0], hist = [[], [], []].map(() => new Uint32Array(256)); let n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 10) continue; n++; for (let k = 0; k < 3; k++) hist[k][d[i + k]]++; } for (let k = 0; k < 3; k++) { let a = 0; for (let v = 0; v < 256; v++) { a += hist[k][v]; if (a > n * .005) { lo[k] = v; break; } } a = 0; for (let v = 255; v >= 0; v--) { a += hist[k][v]; if (a > n * .005) { hi[k] = v; break; } } }
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = clamp((d[i + k] - lo[k]) * 255 / Math.max(1, hi[k] - lo[k])); FILTERS.hsl.fn(d, [0, 12, 0]); } }
};
async function adjust(key) {
  const f = FILTERS[key], l = L(); if (!l) return;
  const base = cloneC(l.c), bctx = base.getContext('2d'), src = bctx.getImageData(0, 0, base.width, base.height);
  const run = vals => { const img = new ImageData(new Uint8ClampedArray(src.data), src.width, src.height); let out = img;
    if (f.fn) f.fn(out.data, vals); else out = f.img(out, vals);
    if (sel) { const m = mk(base.width, base.height), g = m.getContext('2d'); g.putImageData(src, 0, 0); const t = mk(base.width, base.height); t.getContext('2d').putImageData(out, 0, 0); g.drawImage(t, sel.x - l.x, sel.y - l.y, sel.w, sel.h, sel.x - l.x, sel.y - l.y, sel.w, sel.h); return m; }
    const c = mk(base.width, base.height); c.getContext('2d').putImageData(out, 0, 0); return c; };
  if (!f.params) { rasterize(l); l.c = run([]); return touched(f.name); }
  const big = base.width * base.height > 2.5e6;
  const vals = f.params.map(p => p[3]);
  const doPrev = T.debounce(() => { preview = { i: active, c: run(vals) }; draw(); }, big ? 250 : 40);
  const r = await T.modal({ title: f.name, body: f.params.map(([n, mn, mx, v], i) => `<div class="field"><label>${n} <b id="pv${i}">${v}</b></label><input type="range" name="p${i}" min="${mn}" max="${mx}" value="${v}" data-i="${i}" style="min-height:0"></div>`).join('') + `<p class="note">Applies to ${sel ? 'the selected area of ' : ''}the layer “${T.esc(l.name)}”. Preview updates live.</p>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Apply', value: 1, pri: true }],
    onOpen: fm => { fm.querySelectorAll('input[type=range]').forEach(inp => inp.oninput = () => { vals[+inp.dataset.i] = +inp.value; fm.querySelector('#pv' + inp.dataset.i).textContent = inp.value; doPrev(); }); doPrev(); } });
  preview = null;
  if (!r) return draw();
  rasterize(l); l.c = run(vals); touched(f.name);
}

/* ---------- transforms ---------- */
function transform(kind) {
  if (kind === 'rotL' || kind === 'rotR') { const W = D.w, H = D.h; layers.forEach(l => { const n = mk(l.c.height, l.c.width), g = n.getContext('2d'); g.translate(n.width / 2, n.height / 2); g.rotate(kind === 'rotR' ? Math.PI / 2 : -Math.PI / 2); g.drawImage(l.c, -l.c.width / 2, -l.c.height / 2); const nx = kind === 'rotR' ? H - l.y - l.c.height : l.y, ny = kind === 'rotR' ? l.x : W - l.x - l.c.width; l.c = n; l.x = nx; l.y = ny; rasterize(l); l.dirty = true; }); D.w = H; D.h = W; fit(); return touched(kind === 'rotR' ? 'Rotate right' : 'Rotate left'); }
  if (kind === 'flipH' || kind === 'flipV') { layers.forEach(l => { const n = mk(l.c.width, l.c.height), g = n.getContext('2d'); if (kind === 'flipH') { g.translate(n.width, 0); g.scale(-1, 1); l.x = D.w - l.x - l.c.width; } else { g.translate(0, n.height); g.scale(1, -1); l.y = D.h - l.y - l.c.height; } g.drawImage(l.c, 0, 0); l.c = n; rasterize(l); l.dirty = true; }); return touched(kind === 'flipH' ? 'Flip horizontal' : 'Flip vertical'); }
  if (kind === 'lflipH' || kind === 'lflipV') { const l = L(); const n = mk(l.c.width, l.c.height), g = n.getContext('2d'); if (kind === 'lflipH') { g.translate(n.width, 0); g.scale(-1, 1); } else { g.translate(0, n.height); g.scale(1, -1); } g.drawImage(l.c, 0, 0); l.c = n; rasterize(l); return touched('Flip layer'); }
  if (kind === 'trim') { const c = flatten(), g = c.getContext('2d'), d = g.getImageData(0, 0, D.w, D.h).data; let x0 = D.w, y0 = D.h, x1 = -1, y1 = -1; for (let y = 0; y < D.h; y++) for (let x = 0; x < D.w; x++) if (d[(y * D.w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return T.toast('The image is empty'); return doCrop({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }); }
}
async function resizeDlg(canvasOnly) {
  const r = await T.modal({ title: canvasOnly ? 'Canvas size' : 'Resize image', body: `<div class="row2"><div class="field"><label>Width (px)</label><input name="w" type="number" min="1" max="12000" value="${D.w}"></div><div class="field"><label>Height (px)</label><input name="h" type="number" min="1" max="12000" value="${D.h}"></div></div>${canvasOnly ? `<div class="field"><label>Anchor</label><select name="a"><option value="c">Center</option><option value="tl">Top left</option></select></div>` : `<label><input type="checkbox" name="lock" checked> Keep proportions</label>`}`, buttons: [{ label: 'Cancel', value: null }, { label: 'Apply', value: 1, pri: true }],
    onOpen: f => { if (canvasOnly) return; const w = f.querySelector('[name=w]'), h = f.querySelector('[name=h]'), k = f.querySelector('[name=lock]'), ar = D.w / D.h; w.oninput = () => { if (k.checked) h.value = Math.round(w.value / ar); }; h.oninput = () => { if (k.checked) w.value = Math.round(h.value * ar); }; } });
  if (!r) return; const w = Math.max(1, Math.min(12000, +r.w || D.w)), h = Math.max(1, Math.min(12000, +r.h || D.h));
  if (canvasOnly) { const dx = r.a === 'c' ? Math.round((w - D.w) / 2) : 0, dy = r.a === 'c' ? Math.round((h - D.h) / 2) : 0; layers.forEach(l => { l.x += dx; l.y += dy; l.dirty = true; }); D.w = w; D.h = h; fit(); return touched('Canvas size'); }
  const kx = w / D.w, ky = h / D.h; layers.forEach(l => { const n = mk(l.c.width * kx, l.c.height * ky), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(l.c, 0, 0, n.width, n.height); l.c = n; l.x = Math.round(l.x * kx); l.y = Math.round(l.y * ky); if (l.text) { l.text.size = Math.round(l.text.size * Math.min(kx, ky)); } l.dirty = true; }); D.w = w; D.h = h; sel = null; fit(); touched('Resize image');
}
async function newDoc() {
  const r = await T.modal({ title: 'New image', body: `<div class="field"><label>Preset</label><select name="p"><option value="">Custom size</option>${PRESETS.map(([n, w, h], i) => `<option value="${i}">${n} — ${w}×${h}</option>`).join('')}</select></div><div class="row2"><div class="field"><label>Width</label><input name="w" type="number" value="1280"></div><div class="field"><label>Height</label><input name="h" type="number" value="720"></div></div><div class="field"><label>Background</label><select name="bg"><option value="#ffffff">White</option><option value="t">Transparent</option><option value="c">Main colour</option></select></div>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Create', value: 1, pri: true }],
    onOpen: f => { const p = f.querySelector('[name=p]'); p.onchange = () => { const x = PRESETS[+p.value]; if (x) { f.querySelector('[name=w]').value = x[1]; f.querySelector('[name=h]').value = x[2]; } }; } });
  if (!r) return; const w = Math.max(1, +r.w || 1280), h = Math.max(1, +r.h || 720), name = r.p !== '' ? PRESETS[+r.p][0] : 'Untitled image';
  await T.newFile('image', name, { w, h, frames: {}, layers: [{ id: T.uid(), name: 'Background', visible: true, opacity: 1, blend: 'source-over', x: 0, y: 0, ...(r.bg === 't' ? {} : { fill: r.bg === 'c' ? prim : r.bg }) }] });
}
async function addImageLayer(src, name = 'Image') {
  const img = await loadImg(src); let w = img.naturalWidth || 400, h = img.naturalHeight || 300; const k = Math.min(1, D.w / w, D.h / h); w = Math.round(w * k); h = Math.round(h * k);
  const c = mk(w, h); c.getContext('2d').drawImage(img, 0, 0, w, h);
  layers.splice(active + 1, 0, { id: T.uid(), name, visible: true, opacity: 1, blend: 'source-over', x: Math.round((D.w - w) / 2), y: Math.round((D.h - h) / 2), c, dirty: true }); active++; touched('Place image'); setTool('move');
}

/* ---------- thumbnails ---------- */
async function thumbDialog() {
  const r = await T.modal({ title: 'Thumbnail maker', wide: true, body: `<p>Exports this image at every size you tick, in one .zip. “Fill” crops to the shape; “Fit” letterboxes with a colour.</p><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:4px 12px">${PRESETS.map(([n, w, h], i) => `<label><input type="checkbox" name="s${i}" ${[0, 1, 2, 11, 13, 15].includes(i) ? 'checked' : ''}> ${n} <small style="color:var(--muted)">${w}×${h}</small></label>`).join('')}</div><div class="row2"><div class="field"><label>Fit</label><select name="mode"><option value="cover">Fill (crop to shape)</option><option value="contain">Fit (show everything)</option></select></div><div class="field"><label>Letterbox colour</label><input type="color" name="bg" value="#ffffff"></div></div><div class="row2"><div class="field"><label>Format</label><select name="fmt"><option value="png">PNG</option><option value="jpeg">JPEG</option><option value="webp">WebP</option></select></div><div class="field"><label>Extra custom size (e.g. 300x250)</label><input name="custom" placeholder="optional"></div></div>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Make thumbnails', value: 1, pri: true }] });
  if (!r) return null;
  const sizes = PRESETS.filter((p, i) => r['s' + i]); const m = /^(\d+)\s*[x×]\s*(\d+)$/i.exec(r.custom || ''); if (m) sizes.push(['Custom', +m[1], +m[2]]);
  if (!sizes.length) { T.toast('Tick at least one size'); return null; }
  const src = flatten(), JSZip = await T.lib('jszip'), z = new JSZip(); const mime = 'image/' + r.fmt, ext = r.fmt === 'jpeg' ? 'jpg' : r.fmt;
  for (const [n, w, h] of sizes) {
    const c = mk(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    const k = r.mode === 'cover' ? Math.max(w / D.w, h / D.h) : Math.min(w / D.w, h / D.h);
    if (r.mode === 'contain' || r.fmt === 'jpeg') { g.fillStyle = r.bg; g.fillRect(0, 0, w, h); }
    g.drawImage(src, (w - D.w * k) / 2, (h - D.h * k) / 2, D.w * k, D.h * k);
    const b = await new Promise(res => c.toBlob(res, mime, .9));
    z.file(`${T.safeName(n).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${w}x${h}.${ext}`, b);
  }
  const ico = sizes.filter(s => s[1] === s[2] && s[1] <= 256); if (ico.length) z.file('favicon-snippet.html', ico.map(([n, w]) => `<link rel="icon" type="image/png" sizes="${w}x${w}" href="${T.safeName(n).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${w}x${w}.${ext}">`).join('\n') + '\n');
  T.toast(`Made ${sizes.length} thumbnail${sizes.length > 1 ? 's' : ''}`);
  return z.generateAsync({ type: 'blob' });
}

/* ---------- GIF / animation ---------- */
function frameList() { return layers.map((l, i) => ({ l, i })).filter(x => x.l.visible !== false || D.frames?.allLayers); }
function frameCanvas(i, mode) {
  const c = mk(D.w, D.h), g = c.getContext('2d'); if (D.matte) { g.fillStyle = D.matte; g.fillRect(0, 0, D.w, D.h); }
  if (mode === 'stack') layers.slice(0, i + 1).forEach(l => { g.globalAlpha = l.opacity; g.globalCompositeOperation = l.blend; g.drawImage(l.c, l.x, l.y); });
  else { if (mode === 'bg' && i > 0) { const b = layers[0]; g.drawImage(b.c, b.x, b.y); } const l = layers[i]; g.globalAlpha = l.opacity; g.globalCompositeOperation = l.blend; g.drawImage(l.c, l.x, l.y); }
  return c;
}
async function animPanel() {
  const fr = D.frames || (D.frames = {}); fr.mode ||= 'each'; fr.delay ||= 300; fr.width ||= Math.min(D.w, 800);
  const r = await T.modal({ title: 'Animation & GIF maker', wide: true, body: `<p>Each layer becomes a frame (bottom layer first). Add frames with “Import frames”, “Frames from video”, or by duplicating layers and changing them.</p>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) 240px;gap:16px;align-items:start"><div style="background:var(--panel2);border-radius:8px;display:grid;place-items:center;min-height:200px;padding:8px"><canvas id="aPrev" style="max-width:100%;max-height:340px;background:#fff;box-shadow:var(--shadow)"></canvas><small id="aInfo" style="color:var(--muted)"></small></div>
    <div><div class="field"><label>Frames are</label><select name="mode"><option value="each" ${fr.mode === 'each' ? 'selected' : ''}>Each layer on its own</option><option value="bg" ${fr.mode === 'bg' ? 'selected' : ''}>Each layer over the bottom layer</option><option value="stack" ${fr.mode === 'stack' ? 'selected' : ''}>Build up (layers add on)</option></select></div>
    <div class="field"><label>Frame delay (ms)</label><input name="delay" type="number" min="20" max="10000" value="${fr.delay}"></div>
    <div class="field"><label>Output width (px)</label><input name="width" type="number" min="16" max="${D.w}" value="${fr.width}"></div>
    <div class="field"><label>Loop</label><select name="loop"><option value="0">Forever</option><option value="1">Play once</option><option value="3">3 times</option></select></div>
    <label><input type="checkbox" name="boom" ${fr.boom ? 'checked' : ''}> Ping-pong (play back and forth)</label><br><label><input type="checkbox" name="hidden" ${fr.allLayers ? 'checked' : ''}> Include hidden layers</label></div></div>`,
    buttons: [{ label: 'Import frames…', value: 'imp' }, { label: 'Frames from video…', value: 'vid' }, { label: 'Close', value: null }, { label: 'Download GIF', value: 'gif', pri: true }],
    onOpen: f => { const pc = f.querySelector('#aPrev'); let k = 0; const tick = () => { const v = Object.fromEntries([...f.querySelectorAll('[name]')].map(e => [e.name, e.type === 'checkbox' ? e.checked : e.value])); fr.mode = v.mode; fr.delay = +v.delay || 300; fr.boom = v.boom; fr.allLayers = v.hidden; const list = seq(); if (!list.length) return; const i = list[k % list.length]; const c = frameCanvas(i, fr.mode); pc.width = c.width; pc.height = c.height; pc.getContext('2d').drawImage(c, 0, 0); f.querySelector('#aInfo').textContent = `Frame ${k % list.length + 1} of ${list.length}`; k++; anim.t = setTimeout(tick, layers[i].delay || fr.delay); }; anim = { t: 0 }; tick(); } });
  if (anim) clearTimeout(anim.t); anim = null;
  if (r) { fr.mode = r.mode; fr.delay = +r.delay || 300; fr.width = Math.min(D.w, Math.max(16, +r.width || D.w)); fr.loop = +r.loop; fr.boom = r.boom; fr.allLayers = r.hidden; T.changed(); }
  if (r && r.value === 'imp') { const fs = await T.pick('image/*', true); if (fs && fs.length) { for (const f of fs) await addImageLayer(await T.readURL(f), f.name.replace(/\.[^.]+$/, '')); T.toast(`Added ${fs.length} frame(s)`); } return animPanel(); }
  if (r && r.value === 'vid') { await fromVideo(); return animPanel(); }
  if (r && r.value === 'gif') { const g = await makeGIF(); if (g) T.download(T.safeName(T.rec.name) + '.gif', g, 'image/gif'); }
}
function seq() { const fr = D.frames || {}; const idx = layers.map((l, i) => i).filter(i => fr.allLayers || layers[i].visible !== false); return fr.boom && idx.length > 2 ? idx.concat(idx.slice(1, -1).reverse()) : idx; }
async function makeGIF() {
  const fr = D.frames || {}; const list = seq(); if (!list.length) { T.toast('No frames'); return null; }
  const w = Math.round(Math.min(D.w, fr.width || D.w)), h = Math.round(D.h * w / D.w);
  T.toast(`Encoding ${list.length} frame${list.length > 1 ? 's' : ''}…`, 1500); await new Promise(r => setTimeout(r, 30));
  const frames = list.map(i => { const c = list.length === 1 ? flatten() : frameCanvas(i, fr.mode || 'each'); const s = mk(w, h), g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); return { data: g.getImageData(0, 0, w, h), delay: layers[i].delay || fr.delay || 300 }; });
  return new Blob([T.encodeGIF(frames, { width: w, height: h, loop: fr.loop || 0 })], { type: 'image/gif' });
}
async function fromVideo() {
  const f = await T.pick('video/*'); if (!f) return;
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(f);
  try { await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('This browser cannot read that video')); }); } catch (e) { return T.toast(e.message); }
  const dur = v.duration || 0;
  const r = await T.modal({ title: 'Frames from video', body: `<p>${T.esc(f.name)} — ${dur.toFixed(1)} s, ${v.videoWidth}×${v.videoHeight}</p><div class="row2"><div class="field"><label>Start (s)</label><input name="s" type="number" step="0.1" min="0" max="${dur}" value="0"></div><div class="field"><label>End (s)</label><input name="e" type="number" step="0.1" min="0" max="${dur}" value="${Math.min(dur, 4).toFixed(1)}"></div></div><div class="field"><label>Frames per second</label><select name="fps"><option>5</option><option selected>10</option><option>12</option><option>15</option></select></div><p class="note">Frames replace the current layers and the canvas takes the video's shape.</p>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Grab frames', value: 1, pri: true }] });
  if (!r) return;
  const s = Math.max(0, +r.s || 0), e = Math.min(dur, Math.max(s + .1, +r.e || dur)), fps = +r.fps || 10, n = Math.min(150, Math.ceil((e - s) * fps));
  const k = Math.min(1, 960 / v.videoWidth); const W = Math.round(v.videoWidth * k), H = Math.round(v.videoHeight * k);
  const out = [];
  for (let i = 0; i < n; i++) { v.currentTime = s + i / fps; await new Promise(res => { v.onseeked = res; setTimeout(res, 1500); }); const c = mk(W, H); c.getContext('2d').drawImage(v, 0, 0, W, H); out.push({ id: T.uid(), name: 'Frame ' + (i + 1), visible: true, opacity: 1, blend: 'source-over', x: 0, y: 0, c, dirty: true }); }
  URL.revokeObjectURL(v.src);
  D.w = W; D.h = H; layers = out; active = 0; D.frames = { ...(D.frames || {}), mode: 'each', delay: Math.round(1000 / fps), width: Math.min(W, 600) }; fit(); touched('Frames from video'); T.toast(`Grabbed ${n} frames`);
}

/* ---------- send to other apps ---------- */
async function sendTo(appId) {
  const url = flatten().toDataURL('image/png'); const list = (await T.store.list()).filter(r => r.app === appId).sort((a, b) => b.updated - a.updated);
  const target = list[0];
  if (appId === 'slides') {
    if (!target) return T.newFile('slides', T.rec.name, { theme: 'paper', trans: 'fade', slides: [{ id: T.uid(), layout: 'blank', bg: '', notes: '', els: [imgEl(url)] }] });
    target.data.slides.push({ id: T.uid(), layout: 'blank', bg: '', notes: '', els: [imgEl(url)] }); target.updated = Date.now(); await T.store.put(target); T.toast(`Added as a new slide in “${target.name}”`); return T.openRec(target);
  }
  if (appId === 'web') {
    const html = `<figure data-blk="image" class="ts-wrap ts-fig"><img src="${url}" alt="${T.esc(T.rec.name)}"><figcaption>${T.esc(T.rec.name)}</figcaption></figure>`;
    if (!target) { const b = T.apps.web.blank(); b.pages[0].html += '\n' + html; return T.newFile('web', 'Untitled website', b); }
    const pg = target.data.pages[0]; pg.html = pg.html.replace(/(<footer[\s\S]*$)/, html + '\n$1'); if (!pg.html.includes(url.slice(0, 80))) pg.html += html; target.updated = Date.now(); await T.store.put(target); T.toast(`Added to the home page of “${target.name}”`); return T.openRec(target);
  }
  if (appId === 'docs') { if (!target) return T.newFile('docs', T.rec.name, { ...T.apps.docs.blank(), html: `<p><img src="${url}" style="width:100%"></p>` }); target.data.html += `<p><img src="${url}" style="width:100%"></p>`; target.updated = Date.now(); await T.store.put(target); T.toast(`Added to the end of “${target.name}”`); return T.openRec(target); }
}
const imgEl = url => { const k = Math.min(1, 860 / D.w, 480 / D.h), w = Math.round(D.w * k), h = Math.round(D.h * k); return { id: T.uid(), type: 'image', src: url, x: Math.round((960 - w) / 2), y: Math.round((540 - h) / 2), w, h }; };
async function copyImage() { try { const b = await blob('image/png'); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); T.toast('Image copied — paste it anywhere'); } catch (e) { T.toast('This browser blocked copying images. Use File → PNG instead.'); } }

/* ---------- wiring ---------- */
function wire() {
  T.$('#isTools').onclick = e => { const b = e.target.closest('[data-t]'); if (b) setTool(b.dataset.t); };
  T.$('#isPrim').oninput = e => prim = e.target.value; T.$('#isSec').oninput = e => sec = e.target.value;
  T.$('#isSwap').onclick = () => { [prim, sec] = [sec, prim]; T.$('#isPrim').value = prim; T.$('#isSec').value = sec; };
  view.addEventListener('pointerdown', down); view.addEventListener('pointermove', move); view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('pointerleave', () => { if (!drag) draw(); });
  view.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) { const r = view.getBoundingClientRect(); setZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX - r.left, e.clientY - r.top); } else { panX -= e.deltaX; panY -= e.deltaY; draw(); } }, { passive: false });
  view.addEventListener('dblclick', e => { const p = docPt(e); const hit = [...layers].reverse().find(x => x.text && x.visible && p.x >= x.x && p.y >= x.y && p.x <= x.x + x.c.width && p.y <= x.y + x.c.height); if (hit) textDialog(hit); });
  view.addEventListener('dragover', e => e.preventDefault());
  view.addEventListener('drop', async e => { e.preventDefault(); e.stopPropagation(); const fs = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/')); for (const f of fs) await addImageLayer(await T.readURL(f), f.name.replace(/\.[^.]+$/, '')); });
  T.$('#isZi').onclick = () => setZoom(zoom * 1.25); T.$('#isZo').onclick = () => setZoom(zoom / 1.25); T.$('#isFit').onclick = fit;
  T.$('.is-side').onclick = e => { const l = e.target.closest('[data-l]'); if (l) return layerCmd(l.dataset.l); const eye = e.target.closest('[data-eye]'); if (eye) { const x = layers[+eye.dataset.eye]; x.visible = !x.visible; record(x.visible ? 'Show layer' : 'Hide layer'); return panels(); } const row = e.target.closest('.is-layer'); if (row) { active = +row.dataset.i; panels(); } const h = e.target.closest('[data-h]'); if (h) { const i = +h.dataset.h; while (hist.length - 1 > i) fut.push(hist.pop()); restore(hist[hist.length - 1]); histPanel(); } const f = e.target.closest('[data-f]'); if (f) { const n = +f.dataset.f + 1; for (let k = 0; k < n; k++) { const s = fut.pop(); if (s) hist.push(s); } restore(hist[hist.length - 1]); histPanel(); } };
  T.$('.is-side').ondblclick = e => { const row = e.target.closest('.is-layer'); if (row) { const l = layers[+row.dataset.i]; l.text ? textDialog(l) : renameLayer(+row.dataset.i); } };
  document.addEventListener('keydown', keys); document.addEventListener('keyup', keyup); document.addEventListener('paste', onPaste);
  window.addEventListener('resize', fitSoon); new ResizeObserver(fitSoon).observe(view);
}
async function onPaste(e) { if (T.cur !== app || document.querySelector('.ov')) return; const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); addImageLayer(await T.readURL(f), 'Pasted image'); } }
function keyup(e) { if (e.code === 'Space') { spaceDown = false; setTool(tool); } }
function keys(e) {
  if (T.cur !== app || document.querySelector('.ov,.menu,.pal')) return; const tag = document.activeElement?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const m = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (e.code === 'Space') { if (!spaceDown) { spaceDown = true; view.style.cursor = 'grab'; } e.preventDefault(); return; }
  if (m && k === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); } if (m && k === 'y') { e.preventDefault(); return redo(); }
  if (m && k === 'a') { e.preventDefault(); sel = { x: 0, y: 0, w: D.w, h: D.h }; return draw(); } if (m && k === 'd') { e.preventDefault(); sel = null; return draw(); }
  if (m && k === 'c' && sel) { e.preventDefault(); return copySel(false); } if (m && k === 'x' && sel) { e.preventDefault(); return copySel(true); }
  if (m && k === 'j') { e.preventDefault(); return layerCmd('dup'); } if (m && e.shiftKey && k === 'n') { e.preventDefault(); return layerCmd('add'); }
  if (m && (k === '0')) { e.preventDefault(); return fit(); } if (m && (k === '=' || k === '+')) { e.preventDefault(); return setZoom(zoom * 1.25); } if (m && k === '-') { e.preventDefault(); return setZoom(zoom / 1.25); }
  if (m) return;
  if (k === 'enter' && tool === 'crop') return optCmd('applycrop');
  if (k === 'escape') { sel = null; cropR = null; return draw(); }
  if ((k === 'delete' || k === 'backspace') && sel) { e.preventDefault(); const l = L(); rasterize(l); l.c.getContext('2d').clearRect(sel.x - l.x, sel.y - l.y, sel.w, sel.h); return touched('Clear selection'); }
  if (k === '[') { opt.size = Math.max(1, Math.round(opt.size / 1.2)); return setTool(tool); } if (k === ']') { opt.size = Math.min(300, Math.round(opt.size * 1.2) + 1); return setTool(tool); }
  if (k === 'x') return T.$('#isSwap').click();
  const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (arrows && tool === 'move') { e.preventDefault(); const s = e.shiftKey ? 10 : 1, l = L(); l.x += arrows[0] * s; l.y += arrows[1] * s; return touched('Nudge layer'); }
  const t = TOOLS.find(x => x[2] === k); if (t) setTool(t[0]);
}
function ribbon() {
  const F = (k, big) => T.rb('adj', FILTERS[k].name, '', { val: k, big });
  T.ribbon([
    { name: 'Home', html: T.grp('Undo', [T.ri('undo', 'Undo (Ctrl+Z)', I.undo), T.ri('redo', 'Redo (Ctrl+Y)', I.redo)]) + T.grp('Create', [T.rb('new', 'New image…', I.plus, { big: true }), T.rb('place', 'Place image…', I.image, { big: true })]) + T.grp('Select', [T.rb('all', 'Select all'), T.rb('desel', 'Deselect'), T.rb('copysel', 'Copy to layer'), T.rb('cropsel', 'Crop to selection')]) + T.grp('Quick fixes', [F('auto', true), T.rb('rotR', 'Rotate ↻'), T.rb('rotL', 'Rotate ↺'), T.rb('flipH', 'Flip ↔'), T.rb('flipV', 'Flip ↕')]) },
    { name: 'Image', html: T.grp('Size', [T.rb('resize', 'Resize image…', '', { big: true }), T.rb('canvas', 'Canvas size…', '', { big: true }), T.rb('trim', 'Trim empty edges', '', { big: true })]) + T.grp('Layer', [T.rb('lflipH', 'Flip layer ↔'), T.rb('lflipV', 'Flip layer ↕'), T.rb('flatten', 'Flatten all layers'), T.rb('text', 'Add text', I.text)]) + T.grp('Background for export', [`<select class="rsel" data-cmd="matte" title="Background for JPEG/GIF"><option value="">Transparent</option><option value="#ffffff">White</option><option value="#000000">Black</option></select>`]) },
    { name: 'Adjust', html: T.grp('Light & colour', ['bc', 'exposure', 'hsl', 'temp'].map(k => F(k))) + T.grp('Detail', ['sharpen', 'blur', 'noise', 'vignette'].map(k => F(k))) + T.grp('Effects', ['grayscale', 'sepia', 'invert', 'posterize', 'threshold', 'pixelate'].map(k => F(k))) },
    { name: 'Create', html: T.grp('Thumbnails', [T.rb('thumbs', 'Thumbnail maker…', I.image, { big: true }), `<select class="rsel" data-cmd="preset" title="Change canvas to a preset size"><option value="">Make canvas a preset size…</option>${PRESETS.map(([n, w, h], i) => `<option value="${i}">${n} ${w}×${h}</option>`).join('')}</select>`]) + T.grp('Animation', [T.rb('anim', 'GIF maker…', I.play, { big: true }), T.rb('vid', 'GIF from video…', I.play, { big: true })]) + T.grp('Send to', [T.rb('to', 'Slides', I.slides, { val: 'slides', big: true }), T.rb('to', 'Web Studio', I.web, { val: 'web', big: true }), T.rb('to', 'Docs', I.docs, { val: 'docs', big: true }), T.rb('copyimg', 'Copy image', I.copy, { big: true })]) },
    { name: 'View', html: T.grp('Zoom', [T.rb('fit', 'Fit (Ctrl+0)'), T.rb('z100', '100%'), T.rb('z200', '200%')]) }
  ], cmd);
}
async function cmd(c, v, b) {
  switch (c) {
    case 'undo': return undo(); case 'redo': return redo();
    case 'new': return newDoc();
    case 'place': { const f = await T.pick('image/*'); if (f) addImageLayer(await T.readURL(f), f.name.replace(/\.[^.]+$/, '')); return; }
    case 'all': sel = { x: 0, y: 0, w: D.w, h: D.h }; return draw(); case 'desel': sel = null; return draw();
    case 'copysel': case 'cropsel': return optCmd(c);
    case 'adj': return adjust(v);
    case 'rotR': case 'rotL': case 'flipH': case 'flipV': case 'lflipH': case 'lflipV': case 'trim': return transform(c);
    case 'resize': return resizeDlg(false); case 'canvas': return resizeDlg(true);
    case 'flatten': return layerCmd('flatten');
    case 'text': return textDialog(null, { x: D.w * .1, y: D.h / 2 });
    case 'matte': D.matte = v || ''; T.changed(); return T.toast(v ? 'Exports get a solid background' : 'Exports keep transparency');
    case 'thumbs': { const z = await thumbDialog(); if (z) T.download(T.safeName(T.rec.name) + '-thumbnails.zip', z, 'application/zip'); return; }
    case 'preset': { const p = PRESETS[+v]; b.value = ''; if (!p) return; const [, w, h] = p; const dx = Math.round((w - D.w) / 2), dy = Math.round((h - D.h) / 2); layers.forEach(l => { l.x += dx; l.y += dy; l.dirty = true; }); D.w = w; D.h = h; fit(); return touched('Canvas → ' + p[0]); }
    case 'anim': return animPanel(); case 'vid': await fromVideo(); return;
    case 'to': return sendTo(v); case 'copyimg': return copyImage();
    case 'fit': return fit(); case 'z100': return setZoom(1); case 'z200': return setZoom(2);
  }
}
app.isBusy = () => !!drag || !!temp || !!document.querySelector('.ov');
T.register(app);
})();

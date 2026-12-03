/* Tessera Video Studio — timeline editor: clips, trims, titles, overlays, music, fades; exports video or GIF */
(() => {
const I = T.icons;
const TRACKS = [['Main video', 'v'], ['Overlay', 'v'], ['Titles', 't'], ['Music & sound', 'a']];
const SIZES = { yt: ['Widescreen 16:9 (YouTube)', 1280, 720], hd: ['Full HD 16:9', 1920, 1080], short: ['Vertical 9:16 (Shorts, Reels, TikTok)', 720, 1280], sq: ['Square 1:1', 1080, 1080], port: ['Portrait 4:5', 1080, 1350] };
const TSTYLES = { title: 'Big title', lower: 'Lower third (name & role)', caption: 'Caption / subtitle', corner: 'Corner tag', end: 'End card' };
let V, host, cvs, ctx, t = 0, playing = false, p0 = 0, t0 = 0, raf = 0, els = {}, urls = {}, selId = null, pps = 60, ac = null, srcs = {}, recDest = null, exporting = null;
const end = () => Math.max(1, ...V.clips.map(c => c.start + c.dur));
const clipAt = (track, time) => V.clips.filter(c => c.track === track && time >= c.start && time < c.start + c.dur).sort((a, b) => b.start - a.start)[0];
const med = id => V.media.find(m => m.id === id);
const fmt = s => { s = Math.max(0, s); const m = Math.floor(s / 60), x = s - m * 60; return `${m}:${x.toFixed(1).padStart(4, '0')}`; };

const app = {
  id: 'video', name: 'Video Studio', noun: 'video', color: '#7048e8',
  imports: ['mp4', 'webm', 'mov', 'm4v', 'mkv'],
  blank: () => ({ w: 1280, h: 720, fps: 30, bg: '#000000', media: [], clips: [{ id: T.uid(), track: 2, start: 0, dur: 4, text: { value: 'My video', sub: 'Drop your clips into the timeline', style: 'title', font: 'Figtree', size: 72, color: '#ffffff', bg: '#7048e8' }, fadeIn: .5, fadeOut: .5 }] }),
  exports: [{ label: 'Video (.webm / .mp4)', ext: 'webm', fn: () => exportVideo() }, { label: 'Animated GIF', ext: 'gif', fn: () => exportGif() }, { label: 'Current frame (PNG)', ext: 'png', fn: () => new Promise(r => cvs.toBlob(r, 'image/png')) }],
  getData: () => V,
  async importFile(f) { const d = app.blank(); d.clips = []; const m = await addMedia(f, d); if (m.kind !== 'audio') d.clips.push({ id: T.uid(), track: 0, media: m.id, start: 0, in: 0, dur: m.dur || 5, vol: 1, fadeIn: 0, fadeOut: 0 }); if (m.w && m.h) { const k = Math.min(1, 1920 / m.w); d.w = Math.round(m.w * k / 2) * 2; d.h = Math.round(m.h * k / 2) * 2; } return d; },
  async mount(h, d) {
    V = d && d.clips ? d : app.blank(); host = h; t = 0; playing = false; selId = null; els = {}; urls = {}; srcs = {};
    host.innerHTML = `<div class="vs"><aside class="vs-bin"><div class="vs-bh"><b>Media</b><span class="grow"></span><button type="button" class="rb" id="vsImp" title="Import video, photos or audio">${I.plus} Import</button></div><div id="vsMedia" class="vs-media"></div><p class="note" style="padding:0 10px">Drag items onto the timeline, or click one to add it to the end.</p></aside>
      <section class="vs-center"><div class="vs-stage" id="vsStage"><canvas id="vsCanvas"></canvas></div><div class="vs-ctl"><button type="button" class="rb" id="vsBack" title="Back to start">⏮</button><button type="button" class="vs-play" id="vsPlay" title="Play / pause (Space)">${I.play}</button><span class="vs-time" id="vsTime">0:00.0</span><span class="grow"></span><button type="button" class="rb" id="vsSplit" title="Split clip at playhead (S)">✂ Split</button><button type="button" class="rb" id="vsDel" title="Delete clip (Delete)">${I.trash}</button><label>Zoom <input type="range" id="vsZoom" min="10" max="240" value="${pps}"></label></div></section>
      <aside class="vs-insp" id="vsInsp"></aside>
      <div class="vs-tl" id="vsTl"><div class="vs-heads">${TRACKS.map(([n]) => `<div class="vs-head">${n}</div>`).join('')}</div><div class="vs-scroll" id="vsScroll"><div class="vs-ruler" id="vsRuler"></div>${TRACKS.map((x, i) => `<div class="vs-lane" data-tr="${i}"></div>`).join('')}<div class="vs-ph" id="vsPh"></div></div></div></div>`;
    cvs = T.$('#vsCanvas'); ctx = cvs.getContext('2d');
    ribbon(); wire(); await loadEls(); sizeCanvas(); drawBin(); drawTl(); insp(); render();
  },
  unmount() { pause(); cancelAnimationFrame(raf); document.removeEventListener('keydown', keys); Object.values(urls).forEach(u => URL.revokeObjectURL(u)); Object.values(els).forEach(e => { try { e.pause(); e.removeAttribute('src'); e.load(); } catch (x) { } }); },
  apply: async d => { V = d; await loadEls(); sizeCanvas(); drawBin(); drawTl(); insp(); render(); },
  isBusy: () => playing || !!exporting || !!document.querySelector('.vs-insp :focus,.ov')
};
async function addMedia(f, d = V) {
  const id = await T.media.put(f); const kind = f.type.startsWith('video') ? 'video' : f.type.startsWith('audio') ? 'audio' : 'image';
  const u = URL.createObjectURL(f); const m = { id, name: f.name, kind, dur: 5 };
  await new Promise(res => { if (kind === 'image') { const i = new Image(); i.onload = () => { m.w = i.naturalWidth; m.h = i.naturalHeight; res(); }; i.onerror = res; i.src = u; } else { const e = document.createElement(kind); e.preload = 'metadata'; e.onloadedmetadata = () => { m.dur = isFinite(e.duration) ? e.duration : 5; m.w = e.videoWidth; m.h = e.videoHeight; res(); }; e.onerror = res; e.src = u; setTimeout(res, 8000); } });
  URL.revokeObjectURL(u); d.media.push(m); return m;
}
async function loadEls() {
  for (const m of V.media) {
    if (els[m.id]) continue; const b = await T.media.get(m.id); if (!b) { m.missing = true; continue; } delete m.missing;
    const u = urls[m.id] = URL.createObjectURL(b);
    if (m.kind === 'image') { const i = new Image(); i.src = u; i.onload = () => render(); els[m.id] = i; }
    else { const e = document.createElement(m.kind); e.src = u; e.preload = 'auto'; e.playsInline = true; e.crossOrigin = 'anonymous'; e.onseeked = () => { if (!playing) render(); }; e.onloadeddata = () => render(); els[m.id] = e; }
  }
}
function sizeCanvas() { const st0 = T.$("#vsStage"); if (!st0 || T.cur !== app) return; cvs.width = V.w; cvs.height = V.h; const st = T.$('#vsStage'); const r = st.getBoundingClientRect(); const k = Math.min((r.width - 20) / V.w, (r.height - 20) / V.h); cvs.style.width = Math.max(50, V.w * k) + 'px'; cvs.style.height = Math.max(50, V.h * k) + 'px'; }

/* ---------- rendering ---------- */
function alphaFor(c, time) { const l = time - c.start, r = c.start + c.dur - time; let a = c.opacity ?? 1; if (c.fadeIn && l < c.fadeIn) a *= l / c.fadeIn; if (c.fadeOut && r < c.fadeOut) a *= r / c.fadeOut; return Math.max(0, Math.min(1, a)); }
function syncMedia(time, play) {
  const active = new Set();
  [0, 1, 3].forEach(tr => { const c = clipAt(tr, time); if (!c || !c.media) return; const e = els[c.media]; const m = med(c.media); if (!e || !m || m.kind === 'image') return; active.add(c.media);
    const target = (c.in || 0) + (time - c.start);
    e.volume = Math.max(0, Math.min(1, (c.vol ?? 1) * (tr === 3 ? alphaFor({ ...c, opacity: 1 }, time) : 1)));
    e.muted = !play || (c.vol === 0);
    if (play) { if (e.paused) { try { e.currentTime = target; } catch (x) { } e.play().catch(() => { }); } else if (Math.abs(e.currentTime - target) > .35) e.currentTime = target; }
    else { if (!e.paused) e.pause(); if (Math.abs(e.currentTime - target) > .04) { try { e.currentTime = target; } catch (x) { } } } });
  Object.entries(els).forEach(([id, e]) => { if (!active.has(id) && e.pause && !e.paused) e.pause(); });
}
function drawMedia(g, c, time) {
  const m = med(c.media), e = els[c.media]; if (!m || !e) { g.fillStyle = '#333'; g.fillRect(0, 0, V.w, V.h); g.fillStyle = '#bbb'; g.font = '28px Figtree'; g.textAlign = 'center'; g.fillText(m && m.missing ? 'Media missing on this device: ' + m.name : 'Loading…', V.w / 2, V.h / 2); return; }
  const sw = m.kind === 'image' ? e.naturalWidth : e.videoWidth, sh = m.kind === 'image' ? e.naturalHeight : e.videoHeight; if (!sw || !sh) return;
  g.save(); g.globalAlpha = alphaFor(c, time);
  const f = []; if (c.bright != null && c.bright !== 100) f.push(`brightness(${c.bright}%)`); if (c.sat != null && c.sat !== 100) f.push(`saturate(${c.sat}%)`); if (c.bw) f.push('grayscale(1)'); if (f.length) g.filter = f.join(' ');
  let k, w, h, x, y;
  if (c.track === 1) { const sc = c.scale ?? .35; k = Math.min(V.w / sw, V.h / sh) * sc; w = sw * k; h = sh * k; x = (c.x ?? .95) * V.w - w * (c.x ?? .95); y = (c.y ?? .92) * V.h - h * (c.y ?? .92); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; }
  else { k = c.fit === 'contain' ? Math.min(V.w / sw, V.h / sh) : Math.max(V.w / sw, V.h / sh); if (m.kind === 'image' && c.kb) { const p = (time - c.start) / c.dur; k *= 1 + .12 * p; } w = sw * k; h = sh * k; x = (V.w - w) / 2; y = (V.h - h) / 2; }
  g.drawImage(e, x, y, w, h); g.restore();
}
function drawTitle(g, c, time) {
  const tx = c.text || {}; const a = alphaFor(c, time); const p = Math.min(1, (time - c.start) / .5); const ease = 1 - (1 - p) ** 3;
  const S = V.h / 720; const size = (tx.size || 64) * S; g.save(); g.globalAlpha = a; g.textBaseline = 'middle';
  const font = (w, s) => `${w} ${s}px '${tx.font || 'Figtree'}', sans-serif`;
  if (tx.style === 'lower') { const x = 60 * S - (1 - ease) * 40 * S, y = V.h - 150 * S; g.font = font(800, size * .6); const w1 = g.measureText(tx.value || '').width; g.font = font(500, size * .38); const w2 = g.measureText(tx.sub || '').width; const bw = Math.max(w1, w2) + 48 * S;
    g.fillStyle = tx.bg || '#7048e8'; g.fillRect(x, y, bw, size * 1.25); g.fillStyle = '#fff'; g.fillRect(x, y, 6 * S, size * 1.25); g.fillStyle = tx.color || '#fff'; g.textAlign = 'left'; g.font = font(800, size * .6); g.fillText(tx.value || '', x + 24 * S, y + size * .4); g.font = font(500, size * .38); g.globalAlpha = a * .85; g.fillText(tx.sub || '', x + 24 * S, y + size * .9); }
  else if (tx.style === 'caption') { g.font = font(700, size * .5); g.textAlign = 'center'; const lines = (tx.value || '').split('\n'); const lh = size * .65; lines.forEach((l, i) => { const y = V.h - 70 * S - (lines.length - 1 - i) * lh; const w = g.measureText(l).width + 28 * S; g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(V.w / 2 - w / 2, y - lh / 2, w, lh); g.fillStyle = tx.color || '#fff'; g.fillText(l, V.w / 2, y); }); }
  else if (tx.style === 'corner') { g.font = font(800, size * .4); const w = g.measureText(tx.value || '').width + 32 * S; g.fillStyle = tx.bg || '#7048e8'; g.fillRect(V.w - w - 30 * S, 30 * S, w, size * .7); g.fillStyle = tx.color || '#fff'; g.textAlign = 'center'; g.fillText(tx.value || '', V.w - w / 2 - 30 * S, 30 * S + size * .35); }
  else { const end = tx.style === 'end'; if (end || tx.bgFull) { g.fillStyle = tx.bg || '#7048e8'; g.globalAlpha = a * (end ? 1 : .85); g.fillRect(0, 0, V.w, V.h); g.globalAlpha = a; }
    g.textAlign = 'center'; const y = V.h / 2 + (1 - ease) * 30 * S; g.fillStyle = tx.color || '#fff'; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = end ? 0 : 18 * S; g.font = font(800, size); wrap(g, tx.value || '', V.w / 2, y - (tx.sub ? size * .35 : 0), V.w * .85, size * 1.1); if (tx.sub) { g.font = font(500, size * .42); g.globalAlpha = a * .9; g.fillText(tx.sub, V.w / 2, y + size * .6); } }
  g.restore();
}
function wrap(g, s, x, y, maxW, lh) { const words = s.split(' '); const lines = []; let line = ''; for (const w of words) { const test = line ? line + ' ' + w : w; if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; } lines.push(line); lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * lh)); }
function frame(g, time) {
  g.save(); g.fillStyle = V.bg || '#000'; g.fillRect(0, 0, V.w, V.h);
  const main = clipAt(0, time); if (main) drawMedia(g, main, time);
  const ov = clipAt(1, time); if (ov) drawMedia(g, ov, time);
  V.clips.filter(c => c.track === 2 && time >= c.start && time < c.start + c.dur).forEach(c => drawTitle(g, c, time));
  g.restore();
}
function render() { if (!cvs) return; syncMedia(t, playing); frame(ctx, t); const tt = T.$('#vsTime'); if (tt) tt.textContent = `${fmt(t)} / ${fmt(end())}`; const ph = T.$('#vsPh'); if (ph) ph.style.left = (t * pps) + 'px'; }
function loop() { if (!playing) return; t = t0 + (performance.now() - p0) / 1000; if (t >= end()) { if (exporting) return exporting.done(); t = end(); pause(); render(); return; } render(); const sc = T.$('#vsScroll'); if (sc && !exporting) { const x = t * pps; if (x > sc.scrollLeft + sc.clientWidth - 60) sc.scrollLeft = x - 80; } raf = requestAnimationFrame(loop); }
function audioGraph() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); Object.entries(els).forEach(([id, e]) => { if (e.tagName === 'IMG' || srcs[id]) return; try { const s = ac.createMediaElementSource(e); s.connect(ac.destination); srcs[id] = s; } catch (x) { } }); }
function play() { if (playing) return pause(); audioGraph(); if (t >= end() - .05) t = 0; playing = true; t0 = t; p0 = performance.now(); T.$('#vsPlay').innerHTML = '❚❚'; loop(); }
function pause() { playing = false; cancelAnimationFrame(raf); Object.values(els).forEach(e => e.pause && e.pause()); const b = T.$('#vsPlay'); if (b) b.innerHTML = I.play; }
function seek(s) { const was = playing; if (was) pause(); t = Math.max(0, Math.min(end(), s)); render(); if (was) play(); }

/* ---------- bin + timeline ---------- */
function drawBin() {
  const el = T.$('#vsMedia'); if (!el) return;
  el.innerHTML = V.media.length ? V.media.map(m => `<div class="vs-mi" draggable="true" data-m="${m.id}" title="${T.esc(m.name)}"><span class="k ${m.kind}">${m.kind === 'video' ? '▶' : m.kind === 'audio' ? '♪' : '▣'}</span><span class="n"></span><small>${m.missing ? 'missing' : m.kind === 'image' ? 'photo' : fmt(m.dur)}</small></div>`).join('') : '<div class="empty">Import clips, photos and music to begin.</div>';
  T.$$('.vs-mi', el).forEach((d, i) => d.querySelector('.n').textContent = V.media[i].name);
}
function drawTl() {
  const sc = T.$('#vsScroll'); if (!sc) return; const W = Math.max(sc.clientWidth, (end() + 10) * pps);
  T.$('#vsRuler').style.width = W + 'px'; T.$$('.vs-lane').forEach(l => l.style.width = W + 'px');
  const step = pps > 120 ? 1 : pps > 40 ? 2 : pps > 20 ? 5 : 10;
  T.$('#vsRuler').innerHTML = Array.from({ length: Math.ceil(W / pps / step) + 1 }, (_, i) => `<span style="left:${i * step * pps}px">${fmt(i * step).replace(/\.0$/, '')}</span>`).join('');
  T.$$('.vs-lane').forEach(l => { const tr = +l.dataset.tr; l.innerHTML = V.clips.filter(c => c.track === tr).map(c => { const m = med(c.media); const label = c.text ? (c.text.value || 'Title') : m ? m.name : 'Clip'; return `<div class="vs-clip ${TRACKS[tr][1]} ${c.id === selId ? 'on' : ''} ${m && m.missing ? 'miss' : ''}" data-c="${c.id}" style="left:${c.start * pps}px;width:${Math.max(6, c.dur * pps)}px"><span class="h l"></span><span class="lbl"></span>${c.fadeIn ? `<i class="fi" style="width:${c.fadeIn * pps}px"></i>` : ''}${c.fadeOut ? `<i class="fo" style="width:${c.fadeOut * pps}px"></i>` : ''}<span class="h r"></span></div>`; }).join('');
    T.$$('.vs-clip', l).forEach(d => { const c = V.clips.find(x => x.id === d.dataset.c); const m = med(c.media); d.querySelector('.lbl').textContent = c.text ? (c.text.value || 'Title') : m ? m.name : 'Clip'; }); });
  render();
}
function snapTime(s, ignore) { const pts = [0, t, ...V.clips.filter(c => c.id !== ignore).flatMap(c => [c.start, c.start + c.dur])]; for (const p of pts) if (Math.abs(p - s) * pps < 8) return p; return s; }
function insp() {
  const el = T.$('#vsInsp'); const c = V.clips.find(x => x.id === selId);
  if (!c) { el.innerHTML = `<h4>Project</h4><div class="field"><label>Shape</label><select id="iSize">${Object.entries(SIZES).map(([k, [n, w, h]]) => `<option value="${k}" ${w === V.w && h === V.h ? 'selected' : ''}>${n}</option>`).join('')}<option value="" ${Object.values(SIZES).some(([, w, h]) => w === V.w && h === V.h) ? '' : 'selected'}>Custom ${V.w}×${V.h}</option></select></div><div class="field"><label>Background</label><input type="color" id="iBg" value="${V.bg || '#000000'}"></div><p class="note">Click a clip in the timeline to trim it, fade it, add filters or edit its text. Space plays, S splits, Delete removes, ← → step a frame.</p><h4>Length</h4><p>${fmt(end())}</p>`;
    T.$('#iSize').onchange = e => { const s = SIZES[e.target.value]; if (s) { V.w = s[1]; V.h = s[2]; sizeCanvas(); render(); T.changed(); } };
    T.$('#iBg').oninput = e => { V.bg = e.target.value; render(); T.changed(); }; return; }
  const m = med(c.media); const f = (lbl, k, val, type = 'number', ex = '') => `<div class="field"><label>${lbl}</label><input data-k="${k}" type="${type}" value="${T.esc(val)}" ${ex}></div>`;
  let h = `<h4>${c.text ? 'Title' : m ? T.esc(m.kind[0].toUpperCase() + m.kind.slice(1)) : 'Clip'}</h4><div class="row2">${f('Starts (s)', 'start', +c.start.toFixed(2), 'number', 'step="0.1" min="0"')}${f('Length (s)', 'dur', +c.dur.toFixed(2), 'number', 'step="0.1" min="0.1"')}</div><div class="row2">${f('Fade in (s)', 'fadeIn', c.fadeIn || 0, 'number', 'step="0.1" min="0"')}${f('Fade out (s)', 'fadeOut', c.fadeOut || 0, 'number', 'step="0.1" min="0"')}</div>`;
  if (c.text) { const x = c.text; h += `<div class="field"><label>Text</label><textarea data-k="text.value" style="font-family:inherit;font-size:15px;min-height:60px">${T.esc(x.value || '')}</textarea></div>${x.style === 'caption' || x.style === 'corner' ? '' : f('Second line', 'text.sub', x.sub || '', 'text')}<div class="field"><label>Style</label><select data-k="text.style">${Object.entries(TSTYLES).map(([k, n]) => `<option value="${k}" ${k === x.style ? 'selected' : ''}>${n}</option>`).join('')}</select></div><div class="row2"><div class="field"><label>Font</label><select data-k="text.font">${['Figtree', 'Space Grotesk', 'Source Serif 4', 'Lora', 'Caveat', 'IBM Plex Mono'].map(o => `<option ${o === x.font ? 'selected' : ''}>${o}</option>`).join('')}</select></div>${f('Size', 'text.size', x.size || 64, 'number', 'min="10" max="300"')}</div><div class="row2">${f('Text colour', 'text.color', x.color || '#ffffff', 'color')}${f('Accent', 'text.bg', x.bg || '#7048e8', 'color')}</div><label><input type="checkbox" data-k="text.bgFull" ${x.bgFull ? 'checked' : ''}> Colour behind title</label>`; }
  if (m && m.kind !== 'audio') h += `<div class="row2">${f('Brightness %', 'bright', c.bright ?? 100, 'number', 'min="0" max="300"')}${f('Saturation %', 'sat', c.sat ?? 100, 'number', 'min="0" max="300"')}</div><label><input type="checkbox" data-k="bw" ${c.bw ? 'checked' : ''}> Black & white</label>${c.track === 0 ? `<div class="field"><label>Framing</label><select data-k="fit"><option value="cover">Fill the frame</option><option value="contain" ${c.fit === 'contain' ? 'selected' : ''}>Show whole picture</option></select></div>${m.kind === 'image' ? `<label><input type="checkbox" data-k="kb" ${c.kb ? 'checked' : ''}> Slow zoom (Ken Burns)</label>` : ''}` : `<div class="row2">${f('Size %', 'scaleP', Math.round((c.scale ?? .35) * 100), 'number', 'min="5" max="100"')}${f('Opacity %', 'opP', Math.round((c.opacity ?? 1) * 100), 'number', 'min="0" max="100"')}</div><div class="field"><label>Position</label><select data-k="pos"><option value="br">Bottom right</option><option value="bl">Bottom left</option><option value="tr">Top right</option><option value="tl">Top left</option><option value="c">Center</option></select></div>`}`;
  if (m && m.kind !== 'image') h += f('Volume %', 'volP', Math.round((c.vol ?? 1) * 100), 'number', 'min="0" max="200"') + (m.kind === 'video' ? `<p class="note">Trim the start with the clip's left edge in the timeline.</p>` : '');
  h += `<div class="row2" style="margin-top:10px"><button type="button" class="btn" id="iDup">Duplicate</button><button type="button" class="btn danger" id="iDel">Delete</button></div>`;
  el.innerHTML = h;
  el.oninput = el.onchange = e => { const x = e.target.closest('[data-k]'); if (!x) return; const k = x.dataset.k; let v = x.type === 'checkbox' ? x.checked : x.type === 'number' ? +x.value : x.value;
    if (k.startsWith('text.')) c.text[k.slice(5)] = v; else if (k === 'scaleP') c.scale = v / 100; else if (k === 'opP') c.opacity = v / 100; else if (k === 'volP') c.vol = v / 100; else if (k === 'pos') { const p = { br: [.95, .92], bl: [.05, .92], tr: [.95, .08], tl: [.05, .08], c: [.5, .5] }[v]; c.x = p[0]; c.y = p[1]; } else if (k === 'dur') c.dur = Math.max(.1, maxDur(c, v)); else c[k] = v;
    T.changed(); if (e.type === 'change' || x.type === 'color' || x.type === 'range') drawTl(); else render(); };
  T.$('#iDup').onclick = () => { const n = { ...structuredClone(c), id: T.uid(), start: c.start + c.dur }; V.clips.push(n); selId = n.id; T.changed(); drawTl(); insp(); };
  T.$('#iDel').onclick = () => del();
}
const maxDur = (c, v) => { const m = med(c.media); return m && m.kind !== 'image' ? Math.min(v, m.dur - (c.in || 0)) : v; };
function del() { if (!selId) return; V.clips = V.clips.filter(c => c.id !== selId); selId = null; T.changed(); drawTl(); insp(); }
function split() { const c = V.clips.find(x => x.id === selId) || [0, 1, 2, 3].map(tr => clipAt(tr, t)).find(Boolean); if (!c || t <= c.start + .05 || t >= c.start + c.dur - .05) return T.toast('Move the playhead over a clip to split it'); const cut = t - c.start; const b = { ...structuredClone(c), id: T.uid(), start: t, in: (c.in || 0) + cut, dur: c.dur - cut, fadeIn: 0 }; c.dur = cut; c.fadeOut = 0; V.clips.push(b); selId = b.id; T.changed(); drawTl(); insp(); }
function addClip(m, track, start) {
  track ??= m.kind === 'audio' ? 3 : 0;
  if (start == null) start = Math.max(0, ...V.clips.filter(c => c.track === track).map(c => c.start + c.dur));
  const c = { id: T.uid(), track, media: m.id, start, in: 0, dur: m.kind === 'image' ? 4 : m.dur, vol: 1, fadeIn: 0, fadeOut: 0 }; if (m.kind === 'image' && track === 0) c.kb = true; if (track === 1) { c.scale = .35; c.x = .95; c.y = .92; }
  V.clips.push(c); selId = c.id; T.changed(); drawTl(); insp();
}
function addTitle(style) { const tx = { value: style === 'lower' ? 'Your Name' : style === 'caption' ? 'Type the words that are spoken here' : style === 'corner' ? 'LIVE' : style === 'end' ? 'Thanks for watching' : 'Title', sub: style === 'lower' ? 'Creator · Channel' : style === 'end' ? 'Subscribe for more' : '', style, font: 'Figtree', size: style === 'title' || style === 'end' ? 80 : 64, color: '#ffffff', bg: '#7048e8' };
  const c = { id: T.uid(), track: 2, start: style === 'end' ? end() : t, dur: style === 'caption' ? 3 : 4, text: tx, fadeIn: .4, fadeOut: .4 }; V.clips.push(c); selId = c.id; T.changed(); drawTl(); insp(); seek(c.start + .6); }
async function importMedia(files) { files = files || await T.pick('video/*,image/*,audio/*', true); if (!files || !files.length) return []; T.toast('Importing…', 1200); const out = []; for (const f of files) out.push(await addMedia(f)); await loadEls(); drawBin(); T.changed(); return out; }
function wire() {
  T.$('#vsImp').onclick = () => importMedia();
  T.$('#vsPlay').onclick = play; T.$('#vsBack').onclick = () => seek(0); T.$('#vsSplit').onclick = split; T.$('#vsDel').onclick = del;
  T.$('#vsZoom').oninput = e => { pps = +e.target.value; drawTl(); };
  const bin = T.$('#vsMedia');
  bin.ondragstart = e => { const d = e.target.closest('[data-m]'); if (d) e.dataTransfer.setData('text/x-vs-media', d.dataset.m); };
  bin.onclick = e => { const d = e.target.closest('[data-m]'); if (d) addClip(med(d.dataset.m)); };
  bin.oncontextmenu = e => { const d = e.target.closest('[data-m]'); if (!d) return; e.preventDefault(); T.menu(d, [{ label: 'Add to main track', fn: () => addClip(med(d.dataset.m), 0) }, { label: 'Add as overlay', fn: () => addClip(med(d.dataset.m), 1) }, { label: 'Add as music', fn: () => addClip(med(d.dataset.m), 3) }, '-', { label: 'Remove from project', fn: () => { V.media = V.media.filter(m => m.id !== d.dataset.m); V.clips = V.clips.filter(c => c.media !== d.dataset.m); T.changed(); drawBin(); drawTl(); } }]); };
  const sc = T.$('#vsScroll');
  sc.ondragover = e => e.preventDefault();
  sc.ondrop = async e => { e.preventDefault(); e.stopPropagation(); const lane = e.target.closest('.vs-lane'); const r = sc.getBoundingClientRect(); const s = Math.max(0, (e.clientX - r.left + sc.scrollLeft) / pps); const id = e.dataTransfer.getData('text/x-vs-media'); const tr = lane ? +lane.dataset.tr : null;
    if (id) return addClip(med(id), tr === 2 ? 0 : tr, snapTime(s)); const ms = await importMedia([...e.dataTransfer.files]); ms.forEach((m, i) => addClip(m, tr === 2 ? null : tr, i ? undefined : snapTime(s))); };
  sc.onmousedown = e => {
    const r = sc.getBoundingClientRect(); const x2t = cx => Math.max(0, (cx - r.left + sc.scrollLeft) / pps);
    const clipEl = e.target.closest('.vs-clip');
    if (!clipEl) { if (e.target.closest('.vs-ruler,.vs-lane')) { selId = null; insp(); drawTl(); seek(x2t(e.clientX)); const mv = m => seek(x2t(m.clientX)); const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); }; addEventListener('mousemove', mv); addEventListener('mouseup', up); } return; }
    e.preventDefault(); const c = V.clips.find(x => x.id === clipEl.dataset.c); if (selId !== c.id) { selId = c.id; insp(); T.$$('.vs-clip').forEach(d => d.classList.toggle('on', d.dataset.c === selId)); }
    const mode = e.target.classList.contains('l') ? 'l' : e.target.classList.contains('r') ? 'r' : 'm'; const s0 = x2t(e.clientX), o = { start: c.start, dur: c.dur, in: c.in || 0, track: c.track }; const m = med(c.media); let moved = false;
    const mv = ev => { moved = true; const d = x2t(ev.clientX) - s0;
      if (mode === 'm') { c.start = Math.max(0, snapTime(o.start + d, c.id)); const lane = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.vs-lane'); if (lane) { const nt = +lane.dataset.tr; const ok = c.text ? nt === 2 : m && m.kind === 'audio' ? nt === 3 : nt !== 2; if (ok) c.track = nt; } }
      if (mode === 'r') c.dur = Math.max(.1, maxDur(c, snapTime(o.start + o.dur + d, c.id) - c.start));
      if (mode === 'l') { let ns = Math.min(o.start + o.dur - .1, Math.max(0, snapTime(o.start + d, c.id))); let ni = o.in + (ns - o.start); if (m && m.kind !== 'image' && !c.text && ni < 0) { ns -= ni; ni = 0; } c.start = ns; if (!c.text && m && m.kind !== 'image') c.in = ni; c.dur = o.start + o.dur - ns; }
      drawTl(); };
    const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); if (moved) { T.changed(); insp(); } };
    addEventListener('mousemove', mv); addEventListener('mouseup', up);
  };
  document.addEventListener('keydown', keys);
  new ResizeObserver(T.debounce(() => { sizeCanvas(); drawTl(); }, 80)).observe(T.$('#vsStage'));
}
function keys(e) {
  if (T.cur !== app || document.querySelector('.ov,.pal') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); return play(); }
  const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey) return;
  if (k === 's') return split(); if (k === 'delete' || k === 'backspace') { e.preventDefault(); return del(); }
  if (k === 'arrowleft') { e.preventDefault(); return seek(t - (e.shiftKey ? 1 : 1 / (V.fps || 30))); } if (k === 'arrowright') { e.preventDefault(); return seek(t + (e.shiftKey ? 1 : 1 / (V.fps || 30))); }
  if (k === 'home') return seek(0); if (k === 'end') return seek(end());
}

/* ---------- export ---------- */
async function exportVideo() {
  if (!V.clips.length) { T.toast('Add something to the timeline first'); return null; }
  if (!cvs.captureStream || typeof MediaRecorder === 'undefined') { T.toast('This browser cannot record video. Try Chrome, Edge or Firefox.'); return null; }
  const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const mime = types.find(x => MediaRecorder.isTypeSupported(x)) || 'video/webm';
  const ok = await T.modal({ title: 'Export video', body: `<p>Tessera plays your video once from start to finish while it records (about ${fmt(end())}). Keep this tab visible until it finishes.</p><p class="note">Format: ${mime.startsWith('video/mp4') ? 'MP4' : 'WebM'} at ${V.w}×${V.h}.</p>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Start export', value: 1, pri: true }] });
  if (!ok) return null;
  pause(); audioGraph(); recDest = ac.createMediaStreamDestination(); Object.values(srcs).forEach(s => s.connect(recDest));
  const stream = cvs.captureStream(V.fps || 30); recDest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
  const chunks = []; const r = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: V.w * V.h * 6 }); r.ondataavailable = e => e.data.size && chunks.push(e.data);
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = `<div class="modal"><h3>Exporting video…</h3><div class="mb"><div class="vs-bar"><i id="vsProg"></i></div><p id="vsPt">0%</p></div><div class="mf"><button type="button" class="btn" id="vsCancel">Cancel</button></div></div>`; document.body.appendChild(ov);
  return new Promise(res => {
    let cancelled = false; T.$('#vsCancel').onclick = () => { cancelled = true; exporting.done(); };
    const tick = setInterval(() => { const p = Math.min(100, t / end() * 100); T.$('#vsProg').style.width = p + '%'; T.$('#vsPt').textContent = Math.round(p) + '%'; }, 200);
    exporting = { done: () => { pause(); clearInterval(tick); r.stop(); } };
    r.onstop = () => { Object.values(srcs).forEach(s => { try { s.disconnect(recDest); } catch (x) { } }); exporting = null; ov.remove(); t = 0; render(); if (cancelled) return res(null); const b = new Blob(chunks, { type: mime.split(';')[0] }); const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm'; T.download(T.safeName(T.rec.name) + '.' + ext, b); T.toast('Video exported'); res(null); };
    t = 0; render(); setTimeout(() => { r.start(250); play(); }, 400);
  });
}
const seekAll = time => Promise.all([0, 1].map(tr => { const c = clipAt(tr, time); if (!c || !c.media) return; const e = els[c.media]; const m = med(c.media); if (!e || !m || m.kind !== 'video') return; const target = (c.in || 0) + (time - c.start); if (Math.abs(e.currentTime - target) < .01) return; return new Promise(r => { const done = () => { e.removeEventListener('seeked', done); r(); }; e.addEventListener('seeked', done); e.currentTime = target; setTimeout(done, 1500); }); }));
async function exportGif() {
  const r = await T.modal({ title: 'Export GIF', body: `<div class="row2"><div class="field"><label>Width (px)</label><input name="w" type="number" value="${Math.min(480, V.w)}" min="80" max="${V.w}"></div><div class="field"><label>Frames per second</label><select name="fps"><option>8</option><option selected>10</option><option>15</option></select></div></div><div class="row2"><div class="field"><label>From (s)</label><input name="a" type="number" step="0.1" value="${+t.toFixed(1)}" min="0"></div><div class="field"><label>To (s)</label><input name="b" type="number" step="0.1" value="${+Math.min(end(), t + 4).toFixed(1)}"></div></div><p class="note">GIFs work best under 10 seconds. Sound is not included.</p>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Make GIF', value: 1, pri: true }] });
  if (!r) return null; pause();
  const w = Math.max(80, Math.min(V.w, +r.w || 480)), h = Math.round(V.h * w / V.w), fps = +r.fps || 10, a = Math.max(0, +r.a || 0), b = Math.min(end(), Math.max(a + .1, +r.b || a + 4)); const n = Math.min(300, Math.ceil((b - a) * fps));
  const full = document.createElement('canvas'); full.width = V.w; full.height = V.h; const fg = full.getContext('2d'); const sm = document.createElement('canvas'); sm.width = w; sm.height = h; const sg = sm.getContext('2d', { willReadFrequently: true }); const frames = [];
  for (let i = 0; i < n; i++) { const time = a + i / fps; await seekAll(time); frame(fg, time); sg.drawImage(full, 0, 0, w, h); frames.push({ data: sg.getImageData(0, 0, w, h), delay: 1000 / fps }); if (i % 10 === 0) T.toast(`Frame ${i + 1} of ${n}`, 600); }
  t = a; render();
  return new Blob([T.encodeGIF(frames, { width: w, height: h, loop: 0, transparent: false })], { type: 'image/gif' });
}
async function frameToImage() { const u = cvs.toDataURL('image/png'); await T.newFile('image', T.rec.name + ' frame', { w: V.w, h: V.h, frames: {}, layers: [{ id: T.uid(), name: 'Frame', visible: true, opacity: 1, blend: 'source-over', x: 0, y: 0, src: u }] }); T.toast('Frame opened in Image Studio — make it a thumbnail'); }
function ribbon() {
  T.ribbon([
    { name: 'Home', html: T.grp('Media', [T.rb('imp', 'Import media', I.open, { big: true })]) + T.grp('Edit', [T.rb('split', 'Split (S)', '✂'), T.rb('del', 'Delete', I.trash), T.rb('play', 'Play / pause', I.play)]) + T.grp('Titles', Object.entries(TSTYLES).map(([k, n]) => T.rb('title', n, I.text, { val: k }))) },
    { name: 'Project', html: T.grp('Shape', Object.entries(SIZES).map(([k, [n]]) => T.rb('size', n.split(' (')[0], '', { val: k }))) + T.grp('Make', [T.rb('thumb', 'Frame → thumbnail', I.image, { big: true }), T.rb('file:exp0', 'Export video', I.save, { big: true }), T.rb('file:exp1', 'Export GIF', I.save, { big: true })]) }
  ], (c, v) => {
    if (c === 'imp') return importMedia(); if (c === 'split') return split(); if (c === 'del') return del(); if (c === 'play') return play();
    if (c === 'title') return addTitle(v); if (c === 'size') { const s = SIZES[v]; V.w = s[1]; V.h = s[2]; sizeCanvas(); render(); insp(); return T.changed(); }
    if (c === 'thumb') return frameToImage();
  });
}
T.register(app);
})();

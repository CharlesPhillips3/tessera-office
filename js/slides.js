/* Tessera Slides — slide editor, presenter, pptx export/import */
(() => {
const I = T.icons;
const W = 960, H = 540;
const THEMES = {
  paper: { name: 'Paper', bg: '#ffffff', fg: '#1d2129', accent: '#e2552d', title: 'Figtree', body: 'Figtree' },
  ink: { name: 'Ink', bg: '#14171f', fg: '#eef0f5', accent: '#5ec2a8', title: 'Space Grotesk', body: 'Figtree' },
  meadow: { name: 'Meadow', bg: '#eef5ea', fg: '#1f3322', accent: '#2f7d32', title: 'Lora', body: 'Figtree' },
  harbor: { name: 'Harbor', bg: '#0e3a5c', fg: '#ffffff', accent: '#ffb400', title: 'Figtree', body: 'Figtree' },
  ember: { name: 'Ember', bg: '#fff4ec', fg: '#3a1d12', accent: '#d2461b', title: 'Source Serif 4', body: 'Source Serif 4' },
  slate: { name: 'Slate', bg: '#e9ecf1', fg: '#20242c', accent: '#3f51e0', title: 'Space Grotesk', body: 'Figtree' }
};
const SHAPES = { rect: 'Rectangle', round: 'Rounded', ellipse: 'Oval', triangle: 'Triangle', arrow: 'Arrow', star: 'Star', line: 'Line' };
let deck, cur = 0, selId = null, editingId = null, host, canvas, stageEl, scale = 1, ro, undoS = [], redoS = [], lastSnap = '', elClip = null, elClipText = '', sorter = false, dragFrom = null;
const SLIDE_CSS = `.slide{position:relative;width:960px;height:540px;overflow:hidden;background:#fff}.sl-el{position:absolute;box-sizing:border-box}.tx{width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box;word-wrap:break-word}.tx>*{margin:0}.sl-el svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}img{width:100%;height:100%;object-fit:contain;display:block}.sl-foot{position:absolute;left:40px;right:40px;bottom:14px;display:flex;gap:16px;font:14px Figtree,sans-serif;opacity:.65}.sl-foot span:nth-child(2){flex:1;text-align:center}`;
const PALETTE = ['#3f51e0', '#138a5b', '#c98a0b', '#7b4fd6', '#0f8aa8', '#d2461b', '#6b7280'];
const palette = () => [th().accent, ...PALETTE.filter(c => c.toLowerCase() !== th().accent.toLowerCase())];
const th = () => THEMES[deck && deck.theme] || THEMES.paper;
const slide = () => deck.slides[cur];
const elById = id => slide().els.find(e => e.id === id);

function layoutEls(layout) {
  const t = th(); const title = (y, h, size, txt) => ({ id: T.uid(), type: 'text', x: 60, y, w: 840, h, size, bold: true, font: 'title', color: '', align: 'left', html: `<p>${txt}</p>`, ph: 'title' });
  if (layout === 'title') return [{ ...title(170, 110, 54, 'Click to add title'), align: 'center' }, { id: T.uid(), type: 'text', x: 120, y: 300, w: 720, h: 60, size: 24, color: '', align: 'center', html: '<p>Click to add subtitle</p>', ph: 'sub' }];
  if (layout === 'content') return [title(36, 80, 38, 'Click to add title'), { id: T.uid(), type: 'text', x: 60, y: 130, w: 840, h: 360, size: 24, color: '', align: 'left', html: '<ul><li>First point</li><li>Second point</li><li>Third point</li></ul>', ph: 'body' }];
  if (layout === 'two') return [title(36, 80, 38, 'Click to add title'), { id: T.uid(), type: 'text', x: 60, y: 130, w: 400, h: 360, size: 22, html: '<ul><li>Left column</li></ul>', align: 'left' }, { id: T.uid(), type: 'text', x: 500, y: 130, w: 400, h: 360, size: 22, html: '<ul><li>Right column</li></ul>', align: 'left' }];
  if (layout === 'section') return [{ id: T.uid(), type: 'shape', shape: 'rect', x: 60, y: 250, w: 120, h: 8, fill: 'accent', stroke: 'none', html: '' }, { ...title(150, 90, 48, 'Section title') }, { id: T.uid(), type: 'text', x: 60, y: 280, w: 840, h: 60, size: 22, html: '<p>Short description</p>', align: 'left' }];
  if (layout === 'quote') return [{ id: T.uid(), type: 'text', x: 110, y: 140, w: 740, h: 200, size: 36, font: 'title', align: 'center', html: '<p>“A line worth remembering goes here.”</p>' }, { id: T.uid(), type: 'text', x: 110, y: 360, w: 740, h: 50, size: 20, align: 'center', html: '<p>— Speaker name</p>' }];
  return [];
}
const newSlide = layout => ({ id: T.uid(), layout, bg: '', notes: '', els: layoutEls(layout) });

const app = {
  id: 'slides', name: 'Slides', noun: 'presentation', color: '#e2552d',
  imports: ['pptx'],
  blank: () => ({ theme: 'paper', trans: 'fade', slides: [newSlide('title'), newSlide('content')] }),
  exports: [
    { label: 'PowerPoint (.pptx)', ext: 'pptx', fn: toPptx },
    { label: 'Web slideshow (.html)', ext: 'html', mime: 'text/html', fn: toHTML }
  ],
  print: () => T.printHTML(`<style>@page{size:10in 5.625in;margin:0}body{margin:0}.slide{position:relative;width:960px;height:540px;overflow:hidden;page-break-after:always}.sl-el{position:absolute}.tx>*{margin:0}svg{position:absolute;inset:0;width:100%;height:100%}img{width:100%;height:100%;object-fit:contain}</style>` + deck.slides.map((s, i) => slideHTML(s, false)).join(''), T.rec.name),
  getData: () => { syncEditing(); return deck; },
  async importFile(f) { return fromPptx(await T.readBuf(f)); },
  mount(h, d) {
    deck = d && d.slides ? d : app.blank(); host = h; cur = 0; selId = null; editingId = null;
    undoS = []; redoS = []; lastSnap = JSON.stringify(deck); sorter = false;
    host.innerHTML = `<div class="sl-wrap"><div class="sl-sorter" id="slSorter"></div><div class="sl-thumbs" id="slThumbs"></div><div class="sl-main"><div class="sl-stage" id="slStage"><div class="sl-canvas" id="slCanvas"></div></div><textarea class="sl-notes" id="slNotes" placeholder="Speaker notes — only you see these"></textarea></div></div><div class="status"><span id="slInfo"></span><span class="grow"></span><span>Double-click text to edit · Delete removes · arrows nudge</span></div>`;
    stageEl = T.$('#slStage'); canvas = T.$('#slCanvas');
    ribbon(); render();
    ro = new ResizeObserver(fit); ro.observe(stageEl);
    stageEl.addEventListener('mousedown', down);
    stageEl.addEventListener('dblclick', dbl);
    document.addEventListener('keydown', keys);
    T.$('#slNotes').oninput = e => { slide().notes = e.target.value; T.changed(); recSoon(); };
    dnd(T.$('#slThumbs')); dnd(T.$('#slSorter'));
    T.$('#slSorter').onclick = e => { const t = e.target.closest('.sl-th'); if (t) { cur = +t.dataset.i; T.$$('#slSorter .sl-th').forEach(x => x.classList.toggle('on', x === t)); } };
    T.$('#slSorter').ondblclick = e => { const t = e.target.closest('.sl-th'); if (t) { cur = +t.dataset.i; setSorter(false); } };
    document.addEventListener('copy', onCopy); document.addEventListener('cut', onCut); document.addEventListener('paste', onPaste);
    T.$('#slThumbs').onclick = e => { const t = e.target.closest('.sl-th'); if (t) { syncEditing(); cur = +t.dataset.i; selId = null; render(); } };
    T.$('#slThumbs').oncontextmenu = e => { const t = e.target.closest('.sl-th'); if (!t) return; e.preventDefault(); cur = +t.dataset.i; render(); T.menu(t, [{ label: 'Duplicate', fn: () => cmd('dup') }, { label: 'Move up', fn: () => cmd('up') }, { label: 'Move down', fn: () => cmd('down') }, '-', { label: 'Delete slide', fn: () => cmd('delslide') }]); };
  },
  unmount() { document.removeEventListener('keydown', keys); document.removeEventListener('copy', onCopy); document.removeEventListener('cut', onCut); document.removeEventListener('paste', onPaste); ro && ro.disconnect(); }
};

/* ---------- rendering ---------- */
const color = (v, fallback) => !v ? fallback : v === 'accent' ? th().accent : v === 'fg' ? th().fg : v;
function shapeSVG(e) {
  const f = color(e.fill, th().accent), s = e.stroke === 'none' ? 'none' : color(e.stroke, 'none'), sw = e.sw || 0;
  const w = e.w, h = e.h; let g;
  switch (e.shape) {
    case 'round': g = `<rect x="${sw / 2}" y="${sw / 2}" width="${w - sw}" height="${h - sw}" rx="${Math.min(w, h) * .18}"/>`; break;
    case 'ellipse': g = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2 - sw / 2}" ry="${h / 2 - sw / 2}"/>`; break;
    case 'triangle': g = `<polygon points="${w / 2},${sw} ${w - sw},${h - sw} ${sw},${h - sw}"/>`; break;
    case 'arrow': g = `<polygon points="0,${h * .3} ${w * .65},${h * .3} ${w * .65},0 ${w},${h / 2} ${w * .65},${h} ${w * .65},${h * .7} 0,${h * .7}"/>`; break;
    case 'star': { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .4 : 1; pts.push(`${w / 2 + Math.cos(a) * r * w / 2},${h / 2 + Math.sin(a) * r * h / 2 + h * .04}`); } g = `<polygon points="${pts.join(' ')}"/>`; break; }
    case 'line': return `<svg class="shp" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="${color(e.fill, th().fg)}" stroke-width="${Math.max(2, e.sw || 3)}"/></svg>`;
    default: g = `<rect x="${sw / 2}" y="${sw / 2}" width="${w - sw}" height="${h - sw}"/>`;
  }
  return `<svg class="shp" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><g fill="${f}" stroke="${s}" stroke-width="${sw}">${g}</g></svg>`;
}
function elHTML(e, live, n) {
  const t = th(); const font = e.font === 'title' ? t.title : e.font || t.body;
  const am = e.anim && e.anim !== 'none' ? ` data-anim="${e.anim}"${live ? ` data-n="${n || ''}"` : ''}` : '';
  if (e.type === 'chart') return `<div class="sl-el ${live && selId === e.id ? 'sel' : ''}" data-id="${e.id}"${am} style="left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px;${e.rot ? `transform:rotate(${e.rot}deg);` : ''}${e.op != null ? `opacity:${e.op};` : ''}">${chartSVG(e)}</div>`;
  const va = e.valign || (e.type === 'shape' ? 'center' : 'flex-start');
  const tx = e.type === 'image' ? `<img src="${e.src}" alt="">` : `<div class="tx" style="font-family:'${font}',sans-serif;font-size:${e.size || 24}px;color:${color(e.color, e.type === 'shape' ? '#fff' : t.fg)};text-align:${e.align || 'left'};justify-content:${va};${e.bold ? 'font-weight:700;' : ''}${e.italic ? 'font-style:italic;' : ''}line-height:1.2;padding:${e.type === 'shape' ? 10 : 4}px"${live && editingId === e.id ? ' contenteditable="true"' : ''}>${e.html || ''}</div>`;
  return `<div class="sl-el ${live && selId === e.id ? 'sel' : ''} ${live && editingId === e.id ? 'editing' : ''}" data-id="${e.id}"${am} style="left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px;${e.rot ? `transform:rotate(${e.rot}deg);` : ''}${e.op != null ? `opacity:${e.op};` : ''}">${e.type === 'shape' ? shapeSVG(e) : ''}${tx}</div>`;
}
function slideHTML(s, live) { let n = 0; return `<div class="slide" style="background:${s.bg || th().bg}">${s.els.map(e => elHTML(e, live, e.anim && e.anim !== 'none' ? ++n : 0)).join('')}${footHTML(s)}${live ? handles() : ''}</div>`; }
function footHTML(s) {
  const f = deck.footer; if (!f || (!f.text && !f.num && !f.date)) return ''; const i = deck.slides.indexOf(s);
  if (f.skipTitle && s.layout === 'title') return '';
  return `<div class="sl-foot" style="color:${th().fg}"><span>${f.date ? new Date().toLocaleDateString() : ''}</span><span>${T.esc(f.text || '')}</span><span>${f.num && i >= 0 ? i + 1 : ''}</span></div>`;
}
function chartSVG(e) {
  const t = th(), w = e.w, h = e.h, cols = palette(), fg = t.fg, font = t.body; const S = e.series || [], L = e.labels || [];
  const kind = e.kind || 'column', titleH = e.title ? 34 : 6, legH = (e.legend !== false && (S.length > 1 || kind === 'pie' || kind === 'doughnut')) ? 28 : 0;
  let g = `<svg viewBox="0 0 ${w} ${h}" font-family="${font},sans-serif" fill="${fg}">`;
  if (e.title) g += `<text x="${w / 2}" y="24" text-anchor="middle" font-size="20" font-weight="700">${T.esc(e.title)}</text>`;
  const top = titleH + 4, bottom = h - legH - 6;
  if (kind === 'pie' || kind === 'doughnut') {
    const vals = (S[0]?.values || []).map(v => Math.max(0, +v || 0)), tot = vals.reduce((a, b) => a + b, 0) || 1, cx = w / 2, cy = (top + bottom) / 2, r = Math.max(10, Math.min(w / 2 - 10, (bottom - top) / 2)); let a0 = -Math.PI / 2;
    vals.forEach((v, i) => { const a1 = a0 + v / tot * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0; const p = (a) => `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`; g += vals.length === 1 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${cols[0]}"/>` : `<path d="M${cx},${cy} L${p(a0)} A${r},${r} 0 ${large} 1 ${p(a1)} Z" fill="${cols[i % cols.length]}" stroke="${t.bg}" stroke-width="2"/>`; const am = (a0 + a1) / 2; if (v / tot > .06) g += `<text x="${cx + r * .66 * Math.cos(am)}" y="${cy + r * .66 * Math.sin(am) + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">${Math.round(v / tot * 100)}%</text>`; a0 = a1; });
    if (kind === 'doughnut') g += `<circle cx="${cx}" cy="${cy}" r="${r * .5}" fill="${t.bg}"/>`;
    if (legH) g += legend(L.map((l, i) => [l, cols[i % cols.length]]), w, h - legH + 6);
    return g + '</svg>';
  }
  const all = S.flatMap(x => x.values.map(v => +v || 0)); let mx = Math.max(0, ...all), mn = Math.min(0, ...all); if (mx === mn) mx = mn + 1;
  const step = niceStep((mx - mn) / 4); mx = Math.ceil(mx / step) * step; mn = Math.floor(mn / step) * step;
  const left = 12 + Math.max(...[mx, mn].map(v => fmtNum(v).length)) * 8, right = w - 12, ch = bottom - 22 - top; const Y = v => top + ch - (v - mn) / (mx - mn) * ch;
  const n = Math.max(1, L.length), horiz = kind === 'bar';
  if (!horiz) for (let v = mn; v <= mx + 1e-9; v += step) g += `<line x1="${left}" x2="${right}" y1="${Y(v)}" y2="${Y(v)}" stroke="${fg}" stroke-opacity=".15"/><text x="${left - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill-opacity=".75">${fmtNum(v)}</text>`;
  if (horiz) {
    const bw = (bottom - 6 - top) / n, inner = bw * .7 / Math.max(1, S.length), X = v => left + (v - mn) / (mx - mn) * (right - left);
    for (let v = mn; v <= mx + 1e-9; v += step) g += `<line y1="${top}" y2="${bottom - 6}" x1="${X(v)}" x2="${X(v)}" stroke="${fg}" stroke-opacity=".15"/><text y="${bottom + 10}" x="${X(v)}" text-anchor="middle" font-size="12" fill-opacity=".75">${fmtNum(v)}</text>`;
    L.forEach((l, i) => { S.forEach((sr, j) => { const v = +sr.values[i] || 0, y = top + i * bw + bw * .15 + j * inner; g += `<rect x="${Math.min(X(0), X(v))}" y="${y}" width="${Math.abs(X(v) - X(0))}" height="${inner - 2}" fill="${cols[j % cols.length]}" rx="2"/>`; }); g += `<text x="${left - 6}" y="${top + i * bw + bw / 2 + 4}" text-anchor="end" font-size="12">${T.esc(String(l).slice(0, 14))}</text>`; });
  } else {
    const bw = (right - left) / n;
    L.forEach((l, i) => g += `<text x="${left + bw * i + bw / 2}" y="${bottom - 4}" text-anchor="middle" font-size="12">${T.esc(String(l).slice(0, 14))}</text>`);
    if (kind === 'line') S.forEach((sr, j) => { const pts = L.map((_, i) => `${left + bw * i + bw / 2},${Y(+sr.values[i] || 0)}`); g += `<polyline points="${pts.join(' ')}" fill="none" stroke="${cols[j % cols.length]}" stroke-width="3" stroke-linejoin="round"/>` + pts.map(p => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="4" fill="${cols[j % cols.length]}"/>`).join(''); });
    else { const inner = bw * .7 / Math.max(1, S.length); L.forEach((_, i) => S.forEach((sr, j) => { const v = +sr.values[i] || 0, x = left + bw * i + bw * .15 + j * inner; g += `<rect x="${x}" y="${Math.min(Y(v), Y(0))}" width="${inner - 2}" height="${Math.abs(Y(0) - Y(v))}" fill="${cols[j % cols.length]}" rx="2"/>`; })); }
  }
  if (legH) g += legend(S.map((x, j) => [x.name, cols[j % cols.length]]), w, h - legH + 6);
  return g + '</svg>';
}
const niceStep = r => { const p = 10 ** Math.floor(Math.log10(r || 1)), f = r / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const fmtNum = v => Math.abs(v) >= 1e6 ? +(v / 1e6).toFixed(1) + 'M' : Math.abs(v) >= 1e4 ? +(v / 1e3).toFixed(1) + 'k' : String(+v.toFixed(2));
function legend(items, w, y) { const widths = items.map(([l]) => 22 + String(l).length * 7.5 + 14); let x = Math.max(8, (w - widths.reduce((a, b) => a + b, 0)) / 2); return items.map(([l, c], i) => { const o = `<rect x="${x}" y="${y}" width="12" height="12" rx="2" fill="${c}"/><text x="${x + 18}" y="${y + 11}" font-size="13">${T.esc(String(l))}</text>`; x += widths[i]; return o; }).join(''); }
function handles() { const e = selId && elById(selId); if (!e || editingId) return ''; return ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(d => { const x = d.includes('w') ? e.x : d.includes('e') ? e.x + e.w : e.x + e.w / 2, y = d.includes('n') ? e.y : d.includes('s') ? e.y + e.h : e.y + e.h / 2; return `<div class="hd" data-h="${d}" style="left:${x - 6}px;top:${y - 6}px;cursor:${d}-resize"></div>`; }).join(''); }
function render() { renderSlide(); thumbs(); if (sorter) sorterView(); }
function renderSlide() {
  canvas.innerHTML = slideHTML(slide(), true); fit();
  T.$('#slNotes').value = slide().notes || '';
  T.$('#slInfo').textContent = `Slide ${cur + 1} of ${deck.slides.length} · Theme: ${th().name}`;
  if (editingId) { const tx = canvas.querySelector(`[data-id="${editingId}"] .tx`); if (tx) { tx.focus(); tx.addEventListener('input', () => T.changed()); } }
  syncRibbon();
}
const thumbs = T.debounce(() => {
  if (!T.$('#slThumbs') || T.cur !== app) return;
  T.$('#slThumbs').innerHTML = deck.slides.map((s, i) => `<div class="sl-th ${i === cur ? 'on' : ''}" data-i="${i}" draggable="true"><span class="num">${i + 1}</span><div class="box">${slideHTML(s, false)}</div>${s.els.some(e => e.anim && e.anim !== 'none') ? '<span class="anim-mk" title="Has animations">★</span>' : ''}</div>`).join('');
  T.$('#slThumbs .on')?.scrollIntoView({ block: 'nearest' });
}, 60);
function fit() { const r = stageEl.getBoundingClientRect(); scale = Math.min((r.width - 40) / W, (r.height - 40) / H); scale = Math.max(.1, scale); canvas.style.transform = `translate(${-W * scale / 2}px,${-H * scale / 2}px) scale(${scale})`; }
function syncEditing() { if (!editingId || !canvas) return; const tx = canvas.querySelector(`[data-id="${editingId}"] .tx`); const e = elById(editingId); if (tx && e) e.html = T.clean(tx.innerHTML); }
function stopEditing() { if (!editingId) return; syncEditing(); editingId = null; rec(); T.changed(); render(); }
const changed = () => { rec(); T.changed(); render(); };
function rec() { if (!deck) return; const j = JSON.stringify(deck); if (j === lastSnap) return; if (lastSnap) { undoS.push(lastSnap); if (undoS.length > 40) undoS.shift(); } redoS = []; lastSnap = j; }
const recSoon = T.debounce(rec, 700);
function undoRedo(isUndo) {
  syncEditing(); editingId = null; rec(); const from = isUndo ? undoS : redoS, to = isUndo ? redoS : undoS;
  if (!from.length) return T.toast(isUndo ? 'Nothing to undo' : 'Nothing to redo');
  to.push(lastSnap); lastSnap = from.pop(); const keepCur = cur; deck = JSON.parse(lastSnap); cur = Math.min(keepCur, deck.slides.length - 1); if (selId && !slide().els.some(e => e.id === selId)) selId = null; T.changed(); render();
}
/* ---------- slide order: drag & drop, sorter ---------- */
function moveSlide(from, to) { if (to === from || to === from + 1) return; syncEditing(); const [sl] = deck.slides.splice(from, 1); const at = to > from ? to - 1 : to; deck.slides.splice(at, 0, sl); cur = at; selId = null; changed(); }
function dnd(box) {
  const clear = () => T.$$('.dropb,.dropa', box).forEach(x => x.classList.remove('dropb', 'dropa'));
  const side = (t, e) => { const r = t.getBoundingClientRect(); const horiz = box.id === 'slSorter' || getComputedStyle(box).display === 'flex'; return horiz ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2; };
  box.addEventListener('dragstart', e => { const t = e.target.closest('.sl-th'); if (!t) return; dragFrom = +t.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'slide ' + (dragFrom + 1)); t.classList.add('dragging'); });
  box.addEventListener('dragover', e => { if (dragFrom == null) return; e.preventDefault(); const t = e.target.closest('.sl-th'); clear(); if (t) t.classList.add(side(t, e) ? 'dropa' : 'dropb'); });
  box.addEventListener('drop', e => { if (dragFrom == null) return; e.preventDefault(); const t = e.target.closest('.sl-th'); const from = dragFrom; dragFrom = null; clear(); if (!t) return moveSlide(from, deck.slides.length); moveSlide(from, +t.dataset.i + (side(t, e) ? 1 : 0)); });
  box.addEventListener('dragend', () => { dragFrom = null; clear(); T.$$('.dragging', box).forEach(x => x.classList.remove('dragging')); });
}
function setSorter(on) { syncEditing(); editingId = null; sorter = on; T.$('.sl-wrap').classList.toggle('sorting', on); if (on) sorterView(); else { renderSlide(); thumbs(); fit(); } syncRibbon(); }
function sorterView() { T.$('#slSorter').innerHTML = deck.slides.map((s, i) => `<div class="sl-th ${i === cur ? 'on' : ''}" data-i="${i}" draggable="true"><div class="box">${slideHTML(s, false)}</div><span class="num">${i + 1}</span></div>`).join(''); }
/* ---------- clipboard ---------- */
const canClip = () => T.cur === app && !editingId && !document.querySelector('.ov,.present,.pv') && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && !document.activeElement?.isContentEditable;
function onCopy(ev) { if (!canClip()) return; const e = selId && elById(selId); if (!e) return; ev.preventDefault(); elClip = structuredClone(e); elClipText = (T.strip(e.html || '').trim() || 'Tessera slide item') + ' '; ev.clipboardData.setData('text/plain', elClipText); T.toast('Copied'); }
function onCut(ev) { if (!canClip() || !selId) return; onCopy(ev); slide().els = slide().els.filter(x => x.id !== selId); selId = null; changed(); }
function onPaste(ev) {
  if (!canClip()) return; const dt = ev.clipboardData; const file = [...(dt.files || [])].find(f => f.type.startsWith('image/'));
  if (file) { ev.preventDefault(); return T.readURL(file).then(src => { const img = new Image(); img.onload = () => { let w = img.width, h = img.height; const k = Math.min(1, 600 / w, 400 / h); w *= k; h *= k; addEl({ type: 'image', src, x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w: Math.round(w), h: Math.round(h) }); }; img.src = src; }); }
  const txt = dt.getData('text/plain'); if (!txt && !elClip) return; ev.preventDefault();
  if (elClip && txt === elClipText) { const n = structuredClone(elClip); n.id = T.uid(); if (slide().els.some(x => x.x === n.x && x.y === n.y)) { n.x += 20; n.y += 20; } elClip = structuredClone(n); slide().els.push(n); selId = n.id; return changed(); }
  if (txt.trim()) addEl({ type: 'text', x: 80, y: 120, w: 800, h: Math.min(380, 40 + 34 * txt.trim().split('\n').length), size: 24, html: txt.trim().split(/\r?\n/).map(l => `<p>${T.esc(l) || '<br>'}</p>`).join('') });
}

/* ---------- interaction ---------- */
const pt = ev => { const r = canvas.getBoundingClientRect(); return { x: (ev.clientX - r.left) / scale, y: (ev.clientY - r.top) / scale }; };
function down(ev) {
  if (ev.button !== 0) return;
  const hd = ev.target.closest('.hd'); const elD = ev.target.closest('.sl-el');
  if (editingId && elD && elD.dataset.id === editingId) return;
  if (editingId) stopEditing();
  if (hd) return drag(ev, 'resize', hd.dataset.h);
  const el = ev.target.closest('.sl-el');
  if (!el) { if (selId) { selId = null; renderSlide(); } return; }
  const was = selId === el.dataset.id;
  if (!was) { selId = el.dataset.id; renderSlide(); }
  drag(ev, 'move', null, was);
}
function drag(ev, mode, dir, wasSel) {
  ev.preventDefault(); const e = elById(selId); if (!e) return; const p0 = pt(ev), o = { x: e.x, y: e.y, w: e.w, h: e.h }; let moved = false;
  const mv = m => { const p = pt(m), dx = p.x - p0.x, dy = p.y - p0.y; if (Math.abs(dx) + Math.abs(dy) > 1) moved = true;
    if (mode === 'move') { e.x = Math.round(o.x + dx); e.y = Math.round(o.y + dy);
      const snap = (v, size, targets) => { for (const t of targets) { if (Math.abs(v - t) < 6) return t; if (Math.abs(v + size / 2 - t) < 6) return t - size / 2; if (Math.abs(v + size - t) < 6) return t - size; } return v; };
      if (!m.altKey) { e.x = snap(e.x, e.w, [0, W / 2, W, 60, W - 60]); e.y = snap(e.y, e.h, [0, H / 2, H]); } }
    else { let { x, y, w, h } = o; if (dir.includes('e')) w = Math.max(20, o.w + dx); if (dir.includes('s')) h = Math.max(14, o.h + dy); if (dir.includes('w')) { w = Math.max(20, o.w - dx); x = o.x + o.w - w; } if (dir.includes('n')) { h = Math.max(14, o.h - dy); y = o.y + o.h - h; }
      if (m.shiftKey && e.type === 'image') { const ar = o.w / o.h; if (dir.length === 2) h = w / ar; } Object.assign(e, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }); }
    renderSlide(); };
  const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); if (moved) { rec(); T.changed(); thumbs(); } else if (wasSel && mode === 'move' && e.type !== 'image' && e.type !== 'chart') edit(e.id); };
  addEventListener('mousemove', mv); addEventListener('mouseup', up);
}
function dbl(ev) { const el = ev.target.closest('.sl-el') || (ev.clientX != null && document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.sl-el')); if (!el) return; edit(el.dataset.id); }
function edit(id) { const e = elById(id); if (e && e.type === 'chart') return chartDialog(e); if (!e || e.type === 'image' || editingId === id) return; selId = e.id; editingId = e.id; renderSlide(); const tx = canvas.querySelector(`[data-id="${e.id}"] .tx`); if (tx) { const r = document.createRange(); r.selectNodeContents(tx); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } }
function keys(ev) {
  if (T.cur !== app || document.querySelector('.ov,.present,.pv')) return;
  const tag = document.activeElement?.tagName; if (editingId || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (ev.key === 'Escape' && editingId) stopEditing(); return; }
  const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
  if (mod && k === 'z') { ev.preventDefault(); return undoRedo(!ev.shiftKey); }
  if (mod && k === 'y') { ev.preventDefault(); return undoRedo(false); }
  if (mod && k === 'm') { ev.preventDefault(); syncEditing(); deck.slides.splice(cur + 1, 0, newSlide('content')); cur++; selId = null; return changed(); }
  if (ev.key === 'F5') { ev.preventDefault(); return present(ev.shiftKey ? cur : 0); }
  if (sorter) { if (ev.key === 'Delete') return cmd('delslide'); if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') { cur = Math.min(deck.slides.length - 1, cur + 1); sorterView(); } if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') { cur = Math.max(0, cur - 1); sorterView(); } if (ev.key === 'Enter') setSorter(false); return; }
  if (ev.key === 'Tab' && slide().els.length) { ev.preventDefault(); const els = slide().els; const i = els.findIndex(x => x.id === selId); selId = els[(i + (ev.shiftKey ? els.length - 1 : 1) + (i < 0 && ev.shiftKey ? 1 : 0)) % els.length].id; return renderSlide(); }
  const e = selId && elById(selId);
  if (!e) { if (ev.key === 'PageDown' || ev.key === 'ArrowDown') { cur = Math.min(deck.slides.length - 1, cur + 1); render(); } if (ev.key === 'PageUp' || ev.key === 'ArrowUp') { cur = Math.max(0, cur - 1); render(); } return; }
  const step = ev.shiftKey ? 10 : 1;
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); slide().els = slide().els.filter(x => x !== e); selId = null; return changed(); }
  if (ev.key === 'Escape') { selId = null; return renderSlide(); }
  const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
  if (mv) { ev.preventDefault(); e.x += mv[0]; e.y += mv[1]; return changed(); }
  if (mod && k === 'd') { ev.preventDefault(); return cmd('dupel'); }
  if (ev.key === 'Enter' && e.type !== 'image') { ev.preventDefault(); edit(e.id); }
}

/* ---------- commands ---------- */
function applyText(prop, val) {
  const e = selId && elById(selId); if (!e) return T.toast('Select a text box or shape first');
  if (editingId && ['bold', 'italic', 'underline', 'color'].includes(prop)) { const map = { bold: 'bold', italic: 'italic', underline: 'underline', color: 'foreColor' }; document.execCommand('styleWithCSS', false, true); document.execCommand(map[prop], false, val); syncEditing(); T.changed(); thumbs(); return; }
  if (prop === 'bold' || prop === 'italic') e[prop] = !e[prop]; else if (prop === 'underline') e.html = /^<u>/.test(e.html) ? e.html.replace(/^<u>|<\/u>$/g, '') : `<u>${e.html}</u>`; else e[prop] = val;
  changed();
}
function addEl(o) { const e = { id: T.uid(), x: 300, y: 190, w: 360, h: 160, ...o }; slide().els.push(e); selId = e.id; changed(); return e; }
async function addImage() { const f = await T.pick('image/*'); if (!f) return; const src = await T.readURL(f); const img = new Image(); img.onload = () => { let w = img.width, h = img.height; const k = Math.min(1, 600 / w, 400 / h); w *= k; h *= k; addEl({ type: 'image', src, x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w: Math.round(w), h: Math.round(h) }); }; img.src = src; }
async function addTable() {
  const r = await T.modal({ title: 'Insert table', body: '<div class="row2"><div class="field"><label>Rows</label><input name="r" type="number" value="3" min="1" max="12"></div><div class="field"><label>Columns</label><input name="c" type="number" value="3" min="1" max="8"></div></div>', buttons: [{ label: 'Cancel', value: null }, { label: 'Insert', value: 1, pri: true }] });
  if (!r) return; const a = th().accent; const rows = +r.r || 3, cols = +r.c || 3;
  addEl({ type: 'text', x: 80, y: 140, w: 800, h: 50 * rows, size: 20, html: `<table style="border-collapse:collapse;width:100%">${Array.from({ length: rows }, (_, i) => `<tr>${Array.from({ length: cols }, (_, j) => `<td style="border:1px solid ${a};padding:8px;${i ? '' : `background:${a};color:#fff;font-weight:700`}">${i ? '' : 'Header ' + (j + 1)}</td>`).join('')}</tr>`).join('')}</table>` });
}
function ribbon() {
  const layoutBtns = [['title', 'Title'], ['content', 'Title + content'], ['two', 'Two columns'], ['section', 'Section'], ['quote', 'Quote'], ['blank', 'Blank']];
  T.ribbon([
    { name: 'Home', html: T.grp('Undo', [T.ri('undo', 'Undo (Ctrl+Z)', I.undo), T.ri('redo', 'Redo (Ctrl+Y)', I.redo)]) + T.grp('Slides', [T.rb('new', 'New slide', I.plus, { big: true, title: 'New slide (Ctrl+M)' }), T.rb('dup', 'Duplicate', I.copy), T.rb('delslide', 'Delete', I.trash), `<select class="rsel" data-cmd="layout" title="Change layout"><option value="">Layout…</option>${layoutBtns.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`]) +
      T.grp('Font', [`<select class="rsel" data-cmd="font" title="Font"><option value="">Theme font</option><option value="title">Theme heading</option>${['Figtree', 'Source Serif 4', 'Lora', 'Space Grotesk', 'IBM Plex Mono', 'Caveat'].map(f => `<option>${f}</option>`).join('')}</select>`, `<input class="rnum" type="number" data-cmd="size" min="8" max="200" title="Font size" placeholder="Size">`, T.ri('grow', 'Bigger', '<b>A+</b>'), T.ri('shrink', 'Smaller', '<b>A−</b>'), T.ri('bold', 'Bold', '<b style="font-family:serif">B</b>'), T.ri('italic', 'Italic', '<i style="font-family:serif;font-weight:700">I</i>'), T.ri('underline', 'Underline', '<u style="font-family:serif;font-weight:700">U</u>'), `<label class="rcolor" title="Text colour"><input type="color" data-cmd="color" value="#e2552d"></label>`]) +
      T.grp('Paragraph', [T.ri('align', 'Left', I.al, 'left'), T.ri('align', 'Center', I.ac, 'center'), T.ri('align', 'Right', I.ar, 'right'), T.ri('bullets', 'Bullets', I.ul), T.ri('valign', 'Top', I.up, 'flex-start'), T.ri('valign', 'Middle', '<b>≡</b>', 'center'), T.ri('valign', 'Bottom', I.down, 'flex-end')]) +
      T.grp('Arrange', [T.rb('front', 'Bring to front'), T.rb('back', 'Send to back'), T.rb('alignm', 'Align ▾'), T.rb('dupel', 'Duplicate item'), T.rb('delel', 'Delete item')]) },
    { name: 'Insert', html: T.grp('Text', [T.rb('textbox', 'Text box', I.text, { big: true })]) + T.grp('Shapes', Object.entries(SHAPES).map(([k, l]) => T.rb('shape', l, '', { val: k }))) + T.grp('Media', [T.rb('image', 'Picture', I.image, { big: true }), T.rb('table', 'Table', I.table, { big: true }), T.rb('chart', 'Chart', CHART_IC, { big: true })]) + T.grp('Header & footer', [T.rb('footer', 'Footer & slide numbers', '', { title: 'Footer text, slide numbers and date on every slide' })]) },
    { name: 'Design', html: T.grp('Themes', Object.entries(THEMES).map(([k, t]) => `<button type="button" class="rb" data-cmd="theme" data-val="${k}" title="${t.name}"><span style="display:inline-block;width:22px;height:16px;border-radius:3px;background:${t.bg};border:1px solid #8884;box-shadow:inset -8px 0 ${t.accent}"></span>${t.name}</button>`)) +
      T.grp('Background', [`<label class="rcolor" title="Slide background"><input type="color" data-cmd="bg" value="#ffffff"></label>`, T.rb('bgreset', 'Use theme'), T.rb('bgall', 'Apply to all')]) +
      T.grp('Shape style', [`<label class="rcolor" title="Shape fill"><input type="color" data-cmd="fill" value="#e2552d"></label>`, `<label class="rcolor" title="Outline"><input type="color" data-cmd="stroke" value="#1d2129"></label>`, T.rb('nostroke', 'No outline'), `<select class="rsel" data-cmd="op" title="Transparency"><option value="">Opacity</option><option value="1">100%</option><option value=".8">80%</option><option value=".6">60%</option><option value=".4">40%</option><option value=".2">20%</option></select>`, `<input class="rnum" type="number" data-cmd="rot" min="-180" max="180" step="5" title="Rotate (degrees)" placeholder="Rotate">`]) },
    { name: 'Transitions', html: T.grp('Transition for all slides', ['none', 'fade', 'slide', 'zoom'].map(t => T.rb('trans', t[0].toUpperCase() + t.slice(1), '', { val: t }))) },
    { name: 'Animations', html: T.grp('Effect for the selected item', ANIMS.map(([k, l]) => T.rb('anim', l, '', { val: k }))) + T.grp('Preview', [T.rb('animprev', 'Preview', I.play, { big: true })]) + T.grp('Slide', [T.rb('animclear', 'Remove all on this slide')]) + T.grp('How it works', ['<span class="rhint">Animated items appear one at a time,<br>in order, each time you click during the show.</span>']) },
    { name: 'Slide Show', html: T.grp('Start', [T.rb('play', 'From beginning (F5)', I.play, { big: true }), T.rb('playcur', 'From this slide', I.play, { big: true }), T.rb('presenter', 'Presenter view', PV_IC, { big: true, title: 'Notes, timer and next slide on this screen; the show on a second window' })]) + T.grp('Order', [T.rb('up', 'Move slide up', I.up), T.rb('down', 'Move slide down', I.down)]) },
    { name: 'View', html: T.grp('Views', [T.rb('normal', 'Normal', '', { big: true }), T.rb('sorter', 'Slide sorter', '', { big: true })]) }
  ], cmd);
}
const ANIMS = [['none', 'None'], ['appear', 'Appear'], ['fade', 'Fade in'], ['fly', 'Fly in'], ['zoom', 'Zoom'], ['wipe', 'Wipe']];
const CHART_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/></svg>';
const PV_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18v12H3zM8 20h8M12 16v4M6 8h7M6 11h5"/></svg>';
function syncRibbon() { const e0 = selId && deck && elById(selId); T.$$('#ribbon [data-cmd=anim]').forEach(b => b.classList.toggle('on', !!e0 && (e0.anim || 'none') === b.dataset.val)); T.$$('#ribbon [data-cmd=sorter]').forEach(b => b.classList.toggle('on', sorter)); T.$$('#ribbon [data-cmd=normal]').forEach(b => b.classList.toggle('on', !sorter)); T.$$('#ribbon [data-cmd=theme]').forEach(b => b.classList.toggle('on', b.dataset.val === deck.theme)); T.$$('#ribbon [data-cmd=trans]').forEach(b => b.classList.toggle('on', b.dataset.val === (deck.trans || 'fade'))); const e = selId && elById(selId); const sz = T.$('#ribbon [data-cmd=size]'); if (sz) sz.value = e && e.size ? e.size : ''; }
function cmd(c, v, b) {
  const e = selId && elById(selId);
  switch (c) {
    case 'new': { const r = b ? b.getBoundingClientRect() : null; return T.menu(b || T.$('#ribbon'), [['content', 'Title + content'], ['title', 'Title slide'], ['two', 'Two columns'], ['section', 'Section header'], ['quote', 'Quote'], ['blank', 'Blank']].map(([k, l]) => ({ label: l, fn: () => { syncEditing(); editingId = null; deck.slides.splice(cur + 1, 0, newSlide(k)); cur++; selId = null; changed(); } }))); }
    case 'dup': { syncEditing(); const s = structuredClone(slide()); s.id = T.uid(); s.els.forEach(x => x.id = T.uid()); deck.slides.splice(cur + 1, 0, s); cur++; return changed(); }
    case 'delslide': if (deck.slides.length < 2) return T.toast('A presentation needs at least one slide'); deck.slides.splice(cur, 1); cur = Math.min(cur, deck.slides.length - 1); selId = null; return changed();
    case 'layout': if (v) { const s = slide(); const keep = s.els.filter(x => !x.ph); const fresh = layoutEls(v); const oldT = s.els.find(x => x.ph === 'title'); const nt = fresh.find(x => x.ph === 'title'); if (oldT && nt) nt.html = oldT.html; s.els = [...fresh, ...keep]; s.layout = v; b.value = ''; changed(); } return;
    case 'up': if (cur > 0) { [deck.slides[cur - 1], deck.slides[cur]] = [deck.slides[cur], deck.slides[cur - 1]]; cur--; changed(); } return;
    case 'down': if (cur < deck.slides.length - 1) { [deck.slides[cur + 1], deck.slides[cur]] = [deck.slides[cur], deck.slides[cur + 1]]; cur++; changed(); } return;
    case 'font': if (!e) return T.toast('Select a text box first'); e.font = v; b.value = ''; return changed();
    case 'size': if (e) { e.size = +v || e.size; changed(); } return;
    case 'grow': case 'shrink': if (e) { e.size = Math.max(8, Math.round((e.size || 24) * (c === 'grow' ? 1.15 : .87))); changed(); } return;
    case 'bold': case 'italic': case 'underline': return applyText(c);
    case 'color': return applyText('color', v);
    case 'align': return applyText('align', v);
    case 'valign': return applyText('valign', v);
    case 'bullets': if (!e) return; syncEditing(); e.html = /<ul/.test(e.html) ? e.html.replace(/<\/?ul>/g, '').replace(/<li>/g, '<p>').replace(/<\/li>/g, '</p>') : `<ul>${(T.strip(e.html.replace(/<\/(p|li|div)>/g, '\n')).split('\n').filter(x => x.trim()).map(x => `<li>${T.esc(x)}</li>`).join('')) || '<li></li>'}</ul>`; return changed();
    case 'front': if (e) { slide().els = slide().els.filter(x => x !== e).concat(e); changed(); } return;
    case 'back': if (e) { slide().els = [e, ...slide().els.filter(x => x !== e)]; changed(); } return;
    case 'dupel': if (e) { const n = structuredClone(e); n.id = T.uid(); n.x += 20; n.y += 20; slide().els.push(n); selId = n.id; changed(); } return;
    case 'delel': if (e) { slide().els = slide().els.filter(x => x !== e); selId = null; changed(); } return;
    case 'textbox': return addEl({ type: 'text', w: 400, h: 70, size: 28, html: '<p>New text</p>' });
    case 'shape': return addEl({ type: 'shape', shape: v, w: v === 'line' ? 300 : 200, h: v === 'line' ? 20 : v === 'arrow' ? 110 : 150, fill: 'accent', html: '', size: 22 });
    case 'image': return addImage();
    case 'table': return addTable();
    case 'theme': deck.theme = v; return changed();
    case 'bg': slide().bg = v; return changed();
    case 'bgreset': slide().bg = ''; return changed();
    case 'bgall': deck.slides.forEach(s => s.bg = slide().bg); return changed();
    case 'fill': if (e) { e.fill = v; changed(); } return;
    case 'stroke': if (e) { e.stroke = v; e.sw = e.sw || 3; changed(); } return;
    case 'nostroke': if (e) { e.stroke = 'none'; e.sw = 0; changed(); } return;
    case 'op': if (e && v) { e.op = +v; changed(); } b.value = ''; return;
    case 'rot': if (e) { e.rot = +v || 0; changed(); } return;
    case 'trans': deck.trans = v; T.changed(); return syncRibbon();
    case 'play': return present(0);
    case 'playcur': return present(cur);
    case 'presenter': return presenterView(cur);
    case 'undo': return undoRedo(true); case 'redo': return undoRedo(false);
    case 'chart': return chartDialog(null);
    case 'footer': return footerDialog();
    case 'alignm': if (!e) return T.toast('Select an item first'); return T.menu(b, [['l', 'Align left'], ['c', 'Align center'], ['r', 'Align right'], ['t', 'Align top'], ['m', 'Align middle'], ['b', 'Align bottom'], ['cm', 'Center on slide']].map(([k, l]) => ({ label: l, fn: () => { if (k === 'l') e.x = 40; if (k === 'c' || k === 'cm') e.x = Math.round((W - e.w) / 2); if (k === 'r') e.x = W - 40 - e.w; if (k === 't') e.y = 30; if (k === 'm' || k === 'cm') e.y = Math.round((H - e.h) / 2); if (k === 'b') e.y = H - 30 - e.h; changed(); } })));
    case 'anim': if (!e) return T.toast('Select an item on the slide first'); e.anim = v === 'none' ? undefined : v; changed(); if (v !== 'none') previewAnim([e.id]); return;
    case 'animprev': return previewAnim(slide().els.filter(x => x.anim && x.anim !== 'none').map(x => x.id));
    case 'animclear': slide().els.forEach(x => delete x.anim); return changed();
    case 'normal': return setSorter(false);
    case 'sorter': return setSorter(!sorter);
  }
}

/* ---------- charts & footer dialogs ---------- */
async function chartDialog(e) {
  const d = e || { kind: 'column', title: '', labels: ['Q1', 'Q2', 'Q3', 'Q4'], series: [{ name: 'This year', values: [12, 19, 14, 23] }, { name: 'Last year', values: [10, 13, 15, 17] }] };
  const csv = ['', ...d.series.map(x => x.name)].join(', ') + '\n' + d.labels.map((l, i) => [l, ...d.series.map(x => x.values[i] ?? '')].join(', ')).join('\n');
  const r = await T.modal({ title: e ? 'Edit chart' : 'Insert chart', wide: true, body: `<div class="row2"><div class="field"><label>Chart type</label><select name="kind">${[['column', 'Column'], ['bar', 'Bar'], ['line', 'Line'], ['pie', 'Pie'], ['doughnut', 'Doughnut']].map(([k, l]) => `<option value="${k}" ${d.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div class="field"><label>Title (optional)</label><input name="title" value="${T.esc(d.title || '')}"></div></div>
    <div class="field"><label>Data — first row: series names · first column: categories</label><textarea name="csv" style="min-height:170px">${T.esc(csv)}</textarea></div><label><input type="checkbox" name="legend" ${d.legend !== false ? 'checked' : ''}> Show legend</label><p class="note">Tip: paste straight from Tessera Sheets — tabs or commas both work. Pie and doughnut charts use the first series.</p>`,
    buttons: [{ label: 'Cancel', value: null }, { label: e ? 'Update' : 'Insert', value: 1, pri: true }] });
  if (!r) return; const rows = r.csv.trim().split(/\r?\n/).map(l => l.split(l.includes('\t') ? '\t' : ',').map(x => x.trim())); if (rows.length < 2) return T.toast('Add at least one row of data');
  const names = rows[0].slice(1).filter(Boolean); if (!names.length) return T.toast('The first row needs at least one series name');
  const out = { kind: r.kind, title: r.title.trim(), legend: !!r.legend, labels: rows.slice(1).map(x => x[0] || ''), series: names.map((n, j) => ({ name: n, values: rows.slice(1).map(x => parseFloat(String(x[j + 1] || '').replace(/[$,%\s]/g, '')) || 0) })) };
  if (e) { Object.assign(e, out); return changed(); }
  addEl({ type: 'chart', x: 140, y: 110, w: 680, h: 380, ...out });
}
async function footerDialog() {
  const f = deck.footer || {};
  const r = await T.modal({ title: 'Footer & slide numbers', body: `<label><input type="checkbox" name="num" ${f.num ? 'checked' : ''}> Slide number</label><br><label><input type="checkbox" name="date" ${f.date ? 'checked' : ''}> Today's date</label><div class="field"><label>Footer text</label><input name="text" value="${T.esc(f.text || '')}" placeholder="e.g. Company name · Confidential"></div><label><input type="checkbox" name="skip" ${f.skipTitle !== false ? 'checked' : ''}> Don't show on title slides</label>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Apply to all', value: 1, pri: true }] });
  if (!r) return; deck.footer = { num: !!r.num, date: !!r.date, text: r.text.trim(), skipTitle: !!r.skip }; changed();
}
/* ---------- animations ---------- */
function animate(node, kind, ms = 520) {
  node.style.visibility = 'visible'; if (!node.animate || kind === 'appear') return;
  const base = node.style.transform || ''; const k = { fade: [{ opacity: 0 }, { opacity: 1 }], fly: [{ opacity: 0, transform: base + ' translateY(90px)' }, { opacity: 1, transform: base || 'none' }], zoom: [{ opacity: 0, transform: base + ' scale(.4)' }, { opacity: 1, transform: base || 'none' }], wipe: [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }] }[kind];
  if (k) node.animate(k, { duration: ms, easing: 'cubic-bezier(.2,.7,.2,1)' });
}
function previewAnim(ids) {
  if (!ids.length) return T.toast('No animations on this slide yet — pick an item, then an effect'); stopEditing(); renderSlide();
  const nodes = ids.map(id => canvas.querySelector(`.sl-el[data-id="${id}"]`)).filter(Boolean); nodes.forEach(n => n.style.visibility = 'hidden');
  nodes.forEach((n, i) => setTimeout(() => animate(n, n.dataset.anim), 250 + i * 650));
}
/* ---------- presenter view (notes, timer, next slide; show in a second window) ---------- */
function presenterView(start) {
  stopEditing();
  const w = window.open('', 'tessera-show', 'popup,width=960,height=580');
  if (!w) { T.toast('Your browser blocked the second window — presenting full screen instead', 4500); return present(start); }
  const links = [...document.querySelectorAll('link[rel=stylesheet]')].filter(l => /fonts/.test(l.href)).map(l => `<link rel="stylesheet" href="${l.href}">`).join('');
  w.document.open(); w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${T.esc(T.rec.name)} — Slide Show</title>${links}<style>html,body{margin:0;height:100%;background:#000;overflow:hidden;cursor:none}#s{position:absolute;left:50%;top:50%}${SLIDE_CSS}.hint{position:fixed;left:0;right:0;bottom:8px;text-align:center;color:#888;font:13px system-ui;cursor:default}</style></head><body><div id="s"></div><p class="hint">Move this window to the projector or TV, then double-click for full screen</p></body></html>`); w.document.close();
  let i = start, step = 0, builds = [], t0 = Date.now(), paused = 0, pauseAt = 0;
  const ov = document.createElement('div'); ov.className = 'pv'; ov.tabIndex = 0;
  ov.innerHTML = `<div class="pv-top"><b class="pv-time" id="pvTime">0:00</b><button type="button" class="btn" id="pvPause">Pause</button><button type="button" class="btn" id="pvReset">Restart timer</button><span class="grow"></span><span class="pv-clock" id="pvClock"></span><button type="button" class="btn danger" id="pvEnd">End show</button></div>
    <div class="pv-body"><div class="pv-cur"><div class="pv-box" id="pvCur"></div><div class="pv-nav"><button type="button" class="btn" id="pvPrev">◀ Back</button><b id="pvNum"></b><button type="button" class="btn pri" id="pvNext">Next ▶</button></div></div>
    <div class="pv-side"><h4>Up next</h4><div class="pv-box sm" id="pvNext2"></div><h4>Notes</h4><div class="pv-notes" id="pvNotes"></div></div></div>`;
  document.body.appendChild(ov);
  const fitBox = (box, html) => { box.innerHTML = html; const sl = box.querySelector('.slide'); if (!sl) return null; const k = Math.min(box.clientWidth / W, box.clientHeight / H); sl.style.transform = `scale(${k})`; sl.style.transformOrigin = '0 0'; sl.style.position = 'absolute'; sl.style.left = (box.clientWidth - W * k) / 2 + 'px'; sl.style.top = (box.clientHeight - H * k) / 2 + 'px'; return sl; };
  const sizeAud = () => { if (w.closed) return; const sl = w.document.querySelector('#s .slide'); if (!sl) return; const k = Math.min(w.innerWidth / W, w.innerHeight / H); sl.style.transform = `translate(-50%,-50%) scale(${k})`; sl.style.transformOrigin = 'center'; sl.style.position = 'absolute'; };
  const show = (dir = 1) => {
    const s = deck.slides[i]; const html = slideHTML(s, false);
    const a = fitBox(T.$('#pvCur', ov), html);
    if (!w.closed) { w.document.getElementById('s').innerHTML = html; sizeAud(); w.document.title = `${T.rec.name} — ${i + 1}/${deck.slides.length}`; }
    const aud = w.closed ? null : w.document.querySelector('#s .slide');
    builds = [...(a ? a.querySelectorAll('[data-anim]') : [])].map((n, j) => ({ p: n, a: aud ? aud.querySelectorAll('[data-anim]')[j] : null }));
    step = dir < 0 ? builds.length : 0; builds.slice(step).forEach(b => { b.p.style.opacity = '.25'; if (b.a) b.a.style.visibility = 'hidden'; });
    const nx = deck.slides[i + 1]; const n2 = T.$('#pvNext2', ov); if (nx) fitBox(n2, slideHTML(nx, false)); else n2.innerHTML = '<div class="pv-end">End of the show</div>';
    T.$('#pvNotes', ov).textContent = s.notes || 'No notes for this slide.'; T.$('#pvNum', ov).textContent = `Slide ${i + 1} of ${deck.slides.length}` + (builds.length ? ` · ${builds.length - step} click${builds.length - step === 1 ? '' : 's'} left here` : '');
  };
  const go = d => { if (d > 0 && step < builds.length) { const b = builds[step++]; b.p.style.opacity = '1'; if (b.a) animate(b.a, b.a.dataset.anim); T.$('#pvNum', ov).textContent = `Slide ${i + 1} of ${deck.slides.length}` + (builds.length - step ? ` · ${builds.length - step} click${builds.length - step === 1 ? '' : 's'} left here` : ''); return; } const n = i + d; if (n < 0) return; if (n >= deck.slides.length) return end(); i = n; show(d); };
  const fmtT = ms => { const s2 = Math.floor(ms / 1000); return `${Math.floor(s2 / 60)}:${String(s2 % 60).padStart(2, '0')}`; };
  const tick = setInterval(() => { if (w.closed) return end(); T.$('#pvTime', ov).textContent = fmtT((pauseAt || Date.now()) - t0 - paused); T.$('#pvClock', ov).textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }, 500);
  const end = () => { clearInterval(tick); ov.remove(); removeEventListener('resize', rs); try { w.closed || w.close(); } catch (e) { } cur = Math.min(i, deck.slides.length - 1); render(); };
  const rs = () => show(0);
  const kd = e => { e.stopPropagation(); if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n'].includes(e.key)) { e.preventDefault(); go(1); } else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p'].includes(e.key)) { e.preventDefault(); go(-1); } else if (e.key === 'Escape') end(); else if (e.key === 'Home') { i = 0; show(-1); } else if (e.key === 'End') { i = deck.slides.length - 1; show(1); } };
  ov.onkeydown = kd; w.addEventListener('keydown', kd); w.addEventListener('resize', sizeAud); w.addEventListener('dblclick', () => { try { w.document.documentElement.requestFullscreen(); } catch (e) { } }); w.addEventListener('click', () => go(1));
  T.$('#pvNext', ov).onclick = () => go(1); T.$('#pvPrev', ov).onclick = () => go(-1); T.$('#pvEnd', ov).onclick = end;
  T.$('#pvPause', ov).onclick = e => { if (pauseAt) { paused += Date.now() - pauseAt; pauseAt = 0; e.target.textContent = 'Pause'; } else { pauseAt = Date.now(); e.target.textContent = 'Resume'; } };
  T.$('#pvReset', ov).onclick = () => { t0 = Date.now(); paused = 0; pauseAt = pauseAt ? Date.now() : 0; };
  addEventListener('resize', rs); setTimeout(() => { show(0); ov.focus(); }, 60);
}

/* ---------- presenter ---------- */
function present(start) {
  stopEditing(); let i = start, builds = [], step = 0; const ov = document.createElement('div'); ov.className = 'present'; ov.tabIndex = 0;
  const show = (dir = 1) => {
    const s = deck.slides[i]; const k = Math.min(innerWidth / W, innerHeight / H);
    ov.innerHTML = slideHTML(s, false) + `<div class="pinfo">${i + 1} / ${deck.slides.length} · Esc to exit</div>`;
    const el = ov.querySelector('.slide'); const tr = deck.trans || 'fade';
    builds = [...el.querySelectorAll('[data-anim]')]; step = dir < 0 ? builds.length : 0; builds.slice(step).forEach(b => b.style.visibility = 'hidden');
    el.style.transform = `scale(${k})`;
    if (tr !== 'none') { el.style.transition = 'none'; el.style.opacity = '0'; if (tr === 'slide') el.style.transform = `translateX(${dir * 80}px) scale(${k})`; if (tr === 'zoom') el.style.transform = `scale(${k * .9})`;
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; el.style.opacity = '1'; el.style.transform = `scale(${k})`; })); }
  };
  const go = d => { if (d > 0 && step < builds.length) { const b = builds[step++]; return animate(b, b.dataset.anim); } const n = i + d; if (n < 0) return; if (n >= deck.slides.length) return close(); i = n; show(d); };
  const close = () => { ov.remove(); removeEventListener('resize', rs); try { document.fullscreenElement && document.exitFullscreen(); } catch (e) { } cur = Math.min(i, deck.slides.length - 1); render(); };
  const rs = () => show(0);
  ov.onkeydown = e => { e.stopPropagation(); if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n'].includes(e.key)) { e.preventDefault(); go(1); } else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p'].includes(e.key)) { e.preventDefault(); go(-1); } else if (e.key === 'Escape') close(); else if (e.key === 'Home') { i = 0; show(-1); } else if (e.key === 'End') { i = deck.slides.length - 1; show(1); } };
  ov.onclick = e => go(e.clientX < innerWidth * .25 ? -1 : 1);
  let t; ov.onmousemove = () => { ov.classList.add('showcursor'); clearTimeout(t); t = setTimeout(() => ov.classList.remove('showcursor'), 1500); };
  document.body.appendChild(ov); ov.focus(); show(0); addEventListener('resize', rs);
  try { ov.requestFullscreen && ov.requestFullscreen().catch(() => { }); } catch (e) { }
}

/* ---------- export / import ---------- */
function toHTML() {
  const sl = deck.slides.map(s => slideHTML(s, false)).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${T.esc(T.rec.name)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;700&family=Source+Serif+4:wght@400;700&family=Space+Grotesk:wght@400;700&family=Lora:wght@400;700&family=IBM+Plex+Mono&family=Caveat:wght@500&display=swap"><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}.slide{position:absolute;left:50%;top:50%;width:960px;height:540px;overflow:hidden;display:none;transform-origin:center}.slide.on{display:block}.sl-el{position:absolute;box-sizing:border-box}.tx{width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box}.tx>*{margin:0}svg{position:absolute;inset:0;width:100%;height:100%}img{width:100%;height:100%;object-fit:contain}</style></head><body>${sl}<script>const s=[...document.querySelectorAll('.slide')];let i=0;function f(){const k=Math.min(innerWidth/960,innerHeight/540);s.forEach((e,j)=>{e.classList.toggle('on',j===i);e.style.transform='translate(-50%,-50%) scale('+k+')'})}addEventListener('resize',f);addEventListener('keydown',e=>{if(['ArrowRight',' ','PageDown'].includes(e.key))i=Math.min(s.length-1,i+1);if(['ArrowLeft','PageUp'].includes(e.key))i=Math.max(0,i-1);f()});addEventListener('click',e=>{i=e.clientX<innerWidth/4?Math.max(0,i-1):Math.min(s.length-1,i+1);f()});f()<\/script></body></html>`;
}
function htmlToRuns(html, base) {
  const d = document.createElement('div'); d.innerHTML = html; const out = [];
  const walk = (n, f, para) => { for (const c of n.childNodes) { if (c.nodeType === 3) { if (c.nodeValue) out.push({ text: c.nodeValue, options: { ...f } }); } else if (c.nodeType === 1) { const t = c.tagName; const g = { ...f }; if (t === 'B' || t === 'STRONG' || c.style.fontWeight === 'bold' || +c.style.fontWeight >= 600) g.bold = true; if (t === 'I' || t === 'EM' || c.style.fontStyle === 'italic') g.italic = true; if (t === 'U') g.underline = { style: 'sng' }; if (c.style.color) { const h = rgbHex(c.style.color); if (h) g.color = h; }
      if (t === 'BR') { out.push({ text: '', options: { ...f, breakLine: true } }); continue; }
      const block = /^(P|DIV|LI|H\d|TR)$/.test(t);
      if (t === 'LI') g.bullet = true;
      if (t === 'TD' || t === 'TH') { walk(c, g); out.push({ text: '  ', options: { ...f } }); continue; }
      walk(c, g);
      if (block && out.length) out[out.length - 1].options = { ...out[out.length - 1].options, breakLine: true }; } } };
  walk(d, base);
  if (out.length) delete out[out.length - 1].options.breakLine;
  return out.length ? out : [{ text: '', options: base }];
}
const rgbHex = c => { if (!c) return null; if (c[0] === '#') return c.slice(1, 7).toUpperCase(); const m = c.match(/(\d+)\D+(\d+)\D+(\d+)/); return m ? [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase() : null; };
async function toPptx() {
  syncEditing(); const P = await T.lib('pptx'); const p = new P(); p.layout = 'LAYOUT_16x9'; p.title = T.rec.name;
  const t = th(); const inch = v => v / 96;
  for (const s of deck.slides) {
    const ps = p.addSlide(); ps.background = { color: rgbHex(s.bg || t.bg) };
    if (s.notes) ps.addNotes(s.notes);
    const f = deck.footer, showF = f && !(f.skipTitle && s.layout === 'title'), fc = rgbHex(t.fg);
    if (showF && f.num) ps.slideNumber = { x: 9.0, y: 5.2, w: .6, h: .3, fontFace: 'Figtree', fontSize: 10, color: fc, align: 'right' };
    if (showF && f.text) ps.addText(f.text, { x: 2.5, y: 5.2, w: 5, h: .3, fontFace: 'Figtree', fontSize: 10, color: fc, align: 'center' });
    if (showF && f.date) ps.addText(new Date().toLocaleDateString(), { x: .4, y: 5.2, w: 2, h: .3, fontFace: 'Figtree', fontSize: 10, color: fc });
    for (const e of s.els) {
      const box = { x: inch(e.x), y: inch(e.y), w: inch(e.w), h: inch(e.h), rotate: e.rot || 0 };
      const font = e.font === 'title' ? t.title : e.font || t.body;
      const base = { fontFace: font, fontSize: Math.round((e.size || 24) * .75), color: rgbHex(color(e.color, e.type === 'shape' ? '#ffffff' : t.fg)), bold: !!e.bold, italic: !!e.italic };
      const textOpts = { ...box, align: e.align || 'left', valign: { 'flex-start': 'top', center: 'middle', 'flex-end': 'bottom' }[e.valign || (e.type === 'shape' ? 'center' : 'flex-start')], margin: 4, fit: 'shrink' };
      if (e.type === 'image') { ps.addImage({ data: e.src, ...box, sizing: { type: 'contain', w: box.w, h: box.h } }); continue; }
      if (e.type === 'chart') {
        const kind = e.kind || 'column', pie = kind === 'pie' || kind === 'doughnut'; const series = (pie ? e.series.slice(0, 1) : e.series).map(sr => ({ name: sr.name, labels: e.labels, values: sr.values.map(v => +v || 0) }));
        const type = { column: p.ChartType.bar, bar: p.ChartType.bar, line: p.ChartType.line, pie: p.ChartType.pie, doughnut: p.ChartType.doughnut }[kind];
        ps.addChart(type, series, { ...box, barDir: kind === 'bar' ? 'bar' : 'col', chartColors: palette().map(c => c.slice(1).toUpperCase()), showLegend: e.legend !== false && (series.length > 1 || pie), legendPos: 'b', legendFontFace: t.body, legendColor: rgbHex(t.fg), showTitle: !!e.title, title: e.title || '', titleColor: rgbHex(t.fg), titleFontFace: t.body, titleFontSize: 15, catAxisLabelColor: rgbHex(t.fg), valAxisLabelColor: rgbHex(t.fg), catAxisLabelFontFace: t.body, valAxisLabelFontFace: t.body, showPercent: pie, showValue: false, dataLabelColor: 'FFFFFF', lineSize: 2 });
        continue;
      }
      if (e.type === 'shape') {
        const map = { rect: p.ShapeType.rect, round: p.ShapeType.roundRect, ellipse: p.ShapeType.ellipse, triangle: p.ShapeType.triangle, arrow: p.ShapeType.rightArrow, star: p.ShapeType.star5, line: p.ShapeType.line };
        const fillC = rgbHex(color(e.fill, t.accent));
        const opts = { ...textOpts, shape: map[e.shape] || p.ShapeType.rect, fill: e.shape === 'line' ? undefined : { color: fillC, transparency: e.op != null ? Math.round((1 - e.op) * 100) : 0 }, line: e.shape === 'line' ? { color: fillC, width: Math.max(2, e.sw || 3) * .75 } : (e.stroke && e.stroke !== 'none' ? { color: rgbHex(color(e.stroke)), width: (e.sw || 3) * .75 } : undefined) };
        if (e.shape === 'line') { opts.y = inch(e.y + e.h / 2); opts.h = 0; }
        const txt = T.strip(e.html || '').trim();
        ps.addText(txt ? htmlToRuns(e.html, base) : '', opts); continue;
      }
      ps.addText(htmlToRuns(e.html || '', base), textOpts);
    }
  }
  return p.write({ outputType: 'blob' });
}
async function fromPptx(buf) {
  const JSZip = await T.lib('jszip'); const z = await JSZip.loadAsync(buf);
  const pres = new DOMParser().parseFromString(await z.file('ppt/presentation.xml').async('text'), 'application/xml');
  const sz = pres.getElementsByTagName('p:sldSz')[0]; const sw = sz ? +sz.getAttribute('cx') : 12192000, shh = sz ? +sz.getAttribute('cy') : 6858000;
  const k = W / sw, kh = H / shh;
  const presRels = new DOMParser().parseFromString(await z.file('ppt/_rels/presentation.xml.rels').async('text'), 'application/xml');
  const relMap = {}; [...presRels.getElementsByTagName('Relationship')].forEach(r => relMap[r.getAttribute('Id')] = r.getAttribute('Target'));
  const order = [...pres.getElementsByTagName('p:sldId')].map(s => relMap[s.getAttribute('r:id')]).filter(Boolean);
  const slides = [];
  for (const target of order) {
    const path = 'ppt/' + target.replace(/^\.?\//, '').replace(/^\.\.\//, ''); const f = z.file(path); if (!f) continue;
    const doc = new DOMParser().parseFromString(await f.async('text'), 'application/xml');
    const relPath = path.replace(/slides\/(slide\d+\.xml)$/, 'slides/_rels/$1.rels'); const rels = {};
    if (z.file(relPath)) { const rd = new DOMParser().parseFromString(await z.file(relPath).async('text'), 'application/xml'); [...rd.getElementsByTagName('Relationship')].forEach(r => rels[r.getAttribute('Id')] = r.getAttribute('Target')); }
    const s = { id: T.uid(), layout: 'blank', bg: '', notes: '', els: [] };
    const bgc = doc.querySelector('bg srgbClr'); if (bgc) s.bg = '#' + bgc.getAttribute('val');
    const xfrm = n => { const off = n.getElementsByTagName('a:off')[0], ext = n.getElementsByTagName('a:ext')[0]; return off && ext ? { x: Math.round(+off.getAttribute('x') * k), y: Math.round(+off.getAttribute('y') * kh), w: Math.round(+ext.getAttribute('cx') * k), h: Math.round(+ext.getAttribute('cy') * kh) } : null; };
    let fallbackY = 40;
    for (const sp of doc.getElementsByTagName('p:sp')) {
      const ph = sp.getElementsByTagName('p:ph')[0]; const type = ph ? ph.getAttribute('type') : '';
      const isTitle = type === 'title' || type === 'ctrTitle';
      let box = xfrm(sp) || (isTitle ? { x: 60, y: 36, w: 840, h: 90 } : { x: 60, y: (fallbackY += 100), w: 840, h: 340 });
      const paras = [...sp.getElementsByTagName('a:p')].map(p => { const runs = [...p.getElementsByTagName('a:r')].map(r => { const t = T.esc(r.getElementsByTagName('a:t')[0]?.textContent || ''); const pr = r.getElementsByTagName('a:rPr')[0]; let h = t; if (pr?.getAttribute('b') === '1') h = `<b>${h}</b>`; if (pr?.getAttribute('i') === '1') h = `<i>${h}</i>`; const c = pr?.getElementsByTagName('a:srgbClr')[0]; if (c) h = `<span style="color:#${c.getAttribute('val')}">${h}</span>`; return h; }).join(''); return { h: runs, bullet: !!p.getElementsByTagName('a:buChar')[0] || (!isTitle && type === 'body') }; }).filter(p => p.h.trim());
      const szv = sp.getElementsByTagName('a:rPr')[0]?.getAttribute('sz') || sp.getElementsByTagName('a:defRPr')[0]?.getAttribute('sz');
      const fill = sp.querySelector('spPr > solidFill srgbClr'); const geom = sp.getElementsByTagName('a:prstGeom')[0]?.getAttribute('prst');
      const html = paras.some(p => p.bullet) ? `<ul>${paras.map(p => `<li>${p.h}</li>`).join('')}</ul>` : paras.map(p => `<p>${p.h}</p>`).join('');
      if (fill && geom && !ph) s.els.push({ id: T.uid(), type: 'shape', shape: { roundRect: 'round', ellipse: 'ellipse', triangle: 'triangle', rightArrow: 'arrow', star5: 'star' }[geom] || 'rect', ...box, fill: '#' + fill.getAttribute('val'), html, size: szv ? Math.round(+szv / 100 / .75) : 20 });
      else if (paras.length) s.els.push({ id: T.uid(), type: 'text', ...box, html, size: szv ? Math.round(+szv / 100 / .75) : isTitle ? 40 : 22, bold: isTitle, font: isTitle ? 'title' : '', align: 'left' });
    }
    for (const pic of doc.getElementsByTagName('p:pic')) {
      const blip = pic.getElementsByTagName('a:blip')[0]; const rid = blip?.getAttribute('r:embed'); const tgt = rels[rid]; if (!tgt) continue;
      const mp = 'ppt/' + tgt.replace(/^\.\.\//, ''); const mf = z.file(mp); if (!mf) continue;
      const ext = mp.split('.').pop().toLowerCase(); const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml' }[ext]; if (!mime) continue;
      const box = xfrm(pic) || { x: 200, y: 120, w: 560, h: 300 };
      s.els.push({ id: T.uid(), type: 'image', ...box, src: `data:${mime};base64,` + await mf.async('base64') });
    }
    const np = Object.values(rels).find(r => /notesSlide/.test(r)); if (np) { const nf = z.file('ppt/' + np.replace(/^\.\.\//, '')); if (nf) { const nd = new DOMParser().parseFromString(await nf.async('text'), 'application/xml'); s.notes = [...nd.getElementsByTagName('p:sp')].filter(sp => sp.getElementsByTagName('p:ph')[0]?.getAttribute('type') === 'body').map(sp => [...sp.getElementsByTagName('a:t')].map(t => t.textContent).join(' ')).join('\n'); } }
    slides.push(s);
  }
  if (!slides.length) throw new Error('No slides found in this file');
  return { theme: 'paper', trans: 'fade', slides };
}
app.apply = d => { deck = d; lastSnap = JSON.stringify(deck); cur = Math.min(cur, deck.slides.length - 1); if (selId && !deck.slides[cur].els.some(e => e.id === selId)) selId = null; render(); };
app.thumb = d => { if (!d || !d.slides || !d.slides.length) return ''; const keep = deck; deck = d; try { return `<div class="mini-slide"><div class="mini-slide-in">${slideHTML(d.slides[0], false)}</div></div>`; } finally { deck = keep; } };
app.isBusy = () => !!editingId || !!document.querySelector('.present,.ov,.pv');
T.register(app);
})();

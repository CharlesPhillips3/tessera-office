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
let deck, cur = 0, selId = null, editingId = null, host, canvas, stageEl, scale = 1, ro;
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
    host.innerHTML = `<div class="sl-wrap"><div class="sl-thumbs" id="slThumbs"></div><div class="sl-main"><div class="sl-stage" id="slStage"><div class="sl-canvas" id="slCanvas"></div></div><textarea class="sl-notes" id="slNotes" placeholder="Speaker notes — only you see these"></textarea></div></div><div class="status"><span id="slInfo"></span><span class="grow"></span><span>Double-click text to edit · Delete removes · arrows nudge</span></div>`;
    stageEl = T.$('#slStage'); canvas = T.$('#slCanvas');
    ribbon(); render();
    ro = new ResizeObserver(fit); ro.observe(stageEl);
    stageEl.addEventListener('mousedown', down);
    stageEl.addEventListener('dblclick', dbl);
    document.addEventListener('keydown', keys);
    T.$('#slNotes').oninput = e => { slide().notes = e.target.value; T.changed(); };
    T.$('#slThumbs').onclick = e => { const t = e.target.closest('.sl-th'); if (t) { syncEditing(); cur = +t.dataset.i; selId = null; render(); } };
    T.$('#slThumbs').oncontextmenu = e => { const t = e.target.closest('.sl-th'); if (!t) return; e.preventDefault(); cur = +t.dataset.i; render(); T.menu(t, [{ label: 'Duplicate', fn: () => cmd('dup') }, { label: 'Move up', fn: () => cmd('up') }, { label: 'Move down', fn: () => cmd('down') }, '-', { label: 'Delete slide', fn: () => cmd('delslide') }]); };
  },
  unmount() { document.removeEventListener('keydown', keys); ro && ro.disconnect(); }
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
function elHTML(e, live) {
  const t = th(); const font = e.font === 'title' ? t.title : e.font || t.body;
  const va = e.valign || (e.type === 'shape' ? 'center' : 'flex-start');
  const tx = e.type === 'image' ? `<img src="${e.src}" alt="">` : `<div class="tx" style="font-family:'${font}',sans-serif;font-size:${e.size || 24}px;color:${color(e.color, e.type === 'shape' ? '#fff' : t.fg)};text-align:${e.align || 'left'};justify-content:${va};${e.bold ? 'font-weight:700;' : ''}${e.italic ? 'font-style:italic;' : ''}line-height:1.2;padding:${e.type === 'shape' ? 10 : 4}px"${live && editingId === e.id ? ' contenteditable="true"' : ''}>${e.html || ''}</div>`;
  return `<div class="sl-el ${live && selId === e.id ? 'sel' : ''} ${live && editingId === e.id ? 'editing' : ''}" data-id="${e.id}" style="left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px;${e.rot ? `transform:rotate(${e.rot}deg);` : ''}${e.op != null ? `opacity:${e.op};` : ''}">${e.type === 'shape' ? shapeSVG(e) : ''}${tx}</div>`;
}
function slideHTML(s, live) { return `<div class="slide" style="background:${s.bg || th().bg}">${s.els.map(e => elHTML(e, live)).join('')}${live ? handles() : ''}</div>`; }
function handles() { const e = selId && elById(selId); if (!e || editingId) return ''; return ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(d => { const x = d.includes('w') ? e.x : d.includes('e') ? e.x + e.w : e.x + e.w / 2, y = d.includes('n') ? e.y : d.includes('s') ? e.y + e.h : e.y + e.h / 2; return `<div class="hd" data-h="${d}" style="left:${x - 6}px;top:${y - 6}px;cursor:${d}-resize"></div>`; }).join(''); }
function render() { renderSlide(); thumbs(); }
function renderSlide() {
  canvas.innerHTML = slideHTML(slide(), true); fit();
  T.$('#slNotes').value = slide().notes || '';
  T.$('#slInfo').textContent = `Slide ${cur + 1} of ${deck.slides.length} · Theme: ${th().name}`;
  if (editingId) { const tx = canvas.querySelector(`[data-id="${editingId}"] .tx`); if (tx) { tx.focus(); tx.addEventListener('input', () => T.changed()); } }
  syncRibbon();
}
const thumbs = T.debounce(() => {
  if (!T.$('#slThumbs') || T.cur !== app) return;
  T.$('#slThumbs').innerHTML = deck.slides.map((s, i) => `<div class="sl-th ${i === cur ? 'on' : ''}" data-i="${i}"><span class="num">${i + 1}</span><div class="box">${slideHTML(s, false)}</div></div>`).join('');
  T.$('#slThumbs .on')?.scrollIntoView({ block: 'nearest' });
}, 60);
function fit() { const r = stageEl.getBoundingClientRect(); scale = Math.min((r.width - 40) / W, (r.height - 40) / H); scale = Math.max(.1, scale); canvas.style.transform = `translate(${-W * scale / 2}px,${-H * scale / 2}px) scale(${scale})`; }
function syncEditing() { if (!editingId || !canvas) return; const tx = canvas.querySelector(`[data-id="${editingId}"] .tx`); const e = elById(editingId); if (tx && e) e.html = T.clean(tx.innerHTML); }
function stopEditing() { if (!editingId) return; syncEditing(); editingId = null; T.changed(); render(); }
const changed = () => { T.changed(); render(); };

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
  const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); if (moved) { T.changed(); thumbs(); } else if (wasSel && mode === 'move' && e.type !== 'image') edit(e.id); };
  addEventListener('mousemove', mv); addEventListener('mouseup', up);
}
function dbl(ev) { const el = ev.target.closest('.sl-el') || (ev.clientX != null && document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.sl-el')); if (!el) return; edit(el.dataset.id); }
function edit(id) { const e = elById(id); if (!e || e.type === 'image' || editingId === id) return; selId = e.id; editingId = e.id; renderSlide(); const tx = canvas.querySelector(`[data-id="${e.id}"] .tx`); if (tx) { const r = document.createRange(); r.selectNodeContents(tx); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } }
function keys(ev) {
  if (T.cur !== app || document.querySelector('.ov,.present')) return;
  const tag = document.activeElement?.tagName; if (editingId || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (ev.key === 'Escape' && editingId) stopEditing(); return; }
  const e = selId && elById(selId);
  if (ev.key === 'F5') { ev.preventDefault(); return present(ev.shiftKey ? cur : 0); }
  if (!e) { if (ev.key === 'PageDown' || (ev.key === 'ArrowDown' && !e)) { cur = Math.min(deck.slides.length - 1, cur + 1); render(); } if (ev.key === 'PageUp' || ev.key === 'ArrowUp') { cur = Math.max(0, cur - 1); render(); } return; }
  const step = ev.shiftKey ? 10 : 1;
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); slide().els = slide().els.filter(x => x !== e); selId = null; return changed(); }
  const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
  if (mv) { ev.preventDefault(); e.x += mv[0]; e.y += mv[1]; return changed(); }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'd') { ev.preventDefault(); return cmd('dupel'); }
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
    { name: 'Home', html: T.grp('Slides', [T.rb('new', 'New slide', I.plus, { big: true }), T.rb('dup', 'Duplicate', I.copy), T.rb('delslide', 'Delete', I.trash), `<select class="rsel" data-cmd="layout" title="Change layout"><option value="">Layout…</option>${layoutBtns.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`]) +
      T.grp('Font', [`<select class="rsel" data-cmd="font" title="Font"><option value="">Theme font</option><option value="title">Theme heading</option>${['Figtree', 'Source Serif 4', 'Lora', 'Space Grotesk', 'IBM Plex Mono', 'Caveat'].map(f => `<option>${f}</option>`).join('')}</select>`, `<input class="rnum" type="number" data-cmd="size" min="8" max="200" title="Font size" placeholder="Size">`, T.ri('grow', 'Bigger', '<b>A+</b>'), T.ri('shrink', 'Smaller', '<b>A−</b>'), T.ri('bold', 'Bold', '<b style="font-family:serif">B</b>'), T.ri('italic', 'Italic', '<i style="font-family:serif;font-weight:700">I</i>'), T.ri('underline', 'Underline', '<u style="font-family:serif;font-weight:700">U</u>'), `<label class="rcolor" title="Text colour"><input type="color" data-cmd="color" value="#e2552d"></label>`]) +
      T.grp('Paragraph', [T.ri('align', 'Left', I.al, 'left'), T.ri('align', 'Center', I.ac, 'center'), T.ri('align', 'Right', I.ar, 'right'), T.ri('bullets', 'Bullets', I.ul), T.ri('valign', 'Top', I.up, 'flex-start'), T.ri('valign', 'Middle', '<b>≡</b>', 'center'), T.ri('valign', 'Bottom', I.down, 'flex-end')]) +
      T.grp('Arrange', [T.rb('front', 'Bring to front'), T.rb('back', 'Send to back'), T.rb('dupel', 'Duplicate item'), T.rb('delel', 'Delete item')]) },
    { name: 'Insert', html: T.grp('Text', [T.rb('textbox', 'Text box', I.text, { big: true })]) + T.grp('Shapes', Object.entries(SHAPES).map(([k, l]) => T.rb('shape', l, '', { val: k }))) + T.grp('Media', [T.rb('image', 'Picture', I.image, { big: true }), T.rb('table', 'Table', I.table, { big: true })]) },
    { name: 'Design', html: T.grp('Themes', Object.entries(THEMES).map(([k, t]) => `<button type="button" class="rb" data-cmd="theme" data-val="${k}" title="${t.name}"><span style="display:inline-block;width:22px;height:16px;border-radius:3px;background:${t.bg};border:1px solid #8884;box-shadow:inset -8px 0 ${t.accent}"></span>${t.name}</button>`)) +
      T.grp('Background', [`<label class="rcolor" title="Slide background"><input type="color" data-cmd="bg" value="#ffffff"></label>`, T.rb('bgreset', 'Use theme'), T.rb('bgall', 'Apply to all')]) +
      T.grp('Shape style', [`<label class="rcolor" title="Shape fill"><input type="color" data-cmd="fill" value="#e2552d"></label>`, `<label class="rcolor" title="Outline"><input type="color" data-cmd="stroke" value="#1d2129"></label>`, T.rb('nostroke', 'No outline'), `<select class="rsel" data-cmd="op" title="Transparency"><option value="">Opacity</option><option value="1">100%</option><option value=".8">80%</option><option value=".6">60%</option><option value=".4">40%</option><option value=".2">20%</option></select>`, `<input class="rnum" type="number" data-cmd="rot" min="-180" max="180" step="5" title="Rotate (degrees)" placeholder="Rotate">`]) },
    { name: 'Transitions', html: T.grp('Transition for all slides', ['none', 'fade', 'slide', 'zoom'].map(t => T.rb('trans', t[0].toUpperCase() + t.slice(1), '', { val: t }))) },
    { name: 'Slide Show', html: T.grp('Start', [T.rb('play', 'From beginning (F5)', I.play, { big: true }), T.rb('playcur', 'From this slide', I.play, { big: true })]) + T.grp('Order', [T.rb('up', 'Move slide up', I.up), T.rb('down', 'Move slide down', I.down)]) }
  ], cmd);
}
function syncRibbon() { T.$$('#ribbon [data-cmd=theme]').forEach(b => b.classList.toggle('on', b.dataset.val === deck.theme)); T.$$('#ribbon [data-cmd=trans]').forEach(b => b.classList.toggle('on', b.dataset.val === (deck.trans || 'fade'))); const e = selId && elById(selId); const sz = T.$('#ribbon [data-cmd=size]'); if (sz) sz.value = e && e.size ? e.size : ''; }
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
  }
}

/* ---------- presenter ---------- */
function present(start) {
  stopEditing(); let i = start; const ov = document.createElement('div'); ov.className = 'present'; ov.tabIndex = 0;
  const show = (dir = 1) => {
    const s = deck.slides[i]; const k = Math.min(innerWidth / W, innerHeight / H);
    ov.innerHTML = slideHTML(s, false) + `<div class="pinfo">${i + 1} / ${deck.slides.length} · Esc to exit</div>`;
    const el = ov.querySelector('.slide'); const tr = deck.trans || 'fade';
    el.style.transform = `scale(${k})`;
    if (tr !== 'none') { el.style.transition = 'none'; el.style.opacity = '0'; if (tr === 'slide') el.style.transform = `translateX(${dir * 80}px) scale(${k})`; if (tr === 'zoom') el.style.transform = `scale(${k * .9})`;
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; el.style.opacity = '1'; el.style.transform = `scale(${k})`; })); }
  };
  const go = d => { const n = i + d; if (n < 0) return; if (n >= deck.slides.length) return close(); i = n; show(d); };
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
    for (const e of s.els) {
      const box = { x: inch(e.x), y: inch(e.y), w: inch(e.w), h: inch(e.h), rotate: e.rot || 0 };
      const font = e.font === 'title' ? t.title : e.font || t.body;
      const base = { fontFace: font, fontSize: Math.round((e.size || 24) * .75), color: rgbHex(color(e.color, e.type === 'shape' ? '#ffffff' : t.fg)), bold: !!e.bold, italic: !!e.italic };
      const textOpts = { ...box, align: e.align || 'left', valign: { 'flex-start': 'top', center: 'middle', 'flex-end': 'bottom' }[e.valign || (e.type === 'shape' ? 'center' : 'flex-start')], margin: 4, fit: 'shrink' };
      if (e.type === 'image') { ps.addImage({ data: e.src, ...box, sizing: { type: 'contain', w: box.w, h: box.h } }); continue; }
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
app.apply = d => { deck = d; cur = Math.min(cur, deck.slides.length - 1); if (selId && !deck.slides[cur].els.some(e => e.id === selId)) selId = null; render(); };
app.isBusy = () => !!editingId || !!document.querySelector('.present,.ov');
T.register(app);
})();

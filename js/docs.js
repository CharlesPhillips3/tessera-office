/* Tessera Docs — word processor */
(() => {
const I = T.icons;
const FONTS = ['Source Serif 4', 'Figtree', 'Lora', 'Space Grotesk', 'IBM Plex Mono', 'Caveat', 'Georgia', 'Arial', 'Times New Roman', 'Courier New'];
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];
const MARGINS = { narrow: .5, moderate: .75, normal: 1, wide: 1.5 };
const PAPER = { letter: [8.5, 11, 'Letter'], a4: [8.27, 11.69, 'A4'], legal: [8.5, 14, 'Legal'] };
const SPECIAL = '© ® ™ § ¶ † ‡ • … – — ‘ ’ “ ” « » ° ± × ÷ ≠ ≤ ≥ ≈ ∞ √ π µ Ω € £ ¥ ¢ ½ ¼ ¾ → ← ↑ ↓ ✓ ✗ ★ ☐ ☑'.split(' ');
let page, wrap, saved = null, picked = null, data, zoom = 1, findTerm = '', painter = null, plainPaste = false, speaking = false, showCmts = true;

const B = s => `<b style="font-family:serif">${s}</b>`;
const app = {
  id: 'docs', name: 'Docs', noun: 'document', color: '#3f51e0',
  imports: ['docx', 'html', 'htm', 'txt', 'md'],
  blank: () => ({ html: '<p><br></p>', margin: 'normal', orient: 'portrait', paper: 'letter', color: '#ffffff', font: 'Source Serif 4', lh: 1.5, header: '', footer: '', pageNums: 'none', firstDiff: false, comments: [] }),
  exports: [
    { label: 'Word (.docx)', ext: 'docx', fn: () => T.buildDocx(exportRoot(), docxOpts()) },
    { label: 'Web page (.html)', ext: 'html', mime: 'text/html', fn: () => fullHTML() },
    { label: 'Plain text (.txt)', ext: 'txt', mime: 'text/plain', fn: () => page.innerText },
    { label: 'Markdown (.md)', ext: 'md', mime: 'text/markdown', fn: () => toMD(exportRoot()) }
  ],
  print: () => T.printHTML(printCSS() + printBody(), T.rec.name),
  getData: () => ({ ...data, html: clean() }),
  thumb: d => `<div class="mini-doc"><div class="mini-doc-in" style="font-family:'${T.esc(d.font || 'Source Serif 4')}',serif">${T.clean(d.html || '')}</div></div>`,
  async importFile(f, ext) {
    if (ext === 'docx') { const m = await T.lib('mammoth'); const r = await m.convertToHtml({ arrayBuffer: await T.readBuf(f) }, { convertImage: m.images.imgElement(img => img.read('base64').then(b => ({ src: `data:${img.contentType};base64,${b}` }))) }); return { ...app.blank(), html: T.clean(r.value) || '<p></p>' }; }
    const txt = await T.readText(f);
    if (ext === 'html' || ext === 'htm') { const d = new DOMParser().parseFromString(txt, 'text/html'); return { ...app.blank(), html: T.clean(d.body.innerHTML) }; }
    if (ext === 'md') return { ...app.blank(), html: fromMD(txt) };
    return { ...app.blank(), html: txt.split(/\r?\n/).map(l => `<p>${T.esc(l) || '<br>'}</p>`).join('') };
  },
  mount(host, d) {
    data = { ...app.blank(), ...d }; data.comments ||= []; zoom = 1; painter = null;
    host.innerHTML = `<div class="docs-main"><div class="docs-scroll"><div class="pagewrap"><div class="d-hdr" title="Double-click to edit the header"></div><div class="page" contenteditable="true" spellcheck="true"></div><div class="d-ftr" title="Double-click to edit the footer"></div><div class="d-guides"></div></div></div><aside class="d-cmts" id="dCmts"></aside></div>
      <div class="status"><span id="dWords"></span><span id="dChars"></span><span id="dPages"></span><span id="dPaint" class="note" style="margin:0"></span><span class="grow"></span><span>Zoom</span><input type="range" min="50" max="200" value="100" id="dZoom" aria-label="Zoom" style="width:120px"><span id="dZv">100%</span></div>`;
    page = T.$('.page', host); wrap = T.$('.pagewrap', host); page.innerHTML = data.html;
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('defaultParagraphSeparator', false, 'p');
    applyLayout(); ribbon(); drawComments();
    page.addEventListener('input', () => { T.changed(); stats(); guides(); });
    page.addEventListener('keydown', keys);
    page.addEventListener('paste', paste);
    page.addEventListener('mouseup', () => { if (painter) setTimeout(applyPainter, 0); });
    page.addEventListener('click', e => { picked?.classList.remove('picked'); picked = e.target.tagName === 'IMG' ? e.target : null; picked?.classList.add('picked'); const c = e.target.closest('.cmt'); if (c) focusComment(c.dataset.c, false); });
    page.addEventListener('drop', async e => { const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); const r = document.caretRangeFromPoint?.(e.clientX, e.clientY); if (r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); } document.execCommand('insertImage', false, await T.readURL(f)); T.changed(); } });
    T.$('.d-hdr', host).ondblclick = () => headerFooter('header'); T.$('.d-ftr', host).ondblclick = () => headerFooter('footer');
    document.addEventListener('selectionchange', selChange);
    T.$('#dZoom').oninput = e => setZoom(+e.target.value);
    stats(); guides(); page.focus();
  },
  unmount() { document.removeEventListener('selectionchange', selChange); try { speechSynthesis.cancel(); } catch (e) { } }
};
function clean() { const c = page.cloneNode(true); c.querySelectorAll('.picked').forEach(e => e.classList.remove('picked')); c.querySelectorAll('.cmt.on').forEach(e => e.classList.remove('on')); return c.innerHTML; }
function exportRoot() { const d = document.createElement('div'); d.innerHTML = clean(); return d; }
const paperIn = () => { const p = PAPER[data.paper] || PAPER.letter; return data.orient === 'landscape' ? [p[1], p[0]] : [p[0], p[1]]; };
function docxOpts() { return { orient: data.orient, marginIn: MARGINS[data.margin], title: T.rec.name, font: data.font, paper: data.paper, lh: data.lh, header: data.header, footer: data.footer, pageNums: data.pageNums, firstDiff: data.firstDiff, comments: data.comments }; }
function fullHTML() {
  const body = exportRoot(); body.querySelectorAll('.cmt').forEach(s => s.replaceWith(...s.childNodes));
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${T.esc(T.rec.name)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{max-width:760px;margin:40px auto;padding:0 20px;font:17px/1.6 Georgia,serif;color:#1b1b1b}h1,h2,h3,h4{font-family:system-ui,sans-serif}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px}img{max-width:100%}blockquote{border-left:4px solid #3f51e0;margin-left:0;padding-left:1em;color:#444}header,footer{color:#666;font:13px system-ui,sans-serif}</style></head><body>${data.header ? `<header>${T.esc(data.header)}</header>` : ''}${body.innerHTML}${data.footer ? `<footer>${T.esc(data.footer)}</footer>` : ''}</body></html>`;
}
const cssStr = s => '"' + String(s || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ') + '"';
function printCSS() {
  const [w, h] = paperIn(), m = MARGINS[data.margin];
  const num = 'counter(page)';
  const box = (pos) => { const parts = []; if (pos === 'top-center' && data.header) parts.push(cssStr(data.header)); if (pos === 'bottom-center' && data.footer) parts.push(cssStr(data.footer)); if (data.pageNums === pos) parts.push((parts.length ? '"  ·  " ' : '') + num); return parts.length ? `@${pos}{content:${parts.join(' ')};font:9.5pt Figtree,Arial,sans-serif;color:#555}` : ''; };
  const right = data.pageNums === 'bottom-right' ? `@bottom-right{content:${num};font:9.5pt Figtree,Arial,sans-serif;color:#555}` : data.pageNums === 'top-right' ? `@top-right{content:${num};font:9.5pt Figtree,Arial,sans-serif;color:#555}` : '';
  return `<style>@page{size:${w}in ${h}in;margin:${m}in;${box('top-center')}${box('bottom-center')}${right}}${data.firstDiff ? '@page:first{@top-center{content:none}@bottom-center{content:none}@top-right{content:none}@bottom-right{content:none}}' : ''}
    body{font:12pt/${data.lh || 1.5} '${data.font}',serif;margin:0;color:#111}hr.pb{page-break-after:always;border:0;margin:0}img{max-width:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 8px}h1,h2,h3,h4{font-family:Figtree,Arial,sans-serif;break-after:avoid}blockquote{border-left:4px solid #3f51e0;margin:.6em 0;padding:.2em 1em;color:#444;font-style:italic}.cmt{background:none!important;border:0!important}</style>`;
}
function printBody() { return clean(); }
function applyLayout() {
  const [w, h] = paperIn();
  wrap.style.width = w + 'in'; page.style.minHeight = h + 'in';
  page.style.padding = MARGINS[data.margin] + 'in'; page.style.background = data.color; page.style.fontFamily = `'${data.font}',Georgia,serif`; page.style.lineHeight = data.lh || 1.5;
  wrap.style.setProperty('--m', MARGINS[data.margin] + 'in'); wrap.style.setProperty('--pg', data.color);
  const hdr = T.$('.d-hdr'), ftr = T.$('.d-ftr');
  const num = p => data.pageNums.startsWith(p) ? ' · 1' : '';
  const hf = (txt, right, center) => (txt ? `<span>${T.esc(txt)}${center ? '  ·  Page 1' : ''}</span>` : center ? '<span>Page 1</span>' : '') + (right ? '<b class="hf-r">1</b>' : '');
  hdr.innerHTML = hf(data.header, data.pageNums === 'top-right', false); hdr.classList.toggle('empty', !hdr.textContent);
  ftr.innerHTML = hf(data.footer, data.pageNums === 'bottom-right', data.pageNums === 'bottom-center'); ftr.classList.toggle('empty', !ftr.textContent);
  hdr.style.textAlign = 'center';
  guides();
}
const guides = T.debounce(() => {
  if (!wrap || !wrap.isConnected) return; const g = T.$('.d-guides'); const [, h] = paperIn(); const ph = h * 96;
  const n = Math.max(1, Math.ceil(page.scrollHeight / ph)); g.innerHTML = Array.from({ length: n - 1 }, (_, i) => `<span style="top:${(i + 1) * ph}px">page ${i + 2}</span>`).join('');
  T.$('#dPages').textContent = `About ${n} page${n > 1 ? 's' : ''}`;
}, 250);
function setZoom(v) { zoom = v / 100; wrap.style.zoom = zoom; T.$('#dZoom').value = v; T.$('#dZv').textContent = v + '%'; }
function selChange() {
  const s = getSelection(); if (!s.rangeCount || !page.contains(s.anchorNode)) return;
  saved = s.getRangeAt(0).cloneRange();
  const st = q => { try { return document.queryCommandState(q); } catch (e) { return false; } };
  T.$$('#ribbon [data-cmd]').forEach(b => { const c = b.dataset.cmd; if (['bold', 'italic', 'underline', 'strikeThrough', 'subscript', 'superscript', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull'].includes(c)) b.classList.toggle('on', st(c)); });
  let blk = s.anchorNode; while (blk && blk !== page && !(blk.nodeType === 1 && /^(P|H1|H2|H3|H4|BLOCKQUOTE|PRE|LI)$/.test(blk.tagName))) blk = blk.parentNode;
  const sty = T.$('#ribbon [data-cmd=style]'); if (sty && blk && blk !== page) { const v = blk.tagName.toLowerCase(); if ([...sty.options].some(o => o.value === v)) sty.value = v; }
  const c = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement)?.closest('.cmt'); T.$$('.d-cmt').forEach(x => x.classList.toggle('on', !!c && x.dataset.c === c.dataset.c));
}
function restore() { page.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } }
function ex(c, v = null) { restore(); document.execCommand(c, false, v); T.changed(); selChange(); }
function insertHTML(h) { restore(); document.execCommand('insertHTML', false, h); T.changed(); stats(); guides(); }
function setSize(pt) { restore(); document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, 7); document.execCommand('styleWithCSS', false, true); page.querySelectorAll('font[size="7"]').forEach(f => { const s = document.createElement('span'); s.style.fontSize = pt + 'pt'; s.innerHTML = f.innerHTML; f.replaceWith(s); }); T.changed(); }
function stats() { const t = page.innerText.trim(); const w = t ? t.split(/\s+/).length : 0; T.$('#dWords').textContent = w.toLocaleString() + ' words'; T.$('#dChars').textContent = t.length.toLocaleString() + ' characters'; }
function keys(e) {
  const m = e.ctrlKey || e.metaKey;
  if (e.key === 'Tab') { e.preventDefault(); const li = getSelection().anchorNode?.parentElement?.closest('li'); if (li) ex(e.shiftKey ? 'outdent' : 'indent'); else ex('insertText', '    '); }
  if (m && e.key.toLowerCase() === 'f') { e.preventDefault(); findReplace(); }
  if (m && e.key.toLowerCase() === 'h') { e.preventDefault(); findReplace(); }
  if (m && e.key.toLowerCase() === 'k') { e.preventDefault(); link(); }
  if (m && e.key === 'Enter') { e.preventDefault(); insertHTML('<hr class="pb"><p><br></p>'); }
  if (m && e.shiftKey && e.key.toLowerCase() === 'v') plainPaste = true;
  if (m && e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); newComment(); }
  if (e.key === 'Escape' && painter) { painter = null; paintMode(); }
  if (m && e.key === '1' && e.altKey) { e.preventDefault(); ex('formatBlock', 'h1'); } if (m && e.key === '2' && e.altKey) { e.preventDefault(); ex('formatBlock', 'h2'); } if (m && e.key === '3' && e.altKey) { e.preventDefault(); ex('formatBlock', 'h3'); }
  if (m && e.key.toLowerCase() === 'e') { e.preventDefault(); ex('justifyCenter'); } if (m && e.key.toLowerCase() === 'l') { e.preventDefault(); ex('justifyLeft'); } if (m && e.key.toLowerCase() === 'r') { e.preventDefault(); ex('justifyRight'); } if (m && e.key.toLowerCase() === 'j') { e.preventDefault(); ex('justifyFull'); }
}
function paste(e) {
  const plain = plainPaste; plainPaste = false;
  const h = e.clipboardData.getData('text/html'), txt = e.clipboardData.getData('text/plain');
  const img = [...e.clipboardData.files].find(f => f.type.startsWith('image/'));
  if (img && !plain) { e.preventDefault(); T.readURL(img).then(u => { document.execCommand('insertImage', false, u); T.changed(); }); return; }
  if (plain) { e.preventDefault(); document.execCommand('insertText', false, txt); return; }
  if (h) { e.preventDefault(); document.execCommand('insertHTML', false, T.clean(h.replace(/<!--[\s\S]*?-->/g, '')).replace(/ class="[^"]*Mso[^"]*"/g, '')); }
}
async function link() { const u = await T.ask('Insert link', 'Web address', 'https://'); if (u) ex('createLink', u); }
async function table() {
  const r = await T.modal({ title: 'Insert table', body: '<div class="row2"><div class="field"><label>Rows</label><input name="r" type="number" min="1" max="60" value="3"></div><div class="field"><label>Columns</label><input name="c" type="number" min="1" max="12" value="3"></div></div><label><input type="checkbox" name="h" checked> Header row</label>', buttons: [{ label: 'Cancel', value: null }, { label: 'Insert', value: 1, pri: true }] });
  if (!r) return; const rows = Math.max(1, +r.r || 3), cols = Math.max(1, +r.c || 3);
  insertHTML(`<table>${Array.from({ length: rows }, (_, i) => `<tr>${Array.from({ length: cols }, () => (r.h && !i) ? '<th style="background:#eef0fb">&nbsp;</th>' : '<td>&nbsp;</td>').join('')}</tr>`).join('')}</table><p><br></p>`);
}
function tableOp(op) {
  const cell = getSelection().anchorNode?.parentElement?.closest('td,th'); if (!cell || !page.contains(cell)) return T.toast('Click inside a table cell first');
  const tr = cell.parentElement, tb = cell.closest('table'), ci = cell.cellIndex;
  if (op === 'rowA') { const n = tr.cloneNode(true); [...n.cells].forEach(c => c.innerHTML = '&nbsp;'); tr.after(n); }
  if (op === 'rowB') { const n = tr.cloneNode(true); [...n.cells].forEach(c => c.innerHTML = '&nbsp;'); tr.before(n); }
  if (op === 'rowD') { tr.remove(); if (!tb.rows.length) tb.remove(); }
  if (op === 'colA') [...tb.rows].forEach(r => { const c = r.cells[ci]; if (c) { const n = c.cloneNode(); n.innerHTML = '&nbsp;'; c.after(n); } });
  if (op === 'colD') { [...tb.rows].forEach(r => r.cells[ci]?.remove()); if (!tb.rows[0]?.cells.length) tb.remove(); }
  if (op === 'del') tb.remove();
  T.changed();
}
async function shadeCell(color) { const cell = getSelection().anchorNode?.parentElement?.closest('td,th'); if (!cell || !page.contains(cell)) return T.toast('Click inside a table cell first'); cell.style.backgroundColor = color; T.changed(); }
async function image() { const f = await T.pick('image/*'); if (!f) return; const u = await T.readURL(f); ex('insertImage', u); }
async function findReplace() {
  const sel = getSelection().toString();
  const r = await T.modal({ title: 'Find and replace', body: `<div class="field"><label>Find</label><input name="f" value="${T.esc(sel || findTerm)}"></div><div class="field"><label>Replace with</label><input name="r"></div><label><input type="checkbox" name="cs"> Match case</label> &nbsp; <label><input type="checkbox" name="ww"> Whole words</label>`, buttons: [{ label: 'Close', value: null }, { label: 'Find next', value: 'find' }, { label: 'Replace all', value: 'all', pri: true }] });
  if (!r || !r.f) return; findTerm = r.f;
  if (r.value === 'find') { page.focus(); const ok = window.find && window.find(r.f, r.cs, false, true); if (!ok) T.toast('No more matches'); return; }
  const esc = r.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const re = new RegExp(r.ww ? `\\b${esc}\\b` : esc, r.cs ? 'g' : 'gi'); let n = 0;
  const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT); const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  nodes.forEach(t => { const v = t.nodeValue.replace(re, () => { n++; return r.r; }); if (v !== t.nodeValue) t.nodeValue = v; });
  T.toast(n ? `Replaced ${n} match${n > 1 ? 'es' : ''}` : 'No matches found'); if (n) T.changed();
}
async function special() {
  await T.modal({ title: 'Insert symbol', body: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(40px,1fr));gap:4px">${SPECIAL.map(c => `<button type="button" class="btn" data-c="${c}" style="padding:4px;font-size:18px">${c}</button>`).join('')}</div>`, buttons: [{ label: 'Close', value: null }], onOpen: f => f.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { ex('insertText', b.dataset.c); }) });
}
function toc() {
  const hs = [...page.querySelectorAll('h1,h2,h3,h4')]; if (!hs.length) return T.toast('Add some headings first');
  hs.forEach((h, i) => h.id ||= 'h-' + i);
  insertHTML(`<div class="toc"><p><b>Contents</b></p>${hs.map(h => `<p style="margin:0 0 2px ${(+h.tagName[1] - 1) * 18}px"><a href="#${h.id}">${T.esc(h.textContent)}</a></p>`).join('')}</div><p><br></p>`);
}
function wordCount() {
  const t = page.innerText.trim(); const w = t ? t.split(/\s+/).length : 0; const sel = getSelection().toString().trim(); const sw = sel ? sel.split(/\s+/).length : 0;
  T.modal({ title: 'Word count', body: `<table class="ct-table">${sw ? `<tr><td>Words selected</td><td><b>${sw.toLocaleString()}</b></td></tr>` : ''}<tr><td>Words</td><td><b>${w.toLocaleString()}</b></td></tr><tr><td>Characters (with spaces)</td><td><b>${t.length.toLocaleString()}</b></td></tr><tr><td>Characters (no spaces)</td><td><b>${t.replace(/\s/g, '').length.toLocaleString()}</b></td></tr><tr><td>Paragraphs</td><td><b>${page.querySelectorAll('p,li,h1,h2,h3,h4').length}</b></td></tr><tr><td>Reading time</td><td><b>${Math.max(1, Math.round(w / 230))} min</b></td></tr><tr><td>Speaking time</td><td><b>${Math.max(1, Math.round(w / 140))} min</b></td></tr></table>` });
}

/* ---------- headers, footers, page numbers ---------- */
async function headerFooter(focus) {
  const r = await T.modal({ title: 'Header & footer', body: `<div class="field"><label>Header (top of every page)</label><input name="h" value="${T.esc(data.header)}" placeholder="e.g. Company name · Report title"></div>
    <div class="field"><label>Footer (bottom of every page)</label><input name="f" value="${T.esc(data.footer)}" placeholder="e.g. Confidential"></div>
    <div class="field"><label>Page numbers</label><select name="n">${[['none', 'None'], ['bottom-center', 'Bottom, centered'], ['bottom-right', 'Bottom right'], ['top-right', 'Top right']].map(([v, l]) => `<option value="${v}" ${v === data.pageNums ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <label><input type="checkbox" name="first" ${data.firstDiff ? 'checked' : ''}> Different first page (no header or footer on the cover)</label><p class="note">Headers, footers and page numbers appear on every page when you print, save as PDF, or download as Word.</p>`,
    buttons: [{ label: 'Cancel', value: null }, { label: 'Apply', value: 1, pri: true }], onOpen: f => f.querySelector(focus === 'footer' ? '[name=f]' : '[name=h]').focus() });
  if (!r) return; data.header = r.h; data.footer = r.f; data.pageNums = r.n; data.firstDiff = r.first; applyLayout(); T.changed();
}

/* ---------- comments ---------- */
function drawComments() {
  const el = T.$('#dCmts'); if (!el) return; const list = (data.comments || []).filter(c => page.querySelector(`.cmt[data-c="${CSS.escape(c.id)}"]`) || c.orphan);
  el.hidden = !showCmts || !list.length;
  el.innerHTML = `<div class="d-ch"><b>Comments</b><span class="grow"></span><button type="button" class="rb" id="dCmtClose" title="Hide comments">✕</button></div>` + list.map(c => `<div class="d-cmt ${c.done ? 'done' : ''}" data-c="${T.esc(c.id)}"><div class="d-ct"><span class="av" style="background:${T.collab?.me?.color || '#3f51e0'};margin:0;width:22px;height:22px;font-size:11px">${T.esc((c.author || 'M')[0].toUpperCase())}</span><b></b><small>${T.fmtDate(c.ts)}</small></div><div class="d-cq"></div><textarea rows="2" placeholder="Write a comment"></textarea><div class="d-ca"><button type="button" class="rb" data-a="done">${c.done ? 'Reopen' : '✓ Resolve'}</button><button type="button" class="rb" data-a="del">Delete</button></div></div>`).join('');
  T.$$('.d-cmt', el).forEach((n, i) => { const c = list[i]; n.querySelector('b').textContent = c.author || 'Me'; n.querySelector('textarea').value = c.text || ''; const q = [...page.querySelectorAll(`.cmt[data-c="${CSS.escape(c.id)}"]`)].map(x => x.textContent).join(' ').trim(); n.querySelector('.d-cq').textContent = q ? '“' + q.slice(0, 80) + (q.length > 80 ? '…' : '') + '”' : ''; });
  el.oninput = e => { const n = e.target.closest('.d-cmt'); if (!n) return; const c = data.comments.find(x => x.id === n.dataset.c); c.text = e.target.value; T.changed(); };
  el.onclick = e => { if (e.target.id === 'dCmtClose') { showCmts = false; return drawComments(); } const n = e.target.closest('.d-cmt'); if (!n) return; const a = e.target.closest('[data-a]')?.dataset.a; const c = data.comments.find(x => x.id === n.dataset.c);
    if (a === 'del') return deleteComment(c.id); if (a === 'done') { c.done = !c.done; T.changed(); return drawComments(); } if (e.target.tagName !== 'TEXTAREA') focusComment(c.id, true); };
}
function newComment() {
  restore(); const s = getSelection(); if (!s.rangeCount || s.isCollapsed || !page.contains(s.anchorNode)) return T.toast('Select some text to comment on');
  const id = 'c' + T.uid(); const r = s.getRangeAt(0);
  if (!wrapRange(r, id)) return T.toast('Select some text to comment on');
  data.comments.push({ id, author: (T.collab && T.collab.me && T.collab.me.name) || 'Me', text: '', ts: Date.now(), done: false });
  showCmts = true; T.changed(); drawComments();
  const ta = T.$(`.d-cmt[data-c="${CSS.escape(id)}"] textarea`); ta && ta.focus();
}
/* wrap every text piece of the range in its own span (safe across paragraphs, lists and tables) */
function wrapRange(r, id) {
  const root = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentNode;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const nodes = [];
  while (w.nextNode()) { const n = w.currentNode; if (r.intersectsNode(n) && n.nodeValue.trim()) nodes.push([n, n === r.startContainer ? r.startOffset : 0, n === r.endContainer ? r.endOffset : n.length]); }
  let made = 0;
  nodes.forEach(([n, a, b]) => { if (b <= a) return; let t = n; if (a > 0) t = t.splitText(a); if (b - a < t.length) t.splitText(b - a); if (!t.nodeValue.trim()) return; const sp = document.createElement('span'); sp.className = 'cmt'; sp.dataset.c = id; t.parentNode.insertBefore(sp, t); sp.appendChild(t); made++; });
  return made;
}
function deleteComment(id) { page.querySelectorAll(`.cmt[data-c="${CSS.escape(id)}"]`).forEach(s => s.replaceWith(...s.childNodes)); page.normalize(); data.comments = data.comments.filter(c => c.id !== id); T.changed(); drawComments(); }
function focusComment(id, scroll) {
  page.querySelectorAll('.cmt.on').forEach(x => x.classList.remove('on')); const all = page.querySelectorAll(`.cmt[data-c="${CSS.escape(id)}"]`); all.forEach(x => x.classList.add('on')); if (all[0] && scroll) all[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
  T.$$('.d-cmt').forEach(x => x.classList.toggle('on', x.dataset.c === id)); if (!showCmts) { showCmts = true; drawComments(); }
}

/* ---------- format painter, change case, read aloud ---------- */
function paintMode() { T.$('#dPaint').textContent = painter ? '🖌 Format painter: select the text to format (Esc cancels)' : ''; T.$$('#ribbon [data-cmd=painter]').forEach(b => b.classList.toggle('on', !!painter)); page.classList.toggle('painting', !!painter); }
function startPainter() {
  if (painter) { painter = null; return paintMode(); }
  restore(); const s = getSelection(); if (!s.rangeCount) return T.toast('Click in some text with the formatting you want to copy');
  let n = s.anchorNode; if (n.nodeType === 3) n = n.parentElement; const cs = getComputedStyle(n);
  painter = { bold: +cs.fontWeight >= 600, italic: cs.fontStyle === 'italic', underline: /underline/.test(cs.textDecorationLine), strike: /line-through/.test(cs.textDecorationLine), color: cs.color, font: cs.fontFamily.split(',')[0].replace(/["']/g, ''), size: parseFloat(cs.fontSize) * .75, bg: (() => { let x = n; while (x && x !== page) { const b = getComputedStyle(x).backgroundColor; if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; x = x.parentElement; } return null; })() };
  paintMode();
}
function applyPainter() {
  const p = painter; if (!p) return; const s = getSelection(); if (!s.rangeCount || s.isCollapsed || !page.contains(s.anchorNode)) return;
  saved = s.getRangeAt(0).cloneRange(); painter = null; paintMode();
  document.execCommand('removeFormat');
  if (p.bold) document.execCommand('bold'); if (p.italic) document.execCommand('italic'); if (p.underline) document.execCommand('underline'); if (p.strike) document.execCommand('strikeThrough');
  document.execCommand('foreColor', false, p.color); if (p.bg) document.execCommand('hiliteColor', false, p.bg); document.execCommand('fontName', false, p.font);
  saved = getSelection().getRangeAt(0).cloneRange(); if (Math.abs(p.size - 12) > .5) setSize(Math.round(p.size));
  T.changed();
}
function changeCase(mode) {
  restore(); const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return T.toast('Select some text first');
  const r = s.getRangeAt(0); const walk = document.createTreeWalker(r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer, NodeFilter.SHOW_TEXT); const nodes = [];
  while (walk.nextNode()) if (r.intersectsNode(walk.currentNode)) nodes.push(walk.currentNode);
  let first = true;
  nodes.forEach(t => { const a = t === r.startContainer ? r.startOffset : 0, b = t === r.endContainer ? r.endOffset : t.nodeValue.length; let mid = t.nodeValue.slice(a, b);
    if (mode === 'upper') mid = mid.toUpperCase(); else if (mode === 'lower') mid = mid.toLowerCase(); else if (mode === 'title') mid = mid.toLowerCase().replace(/(^|[\s\-(“"])(\p{L})/gu, (m, x, y) => x + y.toUpperCase()); else if (mode === 'toggle') mid = [...mid].map(ch => ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()).join(''); else if (mode === 'sentence') { mid = mid.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, x, y) => (first || x.trim() ? x + y.toUpperCase() : m)); }
    first = false; t.nodeValue = t.nodeValue.slice(0, a) + mid + t.nodeValue.slice(b); });
  T.changed();
}
function readAloud() {
  if (!('speechSynthesis' in window)) return T.toast('Read aloud isn’t available in this browser');
  if (speaking) { speechSynthesis.cancel(); speaking = false; return T.toast('Stopped reading'); }
  const sel = getSelection().toString().trim(); const text = sel || page.innerText; if (!text.trim()) return;
  const u = new SpeechSynthesisUtterance(text.slice(0, 32000)); u.rate = 1; u.onend = () => { speaking = false; }; speaking = true; speechSynthesis.speak(u);
  setTimeout(() => { if (speaking && !speechSynthesis.speaking) { speaking = false; T.toast('No voice is installed. On a Raspberry Pi run: sudo apt install espeak-ng speech-dispatcher-espeak-ng', 7000); } }, 1500);
  T.toast(sel ? 'Reading the selection… (press Read aloud again to stop)' : 'Reading the document… (press Read aloud again to stop)');
}

function ribbon() {
  const fontSel = `<select class="rsel" data-cmd="font" title="Font">${FONTS.map(f => `<option ${f === data.font ? 'selected' : ''}>${f}</option>`).join('')}</select>`;
  const sizeSel = `<select class="rsel" data-cmd="size" title="Font size" style="width:64px"><option value="">Size</option>${SIZES.map(s => `<option>${s}</option>`).join('')}</select>`;
  const styleSel = `<select class="rsel" data-cmd="style" title="Paragraph style (Ctrl+Alt+1, 2, 3 for headings)"><option value="p">Normal</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="h4">Heading 4</option><option value="blockquote">Quote</option><option value="pre">Code</option></select>`;
  const caseSel = `<select class="rsel" data-cmd="case" title="Change case" style="width:72px"><option value="">Aa</option><option value="sentence">Sentence case.</option><option value="lower">lowercase</option><option value="upper">UPPERCASE</option><option value="title">Capitalize Each Word</option><option value="toggle">tOGGLE cASE</option></select>`;
  T.ribbon([
    { name: 'Home', html: T.grp('Undo', [T.ri('undo', 'Undo (Ctrl+Z)', I.undo), T.ri('redo', 'Redo (Ctrl+Y)', I.redo), T.rb('painter', 'Format painter', '🖌', { title: 'Format painter: copy formatting from here and click-drag over other text' })]) +
      T.grp('Font', [fontSel, sizeSel, caseSel, T.ri('bold', 'Bold (Ctrl+B)', B('B')), T.ri('italic', 'Italic (Ctrl+I)', '<i style="font-family:serif;font-weight:700">I</i>'), T.ri('underline', 'Underline (Ctrl+U)', '<u style="font-family:serif;font-weight:700">U</u>'), T.ri('strikeThrough', 'Strikethrough', '<s style="font-family:serif;font-weight:700">S</s>'), T.ri('subscript', 'Subscript', '<span>x<sub>2</sub></span>'), T.ri('superscript', 'Superscript', '<span>x<sup>2</sup></span>'),
        `<label class="rcolor" title="Text colour"><input type="color" data-cmd="foreColor" value="#c62828"></label>`, `<label class="rcolor" title="Highlight"><input type="color" data-cmd="hiliteColor" value="#ffe86b"></label>`, T.ri('removeFormat', 'Clear formatting', '<span style="font-weight:700">T<sub>x</sub></span>')]) +
      T.grp('Paragraph', [T.ri('insertUnorderedList', 'Bullets', I.ul), T.ri('insertOrderedList', 'Numbering', I.ol), T.ri('outdent', 'Decrease indent', I.outdent), T.ri('indent', 'Increase indent', I.indent), T.ri('justifyLeft', 'Align left (Ctrl+L)', I.al), T.ri('justifyCenter', 'Center (Ctrl+E)', I.ac), T.ri('justifyRight', 'Align right (Ctrl+R)', I.ar), T.ri('justifyFull', 'Justify (Ctrl+J)', I.aj)]) +
      T.grp('Styles', [styleSel]) +
      T.grp('Editing', [T.rb('find', 'Find & replace', I.search), T.rb('plain', 'Paste plain text', '', { title: 'Next paste drops formatting (or press Ctrl+Shift+V)' })]) },
    { name: 'Insert', html: T.grp('Pages', [T.rb('pb', 'Page break', '', { title: 'Page break (Ctrl+Enter)' }), T.rb('hf', 'Header & footer', '', { big: true }), T.rb('pnum', 'Page numbers', '', { big: true })]) + T.grp('Tables', [T.rb('table', 'Table', I.table, { big: true })]) +
      T.grp('Table tools', [T.rb('rowB', 'Row above'), T.rb('rowA', 'Row below'), T.rb('rowD', 'Delete row'), T.rb('colA', 'Column +'), T.rb('colD', 'Column −'), `<label class="rcolor" title="Shade the cell"><input type="color" data-cmd="shade" value="#eef0fb"></label>`, T.rb('tdel', 'Delete table')]) +
      T.grp('Media', [T.rb('image', 'Picture', I.image, { big: true }), `<select class="rsel" data-cmd="imgw" title="Width of the selected picture"><option value="">Picture width</option><option>25%</option><option>50%</option><option>75%</option><option>100%</option></select>`]) +
      T.grp('Links', [T.rb('link', 'Link', I.link, { big: true }), T.rb('unlink', 'Remove link')]) +
      T.grp('Elements', [T.rb('hr', 'Line', I.hr), T.rb('date', 'Date'), T.rb('sym', 'Symbol'), T.rb('toc', 'Contents'), T.rb('check', 'Checkbox', I.check), T.rb('cmt', 'Comment', '💬', { title: 'New comment (Ctrl+Alt+M)' })]) },
    { name: 'Layout', html: T.grp('Margins', Object.keys(MARGINS).map(k => T.rb('margin', k[0].toUpperCase() + k.slice(1), '', { val: k }))) +
      T.grp('Orientation', [T.rb('orient', 'Portrait', '', { val: 'portrait' }), T.rb('orient', 'Landscape', '', { val: 'landscape' })]) +
      T.grp('Size', Object.entries(PAPER).map(([k, p]) => T.rb('paper', p[2], '', { val: k }))) +
      T.grp('Line spacing', [T.rb('lh', '1.0', '', { val: '1.15' }), T.rb('lh', '1.5', '', { val: '1.5' }), T.rb('lh', '2.0', '', { val: '2' })]) +
      T.grp('Page colour', [`<label class="rcolor" title="Page colour"><input type="color" data-cmd="pagecolor" value="${data.color}"></label>`, T.rb('pagecolor', 'White', '', { val: '#ffffff' }), T.rb('pagecolor', 'Cream', '', { val: '#fbf7ee' })]) },
    { name: 'Review', html: T.grp('Proofing', [T.rb('spell', 'Spell check on/off', I.check), T.rb('wc', 'Word count')]) + T.grp('Comments', [T.rb('cmt', 'New comment', '💬', { big: true }), T.rb('showcmt', 'Show comments'), T.rb('delcmts', 'Delete all comments')]) + T.grp('Speech', [T.rb('read', 'Read aloud', '🔊', { big: true })]) + T.grp('Find', [T.rb('find', 'Find & replace', I.search, { big: true })]) },
    { name: 'View', html: T.grp('Zoom', [T.rb('zoom', '75%', '', { val: 75 }), T.rb('zoom', '100%', '', { val: 100 }), T.rb('zoom', '125%', '', { val: 125 }), T.rb('zoom', '150%', '', { val: 150 }), T.rb('pagew', 'Page width')]) + T.grp('Focus', [T.rb('focus', 'Focus mode (Esc to leave)')]) }
  ], cmd);
}
function cmd(c, v, b) {
  const direct = ['undo', 'redo', 'bold', 'italic', 'underline', 'strikeThrough', 'subscript', 'superscript', 'removeFormat', 'insertUnorderedList', 'insertOrderedList', 'outdent', 'indent', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull', 'unlink'];
  if (direct.includes(c)) return ex(c);
  switch (c) {
    case 'foreColor': case 'hiliteColor': return ex(c, v);
    case 'font': if (!saved || saved.collapsed) { data.font = v; applyLayout(); T.changed(); } else ex('fontName', v); return;
    case 'size': if (v) setSize(v); T.$('#ribbon [data-cmd=size]').value = ''; return;
    case 'case': if (v) changeCase(v); b.value = ''; return;
    case 'style': return ex('formatBlock', v);
    case 'painter': return startPainter();
    case 'plain': plainPaste = true; return T.toast('Your next paste will be plain text');
    case 'find': return findReplace();
    case 'table': return table();
    case 'rowA': case 'rowB': case 'rowD': case 'colA': case 'colD': return tableOp(c);
    case 'shade': return shadeCell(v);
    case 'tdel': return tableOp('del');
    case 'image': return image();
    case 'imgw': if (!picked) T.toast('Click a picture first'); else { picked.style.width = v; picked.removeAttribute('width'); picked.removeAttribute('height'); T.changed(); } T.$('#ribbon [data-cmd=imgw]').value = ''; return;
    case 'link': return link();
    case 'hr': return insertHTML('<hr><p><br></p>');
    case 'pb': return insertHTML('<hr class="pb"><p><br></p>');
    case 'hf': return headerFooter('header');
    case 'pnum': if (data.pageNums === 'none') { data.pageNums = 'bottom-center'; applyLayout(); T.changed(); T.toast('Page numbers added at the bottom of each page'); } else headerFooter('footer'); return;
    case 'date': return ex('insertText', new Date().toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' }));
    case 'sym': return special();
    case 'toc': return toc();
    case 'check': return insertHTML('☐&nbsp;');
    case 'cmt': return newComment();
    case 'showcmt': showCmts = true; drawComments(); if (!data.comments.length) T.toast('No comments yet — select text and press New comment'); return;
    case 'delcmts': data.comments.slice().forEach(x => deleteComment(x.id)); return;
    case 'read': return readAloud();
    case 'margin': data.margin = v; applyLayout(); return T.changed();
    case 'orient': data.orient = v; applyLayout(); return T.changed();
    case 'paper': data.paper = v; applyLayout(); return T.changed();
    case 'pagecolor': data.color = v; applyLayout(); return T.changed();
    case 'lh': data.lh = +v; applyLayout(); return T.changed();
    case 'spell': page.spellcheck = !page.spellcheck; T.toast('Spell check ' + (page.spellcheck ? 'on' : 'off')); page.blur(); page.focus(); return;
    case 'wc': return wordCount();
    case 'zoom': return setZoom(+v);
    case 'pagew': { const sc = T.$('.docs-scroll'); return setZoom(Math.max(50, Math.min(200, Math.floor((sc.clientWidth - 40) / (paperIn()[0] * 96) * 100)))); }
    case 'focus': document.body.classList.add('focus'); T.toast('Focus mode — press Esc to show the ribbon'); addEventListener('keydown', function f(e) { if (e.key === 'Escape') { document.body.classList.remove('focus'); removeEventListener('keydown', f); } }); return;
  }
}
/* markdown helpers */
function toMD(root) {
  const inl = n => [...n.childNodes].map(c => { if (c.nodeType === 3) return c.nodeValue; if (c.nodeType !== 1) return ''; const t = c.tagName, s = inl(c); if (t === 'B' || t === 'STRONG' || c.style.fontWeight === 'bold') return `**${s}**`; if (t === 'I' || t === 'EM' || c.style.fontStyle === 'italic') return `*${s}*`; if (t === 'A') return `[${s}](${c.getAttribute('href')})`; if (t === 'CODE') return '`' + s + '`'; if (t === 'BR') return '  \n'; if (t === 'IMG') return `![](${(c.getAttribute('src') || '').slice(0, 60).startsWith('data:') ? 'image' : c.getAttribute('src')})`; return s; }).join('');
  const out = [];
  [...root.children].forEach(el => { const t = el.tagName;
    if (/^H[1-6]$/.test(t)) out.push('#'.repeat(+t[1]) + ' ' + inl(el));
    else if (t === 'UL' || t === 'OL') [...el.children].forEach((li, i) => out.push((t === 'OL' ? (i + 1) + '. ' : '- ') + inl(li)));
    else if (t === 'BLOCKQUOTE') out.push('> ' + inl(el));
    else if (t === 'PRE') out.push('```\n' + el.textContent + '\n```');
    else if (t === 'HR') out.push('---');
    else if (t === 'TABLE') { const rows = [...el.rows].map(r => '| ' + [...r.cells].map(c => c.textContent.trim()).join(' | ') + ' |'); if (rows.length) { rows.splice(1, 0, '|' + ' --- |'.repeat(el.rows[0].cells.length)); out.push(rows.join('\n')); } }
    else out.push(inl(el));
  });
  return out.join('\n\n');
}
function fromMD(md) {
  const inl = s => T.esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/\[(.+?)\]\((.+?)\)/g, (m, a, b) => /^https?:/.test(b) ? `<a href="${b}">${a}</a>` : a);
  const lines = md.split(/\r?\n/); let h = '', list = null;
  const close = () => { if (list) { h += `</${list}>`; list = null; } };
  for (let i = 0; i < lines.length; i++) { const l = lines[i]; let m;
    if (l.startsWith('```')) { close(); let code = []; i++; while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]); h += `<pre>${T.esc(code.join('\n'))}</pre>`; continue; }
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) { close(); h += `<h${Math.min(m[1].length, 4)}>${inl(m[2])}</h${Math.min(m[1].length, 4)}>`; }
    else if ((m = l.match(/^\s*[-*+]\s+(.*)/))) { if (list !== 'ul') { close(); h += '<ul>'; list = 'ul'; } h += `<li>${inl(m[1])}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); h += '<ol>'; list = 'ol'; } h += `<li>${inl(m[1])}</li>`; }
    else if ((m = l.match(/^>\s?(.*)/))) { close(); h += `<blockquote>${inl(m[1])}</blockquote>`; }
    else if (/^---+$/.test(l.trim())) { close(); h += '<hr>'; }
    else if (l.trim()) { close(); h += `<p>${inl(l)}</p>`; }
    else close();
  }
  close(); return h || '<p></p>';
}
T.md = { toMD, fromMD };
app.apply = d => { data = { ...app.blank(), ...d }; const pos = page.contains(document.activeElement) || document.activeElement === page ? T.caret.save(page) : null; page.innerHTML = data.html; applyLayout(); stats(); drawComments(); if (pos) { page.focus(); T.caret.restore(page, pos); } };
app.isBusy = () => !!document.querySelector('.ov') || document.activeElement?.closest?.('.d-cmts');
T.register(app);
})();

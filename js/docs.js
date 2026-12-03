/* Tessera Docs — word processor */
(() => {
const I = T.icons;
const FONTS = ['Source Serif 4', 'Figtree', 'Lora', 'Space Grotesk', 'IBM Plex Mono', 'Caveat', 'Georgia', 'Arial', 'Times New Roman', 'Courier New'];
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];
const MARGINS = { narrow: .5, normal: 1, moderate: .75, wide: 1.5 };
const SPECIAL = '© ® ™ § ¶ † ‡ • … – — ‘ ’ “ ” « » ° ± × ÷ ≠ ≤ ≥ ≈ ∞ √ π µ Ω € £ ¥ ¢ ½ ¼ ¾ → ← ↑ ↓ ✓ ✗ ★ ☐ ☑'.split(' ');
let page, saved = null, picked = null, data, zoom = 1, findTerm = '';

const B = (s, t) => `<b style="font-family:serif">${s}</b>`;
const app = {
  id: 'docs', name: 'Docs', noun: 'document', color: '#3f51e0',
  imports: ['docx', 'html', 'htm', 'txt', 'md'],
  blank: () => ({ html: '<h1>Untitled document</h1><p>Start typing here…</p>', margin: 'normal', orient: 'portrait', color: '#ffffff', font: 'Source Serif 4' }),
  exports: [
    { label: 'Word (.docx)', ext: 'docx', fn: () => T.buildDocx(page, { orient: data.orient, marginIn: MARGINS[data.margin], title: T.rec.name, font: data.font }) },
    { label: 'Web page (.html)', ext: 'html', mime: 'text/html', fn: () => fullHTML() },
    { label: 'Plain text (.txt)', ext: 'txt', mime: 'text/plain', fn: () => page.innerText },
    { label: 'Markdown (.md)', ext: 'md', mime: 'text/markdown', fn: () => toMD(page) }
  ],
  print: () => T.printHTML(`<style>body{font:12pt/1.5 '${data.font}',serif;margin:${MARGINS[data.margin]}in}hr.pb{page-break-after:always;border:0}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px}</style>` + clean(), T.rec.name),
  getData: () => ({ ...data, html: clean() }),
  async importFile(f, ext) {
    if (ext === 'docx') { const m = await T.lib('mammoth'); const r = await m.convertToHtml({ arrayBuffer: await T.readBuf(f) }, { convertImage: m.images.imgElement(img => img.read('base64').then(b => ({ src: `data:${img.contentType};base64,${b}` }))) }); return { ...app.blank(), html: T.clean(r.value) || '<p></p>' }; }
    const txt = await T.readText(f);
    if (ext === 'html' || ext === 'htm') { const d = new DOMParser().parseFromString(txt, 'text/html'); return { ...app.blank(), html: T.clean(d.body.innerHTML) }; }
    if (ext === 'md') return { ...app.blank(), html: fromMD(txt) };
    return { ...app.blank(), html: txt.split(/\r?\n/).map(l => `<p>${T.esc(l) || '<br>'}</p>`).join('') };
  },
  mount(host, d) {
    data = { ...app.blank(), ...d }; zoom = 1;
    host.innerHTML = `<div class="docs-scroll"><div class="page" contenteditable="true" spellcheck="true"></div></div>
      <div class="status"><span id="dWords"></span><span id="dChars"></span><span id="dPages"></span><span class="grow"></span><span>Zoom</span><input type="range" min="50" max="200" value="100" id="dZoom" aria-label="Zoom" style="width:120px"><span id="dZv">100%</span></div>`;
    page = T.$('.page', host); page.innerHTML = data.html;
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('defaultParagraphSeparator', false, 'p');
    applyLayout(); ribbon();
    page.addEventListener('input', () => { T.changed(); stats(); });
    page.addEventListener('keydown', keys);
    page.addEventListener('paste', paste);
    page.addEventListener('click', e => { picked?.classList.remove('picked'); picked = e.target.tagName === 'IMG' ? e.target : null; picked?.classList.add('picked'); });
    page.addEventListener('drop', async e => { const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); const r = document.caretRangeFromPoint?.(e.clientX, e.clientY); if (r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); } document.execCommand('insertImage', false, await T.readURL(f)); T.changed(); } });
    document.addEventListener('selectionchange', selChange);
    T.$('#dZoom').oninput = e => { zoom = e.target.value / 100; page.style.zoom = zoom; T.$('#dZv').textContent = e.target.value + '%'; };
    stats(); page.focus();
  },
  unmount() { document.removeEventListener('selectionchange', selChange); }
};
function clean() { const c = page.cloneNode(true); c.querySelectorAll('.picked').forEach(e => e.classList.remove('picked')); return c.innerHTML; }
function fullHTML() { return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${T.esc(T.rec.name)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{max-width:760px;margin:40px auto;padding:0 20px;font:17px/1.6 Georgia,serif;color:#1b1b1b}h1,h2,h3{font-family:system-ui,sans-serif}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px}img{max-width:100%}blockquote{border-left:4px solid #3f51e0;margin-left:0;padding-left:1em;color:#444}</style></head><body>${clean()}</body></html>`; }
function applyLayout() {
  const land = data.orient === 'landscape';
  page.style.width = land ? '11in' : '8.5in'; page.style.minHeight = land ? '8.5in' : '11in';
  page.style.padding = MARGINS[data.margin] + 'in'; page.style.background = data.color; page.style.fontFamily = `'${data.font}',Georgia,serif`;
}
function selChange() {
  const s = getSelection(); if (!s.rangeCount || !page.contains(s.anchorNode)) return;
  saved = s.getRangeAt(0).cloneRange();
  const st = q => { try { return document.queryCommandState(q); } catch (e) { return false; } };
  T.$$('#ribbon [data-cmd]').forEach(b => { const c = b.dataset.cmd; if (['bold', 'italic', 'underline', 'strikeThrough', 'subscript', 'superscript', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull'].includes(c)) b.classList.toggle('on', st(c)); });
  let blk = s.anchorNode; while (blk && blk !== page && !(blk.nodeType === 1 && /^(P|H1|H2|H3|BLOCKQUOTE|PRE|LI)$/.test(blk.tagName))) blk = blk.parentNode;
  const sty = T.$('#ribbon [data-cmd=style]'); if (sty && blk && blk !== page) { const v = blk.tagName.toLowerCase(); if ([...sty.options].some(o => o.value === v)) sty.value = v; }
}
function restore() { page.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } }
function ex(c, v = null) { restore(); document.execCommand(c, false, v); T.changed(); selChange(); }
function insertHTML(h) { restore(); document.execCommand('insertHTML', false, h); T.changed(); stats(); }
function setSize(pt) { restore(); document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, 7); document.execCommand('styleWithCSS', false, true); page.querySelectorAll('font[size="7"]').forEach(f => { const s = document.createElement('span'); s.style.fontSize = pt + 'pt'; s.innerHTML = f.innerHTML; f.replaceWith(s); }); T.changed(); }
function stats() { const t = page.innerText.trim(); const w = t ? t.split(/\s+/).length : 0; T.$('#dWords').textContent = w.toLocaleString() + ' words'; T.$('#dChars').textContent = t.length.toLocaleString() + ' characters'; T.$('#dPages').textContent = 'About ' + Math.max(1, Math.ceil(page.scrollHeight / (data.orient === 'landscape' ? 816 : 1056))) + ' page(s)'; }
function keys(e) {
  const m = e.ctrlKey || e.metaKey;
  if (e.key === 'Tab') { e.preventDefault(); const li = getSelection().anchorNode?.parentElement?.closest('li'); if (li) ex(e.shiftKey ? 'outdent' : 'indent'); else ex('insertText', '    '); }
  if (m && e.key.toLowerCase() === 'f') { e.preventDefault(); findReplace(); }
  if (m && e.key.toLowerCase() === 'h') { e.preventDefault(); findReplace(); }
  if (m && e.key.toLowerCase() === 'k') { e.preventDefault(); link(); }
  if (m && e.key === 'Enter') { e.preventDefault(); insertHTML('<hr class="pb"><p><br></p>'); }
}
function paste(e) {
  const h = e.clipboardData.getData('text/html');
  const img = [...e.clipboardData.files].find(f => f.type.startsWith('image/'));
  if (img) { e.preventDefault(); T.readURL(img).then(u => { document.execCommand('insertImage', false, u); T.changed(); }); return; }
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
  if (op === 'rowD') { tr.remove(); if (!tb.rows.length) tb.remove(); }
  if (op === 'colA') [...tb.rows].forEach(r => { const c = r.cells[ci]; if (c) { const n = c.cloneNode(); n.innerHTML = '&nbsp;'; c.after(n); } });
  if (op === 'colD') { [...tb.rows].forEach(r => r.cells[ci]?.remove()); if (!tb.rows[0]?.cells.length) tb.remove(); }
  if (op === 'del') tb.remove();
  T.changed();
}
async function image() { const f = await T.pick('image/*'); if (!f) return; const u = await T.readURL(f); ex('insertImage', u); }
async function findReplace() {
  const sel = getSelection().toString();
  const r = await T.modal({ title: 'Find and replace', body: `<div class="field"><label>Find</label><input name="f" value="${T.esc(sel || findTerm)}"></div><div class="field"><label>Replace with</label><input name="r"></div><label><input type="checkbox" name="cs"> Match case</label>`, buttons: [{ label: 'Close', value: null }, { label: 'Find next', value: 'find' }, { label: 'Replace all', value: 'all', pri: true }] });
  if (!r || !r.f) return; findTerm = r.f;
  if (r.value === 'find') { page.focus(); const ok = window.find && window.find(r.f, r.cs, false, true); if (!ok) T.toast('No more matches'); return; }
  const re = new RegExp(r.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), r.cs ? 'g' : 'gi'); let n = 0;
  const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT); const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  nodes.forEach(t => { const v = t.nodeValue.replace(re, () => { n++; return r.r; }); if (v !== t.nodeValue) t.nodeValue = v; });
  T.toast(n ? `Replaced ${n} match${n > 1 ? 'es' : ''}` : 'No matches found'); if (n) T.changed();
}
async function special() {
  const r = await T.modal({ title: 'Insert symbol', body: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(40px,1fr));gap:4px">${SPECIAL.map(c => `<button type="button" class="btn" data-c="${c}" style="padding:4px;font-size:18px">${c}</button>`).join('')}</div>`, buttons: [{ label: 'Close', value: null }], onOpen: f => f.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { ex('insertText', b.dataset.c); }) });
}
function toc() {
  const hs = [...page.querySelectorAll('h1,h2,h3')]; if (!hs.length) return T.toast('Add some headings first');
  hs.forEach((h, i) => h.id ||= 'h-' + i);
  insertHTML(`<div class="toc"><p><b>Contents</b></p>${hs.map(h => `<p style="margin:0 0 2px ${(+h.tagName[1] - 1) * 18}px"><a href="#${h.id}">${T.esc(h.textContent)}</a></p>`).join('')}</div><p><br></p>`);
}
function wordCount() {
  const t = page.innerText.trim(); const w = t ? t.split(/\s+/).length : 0;
  T.modal({ title: 'Word count', body: `<table class="ct-table"><tr><td>Words</td><td><b>${w.toLocaleString()}</b></td></tr><tr><td>Characters (with spaces)</td><td><b>${t.length.toLocaleString()}</b></td></tr><tr><td>Characters (no spaces)</td><td><b>${t.replace(/\s/g, '').length.toLocaleString()}</b></td></tr><tr><td>Paragraphs</td><td><b>${page.querySelectorAll('p,li,h1,h2,h3').length}</b></td></tr><tr><td>Reading time</td><td><b>${Math.max(1, Math.round(w / 230))} min</b></td></tr></table>` });
}
function ribbon() {
  const fontSel = `<select class="rsel" data-cmd="font" title="Font">${FONTS.map(f => `<option ${f === data.font ? 'selected' : ''}>${f}</option>`).join('')}</select>`;
  const sizeSel = `<select class="rsel" data-cmd="size" title="Font size" style="width:64px"><option value="">Size</option>${SIZES.map(s => `<option>${s}</option>`).join('')}</select>`;
  const styleSel = `<select class="rsel" data-cmd="style" title="Paragraph style"><option value="p">Normal</option><option value="h1">Title / Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="blockquote">Quote</option><option value="pre">Code</option></select>`;
  T.ribbon([
    { name: 'Home', html: T.grp('Undo', [T.ri('undo', 'Undo', I.undo), T.ri('redo', 'Redo', I.redo)]) +
      T.grp('Font', [fontSel, sizeSel, T.ri('bold', 'Bold (Ctrl+B)', B('B')), T.ri('italic', 'Italic (Ctrl+I)', '<i style="font-family:serif;font-weight:700">I</i>'), T.ri('underline', 'Underline (Ctrl+U)', '<u style="font-family:serif;font-weight:700">U</u>'), T.ri('strikeThrough', 'Strikethrough', '<s style="font-family:serif;font-weight:700">S</s>'), T.ri('subscript', 'Subscript', '<span>x<sub>2</sub></span>'), T.ri('superscript', 'Superscript', '<span>x<sup>2</sup></span>'),
        `<label class="rcolor" title="Text colour"><input type="color" data-cmd="foreColor" value="#c62828"></label>`, `<label class="rcolor" title="Highlight"><input type="color" data-cmd="hiliteColor" value="#ffe86b"></label>`, T.ri('removeFormat', 'Clear formatting', '<span style="font-weight:700">T<sub>x</sub></span>')]) +
      T.grp('Paragraph', [T.ri('insertUnorderedList', 'Bullets', I.ul), T.ri('insertOrderedList', 'Numbering', I.ol), T.ri('outdent', 'Decrease indent', I.outdent), T.ri('indent', 'Increase indent', I.indent), T.ri('justifyLeft', 'Align left', I.al), T.ri('justifyCenter', 'Center', I.ac), T.ri('justifyRight', 'Align right', I.ar), T.ri('justifyFull', 'Justify', I.aj)]) +
      T.grp('Styles', [styleSel]) +
      T.grp('Editing', [T.rb('find', 'Find & replace', I.search)]) },
    { name: 'Insert', html: T.grp('Tables', [T.rb('table', 'Table', I.table, { big: true })]) +
      T.grp('Table tools', [T.rb('rowA', 'Row +'), T.rb('rowD', 'Row −'), T.rb('colA', 'Column +'), T.rb('colD', 'Column −'), T.rb('tdel', 'Delete table')]) +
      T.grp('Media', [T.rb('image', 'Picture', I.image, { big: true }), `<select class="rsel" data-cmd="imgw" title="Width of the selected picture"><option value="">Picture width</option><option>25%</option><option>50%</option><option>75%</option><option>100%</option></select>`]) +
      T.grp('Links', [T.rb('link', 'Link', I.link, { big: true }), T.rb('unlink', 'Remove link')]) +
      T.grp('Elements', [T.rb('hr', 'Line', I.hr), T.rb('pb', 'Page break'), T.rb('date', 'Date'), T.rb('sym', 'Symbol'), T.rb('toc', 'Contents'), T.rb('check', 'Checkbox', I.check)]) },
    { name: 'Layout', html: T.grp('Margins', Object.keys(MARGINS).map(k => T.rb('margin', k[0].toUpperCase() + k.slice(1), '', { val: k }))) +
      T.grp('Orientation', [T.rb('orient', 'Portrait', '', { val: 'portrait' }), T.rb('orient', 'Landscape', '', { val: 'landscape' })]) +
      T.grp('Page colour', [`<label class="rcolor" title="Page colour"><input type="color" data-cmd="pagecolor" value="${data.color}"></label>`, T.rb('pagecolor', 'White', '', { val: '#ffffff' }), T.rb('pagecolor', 'Cream', '', { val: '#fbf7ee' })]) +
      T.grp('Spacing', [T.rb('lh', '1.0', '', { val: '1.15' }), T.rb('lh', '1.5', '', { val: '1.5' }), T.rb('lh', '2.0', '', { val: '2' })]) },
    { name: 'Review', html: T.grp('Proofing', [T.rb('spell', 'Spell check on/off', I.check), T.rb('wc', 'Word count', '', {})]) + T.grp('Find', [T.rb('find', 'Find & replace', I.search, { big: true })]) },
    { name: 'View', html: T.grp('Zoom', [T.rb('zoom', '75%', '', { val: 75 }), T.rb('zoom', '100%', '', { val: 100 }), T.rb('zoom', '125%', '', { val: 125 }), T.rb('zoom', '150%', '', { val: 150 })]) + T.grp('Focus', [T.rb('focus', 'Focus mode (Esc to leave)')]) }
  ], cmd);
}
function cmd(c, v) {
  const direct = ['undo', 'redo', 'bold', 'italic', 'underline', 'strikeThrough', 'subscript', 'superscript', 'removeFormat', 'insertUnorderedList', 'insertOrderedList', 'outdent', 'indent', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull', 'unlink'];
  if (direct.includes(c)) return ex(c);
  switch (c) {
    case 'foreColor': case 'hiliteColor': return ex(c, v);
    case 'font': if (!saved || saved.collapsed) { data.font = v; applyLayout(); T.changed(); } else ex('fontName', v); return;
    case 'size': if (v) setSize(v); T.$('#ribbon [data-cmd=size]').value = ''; return;
    case 'style': return ex('formatBlock', v);
    case 'find': return findReplace();
    case 'table': return table();
    case 'rowA': case 'rowD': case 'colA': case 'colD': return tableOp(c);
    case 'tdel': return tableOp('del');
    case 'image': return image();
    case 'imgw': if (!picked) T.toast('Click a picture first'); else { picked.style.width = v; picked.removeAttribute('width'); picked.removeAttribute('height'); T.changed(); } T.$('#ribbon [data-cmd=imgw]').value = ''; return;
    case 'link': return link();
    case 'hr': return insertHTML('<hr><p><br></p>');
    case 'pb': return insertHTML('<hr class="pb"><p><br></p>');
    case 'date': return ex('insertText', new Date().toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' }));
    case 'sym': return special();
    case 'toc': return toc();
    case 'check': return insertHTML('☐&nbsp;');
    case 'margin': data.margin = v; applyLayout(); return T.changed();
    case 'orient': data.orient = v; applyLayout(); stats(); return T.changed();
    case 'pagecolor': data.color = v; applyLayout(); return T.changed();
    case 'lh': page.style.lineHeight = v; return;
    case 'spell': page.spellcheck = !page.spellcheck; T.toast('Spell check ' + (page.spellcheck ? 'on' : 'off')); page.blur(); page.focus(); return;
    case 'wc': return wordCount();
    case 'zoom': zoom = v / 100; page.style.zoom = zoom; T.$('#dZoom').value = v; T.$('#dZv').textContent = v + '%'; return;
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
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) { close(); h += `<h${Math.min(m[1].length, 3)}>${inl(m[2])}</h${Math.min(m[1].length, 3)}>`; }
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
app.apply = d => { data = { ...app.blank(), ...d }; const pos = page.contains(document.activeElement) || document.activeElement === page ? T.caret.save(page) : null; page.innerHTML = data.html; applyLayout(); stats(); if (pos) { page.focus(); T.caret.restore(page, pos); } };
app.isBusy = () => !!document.querySelector('.ov');
T.register(app);
})();

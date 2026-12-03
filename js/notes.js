/* Tessera Notes — notebook with sections, pages, to-dos, tags, search */
(() => {
const I = T.icons;
const SEC_COLORS = ['#7b4fd6', '#0f8aa8', '#138a5b', '#e2552d', '#c98a0b', '#3f51e0', '#c2185b'];
const TAGS = [['To do', '#3f51e0'], ['Important', '#c62828'], ['Question', '#7b4fd6'], ['Idea', '#c98a0b'], ['Follow up', '#138a5b']];
let nb, secId, pageId, host, saved = null, q = '';
const sec = () => nb.sections.find(s => s.id === secId) || nb.sections[0];
const page = () => sec()?.pages.find(p => p.id === pageId);
const newPage = (title = 'Untitled page') => ({ id: T.uid(), title, html: '<p></p>', updated: Date.now(), created: Date.now() });

const app = {
  id: 'notes', name: 'Notes', noun: 'notebook', color: '#7b4fd6',
  imports: [],
  blank: () => { const p = { ...newPage('Getting started'), html: '<p>Notebooks hold <b>sections</b> (left), and sections hold <b>pages</b> (middle). Everything saves as you type.</p><div class="todo"><input type="checkbox"><span>Try a to-do — click the box</span></div><div class="todo"><input type="checkbox"><span>Add a tag from the Home tab</span></div><p></p>' }; return { sections: [{ id: T.uid(), name: 'Quick notes', color: SEC_COLORS[0], pages: [p] }] }; },
  exports: [
    { label: 'Notebook (.html)', ext: 'html', mime: 'text/html', fn: () => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${T.esc(T.rec.name)}</title><style>body{max-width:800px;margin:40px auto;font:16px/1.6 system-ui;padding:0 20px}h1{border-bottom:3px solid #7b4fd6}.tag{padding:0 8px;border-radius:99px;color:#fff;font-size:12px}</style></head><body><h1>${T.esc(T.rec.name)}</h1>${nb.sections.map(s => `<h2 style="color:${s.color}">${T.esc(s.name)}</h2>${s.pages.map(p => `<h3>${T.esc(p.title)}</h3><small>${new Date(p.updated).toLocaleString()}</small>${p.html.replace(/<input type="checkbox"( checked)?>/g, (m, c) => c ? '☑ ' : '☐ ')}`).join('<hr>')}`).join('')}</body></html>` },
    { label: 'This page (.md)', ext: 'md', mime: 'text/markdown', fn: () => { const d = document.createElement('div'); d.innerHTML = page().html.replace(/<input type="checkbox" checked>/g, '[x] ').replace(/<input type="checkbox">/g, '[ ] '); return '# ' + page().title + '\n\n' + T.md.toMD(d); } },
    { label: 'This page (.txt)', ext: 'txt', mime: 'text/plain', fn: () => page().title + '\n\n' + T.$('#ntEd').innerText }
  ],
  print: () => T.printHTML(`<h1>${T.esc(page().title)}</h1>` + page().html, page().title),
  getData: () => { sync(); return nb; },
  async importFile(f) { return undefined; },
  mount(h, d) {
    nb = d && d.sections ? d : app.blank(); host = h; secId = nb.sections[0].id; pageId = nb.sections[0].pages[0]?.id; q = '';
    host.innerHTML = `<div class="nt"><nav class="nt-sec" id="ntSec"></nav><nav class="nt-pages" id="ntPages"></nav><article class="nt-page" id="ntPage"></article></div>`;
    ribbon(); drawSecs(); drawPages(); drawPage();
    document.addEventListener('selectionchange', selc);
  },
  unmount() { document.removeEventListener('selectionchange', selc); }
};
function selc() { const s = getSelection(); const ed = T.$('#ntEd'); if (ed && s.rangeCount && ed.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); }
function sync() { const ed = T.$('#ntEd'), t = T.$('#ntTitle'), p = page(); if (!ed || !p) return; const html = ed.innerHTML; if (html !== p.html || t.value !== p.title) { p.html = html; p.title = t.value || 'Untitled page'; p.updated = Date.now(); } }
function drawSecs() {
  T.$('#ntSec').innerHTML = `<input class="search" id="ntQ" type="search" placeholder="Search notebook" value="${T.esc(q)}" style="width:100%;min-width:0;margin-bottom:8px">` + nb.sections.map(s => `<button type="button" data-s="${s.id}" class="${s.id === secId && !q ? 'on' : ''}"><span class="dot" style="background:${s.color}"></span><span class="nm"></span></button>`).join('') + `<button type="button" class="nt-add" data-a="addsec">+ Section</button>`;
  T.$$('#ntSec [data-s] .nm').forEach((el, i) => el.textContent = nb.sections[i].name);
  T.$('#ntSec').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { sync(); secId = b.dataset.s; q = ''; pageId = sec().pages[0]?.id; drawSecs(); drawPages(); drawPage(); } if (e.target.closest('[data-a=addsec]')) cmd('addsec'); };
  T.$('#ntSec').ondblclick = e => { const b = e.target.closest('[data-s]'); if (b) renameSec(b.dataset.s); };
  T.$('#ntSec').oncontextmenu = e => { const b = e.target.closest('[data-s]'); if (!b) return; e.preventDefault(); const id = b.dataset.s; T.menu(b, [{ label: 'Rename', fn: () => renameSec(id) }, { label: 'Change colour', fn: () => { const s = nb.sections.find(x => x.id === id); s.color = SEC_COLORS[(SEC_COLORS.indexOf(s.color) + 1) % SEC_COLORS.length]; T.changed(); drawSecs(); } }, '-', { label: 'Delete section', fn: () => delSec(id) }]); };
  const qi = T.$('#ntQ'); qi.oninput = T.debounce(() => { sync(); q = qi.value.trim(); drawPages(); T.$$('#ntSec [data-s]').forEach(b => b.classList.toggle('on', !q && b.dataset.s === secId)); }, 180);
}
async function renameSec(id) { const s = nb.sections.find(x => x.id === id); const n = await T.ask('Rename section', 'Section name', s.name); if (n && n.trim()) { s.name = n.trim(); T.changed(); drawSecs(); } }
async function delSec(id) { if (nb.sections.length < 2) return T.toast('A notebook needs at least one section'); const s = nb.sections.find(x => x.id === id); if (!await T.confirm('Delete section', `Delete “${s.name}” and its ${s.pages.length} page(s)?`, 'Delete', true)) return; nb.sections = nb.sections.filter(x => x !== s); secId = nb.sections[0].id; pageId = sec().pages[0]?.id; T.changed(); drawSecs(); drawPages(); drawPage(); }
function drawPages() {
  const el = T.$('#ntPages');
  if (q) {
    const lq = q.toLowerCase(); const hits = [];
    nb.sections.forEach(s => s.pages.forEach(p => { const txt = T.strip(p.html); if (p.title.toLowerCase().includes(lq) || txt.toLowerCase().includes(lq)) { const i = txt.toLowerCase().indexOf(lq); hits.push({ s, p, snip: i >= 0 ? txt.slice(Math.max(0, i - 30), i + 60) : '' }); } }));
    el.innerHTML = `<h4 style="margin:4px 8px;font-size:12px;color:var(--muted)">${hits.length} result(s)</h4>` + hits.map((h, i) => `<button type="button" class="pg" data-i="${i}"><span class="t"></span><small class="sn"></small></button>`).join('');
    T.$$('.pg', el).forEach((b, i) => { b.querySelector('.t').textContent = hits[i].p.title; b.querySelector('.sn').textContent = hits[i].s.name + ' · ' + hits[i].snip; });
    el.onclick = e => { const b = e.target.closest('.pg'); if (!b) return; const h = hits[b.dataset.i]; secId = h.s.id; pageId = h.p.id; drawPage(); T.$$('.pg', el).forEach(x => x.classList.toggle('on', x === b)); };
    return;
  }
  const s = sec(); const pages = s.pages;
  el.innerHTML = pages.map(p => `<button type="button" class="pg ${p.id === pageId ? 'on' : ''}" data-p="${p.id}"><span class="t"></span><small>${T.fmtDate(p.updated)}</small></button>`).join('') + `<button type="button" class="pg nt-add" data-a="addpage">+ Page</button>`;
  T.$$('[data-p] .t', el).forEach((t, i) => t.textContent = pages[i].title);
  el.onclick = e => { const b = e.target.closest('[data-p]'); if (b) { sync(); pageId = b.dataset.p; drawPages(); drawPage(); } if (e.target.closest('[data-a=addpage]')) cmd('addpage'); };
  el.oncontextmenu = e => { const b = e.target.closest('[data-p]'); if (!b) return; e.preventDefault(); const id = b.dataset.p; T.menu(b, [{ label: 'Duplicate', fn: () => { sync(); const p = s.pages.find(x => x.id === id); const c = { ...structuredClone(p), id: T.uid(), title: p.title + ' (copy)' }; s.pages.splice(s.pages.indexOf(p) + 1, 0, c); T.changed(); drawPages(); } }, { label: 'Move to section…', fn: () => movePage(id) }, '-', { label: 'Delete page', fn: () => delPage(id) }]); };
}
async function movePage(id) {
  const s = sec(); const r = await T.modal({ title: 'Move page', body: `<div class="field"><label>Section</label><select name="s">${nb.sections.map(x => `<option value="${x.id}">${T.esc(x.name)}</option>`).join('')}</select></div>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Move', value: 1, pri: true }] });
  if (!r || r.s === s.id) return; const p = s.pages.find(x => x.id === id); s.pages = s.pages.filter(x => x !== p); nb.sections.find(x => x.id === r.s).pages.unshift(p); secId = r.s; pageId = p.id; T.changed(); drawSecs(); drawPages(); drawPage();
}
async function delPage(id) { const s = sec(); const p = s.pages.find(x => x.id === id); if (!await T.confirm('Delete page', `Delete “${p.title}”?`, 'Delete', true)) return; s.pages = s.pages.filter(x => x !== p); if (!s.pages.length) s.pages.push(newPage()); pageId = s.pages[0].id; T.changed(); drawPages(); drawPage(); }
function drawPage() {
  const p = page(), el = T.$('#ntPage');
  if (!p) { el.innerHTML = '<div class="empty">No page selected.</div>'; return; }
  el.innerHTML = `<input class="nt-title" id="ntTitle" aria-label="Page title"><div class="nt-date">${new Date(p.created || p.updated).toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} · ${new Date(p.created || p.updated).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div><div class="nt-ed" id="ntEd" contenteditable="true" spellcheck="true"></div>`;
  T.$('#ntTitle').value = p.title; const ed = T.$('#ntEd'); ed.innerHTML = p.html;
  ed.querySelectorAll('.todo input').forEach(i => { if (i.hasAttribute('checked')) i.checked = true; i.closest('.todo').classList.toggle('done', i.checked); });
  const upd = () => { sync(); T.changed(); const b = T.$(`#ntPages [data-p="${p.id}"]`); if (b) { b.querySelector('.t').textContent = p.title; b.querySelector('small').textContent = T.fmtDate(p.updated); } };
  T.$('#ntTitle').oninput = upd; ed.oninput = upd;
  ed.addEventListener('click', e => { if (e.target.matches('.todo input')) { e.target.toggleAttribute('checked', e.target.checked); e.target.closest('.todo').classList.toggle('done', e.target.checked); upd(); } });
  ed.addEventListener('keydown', e => { if (e.key === 'Enter') { const td = getSelection().anchorNode?.parentElement?.closest('.todo'); if (td) { e.preventDefault(); if (!td.textContent.trim()) { const p2 = document.createElement('p'); p2.innerHTML = '<br>'; td.replaceWith(p2); place(p2); } else { const n = document.createElement('div'); n.className = 'todo'; n.innerHTML = '<input type="checkbox"><span>&#8203;</span>'; td.after(n); place(n.querySelector('span')); } upd(); } } });
  ed.addEventListener('paste', e => { const img = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (img) { e.preventDefault(); T.readURL(img).then(u => { document.execCommand('insertImage', false, u); upd(); }); return; } const h = e.clipboardData.getData('text/html'); if (h) { e.preventDefault(); document.execCommand('insertHTML', false, T.clean(h)); } });
  ed.addEventListener('drop', async e => { const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); document.execCommand('insertImage', false, await T.readURL(f)); upd(); } });
  T.$('#ntTitle').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ed.focus(); } };
  if (p.title === 'Untitled page') { T.$('#ntTitle').select(); T.$('#ntTitle').focus(); }
}
function place(node) { const r = document.createRange(); r.selectNodeContents(node); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function restore() { const ed = T.$('#ntEd'); if (!ed) return; ed.focus(); if (saved && ed.contains(saved.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } }
function ins(html) { restore(); document.execCommand('insertHTML', false, html); sync(); T.changed(); }
function ex(c, v) { restore(); document.execCommand(c, false, v); sync(); T.changed(); }
function ribbon() {
  T.ribbon([
    { name: 'Home', html: T.grp('Undo', [T.ri('undo', 'Undo', I.undo), T.ri('redo', 'Redo', I.redo)]) +
      T.grp('Text', [T.ri('bold', 'Bold', '<b style="font-family:serif">B</b>'), T.ri('italic', 'Italic', '<i style="font-family:serif;font-weight:700">I</i>'), T.ri('underline', 'Underline', '<u style="font-family:serif;font-weight:700">U</u>'), T.ri('strikeThrough', 'Strikethrough', '<s style="font-family:serif;font-weight:700">S</s>'), T.rb('hl', 'Highlight', '<span style="background:#ffe86b;color:#222;padding:0 4px;border-radius:3px">ab</span>'), `<label class="rcolor" title="Text colour"><input type="color" data-cmd="foreColor" value="#7b4fd6"></label>`]) +
      T.grp('Paragraph', [T.ri('insertUnorderedList', 'Bullets', I.ul), T.ri('insertOrderedList', 'Numbering', I.ol), T.ri('outdent', 'Outdent', I.outdent), T.ri('indent', 'Indent', I.indent), `<select class="rsel" data-cmd="block" title="Style"><option value="">Style</option><option value="h2">Heading 1</option><option value="h3">Heading 2</option><option value="p">Normal</option><option value="blockquote">Quote</option><option value="pre">Code</option></select>`]) +
      T.grp('Tags', [T.rb('todo', 'To-do box', I.check), ...TAGS.map(([n, c], i) => `<button type="button" class="rb" data-cmd="tag" data-val="${i}" title="Insert tag: ${n}"><span class="tag" style="background:${c}">${n}</span></button>`)]) },
    { name: 'Insert', html: T.grp('Pages', [T.rb('addpage', 'New page', I.plus, { big: true }), T.rb('addsec', 'New section', I.plus, { big: true })]) + T.grp('Insert', [T.rb('table', 'Table', I.table), T.rb('image', 'Picture', I.image), T.rb('link', 'Link', I.link), T.rb('stamp', 'Date & time'), T.rb('hr', 'Line', I.hr)]) },
    { name: 'View', html: T.grp('Find', [T.rb('find', 'Search notebook', I.search, { big: true })]) + T.grp('Sort pages', [T.rb('sortT', 'By title'), T.rb('sortD', 'By date')]) }
  ], cmd);
}
async function cmd(c, v, b) {
  const direct = ['undo', 'redo', 'bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'outdent', 'indent'];
  if (direct.includes(c)) return ex(c);
  switch (c) {
    case 'foreColor': return ex('foreColor', v);
    case 'hl': { restore(); const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return T.toast('Select some text to highlight'); const t = s.toString(); return ins(`<mark>${T.esc(t)}</mark>`); }
    case 'block': if (v) ex('formatBlock', v); b.value = ''; return;
    case 'todo': return ins('<div class="todo"><input type="checkbox"><span>&#8203;</span></div>');
    case 'tag': { const [n, col] = TAGS[+v]; return ins(`<span class="tag" contenteditable="false" style="background:${col}">${n}</span>&nbsp;`); }
    case 'addpage': { sync(); const p = newPage(); sec().pages.unshift(p); pageId = p.id; q = ''; T.changed(); drawSecs(); drawPages(); drawPage(); return; }
    case 'addsec': { const n = await T.ask('New section', 'Section name', 'New section'); if (!n) return; sync(); const s = { id: T.uid(), name: n.trim() || 'New section', color: SEC_COLORS[nb.sections.length % SEC_COLORS.length], pages: [newPage()] }; nb.sections.push(s); secId = s.id; pageId = s.pages[0].id; T.changed(); drawSecs(); drawPages(); drawPage(); return; }
    case 'table': return ins('<table><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></table><p><br></p>');
    case 'image': { const f = await T.pick('image/*'); if (f) ex('insertImage', await T.readURL(f)); return; }
    case 'link': { const u = await T.ask('Insert link', 'Web address', 'https://'); if (u) ex('createLink', u); return; }
    case 'stamp': return ins(T.esc(new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })) + '&nbsp;');
    case 'hr': return ins('<hr><p><br></p>');
    case 'find': T.$('#ntQ').focus(); return;
    case 'sortT': sync(); sec().pages.sort((a, b2) => a.title.localeCompare(b2.title)); T.changed(); return drawPages();
    case 'sortD': sync(); sec().pages.sort((a, b2) => b2.updated - a.updated); T.changed(); return drawPages();
  }
}
app.apply = d => { nb = d; if (!nb.sections.some(s => s.id === secId)) secId = nb.sections[0].id; if (!sec().pages.some(p => p.id === pageId)) pageId = sec().pages[0]?.id; const ed = T.$('#ntEd'); const pos = ed && (ed === document.activeElement || ed.contains(document.activeElement)) ? T.caret.save(ed) : null; drawSecs(); drawPages(); drawPage(); if (pos) { const e2 = T.$('#ntEd'); e2.focus(); T.caret.restore(e2, pos); } };
app.isBusy = () => document.activeElement === T.$('#ntTitle') || document.activeElement === T.$('#ntQ') || !!document.querySelector('.ov');
T.register(app);
})();

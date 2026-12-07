/* Tessera Office — core shell: storage, ribbon, dialogs, files, home screen */
(() => {
const T = window.T = { apps: {}, order: [], cur: null, rec: null, version: '2.0.0' };
T.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
T.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
T.$ = (s, r = document) => r.querySelector(s);
T.$$ = (s, r = document) => [...r.querySelectorAll(s)];
T.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
T.fmtDate = ts => { const d = new Date(ts), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' }); };
T.today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* icons (simple original line icons) */
const I = T.icons = {
  docs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 3h8l4 4v14H6z"/><path d="M9 11h6M9 15h6M9 7h3"/></svg>',
  sheets: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/></svg>',
  slides: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/><path d="M7 12l3-3 2 2 4-4"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  notes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2z"/><path d="M9 3v18M12 8h4M12 12h4"/></svg>',
  web: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/><path d="M9 13l-2 2 2 2M15 13l2 2-2 2"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>',
  redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/></svg>',
  al: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg>',
  ac: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg>',
  ar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M10 10h10M4 14h16M10 18h10"/></svg>',
  aj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 10h16M4 14h16M4 18h16"/></svg>',
  ul: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="7" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="17" r="1"/><path d="M9 7h11M9 12h11M9 17h11"/></svg>',
  ol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5h1v4M4 9h2M4 14h2l-2 3h2M9 7h11M9 12h11M9 17h11"/></svg>',
  indent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M10 10h10M10 14h10M4 18h16M4 10l3 2-3 2"/></svg>',
  outdent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M10 10h10M10 14h10M4 18h16M7 10l-3 2 3 2"/></svg>',
  table: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V4M4 20h16"/><rect x="7" y="11" width="3" height="6"/><rect x="12" y="7" width="3" height="10"/><rect x="17" y="13" width="3" height="4"/></svg>',
  text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg>',
  shape: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="10" width="10" height="10" rx="1"/><circle cx="16" cy="8" r="5"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 4v14M6 12l6 6 6-6"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20V6M6 12l6-6 6 6"/></svg>',
  save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7h6l2 2h10v10H3z"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/></svg>',
  sum: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 5H6l6 7-6 7h12"/></svg>',
  sort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 4v16M4 17l3 3 3-3M14 6h7M14 11h5M14 16h3"/></svg>',
  hr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12h18"/></svg>',
  music: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2" y="5" width="14" height="14" rx="2"/><path d="M16 10l6-3v10l-6-3z"/></svg>',
  meet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 4h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>',
  code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/></svg>'
};

/* ---------- libraries (lazy) ---------- */
const LIBS = {
  xlsx: [['vendor/xlsx.full.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'], () => window.XLSX],
  jszip: [['vendor/jszip.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'], () => window.JSZip],
  mammoth: [['vendor/mammoth.browser.min.js', 'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js'], () => window.mammoth],
  pptx: [['vendor/pptxgen.bundle.js', 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'], () => window.PptxGenJS]
};
const libP = {};
T.lib = name => libP[name] ||= new Promise((res, rej) => {
  const [srcs, get] = LIBS[name]; if (get()) return res(get());
  const tryAt = i => { if (i >= srcs.length) { delete libP[name]; return rej(new Error('Could not load the ' + name + ' library. Check your internet connection.')); }
    const s = document.createElement('script'); s.src = srcs[i];
    s.onload = () => get() ? res(get()) : tryAt(i + 1); s.onerror = () => { s.remove(); tryAt(i + 1); };
    document.head.appendChild(s); };
  tryAt(0);
});

/* ---------- storage: IndexedDB with memory fallback ---------- */
const mem = new Map(); let db = null;
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
T.store = {
  async init() {
    try { db = await new Promise((res, rej) => { const r = indexedDB.open('tessera-office', 1); r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); setTimeout(() => rej(new Error('timeout')), 4000); }); }
    catch (e) { db = null; }
    this.persistent = !!db;
  },
  os(mode) { return db.transaction('files', mode).objectStore('files'); },
  async list() { if (!db) return [...mem.values()]; try { return await req(this.os('readonly').getAll()); } catch (e) { return [...mem.values()]; } },
  async get(id) { if (!db) return mem.get(id); try { return await req(this.os('readonly').get(id)); } catch (e) { return mem.get(id); } },
  async put(rec) { mem.set(rec.id, rec); if (!db) return; try { await req(this.os('readwrite').put(rec)); } catch (e) { console.warn('save failed', e); } },
  async del(id) { mem.delete(id); if (!db) return; try { await req(this.os('readwrite').delete(id)); } catch (e) { } }
};

/* media blobs (audio/video) live in their own records so documents stay small */
T.media = {
  async put(blob) { const id = 'media:' + T.uid(); await T.store.put({ id, blob, type: blob.type, size: blob.size }); return id; },
  async get(id) { const r = await T.store.get(id); return r ? r.blob : null; },
  url: async id => { const b = await T.media.get(id); return b ? URL.createObjectURL(b) : null; }
};

/* ---------- registry ---------- */
T.register = app => { T.apps[app.id] = app; T.order.push(app.id); };
T.appForExt = ext => T.order.map(id => T.apps[id]).find(a => (a.imports || []).includes(ext));

/* ---------- toast / modal / menu ---------- */
T.toast = (msg, ms = 2600) => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; T.$('#toasts').appendChild(d); setTimeout(() => d.remove(), ms); };
T.modal = ({ title, body = '', buttons = [{ label: 'OK', value: true, pri: true }], wide = false, onOpen }) => new Promise(res => {
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = `<form class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><h3></h3><div class="mb">${body}</div><div class="mf">${buttons.map((b, i) => `<button type="${b.pri ? 'submit' : 'button'}" class="btn ${b.pri ? 'pri' : ''} ${b.danger ? 'danger' : ''}" data-i="${i}">${T.esc(b.label)}</button>`).join('')}</div></form>`;
  ov.querySelector('h3').textContent = title;
  const f = ov.querySelector('form');
  const done = v => { ov.remove(); document.removeEventListener('keydown', esc, true); res(v); };
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
  document.addEventListener('keydown', esc, true);
  const vals = () => { const o = {}; f.querySelectorAll('[name]').forEach(el => { if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else o[el.name] = el.type === 'checkbox' ? el.checked : el.value; }); return o; };
  f.onsubmit = e => { e.preventDefault(); const b = buttons.find(b => b.pri); done({ value: b ? b.value : true, ...vals() }); };
  f.querySelectorAll('.mf button[type=button]').forEach(btn => btn.onclick = () => { const b = buttons[btn.dataset.i]; done(b.value == null ? null : { value: b.value, ...vals() }); });
  ov.addEventListener('mousedown', e => { if (e.target === ov) done(null); });
  document.body.appendChild(ov);
  onOpen && onOpen(f);
  const first = f.querySelector('input,select,textarea'); (first || f.querySelector('.btn.pri'))?.focus(); first?.select?.();
});
T.ask = async (title, label, val = '', type = 'text') => { const r = await T.modal({ title, body: `<div class="field"><label>${T.esc(label)}</label><input name="v" type="${type}" value="${T.esc(val)}"></div>`, buttons: [{ label: 'Cancel', value: null }, { label: 'OK', value: true, pri: true }] }); return r ? r.v : null; };
T.confirm = async (title, msg, label = 'OK', danger = false) => !!(await T.modal({ title, body: `<p>${T.esc(msg)}</p>`, buttons: [{ label: 'Cancel', value: null }, { label, value: true, pri: true, danger }] }));
T.menu = (anchor, items) => {
  T.$$('.menu').forEach(m => m.remove());
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : `<button type="button" data-i="${i}">${it.icon || ''}${T.esc(it.label)}</button>`).join('');
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.min(r.left, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = (r.bottom + m.offsetHeight > innerHeight ? Math.max(8, r.top - m.offsetHeight) : r.bottom + 2) + 'px';
  m.onmousedown = e => e.preventDefault();
  m.onclick = e => { const b = e.target.closest('button'); if (!b) return; m.remove(); items[b.dataset.i].fn(); };
  setTimeout(() => document.addEventListener('mousedown', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', off); } }), 0);
};

/* ---------- files in & out ---------- */
T.pick = (accept, multiple = false) => new Promise(res => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept || ''; i.multiple = multiple;
  i.onchange = () => res(multiple ? [...i.files] : i.files[0] || null); i.click();
});
T.readText = f => f.text();
T.readBuf = f => f.arrayBuffer();
T.readURL = f => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
let dlCap = null;
T.download = async (filename, data, mime = 'application/octet-stream') => {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  if (dlCap) {
    try { await dlCap.save({ filename, data: blob }); T.toast('Saved ' + filename); return; }
    catch (e) { if (e && /declin|cancel|abort/i.test(e.code + ' ' + e.message)) { T.toast('Download cancelled'); return; } }
  }
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    T.toast('Downloading ' + filename);
  } catch (e) { T.toast('This viewer blocked the download. Run Tessera from GitHub Pages or a local file to save files.', 5000); }
};
T.printHTML = (html, title = 'Print') => {
  try {
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(f);
    const d = f.contentDocument; d.open(); d.write(`<!DOCTYPE html><html><head><title>${T.esc(title)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;700&family=Source+Serif+4:wght@400;700&display=swap"></head><body>${html}</body></html>`); d.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { T.toast('Printing is blocked in this viewer — download as HTML or DOCX and print from there.', 5000); } setTimeout(() => f.remove(), 2000); }, 600);
  } catch (e) { T.toast('Printing is blocked in this viewer.', 4000); }
};
T.clean = html => {
  const d = new DOMParser().parseFromString('<body>' + html, 'text/html');
  d.querySelectorAll('script,style,link,meta,iframe:not([data-ok]),object,embed,base').forEach(n => n.remove());
  d.querySelectorAll('*').forEach(n => [...n.attributes].forEach(a => { if (/^on/i.test(a.name) || (/^(href|src|action)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name); }));
  return d.body.innerHTML;
};
T.strip = html => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent || ''; };

/* ---------- ribbon ---------- */
T.rb = (cmd, label, icon = '', opts = {}) => `<button type="button" class="rb ${opts.big ? 'big' : ''}" data-cmd="${cmd}" ${opts.val != null ? `data-val="${T.esc(opts.val)}"` : ''} title="${T.esc(opts.title || label)}" aria-label="${T.esc(opts.title || label)}">${icon}${opts.iconOnly ? '' : `<span>${label}</span>`}</button>`;
T.ri = (cmd, label, icon, val) => T.rb(cmd, label, icon, { iconOnly: true, val });
T.grp = (label, items) => `<div class="grp"><div class="items">${items.join('')}</div><div class="lbl">${label}</div></div>`;
T.ribbon = (tabs, handler) => {
  const el = T.$('#ribbon'); const app = T.cur;
  const all = [{ name: 'File', file: true, html: fileTab(app) }, ...tabs];
  el.innerHTML = `<div class="rtabs" role="tablist">${all.map((t, i) => `<button type="button" class="rtab ${t.file ? 'file' : ''} ${i === 1 ? 'on' : ''}" data-tab="${i}" role="tab">${t.name}</button>`).join('')}</div>${all.map((t, i) => `<div class="rpanel ${i === 1 ? 'on' : ''}" data-panel="${i}">${t.html}</div>`).join('')}`;
  el.querySelector('.rtabs').onclick = e => { const b = e.target.closest('.rtab'); if (!b) return; el.querySelectorAll('.rtab').forEach(x => x.classList.toggle('on', x === b)); el.querySelectorAll('.rpanel').forEach(p => p.classList.toggle('on', p.dataset.panel === b.dataset.tab)); };
  el.onmousedown = e => { const b = e.target.closest('button'); if (b) e.preventDefault(); };
  el.onclick = e => { const b = e.target.closest('[data-cmd]'); if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return; if (b.dataset.cmd.startsWith('file:')) return fileCmd(b.dataset.cmd.slice(5), b); handler(b.dataset.cmd, b.dataset.val, b); };
  el.onchange = e => { const b = e.target.closest('[data-cmd]'); if (b && (b.tagName === 'SELECT' || b.tagName === 'INPUT')) handler(b.dataset.cmd, b.value, b); };
  return el;
};
function fileTab(app) {
  const ex = (app.exports || []).map((x, i) => T.rb('file:exp' + i, x.label, I.save, { big: true, title: 'Download as ' + x.label })).join('');
  const local = !!T.local;
  return T.grp('File', [T.rb('file:new', 'New', I.plus, { big: true }), T.rb('file:open', 'Open', I.open, { big: true, title: 'Open a file (Ctrl+O)' }), ...(local ? [T.rb('file:browse', 'Browse files', I.open, { big: true, title: 'Open from Documents, Desktop or a USB drive' }), T.rb('file:saveas', 'Save to computer', I.save, { big: true, title: 'Save a Word / Excel / PowerPoint copy in a folder (Ctrl+Shift+S)' })] : []), T.rb('file:dup', 'Make a copy', I.copy, { big: true })]) +
    T.grp('Download', [ex || '<span class="lbl">Nothing to export</span>']) +
    (app.print ? T.grp('Print & PDF', [T.rb('file:print', 'Print', I.print, { big: true }), T.rb('file:pdf', 'Save as PDF', I.save, { big: true, title: 'Opens print; choose “Save as PDF” as the printer' })]) : '') +
    T.grp('Manage', [T.rb('file:hist', 'Version history', I.undo, { big: true }), T.rb('file:del', 'Delete', I.trash, { big: true }), T.rb('file:home', 'Close', I.docs, { big: true })]);
}
async function fileCmd(c) {
  const app = T.cur;
  if (c === 'new') return T.newFile(app.id);
  if (c === 'open') return T.openFromDisk();
  if (c === 'home') { await T.saveNow(); return T.home(); }
  if (c === 'print') return app.print();
  if (c === 'pdf') { T.toast('In the print window, choose “Save as PDF” as the printer', 5000); return app.print(); }
  if (c === 'browse') return T.browseOpen();
  if (c === 'saveas') return T.saveAs();
  if (c === 'hist') return T.versions.show();
  if (c === 'dup') { await T.saveNow(); const r = { ...T.rec, id: T.uid(), name: T.rec.name + ' (copy)', updated: Date.now(), data: structuredClone(T.rec.data) }; await T.store.put(r); return T.openRec(r); }
  if (c === 'del') { if (await T.confirm('Delete file', `Delete “${T.rec.name}”? This can't be undone.`, 'Delete', true)) { await T.store.del(T.rec.id); T.rec = null; T.home(); } return; }
  if (c.startsWith('exp')) {
    const x = app.exports[+c.slice(3)];
    try { await T.saveNow(); const out = await x.fn(); if (out) await T.download(safe(T.rec.name) + '.' + x.ext, out.data ?? out, out.mime || x.mime); }
    catch (e) { console.error(e); T.toast('Export failed: ' + e.message, 5000); }
  }
}
const safe = s => (s || 'Untitled').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Untitled';
T.safeName = safe;

/* ---------- document lifecycle ---------- */
let saveTimer = null;
T.changed = () => { T.$('#saveState').textContent = 'Editing…'; clearTimeout(saveTimer); saveTimer = setTimeout(T.saveNow, 900); };
T.saveNow = async () => {
  clearTimeout(saveTimer);
  if (!T.rec || !T.cur) return;
  try { T.rec.data = T.cur.getData(); } catch (e) { console.error(e); return; }
  T.rec.updated = Date.now(); T.rec.name = T.$('#fileName').value.trim() || 'Untitled';
  await T.store.put(T.rec);
  T.$('#saveState').textContent = T.store.persistent ? 'Saved' : 'Saved for this session';
  T.$('#saveState').title = T.store.persistent ? 'Saved automatically in this browser' : 'Your browser is blocking storage — download a copy to keep it';
  if (T.collab && !T.collab.applying) T.collab.local();
  if (T.versions) T.versions.snap(T.rec);
};
T.saveNowSilent = () => { if (T.rec && T.cur) { try { T.rec.data = T.cur.getData(); } catch (e) { } } };
T.newFile = async (appId, name, data, extra = {}) => {
  await T.saveNow();
  const app = T.apps[appId];
  if (!data && app.chooseNew) { const r = await app.chooseNew(); if (!r) return; data = r.data; name = name || r.name; }
  const rec = { id: app.singleton ? app.id : T.uid(), app: appId, name: name || app.untitled || ('Untitled ' + app.noun), created: Date.now(), updated: Date.now(), data: data || app.blank(), ...extra };
  if (app.singleton) { const ex = await T.store.get(app.id); if (ex) return T.openRec(ex); }
  await T.store.put(rec); T.openRec(rec);
};
T.openRec = async rec => {
  if (T.rec && T.rec.id !== rec.id) await T.saveNow();
  if (T.cur && T.cur.unmount) T.cur.unmount();
  const app = T.apps[rec.app];
  T.cur = app; T.rec = rec;
  document.body.classList.remove('home', 'focus');
  document.documentElement.style.setProperty('--accent', app.color);
  T.$('#appName').textContent = app.name;
  const fn = T.$('#fileName'); fn.value = rec.name; fn.readOnly = !!app.singleton;
  T.$('#saveState').textContent = '';
  const st = T.$('#stage'); st.innerHTML = ''; T.$('#ribbon').innerHTML = '';
  try { await app.mount(st, rec.data, rec); } catch (e) { console.error(e); st.innerHTML = `<p class="boot">This file couldn't be opened: ${T.esc(e.message)}</p>`; }
  document.body.classList.toggle('livefile', !!rec.live);
  if (T.collab) T.collab.onOpen(rec);
  try { history.replaceState(null, '', '#' + app.id); } catch (e) { }
};
T.openFromDisk = async () => {
  const exts = [...new Set(T.order.flatMap(id => T.apps[id].imports || []))];
  const files = await T.pick(exts.map(e => '.' + e).join(','), true);
  if (!files || !files.length) return;
  for (const f of files) await T.importFile(f);
};
T.importFile = async (f, extra = {}) => {
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  const app = T.appForExt(ext);
  if (!app) return T.toast(`Tessera can't open .${ext} files yet.`);
  try {
    T.toast('Opening ' + f.name + '…', 1500);
    const data = await app.importFile(f, ext);
    if (data === undefined) return;
    if (app.singleton) return;
    if (extra.diskPath) { /* the same file opened again: refresh its existing copy instead of making a duplicate */
      const ex = (await T.store.list()).find(r => r.app === app.id && r.diskPath === extra.diskPath);
      if (ex) { await T.saveNow(); const full = await T.store.get(ex.id); if (full) { if (T.versions && T.versions.snap) { try { await T.versions.snap(full, true); } catch (e) { } } full.data = data; full.updated = Date.now(); await T.store.put(full); return T.openRec(full); } }
    }
    await T.newFile(app.id, f.name.replace(/\.[^.]+$/, ''), data, extra);
  } catch (e) { console.error(e); T.toast('Could not open ' + f.name + ': ' + e.message, 5000); }
};

/* ---------- home ---------- */
const BLURB = { music: 'Make beats, melodies and songs; record your voice; export WAV', video: 'Edit videos with titles, music and fades; export video or GIF', meet: 'Team chat channels, video calls and screen sharing — invite with a link', image: 'Edit photos with layers & filters. Thumbnails, GIFs, graphics for sites and slides', docs: 'Write letters, reports and papers. Opens & saves .docx', sheets: 'Budgets, trackers and models with formulas & charts. .xlsx & .csv', slides: 'Build decks and present full screen. Saves .pptx', mail: 'Mail drafts, calendar and contacts. .eml, .ics, .vcf', notes: 'Notebooks with sections, pages, to-dos and tags', web: 'Design web pages visually, then edit the code. Exports a site' };
T.home = async (q = '', only = null) => {
  if (T.cur && T.cur.unmount) T.cur.unmount();
  if (T.collab) T.collab.onClose();
  T.cur = null; T.rec = null;
  document.body.classList.add('home'); document.body.classList.remove('livefile'); document.documentElement.style.setProperty('--accent', '#3f51e0');
  T.$('#ribbon').innerHTML = '';
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
  const st = T.$('#stage');
  if (only && T.apps[only]) return startScreen(st, only);
  const tiles = ['#3f51e0', '#138a5b', '#e2552d', '#0f8aa8', '#7b4fd6', '#c98a0b', '#138a5b', '#c98a0b', '#3f51e0'];
  st.innerHTML = `<div class="home-wrap">
   <section class="hero"><div><h1>What are you working on today?</h1><p>Ten apps, one place. Everything saves automatically, you can open and download Office files anytime, and any file can be shared to work on together live. Press <b>Ctrl+K</b> to jump anywhere.</p></div>
   <div class="mosaic" aria-hidden="true">${tiles.map((c, i) => `<i style="background:${c};animation-delay:${i * 50}ms;opacity:${.55 + (i % 3) * .2}"></i>`).join('')}</div></section>
   <section class="apps">${T.order.map(id => { const a = T.apps[id]; return `<button type="button" class="apptile" data-new="${id}" style="--c:${a.color}"><span class="ic">${I[id]}</span><b>${a.singleton ? 'Open ' : 'New '}${a.name}</b><small>${BLURB[id] || ''}</small></button>`; }).join('')}</section>
   <section class="recent"><div class="recent-head"><h2>Recent files</h2><input class="search" id="hsearch" type="search" placeholder="Search files" value="${T.esc(q)}" aria-label="Search files"><span class="grow"></span><button type="button" class="btn" id="hopen">Open from computer</button></div>
   <div class="flist" id="flist"></div>
   <p class="note">${T.store.persistent ? 'Files are kept in this browser on this device. Download a copy (File tab) to keep it elsewhere.' : 'Your browser is not allowing storage here, so files last only until you close this page. Download copies from the File tab.'} Drop files anywhere to open them.</p></section></div>`;
  st.querySelector('.apps').onclick = e => { const b = e.target.closest('[data-new]'); if (!b) return; const id = b.dataset.new; if (T.templates && T.templates[id]) T.home('', id); else T.newFile(id); };
  T.$('#hopen').onclick = T.openFromDisk;
  const draw = async () => {
    const qq = T.$('#hsearch').value.toLowerCase();
    const list = (await T.store.list()).filter(r => T.apps[r.app] && (!qq || r.name.toLowerCase().includes(qq))).sort((a, b) => b.updated - a.updated);
    T.$('#flist').innerHTML = list.length ? list.map(r => { const a = T.apps[r.app]; return `<div class="frow" data-id="${T.esc(r.id)}" style="--c:${a.color}" tabindex="0"><span class="ic">${I[a.id]}</span><span class="nm"></span><span class="dt">${T.fmtDate(r.updated)}</span><span class="ty">${a.name}</span></div>`; }).join('') : `<div class="empty">${qq ? 'No files match that search.' : 'No files yet — pick an app above to start one.'}</div>`;
    T.$$('#flist .frow').forEach((row, i) => row.querySelector('.nm').textContent = list[i].name);
  };
  T.$('#hsearch').oninput = T.debounce(draw, 150);
  T.$('#flist').onclick = async e => { const r = e.target.closest('.frow'); if (r) T.openRec(await T.store.get(r.dataset.id)); };
  T.$('#flist').onkeydown = async e => { const r = e.target.closest('.frow'); if (r && e.key === 'Enter') T.openRec(await T.store.get(r.dataset.id)); };
  draw();
};

/* ---------- per-app start screen: Blank + templates + this app's recent files ---------- */
async function startScreen(st, id) {
  const a = T.apps[id], tpls = (T.templates && T.templates[id]) || [];
  document.documentElement.style.setProperty('--accent', a.color);
  st.innerHTML = `<div class="home-wrap start-wrap" style="--c:${a.color}">
   <section class="start-hero"><button type="button" class="btn" id="stBack">← All apps</button><div class="start-title"><span class="ic">${I[id]}</span><h1>${T.esc(a.name)}</h1></div><span class="grow"></span><button type="button" class="btn" id="stOpen">${I.open} Open a file</button></section>
   <section class="tpl-row"><h2>Start something new</h2><div class="tpl-cards">${[{ id: '__blank', name: 'Blank ' + a.noun, desc: 'Start from scratch' }, ...tpls].map((t, i) => `<button type="button" class="tpl-card" data-i="${i}"><span class="tpl-prev" data-i="${i}"></span><b></b><small></small></button>`).join('')}</div></section>
   <section class="recent"><div class="recent-head"><h2>Recent</h2><input class="search" id="stQ" type="search" placeholder="Search ${T.esc(a.name)} files"></div><div class="flist" id="stList"></div></section></div>`;
  const all = [{ id: '__blank', name: 'Blank ' + a.noun, desc: 'Start from scratch', data: () => a.blank() }, ...tpls];
  T.$$('.tpl-card', st).forEach((c, i) => { c.querySelector('b').textContent = all[i].name; c.querySelector('small').textContent = all[i].desc || ''; const pv = c.querySelector('.tpl-prev'); try { pv.innerHTML = a.thumb ? a.thumb(all[i].data()) : ''; } catch (e) { console.warn(e); } });
  T.$('.tpl-cards', st).onclick = e => { const c = e.target.closest('.tpl-card'); if (!c) return; const t = all[+c.dataset.i]; T.newFile(id, t.id === '__blank' ? null : t.name, t.id === '__blank' ? (a.chooseNew ? undefined : a.blank()) : t.data()); };
  T.$('#stBack').onclick = () => T.home();
  T.$('#stOpen').onclick = T.local ? T.browseOpen : T.openFromDisk;
  const draw = async () => {
    const qq = T.$('#stQ').value.toLowerCase();
    const list = (await T.store.list()).filter(r => r.app === id && (!qq || r.name.toLowerCase().includes(qq))).sort((x, y) => y.updated - x.updated);
    T.$('#stList').innerHTML = list.length ? list.map(r => `<div class="frow" data-id="${T.esc(r.id)}" style="--c:${a.color}" tabindex="0"><span class="ic">${I[id]}</span><span class="nm"></span><span class="dt">${T.fmtDate(r.updated)}</span><span class="ty">${r.diskPath ? '💾 on disk' : ''}</span></div>`).join('') : `<div class="empty">No ${T.esc(a.name)} files yet.</div>`;
    T.$$('#stList .frow').forEach((row, i) => row.querySelector('.nm').textContent = list[i].name);
  };
  T.$('#stQ').oninput = T.debounce(draw, 150);
  T.$('#stList').onclick = async e => { const r = e.target.closest('.frow'); if (r) T.openRec(await T.store.get(r.dataset.id)); };
  draw();
}

/* ---------- boot ---------- */
T.start = async () => {
  await T.store.init();
  T.$('#homeBtn').onclick = async () => { await T.saveNow(); T.home(); };
  T.$('#openBtn').onclick = T.openFromDisk;
  T.$('#shareBtn').onclick = () => T.collab.share();
  T.$('#histBtn').onclick = () => T.versions.show();
  T.$('#palBtn').onclick = () => T.palette();
  T.$('#themeBtn').onclick = () => T.cycleTheme();
  T.registerSW && T.registerSW();
  T.$('#fileName').oninput = () => T.changed();
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (e.shiftKey && T.local && T.cur) T.saveAs(); else if (T.saveCommand) T.saveCommand(); else T.saveNow().then(() => T.cur && T.toast('Saved')); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n' && e.altKey) { e.preventDefault(); if (T.cur) T.newFile(T.cur.id); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); T.openFromDisk(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !e.target.closest('.page,.ws-canvas,.nt-ed')) { e.preventDefault(); T.palette(); }
    if (e.key === '?' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.target.isContentEditable && !document.querySelector('.ov')) T.shortcuts();
  });
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { if (!e.dataTransfer.files.length || e.target.closest('.ws-canvas,.page,.nt-ed,.slide')) return; e.preventDefault(); [...e.dataTransfer.files].forEach(T.importFile); });
  addEventListener('beforeunload', () => { T.saveNow(); });
  addEventListener('pagehide', () => { T.saveNow(); });
  const localHandled = T.localBoot ? await T.localBoot() : false;
  if (localHandled) { } else if (T.collab && await T.collab.boot()) { } else {
  const id = location.hash.slice(1);
  if (T.apps[id]) { const list = (await T.store.list()).filter(r => r.app === id).sort((a, b) => b.updated - a.updated); list[0] ? T.openRec(list[0]) : T.newFile(id); }
  else T.home();
  }
  if (window.claude && claude.use) claude.use('downloads').then(d => { dlCap = d; }).catch(() => { });
};
})();

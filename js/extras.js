/* Tessera extras: command palette (Ctrl+K), version history, dark mode, installable app */
(() => {
/* ---------- theme ---------- */
const root = document.documentElement;
const getTheme = () => { try { return localStorage.getItem('tessera-theme') || ''; } catch (e) { return ''; } };
T.setTheme = t => { if (t) root.dataset.theme = t; else delete root.dataset.theme; try { localStorage.setItem('tessera-theme', t); } catch (e) { } const b = T.$('#themeBtn'); if (b) b.title = 'Theme: ' + (t || 'match system'); };
T.cycleTheme = () => { const order = ['', 'light', 'dark']; T.setTheme(order[(order.indexOf(getTheme()) + 1) % 3]); T.toast('Theme: ' + ({ '': 'match your system', light: 'light', dark: 'dark' })[getTheme()]); };
if (getTheme()) root.dataset.theme = getTheme();

/* ---------- version history ---------- */
const HKEY = id => 'hist:' + id;
T.versions = {
  async snap(rec, force) {
    if (!rec || !rec.data) return;
    const h = (await T.store.get(HKEY(rec.id))) || { id: HKEY(rec.id), list: [] };
    const last = h.list[h.list.length - 1];
    if (!force && last && Date.now() - last.t < 3 * 60 * 1000) return;
    const json = JSON.stringify(rec.data); if (last && last.json === json) return;
    if (json.length > 8e6) return; // very large images: skip history to protect storage
    h.list.push({ t: Date.now(), name: rec.name, json }); if (h.list.length > 25) h.list.splice(0, h.list.length - 25);
    await T.store.put(h);
  },
  async show() {
    if (!T.rec) return; await T.saveNow(); await T.versions.snap(T.rec, true);
    const h = (await T.store.get(HKEY(T.rec.id))) || { list: [] };
    const items = h.list.slice().reverse();
    const r = await T.modal({ title: 'Version history', body: items.length ? `<p class="note" style="margin-top:0">Tessera saves a version every few minutes while you work (the last 25 are kept). Restoring keeps the current version in this list too.</p><div class="flist">${items.map((v, i) => `<label class="frow" style="grid-template-columns:24px minmax(0,1fr) auto"><input type="radio" name="v" value="${i}" ${i === 0 ? 'checked' : ''}><span class="nm">${new Date(v.t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}${i === 0 ? ' — current' : ''}</span><small class="dt">${Math.max(1, Math.round(v.json.length / 1024))} KB</small></label>`).join('')}</div>` : '<p>No earlier versions yet.</p>',
      buttons: [{ label: 'Close', value: null }, ...(items.length > 1 ? [{ label: 'Restore as a copy', value: 'copy' }, { label: 'Restore', value: 'restore', pri: true }] : [])] });
    if (!r || !r.value) return; const v = items[+r.v || 0]; if (!v) return;
    const data = JSON.parse(v.json);
    if (r.value === 'copy') return T.newFile(T.rec.app, T.rec.name + ' (' + new Date(v.t).toLocaleDateString() + ')', data);
    T.rec.data = data; T.rec.updated = Date.now(); await T.store.put(T.rec); T.openRec(T.rec); T.toast('Restored the version from ' + new Date(v.t).toLocaleString()); T.collab && T.collab.local();
  }
};

/* ---------- command palette ---------- */
let pal = null;
T.palette = async () => {
  if (pal) return close();
  const files = (await T.store.list()).filter(r => T.apps[r.app]).sort((a, b) => b.updated - a.updated);
  const acts = [
    ...T.order.map(id => ({ k: 'New ' + T.apps[id].name, s: 'Create', run: () => T.newFile(id), c: T.apps[id].color, ic: id })),
    { k: 'Home dashboard', s: 'Go to', run: () => T.saveNow().then(T.home), ic: 'docs' },
    { k: 'Open a file from my computer', s: 'File', run: T.openFromDisk, ic: 'open' },
    ...(T.rec ? [{ k: 'Share / work together', s: 'This file', run: () => T.collab.share(), ic: 'user' }, { k: 'Version history', s: 'This file', run: () => T.versions.show(), ic: 'undo' }, ...(T.cur.exports || []).map((x, i) => ({ k: 'Download as ' + x.label, s: 'This file', run: () => T.$(`[data-cmd="file:exp${i}"]`)?.click(), ic: 'save' }))] : []),
    ...ribbonActs(),
    { k: 'Switch light / dark theme', s: 'Settings', run: T.cycleTheme, ic: 'shape' },
    ...(T.settings ? [{ k: 'Settings, updates & backups', s: 'Settings', run: T.settings, ic: 'shape' }, { k: 'Check for updates', s: 'Settings', run: () => T.checkUpdate(false), ic: 'down' }, { k: 'Back up everything', s: 'Settings', run: T.backupAll, ic: 'save' }] : []),
    { k: 'Keyboard shortcuts', s: 'Help', run: shortcuts, ic: 'text' },
    ...files.map(r => ({ k: r.name, s: T.apps[r.app].name + ' · ' + T.fmtDate(r.updated), run: async () => T.openRec(await T.store.get(r.id)), c: T.apps[r.app].color, ic: r.app }))
  ];
  pal = document.createElement('div'); pal.className = 'ov pal';
  pal.innerHTML = `<div class="modal palm" role="dialog" aria-label="Command palette"><input id="palQ" placeholder="Search files, apps and commands…" autocomplete="off"><div id="palL" class="pal-l"></div><div class="pal-f">↑↓ to move · Enter to open · Esc to close · Ctrl+K anytime</div></div>`;
  document.body.appendChild(pal);
  const q = T.$('#palQ'), l = T.$('#palL'); let sel = 0, shown = [];
  const score = (a, t) => { if (!t) return 1; const s = (a.k + ' ' + a.s).toLowerCase(); if (s.includes(t)) return 3 - s.indexOf(t) / 100; let i = 0; for (const ch of t) { i = s.indexOf(ch, i); if (i < 0) return 0; i++; } return 1; };
  const render = () => { const t = q.value.trim().toLowerCase(); shown = acts.map(a => [a, score(a, t)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x[0]); sel = Math.min(sel, Math.max(0, shown.length - 1));
    l.innerHTML = shown.length ? shown.map((a, i) => `<button type="button" class="pal-i ${i === sel ? 'on' : ''}" data-i="${i}"><span class="ic" style="--c:${a.c || 'var(--muted)'}">${T.icons[a.ic] || ''}</span><span class="k"></span><small></small></button>`).join('') : '<div class="empty">Nothing matches.</div>';
    T.$$('.pal-i', l).forEach((b, i) => { b.querySelector('.k').textContent = shown[i].k; b.querySelector('small').textContent = shown[i].s; }); l.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); };
  const go = i => { const a = shown[i]; close(); a && a.run(); };
  q.oninput = () => { sel = 0; render(); };
  q.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); render(); } if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); render(); } if (e.key === 'Enter') { e.preventDefault(); go(sel); } if (e.key === 'Escape') { e.preventDefault(); close(); } };
  l.onclick = e => { const b = e.target.closest('.pal-i'); if (b) go(+b.dataset.i); };
  pal.onmousedown = e => { if (e.target === pal) close(); };
  render(); q.focus();
};
function close() { pal && pal.remove(); pal = null; }
/* every command on the current app's ribbon becomes searchable ("Tell me what you want to do") */
function ribbonActs() {
  const rb = T.$('#ribbon'); if (!rb || !T.cur || !T.rec) return [];
  const tabs = T.$$('.rtab', rb), out = [], seen = new Set(), app = T.cur;
  const where = el => { const p = el.closest('.rpanel'); const tab = tabs[+p?.dataset.panel]; const grp = el.closest('.grp')?.querySelector('.lbl')?.textContent || ''; return { tab, s: (tab ? tab.textContent : '') + (grp ? ' › ' + grp : '') }; };
  const open = tab => { if (tab && !tab.classList.contains('on')) tab.click(); };
  T.$$('button[data-cmd]', rb).forEach(b => { const c = b.dataset.cmd; if (/^file:exp/.test(c)) return; const k = (b.getAttribute('aria-label') || b.textContent || '').trim(); if (!k || seen.has(k + c + (b.dataset.val || ''))) return; seen.add(k + c + (b.dataset.val || '')); const w = where(b); out.push({ k, s: w.s, ic: app.id, c: app.color, run: () => { open(w.tab); setTimeout(() => b.click(), 30); } }); });
  T.$$('select[data-cmd]', rb).forEach(sel => { const w = where(sel); const name = (sel.title || sel.options[0]?.textContent || '').replace(/…$/, ''); [...sel.options].forEach(o => { if (!o.value) return; out.push({ k: `${name}: ${o.textContent}`, s: w.s, ic: app.id, c: app.color, run: () => { open(w.tab); sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); } }); }); });
  return out;
}
function shortcuts() {
  const rows = [['Ctrl+K', 'Search files, apps and every ribbon command'], ['Ctrl+S', 'Save now (it also saves automatically)'], ['Ctrl+Shift+S', 'Save a Word / Excel / PowerPoint copy to a folder (installed version)'], ['Ctrl+O', 'Open a file from your computer'], ['Ctrl+Alt+N', 'New file in this app'], ['Ctrl+Z / Ctrl+Y', 'Undo / redo'], ['Ctrl+B / I / U', 'Bold / italic / underline'], ['Ctrl+F', 'Find (Docs, Sheets)'],
    ['Ctrl+Enter', 'Page break (Docs)'], ['Ctrl+E / L / R / J', 'Center / left / right / justify (Docs)'], ['Ctrl+Alt+1 / 2 / 3', 'Heading 1 / 2 / 3 (Docs)'], ['Ctrl+Alt+M', 'New comment (Docs)'], ['Ctrl+Shift+V', 'Paste as plain text (Docs) · paste values (Sheets)'],
    ['F2', 'Edit cell (Sheets)'], ['Ctrl+D / Ctrl+R', 'Fill down / right (Sheets)'], ['Ctrl+Shift+L', 'Filter on / off (Sheets)'], ['Ctrl+1', 'Format cells (Sheets)'], ['Ctrl+;', "Today's date (Sheets)"], ['Ctrl+`', 'Show formulas (Sheets)'], ['Alt+↓', 'Open a cell’s dropdown list (Sheets)'],
    ['F5 / Shift+F5', 'Slide show from the start / this slide (Slides)'], ['Ctrl+M', 'New slide (Slides)'], ['Ctrl+C / X / V', 'Copy, cut, paste items and pictures (Slides)'], ['Tab', 'Select the next item (Slides)'], ['V M C B E G W D L R O T I H', 'Image Studio tools'], ['[ and ]', 'Brush size (Image Studio)'], ['Space + drag', 'Pan the image'], ['Ctrl+0', 'Fit image to window']];
  T.modal({ title: 'Keyboard shortcuts', body: `<table class="ct-table">${rows.map(([k, v]) => `<tr><td><b>${T.esc(k)}</b></td><td>${T.esc(v)}</td></tr>`).join('')}</table><p class="note">On a Mac use ⌘ instead of Ctrl.</p>` });
}
T.shortcuts = shortcuts;

/* ---------- installable app (works when served from GitHub Pages / any https host) ---------- */
T.registerSW = () => { try { if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.host)) navigator.serviceWorker.register('sw.js?v=' + T.version).catch(() => { }); } catch (e) { } };
})();

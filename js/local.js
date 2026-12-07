/* Tessera local integration: Raspberry Pi / Linux server features, Settings & updates, backup & restore,
   opening and saving real files on disk. Works in three places:
   - installed on a Pi (served by server/tessera_server.py → T.local is set)
   - GitHub Pages / any web host (updates = reload the newest version)
   - claude.ai preview (no installs, no updates) */
(() => {
const I = T.icons;
const REPO = 'CharlesPhillips3/tessera-office';
T.installCmd = `curl -fsSL https://raw.githubusercontent.com/${REPO}/main/install.sh | bash`;
T.updateCmd = `curl -fsSL https://raw.githubusercontent.com/${REPO}/main/update.sh | bash`;
T.local = null;
const vt = v => String(v || '0').split('.').map(x => parseInt(x, 10) || 0).concat([0, 0, 0, 0]).slice(0, 4);
const newer = (a, b) => { const x = vt(a), y = vt(b); for (let i = 0; i < 4; i++) { if (x[i] !== y[i]) return x[i] > y[i]; } return false; };
const api = async (path, opts = {}) => { const r = await fetch(path, { cache: 'no-store', ...opts, headers: { 'X-Tessera': '1', ...(opts.headers || {}) } }); const ct = r.headers.get('content-type') || ''; const body = ct.includes('json') ? await r.json() : await r.blob(); if (!r.ok && !(body && body.exists)) { const e = new Error((body && body.error) || ('HTTP ' + r.status)); e.status = r.status; e.body = body; throw e; } return body; };
T.api = api;

/* ---------- detect the Pi server ---------- */
T.detectLocal = async () => {
  if (!/^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname)) return null;
  try { const ctl = new AbortController(); setTimeout(() => ctl.abort(), 1500); const info = await (await fetch('api/info', { cache: 'no-store', signal: ctl.signal })).json(); if (info && info.app === 'tessera-office') { T.local = info; document.body.classList.add('is-local'); return info; } } catch (e) { }
  return null;
};

/* ---------- updates ---------- */
let updState = null;
T.checkUpdate = async (quiet) => {
  try {
    if (T.local) { const r = await api('api/check'); updState = r.error && !r.latest ? { error: r.error } : { current: r.current, latest: r.latest, newer: r.newer }; }
    else if (/^https?:$/.test(location.protocol) && !/claude/.test(location.hostname)) { const j = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json(); updState = { current: T.version, latest: j.version, newer: newer(j.version, T.version) }; }
    else updState = { current: T.version, unsupported: true };
  } catch (e) { updState = { error: 'Could not check for updates (' + e.message + ').' }; }
  const b = T.$('#updBtn'); if (b) { b.hidden = !(updState && updState.newer); b.textContent = updState && updState.newer ? 'Update to ' + updState.latest : ''; }
  try { localStorage.setItem('tessera-lastcheck', String(Date.now())); } catch (e) { }
  if (!quiet && updState && updState.error) T.toast(updState.error, 4000);
  return updState;
};
async function clearCaches() { try { const rs = await navigator.serviceWorker?.getRegistrations?.(); for (const r of rs || []) await r.unregister(); } catch (e) { } try { for (const k of await caches.keys()) await caches.delete(k); } catch (e) { } }
T.applyUpdate = async () => {
  await T.saveNow();
  if (T.local) {
    const ov = progress('Updating Tessera Office…', 'Downloading the newest version from GitHub. Your files are not touched.');
    try {
      const r = await api('api/update', { method: 'POST' });
      ov.set(r.changed ? `Updated ${r.from} → ${r.to}. Restarting…` : 'You already have the newest version. Reloading…');
      for (let i = 0; i < 40; i++) { await new Promise(s => setTimeout(s, 250)); try { const info = await (await fetch('api/info', { cache: 'no-store' })).json(); if (info.version === r.to) break; } catch (e) { } }
      await clearCaches(); location.reload();
    } catch (e) { ov.close(); T.modal({ title: 'Update did not finish', body: `<p>${T.esc(e.message)}</p><p>You can also update from a terminal:</p><pre class="cmd">tessera-office --update</pre>` }); }
    return;
  }
  await clearCaches(); location.reload();
};
function progress(title, msg) {
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = `<div class="modal"><h3></h3><div class="mb"><p class="pm"></p><div class="vs-bar"><i style="width:100%;animation:pulse 1.2s infinite alternate"></i></div></div></div>`;
  ov.querySelector('h3').textContent = title; ov.querySelector('.pm').textContent = msg; document.body.appendChild(ov);
  return { set: m => ov.querySelector('.pm').textContent = m, close: () => ov.remove() };
}

/* ---------- backup & restore everything ---------- */
T.backupAll = async () => {
  await T.saveNow();
  const JSZip = await T.lib('jszip'); const z = new JSZip(); const recs = await T.store.list(); const out = []; let media = 0;
  for (const r of recs) {
    if (r.blob instanceof Blob) { z.file('media/' + encodeURIComponent(r.id), r.blob); out.push({ id: r.id, type: r.type, size: r.size, media: true }); media++; }
    else out.push(r);
  }
  z.file('tessera-backup.json', JSON.stringify({ app: 'tessera-office', version: T.version, made: new Date().toISOString(), records: out }));
  const blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const name = `tessera-backup-${T.today()}.zip`; const files = recs.filter(r => T.apps[r.app]).length;
  if (T.local) { try { const r = await T.saveBlobToDisk(blob, T.local.docs + '/Backups/' + name, true); T.toast(`Backed up ${files} files to ${r.path}`, 5000); return; } catch (e) { } }
  T.download(name, blob, 'application/zip'); T.toast(`Backup of ${files} files${media ? ` and ${media} media clips` : ''} made`);
};
T.restoreAll = async () => {
  const f = await T.pick('.zip'); if (!f) return;
  try {
    const JSZip = await T.lib('jszip'); const z = await JSZip.loadAsync(await T.readBuf(f)); const j = JSON.parse(await z.file('tessera-backup.json').async('text'));
    if (j.app !== 'tessera-office') throw new Error('That is not a Tessera backup.');
    const files = j.records.filter(r => T.apps[r.app]);
    const mine = new Set((await T.store.list()).map(r => r.id)); const clash = files.filter(r => mine.has(r.id)).length;
    const r = await T.modal({ title: 'Restore backup', body: `<p>This backup from ${T.esc(new Date(j.made).toLocaleString())} has <b>${files.length}</b> files.</p>${clash ? `<p>${clash} of them also exist here.</p><label><input type="radio" name="m" value="keep" checked> Keep both (restored copies get “(restored)” added)</label><br><label><input type="radio" name="m" value="replace"> Replace the ones here with the backup</label>` : ''}`, buttons: [{ label: 'Cancel', value: null }, { label: 'Restore', value: 1, pri: true }] });
    if (!r) return; const keep = r.m !== 'replace';
    let n = 0;
    for (const rec of j.records) {
      if (rec.media) { const file = z.file('media/' + encodeURIComponent(rec.id)); if (file) { const b = await file.async('blob'); await T.store.put({ id: rec.id, blob: new Blob([b], { type: rec.type || '' }), type: rec.type, size: rec.size }); } continue; }
      if (String(rec.id).startsWith('hist:')) { if (!keep || !mine.has(rec.id.slice(5))) await T.store.put(rec); continue; }
      if (!T.apps[rec.app]) continue;
      if (mine.has(rec.id) && keep) { await T.store.put({ ...rec, id: rec.app === 'mail' ? rec.id : T.uid(), name: rec.app === 'mail' ? rec.name : rec.name + ' (restored)' }); }
      else await T.store.put(rec);
      n++;
    }
    T.toast(`Restored ${n} files`); if (!T.cur) T.home();
  } catch (e) { T.toast('Could not restore: ' + e.message, 5000); }
};

/* ---------- files on disk (Pi) ---------- */
T.exportBlob = async (app, x) => { const out = await x.fn(); if (!out) return null; const d = out.data ?? out; return d instanceof Blob ? d : new Blob([d], { type: out.mime || x.mime || 'application/octet-stream' }); };
T.saveBlobToDisk = async (blob, path, overwrite) => api('api/fs/write?path=' + encodeURIComponent(path) + (overwrite ? '&overwrite=1' : ''), { method: 'POST', body: blob });
T.openPath = async (path) => {
  try {
    const b = await api('api/fs/read?path=' + encodeURIComponent(path));
    const name = path.split('/').pop(); const f = new File([b], name, { type: b.type });
    await T.importFile(f, { diskPath: path });
  } catch (e) { T.toast('Could not open ' + path + ': ' + e.message, 5000); }
};
/* Ctrl+S: save inside the app, and also back to the real file when it came from disk */
T.saveCommand = async () => {
  await T.saveNow();
  if (!T.cur) return;
  if (T.local && T.rec.diskPath) {
    const ext = T.rec.diskPath.split('.').pop().toLowerCase(); const x = (T.cur.exports || []).find(e => e.ext === ext);
    if (x) { try { const blob = await T.exportBlob(T.cur, x); await T.saveBlobToDisk(blob, T.rec.diskPath, true); T.$('#saveState').textContent = 'Saved to ' + T.rec.diskPath.split('/').pop(); return T.toast('Saved ' + T.rec.diskPath); } catch (e) { return T.toast('Could not save to disk: ' + e.message, 5000); } }
  }
  T.toast('Saved');
};
/* Save As… to a folder on the Pi */
T.saveAs = async () => {
  if (!T.cur) return; const app = T.cur, xs = app.exports || []; if (!xs.length) return T.toast('This app has nothing to export.');
  const start = T.rec.diskPath ? T.rec.diskPath.replace(/\/[^/]+$/, '') : T.local.docs;
  const pick = await browse({ mode: 'save', dir: start, name: T.safeName(T.rec.name), exts: xs });
  if (!pick) return;
  const x = xs[pick.fmt]; let path = pick.dir + '/' + pick.name.replace(/\.[^.]+$/, '') + '.' + x.ext;
  try {
    await T.saveNow(); const blob = await T.exportBlob(app, x); if (!blob) return;
    let r = await T.saveBlobToDisk(blob, path, false);
    if (r && r.exists) { if (!await T.confirm('Replace file?', `“${path.split('/').pop()}” already exists in that folder. Replace it?`, 'Replace', true)) return; r = await T.saveBlobToDisk(blob, path, true); }
    T.rec.diskPath = r.path || path; await T.store.put(T.rec); T.toast('Saved ' + T.rec.diskPath);
  } catch (e) { T.toast('Could not save: ' + e.message, 5000); }
};
T.browseOpen = async () => { const p = await browse({ mode: 'open', dir: T.local.docs }); if (p) T.openPath(p.path); };
async function browse({ mode, dir, name = '', exts = [] }) {
  const roots = (await api('api/fs/roots')).places;
  const openable = new Set(T.order.flatMap(id => T.apps[id].imports || []));
  return new Promise(res => {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="modal wide fb"><h3>${mode === 'save' ? 'Save a copy on this computer' : 'Open a file from this computer'}</h3><div class="fb-body"><nav class="fb-places">${roots.map((r, i) => `<button type="button" data-root="${i}"></button>`).join('')}</nav><div class="fb-main"><div class="fb-path"><button type="button" class="rb" id="fbUp" title="Up one folder">${I.up}</button><span id="fbDir"></span><span class="grow"></span><button type="button" class="rb" id="fbNew">${I.plus} New folder</button></div><div class="fb-list" id="fbList"></div></div></div>
      ${mode === 'save' ? `<div class="fb-save"><div class="field"><label>File name</label><input id="fbName"></div><div class="field"><label>Save as</label><select id="fbFmt">${exts.map((x, i) => `<option value="${i}">${T.esc(x.label)}</option>`).join('')}</select></div></div>` : ''}
      <div class="mf"><button type="button" class="btn" id="fbCancel">Cancel</button><button type="button" class="btn pri" id="fbOk">${mode === 'save' ? 'Save' : 'Open'}</button></div></div>`;
    document.body.appendChild(ov);
    T.$$('[data-root]', ov).forEach((b, i) => b.textContent = roots[i].name);
    if (mode === 'save') { T.$('#fbName', ov).value = name; const pref = exts.findIndex(x => ['docx', 'xlsx', 'pptx', 'png', 'wav', 'zip'].includes(x.ext)); if (pref > 0) T.$('#fbFmt', ov).value = pref; }
    let cur = dir, sel = null, parent = null;
    const done = v => { ov.remove(); res(v); };
    const load = async d => {
      try { const j = await api('api/fs/list?dir=' + encodeURIComponent(d)); cur = j.dir; parent = j.parent; sel = null; T.$('#fbDir', ov).textContent = cur.replace(T.local.home, '~'); T.$('#fbUp', ov).disabled = !parent;
        const list = j.entries.filter(e => e.dir || mode === 'save' || openable.has(e.name.split('.').pop().toLowerCase()));
        T.$('#fbList', ov).innerHTML = list.length ? list.map((e, i) => `<button type="button" class="fb-it ${e.dir ? 'dir' : ''}" data-i="${i}"><span class="fb-ic">${e.dir ? '📁' : '📄'}</span><span class="n"></span><small>${e.dir ? '' : (e.size > 1048576 ? (e.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(e.size / 1024)) + ' KB')}</small><small>${new Date(e.mtime).toLocaleDateString()}</small></button>`).join('') : '<div class="empty">This folder is empty.</div>';
        T.$$('.fb-it', ov).forEach((b, i) => { b.querySelector('.n').textContent = list[i].name; b.onclick = () => { if (list[i].dir) return load(cur + '/' + list[i].name); T.$$('.fb-it', ov).forEach(x => x.classList.remove('on')); b.classList.add('on'); sel = list[i]; if (mode === 'save') T.$('#fbName', ov).value = list[i].name.replace(/\.[^.]+$/, ''); }; b.ondblclick = () => { if (!list[i].dir) ok(); }; });
      } catch (e) { T.toast(e.message); }
    };
    const ok = () => { if (mode === 'open') { if (!sel) return T.toast('Pick a file'); return done({ path: cur + '/' + sel.name }); } const n = T.$('#fbName', ov).value.trim(); if (!n || n.startsWith('.')) return T.toast('Type a file name'); done({ dir: cur, name: n, fmt: +T.$('#fbFmt', ov).value }); };
    T.$('.fb-places', ov).onclick = e => { const b = e.target.closest('[data-root]'); if (b) load(roots[+b.dataset.root].path); };
    T.$('#fbUp', ov).onclick = () => parent && load(parent);
    T.$('#fbNew', ov).onclick = async () => { const n = await T.ask('New folder', 'Folder name', 'New folder'); if (!n || n.startsWith('.')) return; try { await api('api/fs/mkdir?path=' + encodeURIComponent(cur + '/' + n), { method: 'POST' }); load(cur + '/' + n); } catch (e) { T.toast(e.message); } };
    T.$('#fbCancel', ov).onclick = () => done(null); T.$('#fbOk', ov).onclick = ok;
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') done(null); if (e.key === 'Enter' && e.target.id === 'fbName') ok(); });
    load(dir);
  });
}

/* ---------- Settings & About ---------- */
T.settings = async () => {
  const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null;
  const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted().catch(() => false) : false;
  const where = T.local ? `Installed on this computer · served from ${T.esc(location.host)}` : /claude/.test(location.hostname) ? 'Preview inside Claude' : 'Running from the web';
  const st = updState;
  const ov = await T.modal({ title: 'Settings & updates', wide: true, body: `
    <div class="set-grid">
      <section><h4>Tessera Office ${T.esc(T.version)}</h4><p class="note" style="margin-top:0">${where}</p>
        <div id="setUpd" class="set-upd">${st ? updText(st) : 'Not checked yet.'}</div>
        <div class="row-btns"><button type="button" class="btn" id="setCheck">Check for updates</button><button type="button" class="btn pri" id="setApply" ${st && st.newer ? '' : 'hidden'}>Update now</button></div></section>
      <section><h4>Install on a Raspberry Pi</h4>${T.local ? '<p>✓ Installed here. It opens from the menu (<b>Office → Tessera Office</b>), works offline, and updates with one click above.</p><p class="note">Terminal: <code>tessera-office --update</code> updates, and <code>bash ~/.local/share/tessera-office/uninstall.sh</code> removes it (your files are kept).</p>' : `<p>Open a terminal on the Pi and paste:</p><pre class="cmd" id="setCmd"></pre><button type="button" class="btn" id="setCopy">${I.copy} Copy install command</button><p class="note">Adds Tessera Office to the Pi's menu, works offline, opens Word / Excel / PowerPoint files and keeps itself up to date.</p>`}</section>
      <section><h4>Your files</h4><p>${est ? `Using ${(est.usage / 1048576).toFixed(1)} MB of storage.` : ''} ${persisted ? 'Protected from automatic clean-up ✓' : ''}</p>
        <div class="row-btns"><button type="button" class="btn" id="setBackup">${I.save} Back up everything</button><button type="button" class="btn" id="setRestore">${I.open} Restore a backup</button>${persisted ? '' : '<button type="button" class="btn" id="setPersist">Keep my files safe</button>'}</div>
        <p class="note">A backup is one .zip with every document, version history and media clip${T.local ? ', saved in Documents/Tessera Office/Backups' : ''}.</p></section>
      <section><h4>Appearance</h4><div class="row-btns">${['', 'light', 'dark'].map(t => `<button type="button" class="btn ${((document.documentElement.dataset.theme || '') === t) ? 'pri' : ''}" data-theme-set="${t}">${{ '': 'Match system', light: 'Light', dark: 'Dark' }[t]}</button>`).join('')}</div>
        ${T.local ? `<h4 style="margin-top:16px">Default apps</h4><p>Make Word, Excel, PowerPoint and CSV files open in Tessera when you double-click them.</p><button type="button" class="btn" id="setAssoc">Use Tessera for Office files</button>` : ''}</section>
    </div>`, buttons: [{ label: 'Close', value: null }],
    onOpen: f => {
      const cmd = f.querySelector('#setCmd'); if (cmd) cmd.textContent = T.installCmd;
      f.querySelector('#setCopy')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(T.installCmd); T.toast('Install command copied'); } catch (e) { const r = document.createRange(); r.selectNodeContents(cmd); getSelection().removeAllRanges(); getSelection().addRange(r); T.toast('Press Ctrl+C to copy'); } });
      f.querySelector('#setCheck').onclick = async () => { f.querySelector('#setUpd').textContent = 'Checking…'; const s = await T.checkUpdate(true); f.querySelector('#setUpd').innerHTML = updText(s); f.querySelector('#setApply').hidden = !(s && s.newer); };
      f.querySelector('#setApply').onclick = () => { f.closest('.ov').remove(); T.applyUpdate(); };
      f.querySelector('#setBackup').onclick = () => T.backupAll();
      f.querySelector('#setRestore').onclick = () => { f.closest('.ov').remove(); T.restoreAll(); };
      f.querySelector('#setPersist')?.addEventListener('click', async () => { const ok = await navigator.storage.persist().catch(() => false); T.toast(ok ? 'Your files are protected from automatic clean-up' : 'The browser said no — make regular backups instead'); });
      f.querySelectorAll('[data-theme-set]').forEach(b => b.onclick = () => { T.setTheme(b.dataset.themeSet); f.querySelectorAll('[data-theme-set]').forEach(x => x.classList.toggle('pri', x === b)); });
      f.querySelector('#setAssoc')?.addEventListener('click', async () => { try { const r = await api('api/associate', { method: 'POST' }); T.toast(`Tessera now opens ${r.types.length} file types`); } catch (e) { T.toast(e.message); } });
      if (!st) f.querySelector('#setCheck').click();
    } });
};
function updText(s) {
  if (!s) return '';
  if (s.unsupported) return 'Updates aren’t available in this preview. Install on your Pi or open the GitHub Pages link to get them.';
  if (s.error) return T.esc(s.error);
  if (s.newer) return `<b>Version ${T.esc(s.latest)} is available</b> (you have ${T.esc(s.current)}).`;
  return `✓ You have the newest version (${T.esc(s.current || T.version)}).`;
}

/* ---------- boot hooks ---------- */
T.localBoot = async () => {
  await T.detectLocal();
  const q = new URLSearchParams(location.search);
  const clean = () => { try { history.replaceState(null, '', location.pathname); } catch (e) { } };
  T.$('#setBtn').onclick = () => T.settings();
  T.$('#updBtn').onclick = () => T.applyUpdate();
  let handled = false;
  if (q.get('file') && T.local) { clean(); await T.openPath(q.get('file')); handled = true; }
  else if (q.get('start') && T.apps[q.get('start')]) { const a = q.get('start'); clean(); T.home('', a); handled = true; }
  else if (q.get('about')) { clean(); T.home(); setTimeout(() => T.settings(), 300); handled = true; }
  let last = 0; try { last = +localStorage.getItem('tessera-lastcheck') || 0; } catch (e) { }
  if (Date.now() - last > 6 * 3600e3 || T.local) setTimeout(() => T.checkUpdate(true), 2500);
  return handled;
};
})();

/* Tessera Meet — team space with channels, chat, file drops, and peer-to-peer video calls with screen sharing */
(() => {
const I = T.icons;
let D, host, ch = null, local = null, screen = null, peers = {}, room = null, hooked = false, q = '';
const REACT = ['👍', '❤️', '😂', '🎉', '👀', '✅'];
const app = {
  id: 'meet', name: 'Meet', noun: 'team space', color: '#2f9e44',
  imports: [],
  blank: () => { const g = T.uid(); return { channels: [{ id: g, name: 'general' }, { id: T.uid(), name: 'ideas' }, { id: T.uid(), name: 'random' }], msgs: [{ id: T.uid(), ch: g, by: 'tessera', name: 'Tessera', color: '#2f9e44', ts: Date.now(), text: 'Welcome to your team space. Press Share (top right) → Start live sharing, then send the live link to your team. Everyone who opens it can chat here and join calls — straight browser to browser, nothing stored on a server.' }] }; },
  exports: [{ label: 'Chat transcript (.txt)', ext: 'txt', mime: 'text/plain', fn: () => transcript() }],
  getData: () => D,
  mount(h, d) {
    D = d && d.channels ? d : app.blank(); host = h; ch = ch && D.channels.some(c => c.id === ch) ? ch : D.channels[0].id; q = '';
    host.innerHTML = `<div class="mt"><nav class="mt-nav"><div class="mt-nh"><b>Channels</b><button type="button" class="rb" id="mtAddCh" title="New channel">${I.plus}</button></div><div id="mtChs"></div><div class="mt-nh" style="margin-top:14px"><b>People here</b></div><div id="mtPeople" class="mt-people"></div></nav>
      <section class="mt-main"><header class="mt-top"><b id="mtTitle"></b><input class="search" id="mtQ" type="search" placeholder="Search messages" style="min-width:0;width:200px"><span class="grow"></span><button type="button" class="btn pri" id="mtCall">${I.play} Start call</button></header>
      <div class="mt-call" id="mtCallBox" hidden><div class="mt-grid" id="mtGrid"></div><div class="mt-cbar"><button type="button" class="btn" id="mtMic">Mute</button><button type="button" class="btn" id="mtCam">Camera off</button><button type="button" class="btn" id="mtScr">Share screen</button><button type="button" class="btn danger" id="mtLeave">Leave call</button></div></div>
      <div class="mt-msgs" id="mtMsgs"></div><div class="mt-banner" id="mtBanner"></div>
      <form class="mt-comp" id="mtForm"><button type="button" class="rb" id="mtFile" title="Attach a picture or file">${I.plus}</button><textarea id="mtText" rows="1" placeholder="Message #general — Enter to send, Shift+Enter for a new line"></textarea><button type="submit" class="btn pri">Send</button></form></section></div>`;
    ribbon(); wire(); drawChs(); drawMsgs(); banner(); people();
    hooked = false; hook();
  },
  unmount() { leaveCall(); },
  apply: d => { const mine = D.msgs; const ids = new Set(d.msgs.map(m => m.id)); const missing = mine.filter(m => !ids.has(m.id)); D.channels = mergeBy(D.channels, d.channels); D.msgs = mergeBy(d.msgs, mine).sort((a, b) => a.ts - b.ts); d.msgs.forEach(m => { const o = mine.find(x => x.id === m.id); if (o && m.react) o.react = m.react; }); drawChs(); drawMsgs(); people(); if (missing.length) setTimeout(() => T.changed(), 200); },
  isBusy: () => !!document.querySelector('.ov')
};
const mergeBy = (a, b) => { const m = new Map(); a.forEach(x => m.set(x.id, x)); b.forEach(x => { if (!m.has(x.id)) m.set(x.id, x); else if (x.react) m.set(x.id, { ...m.get(x.id), react: { ...(m.get(x.id).react || {}), ...x.react } }); }); return [...m.values()]; };
const me = () => T.collab.me;
function hook() {
  const attach = r => { room = r; r.onPeerStream((stream, ctx) => { peers[ctx.peerId] = { stream, name: (ctx.metadata && ctx.metadata.name) || 'Guest' }; drawGrid(); }); r.onPeerLeave(({ peerId }) => { if (peers[peerId]) { delete peers[peerId]; drawGrid(); } }); r.onPeerJoin(({ peerId }) => { if (local) r.addStream(local, { target: peerId, metadata: { name: me().name } }).catch(() => { }); }); };
  if (T.collab.room) attach(T.collab.room);
  if (!hooked) { T.collab.roomHooks.push(r => { if (T.cur === app) attach(r); }); hooked = true; }
}
function banner() { const b = T.$('#mtBanner'); if (!b) return; if (T.rec.live) { b.innerHTML = ''; b.hidden = true; return; } b.hidden = false; b.innerHTML = `<span>This space is private to you. Invite your team to chat and call.</span><button type="button" class="btn pri" id="mtInvite">Invite people</button>`; T.$('#mtInvite').onclick = () => T.collab.share(); }
function people() { const el = T.$('#mtPeople'); if (!el) return; const ps = [{ ...me(), self: true }, ...Object.values(T.collab.peers)]; el.innerHTML = ps.map(p => `<div class="mt-p"><span class="av" style="background:${p.color};margin:0">${T.esc((p.name || 'G')[0].toUpperCase())}</span><span></span></div>`).join(''); T.$$('.mt-p span:last-child', el).forEach((s, i) => s.textContent = (ps[i].name || 'Guest') + (ps[i].self ? ' (you)' : '')); }
setInterval(() => { if (T.cur === app) people(); }, 3000);
function drawChs() {
  const el = T.$('#mtChs'); if (!el) return; const last = {}; D.msgs.forEach(m => last[m.ch] = Math.max(last[m.ch] || 0, m.ts)); let seen = {}; try { seen = JSON.parse(localStorage.getItem('tessera-seen-' + T.rec.id) || '{}'); } catch (e) { }
  el.innerHTML = D.channels.map(c => `<button type="button" class="mt-ch ${c.id === ch ? 'on' : ''} ${(last[c.id] || 0) > (seen[c.id] || 0) && c.id !== ch ? 'unread' : ''}" data-c="${c.id}"># <span></span></button>`).join('');
  T.$$('.mt-ch span', el).forEach((s, i) => s.textContent = D.channels[i].name);
  const c = D.channels.find(x => x.id === ch); T.$('#mtTitle').textContent = '# ' + (c ? c.name : ''); T.$('#mtText').placeholder = `Message #${c ? c.name : ''} — Enter to send, Shift+Enter for a new line`;
  seen[ch] = Date.now(); try { localStorage.setItem('tessera-seen-' + T.rec.id, JSON.stringify(seen)); } catch (e) { }
}
const linkify = s => T.esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
function drawMsgs() {
  const el = T.$('#mtMsgs'); if (!el) return; const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  const lq = q.toLowerCase(); const list = D.msgs.filter(m => q ? (m.text || '').toLowerCase().includes(lq) || (m.file && m.file.name.toLowerCase().includes(lq)) : m.ch === ch);
  let lastDay = '', lastBy = '', lastTs = 0;
  el.innerHTML = list.length ? list.map(m => { const d = new Date(m.ts); const day = d.toDateString(); let h = ''; if (day !== lastDay) { h += `<div class="mt-day">${d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</div>`; lastDay = day; lastBy = ''; }
    const cont = m.by === lastBy && m.ts - lastTs < 5 * 60e3; lastBy = m.by; lastTs = m.ts;
    const reacts = Object.entries(m.react || {}).filter(([, v]) => v.length).map(([e, v]) => `<button type="button" class="mt-r ${v.includes(me().id) ? 'mine' : ''}" data-r="${e}" data-m="${m.id}">${e} ${v.length}</button>`).join('');
    return h + `<div class="mt-m ${cont ? 'cont' : ''}" data-m="${m.id}">${cont ? '<span class="av sp"></span>' : `<span class="av" style="background:${/^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#888'};margin:0">${T.esc((m.name || 'G')[0].toUpperCase())}</span>`}<div class="mt-b">${cont ? '' : `<div class="mt-h"><b>${T.esc(m.name || 'Guest')}</b><small>${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${q ? ' · #' + T.esc(D.channels.find(c => c.id === m.ch)?.name || '') : ''}</small></div>`}<div class="mt-t">${linkify(m.text || '')}</div>${m.file ? fileHTML(m.file) : ''}${reacts ? `<div class="mt-rs">${reacts}</div>` : ''}</div><div class="mt-act">${REACT.slice(0, 4).map(e => `<button type="button" data-r="${e}" data-m="${m.id}" title="React">${e}</button>`).join('')}${m.by === me().id ? `<button type="button" data-delm="${m.id}" title="Delete">${I.trash}</button>` : ''}</div></div>`; }).join('') : `<div class="empty">${q ? 'No messages match.' : 'No messages yet — say hello!'}</div>`;
  if (atBottom || !q) el.scrollTop = el.scrollHeight;
}
function fileHTML(f) { if (/^data:image\/(png|jpe?g|gif|webp);/.test(f.data || '')) return `<img class="mt-img" src="${f.data}" alt="${T.esc(f.name)}">`; return `<button type="button" class="mt-file" data-dl="${T.esc(f.id)}">📎 <span>${T.esc(f.name)}</span> <small>${Math.round((f.size || 0) / 1024)} KB · download</small></button>`; }
function post(text, file) { text = (text || '').trim(); if (!text && !file) return; D.msgs.push({ id: T.uid(), ch, by: me().id, name: me().name || 'Me', color: me().color, ts: Date.now(), text, file }); T.changed(); drawMsgs(); }
function wire() {
  const ta = T.$('#mtText');
  T.$('#mtForm').onsubmit = e => { e.preventDefault(); if (!me().name) { ask().then(() => { post(ta.value); ta.value = ''; }); return; } post(ta.value); ta.value = ''; ta.style.height = ''; };
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); T.$('#mtForm').requestSubmit(); } };
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; };
  ta.onpaste = async e => { const f = [...e.clipboardData.files][0]; if (f) { e.preventDefault(); attach(f); } };
  T.$('#mtFile').onclick = async () => { const f = await T.pick(''); if (f) attach(f); };
  T.$('#mtMsgs').ondragover = e => e.preventDefault(); T.$('#mtMsgs').ondrop = e => { e.preventDefault(); e.stopPropagation(); [...e.dataTransfer.files].forEach(attach); };
  T.$('#mtChs').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { ch = b.dataset.c; q = ''; T.$('#mtQ').value = ''; drawChs(); drawMsgs(); } };
  T.$('#mtChs').oncontextmenu = e => { const b = e.target.closest('[data-c]'); if (!b) return; e.preventDefault(); const c = D.channels.find(x => x.id === b.dataset.c); T.menu(b, [{ label: 'Rename channel', fn: async () => { const n = await T.ask('Rename channel', 'Name', c.name); if (n) { c.name = n.trim().toLowerCase().replace(/\s+/g, '-'); T.changed(); drawChs(); } } }, { label: 'Delete channel', fn: async () => { if (D.channels.length < 2) return; if (await T.confirm('Delete channel', `Delete #${c.name} and its messages?`, 'Delete', true)) { D.channels = D.channels.filter(x => x !== c); D.msgs = D.msgs.filter(m => m.ch !== c.id); ch = D.channels[0].id; T.changed(); drawChs(); drawMsgs(); } } }]); };
  T.$('#mtAddCh').onclick = async () => { const n = await T.ask('New channel', 'Channel name', ''); if (!n) return; const c = { id: T.uid(), name: n.trim().toLowerCase().replace(/\s+/g, '-') }; D.channels.push(c); ch = c.id; T.changed(); drawChs(); drawMsgs(); };
  T.$('#mtQ').oninput = T.debounce(e => { q = T.$('#mtQ').value.trim(); drawMsgs(); }, 150);
  T.$('#mtMsgs').onclick = e => { const r = e.target.closest('[data-r]'); if (r) { const m = D.msgs.find(x => x.id === r.dataset.m); m.react ||= {}; const a = m.react[r.dataset.r] ||= []; const i = a.indexOf(me().id); i >= 0 ? a.splice(i, 1) : a.push(me().id); T.changed(); return drawMsgs(); }
    const d = e.target.closest('[data-delm]'); if (d) { D.msgs = D.msgs.filter(x => x.id !== d.dataset.delm); T.changed(); return drawMsgs(); }
    const f = e.target.closest('[data-dl]'); if (f) { const m = D.msgs.find(x => x.file && x.file.id === f.dataset.dl); fetch(m.file.data).then(r => r.blob()).then(b => T.download(m.file.name, b)); } };
  T.$('#mtCall').onclick = startCall; T.$('#mtLeave').onclick = leaveCall;
  T.$('#mtMic').onclick = () => { if (!local) return; const tr = local.getAudioTracks()[0]; if (tr) { tr.enabled = !tr.enabled; T.$('#mtMic').textContent = tr.enabled ? 'Mute' : 'Unmute'; } };
  T.$('#mtCam').onclick = () => { if (!local) return; const tr = local.getVideoTracks()[0]; if (tr) { tr.enabled = !tr.enabled; T.$('#mtCam').textContent = tr.enabled ? 'Camera off' : 'Camera on'; } };
  T.$('#mtScr').onclick = shareScreen;
}
async function ask() { const n = await T.ask('Your name', 'Shown next to your messages', ''); if (n == null) return; me().name = n.trim() || 'Guest'; try { localStorage.setItem('tessera-me', JSON.stringify(me())); } catch (e) { } }
async function attach(f) { if (f.size > 3 * 1024 * 1024) return T.toast('Files up to 3 MB can be shared in chat. Use a cloud link for bigger files.', 4000); const data = await T.readURL(f); post(T.$('#mtText').value, { id: T.uid(), name: f.name, size: f.size, data }); T.$('#mtText').value = ''; }

/* ---------- calls ---------- */
async function startCall() {
  if (local) return;
  if (!T.rec.live) { const ok = await T.confirm('Start a call', 'Calls happen in a live space. Turn on live sharing so your team can join with the link?', 'Turn on & invite'); if (ok) T.collab.share(); return; }
  try { local = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 }, audio: true }); }
  catch (e) { try { local = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e2) { return T.toast('Camera and microphone are blocked. Allow them in your browser (or open Tessera from its GitHub Pages link).', 5000); } }
  T.$('#mtCallBox').hidden = false; T.$('#mtCall').hidden = true;
  if (room) room.addStream(local, { metadata: { name: me().name } }).catch(() => { });
  post('📞 started a call — press **Start call** to join');
  drawGrid();
}
async function shareScreen() {
  if (!local) return T.toast('Start the call first');
  if (screen) { screen.getTracks().forEach(t => t.stop()); room && room.removeStream(screen); screen = null; T.$('#mtScr').textContent = 'Share screen'; return drawGrid(); }
  try { screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); } catch (e) { return T.toast('Screen sharing was cancelled or is blocked here'); }
  room && room.addStream(screen, { metadata: { name: (me().name || 'Guest') + ' (screen)' } }).catch(() => { });
  screen.getVideoTracks()[0].onended = () => shareScreen();
  T.$('#mtScr').textContent = 'Stop sharing'; drawGrid();
}
function leaveCall() { [local, screen].forEach(s => { if (s) { s.getTracks().forEach(t => t.stop()); try { room && room.removeStream(s); } catch (e) { } } }); local = screen = null; peers = {}; const b = T.$('#mtCallBox'); if (b) { b.hidden = true; T.$('#mtCall').hidden = false; } }
function drawGrid() {
  const g = T.$('#mtGrid'); if (!g) return; const tiles = [];
  if (local) tiles.push({ s: local, n: (me().name || 'You') + ' (you)', self: true }); if (screen) tiles.push({ s: screen, n: 'Your screen', self: true });
  Object.values(peers).forEach(p => tiles.push({ s: p.stream, n: p.name }));
  g.innerHTML = tiles.map((x, i) => `<div class="mt-tile"><video autoplay playsinline ${x.self ? 'muted' : ''} data-i="${i}"></video><span></span></div>`).join('');
  T.$$('video', g).forEach((v, i) => { v.srcObject = tiles[i].s; v.parentElement.querySelector('span').textContent = tiles[i].n; });
  g.style.setProperty('--cols', Math.min(3, Math.ceil(Math.sqrt(tiles.length || 1))));
}
function transcript() { return D.channels.map(c => `#${c.name}\n` + D.msgs.filter(m => m.ch === c.id).map(m => `[${new Date(m.ts).toLocaleString()}] ${m.name}: ${m.text}${m.file ? ' (attached ' + m.file.name + ')' : ''}`).join('\n')).join('\n\n'); }
function ribbon() {
  T.ribbon([{ name: 'Home', html: T.grp('Team', [T.rb('invite', 'Invite people', I.user, { big: true }), T.rb('call', 'Start call', I.play, { big: true }), T.rb('name', 'My name…')]) + T.grp('Make', [T.rb('notes', 'Channel → Docs notes', I.docs, { big: true }), T.rb('file:exp0', 'Download transcript', I.save, { big: true })]) }],
    async c => { if (c === 'invite') return T.collab.share(); if (c === 'call') return startCall(); if (c === 'name') { await ask(); people(); return; }
      if (c === 'notes') { const cc = D.channels.find(x => x.id === ch); const html = `<h1>#${T.esc(cc.name)} — notes</h1><p><i>Exported ${new Date().toLocaleString()}</i></p>` + D.msgs.filter(m => m.ch === ch).map(m => `<p><b>${T.esc(m.name)}</b> <small>${new Date(m.ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small><br>${linkify(m.text || '')}</p>`).join(''); return T.newFile('docs', '#' + cc.name + ' notes', { ...T.apps.docs.blank(), html }); } });
}
T.register(app);
})();

/* Tessera live collaboration + share links.
   Transports: BroadcastChannel (same browser, always on) and Trystero WebRTC rooms (anywhere, peer-to-peer, encrypted). */
(() => {
const C = T.collab = { roomHooks: [], room: null, live: null, peers: {}, lastV: 0, applying: false, pending: null };
const COLORS = ['#e2552d', '#3f51e0', '#138a5b', '#c98a0b', '#7b4fd6', '#0f8aa8', '#d6336c'];
const me = (() => { let v = null; try { v = JSON.parse(localStorage.getItem('tessera-me') || 'null'); } catch (e) { } if (!v) { v = { id: T.uid(), name: '', color: COLORS[Math.floor(Math.random() * COLORS.length)] }; try { localStorage.setItem('tessera-me', JSON.stringify(v)); } catch (e) { } } return v; })();
C.me = me; const TAB = T.uid(); C.tab = TAB;
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

/* ---------- caret helpers (keep the cursor where it was when a remote change lands) ---------- */
T.caret = {
  save(root) { const s = getSelection(); if (!s.rangeCount || !root.contains(s.anchorNode)) return null; const r = s.getRangeAt(0); const pre = document.createRange(); pre.selectNodeContents(root); pre.setEnd(r.startContainer, r.startOffset); const start = pre.toString().length; return { start, end: start + r.toString().length }; },
  restore(root, pos) { if (!pos) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n, acc = 0, sN, sO, eN, eO; while ((n = w.nextNode())) { const len = n.nodeValue.length; if (!sN && acc + len >= pos.start) { sN = n; sO = pos.start - acc; } if (!eN && acc + len >= pos.end) { eN = n; eO = pos.end - acc; break; } acc += len; } if (!sN) return; const r = document.createRange(); r.setStart(sN, sO); r.setEnd(eN || sN, eN ? eO : sO); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
};

/* ---------- channels ---------- */
function openChannels(rec) {
  closeChannels();
  const key = rec.live ? 'live-' + rec.live.room : 'doc-' + rec.id;
  try { C.bc = new BroadcastChannel('tessera-' + key); C.bc.onmessage = e => onMsg(e.data, 'tab'); } catch (e) { C.bc = null; }
  C.recId = rec.id; C.lastV = rec.v || 0;
  send({ t: 'hello', who: me }); send({ t: 'req' });
  if (rec.live) joinLive(rec);
  drawPresence();
}
function closeChannels() { try { C.bc && C.bc.close(); } catch (e) { } C.bc = null; if (C.room) { try { C.room.leave(); } catch (e) { } } C.room = null; C.peers = {}; C.recId = null; drawPresence(); }
function send(msg, target) {
  msg.from = TAB;
  if (C.bc && !target) try { C.bc.postMessage(msg); } catch (e) { }
  if (C.room && C.act) try { C.act.send(msg, target ? { target } : undefined).catch(() => { }); } catch (e) { }
}
async function joinLive(rec) {
  try {
    if (!window.Trystero) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/trystero.js'; s.onload = res; s.onerror = () => rej(new Error('could not load')); document.head.appendChild(s); });
    const room = window.Trystero.joinRoom({ appId: 'tessera-office-v1', password: rec.live.key }, rec.live.room);
    C.room = room; C.act = room.makeAction('m');
    (C.roomHooks || []).forEach(f => { try { f(room); } catch (e) { console.warn(e); } });
    C.act.onMessage((msg, ctx) => onMsg(msg, ctx.peerId));
    room.onPeerJoin(({ peerId }) => { send({ t: 'hello', who: me }, peerId); if (T.rec && T.rec.id === C.recId && !T.rec.waiting) send(stateMsg(), peerId); });
    room.onPeerLeave(({ peerId }) => { for (const k in C.peers) if (C.peers[k].peer === peerId) delete C.peers[k]; drawPresence(); });
    setStatus('Live · waiting for others');
  } catch (e) { console.warn(e); setStatus('Live sharing needs WebRTC — open the GitHub Pages link'); }
}
const stateMsg = () => { T.saveNowSilent && T.saveNowSilent(); return { t: 'state', id: T.rec.id, app: T.rec.app, name: T.rec.name, data: T.rec.data, v: C.lastV || T.rec.updated || 1, live: T.rec.live }; };
async function onMsg(msg, via) {
  if (!msg || msg.from === TAB) return;
  if (msg.t === 'hello') { C.peers[msg.from] = { ...msg.who, peer: via, seen: Date.now() }; drawPresence(); if (via === 'tab') send({ t: 'hi-back', who: me }); return; }
  if (msg.t === 'hi-back') { C.peers[msg.from] = { ...msg.who, peer: via, seen: Date.now() }; return drawPresence(); }
  if (msg.t === 'bye') { delete C.peers[msg.from]; return drawPresence(); }
  if (msg.t === 'req') { if (T.rec && T.rec.id === C.recId && !T.rec.waiting && (T.rec.v || T.rec.live)) send(stateMsg(), via === 'tab' ? undefined : via); return; }
  if (msg.t === 'state') {
    if (!T.rec || (T.rec.id !== msg.id && !(T.rec.live && msg.live && T.rec.live.room === msg.live.room))) return;
    if (msg.v <= C.lastV) return;
    C.lastV = msg.v; T.rec.v = msg.v; delete T.rec.waiting;
    if (T.rec.app !== msg.app) { T.rec.app = msg.app; T.rec.data = msg.data; T.rec.name = msg.name; await T.store.put(T.rec); return T.openRec(T.rec); }
    T.rec.data = msg.data; T.rec.name = msg.name; T.$('#fileName').value = msg.name;
    await T.store.put(T.rec);
    if (C.busy()) { C.pending = msg.data; setStatus('Changes from others will appear when you finish this edit'); return; }
    applyRemote(msg.data);
  }
}
C.busy = () => !!(T.cur && T.cur.isBusy && T.cur.isBusy());
async function applyRemote(data) {
  C.applying = true;
  try { if (T.cur && T.cur.apply) await T.cur.apply(structuredClone(data)); else { const st = T.$('#stage'); const sc = st.querySelector('[class*=scroll],[class*=wrap]')?.scrollTop; T.cur.unmount && T.cur.unmount(); st.innerHTML = ''; T.cur.mount(st, structuredClone(data), T.rec); } }
  catch (e) { console.error(e); }
  C.applying = false; setStatus(peerCount() ? `Live · ${peerCount() + 1} people` : '');
}
C.flushPending = () => { if (C.pending && !C.busy()) { const d = C.pending; C.pending = null; applyRemote(d); } };
setInterval(C.flushPending, 1200);
/* called by core after every local save */
C.local = T.debounce(() => { if (C.applying || !T.rec || T.rec.id !== C.recId || T.rec.waiting) return; C.lastV = T.rec.v = Date.now(); send(stateMsg()); }, 350);
C.onOpen = rec => openChannels(rec);
C.onClose = () => { send({ t: 'bye' }); closeChannels(); };
addEventListener('pagehide', () => send({ t: 'bye' }));
const peerCount = () => Object.keys(C.peers).length;
function setStatus(s) { const el = T.$('#liveState'); if (el) el.textContent = s; }
function drawPresence() {
  const el = T.$('#presence'); if (!el) return;
  const ps = Object.values(C.peers);
  el.innerHTML = ps.slice(0, 5).map(p => `<span class="av" style="background:${p.color}" title="${T.esc(p.name || 'Guest')} is here">${T.esc((p.name || 'G').trim()[0] || 'G').toUpperCase()}</span>`).join('') + (ps.length > 5 ? `<span class="av more">+${ps.length - 5}</span>` : '');
  if (T.rec && T.rec.live) setStatus(ps.length ? `Live · ${ps.length + 1} people editing` : 'Live · waiting for others'); else setStatus(ps.length ? `Also open in ${ps.length} other tab${ps.length > 1 ? 's' : ''}` : '');
}
setInterval(() => { const now = Date.now(); let ch = false; for (const k in C.peers) if (C.peers[k].peer === 'tab' && now - C.peers[k].seen > 30000) { delete C.peers[k]; ch = true; } if (ch) drawPresence(); if (C.bc) send({ t: 'hello', who: me }); }, 10000);

/* ---------- share dialog ---------- */
const base = () => location.href.split('#')[0].split('?')[0];
const canRTC = () => typeof RTCPeerConnection !== 'undefined' && !/claude\.ai|claudeusercontent|usercontent/.test(location.host);
async function compress(str) { const s = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip')); const b = new Uint8Array(await new Response(s).arrayBuffer()); let bin = ''; for (let i = 0; i < b.length; i += 32768) bin += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function decompress(b64) { const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/')); const u = Uint8Array.from(bin, c => c.charCodeAt(0)); const s = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip')); return new Response(s).text(); }
C.share = async () => {
  if (!T.rec) return;
  await T.saveNow();
  if (!me.name) { const n = await T.ask('Your name', 'Shown to people you work with', ''); if (n === null) return; me.name = n.trim() || 'Guest'; try { localStorage.setItem('tessera-me', JSON.stringify(me)); } catch (e) { } }
  const live = T.rec.live ? `${base()}?live=${T.rec.live.room}&k=${T.rec.live.key}&app=${T.rec.app}` : '';
  const r = await T.modal({ title: 'Share “' + T.rec.name + '”', wide: true, body: `
    <h4 style="margin:6px 0">Work on it together, live</h4>
    <p style="margin:0 0 8px">Anyone with the live link can open and edit this ${T.esc(T.cur.noun)} with you at the same time. Changes travel directly between your browsers (encrypted, peer-to-peer) — nothing is stored on a server, so at least one person needs to have it open.</p>
    ${live ? `<div class="field"><label>Live link</label><input readonly value="${T.esc(live)}" id="shLive"></div>` : ''}
    ${canRTC() ? '' : '<p class="note">Live editing runs from the GitHub Pages address of Tessera (this preview window blocks browser-to-browser connections). Same-browser tabs still sync here.</p>'}
    <h4 style="margin:16px 0 6px">Send a copy</h4>
    <p style="margin:0 0 8px">A copy link carries the whole ${T.esc(T.cur.noun)} inside the link itself. Whoever opens it gets their own copy to edit — no account needed.</p>
    <div class="field"><label>Copy link</label><input readonly id="shCopy" placeholder="Click “Make copy link”"></div><p class="note" id="shNote"></p>`,
    buttons: [...(T.rec.live ? [{ label: 'Stop live sharing', value: 'stop', danger: true }, { label: 'Copy live link', value: 'copylive' }] : [{ label: 'Start live sharing', value: 'live' }]), { label: 'Make copy link', value: 'copy' }, { label: 'Done', value: null, pri: false }],
    onOpen: f => { f.querySelectorAll('input[readonly]').forEach(i => i.onclick = () => i.select()); } });
  if (!r) return;
  if (r.value === 'live') { T.rec.live = { room: rid(), key: rid() + rid() }; await T.store.put(T.rec); openChannels(T.rec); T.toast('Live sharing is on'); return C.share(); }
  if (r.value === 'stop') { delete T.rec.live; await T.store.put(T.rec); openChannels(T.rec); return T.toast('Live sharing stopped — this file is private again'); }
  if (r.value === 'copylive') return copyText(live, 'Live link copied — send it to your team');
  if (r.value === 'copy') {
    const payload = JSON.stringify({ app: T.rec.app, name: T.rec.name, data: T.rec.data });
    const z = await compress(payload); const url = `${base()}#copy=${z}`;
    if (url.length > 1.8e6) return T.modal({ title: 'Too big for a link', body: '<p>This file is too large to fit in a link (pictures take a lot of room). Download it from the File tab and send the file instead, or use live sharing.</p>' });
    copyText(url, `Copy link (${Math.round(url.length / 1024)} KB) copied`);
  }
};
async function copyText(t, msg) {
  try { await navigator.clipboard.writeText(t); T.toast(msg); }
  catch (e) { T.modal({ title: 'Copy this link', wide: true, body: `<div class="field"><textarea readonly style="min-height:120px">${T.esc(t)}</textarea></div>`, onOpen: f => f.querySelector('textarea').select() }); }
}
/* handle links on startup: returns true if it opened something */
C.boot = async () => {
  const q = new URLSearchParams(location.search), h = location.hash;
  if (h.startsWith('#copy=')) {
    try { const o = JSON.parse(await decompress(h.slice(6))); if (!T.apps[o.app]) throw new Error('unknown app'); try { history.replaceState(null, '', base()); } catch (e) { } await T.newFile(o.app, o.name + ' (shared copy)', o.data); T.toast('Opened a shared copy — it’s yours to edit'); return true; }
    catch (e) { T.toast('That copy link is damaged or incomplete'); }
  }
  if (q.get('live')) {
    const room = q.get('live'), key = q.get('k') || '', app = q.get('app') || 'docs';
    const id = 'live-' + room; let rec = await T.store.get(id);
    if (!rec) rec = { id, app: T.apps[app] ? app : 'docs', name: 'Shared file (connecting…)', created: Date.now(), updated: Date.now(), data: T.apps[T.apps[app] ? app : 'docs'].blank(), v: 0, waiting: true, live: { room, key } };
    rec.live = { room, key }; await T.store.put(rec);
    try { history.replaceState(null, '', `${base()}?live=${room}&k=${key}&app=${app}`); } catch (e) { }
    await T.openRec(rec); T.toast('Joining the live session…'); return true;
  }
  return false;
};
})();

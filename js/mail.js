/* Tessera Mail & Calendar — local mail drafts/reader, calendar, contacts */
(() => {
const I = T.icons;
const FOLDERS = [['inbox', 'Inbox'], ['drafts', 'Drafts'], ['sent', 'Sent'], ['archive', 'Archive'], ['trash', 'Deleted']];
const COLORS = ['#0f8aa8', '#3f51e0', '#138a5b', '#e2552d', '#7b4fd6', '#c98a0b', '#c2185b'];
let D, view = 'inbox', openId = null, calView = 'month', calDate = new Date(), host;
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseLocal = s => { const [d, t] = s.split('T'); const [y, m, dd] = d.split('-').map(Number); const [hh, mm] = (t || '00:00').split(':').map(Number); return new Date(y, m - 1, dd, hh || 0, mm || 0); };
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const time = d => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const app = {
  id: 'mail', name: 'Mail & Calendar', noun: 'mailbox', color: '#0f8aa8', singleton: true, untitled: 'Mail & Calendar',
  imports: ['eml', 'ics', 'vcf'],
  blank: () => ({ mail: [], events: [], contacts: [], me: '' }),
  exports: [
    { label: 'Calendar (.ics)', ext: 'ics', mime: 'text/calendar', fn: () => toICS(D.events) },
    { label: 'Contacts (.vcf)', ext: 'vcf', mime: 'text/vcard', fn: () => toVCF(D.contacts) },
    { label: 'Open email (.eml)', ext: 'eml', mime: 'message/rfc822', fn: () => { const m = D.mail.find(x => x.id === openId); if (!m) { T.toast('Open an email first'); return null; } return toEML(m); } }
  ],
  getData: () => D,
  async importFile(f, ext) {
    let rec = await T.store.get('mail');
    if (!rec) { rec = { id: 'mail', app: 'mail', name: 'Mail & Calendar', created: Date.now(), updated: Date.now(), data: app.blank() }; }
    const txt = await T.readText(f); const d = T.cur === app ? D : rec.data; let msg;
    if (ext === 'eml') { const m = parseEML(txt); d.mail.unshift(m); msg = 'Added the email to your Inbox'; view = 'inbox'; openId = m.id; }
    if (ext === 'ics') { const ev = parseICS(txt); d.events.push(...ev); msg = `Added ${ev.length} event(s) to your calendar`; view = 'calendar'; if (ev[0]) calDate = parseLocal(ev[0].start); }
    if (ext === 'vcf') { const cs = parseVCF(txt); d.contacts.push(...cs); msg = `Added ${cs.length} contact(s)`; view = 'contacts'; }
    if (T.cur === app) { T.changed(); draw(); } else { rec.data = d; await T.store.put(rec); await T.openRec(rec); }
    T.toast(msg);
  },
  mount(h, d) { D = { ...app.blank(), ...d }; host = h; draw(); ribbon(); },
};
function ribbon() {
  T.ribbon([
    { name: 'Home', html: T.grp('New', [T.rb('newmail', 'New email', I.mail, { big: true }), T.rb('newevent', 'New event', I.cal, { big: true }), T.rb('newcontact', 'New contact', I.user, { big: true })]) +
      T.grp('Respond', [T.rb('reply', 'Reply'), T.rb('fwd', 'Forward'), T.rb('archive', 'Archive'), T.rb('delete', 'Delete', I.trash), T.rb('unread', 'Mark unread')]) +
      T.grp('Import', [T.rb('import', 'Import .eml / .ics / .vcf', I.open, { big: true })]) },
    { name: 'Calendar', html: T.grp('Go to', [T.rb('today', 'Today'), T.rb('prev', '◀ Back'), T.rb('next', 'Next ▶')]) + T.grp('Arrange', [T.rb('cv', 'Month', '', { val: 'month' }), T.rb('cv', 'Week', '', { val: 'week' }), T.rb('cv', 'Agenda', '', { val: 'agenda' })]) + T.grp('Share', [T.rb('file:exp0', 'Download .ics', I.save)]) },
    { name: 'Settings', html: T.grp('Your address', [`<input class="rsel" style="max-width:240px" data-cmd="me" placeholder="you@example.com" value="${T.esc(D.me || '')}" aria-label="Your email address">`]) }
  ], cmd);
}
function counts(f) { return D.mail.filter(m => m.folder === f && (f !== 'inbox' || !m.read)).length; }
function draw() {
  host.innerHTML = `<div class="mc"><nav class="mc-nav"><h4>Mail</h4>${FOLDERS.map(([k, l]) => `<button type="button" data-v="${k}" class="${view === k ? 'on' : ''}">${l}<span class="cnt">${counts(k) || ''}</span></button>`).join('')}<h4>Plan</h4><button type="button" data-v="calendar" class="${view === 'calendar' ? 'on' : ''}">${I.cal.replace('<svg', '<svg width="16" height="16"')} Calendar</button><button type="button" data-v="contacts" class="${view === 'contacts' ? 'on' : ''}">${I.user.replace('<svg', '<svg width="16" height="16"')} Contacts</button></nav><section class="mc-body" id="mcBody"></section></div>`;
  T.$('.mc-nav').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; openId = null; draw(); };
  if (view === 'calendar') return calendar();
  if (view === 'contacts') return contacts();
  mailView();
}

/* ---------------- mail ---------------- */
function mailView() {
  const list = D.mail.filter(m => m.folder === view).sort((a, b) => b.date - a.date);
  const body = T.$('#mcBody');
  body.innerHTML = `<div class="ml ${openId ? 'reading' : ''}"><div class="ml-list">${list.length ? list.map(m => `<div class="ml-item ${m.read ? '' : 'unread'} ${m.id === openId ? 'on' : ''}" data-id="${m.id}"><div class="f"><span class="who"></span><span>${T.fmtDate(m.date)}</span></div><div class="s"></div><div class="p"></div></div>`).join('') : `<div class="empty">${view === 'inbox' ? 'Nothing here yet. Tessera runs entirely in your browser, so it can’t receive mail from a server — drag in .eml files (or use Import) to read and keep them here.' : view === 'drafts' ? 'No drafts. Choose New email to write one.' : 'This folder is empty.'}</div>`}</div><div class="ml-read" id="mlRead"></div></div>`;
  T.$$('.ml-item', body).forEach((el, i) => { const m = list[i]; el.querySelector('.who').textContent = view === 'sent' || view === 'drafts' ? (m.to || '(no recipient)') : (m.from || 'Unknown'); el.querySelector('.s').textContent = m.subject || '(no subject)'; el.querySelector('.p').textContent = T.strip(m.body).slice(0, 120); });
  T.$('.ml-list', body).onclick = e => { const it = e.target.closest('.ml-item'); if (!it) return; openId = it.dataset.id; const m = D.mail.find(x => x.id === openId); if (m.folder === 'drafts') return compose(m); m.read = true; T.changed(); mailView(); };
  const m = D.mail.find(x => x.id === openId);
  if (m) readPane(m); else T.$('#mlRead').innerHTML = `<div class="empty">Select a message to read it.</div>`;
}
function readPane(m) {
  const r = T.$('#mlRead');
  r.innerHTML = `<button type="button" class="btn" id="mlBack" style="margin-bottom:10px">← Back</button><h2></h2><div class="meta"><div><b>From:</b> <span class="f"></span></div><div><b>To:</b> <span class="t"></span></div>${m.cc ? '<div><b>Cc:</b> <span class="c"></span></div>' : ''}<div>${new Date(m.date).toLocaleString()}</div>${m.handed ? '<div style="color:var(--mail)">Handed to your mail app on this date.</div>' : ''}</div><div class="acts"><button type="button" class="btn" data-a="reply">Reply</button><button type="button" class="btn" data-a="fwd">Forward</button><button type="button" class="btn" data-a="archive">Archive</button><button type="button" class="btn" data-a="delete">Delete</button><button type="button" class="btn" data-a="eml">Download .eml</button></div><div class="ml-body"></div>`;
  r.querySelector('h2').textContent = m.subject || '(no subject)'; r.querySelector('.f').textContent = m.from || ''; r.querySelector('.t').textContent = m.to || ''; if (m.cc) r.querySelector('.c').textContent = m.cc;
  r.querySelector('.ml-body').innerHTML = T.clean(m.body);
  r.querySelector('#mlBack').onclick = () => { openId = null; mailView(); };
  r.querySelector('.acts').onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'eml') T.download(T.safeName(m.subject) + '.eml', toEML(m), 'message/rfc822'); else if (a) cmd(a); };
}
function compose(draft) {
  const m = draft || { id: T.uid(), folder: 'drafts', from: D.me || '', to: '', cc: '', subject: '', body: '', date: Date.now(), read: true };
  if (!draft) { D.mail.push(m); }
  openId = m.id; view = 'drafts';
  draw();
  const r = T.$('#mlRead'); T.$('.ml').classList.add('reading');
  r.innerHTML = `<div class="cmp"><div class="acts" style="display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap"><button type="button" class="btn pri" id="cSend">Send with my mail app</button><button type="button" class="btn" id="cDone">Save draft</button><button type="button" class="btn" id="cEml">Download .eml</button><button type="button" class="btn danger" id="cDel">Discard</button></div><input id="cTo" placeholder="To" list="cContacts" autocomplete="off"><input id="cCc" placeholder="Cc" list="cContacts" autocomplete="off"><input id="cSub" placeholder="Subject"><div class="ed" id="cBody" contenteditable="true"></div><datalist id="cContacts">${D.contacts.map(c => `<option value="${T.esc(c.email)}">${T.esc(c.name)}</option>`).join('')}</datalist><p class="note" id="cNote">Tessera can't send mail on its own. “Send with my mail app” opens your email program with this message filled in.</p></div>`;
  const to = T.$('#cTo'), cc = T.$('#cCc'), sub = T.$('#cSub'), bd = T.$('#cBody');
  to.value = m.to; cc.value = m.cc || ''; sub.value = m.subject; bd.innerHTML = T.clean(m.body);
  const save = () => { m.to = to.value; m.cc = cc.value; m.subject = sub.value; m.body = T.clean(bd.innerHTML); m.date = Date.now(); T.changed(); };
  [to, cc, sub].forEach(i => i.oninput = save); bd.oninput = save;
  T.$('#cDone').onclick = () => { save(); T.toast('Draft saved'); mailView(); };
  T.$('#cDel').onclick = () => { D.mail = D.mail.filter(x => x !== m); openId = null; T.changed(); draw(); };
  T.$('#cEml').onclick = () => { save(); T.download(T.safeName(m.subject || 'message') + '.eml', toEML(m), 'message/rfc822'); };
  T.$('#cSend').onclick = () => {
    save(); if (!m.to.trim()) return T.toast('Add a recipient first');
    const href = `mailto:${encodeURIComponent(m.to).replace(/%40/g, '@').replace(/%2C/g, ',')}?${m.cc ? 'cc=' + encodeURIComponent(m.cc) + '&' : ''}subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(bd.innerText)}`;
    const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    m.folder = 'sent'; m.handed = true; view = 'sent'; T.changed(); draw();
    T.toast('Opened in your mail app — finish sending there');
  };
  to.focus();
}
function reply(m, fwd) {
  const quote = `<p><br></p><blockquote style="border-left:3px solid #ccc;padding-left:10px;color:#555"><p>On ${new Date(m.date).toLocaleString()}, ${T.esc(m.from)} wrote:</p>${T.clean(m.body)}</blockquote>`;
  const n = { id: T.uid(), folder: 'drafts', from: D.me || '', to: fwd ? '' : m.from, cc: '', subject: (fwd ? 'Fwd: ' : 'Re: ') + (m.subject || '').replace(/^(re|fwd?):\s*/i, ''), body: quote, date: Date.now(), read: true };
  D.mail.push(n); compose(n);
}

/* ---------------- calendar ---------------- */
function calendar() {
  const b = T.$('#mcBody');
  const title = calView === 'month' ? calDate.toLocaleDateString([], { month: 'long', year: 'numeric' }) : calView === 'week' ? 'Week of ' + weekStart(calDate).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'Upcoming';
  b.innerHTML = `<div class="cal-head"><button type="button" class="btn" data-a="today">Today</button><button type="button" class="btn" data-a="prev" aria-label="Previous">◀</button><button type="button" class="btn" data-a="next" aria-label="Next">▶</button><h2></h2><span class="grow"></span>${['month', 'week', 'agenda'].map(v => `<button type="button" class="btn ${calView === v ? 'pri' : ''}" data-cv="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}<button type="button" class="btn pri" data-a="newevent">+ Event</button></div><div id="calBody" style="flex:1;display:flex;flex-direction:column;overflow:hidden"></div>`;
  b.querySelector('h2').textContent = title;
  b.querySelector('.cal-head').onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; const v = e.target.closest('[data-cv]')?.dataset.cv; if (a) cmd(a); if (v) { calView = v; calendar(); } };
  ({ month, week, agenda })[calView]();
}
const weekStart = d => { const x = new Date(d); x.setDate(x.getDate() - x.getDay()); x.setHours(0, 0, 0, 0); return x; };
const eventsOn = d => D.events.filter(e => { const s = parseLocal(e.start), en = parseLocal(e.end || e.start); const day0 = new Date(d); day0.setHours(0, 0, 0, 0); const day1 = new Date(day0); day1.setDate(day1.getDate() + 1); return s < day1 && (en > day0 || sameDay(s, d)); }).sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || a.start.localeCompare(b.start));
function month() {
  const first = new Date(calDate.getFullYear(), calDate.getMonth(), 1); const start = weekStart(first); const today = new Date();
  let h = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="cal-dow">${d}</div>`).join('');
  const days = [];
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
  h += days.map(d => { const ev = eventsOn(d); return `<div class="cal-day ${d.getMonth() !== calDate.getMonth() ? 'out' : ''} ${sameDay(d, today) ? 'today' : ''}" data-d="${ymd(d)}"><span class="dn">${d.getDate()}</span>${ev.slice(0, 3).map(e => `<div class="ev" data-e="${e.id}" style="background:${e.color || COLORS[0]}"></div>`).join('')}${ev.length > 3 ? `<small>+${ev.length - 3} more</small>` : ''}</div>`; }).join('');
  const cb = T.$('#calBody'); cb.innerHTML = `<div class="cal-month">${h}</div>`;
  T.$$('.ev', cb).forEach(el => { const e = D.events.find(x => x.id === el.dataset.e); el.textContent = (e.allDay ? '' : time(parseLocal(e.start)) + ' ') + e.title; el.title = e.title; });
  cb.onclick = e => { const ev = e.target.closest('[data-e]'); if (ev) return editEvent(D.events.find(x => x.id === ev.dataset.e)); const d = e.target.closest('[data-d]'); if (d) editEvent(null, d.dataset.d); };
}
function week() {
  const s = weekStart(calDate), today = new Date(); const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return d; });
  let h = `<div class="cw-h"></div>` + days.map(d => `<div class="cw-h ${sameDay(d, today) ? 'today' : ''}">${d.toLocaleDateString([], { weekday: 'short', day: 'numeric' })}</div>`).join('');
  h += `<div>${Array.from({ length: 24 }, (_, hr) => `<div class="cw-hr">${hr === 0 ? '' : new Date(2000, 0, 1, hr).toLocaleTimeString([], { hour: 'numeric' })}</div>`).join('')}</div>`;
  h += days.map(d => `<div class="cw-col" data-d="${ymd(d)}">${Array.from({ length: 24 }, (_, hr) => `<div class="cw-slot" data-h="${hr}"></div>`).join('')}${eventsOn(d).map(e => { if (e.allDay) return `<div class="ev" data-e="${e.id}" style="top:0;height:20px;background:${e.color || COLORS[0]}"></div>`; const st = parseLocal(e.start), en = parseLocal(e.end || e.start); const top = sameDay(st, d) ? (st.getHours() + st.getMinutes() / 60) * 48 : 0; const bot = sameDay(en, d) ? (en.getHours() + en.getMinutes() / 60) * 48 : 24 * 48; return `<div class="ev" data-e="${e.id}" style="top:${top}px;height:${Math.max(20, bot - top - 2)}px;background:${e.color || COLORS[0]}"></div>`; }).join('')}</div>`).join('');
  const cb = T.$('#calBody'); cb.innerHTML = `<div class="cal-week">${h}</div>`;
  T.$$('.ev', cb).forEach(el => { const e = D.events.find(x => x.id === el.dataset.e); el.textContent = e.title + (e.allDay ? '' : ' · ' + time(parseLocal(e.start))); });
  const wk = cb.querySelector('.cal-week'); wk.scrollTop = 7 * 48;
  wk.onclick = e => { const ev = e.target.closest('[data-e]'); if (ev) return editEvent(D.events.find(x => x.id === ev.dataset.e)); const sl = e.target.closest('[data-h]'); if (sl) editEvent(null, sl.parentElement.dataset.d, +sl.dataset.h); };
}
function agenda() {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const up = D.events.filter(e => parseLocal(e.end || e.start) >= now).sort((a, b) => a.start.localeCompare(b.start));
  const cb = T.$('#calBody'); cb.innerHTML = `<div class="agenda">${up.length ? '' : '<div class="empty">No upcoming events.</div>'}</div>`;
  let last = '';
  up.forEach(e => { const d = parseLocal(e.start); const day = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    if (day !== last) { const h = document.createElement('h3'); h.textContent = day; h.style.margin = '18px 0 6px'; cb.firstChild.appendChild(h); last = day; }
    const r = document.createElement('div'); r.className = 'ml-item'; r.style.borderLeft = `4px solid ${e.color || COLORS[0]}`;
    r.innerHTML = '<div class="s"></div><div class="p"></div>'; r.querySelector('.s').textContent = e.title; r.querySelector('.p').textContent = (e.allDay ? 'All day' : time(d) + ' – ' + time(parseLocal(e.end || e.start))) + (e.loc ? ' · ' + e.loc : '');
    r.onclick = () => editEvent(e); cb.firstChild.appendChild(r); });
}
async function editEvent(ev, day, hour) {
  const isNew = !ev; const base = day || ymd(calDate); const h = hour != null ? hour : 9;
  ev = ev || { id: T.uid(), title: '', start: `${base}T${pad(h)}:00`, end: `${base}T${pad(Math.min(23, h + 1))}:00`, allDay: false, color: COLORS[0], loc: '', notes: '', repeat: '' };
  const r = await T.modal({ title: isNew ? 'New event' : 'Edit event', body: `<div class="field"><label>Title</label><input name="title" value="${T.esc(ev.title)}" placeholder="Add a title"></div>
    <div class="row2"><div class="field"><label>Starts</label><input name="start" type="datetime-local" value="${ev.start}"></div><div class="field"><label>Ends</label><input name="end" type="datetime-local" value="${ev.end || ev.start}"></div></div>
    <label><input type="checkbox" name="allDay" ${ev.allDay ? 'checked' : ''}> All day</label>
    <div class="row2"><div class="field"><label>Location</label><input name="loc" value="${T.esc(ev.loc || '')}"></div><div class="field"><label>Colour</label><select name="color">${COLORS.map((c, i) => `<option value="${c}" ${c === ev.color ? 'selected' : ''}>${['Teal', 'Indigo', 'Green', 'Coral', 'Violet', 'Amber', 'Rose'][i]}</option>`).join('')}</select></div></div>
    ${isNew ? `<div class="field"><label>Repeat</label><select name="repeat"><option value="">Does not repeat</option><option value="7">Weekly (12 times)</option><option value="1">Daily (14 times)</option><option value="m">Monthly (12 times)</option></select></div>` : ''}
    <div class="field"><label>Notes</label><textarea name="notes" style="font-family:inherit;font-size:15px;min-height:80px">${T.esc(ev.notes || '')}</textarea></div>`,
    buttons: [...(isNew ? [] : [{ label: 'Delete', value: 'del', danger: true }]), { label: 'Cancel', value: null }, { label: 'Save', value: 'save', pri: true }] });
  if (!r) return;
  if (r.value === 'del') { D.events = D.events.filter(x => x.id !== ev.id); T.changed(); return calendar(); }
  if (!r.start) return T.toast('Pick a start time');
  Object.assign(ev, { title: r.title.trim() || '(No title)', start: r.start, end: r.end && r.end >= r.start ? r.end : r.start, allDay: r.allDay, loc: r.loc, color: r.color, notes: r.notes });
  if (isNew) { D.events.push(ev);
    if (r.repeat) { const n = r.repeat === '1' ? 14 : 12; for (let i = 1; i < n; i++) { const s = parseLocal(ev.start), e = parseLocal(ev.end); if (r.repeat === 'm') { s.setMonth(s.getMonth() + i); e.setMonth(e.getMonth() + i); } else { s.setDate(s.getDate() + i * +r.repeat); e.setDate(e.getDate() + i * +r.repeat); } D.events.push({ ...ev, id: T.uid(), start: ymd(s) + 'T' + pad(s.getHours()) + ':' + pad(s.getMinutes()), end: ymd(e) + 'T' + pad(e.getHours()) + ':' + pad(e.getMinutes()) }); } } }
  T.changed(); calDate = parseLocal(ev.start); calendar();
}

/* ---------------- contacts ---------------- */
function contacts() {
  const b = T.$('#mcBody'); const list = [...D.contacts].sort((a, c) => (a.name || '').localeCompare(c.name || ''));
  b.innerHTML = `<div class="cal-head"><h2>Contacts</h2><input class="search" id="ctQ" placeholder="Search contacts" type="search"><span class="grow"></span><button type="button" class="btn" data-a="vcf">Download .vcf</button><button type="button" class="btn pri" data-a="newcontact">+ Contact</button></div><div style="overflow:auto;flex:1"><table class="ct-table stack"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Company</th></tr></thead><tbody id="ctBody"></tbody></table></div>`;
  const fill = () => { const q = T.$('#ctQ').value.toLowerCase(); const rows = list.filter(c => !q || Object.values(c).join(' ').toLowerCase().includes(q)); T.$('#ctBody').innerHTML = rows.length ? rows.map(c => `<tr data-id="${c.id}"><td></td><td></td><td></td><td></td></tr>`).join('') : '<tr><td colspan="4" class="empty">No contacts yet.</td></tr>'; T.$$('#ctBody tr[data-id]').forEach((tr, i) => ['name', 'email', 'phone', 'company'].forEach((k, j) => tr.cells[j].textContent = rows[i][k] || '')); };
  fill(); T.$('#ctQ').oninput = fill;
  b.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'vcf') T.download('contacts.vcf', toVCF(D.contacts), 'text/vcard'); if (a === 'newcontact') editContact(); const tr = e.target.closest('tr[data-id]'); if (tr) editContact(D.contacts.find(c => c.id === tr.dataset.id)); };
}
async function editContact(c) {
  const isNew = !c; c = c || { id: T.uid(), name: '', email: '', phone: '', company: '', notes: '' };
  const r = await T.modal({ title: isNew ? 'New contact' : 'Edit contact', body: ['name', 'email', 'phone', 'company'].map(k => `<div class="field"><label>${k[0].toUpperCase() + k.slice(1)}</label><input name="${k}" type="${k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'text'}" value="${T.esc(c[k] || '')}"></div>`).join(''), buttons: [...(isNew ? [] : [{ label: 'Delete', value: 'del', danger: true }, { label: 'Email', value: 'mail' }]), { label: 'Cancel', value: null }, { label: 'Save', value: 'save', pri: true }] });
  if (!r) return;
  if (r.value === 'del') { D.contacts = D.contacts.filter(x => x.id !== c.id); T.changed(); return contacts(); }
  Object.assign(c, { name: r.name, email: r.email, phone: r.phone, company: r.company }); if (isNew) D.contacts.push(c); T.changed();
  if (r.value === 'mail') { const m = { id: T.uid(), folder: 'drafts', from: D.me || '', to: c.email, cc: '', subject: '', body: '', date: Date.now(), read: true }; D.mail.push(m); return compose(m); }
  contacts();
}

/* ---------------- commands ---------------- */
function cmd(c, v) {
  const m = D.mail.find(x => x.id === openId);
  switch (c) {
    case 'newmail': return compose();
    case 'newevent': view = 'calendar'; draw(); return editEvent(null);
    case 'newcontact': view = 'contacts'; draw(); return editContact();
    case 'reply': return m ? reply(m) : T.toast('Open a message first');
    case 'fwd': return m ? reply(m, true) : T.toast('Open a message first');
    case 'archive': if (m) { m.folder = 'archive'; openId = null; T.changed(); draw(); } return;
    case 'delete': if (m) { if (m.folder === 'trash') D.mail = D.mail.filter(x => x !== m); else m.folder = 'trash'; openId = null; T.changed(); draw(); } return;
    case 'unread': if (m) { m.read = false; openId = null; T.changed(); draw(); } return;
    case 'import': return T.pick('.eml,.ics,.vcf', true).then(fs => fs && fs.forEach(T.importFile));
    case 'today': calDate = new Date(); view = 'calendar'; return draw();
    case 'prev': case 'next': { const k = c === 'prev' ? -1 : 1; if (calView === 'week') calDate.setDate(calDate.getDate() + 7 * k); else calDate.setMonth(calDate.getMonth() + k, 1); view = 'calendar'; return draw(); }
    case 'cv': calView = v; view = 'calendar'; return draw();
    case 'me': D.me = v.trim(); T.changed(); return;
  }
}

/* ---------------- file formats ---------------- */
function decodeQP(s) { return s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))); }
function utf8(bin) { try { return decodeURIComponent(escape(bin)); } catch (e) { return bin; } }
function decodeWords(s) { return s.replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (m, cs, enc, t) => { try { return utf8(enc.toUpperCase() === 'B' ? atob(t) : decodeQP(t.replace(/_/g, ' '))); } catch (e) { return t; } }); }
function parseHeaders(block) { const h = {}; block.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/).forEach(l => { const i = l.indexOf(':'); if (i > 0) h[l.slice(0, i).toLowerCase().trim()] = l.slice(i + 1).trim(); }); return h; }
function parsePart(raw) {
  const sp = raw.search(/\r?\n\r?\n/); const hdr = parseHeaders(sp < 0 ? raw : raw.slice(0, sp)); let body = sp < 0 ? '' : raw.slice(sp).replace(/^\r?\n\r?\n/, '');
  const ct = hdr['content-type'] || 'text/plain'; const bm = /boundary="?([^";]+)"?/i.exec(ct);
  if (/^multipart\//i.test(ct) && bm) { const parts = body.split('--' + bm[1]).slice(1).filter(p => !p.startsWith('--')).map(parsePart); return { hdr, parts }; }
  const te = (hdr['content-transfer-encoding'] || '').toLowerCase();
  if (te === 'base64') { try { body = atob(body.replace(/\s+/g, '')); } catch (e) { } } else if (te === 'quoted-printable') body = decodeQP(body);
  if (/charset="?utf-8/i.test(ct) || te === 'base64' || te === 'quoted-printable') body = utf8(body);
  return { hdr, ct, body };
}
function parseEML(txt) {
  const root = parsePart(txt); let html = null, text = null;
  const walk = p => { if (p.parts) return p.parts.forEach(walk); if (/text\/html/i.test(p.ct) && html == null) html = p.body; else if (/text\/plain/i.test(p.ct) && text == null) text = p.body; };
  walk(root); const h = root.hdr;
  const bodyHTML = html ? T.clean(new DOMParser().parseFromString(html, 'text/html').body.innerHTML) : (text || '').split(/\r?\n/).map(l => `<p>${T.esc(l) || '<br>'}</p>`).join('');
  const date = Date.parse(h.date || '') || Date.now();
  return { id: T.uid(), folder: 'inbox', from: decodeWords(h.from || ''), to: decodeWords(h.to || ''), cc: decodeWords(h.cc || ''), subject: decodeWords(h.subject || ''), body: bodyHTML, date, read: false };
}
function toEML(m) {
  const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/.{76}/g, '$&\r\n');
  const bnd = 'tessera-' + T.uid();
  return [`From: ${m.from || ''}`, `To: ${m.to || ''}`, m.cc ? `Cc: ${m.cc}` : null, `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(m.subject || '')))}?=`, `Date: ${new Date(m.date).toUTCString()}`, m.folder === 'drafts' ? 'X-Unsent: 1' : null, 'MIME-Version: 1.0', `Content-Type: multipart/alternative; boundary="${bnd}"`, '', `--${bnd}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(T.strip(m.body.replace(/<\/(p|div|li|h\d)>/g, '\n').replace(/<br\s*\/?>/g, '\n'))), `--${bnd}`, 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(`<!DOCTYPE html><html><body>${m.body}</body></html>`), `--${bnd}--`, ''].filter(x => x !== null).join('\r\n');
}
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const icsUnesc = s => String(s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
function toICS(evs) {
  const dt = (s, allDay) => allDay ? s.slice(0, 10).replace(/-/g, '') : s.replace(/[-:]/g, '').slice(0, 13) + '00';
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tessera Office//Calendar//EN', 'CALSCALE:GREGORIAN'];
  evs.forEach(e => { let end = e.end || e.start; if (e.allDay) { const d = parseLocal(end); d.setDate(d.getDate() + 1); end = ymd(d); }
    lines.push('BEGIN:VEVENT', `UID:${e.id}@tessera`, `DTSTAMP:${now}`, e.allDay ? `DTSTART;VALUE=DATE:${dt(e.start, 1)}` : `DTSTART:${dt(e.start)}`, e.allDay ? `DTEND;VALUE=DATE:${dt(end, 1)}` : `DTEND:${dt(end)}`, `SUMMARY:${icsEsc(e.title)}`, e.loc ? `LOCATION:${icsEsc(e.loc)}` : null, e.notes ? `DESCRIPTION:${icsEsc(e.notes)}` : null, 'END:VEVENT'); });
  lines.push('END:VCALENDAR'); return lines.filter(Boolean).join('\r\n');
}
function parseICS(txt) {
  const lines = txt.replace(/\r?\n[ \t]/g, '').split(/\r?\n/); const out = []; let e = null;
  const conv = (v, p) => { const allDay = /VALUE=DATE(?!-)/.test(p) || /^\d{8}$/.test(v); const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(v); if (!m) return [null, allDay]; if (m[7]) { const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])); return [ymd(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()), false]; } return [`${m[1]}-${m[2]}-${m[3]}T${m[4] || '00'}:${m[5] || '00'}`, allDay]; };
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') { e = { id: T.uid(), title: '', color: COLORS[1], loc: '', notes: '', allDay: false }; continue; }
    if (l === 'END:VEVENT') { if (e && e.start) { if (e.allDay && e.end) { const d = parseLocal(e.end); d.setDate(d.getDate() - 1); e.end = ymd(d) + 'T00:00'; } out.push(e); } e = null; continue; }
    if (!e) continue; const i = l.indexOf(':'); if (i < 0) continue; const [name, ...params] = l.slice(0, i).split(';'); const v = l.slice(i + 1); const p = params.join(';');
    if (name === 'SUMMARY') e.title = icsUnesc(v); if (name === 'LOCATION') e.loc = icsUnesc(v); if (name === 'DESCRIPTION') e.notes = icsUnesc(v);
    if (name === 'DTSTART') { const [d, ad] = conv(v, p); e.start = d; e.allDay = ad; } if (name === 'DTEND') e.end = conv(v, p)[0];
  }
  return out;
}
function toVCF(cs) { return cs.map(c => ['BEGIN:VCARD', 'VERSION:3.0', `FN:${c.name || ''}`, `N:${(c.name || '').split(' ').slice(-1)[0]};${(c.name || '').split(' ').slice(0, -1).join(' ')};;;`, c.email ? `EMAIL;TYPE=INTERNET:${c.email}` : null, c.phone ? `TEL:${c.phone}` : null, c.company ? `ORG:${c.company}` : null, 'END:VCARD'].filter(Boolean).join('\r\n')).join('\r\n'); }
function parseVCF(txt) {
  const out = []; let c = null;
  txt.replace(/\r?\n[ \t]/g, '').split(/\r?\n/).forEach(l => { if (/^BEGIN:VCARD/i.test(l)) c = { id: T.uid(), name: '', email: '', phone: '', company: '' }; else if (/^END:VCARD/i.test(l)) { if (c) out.push(c); c = null; } else if (c) { const i = l.indexOf(':'); const k = l.slice(0, i).split(';')[0].toUpperCase(), v = l.slice(i + 1); if (k === 'FN') c.name = v; if (k === 'EMAIL' && !c.email) c.email = v; if (k === 'TEL' && !c.phone) c.phone = v; if (k === 'ORG') c.company = v.replace(/;+$/, ''); } });
  return out;
}
app.apply = d => { D = { ...app.blank(), ...d }; draw(); };
app.isBusy = () => !!T.$('#cTo') || !!document.querySelector('.ov');
T.register(app);
})();

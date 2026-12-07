/* Tessera Office — starter templates for Docs, Sheets and Slides.
   Each template: { id, name, desc, data() } — data() returns a fresh document every time. */
(() => {
const today = () => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
const iso = (d = 0) => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const doc = (html, extra = {}) => ({ ...T.apps.docs.blank(), html, ...extra });

/* ================= Docs ================= */
const docs = [
  { id: 'resume', name: 'Resume', desc: 'Clean one-page CV', data: () => doc(`
<h1 style="margin-bottom:0">Your Name</h1>
<p style="color:#555">City, State · (555) 555-0123 · you@example.com · linkedin.com/in/yourname</p>
<hr>
<h3>Summary</h3>
<p>Dependable professional with six years of experience keeping complex projects on schedule. Known for clear communication, calm problem-solving and leaving every process better than I found it.</p>
<h3>Experience</h3>
<p><b>Senior Coordinator</b> — Northwind Services, City, State<br><i>2022 – Present</i></p>
<ul><li>Led a team of five through a system upgrade that cut reporting time by 40%.</li><li>Built the training checklist now used for every new hire.</li><li>Managed a $250,000 annual budget with no overruns.</li></ul>
<p><b>Coordinator</b> — Blue Harbor Co., City, State<br><i>2019 – 2022</i></p>
<ul><li>Scheduled field work for 30 technicians across three counties.</li><li>Kept 98% on-time completion for customer appointments.</li></ul>
<h3>Education</h3>
<p><b>B.S., Business Administration</b> — State University, 2019</p>
<h3>Skills</h3>
<p>Project planning · Budgeting · Spreadsheets &amp; reporting · Customer service · Training &amp; mentoring</p>`, { margin: 'narrow' }) },

  { id: 'cover', name: 'Cover letter', desc: 'Friendly, professional letter', data: () => doc(`
<p><b>Your Name</b><br>Street address<br>City, State ZIP<br>you@example.com · (555) 555-0123</p>
<p>${today()}</p>
<p>Hiring Manager<br>Company Name<br>Street address<br>City, State ZIP</p>
<p>Dear Hiring Manager,</p>
<p>I am writing to apply for the <b>[Job Title]</b> position at <b>[Company Name]</b>. With [number] years of experience in [field], I have built a reputation for [your strongest quality], and I would love to bring that to your team.</p>
<p>In my current role at [Current Company], I [one accomplishment with a number — e.g. "reduced turnaround time by 30%"]. I also [a second accomplishment that matches the job description].</p>
<p>What draws me to [Company Name] is [something specific you admire about them]. I am confident my experience with [skill from the posting] and [another skill] would help your team [goal from the posting].</p>
<p>Thank you for your time and consideration. I would welcome the chance to talk about how I can contribute.</p>
<p>Sincerely,</p>
<p><br>Your Name</p>`) },

  { id: 'letter', name: 'Business letter', desc: 'Block-format letter', data: () => doc(`
<p><b>Your Company</b><br>123 Main Street<br>City, State ZIP<br>(555) 555-0100</p>
<p>${today()}</p>
<p>Recipient Name<br>Title<br>Company<br>Street address<br>City, State ZIP</p>
<p><b>Re: Subject of your letter</b></p>
<p>Dear Recipient Name,</p>
<p>Open with the reason you are writing in one or two sentences, so the reader knows right away what this letter is about.</p>
<p>Use the middle paragraphs for the details: what happened, what you are proposing, and any dates, amounts or reference numbers the reader needs.</p>
<p>Close with the next step — what you would like the reader to do, and by when — and how they can reach you.</p>
<p>Sincerely,</p>
<p><br><br>Your Name<br>Title</p>`) },

  { id: 'report', name: 'Report', desc: 'Title, summary, findings', data: () => doc(`
<h1>Report Title</h1>
<p style="color:#555">Prepared by Your Name · ${today()}</p>
<h2>Executive summary</h2>
<p>Summarize the purpose of the report, the most important finding and your main recommendation in a short paragraph. Busy readers may read only this part.</p>
<h2>Background</h2>
<p>Explain why this report was written and what question it answers.</p>
<h2>Findings</h2>
<h3>Finding 1</h3>
<p>Describe what you found and the evidence behind it.</p>
<table><tbody><tr><th>Measure</th><th>Last year</th><th>This year</th><th>Change</th></tr><tr><td>Example metric</td><td>120</td><td>150</td><td>+25%</td></tr><tr><td>Second metric</td><td>48</td><td>44</td><td>−8%</td></tr></tbody></table>
<h3>Finding 2</h3>
<p>Describe the second finding.</p>
<h2>Recommendations</h2>
<ol><li>First recommendation, with who should act and by when.</li><li>Second recommendation.</li><li>Third recommendation.</li></ol>
<h2>Next steps</h2>
<p>List the decisions needed and the follow-up dates.</p>`, { header: 'Report Title', pageNums: 'bottom-center', firstDiff: true }) },

  { id: 'meeting', name: 'Meeting notes', desc: 'Agenda, decisions, actions', data: () => doc(`
<h1>Meeting Notes</h1>
<table><tbody><tr><td><b>Date</b></td><td>${today()}</td><td><b>Time</b></td><td>10:00 – 11:00</td></tr><tr><td><b>Location</b></td><td>Conference room / video link</td><td><b>Note taker</b></td><td>Your Name</td></tr><tr><td><b>Attendees</b></td><td colspan="3">Name, Name, Name</td></tr></tbody></table>
<h2>Agenda</h2>
<ol><li>Review of last meeting's action items (5 min)</li><li>Project update (20 min)</li><li>Open issues (20 min)</li><li>Next steps (15 min)</li></ol>
<h2>Discussion</h2>
<p>Key points raised for each agenda item.</p>
<h2>Decisions</h2>
<ul><li>Decision made, and who made it.</li></ul>
<h2>Action items</h2>
<table><tbody><tr><th>Action</th><th>Owner</th><th>Due</th></tr><tr><td>Send the updated schedule</td><td>Name</td><td>Friday</td></tr><tr><td>Confirm the vendor quote</td><td>Name</td><td>Next week</td></tr></tbody></table>
<p><b>Next meeting:</b> date and time</p>`) },

  { id: 'memo', name: 'Memo', desc: 'Internal memo', data: () => doc(`
<h1>MEMO</h1>
<p><b>To:</b> All staff<br><b>From:</b> Your Name, Title<br><b>Date:</b> ${today()}<br><b>Subject:</b> Subject of the memo</p>
<hr>
<p>State the main point of the memo in the first sentence.</p>
<p>Give the supporting details: what is changing, when it takes effect, and who it affects.</p>
<ul><li>Key detail one</li><li>Key detail two</li><li>Key detail three</li></ul>
<p>Close with what you need from readers and who to contact with questions.</p>`) },

  { id: 'invoice-doc', name: 'Invoice', desc: 'Simple invoice to send', data: () => doc(`
<h1 style="color:#3f51e0">INVOICE</h1>
<table><tbody><tr><td style="border:0"><b>Your Company</b><br>123 Main Street<br>City, State ZIP<br>you@example.com</td><td style="border:0;text-align:right"><b>Invoice #</b> 1001<br><b>Date</b> ${today()}<br><b>Due</b> within 30 days</td></tr></tbody></table>
<p><b>Bill to</b><br>Customer name<br>Street address<br>City, State ZIP</p>
<table><tbody><tr><th>Description</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr><tr><td>Service or product</td><td>2</td><td>$150.00</td><td>$300.00</td></tr><tr><td>Second item</td><td>1</td><td>$75.00</td><td>$75.00</td></tr><tr><td></td><td></td><td><b>Subtotal</b></td><td>$375.00</td></tr><tr><td></td><td></td><td><b>Tax (6%)</b></td><td>$22.50</td></tr><tr><td></td><td></td><td><b>Total due</b></td><td><b>$397.50</b></td></tr></tbody></table>
<p>Thank you for your business! Please make payment within 30 days.</p>
<p style="color:#555">Tip: for automatic totals, use the Invoice template in Tessera Sheets.</p>`) }
];

/* ================= Sheets ================= */
const C = (c, r) => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = (c - m - 1) / 26; } return s + (r + 1); };
/* rows: 2-D array; each item: string|number|null or {v, s}. at: top-left [col,row]. */
function grid(sh, rows, at = [0, 0], style) {
  rows.forEach((row, i) => row.forEach((x, j) => { if (x == null || x === '') return; const cell = typeof x === 'object' ? { ...x } : { v: x }; cell.v = cell.v == null ? undefined : String(cell.v); if (cell.v === undefined) delete cell.v; if (style) cell.s = { ...style, ...(cell.s || {}) }; sh.cells[C(at[0] + j, at[1] + i)] = cell; }));
}
const fmtRange = (sh, c1, r1, c2, r2, st) => { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const k = C(c, r); const x = sh.cells[k] || (sh.cells[k] = {}); x.s = { ...(x.s || {}), ...st }; } };
const newSheet = (name, colW = {}) => ({ name, cells: {}, colW, rows: 100, cols: 26, charts: [] });
const H = { b: true, bg: '#1f6f4a', fg: '#ffffff' }, TITLE = { b: true, fs: 22, fg: '#138a5b' };

const sheets = [
  { id: 'budget', name: 'Monthly budget', desc: 'Income, expenses, what’s left', data: () => {
    const s = newSheet('Budget', { 0: 200, 1: 110, 2: 110, 3: 110 });
    grid(s, [[{ v: 'Monthly Budget', s: TITLE }], [{ v: 'Month', s: { fg: '#5d6470' } }, new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' })]]);
    grid(s, [['Income', 'Amount'], ['Salary (after tax)', 4200], ['Side income', 350], ['Other', 0], [{ v: 'Total income', s: { b: true } }, { v: '=SUM(B5:B7)', s: { b: true } }]], [0, 3]);
    fmtRange(s, 0, 3, 1, 3, H); fmtRange(s, 1, 4, 1, 7, { nf: 'cur' });
    const ex = [['Rent / mortgage', 1400, 1400], ['Utilities', 220, 238], ['Groceries', 600, 642], ['Transportation', 300, 276], ['Phone & internet', 120, 120], ['Insurance', 180, 180], ['Health', 100, 45], ['Dining out', 200, 255], ['Entertainment', 120, 98], ['Savings', 500, 500], ['Debt payments', 250, 250], ['Miscellaneous', 150, 132]];
    grid(s, [['Expenses', 'Budget', 'Actual', 'Difference'], ...ex.map((r, i) => [...r, `=B${11 + i}-C${11 + i}`])], [0, 9]);
    grid(s, [[{ v: 'Total expenses', s: { b: true } }, { v: '=SUM(B11:B22)', s: { b: true } }, { v: '=SUM(C11:C22)', s: { b: true } }, { v: '=SUM(D11:D22)', s: { b: true } }]], [0, 22]);
    fmtRange(s, 0, 9, 3, 9, H); fmtRange(s, 1, 10, 3, 22, { nf: 'cur' }); fmtRange(s, 0, 22, 3, 22, { bt: 1, bb: 3 });
    grid(s, [[{ v: 'Left over this month', s: { b: true, fs: 15 } }, { v: '=B8-C23', s: { b: true, fs: 15, nf: 'cur', bg: '#e7f4ec' } }]], [0, 24]);
    s.cf = [{ rng: 'D11:D22', type: 'lt', v1: '0', bg: '#ffc7ce', fg: '#9c0006' }, { rng: 'C11:C22', type: 'bars', bg: '#8fb3e8' }];
    s.charts = [{ type: 'column', rng: 'A10:C22', title: 'Budget vs actual', x: 600, y: 60, w: 540, h: 320 }];
    return { sheets: [s], active: 0 };
  } },

  { id: 'invoice', name: 'Invoice', desc: 'Totals and tax add up for you', data: () => {
    const s = newSheet('Invoice', { 0: 300, 1: 70, 2: 120, 3: 130 });
    grid(s, [[{ v: 'INVOICE', s: { b: true, fs: 28, fg: '#138a5b' } }], [], ['Your Company', null, { v: 'Invoice #', s: { b: true, al: 'r' } }, '1001'], ['123 Main Street', null, { v: 'Date', s: { b: true, al: 'r' } }, { v: '=TODAY()', s: { nf: 'date' } }], ['City, State ZIP', null, { v: 'Due date', s: { b: true, al: 'r' } }, { v: '=D4+30', s: { nf: 'date' } }], ['you@example.com · (555) 555-0100'], [], [{ v: 'Bill to', s: { b: true } }], ['Customer name'], ['Street address'], ['City, State ZIP']]);
    grid(s, [['Description', 'Qty', 'Unit price', 'Amount']], [0, 12]); fmtRange(s, 0, 12, 3, 12, H);
    const items = [['Consulting — discovery workshop', 4, 125], ['Design work (hours)', 10, 95], ['Hosting, 12 months', 1, 180]];
    for (let i = 0; i < 9; i++) { const r = 13 + i, it = items[i] || ['', '', '']; grid(s, [[it[0] || null, it[1] || null, it[2] || null, `=IF(B${r + 1}="","",B${r + 1}*C${r + 1})`]], [0, r]); }
    fmtRange(s, 2, 13, 3, 21, { nf: 'cur' }); fmtRange(s, 0, 21, 3, 21, { bb: 1 });
    grid(s, [[null, null, { v: 'Subtotal', s: { al: 'r' } }, { v: '=SUM(D14:D22)', s: { nf: 'cur' } }], [null, null, { v: 'Tax rate', s: { al: 'r' } }, { v: '0.06', s: { nf: 'pct' } }], [null, null, { v: 'Tax', s: { al: 'r' } }, { v: '=ROUND(D24*D25,2)', s: { nf: 'cur' } }], [null, null, { v: 'Total due', s: { al: 'r', b: true, fs: 16 } }, { v: '=D24+D26', s: { nf: 'cur', b: true, fs: 16, bg: '#e7f4ec', bt: 1, bb: 3 } }]], [0, 23]);
    grid(s, [['Thank you for your business! Payment is due within 30 days.']], [0, 28]);
    return { sheets: [s], active: 0 };
  } },

  { id: 'tracker', name: 'Project tracker', desc: 'Tasks, owners, status, due dates', data: () => {
    const s = newSheet('Tasks', { 0: 230, 1: 90, 2: 110, 3: 80, 4: 95, 5: 95, 6: 80, 7: 80, 9: 110, 10: 70 });
    grid(s, [[{ v: 'Project Tracker', s: TITLE }], [{ v: 'Project', s: { fg: '#5d6470' } }, 'Website refresh']]);
    grid(s, [['Task', 'Owner', 'Status', 'Priority', 'Start', 'Due', '% done', 'Days left']], [0, 3]); fmtRange(s, 0, 3, 7, 3, H);
    const t = [['Kickoff meeting', 'Alex', 'Done', 'High', -10, -9, 1], ['Gather requirements', 'Sam', 'Done', 'High', -9, -4, 1], ['Wireframes', 'Jordan', 'In progress', 'High', -4, 3, .6], ['Content audit', 'Priya', 'In progress', 'Medium', -3, 5, .3], ['Visual design', 'Jordan', 'Not started', 'Medium', 3, 12, 0], ['Build pages', 'Lee', 'Not started', 'High', 10, 24, 0], ['Accessibility review', 'Sam', 'Not started', 'Medium', 22, 26, 0], ['Launch', 'Alex', 'Blocked', 'High', 27, 28, 0]];
    t.forEach((x, i) => { const r = 4 + i; grid(s, [[x[0], x[1], x[2], x[3], { v: iso(x[4]), s: { nf: 'date' } }, { v: iso(x[5]), s: { nf: 'date' } }, { v: String(x[6]), s: { nf: 'pct', dp: 0 } }, `=IF(C${r + 1}="Done","",F${r + 1}-TODAY())`]], [0, r]); });
    for (let r = 4; r < 24; r++) { const a = C(2, r), b = C(3, r); s.cells[a] = { ...(s.cells[a] || {}), s: { ...((s.cells[a] || {}).s || {}), list: ['Not started', 'In progress', 'Blocked', 'Done'] } }; s.cells[b] = { ...(s.cells[b] || {}), s: { ...((s.cells[b] || {}).s || {}), list: ['High', 'Medium', 'Low'] } }; }
    grid(s, [[{ v: 'Summary', s: H }, { v: '', s: H }], ['Tasks', '=COUNTA(A5:A24)'], ['Done', '=COUNTIF(C5:C24,"Done")'], ['In progress', '=COUNTIF(C5:C24,"In progress")'], ['Blocked', '=COUNTIF(C5:C24,"Blocked")'], [{ v: 'Overall', s: { b: true } }, { v: '=AVERAGE(G5:G24)', s: { nf: 'pct', dp: 0, b: true } }]], [9, 3]);
    s.cf = [{ rng: 'C5:C24', type: 'eq', v1: 'Done', bg: '#c6efce', fg: '#006100' }, { rng: 'C5:C24', type: 'eq', v1: 'In progress', bg: '#ffeb9c', fg: '#9c5700' }, { rng: 'C5:C24', type: 'eq', v1: 'Blocked', bg: '#ffc7ce', fg: '#9c0006' }, { rng: 'G5:G24', type: 'bars', bg: '#8fb3e8' }, { rng: 'H5:H24', type: 'lt', v1: '0', bg: '#ffc7ce', fg: '#9c0006' }];
    s.filter = { r: 3, c1: 0, c2: 7, r2: 11, crit: {} }; s.freeze = { r: 4, c: 1 };
    return { sheets: [s], active: 0 };
  } },

  { id: 'loan', name: 'Loan calculator', desc: 'Payment plus a full schedule', data: () => {
    const s = newSheet('Loan', { 0: 190, 1: 120, 2: 110, 3: 110, 4: 130 });
    grid(s, [[{ v: 'Loan Calculator', s: TITLE }], [{ v: 'Change the green cells — everything else updates.', s: { fg: '#5d6470' } }], ['Loan amount', { v: '25000', s: { nf: 'cur', bg: '#e7f4ec' } }], ['Annual interest rate', { v: '0.069', s: { nf: 'pct', bg: '#e7f4ec' } }], ['Term (years)', { v: '5', s: { bg: '#e7f4ec' } }], ['Payments per year', { v: '12', s: { bg: '#e7f4ec' } }], [], [{ v: 'Payment', s: { b: true, fs: 16 } }, { v: '=ROUND(PMT(B4/B6,B5*B6,-B3),2)', s: { nf: 'cur', b: true, fs: 16 } }], ['Number of payments', '=B5*B6'], ['Total paid', { v: '=B8*B9', s: { nf: 'cur' } }], ['Total interest', { v: '=B10-B3', s: { nf: 'cur' } }]]);
    grid(s, [['Payment #', 'Payment', 'Principal', 'Interest', 'Balance']], [0, 12]); fmtRange(s, 0, 12, 4, 12, H);
    grid(s, [['1', '=$B$8', '=B14-D14', '=ROUND($B$3*$B$4/$B$6,2)', '=ROUND($B$3-C14,2)']], [0, 13]);
    for (let r = 14; r < 13 + 120; r++) { const R = r + 1, P = r; grid(s, [[`=IF(A${P}="","",IF(A${P}+1>$B$9,"",A${P}+1))`, `=IF(A${R}="","",IF(A${R}=$B$9,E${P}+D${R},$B$8))`, `=IF(A${R}="","",B${R}-D${R})`, `=IF(A${R}="","",ROUND(E${P}*$B$4/$B$6,2))`, `=IF(A${R}="","",ROUND(E${P}-C${R},2))`]], [0, r]); }
    fmtRange(s, 1, 13, 4, 132, { nf: 'cur' }); s.rows = 150; s.freeze = { r: 13, c: 0 };
    return { sheets: [s], active: 0 };
  } },

  { id: 'grades', name: 'Grade book', desc: 'Scores, averages, letter grades', data: () => {
    const s = newSheet('Grades', { 0: 170 });
    grid(s, [[{ v: 'Grade Book', s: TITLE }], [{ v: 'Class', s: { fg: '#5d6470' } }, 'Biology — Period 3']]);
    grid(s, [['Student', 'Quiz 1', 'Quiz 2', 'Midterm', 'Project', 'Final', 'Average', 'Grade']], [0, 3]); fmtRange(s, 0, 3, 7, 3, H);
    const st = [['Avery Brooks', 92, 88, 85, 95, 90], ['Bailey Chen', 78, 82, 74, 88, 80], ['Cameron Diaz', 65, 70, 58, 72, 61], ['Devon Ellis', 98, 95, 97, 100, 96], ['Emerson Fox', 85, 79, 88, 84, 86], ['Finley Garcia', 55, 62, 49, 70, 58], ['Harper Hill', 88, 91, 84, 90, 89], ['Jordan Iyer', 73, 68, 77, 80, 75], ['Kai Jensen', 81, 85, 79, 92, 83], ['Logan Kim', 94, 90, 92, 89, 95]];
    st.forEach((x, i) => { const r = 4 + i, R = r + 1; grid(s, [[...x, { v: `=ROUND(AVERAGE(B${R}:F${R}),1)`, s: { b: true } }, { v: `=IFS(G${R}>=90,"A",G${R}>=80,"B",G${R}>=70,"C",G${R}>=60,"D",TRUE,"F")`, s: { b: true, al: 'c' } }]], [0, r]); });
    grid(s, [[{ v: 'Class average', s: { b: true } }, ...'BCDEFG'.split('').map(c => ({ v: `=ROUND(AVERAGE(${c}5:${c}14),1)`, s: { b: true } }))]], [0, 15]); fmtRange(s, 0, 15, 7, 15, { bt: 1, bg: '#eef1f4' });
    s.cf = [{ rng: 'G5:G14', type: 'scale' }, { rng: 'H5:H14', type: 'eq', v1: 'F', bg: '#ffc7ce', fg: '#9c0006' }, { rng: 'H5:H14', type: 'eq', v1: 'A', bg: '#c6efce', fg: '#006100' }];
    s.filter = { r: 3, c1: 0, c2: 7, r2: 13, crit: {} };
    return { sheets: [s], active: 0 };
  } },

  { id: 'timesheet', name: 'Timesheet', desc: 'Hours, overtime and pay', data: () => {
    const s = newSheet('Timesheet', { 0: 150, 1: 110, 2: 95, 3: 95, 4: 95, 5: 90 });
    const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const monIso = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;
    grid(s, [[{ v: 'Weekly Timesheet', s: TITLE }], [{ v: 'Employee', s: { fg: '#5d6470' } }, 'Your name', null, { v: 'Week of', s: { fg: '#5d6470', al: 'r' } }, { v: monIso, s: { nf: 'date', bg: '#e7f4ec' } }]]);
    grid(s, [['Day', 'Date', 'Start', 'End', 'Break (min)', 'Hours']], [0, 3]); fmtRange(s, 0, 3, 5, 3, H);
    ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].forEach((d, i) => { const r = 4 + i, R = r + 1, work = i < 5; grid(s, [[d, { v: `=$E$2+${i}`, s: { nf: 'date' } }, work ? { v: '8:30', s: { nf: 'time' } } : { s: { nf: 'time' } }, work ? { v: i === 4 ? '15:00' : '17:00', s: { nf: 'time' } } : { s: { nf: 'time' } }, work ? '30' : null, { v: `=IF(OR(C${R}="",D${R}=""),"",ROUND((D${R}-C${R})*24-E${R}/60,2))`, s: { nf: 'num' } }]], [0, r]); });
    grid(s, [[{ v: 'Total hours', s: { b: true } }, null, null, null, null, { v: '=SUM(F5:F11)', s: { b: true, nf: 'num' } }]], [0, 11]); fmtRange(s, 0, 11, 5, 11, { bt: 1, bg: '#eef1f4' });
    grid(s, [['Hourly rate', { v: '22.50', s: { nf: 'cur', bg: '#e7f4ec' } }], ['Regular pay (first 40 h)', { v: '=MIN(F12,40)*B14', s: { nf: 'cur' } }], ['Overtime pay (1.5×)', { v: '=MAX(F12-40,0)*B14*1.5', s: { nf: 'cur' } }], [{ v: 'Total pay', s: { b: true, fs: 15 } }, { v: '=B15+B16', s: { nf: 'cur', b: true, fs: 15 } }]], [0, 13]);
    return { sheets: [s], active: 0 };
  } },

  { id: 'inventory', name: 'Inventory', desc: 'Stock levels and reorder alerts', data: () => {
    const s = newSheet('Inventory', { 0: 80, 1: 200, 2: 110, 3: 80, 4: 90, 5: 95, 6: 110, 7: 90 });
    grid(s, [[{ v: 'Inventory', s: TITLE }]]);
    grid(s, [['SKU', 'Item', 'Category', 'In stock', 'Reorder at', 'Unit cost', 'Stock value', 'Status']], [0, 2]); fmtRange(s, 0, 2, 7, 2, H);
    const it = [['A-100', 'Printer paper (ream)', 'Office', 42, 20, 6.5], ['A-101', 'Toner cartridge', 'Office', 3, 5, 89], ['B-200', 'Safety glasses', 'Safety', 25, 10, 4.25], ['B-201', 'Work gloves (pair)', 'Safety', 8, 12, 7.9], ['C-300', 'AA batteries (24)', 'Supplies', 14, 6, 15.99], ['C-301', 'Zip ties (100)', 'Supplies', 40, 10, 5.49], ['C-302', 'Electrical tape', 'Supplies', 5, 8, 3.25], ['D-400', 'Label maker tape', 'Office', 9, 4, 12.75], ['D-401', 'Cleaning wipes', 'Cleaning', 2, 6, 6.99], ['D-402', 'Hand soap (gal)', 'Cleaning', 7, 3, 14.5]];
    it.forEach((x, i) => { const r = 3 + i, R = r + 1; grid(s, [[...x.slice(0, 5), { v: String(x[5]), s: { nf: 'cur' } }, { v: `=D${R}*F${R}`, s: { nf: 'cur' } }, { v: `=IF(D${R}<=E${R},"Reorder","OK")`, s: { al: 'c', b: true } }]], [0, r]); });
    grid(s, [[{ v: 'Total stock value', s: { b: true } }, null, null, null, null, null, { v: '=SUM(G4:G13)', s: { nf: 'cur', b: true } }], [{ v: 'Items to reorder', s: { b: true } }, null, null, null, null, null, { v: '=COUNTIF(H4:H13,"Reorder")', s: { b: true } }]], [0, 14]);
    s.cf = [{ rng: 'H4:H13', type: 'eq', v1: 'Reorder', bg: '#ffc7ce', fg: '#9c0006' }, { rng: 'H4:H13', type: 'eq', v1: 'OK', bg: '#c6efce', fg: '#006100' }];
    s.filter = { r: 2, c1: 0, c2: 7, r2: 12, crit: {} }; s.freeze = { r: 3, c: 0 };
    return { sheets: [s], active: 0 };
  } }
];

/* ================= Slides ================= */
let n = 0; const id = () => 'e' + (++n).toString(36) + Math.random().toString(36).slice(2, 6);
const tx = (x, y, w, h, html, o = {}) => ({ id: id(), type: 'text', x, y, w, h, size: 24, align: 'left', html, ...o });
const ttl = (x, y, w, h, text, o = {}) => tx(x, y, w, h, `<p>${text}</p>`, { size: 40, bold: true, font: 'title', ph: 'title', ...o });
const shp = (shape, x, y, w, h, o = {}) => ({ id: id(), type: 'shape', shape, x, y, w, h, fill: 'accent', stroke: 'none', html: '', size: 22, ...o });
const sl = (els, o = {}) => ({ id: id(), layout: 'blank', bg: '', notes: '', els, ...o });
const bullets = items => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;

const slides = [
  { id: 'pitch', name: 'Pitch deck', desc: 'Problem, solution, market, ask', data: () => ({ theme: 'harbor', trans: 'fade', footer: { num: true, text: 'Company name', skipTitle: true }, slides: [
    sl([shp('rect', 60, 300, 140, 8), ttl(60, 160, 840, 120, 'Company Name', { size: 60 }), tx(60, 330, 840, 60, '<p>One sentence that says what you do and for whom</p>', { size: 26 })], { layout: 'title', notes: 'Introduce yourself and the company in one breath.' }),
    sl([ttl(60, 40, 840, 80, 'The problem'), tx(60, 140, 520, 340, bullets(['Who is struggling today', 'What it costs them (time, money, risk)', 'Why current options fall short']), { size: 28 }), shp('round', 620, 150, 280, 280, { html: '<p><b>3 in 5</b></p><p>customers say …</p>', size: 30 })], { notes: 'Tell a short story about one real customer.' }),
    sl([ttl(60, 40, 840, 80, 'Our solution'), tx(60, 140, 840, 330, bullets(['What the product does, in plain words', 'The one thing it does better than anyone', 'How a customer gets started in minutes']), { size: 28, anim: 'fade' })]),
    sl([ttl(60, 40, 840, 80, 'Market'), { id: id(), type: 'chart', kind: 'column', title: 'Addressable market ($M)', labels: ['2025', '2026', '2027', '2028'], series: [{ name: 'Market size', values: [120, 160, 215, 290] }], legend: false, x: 60, y: 130, w: 560, h: 370 }, tx(650, 160, 260, 300, bullets(['Growing 30% a year', 'Customers already spend on workarounds', 'No clear leader yet']), { size: 22 })]),
    sl([ttl(60, 40, 840, 80, 'Traction'), shp('round', 60, 150, 260, 150, { html: '<p><b>1,200</b></p><p>active users</p>', size: 28 }), shp('round', 350, 150, 260, 150, { html: '<p><b>$48k</b></p><p>monthly revenue</p>', size: 28 }), shp('round', 640, 150, 260, 150, { html: '<p><b>18%</b></p><p>month-over-month growth</p>', size: 28 }), tx(60, 340, 840, 120, '<p>Add a quote from a happy customer here.</p>', { size: 24, italic: true })]),
    sl([ttl(60, 40, 840, 80, 'The ask'), tx(60, 150, 840, 300, bullets(['Raising $X to reach the next milestone', 'Use of funds: product 50% · sales 30% · operations 20%', 'Contact: you@example.com']), { size: 30 })], { notes: 'Pause after stating the ask.' })
  ] }) },

  { id: 'status', name: 'Project update', desc: 'Status, progress, risks', data: () => ({ theme: 'slate', trans: 'slide', footer: { num: true, date: true, skipTitle: true }, slides: [
    sl([ttl(60, 170, 840, 110, 'Project Update', { size: 56, align: 'center' }), tx(120, 300, 720, 60, `<p>Team name · ${today()}</p>`, { size: 24, align: 'center' })], { layout: 'title' }),
    sl([ttl(60, 36, 840, 80, 'Status at a glance'), shp('round', 60, 140, 260, 120, { fill: '#138a5b', html: '<p><b>On track</b></p><p>Schedule</p>', size: 24 }), shp('round', 350, 140, 260, 120, { fill: '#c98a0b', html: '<p><b>Watch</b></p><p>Budget</p>', size: 24 }), shp('round', 640, 140, 260, 120, { fill: '#138a5b', html: '<p><b>On track</b></p><p>Scope</p>', size: 24 }), tx(60, 290, 840, 200, bullets(['Finished: requirements and first designs', 'This week: build the first two pages', 'Decision needed: hosting provider']), { size: 24 })]),
    sl([ttl(60, 36, 840, 80, 'Progress by workstream'), { id: id(), type: 'chart', kind: 'bar', title: '', labels: ['Design', 'Build', 'Content', 'Testing'], series: [{ name: '% complete', values: [80, 45, 60, 10] }], legend: false, x: 60, y: 130, w: 840, h: 360 }]),
    sl([ttl(60, 36, 840, 80, 'Risks & next steps'), tx(60, 140, 410, 350, '<p><b>Risks</b></p>' + bullets(['Vendor quote is late', 'Two people out in March']), { size: 22 }), tx(500, 140, 410, 350, '<p><b>Next steps</b></p>' + bullets(['Confirm vendor by Friday', 'Plan coverage for March', 'Demo on the 15th']), { size: 22, anim: 'fly' })])
  ] }) },

  { id: 'lesson', name: 'Lesson', desc: 'Objectives, ideas, check-in', data: () => ({ theme: 'meadow', trans: 'fade', slides: [
    sl([shp('ellipse', 380, 60, 200, 200, { html: '<p><b>Unit 4</b></p>', size: 30 }), ttl(60, 290, 840, 100, 'The Water Cycle', { size: 54, align: 'center' }), tx(120, 400, 720, 50, '<p>Science · Grade 6</p>', { size: 22, align: 'center' })], { layout: 'title' }),
    sl([ttl(60, 40, 840, 80, 'Today we will…'), tx(60, 140, 840, 340, bullets(['Name the four stages of the water cycle', 'Explain what powers the cycle', 'Draw and label our own diagram']), { size: 30 })]),
    sl([ttl(60, 30, 840, 70, 'The four stages'), shp('round', 40, 150, 200, 120, { html: '<p><b>Evaporation</b></p>', size: 22, anim: 'zoom' }), shp('arrow', 245, 185, 40, 50), shp('round', 290, 150, 200, 120, { html: '<p><b>Condensation</b></p>', size: 22, anim: 'zoom' }), shp('arrow', 495, 185, 40, 50), shp('round', 540, 150, 180, 120, { html: '<p><b>Precipitation</b></p>', size: 21, anim: 'zoom' }), shp('arrow', 725, 185, 40, 50), shp('round', 770, 150, 160, 120, { html: '<p><b>Collection</b></p>', size: 21, anim: 'zoom' }), tx(60, 320, 840, 160, '<p>Click to reveal each stage. Ask: <i>where does the energy come from?</i></p>', { size: 24 })], { notes: 'Each stage appears on click.' }),
    sl([ttl(60, 40, 840, 80, 'Check your understanding'), tx(60, 140, 840, 340, '<ol><li>What makes water evaporate?</li><li>Why do clouds form higher up?</li><li>Where does rain go after it falls?</li></ol>', { size: 30 })]),
    sl([ttl(60, 170, 840, 100, 'Questions?', { size: 60, align: 'center' }), tx(120, 290, 720, 60, '<p>Homework: label the diagram on page 42</p>', { size: 24, align: 'center' })], { layout: 'title' })
  ] }) },

  { id: 'review', name: 'Quarterly review', desc: 'Results, chart, priorities', data: () => ({ theme: 'ink', trans: 'zoom', footer: { num: true, text: 'Quarterly business review', skipTitle: true }, slides: [
    sl([ttl(60, 180, 840, 110, 'Q4 Business Review', { size: 58 }), tx(60, 300, 840, 60, `<p>Prepared ${today()}</p>`, { size: 24 })], { layout: 'title' }),
    sl([ttl(60, 36, 840, 80, 'Highlights'), shp('round', 60, 140, 260, 150, { html: '<p><b>$1.24M</b></p><p>Revenue · +12%</p>', size: 26 }), shp('round', 350, 140, 260, 150, { html: '<p><b>94%</b></p><p>Customer retention</p>', size: 26 }), shp('round', 640, 140, 260, 150, { html: '<p><b>38</b></p><p>New customers</p>', size: 26 }), tx(60, 320, 840, 160, bullets(['Best quarter for new customers this year', 'Support response time down to 2 hours']), { size: 24 })]),
    sl([ttl(60, 36, 840, 80, 'Revenue by quarter'), { id: id(), type: 'chart', kind: 'line', title: '', labels: ['Q1', 'Q2', 'Q3', 'Q4'], series: [{ name: 'This year', values: [980, 1050, 1110, 1240] }, { name: 'Last year', values: [860, 900, 940, 1105] }], x: 60, y: 130, w: 840, h: 370 }]),
    sl([ttl(60, 36, 840, 80, 'Revenue mix'), { id: id(), type: 'chart', kind: 'doughnut', title: '', labels: ['Services', 'Subscriptions', 'Hardware', 'Other'], series: [{ name: 'Share', values: [45, 30, 18, 7] }], x: 60, y: 120, w: 500, h: 390 }, tx(600, 160, 320, 300, bullets(['Subscriptions grew fastest', 'Hardware margin is thin']), { size: 24 })]),
    sl([ttl(60, 36, 840, 80, 'Priorities for next quarter'), tx(60, 140, 840, 340, '<ol><li>Launch the self-service portal</li><li>Hire two support specialists</li><li>Renew the three largest contracts</li></ol>', { size: 30, anim: 'fade' })])
  ] }) }
];

T.templates = { docs, sheets, slides };
})();

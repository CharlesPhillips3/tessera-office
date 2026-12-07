/* Tessera Sheets — spreadsheet with formula engine, charts, xlsx/csv */
(() => {
const I = T.icons;
const colName = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; };
const colIdx = s => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
const key = (c, r) => colName(c) + (r + 1);
const parseKey = k => { const m = /^([A-Z]+)(\d+)$/.exec(k); return m ? [colIdx(m[1]), +m[2] - 1] : null; };
const EPOCH = Date.UTC(1899, 11, 30);
const toSerial = (y, m, d) => (Date.UTC(y, m, d) - EPOCH) / 864e5;
const fromSerial = n => new Date(EPOCH + Math.round(n * 864e5));
class E { constructor(c) { this.c = c; } toString() { return this.c; } }
const isE = v => v instanceof E;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function fmtDateText(v, fm) {
  const d = fromSerial(Math.floor(v)), secs = Math.round((v - Math.floor(v)) * 86400);
  const H = Math.floor(secs / 3600), Mi = Math.floor(secs / 60) % 60, S = secs % 60, ampm = /am\/pm/i.test(fm);
  const toks = fm.match(/yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|am\/pm|"[^"]*"|./gi) || [];
  let prevH = false;
  return toks.map(t => { const l = t.toLowerCase();
    if (l === 'yyyy') return d.getUTCFullYear(); if (l === 'yy') return String(d.getUTCFullYear()).slice(-2);
    if (l === 'mmmm') return MONTHS[d.getUTCMonth()]; if (l === 'mmm') return MONTHS[d.getUTCMonth()].slice(0, 3);
    if (l === 'mm' || l === 'm') { const mins = prevH; prevH = false; const n = mins ? Mi : d.getUTCMonth() + 1; return l === 'mm' ? String(n).padStart(2, '0') : n; }
    if (l === 'dddd') return DAYS[d.getUTCDay()]; if (l === 'ddd') return DAYS[d.getUTCDay()].slice(0, 3); if (l === 'dd') return String(d.getUTCDate()).padStart(2, '0'); if (l === 'd') return d.getUTCDate();
    if (l === 'hh' || l === 'h') { prevH = true; const h = ampm ? (H % 12 || 12) : H; return l === 'hh' ? String(h).padStart(2, '0') : h; }
    if (l === 'ss' || l === 's') return l === 'ss' ? String(S).padStart(2, '0') : S;
    if (l === 'am/pm') return H < 12 ? 'AM' : 'PM';
    if (t[0] === '"') return t.slice(1, -1); if (t !== ':') prevH = prevH && t === ':'; return t; }).join('');
}
/* ---------------- formula engine ---------------- */
const RE_FN = /^[A-Za-z_][\w.]*(?=\s*\()/, RE_REF = /^(?:('(?:[^']|'')+'|[A-Za-z_][\w.]*)!)?(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![\w(])/;
function tokenize(s) {
  const out = []; let i = 0;
  while (i < s.length) {
    const ch = s[i]; const rest = s.slice(i);
    if (/\s/.test(ch)) { i++; continue; }
    let m;
    if ((m = /^\d+(\.\d*)?([eE][+-]?\d+)?|^\.\d+/.exec(rest))) { out.push({ t: 'num', v: +m[0] }); i += m[0].length; continue; }
    if (ch === '"') { let j = i + 1, v = ''; while (j < s.length) { if (s[j] === '"') { if (s[j + 1] === '"') { v += '"'; j += 2; continue; } break; } v += s[j++]; } out.push({ t: 'str', v }); i = j + 1; continue; }
    if ((m = RE_FN.exec(rest))) { out.push({ t: 'fn', v: m[0].toUpperCase() }); i += m[0].length; continue; }
    if ((m = RE_REF.exec(rest))) { out.push({ t: 'ref', sh: m[1] ? m[1].replace(/^'|'$/g, '').replace(/''/g, "'") : null, c: colIdx(m[3]), r: +m[5] - 1 }); i += m[0].length; continue; }
    if ((m = /^(TRUE|FALSE)\b/i.exec(rest))) { out.push({ t: 'bool', v: m[0].toUpperCase() === 'TRUE' }); i += m[0].length; continue; }
    if ((m = /^(<=|>=|<>|[-+*/^&=<>%(),:;])/.exec(rest))) { out.push({ t: 'op', v: m[0] === ';' ? ',' : m[0] }); i += m[0].length; continue; }
    if ((m = /^[A-Za-z_][\w.]*/.exec(rest))) { out.push({ t: 'name', v: m[0] }); i += m[0].length; continue; }
    throw new E('#ERROR!');
  }
  return out;
}
function parse(src) {
  const tk = tokenize(src); let p = 0;
  const peek = () => tk[p], isOp = v => tk[p] && tk[p].t === 'op' && tk[p].v === v;
  const eat = v => { if (!isOp(v)) throw new E('#ERROR!'); p++; };
  const cmp = () => { let a = cat(); while (tk[p] && tk[p].t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(tk[p].v)) { const o = tk[p++].v; a = ['op', o, a, cat()]; } return a; };
  const cat = () => { let a = add(); while (isOp('&')) { p++; a = ['op', '&', a, add()]; } return a; };
  const add = () => { let a = mul(); while (isOp('+') || isOp('-')) { const o = tk[p++].v; a = ['op', o, a, mul()]; } return a; };
  const mul = () => { let a = pow(); while (isOp('*') || isOp('/')) { const o = tk[p++].v; a = ['op', o, a, pow()]; } return a; };
  const pow = () => { let a = un(); while (isOp('^')) { p++; a = ['op', '^', a, un()]; } return a; };
  const un = () => { if (isOp('-')) { p++; return ['neg', un()]; } if (isOp('+')) { p++; return un(); } return post(); };
  const post = () => { let a = prim(); while (isOp('%')) { p++; a = ['pct', a]; } return a; };
  const prim = () => {
    const t = peek(); if (!t) throw new E('#ERROR!');
    if (t.t === 'num') { p++; return ['n', t.v]; }
    if (t.t === 'str') { p++; return ['s', t.v]; }
    if (t.t === 'bool') { p++; return ['b', t.v]; }
    if (t.t === 'ref') { p++; if (isOp(':') && tk[p + 1] && tk[p + 1].t === 'ref') { p++; const b = tk[p++]; return ['rng', t.sh, Math.min(t.c, b.c), Math.min(t.r, b.r), Math.max(t.c, b.c), Math.max(t.r, b.r)]; } return ['ref', t.sh, t.c, t.r]; }
    if (t.t === 'fn') { p++; eat('('); const args = []; if (!isOp(')')) { args.push(cmp()); while (isOp(',')) { p++; args.push(isOp(',') || isOp(')') ? ['blank'] : cmp()); } } eat(')'); return ['fn', t.v, args]; }
    if (t.t === 'op' && t.v === '(') { p++; const a = cmp(); eat(')'); return a; }
    if (t.t === 'name') { p++; return ['name', t.v]; }
    throw new E('#ERROR!');
  };
  const ast = cmp(); if (p < tk.length) throw new E('#ERROR!'); return ast;
}
const astCache = new Map();
const getAst = f => { if (!astCache.has(f)) { try { astCache.set(f, parse(f)); } catch (e) { astCache.set(f, e instanceof E ? e : new E('#ERROR!')); } } return astCache.get(f); };

function literal(raw) {
  if (raw == null || raw === '') return null;
  const s = String(raw).trim();
  if (/^[-+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?([eE][-+]?\d+)?$/.test(s) && /\d/.test(s)) return +s.replace(/,/g, '');
  let m;
  if ((m = /^([-+]?[\d,]*\.?\d+)%$/.exec(s))) return +m[1].replace(/,/g, '') / 100;
  if ((m = /^(-?)\$([\d,]*\.?\d+)$/.exec(s))) return +(m[1] + m[2].replace(/,/g, ''));
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) return toSerial(+m[1], +m[2] - 1, +m[3]);
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))) return toSerial(+m[3], +m[1] - 1, +m[2]);
  if ((m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i.exec(s)) && +m[2] < 60) { let h = +m[1]; const ap = (m[4] || '').toLowerCase()[0]; if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0; if (h < 24) return (h * 3600 + +m[2] * 60 + +(m[3] || 0)) / 86400; }
  if (/^true$/i.test(s)) return true; if (/^false$/i.test(s)) return false;
  return String(raw);
}
const looksDate = s => /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})$/.test(String(s).trim());
const looksTime = s => /^\d{1,2}:\d{2}(:\d{2})?\s*([ap]\.?m\.?)?$/i.test(String(s).trim());

function Engine(book) {
  const cache = new Map(), busy = new Set();
  const sheetIdx = (name, home) => { if (name == null) return home; const i = book.sheets.findIndex(s => s.name.toLowerCase() === name.toLowerCase()); return i; };
  const value = (si, c, r) => {
    const sh = book.sheets[si]; if (!sh) return new E('#REF!');
    const k = key(c, r), ck = si + ':' + k;
    if (cache.has(ck)) return cache.get(ck);
    const cell = sh.cells[k]; let v;
    if (!cell || cell.v == null || cell.v === '') v = null;
    else if (typeof cell.v === 'string' && cell.v[0] === '=' && cell.v.length > 1) {
      if (busy.has(ck)) return new E('#CIRC!');
      busy.add(ck);
      const ast = getAst(cell.v.slice(1));
      try { v = isE(ast) ? ast : ev(ast, si); if (v && v.rng) v = v.v[0]?.[0] ?? null; if (v === undefined) v = null; if (typeof v === 'number' && !isFinite(v)) v = new E('#NUM!'); }
      catch (e) { v = e instanceof E ? e : new E('#ERROR!'); }
      busy.delete(ck);
    } else v = literal(cell.v);
    cache.set(ck, v); return v;
  };
  const rangeVals = (si, c1, r1, c2, r2) => { const out = []; for (let r = r1; r <= r2; r++) { const row = []; for (let c = c1; c <= c2; c++) row.push(value(si, c, r)); out.push(row); } return out; };
  const num = v => { if (v && v.rng) v = v.v[0][0]; if (isE(v)) throw v; if (v == null || v === '') return 0; if (typeof v === 'boolean') return +v; if (typeof v === 'number') return v; const n = literal(v); if (typeof n === 'number') return n; throw new E('#VALUE!'); };
  const str = v => { if (v && v.rng) v = v.v[0][0]; if (isE(v)) throw v; if (v == null) return ''; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; if (typeof v === 'number') return fmtGeneral(v); return String(v); };
  const bool = v => { if (v && v.rng) v = v.v[0][0]; if (isE(v)) throw v; if (typeof v === 'string') { if (/^true$/i.test(v)) return true; if (/^false$/i.test(v)) return false; throw new E('#VALUE!'); } return !!v; };
  const flat = args => { const out = []; args.forEach(a => { if (a && a.rng) a.v.forEach(r => r.forEach(x => out.push({ v: x, fromRange: true }))); else out.push({ v: a, fromRange: false }); }); return out; };
  const nums = args => flat(args).filter(x => { if (isE(x.v)) throw x.v; return x.fromRange ? typeof x.v === 'number' : x.v != null; }).map(x => x.fromRange ? x.v : num(x.v));
  const crit = c => {
    let s = typeof c === 'number' ? '=' + c : String(c ?? ''); let m = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(s); const op = m[1] || '=', rhs = m[2];
    const rn = literal(rhs);
    const re = typeof rn === 'string' && /[*?]/.test(rhs) ? new RegExp('^' + rhs.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i') : null;
    return v => {
      if (re) return op === '<>' ? !re.test(str(v)) : re.test(str(v ?? ''));
      if (typeof rn === 'number') { if (typeof v !== 'number') return op === '<>'; return { '=': v === rn, '<>': v !== rn, '<': v < rn, '>': v > rn, '<=': v <= rn, '>=': v >= rn }[op]; }
      const a = String(v ?? '').toLowerCase(), b = String(rn ?? '').toLowerCase();
      return { '=': a === b, '<>': a !== b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[op];
    };
  };
  const cells = a => a && a.rng ? a.v.flat() : [a];
  const ifsVals = (s, p) => { const S = cells(s); let ok = S.map(() => true); for (let i = 0; i < p.length; i += 2) { const R = cells(p[i]), f = crit(p[i + 1]); ok = ok.map((o, j) => o && f(R[j])); } return S.filter((x, j) => ok[j] && typeof x === 'number'); };
  const lookupEq = (a, b) => typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b;
  const F = {
    SUM: a => nums(a).reduce((x, y) => x + y, 0),
    AVERAGE: a => { const n = nums(a); if (!n.length) throw new E('#DIV/0!'); return n.reduce((x, y) => x + y, 0) / n.length; },
    MIN: a => { const n = nums(a); return n.length ? Math.min(...n) : 0; }, MAX: a => { const n = nums(a); return n.length ? Math.max(...n) : 0; },
    COUNT: a => flat(a).filter(x => typeof x.v === 'number' || (!x.fromRange && typeof literal(x.v) === 'number')).length,
    COUNTA: a => flat(a).filter(x => x.v != null && x.v !== '').length,
    COUNTBLANK: a => flat(a).filter(x => x.v == null || x.v === '').length,
    PRODUCT: a => nums(a).reduce((x, y) => x * y, 1),
    MEDIAN: a => { const n = nums(a).sort((x, y) => x - y); if (!n.length) throw new E('#NUM!'); const h = n.length >> 1; return n.length % 2 ? n[h] : (n[h - 1] + n[h]) / 2; },
    STDEV: a => { const n = nums(a); if (n.length < 2) throw new E('#DIV/0!'); const m = n.reduce((x, y) => x + y) / n.length; return Math.sqrt(n.reduce((s, x) => s + (x - m) ** 2, 0) / (n.length - 1)); },
    ROUND: ([x, d]) => { const k = 10 ** num(d ?? 0); return Math.round(num(x) * k + (num(x) >= 0 ? 1e-9 : -1e-9)) / k; },
    ROUNDUP: ([x, d]) => { const k = 10 ** num(d ?? 0), v = num(x); return (v < 0 ? -Math.ceil(-v * k - 1e-9) : Math.ceil(v * k - 1e-9)) / k; },
    ROUNDDOWN: ([x, d]) => { const k = 10 ** num(d ?? 0); return Math.trunc(num(x) * k + 1e-9) / k; },
    INT: ([x]) => Math.floor(num(x)), ABS: ([x]) => Math.abs(num(x)), SIGN: ([x]) => Math.sign(num(x)),
    SQRT: ([x]) => { const v = num(x); if (v < 0) throw new E('#NUM!'); return Math.sqrt(v); },
    POWER: ([x, y]) => num(x) ** num(y), EXP: ([x]) => Math.exp(num(x)), LN: ([x]) => Math.log(num(x)), LOG10: ([x]) => Math.log10(num(x)), LOG: ([x, b]) => Math.log(num(x)) / Math.log(b == null ? 10 : num(b)),
    MOD: ([x, y]) => { const d = num(y); if (!d) throw new E('#DIV/0!'); const v = num(x); return v - d * Math.floor(v / d); },
    CEILING: ([x, s]) => { const k = s == null ? 1 : num(s); return Math.ceil(num(x) / k) * k; }, FLOOR: ([x, s]) => { const k = s == null ? 1 : num(s); return Math.floor(num(x) / k) * k; },
    PI: () => Math.PI, RAND: () => Math.random(), RANDBETWEEN: ([a, b]) => Math.floor(num(a) + Math.random() * (num(b) - num(a) + 1)),
    AND: a => flat(a).filter(x => x.v != null).every(x => bool(x.v)), OR: a => flat(a).filter(x => x.v != null).some(x => bool(x.v)), NOT: ([x]) => !bool(x), XOR: a => flat(a).filter(x => bool(x.v)).length % 2 === 1,
    CONCAT: a => flat(a).map(x => str(x.v)).join(''), CONCATENATE: a => flat(a).map(x => str(x.v)).join(''),
    TEXTJOIN: ([d, skip, ...a]) => flat(a).filter(x => !(bool(skip) && (x.v == null || x.v === ''))).map(x => str(x.v)).join(str(d)),
    LEN: ([x]) => str(x).length, UPPER: ([x]) => str(x).toUpperCase(), LOWER: ([x]) => str(x).toLowerCase(), TRIM: ([x]) => str(x).trim().replace(/\s+/g, ' '),
    PROPER: ([x]) => str(x).toLowerCase().replace(/\b\w/g, c => c.toUpperCase()),
    LEFT: ([x, n]) => str(x).slice(0, n == null ? 1 : num(n)), RIGHT: ([x, n]) => { const s = str(x), k = n == null ? 1 : num(n); return k ? s.slice(-k) : ''; },
    MID: ([x, s, n]) => str(x).substr(num(s) - 1, num(n)), REPT: ([x, n]) => str(x).repeat(Math.max(0, num(n))),
    FIND: ([f, s, st]) => { const i = str(s).indexOf(str(f), (st == null ? 1 : num(st)) - 1); if (i < 0) throw new E('#VALUE!'); return i + 1; },
    SEARCH: ([f, s, st]) => { const i = str(s).toLowerCase().indexOf(str(f).toLowerCase(), (st == null ? 1 : num(st)) - 1); if (i < 0) throw new E('#VALUE!'); return i + 1; },
    SUBSTITUTE: ([s, a, b]) => str(s).split(str(a)).join(str(b)), VALUE: ([x]) => num(x),
    TEXT: ([x, f]) => { const fm = str(f); const v = num(x); if (/%/.test(fm)) return (v * 100).toFixed((fm.split('.')[1] || '').replace(/[^0]/g, '').length) + '%'; if (/[ymdhs]/i.test(fm) && !/[#0]/.test(fm)) return fmtDateText(v, fm); const dp = (fm.split('.')[1] || '').replace(/[^0#]/g, '').length; return (fm.includes('$') ? '$' : '') + v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp, useGrouping: fm.includes(',') }); },
    TODAY: () => { const d = new Date(); return toSerial(d.getFullYear(), d.getMonth(), d.getDate()); },
    NOW: () => { const d = new Date(); return toSerial(d.getFullYear(), d.getMonth(), d.getDate()) + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400; },
    DATE: ([y, m, d]) => toSerial(num(y), num(m) - 1, num(d)),
    YEAR: ([x]) => fromSerial(num(x)).getUTCFullYear(), MONTH: ([x]) => fromSerial(num(x)).getUTCMonth() + 1, DAY: ([x]) => fromSerial(num(x)).getUTCDate(),
    WEEKDAY: ([x]) => fromSerial(num(x)).getUTCDay() + 1, DAYS: ([a, b]) => Math.floor(num(a)) - Math.floor(num(b)),
    ISBLANK: ([x]) => x == null || x === '', ISNUMBER: ([x]) => typeof x === 'number', ISTEXT: ([x]) => typeof x === 'string', ISERROR: ([x]) => isE(x),
    ROWS: ([a]) => a && a.rng ? a.v.length : 1, COLUMNS: ([a]) => a && a.rng ? a.v[0].length : 1,
    VLOOKUP: ([k, t, ci, approx]) => { if (!t || !t.rng) throw new E('#REF!'); const c = num(ci) - 1; if (c < 0 || c >= t.v[0].length) throw new E('#REF!'); const ex = approx != null && !bool(approx);
      if (ex || approx == null && false) { const row = t.v.find(r => lookupEq(r[0], k)); if (!row) throw new E('#N/A'); return row[c]; }
      let best = null; for (const r of t.v) { if (lookupEq(r[0], k)) return r[c]; if (typeof k === 'number' && typeof r[0] === 'number' && r[0] <= k) best = r; } if (approx == null) { const row = t.v.find(r => lookupEq(r[0], k)); if (row) return row[c]; } if (!best) throw new E('#N/A'); return best[c]; },
    HLOOKUP: ([k, t, ri]) => { if (!t || !t.rng) throw new E('#REF!'); const i = t.v[0].findIndex(x => lookupEq(x, k)); if (i < 0) throw new E('#N/A'); const r = t.v[num(ri) - 1]; if (!r) throw new E('#REF!'); return r[i]; },
    INDEX: ([t, r, c]) => { if (!t || !t.rng) return t; const rr = num(r ?? 1) - 1, cc = num(c ?? 1) - 1; const row = t.v.length === 1 && c == null ? t.v[0] : null; const v = row ? row[rr] : t.v[rr]?.[cc]; if (v === undefined) throw new E('#REF!'); return v; },
    MATCH: ([k, t, mt]) => { const arr = cells(t); const m = mt == null ? 1 : num(mt); if (m === 0) { const i = arr.findIndex(x => lookupEq(x, k)); if (i < 0) throw new E('#N/A'); return i + 1; } let best = -1; arr.forEach((x, i) => { if (typeof x === typeof k && (m > 0 ? x <= k : x >= k)) best = i; }); if (best < 0) throw new E('#N/A'); return best + 1; },
    XLOOKUP: ([k, a, b, nf]) => { const A = cells(a), B = cells(b); const i = A.findIndex(x => lookupEq(x, k)); if (i < 0) { if (nf !== undefined) return nf; throw new E('#N/A'); } return B[i]; },
    SUMIF: ([r, c, s]) => { const f = crit(c), R = cells(r), S = s ? cells(s) : R; return R.reduce((t, v, i) => t + (f(v) && typeof S[i] === 'number' ? S[i] : 0), 0); },
    COUNTIF: ([r, c]) => { const f = crit(c); return cells(r).filter(f).length; },
    AVERAGEIF: ([r, c, s]) => { const f = crit(c), R = cells(r), S = s ? cells(s) : R; const v = R.map((x, i) => f(x) && typeof S[i] === 'number' ? S[i] : null).filter(x => x != null); if (!v.length) throw new E('#DIV/0!'); return v.reduce((a, b) => a + b) / v.length; },
    SUMIFS: ([s, ...p]) => { const S = cells(s); let ok = S.map(() => true); for (let i = 0; i < p.length; i += 2) { const R = cells(p[i]), f = crit(p[i + 1]); ok = ok.map((o, j) => o && f(R[j])); } return S.reduce((t, v, j) => t + (ok[j] && typeof v === 'number' ? v : 0), 0); },
    COUNTIFS: p => { let ok = null; for (let i = 0; i < p.length; i += 2) { const R = cells(p[i]), f = crit(p[i + 1]); ok = (ok || R.map(() => true)).map((o, j) => o && f(R[j])); } return (ok || []).filter(Boolean).length; },
    PMT: ([rate, n, pv, fv, type]) => { const r = num(rate), N = num(n), P = num(pv), Fv = fv == null ? 0 : num(fv), t = type == null ? 0 : num(type); if (!r) return -(P + Fv) / N; const q = (1 + r) ** N; return -(r * (P * q + Fv)) / ((1 + r * t) * (q - 1)); },
    AVERAGEIFS: ([s, ...p]) => { const v = ifsVals(s, p); if (!v.length) throw new E('#DIV/0!'); return v.reduce((a, b) => a + b) / v.length; },
    MAXIFS: ([s, ...p]) => { const v = ifsVals(s, p); return v.length ? Math.max(...v) : 0; },
    MINIFS: ([s, ...p]) => { const v = ifsVals(s, p); return v.length ? Math.min(...v) : 0; },
    SUMPRODUCT: a => { const arrs = a.map(cells); const n = arrs[0].length; if (arrs.some(x => x.length !== n)) throw new E('#VALUE!'); let t = 0; for (let i = 0; i < n; i++) { let p = 1; for (const ar of arrs) p *= typeof ar[i] === 'number' ? ar[i] : 0; t += p; } return t; },
    RANK: ([x, r, o]) => { const v = num(x), arr = cells(r).filter(y => typeof y === 'number'); if (!arr.includes(v)) throw new E('#N/A'); const asc = o != null && num(o) !== 0; return 1 + arr.filter(y => asc ? y < v : y > v).length; },
    'RANK.EQ': a => F.RANK(a),
    LARGE: ([r, k]) => { const a = nums([r]).sort((x, y) => y - x), i = Math.ceil(num(k)) - 1; if (i < 0 || i >= a.length) throw new E('#NUM!'); return a[i]; },
    SMALL: ([r, k]) => { const a = nums([r]).sort((x, y) => x - y), i = Math.ceil(num(k)) - 1; if (i < 0 || i >= a.length) throw new E('#NUM!'); return a[i]; },
    PERCENTILE: ([r, k]) => { const a = nums([r]).sort((x, y) => x - y), p = num(k); if (!a.length || p < 0 || p > 1) throw new E('#NUM!'); const h = (a.length - 1) * p, lo = Math.floor(h); return a[lo] + (a[Math.min(lo + 1, a.length - 1)] - a[lo]) * (h - lo); },
    'PERCENTILE.INC': a => F.PERCENTILE(a),
    QUARTILE: ([r, q]) => F.PERCENTILE([r, num(q) / 4]),
    MODE: a => { const m = new Map(); nums(a).forEach(v => m.set(v, (m.get(v) || 0) + 1)); let best = null, bc = 1; m.forEach((n, v) => { if (n > bc) { bc = n; best = v; } }); if (best == null) throw new E('#N/A'); return best; },
    VAR: a => { const n = nums(a); if (n.length < 2) throw new E('#DIV/0!'); const m = n.reduce((x, y) => x + y) / n.length; return n.reduce((s, x) => s + (x - m) ** 2, 0) / (n.length - 1); },
    VARP: a => { const n = nums(a); if (!n.length) throw new E('#DIV/0!'); const m = n.reduce((x, y) => x + y) / n.length; return n.reduce((s, x) => s + (x - m) ** 2, 0) / n.length; },
    STDEVP: a => Math.sqrt(F.VARP(a)),
    CHOOSE: ([i, ...o]) => { const k = Math.floor(num(i)); if (k < 1 || k > o.length) throw new E('#VALUE!'); return o[k - 1]; },
    EOMONTH: ([d, m]) => { const x = fromSerial(num(d)); return toSerial(x.getUTCFullYear(), x.getUTCMonth() + Math.trunc(num(m)) + 1, 0); },
    EDATE: ([d, m]) => { const x = fromSerial(num(d)); const y = x.getUTCFullYear(), mo = x.getUTCMonth() + Math.trunc(num(m)); const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(); return toSerial(y, mo, Math.min(x.getUTCDate(), last)); },
    NETWORKDAYS: ([a, b, hol]) => { let s0 = Math.floor(num(a)), e0 = Math.floor(num(b)); const sign = s0 <= e0 ? 1 : -1; if (sign < 0) [s0, e0] = [e0, s0]; const H = new Set(hol ? cells(hol).filter(x => typeof x === 'number').map(Math.floor) : []); let n = 0; for (let d = s0; d <= e0; d++) { const wd = fromSerial(d).getUTCDay(); if (wd && wd !== 6 && !H.has(d)) n++; } return n * sign; },
    WORKDAY: ([a, days, hol]) => { let d = Math.floor(num(a)), k = Math.trunc(num(days)); const H = new Set(hol ? cells(hol).filter(x => typeof x === 'number').map(Math.floor) : []); const st = k >= 0 ? 1 : -1; let guard = 0; while (k !== 0 && guard++ < 100000) { d += st; const wd = fromSerial(d).getUTCDay(); if (wd && wd !== 6 && !H.has(d)) k -= st; } return d; },
    DATEDIF: ([a, b, u]) => { const x = fromSerial(num(a)), y = fromSerial(num(b)); if (y < x) throw new E('#NUM!'); const U = str(u).toUpperCase(); if (U === 'D') return Math.floor(num(b)) - Math.floor(num(a)); let m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth(); if (y.getUTCDate() < x.getUTCDate()) m--; if (U === 'M') return m; if (U === 'Y') return Math.floor(m / 12); if (U === 'YM') return m % 12; if (U === 'MD') { let d = y.getUTCDate() - x.getUTCDate(); if (d < 0) d += new Date(Date.UTC(y.getUTCFullYear(), y.getUTCMonth(), 0)).getUTCDate(); return d; } throw new E('#NUM!'); },
    TIME: ([h, m, sec]) => (((num(h) * 3600 + num(m) * 60 + num(sec ?? 0)) / 86400) % 1 + 1) % 1,
    HOUR: ([x]) => Math.floor((num(x) % 1) * 24 + 1e-7), MINUTE: ([x]) => Math.floor((num(x) % 1) * 1440 + 1e-7) % 60, SECOND: ([x]) => Math.round((num(x) % 1) * 86400) % 60,
    WEEKNUM: ([x]) => { const d = fromSerial(num(x)); const j = Date.UTC(d.getUTCFullYear(), 0, 1); return Math.floor(((d - j) / 864e5 + new Date(j).getUTCDay()) / 7) + 1; },
    DATEVALUE: ([x]) => { const v = literal(str(x)); if (typeof v !== 'number') throw new E('#VALUE!'); return Math.floor(v); },
    ISODD: ([x]) => Math.abs(Math.trunc(num(x))) % 2 === 1, ISEVEN: ([x]) => Math.abs(Math.trunc(num(x))) % 2 === 0,
    TRUNC: ([x, d]) => { const k = 10 ** (d == null ? 0 : num(d)); return Math.trunc(num(x) * k) / k; },
    MROUND: ([x, m]) => { const k = num(m); if (!k) return 0; return Math.round(num(x) / k) * k; },
    FV: ([rate, n, pmt, pv, type]) => { const r = num(rate), N = num(n), P = num(pmt), V = pv == null ? 0 : num(pv), t = type == null ? 0 : num(type); if (!r) return -(V + P * N); const q = (1 + r) ** N; return -(V * q + P * (1 + r * t) * (q - 1) / r); },
    PV: ([rate, n, pmt, fv, type]) => { const r = num(rate), N = num(n), P = num(pmt), Fv = fv == null ? 0 : num(fv), t = type == null ? 0 : num(type); if (!r) return -(Fv + P * N); const q = (1 + r) ** N; return -(Fv + P * (1 + r * t) * (q - 1) / r) / q; },
    NPV: ([rate, ...a]) => { const r = num(rate); return nums(a).reduce((s, v, i) => s + v / (1 + r) ** (i + 1), 0); },
    NPER: ([rate, pmt, pv, fv, type]) => { const r = num(rate), P = num(pmt), V = num(pv), Fv = fv == null ? 0 : num(fv), t = type == null ? 0 : num(type); if (!r) return -(V + Fv) / P; return Math.log((P * (1 + r * t) - Fv * r) / (P * (1 + r * t) + V * r)) / Math.log(1 + r); },
    IRR: ([vals, guess]) => { const cf = nums([vals]); let r = guess == null ? .1 : num(guess); for (let i = 0; i < 100; i++) { let f = 0, d = 0; cf.forEach((c, k) => { f += c / (1 + r) ** k; d -= k * c / (1 + r) ** (k + 1); }); if (!d) break; const nr = r - f / d; if (Math.abs(nr - r) < 1e-10) return nr; r = nr; } if (!isFinite(r)) throw new E('#NUM!'); return r; },
    TEXTBEFORE: ([x, d]) => { const t = str(x), i = t.indexOf(str(d)); if (i < 0) throw new E('#N/A'); return t.slice(0, i); },
    TEXTAFTER: ([x, d]) => { const t = str(x), dd = str(d), i = t.indexOf(dd); if (i < 0) throw new E('#N/A'); return t.slice(i + dd.length); },
    EXACT: ([a, b]) => str(a) === str(b), CHAR: ([n]) => String.fromCharCode(num(n)), CODE: ([x]) => str(x).charCodeAt(0) || 0, CLEAN: ([x]) => str(x).replace(/[\x00-\x1f]/g, ''),
    N: ([x]) => typeof x === 'number' ? x : typeof x === 'boolean' ? +x : 0,
    ISLOGICAL: ([x]) => typeof x === 'boolean', ISNA: ([x]) => isE(x) && x.c === '#N/A',
    COUNTUNIQUE: a => new Set(flat(a).filter(x => x.v != null && x.v !== '').map(x => String(x.v).toLowerCase())).size,
    NA: () => { throw new E('#N/A'); }
  };
  T.sheetFns = Object.keys(F).concat(['IF', 'IFERROR', 'IFS', 'SWITCH']).sort();
  const ev = (n, si) => {
    switch (n[0]) {
      case 'n': return n[1]; case 's': return n[1]; case 'b': return n[1]; case 'blank': return null;
      case 'name': throw new E('#NAME?');
      case 'ref': { const s = sheetIdx(n[1], si); if (s < 0) throw new E('#REF!'); return value(s, n[2], n[3]); }
      case 'rng': { const s = sheetIdx(n[1], si); if (s < 0) throw new E('#REF!'); return { rng: true, v: rangeVals(s, n[2], n[3], n[4], n[5]) }; }
      case 'neg': return -num(ev(n[1], si));
      case 'pct': return num(ev(n[1], si)) / 100;
      case 'op': {
        const a = ev(n[2], si), b = ev(n[3], si), o = n[1];
        if (o === '&') return str(a) + str(b);
        if (['=', '<>', '<', '>', '<=', '>='].includes(o)) {
          let x = a && a.rng ? a.v[0][0] : a, y = b && b.rng ? b.v[0][0] : b; if (isE(x)) throw x; if (isE(y)) throw y;
          if (x == null) x = typeof y === 'string' ? '' : 0; if (y == null) y = typeof x === 'string' ? '' : 0;
          if (typeof x === 'string' && typeof y === 'string') { x = x.toLowerCase(); y = y.toLowerCase(); }
          else if (typeof x !== typeof y) { const tx = typeof x === 'number' ? 0 : typeof x === 'string' ? 1 : 2, ty = typeof y === 'number' ? 0 : typeof y === 'string' ? 1 : 2; x = tx; y = ty; }
          return { '=': x === y, '<>': x !== y, '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y }[o];
        }
        const x = num(a), y = num(b);
        if (o === '+') return x + y; if (o === '-') return x - y; if (o === '*') return x * y;
        if (o === '/') { if (y === 0) throw new E('#DIV/0!'); return x / y; }
        if (o === '^') return x ** y;
        throw new E('#ERROR!');
      }
      case 'fn': {
        const name = n[1], args = n[2];
        if (name === 'IF') { const c = bool(ev(args[0], si)); return c ? (args[1] ? ev(args[1], si) : true) : (args[2] ? ev(args[2], si) : false); }
        if (name === 'IFERROR') { try { const v = ev(args[0], si); if (isE(v)) throw v; return v; } catch (e) { if (e instanceof E) return ev(args[1], si); throw e; } }
        if (name === 'IFS') { for (let i = 0; i < args.length; i += 2) if (bool(ev(args[i], si))) return ev(args[i + 1], si); throw new E('#N/A'); }
        if (name === 'SWITCH') { const v = ev(args[0], si); for (let i = 1; i + 1 < args.length; i += 2) if (lookupEq(ev(args[i], si), v)) return ev(args[i + 1], si); if (args.length % 2 === 0) return ev(args[args.length - 1], si); throw new E('#N/A'); }
        const f = F[name]; if (!f) throw new E('#NAME?');
        const vals = args.map(a => ev(a, si));
        if (!['ISERROR', 'ISBLANK', 'COUNTA', 'COUNTBLANK', 'ISNUMBER', 'ISTEXT', 'ISNA', 'ISLOGICAL'].includes(name)) vals.forEach(v => { if (isE(v)) throw v; });
        return f(vals);
      }
    }
  };
  return { value, clear: () => cache.clear(), rangeVals, evalIn: (src, si) => { const a = getAst(src); if (isE(a)) return a; try { return ev(a, si); } catch (e) { return e instanceof E ? e : new E('#ERROR!'); } } };
}

/* reference rewriting: fn(sheetName|null, c, r, absC, absR) -> [c,r] | null */
function rewrite(formula, fn) {
  const parts = formula.split(/("(?:[^"]|"")*")/);
  return parts.map((p, i) => i % 2 ? p : p.replace(/((?:'(?:[^']|'')+'|[A-Za-z_][\w.]*)!)?(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![\w(])/g, (m, sh, ac, cl, ar, rw, off, full) => {
    const prev = full[off - 1]; if (prev && /[\w.$]/.test(prev)) return m;
    const sname = sh ? sh.slice(0, -1).replace(/^'|'$/g, '').replace(/''/g, "'") : null;
    const res = fn(sname, colIdx(cl), +rw - 1, !!ac, !!ar);
    if (!res) return (sh || '') + '#REF!';
    return (sh || '') + ac + colName(res[0]) + ar + (res[1] + 1);
  })).join('');
}

/* ---------------- display formatting ---------------- */
function fmtGeneral(v) { if (Number.isInteger(v)) return String(v); const a = Math.abs(v); if (a >= 1e11 || (a < 1e-5 && a > 0)) return v.toExponential(4); return String(+v.toPrecision(10)); }
function fmtVal(v, nf, dp) {
  if (v == null) return ''; if (isE(v)) return v.c; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v !== 'number') return String(v);
  const D = (d0) => dp == null ? d0 : dp;
  switch (nf) {
    case 'num': return v.toLocaleString('en-US', { minimumFractionDigits: D(2), maximumFractionDigits: D(2) });
    case 'fix': return v.toLocaleString('en-US', { minimumFractionDigits: D(0), maximumFractionDigits: D(0), useGrouping: false });
    case 'int': return v.toLocaleString('en-US', { maximumFractionDigits: 0 });
    case 'cur': return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: D(2), maximumFractionDigits: D(2) });
    case 'pct': return (v * 100).toLocaleString('en-US', dp == null ? { maximumFractionDigits: 2 } : { minimumFractionDigits: dp, maximumFractionDigits: dp }) + '%';
    case 'date': { const d = fromSerial(v); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`; }
    case 'time': { const s = Math.round((((v % 1) + 1) % 1) * 86400) % 86400, h = Math.floor(s / 3600); return `${h % 12 || 12}:${String(Math.floor(s / 60) % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; }
    case 'text': return String(v);
    default: return fmtGeneral(v);
  }
}
const NF_XLSX = { num: '#,##0.00', int: '#,##0', cur: '"$"#,##0.00', pct: '0.00%', date: 'm/d/yyyy', time: 'h:mm AM/PM' };
const nfXlsx = (nf, dp) => { const z = n => n ? '.' + '0'.repeat(n) : ''; if (dp == null) return NF_XLSX[nf] || (nf === 'fix' ? '0' : null); if (nf === 'num') return '#,##0' + z(dp); if (nf === 'cur') return '"$"#,##0' + z(dp); if (nf === 'pct') return '0' + z(dp) + '%'; if (nf === 'fix') return '0' + z(dp); return NF_XLSX[nf] || null; };

/* ---------------- state ---------------- */
let book, eng, sh, si, host, grid, tbl, tds, ed, fbar, nbox, sel, editing = null, undo = [], redo = [], clip = null, dragSel = false, point = null, pasteValues = false, painter = null, showF = false;
const blankSheet = name => ({ name, cells: {}, colW: {}, rows: 100, cols: 26, charts: [] });
const app = {
  id: 'sheets', name: 'Sheets', noun: 'spreadsheet', color: '#138a5b',
  imports: ['xlsx', 'xls', 'ods', 'csv', 'tsv'],
  blank: () => ({ sheets: [blankSheet('Sheet1')], active: 0 }),
  exports: [
    { label: 'Excel (.xlsx)', ext: 'xlsx', fn: () => toXlsx('xlsx') },
    { label: 'OpenDocument (.ods)', ext: 'ods', fn: () => toXlsx('ods') },
    { label: 'CSV (this sheet)', ext: 'csv', mime: 'text/csv', fn: () => toCSV(',') },
    { label: 'Web table (.html)', ext: 'html', mime: 'text/html', fn: () => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${T.esc(sh.name)}</title><style>table{border-collapse:collapse;font:14px system-ui}td{border:1px solid #ccc;padding:4px 8px}</style></head><body>${htmlTable()}</body></html>` }
  ],
  print: () => T.printHTML(`<style>table{border-collapse:collapse;font:11px Figtree,sans-serif}td{border:1px solid #bbb;padding:3px 6px}</style><h3>${T.esc(T.rec.name)} — ${T.esc(sh.name)}</h3>` + htmlTable(), T.rec.name),
  getData: () => book,
  async importFile(f, ext) {
    if (ext === 'csv' || ext === 'tsv') { const txt = await T.readText(f); const rows = parseCSV(txt, ext === 'tsv' ? '\t' : (txt.split('\n')[0].split('\t').length > txt.split('\n')[0].split(',').length ? '\t' : ',')); const s = blankSheet(f.name.replace(/\.[^.]+$/, '').slice(0, 30)); rows.forEach((row, r) => row.forEach((v, c) => { if (v !== '') s.cells[key(c, r)] = { v }; })); s.rows = Math.max(100, rows.length + 20); s.cols = Math.max(26, ...rows.map(r => r.length + 2)); return { sheets: [s], active: 0 }; }
    const X = await T.lib('xlsx'); const wb = X.read(await T.readBuf(f), { cellNF: true, cellFormula: true });
    return { active: 0, sheets: wb.SheetNames.map(n => { const ws = wb.Sheets[n]; const s = blankSheet(n); if (!ws['!ref']) return s; const rg = X.utils.decode_range(ws['!ref']);
      for (const k in ws) { if (k[0] === '!') continue; const c = ws[k]; const v = c.f ? '=' + c.f : c.v; if (v == null || v === '') continue; const cell = { v: typeof v === 'string' ? v : String(v) }; const z = c.z || ''; if (typeof c.v === 'number' && z && z !== 'General') { cell.s = { nf: /%/.test(z) ? 'pct' : /h/i.test(z) && !/[yd]/i.test(z) && !/[#0]/.test(z) ? 'time' : /[ymd]/i.test(z) && !/[#0]/.test(z) ? 'date' : /\$|€|£/.test(z) ? 'cur' : /\.0/.test(z) ? 'num' : /#,##0/.test(z) ? 'int' : undefined }; if (!cell.s.nf) delete cell.s; } s.cells[k] = cell; }
      for (const k in ws) { if (k[0] !== '!' && ws[k].c && ws[k].c.length) { const cell = s.cells[k] || (s.cells[k] = {}); cell.s = { ...(cell.s || {}), note: ws[k].c.map(x => x.t).join('\n') }; } }
      if (ws['!merges']) s.merges = ws['!merges'].map(m => ({ r: m.s.r, c: m.s.c, rs: m.e.r - m.s.r + 1, cs: m.e.c - m.s.c + 1 })).filter(m => m.rs * m.cs > 1);
      if (ws['!autofilter'] && ws['!autofilter'].ref) { const a = X.utils.decode_range(ws['!autofilter'].ref); s.filter = { r: a.s.r, c1: a.s.c, c2: a.e.c, r2: a.e.r, crit: {} }; }
      s.rows = Math.max(100, rg.e.r + 20); s.cols = Math.max(26, rg.e.c + 3);
      (ws['!cols'] || []).forEach((cw, i) => { if (cw && (cw.wpx || cw.wch)) s.colW[i] = Math.round(cw.wpx || cw.wch * 7.5); });
      return s; }) };
  },
  mount(h, d) {
    book = d && d.sheets ? d : app.blank(); host = h; undo = []; redo = []; editing = null;
    book.sheets.forEach(s => { s.charts ||= []; s.colW ||= {}; s.rows ||= 100; s.cols ||= 26; });
    eng = Engine(book);
    host.innerHTML = `<div class="sh-top"><input class="sh-name" id="shName" aria-label="Cell address"><span class="sh-fx">fx</span><input class="sh-bar" id="shBar" aria-label="Formula bar" spellcheck="false" list="shFns"><datalist id="shFns"></datalist></div>
      <div class="sh-grid" id="shGrid" tabindex="0"></div><div class="sh-tabs" id="shTabs"></div><div class="status" id="shStat"><span id="shAgg"></span><span class="grow"></span><span>Tip: type = to start a formula, then click cells</span></div>`;
    grid = T.$('#shGrid'); fbar = T.$('#shBar'); nbox = T.$('#shName');
    T.$('#shFns').innerHTML = T.sheetFns.map(f => `<option value="=${f}(">`).join('');
    ribbon(); switchSheet(book.active || 0);
    grid.addEventListener('mousedown', mdown); grid.addEventListener('dblclick', e => { const td = e.target.closest('td'); if (td) startEdit(null); });
    grid.addEventListener('keydown', gkey);
    addEventListener('mouseup', mup); grid.addEventListener('mouseover', mover);
    document.addEventListener('copy', onCopy); document.addEventListener('cut', onCut); document.addEventListener('paste', onPaste);
    fbar.addEventListener('focus', () => { if (!editing) { editing = { r: sel.r, c: sel.c, via: 'bar', orig: rawAt(sel.r, sel.c) }; } });
    fbar.addEventListener('input', () => { if (ed) ed.value = fbar.value; });
    fbar.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); commit(fbar.value); move(1, 0); grid.focus(); } if (e.key === 'Escape') { cancel(); grid.focus(); } });
    nbox.addEventListener('keydown', e => { if (e.key === 'Enter') { const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/i.exec(nbox.value.trim()); if (m) { const c = colIdx(m[1]), r = +m[2] - 1; ensure(r, c); select(r, c); if (m[3]) { sel.r2 = +m[4] - 1; sel.c2 = colIdx(m[3]); paintSel(); } grid.focus(); } } });
    grid.focus();
  },
  unmount() { document.getElementById('shFz')?.remove(); painter = null; removeEventListener('mouseup', mup); document.removeEventListener('copy', onCopy); document.removeEventListener('cut', onCut); document.removeEventListener('paste', onPaste); }
};

/* ---------------- grid rendering ---------------- */
function switchSheet(i) {
  commitIfEditing(); si = i; book.active = i; sh = book.sheets[i];
  sel = { r: 0, c: 0, r1: 0, c1: 0, r2: 0, c2: 0 };
  build(); tabs(); select(0, 0);
}
function build() {
  const w = c => sh.colW[c] || 96;
  let h = `<table><colgroup><col style="width:46px">${Array.from({ length: sh.cols }, (_, c) => `<col style="width:${w(c)}px">`).join('')}</colgroup><thead><tr><th></th>${Array.from({ length: sh.cols }, (_, c) => `<th data-col="${c}"><div>${colName(c)}<span class="rsz" data-rsz="${c}"></span></div></th>`).join('')}</tr></thead><tbody>`;
  for (let r = 0; r < sh.rows; r++) h += `<tr><th data-row="${r}">${r + 1}</th>${'<td></td>'.repeat(sh.cols)}</tr>`;
  grid.innerHTML = h + '</tbody></table><div id="shCharts"></div>';
  tbl = grid.querySelector('table');
  tds = [...tbl.tBodies[0].rows].map(tr => [...tr.cells].slice(1));
  tds.forEach((row, r) => row.forEach((td, c) => { td.dataset.r = r; td.dataset.c = c; }));
  ed = null; grid.style.zoom = sh.zoom && sh.zoom !== 100 ? sh.zoom / 100 : ''; grid.classList.toggle('nogrid', !!sh.noGrid);
  applyMerges(); paint(); charts(); applyFreeze();
}
function paint() {
  eng.clear(); cfPrepare();
  for (let r = 0; r < sh.rows; r++) for (let c = 0; c < sh.cols; c++) paintCell(r, c);
  applyFilterRows(); charts(true); agg();
}
function paintCell(r, c) {
  const td = tds[r][c], cell = sh.cells[key(c, r)];
  if (td.classList.contains('cov')) return;
  const cfx = cfCtx.length ? cfStyle(r, c) : null;
  if (!cell && !cfx) { if (td.textContent || td.getAttribute('style') || td.title || td.classList.contains('hasnote') || td.classList.contains('hasdd')) { td.textContent = ''; td.removeAttribute('style'); td.title = ''; td.classList.remove('n', 'err', 'hasnote', 'hasdd'); } return; }
  const v = cell ? eng.value(si, c, r) : null, s = (cell && cell.s) || {};
  td.textContent = showF && cell && typeof cell.v === 'string' && cell.v[0] === '=' ? cell.v : fmtVal(v, s.nf, s.dp);
  td.classList.toggle('n', typeof v === 'number' && !s.al);
  td.classList.toggle('err', isE(v));
  let st = '';
  if (s.b) st += 'font-weight:700;'; if (s.i) st += 'font-style:italic;'; if (s.u) st += 'text-decoration:underline;';
  if (s.al) st += `text-align:${{ l: 'left', c: 'center', r: 'right' }[s.al]};`;
  if (s.va) st += `vertical-align:${s.va};`;
  let bg = s.bg, fg = s.fg;
  if (cfx) { if (cfx.bg) bg = cfx.bg; if (cfx.fg) fg = cfx.fg; }
  if (cfx && cfx.bar) st += `background:linear-gradient(90deg,${cfx.bar} ${cfx.pct}%,${bg || 'transparent'} ${cfx.pct}%);`; else if (bg) st += `background:${bg};`;
  if (fg) st += `color:${fg};`; if (s.fs) st += `font-size:${s.fs}px;`; if (s.ff) st += `font-family:'${s.ff}',sans-serif;`;
  if (s.w) st += 'white-space:normal;';
  const sh2 = []; const bw = x => x === 3 ? 3 : x === 2 ? 2 : 1;
  if (s.bd) sh2.push('inset 0 0 0 1px #333');
  if (s.bt) sh2.push(`inset 0 ${bw(s.bt)}px 0 #222`); if (s.bb) sh2.push(`inset 0 -${bw(s.bb)}px 0 #222`); if (s.bl) sh2.push(`inset ${bw(s.bl)}px 0 0 #222`); if (s.br) sh2.push(`inset -${bw(s.br)}px 0 0 #222`);
  if (sh2.length) st += `box-shadow:${sh2.join(',')};`;
  td.setAttribute('style', st);
  td.title = s.note || ''; td.classList.toggle('hasnote', !!s.note); td.classList.toggle('hasdd', !!s.list);
}
function tabs() {
  T.$('#shTabs').innerHTML = book.sheets.map((s, i) => `<button type="button" class="sh-tab ${i === si ? 'on' : ''}" data-i="${i}"></button>`).join('') + `<button type="button" class="rb" id="shAdd" title="Add sheet">${I.plus}</button>`;
  T.$$('#shTabs .sh-tab').forEach((b, i) => b.textContent = book.sheets[i].name);
  T.$('#shTabs').onclick = e => { const b = e.target.closest('.sh-tab'); if (b) switchSheet(+b.dataset.i); if (e.target.closest('#shAdd')) { snap(); let n = book.sheets.length + 1; while (book.sheets.some(s => s.name === 'Sheet' + n)) n++; book.sheets.push(blankSheet('Sheet' + n)); switchSheet(book.sheets.length - 1); T.changed(); } };
  T.$('#shTabs').ondblclick = e => { const b = e.target.closest('.sh-tab'); if (b) renameSheet(+b.dataset.i); };
  T.$('#shTabs').oncontextmenu = e => { const b = e.target.closest('.sh-tab'); if (!b) return; e.preventDefault(); const i = +b.dataset.i;
    T.menu(b, [{ label: 'Rename', fn: () => renameSheet(i) }, { label: 'Duplicate', fn: () => { snap(); const c = structuredClone(book.sheets[i]); c.name += ' (2)'; book.sheets.splice(i + 1, 0, c); switchSheet(i + 1); T.changed(); } }, { label: 'Move left', fn: () => { if (i) { [book.sheets[i - 1], book.sheets[i]] = [book.sheets[i], book.sheets[i - 1]]; switchSheet(i - 1); T.changed(); } } }, '-', { label: 'Delete', fn: async () => { if (book.sheets.length < 2) return T.toast('A workbook needs at least one sheet'); if (await T.confirm('Delete sheet', `Delete “${book.sheets[i].name}”?`, 'Delete', true)) { snap(); book.sheets.splice(i, 1); switchSheet(Math.max(0, i - 1)); T.changed(); } } }]); };
}
async function renameSheet(i) {
  const old = book.sheets[i].name; const n = (await T.ask('Rename sheet', 'Sheet name', old) || '').trim();
  if (!n || n === old) return; if (book.sheets.some(s => s.name.toLowerCase() === n.toLowerCase())) return T.toast('A sheet with that name exists');
  snap(); book.sheets[i].name = n;
  const q = s => /^[A-Za-z_]\w*$/.test(s) ? s : `'${s.replace(/'/g, "''")}'`;
  book.sheets.forEach(s => Object.values(s.cells).forEach(c => { if (typeof c.v === 'string' && c.v[0] === '=') c.v = c.v.replace(new RegExp(`('${old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "''")}'|\\b${old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})!`, 'gi'), q(n) + '!'); }));
  astCache.clear(); tabs(); paint(); T.changed();
}

/* ---------------- selection ---------------- */
const norm = () => ({ r1: Math.min(sel.r1, sel.r2), r2: Math.max(sel.r1, sel.r2), c1: Math.min(sel.c1, sel.c2), c2: Math.max(sel.c1, sel.c2) });
let lastHL = [];
function paintSel() {
  lastHL.forEach(el => el.classList.remove('in', 'cur', 'hl')); lastHL = [];
  const n = norm();
  for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) { const td = tds[r]?.[c]; if (td) { if (n.r1 !== n.r2 || n.c1 !== n.c2) td.classList.add('in'); lastHL.push(td); } }
  const cur = tds[sel.r]?.[sel.c]; if (cur) { cur.classList.add('cur'); lastHL.push(cur); }
  for (let c = n.c1; c <= n.c2; c++) { const th = tbl.tHead.rows[0].cells[c + 1]; th.classList.add('hl'); lastHL.push(th); }
  for (let r = n.r1; r <= n.r2; r++) { const th = tbl.tBodies[0].rows[r].cells[0]; th.classList.add('hl'); lastHL.push(th); }
  nbox.value = n.r1 === n.r2 && n.c1 === n.c2 ? key(sel.c, sel.r) : `${key(n.c1, n.r1)}:${key(n.c2, n.r2)}`;
  if (!editing) fbar.value = rawAt(sel.r, sel.c);
  agg(); syncRibbon(); placeFill(); placeDD();
}
function select(r, c, extend = false) {
  r = Math.max(0, r); c = Math.max(0, c); ensure(r, c);
  const mg = mergeAt(r, c); if (mg && !extend) { r = mg.r; c = mg.c; }
  if (extend) { sel.r2 = r; sel.c2 = c; } else { sel.r = r; sel.c = c; sel.r1 = r; sel.c1 = c; sel.r2 = mg ? mg.r + mg.rs - 1 : r; sel.c2 = mg ? mg.c + mg.cs - 1 : c; }
  paintSel();
  const td = tds[extend ? sel.r2 : r][extend ? sel.c2 : c]; const g = grid.getBoundingClientRect(), b = td.getBoundingClientRect();
  if (b.bottom > g.bottom - 14) grid.scrollTop += b.bottom - g.bottom + 30; if (b.top < g.top + 26) grid.scrollTop -= g.top + 26 - b.top;
  if (b.right > g.right - 14) grid.scrollLeft += b.right - g.right + 30; if (b.left < g.left + 48) grid.scrollLeft -= g.left + 48 - b.left;
}
function ensure(r, c) {
  let grow = false;
  if (r >= sh.rows - 1) { sh.rows = r + 50; grow = true; } if (c >= sh.cols - 1) { sh.cols = c + 10; grow = true; }
  if (grow) { const st = grid.scrollTop, sl = grid.scrollLeft; build(); grid.scrollTop = st; grid.scrollLeft = sl; }
}
function agg() {
  const n = norm(); let sum = 0, cnt = 0, nums = 0;
  if ((n.r2 - n.r1 + 1) * (n.c2 - n.c1 + 1) < 2) { T.$('#shAgg').textContent = ''; return; }
  for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) { const v = sh.cells[key(c, r)] ? eng.value(si, c, r) : null; if (v != null && v !== '') cnt++; if (typeof v === 'number') { sum += v; nums++; } }
  T.$('#shAgg').textContent = nums ? `Sum ${fmtGeneral(+sum.toFixed(10))}   Average ${fmtGeneral(+(sum / nums).toFixed(10))}   Count ${cnt}` : `Count ${cnt}`;
}
const rawAt = (r, c) => { const x = sh.cells[key(c, r)]; return x && x.v != null ? String(x.v) : ''; };

/* ---------------- mouse ---------------- */
function mdown(e) {
  const rs = e.target.closest('[data-rsz]'); if (rs) return colResize(e, +rs.dataset.rsz);
  if (e.target.closest('.chart')) return;
  const th = e.target.closest('th');
  if (th && th.dataset.col != null) { e.preventDefault(); commitIfEditing(); const c = +th.dataset.col; sel.r = 0; sel.c = c; sel.r1 = 0; sel.r2 = sh.rows - 1; sel.c1 = e.shiftKey ? sel.c1 : c; sel.c2 = c; paintSel(); grid.focus(); return; }
  if (th && th.dataset.row != null) { e.preventDefault(); commitIfEditing(); const r = +th.dataset.row; sel.r = r; sel.c = 0; sel.c1 = 0; sel.c2 = sh.cols - 1; sel.r1 = e.shiftKey ? sel.r1 : r; sel.r2 = r; paintSel(); grid.focus(); return; }
  if (th) { selectAll(); return; }
  const td = e.target.closest('td'); if (!td) return;
  const r = +td.dataset.r, c = +td.dataset.c;
  if (td.classList.contains('flt') && !editing) { const rc = td.getBoundingClientRect(); if (e.clientX > rc.right - 20) { e.preventDefault(); return filterMenu(c); } }
  const ev = editing && (editing.via === 'bar' ? fbar : ed);
  if (editing && ev && /^=/.test(ev.value) && !(editing.r === r && editing.c === c)) {
    e.preventDefault(); const pos = ev.selectionStart; const before = ev.value.slice(0, pos);
    if (/[=(,+\-*/^&<>:]\s*$/.test(before) || point) {
      const start = point ? point.start : pos, end = point ? point.end : pos; const ref = key(c, r);
      ev.value = ev.value.slice(0, start) + ref + ev.value.slice(end); point = { start, end: start + ref.length, r, c }; dragSel = 'point';
      if (editing.via !== 'bar') fbar.value = ev.value; else if (ed) ed.value = ev.value;
      const pe = point.end; setTimeout(() => { ev.focus(); ev.setSelectionRange(pe, pe); });
      return;
    }
  }
  if (e.target === ed) return;
  commitIfEditing();
  e.preventDefault(); grid.focus();
  select(r, c, e.shiftKey); dragSel = true;
}
function mover(e) {
  if (!dragSel) return; const td = e.target.closest('td'); if (!td) return;
  const r = +td.dataset.r, c = +td.dataset.c;
  if (dragSel === 'point' && point) { const ev = editing.via === 'bar' ? fbar : ed; const ref = (point.r === r && point.c === c) ? key(c, r) : `${key(Math.min(c, point.c), Math.min(r, point.r))}:${key(Math.max(c, point.c), Math.max(r, point.r))}`; ev.value = ev.value.slice(0, point.start) + ref + ev.value.slice(point.end); point.end = point.start + ref.length; if (editing.via !== 'bar') fbar.value = ev.value; ev.setSelectionRange(point.end, point.end); return; }
  if (sel.r2 !== r || sel.c2 !== c) { sel.r2 = r; sel.c2 = c; paintSel(); }
}
function mup() { const was = dragSel; dragSel = false; if (painter && was === true) applyPainter(); }
function colResize(e, c) {
  e.preventDefault(); e.stopPropagation(); const x0 = e.clientX, w0 = sh.colW[c] || 96; const col = tbl.querySelectorAll('col')[c + 1];
  const mv = ev => { const w = Math.max(28, w0 + ev.clientX - x0); col.style.width = w + 'px'; sh.colW[c] = w; };
  const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); T.changed(); };
  addEventListener('mousemove', mv); addEventListener('mouseup', up);
}
function selectAll() { sel.r1 = 0; sel.c1 = 0; sel.r2 = sh.rows - 1; sel.c2 = sh.cols - 1; paintSel(); }

/* ---------------- editing ---------------- */
function startEdit(initial) {
  const td = tds[sel.r][sel.c]; const orig = rawAt(sel.r, sel.c);
  editing = { r: sel.r, c: sel.c, via: 'cell', orig }; point = null;
  ed = document.createElement('input'); ed.className = 'sh-ed'; ed.spellcheck = false;
  ed.style.left = td.offsetLeft + 'px'; ed.style.top = td.offsetTop + 'px'; ed.style.minWidth = td.offsetWidth + 'px'; ed.style.height = td.offsetHeight + 'px';
  ed.value = initial != null ? initial : orig; grid.appendChild(ed); fbar.value = ed.value;
  ed.focus(); ed.setSelectionRange(ed.value.length, ed.value.length);
  ed.addEventListener('input', () => { fbar.value = ed.value; point = null; ed.style.width = Math.max(td.offsetWidth, ed.value.length * 8 + 16) + 'px'; });
  ed.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commit(ed.value); move(e.shiftKey ? -1 : 1, 0); grid.focus(); }
    else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); commit(ed.value); move(0, e.shiftKey ? -1 : 1); grid.focus(); }
    else if (e.key === 'Escape') { e.stopPropagation(); cancel(); grid.focus(); }
    else if (/^Arrow/.test(e.key) && initial != null && !/^=/.test(ed.value)) { e.preventDefault(); e.stopPropagation(); commit(ed.value); const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; move(...d); grid.focus(); }
    else e.stopPropagation();
  });
}
function commitIfEditing() { if (editing) commit(editing.via === 'bar' ? fbar.value : ed ? ed.value : editing.orig); }
function commit(val) {
  if (!editing) return; const { r, c, orig } = editing; editing = null; point = null;
  if (ed) { ed.remove(); ed = null; }
  const lst = sh.cells[key(c, r)]?.s?.list;
  if (lst && val !== '' && val !== orig) { const hit = lst.find(x => x.toLowerCase() === String(val).trim().toLowerCase()); if (!hit) { T.toast('That cell takes one of: ' + lst.slice(0, 6).join(', ') + (lst.length > 6 ? '…' : ''), 4000); paintSel(); return; } val = hit; }
  if (val !== orig) { snap(); setRaw(r, c, val); paint(); T.changed(); }
  paintSel();
}
function cancel() { editing = null; point = null; if (ed) { ed.remove(); ed = null; } fbar.value = rawAt(sel.r, sel.c); }
function setRaw(r, c, val, s = sh) {
  const k = key(c, r); const cell = s.cells[k] || {};
  if (val === '' || val == null) { delete cell.v; if (!cell.s || !Object.keys(cell.s).length) { delete s.cells[k]; return; } }
  else { cell.v = val; if (looksDate(val) && !(cell.s && cell.s.nf)) cell.s = { ...(cell.s || {}), nf: 'date' }; if (looksTime(val) && !(cell.s && cell.s.nf)) cell.s = { ...(cell.s || {}), nf: 'time' }; if (/^\$[\d,.]+$/.test(String(val).trim()) && !(cell.s && cell.s.nf)) cell.s = { ...(cell.s || {}), nf: 'cur' }; if (/^[\d.]+%$/.test(String(val).trim()) && !(cell.s && cell.s.nf)) cell.s = { ...(cell.s || {}), nf: 'pct' }; }
  s.cells[k] = cell;
}
function move(dr, dc) { let r = sel.r, c = sel.c; const mg = mergeAt(r, c); if (mg) { if (dr > 0) r = mg.r + mg.rs - 1; if (dc > 0) c = mg.c + mg.cs - 1; } let nr = r + dr; if (dr && sh.filter) { const rows = tbl.tBodies[0].rows; while (nr > 0 && nr < sh.rows - 1 && rows[nr]?.classList.contains('fhide')) nr += Math.sign(dr); } select(nr, c + dc); }
function snap() { undo.push(JSON.stringify(book.sheets)); if (undo.length > 60) undo.shift(); redo = []; }
function doUndo(back = true) { const from = back ? undo : redo, to = back ? redo : undo; if (!from.length) return; to.push(JSON.stringify(book.sheets)); book.sheets = JSON.parse(from.pop()); if (si >= book.sheets.length) si = 0; sh = book.sheets[si]; const s = { ...sel }; build(); tabs(); sel = s; paintSel(); T.changed(); }
function gkey(e) {
  if (editing) return;
  const m = e.ctrlKey || e.metaKey, k = e.key;
  const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (arrows[k]) { e.preventDefault(); const [dr, dc] = arrows[k];
    if (m) { let r = e.shiftKey ? sel.r2 : sel.r, c = e.shiftKey ? sel.c2 : sel.c; const has = (r, c) => !!rawAt(r, c); const start = has(r, c) && has(r + dr, c + dc);
      while (r + dr >= 0 && c + dc >= 0 && r + dr < sh.rows && c + dc < sh.cols) { if (start ? !has(r + dr, c + dc) : has(r + dr, c + dc)) { if (!start) { r += dr; c += dc; } break; } r += dr; c += dc; }
      return select(r, c, e.shiftKey); }
    if (e.shiftKey) return select(sel.r2 + dr, sel.c2 + dc, true); return move(dr, dc); }
  if (k === 'Enter') { e.preventDefault(); return move(e.shiftKey ? -1 : 1, 0); }
  if (k === 'Tab') { e.preventDefault(); return move(0, e.shiftKey ? -1 : 1); }
  if (k === 'Home') { e.preventDefault(); return select(m ? 0 : sel.r, 0); }
  if (k === 'PageDown') { e.preventDefault(); return move(20, 0); } if (k === 'PageUp') { e.preventDefault(); return move(-20, 0); }
  if (k === 'F2') { e.preventDefault(); return startEdit(null); }
  if (k === 'F4' && sh.cells[key(sel.c, sel.r)]?.s?.list) { e.preventDefault(); return openDD(); }
  if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); return clearSel(); }
  if (m) {
    const l = k.toLowerCase();
    if (l === 'z') { e.preventDefault(); return doUndo(!e.shiftKey); } if (l === 'y') { e.preventDefault(); return doUndo(false); }
    if (l === 'b') { e.preventDefault(); return fmt('b'); } if (l === 'i') { e.preventDefault(); return fmt('i'); } if (l === 'u') { e.preventDefault(); return fmt('u'); }
    if (l === 'a') { e.preventDefault(); return selectAll(); }
    if (l === 'd') { e.preventDefault(); return fill('down'); } if (l === 'r') { e.preventDefault(); return fill('right'); }
    if (l === 'f') { e.preventDefault(); return find(); }
    if (l === 'l' && e.shiftKey) { e.preventDefault(); return toggleFilter(); }
    if (k === ';') { e.preventDefault(); snap(); setRaw(sel.r, sel.c, T.today()); paint(); paintSel(); return T.changed(); }
    if (l === 'v' && e.shiftKey) { pasteValues = true; return; }
    if (l === '1') { e.preventDefault(); return formatDialog(); }
    if (k === '`') { e.preventDefault(); showF = !showF; paint(); return T.toast(showF ? 'Showing formulas (Ctrl+` to switch back)' : 'Showing values'); }
    return;
  }
  if (e.altKey && k === 'ArrowDown') { e.preventDefault(); return openDD(); }
  if (k === 'Escape' && painter) { painter = null; grid.classList.remove('painting'); return; }
  if (k.length === 1 && !e.altKey) { e.preventDefault(); startEdit(k); }
}
function clearSel() { const n = norm(); snap(); for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) { const x = sh.cells[key(c, r)]; if (x) { delete x.v; if (!x.s) delete sh.cells[key(c, r)]; } } paint(); paintSel(); T.changed(); }
function fill(dir) {
  const n = norm(); snap();
  if (dir === 'down') { const src = n.r1 === n.r2 ? n.r1 - 1 : n.r1; if (src < 0) return; for (let c = n.c1; c <= n.c2; c++) for (let r = src + 1; r <= n.r2; r++) copyCell(src, c, r, c); }
  else { const src = n.c1 === n.c2 ? n.c1 - 1 : n.c1; if (src < 0) return; for (let r = n.r1; r <= n.r2; r++) for (let c = src + 1; c <= n.c2; c++) copyCell(r, src, r, c); }
  paint(); paintSel(); T.changed();
}
function copyCell(r0, c0, r1, c1) { const x = sh.cells[key(c0, r0)]; if (!x) { delete sh.cells[key(c1, r1)]; return; } const y = structuredClone(x); if (typeof y.v === 'string' && y.v[0] === '=') y.v = shift(y.v, r1 - r0, c1 - c0); sh.cells[key(c1, r1)] = y; }
const shift = (f, dr, dc) => rewrite(f, (s, c, r, ac, ar) => { const nc = ac ? c : c + dc, nr = ar ? r : r + dr; return nc < 0 || nr < 0 ? null : [nc, nr]; });

/* ---------------- clipboard ---------------- */
const active = () => document.activeElement === grid && !editing;
function selTSV() { const n = norm(); const rows = []; for (let r = n.r1; r <= n.r2; r++) { const row = []; for (let c = n.c1; c <= n.c2; c++) { const v = sh.cells[key(c, r)] ? eng.value(si, c, r) : null; row.push(fmtVal(v, sh.cells[key(c, r)]?.s?.nf)); } rows.push(row.join('\t')); } return rows.join('\n'); }
function onCopy(e) { if (!active()) return; e.preventDefault(); const n = norm(); const tsv = selTSV(); clip = { n, tsv, cells: grab(n), vals: grabVals(n) }; e.clipboardData.setData('text/plain', tsv); T.toast('Copied'); }
function onCut(e) { if (!active()) return; onCopy(e); clip.cut = true; clearSel(); }
function grabVals(n) { const out = []; for (let r = n.r1; r <= n.r2; r++) { const row = []; for (let c = n.c1; c <= n.c2; c++) { const x = sh.cells[key(c, r)]; const v = x ? eng.value(si, c, r) : null; row.push(v == null || isE(v) ? (isE(v) ? v.c : null) : { v: typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v), nf: x.s?.nf, dp: x.s?.dp }); } out.push(row); } return out; }
function grab(n) { const out = []; for (let r = n.r1; r <= n.r2; r++) { const row = []; for (let c = n.c1; c <= n.c2; c++) row.push(sh.cells[key(c, r)] ? structuredClone(sh.cells[key(c, r)]) : null); out.push(row); } return out; }
function onPaste(e) {
  if (!active()) return; e.preventDefault();
  const pv = pasteValues; pasteValues = false; pasteText(e.clipboardData.getData('text/plain'), pv);
}
function pasteText(txt, valuesOnly) {
  snap();
  if (clip && txt === clip.tsv && valuesOnly && clip.vals) {
    clip.vals.forEach((row, i) => row.forEach((x, j) => { const r = sel.r + i, c = sel.c + j; ensure(r, c); const k = key(c, r); if (x == null) { if (sh.cells[k]) delete sh.cells[k].v; if (sh.cells[k] && !sh.cells[k].s) delete sh.cells[k]; return; } const cell = sh.cells[k] || (sh.cells[k] = {}); if (typeof x === 'string') { cell.v = x; return; } cell.v = x.v; if (x.nf || x.dp != null) { cell.s = { ...(cell.s || {}) }; if (x.nf) cell.s.nf = x.nf; if (x.dp != null) cell.s.dp = x.dp; } }));
    sel.r1 = sel.r; sel.c1 = sel.c; sel.r2 = sel.r + clip.vals.length - 1; sel.c2 = sel.c + clip.vals[0].length - 1; T.toast('Pasted values');
  } else if (clip && txt === clip.tsv) {
    clip.cells.forEach((row, i) => row.forEach((x, j) => { const r = sel.r + i, c = sel.c + j; ensure(r, c); const k = key(c, r); if (!x) { delete sh.cells[k]; return; } const y = structuredClone(x); if (typeof y.v === 'string' && y.v[0] === '=' && !clip.cut) y.v = shift(x.v, sel.r - clip.n.r1, sel.c - clip.n.c1); sh.cells[k] = y; }));
    sel.r1 = sel.r; sel.c1 = sel.c; sel.r2 = sel.r + clip.cells.length - 1; sel.c2 = sel.c + clip.cells[0].length - 1;
  } else {
    const rows = parseCSV(txt.replace(/\r?\n$/, ''), '\t');
    rows.forEach((row, i) => row.forEach((v, j) => { ensure(sel.r + i, sel.c + j); setRaw(sel.r + i, sel.c + j, v); }));
    sel.r2 = sel.r + rows.length - 1; sel.c2 = sel.c + Math.max(...rows.map(r => r.length)) - 1; sel.r1 = sel.r; sel.c1 = sel.c;
  }
  paint(); paintSel(); T.changed();
}
async function pasteValuesBtn() {
  let txt = null; try { txt = await navigator.clipboard.readText(); } catch (e) { }
  if (txt == null) { if (clip) txt = clip.tsv; else return T.toast('Press Ctrl+Shift+V to paste values'); }
  grid.focus(); pasteText(txt, true);
}
function parseCSV(t, d = ',') {
  const rows = [[]]; let f = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"' && f === '') q = true; else if (ch === d) { rows[rows.length - 1].push(f); f = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; rows[rows.length - 1].push(f); f = ''; rows.push([]); } else f += ch; }
  rows[rows.length - 1].push(f); if (rows.length > 1 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') rows.pop();
  return rows;
}

/* ---------------- formatting & structure ---------------- */
function fmt(prop, val) {
  const n = norm(); snap(); const first = sh.cells[key(sel.c, sel.r)]?.s?.[prop];
  for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) {
    const k = key(c, r); const x = sh.cells[k] || (sh.cells[k] = {}); x.s ||= {};
    if (['b', 'i', 'u', 'w', 'bd'].includes(prop)) x.s[prop] = !first; else if (val === '' || val == null) delete x.s[prop]; else x.s[prop] = val;
    if (!Object.keys(x.s).length) delete x.s; if (x.v == null && !x.s) delete sh.cells[k];
  }
  paint(); paintSel(); T.changed();
}
function clearFmt() { const n = norm(); snap(); for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) { const k = key(c, r); const x = sh.cells[k]; if (x) { delete x.s; if (x.v == null) delete sh.cells[k]; } } paint(); paintSel(); T.changed(); }
function structural(kind, at, count = 1) {
  snap();
  const name = sh.name;
  const tf = (r, c) => {
    if (kind === 'insRow') return [c, r >= at ? r + count : r];
    if (kind === 'delRow') return r >= at && r < at + count ? null : [c, r >= at + count ? r - count : r];
    if (kind === 'insCol') return [c >= at ? c + count : c, r];
    if (kind === 'delCol') return c >= at && c < at + count ? null : [c >= at + count ? c - count : c, r];
  };
  const nc = {}; for (const k in sh.cells) { const [c, r] = parseKey(k); const p = tf(r, c); if (p) nc[key(p[0], p[1])] = sh.cells[k]; } sh.cells = nc;
  book.sheets.forEach((s, i) => Object.values(s.cells).forEach(x => { if (typeof x.v === 'string' && x.v[0] === '=') x.v = rewrite(x.v, (sn, c, r) => ((sn == null && i === si) || (sn && sn.toLowerCase() === name.toLowerCase())) ? tf(r, c) : [c, r]); }));
  if (kind === 'insRow') sh.rows += count; if (kind === 'insCol') sh.cols += count;
  const shiftRng = rng => rewrite(rng || '', (sn, c, r) => tf(r, c) || [c, r]);
  sh.merges = (sh.merges || []).map(m => { const a = tf(m.r, m.c), b = tf(m.r + m.rs - 1, m.c + m.cs - 1); if (!a || !b) return null; return { r: a[1], c: a[0], rs: b[1] - a[1] + 1, cs: b[0] - a[0] + 1 }; }).filter(m => m && m.rs > 0 && m.cs > 0 && m.rs * m.cs > 1);
  (sh.cf || []).forEach(x => x.rng = shiftRng(x.rng)); (sh.charts || []).forEach(x => x.rng = shiftRng(x.rng));
  if (sh.filter) { const f = sh.filter, a = tf(f.r, f.c1), b = tf(f.r2, f.c2); if (!a) delete sh.filter; else { const nc2 = {}; for (const k in f.crit || {}) { const p = tf(f.r, +k); if (p) nc2[p[0]] = f.crit[k]; } f.r = a[1]; f.c1 = a[0]; if (b) { f.r2 = b[1]; f.c2 = b[0]; } f.crit = nc2; } }
  astCache.clear(); build(); paintSel(); T.changed();
}
function sort(desc, col) {
  let n = norm(); col = col ?? sel.c;
  const f = sh.filter; if (f && sel.r >= f.r && sel.r <= f.r2 && sel.c >= f.c1 && sel.c <= f.c2 && n.r1 === n.r2) n = { r1: f.r + 1, r2: f.r2, c1: f.c1, c2: f.c2 };
  else if (n.r1 === n.r2) { let maxR = 0, maxC = 0; for (const k in sh.cells) { const [c, r] = parseKey(k); if (sh.cells[k].v != null) { maxR = Math.max(maxR, r); maxC = Math.max(maxC, c); } } n = { r1: 1, r2: maxR, c1: 0, c2: maxC }; }
  if (n.r2 <= n.r1) return; snap();
  const rows = []; for (let r = n.r1; r <= n.r2; r++) { const row = []; for (let c = n.c1; c <= n.c2; c++) row.push(sh.cells[key(c, r)] || null); rows.push({ row, v: sh.cells[key(col, r)] ? eng.value(si, col, r) : null }); }
  rows.sort((a, b) => { const x = a.v, y = b.v; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true }); return desc ? -r : r; });
  rows.forEach((o, i) => o.row.forEach((x, j) => { const k = key(n.c1 + j, n.r1 + i); if (x) sh.cells[k] = x; else delete sh.cells[k]; }));
  paint(); paintSel(); T.changed(); T.toast('Sorted by column ' + colName(col));
}
function autoSum(fn = 'SUM') {
  const r = sel.r, c = sel.c; let top = r - 1; while (top >= 0 && typeof eng.value(si, c, top) === 'number') top--;
  let src;
  if (top < r - 1) src = `${key(c, top + 1)}:${key(c, r - 1)}`;
  else { let left = c - 1; while (left >= 0 && typeof eng.value(si, left, r) === 'number') left--; if (left < c - 1) src = `${key(left + 1, r)}:${key(c - 1, r)}`; }
  if (!src) { startEdit(`=${fn}(`); return; }
  snap(); setRaw(r, c, `=${fn}(${src})`); paint(); paintSel(); T.changed();
}
async function find() {
  const res = await T.modal({ title: 'Find and replace', body: '<div class="field"><label>Find</label><input name="f"></div><div class="field"><label>Replace with (leave empty to just find)</label><input name="r"></div>', buttons: [{ label: 'Cancel', value: null }, { label: 'Replace all', value: 'all' }, { label: 'Find next', value: 'find', pri: true }] });
  if (!res || !res.f) return; const q = res.f.toLowerCase();
  const keys = Object.keys(sh.cells).map(k => [parseKey(k), k]).sort((a, b) => a[0][1] - b[0][1] || a[0][0] - b[0][0]);
  if (res.value === 'all') { snap(); let n = 0; keys.forEach(([, k]) => { const x = sh.cells[k]; if (typeof x.v === 'string' && x.v.toLowerCase().includes(q)) { x.v = x.v.replace(new RegExp(res.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), res.r); n++; } }); paint(); paintSel(); T.changed(); return T.toast(`Replaced in ${n} cell(s)`); }
  const hit = keys.find(([[c, r], k]) => (r > sel.r || (r === sel.r && c > sel.c)) && fmtVal(eng.value(si, c, r)).toLowerCase().includes(q)) || keys.find(([[c, r]]) => fmtVal(eng.value(si, c, r)).toLowerCase().includes(q));
  if (hit) select(hit[0][1], hit[0][0]); else T.toast('No matches');
}
/* ---------------- merges ---------------- */
const mergeAt = (r, c) => (sh.merges || []).find(m => r >= m.r && r < m.r + m.rs && c >= m.c && c < m.c + m.cs);
function applyMerges() {
  (sh.merges || []).forEach(m => { const a = tds[m.r]?.[m.c]; if (!a) return; a.colSpan = m.cs; a.rowSpan = m.rs; a.classList.add('mg');
    for (let r = m.r; r < m.r + m.rs; r++) for (let c = m.c; c < m.c + m.cs; c++) if (r !== m.r || c !== m.c) tds[r]?.[c]?.classList.add('cov'); });
}
function rebuild() { const st = grid.scrollTop, sl = grid.scrollLeft; build(); grid.scrollTop = st; grid.scrollLeft = sl; paintSel(); }
async function mergeCells() {
  const n = norm(); const ex = mergeAt(sel.r, sel.c);
  if (ex && n.r1 === ex.r && n.c1 === ex.c && n.r2 === ex.r + ex.rs - 1 && n.c2 === ex.c + ex.cs - 1) { snap(); sh.merges = sh.merges.filter(m => m !== ex); rebuild(); T.changed(); return T.toast('Cells unmerged'); }
  if (n.r1 === n.r2 && n.c1 === n.c2) return T.toast('Select two or more cells to merge');
  const others = []; for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) if ((r !== n.r1 || c !== n.c1) && rawAt(r, c)) others.push(key(c, r));
  if (others.length && !await T.confirm('Merge cells', 'Merging keeps only the top-left value. The other values will be removed.', 'Merge')) return;
  snap(); sh.merges = (sh.merges || []).filter(m => !(m.r <= n.r2 && m.r + m.rs - 1 >= n.r1 && m.c <= n.c2 && m.c + m.cs - 1 >= n.c1));
  others.forEach(k => { delete sh.cells[k].v; if (!sh.cells[k].s) delete sh.cells[k]; });
  sh.merges.push({ r: n.r1, c: n.c1, rs: n.r2 - n.r1 + 1, cs: n.c2 - n.c1 + 1 });
  const k = key(n.c1, n.r1); const x = sh.cells[k] || (sh.cells[k] = {}); x.s = { ...(x.s || {}), al: 'c', va: 'middle' };
  rebuild(); T.changed();
}

/* ---------------- freeze panes ---------------- */
function applyFreeze() {
  let st = document.getElementById('shFz'); if (!st) { st = document.createElement('style'); st.id = 'shFz'; document.head.appendChild(st); }
  const f = sh.freeze || {}, fr = Math.min(f.r || 0, sh.rows), fc = Math.min(f.c || 0, sh.cols); let css = '';
  if (fr) { const rows = tbl.tBodies[0].rows, base = rows[0].offsetTop, th = tbl.tHead.offsetHeight;
    for (let r = 0; r < fr; r++) { const top = th + rows[r].offsetTop - base; css += `#shGrid tbody tr:nth-child(${r + 1})>*{position:sticky;top:${top}px;z-index:2}#shGrid tbody tr:nth-child(${r + 1})>th{z-index:4}`; }
    css += `#shGrid tbody tr:nth-child(${fr})>*{border-bottom:2px solid #8a93a3}`; }
  if (fc) { for (let c = 0; c < fc; c++) { const left = tds[0][c].offsetLeft; css += `#shGrid tbody td:nth-child(${c + 2}),#shGrid thead th:nth-child(${c + 2}){position:sticky;left:${left}px}#shGrid tbody td:nth-child(${c + 2}){z-index:1}#shGrid thead th:nth-child(${c + 2}){z-index:3}`; }
    css += `#shGrid tbody td:nth-child(${fc + 1}),#shGrid thead th:nth-child(${fc + 1}){border-right:2px solid #8a93a3}`; }
  if (fr && fc) css += `#shGrid tbody tr:nth-child(-n+${fr})>td:nth-child(-n+${fc + 1}){z-index:3}`;
  st.textContent = css;
}
function freeze(kind) {
  snap();
  if (kind === 'row') sh.freeze = { r: 1, c: 0 }; else if (kind === 'col') sh.freeze = { r: 0, c: 1 };
  else if (kind === 'here') { if (!sel.r && !sel.c) return T.toast('Click the cell below and right of what you want to keep visible'); sh.freeze = { r: sel.r, c: sel.c }; }
  else delete sh.freeze;
  applyFreeze(); T.changed(); T.toast(sh.freeze ? `Frozen: ${sh.freeze.r} row(s), ${sh.freeze.c} column(s)` : 'Panes unfrozen');
}

/* ---------------- current region & AutoFilter ---------------- */
function region(r0, c0) {
  let r1 = r0, r2 = r0, c1 = c0, c2 = c0, grew = true, guard = 0; const has = (r, c) => r >= 0 && c >= 0 && r < sh.rows && c < sh.cols && !!rawAt(r, c);
  while (grew && guard++ < 5000) { grew = false;
    for (let c = c1 - 1; c <= c2 + 1; c++) if (has(r1 - 1, c)) { r1--; grew = true; break; }
    for (let c = c1 - 1; c <= c2 + 1; c++) if (has(r2 + 1, c)) { r2++; grew = true; break; }
    for (let r = r1 - 1; r <= r2 + 1; r++) if (has(r, c1 - 1)) { c1--; grew = true; break; }
    for (let r = r1 - 1; r <= r2 + 1; r++) if (has(r, c2 + 1)) { c2++; grew = true; break; } }
  return { r1, r2, c1, c2 };
}
function toggleFilter() {
  snap();
  if (sh.filter) { delete sh.filter; rebuild(); T.changed(); return T.toast('Filter removed'); }
  const n = norm(); const g = (n.r1 === n.r2 && n.c1 === n.c2) ? region(sel.r, sel.c) : n;
  if (g.r2 <= g.r1) { undo.pop(); return T.toast('Click inside a table that has a header row, then turn on Filter'); }
  sh.filter = { r: g.r1, c1: g.c1, c2: g.c2, r2: g.r2, crit: {} }; rebuild(); T.changed();
  T.toast('Filter on — use the ▾ arrows in the header row');
}
const cellText = (r, c) => { const x = sh.cells[key(c, r)]; return x ? fmtVal(eng.value(si, c, r), x.s?.nf, x.s?.dp) : ''; };
function applyFilterRows() {
  T.$$('.flt', grid).forEach(td => td.classList.remove('flt', 'flton'));
  const rows = tbl.tBodies[0].rows; T.$$('tr.fhide', tbl).forEach(tr => { tr.classList.remove('fhide'); });
  const f = sh.filter; if (!f) return;
  const rowHas = r => { for (let c = f.c1; c <= f.c2; c++) if (rawAt(r, c)) return true; return false; };
  while (f.r2 + 1 < sh.rows && rowHas(f.r2 + 1)) f.r2++;
  for (let c = f.c1; c <= f.c2; c++) { const td = tds[f.r]?.[c]; if (td) { td.classList.add('flt'); if (f.crit[c]) td.classList.add('flton'); } }
  const crit = Object.entries(f.crit || {}).filter(([, v]) => v);
  if (!crit.length) return;
  let hidden = 0;
  for (let r = f.r + 1; r <= f.r2; r++) { const ok = crit.every(([c, v]) => { const t = cellText(r, +c); if (v.vals) return v.vals.includes(t); if (v.text) return t.toLowerCase().includes(v.text.toLowerCase()); return true; }); if (!ok) { rows[r]?.classList.add('fhide'); hidden++; } }
  const st = T.$('#shAgg'); if (st && hidden && !st.textContent) st.textContent = `${f.r2 - f.r - hidden} of ${f.r2 - f.r} rows shown`;
}
async function filterMenu(c) {
  const f = sh.filter; if (!f) return;
  const vals = new Map(); for (let r = f.r + 1; r <= f.r2; r++) { const t = cellText(r, c); vals.set(t, (vals.get(t) || 0) + 1); }
  const list = [...vals.keys()].sort((a, b) => { const na = parseFloat(a.replace(/[$,%]/g, '')), nb = parseFloat(b.replace(/[$,%]/g, '')); return !isNaN(na) && !isNaN(nb) ? na - nb : a.localeCompare(b, undefined, { numeric: true }); });
  const cur = f.crit[c] && f.crit[c].vals ? new Set(f.crit[c].vals) : null; let sortReq = null;
  const res = await T.modal({ title: 'Filter: ' + (cellText(f.r, c) || colName(c)), body: `<div class="row-btns" style="margin-bottom:8px"><button type="button" class="btn" data-sort="0">Sort A → Z</button><button type="button" class="btn" data-sort="1">Sort Z → A</button></div>
    <div class="field"><label>Search</label><input id="fq" placeholder="Type to narrow the list"></div><label><input type="checkbox" id="fall" ${cur ? '' : 'checked'}> <b>(Select all)</b></label><div class="flt-list">${list.slice(0, 800).map((v, i) => `<label data-t="${T.esc(v.toLowerCase())}"><input type="checkbox" name="v${i}" ${!cur || cur.has(v) ? 'checked' : ''}> ${T.esc(v || '(Blanks)')} <small>${vals.get(v)}</small></label>`).join('')}</div>`,
    buttons: [{ label: 'Clear filter', value: 'clear' }, { label: 'Cancel', value: null }, { label: 'OK', value: 'ok', pri: true }],
    onOpen: fm => { const q = fm.querySelector('#fq'), all = fm.querySelector('#fall');
      q.oninput = () => { const t = q.value.toLowerCase(); fm.querySelectorAll('.flt-list label').forEach(l => { const show = !t || l.dataset.t.includes(t); l.hidden = !show; l.querySelector('input').checked = show; }); };
      all.onchange = () => fm.querySelectorAll('.flt-list label:not([hidden]) input').forEach(i => i.checked = all.checked);
      fm.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { sortReq = b.dataset.sort; fm.querySelector('.mf .btn[data-i="1"]').click(); }); } });
  if (sortReq != null) return sort(sortReq === '1', c);
  if (!res) return; snap();
  if (res.value === 'clear') delete f.crit[c];
  else { const keep = list.filter((v, i) => res['v' + i]); if (keep.length === list.length) delete f.crit[c]; else f.crit[c] = { vals: keep }; }
  paint(); paintSel(); T.changed();
}

/* ---------------- conditional formatting (live rules) ---------------- */
let cfCtx = [];
const RNG = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/;
function cfPrepare() {
  cfCtx = (sh.cf || []).map(rule => { const m = RNG.exec(rule.rng || ''); if (!m) return null; const g = { c1: colIdx(m[1]), r1: +m[2] - 1, c2: colIdx(m[3]), r2: +m[4] - 1 }; const ctx = { rule, ...g };
    if (['scale', 'bars', 'top', 'bottom', 'above', 'below', 'dup'].includes(rule.type)) { const nums = [], counts = new Map();
      for (let r = g.r1; r <= Math.min(g.r2, sh.rows - 1); r++) for (let c = g.c1; c <= Math.min(g.c2, sh.cols - 1); c++) { if (!sh.cells[key(c, r)]) continue; const v = eng.value(si, c, r); if (typeof v === 'number') nums.push(v); if (v != null && v !== '') { const k2 = String(v).toLowerCase(); counts.set(k2, (counts.get(k2) || 0) + 1); } }
      nums.sort((a, b) => a - b); ctx.nums = nums; ctx.min = nums[0]; ctx.max = nums[nums.length - 1]; ctx.avg = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0; ctx.counts = counts;
      const N = Math.max(1, Math.round(+rule.v1 || 10)); ctx.top = nums[Math.max(0, nums.length - N)]; ctx.bottom = nums[Math.min(nums.length - 1, N - 1)]; }
    return ctx; }).filter(Boolean);
}
const mixHex = (a, b, t) => { const p = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
function cfStyle(r, c) {
  let out = null;
  for (const x of cfCtx) { if (r < x.r1 || r > x.r2 || c < x.c1 || c > x.c2) continue;
    const cell = sh.cells[key(c, r)]; const v = cell ? eng.value(si, c, r) : null; const R = x.rule; const n1 = literal(R.v1), n2 = literal(R.v2); let hit = false;
    switch (R.type) {
      case 'gt': hit = typeof v === 'number' && v > n1; break; case 'lt': hit = typeof v === 'number' && v < n1; break;
      case 'ge': hit = typeof v === 'number' && v >= n1; break; case 'le': hit = typeof v === 'number' && v <= n1; break;
      case 'between': hit = typeof v === 'number' && v >= Math.min(n1, n2) && v <= Math.max(n1, n2); break;
      case 'eq': hit = v != null && v !== '' && (typeof v === 'number' ? v === n1 : String(v).toLowerCase() === String(R.v1 ?? '').toLowerCase()); break;
      case 'text': hit = v != null && v !== '' && String(v).toLowerCase().includes(String(R.v1 || '').toLowerCase()); break;
      case 'blank': hit = v == null || v === ''; break;
      case 'dup': hit = v != null && v !== '' && (x.counts.get(String(v).toLowerCase()) || 0) > 1; break;
      case 'top': hit = typeof v === 'number' && x.nums.length > 0 && v >= x.top; break; case 'bottom': hit = typeof v === 'number' && x.nums.length > 0 && v <= x.bottom; break;
      case 'above': hit = typeof v === 'number' && v > x.avg; break; case 'below': hit = typeof v === 'number' && v < x.avg; break;
      case 'scale': if (typeof v === 'number' && x.max > x.min) { const t = (v - x.min) / (x.max - x.min); const lo = R.lo || '#f8696b', mid = R.mid || '#ffeb84', hi = R.hi || '#63be7b'; out = { ...(out || {}), bg: t < .5 ? mixHex(lo, mid, t * 2) : mixHex(mid, hi, (t - .5) * 2) }; } continue;
      case 'bars': if (typeof v === 'number' && x.max > 0) out = { ...(out || {}), bar: R.bg || '#8fb3e8', pct: Math.max(0, Math.min(100, v / x.max * 100)) }; continue;
    }
    if (hit) out = { ...(out || {}), bg: R.bg || out?.bg, fg: R.fg || out?.fg };
  }
  return out;
}
const CF_TYPES = [['gt', 'Greater than'], ['lt', 'Less than'], ['between', 'Between'], ['eq', 'Equal to'], ['text', 'Text contains'], ['dup', 'Duplicate values'], ['top', 'Top N values'], ['bottom', 'Bottom N values'], ['above', 'Above average'], ['below', 'Below average'], ['blank', 'Blank cells'], ['scale', 'Colour scale (red → green)'], ['bars', 'Data bars']];
const cfDesc = R => { const t = (CF_TYPES.find(x => x[0] === R.type) || [, R.type])[1]; return `${R.rng}: ${t}${['gt', 'lt', 'eq', 'text', 'top', 'bottom'].includes(R.type) ? ' ' + (R.v1 ?? '') : ''}${R.type === 'between' ? ` ${R.v1} and ${R.v2}` : ''}`; };
async function condFormat() {
  let n = norm(); if (n.r1 === n.r2 && n.c1 === n.c2) { const g = region(sel.r, sel.c); n = g.r2 > g.r1 ? { ...g, r1: g.r1 + (typeof eng.value(si, g.c1, g.r1) === 'string' ? 1 : 0) } : n; }
  const rng = `${key(n.c1, n.r1)}:${key(n.c2, n.r2)}`;
  const listHTML = () => (sh.cf || []).length ? (sh.cf || []).map((R, i) => `<div class="cf-rule"><span class="sw" style="background:${R.type === 'scale' ? 'linear-gradient(90deg,#f8696b,#ffeb84,#63be7b)' : R.type === 'bars' ? 'linear-gradient(90deg,#8fb3e8 60%,transparent 60%)' : R.bg || '#fff'};color:${R.fg || '#000'}">Ab</span><span class="d"></span><button type="button" class="rb" data-del="${i}">Delete</button></div>`).join('') : '<p class="note">No rules on this sheet yet.</p>';
  const res = await T.modal({ title: 'Conditional formatting', wide: true, body: `<h4 style="margin:0 0 6px">Rules on this sheet</h4><div id="cfList">${listHTML()}</div>
    <h4 style="margin:14px 0 6px">New rule</h4><div class="row2"><div class="field"><label>Apply to</label><input name="rng" value="${rng}"></div><div class="field"><label>Format cells that are</label><select name="type">${CF_TYPES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div></div>
    <div class="row2"><div class="field"><label>Value</label><input name="v1" placeholder="e.g. 100, or text"></div><div class="field"><label>And (for Between)</label><input name="v2"></div></div>
    <div class="row2"><div class="field"><label>Fill colour</label><input type="color" name="bg" value="#ffc7ce"></div><div class="field"><label>Text colour</label><input type="color" name="fg" value="#9c0006"></div></div><p class="note">Rules stay live: they update as your numbers change, and later rules win when two apply.</p>`,
    buttons: [{ label: 'Close', value: null }, { label: 'Add rule', value: 'add', pri: true }],
    onOpen: fm => { const paintList = () => { fm.querySelector('#cfList').innerHTML = listHTML(); fm.querySelectorAll('.cf-rule .d').forEach((d, i) => d.textContent = cfDesc(sh.cf[i])); }; paintList();
      fm.querySelector('#cfList').onclick = e => { const b = e.target.closest('[data-del]'); if (!b) return; snap(); sh.cf.splice(+b.dataset.del, 1); paintList(); paint(); T.changed(); }; } });
  if (!res || res.value !== 'add') return;
  const R = { rng: res.rng.toUpperCase().replace(/\$/g, '').trim(), type: res.type, v1: res.v1, v2: res.v2 };
  if (!RNG.test(R.rng)) { const one = /^([A-Z]+)(\d+)$/.exec(R.rng); if (one) R.rng = R.rng + ':' + R.rng; else return T.toast('Use a range like B2:B20'); }
  if (!['scale', 'bars'].includes(R.type)) { R.bg = res.bg; R.fg = res.fg; }
  if (R.type === 'bars') R.bg = '#8fb3e8';
  snap(); (sh.cf ||= []).push(R); paint(); paintSel(); T.changed(); T.toast('Rule added');
}

/* ---------------- pivot tables ---------------- */
async function pivotDialog() {
  let g = norm(); if (g.r1 === g.r2 && g.c1 === g.c2) g = region(sel.r, sel.c);
  if (g.r2 - g.r1 < 1) return T.toast('Click inside a table with a header row first');
  const head = []; for (let c = g.c1; c <= g.c2; c++) head.push(fmtVal(eng.value(si, c, g.r1)) || colName(c));
  let vi = head.length - 1; for (let i = head.length - 1; i >= 0; i--) if (typeof eng.value(si, g.c1 + i, g.r1 + 1) === 'number') { vi = i; break; }
  const opt = sel0 => head.map((h, i) => `<option value="${i}" ${i === sel0 ? 'selected' : ''}>${T.esc(h)}</option>`).join('');
  const r = await T.modal({ title: 'Create a PivotTable', body: `<p class="note" style="margin-top:0">Summarizes ${key(g.c1, g.r1)}:${key(g.c2, g.r2)} on “${T.esc(sh.name)}” into a new sheet. Press <b>Refresh pivot</b> (Data tab) after the data changes.</p>
    <div class="row2"><div class="field"><label>Rows (group by)</label><select name="ri">${opt(0)}</select></div><div class="field"><label>Columns (optional)</label><select name="ci"><option value="-1">(none)</option>${opt(-1)}</select></div></div>
    <div class="row2"><div class="field"><label>Values</label><select name="vi">${opt(vi)}</select></div><div class="field"><label>Summarize by</label><select name="agg"><option value="sum">Sum</option><option value="count">Count</option><option value="avg">Average</option><option value="min">Min</option><option value="max">Max</option></select></div></div>`,
    buttons: [{ label: 'Cancel', value: null }, { label: 'Create', value: 1, pri: true }] });
  if (!r) return;
  const def = { src: sh.name, rng: `${key(g.c1, g.r1)}:${key(g.c2, g.r2)}`, ri: +r.ri, ci: +r.ci, vi: +r.vi, agg: r.agg };
  snap(); let n = 1; while (book.sheets.some(x => x.name === 'Pivot ' + n)) n++;
  const ns = blankSheet('Pivot ' + n); ns.pivot = def; book.sheets.push(ns); computePivot(ns); switchSheet(book.sheets.length - 1); T.changed();
}
function computePivot(target) {
  const def = target.pivot; const srcI = book.sheets.findIndex(x => x.name === def.src); if (srcI < 0) return T.toast('The source sheet “' + def.src + '” is gone');
  const m = RNG.exec(def.rng); const c1 = colIdx(m[1]), r1 = +m[2] - 1, c2 = colIdx(m[3]); let r2 = +m[4] - 1;
  const src = book.sheets[srcI]; const hasRow = r => { for (let c = c1; c <= c2; c++) { const x = src.cells[key(c, r)]; if (x && x.v != null && x.v !== '') return true; } return false; }; while (hasRow(r2 + 1)) r2++;
  eng.clear(); const vals = eng.rangeVals(srcI, c1, r1, c2, r2); const head = vals[0].map((h, i) => fmtVal(h) || colName(c1 + i)); const body = vals.slice(1).filter(row => row.some(x => x != null && x !== ''));
  const lab = v => v == null || v === '' ? '(blank)' : fmtVal(v);
  const cal = k => { const l = k.toLowerCase(); for (const L of [MONTHS, DAYS]) { const i = L.findIndex(m => m.toLowerCase() === l || m.slice(0, 3).toLowerCase() === l); if (i >= 0) return i; } return -1; };
  const sortKeys = arr => { const u = [...new Set(arr)]; if (u.length > 1 && u.every(k => cal(k) >= 0)) return u.sort((a, b) => cal(a) - cal(b)); return u.sort((a, b) => { const na = parseFloat(a), nb = parseFloat(b); return !isNaN(na) && !isNaN(nb) && String(na) === a && String(nb) === b ? na - nb : a.localeCompare(b, undefined, { numeric: true }); }); };
  const rk = sortKeys(body.map(row => lab(row[def.ri]))), ck = def.ci >= 0 ? sortKeys(body.map(row => lab(row[def.ci]))) : [];
  const acc = new Map(); const add = (k, v) => { let a = acc.get(k); if (!a) acc.set(k, a = { s: 0, n: 0, cnt: 0, mn: Infinity, mx: -Infinity }); if (v != null && v !== '') a.cnt++; if (typeof v === 'number') { a.s += v; a.n++; a.mn = Math.min(a.mn, v); a.mx = Math.max(a.mx, v); } };
  body.forEach(row => { const R = lab(row[def.ri]), C = def.ci >= 0 ? lab(row[def.ci]) : '', v = row[def.vi]; add(R + '\u0001' + C, v); add(R + '\u0001*', v); add('*\u0001' + C, v); add('*\u0001*', v); });
  const out = k => { const a = acc.get(k); if (!a) return ''; switch (def.agg) { case 'count': return a.cnt; case 'avg': return a.n ? a.s / a.n : ''; case 'min': return a.n ? a.mn : ''; case 'max': return a.n ? a.mx : ''; default: return a.s; } };
  const aggName = { sum: 'Sum', count: 'Count', avg: 'Average', min: 'Min', max: 'Max' }[def.agg];
  const allInt = body.every(row => typeof row[def.vi] !== 'number' || Number.isInteger(row[def.vi]));
  const nf = def.agg === 'count' ? 'int' : def.agg === 'avg' || !allInt ? 'num' : 'int';
  target.cells = {}; const put = (c, r, v, st) => { const cell = {}; if (v !== '' && v != null) cell.v = typeof v === 'number' ? String(+v.toFixed(10)) : String(v); if (st) cell.s = st; if (cell.v != null || cell.s) target.cells[key(c, r)] = cell; };
  const H = { b: true, bg: '#d9efe3' }, TOT = { b: true, bg: '#eef1f4' };
  put(0, 0, `${aggName} of ${head[def.vi]}${def.ci >= 0 ? ' by ' + head[def.ci] : ''}`, { b: true, fs: 15 });
  put(0, 1, head[def.ri], H); ck.forEach((k, j) => put(1 + j, 1, k, { ...H, al: 'r' })); put(1 + ck.length, 1, def.ci >= 0 ? 'Grand Total' : `${aggName} of ${head[def.vi]}`, { ...H, al: 'r' });
  rk.forEach((k, i) => { put(0, 2 + i, k); ck.forEach((c, j) => put(1 + j, 2 + i, out(k + '\u0001' + c), { nf })); put(1 + ck.length, 2 + i, out(k + '\u0001*'), { nf, b: def.ci >= 0 }); });
  const tr = 2 + rk.length; put(0, tr, 'Grand Total', TOT); ck.forEach((c, j) => put(1 + j, tr, out('*\u0001' + c), { ...TOT, nf })); put(1 + ck.length, tr, out('*\u0001*'), { ...TOT, nf });
  target.colW = { 0: 170 }; target.rows = Math.max(100, tr + 20); target.cols = Math.max(26, ck.length + 4); target.freeze = { r: 2, c: 1 };
}
function refreshPivot() { if (!sh.pivot) return T.toast('This sheet is not a pivot table. Make one from the Insert tab.'); snap(); computePivot(sh); rebuild(); T.changed(); T.toast('Pivot refreshed'); }

/* ---------------- fill handle & series ---------------- */
let fillEl = null, ddEl = null;
function placeFill() {
  if (!fillEl || !fillEl.isConnected) { fillEl = document.createElement('div'); fillEl.id = 'shFill'; fillEl.title = 'Drag to fill: copies, or continues a series (1, 2, 3 · Jan, Feb · Mon, Tue · dates · Item 1, Item 2)'; fillEl.addEventListener('mousedown', startFillDrag); grid.appendChild(fillEl); }
  const n = norm(); let td = tds[n.r2]?.[n.c2]; const m = mergeAt(n.r2, n.c2); if (m) td = tds[m.r][m.c];
  if (!td || editing || n.r2 - n.r1 > 2000 || n.c2 - n.c1 > 200 || td.closest('tr.fhide')) { fillEl.hidden = true; return; }
  fillEl.hidden = false; fillEl.style.left = (td.offsetLeft + td.offsetWidth - 4) + 'px'; fillEl.style.top = (td.offsetTop + td.offsetHeight - 4) + 'px';
}
function startFillDrag(e) {
  e.preventDefault(); e.stopPropagation(); commitIfEditing(); const n = norm(); let target = null, pre = [];
  const clear = () => { pre.forEach(td => td.classList.remove('fillpre')); pre = []; };
  const mv = ev => { const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('td'); const gr = grid.getBoundingClientRect(); if (ev.clientY > gr.bottom - 24) grid.scrollTop += 24; if (ev.clientX > gr.right - 24) grid.scrollLeft += 24; if (ev.clientY < gr.top + 30) grid.scrollTop -= 24; if (!el || !grid.contains(el)) return;
    const r = +el.dataset.r, c = +el.dataset.c; const dr = r > n.r2 ? r - n.r2 : r < n.r1 ? r - n.r1 : 0, dc = c > n.c2 ? c - n.c2 : c < n.c1 ? c - n.c1 : 0;
    clear(); if (!dr && !dc) { target = null; return; }
    target = Math.abs(dr) >= Math.abs(dc) ? { dir: dr > 0 ? 'down' : 'up', count: Math.abs(dr) } : { dir: dc > 0 ? 'right' : 'left', count: Math.abs(dc) };
    const g = target.dir === 'down' ? { r1: n.r2 + 1, r2: n.r2 + target.count, c1: n.c1, c2: n.c2 } : target.dir === 'up' ? { r1: n.r1 - target.count, r2: n.r1 - 1, c1: n.c1, c2: n.c2 } : target.dir === 'right' ? { r1: n.r1, r2: n.r2, c1: n.c2 + 1, c2: n.c2 + target.count } : { r1: n.r1, r2: n.r2, c1: n.c1 - target.count, c2: n.c1 - 1 };
    for (let r2 = Math.max(0, g.r1); r2 <= g.r2; r2++) for (let c2 = Math.max(0, g.c1); c2 <= g.c2; c2++) { const t = tds[r2]?.[c2]; if (t) { t.classList.add('fillpre'); pre.push(t); } } };
  const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); clear(); if (target) fillSeries(n, target.dir, target.count); };
  addEventListener('mousemove', mv); addEventListener('mouseup', up);
}
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
function seriesGen(src, fwd) {
  const raws = src.map(x => x && x.v != null ? String(x.v) : '');
  if (!raws.length || raws.some(v => v === '' || v[0] === '=')) return null;
  const n = raws.length, isDate = src.every(x => x && x.s && x.s.nf === 'date') || raws.every(looksDate), lits = raws.map(literal);
  if (lits.every(v => typeof v === 'number')) { if (n === 1 && !isDate) return null; const step = n === 1 ? 1 : (lits[n - 1] - lits[0]) / (n - 1); return k => ({ v: String(+(fwd ? lits[n - 1] + step * k : lits[0] - step * k).toFixed(10)), nf: isDate ? 'date' : null }); }
  for (const list of [MONTHS, DAYS]) {
    const idx = raws.map(v => list.findIndex(m => m.toLowerCase() === v.toLowerCase() || m.slice(0, 3).toLowerCase() === v.toLowerCase()));
    if (idx.every(i => i >= 0)) { const short = raws[0].length <= 3, up2 = raws[0] === raws[0].toUpperCase(), low = raws[0] === raws[0].toLowerCase(); const step = n === 1 ? 1 : Math.round((idx[n - 1] - idx[0]) / (n - 1)) || 1; const L = list.length;
      return k => { const i = (((fwd ? idx[n - 1] + step * k : idx[0] - step * k) % L) + L) % L; let t = list[i]; if (short) t = t.slice(0, 3); if (up2) t = t.toUpperCase(); else if (low) t = t.toLowerCase(); return { v: t }; }; }
  }
  const mm = raws.map(v => /^(.*?)(\d+)(\D*)$/.exec(v));
  if (mm.every(Boolean) && mm.every(m => m[1] === mm[0][1] && m[3] === mm[0][3])) { const ns = mm.map(m => +m[2]), pad = mm[0][2].length > 1 && mm[0][2][0] === '0' ? mm[0][2].length : 0; const step = n === 1 ? 1 : ((ns[n - 1] - ns[0]) / (n - 1)) || 1;
    return k => { const x = Math.round(fwd ? ns[n - 1] + step * k : ns[0] - step * k); return { v: mm[0][1] + (pad ? String(Math.max(0, x)).padStart(pad, '0') : x) + mm[0][3] }; }; }
  return null;
}
function fillSeries(n, dir, count) {
  snap(); const vert = dir === 'down' || dir === 'up', fwd = dir === 'down' || dir === 'right';
  if (dir === 'up') count = Math.min(count, n.r1); if (dir === 'left') count = Math.min(count, n.c1); if (count <= 0) return;
  for (const L of (vert ? span(n.c1, n.c2) : span(n.r1, n.r2))) {
    const pos = vert ? span(n.r1, n.r2).map(r => [r, L]) : span(n.c1, n.c2).map(c => [L, c]);
    const src = pos.map(([r, c]) => sh.cells[key(c, r)] || null); const gen = seriesGen(src, fwd);
    for (let k = 1; k <= count; k++) {
      const [tr, tc] = vert ? [fwd ? n.r2 + k : n.r1 - k, L] : [L, fwd ? n.c2 + k : n.c1 - k]; ensure(tr, tc);
      const i = fwd ? (k - 1) % src.length : src.length - 1 - ((k - 1) % src.length); const [sr, sc] = pos[i];
      const v = gen ? gen(k) : null;
      if (!v) copyCell(sr, sc, tr, tc); else { const base = src[i] ? structuredClone(src[i]) : {}; base.v = v.v; if (v.nf) base.s = { ...(base.s || {}), nf: v.nf }; sh.cells[key(tc, tr)] = base; }
    }
  }
  if (dir === 'down') sel.r2 = n.r2 + count; else if (dir === 'up') { sel.r1 = n.r1 - count; sel.r2 = n.r2; } else if (dir === 'right') sel.c2 = n.c2 + count; else { sel.c1 = n.c1 - count; sel.c2 = n.c2; }
  paint(); paintSel(); T.changed();
}

/* ---------------- dropdown lists (data validation) ---------------- */
function placeDD() {
  if (!ddEl || !ddEl.isConnected) { ddEl = document.createElement('button'); ddEl.type = 'button'; ddEl.id = 'shDD'; ddEl.textContent = '▾'; ddEl.tabIndex = -1; ddEl.title = 'Pick from the list (Alt+↓)'; ddEl.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); openDD(); }); grid.appendChild(ddEl); }
  const s2 = sh.cells[key(sel.c, sel.r)]?.s; if (!s2 || !s2.list || editing) { ddEl.hidden = true; return; }
  const td = tds[sel.r][sel.c]; ddEl.hidden = false; ddEl.style.left = (td.offsetLeft + td.offsetWidth - 20) + 'px'; ddEl.style.top = (td.offsetTop + 1) + 'px'; ddEl.style.height = (td.offsetHeight - 2) + 'px';
}
function openDD() {
  const s2 = sh.cells[key(sel.c, sel.r)]?.s; if (!s2 || !s2.list) return; const r = sel.r, c = sel.c; placeDD();
  T.menu(ddEl, [...s2.list.map(v => ({ label: v, fn: () => { snap(); setRaw(r, c, v); paint(); paintSel(); T.changed(); grid.focus(); } })), '-', { label: 'Clear', fn: () => { snap(); setRaw(r, c, ''); paint(); paintSel(); T.changed(); grid.focus(); } }]);
}
async function dropdownDialog() {
  const cur = sh.cells[key(sel.c, sel.r)]?.s?.list || [];
  const r = await T.modal({ title: 'Dropdown list', body: `<p class="note" style="margin-top:0">People pick from this list in the selected cells; anything else is refused.</p><div class="field"><label>Choices (one per line, or separated by commas)</label><textarea name="v" style="font-family:inherit;font-size:15px">${T.esc(cur.join('\n'))}</textarea></div><div class="field"><label>…or take the choices from a range</label><input name="rng" placeholder="e.g. H2:H10"></div>`, buttons: [{ label: 'Remove dropdown', value: 'rm' }, { label: 'Cancel', value: null }, { label: 'Apply', value: 'ok', pri: true }] });
  if (!r) return; let list = [];
  if (r.value === 'ok') { if (r.rng && RNG.test(r.rng.toUpperCase())) { const m = RNG.exec(r.rng.toUpperCase()); eng.rangeVals(si, colIdx(m[1]), +m[2] - 1, colIdx(m[3]), +m[4] - 1).flat().forEach(v => { if (v != null && v !== '') list.push(fmtVal(v)); }); } else list = r.v.split(/[\n,]/).map(x => x.trim()).filter(Boolean); list = [...new Set(list)]; if (!list.length) return T.toast('Add at least one choice'); }
  const n = norm(); snap();
  for (let rr = n.r1; rr <= n.r2; rr++) for (let c = n.c1; c <= n.c2; c++) { const k = key(c, rr); const x = sh.cells[k] || (sh.cells[k] = {}); x.s = { ...(x.s || {}) }; if (list.length) x.s.list = list; else delete x.s.list; if (!Object.keys(x.s).length) delete x.s; if (x.v == null && !x.s) delete sh.cells[k]; }
  paint(); paintSel(); T.changed(); T.toast(list.length ? `Dropdown with ${list.length} choices added` : 'Dropdown removed');
}

/* ---------------- notes, borders, decimals, Format Cells ---------------- */
async function noteDialog() {
  const k = key(sel.c, sel.r); const cur = sh.cells[k]?.s?.note || '';
  const r = await T.modal({ title: 'Note for ' + k, body: `<div class="field"><textarea name="t" style="font-family:inherit;font-size:15px;min-height:120px" placeholder="Type a note — it shows when you point at the cell">${T.esc(cur)}</textarea></div>`, buttons: [...(cur ? [{ label: 'Delete note', value: 'del', danger: true }] : []), { label: 'Cancel', value: null }, { label: 'Save', value: 'ok', pri: true }] });
  if (!r) return; snap(); const x = sh.cells[k] || (sh.cells[k] = {}); x.s = { ...(x.s || {}) };
  if (r.value === 'del' || !r.t.trim()) delete x.s.note; else x.s.note = r.t.trim();
  if (!Object.keys(x.s).length) delete x.s; if (x.v == null && !x.s) delete sh.cells[k]; paint(); paintSel(); T.changed();
}
function applyBorders(kind) {
  const n = norm(); snap();
  for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) { const k = key(c, r); const x = sh.cells[k] || (sh.cells[k] = {}); const s2 = x.s = { ...(x.s || {}) }; delete s2.bd;
    const e = { t: r === n.r1, b: r === n.r2, l: c === n.c1, r: c === n.c2 };
    if (kind === 'none') { delete s2.bt; delete s2.bb; delete s2.bl; delete s2.br; }
    if (kind === 'all') s2.bt = s2.bb = s2.bl = s2.br = 1;
    if (kind === 'outside' || kind === 'thick') { const w = kind === 'thick' ? 2 : 1; if (e.t) s2.bt = w; if (e.b) s2.bb = w; if (e.l) s2.bl = w; if (e.r) s2.br = w; }
    if (kind === 'bottom' && e.b) s2.bb = 1; if (kind === 'top' && e.t) s2.bt = 1; if (kind === 'thickbottom' && e.b) s2.bb = 2; if (kind === 'double' && e.b) s2.bb = 3; if (kind === 'topbottom') { if (e.t) s2.bt = 1; if (e.b) s2.bb = 2; }
    if (!Object.keys(s2).length) delete x.s; if (x.v == null && !x.s) delete sh.cells[k]; }
  paint(); paintSel(); T.changed();
}
function borderMenu(anchor) { T.menu(anchor, [['all', 'All borders'], ['outside', 'Outside borders'], ['thick', 'Thick outside borders'], ['bottom', 'Bottom border'], ['top', 'Top border'], ['thickbottom', 'Thick bottom border'], ['double', 'Double bottom (totals)'], ['topbottom', 'Top and thick bottom'], ['none', 'No border']].map(([k, l]) => ({ label: l, fn: () => applyBorders(k) }))); }
function decimals(d) {
  const n = norm(); snap();
  for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) { const k = key(c, r); const x = sh.cells[k]; if (!x || x.v == null) continue; const v = eng.value(si, c, r); if (typeof v !== 'number') continue;
    const s2 = x.s = { ...(x.s || {}) }; const base = s2.dp != null ? s2.dp : s2.nf === 'num' || s2.nf === 'cur' ? 2 : s2.nf === 'int' ? 0 : (String(v).split('.')[1] || '').length;
    s2.dp = Math.max(0, Math.min(10, base + d)); if (!s2.nf || s2.nf === 'int') s2.nf = s2.nf === 'int' ? 'num' : 'fix'; }
  paint(); paintSel(); T.changed();
}
async function formatDialog() {
  const s0 = sh.cells[key(sel.c, sel.r)]?.s || {};
  const r = await T.modal({ title: 'Format cells', wide: true, body: `<div class="row2"><div class="field"><label>Number</label><select name="nf">${[['', 'General'], ['num', 'Number 1,234.00'], ['fix', 'Fixed 1234.0'], ['int', 'Whole 1,234'], ['cur', 'Currency $'], ['pct', 'Percent %'], ['date', 'Date'], ['time', 'Time'], ['text', 'Text']].map(([v, l]) => `<option value="${v}" ${(s0.nf || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div class="field"><label>Decimal places</label><input name="dp" type="number" min="0" max="10" value="${s0.dp ?? ''}" placeholder="auto"></div></div>
    <div class="row2"><div class="field"><label>Horizontal align</label><select name="al">${[['', 'General'], ['l', 'Left'], ['c', 'Center'], ['r', 'Right']].map(([v, l]) => `<option value="${v}" ${(s0.al || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div class="field"><label>Vertical align</label><select name="va">${[['', 'Middle'], ['top', 'Top'], ['bottom', 'Bottom']].map(([v, l]) => `<option value="${v}" ${(s0.va || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <div class="row2"><div class="field"><label>Font</label><select name="ff">${['', 'Figtree', 'Arial', 'Georgia', 'Source Serif 4', 'IBM Plex Mono', 'Courier New'].map(f => `<option value="${f}" ${(s0.ff || '') === f ? 'selected' : ''}>${f || 'Default'}</option>`).join('')}</select></div><div class="field"><label>Size (px)</label><input name="fs" type="number" min="8" max="72" value="${s0.fs || ''}" placeholder="13"></div></div>
    <div class="row2"><div class="field"><label>Fill</label><input type="color" name="bg" value="${s0.bg || '#ffffff'}"></div><div class="field"><label>Text colour</label><input type="color" name="fg" value="${s0.fg || '#1b1e24'}"></div></div>
    <label><input type="checkbox" name="b" ${s0.b ? 'checked' : ''}> Bold</label> &nbsp; <label><input type="checkbox" name="i" ${s0.i ? 'checked' : ''}> Italic</label> &nbsp; <label><input type="checkbox" name="u" ${s0.u ? 'checked' : ''}> Underline</label> &nbsp; <label><input type="checkbox" name="w" ${s0.w ? 'checked' : ''}> Wrap text</label> &nbsp; <label><input type="checkbox" name="nofill" ${s0.bg ? '' : 'checked'}> No fill</label>`,
    buttons: [{ label: 'Cancel', value: null }, { label: 'Apply', value: 1, pri: true }] });
  if (!r) return; const n = norm(); snap();
  for (let rr = n.r1; rr <= n.r2; rr++) for (let c = n.c1; c <= n.c2; c++) { const k = key(c, rr); const x = sh.cells[k] || (sh.cells[k] = {}); const s2 = x.s = { ...(x.s || {}) };
    const set = (p, v) => { if (v === '' || v == null || v === false) delete s2[p]; else s2[p] = v; };
    set('nf', r.nf); set('dp', r.dp === '' ? null : Math.max(0, Math.min(10, +r.dp))); set('al', r.al); set('va', r.va); set('ff', r.ff); set('fs', r.fs ? +r.fs : null); set('b', r.b); set('i', r.i); set('u', r.u); set('w', r.w);
    set('bg', r.nofill ? null : r.bg); set('fg', r.fg === '#1b1e24' ? null : r.fg);
    if (!Object.keys(s2).length) delete x.s; if (x.v == null && !x.s) delete sh.cells[k]; }
  paint(); paintSel(); T.changed();
}
/* ---------------- charts ---------------- */
const PAL = ['#138a5b', '#3f51e0', '#e2552d', '#c98a0b', '#7b4fd6', '#0f8aa8', '#c2185b', '#5d6470'];
function chartData(ch) {
  const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(ch.rng); if (!m) return null;
  const c1 = colIdx(m[1]), r1 = +m[2] - 1, c2 = colIdx(m[3]), r2 = +m[4] - 1;
  const v = eng.rangeVals(si, c1, r1, c2, r2);
  const hasLabels = v.some(row => typeof row[0] === 'string') && v[0].length > 1;
  const hasHead = v.length > 1 && v[0].slice(hasLabels ? 1 : 0).some(x => typeof x === 'string');
  const body = hasHead ? v.slice(1) : v;
  const labels = body.map((row, i) => hasLabels ? fmtVal(row[0]) : String(i + 1));
  const series = [];
  for (let j = hasLabels ? 1 : 0; j < v[0].length; j++) series.push({ name: hasHead ? fmtVal(v[0][j]) : 'Series ' + (series.length + 1), vals: body.map(row => typeof row[j] === 'number' ? row[j] : 0) });
  return { labels, series };
}
function charts(update) {
  const layer = T.$('#shCharts'); if (!layer) return;
  if (!update || layer.children.length !== sh.charts.length) {
    layer.innerHTML = sh.charts.map((ch, i) => `<div class="chart" data-i="${i}" style="left:${ch.x}px;top:${ch.y}px;width:${ch.w}px;height:${ch.h}px"><div class="ch"><span></span><button type="button" data-a="type" title="Change chart type">Type</button><button type="button" data-a="edit" title="Edit title & range">Edit</button><button type="button" data-a="del" title="Delete chart">✕</button></div><div class="cb"><svg></svg></div><div class="cr"></div></div>`).join('');
    T.$$('.chart', layer).forEach((el, i) => { wireChart(el, i); const ro = new ResizeObserver(() => drawChart(el, sh.charts[i])); ro.observe(el.querySelector('.cb')); });
  }
  T.$$('.chart', layer).forEach((el, i) => drawChart(el, sh.charts[i]));
}
function wireChart(el, i) {
  const ch = sh.charts[i];
  el.querySelector('.ch').onmousedown = e => { if (e.target.closest('button')) return; e.preventDefault(); const x0 = e.clientX - ch.x, y0 = e.clientY - ch.y; const mv = ev => { ch.x = Math.max(0, ev.clientX - x0); ch.y = Math.max(0, ev.clientY - y0); el.style.left = ch.x + 'px'; el.style.top = ch.y + 'px'; }; const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); T.changed(); }; addEventListener('mousemove', mv); addEventListener('mouseup', up); };
  el.querySelector('.cr').onmousedown = e => { e.preventDefault(); e.stopPropagation(); const x0 = e.clientX, y0 = e.clientY, w0 = ch.w, h0 = ch.h; const mv = ev => { ch.w = Math.max(220, w0 + ev.clientX - x0); ch.h = Math.max(160, h0 + ev.clientY - y0); el.style.width = ch.w + 'px'; el.style.height = ch.h + 'px'; }; const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); T.changed(); }; addEventListener('mousemove', mv); addEventListener('mouseup', up); };
  el.querySelector('.ch').onclick = async e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'del') { sh.charts.splice(i, 1); charts(); T.changed(); }
    if (a === 'type') T.menu(e.target, ['bar', 'column', 'line', 'area', 'pie'].map(t => ({ label: t[0].toUpperCase() + t.slice(1), fn: () => { ch.type = t; drawChart(el, ch); T.changed(); } })));
    if (a === 'edit') { const r = await T.modal({ title: 'Edit chart', body: `<div class="field"><label>Title</label><input name="t" value="${T.esc(ch.title)}"></div><div class="field"><label>Data range</label><input name="r" value="${T.esc(ch.rng)}"></div>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Save', value: 1, pri: true }] }); if (r) { ch.title = r.t; ch.rng = r.r.toUpperCase().replace(/\$/g, ''); drawChart(el, ch); T.changed(); } }
  };
}
function drawChart(el, ch) {
  if (!ch) return; el.querySelector('.ch span').textContent = ch.title || 'Chart';
  const s = el.querySelector('svg'), W = s.clientWidth, H = s.clientHeight; if (!W || !H) return;
  const d = chartData(ch); if (!d || !d.series.length) { s.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="#888" font-size="13">No numbers in ${T.esc(ch.rng)}</text>`; return; }
  const ink = getComputedStyle(document.body).color, muted = '#8a909c';
  if (ch.type === 'pie') {
    const vals = d.series[0].vals.map(v => Math.max(0, v)), tot = vals.reduce((a, b) => a + b, 0) || 1;
    const R = Math.min(W * .55, H) / 2 - 14, cx = R + 14, cy = H / 2; let a = -Math.PI / 2, out = '';
    vals.forEach((v, i) => { const b = a + v / tot * Math.PI * 2; const large = b - a > Math.PI ? 1 : 0; out += vals.length === 1 ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${PAL[0]}"/>` : `<path d="M${cx},${cy} L${cx + R * Math.cos(a)},${cy + R * Math.sin(a)} A${R},${R} 0 ${large} 1 ${cx + R * Math.cos(b)},${cy + R * Math.sin(b)}Z" fill="${PAL[i % PAL.length]}" stroke="var(--panel)" stroke-width="2"><title>${T.esc(d.labels[i])}: ${fmtGeneral(v)}</title></path>`; a = b; });
    out += d.labels.slice(0, Math.floor((H - 10) / 20)).map((l, i) => `<rect x="${cx + R + 20}" y="${14 + i * 20}" width="11" height="11" rx="2" fill="${PAL[i % PAL.length]}"/><text x="${cx + R + 36}" y="${24 + i * 20}" font-size="12" fill="${ink}">${T.esc(l.slice(0, 18))} · ${Math.round(vals[i] / tot * 100)}%</text>`).join('');
    s.innerHTML = out; return;
  }
  const all = d.series.flatMap(x => x.vals); let mx = Math.max(0, ...all), mn = Math.min(0, ...all); if (mx === mn) mx = mn + 1;
  const step = niceStep((mx - mn) / 5); mx = Math.ceil(mx / step) * step; mn = Math.floor(mn / step) * step;
  const horiz = ch.type === 'bar';
  const legendH = d.series.length > 1 ? 20 : 0, L = horiz ? Math.min(110, W * .3) : 46, R = 12, Tp = 10 + legendH, B = horiz ? 22 : 34;
  const pw = W - L - R, ph = H - Tp - B; let out = '';
  const n = d.labels.length;
  if (d.series.length > 1) out += d.series.map((x, i) => `<rect x="${L + i * 110}" y="4" width="11" height="11" rx="2" fill="${PAL[i % PAL.length]}"/><text x="${L + i * 110 + 15}" y="14" font-size="12" fill="${ink}">${T.esc(x.name.slice(0, 14))}</text>`).join('');
  for (let v = mn; v <= mx + 1e-9; v += step) {
    if (horiz) { const x = L + (v - mn) / (mx - mn) * pw; out += `<line x1="${x}" x2="${x}" y1="${Tp}" y2="${Tp + ph}" stroke="${muted}" stroke-opacity=".25"/><text x="${x}" y="${H - 6}" font-size="11" text-anchor="middle" fill="${muted}">${short(v)}</text>`; }
    else { const y = Tp + ph - (v - mn) / (mx - mn) * ph; out += `<line x1="${L}" x2="${L + pw}" y1="${y}" y2="${y}" stroke="${muted}" stroke-opacity=".25"/><text x="${L - 6}" y="${y + 4}" font-size="11" text-anchor="end" fill="${muted}">${short(v)}</text>`; }
  }
  const every = Math.max(1, Math.ceil(n / ((horiz ? ph : pw) / 46)));
  if (ch.type === 'line' || ch.type === 'area') {
    const X = i => L + (n === 1 ? pw / 2 : i / (n - 1) * pw), Y = v => Tp + ph - (v - mn) / (mx - mn) * ph;
    d.series.forEach((x, si2) => { const pts = x.vals.map((v, i) => `${X(i)},${Y(v)}`).join(' '); const col = PAL[si2 % PAL.length];
      if (ch.type === 'area') out += `<polygon points="${X(0)},${Y(Math.max(mn, 0))} ${pts} ${X(n - 1)},${Y(Math.max(mn, 0))}" fill="${col}" fill-opacity=".18"/>`;
      out += `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>` + x.vals.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3.5" fill="${col}"><title>${T.esc(d.labels[i])}: ${fmtGeneral(v)}</title></circle>`).join(''); });
    out += d.labels.map((l, i) => i % every ? '' : `<text x="${X(i)}" y="${H - 12}" font-size="11" text-anchor="middle" fill="${muted}">${T.esc(l.slice(0, 10))}</text>`).join('');
  } else {
    const band = (horiz ? ph : pw) / n, gw = band * .72, bw = gw / d.series.length;
    d.series.forEach((x, k) => x.vals.forEach((v, i) => { const col = PAL[k % PAL.length];
      if (horiz) { const y = Tp + i * band + (band - gw) / 2 + k * bw, x0 = L + (0 - mn) / (mx - mn) * pw, x1 = L + (v - mn) / (mx - mn) * pw; out += `<rect x="${Math.min(x0, x1)}" y="${y}" width="${Math.abs(x1 - x0)}" height="${Math.max(1, bw - 1)}" fill="${col}" rx="2"><title>${T.esc(d.labels[i])}: ${fmtGeneral(v)}</title></rect>`; }
      else { const x0 = L + i * band + (band - gw) / 2 + k * bw, y0 = Tp + ph - (0 - mn) / (mx - mn) * ph, y1 = Tp + ph - (v - mn) / (mx - mn) * ph; out += `<rect x="${x0}" y="${Math.min(y0, y1)}" width="${Math.max(1, bw - 1)}" height="${Math.abs(y1 - y0)}" fill="${col}" rx="2"><title>${T.esc(d.labels[i])}: ${fmtGeneral(v)}</title></rect>`; } }));
    out += d.labels.map((l, i) => i % every ? '' : horiz ? `<text x="${L - 6}" y="${Tp + i * band + band / 2 + 4}" font-size="11" text-anchor="end" fill="${muted}">${T.esc(l.slice(0, 14))}</text>` : `<text x="${L + i * band + band / 2}" y="${H - 12}" font-size="11" text-anchor="middle" fill="${muted}">${T.esc(l.slice(0, 10))}</text>`).join('');
  }
  s.innerHTML = out;
}
const niceStep = x => { const p = 10 ** Math.floor(Math.log10(x || 1)); const f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const short = v => Math.abs(v) >= 1e6 ? +(v / 1e6).toFixed(1) + 'M' : Math.abs(v) >= 1e3 ? +(v / 1e3).toFixed(1) + 'k' : +v.toFixed(2) + '';
function addChart(type) {
  const n = norm(); if (n.r1 === n.r2 && n.c1 === n.c2) return T.toast('Select the data (with labels) first, then insert a chart');
  const td = tds[n.r1][n.c2 + 1] || tds[n.r1][n.c2];
  sh.charts.push({ type, rng: `${key(n.c1, n.r1)}:${key(n.c2, n.r2)}`, title: typeof eng.value(si, n.c1 + 1, n.r1) === 'string' && n.c2 > n.c1 ? fmtVal(eng.value(si, n.c1 + 1, n.r1)) : 'Chart', x: td.offsetLeft + 20, y: td.offsetTop, w: 440, h: 280 });
  charts(); T.changed();
}

/* ---------------- export ---------------- */
async function toXlsx(type) {
  const X = await T.lib('xlsx'); const wb = X.utils.book_new();
  book.sheets.forEach((s, i) => { const ws = {}; let mr = 0, mc = 0;
    for (const k in s.cells) { const x = s.cells[k]; if (x.v == null || x.v === '') continue; const [c, r] = parseKey(k); mr = Math.max(mr, r); mc = Math.max(mc, c);
      const v = eng.value(i, c, r); const cell = {};
      if (typeof x.v === 'string' && x.v[0] === '=') cell.f = x.v.slice(1);
      if (typeof v === 'number') { cell.t = 'n'; cell.v = v; } else if (typeof v === 'boolean') { cell.t = 'b'; cell.v = v; } else if (isE(v)) { cell.t = 'e'; cell.v = 0; cell.w = v.c; } else { cell.t = 's'; cell.v = v == null ? '' : String(v); }
      if (x.s && x.s.nf) { const z = nfXlsx(x.s.nf, x.s.dp); if (z) cell.z = z; } if (x.s && x.s.note) cell.c = [{ a: 'Tessera', t: x.s.note }]; ws[k] = cell; }
    for (const k in s.cells) { const x = s.cells[k]; if ((x.v == null || x.v === '') && x.s && x.s.note) { ws[k] = { t: 's', v: '', c: [{ a: 'Tessera', t: x.s.note }] }; const [c, r] = parseKey(k); mr = Math.max(mr, r); mc = Math.max(mc, c); } }
    if (s.merges && s.merges.length) ws['!merges'] = s.merges.map(m => ({ s: { r: m.r, c: m.c }, e: { r: m.r + m.rs - 1, c: m.c + m.cs - 1 } }));
    if (s.filter) ws['!autofilter'] = { ref: `${key(s.filter.c1, s.filter.r)}:${key(s.filter.c2, s.filter.r2)}` };
    ws['!ref'] = `A1:${key(mc, mr)}`; ws['!cols'] = Array.from({ length: mc + 1 }, (_, c) => ({ wpx: s.colW[c] || 96 }));
    X.utils.book_append_sheet(wb, ws, s.name.slice(0, 31)); });
  const out = X.write(wb, { bookType: type, type: 'array' });
  return new Blob([out], { type: type === 'ods' ? 'application/vnd.oasis.opendocument.spreadsheet' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function used() { let mr = -1, mc = -1; for (const k in sh.cells) { if (sh.cells[k].v == null) continue; const [c, r] = parseKey(k); mr = Math.max(mr, r); mc = Math.max(mc, c); } return [mr, mc]; }
function toCSV(d) { const [mr, mc] = used(); const rows = []; for (let r = 0; r <= mr; r++) { const row = []; for (let c = 0; c <= mc; c++) { const v = fmtVal(sh.cells[key(c, r)] ? eng.value(si, c, r) : null, sh.cells[key(c, r)]?.s?.nf); row.push(/[",\n\t]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v); } rows.push(row.join(d)); } return rows.join('\r\n'); }
function htmlTable() { const [mr, mc] = used(); let h = '<table>'; for (let r = 0; r <= mr; r++) { h += '<tr>'; for (let c = 0; c <= mc; c++) { const x = sh.cells[key(c, r)]; const v = x ? eng.value(si, c, r) : null; const s = x?.s || {}; h += `<td style="${s.b ? 'font-weight:700;' : ''}${s.bg ? 'background:' + s.bg + ';' : ''}${typeof v === 'number' ? 'text-align:right' : ''}">${T.esc(fmtVal(v, s.nf))}</td>`; } h += '</tr>'; } return h + '</table>'; }

/* ---------------- ribbon ---------------- */
function syncRibbon() { if (!sh || !sel) return; const s = sh.cells[key(sel.c, sel.r)]?.s || {}; T.$$('#ribbon [data-cmd]').forEach(b => { const c = b.dataset.cmd; if (['b', 'i', 'u', 'w'].includes(c)) b.classList.toggle('on', !!s[c]); if (c === 'al') b.classList.toggle('on', s.al === b.dataset.val); }); const nf = T.$('#ribbon [data-cmd=nf]'); if (nf) nf.value = s.nf || ''; const ff = T.$('#ribbon [data-cmd=ff]'); if (ff) ff.value = s.ff || ''; const zm = T.$('#ribbon [data-cmd=zoom]'); if (zm) zm.value = String(sh.zoom || 100); T.$$('#ribbon [data-cmd=filter]').forEach(b => b.classList.toggle('on', !!sh.filter)); T.$$('#ribbon [data-cmd=gridlines]').forEach(b => b.classList.toggle('on', !sh.noGrid)); T.$$('#ribbon [data-cmd=showf]').forEach(b => b.classList.toggle('on', showF)); }
const SI = {
  filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>',
  merge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18v14H3zM7 12h10M14 9l3 3-3 3M10 9l-3 3 3 3"/></svg>',
  pivot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18v18H3zM3 9h18M9 3v18"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v12l-4 4H4zM16 20v-4h4"/></svg>',
  freeze: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18v18H3zM3 9h18M9 9v12"/></svg>',
  painter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3h13v6H4zM17 6h3v6h-8v3M11 15h2v6h-2z"/></svg>',
  dd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18v12H3zM15 6v12M17 11l1.5 2 1.5-2"/></svg>',
  table: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18v16H3zM3 9h18M3 14h18M10 9v11"/></svg>'
};
function ribbon() {
  const nfOpts = [['', 'General'], ['num', 'Number 1,234.00'], ['fix', 'Fixed 1234'], ['int', 'Whole 1,234'], ['cur', 'Currency $'], ['pct', 'Percent %'], ['date', 'Date'], ['time', 'Time'], ['text', 'Text']].map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  T.ribbon([
    { name: 'Home', html: T.grp('Undo', [T.ri('undo', 'Undo (Ctrl+Z)', I.undo), T.ri('redo', 'Redo (Ctrl+Y)', I.redo)]) +
      T.grp('Clipboard', [T.rb('painter', 'Format painter', SI.painter, { title: 'Format painter: copy the look of these cells, then drag over others' }), T.rb('pasteval', 'Paste values', '', { title: 'Paste values only (Ctrl+Shift+V)' })]) +
      T.grp('Font', [`<select class="rsel" data-cmd="ff" title="Font" style="width:118px"><option value="">Default font</option>${['Figtree', 'Arial', 'Georgia', 'Source Serif 4', 'IBM Plex Mono', 'Courier New'].map(f => `<option>${f}</option>`).join('')}</select>`, `<select class="rsel" data-cmd="fs" title="Font size" style="width:62px"><option value="">Size</option>${[9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 36].map(s => `<option>${s}</option>`).join('')}</select>`, T.ri('b', 'Bold (Ctrl+B)', '<b style="font-family:serif">B</b>'), T.ri('i', 'Italic (Ctrl+I)', '<i style="font-family:serif;font-weight:700">I</i>'), T.ri('u', 'Underline (Ctrl+U)', '<u style="font-family:serif;font-weight:700">U</u>'), `<label class="rcolor" title="Fill colour"><input type="color" data-cmd="bg" value="#fff3b0"></label>`, `<label class="rcolor" title="Text colour"><input type="color" data-cmd="fg" value="#c62828"></label>`, T.rb('bd', 'Borders ▾'), T.rb('clearfmt', 'Clear format')]) +
      T.grp('Alignment', [T.ri('al', 'Align left', I.al, 'l'), T.ri('al', 'Center', I.ac, 'c'), T.ri('al', 'Align right', I.ar, 'r'), T.rb('w', 'Wrap'), T.rb('merge', 'Merge & center', SI.merge)]) +
      T.grp('Number', [`<select class="rsel" data-cmd="nf" title="Number format">${nfOpts}</select>`, T.rb('dp+', '.0→.00', '', { title: 'Increase decimal places' }), T.rb('dp-', '.00→.0', '', { title: 'Decrease decimal places' }), T.rb('fmtcells', 'More…', '', { title: 'Format cells (Ctrl+1)' })]) +
      T.grp('Styles', [T.rb('cond', 'Conditional formatting'), T.rb('astable', 'Format as table ▾', SI.table)]) +
      T.grp('Cells', [T.rb('insRow', 'Insert row'), T.rb('delRow', 'Delete row'), T.rb('insCol', 'Insert column'), T.rb('delCol', 'Delete column')]) +
      T.grp('Editing', [T.rb('sum', 'AutoSum', I.sum), T.rb('fillD', 'Fill down'), T.rb('sortA', 'Sort A→Z', I.sort), T.rb('filter', 'Filter', SI.filter, { title: 'Filter (Ctrl+Shift+L)' }), T.rb('find', 'Find', I.search)]) },
    { name: 'Insert', html: T.grp('Tables', [T.rb('pivot', 'PivotTable', SI.pivot, { big: true }), T.rb('astable', 'Table', SI.table, { big: true })]) + T.grp('Charts', ['column', 'bar', 'line', 'area', 'pie'].map(t => T.rb('chart', t[0].toUpperCase() + t.slice(1), I.chart, { big: true, val: t }))) + T.grp('Comments', [T.rb('note', 'Note', SI.note, { big: true })]) + T.grp('Sheet', [T.rb('addSheet', 'New sheet', I.plus, { big: true })]) },
    { name: 'Formulas', html: T.grp('AutoSum', ['SUM', 'AVERAGE', 'COUNT', 'MIN', 'MAX'].map(f => T.rb('auto', f, '', { val: f }))) +
      T.grp('Function library', [`<select class="rsel" data-cmd="fn" title="Insert function"><option value="">Insert function…</option>${T.sheetFns.map(f => `<option>${f}</option>`).join('')}</select>`]) +
      T.grp('Auditing', [T.rb('showf', 'Show formulas', '', { title: 'Show formulas instead of results (Ctrl+`)' })]) +
      T.grp('Calculation', [T.rb('recalc', 'Recalculate now')]) },
    { name: 'Data', html: T.grp('Sort & filter', [T.rb('sortA', 'Sort A→Z', I.sort, { big: true }), T.rb('sortD', 'Sort Z→A', I.sort, { big: true }), T.rb('filter', 'Filter', SI.filter, { big: true, title: 'Filter (Ctrl+Shift+L)' }), T.rb('clearflt', 'Clear filters')]) +
      T.grp('Data tools', [T.rb('dropdown', 'Dropdown list', SI.dd, { big: true }), T.rb('dedupe', 'Remove duplicates'), T.rb('cond', 'Conditional formatting'), T.rb('fillD', 'Fill down'), T.rb('fillR', 'Fill right'), T.rb('find', 'Find & replace')]) +
      T.grp('PivotTable', [T.rb('pivot', 'Create', SI.pivot), T.rb('pivotref', 'Refresh pivot')]) + T.grp('Get data', [T.rb('file:open', 'Open CSV/XLSX', I.open)]) },
    { name: 'View', html: T.grp('Freeze panes', [T.rb('frz', 'Freeze top row', SI.freeze, { val: 'row' }), T.rb('frz', 'Freeze first column', '', { val: 'col' }), T.rb('frz', 'Freeze at selection', '', { val: 'here' }), T.rb('frz', 'Unfreeze', '', { val: 'none' })]) +
      T.grp('Show', [T.rb('gridlines', 'Gridlines'), T.rb('showf', 'Formulas')]) +
      T.grp('Zoom', [`<select class="rsel" data-cmd="zoom" title="Zoom">${[50, 75, 90, 100, 110, 125, 150, 200].map(z => `<option value="${z}">${z}%</option>`).join('')}</select>`]) +
      T.grp('Columns', [T.rb('autow', 'Auto-fit column width'), T.rb('resetw', 'Reset widths')]) }
  ], cmd);
  syncRibbon();
}
/* ---------------- format painter, tables, duplicates ---------------- */
function startPainter() {
  const n = norm(); const fmts = []; for (let r = n.r1; r <= n.r2; r++) { const row = []; for (let c = n.c1; c <= n.c2; c++) { const x = sh.cells[key(c, r)]; row.push(x && x.s ? structuredClone(x.s) : null); } fmts.push(row); }
  painter = fmts; grid.classList.add('painting'); grid.focus(); T.toast('Now click or drag over the cells that should get this look (Esc cancels)', 3500);
}
function applyPainter() {
  const f = painter; painter = null; grid.classList.remove('painting'); if (!f) return; const n = norm(); snap();
  for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) { const k = key(c, r); const st = f[(r - n.r1) % f.length][(c - n.c1) % f[0].length]; const x = sh.cells[k] || (sh.cells[k] = {}); if (st) { const keep = x.s && x.s.list ? { list: x.s.list } : {}; x.s = { ...structuredClone(st), ...keep }; delete x.s.note; if (x.s && !Object.keys(x.s).length) delete x.s; } else delete x.s; if (x.v == null && !x.s) delete sh.cells[k]; }
  paint(); paintSel(); T.changed();
}
const TABLE_STYLES = { Blue: ['#2f6fb3', '#e9f1fb'], Green: ['#2e7d4f', '#e7f4ec'], Orange: ['#c0612b', '#fcefe6'], Purple: ['#6a4bb3', '#f0ebfa'], Grey: ['#4a5260', '#f0f2f5'] };
function tableMenu(anchor) { T.menu(anchor, Object.keys(TABLE_STYLES).map(k => ({ label: k + ' table', icon: `<i class="sw" style="background:${TABLE_STYLES[k][0]}"></i>`, fn: () => formatTable(k) }))); }
function formatTable(name) {
  let g = norm(); if (g.r1 === g.r2 && g.c1 === g.c2) g = region(sel.r, sel.c);
  if (g.r2 <= g.r1) return T.toast('Click inside a block of data (with a header row) first');
  const [dark, light] = TABLE_STYLES[name]; snap();
  for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) { const k = key(c, r); const x = sh.cells[k] || (sh.cells[k] = {}); const s2 = x.s = { ...(x.s || {}) }; delete s2.bd;
    if (r === g.r1) { s2.b = true; s2.bg = dark; s2.fg = '#ffffff'; } else { if ((r - g.r1) % 2 === 0) s2.bg = light; else delete s2.bg; delete s2.fg; s2.bb = 1; }
    if (r === g.r2) s2.bb = 2; }
  sh.filter = { r: g.r1, c1: g.c1, c2: g.c2, r2: g.r2, crit: {} };
  rebuild(); T.changed(); T.toast('Formatted as a table with filters');
}
async function removeDups() {
  let g = norm(); if (g.r1 === g.r2 && g.c1 === g.c2) g = region(sel.r, sel.c);
  if (g.r2 <= g.r1) return T.toast('Select a block of data first');
  let allText = true; for (let c = g.c1; c <= g.c2; c++) if (typeof eng.value(si, c, g.r1) !== 'string') allText = false;
  const r = await T.modal({ title: 'Remove duplicates', body: `<p style="margin-top:0">Rows in ${key(g.c1, g.r1)}:${key(g.c2, g.r2)} that repeat an earlier row exactly will be removed. The first copy stays.</p><label><input type="checkbox" name="hdr" ${allText ? 'checked' : ''}> My data has a header row</label>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Remove', value: 1, pri: true }] });
  if (!r) return; snap();
  const start = g.r1 + (r.hdr ? 1 : 0); const seen = new Set(); const keep = [];
  for (let rr = start; rr <= g.r2; rr++) { const k2 = []; for (let c = g.c1; c <= g.c2; c++) { const v = sh.cells[key(c, rr)] ? eng.value(si, c, rr) : ''; k2.push(String(isE(v) ? v.c : v ?? '').toLowerCase()); } const kk = k2.join('\u0001'); if (!seen.has(kk)) { seen.add(kk); keep.push(rr); } }
  const removed = g.r2 - start + 1 - keep.length; if (!removed) { undo.pop(); return T.toast('No duplicate rows found'); }
  const rows = keep.map(rr => { const row = []; for (let c = g.c1; c <= g.c2; c++) row.push(sh.cells[key(c, rr)] ? structuredClone(sh.cells[key(c, rr)]) : null); return { rr, row }; });
  for (let rr = start; rr <= g.r2; rr++) for (let c = g.c1; c <= g.c2; c++) delete sh.cells[key(c, rr)];
  rows.forEach(({ rr, row }, i) => row.forEach((x, j) => { if (!x) return; if (typeof x.v === 'string' && x.v[0] === '=') x.v = shift(x.v, start + i - rr, 0); sh.cells[key(g.c1 + j, start + i)] = x; }));
  paint(); paintSel(); T.changed(); T.toast(`Removed ${removed} duplicate row${removed === 1 ? '' : 's'}; ${keep.length} unique row${keep.length === 1 ? '' : 's'} remain`, 4000);
}
function cmd(c, v, b) {
  commitIfEditing();
  switch (c) {
    case 'undo': return doUndo(true); case 'redo': return doUndo(false);
    case 'b': case 'i': case 'u': case 'w': return fmt(c);
    case 'bd': return borderMenu(b);
    case 'ff': return fmt('ff', v);
    case 'painter': return startPainter();
    case 'pasteval': return pasteValuesBtn();
    case 'merge': return mergeCells();
    case 'dp+': return decimals(1); case 'dp-': return decimals(-1);
    case 'fmtcells': return formatDialog();
    case 'astable': return tableMenu(b);
    case 'filter': return toggleFilter();
    case 'clearflt': if (sh.filter) { snap(); sh.filter.crit = {}; paint(); paintSel(); T.changed(); } return;
    case 'dropdown': return dropdownDialog();
    case 'dedupe': return removeDups();
    case 'pivot': return pivotDialog();
    case 'pivotref': return refreshPivot();
    case 'note': return noteDialog();
    case 'frz': return freeze(v);
    case 'gridlines': snap(); sh.noGrid = !sh.noGrid; grid.classList.toggle('nogrid', !!sh.noGrid); syncRibbon(); return T.changed();
    case 'showf': showF = !showF; paint(); return syncRibbon();
    case 'zoom': sh.zoom = +v || 100; rebuild(); return T.changed();
    case 'fs': fmt('fs', v ? +v : ''); b.value = ''; return;
    case 'bg': case 'fg': return fmt(c, v);
    case 'al': return fmt('al', v);
    case 'nf': return fmt('nf', v);
    case 'clearfmt': return clearFmt();
    case 'insRow': { const n = norm(); return structural('insRow', n.r1, n.r2 - n.r1 + 1); }
    case 'delRow': { const n = norm(); return structural('delRow', n.r1, n.r2 - n.r1 + 1); }
    case 'insCol': { const n = norm(); return structural('insCol', n.c1, n.c2 - n.c1 + 1); }
    case 'delCol': { const n = norm(); return structural('delCol', n.c1, n.c2 - n.c1 + 1); }
    case 'sum': return autoSum('SUM'); case 'auto': return autoSum(v);
    case 'fillD': return fill('down'); case 'fillR': return fill('right');
    case 'sortA': return sort(false); case 'sortD': return sort(true);
    case 'find': return find(); case 'cond': return condFormat();
    case 'chart': return addChart(v);
    case 'addSheet': return T.$('#shAdd').click();
    case 'fn': if (v) { grid.focus(); startEdit('=' + v + '('); } b.value = ''; return;
    case 'recalc': astCache.clear(); paint(); return T.toast('Recalculated');
    case 'autow': { const n = norm(); for (let c2 = n.c1; c2 <= n.c2; c2++) { let w = 40; for (let r = 0; r < sh.rows; r++) { const t = tds[r][c2].textContent; if (t) w = Math.max(w, t.length * 7.4 + 14); } sh.colW[c2] = Math.min(400, Math.round(w)); } build(); paintSel(); return T.changed(); }
    case 'resetw': sh.colW = {}; build(); paintSel(); return T.changed();
  }
}
T.sheetEngine = { Engine, parse, rewrite, fmtVal, literal };
app.apply = d => { book = d; book.sheets.forEach(s => { s.charts ||= []; s.colW ||= {}; s.rows ||= 100; s.cols ||= 26; }); eng = Engine(book); astCache.clear(); const keep = { ...sel }; si = Math.min(si, book.sheets.length - 1); sh = book.sheets[si]; const st = grid.scrollTop, sl = grid.scrollLeft; build(); tabs(); sel = keep; sel.r = Math.min(sel.r, sh.rows - 1); sel.c = Math.min(sel.c, sh.cols - 1); paintSel(); grid.scrollTop = st; grid.scrollLeft = sl; };
app.isBusy = () => !!editing || !!document.querySelector('.ov');
app.thumb = d => {
  if (!d || !d.sheets) return ''; const i = Math.min(d.active || 0, d.sheets.length - 1), s0 = d.sheets[i], e = Engine(d); let maxR = 0, maxC = 0;
  for (const k in s0.cells) { const p = parseKey(k); if (p && s0.cells[k].v != null && s0.cells[k].v !== '') { maxR = Math.max(maxR, p[1]); maxC = Math.max(maxC, p[0]); } }
  const R = Math.min(Math.max(maxR + 1, 8), 12), C = Math.min(Math.max(maxC + 1, 4), 6); let h = '<table class="mini-sheet">';
  for (let r = 0; r < R; r++) { h += '<tr>'; for (let c = 0; c < C; c++) { const x = s0.cells[key(c, r)], st = x && x.s || {}; let v = ''; try { v = x ? fmtVal(e.value(i, c, r), st.nf, st.dp) : ''; } catch (er) { } h += `<td style="${st.bg ? 'background:' + st.bg + ';' : ''}${st.fg ? 'color:' + st.fg + ';' : ''}${st.b ? 'font-weight:700;' : ''}">${T.esc(v)}</td>`; } h += '</tr>'; }
  return h + '</table>';
};
T.register(app);
})();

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
  if (/^true$/i.test(s)) return true; if (/^false$/i.test(s)) return false;
  return String(raw);
}
const looksDate = s => /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})$/.test(String(s).trim());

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
    TEXT: ([x, f]) => { const fm = str(f); const v = num(x); if (/%/.test(fm)) return (v * 100).toFixed((fm.split('.')[1] || '').replace(/[^0]/g, '').length) + '%'; if (/[ymd]/i.test(fm)) return fmtVal(v, 'date'); const dp = (fm.split('.')[1] || '').replace(/[^0#]/g, '').length; return (fm.includes('$') ? '$' : '') + v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp, useGrouping: fm.includes(',') }); },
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
        if (!['ISERROR', 'ISBLANK', 'COUNTA', 'COUNTBLANK', 'ISNUMBER', 'ISTEXT'].includes(name)) vals.forEach(v => { if (isE(v)) throw v; });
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
function fmtVal(v, nf) {
  if (v == null) return ''; if (isE(v)) return v.c; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v !== 'number') return String(v);
  switch (nf) {
    case 'num': return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case 'int': return v.toLocaleString('en-US', { maximumFractionDigits: 0 });
    case 'cur': return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case 'pct': return (v * 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '%';
    case 'date': { const d = fromSerial(v); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`; }
    case 'time': { const s = Math.round((v % 1) * 86400); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`; }
    case 'text': return String(v);
    default: return fmtGeneral(v);
  }
}
const NF_XLSX = { num: '#,##0.00', int: '#,##0', cur: '"$"#,##0.00', pct: '0.00%', date: 'm/d/yyyy', time: 'h:mm' };

/* ---------------- state ---------------- */
let book, eng, sh, si, host, grid, tbl, tds, ed, fbar, nbox, sel, editing = null, undo = [], redo = [], clip = null, dragSel = false, point = null;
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
      for (const k in ws) { if (k[0] === '!') continue; const c = ws[k]; const v = c.f ? '=' + c.f : c.v; if (v == null || v === '') continue; const cell = { v: typeof v === 'string' ? v : String(v) }; const z = c.z || ''; if (typeof c.v === 'number' && z && z !== 'General') { cell.s = { nf: /%/.test(z) ? 'pct' : /[ymd]/i.test(z) && !/[#0]/.test(z) ? 'date' : /\$|€|£/.test(z) ? 'cur' : /\.0/.test(z) ? 'num' : /#,##0/.test(z) ? 'int' : undefined }; if (!cell.s.nf) delete cell.s; } s.cells[k] = cell; }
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
  unmount() { removeEventListener('mouseup', mup); document.removeEventListener('copy', onCopy); document.removeEventListener('cut', onCut); document.removeEventListener('paste', onPaste); }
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
  ed = null; paint(); charts();
}
function paint() {
  eng.clear();
  for (let r = 0; r < sh.rows; r++) for (let c = 0; c < sh.cols; c++) paintCell(r, c);
  charts(true); agg();
}
function paintCell(r, c) {
  const td = tds[r][c], cell = sh.cells[key(c, r)];
  if (!cell) { if (td.textContent || td.getAttribute('style') || td.className.replace(/\b(in|cur)\b/g, '').trim()) { td.textContent = ''; td.removeAttribute('style'); td.classList.remove('n', 'err'); } return; }
  const v = eng.value(si, c, r), s = cell.s || {};
  td.textContent = fmtVal(v, s.nf);
  td.classList.toggle('n', typeof v === 'number' && !s.al);
  td.classList.toggle('err', isE(v));
  let st = '';
  if (s.b) st += 'font-weight:700;'; if (s.i) st += 'font-style:italic;'; if (s.u) st += 'text-decoration:underline;';
  if (s.al) st += `text-align:${{ l: 'left', c: 'center', r: 'right' }[s.al]};`;
  if (s.bg) st += `background:${s.bg};`; if (s.fg) st += `color:${s.fg};`; if (s.fs) st += `font-size:${s.fs}px;`;
  if (s.w) st += 'white-space:normal;';
  if (s.bd) st += 'box-shadow:inset 0 0 0 1px #333;';
  td.setAttribute('style', st);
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
  agg(); syncRibbon();
}
function select(r, c, extend = false) {
  r = Math.max(0, r); c = Math.max(0, c); ensure(r, c);
  if (extend) { sel.r2 = r; sel.c2 = c; } else { sel.r = r; sel.c = c; sel.r1 = sel.r2 = r; sel.c1 = sel.c2 = c; }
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
function mup() { dragSel = false; }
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
  if (val !== orig) { snap(); setRaw(r, c, val); paint(); T.changed(); }
  paintSel();
}
function cancel() { editing = null; point = null; if (ed) { ed.remove(); ed = null; } fbar.value = rawAt(sel.r, sel.c); }
function setRaw(r, c, val, s = sh) {
  const k = key(c, r); const cell = s.cells[k] || {};
  if (val === '' || val == null) { delete cell.v; if (!cell.s || !Object.keys(cell.s).length) { delete s.cells[k]; return; } }
  else { cell.v = val; if (looksDate(val) && !(cell.s && cell.s.nf)) cell.s = { ...(cell.s || {}), nf: 'date' }; if (/^\$[\d,.]+$/.test(String(val).trim()) && !(cell.s && cell.s.nf)) cell.s = { ...(cell.s || {}), nf: 'cur' }; if (/^[\d.]+%$/.test(String(val).trim()) && !(cell.s && cell.s.nf)) cell.s = { ...(cell.s || {}), nf: 'pct' }; }
  s.cells[k] = cell;
}
function move(dr, dc) { select(sel.r + dr, sel.c + dc); }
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
  if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); return clearSel(); }
  if (m) {
    const l = k.toLowerCase();
    if (l === 'z') { e.preventDefault(); return doUndo(!e.shiftKey); } if (l === 'y') { e.preventDefault(); return doUndo(false); }
    if (l === 'b') { e.preventDefault(); return fmt('b'); } if (l === 'i') { e.preventDefault(); return fmt('i'); } if (l === 'u') { e.preventDefault(); return fmt('u'); }
    if (l === 'a') { e.preventDefault(); return selectAll(); }
    if (l === 'd') { e.preventDefault(); return fill('down'); } if (l === 'r') { e.preventDefault(); return fill('right'); }
    if (l === 'f') { e.preventDefault(); return find(); }
    return;
  }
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
function onCopy(e) { if (!active()) return; e.preventDefault(); const n = norm(); const tsv = selTSV(); clip = { n, tsv, cells: grab(n) }; e.clipboardData.setData('text/plain', tsv); T.toast('Copied'); }
function onCut(e) { if (!active()) return; onCopy(e); clip.cut = true; clearSel(); }
function grab(n) { const out = []; for (let r = n.r1; r <= n.r2; r++) { const row = []; for (let c = n.c1; c <= n.c2; c++) row.push(sh.cells[key(c, r)] ? structuredClone(sh.cells[key(c, r)]) : null); out.push(row); } return out; }
function onPaste(e) {
  if (!active()) return; e.preventDefault();
  const txt = e.clipboardData.getData('text/plain'); snap();
  if (clip && txt === clip.tsv) {
    clip.cells.forEach((row, i) => row.forEach((x, j) => { const r = sel.r + i, c = sel.c + j; ensure(r, c); const k = key(c, r); if (!x) { delete sh.cells[k]; return; } const y = structuredClone(x); if (typeof y.v === 'string' && y.v[0] === '=' && !clip.cut) y.v = shift(x.v, sel.r - clip.n.r1, sel.c - clip.n.c1); sh.cells[k] = y; }));
  } else {
    const rows = parseCSV(txt.replace(/\r?\n$/, ''), '\t');
    rows.forEach((row, i) => row.forEach((v, j) => { ensure(sel.r + i, sel.c + j); setRaw(sel.r + i, sel.c + j, v); }));
    sel.r2 = sel.r + rows.length - 1; sel.c2 = sel.c + Math.max(...rows.map(r => r.length)) - 1; sel.r1 = sel.r; sel.c1 = sel.c;
  }
  paint(); paintSel(); T.changed();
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
  astCache.clear(); build(); paintSel(); T.changed();
}
function sort(desc) {
  let n = norm();
  if (n.r1 === n.r2) { let maxR = 0, maxC = 0; for (const k in sh.cells) { const [c, r] = parseKey(k); if (sh.cells[k].v != null) { maxR = Math.max(maxR, r); maxC = Math.max(maxC, c); } } n = { r1: 1, r2: maxR, c1: 0, c2: maxC }; }
  if (n.r2 <= n.r1) return; snap();
  const rows = []; for (let r = n.r1; r <= n.r2; r++) { const row = []; for (let c = n.c1; c <= n.c2; c++) row.push(sh.cells[key(c, r)] || null); rows.push({ row, v: sh.cells[key(sel.c, r)] ? eng.value(si, sel.c, r) : null }); }
  rows.sort((a, b) => { const x = a.v, y = b.v; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true }); return desc ? -r : r; });
  rows.forEach((o, i) => o.row.forEach((x, j) => { const k = key(n.c1 + j, n.r1 + i); if (x) sh.cells[k] = x; else delete sh.cells[k]; }));
  paint(); paintSel(); T.changed(); T.toast('Sorted by column ' + colName(sel.c));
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
async function condFormat() {
  const res = await T.modal({ title: 'Highlight cells', body: `<div class="row2"><div class="field"><label>When the value is</label><select name="op"><option value=">">greater than</option><option value="<">less than</option><option value="=">equal to</option><option value="contains">text contains</option></select></div><div class="field"><label>Value</label><input name="v"></div></div><div class="row2"><div class="field"><label>Fill</label><input type="color" name="bg" value="#ffd6d6"></div><div class="field"><label>Text</label><input type="color" name="fg" value="#9b1c1c"></div></div><p class="note">Applies to the selected cells now (re-run after data changes).</p>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Apply', value: 1, pri: true }] });
  if (!res) return; const n = norm(); snap(); let hits = 0; const tv = literal(res.v);
  for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) { const k = key(c, r); if (!sh.cells[k]) continue; const v = eng.value(si, c, r);
    const ok = res.op === 'contains' ? String(v ?? '').toLowerCase().includes(String(res.v).toLowerCase()) : typeof v === 'number' && typeof tv === 'number' ? (res.op === '>' ? v > tv : res.op === '<' ? v < tv : v === tv) : res.op === '=' && String(v).toLowerCase() === String(res.v).toLowerCase();
    if (ok) { sh.cells[k].s = { ...(sh.cells[k].s || {}), bg: res.bg, fg: res.fg }; hits++; } }
  paint(); paintSel(); T.changed(); T.toast(`Highlighted ${hits} cell(s)`);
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
      if (x.s && NF_XLSX[x.s.nf]) cell.z = NF_XLSX[x.s.nf]; ws[k] = cell; }
    ws['!ref'] = `A1:${key(mc, mr)}`; ws['!cols'] = Array.from({ length: mc + 1 }, (_, c) => ({ wpx: s.colW[c] || 96 }));
    X.utils.book_append_sheet(wb, ws, s.name.slice(0, 31)); });
  const out = X.write(wb, { bookType: type, type: 'array' });
  return new Blob([out], { type: type === 'ods' ? 'application/vnd.oasis.opendocument.spreadsheet' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function used() { let mr = -1, mc = -1; for (const k in sh.cells) { if (sh.cells[k].v == null) continue; const [c, r] = parseKey(k); mr = Math.max(mr, r); mc = Math.max(mc, c); } return [mr, mc]; }
function toCSV(d) { const [mr, mc] = used(); const rows = []; for (let r = 0; r <= mr; r++) { const row = []; for (let c = 0; c <= mc; c++) { const v = fmtVal(sh.cells[key(c, r)] ? eng.value(si, c, r) : null, sh.cells[key(c, r)]?.s?.nf); row.push(/[",\n\t]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v); } rows.push(row.join(d)); } return rows.join('\r\n'); }
function htmlTable() { const [mr, mc] = used(); let h = '<table>'; for (let r = 0; r <= mr; r++) { h += '<tr>'; for (let c = 0; c <= mc; c++) { const x = sh.cells[key(c, r)]; const v = x ? eng.value(si, c, r) : null; const s = x?.s || {}; h += `<td style="${s.b ? 'font-weight:700;' : ''}${s.bg ? 'background:' + s.bg + ';' : ''}${typeof v === 'number' ? 'text-align:right' : ''}">${T.esc(fmtVal(v, s.nf))}</td>`; } h += '</tr>'; } return h + '</table>'; }

/* ---------------- ribbon ---------------- */
function syncRibbon() { const s = sh.cells[key(sel.c, sel.r)]?.s || {}; T.$$('#ribbon [data-cmd]').forEach(b => { const c = b.dataset.cmd; if (['b', 'i', 'u', 'w'].includes(c)) b.classList.toggle('on', !!s[c]); if (c === 'al') b.classList.toggle('on', s.al === b.dataset.val); }); const nf = T.$('#ribbon [data-cmd=nf]'); if (nf) nf.value = s.nf || ''; }
function ribbon() {
  T.ribbon([
    { name: 'Home', html: T.grp('Undo', [T.ri('undo', 'Undo (Ctrl+Z)', I.undo), T.ri('redo', 'Redo (Ctrl+Y)', I.redo)]) +
      T.grp('Font', [T.ri('b', 'Bold', '<b style="font-family:serif">B</b>'), T.ri('i', 'Italic', '<i style="font-family:serif;font-weight:700">I</i>'), T.ri('u', 'Underline', '<u style="font-family:serif;font-weight:700">U</u>'), `<select class="rsel" data-cmd="fs" title="Font size" style="width:62px"><option value="">Size</option>${[10, 11, 12, 13, 14, 16, 18, 20, 24, 28].map(s => `<option>${s}</option>`).join('')}</select>`, `<label class="rcolor" title="Fill colour"><input type="color" data-cmd="bg" value="#fff3b0"></label>`, `<label class="rcolor" title="Text colour"><input type="color" data-cmd="fg" value="#c62828"></label>`, T.rb('bd', 'Border'), T.rb('clearfmt', 'Clear format')]) +
      T.grp('Alignment', [T.ri('al', 'Align left', I.al, 'l'), T.ri('al', 'Center', I.ac, 'c'), T.ri('al', 'Align right', I.ar, 'r'), T.rb('w', 'Wrap')]) +
      T.grp('Number', [`<select class="rsel" data-cmd="nf" title="Number format"><option value="">General</option><option value="num">Number 1,234.00</option><option value="int">Whole 1,234</option><option value="cur">Currency $</option><option value="pct">Percent %</option><option value="date">Date</option><option value="time">Time</option><option value="text">Text</option></select>`]) +
      T.grp('Cells', [T.rb('insRow', 'Insert row'), T.rb('delRow', 'Delete row'), T.rb('insCol', 'Insert column'), T.rb('delCol', 'Delete column')]) +
      T.grp('Editing', [T.rb('sum', 'AutoSum', I.sum), T.rb('fillD', 'Fill down'), T.rb('sortA', 'Sort A→Z', I.sort), T.rb('sortD', 'Sort Z→A'), T.rb('find', 'Find', I.search)]) },
    { name: 'Insert', html: T.grp('Charts', ['column', 'bar', 'line', 'area', 'pie'].map(t => T.rb('chart', t[0].toUpperCase() + t.slice(1), I.chart, { big: true, val: t }))) + T.grp('Sheet', [T.rb('addSheet', 'New sheet', I.plus, { big: true })]) },
    { name: 'Formulas', html: T.grp('AutoSum', ['SUM', 'AVERAGE', 'COUNT', 'MIN', 'MAX'].map(f => T.rb('auto', f, '', { val: f }))) +
      T.grp('Function library', [`<select class="rsel" data-cmd="fn" title="Insert function"><option value="">Insert function…</option>${T.sheetFns.map(f => `<option>${f}</option>`).join('')}</select>`]) +
      T.grp('Calculation', [T.rb('recalc', 'Recalculate now')]) },
    { name: 'Data', html: T.grp('Sort', [T.rb('sortA', 'Sort A→Z', I.sort, { big: true }), T.rb('sortD', 'Sort Z→A', I.sort, { big: true })]) + T.grp('Tools', [T.rb('cond', 'Highlight cells…'), T.rb('fillD', 'Fill down'), T.rb('fillR', 'Fill right'), T.rb('find', 'Find & replace')]) + T.grp('Get data', [T.rb('file:open', 'Open CSV/XLSX', I.open)]) },
    { name: 'View', html: T.grp('Columns', [T.rb('autow', 'Auto-fit column width'), T.rb('resetw', 'Reset widths')]) }
  ], cmd);
}
function cmd(c, v, b) {
  commitIfEditing();
  switch (c) {
    case 'undo': return doUndo(true); case 'redo': return doUndo(false);
    case 'b': case 'i': case 'u': case 'w': case 'bd': return fmt(c);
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
T.register(app);
})();

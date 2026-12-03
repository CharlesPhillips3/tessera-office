/* Tessera Music Studio — beats, synths, recording, WAV export. All sounds are synthesized with Web Audio. */
(() => {
const I = T.icons;
const KIT = [['kick', 'Kick'], ['snare', 'Snare'], ['clap', 'Clap'], ['hat', 'Closed hat'], ['open', 'Open hat'], ['tom', 'Tom'], ['rim', 'Rim'], ['shaker', 'Shaker']];
const PRESETS = {
  keys: { name: 'Soft keys', osc: 'triangle', a: .005, d: .35, s: .35, r: .35, cut: 3200, q: 1, det: 4 },
  bass: { name: 'Deep bass', osc: 'sawtooth', a: .005, d: .2, s: .7, r: .12, cut: 650, q: 6, det: 0, sub: true },
  lead: { name: 'Bright lead', osc: 'square', a: .01, d: .15, s: .6, r: .2, cut: 4200, q: 3, det: 7 },
  pad: { name: 'Warm pad', osc: 'sawtooth', a: .5, d: .8, s: .7, r: 1.2, cut: 1600, q: 1, det: 12 },
  pluck: { name: 'Pluck', osc: 'sawtooth', a: .002, d: .18, s: 0, r: .15, cut: 2800, q: 8, det: 3, env: true },
  bell: { name: 'Bell', osc: 'sine', a: .002, d: 1.2, s: 0, r: .8, cut: 8000, q: 1, det: 0, fm: 3.5 }
};
const BEATS = {
  'Hip hop': { kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], open: [15], clap: [] },
  'House': { kick: [0, 4, 8, 12], clap: [4, 12], hat: [2, 6, 10, 14], open: [], shaker: [1, 3, 5, 7, 9, 11, 13, 15] },
  'Rock': { kick: [0, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], tom: [14, 15] },
  'Trap': { kick: [0, 11], snare: [8], hat: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15], open: [7], clap: [8] },
  'Lo-fi': { kick: [0, 9], snare: [4, 12], rim: [7, 15], hat: [0, 4, 8, 12, 14], shaker: [2, 6, 10] },
  'Reggaeton': { kick: [0, 4, 8, 12], snare: [3, 6, 11, 14], hat: [0, 2, 4, 6, 8, 10, 12, 14] }
};
const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nn = m => NOTE[m % 12] + (Math.floor(m / 12) - 1);
const hz = m => 440 * 2 ** ((m - 69) / 12);
const KEYMAP = 'awsedftgyhujkolp;'.split(''); // computer keyboard → notes from C
let D, host, ac = null, master = null, playing = false, startT = 0, nextStep = 0, stepAbs = 0, timer = 0, raf = 0, sel = 0, bufs = {}, rec = null, armed = false, keyOct = 4, held = {};
const steps = () => D.bars * 16;
const stepDur = () => 60 / D.bpm / 4;
const tr = () => D.tracks[sel];

const app = {
  id: 'music', name: 'Music Studio', noun: 'song', color: '#0ea371',
  imports: ['wav', 'mp3', 'ogg', 'm4a', 'flac', 'aac', 'weba'],
  blank: () => ({ bpm: 96, bars: 2, swing: 0, metro: false, vol: .85, tracks: [
    { id: T.uid(), name: 'Drums', type: 'drums', vol: .9, pan: 0, mute: false, solo: false, pat: { kick: [0, 7, 10, 16, 23, 26], snare: [4, 12, 20, 28], hat: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] } },
    { id: T.uid(), name: 'Bass', type: 'synth', preset: 'bass', vol: .75, pan: 0, mute: false, solo: false, notes: [[36, 0, 6], [36, 7, 2], [39, 10, 6], [41, 16, 6], [43, 23, 2], [39, 26, 6]].map(([p, s, l]) => ({ p, s, l })) },
    { id: T.uid(), name: 'Keys', type: 'synth', preset: 'keys', vol: .6, pan: -.15, mute: false, solo: false, notes: [[60, 0, 8], [63, 0, 8], [67, 0, 8], [65, 16, 8], [68, 16, 8], [72, 16, 8]].map(([p, s, l]) => ({ p, s, l })) }
  ] }),
  exports: [{ label: 'WAV audio', ext: 'wav', fn: () => exportWav() }],
  getData: () => D,
  async importFile(f) { const d = app.blank(); d.tracks = [{ id: T.uid(), name: f.name.replace(/\.[^.]+$/, ''), type: 'audio', vol: .9, pan: 0, mute: false, solo: false, clips: [{ id: T.uid(), name: f.name, start: 0, media: await T.media.put(f) }] }]; return d; },
  mount(h, d) {
    D = d && d.tracks ? d : app.blank(); host = h; sel = 0; playing = false;
    host.innerHTML = `<div class="ms"><div class="ms-bar"><button type="button" class="ms-play" id="msPlay" title="Play / stop (Space)" aria-label="Play">${I.play}</button><button type="button" class="ms-rec" id="msRec" title="Record from microphone onto a new track">●</button>
      <div class="ms-lcd"><b id="msPos">1.1</b><small>bar.beat</small></div>
      <label>Tempo <input type="number" id="msBpm" min="40" max="220" value="${D.bpm}" class="rnum"> BPM</label>
      <label>Length <select id="msBars" class="rsel">${[1, 2, 4, 8, 16].map(b => `<option ${b === D.bars ? 'selected' : ''}>${b}</option>`).join('')}</select> bars</label>
      <label>Swing <input type="range" id="msSwing" min="0" max="60" value="${D.swing || 0}"></label>
      <label><input type="checkbox" id="msMetro" ${D.metro ? 'checked' : ''}> Click</label>
      <label>Master <input type="range" id="msVol" min="0" max="100" value="${Math.round(D.vol * 100)}"></label><span class="grow"></span><span class="note" style="margin:0" id="msHint">Play notes on your keyboard: A W S E D F T G Y H U J K · Z / X change octave</span></div>
      <div class="ms-body"><div class="ms-tracks" id="msTracks"></div><div class="ms-edit" id="msEdit"></div></div></div>`;
    ribbon(); wire(); drawTracks(); drawEditor(); loadBuffers();
  },
  unmount() { stop(); document.removeEventListener('keydown', keys); document.removeEventListener('keyup', keyUp); },
  apply: d => { D = d; sel = Math.min(sel, D.tracks.length - 1); drawTracks(); drawEditor(); loadBuffers(); },
  isBusy: () => !!rec || !!document.querySelector('.ov')
};

/* ---------- audio engine ---------- */
function ensureAC() { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); } master.gain.value = D.vol; if (ac.state === 'suspended') ac.resume(); return ac; }
let noiseBuf = null;
const noise = c => { if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf; const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (noiseBuf = b); };
function drum(c, out, kind, t, vel = 1) {
  const g = c.createGain(); g.connect(out); const env = (a, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * vel, t + .002); g.gain.exponentialRampToValueAtTime(.001, t + d); };
  const nz = (dur, type, f, q = 1) => { const s = c.createBufferSource(); s.buffer = noise(c); const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); fl.connect(g); s.start(t); s.stop(t + dur); };
  const tone = (f0, f1, dur, type = 'sine') => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .7); o.connect(g); o.start(t); o.stop(t + dur); };
  switch (kind) {
    case 'kick': env(1.2, .5); tone(150, 42, .5); break;
    case 'snare': env(.7, .22); nz(.22, 'highpass', 1400); { const g2 = c.createGain(); g2.connect(out); g2.gain.setValueAtTime(.5 * vel, t); g2.gain.exponentialRampToValueAtTime(.001, t + .12); const o = c.createOscillator(); o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + .1); o.connect(g2); o.start(t); o.stop(t + .13); } break;
    case 'clap': g.gain.setValueAtTime(0, t); [0, .012, .024].forEach(o => { g.gain.setValueAtTime(.8 * vel, t + o); g.gain.exponentialRampToValueAtTime(.08, t + o + .01); }); g.gain.exponentialRampToValueAtTime(.001, t + .25); nz(.25, 'bandpass', 1500, 1.5); break;
    case 'hat': env(.35, .05); nz(.06, 'highpass', 8000); break;
    case 'open': env(.3, .3); nz(.32, 'highpass', 7000); break;
    case 'tom': env(.9, .4); tone(180, 90, .4); break;
    case 'rim': env(.5, .05); tone(1700, 1600, .05, 'square'); nz(.03, 'bandpass', 3000, 3); break;
    case 'shaker': env(.22, .08); nz(.09, 'bandpass', 6500, 2); break;
    case 'click': env(.5, .04); tone(vel > 1 ? 1800 : 1200, 1100, .05, 'square'); break;
  }
}
function synth(c, out, presetKey, midi, t, dur, vel = .8) {
  const p = PRESETS[presetKey] || PRESETS.keys; const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = p.cut; f.Q.value = p.q; f.connect(g); g.connect(out);
  const peak = vel * .35, end = t + dur;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + p.a); g.gain.linearRampToValueAtTime(peak * Math.max(p.s, .0001), t + p.a + p.d); g.gain.setValueAtTime(peak * Math.max(p.s, .0001), Math.max(t + p.a + p.d, end)); g.gain.exponentialRampToValueAtTime(.0001, Math.max(t + p.a + p.d, end) + p.r);
  if (p.env) { f.frequency.setValueAtTime(p.cut * 2.5, t); f.frequency.exponentialRampToValueAtTime(p.cut * .3, t + p.d + .1); }
  const stopAt = Math.max(t + p.a + p.d, end) + p.r + .05;
  const voices = p.det ? [-p.det, p.det] : [0];
  voices.forEach(dt => { const o = c.createOscillator(); o.type = p.osc; o.frequency.value = hz(midi); o.detune.value = dt;
    if (p.fm) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = hz(midi) * p.fm; mg.gain.setValueAtTime(hz(midi) * 2, t); mg.gain.exponentialRampToValueAtTime(1, t + p.d); m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(stopAt); }
    const vg = c.createGain(); vg.gain.value = 1 / voices.length; o.connect(vg); vg.connect(f); o.start(t); o.stop(stopAt); });
  if (p.sub) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = hz(midi - 12); const sg = c.createGain(); sg.gain.value = .6; o.connect(sg); sg.connect(g); o.start(t); o.stop(stopAt); }
}
function trackOut(c, dest, t) { const g = c.createGain(); const anySolo = D.tracks.some(x => x.solo); g.gain.value = (t.mute || (anySolo && !t.solo)) ? 0 : t.vol; let node = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = t.pan || 0; g.connect(p); p.connect(dest); } else g.connect(dest); return node; }
/* schedule one step of every track at time `when` */
function scheduleStep(c, dest, outs, step, when, loopStart) {
  const sd = stepDur();
  const sw = (step % 2 === 1) ? sd * (D.swing || 0) / 100 : 0; const t0 = when + sw;
  D.tracks.forEach((t, i) => { const out = outs[i];
    if (t.type === 'drums') KIT.forEach(([k]) => { if ((t.pat[k] || []).includes(step)) drum(c, out, k, t0, (t.vel && t.vel[k + step]) || 1); });
    if (t.type === 'synth') (t.notes || []).forEach(n => { if (n.s === step) synth(c, out, t.preset, n.p, t0, n.l * sd, n.v || .8); });
    if (t.type === 'audio') (t.clips || []).forEach(cl => { if (cl.start === step) { const b = bufs[cl.media]; if (!b) return; const s = c.createBufferSource(); s.buffer = b; s.connect(out); const maxDur = (steps() - step) * sd; s.start(t0, cl.offset || 0, Math.min(b.duration - (cl.offset || 0), maxDur)); } });
  });
  if (D.metro && dest === master && step % 4 === 0) drum(c, dest, 'click', when, step % 16 === 0 ? 2 : 1);
}
let liveOuts = null;
function play() {
  const c = ensureAC(); if (playing) return stop();
  playing = true; liveOuts = D.tracks.map(t => trackOut(c, master, t)); startT = c.currentTime + .08; stepAbs = 0; nextStep = startT;
  const tick = () => { while (nextStep < c.currentTime + .12) { scheduleStep(c, master, liveOuts, stepAbs % steps(), nextStep); stepAbs++; nextStep += stepDur(); } };
  tick(); timer = setInterval(tick, 25); anim();
  T.$('#msPlay').classList.add('on'); T.$('#msPlay').innerHTML = '■';
}
function stop() { playing = false; clearInterval(timer); cancelAnimationFrame(raf); if (liveOuts) liveOuts.forEach(o => { try { o.gain.setTargetAtTime(0, ac.currentTime, .02); setTimeout(() => o.disconnect(), 200); } catch (e) { } }); liveOuts = null; const b = T.$('#msPlay'); if (b) { b.classList.remove('on'); b.innerHTML = I.play; } T.$$('.ms-ph').forEach(p => p.style.left = '-10px'); const pos = T.$('#msPos'); if (pos) pos.textContent = '1.1'; }
function anim() { if (!playing) return; const el = (ac.currentTime - startT) / stepDur(); const s = ((Math.floor(el) % steps()) + steps()) % steps(); const frac = ((el % steps()) + steps()) % steps();
  T.$('#msPos').textContent = `${Math.floor(s / 16) + 1}.${Math.floor((s % 16) / 4) + 1}`;
  T.$$('.ms-ph').forEach(p => p.style.left = (frac / steps() * 100) + '%');
  T.$$('.ms-grid .cur').forEach(c => c.classList.remove('cur')); T.$$(`.ms-grid [data-s="${s}"]`).forEach(c => c.classList.add('cur'));
  raf = requestAnimationFrame(anim); }
function retrack() { if (playing && ac) { liveOuts.forEach(o => { try { o.disconnect(); } catch (e) { } }); liveOuts = D.tracks.map(t => trackOut(ac, master, t)); } }

/* ---------- media buffers ---------- */
async function loadBuffers() {
  const c = ensureAC();
  for (const t of D.tracks) if (t.type === 'audio') for (const cl of t.clips || []) if (!bufs[cl.media]) { try { const b = await T.media.get(cl.media); if (b) bufs[cl.media] = await c.decodeAudioData(await b.arrayBuffer()); } catch (e) { console.warn('audio decode', e); } }
  drawTracks(); if (tr()?.type === 'audio') drawEditor();
}

/* ---------- UI ---------- */
function drawTracks() {
  const el = T.$('#msTracks'); if (!el) return;
  el.innerHTML = D.tracks.map((t, i) => `<div class="ms-tr ${i === sel ? 'on' : ''}" data-i="${i}"><div class="ms-th"><span class="ms-ic ${t.type}">${t.type === 'drums' ? '◼' : t.type === 'synth' ? '♪' : '∿'}</span><input class="ms-nm" data-k="name" value="${T.esc(t.name)}" aria-label="Track name"><button type="button" class="ms-b ${t.mute ? 'on' : ''}" data-k="mute" title="Mute">M</button><button type="button" class="ms-b ${t.solo ? 'on s' : ''}" data-k="solo" title="Solo">S</button></div>
    <div class="ms-tc"><label title="Volume">Vol <input type="range" data-k="vol" min="0" max="100" value="${Math.round(t.vol * 100)}"></label><label title="Pan left/right">Pan <input type="range" data-k="pan" min="-100" max="100" value="${Math.round((t.pan || 0) * 100)}"></label>${t.type === 'synth' ? `<select data-k="preset" class="rsel">${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}" ${k === t.preset ? 'selected' : ''}>${p.name}</option>`).join('')}</select>` : ''}</div>
    <div class="ms-lane"><canvas data-i="${i}"></canvas><div class="ms-ph"></div></div></div>`).join('') + `<div class="ms-add"><button type="button" class="btn" data-add="drums">+ Drum machine</button><button type="button" class="btn" data-add="synth">+ Instrument</button><button type="button" class="btn" data-add="audio">+ Audio file</button></div>`;
  T.$$('.ms-lane canvas', el).forEach(cv => lane(cv, D.tracks[+cv.dataset.i]));
}
function lane(cv, t) {
  const r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = Math.max(10, r.width * dpr); cv.height = Math.max(10, r.height * dpr); const g = cv.getContext('2d'), W = cv.width, H = cv.height, n = steps();
  g.fillStyle = getComputedStyle(cv).color; g.globalAlpha = .12; for (let b = 0; b < D.bars; b++) if (b % 2) g.fillRect(b * 16 / n * W, 0, 16 / n * W, H); g.globalAlpha = 1;
  const col = { drums: '#e2552d', synth: '#3f51e0', audio: '#0ea371' }[t.type]; g.fillStyle = col;
  if (t.type === 'drums') KIT.forEach(([k], ri) => (t.pat[k] || []).forEach(s => g.fillRect(s / n * W + 1, ri / KIT.length * H, W / n - 2, H / KIT.length - 1)));
  if (t.type === 'synth') { const ps = (t.notes || []).map(x => x.p); const lo = Math.min(...ps, 48), hi = Math.max(...ps, 72); (t.notes || []).forEach(x => g.fillRect(x.s / n * W, H - (x.p - lo + 1) / (hi - lo + 2) * H, Math.max(2, x.l / n * W - 1), Math.max(2, H / (hi - lo + 2)))); }
  if (t.type === 'audio') (t.clips || []).forEach(cl => { const b = bufs[cl.media]; const x = cl.start / n * W, w = b ? Math.min(W - x, b.duration / stepDur() / n * W) : 60; g.globalAlpha = .25; g.fillRect(x, 2, w, H - 4); g.globalAlpha = 1; if (b) wave(g, b, x, 2, w, H - 4); });
}
function wave(g, b, x, y, w, h) { const d = b.getChannelData(0), step = Math.max(1, Math.floor(d.length / Math.max(1, w))); g.beginPath(); for (let i = 0; i < w; i++) { let mn = 1, mx = -1; for (let j = i * step; j < Math.min(d.length, (i + 1) * step); j += 8) { const v = d[j]; if (v < mn) mn = v; if (v > mx) mx = v; } g.moveTo(x + i + .5, y + h / 2 + mn * h / 2); g.lineTo(x + i + .5, y + h / 2 + mx * h / 2); } g.strokeStyle = g.fillStyle; g.lineWidth = 1; g.stroke(); }
function drawEditor() {
  const el = T.$('#msEdit'); const t = tr(); if (!el) return; if (!t) { el.innerHTML = '<div class="empty">Add a track to start.</div>'; return; }
  const n = steps();
  if (t.type === 'drums') {
    el.innerHTML = `<div class="ms-eh"><b>${T.esc(t.name)}</b> — click squares to place hits<span class="grow"></span><select class="rsel" id="msBeat"><option value="">Start from a beat…</option>${Object.keys(BEATS).map(k => `<option>${k}</option>`).join('')}</select><button type="button" class="rb" id="msClear">Clear</button></div><div class="ms-grid drums" style="--n:${n}">${KIT.map(([k, nm]) => `<div class="ms-row"><button type="button" class="ms-rl" data-aud="${k}">${nm}</button>${Array.from({ length: n }, (_, s) => `<button type="button" class="ms-c ${(t.pat[k] || []).includes(s) ? 'on' : ''} ${s % 4 === 0 ? 'beat' : ''} ${Math.floor(s / 16) % 2 ? 'alt' : ''}" data-k="${k}" data-s="${s}" aria-label="${nm} step ${s + 1}"></button>`).join('')}</div>`).join('')}</div>`;
    el.querySelector('.ms-grid').onmousedown = e => { const c = e.target.closest('.ms-c'); if (c) { const k = c.dataset.k, s = +c.dataset.s; const a = t.pat[k] ||= []; const i = a.indexOf(s); if (i >= 0) a.splice(i, 1); else { a.push(s); ensureAC(); drum(ac, master, k, ac.currentTime); } c.classList.toggle('on'); T.changed(); drawTracks(); }
      const l = e.target.closest('[data-aud]'); if (l) { ensureAC(); drum(ac, master, l.dataset.aud, ac.currentTime); } };
    T.$('#msBeat').onchange = e => { const b = BEATS[e.target.value]; if (!b) return; t.pat = {}; for (const k in b) t.pat[k] = []; for (let bar = 0; bar < D.bars; bar++) for (const k in b) b[k].forEach(s => t.pat[k].push(bar * 16 + s)); T.changed(); drawEditor(); drawTracks(); T.toast(e.target.value + ' beat loaded'); };
    T.$('#msClear').onclick = () => { t.pat = {}; T.changed(); drawEditor(); drawTracks(); };
  }
  if (t.type === 'synth') {
    const lo = 36, hi = 84; const rows = []; for (let m = hi; m >= lo; m--) rows.push(m);
    el.innerHTML = `<div class="ms-eh"><b>${T.esc(t.name)}</b> — click to add notes · drag a note's right edge to lengthen · right-click deletes<span class="grow"></span><select class="rsel" id="msChord"><option value="">Add chords…</option><option value="0,7,9,5">Pop (I–V–vi–IV)</option><option value="9,5,0,7">Emotional (vi–IV–I–V)</option><option value="0,9,5,7">Doo-wop (I–vi–IV–V)</option><option value="2,7,0,0">Jazz (ii–V–I)</option><option value="9,7,5,7">Minor walk (vi–V–IV–V)</option></select><select class="rsel" id="msKey">${NOTE.map((k, i) => `<option value="${i}">Key of ${k}</option>`).join('')}</select><label><input type="checkbox" id="msArm" ${armed ? 'checked' : ''}> Record keys</label><button type="button" class="rb" id="msClear">Clear</button></div>
      <div class="ms-grid roll" style="--n:${n}">${rows.map(m => `<div class="ms-row ${NOTE[m % 12].includes('#') ? 'blk' : ''}"><button type="button" class="ms-rl" data-play="${m}">${m % 12 === 0 ? nn(m) : NOTE[m % 12].includes('#') ? '' : NOTE[m % 12]}</button><div class="ms-cells" data-p="${m}">${Array.from({ length: n }, (_, s) => `<span class="ms-c ${s % 4 === 0 ? 'beat' : ''} ${Math.floor(s / 16) % 2 ? 'alt' : ''}" data-s="${s}"></span>`).join('')}</div></div>`).join('')}<div class="ms-notes" id="msNotes"></div></div>`;
    const g = el.querySelector('.ms-grid');
    const drawNotes = () => { const lay = T.$('#msNotes'); lay.innerHTML = (t.notes || []).map((x, i) => x.p < lo || x.p > hi ? '' : `<div class="ms-note" data-i="${i}" style="top:calc(${hi - x.p} * var(--rh));left:calc(var(--lw) + (100% - var(--lw)) * ${x.s / n});width:calc((100% - var(--lw)) * ${x.l / n} - 2px)"><span class="rs"></span></div>`).join(''); };
    drawNotes();
    g.onmousedown = e => {
      const note = e.target.closest('.ms-note');
      if (note) { const x = t.notes[+note.dataset.i]; if (e.button === 2) return; const cells = g.querySelector('.ms-cells').getBoundingClientRect(); const sw = cells.width / n; const x0 = e.clientX, s0 = x.s, l0 = x.l, resize = e.target.classList.contains('rs');
        const mv = m => { const d = Math.round((m.clientX - x0) / sw); if (resize) x.l = Math.max(1, l0 + d); else x.s = Math.max(0, Math.min(n - 1, s0 + d)); drawNotes(); };
        const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); T.changed(); drawTracks(); }; addEventListener('mousemove', mv); addEventListener('mouseup', up); e.preventDefault(); return; }
      const c = e.target.closest('.ms-c'); const row = e.target.closest('.ms-cells');
      if (c && row) { const p = +row.dataset.p, s = +c.dataset.s; t.notes ||= []; t.notes.push({ p, s, l: 2 }); ensureAC(); synth(ac, master, t.preset, p, ac.currentTime, .3); drawNotes(); T.changed(); drawTracks(); }
      const k = e.target.closest('[data-play]'); if (k) { ensureAC(); synth(ac, master, t.preset, +k.dataset.play, ac.currentTime, .4); }
    };
    g.oncontextmenu = e => { const note = e.target.closest('.ms-note'); if (note) { e.preventDefault(); t.notes.splice(+note.dataset.i, 1); drawNotes(); T.changed(); drawTracks(); } };
    g.scrollTop = (hi - 66) * 18;
    T.$('#msChord').onchange = e => { if (!e.target.value) return; const key = +T.$('#msKey').value, degs = e.target.value.split(',').map(Number); const per = Math.max(4, Math.floor(n / degs.length)); degs.forEach((d, i) => { const root = 48 + ((key + d) % 12); const minor = [2, 4, 9].includes(d); [0, minor ? 3 : 4, 7].forEach(iv => t.notes.push({ p: root + iv + 12, s: i * per, l: per })); }); e.target.value = ''; drawNotes(); T.changed(); drawTracks(); T.toast('Chords added — press Play'); };
    T.$('#msArm').onchange = e => { armed = e.target.checked; T.toast(armed ? 'Keys you play while the song is playing are recorded' : 'Key recording off'); };
    T.$('#msClear').onclick = () => { t.notes = []; drawNotes(); T.changed(); drawTracks(); };
  }
  if (t.type === 'audio') {
    el.innerHTML = `<div class="ms-eh"><b>${T.esc(t.name)}</b> — drag clips to move them on the beat grid<span class="grow"></span><button type="button" class="rb" id="msAddClip">${I.open} Add audio file</button></div><div class="ms-audio" id="msAud" style="--n:${n}">${Array.from({ length: D.bars }, (_, b) => `<span class="bar" style="left:${b * 16 / n * 100}%">${b + 1}</span>`).join('')}${(t.clips || []).map((cl, i) => { const b = bufs[cl.media]; const w = b ? Math.min(100 - cl.start / n * 100, b.duration / stepDur() / n * 100) : 10; return `<div class="ms-clip" data-i="${i}" style="left:${cl.start / n * 100}%;width:${w}%"><span></span><canvas></canvas><button type="button" data-del="${i}" title="Remove clip">✕</button></div>`; }).join('')}${(t.clips || []).length ? '' : '<div class="empty">Drop an audio file here, add one, or press ● to record.</div>'}</div>`;
    T.$$('.ms-clip', el).forEach((c, i) => { const cl = t.clips[i]; c.querySelector('span').textContent = cl.name; const cv = c.querySelector('canvas'); const b = bufs[cl.media]; requestAnimationFrame(() => { const r = cv.getBoundingClientRect(); cv.width = r.width; cv.height = r.height; const g = cv.getContext('2d'); g.fillStyle = '#0b6b4a'; if (b) wave(g, b, 0, 0, r.width, r.height); }); });
    T.$('#msAddClip').onclick = addAudio;
    const box = T.$('#msAud');
    box.onmousedown = e => { const del = e.target.closest('[data-del]'); if (del) { t.clips.splice(+del.dataset.del, 1); T.changed(); drawEditor(); drawTracks(); return; } const c = e.target.closest('.ms-clip'); if (!c) return; e.preventDefault(); const cl = t.clips[+c.dataset.i]; const r = box.getBoundingClientRect(), x0 = e.clientX, s0 = cl.start; const mv = m => { cl.start = Math.max(0, Math.min(n - 1, s0 + Math.round((m.clientX - x0) / r.width * n))); c.style.left = cl.start / n * 100 + '%'; }; const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); T.changed(); drawTracks(); }; addEventListener('mousemove', mv); addEventListener('mouseup', up); };
    box.ondragover = e => e.preventDefault(); box.ondrop = async e => { e.preventDefault(); e.stopPropagation(); for (const f of [...e.dataTransfer.files].filter(f => f.type.startsWith('audio/'))) await addClip(t, f, f.name); };
  }
}
async function addAudio() { const fs = await T.pick('audio/*', true); if (!fs) return; for (const f of fs) await addClip(tr(), f, f.name); }
async function addClip(t, blob, name) { const id = await T.media.put(blob); t.clips ||= []; t.clips.push({ id: T.uid(), name, start: 0, media: id }); T.changed(); await loadBuffers(); drawEditor(); }
function addTrack(type) {
  const n = { id: T.uid(), name: type === 'drums' ? 'Drums ' + (D.tracks.filter(x => x.type === 'drums').length + 1) : type === 'synth' ? 'Instrument ' + (D.tracks.filter(x => x.type === 'synth').length + 1) : 'Audio ' + (D.tracks.filter(x => x.type === 'audio').length + 1), type, vol: .8, pan: 0, mute: false, solo: false };
  if (type === 'drums') n.pat = {}; if (type === 'synth') { n.preset = 'lead'; n.notes = []; } if (type === 'audio') n.clips = [];
  D.tracks.push(n); sel = D.tracks.length - 1; T.changed(); retrack(); drawTracks(); drawEditor(); if (type === 'audio') addAudio();
}
function wire() {
  T.$('#msPlay').onclick = play;
  T.$('#msRec').onclick = recordMic;
  T.$('#msBpm').onchange = e => { D.bpm = Math.max(40, Math.min(220, +e.target.value || 96)); T.changed(); drawTracks(); };
  T.$('#msBars').onchange = e => { const nb = +e.target.value, ob = D.bars, on = ob * 16; if (nb > ob) D.tracks.forEach(t => { if (t.type === 'drums') for (const k in t.pat) { const base = t.pat[k].filter(x => x < on); t.pat[k] = []; for (let b = 0; b < nb / ob; b++) base.forEach(x => t.pat[k].push(x + b * on)); } if (t.type === 'synth') { const base = t.notes.filter(x => x.s < on); t.notes = []; for (let b = 0; b < nb / ob; b++) base.forEach(x => t.notes.push({ ...x, s: x.s + b * on })); } }); D.bars = nb; T.changed(); drawTracks(); drawEditor(); };
  T.$('#msSwing').oninput = e => { D.swing = +e.target.value; T.changed(); };
  T.$('#msMetro').onchange = e => { D.metro = e.target.checked; T.changed(); };
  T.$('#msVol').oninput = e => { D.vol = e.target.value / 100; if (master) master.gain.value = D.vol; T.changed(); };
  const tl = T.$('#msTracks');
  tl.onclick = e => { const add = e.target.closest('[data-add]'); if (add) return addTrack(add.dataset.add); const b = e.target.closest('button[data-k]'); const row = e.target.closest('.ms-tr'); if (!row) return; const t = D.tracks[+row.dataset.i];
    if (b) { t[b.dataset.k] = !t[b.dataset.k]; T.changed(); retrack(); return drawTracks(); }
    if (+row.dataset.i !== sel && !e.target.closest('input,select')) { sel = +row.dataset.i; drawTracks(); drawEditor(); } };
  tl.oninput = e => { const x = e.target.closest('[data-k]'); const row = e.target.closest('.ms-tr'); if (!x || !row) return; const t = D.tracks[+row.dataset.i]; const k = x.dataset.k; if (k === 'vol') t.vol = x.value / 100; else if (k === 'pan') t.pan = x.value / 100; else if (k === 'name') t.name = x.value; else if (k === 'preset') t.preset = x.value; T.changed(); retrack(); if (k === 'preset') { ensureAC(); synth(ac, master, t.preset, 60, ac.currentTime, .4); } };
  tl.oncontextmenu = e => { const row = e.target.closest('.ms-tr'); if (!row) return; e.preventDefault(); const i = +row.dataset.i; T.menu(row, [{ label: 'Duplicate track', fn: () => { const c = structuredClone(D.tracks[i]); c.id = T.uid(); c.name += ' copy'; D.tracks.splice(i + 1, 0, c); T.changed(); retrack(); drawTracks(); } }, { label: 'Delete track', fn: () => { D.tracks.splice(i, 1); sel = Math.max(0, Math.min(sel, D.tracks.length - 1)); T.changed(); retrack(); drawTracks(); drawEditor(); } }]); };
  document.addEventListener('keydown', keys); document.addEventListener('keyup', keyUp);
  new ResizeObserver(T.debounce(drawTracks, 100)).observe(T.$('#msTracks'));
}
function keys(e) {
  if (T.cur !== app || document.querySelector('.ov,.pal') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); return play(); }
  if (e.ctrlKey || e.metaKey || e.repeat) return;
  const k = e.key.toLowerCase(); if (k === 'z') { keyOct = Math.max(1, keyOct - 1); return T.toast('Octave ' + keyOct); } if (k === 'x') { keyOct = Math.min(7, keyOct + 1); return T.toast('Octave ' + keyOct); }
  const i = KEYMAP.indexOf(k); const t = tr(); if (i < 0 || !t) return;
  ensureAC(); const m = (keyOct + 1) * 12 + i;
  if (t.type === 'drums') { const kk = KIT[i % KIT.length][0]; drum(ac, master, kk, ac.currentTime); if (armed && playing) { const s = Math.round((ac.currentTime - startT) / stepDur()) % steps(); (t.pat[kk] ||= []).includes(s) || t.pat[kk].push(s); T.changed(); drawEditor(); } return; }
  if (t.type !== 'synth') return;
  synth(ac, master, t.preset, m, ac.currentTime, .5); held[k] = { m, at: ac.currentTime };
}
function keyUp(e) { const k = e.key.toLowerCase(); const h = held[k]; if (!h) return; delete held[k]; const t = tr(); if (armed && playing && t && t.type === 'synth') { const s = ((Math.round((h.at - startT) / stepDur()) % steps()) + steps()) % steps(); const l = Math.max(1, Math.round((ac.currentTime - h.at) / stepDur())); t.notes.push({ p: h.m, s, l }); T.changed(); drawEditor(); drawTracks(); } }

/* ---------- recording ---------- */
async function recordMic() {
  if (rec) { rec.stop(); return; }
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }); } catch (e) { return T.toast('Microphone not available here — allow it in the browser, or open Tessera from its GitHub Pages link.', 5000); }
  const chunks = []; rec = new MediaRecorder(stream); rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = async () => { stream.getTracks().forEach(t => t.stop()); const b = new Blob(chunks, { type: rec.mimeType || 'audio/webm' }); rec = null; T.$('#msRec').classList.remove('on'); if (playing) stop();
    let t = D.tracks.find(x => x.type === 'audio' && x.name.startsWith('Recording')); if (!t) { t = { id: T.uid(), name: 'Recording', type: 'audio', vol: .9, pan: 0, mute: false, solo: false, clips: [] }; D.tracks.push(t); } sel = D.tracks.indexOf(t); await addClip(t, b, 'Take ' + ((t.clips || []).length + 1)); drawTracks(); T.toast('Recording added'); };
  rec.start(); T.$('#msRec').classList.add('on'); if (!playing) play(); T.toast('Recording… press ● again to stop');
}

/* ---------- export ---------- */
async function exportWav() {
  const r = await T.modal({ title: 'Export song', body: `<div class="field"><label>Repeat the loop</label><select name="n"><option value="1">1 time</option><option value="2">2 times</option><option value="4" selected>4 times</option><option value="8">8 times</option></select></div><label><input type="checkbox" name="tail" checked> Let the last notes ring out</label>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Export WAV', value: 1, pri: true }] });
  if (!r) return null; ensureAC(); await loadBuffers();
  const loops = +r.n || 4, sr = 44100, len = loops * steps() * stepDur() + (r.tail ? 2 : 0.05);
  const oc = new OfflineAudioContext(2, Math.ceil(len * sr), sr); const m = oc.createGain(); m.gain.value = D.vol; m.connect(oc.destination);
  const outs = D.tracks.map(t => trackOut(oc, m, t)); const metro = D.metro; D.metro = false;
  for (let i = 0; i < loops * steps(); i++) scheduleStep(oc, m, outs, i % steps(), i * stepDur());
  D.metro = metro; T.toast('Rendering…', 1500);
  const buf = await oc.startRendering(); return wav(buf);
}
function wav(buf) {
  const ch = buf.numberOfChannels, n = buf.length, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * ch * 2, true);
  let peak = 0; const data = [...Array(ch)].map((_, c) => buf.getChannelData(c)); for (const d of data) for (let i = 0; i < n; i += 4) peak = Math.max(peak, Math.abs(d[i])); const k = peak > .99 ? .99 / peak : 1;
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i] * k)); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Blob([out], { type: 'audio/wav' });
}
T.renderSongWav = async rec => { const old = D; D = rec.data; try { return await exportWavQuiet(); } finally { D = old; } };
async function exportWavQuiet() { ensureAC(); await loadBuffers(); const loops = 2, sr = 44100, len = loops * steps() * stepDur() + 1.5; const oc = new OfflineAudioContext(2, Math.ceil(len * sr), sr); const m = oc.createGain(); m.gain.value = D.vol; m.connect(oc.destination); const outs = D.tracks.map(t => trackOut(oc, m, t)); const metro = D.metro; D.metro = false; for (let i = 0; i < loops * steps(); i++) scheduleStep(oc, m, outs, i % steps(), i * stepDur()); D.metro = metro; return wav(await oc.startRendering()); }
function ribbon() {
  T.ribbon([
    { name: 'Home', html: T.grp('Transport', [T.rb('play', 'Play / stop (Space)', I.play, { big: true }), T.rb('rec', 'Record mic', '<b style="color:#e03131">●</b>', { big: true })]) + T.grp('Tracks', [T.rb('add', 'Drum machine', '', { val: 'drums' }), T.rb('add', 'Instrument', '', { val: 'synth' }), T.rb('add', 'Audio file', '', { val: 'audio' })]) + T.grp('Song', [T.rb('double', 'Double length'), T.rb('random', 'Surprise me: new beat')]) },
    { name: 'Create', html: T.grp('Use in', [T.rb('tovideo', 'Video Studio soundtrack', I.play, { big: true }), T.rb('file:exp0', 'Download WAV', I.save, { big: true })]) }
  ], async (c, v) => {
    if (c === 'play') return play(); if (c === 'rec') return recordMic(); if (c === 'add') return addTrack(v);
    if (c === 'double') { if (D.bars >= 16) return T.toast('Already 16 bars'); const n = steps(); D.tracks.forEach(t => { if (t.type === 'drums') for (const k in t.pat) t.pat[k] = t.pat[k].concat(t.pat[k].map(s => s + n)); if (t.type === 'synth') t.notes = t.notes.concat(t.notes.map(x => ({ ...x, s: x.s + n }))); }); D.bars *= 2; T.$('#msBars').value = D.bars; T.changed(); drawTracks(); drawEditor(); return; }
    if (c === 'random') { const keys = Object.keys(BEATS); const k = keys[Math.floor(Math.random() * keys.length)]; let t = D.tracks.find(x => x.type === 'drums'); if (!t) { addTrack('drums'); t = tr(); } t.pat = {}; for (const kk in BEATS[k]) { t.pat[kk] = []; for (let b = 0; b < D.bars; b++) BEATS[k][kk].forEach(s => { if (Math.random() > .12) t.pat[kk].push(b * 16 + s); }); } D.bpm = { 'Hip hop': 90, House: 124, Rock: 112, Trap: 140, 'Lo-fi': 78, Reggaeton: 96 }[k]; T.$('#msBpm').value = D.bpm; sel = D.tracks.indexOf(t); T.changed(); drawTracks(); drawEditor(); return T.toast(`${k} beat at ${D.bpm} BPM`); }
    if (c === 'tovideo') { const b = await exportWavQuiet(); const id = await T.media.put(b); const list = (await T.store.list()).filter(r => r.app === 'video').sort((a, b2) => b2.updated - a.updated); let target = list[0]; const clip = { id: T.uid(), track: 3, media: id, start: 0, in: 0, dur: (2 * steps() * stepDur()) + 1.5, vol: .8 }; const med = { id, name: T.rec.name + '.wav', kind: 'audio', dur: clip.dur };
      if (!target) return T.newFile('video', 'Untitled video', { ...T.apps.video.blank(), media: [med], clips: [clip] });
      target.data.media.push(med); target.data.clips.push(clip); target.updated = Date.now(); await T.store.put(target); T.toast(`Added as the soundtrack of “${target.name}”`); return T.openRec(target); }
  });
}
T.register(app);
})();

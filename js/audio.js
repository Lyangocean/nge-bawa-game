// Sound. Music: one song, streamed quietly. Effects: one sheet of short takes (sounds/sounds.mp3) that loads after the first tap.
import { SHEET } from './sheet.js';
let ac, out, sfx, wet, song, songG, muted = false, vol = { music: 1, fx: .5 }, started = false, sheet = null, zero = 0, rainG, humS, noiseBuf, songLevel = .5, duckTill = 0;
const now = () => ac.currentTime, R = (a, b) => a + Math.random() * (b - a), last = {}, at = {};
const SONG = .30; // the song sits well under the effects, like a radio in the next room
export const isMuted = () => muted;
// the player's own levels, 0..1 each; effects start at half, which the players asked for (they were too loud)
export const getVolume = () => ({ ...vol });
export function setVolume(v) { vol = { ...vol, ...v }; if (!ac) return; sfx.gain.setTargetAtTime(vol.fx, now(), .05); songG.gain.setTargetAtTime(SONG * songLevel * vol.music, now(), .05); }
export function setMuted(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : 1, now(), .03); }
export function unlock() {
  if (started) { if (document.hidden) return; if (ac.state !== 'running') ac.resume(); if (song && song.paused) song.play().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; started = true; build(new AC()); loadSheet(); loadSong();
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ac.suspend(); song?.pause(); } else { ac.resume(); song?.play().catch(() => {}); } });
}
export function build(ctx) { // also used with an OfflineAudioContext in tests
  ac = ctx; started = true; out = ac.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ac.destination);
  const c = ac.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 4; c.release.value = .15; sfx = ac.createGain(); sfx.gain.value = vol.fx; sfx.connect(c).connect(out);
  songG = ac.createGain(); songG.gain.value = 0; songG.connect(out);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // a short, soft yard echo for the melodic sounds
  const ir = ac.createBuffer(1, ac.sampleRate * .9, ac.sampleRate), q = ir.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.exp(-i / ac.sampleRate * 7); const v = ac.createConvolver(); v.buffer = ir; wet = ac.createGain(); wet.gain.value = .16; wet.connect(v).connect(sfx);
}
export function useSheet(buf) { const d = buf.getChannelData(0); let i = 0; const n = buf.sampleRate; while (i < n && Math.abs(d[i]) < .3) i++; zero = i < n ? i / buf.sampleRate : .1; sheet = buf; }
const grab = async u => { for (let i = 0; i < 3; i++) try { const r = await fetch(u); if (r.ok) return r; } catch { /* try again */ } throw new Error(u); };
async function loadSheet() { try { useSheet(await ac.decodeAudioData(await (await grab('sounds/sounds.mp3')).arrayBuffer())); } catch { /* the game plays on without effects */ } }
async function loadSong() { try { // streamed from memory, not unpacked: a three-minute song would fill a small phone
  song = new Audio(URL.createObjectURL(await (await grab('sounds/schoolyard-memories.mp3')).blob())); song.loop = true; ac.createMediaElementSource(song).connect(songG); await song.play(); songG.gain.setTargetAtTime(SONG * songLevel * vol.music, now(), 1.2); } catch { /* no music, still a game */ } }
// the song steps back a little during a game, and for a moment when you win
export function setMusic(level) { songLevel = level; if (ac) songG.gain.setTargetAtTime(SONG * level * vol.music, Math.max(now(), duckTill), .8); }
function duck(s = 1.6) { const t = now(); duckTill = t + s; songG.gain.cancelScheduledValues(t); songG.gain.setTargetAtTime(SONG * songLevel * vol.music * .45, t, .12); songG.gain.setTargetAtTime(SONG * songLevel * vol.music, t + s, .9); }
export const songState = () => song && { t: song.currentTime, paused: song.paused, gain: songG.gain.value };

// play one take of a sound: v loudness, p pitch (1 = as recorded), d cut short, e how much echo
function hit(name, t, v = 1, p = 1, d = 0, e = 0) {
  const L = SHEET[name]; if (!sheet || !L) return; let k = Math.floor(Math.random() * L.length); if (L.length > 1 && k === last[name]) k = (k + 1) % L.length; last[name] = k; // never the same take twice in a row
  const [a, len] = L[k], s = ac.createBufferSource(), g = ac.createGain(), n = Math.min(len, d ? d * p : len); s.buffer = sheet; s.playbackRate.value = p; g.gain.setValueAtTime(v, t); if (d) { g.gain.setValueAtTime(v, t + d * .6); g.gain.linearRampToValueAtTime(0, t + d); }
  s.connect(g).connect(sfx); if (e) { const w = ac.createGain(); w.gain.value = e; g.connect(w).connect(wet); } s.start(t, zero + a, n); return s;
}
const tune = (name, semi, t, v, d) => hit(name, t, v, 2 ** (semi / 12), d, 1); // semitones above D5: everything melodic stays in the song's key
const PENTA = [-12, -10, -8, -5, -3, 0, 2, 4, 7, 9, 12];
const ok = f => (...a) => { if (ac && started && ac.state !== 'closed') f(now() + .003, ...a); };
const every = (k, gap, t) => { if (t - (at[k] ?? -9) < gap) return false; at[k] = t; return true; }; // one sound cannot pile up on itself
const vary = (a = .06) => R(1 - a, 1 + a);
export const snd = {
  bell: ok((t, v = 1) => hit('rail', t, .95 * v, vary(.01), 0, .5)),
  step: ok((t, w) => w ? hit('puddle', t, .42, vary()) : (hit('step', t, .12, vary(.1)), hit('land', t, .08, vary(.1) * 1.3))),
  jump: ok(t => hit('jump', t, .42, vary() * 1.15)), land: ok((t, v = 1) => { if (every('land', .06, t)) { hit('land', t, .6 * v, vary()); hit('grit', t, .12 * v, vary()); } }),
  pop: ok((t, k = 0) => hit('pop', t, .5, 2 ** (k / 12))), tap: ok(t => hit('tap', t, .6, 1.25)),
  note: ok((t, i = 0) => tune('marimba', PENTA[Math.min(10, Math.max(0, i))], t, .55)),
  coin: ok((t, n = 1) => { for (let i = 0; i < Math.min(n, 3); i++) hit('coin', t + i * .09, .34, vary(.03)); if (n > 2) hit('coins', t + .1, .4); }),
  pick: ok((t, i = 0) => { hit('coin', t, .22, 1 + Math.min(i, 12) * .03); tune('marimba', PENTA[5 + i % 6], t, .2, .35); }), // coins in a row climb the scale
  clink: ok((t, v = 1) => { if (every('clink', .025, t)) { hit('glassb', t, .7 * v, vary(.1)); if (v > .45) hit('glass', t, .26 * v, 1.3 * vary(.06), .22); } }),
  flick: ok(t => { hit('flick', t, .45, vary()); hit('tap', t + .03, .3, 1.5); }), thud: ok((t, v = 1) => { if (every('thud', .05, t)) hit('bounce', t, .6 * v, vary()); }),
  whoosh: ok((t, d = .35) => hit(d < .2 ? 'swish' : 'whoosh', t, .4, d < .2 ? 1.2 : vary(), d < .2 ? .25 : 0)), rope: ok(t => hit('swish', t, .5, vary())),
  wind: ok((t, p = 0) => hit('wood', t, .26, 1 + p * .5, .08)),
  splash: ok((t, v = 1) => { if (every('splash', .05, t)) hit(v > .9 ? 'plunge' : 'splash', t, .6 * Math.min(1.1, v + .2), vary()); }), drip: ok(t => hit('drip', t, .28, vary(.15))),
  oops: ok(t => { tune('marimba', -3, t, .34, .3); tune('marimba', -8, t + .14, .34, .5); }),
  good: ok((t, n = 0) => { [0, 4, 7].forEach((k, i) => tune('marimba', k + [0, 2, 5, 7][Math.min(3, n)], t + i * .07, .42)); }),
  win: ok(t => { duck(2.2); [-12, -5, 0, 4, 7].forEach((k, i) => tune('harp', k, t + i * .075, .5 - i * .03)); [12, 16, 19].forEach((k, i) => tune('marimba', k, t + .44 + i * .09, .24)); tune('harp', 12, t + .42, .34); }),
  champ: ok(t => { duck(4); [-12, -5, 0, 4, 7, 12].forEach((k, i) => tune('harp', k, t + i * .08, .5)); [[-7, 0, 5, 9], [-5, 2, 7, 11], [-12, 0, 4, 7, 12]].forEach((c, j) => c.forEach((k, i) => tune('harp', k, t + .75 + j * .5 + i * .03, .42))); [7, 12, 16, 19].forEach((k, i) => tune('marimba', k, t + 1.85 + i * .08, .26)); }),
  // a few friends clapping, then trailing off: n people
  claps: ok((t, n = 5) => { if (!every('claps', 1.2, t)) return; for (let p = 0; p < Math.min(8, n); p++) { const gap = R(.19, .27), pitch = R(.9, 1.15), v = R(.14, .26), m = 4 + Math.floor(R(0, 5)); let q = t + R(.05, .3); for (let i = 0; i < m; i++) { hit('clap', q, v * (1 - i / m * .6), pitch); q += gap * R(.9, 1.1); } } }),
  clap: ok(t => hit('clap', t, .7, vary(.04))), // one high five
  hey: ok(t => hit('pop', t, .38, 1.2 * vary(.08))), giggle: ok(t => { tune('marimba', 7, t, .2, .2); tune('marimba', 9, t + .09, .2, .25); }), wow: ok(t => { tune('harp', 4, t, .3); tune('harp', 12, t + .12, .3); }), yum: ok(t => [4, 7, 12].forEach((k, i) => tune('marimba', k, t + i * .09, .26))),
  kick: ok((t, v = 1) => { hit('kick', t, .85 * Math.min(1.15, v), vary(.05)); }), catch: ok((t, v = 1) => hit('bounce', t, .7 * v, .8 * vary())),
  clang: ok(t => { hit('post', t, .75, 1.1); }), net: ok(t => hit('net', t, .55, vary())), boing: ok(t => hit('bounce', t, .7, 1.2)),
  whistle: ok(t => hit('whistle', t, .42)), roll: ok(t => hit('roll', t, .55)),
  shutter: ok(t => hit('shutter', t, .8)),
  crunch: ok(t => hit('bite', t, .6)), bark: ok(t => hit('bark', t, .55)), chirp: ok(t => hit('bird', t, .07, vary(.12))), flap: ok(t => { for (let i = 0; i < 6; i++) hit('jump', t + i * .07, .16, 1.7 * vary(.2), .12); }),
  scratch: ok(t => hit('paper', t, .5)), page: ok(t => hit('page', t, .4)), thunder: ok(t => hit('thunder', t, .5)), bike: ok(t => hit('bike', t, .3)), horn: ok(t => hit('horn', t, .16)),
  quack: ok((t, v = 1) => { if (every('quack', .3, t)) hit('quack', t, .5 * v, vary(.08)); }), meow: ok(t => hit('meow', t, .42, vary(.05))), purr: ok(t => hit('purr', t, .8)), bikeBell: ok(t => hit('bbell', t, .42)), pour: ok(t => hit('pour', t, .4)),
  rustle: ok(t => { for (let i = 0; i < 4; i++) hit('grit', t + i * .11, .3, 1.5 * vary(.2)); hit('whoosh', t, .2, 1.4); }),
  key: ok((t, semi = 0) => tune('marimba', semi, t, .62)), // one key of the bamboo xylophone
  rain(v) { if (!ac || (!rainG && !v) || !sheet) return; if (!rainG) { const [a, n] = SHEET.rain[0], s = ac.createBufferSource(); rainG = ac.createGain(); rainG.gain.value = 0; s.buffer = sheet; s.loop = true; s.loopStart = zero + a + .05; s.loopEnd = zero + a + n - .05; s.connect(rainG).connect(sfx); s.start(0, s.loopStart); } rainG.gain.setTargetAtTime(v * .28, now(), .6); },
  // a spinning top: air rushing round, faster and brighter with speed
  hum(v) { if (!ac) return; if (!humS && v > 0) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 5; g.gain.value = 0; lg.gain.value = 0; l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(sfx); s.start(); l.start(); humS = { f, g, l, lg }; } if (humS) { humS.f.frequency.setTargetAtTime(240 + v * 520, now(), .08); humS.l.frequency.setTargetAtTime(4 + v * 14, now(), .08); const a = v > 0 ? .05 + v * .09 : 0; humS.g.gain.setTargetAtTime(a, now(), .1); humS.lg.gain.setTargetAtTime(a * .5, now(), .1); } },
};

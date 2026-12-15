import * as THREE from '../vendor/three.module.js';
import { C } from './palette.js';
import { Kit, ball, rbox, ring, cone, tube, ico, cyl, toon, toonMat, canvasTex, damp, clamp, lerp, rnd, paint } from './geo.js';
import { Kid, CAST, AUNTIE, blobShadow } from './character.js';
import { World, SPOT, BOUNDS, collide } from './world.js';
import { FX } from './fx.js';
import { TIER } from './look.js';
import { Post } from './post.js';
import { UI } from './ui.js';
import { T, CHAT, RANKS, PERKS, TAUNT, mm } from './text.js';
import { bakeIcons, SID, STICKERS, dogHead, popGeo, chinloneGeo } from './stickers.js';
import { input, initInput, pollInput, endFrame, flushInput } from './input.js';
import { snd, unlock, setMuted, isMuted, setMusic, setVolume, getVolume } from './audio.js';
import { PhotoMode } from './photo.js';
import { Marbles } from './games/marbles.js';
import { Top } from './games/top.js';
import { Boats } from './games/boats.js';
import { Seeds } from './games/seeds.js';
import { Chinlone } from './games/chinlone.js';
import { Goal } from './games/goal.js';
import { Dodge } from './games/dodge.js';
import { Grid } from './games/grid.js';
import { Run, RUNNERS } from './games/run.js';
import { Missions, GIFTS, CAPS } from './missions.js';
import { Explore } from './explore.js';
import { lookOf, newMe, fixMe, anyName, cleanName, HAIR, BAGS, WEAR } from './me.js';

const $ = id => document.getElementById(id), KEY = 'ngebawa-joy-1', WALK = 3.7, V = new THREE.Vector3();
await Promise.all([document.fonts.load('800 40px NgeBawa', 'ကA'), document.fonts.load('900 40px NgeBawa', 'ကA')]).catch(() => {});

// ---------- renderer ----------
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: TIER < 2, powerPreference: 'high-performance' });
const phone = TIER < 2, Q = { ratio: Math.min(devicePixelRatio || 1, phone ? 1.6 : 2), live: !phone }, post = phone ? null : new Post(renderer); renderer.toneMapping = THREE.CustomToneMapping; // phones: yard shadows are drawn once, kids use soft blobs
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = Q.live;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .4, 420);
const icons = bakeIcons(); await new Promise(r => setTimeout(r));
const world = new World(scene, renderer), fx = new FX(scene), ui = new UI(icons, snd); ui.cam = camera;

// ---------- camera: eased orbit around a look point, framed to fit any screen shape ----------
const cam = { l: new THREE.Vector3(4, 1, -4), yaw: 0, pitch: 22, dist: 12, shake: 0, g: null, k: 3.5,
  shot(l, yaw, pitch, w, h, k = 3.5) { this.g = { l, yaw, pitch, w, h }; this.k = k; this.block = null; },
  kick(a) { this.shake = Math.max(this.shake, a); },
  update(dt, snap) { const g = this.g; if (!g) return; const t = Math.tan(camera.fov * Math.PI / 360), d = Math.max(g.h / 2 / t, g.w / 2 / (t * camera.aspect)), k = snap ? 999 : this.k; this.l.x = damp(this.l.x, g.l[0], k * 1.5, dt); this.l.y = damp(this.l.y, g.l[1], k, dt); this.l.z = damp(this.l.z, g.l[2], k * 1.5, dt); this.yaw = damp(this.yaw, g.yaw, k, dt); const dd = this.block ? this.block(this.l, this.yaw, this.pitch, d) : d; this.boost = damp(this.boost || 0, this.block ? (1 - dd / d) * 36 : 0, 3, dt); this.pitch = damp(this.pitch, g.pitch + this.boost, k, dt); this.dist = damp(this.dist, dd, dd < this.dist - .05 && this.block ? Math.max(k, 9) : k, dt); const a = this.yaw * Math.PI / 180, b = this.pitch * Math.PI / 180; camera.position.set(this.l.x + Math.sin(a) * Math.cos(b) * this.dist, this.l.y + Math.sin(b) * this.dist, this.l.z + Math.cos(a) * Math.cos(b) * this.dist); if (this.shake > .001) { camera.position.x += (Math.random() - .5) * this.shake; camera.position.y += (Math.random() - .5) * this.shake; this.shake *= Math.exp(-9 * dt); } camera.lookAt(this.l); } };
function resize() { const w = innerWidth, h = innerHeight; const r = Math.min(Q.ratio, Math.sqrt((phone ? 1.9e6 : 4.2e6) / (w * h))); renderer.setPixelRatio(r); renderer.setSize(w, h, false); post?.size(w * r, h * r); camera.aspect = w / h; camera.fov = w < h ? 44 : 36; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------- save ----------
const fresh = () => ({ phase: 0, done: {}, kyat: 0, have: {}, ate: false, waved: {}, days: 0, st: {}, perk: {}, rank: 0, best: 0, mis: null, gifts: 0, giftOn: '', caps: [], me: null, sec: {}, fav: null, fr: {}, plant: { n: 0, on: -1 }, hs: 0 });
let S = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s.phase === 'number') S = { ...S, ...s }; if (S.me) S.me = fixMe(S.me); for (const id of ['nyo', 'frog']) if (S.have[id]) S.sec[id] = 1; } catch { /* start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: play on without saving */ } };
const ALL = ['marbles', 'top', 'boats', 'seeds', 'chinlone', 'goal', 'dodge', 'grid'], NEED = { chinlone: 2, goal: 4, dodge: 6, grid: 8 }, BOARD = 3; // stars that open a game, and the champions' board
for (const id of ALL.slice(0, 4)) if (S.done[id] && !S.st[id]) S.st[id] = [1]; // saves from the first version
const SETS = [['marbles', 'top', 'boats', 'seeds'], ['chinlone', 'goal', 'marbles', 'dodge'], ['grid', 'top', 'seeds', 'chinlone'], ['boats', 'dodge', 'goal', 'grid']];
const today = () => { const s = SETS[S.days % 4].filter(unlocked); for (const id of SETS[0]) if (s.length < 4 && !s.includes(id)) s.push(id); return s; };

// ---------- people ----------
const hero = new Kid(lookOf(S.me || newMe()));  hero.pos.set(SPOT.start[0], 0, SPOT.start[1]); scene.add(hero.obj);
const HOME = { koko: [-10.6, 5.2], susu: [-2.2, 2.9], phyo: [17.2, 6.6], mimi: [1.0, 8.1], aung: [14.6, 3.4], nila: [18.2, -6.6] };
const kids = CAST.map(o => { const k = new Kid(o); k.home = HOME[o.id]; k.cool = Math.random() * 3; k.pos.set(k.home[0], 0, k.home[1]); scene.add(k.obj); return k; });
const auntie = new Kid(AUNTIE); auntie.pos.set(18.2, 0, -9.5); scene.add(auntie.obj);
if (!Q.live) for (const k of [hero, ...kids, auntie]) k.mesh.castShadow = false;
const KID = Object.fromEntries(kids.map(k => [k.o.id, k]));

// Nyo the brown dog, chinlone ball, small birds
const nyo = (() => { const k = new Kit(), f = '#d08f56', l = '#f6d3a0'; k.add(rbox(.34, .34, .66, .16, 2), f, { p: [0, .42, 0], lo: l }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(rbox(.11, .32, .12, .05), x * z > 0 ? f : l, { p: [x * .12, .15, z * .22] }); k.push([0, .72, .4]); dogHead(k, .92); k.pop(); k.add(ring(.16, 14, 6), C.red, { p: [0, .56, .29], r: [.5, 0, 0], s: .2 }); const o = new THREE.Group(), b = new THREE.Group(), t = new Kit().add(tube([[0, 0, 0], [0, .14, -.1], [0, .28, -.08]], .05, 6, 6), f).mesh(); t.position.set(0, .54, -.3); b.add(k.mesh(), t); o.add(b, blobShadow(.36)); o.position.set(-6.2, 0, -8.0); scene.add(o); return { obj: o, pos: o.position, body: b, tail: t, t: 0, yaw: .6, sp: 0, happy: 0, friend: false, o: { size: .55 } }; })();
const balls = (() => { const m = chinloneGeo(new Kit(), .29).mesh(), b = blobShadow(.28); scene.add(m, b); return { m, b, x: 13.2, y: .3, z: 7.2, vx: 0, vy: 0, vz: 0, r: .3 }; })();
const birds = (() => { const k = new Kit(); k.add(ball(9, 7), '#fff6e6', { p: [0, .14, 0], s: [.1, .1, .16], lo: '#cfc3ec' }); k.add(ball(8, 6), '#b7a6ea', { p: [0, .26, .11], s: .075 }); k.add(cone(5), C.orange, { p: [0, .25, .2], r: [Math.PI / 2, 0, 0], s: [.025, .07, .025] }); k.add(cone(4), '#a996dd', { p: [0, .16, -.2], r: [-Math.PI / 2, 0, 0], s: [.08, .16, .025] }); for (const s of [-1, 1]) k.add(ball(7, 5), '#b7a6ea', { p: [s * .1, .17, -.02], s: [.035, .07, .13] }); const n = 8, m = new THREE.InstancedMesh(k.geometry(), toon, n); m.frustumCulled = false; scene.add(m); const b = Array.from({ length: n }, (_, i) => ({ hx: 2 + (i % 4) * .9 + rnd() * .5, hz: -7.6 + Math.floor(i / 4) * .8 + rnd() * .4, x: 0, y: 0, z: 0, a: rnd() * 6, t: rnd() * 2, fly: 0, vx: 0, vz: 0 })); b.forEach(q => { q.x = q.hx; q.z = q.hz; }); return { m, b }; })();
function scatterBirds(all) { let any = false; for (const q of birds.b) if (!q.fly && (all || Math.hypot(q.x - hero.pos.x, q.z - hero.pos.z) < 1.7)) { const a = Math.atan2(q.x - hero.pos.x, q.z - hero.pos.z) + (Math.random() - .5); q.fly = .001; q.vx = Math.sin(a) * 4; q.vz = Math.cos(a) * 4 - 1; q.a = a; any = true; } if (any) snd.flap(); }

// hopscotch that plays a tune
const hop = (() => { const n = 8, w = 1.15, x0 = SPOT.hop[0] - n * w / 2 + 2.6, z = SPOT.hop[1] + .35, t = canvasTex(1024, 128, g => { g.lineJoin = 'round'; for (let i = 0; i < n; i++) { const c = [C.red, C.orange, C.yellow, C.greenHi, C.teal, C.blue, C.purple, C.pink][i]; g.fillStyle = c; g.globalAlpha = .78; g.beginPath(); g.roundRect(i * 128 + 9, 9, 110, 110, 20); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#fff'; g.font = '900 68px NgeBawa'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mm(i + 1), i * 128 + 64, 68); } }); const m = new THREE.Mesh(new THREE.PlaneGeometry(n * w, w).rotateX(-Math.PI / 2), paint({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); m.position.set(x0 + n * w / 2, .015, z); m.receiveShadow = true; scene.add(m); return { n, w, x0, z, last: -1 }; })();

// floating goal markers
const markers = {}; for (const id of [...ALL, 'bell', 'icepop', 'lucky', 'board', 'run', 's_hide']) { const t = new THREE.CanvasTexture(icons[id]); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false })); s.scale.setScalar(1.35); s.visible = false; s.renderOrder = 5; scene.add(s); markers[id] = s; }
const arrow = new Kit().add(cone(4), C.red, { r: [Math.PI, 0, 0], s: [.2, .3, .2] }).mesh(new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false }), false); arrow.renderOrder = 5; const arrows = new THREE.InstancedMesh(arrow.geometry, arrow.material, 8); arrows.renderOrder = 5; arrows.frustumCulled = false; scene.add(arrows);
const bubblePop = new Kit(); popGeo(bubblePop); const pop = bubblePop.mesh(toon, false); pop.scale.setScalar(.42); pop.position.set(0, -.02, .1); pop.rotation.set(1.2, 0, 0); pop.visible = false; hero.hand.add(pop);
const hammer = new Kit().add(cyl(1, 1, 7), C.woodHi, { p: [0, .16, 0], s: [.03, .5, .03] }).add(rbox(.22, .13, .13, .04), C.red, { p: [0, .42, 0] }).mesh(toon, false); hammer.rotation.set(1.5, 0, 0); hammer.visible = false; hero.hand.add(hammer);

{ // the start banner of the running game, by the front wall
  const k = new Kit(), [x, z] = SPOT.run; k.push([x, 0, z - 1.2]); for (const s of [-1, 1]) { k.add(cyl(1, 1, 8), C.bamboo, { p: [s * 1.55, 1.5, 0], s: [.07, 3, .07] }); k.add(ball(8, 6), s < 0 ? C.red : C.teal, { p: [s * 1.55, 3.05, 0], s: .14, m: 'paint' }); k.add(cyl(1, 1.1, 10), C.concrete, { p: [s * 1.55, .1, 0], s: [.26, .22, .26] }); } k.pop(); scene.add(k.mesh(toon));
  const t = canvasTex(512, 128, g => { g.fillStyle = C.red; g.fillRect(0, 0, 512, 128); for (let i = 0; i < 32; i++) for (const y of [0, 1, 6, 7]) { if ((i + y) % 2) continue; g.fillStyle = '#fff8ea'; g.fillRect(i * 16, y * 16, 16, 16); } g.fillStyle = '#fff3cf'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 44px NgeBawa'; g.fillText('ကျောင်းကို ပြေး!', 256, 66); }), m = new THREE.Mesh(new THREE.PlaneGeometry(3.05, .76), paint({ map: t, side: THREE.DoubleSide })); m.position.set(x, 2.5, z - 1.2); m.castShadow = m.receiveShadow = true; scene.add(m);
}

// ---------- game context ----------
let kudos = 0, mode = 'title', game = null, gameId = null, T0 = 0, after = [], busy = 0;
const later = (s, f) => after.push({ t: s, f });
const GOLD = id => S.st[id] || (S.st[id] = []), total = () => ALL.reduce((n, id) => n + GOLD(id).reduce((a, b) => a + (b || 0), 0), 0), openLv = id => Math.min(5, GOLD(id).filter(x => x > 0).length + 1), rankOf = n => RANKS.filter(r => n >= r[0]).pop()[1], unlocked = id => total() >= (NEED[id] || 0);
let level = 1, duel = null; // the level being played, or the match against a classmate
const M3 = new Missions(() => S, save, q => { S.kyat += q.pay; save(); ui.money(S.kyat); ui.toast(q); snd.good(3); badge(); }); M3.stars = () => total();
const badge = () => { const L = M3.list(); ui.misBadge(L.filter(q => q.v >= q.n).length, L.length); };
const G = { icons, live: Q.live, camera, resize, face: id => face[id], best: () => S.best, mult: () => M3.mult, track: (k, v) => M3.track(k, v), runMis: v => M3.onRun(v),
  runDone(r) { M3.track('far', r.score); let extra = 0; for (const id of r.passed) extra += 60 + RUNNERS.findIndex(q => q[0] === id) * 40; const pay = Math.ceil(r.coins / 4); S.kyat += pay + extra; S.best = Math.max(S.best, r.score); save(); mode = 'party'; ui.quit(false); setMusic(1); later(1.5, () => { snd.coin(3); const t = RUNNERS.find(q => q[1] > S.best); ui.runCard({ ...r, who: tagName, pay, extra, best: S.best, passed: r.passed.map(id => face[id]), t: t && { img: face[t[0]], n: t[1] }, mis: M3.list() }, () => { M3.renew(); game.end(); start('run', 1); }, () => { M3.renew(); leave(); }); }); },
  scene, hero, kids, KID, cam, ui, fx, snd, input, world, usedKeys: !phone, later, skill: 0, perk: id => !!S.perk[id],
  gather(spots, x, z, skip, add) { const no = [skip].flat(), free = kids.filter(k => !no.includes(k)).sort((a, b) => a.pos.distanceToSquared(hero.pos) - b.pos.distanceToSquared(hero.pos)), f = free.slice(0, spots.length); f.forEach((k, i) => { const [a, b] = spots[i]; k.mode = 'stand'; k.goTo(a, b, () => k.faceTo(x, z), 4.6); if (k.pos.distanceTo(V.set(a, 0, b)) > 9) k.pos.set(a + (a - x) * 1.2, 0, b + (b - z) * 1.2); }); this.fans = f; },
  cast(n, first = [], skip) { const want = first.map(id => KID[id]).filter(k => k !== skip), rest = kids.filter(k => k !== skip && !want.includes(k)).sort(() => Math.random() - .5); return [...want, ...rest].slice(0, n); }, // kids who play a part in the game
  crowd(n = 4) { (this.fans || kids).slice(0, n).forEach((k, i) => later(i * .14, () => { k.act(['clap', 'nod', 'pump'][(i + kudos) % 3], 1.2); k.feel('grin', 1.4); })); if (++kudos % 2) snd.claps(Math.min(3, n)); },
  // the winning moment: a fist pump, a friend comes over for a high five, the others clap, padauk petals drift down
  proud(who, pal, big) {
    const p = who.pos, a = cam.yaw * Math.PI / 180, rx = Math.cos(a), rz = -Math.sin(a), fx0 = Math.sin(a), fz0 = Math.cos(a); who.goal = null; who.rollT = 0; who.look = null; who.yawT = a; who.acts = []; who.act('pump', .95); who.feel('grin', 3.4);
    for (let i = 0; i < (big ? 18 : 10); i++) later(i * .13, () => fx.petals(p.x, 3.3, p.z, 2.6, big ? 4 : 3));
    const rest = (this.fans || []).filter(k => k !== pal && k !== who); rest.forEach((k, i) => later(.5 + i * .12, () => { k.act(i % 3 === 1 ? 'nod' : 'clap', 1.8); k.feel('grin', 2.6); })); later(.55, () => snd.claps(big ? 7 : 4));
    if (!pal) { later(1.15, () => who.act('shy', 1.9)); return; }
    const gx = p.x - rx * .86 + fx0 * .04, gz = p.z - rz * .86 + fz0 * .04; pal.mode = 'stand'; pal.rollT = 0; pal.obj.visible = true; pal.acts = []; pal.look = null; if (Math.hypot(pal.pos.x - gx, pal.pos.z - gz) > 2.4) pal.pos.set(gx - rx * 1.9, 0, gz - rz * 1.9); pal.feel('grin', 3.4);
    pal.goTo(gx, gz, () => { pal.yawT = a + .9; }, 4.2); later(.82, () => { who.yawT = a - .9; pal.yawT = a + .9; }); later(.95, () => { who.act('five', .62); pal.act('five', .62); }); later(1.2, () => { snd.clap(); fx.sparkle(p.x - rx * .42 + fx0 * .2, 1.55, p.z - rz * .42 + fz0 * .2, 9); who.squash(-1.2); pal.squash(-1.2); });
    later(1.6, () => { who.yawT = a; pal.yawT = a; who.act('shy', 2.2); pal.act('nod', .9); });
  },
  finish(r) {
    this.last = r; const id = r.id; mode = 'party'; ui.help(null); ui.quit(false); ui.action(null); ui.gauge(null); ui.rings(null); ui.meters(null); ui.duel(null); ui.pull(null); input.tapAnywhere = input.dragMode = false; if (hero.mode !== 'stand') hero.mode = 'stand'; hero.yawT = cam.yaw * Math.PI / 180; if (duel) return duelRound(r);
    const st = GOLD(id), was = st[level - 1] || 0, before = total(), lvBefore = openLv(id), isNew = r.stars > 0 && !S.have[id], pay = r.stars ? Math.round((10 + 10 * r.stars) * (1 + (level - 1) * .35) / 5) * 5 : 5; if (r.stars) { M3.track('star', r.stars); if (r.stars > 2) M3.track('three'); } if (r.stars) { S.done[id] = true; S.have[id] = 1; st[level - 1] = Math.max(was, r.stars); } S.kyat += pay; save(); const p = hero.pos; cam.shot([p.x - .2, 1.12, p.z], cam.g.yaw, 11, 4.1, 3.2, 2.4);
    const now = total(), fresh2 = ALL.find(g => NEED[g] > before && NEED[g] <= now), up = rankOf(now) !== rankOf(before), note = fresh2 ? [T.newGame[0] + ' ' + T[fresh2][0], T.newGame[1] + ' ' + T[fresh2][1]] : up ? [T.rankUp[0] + ' ' + rankOf(now)[0], T.rankUp[1] + ' ' + rankOf(now)[1]] : openLv(id) > lvBefore && lvBefore < 5 ? T.newLevel : r.stars ? null : T.yourTurnAgain;
    if (r.stars) { snd.win(); this.proud(hero, (this.fans || [])[0], r.stars > 2); ui.shout(r.stars > 2 ? T.perfect : T.yay, true); } else { hero.act('shy', 1.8); hero.feel('grin', 2.4); snd.giggle(); (this.fans || []).forEach((k, i) => later(i * .1, () => { k.act(i % 2 ? 'nod' : 'clap', 1.4); k.feel('smile', 2.4); })); }
    later(r.stars ? 2.35 : 1.2, () => { snd.coin(r.stars ? 3 : 1); if (r.stars) for (let i = 0; i < r.stars; i++) later(.35 + i * .22, () => snd.good(i)); ui.money(S.kyat); ui.starCount(now); const again = l => () => { game.end(); start(id, l); }; ui.win({ ...r, who: tagName, level, name: SID[id].t, fresh: isNew, kyat: pay, note }, () => leave(), again(level), r.stars && level < 5 && openLv(id) > level ? again(level + 1) : null); }); } };
const games = { marbles: new Marbles(G), top: new Top(G), boats: new Boats(G), seeds: new Seeds(G), chinlone: new Chinlone(G), goal: new Goal(G), dodge: new Dodge(G), grid: new Grid(G), run: new Run(G) };
games.marbles.goal = l => { const n = [3, 4, 5, 6, 7][l - 1]; return [`Knock out ${n} marbles!`, `ဂေါ်လီ ${mm(n)} လုံး ထွက်အောင် ပစ်!`]; }; games.top.goal = l => [['Outspin the other top!', 'တခြားဂျင်ထက် ပိုကြာအောင် လည်!'], ['Outspin the other top!', 'တခြားဂျင်ထက် ပိုကြာအောင် လည်!'], ['Beat 2 tops!', 'ဂျင် ၂ လုံးကို နိုင်အောင်!'], ['Beat 2 tops!', 'ဂျင် ၂ လုံးကို နိုင်အောင်!'], ['Beat 3 tops!', 'ဂျင် ၃ လုံးကို နိုင်အောင်!']][l - 1]; games.boats.goal = l => l < 3 ? ['Reach the pond dry!', 'ရေမစိုဘဲ ကန်ထိ ရောက်အောင်!'] : ['Win the boat race!', 'လှေပြိုင်ပွဲ နိုင်အောင်!']; games.seeds.goal = l => ['Scoop all 10 seeds!', 'အစေ့ ၁၀ စေ့လုံး ကောက်!'];

const DOGSEAT = { seeds: [-3.6, -1.2], marbles: [-13.6, 1.2], top: [7.5, .2], chinlone: [-8.6, 5.9], goal: [-18.2, 1.4], dodge: [5.8, -7.6], grid: [16.0, -.6] }; // Nyo watches from behind, never in front of the camera
function pickLevel(id) { mode = 'shop'; ui.hud(false); ui.edge(null); ui.action(null); const n = openLv(id); ui.intro({ id, name: SID[id].t, level: n, open: n, stars: GOLD(id), goal: l => games[id].goal(l).map((s, i) => i ? mm(s) : s) }, l => start(id, l), () => { mode = 'play'; ui.hud(true); flushInput(); }); }
function start(id, l) { ex.drop(); ex.letGo(); level = l || 1; if (nyo.friend && DOGSEAT[id]) { nyo.pos.set(DOGSEAT[id][0], 0, DOGSEAT[id][1]); nyo.yaw = 0; nyo.sp = 0; } flushInput(); game = games[id]; gameId = id; mode = 'game'; ui.hud(false); ui.quit(true); ui.edge(null); ui.onBack = () => { if (mode === 'game') { duel = null; leave(); } }; for (const k in markers) markers[k].visible = false; arrows.visible = false; hero.goal = null; hero.speed = 0; hero.acts = []; hero.rollT = 0; G.skill = duel ? duel.skill : 0; setMusic(.6); game.begin({ level, duel: duel ? duel.kid : null }); }
function leave() { after = []; game?.end(); game = null; setMusic(1); input.tapAnywhere = input.dragMode = false; ui.help(null); ui.gauge(null); ui.rings(null); ui.meters(null); ui.duel(null); ui.pull(null); ui.quit(false); ui.onBack = null; hero.mode = 'stand'; hero.acts = []; hero.rollT = 0; hero.obj.visible = true; kids.forEach(k => { k.mode = 'stand'; k.rollT = 0; k.obj.visible = S.phase > 0; k.acts = []; if (Math.hypot(k.pos.x - k.home[0], k.pos.z - k.home[1]) > .5) k.goTo(...k.home, () => { k.yawT = Math.random() * 1.6 - .8; }, 2.8); }); G.fans = null; world.gloomT = 0; fx.rain = 0; snd.rain(0); snd.hum(0); M3.renew(); mode = 'play'; ui.hud(true); flushInput(); refresh(); }

// ---------- the champions' board: beat each classmate in two of three games ----------
const RIVALS = [['phyo', ['marbles', 'seeds', 'top'], .12], ['mimi', ['seeds', 'boats', 'chinlone'], .28], ['susu', ['chinlone', 'top', 'goal'], .44], ['koko', ['marbles', 'dodge', 'boats'], .60], ['nila', ['grid', 'seeds', 'dodge'], .75], ['aung', ['goal', 'grid', 'top'], .90]];
const face = {}; // little photos of everyone, taken at load
let boardAt = -1;
function openBoard() { mode = 'shop'; ui.hud(false); ui.edge(null); ui.action(null); hero.yawT = Math.PI; cam.shot([SPOT.board[0], 1.7, SPOT.board[1] - 1], 0, 8, 5, 3.8, 4); later(.35, () => ui.ladder({ rows: RIVALS.map(([id, gs], i) => ({ id, n: i + 1, name: [KID[id].o.en, KID[id].o.my], img: face[id], games: gs, keep: 'k_' + id, state: i < S.rank ? 'beat' : i === S.rank ? 'next' : 'lock' })).reverse() }, startMatch, () => { mode = 'play'; ui.hud(true); flushInput(); })); }
function startMatch(id, only) { const i = RIVALS.findIndex(r => r[0] === id), [, gs, sk] = RIVALS[i]; duel = { i, id, kid: KID[id], games: only ? [only, only, only] : gs, skill: Math.min(1, sk + (i < S.rank ? .15 : 0)), w: 0, l: 0, r: 0 }; ui.setDuel(face.hero, face[id]); nextRound(true); }
function nextRound(first) { const d = duel, g = d.games[d.r]; mode = 'shop'; ui.hud(false); if (first) snd.roll(); ui.versus({ who: tagName, round: d.r + 1, me: face.hero, them: face[d.id], w: d.w, l: d.l, name: [d.kid.o.en, d.kid.o.my], say: first ? TAUNT[d.id] : d.l > d.w ? T.goodGame2 : d.w > d.l ? T.notYet : TAUNT[d.id], id: g, game: T[g], quit: first ? () => { duel = null; mode = 'play'; ui.hud(true); flushInput(); } : null }, () => start(g, 1)); }
function duelRound(r) {
  const d = duel, k = d.kid, win = r.me > r.them, tie = r.me === r.them, nm = [k.o.en, k.o.my]; if (!tie) { win ? d.w++ : d.l++; d.r++; } const p = hero.pos; if (!game.keepKid) { k.goal = null; k.mode = 'stand'; k.rollT = 0; k.obj.visible = true; k.pos.set(p.x + 1.15, 0, p.z - .05); k.yawT = cam.yaw * Math.PI / 180; } cam.shot([p.x + .55, 1.1, p.z], cam.g.yaw, 12, 4.6, 3.7, 3.2); const W = win ? hero : k, L = win ? k : hero; if (tie) { snd.giggle(); hero.act('giggle', 1.2); k.act('giggle', 1.2); ui.shout(T.drawn, true); } else { W.act('pump', .95); W.feel('grin', 3); L.feel('oops', .9); later(.95, () => { W.yawT += win ? .9 : -.9; L.yawT += win ? -.9 : .9; W.act('five', .62); L.act('five', .62); L.feel('grin', 2); }); later(1.2, () => { snd.clap(); fx.sparkle(p.x + .55, 1.5, p.z + .1, 9); }); ui.shout(win ? T.youWin : [nm[0] + ' ' + T.theyWin[0], nm[1] + ' ' + T.theyWin[1]], true); if (win) { snd.win(); for (let i = 0; i < 10; i++) later(i * .13, () => fx.petals(p.x + .5, 3.3, p.z, 2.6, 3)); } else snd.good(0); }
  later(2.0, () => { game.end(); game = null; if (d.w < 2 && d.l < 2) return nextRound(); const won = d.w > d.l, fresh = won && d.i === S.rank, pay = won ? (fresh ? 100 + d.i * 40 : 60) : 20, keep = fresh ? SID['k_' + d.id] : null; S.kyat += pay; if (won) M3.track('match'); if (fresh) { S.rank++; S.have['k_' + d.id] = 1; } save(); mode = 'shop'; if (won) { S.rank === 6 && fresh ? snd.champ() : snd.win(); snd.claps(7); hero.act('shy', 2); for (let i = 0; i < 2; i++) later(i * .35, () => fx.confetti(p.x + (i % 2 ? 1.6 : -1.6), 1, p.z, 45, 1.1)); } if (S.rank === 6 && fresh) for (let i = 0; i < 18; i++) later(i * .2, () => fx.shower(p.x, 5, p.z, 4)); ui.money(S.kyat, true);
    ui.verdict({ t: won ? (S.rank === 6 && fresh ? T.champ : [T.beat[0] + ' ' + nm[0] + '!', nm[1] + 'ကို ' + T.beat[1] + '!']) : T.close, w: d.w, l: d.l, won, who: tagName, rival: nm, me: face.hero, them: face[d.id], say: won ? T.youGreat : T.goodGame, keep, kyat: pay }, () => { duel = null; leave(); }, won ? null : () => { const id = d.id; duel = null; leave(); startMatch(id); }); });
}
function give(id) { if (S.have[id]) return false; S.have[id] = 1; save(); ui.bump($('book')); ui.shout(T.newSticker, true); snd.good(1); fx.sparkle(hero.pos.x, 1.8, hero.pos.z, 18); if (id === 'nyo' || id === 'frog') later(1.6, () => ex.secret(id)); return true; }

function refresh() {
  const GAMES = today(), n = GAMES.filter(g => S.done[g]).length; if (S.phase === 1 && n === 4) { S.phase = S.ate ? 3 : 2; save(); snd.win(); }
  badge(); world.setDay([0, n * .28, 1.75, 2.1, 2.45][S.phase] ?? 1); ui.money(S.kyat, true); ui.starCount(total(), true);
  const br = mode === 'title' ? -2 : S.rank; if (boardAt !== br) { boardAt = br; world.ladder(br < 0 ? [] : RIVALS.map(([id]) => KID[id].o.my), br); } // a clean board behind the title
  const g = [[T.goalBell, 'bell'], [T.goalGames, GAMES.find(k => !S.done[k]) || 'day', GAMES.map(k => [k, S.done[k]])], [T.goalSnack, 'icepop'], [T.goalHome, 'bell'], S.rank < 6 ? [T.goalLadder, 'board'] : [T.goalFree, 'day']][S.phase]; ui.goal(...g);
}
const goals = () => ex.seek ? ex.goals() : [...(S.phase > 0 && !S.best ? [['run', SPOT.run[0], 4.4, SPOT.run[1] - 1.1]] : []), ...goals0()];
const goals0 = () => S.phase === 0 || S.phase === 3 ? [['bell', SPOT.bell[0], 4.6, SPOT.bell[1]]] : S.phase === 1 ? today().filter(k => !S.done[k]).map(k => [k, SPOT[k][0], k === 'boats' ? 2.2 : 2.5, SPOT[k][1]]) : S.phase === 2 ? [['icepop', SPOT.stall[0], 4.5, SPOT.stall[1] - 1.2], ['lucky', SPOT.lucky[0], 4.5, SPOT.lucky[1] - 1.2]] : S.phase === 4 && S.rank < 6 ? [['board', SPOT.board[0], 3.5, SPOT.board[1] - 1.2]] : [];

// ---------- things to discover ----------
const ex = new Explore(G, { S: () => S, save, track: (k, v) => M3.track(k, v), busy: s => { busy = Math.max(busy, s); hero.speed = 0; }, eat: id => eat(id), sticker: id => SID[id], hammer,
  enter() { mode = 'toy'; hero.speed = 0; hero.acts = []; ui.hud(false); ui.edge(null); ui.quit(true); ui.onBack = () => { if (mode === 'toy') ex.drop(); }; },
  leave() { mode = 'play'; ui.hud(true); ui.quit(false); ui.onBack = null; ui.help(null); flushInput(); hero.mode = 'stand'; },
  seeking(on) { mode = 'play'; ui.hud(!on); ui.help(null); ui.quit(on); ui.onBack = on ? () => ex.endSeek(false) : null; flushInput(); if (!on) refresh(); } });

// ---------- the bell ----------
function ringBell() {
  ex.drop();   busy = 1.6; const b = SPOT.bell; hero.goTo(b[0] + .25, b[1] + .85, () => { hero.yawT = Math.PI; hammer.visible = true; hero.act('ring', .62); for (let i = 0; i < 3; i++) later(i * .42, () => hero.act('ring', .42)); later(1.5, () => { hammer.visible = false; }); for (let i = 0; i < 3; i++) later(.2 + i * .42, () => { snd.bell(1 - i * .1); world.ring(); cam.kick(.14); fx.sparkle(b[0], 2.1, b[1] + .3, 12); hero.squash(-2); if (!i) scatterBirds(true); }); });
  if (S.phase === 0) { mode = 'scene'; ui.hud(false); ui.action(null); ui.edge(null); cam.shot([b[0] - .3, 1.7, b[1]], 8, 10, 5.4, 4.6, 3); later(2.2, morning); }
  else if (S.phase === 3) { mode = 'scene'; ui.hud(false); ui.action(null); ui.edge(null); cam.shot([b[0], 1.7, b[1]], -8, 10, 5.4, 4.6, 3); later(2.2, evening); }
}
function morning() { // everyone bursts out of school
  const d = [-8, -12.7]; kids.forEach((k, i) => { k.obj.visible = true; k.pos.set(d[0] + (i % 3 - 1) * .9, 0, d[1] - Math.floor(i / 3) * .4); later(i * .16, () => { k.feel('joy', 3); k.goTo(-6.6 + i * 1.35, -9.6 + (i % 2) * 1.1, () => { k.yawT = 0; k.act(i % 2 ? 'wave' : 'pump', 1.4); k.feel('joy', 2.5); }, 5.4); }); });
  cam.shot([-2.9, 1.9, -9.4], 8, 9, innerWidth < innerHeight ? 8.5 : 12, 6.2, 2.6); fx.confetti(-8, 2.6, -12.4, 110, 1.2); hero.goTo(1.9, -9.2, () => { hero.yawT = -.1; hero.act('wave', 1.6); hero.feel('joy', 2.4); }, 5);
  later(1.7, () => { snd.good(2); ui.shout(T.yay, true); fx.confetti(0, 2.2, -8, 90, 1.1); }); later(3.7, () => { S.phase = 1; give('bell'); save(); kids.forEach(k => k.goTo(...k.home, () => { k.yawT = Math.random() - .5; }, 3.4)); mode = 'play'; ui.hud(true); refresh(); });
}
const ALBUM = KEY + '-photos', album = () => { try { return JSON.parse(localStorage.getItem(ALBUM)) || []; } catch { return []; } };
function takePhoto() { // the last picture of the day, kept in the sticker book
  draw(); const w = 480, h = 270, c = document.createElement('canvas'); c.width = w; c.height = h; const W = canvas.width, H = canvas.height, k = Math.min(W / w, H / h); c.getContext('2d').drawImage(canvas, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k, 0, 0, w, h); if (tagName) { const g = c.getContext('2d'), [x, y] = ui.project(hero.headTop()), s = h / innerHeight * Math.min(1, 1), px = w / 2 + (x - innerWidth / 2) * s, py = h / 2 + (y - innerHeight / 2) * s; g.font = '900 17px NgeBawa'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#f0564a'; g.fillStyle = '#fff'; g.strokeText(tagName, px, py - 4); g.fillText(tagName, px, py - 4); } const url = c.toDataURL('image/jpeg', .82);
  try { localStorage.setItem(ALBUM, JSON.stringify([{ d: S.days + 1, url }, ...album()].slice(0, 6))); } catch { /* full or private: still shown once */ } return url;
}
function evening() { // everyone lines up for the class photo
  const x = 2.4, z = -7.4, P = ['pose', 'nod', 'pose', 'shy', 'pose', 'nod']; kids.forEach((k, i) => { const a = -1.25 + i * .5; k.pos.set(x + Math.sin(a) * 7, 0, z + 1 + Math.cos(a) * -4); k.goTo(x + (i < 3 ? -3 + i : i - 2) * .98, z - .2 - (i % 2) * .5, () => { k.yawT = 0; k.feel('smile', 9); }, 5); }); hero.goTo(x, z + .4, () => { hero.yawT = 0; }, 5.5);
  nyo.friend = true; nyo.stay = [x - 3.9, z + .5]; nyo.happy = 2; cam.shot([x, 1.15, z], 0, 7, 6.6, 3.9, 2.2); world.setDay(2.7); let pic = null; later(1.9, () => ui.shout(T.smile, true)); later(2.5, () => { kids.forEach((k, i) => { k.act(P[i], 2.6); k.feel(i % 2 ? 'joy' : 'grin', 4); }); hero.act('pose', 2.6); hero.feel('grin', 4); });
  later(3.5, () => { pic = takePhoto(); snd.shutter(); ui.flash(); }); later(4.0, () => { snd.win(); snd.claps(6); kids.forEach((k, i) => k.act(i % 2 ? 'clap' : 'five', 1.2)); hero.act('shy', 1.6); for (let i = 0; i < 12; i++) later(i * .14, () => fx.petals(x, 4.2, z + .6, 4, 4)); });
  later(5.3, () => { S.phase = 4; S.have.day = 1; S.days++; save(); ui.photo(pic, S.days, () => ui.book(S.have, true, () => { nyo.stay = null; kids.forEach(k => k.goTo(...k.home, null, 2.8)); mode = 'play'; ui.hud(true); refresh(); }, newDay, { n: total(), t: rankOf(total()) }, album(), S.sec)); });
}
function newDay() { const { phase, done, ate, waved, caps } = fresh(); S = { ...S, phase, done, ate, waved, caps }; save(); nyo.stay = null; world.rainbow = false; world.wet = 0; ex.newDay(); setup(); mode = 'play'; ui.hud(true); refresh(); }
function setup() { after = []; kids.forEach(k => { k.acts = []; k.goal = null; k.obj.visible = S.phase > 0; k.pos.set(k.home[0], 0, k.home[1]); }); if (S.phase === 0) hero.pos.set(SPOT.start[0], 0, SPOT.start[1]); hero.acts = []; refresh(); world.setDay(world.dayT, true); }

// ---------- stalls ----------
function eat(id) { pop.visible = true; hero.act('eat', 1.5); hero.feel('yum', 2); snd.crunch(); later(.75, () => snd.yum()); later(1.6, () => { pop.visible = false; }); auntie.act('wave', 1.2); auntie.feel('joy', 1.5); fx.sparkle(hero.pos.x, 1.9, hero.pos.z, 10, '#ff8fb0'); }
function afterShop() { if (S.ate && S.phase === 2) { S.phase = 3; save(); later(.8, () => { snd.good(2); refresh(); }); } mode = 'play'; ui.hud(true); refresh(); hero.act('nod', .8); hero.feel('joy', 1.4); }
function openShop() { mode = 'shop'; ui.hud(false); ui.edge(null); hero.yawT = Math.PI; snd.hey(); auntie.act('wave', 1.4); cam.shot([19.6, 1.45, -9.2], -10, 11, 5.6, 4.4, 4);
  later(.55, () => ui.shop(() => S.kyat, it => { if (S.kyat < it.price) { if (S.kyat < 20 && !S.ate) { S.ate = true; S.have[it.id] = 1; save(); ui.shout(T.treat); eat(it.id); return true; } ui.shout(T.needMore); snd.oops(); return false; } S.kyat -= it.price; S.ate = true; M3.track('snack'); const n = !S.have[it.id]; S.have[it.id] = 1; save(); ui.money(S.kyat); snd.coin(1); eat(it.id); ui.shout(n ? T.newSticker : T.yum); return true; }, afterShop)); }
function openToys() { mode = 'shop'; ui.hud(false); ui.edge(null); ui.action(null); hero.yawT = Math.PI; snd.hey(); cam.shot([15.3, 1.5, -9.4], -8, 11, 5.2, 4.2, 4);
  later(.45, () => ui.perks(PERKS, () => S.kyat, id => !!S.perk[id], it => { if (S.kyat < it.price) { ui.shout(T.needMore); snd.oops(); return false; } S.kyat -= it.price; S.perk[it.id] = 1; save(); ui.money(S.kyat); snd.coin(2); snd.good(3); hero.act('pump', .95); hero.feel('grin', 2); fx.sparkle(hero.pos.x, 1.7, hero.pos.z, 16); return true; }, () => { mode = 'play'; ui.hud(true); refresh(); })); }
function openLucky() { mode = 'shop'; ui.hud(false); ui.edge(null); hero.yawT = Math.PI; cam.shot([25.2, 1.5, -9.6], -18, 12, 5, 4.2, 4);
  later(.5, () => ui.lucky(() => S.kyat, 20, () => { if (S.kyat < 20) { ui.shout(T.needMore); snd.oops(); return null; } S.kyat -= 20; S.ate = true; const miss = STICKERS.filter(s => s.prize && !S.have[s.id]), r = Math.random(); let o; if (miss.length && r < .72) { const s = miss[Math.floor(Math.random() * miss.length)]; S.have[s.id] = 1; o = { icon: s.id, t: s.t }; } else if (r < .9) { S.kyat += 20; o = { icon: 'kyat', t: ['20 kyat back!', '၂၀ ကျပ် ပြန်ရတယ်!'] }; } else { S.kyat += 50; o = { icon: 'kyat', t: ['50 kyat!', '၅၀ ကျပ်!'] }; } save(); ui.money(S.kyat); snd.scratch(); later(.25, () => { snd.good(2); hero.act('pump', .95); hero.feel('wow', 1.2); fx.sparkle(hero.pos.x, 1.7, hero.pos.z, 16); }); return o; }, afterShop)); }

// ---------- what does the one button do here? ----------
function context() {
  const p = hero.pos, near = (q, r) => Math.hypot(p.x - q[0], p.z - q[1]) < r; if (ex.seek) return ex.context(p);
  if (near(SPOT.bell, 2.5)) return [T.ring, 'bell', ringBell, S.phase === 0 || S.phase === 3];
  if (near(SPOT.run, 2.2)) return [T.runBtn, 'run', () => start('run', 1), !S.best]; if (S.phase > 0) { if (near(SPOT.board, 1.9) && total() >= BOARD) return [T.challenge, 'board', openBoard, S.rank < 6]; if (near(SPOT.board, 1.9)) return [[`★ ${BOARD}`, `ကြယ် ${mm(BOARD)} ပွင့်`], 'board', () => { ui.shout([`Win ${BOARD} stars first!`, `ကြယ် ${mm(BOARD)} ပွင့် အရင်ရအောင်!`]); snd.hey(); }, false]; { let best = null, bd = 9; for (const id of ALL) { const d = Math.hypot(p.x - SPOT[id][0], p.z - SPOT[id][1]) / (id === 'boats' ? 3 : 2.7); if (d < 1 && d < bd) { bd = d; best = id; } } if (best) return unlocked(best) ? [T[best], best, () => pickLevel(best), !S.done[best]] : [[`★ ${NEED[best]}`, `ကြယ် ${mm(NEED[best])} ပွင့်`], best, () => { ui.shout([`Win ${NEED[best]} stars to play!`, `ကြယ် ${mm(NEED[best])} ပွင့်ရရင် ကစားလို့ရမယ်!`]); snd.hey(); }, false]; } if (near(SPOT.toys, 2.0)) return [T.toys, 'p_marble', openToys, false]; if (near(SPOT.stall, 2.6)) return [T.buy, 'icepop', openShop, S.phase === 2]; if (near(SPOT.lucky, 2.2)) return [T.draw, 'lucky', openLucky, S.phase === 2]; }
  const e = ex.context(p); if (e && !(ex.chalk && e[1] === 's_chalk') && !(ex.kiting && e[0] === T.loop)) return e;
  if (Math.hypot(p.x - nyo.pos.x, p.z - nyo.pos.z) < 2 && !nyo.friend) return [T.pet, 'nyo', () => { nyo.friend = true; nyo.happy = 3; hero.act('giggle', 1.2); hero.feel('joy', 1.6); hero.faceTo(nyo.pos.x, nyo.pos.z); snd.bark(); fx.sparkle(nyo.pos.x, .9, nyo.pos.z, 14, '#ff8fb0'); give('nyo'); }, true];
  if (S.phase > 0) for (const k of kids) if (k.pos.distanceTo(p) < 1.45 && !k.goal && k.cool5 !== true) return [T.hi, 'friends', () => { k.faceTo(p.x, p.z); hero.faceTo(k.pos.x, k.pos.z); k.cool5 = true; setTimeout(() => { k.cool5 = false; }, 2500); hero.act('five', .62); k.act('five', .62); hero.feel('grin', 1.5); k.feel('joy', 1.8); later(.26, () => snd.clap()); M3.track('five'); ui.say(k, [k.o.en + '!', k.o.my + '!']); fx.sparkle((k.pos.x + p.x) / 2, 1.7, (k.pos.z + p.z) / 2, 12, C.pink); S.waved[k.o.id] = 1; save(); if (Object.keys(S.waved).length >= 4) later(.5, () => give('friends')); }, false];
  return e || [T.jump, 'jump', null, false];
}

// ---------- golden bottle caps: six hide in new places every school day ----------
const CAPAT = [[-25, 9], [-24.6, -6], [-16, -10.5], [-8, -7], [-2, 5.6], [0.5, 11.6], [8, 11.4], [11.6, 5.2], [16.8, -4.6], [26.6, -1], [26.2, 10.8], [17, 11.6], [-10, 12], [-18.6, 10], [-19, -2.4], [6.2, -1.6], [13.6, -8.2], [-14.4, -7.4], [24, 3.6], [-6.6, 4.6]];
const capM = (() => { const k = new Kit(); k.add(cyl(1, 1.08, 18), C.gold, { r: [Math.PI / 2, 0, 0], s: [.2, .09, .2], m: 'metal' }); for (let i = 0; i < 14; i++) k.add(rbox(.045, .05, .09, .01), '#ffe27a', { p: [Math.cos(i * .449) * .21, Math.sin(i * .449) * .21, -.01], m: 'metal' }); k.add(ball(8, 5), '#e2402f', { p: [0, 0, .05], s: [.1, .1, .02] }); const m = new THREE.InstancedMesh(k.geometry(), toon, CAPS); m.frustumCulled = false; scene.add(m); return m; })();
const capSpots = () => { let q = (S.days + 3) * 7919; const a = CAPAT.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { q = (q * 16807 + 11) % 2147483647; const j = q % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, CAPS).map(i => CAPAT[i]); };
let capDay = -1, capL = [], capT = 0;
function caps() {
  if (capDay !== S.days) { capDay = S.days; capL = capSpots(); } const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1); let n = 0;
  if (S.phase > 0) capL.forEach(([x, z], i) => { if (S.caps.includes(i)) return; const d = Math.hypot(x - hero.pos.x, z - hero.pos.z); if (mode === 'play' && d < .95 && hero.hop < 1.2) { S.caps.push(i); S.kyat += 5; save(); ui.money(S.kyat); M3.track('cap'); snd.pick(S.caps.length * 2); fx.sparkle(x, .7, z, 16, '#ffe27a'); const all = S.caps.length === CAPS; if (all) { later(2.4, () => ex.secret('caps')); S.kyat += 60; save(); ui.money(S.kyat); snd.win(); hero.act('pump', .95); hero.feel('grin', 2); for (let j = 0; j < 8; j++) later(j * .13, () => fx.petals(hero.pos.x, 3.3, hero.pos.z, 2.6, 3)); ui.shout(T.capAll, true); } else ui.shout([`${T.capFound[0]} ${S.caps.length}/${CAPS}`, `${T.capFound[1]} ${mm(S.caps.length)}/${mm(CAPS)}`], true); return; } q.setFromAxisAngle(up, T0 * 2.4 + i); M.compose(V.set(x, .5 + Math.sin(T0 * 2.6 + i) * .07, z), q, one); capM.setMatrixAt(n++, M); if (d < 7 && (capT -= .016) < 0) { capT = .5; fx.sparkle(x, .55, z, 1, '#fff3a8'); } });
  capM.count = n; capM.visible = n > 0; capM.instanceMatrix.needsUpdate = true;
}

// ---------- per-frame pieces ----------
let stickOn = null, stepT = 0, puddleT = 0, splashes = 0, idleT = 0;
const inPuddle = p => { const [x, z] = SPOT.puddle; return ((p.x - x) / 3.6) ** 2 + ((p.z - z) / 2.4) ** 2 < 1 || ((p.x - x + 2.2) / 1.6) ** 2 + ((p.z - z - .9) / 1.1) ** 2 < 1 || ((p.x - x - 2.5) / 1.3) ** 2 + ((p.z - z + .7)) ** 2 < 1; };
hero.onLand = () => { const p = hero.pos; if (inPuddle(p)) { snd.splash(1.1); fx.splash(p.x, .1, p.z, 34, 1.35); hero.feel('joy', 1.4); cam.kick(.12); splashes++; M3.track('splash'); if (splashes > 1) give('frog'); else snd.giggle(); } else { snd.land(); fx.dust(p.x, p.z, 6); } };
function walk(dt) {
  const a = moveYaw(input.x, input.y) * Math.PI / 180, ix = input.x, iy = input.y, m = Math.hypot(ix, iy), dx = ix * Math.cos(a) + iy * Math.sin(a), dz = -ix * Math.sin(a) + iy * Math.cos(a), p = hero.pos;
  if (busy <= 0 && !hero.goal) {
    hero.speed = damp(hero.speed, m * WALK * (ex.fast > 0 ? 1.5 : 1), m > .05 ? 11 : 14, dt); if (m > .05) { hero.yawT = Math.atan2(dx, dz); hero.dirx = dx / m; hero.dirz = dz / m; } if (hero.speed > .05 && hero.dirx != null) { p.x += hero.dirx * hero.speed * dt; p.z += hero.dirz * hero.speed * dt; }
  }
  collide(p); { const ax = p.x - auntie.pos.x, az = p.z - auntie.pos.z, ad = Math.hypot(ax, az); if (ad < .8 && ad > .01) { p.x += ax / ad * (.8 - ad); p.z += az / ad * (.8 - ad); } } const wet = inPuddle(p) && hero.hop < .05;
  stepT -= hero.speed * dt; if (stepT < 0 && hero.hop === 0) { stepT = 1.08; snd.step(wet); if (wet) { fx.splash(p.x, .06, p.z, 9, .75); } else fx.dust(p.x, p.z, 2, world.earthTest(p.x, p.z) ? '#ffe9bd' : '#c5ee8a'); }
  if (wet && !hero.wasWet) { snd.splash(.8); fx.splash(p.x, .06, p.z, 20, 1); hero.feel('joy', 1.2); } hero.wasWet = wet;
  // musical hopscotch
  const i = Math.abs(p.z - hop.z) < hop.w * .62 && hero.hop < .1 ? Math.floor((p.x - hop.x0) / hop.w) : -1; if (i !== hop.last && i >= 0 && i < hop.n) { snd.note(i); ex.hopped(i); fx.sparkle(p.x, .2, p.z, 7); if (hero.hop === 0) { hero.jump(2.1); } } hop.last = i >= 0 && i < hop.n ? i : hero.hop > 0 ? hop.last : -1;
}
function folk(dt) {
  for (const k of kids) { if (!k.obj.visible) continue; if (k.hid) { k.look = null; k.update(dt); continue; } k.cool -= dt; const d = k.pos.distanceTo(hero.pos), idle = !k.goal && !k.acts.length; k.look = d < 5 ? hero.pos : null;
    if (mode === 'play' && idle && S.phase > 0) { if (d < 3.2) k.faceTo(hero.pos.x, hero.pos.z); if (d < 4 && k.cool < 0) { k.cool = 9 + Math.random() * 7; k.act('wave', 1.7); k.feel('joy', 1.8); if (ui.bub.length < 1) { ui.say(k, CHAT[Math.floor(Math.random() * CHAT.length)]); snd.hey(); } } else if (k.cool < 0) { k.cool = 4 + Math.random() * 6; if (Math.random() < .5) { k.jump(3); k.feel('joy', 1); } else k.act('wave', 1.4); } }
    if (mode === 'play' && !k.goal && d < .72 && d > .01) { k.pos.x += (k.pos.x - hero.pos.x) / d * 2 * dt; k.pos.z += (k.pos.z - hero.pos.z) / d * 2 * dt; if (Math.random() < dt) snd.giggle(); } else if (mode === 'play' && idle && Math.hypot(k.pos.x - k.home[0], k.pos.z - k.home[1]) > 1.6 && d > 4) k.goTo(...k.home, null, 2.2);
    k.update(dt); }
  auntie.look = hero.pos.distanceTo(auntie.pos) < 9 ? hero.pos : null; auntie.yawT = 0; auntie.update(dt);
  // dog
  const n = nyo, dx = (n.stay ? n.stay[0] : hero.pos.x) - n.pos.x, dz = (n.stay ? n.stay[1] : hero.pos.z) - n.pos.z, d = Math.hypot(dx, dz), want = n.friend && mode !== 'game' ? (d > (n.stay ? .2 : 1.7) ? Math.min(5, (d - (n.stay ? 0 : 1.4)) * 2.4) : 0) : 0; n.sp = damp(n.sp, want, 8, dt); n.t += dt * (3 + n.sp * 4); n.happy -= dt; if (d > .1 && (n.sp > .1 || d < 3)) { const y = Math.atan2(dx, dz); let q = Math.atan2(Math.sin(y - n.yaw), Math.cos(y - n.yaw)); n.yaw += q * (1 - Math.exp(-8 * dt)); } n.pos.x += Math.sin(n.yaw) * n.sp * dt; n.pos.z += Math.cos(n.yaw) * n.sp * dt; if (n.sp > .05) collide(n.pos, .25); n.obj.rotation.y = n.yaw; n.body.position.y = Math.abs(Math.sin(n.t * 1.6)) * (.03 + n.sp * .045 + (n.happy > 0 ? .28 : 0)); n.body.rotation.x = Math.sin(n.t * 3.2) * .05 * n.sp; n.tail.rotation.z = Math.sin(n.t * (n.friend ? 5 : 2.4)) * .7;
  // chinlone
  const b = balls, hx = b.x - hero.pos.x, hz = b.z - hero.pos.z, hd = Math.hypot(hx, hz); b.m.visible = b.b.visible = !(game && gameId === 'chinlone'); if (hd < .62 && b.y < 1.1 && mode === 'play') { const v = 2.6 + hero.speed * 1.05; b.vx = hx / hd * v; b.vz = hz / hd * v; b.vy = 3.2 + hero.speed * .5; snd.thud(); hero.feel('joy', .8); } b.vy -= 11 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.r) { b.y = b.r; if (b.vy < -1.2) { b.vy *= -.62; snd.land(); if (inPuddle({ x: b.x, z: b.z })) { snd.splash(.5); fx.splash(b.x, .1, b.z, 10, .8); } } else b.vy = 0; b.vx *= Math.exp(-1.1 * dt); b.vz *= Math.exp(-1.1 * dt); } const ox = b.x, oz = b.z; collide(b, .3); if (ox !== b.x) b.vx *= -.7; if (oz !== b.z) b.vz *= -.7; b.m.position.set(b.x, b.y, b.z); b.m.rotation.x += b.vz * dt / b.r; b.m.rotation.z -= b.vx * dt / b.r; b.b.position.set(b.x, .02, b.z); b.b.scale.setScalar(.3 / (1 + (b.y - .3) * .5));
  // birds
  if (mode === 'play') scatterBirds(false); const M = new THREE.Matrix4(), E = new THREE.Euler(), QQ = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1); birds.b.forEach((q, i) => { q.t -= dt; let tilt = 0, sy = 1; if (q.fly) { q.fly += dt; if (q.fly < 6) { q.x += q.vx * dt; q.z += q.vz * dt; q.y += (2.6 + q.fly) * dt; tilt = -.4; sy = 1; one.set(1 + Math.abs(Math.sin(q.fly * 22)) * 1.3, 1, 1); } else if (q.fly > 11) { one.set(1 + Math.abs(Math.sin(q.fly * 20)), 1, 1); q.x = damp(q.x, q.hx, 2.5, dt); q.z = damp(q.z, q.hz, 2.5, dt); q.y = damp(q.y, 0, 2.2, dt); if (q.y < .05) { q.y = 0; q.fly = 0; } } } else { one.set(1, 1, 1); if (q.t < 0) { q.t = .5 + Math.random() * 2; if (Math.random() < .6) { q.a = Math.random() * 6; } q.peck = Math.random() < .5 ? .4 : 0; } if (q.peck > 0) { q.peck -= dt; tilt = Math.sin(q.peck * 20) > 0 ? .7 : .1; } } M.compose(V.set(q.x, q.y, q.z), QQ.setFromEuler(E.set(tilt, q.a, 0)), one); birds.m.setMatrixAt(i, M); }); birds.m.instanceMatrix.needsUpdate = true;
  if (Math.random() < dt * .22 && !fx.rain) snd.chirp();
}
function marks() {
  const show = mode === 'play' ? goals() : [], M = new THREE.Matrix4(); for (const k in markers) markers[k].visible = false; let i = 0, best = null, bd = 1e9; for (const [id, x, y, z] of show) { const b = Math.sin(T0 * 3.4 + i) * .14, s = markers[id], d = Math.hypot(x - hero.pos.x, z - hero.pos.z); s.visible = true; s.position.set(x, y + .75 + b, z); const near = camera.position.distanceTo(s.position); s.scale.setScalar(clamp(near * .105, .35, 1.7)); s.material.opacity = clamp((near - 3) / 3, .25, 1); arrows.setMatrixAt(i++, M.makeRotationY(T0 * 2).setPosition(x, y - .12 + b, z)); if (d < bd) { bd = d; best = [id, x, y + .7, z]; } } arrows.count = i; arrows.visible = i > 0; arrows.instanceMatrix.needsUpdate = true; if (best && bd > 4) ui.edge(V.set(best[1], best[2], best[3]), best[0]); else ui.edge(null);
}
// keep it smooth: step quality down when frames are slow
let fT = 0, fN = 0, fps = 60; function watch(raw) { if (raw > .25) return; fT += raw; fN++; if (fT > 1.5) { fps = fN / fT; fT = fN = 0; if (fps < 48 && T0 > 4 && !Q.locked) { if (Q.live) { Q.live = false; renderer.shadowMap.autoUpdate = false; for (const k of [hero, ...kids, auntie]) k.mesh.castShadow = false; renderer.shadowMap.needsUpdate = true; } else if (Q.ratio > 1) { Q.ratio = Math.max(1, Q.ratio - .25); resize(); } } } }

let last = performance.now();
function draw() { if (post && post.on) { post.focus = damp(post.focus, cam.dist, 4, .016); post.render(scene, camera); } else renderer.render(scene, camera); }
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; watch(raw); step(Math.min(.05, Math.max(0, raw))); draw();
}
let whoYaw = 0, tagName = S.me?.name || '';
const found = () => Object.keys(S.sec).length;
function tags() { // names above heads
  const on = !ui.modal || mode === 'who' || mode === 'title', L = []; if (tagName && on && hero.obj.visible && (mode !== 'title' || S.me) && (mode !== 'photo' || pm.showName)) L.push(['hero', hero, tagName, gameId === 'run' && mode === 'game' ? 'me far' : 'me']);
  if (on && mode === 'play') { for (const k of kids) if (k.obj.visible && !k.hid && k.pos.distanceToSquared(hero.pos) < 30 && !ui.bub.some(b => b.kid === k)) L.push([k.o.id, k, `<span lang="my">${k.o.my}</span> ${k.o.en}`, '']); } else if (on && duel && mode === 'game') L.push([duel.id, duel.kid, `<span lang="my">${duel.kid.o.my}</span> ${duel.kid.o.en}`, '']);
  ui.tags(L);
}
function step(dt) {
  T0 += dt; busy -= dt; pollInput(); input.look = mode === 'photo' ? 2 : mode === 'play' && !ui.modal ? 1 : 0; if (mode !== 'play') lookTip(false); for (const a of after) a.t -= dt; const due = after.filter(a => a.t <= 0); after = after.filter(a => a.t > 0); due.forEach(a => a.f());
  if (mode === 'title') { const w = innerWidth < innerHeight; cam.shot([hero.pos.x - (w ? 0 : 1.25), w ? 1.15 : 1.12, hero.pos.z], -10 + Math.sin(T0 * .3) * 3, 4, w ? 3.2 : 5.4, w ? 4.4 : 2.75); hero.yawT = -.2; idleT -= dt; if (idleT < 0) { idleT = 3.4; if (Math.random() < .5) { hero.act('wave', 2); hero.feel('joy', 2); } else { hero.act(Math.random() < .5 ? 'shy' : 'nod', 1.7); hero.feel('grin', 2); } } }
  else if (mode === 'who') { const w = innerWidth < innerHeight; cam.shot([hero.pos.x - (w ? 0 : 1.15), w ? .6 : 1.0, hero.pos.z], whoYaw, 5, w ? 3.2 : 4.6, w ? 4.4 : 2.55, 4); hero.yawT = whoYaw * Math.PI / 180 + .12; }
  else if (mode === 'play') {
    walk(dt); lookAround(dt); const c = context(); follow(dt, !!c[2]); ui.action(c[0], c[1], c[3]); if (input.down) { if (c[2] && hero.hop === 0) { snd.tap(); c[2](); } else if (hero.jump(4.7, hero.speed > 2 ? Math.PI * 2 : 0)) { snd.jump(); hero.feel('joy', .9); } }
  } else if (mode === 'photo') pm.update(dt); else if (mode === 'game') game.update(dt); else if (game && mode === 'party') game.idle?.(dt);
  const st = mode === 'play' || mode === 'toy' || mode === 'game' && !!game.stick; if (st !== stickOn) { stickOn = st; document.body.classList.toggle('noStick', !st); }
  ui.actHeld(input.held); hero.update(dt); folk(dt); ex.update(dt, mode === 'game' && gameId === 'run' ? 'run' : mode); marks(); caps(); cam.update(dt); nearCut(); lensHide(); camera.updateMatrixWorld(); world.update(dt, hero.pos, camera, cam.l); fx.update(dt, cam.l, camera); ui.update(dt); tags(); endFrame();
}

// ---------- go ----------
ui.onMute = () => { setMuted(!isMuted()); $('mute').classList.toggle('off', isMuted()); try { localStorage.setItem(KEY + '-mute', isMuted() ? 1 : 0); } catch { /* fine */ } };
if (localStorage.getItem(KEY + '-mute') === '1') ui.onMute();
try { setVolume(JSON.parse(localStorage.getItem(KEY + '-vol')) || {}); } catch { /* the default levels */ }
ui.isOff = isMuted; $('mute').onclick = () => { snd.tap(); ui.soundPanel(getVolume(), isMuted(), v => { setVolume(v); try { localStorage.setItem(KEY + '-vol', JSON.stringify(getVolume())); } catch { /* fine */ } }, () => ui.onMute()); };
// ---------- looking around and the camera ----------
// when the camera turns round, poles, flags and roofs can come right up to the lens: anything that close is simply cut away
const lensHid = new Set();
function lensHide() { // a friend standing right at the lens would show cut open: hide them until the camera moves on
  const on = mode === 'play' && !OLDCAM, c = camera.position;
  for (const k of [...kids, auntie]) { const close = on && Math.hypot(k.pos.x - c.x, k.pos.z - c.z) < camera.near + .7 && c.y < 2.6 + camera.near;
    if (close && k.obj.visible) { k.obj.visible = false; lensHid.add(k); } else if (!close && lensHid.has(k)) { k.obj.visible = true; lensHid.delete(k); } }
}
function nearCut() { const n = mode === 'play' || mode === 'photo' ? clamp(cam.dist * (mode === 'photo' ? .5 : .45), .4, 6) : .4; if (Math.abs(camera.near - n) > .02) { camera.near = n; camera.updateProjectionMatrix(); } }
const view = { yaw: 0, pitch: 0, zoom: 1 };
// ---------- the follow camera ----------
// Lazy follow: after about a second of walking one way the camera eases round behind the hero; standing still it stays put.
// Dragging always wins, and the camera waits a few seconds after a drag before it follows again. Walking towards the camera
// it only turns once you keep going that way. Running pulls back, standing still drifts closer, the look point leans ahead,
// jumps never bob it, walls pull it in, and at the yard's edges or under the banyan tree it slowly frames the view.
// ?cam=old brings back the first camera (fixed direction) to compare.
const OLDCAM = /[?&]cam=old\b/.test(location.search), R2D = 180 / Math.PI, wrap = a => a - 360 * Math.round(a / 360);
const F = { yaw: 0, hold: 0, moveT: 0, still: 0, toward: 0, br: 1, lx: 0, lz: 0, sc: 0, sy: 0, sl: [0, 0, 0], sp: 0, sz: 1 };
const L = { ang: null, yaw: 0 };
function moveYaw(ix, iy) { // the camera direction the stick is read against
  if (OLDCAM) return cam.yaw;
  if (Math.hypot(ix, iy) < .2 || input.looking || input.turn) { L.ang = null; return cam.yaw; }
  const ang = Math.atan2(ix, iy); if (L.ang === null || Math.abs(Math.atan2(Math.sin(ang - L.ang), Math.cos(ang - L.ang))) > .5) { L.ang = ang; L.yaw = cam.yaw; }
  return L.yaw;
}
// things the camera must not pass through (x0, x1, z0, z1, top) and round ones (x, z, r, top)
const BLOCK = [[-23.8, 7.8, -23.2, -15.7, 9.5], [13.6, 18, -12.3, -9.4, 3.3], [18.4, 22.8, -12.3, -9.4, 3.3], [23.2, 27.6, -12.3, -9.4, 3.3], [2.8, 6.4, -11.1, -10.1, 3.2]], BLOCKC = [[SPOT.tree[0], SPOT.tree[1], 1.5, 5]];
function camBlock(l, yaw, pitch, d) {
  const a = yaw / R2D, b = pitch / R2D, ux = Math.sin(a) * Math.cos(b), uy = Math.sin(b), uz = Math.cos(a) * Math.cos(b), N = 18;
  for (let i = 1; i <= N; i++) { const t = d * i / N, x = l.x + ux * t, y = l.y + uy * t, z = l.z + uz * t;
    const hit = BLOCK.some(([x0, x1, z0, z1, h]) => y < h && x > x0 - .4 && x < x1 + .4 && z > z0 - .4 && z < z1 + .4) || BLOCKC.some(([cx, cz, r, h]) => y < h && Math.hypot(x - cx, z - cz) < r + .4);
    if (hit) return Math.max(2, t - d / N - .3); }
  return d;
}
function scenic() { // a view worth framing from where the hero stands: [camera yaw, look point x, y, z, pitch, zoom]
  const p = hero.pos, [tx, tz] = SPOT.tree, dt = Math.hypot(p.x - tx, p.z - tz);
  if (dt < 6.6) { const y = Math.atan2(p.x - tx, p.z - tz) * R2D, u = 1.4 / dt; return [y, p.x + (tx - p.x) * u, 2.3, p.z + (tz - p.z) * u, 2, 1.5]; } // stand back and take in the whole banyan
  const eb = BOUNDS.z1 - p.z, el = p.x - BOUNDS.x0, er = BOUNDS.x1 - p.x, m = Math.min(eb, el, er);
  if (m > 2.4) return null;
  if (m === eb) return [180, p.x, 1.7, p.z + 1, 6, 1.45]; // the rice fields
  if (m === el) return [90, p.x - 1, 1.7, p.z, 6, 1.45];
  return [-90, p.x + 1, 1.7, p.z, 6, 1.45];
}
function recentre() { if (mode !== 'play') return; F.yaw = hero.yawT * R2D + 180; F.hold = 0; F.sc = 0; view.pitch = 0; view.zoom = 1; snd.tap(); }
function follow(dt, busyHere) {
  const p = hero.pos, pt = innerWidth < innerHeight, small = input.touch || matchMedia('(pointer: coarse)').matches;
  if (OLDCAM) { const yaw = -p.x * .42 + view.yaw, a = yaw / R2D, z = view.zoom;
    cam.shot([p.x + (hero.dirx || 0) * hero.speed * .22 - Math.sin(a) * .9, (pt ? 1.9 : 1.75) + ex.lift * 1.5, p.z + (hero.dirz || 0) * hero.speed * .12 - Math.cos(a) * .9], yaw, 15.5 + view.pitch, (pt ? 6.2 : 11) * z, ((pt ? 8.4 : 6.7) + ex.lift * 2.6) * z, input.looking ? 7 : 3.5); return; }
  F.yaw = cam.yaw + wrap(F.yaw - cam.yaw); // never the long way round
  F.hold -= dt; if (input.looking || input.turn) { F.hold = 2.6; }
  const moving = hero.speed > .8 && busy <= 0 && !hero.goal;
  if (moving) { F.moveT += dt; F.still = 0; } else { F.moveT = 0; F.still += dt; F.toward = 0; }
  // lazy follow
  if (moving && F.hold <= 0 && hero.dirx != null) {
    const d = wrap(Math.atan2(hero.dirx, hero.dirz) * R2D + 180 - F.yaw), at = Math.abs(d) > 125; F.toward = at ? F.toward + dt : 0;
    if (!at || F.toward > 1.4) { const ramp = clamp((F.moveT - .55) / 1.1, 0, 1), rate = 1.1 * ramp * clamp(hero.speed / WALK, 0, 1.4), step = clamp(d * (1 - Math.exp(-rate * dt)), -80 * dt, 80 * dt);
      // never swing round into the school building or a stall roof by itself: only turn on while the new spot is as clear as the old one
      const w = Math.max(cam.dist, 5), at0 = { x: p.x, y: 1.45, z: p.z }, room = y => camBlock(at0, y, cam.pitch, w) / w; if (step && (room(F.yaw + step) > .8 || room(F.yaw + step) >= room(F.yaw))) F.yaw += step; }
  }
  // a view worth stopping for
  const sv = !moving && F.still > 1.4 && F.hold <= 0 && !busyHere && !ui.modal ? scenic() : null;
  if (sv) { F.sy = sv[0]; F.sl = [sv[1], sv[2], sv[3]]; F.sp = sv[4]; F.sz = sv[5]; F.yaw += wrap(F.sy - F.yaw) * (1 - Math.exp(-.8 * dt)); }
  F.sc = damp(F.sc, sv ? 1 : 0, sv ? .7 : 2.4, dt);
  // breathing room: run pulls back, a long stand drifts in closer
  const fast = ex.fast > 0 || hero.speed > WALK * 1.15, brT = fast ? 1.16 : F.still > 4 ? .8 : 1; F.br = damp(F.br, brT, brT < F.br ? .45 : 1.6, dt);
  // look ahead where the hero is going (the look point never follows a jump)
  const lead = moving ? hero.speed * .32 : 0; F.lx = damp(F.lx, (hero.dirx || 0) * lead, 2.2, dt); F.lz = damp(F.lz, (hero.dirz || 0) * lead, 2.2, dt);
  const a = F.yaw / R2D, s = F.sc, z = view.zoom * F.br * (1 + (F.sz - 1) * s), k = small ? .8 : .68;
  const lx = p.x + F.lx - Math.sin(a) * .6, ly = (pt ? 1.6 : 1.45) + ex.lift * 1.5, lz = p.z + F.lz - Math.cos(a) * .6;
  cam.shot([lx + (F.sl[0] - lx) * s, ly + (F.sl[1] - ly) * s, lz + (F.sl[2] - lz) * s], F.yaw, 11 + view.pitch + (F.sp - 11) * s, (pt ? 6.2 : 11) * k * z, ((pt ? 8.4 : 6.7) * k + ex.lift * 2.6) * z, input.looking ? 7 : 3.5);
  cam.block = camBlock;
}
function lookAround(dt) { F.yaw -= input.lx * .28 + input.turn * 100 * dt; view.yaw = F.yaw; view.pitch = clamp(view.pitch + input.ly * .16, -9, 32); view.zoom = clamp(view.zoom * input.zoom, .55, 1.45); lookTip(true, Math.abs(input.lx) + Math.abs(input.ly) + Math.abs(input.turn) * 9 + Math.abs(input.zoom - 1) * 300, dt); }
let tipT = (() => { try { return localStorage.getItem(KEY + '-look') ? -1 : 0; } catch { return -1; } })(), tipSum = 0, tipOn = false;
function lookTip(play, moved = 0, dt = 0) { // the first days only: show once how to look around, until it is used
  if (tipT < 0) return; if (!play || S.phase < 1 || ui.modal) { if (tipOn) { tipOn = false; ui.tip(null); } return; }
  tipT += dt; tipSum += moved; if (!tipOn && tipT > 3) { tipOn = true; ui.tip(input.touch ? T.lookTouch : T.lookMouse); }
  if (tipSum > 160 || tipT > 16) { tipT = -1; ui.tip(null); tipOn = false; if (tipSum > 160) try { localStorage.setItem(KEY + '-look', 1); } catch { /* fine */ } }
}
const pm = new PhotoMode({ cam, camera, hero, input, ui, snd, world, canvas, draw, days: () => S.days + 1, name: () => tagName,
  exit: () => { mode = 'play'; ui.hud(true); flushInput(); refresh(); },
  album: back => { mode = 'shop'; ui.tab = 2; ui.book(S.have, false, () => { mode = 'photo'; flushInput(); back(); }, null, { n: total(), t: rankOf(total()) }, album(), S.sec); } });
const openCamera = () => { if (mode === 'photo') return pm.close(); if (mode !== 'play' || ui.modal || hero.goal) return; ui.closeSound(); ui.hud(false); ui.edge(null); ui.action(null); flushInput(); mode = 'photo'; pm.open(); };
$('snap').onclick = openCamera; ui.onCamera = openCamera; ui.onRecentre = recentre;
$('book').onclick = () => { if (mode !== 'play') return; snd.tap(); mode = 'shop'; ui.hud(false); ui.edge(null); ui.book(S.have, false, () => { mode = 'play'; ui.hud(true); flushInput(); }, S.phase === 4 ? newDay : null, { n: total(), t: rankOf(total()) }, album(), S.sec); };
initInput(canvas, ui, unlock); addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
ex.badge(); setup(); hero.yaw = hero.yawT = -.2; for (let i = 0; i < 30; i++) step(1 / 60); cam.update(1, true);
renderer.shadowMap.needsUpdate = true; renderer.compile(scene, camera);
// photos for the score bar, the champions' board and the name card: [[id, kid, options to try on], ...]
function portraits(all) {
  const N = 192, keep = [camera.position.clone(), camera.quaternion.clone(), camera.aspect, camera.fov], pr = renderer.getPixelRatio(), folks = [hero, ...kids, auntie], vis = folks.map(k => [k.obj.visible, k.pos.clone(), k.yaw, k.yawT]), was = hero.o; renderer.setPixelRatio(1); renderer.setSize(N, N, false); post?.size(N, N); camera.aspect = 1; camera.fov = 24; camera.near = .4; camera.updateProjectionMatrix(); folks.forEach(k => { k.obj.visible = k === auntie; });
  all.forEach(([id, k, o]) => { if (o) k.restyle(o); const z = k.o.size || 1; k.obj.visible = true; k.pos.set(5.5, 0, -7.4); k.look = null; k.yaw = k.yawT = .25; k.feel('joy', 1); for (let n = 0; n < 20; n++) k.update(1 / 30); camera.position.set(5.2, 1.36 * z, -4.4); camera.lookAt(5.5, 1.30 * z, -7.4); camera.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; draw(); const c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d').drawImage(canvas, 0, 0, N, N); face[id] = c.toDataURL('image/jpeg', .88); k.obj.visible = false; k.feel('smile', 1); });
  if (hero.o !== was) hero.restyle(was); folks.forEach((k, i) => { k.obj.visible = vis[i][0]; k.pos.copy(vis[i][1]); k.yaw = vis[i][2]; k.yawT = vis[i][3]; }); camera.position.copy(keep[0]); camera.quaternion.copy(keep[1]); camera.aspect = keep[2]; camera.fov = keep[3]; camera.updateProjectionMatrix(); renderer.setPixelRatio(pr); resize(); renderer.shadowMap.needsUpdate = true; draw();
}
portraits([['hero', hero], ...kids.map(k => [k.o.id, k])]);
// ---------- who are you? ----------
function openMe(then) { // boy or girl, a name, and a few things to change; the hero on screen tries everything on
  const first = !S.me, me = fixMe(S.me || { ...newMe(), name: anyName(0) }), from = [hero.yawT, hero.pos.clone()]; let named = !first; mode = 'who'; ui.hud(false); ui.edge(null); ui.action(null); hero.goal = null; hero.speed = 0; hero.acts = []; whoYaw = cam.yaw; tagName = me.name;
  if (!face.boy) portraits([['boy', hero, lookOf(newMe())], ['girl', hero, lookOf({ ...newMe(), girl: 1, than: 1 })]]);
  hero.restyle(lookOf(me)); const show = jump => { hero.restyle(lookOf(me)); if (jump) { hero.jump(2.6); hero.feel('joy', 1.2); fx.sparkle(hero.pos.x, 1.1, hero.pos.z, 10); } };
  ui.who({ me, first, boy: face.boy, girl: face.girl, wear: WEAR, found: found(),
    sex(g) { if (me.girl === g) return; me.girl = g; me.hair = 0; if (!named) me.name = tagName = anyName(g); snd.pop(g ? 4 : 0); show(true); hero.act(g ? 'pose' : 'pump', 1); },
    next(what) { const n = { hair: HAIR[me.girl].length, skin: 4, than: 3, bag: BAGS.length }[what]; if (what === 'wear') { do me.wear = (me.wear + 1) % WEAR.length; while (WEAR[me.wear].need > found()); } else me[what] = (me[what] + 1) % n; snd.tap(); show(true); },
    name(v) { me.name = tagName = cleanName(v); named = true; return me.name; }, dice() { me.name = tagName = anyName(me.girl, me.name); named = true; snd.pop(3); hero.hop || hero.jump(2); return me.name; },
    done() { if (!me.name) me.name = anyName(me.girl); S.me = fixMe(me); tagName = S.me.name; save(); portraits([['hero', hero]]); snd.good(2); hero.act('wave', 1.3); hero.feel('joy', 1.6); then(); } });
}
draw();
ui.onGoal = () => { if (mode !== 'play') return; snd.tap(); mode = 'shop'; ui.hud(false); ui.edge(null); ui.missions({ list: M3.list(), mult: M3.mult, left: M3.left }, () => { M3.renew(); mode = 'play'; ui.hud(true); flushInput(); refresh(); }); };
function dailyGift() { // one small present per day played; missing a day costs nothing
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; if (S.giftOn === key || S.phase < 1) return false; const i = S.gifts % GIFTS.length; mode = 'shop'; ui.hud(false); ui.gift({ all: GIFTS, i, open: () => { S.giftOn = key; S.gifts++; S.kyat += GIFTS[i]; save(); snd.win(); snd.coin(3); fx.confetti(hero.pos.x, 1.4, hero.pos.z, 40); } }, () => { mode = 'play'; ui.hud(true); flushInput(); refresh(); }); return true;
}
const known = f => () => { big(); unlock(); S.me ? f() : openMe(f); };
const big = () => { if (window !== parent) try { parent.nbBig?.(); } catch { /* shown inside another site */ } };
const title = () => { mode = 'title'; ui.title(S.phase > 0, known(() => { snd.good(1); flushInput(); hero.act('wave', 1.2); hero.feel('joy', 1.5); mode = 'play'; ui.hud(true); refresh(); dailyGift(); }), known(() => { mode = 'play'; refresh(); start('run', 1); }), S.me && { img: face.hero, name: S.me.name, go: () => { unlock(); openMe(title); } }); };
title();
$('load').classList.add('off'); setTimeout(() => $('load').remove(), 600); requestAnimationFrame(t => { last = t; frame(t); });
window.NB = { get S() { return S; }, get F() { return F; }, get mode() { return mode; }, ex, get game() { return game; }, get duel() { return duel; }, G, quitAll() { duel = null; if (ui.modal) ui.close(); leave(); }, start, pickLevel, startMatch, openBoard, openToys, total, face, hero, kids, cam, games, renderer, Q, world, input, ui, SPOT, nyo, get fps() { return fps; }, step, scene, camera, THREE, post, draw };

// The schoolyard. Almost everything static is merged into one mesh, so the whole place is a handful of draw calls.
import * as THREE from '../vendor/three.module.js';
import { C } from './palette.js';
import { TIER } from './look.js';
import { topGeo, boatGeo, chinloneGeo, flopGeo } from './stickers.js';
import { Leaves, grassGeo, plantMat, scatter, groundMat, waterMat, skyMat, cloudAtlas, clouds, tread } from './nature.js';
import { Kit, ball, ico, cyl, cone, ring, disc, flat, quad, rbox, tube, setCheap, toon, toonMat, canvasTex, windTime, rnd, clamp, damp, lerp, paint } from './geo.js';

export const SPOT = { // where things are (x, z)
  start: [7, -6.2], bell: [9.6, -10.4], tree: [-11, -3.5], marbles: [-13.6, 4.2], seeds: [-4.6, 1.2], top: [7.2, 3.2], boats: [-22, 12.0],
  stall: [20.6, -8.6], lucky: [25.2, -8.6], toys: [15.8, -8.6], puddle: [21.5, 8.6], hop: [3.2, 9.6], gutterZ: 14.6, pond: [26.5, 14.6],
  goal: [-21.5, 4.6], grid: [19.4, 1.7], dodge: [1.0, -4.8], chinlone: [-5.4, 8.2], board: [4.6, -10.6], run: [13.2, 10.6],
};
export const BOUNDS = { x0: -27, x1: 28, z0: -13.2, z1: 12.8 };
const circles = [], boxes = [];
const solidC = (x, z, r) => circles.push([x, z, r]);
export const solid = solidC;
const solidB = (x, z, w, d) => boxes.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
export function collide(p, r = .34) {
  for (const [x, z, R] of circles) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = R + r; if (d < m && d > 1e-4) { p.x = x + dx / d * m; p.z = z + dz / d * m; } }
  for (const [a, b, c, d] of boxes) if (p.x > a - r && p.x < b + r && p.z > c - r && p.z < d + r) {
    const L = p.x - (a - r), R = b + r - p.x, U = p.z - (c - r), D = d + r - p.z, m = Math.min(L, R, U, D);
    if (m === L) p.x = a - r; else if (m === R) p.x = b + r; else if (m === U) p.z = c - r; else p.z = d + r;
  }
  p.x = clamp(p.x, BOUNDS.x0, BOUNDS.x1); p.z = clamp(p.z, BOUNDS.z0, BOUNDS.z1);
}

const FONT = 'NgeBawa';
function signTex(lines, bg, fg, w = 512, h = 128, border = '#fff') {
  return canvasTex(w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(([t, size, y]) => { g.font = `800 ${size}px ${FONT}`; let s = size; while (g.measureText(t).width > w - 50 && s > 10) g.font = `800 ${--s}px ${FONT}`; g.fillText(t, w / 2, y * h); });
  });
}
const plate = (tex, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint({ map: tex })); m.receiveShadow = true; return m; };

// ---------- ground: a mask (R grass, G baked contact shade, B mud); the shader paints the rest ----------
const EARTH = [[4, 0, 12, 8.5], [-7, -9, 15, 3.6], [12, -9, 15, 3.4], [-13, 3, 7, 5.5], [8, 6, 11, 6], [-4, 5, 8, 5], [20, 2, 8, 8], [-21, 10, 5.5, 3.4], [-12, 9.5, 9, 3], [21, -6, 8, 4], [0, 10, 10, 3], [16, 9, 8, 3.6], [-21.5, 2, 4.4, 6.2], [-18, -9, 6, 3]];
const GW = TIER === 2 ? 1360 : 816, GH = TIER === 2 ? 1000 : 600, X = x => (x + 34) / 68 * GW, Z = z => (z + 22) / 50 * GH, SC = s => s / 68 * GW; let maskData;
function groundMask() {
  const t = canvasTex(GW, GH, g => {
    g.fillStyle = 'rgb(255,255,0)'; g.fillRect(0, 0, GW, GH); g.filter = `blur(${SC(.28)}px)`; const el = (x, z, rx, rz, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(X(x), Z(z), SC(rx), SC(rz), 0, 0, 7); g.fill(); };
    for (const [x, z, rx, rz] of EARTH) { el(x, z, rx, rz, 'rgb(0,255,0)'); for (let a = 0; a < 14; a++) { const q = a * .4488 + rnd() * .2; el(x + Math.cos(q) * rx * .93, z + Math.sin(q) * rz * .93, .8 + rnd() * .9, .6 + rnd() * .7, 'rgb(0,255,0)'); } }
    for (let i = 0; i < 46; i++) { const [x, z, rx, rz] = EARTH[i % EARTH.length], a = rnd() * 7, r = .55 + rnd() * .4; el(x + Math.cos(a) * rx * r, z + Math.sin(a) * rz * r, .15 + rnd() * .4, .12 + rnd() * .25, 'rgba(255,255,0,.55)'); } // stray turf
    const pd = SPOT.puddle; for (const [x, z, a, b] of [[pd[0], pd[1], 4.1, 2.9], [pd[0] - 2.6, pd[1] + 1, 2, 1.5], [pd[0] + 2.8, pd[1] - .8, 1.8, 1.5], [pd[0] + 1, pd[1] + 2.2, 2, 1]]) el(x, z, a, b, 'rgb(0,255,255)');
    g.globalCompositeOperation = 'multiply'; g.filter = `blur(${SC(.55)}px)`; const sh = (x, z, w, d, k) => { const v = Math.round(255 * (1 - k)); g.fillStyle = `rgb(255,${v},255)`; g.fillRect(X(x - w / 2), Z(z - d / 2), SC(w), SC(d)); }, sr = (x, z, r, k) => { const v = Math.round(255 * (1 - k)); g.fillStyle = `rgb(255,${v},255)`; g.beginPath(); g.arc(X(x), Z(z), SC(r), 0, 7); g.fill(); };
    sh(-8, -18, 33, 9.6, .75); sr(SPOT.tree[0], SPOT.tree[1], 4.1, .5); sr(SPOT.tree[0], SPOT.tree[1], 7.4, .18); for (const x of [15.8, 20.6, 25.4]) sh(x, -10.9, 4.3, 2.6, .62); sh(-28.3, 0, 1.6, 34, .5); sh(29.9, 0, 1.6, 34, .5); sh(1, 17, 60, 1.2, .5);
    for (const [x, z] of [[8.4, -10.4], [10.8, -10.4], [14.4, -4.4], [12.5, -10.6], [28, -4.6]]) sr(x, z, .5, .5); sh(-3.2, -8.8, 2.6, .9, .45);
    sh(0, SPOT.gutterZ, 51, 3.4, .25);
  }); maskData = t.image.getContext('2d').getImageData(0, 0, GW, GH).data; return t;
}
const grassAt = (x, z) => { const i = (Math.max(0, Math.min(GH - 1, Z(z) | 0)) * GW + Math.max(0, Math.min(GW - 1, X(x) | 0))) * 4; return maskData[i] / 255 * (1 - maskData[i + 2] / 255); };

export const dusty = (g, w, h, n = 5200) => { // knock specks out of chalk so it sits in the dirt
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${.15 + rnd() * .5})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3.2, 1 + rnd() * 2.4); } g.globalCompositeOperation = 'source-over';
};
export function chalkPlane(scene, w, d, x, z, draw, y = .014) { const S = TIER === 2 ? 110 : 70, t = canvasTex(Math.round(w * S), Math.round(d * S), g => { g.lineCap = g.lineJoin = 'round'; g.scale(S, S); draw(g, w, d); g.setTransform(1, 0, 0, 1, 0, 0); dusty(g, w * S, d * S, w * d * 55); }), m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), paint({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, opacity: .92 })); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; }
function doodles(g) { // 12 x 10 m of chalk drawings
  const L = (w, c = '#fff') => { g.lineWidth = w; g.strokeStyle = c; }, line = (pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); close && g.closePath(); g.stroke(); };
  L(.09, '#ffe27a'); g.beginPath(); g.arc(1.4, 1.6, .42, 0, 7); g.stroke(); for (let a = 0; a < 8; a++) { const c = Math.cos(a * .785), s = Math.sin(a * .785); line([[1.4 + c * .58, 1.6 + s * .58], [1.4 + c * .86, 1.6 + s * .86]]); }
  L(.09, '#ffa9c4'); for (let a = 0; a < 5; a++) { g.beginPath(); g.arc(10.4 + Math.cos(a * 1.257) * .3, 5.9 + Math.sin(a * 1.257) * .3, .21, 0, 7); g.stroke(); } L(.09, '#a6f0e2'); g.beginPath(); g.moveTo(10.4, 6.35); g.quadraticCurveTo(10.55, 6.8, 10.3, 7.2); g.stroke();
  L(.09, '#a8e0ff'); line([[10.6, .8], [11.1, 1.45], [10.6, 2.3], [10.1, 1.45]], true); line([[10.6, .8], [10.6, 2.3]]); line([[10.1, 1.45], [11.1, 1.45]]); g.beginPath(); g.moveTo(10.6, 2.3); g.bezierCurveTo(10.9, 2.5, 10.3, 2.7, 10.55, 2.95); g.stroke();
  L(.09); g.beginPath(); g.arc(1.5, 5.8, .6, 0, 7); g.stroke(); g.beginPath(); g.arc(1.5, 5.85, .34, .3, 2.84); g.stroke(); for (const s of [-.2, .2]) { g.beginPath(); g.arc(1.5 + s, 5.62, .03, 0, 7); g.stroke(); }
  g.fillStyle = '#fff'; g.font = `800 .85px ${FONT}`; g.textAlign = 'center'; g.fillText('က ခ ဂ ဃ င', 6, 7.4);
}

// ---------- pieces ----------
const FINE = TIER === 2;
function school(k) {
  const x = -8, z = -19.5, W = 30, D = 6, glass = '#4a6a86'; k.push([x, 0, z]);
  k.add(rbox(W + 1.2, .5, D + 2.6, .06), C.concrete, { p: [0, .2, .9], lo: C.concreteLo }); k.add(rbox(W + 2, .12, 3.4, .03), C.concrete, { p: [0, .05, 5.4], lo: C.concreteLo });
  for (let i = 0; i < 30; i++) k.add(rbox(.96, .32, .1, .02), i % 2 ? '#b0603f' : '#a3553a', { m: 'clay', p: [-14.5 + i, .3, 5.02 - .9] }); // brick course
  for (const f of [0, 1]) {
    const y = .45 + f * 3.3; k.add(rbox(W, 3.2, D, .05), C.white, { p: [0, y + 1.6, 0], lo: '#e3d2b8', m: 'plaster' });
    k.add(rbox(W + .06, .78, D + .06, .03), f ? C.greenHi : C.green, { p: [0, y + .38, 0], lo: C.greenLo }); k.add(rbox(W + .12, .07, D + .12, .02), C.white, { p: [0, y + .8, 0] });
    k.add(rbox(W + .8, .24, D + 2.4, .05), C.concrete, { p: [0, y + 3.2, .8], lo: C.concreteLo }); k.add(rbox(W + .86, .13, .08, .02), C.greenHi, { p: [0, y + 3.22, 4.42] });
    for (let i = 0; i < 9; i++) {
      const px = -14 + i * 3.5; k.add(rbox(.40, 3.1, .40, .04), C.white, { p: [px, y + 1.55, 3.75], lo: '#d8c6ac', m: 'plaster', grain: 'yxz' }); k.add(rbox(.54, .42, .54, .04), C.green, { p: [px, y + .22, 3.75], lo: C.greenLo }); k.add(rbox(.54, .16, .54, .04), C.greenHi, { p: [px, y + 2.95, 3.75] });
      if (i < 8) {
        const cx = px + 1.75, door = i % 3 === 1 && !f;
        if (door) {
          k.add(rbox(1.42, 2.45, .16, .03), C.woodLo, { p: [cx, y + 1.22, 3.02] }); k.add(rbox(1.2, 2.28, .1, .02), '#2a1a20', { p: [cx, y + 1.16, 3.08] });
          for (const s of [-1, 1]) { k.push([cx + s * .3, y + 1.14, 3.15], [0, s * (i === 4 ? .9 : .12), 0]); k.add(rbox(.58, 2.2, .07, .02), C.green, { lo: C.greenLo }); for (const q of [-.62, .05, .68]) k.add(rbox(.42, .52, .05, .02), C.greenHi, { p: [0, q, .03], lo: C.green }); k.add(ball(6, 5), C.gold, { p: [-s * .22, -.02, .08], s: .04 }); k.pop(); }
          k.add(rbox(1.1, .28, .06, .02), '#f2e3b4', { p: [cx, y + 2.62, 3.04] });
        } else {
          k.add(rbox(1.66, 1.5, .12, .03), C.woodLo, { p: [cx, y + 1.75, 3.0] }); k.add(rbox(1.46, 1.3, .1, .01), glass, { p: [cx, y + 1.75, 3.03], lo: '#22384e', m: 'metal' }); for (const a of [-.36, 0, .36]) k.add(rbox(a ? .04 : .07, 1.32, .05, .01), C.white, { p: [cx + a * 2 * .5, y + 1.75, 3.1] }); k.add(rbox(1.48, .06, .06, .01), C.white, { p: [cx, y + 1.9, 3.1] });
          for (const s of [-1, 1]) { k.push([cx + s * 1.04, y + 1.75, 3.2], [0, s * -.42, 0]); k.add(rbox(.6, 1.52, .05, .015), C.green, { lo: C.greenLo }); for (const e of [-.27, .27]) k.add(rbox(.07, 1.56, .09, .02), C.greenHi, { p: [e, 0, .01] }); for (const e of [-.74, 0, .74]) k.add(rbox(.6, .08, .09, .02), C.greenHi, { p: [0, e, .01] }); if (FINE) for (let q = 0; q < 12; q++) if (q !== 5 && q !== 6) k.add(rbox(.46, .085, .02, .008), C.greenHi, { p: [0, -.62 + q * .113, .035], r: [.55, 0, 0], lo: C.green }); k.pop(); }
          k.add(rbox(1.9, .1, .34, .03), C.concrete, { p: [cx, y + .98, 3.12] });
        }
        if (f) { k.add(rbox(3.1, .11, .16, .03), C.greenHi, { p: [cx, y + 1.02, 3.85] }); k.add(rbox(3.1, .08, .12, .02), C.green, { p: [cx, y + .2, 3.85] }); for (let j = -4; j < 5; j++) FINE ? k.add(BAL, C.white, { p: [cx + j * .34, y + .6, 3.85], s: [1, 1, 1], lo: '#d8c6ac' }) : k.add(rbox(.09, .8, .09, .02), C.white, { p: [cx + j * .42, y + .6, 3.85] }); }
      }
    }
  }
  const ry = 7.15, roof = new THREE.CylinderGeometry(1, 1.6, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); roof.computeVertexNormals();
  k.add(roof, '#b5563a', { p: [0, ry + 1.15, .7], s: [(W + 2.6) / 2.263, 2.3, (D + 4.4) / 2.263], lo: '#9c4632', m: 'zinc' }); // painted zinc
  for (let i = -8; i <= 8; i++) k.add(rbox(.09, .07, 4.1, .02), '#c9694a', { p: [i * 1.45, ry + 1.2, 4.55], r: [.955, 0, 0], s: [1, 1, .74], m: 'zinc' }); k.add(rbox(W * .66, .26, .46, .1), '#c9694a', { p: [0, ry + 2.3, .7], m: 'zinc' }); k.add(rbox(W + 2.4, .2, .16, .05), '#8f8a94', { p: [0, ry + .08, 5.85], m: 'metal' });
  for (const s of [-1, 1]) { k.add(cyl(1, 1, 8), '#8f8a94', { p: [s * 15.2, 3.6, 4.2], s: [.09, 7.0, .09], m: 'metal' }); }
  k.push([0, 0, 4.6]); // porch
  for (const s of [-1, 1]) { k.add(rbox(.6, 6.9, .6, .06), C.white, { p: [s * 2.9, 3.9, .7], lo: '#d8c6ac', m: 'plaster' }); k.add(rbox(.8, .9, .8, .06), C.green, { p: [s * 2.9, .75, .7], lo: C.greenLo }); k.add(rbox(.78, .3, .78, .06), C.greenHi, { p: [s * 2.9, 6.4, .7] }); }
  k.add(rbox(7, 1.5, .7, .06), C.white, { p: [0, 7.2, .7], m: 'plaster' }); k.add(rbox(7.3, .16, .9, .04), C.greenHi, { p: [0, 6.42, .7] });
  const tri = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI), t2 = tri.toNonIndexed(); t2.computeVertexNormals();
  k.add(t2, '#b5563a', { p: [0, 8.75, .3], s: [4.5, 1.9, 1.9], lo: '#9c4632', m: 'zinc' }); k.add(t2, C.cream, { p: [0, 8.65, .9], s: [3.3, 1.35, .85], m: 'plaster' }); k.add(ring(.18, 24, 8), C.gold, { p: [0, 8.6, 1.35], s: .5 }); k.add(ball(16, 10), C.yellow, { p: [0, 8.6, 1.3], s: [.36, .36, .1] });
  for (let i = 0; i < 3; i++) k.add(rbox(5.6 - i * .3, .2, 1.8 - i * .5, .03), C.concrete, { p: [0, .1 + i * .17, 1.2 - i * .25], lo: C.concreteLo });
  k.pop();
  for (const px of [-12.6, -9, -5.6, 5.6, 9, 12.6]) pot(k, px, 5.2, rnd() > .5 ? C.pink : C.yellow);
  // little life along the veranda: slippers by the door, a broom, posters
  for (let i = 0; i < 7; i++) { const a = -9.6 + i * .34 + rnd() * .1; for (const q of [0, .13]) k.add(rbox(.1, .03, .24, .012), [C.sole, '#8a4a3a', '#3a6a8a'][i % 3], { m: 'plain', p: [a + q, .49, 4.15 + rnd() * .12], r: [0, rnd() * .5 - .25, 0] }); }
  k.add(cyl(1, 1, 6), C.bamboo, { p: [4.4, 1.35, 3.3], s: [.025, 1.5, .025], r: [.12, 0, .1] }); k.add(cone(9), '#b98a45', { p: [4.5, .72, 3.4], s: [.14, .5, .08], m: 'hair' });
  for (const [a, b, c, e] of [[-1.5, 2.2, '#f1d28a', .5], [-.8, 2.1, '#9fd0e0', .42], [.9, 2.2, '#f0b5a0', .5]]) k.add(rbox(e, e * 1.3, .02, .004), c, { p: [a, b, 3.05], r: [0, 0, rnd() * .08 - .04], m: 'plain' });
  k.pop(); solidB(x, z + 1, W + 1, D + 3); solidB(x, -14.6, 7, 2);
}
const BAL = new THREE.LatheGeometry([[.045, -.42], [.045, -.34], [.03, -.3], [.062, -.14], [.05, .04], [.026, .22], [.045, .34], [.045, .42]].map(p => new THREE.Vector2(...p)), 8);
function pot(k, x, z, col) {
  k.add(POT, '#b9603c', { p: [x, 0, z], lo: '#8f4632', m: 'clay' }); k.add(disc(12), '#4a3020', { p: [x, .55, z], s: .34, m: 'dirt' }); const e = k.base.elements, X0 = e[12] + x, Z0 = e[14] + z; L.crown(X0, .86, Z0, .46, .34, .46, 46, .17, '#2c5a26', '#8fc24a'); FL.push([X0, .86, Z0, .46, .36, .46, col, 12]);
}
const POT = new THREE.LatheGeometry([[.24, 0], [.30, .1], [.38, .42], [.36, .52], [.43, .54], [.43, .62], [.36, .62], [.35, .54]].map(p => new THREE.Vector2(...p)), 18);
let L, LC, FL = []; // leaf collectors: scenery, banyan crown; flowers to place
function banyan(k) {
  const [x, z] = SPOT.tree, b1 = '#8a6145', b2 = '#7a5440', lo = '#4a3330'; k.push([x, 0, z]);
  // trunk: a fluted column of fused stems
  const pr = []; for (let i = 0; i <= 18; i++) { const t = i / 18, y = t * 5.4; pr.push([1.02 + .55 * Math.pow(1 - t, 3) + .28 * Math.pow(t, 3), y]); } const tg = new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(...p)), FINE ? 56 : 24), P = tg.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i), f = 1 + .13 * Math.sin(a * 7 + y * .5) + .07 * Math.sin(a * 13 - y * .8 + 1) + .05 * Math.sin(a * 4 + 2); P.setX(i, P.getX(i) * f); P.setZ(i, P.getZ(i) * f); } tg.computeVertexNormals(); k.add(tg, b1, { m: 'bark', lo, grain: 'yxz' });
  for (let i = 0; i < 13; i++) { const a = i * .483 + .2, c = Math.cos(a), s = Math.sin(a), r = 2.5 + (i * 5 % 4) * .22, w = .2 + (i % 3) * .07, tw = .25 * Math.sin(i * 2.1); k.add(taper([[c * .85, 2.2 + (i % 3) * .6, s * .85], [c * 1.35, 1.1, s * 1.35], [c * 1.9 - s * tw, .42, s * 1.9 + c * tw], [c * r, .30, s * r], [c * (r + .5) + s * tw, .05, s * (r + .5) - c * tw]], [w * 1.2, w * 1.25, w, w * .6, .05], 14, 8), i % 2 ? b1 : b2, { lo, m: 'bark' }); }
  const br = [[-4.4, 7.0, .6], [4.2, 7.1, 1], [-1, 7.8, -3.6], [1.4, 7.0, 3.6], [-3, 7.2, 2.8], [3, 7.6, -2.4]]; for (const [bx, by, bz] of br) { k.add(taper([[bx * .06, 4.2, bz * .06], [bx * .28, 5.5, bz * .28], [bx * .62, 6.2, bz * .62], [bx, by, bz]], [.62, .46, .32, .16], 12, 9), b2, { lo: b2, m: 'bark' }); k.add(taper([[bx * .55, 6.1, bz * .55], [bx * .7 + 1, 6.9, bz * .7 - .6], [bx * .8 + 1.6, 7.8, bz * .9 - 1]], [.2, .14, .06], 8, 6), b2, { m: 'bark' }); }
  for (let i = 0; i < 22; i++) { const a = i * 1.1 + .4, r = 2.7 + (i * 7 % 6) * .5, hx = Math.cos(a) * r, hz = Math.sin(a) * r, end = [0, 2.9, 3.7, 3.1, 2.5, 3.4, 4.2][i % 7]; if (end === 0 && hz > 1) continue; const th = end ? .022 + rnd() * .035 : .10; k.add(taper([[hx * .88, 6.9, hz * .88], [hx, 5, hz], [hx * 1.01 + rnd() * .1, (5 + end) / 2, hz * 1.01], [hx * 1.02, end, hz * 1.02]], [th, th * .9, th, end ? .012 : th * 1.6], 8, 5), '#9a7656', { m: 'bark' }); if (!end) solidC(x + hx, z + hz, .2); }
  // round brick seat, worn smooth
  for (let j = 0; j < 2; j++) for (let i = 0; i < 44; i++) { const a = (i + j * .5) / 44 * 6.283, v = rnd(); k.add(rbox(.47, .2, .2, .025), v > .6 ? '#b8633f' : v > .3 ? '#a9583a' : '#9a4c34', { m: 'clay', p: [Math.cos(a) * 3.42, .12 + j * .215, Math.sin(a) * 3.42], r: [0, -a + Math.PI / 2, 0], lo: '#7d3f30' }); }
  k.add(new THREE.CylinderGeometry(3.4, 3.4, .42, 40, 1, true), '#8d7a6a', { p: [0, .21, 0], m: 'stone' }); const cap = new THREE.LatheGeometry([[2.92, .40], [2.92, .5], [2.97, .53], [3.60, .53], [3.64, .5], [3.64, .42]].reverse().map(p => new THREE.Vector2(...p)), 48); k.add(cap, '#d8c9b2', { m: 'stone' }); k.add(disc(30), '#5a4028', { p: [0, .40, 0], s: 2.94, m: 'dirt' });
  k.pop(); solidC(x, z, 3.35); for (let i = 0; i < 16; i++) { const a = i * 1.9, r = 2.15 + rnd() * .6; L.crown(x + Math.cos(a) * r, .48, z + Math.sin(a) * r, .22, .16, .22, 7, .15, '#2f5a26', '#7fae45'); }
}
function canopy() {
  const [x, z] = SPOT.tree, q = new Leaves(); for (const [a, b, c, r] of [[0, 9.2, 0, 3.9], [-4.7, 7.9, .4, 3.0], [4.7, 8.0, .4, 3.1], [-2.6, 7.7, 3.2, 2.7], [2.8, 7.6, 3.3, 2.6], [0, 8, -4, 3.2], [-4, 8.5, -3, 2.8], [4, 8.6, -3, 2.9], [-1.7, 11.3, .4, 2.9], [2.3, 11.0, -.5, 2.7], [-7.0, 7.3, -1.2, 1.9], [7.0, 7.4, -.8, 2.0], [.2, 7.5, 4.9, 1.7], [-5.7, 7.1, 2.9, 1.6], [5.8, 7.0, 2.8, 1.6], [0, 12.6, -.6, 1.9]]) q.crown(x + a, b, z + c, r, r * .66, r, Math.round(r * r * 24), .62, '#1d4522', '#9ac746', .42); return q;
}
function taper(pts, rad, seg = 10, rs = 7) { // tube whose thickness follows rad[]
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(cv, seg, 1, rs), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i <= seg; i++) { const t = i / seg, f = t * (rad.length - 1), a = Math.min(rad.length - 2, f | 0), r = lerp(rad[a], rad[a + 1], f - a); cv.getPointAt(t, c); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); } } g.computeVertexNormals(); return g;
}
function tree(k, x, z, s = 1, hue = 0, fruit) { // round mango tree
  const lo = ['#1f4d26', '#2a5522', '#24502f'][hue], hi = ['#8ab83e', '#a8c24a', '#74a844'][hue]; k.push([x, 0, z], [0, x * 3, 0], s); k.add(taper([[0, -.1, 0], [.06, .9, 0], [-.05, 1.9, .04], [0, 3, 0]], [.46, .32, .28, .22], 8, 9), '#7a5740', { lo: '#4d3830', m: 'bark' }); for (const [a, b, c] of [[-1, 3.2, .3], [1, 3.3, -.2], [.2, 3.2, .9], [0, 4.4, -.3]]) k.add(taper([[0, 1.8, 0], [a * .5, 2.6, c * .5], [a, b, c]], [.2, .13, .06], 6, 6), '#7a5740', { m: 'bark' }); k.pop();
  for (const [a, b, c, r] of [[0, 4.1, 0, 1.6], [-1.3, 3.3, .3, 1.1], [1.3, 3.4, -.2, 1.15], [.2, 3.2, 1.1, 1.05], [-.2, 5.2, 0, 1.1], [.9, 4.7, .6, .8]]) L.crown(x + a * s, b * s, z + c * s, r * s, r * .8 * s, r * s, Math.round(r * r * 44), .40 * s, lo, hi);
  if (fruit) for (let i = 0; i < 9; i++) { const a = i * 2.4; k.add(ball(8, 6), fruit, { p: [x + Math.cos(a) * 1.7 * s, (2.7 + i % 3 * .6) * s, z + (Math.abs(Math.sin(a)) * 1.6 + .3) * s], s: [.14 * s, .2 * s, .14 * s], lo: '#7a9a30', m: 'plain' }); }
}
const frond = (() => { const p = [], n = [], ix = [], uv = []; for (let i = 0; i < 17; i++) { const a = (i / 16 - .5) * 2.5, l = 1 - Math.abs(a) * .16, w = .085, c = Math.cos(a), s = Math.sin(a), k = p.length / 3, dr = -.28; p.push(.06 * c, 0, .06 * s, c * l * .6 - s * w, .03, s * l * .6 + c * w, c * l * .6 + s * w, -.03, s * l * .6 - c * w, c * l, dr * l, s * l); for (let j = 0; j < 4; j++) { n.push(c * .3, .9, s * .3); uv.push(0, 0); } ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k, k + 2, k + 1, k + 1, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; })();
function palm(k, x, z, h = 8) { // toddy palm: round fan leaves
  k.push([x, 0, z]); k.add(taper([[0, 0, 0], [.22, h * .35, 0], [.18, h * .7, 0], [.1, h, 0]], [.42, .26, .24, .2], 12, 9), '#8f7260', { lo: '#5f4a48', m: 'bark', grain: 'yxz' });
  for (let i = 0; i < 18; i++) { const a = i * 2.4, up = 1.15 - i * .115; k.push([.1, h + .1, 0], [0, a, 0]).push([0, 0, 0], [0, 0, up]); k.add(cyl(1, 1, 4), '#7d9a45', { p: [.5, 0, 0], r: [0, 0, Math.PI / 2], s: [.03, 1, .03], m: 'plain' }); k.add(frond, i > 13 ? '#b09a4a' : i % 2 ? '#7fae45' : '#5a9440', { p: [.95, 0, 0], s: 1.25, r: [.2, 0, 0], m: 'plain' }); k.pop().pop(); }
  for (let i = 0; i < 6; i++) k.add(ball(10, 7), '#3d2a33', { p: [.1 + Math.cos(i * 1.05) * .32, h - .25 - (i % 2) * .16, Math.sin(i * 1.05) * .32], s: .2, m: 'plain' }); k.pop();
}
function bellFrame(k) {
  const [x, z] = SPOT.bell; k.push([x, 0, z]); k.add(rbox(3.5, .14, 1.7, .04), C.concrete, { p: [0, .05, .1], lo: C.concreteLo });
  for (const s of [-1, 1]) { k.add(rbox(.24, 3.1, .24, .04), C.green, { p: [s * 1.15, 1.55, 0], r: [0, 0, s * -.05], lo: C.greenLo }); k.add(rbox(.46, .4, .46, .05), C.concrete, { p: [s * 1.2, .22, 0], lo: C.concreteLo }); k.add(rbox(.1, .9, .1, .02), C.green, { p: [s * .84, 2.7, 0], r: [0, 0, s * .8] }); solidC(x + s * 1.2, z, .25); }
  k.add(rbox(3.0, .24, .26, .05), C.greenHi, { p: [0, 3.0, 0], lo: C.green }); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.add(rbox(3.5, .05, .62, .02), '#b5563a', { p: [0, 3.56 - i * .25, s * (.26 + i * .42)], r: [s * .5, 0, 0], lo: '#97432f', m: 'zinc' }); k.add(rbox(3.6, .12, .18, .05), '#c9694a', { p: [0, 3.71, 0], m: 'zinc' }); k.pop();
}
export function railGeo(k = new Kit()) { // a short piece of railway line, hung by rope
  k.add(rbox(1.5, .13, .34, .04), C.iron, { p: [0, -.86, 0], lo: C.ironLo }); k.add(rbox(1.5, .34, .09, .03), '#7b789c', { p: [0, -.66, 0] }); k.add(rbox(1.5, .14, .2, .05), '#aaa6c8', { p: [0, -.45, 0] });
  for (const s of [-1, 1]) { k.add(cyl(1, 1, 6), '#e8c98f', { p: [s * .52, -.2, 0], s: [.035, .42, .035] }); k.add(ring(.2, 10, 5), '#e8c98f', { p: [s * .52, -.62, 0], r: [0, Math.PI / 2, 0], s: [.19, .3, .2] }); } return k;
}
function stall(k, x, z, A, B, i) {
  k.push([x, 0, z]); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.add(cyl(1, 1, 7), C.bamboo, { p: [sx * 1.85, sz > 0 ? 1.25 : 1.45, sz * .95], s: [.085, sz > 0 ? 2.5 : 2.9, .085], lo: '#c09a52' });
  k.add(rbox(3.9, .16, 1.8, .06), C.woodHi, { p: [0, .98, .1], lo: C.wood }); k.add(rbox(3.7, .62, .12, .05), A, { p: [0, .62, .95], lo: A }); for (let j = 0; j < 6; j++) k.add(rbox(.3, .62, .13, .05), B, { p: [-1.55 + j * .62, .62, .96] });
  for (let j = 0; j < 7; j++) { const c = j % 2 ? B : A, ax = -1.92 + j * .64; k.add(rbox(.645, .1, 2.6, .04), c, { p: [ax, 2.66, .12], r: [.17, 0, 0] }); k.add(ball(8, 6), c, { p: [ax, 2.42, 1.42], s: [.32, .2, .07] }); }
  if (i === 0) { // snacks
    for (let j = 0; j < 3; j++) { k.add(cyl(1, 1, 10), '#dff3ff', { p: [-1.45 + j * .5, 1.34, -.3], s: [.2, .52, .2] }); k.add(cyl(1, 1, 10), [C.red, C.yellow, C.greenHi][j], { p: [-1.45 + j * .5, 1.25, -.3], s: [.21, .3, .21] }); k.add(cyl(1, 1, 10), C.red, { p: [-1.45 + j * .5, 1.64, -.3], s: [.22, .1, .22] }); }
    k.add(cyl(1, .7, 14), '#cfc9e6', { p: [-.95, 1.14, .45], s: [.5, .18, .5] }); for (let j = 0; j < 9; j++) k.add(ball(7, 5), j % 2 ? '#f7a63e' : '#ffc45a', { p: [-.95 + Math.cos(j * 2.1) * .28 * (j > 6 ? .3 : 1), 1.26 + (j > 5 ? .1 : 0), .45 + Math.sin(j * 2.1) * .28 * (j > 6 ? .3 : 1)], s: [.15, .09, .13] });
    k.add(rbox(1.15, .66, .8, .1), '#6cc6f5', { p: [1.1, 1.38, .1], lo: '#3f9fe0' }); k.add(rbox(1.2, .14, .85, .06), C.white, { p: [1.1, 1.74, .1] }); for (let j = 0; j < 3; j++) { k.push([.8 + j * .3, 1.95, .1], [0, 0, (j - 1) * -.2]); k.add(rbox(.17, .4, .12, .06), [C.red, C.yellow, C.greenHi][j], { p: [0, .06, 0] }); k.pop(); }
  } else if (i === 1) { // toys: marbles in jars, tops, paper boats, rattan balls, pinwheels
    for (let j = 0; j < 3; j++) { const jx = -1.5 + j * .5; k.add(cyl(1, 1, 12), '#dff3ff', { p: [jx, 1.3, -.28], s: [.21, .48, .21] }); for (let q = 0; q < 8; q++) k.add(ball(7, 5), [C.red, C.teal, C.yellow, C.purple, C.blue][(q + j) % 5], { p: [jx + Math.cos(q * 2.4) * .15, 1.12 + q * .05, -.28 + Math.sin(q * 2.4) * .17], s: .075 }); k.add(cyl(1, 1, 12), [C.red, C.teal, C.yellow][j], { p: [jx, 1.58, -.28], s: [.22, .08, .22] }); }
    for (let j = 0; j < 4; j++) { k.push([-1.5 + j * .42, 1.08, .5], [0, j, .5], .34); topGeo(k, [C.red, C.teal, C.purple, C.orange][j], [C.yellow, C.white, C.pink, C.white][j]); k.pop(); }
    for (let j = 0; j < 2; j++) { k.push([.42 + j * .62, 1.12, .5], [0, .5 + j * .5, 0], .42); boatGeo(k, j ? '#ffe3ec' : '#fffdf4', [C.red, C.blue][j]); k.pop(); }
    for (let j = 0; j < 3; j++) { k.push([.35 + j * .42, 1.26 + (j === 1 ? .0 : 0), -.2]); chinloneGeo(k, .2); k.pop(); }
    for (let j = 0; j < 5; j++) { const px = -1.5 + j * .75, c = [C.red, C.yellow, C.teal, C.pink, C.blue][j]; k.add(cyl(1, 1, 5), C.bamboo, { p: [px, 1.85, .86], s: [.018, .7, .018] }); for (let q = 0; q < 4; q++) k.add(ball(7, 5), q % 2 ? C.white : c, { p: [px + Math.cos(q * 1.571 + .4) * .13, 2.2 + Math.sin(q * 1.571 + .4) * .13, .9], r: [0, 0, q * 1.571 + .4], s: [.14, .075, .03] }); k.add(ball(6, 5), C.yellow, { p: [px, 2.2, .94], s: .045 }); }
    k.push([1.72, 1.2, .3], [0, -.4, 0], .42); flopGeo(k, C.red); k.pop(); k.push([1.46, 1.2, .3], [0, -.4, 0], .42); flopGeo(k, C.teal); k.pop();
  } else if (i === 3) { // fruit and hanging snack packets
    for (let j = 0; j < 3; j++) { k.add(cyl(1, .72, 12), C.bamboo, { p: [-1.2 + j * 1.2, 1.18, .3], s: [.5, .26, .5], lo: '#c99a50' }); for (let q = 0; q < 6; q++) k.add(ball(8, 6), [C.yellow, C.greenHi, C.red][j], { p: [-1.2 + j * 1.2 + Math.cos(q * 1.26) * .25 * (q < 5 ? 1 : 0), 1.36 + (q < 5 ? 0 : .14), .3 + Math.sin(q * 1.26) * .25 * (q < 5 ? 1 : 0)], s: .15 }); }
    for (let j = 0; j < 8; j++) k.add(rbox(.26, .36, .08, .04), [C.pink, C.teal, C.orange, C.yellow][j % 4], { p: [-1.5 + j * .43, 2.0 - (j % 2) * .16, .7] });
  } else { // lucky draw board
    k.add(rbox(2.5, 1.35, .14, .06), '#ffdf7a', { p: [0, 1.75, -.25], lo: '#ffb347' }); for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) k.add(rbox(.3, .3, .07, .04), [C.pink, C.teal, C.white, C.red, C.blue][(a * 2 + b) % 5], { p: [-.95 + a * .38, 1.38 + b * .38, -.15] });
    for (let j = 0; j < 4; j++) k.add(ball(10, 8), [C.red, C.blue, C.yellow, C.purple][j], { p: [-1.5 + j * 1.0, 1.23, .5], s: .18 });
    for (let j = 0; j < 5; j++) { const bx = 2.05, by = 2.7 + j % 3 * .42; k.add(ball(10, 8), [C.red, C.yellow, C.teal, C.pink, C.blue][j], { p: [bx + (j - 2) * .28, by, .9 + (j % 2) * .25], s: [.23, .28, .23] }); k.add(tube([[bx + (j - 2) * .28, by - .25, .9], [bx, 1.6, .95], [1.85, 1.2, .95]], .012, 5, 3), '#fff'); }
  }
  k.pop(); solidB(x, z, 4, 2);
}
function bicycle(k, x, z, ry) {
  k.push([x, 0, z], [0, ry, -.06]); for (const s of [-1, 1]) { k.add(ring(.1, 18, 6), '#5c5a86', { p: [s * .62, .42, 0], s: .4 }); k.add(ball(6, 5), '#cfcbe6', { p: [s * .62, .42, 0], s: .07 }); for (let i = 0; i < 4; i++) k.add(rbox(.02, .76, .02, .005), '#e6e2f5', { p: [s * .62, .42, 0], r: [0, 0, i * .785] }); }
  const t = (a, b, c = C.red) => k.add(tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], b], .035, 2, 6), c); t([-.62, .42, 0], [-.25, .95, 0]); t([-.62, .42, 0], [0, .4, 0]); t([0, .4, 0], [-.25, 1.0, 0]); t([0, .4, 0], [.48, .95, 0]); t([-.22, .9, 0], [.48, .95, 0]); t([.62, .42, 0], [.45, 1.15, 0]);
  k.add(rbox(.3, .09, .18, .04), '#6b4a42', { p: [-.28, 1.04, 0] }); k.add(rbox(.05, .05, .6, .02), '#cfcbe6', { p: [.44, 1.16, 0] }); k.add(rbox(.34, .26, .36, .05), C.bamboo, { p: [.74, 1.0, 0], lo: '#c99a50' }); k.pop(); solidC(x, z, .5);
}
function parasol(k, x, z, c1, c2, h = 3.2, r = 1.7) { // painted Pathein umbrella
  k.add(cyl(1, 1, 7), C.bamboo, { p: [x, h / 2, z], s: [.06, h, .06] });
  for (let i = 0; i < 12; i++) { const g = new THREE.ConeGeometry(r, .75, 2, 1, true, i * .5236, .5236); k.add(g, i % 2 ? c1 : c2, { p: [x, h - .1, z], lo: i % 2 ? c1 : c2 }); const g2 = new THREE.ConeGeometry(r * .985, .7, 2, 1, true, i * .5236, .5236).scale(-1, 1, 1); k.add(g2, '#ffd9a8', { p: [x, h - .13, z] }); }
  k.add(ball(7, 5), C.gold, { p: [x, h + .3, z], s: .1 }); solidC(x, z, .2);
}
function bench(k, x, z, ry) { k.push([x, 0, z], [0, ry, 0]); k.add(rbox(2.4, .14, .62, .05), C.woodHi, { p: [0, .52, 0], lo: C.wood }); for (const s of [-1, 1]) k.add(rbox(.18, .5, .5, .05), C.concrete, { p: [s * .9, .25, 0], lo: C.concreteLo }); k.pop(); solidC(x, z, .7); }
function edges(k) {
  const post = (x, z) => { k.add(rbox(.44, 1.3, .44, .04), C.white, { p: [x, .65, z], lo: '#cdb9a0', m: 'plaster' }); k.add(rbox(.58, .12, .58, .03), C.green, { p: [x, 1.34, z] }); k.add(ico(1), C.white, { p: [x, 1.52, z], s: .17 }); };
  const wall = (x, z, w, d) => { k.add(rbox(w, .66, d, .03), C.white, { p: [x, .33, z], lo: '#c3ab92', m: 'plaster' }); k.add(rbox(w + .04, .12, d + .14, .03), C.greenHi, { p: [x, .72, z], lo: C.green }); k.add(rbox(w + .02, .16, d + .05, .02), C.green, { p: [x, .08, z], lo: C.greenLo }); };
  for (const s of [-1, 1]) { const x = s < 0 ? -28.6 : 30.2; wall(x, 0, .3, 33); for (let z = -16; z <= 16.5; z += 4) post(x, z); }
  for (let x = -27; x < 30; x += 4) post(x, 17.2); wall(.8, 17.2, 58, .3);
  for (let i = 0; i < 44; i++) { const side = i % 2, t = Math.floor(i / 2) / 22, x = (side ? 29.1 : -27.6) + rnd() * .3 * (side ? 1 : -1), z = -15 + t * 28, s = .62 + rnd() * .34; L.crown(x, s * .62, z, s, s * .8, s, 46, .26, '#234f22', i % 4 ? '#86b33e' : '#a3bf48'); if (i % 3) FL.push([x, s * .62, z, s, s * .8, s, [C.pink, C.red, '#e84f86', C.yellow][(i >> 2) % 4], 11]); }
  for (let i = 0; i < 26; i++) { const x = -25 + i * 2.15 + rnd(), s = .36 + rnd() * .25; L.crown(x, s * .5, 16.6, s * 1.5, s * .8, s * .7, 22, .2, '#2a5524', '#94bb45'); if (i % 2) FL.push([x, s * .5, 16.6, s * 1.5, s * .8, s * .7, [C.yellow, C.pink, '#ffffff'][i % 3], 7]); }
}
function house(k, x, z, ry, wall, roof, w = 6) { // a stilted wooden house over the wall
  k.push([x, 0, z], [0, ry, 0]); for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(cyl(1, 1, 8), C.woodLo, { p: [a * (w / 2 - .4), .9, b * 1.7], s: [.14, 1.9, .14] }); k.add(rbox(w + .4, .18, 4.6, .03), C.wood, { p: [0, 1.75, .2] });
  k.add(rbox(w, 2.5, 3.8, .03), wall, { p: [0, 3.05, 0], lo: C.woodLo, m: 'woven' }); for (const a of [-1, 0, 1]) k.add(rbox(.14, 2.6, 4.0, .02), C.woodLo, { p: [a * (w / 2 - .02), 3.05, 0] }); k.add(rbox(1, 1.9, .1, .02), '#2c1d1c', { p: [-.2, 2.8, 1.92], m: 'plain' }); k.add(rbox(1, .95, .1, .02), '#2c1d1c', { p: [w * .3, 3.2, 1.92], m: 'plain' }); k.add(rbox(1.1, .95, .06, .02), C.teal, { p: [w * .3, 3.75, 2.2], r: [-.9, 0, 0] });
  for (const s of [-1, 1]) k.add(rbox(w + 1.3, .12, 3.3, .03), roof, { p: [0, 5.05, s * 1.35], r: [s * .62, 0, 0], m: roof === '#b59a5e' ? 'hair' : 'zinc', lo: roof }); k.add(rbox(w + 1.4, .16, .3, .05), roof, { p: [0, 5.98, 0], m: 'zinc' }); const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI).rotateY(Math.PI / 2); for (const s of [-1, 1]) k.add(g, wall, { p: [s * (w / 2 - .1), 4.75, 0], s: [.12, 1.1, 2.2], m: 'woven' });
  for (let i = 0; i < 4; i++) k.add(rbox(1, .07, .3, .02), C.wood, { p: [-.2, .35 + i * .4, 3.5 - i * .36] }); for (let i = 0; i < 4; i++) k.add(rbox(.5, .7, .03, .01), [C.red, '#e8e0d0', C.teal, C.yellow][i], { p: [w * .1 + i * .6, 1.2, 2.6], m: 'cloth' }); k.pop();
}
function outside(k) {
  for (const [x, z, s, h, f] of [[-25, -22.5, 1.5, 0], [-30.5, -16, 1.5, 1, C.orange], [13, -21, 1.6, 1, C.orange], [19.4, -19, 1.35, 0], [26, -20, 1.6, 2], [33, -15.5, 1.4, 1, C.orange], [-33.5, -7, 1.6, 2], [-32.5, 5, 1.4, 0, C.orange], [-33, 14, 1.5, 1], [34.5, -6, 1.5, 0], [34, 4.5, 1.4, 1, C.orange], [35, 14, 1.5, 2], [8.5, -27, 1.7, 2], [-38, -20, 1.8, 0], [40, -24, 1.8, 0]]) tree(k, x, z, s, h, f);
  for (const [x, z, h] of [[-28, -27, 10], [10.5, -27, 11.5], [29.5, -25, 10], [38, -19, 10.5], [-38, -13, 9.5], [22, -29, 12.5], [-39, 8, 9], [41, 8, 9], [-45, -30, 12], [47, -32, 12]]) palm(k, x, z, h);
  for (let i = 0; i < 46; i++) { const a = -2.5 + i * .111, r = 46 + (i * 7 % 5) * 5, s = 2.2 + (i * 5 % 4) * .8; L.crown(Math.sin(a) * r, s * .55, -Math.cos(a) * r, s * 1.5, s, s, 26, 1.0, '#2b5a34', i % 3 ? '#7ba648' : '#93b552'); } // tree line before the hills
  house(k, 23.5, -23.5, -.12, '#b98f55', '#8e8c96'); house(k, 38, -2, -1.35, '#a87b4a', '#b59a5e', 5.4); house(k, -38.5, 0, 1.3, '#b98f55', '#a85a42'); house(k, 16, -26, .1, '#a98050', '#b59a5e', 5);
  // street behind the front wall: power poles
  for (const x of [-20, 2, 24]) { k.add(cyl(.8, 1, 8), '#8d8580', { p: [x, 3.8, -25.6], s: [.14, 8.4, .14], m: 'stone' }); k.add(rbox(1.8, .12, .12, .02), C.woodLo, { p: [x, 7.4, -25.6] }); } for (const y of [0, .9]) for (const a of [-20, 2]) k.add(tube([[a - .7 + y, 7.5, -25.6], [a + 11, 6.6, -25.6], [a + 21.3 + y, 7.5, -25.6]], .02, 10, 3), '#3a3038', { m: 'plain' });
}
function props(k) { // small things that make the yard lived in
  k.push([-17.6, 0, -11.7], [0, .12, 0]); for (const s of [-1, 1]) for (const d of [-1, 1]) k.add(rbox(.1, 1.0, .1, .02), C.woodLo, { p: [s * .9, .5, d * .28] }); k.add(rbox(2.1, .1, .8, .02), C.wood, { p: [0, 1.0, 0] }); for (const s of [-1, 1]) k.add(rbox(.08, 1.2, .08, .02), C.woodLo, { p: [s * .95, 1.6, -.3] }); for (const s of [-1, 1]) k.add(rbox(2.4, .05, .6, .02), '#b5563a', { p: [0, 2.28, s * .24], r: [s * .42, 0, 0], m: 'zinc' });
  for (const a of [-.5, .5]) { k.add(JAR, '#a85e3c', { p: [a, 1.04, 0], lo: '#7d4030', m: 'clay' }); k.add(cyl(1, 1, 14), C.wood, { p: [a, 1.62, 0], s: [.19, .04, .19] }); k.add(cyl(1, .8, 10), '#c9ccd6', { p: [a + .08, 1.7, 0], s: [.07, .12, .07], m: 'metal' }); } k.pop(); solidB(-17.6, -11.7, 2.3, 1); // drinking-water pots
  for (const [x, z, r] of [[-24.6, -9.2, .5], [-25.4, -8.5, .35], [27.3, 4.4, .4], [-15.8, 11.9, .3], [13.6, 12.2, .34], [-2.2, 12.3, .26], [27.6, 11.4, .5]]) { k.add(ROCK, '#9a9188', { p: [x, r * .35, z], s: [r, r * .7, r * .85], r: [0, x, 0], m: 'stone', lo: '#6d6470' }); if (r > .33) solidC(x, z, r * .8); }
  for (let i = 0; i < 70; i++) { const x = -26 + rnd() * 52, z = -11 + rnd() * 23; if (grassAt(x, z) > .5) continue; const r = .03 + rnd() * .06; k.add(ROCK, ['#a89a88', '#8d8078', '#c0ad90'][i % 3], { p: [x, r * .3, z], s: [r * 1.3, r * .8, r], r: [0, i, 0], m: 'stone' }); }
  for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, r = 3.8 + rnd() * 4.6, x = SPOT.tree[0] + Math.cos(a) * r, z = SPOT.tree[1] + Math.sin(a) * r; k.add(LEAFLET, ['#b98a35', '#8a9a3a', '#a8642f', '#c7a040'][i % 4], { p: [x, .022 + rnd() * .01, z], r: [rnd() * .3, rnd() * 6, rnd() * .3], s: .1 + rnd() * .08, m: 'plain' }); } // fallen leaves
}
const JAR = new THREE.LatheGeometry([[0, 0], [.16, .01], [.30, .16], [.34, .30], [.28, .44], [.17, .5], [.17, .55], [.20, .58]].map(p => new THREE.Vector2(...p)), 20);
const ROCK = (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + .16 * Math.sin(x * 3.1 + y * 2) + .12 * Math.sin(z * 4.2 + x) + .08 * Math.sin(y * 6 + z * 3); p.setXYZ(i, x * f, y * f, z * f); } g.computeVertexNormals(); return g; })();
const LEAFLET = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .45, .12, .3, .45, .12, -.3, 1, 0, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(8).fill(0), 2)); g.setIndex([0, 1, 2, 1, 3, 2]); return g; })();
// ---------- the countryside behind the back wall (south): rice paddies, toddy palms, a field hut, village groves ----------
const FIELDS = [], PX0 = -150, PX1 = 150, PZ0 = 19, PZ1 = 150;
const PATH = z => -6 + Math.sin(z * .045) * 7 + Math.sin(z * .11) * 2; // a dirt path wandering off between the fields
const RICE = ['#93c653', '#7fb848', '#a5cf5c', '#6aa642'], RIPE = ['#e0bd4a', '#d6ad3e', '#e8cb62'];
function layoutFields() {
  let z = PZ0 + .4; while (z < PZ1) { const d = (7 + rnd() * 5) * (1 + (z - PZ0) / 70); let x = PX0 - rnd() * 12;
    while (x < PX1) { const w = (11 + rnd() * 10) * (1 + (z - PZ0) / 90), r = rnd(), f = { x0: x + .4, x1: x + w - .4, z0: z + .4, z1: z + d - .4, rows: rnd() < .5 };
      const onPath = Math.abs(PATH(z + d / 2) - (x + w / 2)) < w / 2 + 3; f.kind = z < 60 && r < .16 && !onPath && Math.abs(x + w / 2) < 70 ? 'water' : r < .5 ? 'young' : r < .74 ? 'ripe' : r < .88 ? 'lush' : 'mud';
      f.c = f.kind === 'ripe' ? RIPE[(rnd() * 3) | 0] : f.kind === 'mud' ? '#8e6a4a' : RICE[(rnd() * 4) | 0]; FIELDS.push(f); x += w; }
    z += d; }
}
export const fieldAt = (x, z) => FIELDS.find(f => x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1);
function paddyTex() { // the fields seen from above: bunds, rows of rice, the path
  const W = TIER === 2 ? 2048 : 1024, H = Math.round(W * (PZ1 - PZ0) / (PX1 - PX0)), sx = W / (PX1 - PX0), sz = H / (PZ1 - PZ0);
  return canvasTex(W, H, g => {
    g.fillStyle = '#a88a5c'; g.fillRect(0, 0, W, H);
    for (const f of FIELDS) { const x = (f.x0 - PX0) * sx, y = (f.z0 - PZ0) * sz, w = (f.x1 - f.x0) * sx, h = (f.z1 - f.z0) * sz;
      g.fillStyle = f.kind === 'water' ? '#7e9e86' : f.c; g.beginPath(); g.roundRect(x, y, w, h, Math.min(w, h) * .12); g.fill();
      const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, 'rgba(255,255,230,.10)'); gr.addColorStop(1, 'rgba(40,60,20,.10)'); g.fillStyle = gr; g.fill();
      g.save(); g.clip(); g.globalAlpha = f.kind === 'water' ? .5 : .22; g.strokeStyle = f.kind === 'mud' ? '#6b4c36' : f.kind === 'ripe' ? '#a07f2a' : '#3d6b2a'; g.lineWidth = Math.max(1, .18 * sx);
      const step = (f.kind === 'water' ? 1.1 : .75) * sx; if (f.rows) for (let q = x; q < x + w; q += step) { g.beginPath(); g.moveTo(q, y); g.lineTo(q, y + h); g.stroke(); } else for (let q = y; q < y + h; q += step) { g.beginPath(); g.moveTo(x, q); g.lineTo(x + w, q); g.stroke(); }
      g.restore(); g.globalAlpha = 1; }
    for (const [c, wd] of [['#93774d', 4.4], ['#c9a877', 3.2]]) { g.strokeStyle = c; g.lineWidth = wd * sx; g.lineCap = 'round'; g.beginPath(); for (let z = PZ0; z <= PZ1; z += 1) { const X = (PATH(z) - PX0) * sx, Y = (z - PZ0) * sz; z === PZ0 ? g.moveTo(X, Y) : g.lineTo(X, Y); } g.stroke(); }
  }, { anisotropy: 8 });
}
function hut(k, x, z, ry) { // a field shelter: bamboo poles, a slatted floor, a thatched roof
  k.push([x, 0, z], [0, ry, 0]); for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(cyl(1, 1, 6), '#b39a62', { p: [a * 1.3, 1.25, b * 1], s: [.08, 2.5, .08], lo: '#8c7448', m: 'wood', grain: 'yxz' });
  k.add(rbox(3, .12, 2.4, .02), C.wood, { p: [0, .75, 0], lo: C.woodLo }); for (const s of [-1, 1]) k.add(rbox(3.7, .16, 1.75, .04), '#b59a5e', { p: [0, 2.6, s * .64], r: [s * .62, 0, 0], m: 'hair', lo: '#8e7646' }); k.add(rbox(3.8, .2, .28, .06), '#9c8048', { p: [0, 3.12, 0], m: 'hair' });
  k.add(JAR, '#a85e3c', { p: [.8, .81, .3], s: .7, lo: '#7d4030', m: 'clay' }); k.pop();
}
function scarecrow(k, x, z, ry) {
  k.push([x, 0, z], [0, ry, 0]); k.add(cyl(1, 1, 6), C.woodLo, { p: [0, 1.1, 0], s: [.06, 2.2, .06] }); k.add(cyl(1, 1, 6), C.woodLo, { p: [0, 1.55, 0], r: [0, 0, Math.PI / 2], s: [.05, 1.6, .05] });
  k.add(rbox(.66, .62, .3, .12), '#f3efe4', { p: [0, 1.42, 0], m: 'cloth' }); k.add(cyl(.85, 1.1, 10), '#2f6b46', { p: [0, .86, 0], s: [.3, .66, .22], m: 'cloth' }); k.add(ball(10, 8), '#e9d6a6', { p: [0, 1.98, 0], s: .21, m: 'cloth' });
  k.add(cone(16), '#d8b46a', { p: [0, 2.22, 0], s: [.56, .26, .56], lo: '#b08a46', m: 'woven' }); for (const s of [-1, 1]) k.add(rbox(.3, .08, .02, .01), [C.red, C.yellow][(s + 1) / 2], { p: [s * .8, 1.5, .03], r: [0, 0, s * .4], m: 'cloth' }); k.pop();
}
function grove(k, x, z, n, s0 = 2.4) { for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt(i) * 3.2, s = s0 * (.75 + rnd() * .5); L.crown(x + Math.cos(a) * r, s * .6, z + Math.sin(a) * r, s * 1.4, s, s * 1.4, 26, 1.0, '#2b5a34', i % 3 ? '#7ba648' : '#9ab752'); } }
function country(k) {
  layoutFields();
  for (const f of FIELDS) if (f.z0 < 58 && f.x1 > -75 && f.x0 < 75) { // low earth bunds near the wall, so the fields have depth
    k.add(rbox(f.x1 - f.x0 + .8, .18, .55, .07), '#ab8d60', { p: [(f.x0 + f.x1) / 2, .02, f.z0 - .4], lo: '#8c7048', m: 'dirt' });
    k.add(rbox(.55, .18, f.z1 - f.z0 + .8, .07), '#ab8d60', { p: [f.x0 - .4, .02, (f.z0 + f.z1) / 2], lo: '#8c7048', m: 'dirt' }); }
  // toddy palms along the bunds, some in pairs
  const n = [6, 9, 15][TIER]; for (let i = 0, tries = 0; i < n && tries < 400; tries++) { const f = FIELDS[(rnd() * FIELDS.length) | 0], x = rnd() < .5 ? f.x0 - .4 : f.x1 + .4, z = f.z0 + rnd() * (f.z1 - f.z0);
    if (z < 23 || z > 112 || Math.abs(x) > 115 || Math.abs(x - PATH(z)) < 5) continue; palm(k, x, z, 9 + rnd() * 4.5); i++; if (rnd() < .35 && i < n) { palm(k, x + 2.4, z + 1.6, 8 + rnd() * 3); i++; } }
  hut(k, PATH(34) - 9, 34.5, .15); scarecrow(k, PATH(27) + 7, 27, -.3); scarecrow(k, -34, 41, .5);
  grove(k, 44, 62, 9); grove(k, -50, 70, 8); grove(k, 98, 84, 10); grove(k, -104, 56, 10); grove(k, 12, 92, 7, 2.1); grove(k, -20, 47, 4, 2);
  house(k, 40, 57.5, .35, '#b98f55', '#a85a42', 5); house(k, -52, 65, -.3, '#a98050', '#b59a5e', 5); house(k, 99, 79, .1, '#b98f55', '#8e8c96', 5);
  for (let i = 0; i < 32; i++) { const x = -150 + i * 9.6 + rnd() * 4, s = 2 + rnd() * 1.6; L.crown(x, s * .55, 93 + rnd() * 9, s * 1.6, s, s * 1.2, 24, 1.0, '#2b5a34', i % 3 ? '#7ba648' : '#93b552'); } // a far tree line before the hills
}

function farKit() {
  const k = new Kit(); // hills and a small golden pagoda far away
  for (const [x, z, r, h, c] of [[-55, -84, 40, 15, '#6f9f86'], [-10, -104, 50, 22, '#86ad98'], [38, -90, 40, 18, '#719f8c'], [82, -66, 34, 13, '#7aa78c'], [-92, -42, 32, 13, '#76a288'], [98, -10, 28, 10, '#76a288'], [-98, 20, 28, 10, '#6f9f86']]) { const g = new THREE.SphereGeometry(1, 40, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), e = p.getZ(i), f = 1 + .10 * Math.sin(a * 5 + x) + .07 * Math.sin(e * 9 + z) + .05 * Math.sin(a * 14 + e * 11); p.setXYZ(i, a, b * f, e); } g.computeVertexNormals(); k.add(g, c, { p: [x, -1, z], s: [r, h, r * .6], lo: '#6f9a6c', m: 'plain' }); }
  // south: hills dotted with white stupas, one golden pagoda on top
  const SOUTH = [[-78, 116, 42, 12, '#76a288'], [-6, 126, 52, 16, '#86ad98'], [62, 114, 40, 13, '#6f9f86'], [124, 98, 34, 10, '#7aa78c'], [-132, 102, 34, 9, '#719f8c']];
  for (const [x, z, r, h, c] of SOUTH) { const g = new THREE.SphereGeometry(1, 40, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), e = p.getZ(i), f = 1 + .10 * Math.sin(a * 5 + x) + .07 * Math.sin(e * 9 + z) + .05 * Math.sin(a * 14 + e * 11); p.setXYZ(i, a, b * f, e); } g.computeVertexNormals(); k.add(g, c, { p: [x, -1, z], s: [r, h, r * .6], lo: '#6f9a6c', m: 'plain' }); }
  const STUPA = new THREE.LatheGeometry([[1.5, 0], [1.5, .5], [1.2, .6], [1.2, 1.1], [1, 1.2], [.95, 2], [.6, 2.8], [.35, 3.4], [.38, 3.6], [.2, 3.9], [.12, 4.6], [.18, 4.7], [0, 5.2]].map(p => new THREE.Vector2(...p)), 14);
  const onHill = ([x, z, r, h], u, v) => { const px = x + u * r, pz = z + v * r * .6, q = 1 - u * u - v * v; return [px, -1 + h * Math.sqrt(Math.max(0, q)) * .92 - .6, pz]; };
  for (let i = 0; i < [8, 12, 18][TIER]; i++) { const hill = SOUTH[i % 4], a = rnd() * 6.28, d = Math.sqrt(rnd()) * .62, [x, y, z] = onHill(hill, Math.cos(a) * d, -Math.abs(Math.sin(a)) * d), s = 1.1 + rnd() * .9, gold = i % 5 === 2;
    k.add(STUPA, gold ? '#f6c244' : '#f5efe4', { p: [x, y, z], s, lo: gold ? '#d98f22' : '#cfc4b4', m: gold ? 'metal' : 'plaster' }); k.add(cone(8), C.gold, { p: [x, y + 4.9 * s, z], s: [.16 * s, .9 * s, .16 * s], lo: C.goldLo }); }
  { const [x, y, z] = onHill(SOUTH[1], 0, -.05); k.add(STUPA, '#f6c244', { p: [x, y - .5, z], s: 3.4, lo: '#d98f22', m: 'metal' }); k.add(cone(10), C.gold, { p: [x, y + 16.6, z], s: [.5, 3, .5], lo: C.goldLo }); for (const s of [-1, 1]) k.add(STUPA, '#f5efe4', { p: [x + s * 9, y - 3.2, z + 2], s: 1.6, lo: '#cfc4b4', m: 'plaster' }); }
  k.push([33, 15.4, -90], [0, 0, 0], 1.7); const g = C.gold; k.add(rbox(9, 1, 6, .2), C.white, { p: [0, .2, 0] });
  k.add(new THREE.LatheGeometry([[3.4, .7], [3.2, 1.3], [2.7, 1.5], [2.5, 2.1], [2.1, 2.4], [1.9, 3.4], [1.2, 4.3], [.75, 5.2], [.8, 5.5], [.45, 5.9], [.5, 6.2], [.28, 6.8], [.2, 8], [.34, 8.2], [.05, 8.7], [0, 9.6]].map(p => new THREE.Vector2(...p)), 24), '#f6c244', { lo: '#d98f22', m: 'metal' }); for (const s of [-1, 1]) k.add(cone(10), g, { p: [s * 3.9, 1.9, 1.4], s: [.75, 2.6, .75], lo: C.goldLo }); k.pop(); return k;
}
function gutter(k) {
  const z = SPOT.gutterZ; for (const q of [-1, 1]) for (let i = 0; i < 24; i++) k.add(rbox(2.04, .46, .34, .04), i % 3 ? C.concrete : '#c2b3a6', { p: [-25 + i * 2.06 + .6, .18, z + q * 1.22], r: [0, 0, (i * 7 % 5 - 2) * .003], lo: '#7d7468', m: 'stone' });
  k.add(flat(), '#6d6258', { p: [-.8, .03, z], s: [49.6, 1, 2.3], m: 'stone' });
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; k.add(ROCK, i % 2 ? '#b0a497' : '#978b86', { p: [SPOT.pond[0] + Math.cos(a) * 2.3, .12, z + Math.sin(a) * 2.0], s: [.36, .24, .32], r: [0, a, 0], m: 'stone', lo: '#6d6470' }); } // pond at the end
  k.add(disc(24), '#4a4238', { p: [SPOT.pond[0], .035, z], s: [2.3, 1, 2.0], m: 'dirt' });
}
const PETAL = (() => { const p = [0, 0, .02], c = [], ix = [], n = []; for (let i = 0; i < 10; i++) { const a = i * .6283, r = i % 2 ? .45 : 1; p.push(Math.cos(a) * r, Math.sin(a) * r, i % 2 ? .05 : .18); ix.push(0, i + 1, (i + 1) % 10 + 1); } for (let i = 0; i < 11; i++) n.push(0, 0, 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(22).fill(0), 2)); g.setIndex(ix); return g; })();
function blossoms() { // five-petal flowers sitting on the outside of the bushes
  const k = new Kit(), v = new THREE.Vector3(); for (const [x, y, z, rx, ry, rz, col, n] of FL) for (let i = 0; i < (TIER === 2 ? n : Math.ceil(n * .6)); i++) { const a = rnd() * 6.283, h = .15 + rnd() * .8, r = Math.sqrt(1 - h * h); v.set(Math.cos(a) * r, h, Math.sin(a) * r); const px = x + v.x * rx * 1.1, py = y + v.y * ry * 1.12, pz = z + v.z * rz * 1.1, sc = .085 + rnd() * .045; k.push([px, py, pz], [0, Math.atan2(v.x, v.z), 0]).push([0, 0, 0], [-Math.asin(h) * .6, 0, 0]); k.add(PETAL, col, { s: sc, r: [0, 0, rnd() * 3], m: 'plain' }); k.add(ball(5, 4), '#ffd76a', { p: [0, 0, sc * .12], s: sc * .28, m: 'plain' }); k.pop().pop(); } return k;
}

function balloon(c1, c2) { // striped envelope, wicker basket, ropes
  const k = new Kit(), P = [[.1, 0], [.75, .35], [2.3, 2.1], [3.3, 4.2], [3.6, 6], [3.35, 7.6], [2.5, 8.8], [1.3, 9.5], [0, 9.7]].map(p => new THREE.Vector2(...p));
  for (let i = 0; i < 12; i++) k.add(new THREE.LatheGeometry(P, 3, i * Math.PI / 6, Math.PI / 6), i % 2 ? c1 : c2, { m: 'cloth' });
  k.add(rbox(1.1, .8, 1.1, .12), '#a07a4a', { p: [0, -2.2, 0], lo: '#6e5034', m: 'woven' }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(cyl(1, 1, 4), '#5a4a40', { p: [a * .5, -.8, b * .5], s: [.03, 2.4, .03], m: 'plain' });
  k.add(cyl(1, 1, 10), '#4a3a34', { p: [0, .1, 0], s: [.8, .2, .8], m: 'plain' }); return k.mesh(toon, false);
}

// trees, houses and stalls for places outside the yard (the street in the running game)
export function scenery(build) {
  const L0 = L, c = circles.length, b = boxes.length, k = new Kit(); L = new Leaves(); setCheap(true); build(k, { tree, palm, house, stall, parasol, bicycle, bench, crown: (...a) => L.crown(...a), JAR }); setCheap(false);
  const g = new THREE.Group(); g.add(k.mesh(toon)); if (L.p.length) g.add(L.mesh()); L = L0; circles.length = c; boxes.length = b; return g;
}

// ---------- light through the day: sky top, middle, horizon, sun, power, sun place, ambient sky, ambient ground, power, cloud lit, cloud shade, exposure ----------
const DAY = [
  ['#2a86d8', '#7cc4ee', '#fde6bd', '#ffe0a8', 3.5, [-24, 22, 15], '#a9b8f2', '#d6a468', 1.3, '#fff2d8', '#aab4e6', 1.16],
  ['#1f7fd6', '#6fc0f0', '#e2f0e6', '#fff0cc', 3.7, [-17, 29, 13], '#a9bcf6', '#d0a668', 1.35, '#ffffff', '#b3c0ea', 1.12],
  ['#4a8fd6', '#f3c58c', '#ffd489', '#ffd080', 3.9, [-21, 17, 19], '#b3a6ee', '#dc9a58', 1.25, '#ffe6b0', '#c79ac6', 1.16],
  ['#5577cc', '#f8ad7c', '#ffce78', '#ffb765', 4.1, [-19, 12.5, 23], '#b0a0ea', '#dc9a62', 1.25, '#ffd08a', '#b079bc', 1.2]];

// ---------- assemble ----------
export class World {
  ladderBoard(k, scene) { // the yard champions' chalkboard, under its own little roof
    const [x, zz] = SPOT.board, z = zz - 1.35; k.push([x, 0, z]);
    for (const s of [-1, 1]) { k.add(rbox(.16, 2.75, .16, .03), C.wood, { p: [s * 1.5, 1.37, 0], lo: '#6d4630', grain: 'yxz' }); k.add(rbox(.4, .2, .4, .05), C.concrete, { p: [s * 1.5, .08, 0], lo: C.concreteLo }); }
    k.add(rbox(2.86, 2.0, .1, .03), C.woodHi, { p: [0, 1.62, 0], lo: C.wood }); k.add(rbox(2.7, .08, .24, .03), C.woodHi, { p: [0, .62, .12], lo: C.wood });
    for (let j = 0; j < 3; j++) k.add(rbox(.16, .05, .05, .02), ['#ffffff', C.yellow, C.pink][j], { p: [-.9 + j * .24, .69, .16], r: [0, j * .7, 0] }); k.add(rbox(.3, .1, .13, .03), C.blue, { p: [.85, .71, .15] });
    for (const s of [-1, 1]) for (let j = 0; j < 8; j++) k.add(rbox(.45, .07, .62, .03), j % 2 ? C.red : '#d8543f', { p: [-1.58 + j * .452, 2.92, s * .27], r: [s * .5, 0, 0], lo: '#a63a38' }); k.add(rbox(3.7, .12, .14, .05), '#c04a3c', { p: [0, 3.08, 0] });
    k.pop(); solidB(x, z, 3.2, .5);
    this.bcan = document.createElement('canvas'); this.bcan.width = 1024; this.bcan.height = 700; this.btex = new THREE.CanvasTexture(this.bcan); this.btex.colorSpace = THREE.SRGBColorSpace; this.btex.anisotropy = 4;
    const q = plate(this.btex, 2.64, 1.8); q.position.set(x, 1.64, z + .062); scene.add(q);
  }
  ladder(names, rank) { // names from easiest to hardest; rank = how many are beaten
    const g = this.bcan.getContext('2d'); g.fillStyle = '#24543f'; g.fillRect(0, 0, 1024, 700); let sd = 7; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(220,240,225,${r() * .05})`; g.lineWidth = 12 + r() * 40; const a = r() * 1024, b = r() * 700; g.beginPath(); g.moveTo(a, b); g.lineTo(a + r() * 300 - 80, b + r() * 60 - 30); g.stroke(); }
    g.textBaseline = 'middle'; g.textAlign = 'center'; if (!names.length) { this.btex.needsUpdate = true; return; } g.fillStyle = '#fff0a8'; g.font = '900 66px NgeBawa'; g.fillText('ကွင်းချန်ပီယံများ', 512, 64);
    g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 5; g.beginPath(); g.moveTo(170, 122); g.lineTo(850, 118); g.stroke();
    names.forEach((n, i) => { const y = 648 - i * 94, on = i === rank, beat = i < rank; g.globalAlpha = on || beat ? 1 : .55; if (on) { g.strokeStyle = '#ffe07a'; g.lineWidth = 5; g.beginPath(); g.roundRect(150, y - 44, 724, 84, 26); g.stroke(); } g.fillStyle = on ? '#ffe07a' : '#f4faf2'; g.textAlign = 'left'; g.font = '800 52px NgeBawa'; g.fillText(`${'၁၂၃၄၅၆'[i]}။  ${n}`, 200, y);
      if (beat) { g.strokeStyle = '#ff9db0'; g.lineWidth = 10; g.beginPath(); g.moveTo(764, y - 2); g.lineTo(786, y + 20); g.lineTo(826, y - 28); g.stroke(); } g.globalAlpha = 1; });
    this.btex.needsUpdate = true;
  }
  constructor(scene, renderer) {
    this.scene = scene; this.r = renderer; this.t = 0; this.fade = 1; this.wet = 0; this.day = 0; this.dayT = 0; this.trunk = 1; L = new Leaves(); FL = []; this.wetK = { value: 0 };
    const mask = groundMask(); setCheap(true); const parts = [school, banyan, edges, outside, gutter, props, country].map(f => { const q = new Kit(); f(q); return q; }), k = new Kit(); bellFrame(k);
    stall(k, 15.8, -10.9, C.teal, C.white, 1); stall(k, 20.6, -10.9, C.red, C.white, 0); stall(k, 25.4, -10.9, C.yellow, C.white, 2);
    parasol(k, 12.5, -10.6, C.red, C.orange); parasol(k, 28.0, -4.6, C.pink, C.yellow, 2.9, 1.5); bench(k, 27.0, -3.0, -.5); bench(k, -3.2, -8.8, 0); bicycle(k, 11.6, -13.0, .25); bicycle(k, -24.6, -12.4, -.3);
    for (const [x, z] of [[12.4, -5.2]]) { k.add(cyl(.8, 1, 8), C.woodHi, { p: [x, 2.6, z], s: [.11, 5.2, .11], lo: C.wood, grain: 'yxz' }); k.add(ball(8, 6), C.red, { p: [x, 5.3, z], s: .18 }); solidC(x, z, .2); }
    this.ladderBoard(k, scene);
    const flags = new Kit(); flags.m = 'cloth'; const hang = (a, b, n) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * 1.1, x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t), ry = -Math.atan2(b[2] - a[2], b[0] - a[0]); const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-.24, 0, 0, 0, -.52, 0, .24, 0, 0, .24, 0, -.01, 0, -.52, -.01, -.24, 0, -.01], 3)); tri.computeVertexNormals(); tri.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); flags.add(tri, [C.red, C.yellow, C.teal, C.pink, C.blue, C.orange][i % 6], { p: [x, y, z], r: [0, ry, 0] }); } const P = []; for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * 1.1, lerp(a[2], b[2], t)]); } flags.add(tube(P, .018, 14, 3), '#e8dcc4'); };
    hang([-3.4, 6.9, -15.2], [12.4, 5.2, -5.2], 30); hang([-12.6, 6.9, -15.2], [-22.5, 6.9, -15.2], 15); hang([-3.4, 6.9, -15.2], [6.5, 6.9, -15.2], 15); hang([12.4, 5.2, -5.2], [20.6, 3.4, -9.6], 12);
    setCheap(false); this.trunkMat = toonMat({}, 0, false, { fade: true }); this.static = [...parts, k].map((q, i) => { const m = q.mesh(i === 1 ? this.trunkMat : toon, i !== 6); scene.add(m); return m; }); // 6: the countryside, too far for shadows this.flags = flags.mesh(toonMat({ side: THREE.DoubleSide }, .05), false); scene.add(this.flags);
    scene.add(L.mesh(), blossoms().mesh(toonMat({ side: THREE.DoubleSide }), false)); this.canopy = canopy().mesh({ fade: true }); scene.add(this.canopy);
    const far = this.far = farKit().mesh(toonMat(), false); far.receiveShadow = false; scene.add(far);
    // ground: the yard, and plain grass to the horizon
    const G = new THREE.Mesh(new THREE.PlaneGeometry(68, 50).rotateX(-Math.PI / 2), groundMat(mask, this.wetK)); G.position.set(0, 0, 3); G.receiveShadow = true; scene.add(G); this.ground = G;
    const O = new THREE.Mesh(new THREE.RingGeometry(1, 330, 4, 1).rotateX(-Math.PI / 2), groundMat(canvasTex(4, 4, g => { g.fillStyle = 'rgb(255,255,0)'; g.fillRect(0, 0, 4, 4); }), { value: 0 })); O.position.y = -.07; scene.add(O); this.plain = O;
    chalkPlane(scene, 12, 10, 7.4, 4, doodles);
    // signs
    const sign = (t, w, h, x, y, z) => { const q = plate(t, w, h); q.position.set(x, y, z); scene.add(q); };
    sign(signTex([['အခြေခံပညာအထက်တန်းကျောင်း', 58, .36], ['Basic Education High School', 34, .72]], '#17683f', '#fff3cf', 1024, 180, '#e9c86a'), 6.5, 1.14, -8, 7.22, -13.84);
    sign(signTex([['မုန့်ဈေးတန်း', 74, .52]], '#d23b2c', '#fff2cf'), 3, .75, 20.6, 3.25, -9.75); sign(signTex([['ကံစမ်းမဲ', 78, .52]], '#6546b8', '#ffe99a'), 2.6, .65, 25.4, 3.2, -9.75); sign(signTex([['အရုပ်ဆိုင်', 74, .52]], '#15897c', '#fffbe8'), 2.8, .7, 15.8, 3.22, -9.75);
    // bell
    this.bell = new THREE.Group(); this.bell.position.set(SPOT.bell[0], 2.95, SPOT.bell[1]); this.bell.scale.setScalar(1.2); this.bell.add(railGeo().mesh()); scene.add(this.bell); this.bellV = 0; this.bellA = 0;
    // water
    const W = waterMat(0); this.rip = W.userData.rip.value; this.ripI = 0; const pl = (x, y, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), W); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; }; const pd = SPOT.puddle; this.puddle = pl(pd[0], .02, pd[1], 9.4, 6.2); pl(SPOT.pond[0], .1, SPOT.gutterZ, 5.2, 4.6);
    this.gw = new THREE.Mesh(new THREE.PlaneGeometry(50.6, 2.3).rotateX(-Math.PI / 2), waterMat(1)); this.gw.position.set(-.4, -.1, SPOT.gutterZ); this.gw.receiveShadow = true; scene.add(this.gw);
    // the rice fields behind the back wall, a few flooded ones that hold the sky, rice in the near fields
    const P = new THREE.Mesh(new THREE.PlaneGeometry(PX1 - PX0, PZ1 - PZ0).rotateX(-Math.PI / 2), paint({ map: paddyTex(), roughness: 1, envMapIntensity: .3 })); P.position.set((PX0 + PX1) / 2, .015, (PZ0 + PZ1) / 2); P.receiveShadow = true; scene.add(P); this.paddy = P;
    const PW = waterMat(0, '#5c9aa4'); FIELDS.filter(f => f.kind === 'water').slice(0, 6).forEach(f => { const m = new THREE.Mesh(new THREE.PlaneGeometry(f.x1 - f.x0 + .6, f.z1 - f.z0 + .6).rotateX(-Math.PI / 2), PW); m.position.set((f.x0 + f.x1) / 2, .06, (f.z0 + f.z1) / 2); scene.add(m); });
    if (TIER) scatter(scene, grassGeo(TIER === 2 ? 9 : 6, .4, .1), plantMat(), [0, 1500, 5200][TIER], [-55, 55, 19.6, 36], (x, z) => { const f = fieldAt(x, z); return f && f.kind !== 'water' && f.kind !== 'mud' && Math.abs(x - PATH(z)) > 2.4 ? .8 : 0; }, (c, x, z) => c.set(fieldAt(x, z)?.c || '#93c653').multiplyScalar(1.15), 6);
    // hot-air balloons drifting slowly over the fields and the pagodas
    this.balloons = [[-38, 26, 86, C.red, C.yellow], [22, 34, 104, C.teal, '#fffaec'], [66, 21, 76, C.orange, C.pink], [72, 31, -64, '#6546b8', C.yellow]].map(([x, y, z, a, b], i) => { const m = balloon(a, b); m.position.set(x, y, z); scene.add(m); return { m, x, y, z, ph: i * 1.7 }; });
    // grass, flowers
    this.earthTest = (x, z) => grassAt(x, z) < .5; const built = (x, z) => (x > -24.5 && x < 8.5 && z < -13.2) || Math.abs(z - SPOT.gutterZ) < 1.5 || Math.hypot(x - SPOT.pond[0], z - SPOT.pond[1]) < 2.7 || Math.abs(z - 17.2) < .3, pm = plantMat(), g1 = new THREE.Color('#8fae4e'), g2 = new THREE.Color('#ffffff');
    const area = [-28, 30, -18, 19], tint = (c, x, z) => c.copy(g1).lerp(g2, clamp(.5 + .35 * Math.sin(x * .7 + z * .3) + .3 * Math.sin(z * .9 - x * .2) + (rnd() - .5) * .5));
    scatter(scene, grassGeo(TIER === 2 ? 12 : 8, .30, .17), pm, [700, 1900, 9500][TIER], area, (x, z) => { const q = built(x, z) ? 0 : grassAt(x, z); return q > .55 ? .55 + q * .6 : q > .25 && rnd() < .25 ? .5 : 0; }, tint, 7);
    scatter(scene, grassGeo(TIER === 2 ? 16 : 9, .62, .13), pm, [60, 150, 520][TIER], area, (x, z) => !built(x, z) && grassAt(x, z) > .7 ? .9 : 0, tint, 4);
    const fl = new Kit(); fl.add(cyl(1, 1, 4), '#5f9440', { p: [0, .17, 0], s: [.012, .34, .012] }); fl.push([0, .35, 0], [-1.1, 0, 0]); fl.add(PETAL, '#ffffff', { s: .085 }); fl.add(ball(5, 4), '#ffc93a', { p: [0, 0, .015], s: .028 }); fl.pop(); const fc = ['#ffffff', '#ff9cc0', '#ffd95e', '#cbb2ff', '#ff8a6a'].map(c => new THREE.Color(c));
    scatter(scene, fl.geometry(), pm, [70, 160, 420][TIER], area, (x, z) => !built(x, z) && grassAt(x, z) > .6 && Math.sin(x * .8) * Math.sin(z * .9 + 1) > -.1 ? 1 : 0, (c, x, z, i) => c.copy(fc[i % 5]), 4);
    // sky
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), skyMat()); this.sky.renderOrder = -10; scene.add(this.sky); this.clouds = clouds(cloudAtlas(renderer)); scene.add(this.clouds);
    this.envScene = new THREE.Scene(); this.envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), skyMat()); this.envSky.material.toneMapped = false; this.envSky.material.uniforms.env.value = 1; this.envScene.add(this.envSky); this.pm = new THREE.PMREMGenerator(renderer);
    // light
    const S = this.sun = new THREE.DirectionalLight('#ffe9bf', 3); S.castShadow = true; const sc = S.shadow.camera, R = this.follow = TIER === 2; if (R) { sc.left = sc.bottom = -19; sc.right = sc.top = 19; } else { sc.left = -33; sc.right = 33; sc.top = 26; sc.bottom = -24; } sc.near = 5; sc.far = 110; S.shadow.mapSize.set(...(R ? [3072, 3072] : [2048, 2048])); S.shadow.intensity = .94; S.shadow.bias = -.0004; S.shadow.normalBias = .045; S.shadow.radius = R ? 2.2 : 2; scene.add(S, S.target); this.sd = new THREE.Vector3();
    this.hemi = new THREE.HemisphereLight('#fff', '#fff', 1); scene.add(this.hemi); scene.fog = new THREE.Fog('#fff0d0', 22, 170); this.look = new THREE.Vector3(1, 0, -2); this.setDay(0, true);
  }
  setDay(d, now) { this.dayT = d; if (now) { this.day = d; this.paint(); } }
  paint() {
    const x = clamp(this.day, 0, 2.999), i = Math.floor(x), f = x - i, A = DAY[i], B = DAY[i + 1], g = this.gloom || 0, grey = new THREE.Color('#8f95c8'), mix = (j, k = 0) => new THREE.Color(A[j]).lerp(new THREE.Color(B[j]), f).lerp(grey, g * k), num = j => lerp(A[j], B[j], f);
    this.sd.set(...A[5]).lerp(new THREE.Vector3(...B[5]), f).normalize(); for (const q of [this.sky, this.envSky]) { const u = q.material.uniforms; u.a.value.copy(mix(0, .75)); u.b.value.copy(mix(1, .7)); u.c.value.copy(mix(2, .5)); u.sc.value.copy(mix(3)).multiplyScalar(1 - g * .9); u.sd.value.copy(this.sd); u.gnd.value.copy(mix(7, .3)); }
    this.scene.fog.color.copy(mix(2, .55)).lerp(mix(1, .6), .35); this.sun.color.copy(mix(3, .4)); this.sun.intensity = num(4) * (1 - g * .72); this.hemi.color.copy(mix(6, .2)); this.hemi.groundColor.copy(mix(7, .3)); this.hemi.intensity = num(8) * (1 + g * .25); this.ex = num(11);
    const c = this.clouds.material.uniforms; c.lit.value.copy(mix(9, .5)); c.shd.value.copy(mix(10, .6)); c.hz.value.copy(this.scene.fog.color);
    const key = Math.round((this.day + g * 5) * 3); if (key !== this.envKey) { this.envKey = key; const o = this.env; this.env = this.pm.fromScene(this.envScene, .03, 1, 100); this.scene.environment = this.env.texture; this.scene.environmentIntensity = .8; o?.dispose(); if (!this.follow) this.r.shadowMap.needsUpdate = true; } this.aim();
  }
  aim() { // keep the sharp shadow map around what the camera looks at
    const l = this.look, S = this.sun; if (this.follow) { const s = 38 / 3072 * 8; S.target.position.set(Math.round(l.x / s) * s, 0, Math.round(l.z / s) * s); } else S.target.position.set(1, 0, -2); S.position.copy(S.target.position).addScaledVector(this.sd, 46);
  }
  ripple(x, z, w = 1) { this.rip[this.ripI = (this.ripI + 1) % 6].set(x, z, this.t, w); }
  ring() { this.bellV = 9; }
  update(dt, heroPos, cam, look) {
    this.t += dt; windTime.value = this.t; this.clouds.rotation.y = this.t * .004; tread.value.copy(heroPos); this.r.toneMappingExposure = this.ex;
    const g0 = this.gloom || 0; this.gloom = damp(g0, this.gloomT || 0, 2, dt); if (Math.abs(this.day - this.dayT) > .002 || Math.abs(this.gloom - g0) > 1e-4) { this.day = damp(this.day, this.dayT, 1.1, dt); this.paint(); }
    if (look) { this.look.set(look.x, 0, look.z - 5); this.aim(); }
    this.wetK.value = damp(this.wetK.value, this.wet ? .8 : 0, .8, dt);
    const rb = this.sky.material.uniforms.rb; rb.value = damp(rb.value, this.rainbow ? 1 : 0, 1, dt);
    this.bellV += (-this.bellA * 60 - this.bellV * 1.5) * dt; this.bellA += this.bellV * dt; this.bell.rotation.x = this.bellA * .35; this.bell.rotation.z = this.bellA * .06;
    this.gw.position.y = damp(this.gw.position.y, this.wet ? .2 : -.1, 1.6, dt);
    // is the canopy between the camera and the hero?
    const [tx, tz] = SPOT.tree, d = Math.hypot(heroPos.x - tx, heroPos.z - tz), cd = Math.hypot(cam.position.x - tx, cam.position.z - tz), hide = (d < 8.2 && heroPos.z < tz + 1.5) || (cd < 8.6 && cam.position.y > 3.6);
    const back = heroPos.z < tz && Math.abs(heroPos.x - tx) < 4.6 && cam.position.z > tz; this.trunk = damp(this.trunk, back ? .25 : 1, 8, dt); this.trunkMat.userData.fade.value = this.trunk;
    this.fade = damp(this.fade, hide ? .12 : 1, 7, dt); this.canopy.userData.fade.value = this.fade;
    for (const b of this.balloons) { const t = this.t * .05 + b.ph; b.m.position.set(b.x + Math.sin(t) * 7, b.y + Math.sin(this.t * .33 + b.ph) * 1.1, b.z + Math.cos(t * .7) * 3); b.m.rotation.y = this.t * .025 + b.ph; }
  }
}

// The kids, built after the design sheet. One skinned mesh each (one draw call) plus a face decal. All motion is procedural.
import * as THREE from '../vendor/three.module.js';
import { C } from './palette.js';
import { TIER } from './look.js';
import { Kit, ball, cyl, cone, ring, rbox, tube, lathe, toonMat, canvasTex, damp, clamp, lerp, ease, backOut, paint } from './geo.js';

const HI = TIER === 2, seg = (a, b) => HI ? a : b;
// ---- shared cloth atlas: grey plaid (tinted by vertex colour), Shan weave, strap band, white ----
const atlas = canvasTex(seg(2048, 1024), seg(512, 256), (g, w) => {
  g.scale(w / 1024, w / 1024); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 256);
  const P = 512, n = 14, q = P / n; let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#e9efdc'; g.fillRect(0, 0, P, 256); for (let i = 0; i < n; i++) if (i % 2) { g.fillStyle = 'rgba(40,62,62,.36)'; g.fillRect(i * q, 0, q, 256); g.fillRect(0, i * q, P, q); }
  for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(255,255,190,.5)'; g.fillRect(i * q + q * .48, 0, 2, 256); g.fillRect(0, i * q + q * .48, P, 2); g.fillStyle = 'rgba(20,50,50,.3)'; g.fillRect(i * q + q * .48 + 3, 0, 1.4, 256); g.fillRect(0, i * q + q * .48 + 3, P, 1.4); }
  for (let i = 0; i < 900; i++) { g.fillStyle = r() > .5 ? 'rgba(255,255,255,.06)' : 'rgba(0,20,20,.07)'; r() > .5 ? g.fillRect(r() * P, r() * 256, 40 + r() * 60, 1) : g.fillRect(r() * P, r() * 256, 1, 40 + r() * 60); } // thread
  const dia = (x, y, R, cols) => cols.forEach(([c, k]) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - R * k); g.lineTo(x + R * k, y); g.lineTo(x, y + R * k); g.lineTo(x - R * k, y); g.fill(); });
  const X = 520, W = 300, rows = [['#c8342c', 26], ['#f2b632', 7], ['#c8342c', 14], ['#1f8c80', 18], ['#f2b632', 8], ['#8e2440', 8], ['#c8342c', 94], ['#8e2440', 8], ['#f2b632', 8], ['#1f8c80', 18], ['#e0782c', 14], ['#f2b632', 7], ['#c8342c', 26]]; let y = 0;
  for (const [c, k] of rows) { g.fillStyle = c; g.fillRect(X, y, W, k + 1); y += k; }
  for (let i = 0; i < 5; i++) dia(X + 30 + i * 60, 128, 34, [['#f2b632', 1], ['#24407c', .72], ['#e8843a', .46], ['#fff1cf', .2]]); for (let i = 0; i < 10; i++) { dia(X + 15 + i * 30, 56, 7, [['#fff1cf', 1]]); dia(X + 15 + i * 30, 200, 7, [['#fff1cf', 1]]); }
  for (let i = 0; i < 64; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.08)'; g.fillRect(X, i * 4, W, 2); }
  const Y = 832; g.fillStyle = '#c8342c'; g.fillRect(Y, 0, 130, 256); g.fillStyle = '#f2b632'; g.fillRect(Y + 12, 0, 9, 256); g.fillRect(Y + 109, 0, 9, 256); g.fillStyle = '#1f8c80'; g.fillRect(Y + 30, 0, 12, 256); g.fillRect(Y + 88, 0, 12, 256); for (let i = 0; i < 8; i++) dia(Y + 65, 16 + i * 32, 13, [['#f2b632', 1], ['#24407c', .5]]);
});
const bodyMat = toonMat({ map: atlas }, 0, false, { rim: .55 });
const PLAID = [0.002, 0, .496, 1], WEAVE = [.51, .01, .28, .98], BAND = [.8135, 0, .125, 1];

// ---- head shape: round, soft cheeks, small chin. Both the head and the face decal use it, so paint sits on skin ----
const HY = 1.315;
const g2 = (x, s) => Math.exp(-((x / s) ** 2));
function headPt(x, y, z, o) {
  const jaw = y < -.35 ? 1 - .30 * ((-y - .35) / .65) ** 1.5 : 1, ck = g2(y + .30, .34); let X = .279 * x * (1 + .065 * ck) * jaw, Y = .272 * y, Z = z * (z > 0 ? .258 * (1 + .045 * ck) : .27) * (z > 0 ? lerp(1, jaw, .6) : 1);
  if (z > 0) { Z -= .011 * g2(Math.abs(x) - .40, .20) * g2(y - .04, .20); Z += .006 * g2(Math.abs(x) - .42, .22) * g2(y + .38, .22); } // eye sockets, cheeks
  return (o || new THREE.Vector3()).set(X, Y, Z);
}
const wrap = (geo, r = 1) => { const p = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); headPt(v.x, v.y, v.z, v).multiplyScalar(typeof r === 'function' ? r(p.getX(i), p.getY(i), p.getZ(i)) : r); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; };
const dirOf = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; // az 0 = front, + = his left
const hp = (az, el, r) => headPt(...dirOf(az, el)).multiplyScalar(r);

// a lock of hair: a flattened, pointed tube that lies on the head
function lock(pts, w, t, n = seg(10, 6), rs = seg(8, 5)) {
  const cv = new THREE.CatmullRomCurve3(pts), p = [], ix = [], c = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const u = i / n; cv.getPointAt(u, c); cv.getTangentAt(u, T); N.copy(c).normalize(); Bn.crossVectors(T, N).normalize(); N.crossVectors(Bn, T).normalize(); const k = Math.sin(Math.PI * Math.pow(.12 + u * .88, .72)) ** .75, W = w * Math.max(k, .02), H = t * Math.max(k, .02);
    for (let j = 0; j < rs; j++) { const a = j / rs * 6.2832, x = Math.cos(a), y = Math.sin(a), rd = y > 0 ? 1 + .22 * Math.cos(x * 7) : .5; p.push(c.x + Bn.x * x * W + N.x * y * H * rd, c.y + Bn.y * x * W + N.y * y * H * rd, c.z + Bn.z * x * W + N.z * y * H * rd); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < rs; j++) { const a = i * rs + j, b = i * rs + (j + 1) % rs; ix.push(a, a + rs, b, b, a + rs, b + rs); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function ribbon(pts, w, axis) { // flat strap: pts [x,y,z], lies against the body
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = seg(22, 12), p = [], nn = [], uv = [], ix = [], c = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), S = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const u = i / n; cv.getPointAt(u, c); cv.getTangentAt(u, T); N.set(c.x - axis[0], 0, (c.z - axis[1]) * 1.3).normalize(); S.crossVectors(T, N).normalize(); N.crossVectors(S, T).normalize(); for (const [a, h] of [[-1, 0], [-.8, .007], [.8, .007], [1, 0]]) { p.push(c.x + S.x * a * w + N.x * h, c.y + S.y * a * w + N.y * h, c.z + S.z * a * w + N.z * h); nn.push(N.x + S.x * a * .4, N.y + S.y * a * .4, N.z + S.z * a * .4); uv.push((a + 1) / 2, u); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; ix.push(a, a + 1, a + 4, a + 1, a + 5, a + 4, a, a + 4, a + 1, a + 1, a + 4, a + 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
function tap(pts, rad, n = 6, rs = 7) { // tapered tube
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(cv, n, 1, rs), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const t = i / n, f = t * (rad.length - 1), a = Math.min(rad.length - 2, f | 0), r = lerp(rad[a], rad[a + 1], f - a); cv.getPointAt(t, c); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); } } g.computeVertexNormals(); return g;
}
const shape = (pts, d, b = .004) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1, curveSegments: 6 }); };
const swirl = (pts, n, f) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), r = f(a, p.getY(i)); p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); } g.computeVertexNormals(); return g; };

// ---- faces: 8 cells on one texture ----
export const FACE = { smile: 0, blink: 1, joy: 2, wow: 3, grin: 4, yum: 5, focus: 6, oops: 7 };
function faceTex({ lash = false, thanaka = 0, brow = '#2c1a15', iris = '#5e3019' } = {}) {
  const K = seg(384, 256); return canvasTex(K * 4, K * 2, (g) => {
    for (let k = 0; k < 8; k++) {
      g.save(); g.scale(K / 256, K / 256); g.translate((k % 4) * 256, Math.floor(k / 4) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); g.lineCap = g.lineJoin = 'round';
      const soft = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c + a + ')'); q.addColorStop(.6, c + a * .55 + ')'); q.addColorStop(1, c + '0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
      for (const s of [-1, 1]) { soft(128 + s * 78, 168, 46, 'rgba(226,92,70,', .30); } soft(128, 160, 18, 'rgba(226,92,70,', .22);
      for (const s of [-1, 1]) { // thanaka: pale bark paste brushed on the cheeks
        const x = 128 + s * 83, y = 170; g.save(); g.beginPath(); if (thanaka === 1) g.roundRect(x - 25, y - 22, 50, 44, 13); else if (thanaka === 2) for (let a = 0; a < 6; a++) { const X = x + Math.cos(a * 1.047) * 15, Y = y + Math.sin(a * 1.047) * 15; g.moveTo(X + 13, Y); g.ellipse(X, Y, 13, 13, 0, 0, 7); } else g.ellipse(x, y, 26, 25, 0, 0, 7);
        g.shadowColor = 'rgba(247,222,150,.7)'; g.shadowBlur = 5; g.fillStyle = 'rgba(250,224,156,.80)'; g.fill(); g.shadowBlur = 0; g.clip(); for (let j = 0; j < 13; j++) { g.strokeStyle = j % 2 ? 'rgba(255,244,204,.55)' : 'rgba(222,178,104,.35)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 30, y - 26 + j * 4.3); g.quadraticCurveTo(x, y - 31 + j * 4.3, x + 30, y - 25 + j * 4.3); g.stroke(); } g.restore();
      }
      const eye = (x, y) => {
        const s = Math.sign(x - 128), sz = k === 3 ? 1.08 : k === 6 ? .9 : 1; g.save(); g.translate(x, y); g.scale(sz, k === 6 ? .78 : sz); soft(0, 4, 42, 'rgba(120,50,30,', .16);
        g.beginPath(); g.ellipse(0, 0, 28, 35, 0, 0, 7); g.fillStyle = '#fffaf2'; g.fill(); g.save(); g.clip(); const sh = g.createLinearGradient(0, -36, 0, 6); sh.addColorStop(0, 'rgba(90,70,120,.55)'); sh.addColorStop(1, 'rgba(90,70,120,0)'); g.fillStyle = sh; g.fillRect(-30, -36, 60, 44);
        const ir = k === 3 ? .88 : 1, q = g.createRadialGradient(-1, 10, 3, -1, 2, 29); q.addColorStop(0, '#a8642f'); q.addColorStop(.45, iris); q.addColorStop(1, '#2a1410'); g.fillStyle = q; g.beginPath(); g.ellipse(-s * 1.5, 1.5, 24.5 * ir, 31.5 * ir, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(230,150,80,.22)'; g.lineWidth = 1.6; for (let a = .5; a < 2.7; a += .22) { g.beginPath(); g.moveTo(-s * 2 + Math.cos(a) * 11, 3 + Math.sin(a) * 14); g.lineTo(-s * 2 + Math.cos(a) * 18, 3 + Math.sin(a) * 23); g.stroke(); }
        g.fillStyle = '#180a0a'; g.beginPath(); g.ellipse(-s * 1.5, 1, 14 * ir, 18 * ir, 0, 0, 7); g.fill(); g.restore();
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-10, -11, 8.5, 10.5, -.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(9, 13, 4, 5, 0, 0, 7); g.fill();
        g.fillStyle = '#26130f'; g.beginPath(); g.moveTo(-31, -10); g.quadraticCurveTo(-20, -41, 2, -41); g.quadraticCurveTo(24, -40, 32, -9); g.quadraticCurveTo(20, -32, 1, -33); g.quadraticCurveTo(-19, -33, -31, -10); g.fill(); // lid
        g.strokeStyle = 'rgba(110,50,34,.45)'; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 4, 32, Math.PI * .28, Math.PI * .72); g.stroke(); g.strokeStyle = 'rgba(130,62,42,.4)'; g.beginPath(); g.arc(0, 0, 45, Math.PI * 1.28, Math.PI * 1.72); g.stroke();
        if (lash) { g.strokeStyle = '#26130f'; g.lineWidth = 5; g.beginPath(); g.moveTo(s * 25, -21); g.quadraticCurveTo(s * 33, -26, s * 37, -35); g.moveTo(s * 30, -11); g.quadraticCurveTo(s * 38, -14, s * 44, -21); g.stroke(); } g.restore();
      };
      const arc = (x, y, up) => { g.strokeStyle = '#26130f'; g.lineWidth = 9; g.beginPath(); up ? g.arc(x, y + 13, 24, Math.PI * 1.1, Math.PI * 1.9) : g.arc(x, y - 10, 23, Math.PI * .13, Math.PI * .87); g.stroke(); if (lash) { const s = Math.sign(x - 128); g.lineWidth = 5; g.beginPath(); g.moveTo(x + s * 22, y + (up ? 5 : -2)); g.lineTo(x + s * 33, y + (up ? 0 : 4)); g.stroke(); } };
      const E = [[79, 120], [177, 120]], lift = [-2, 0, -9, -15, -7, -5, 7, -6][k];
      if (k === 1) E.forEach(([x, y]) => arc(x, y + 6, false)); else if (k === 2 || k === 5) E.forEach(([x, y]) => arc(x, y, true));
      else if (k === 7) { g.strokeStyle = '#26130f'; g.lineWidth = 9; E.forEach(([x, y], i) => { const s = i ? 1 : -1; g.beginPath(); g.moveTo(x + s * 17, y - 14); g.lineTo(x - s * 12, y + 1); g.lineTo(x + s * 17, y + 14); g.stroke(); }); } else E.forEach(e => eye(...e));
      E.forEach(([x, y], i) => { const s = i ? 1 : -1, t = k === 6 ? 9 : k === 7 ? -8 : 0, Y = y - 54 + lift, th = lash ? 7 : 11; g.fillStyle = brow; g.beginPath(); g.moveTo(x - s * 21, Y + 4 + t); g.quadraticCurveTo(x - s * 2, Y - 11 + t * .3, x + s * 27, Y + 5); g.quadraticCurveTo(x - s * 2, Y - 11 + th + t * .3, x - s * 20, Y + 4 + th * .8 + t); g.closePath(); g.fill(); });
      const mouth = (w, hh) => { const p = () => { g.beginPath(); g.moveTo(128 - w, 180); g.quadraticCurveTo(128, 187, 128 + w, 180); g.quadraticCurveTo(128 + w * .75, 181 + hh, 128, 181 + hh); g.quadraticCurveTo(128 - w * .75, 181 + hh, 128 - w, 180); }; p(); g.fillStyle = '#6e1c22'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ee7f7a'; g.beginPath(); g.ellipse(128, 184 + hh, w * .62, hh * .5, 0, 0, 7); g.fill(); g.fillStyle = '#fffdf6'; g.beginPath(); g.moveTo(128 - w, 176); g.lineTo(128 + w, 176); g.lineTo(128 + w * .8, 187); g.quadraticCurveTo(128, 194, 128 - w * .8, 187); g.fill(); g.restore(); p(); g.strokeStyle = 'rgba(96,34,26,.8)'; g.lineWidth = 3.4; g.stroke(); };
      g.strokeStyle = '#7c3226'; g.lineWidth = 5.5;
      if (k === 0 || k === 1) { g.beginPath(); g.moveTo(103, 181); g.quadraticCurveTo(128, 201, 153, 181); g.stroke(); g.lineWidth = 3.5; g.beginPath(); g.moveTo(99, 178); g.lineTo(104, 183); g.moveTo(157, 178); g.lineTo(152, 183); g.stroke(); soft(128, 203, 12, 'rgba(150,60,40,', .28); }
      else if (k === 2) mouth(33, 36); else if (k === 4) mouth(27, 25);
      else if (k === 3) { g.fillStyle = '#6e1c22'; g.beginPath(); g.ellipse(128, 194, 14, 17, 0, 0, 7); g.fill(); g.fillStyle = '#ee7f7a'; g.beginPath(); g.ellipse(128, 204, 9, 6, 0, 0, 7); g.fill(); g.lineWidth = 3; g.beginPath(); g.ellipse(128, 194, 14, 17, 0, 0, 7); g.stroke(); }
      else if (k === 5) { g.beginPath(); g.moveTo(102, 180); g.quadraticCurveTo(128, 202, 154, 180); g.stroke(); g.fillStyle = '#ee7f7a'; g.beginPath(); g.ellipse(143, 197, 10, 12, -.3, 0, 7); g.fill(); g.lineWidth = 3; g.stroke(); }
      else if (k === 6) { g.beginPath(); g.moveTo(110, 188); g.quadraticCurveTo(130, 193, 148, 183); g.stroke(); g.fillStyle = '#ee7f7a'; g.beginPath(); g.ellipse(146, 192, 7, 7.5, 0, 0, 7); g.fill(); }
      else { g.beginPath(); g.moveTo(104, 191); g.quadraticCurveTo(116, 179, 128, 190); g.quadraticCurveTo(140, 201, 152, 189); g.stroke(); }
      g.restore();
    }
  });
}
const faceGeo = (() => { const n = seg(26, 14), m = seg(20, 10), p = [], uv = [], nn = [], ix = [], v = new THREE.Vector3(), A = 1.02, E0 = .74, E1 = -.88; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = lerp(-A, A, i / n), e = lerp(E0, E1, j / m), d = dirOf(a, e); headPt(...d, v); p.push(v.x, v.y, v.z); nn.push(...d); uv.push(i / n, 1 - j / m); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; })();

const REST = { // bone -> [parent, x, y, z] in model space
  hips: [null, 0, .60, 0], torso: ['hips', 0, .70, 0], head: ['torso', 0, 1.03, 0], armL: ['torso', .185, .965, 0], armR: ['torso', -.185, .965, 0],
  foreL: ['armL', .222, .80, 0], foreR: ['armR', -.222, .80, 0], legL: ['hips', .095, .56, 0], legR: ['hips', -.095, .56, 0], bag: ['torso', .235, .74, .03],
};
const BN = Object.keys(REST), B = Object.fromEntries(BN.map((n, i) => [n, i]));

function buildKid(o) {
  const k = new Kit(), skin = o.skin, skinLo = new THREE.Color(skin).lerp(new THREE.Color('#b0583c'), .22), shirt = o.shirt || '#fbf7ef', shirtLo = o.shirtLo || '#dcd6e6', cloth = o.cloth || '#2c9450', sole = o.sole || '#3d4557';
  // legs, feet, flip-flops
  for (const s of [-1, 1]) {
    const b = s > 0 ? B.legL : B.legR, x = s * .10; k.push([x, 0, 0], [0, s * .10, 0]);
    k.add(tap([[0, .46, -.01], [0, .3, -.012], [0, .17, -.008], [0, .075, -.002]], [.075, .074, .056, .046], 6, seg(12, 8)), skin, { m: 'skin', bone: b });
    k.add(ball(seg(12, 8), seg(9, 6)), skin, { m: 'skin', p: [0, .058, -.012], s: [.046, .042, .052], bone: b }); k.add(tap([[0, .092, .0], [0, .078, .045], [0, .057, .095], [s * .004, .052, .118]], [.044, .050, .054, .044], 6, seg(12, 8)), skin, { m: 'skin', bone: b });
    for (let i = 0; i < 5; i++) { const q = i / 4, tx = s * lerp(-.036, .046, q), tz = lerp(.142, .105, q * q), r = lerp(.0175, .011, Math.min(1, q * 1.3)); k.add(ball(seg(8, 6), seg(6, 4)), skin, { m: 'skin', p: [tx, .047, tz], s: [r, r * .95, r * 1.35], bone: b }); }
    const foot = []; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832, z = Math.sin(a), xx = Math.cos(a); foot.push([xx * (.058 + .012 * z), z * .118 + .038]); } k.push([0, 0, 0], [Math.PI / 2, 0, 0]); k.add(shape(foot, .012, .003), '#e7dcc6', { p: [0, 0, -.034], bone: b, m: 'plain' }); k.add(shape(foot, .016, .004), sole, { p: [0, 0, -.018], bone: b, m: 'plain' }); k.pop();
    const st = o.strap || sole; for (const q of [-1, 1]) k.add(tap([[s * -.014, .040, .118], [s * -.014 + q * .012, .082, .098], [q * .048, .076, .055], [q * .060, .040, .022]], [.007, .010, .011, .009], 8, 6), st, { bone: b, m: 'plain' }); k.pop();
  }
  // longyi: soft skirt with pleats that follows both legs at the hem
  const sk = (x, y) => { const t = clamp((.68 - y) / .5), l = clamp(x / .16 * .5 + .5), a = t * .78; return [[B.hips, 1 - a], [B.legL, a * l], [B.legR, a * (1 - l)]]; };
  const pl = (a, y) => { const t = clamp((.72 - y) / .5), f = g2(a - .12, .55); return 1 + t * (.022 * Math.sin(a * 9 + 1) + .014 * Math.sin(a * 15)) + t * f * .07 * Math.sin((a - .12) * 13 + .8) + (o.girl ? t * .05 * g2(a + .5, .16) : f * .03); };
  k.add(swirl([[.224, .155], [.258, .15], [.264, .156], [.262, .2], [.256, .28], [.248, .36], [.238, .46], [.228, .56], [.212, .64], [.205, .69], [.208, .725], [.2, .74]], seg(56, 28), pl), cloth, { m: 'cloth', uv: PLAID, skin: sk, s: [1, 1, .86] });
  if (!o.girl) { // pahso knot: folds gathered into a soft bun
    const K = (pts, r) => k.add(tap(pts, r, 8, seg(9, 6)), cloth, { m: 'cloth', bone: B.hips }), z = .186; k.add(ball(seg(14, 9), seg(10, 7)), cloth, { m: 'cloth', p: [0, .692, z + .008], s: [.058, .046, .038], bone: B.hips }); k.add(ring(.34, seg(16, 10), seg(8, 5)), cloth, { m: 'cloth', p: [0, .692, z + .014], s: [.044, .036, .05], r: [0, 0, .4], bone: B.hips });
    for (const s of [-1, 1]) { K([[s * .035, .70, z + .006], [s * .10, .712, z - .016], [s * .17, .712, z - .072]], [.026, .022, .006]); K([[s * .028, .675, z + .006], [s * .075, .65, z + .004], [s * .125, .60, z - .012]], [.024, .017, .004]); } K([[.0, .67, z + .012], [.012, .60, z + .026], [.0, .52, z + .03], [.008, .45, z + .028]], [.024, .022, .015, .003]); K([[-.02, .67, z + .01], [-.032, .62, z + .022], [-.044, .56, z + .02]], [.02, .016, .003]);
  } else k.add(ring(.10, seg(30, 16), 6), new THREE.Color(cloth).multiplyScalar(.55), { m: 'cloth', p: [0, .722, 0], r: [Math.PI / 2, 0, 0], s: [.208, .18, .25], bone: B.hips });
  // shirt: bloused over the waist, soft folds
  const fold = (a, y) => 1 + .012 * Math.sin(a * 6 + y * 14) + .010 * Math.sin(a * 11 - y * 9) + .03 * g2(y - .74, .04) * Math.sin(a * 13 + 2);
  k.add(swirl([[.0, .70], [.198, .70], [.222, .715], [.231, .745], [.224, .80], [.214, .87], [.2, .925], [.172, .975], [.118, 1.012], [.074, 1.028], [.066, 1.02]], seg(44, 22), fold), shirt, { m: 'cloth', lo: shirtLo, bone: B.torso, s: [1, 1, .80] });
  k.add(cyl(.95, 1.1, seg(14, 8)), skin, { m: 'skin', p: [0, 1.04, -.004], s: [.06, .09, .058], bone: B.torso, lo: skinLo });
  if (!o.adult || o.collar) {
    for (const s of [-1, 1]) { k.push([s * .006, 1.034, .074], [-.62, s * .42, s * .10]); k.add(shape([[0, 0], [s * .062, .022], [s * .084, -.022], [s * .040, -.066]], .010, .004), shirt, { m: 'cloth', bone: B.torso }); k.pop(); }
    k.add(ring(.16, seg(20, 12), 6), shirt, { m: 'cloth', p: [0, 1.026, -.012], r: [Math.PI / 2 - .22, 0, 0], s: [.078, .076, .13], bone: B.torso });
    k.add(rbox(.030, .25, .010, .004), shirt, { m: 'cloth', p: [0, .856, .176], r: [-.12, 0, 0], bone: B.torso, lo: shirtLo }); for (let i = 0; i < 4; i++) k.add(cyl(1, 1, 8), '#d8cfc0', { m: 'plain', p: [0, .955 - i * .066, .1695 + i * .0085], r: [Math.PI / 2 - .12, 0, 0], s: [.0085, .006, .0085], bone: B.torso });
    k.push([.094, .886, .151], [-.10, .50, 0]); k.add(shape([[-.036, .036], [.036, .036], [.036, -.028], [0, -.042], [-.036, -.028]], .006, .003), shirt, { m: 'cloth', bone: B.torso }); k.add(rbox(.078, .014, .010, .003), shirtLo, { m: 'cloth', p: [0, .030, .006], bone: B.torso }); k.pop();
  } else { k.add(ring(.10, seg(22, 12), 6), o.shirtLo, { m: 'cloth', p: [0, 1.018, .0], r: [Math.PI / 2 - .1, 0, 0], s: [.09, .082, .12], bone: B.torso }); for (let i = 0; i < 5; i++) k.add(ball(6, 5), C.gold, { p: [.05 - i * .004, .97 - i * .05, .158 + i * .006], s: .009, bone: B.torso, m: 'metal' }); }
  // arms
  for (const s of [-1, 1]) {
    const a = s > 0 ? B.armL : B.armR, f = s > 0 ? B.foreL : B.foreR, bend = (px, y) => { const t = clamp((.83 - y) / .07); return [[a, 1 - t], [f, t]]; };
    k.push([s * .176, .972, 0], [0, 0, s * .17]); k.add(swirl([[0, .034], [.036, .032], [.062, .014], [.074, -.02], [.080, -.07], [.087, -.118], [.093, -.122], [.095, -.140], [.092, -.156], [.080, -.157], [.066, -.10]].reverse(), seg(20, 11), (an, y) => 1 + .03 * Math.sin(an * 5 + y * 30)), shirt, { m: 'cloth', bone: a, lo: shirtLo }); k.add(ring(.085, seg(20, 11), 5), shirtLo, { m: 'cloth', p: [0, -.122, 0], r: [Math.PI / 2, 0, 0], s: [.090, .090, .10], bone: a }); k.pop();
    k.add(tap([[s * .196, .90, 0], [s * .212, .82, 0], [s * .222, .75, .004], [s * .226, .692, .008]], [.052, .048, .046, .036], 7, seg(12, 8)), skin, { m: 'skin', skin: bend });
    k.push([s * .228, .655, .010], [0, 0, 0]); k.add(ball(seg(12, 8), seg(9, 6)), skin, { m: 'skin', p: [0, 0, 0], s: [.030, .046, .042], bone: f });
    if (HI) for (let i = 0; i < 4; i++) { const z = .030 - i * .0195, l = [.046, .052, .048, .038][i]; k.add(tap([[0, -.026, z], [s * -.002, -.026 - l * .55, z * 1.02], [s * -.014, -.026 - l, z * .98]], [.0125, .0125, .0095], 4, 7), skin, { m: 'skin', bone: f }); k.add(ball(7, 5), skin, { m: 'skin', p: [s * -.0145, -.027 - l, z * .98], s: .0098, bone: f }); } else k.add(ball(8, 6), skin, { m: 'skin', p: [s * -.004, -.042, .0], s: [.022, .036, .040], bone: f });
    k.add(tap([[s * -.010, .012, .032], [s * -.022, -.010, .050], [s * -.026, -.032, .054]], [.015, .0145, .010], 4, 7), skin, { m: 'skin', bone: f }); k.add(ball(6, 5), skin, { m: 'skin', p: [s * -.0265, -.034, .054], s: .0105, bone: f }); k.pop();
  }
  // head
  const H = B.head, hair = o.hair || '#2e1b16', hi = o.hairHi || '#5a392b'; k.push([0, HY, 0]);
  k.add(wrap(new THREE.SphereGeometry(1, seg(36, 20), seg(28, 14))), skin, { m: 'skin', bone: H, lo: skinLo });
  for (const s of [-1, 1]) { k.push([s * .283, -.045, -.012], [.1, s * .42, s * -.12]); k.add(ball(seg(12, 8), seg(9, 6)), skin, { m: 'skin', s: [.026, .060, .046], bone: H }); k.add(ring(.24, seg(16, 9), seg(7, 5), 5), skin, { m: 'skin', p: [s * .012, .004, .004], r: [0, s * 1.3, 1.9], s: [.040, .049, .04], bone: H }); k.add(ball(7, 5), skinLo, { m: 'skin', p: [s * .018, -.004, .010], s: [.012, .026, .018], bone: H }); k.pop(); }
  k.add(ball(seg(12, 8), seg(8, 6)), skin, { m: 'skin', p: [0, -.052, .262], s: [.027, .020, .022], bone: H }); k.add(ball(8, 6), skin, { m: 'skin', p: [0, -.03, .256], s: [.015, .034, .014], bone: H });
  // hair: a cap with a real hairline, then pointed locks lying over it
  const line = az => { const a = Math.abs(Math.atan2(Math.sin(az), Math.cos(az))); return a < .95 ? .60 : a < 1.35 ? lerp(.60, .12, (a - .95) / .4) : a < 1.75 ? lerp(.12, -.42, (a - 1.35) / .4) : lerp(-.42, o.girl ? -.80 : -.66, (a - 1.75) / 1.39); };
  k.add(wrap(new THREE.SphereGeometry(1, seg(40, 22), seg(28, 16)), (x, y, z) => { const l = Math.hypot(x, y, z), el = Math.asin(y / l), az = Math.atan2(x, z); return lerp(.95, 1.075, clamp((el - line(az)) / .16 + .5)); }), hi, { m: 'hair', bone: H, lo: hair });
  const L = (pts, w, t = .034) => k.add(lock(pts.map(([a, e, r]) => hp(a, e, r)), w * 1.12, t * 1.35), hi, { m: 'hair', bone: H, lo: hair }), short = o.style === 'short', girl = o.girl, P = o.part ?? .42;
  const fringe = short ? [[-.95, .42, .085], [-.6, .50, .085], [-.25, .52, .085], [.12, .50, .085], [.48, .50, .085], [.85, .40, .085]] : girl ? [[-1.08, .22, .085], [-.74, .33, .085], [-.4, .37, .08], [-.08, .39, .075], [.24, .39, .075], [.56, .36, .08], [.95, .24, .085]] : [[-1.12, .10, .092], [-.80, .26, .100], [-.46, .33, .096], [-.14, .40, .080], [.52, .40, .072], [.80, .28, .090], [1.12, .12, .088]];
  for (const [a, e, w] of fringe) { const s0 = a < P ? P - .05 : P + .1, u = (a - P); L([[s0 + u * .12, 1.28, 1.03], [s0 + u * .45, 1.05, 1.17], [P + u * .82, .74, 1.205], [a, (e + .74) / 2 - .04, 1.17], [a * (short ? 1 : 1.06) + u * .05, e - .06, 1.065]], w, .042); }
  if (!short && !girl) { L([[P, 1.2, 1.1], [.0, .98, 1.22], [-.34, .72, 1.24], [-.66, .42, 1.20], [-.80, .26, 1.13]], .070, .03); L([[P + .05, 1.15, 1.1], [.62, .88, 1.21], [.86, .58, 1.22], [1.0, .34, 1.16]], .06, .03); }
  for (const s of [-1, 1]) { const dn = girl ? (o.style === 'braids' || o.style === 'pony' || o.style === 'bun' ? -.30 : -.6) : short ? .02 : -.16; for (const [a, e, w, f] of [[1.18, dn + .10, .062, 1.08], [1.42, dn + .16, .075, 1.10], [1.72, dn - .12, .085, 1.10], [2.02, dn - .26, .09, 1.09]]) L([[s * a * .8, 1.05, 1.04], [s * a * .95, .72, 1.15], [s * a, .30, 1.16], [s * a * 1.01, (e + .3) / 2 - .1, 1.13], [s * (a - .05), e - .12, f + (short ? -.02 : .02)]], w, .036); }
  for (let i = 0; i < 7; i++) { const a = 2.2 + i * .314, j = i % 2; L([[a, 1.25, 1.05], [a, .85, 1.17], [a, .35, 1.18], [a + .04, -.15 - j * .1, 1.14], [a + (j ? .10 : -.08), -.50 - j * .12, 1.07]], .10, .036); }
  if (!girl) for (let i = 0; i < 6; i++) { const a = 2.15 + i * .398; L([[a, .05, 1.08], [a, -.28, 1.13], [a - .03, -.56, 1.11], [a + (i % 2 ? .09 : -.09), -.78, short ? 1.05 : 1.12]], .078, .03); }
  for (const [a, b, e, r, w] of short ? [[-.5, -.9, .95, 1.16, .07], [.4, .6, .92, 1.16, .07], [2.6, 2.2, .9, 1.17, .075], [-2.4, -2.2, .9, 1.17, .075], [1.4, 1.5, .95, 1.17, .07]] : [[2.8, -1.5, .92, 1.20, .085], [-2.6, -2.4, .86, 1.20, .09], [2.2, 2.3, .88, 1.20, .09], [1.2, 1.6, .90, 1.20, .08], [3.1, 3.1, .80, 1.20, .09]]) L([[a, 1.42, 1.06], [lerp(a, b, .4), 1.22, r], [b, e, r + .01], [b, e - .32, r - .05]], w, .038);
  const X = (pts, w, t = .02, c = hi) => k.add(lock(pts.map(p => new THREE.Vector3(...p)), w, t), c, { m: 'hair', bone: H, lo: hair });
  if (!girl) { X([[-.02, .28, -.05], [-.035, .345, -.055], [.0, .405, -.05], [.06, .415, -.035], [.105, .385, -.02]], .030, .022); if (!short) { X([[.02, .28, -.07], [.05, .335, -.09], [.11, .355, -.10], [.155, .33, -.10]], .026, .018); X([[-.05, .28, -.08], [-.10, .33, -.10], [-.155, .33, -.11]], .026, .018); } }
  const bow = (x, y, z, s, c, rz = 0) => { k.push([x, y, z], [0, 0, rz], s); for (const q of [-1, 1]) { k.add(ring(.34, seg(14, 9), 6), c, { m: 'cloth', p: [q * .55, .08, 0], r: [0, 0, q * .3], s: [.5, .34, .7], bone: H }); k.add(shape([[0, 0], [q * .25, -.05], [q * .6, -.9], [q * .3, -.8], [q * .18, -.95]], .06, .04), c, { m: 'cloth', p: [0, -.05, 0], bone: H }); } k.add(ball(8, 6), c, { m: 'cloth', s: [.2, .22, .2], bone: H }); k.pop(); };
  if (o.style === 'braids') for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) for (const q of [-1, 1]) k.add(ball(seg(10, 7), seg(8, 5)), i % 2 ? hi : new THREE.Color(hi).multiplyScalar(.82), { m: 'hair', p: [s * (.275 + i * .011) + q * .018, -.13 - i * .052, -.045 + (i % 2 ? .01 : -.006)], s: [.036 - i * .002, .042, .036 - i * .002], r: [0, 0, q * .7], bone: H, lo: hair }); bow(s * .342, -.455, -.03, .066, o.bow || C.pink, s * -.15); X([[s * .342, -.46, -.04], [s * .35, -.51, -.035], [s * .338, -.565, -.03]], .03, .026); }
  if (o.style === 'pony') { for (const [dx, w] of [[-.05, .06], [.05, .06], [0, .075]]) X([[dx * .4, .19, -.25], [dx, .235, -.36], [dx * 1.5, .10, -.43], [dx * 1.5, -.10, -.42], [dx * .9, -.26, -.36]], w, .05); bow(0, .225, -.275, .085, o.bow || C.yellow, 0); }
  if (o.style === 'bun') { k.push([0, o.khamauk ? -.02 : .285, o.khamauk ? -.31 : -.12], [o.khamauk ? -1.4 : -.35, 0, 0]); k.add(ball(seg(16, 10), seg(12, 8)), hi, { m: 'hair', s: [.115, .085, .115], bone: H, lo: hair }); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.add(tap([[Math.cos(a) * .105, -.03, Math.sin(a) * .105], [Math.cos(a + .5) * .10, .045, Math.sin(a + .5) * .10], [Math.cos(a + 1.1) * .05, .085, Math.sin(a + 1.1) * .05]], [.022, .026, .01], 6, 6), hi, { m: 'hair', bone: H }); } k.pop(); }
  if (o.flower) { const [a, e] = [.95, .52], v = hp(a, e, 1.2); k.push([v.x, v.y, v.z], [-.4, a, 0]); for (let i = 0; i < 5; i++) { const q = i * 1.257; k.add(ball(8, 6), o.flower, { m: 'plain', p: [Math.cos(q) * .036, Math.sin(q) * .036, 0], s: [.031, .025, .012], r: [0, 0, q], bone: H }); } k.add(ball(7, 5), '#ffd04a', { m: 'plain', p: [0, 0, .010], s: .016, bone: H }); k.pop(); }
  if (o.khamauk) { const c = new THREE.ConeGeometry(1, 1, seg(40, 20), 4, true); k.add(c, '#e2c078', { m: 'woven', p: [0, .315, -.02], s: [.54, .30, .54], lo: '#c99a50', bone: H }); k.add(new THREE.ConeGeometry(1, 1, seg(40, 20), 1, true).scale(-1, 1, 1), '#a8793c', { m: 'woven', p: [0, .308, -.02], s: [.535, .29, .535], bone: H }); for (const [y, r] of [[.165, .54], [.235, .41], [.30, .295]]) k.add(ring(.022, seg(36, 20), 5), '#9a6a30', { m: 'wood', p: [0, y, -.02], r: [Math.PI / 2, 0, 0], s: r, bone: H }); for (const s of [-1, 1]) k.add(tube([[s * .30, .17, .02], [s * .285, -.06, .07], [s * .12, -.262, .13], [0, -.285, .13]], .006, 10, 5), C.red, { m: 'cloth', bone: H }); }
  if (o.crown) { const n = 7, y = .235; k.push([0, 0, -.02], [-.10, 0, 0]); k.add(new THREE.CylinderGeometry(.262, .270, .085, seg(36, 20), 1, true), '#ffcf3f', { m: 'plain', p: [0, y, 0], lo: '#f2a52c', bone: H }); k.add(new THREE.CylinderGeometry(.255, .262, .085, seg(36, 20), 1, true).scale(-1, 1, 1), '#e8a634', { m: 'plain', p: [0, y, 0], bone: H }); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.sin(a) * .262, z = Math.cos(a) * .262; k.push([x, y + .036, z], [0, a, 0]); k.add(shape([[-.085, 0], [.085, 0], [0, .125]], .006, .003), '#ffcf3f', { m: 'plain', p: [0, 0, -.004], bone: H, lo: '#f2a52c' }); k.add(ball(8, 6), [C.red, C.teal, C.pink][i % 3], { m: 'plain', p: [0, .126, 0], s: .020, bone: H }); k.add(ball(8, 6), [C.teal, C.pink, C.red][i % 3], { m: 'plain', p: [0, .012, .008], s: [.018, .018, .008], bone: H }); k.pop(); } k.pop(); }
  k.pop();
  if (o.wings) for (const s of [-1, 1]) { k.push([s * .05, .90, -.185], [0, s * .30, 0], 1.45); const W = (pts, c, z) => k.add(shape(pts.map(([x, y]) => [s * x, y]), .008, .004), c, { m: 'plain', p: [0, 0, z], bone: B.torso }), up = [[0, .02], [.10, .20], [.24, .30], [.36, .28], [.40, .17], [.34, .04], [.18, -.03]], dn = [[0, -.01], [.18, -.04], [.29, -.12], [.28, -.23], [.18, -.28], [.07, -.18]], mid = (q, f) => { const x = q.reduce((a, p) => a + p[0], 0) / q.length, y = q.reduce((a, p) => a + p[1], 0) / q.length; return q.map(p => [x + (p[0] - x) * f, y + (p[1] - y) * f]); }; W(up, '#8f6cd8', 0); W(mid(up, .74), '#ff9ec2', -.006); W(dn, '#8f6cd8', -.002); W(mid(dn, .68), '#ffd25a', -.008); for (const [x, y] of [[.31, .22], [.20, -.19]]) k.add(ball(10, 7), '#fff6dc', { m: 'plain', p: [s * x, y, -.006], s: [.026, .026, .012], bone: B.torso }); k.pop(); }
  // Shan bag: patterned band over the shoulder, woven body, tassels
  if (!o.adult && o.bag !== false) {
    const ax = [0, 0]; k.add(ribbon([[-.118, 1.028, -.02], [-.112, 1.012, .085], [-.02, .925, .178], [.09, .825, .196], [.18, .755, .158], [.236, .72, .075]], .022, ax), '#ffffff', { uv: BAND, bone: B.torso, m: 'cloth' }); k.add(ribbon([[-.118, 1.028, -.02], [-.12, .99, -.11], [-.02, .90, -.178], [.10, .81, -.186], [.19, .75, -.13], [.24, .72, -.025]], .022, ax), '#ffffff', { uv: BAND, bone: B.torso, m: 'cloth' });
    k.push([.283, .60, .025], [0, 0, .07]); const bg = rbox(.072, .225, .25, .03, 2).clone(), bp = bg.attributes.position, bu = bg.attributes.uv; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i), t = (y + .1125) / .225; bu.setXY(i, (bp.getZ(i) + bp.getX(i)) / .3 + .5, t); bp.setX(i, bp.getX(i) * (1.25 - .45 * t)); bp.setZ(i, bp.getZ(i) * (1.06 - .10 * t)); } bg.computeVertexNormals(); k.add(bg, o.bagCol || '#ffffff', { uv: o.bagCol ? PLAID : WEAVE, bone: B.bag, m: 'cloth' });
    k.add(ring(.10, 18, 6), '#8e2440', { m: 'cloth', p: [0, .112, 0], r: [Math.PI / 2, 0, 0], s: [.034, .118, .08], bone: B.bag }); const tc = [o.bagTint || C.yellow, C.yellow, C.teal, C.red]; for (let i = 0; i < 4; i++) { k.push([0, -.112, -.096 + i * .064]); k.add(cyl(1, 1, 5), '#e8d9b0', { m: 'cloth', p: [0, -.010, 0], s: [.004, .026, .004], bone: B.bag }); k.add(ball(7, 5), tc[i], { m: 'cloth', p: [0, -.026, 0], s: .0135, bone: B.bag }); k.add(cyl(.55, 1, seg(10, 6)), tc[i], { m: 'hair', p: [0, -.058, 0], s: [.0185, .055, .0185], bone: B.bag, grain: 'yxz' }); k.pop(); } k.pop();
  }
  return k.geometry(true);
}

const blobMat = new THREE.MeshBasicMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  map: canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, 'rgba(60,40,96,.42)'); r.addColorStop(.6, 'rgba(60,40,96,.30)'); r.addColorStop(1, 'rgba(60,40,96,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }),
});
export const blobShadow = (s = .42) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), blobMat); m.scale.setScalar(s); m.position.y = .02; return m; };

export class Kid {
  constructor(o = {}) {
    this.o = o; this.obj = new THREE.Group(); this.body = new THREE.Group(); this.obj.add(this.body); this.obj.scale.setScalar(o.size || 1);
    const bones = BN.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
    BN.forEach((n, i) => { const [p, x, y, z] = REST[n]; const q = p ? REST[p] : [0, 0, 0, 0]; bones[i].position.set(x - q[1], y - q[2], z - q[3]); if (p) bones[B[p]].add(bones[i]); });
    this.b = Object.fromEntries(BN.map((n, i) => [n, bones[i]])); this.hipY = REST.hips[2];
    const m = this.mesh = new THREE.SkinnedMesh(buildKid({ skin: C.skin[0], ...o }), bodyMat);
    m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .85, 0), 1.6); m.castShadow = true; m.receiveShadow = true; this.body.add(m);
    const t = this.faceT = faceTex(o.face); t.repeat.set(.25, .5);
    const f = new THREE.Mesh(faceGeo, this.faceM = paint({ map: t, transparent: true, roughness: .68, envMapIntensity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    f.position.set(0, HY - REST.head[2], 0); f.scale.setScalar(1.006); f.receiveShadow = true; this.b.head.add(f); this.face(0);
    this.blob = blobShadow(.36); this.obj.add(this.blob);
    this.hand = new THREE.Group(); this.hand.position.set(-.005, -.16, .03); this.b.foreR.add(this.hand);
    Object.assign(this, { yaw: 0, yawT: 0, speed: 0, phase: Math.random() * 6, t: Math.random() * 9, hop: 0, vy: 0, sq: 1, sqv: 0, mode: 'stand', mood: 'smile', blinkT: 2 + Math.random() * 3, acts: [], p: {}, lean: 0, spin: 0, look: null, goal: null, onGoal: null, moodT: 0 });
    for (const k of ['aLx', 'aLz', 'aRx', 'aRz', 'fL', 'fR', 'lL', 'lR', 'tx', 'tz', 'hx', 'hy', 'hz', 'hip', 'ty']) this.p[k] = 0;
  }
  restyle(o) { // a new look, same kid: everything that holds on to this kid keeps working
    this.o = o; this.obj.scale.setScalar(o.size || 1); this.mesh.geometry.dispose(); this.mesh.geometry = buildKid({ skin: C.skin[0], ...o }); const key = JSON.stringify(o.face); if (key !== this.faceKey) { this.faceKey = key; const t = faceTex(o.face); t.repeat.copy(this.faceT.repeat); t.offset.copy(this.faceT.offset); this.faceT.dispose(); this.faceT = this.faceM.map = t; }
  }
  get pos() { return this.obj.position; }
  headTop(v = new THREE.Vector3()) { const z = this.o.size || 1, rx = this.body.rotation.x; v.set(0, ((1.66 + this.p.hip + (this.o.khamauk || this.o.crown ? .09 : 0)) * this.body.scale.y + this.body.position.y) * this.obj.scale.y, 0); if (rx) { const h = v.y; v.set(Math.sin(this.yaw) * Math.sin(rx) * h, Math.cos(rx) * h, Math.cos(this.yaw) * Math.sin(rx) * h); } return v.add(this.pos); }
  face(i) { if (i === this.cell) return; this.cell = i; this.faceT.offset.set((i % 4) * .25, .5 - Math.floor(i / 4) * .5); }
  feel(mood, secs = 1.5) { this.mood = mood; this.moodT = secs; }
  act(name, dur = .6) { this.acts = this.acts.filter(a => a.name !== name); this.acts.push({ name, dur, t: 0 }); }
  jump(v = 4.4, spin = 0) { if (this.hop > .02) return false; this.vy = v; this.hop = .03; this.sqv = 3; this.spinLeft = spin; return true; }
  squash(v = -3) { this.sqv += v; }
  faceTo(x, z) { this.yawT = Math.atan2(x - this.pos.x, z - this.pos.z); }
  goTo(x, z, cb, v = 3.6) { this.goal = [x, z, v]; this.onGoal = cb; }
  update(dt) {
    this.t += dt; const p = this.p, t = this.t, q = { aLx: 0, aLz: .16, aRx: 0, aRz: -.16, fL: -.12, fR: -.12, lL: 0, lR: 0, tx: 0, tz: 0, ty: 0, hx: 0, hy: 0, hz: 0, hip: 0 };
    if (this.goal) {
      const [gx, gz, v] = this.goal, dx = gx - this.pos.x, dz = gz - this.pos.z, d = Math.hypot(dx, dz);
      if (d < .12) { this.goal = null; this.speed = 0; const f = this.onGoal; this.onGoal = null; f && f(); }
      else { this.speed = damp(this.speed, Math.min(v, d * 5 + .5), 9, dt); const s = Math.min(d, this.speed * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; this.yawT = Math.atan2(dx, dz); }
    }
    // turning
    let dy = (this.yawT - this.yaw + Math.PI) % (Math.PI * 2); if (dy < 0) dy += Math.PI * 2; dy -= Math.PI;
    this.yaw += dy * (1 - Math.exp(-12 * dt)); const turn = clamp(dy * 1.4, -.5, .5);
    // hop + spring squash
    if (this.hop > 0 || this.vy > 0) { this.vy -= 14 * (1 - (this.vy < 3 ? this.float || 0 : 0)) * dt; this.hop += this.vy * dt; if (this.hop <= 0) { this.hop = 0; this.vy = 0; this.sqv = -5.5; this.spin = 0; this.onLand && this.onLand(); } }
    this.sqv += (-(this.sq - 1) * 260 - this.sqv * 15) * dt; this.sq = clamp(this.sq + this.sqv * dt, .6, 1.4);
    const run = clamp(this.speed / 3.6), air = this.hop > .05;
    this.phase += this.speed * dt * 2.9;
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    if (this.mode === 'stand') {
      const br = Math.sin(t * 2.2); q.tz = Math.sin(t * 1.1) * .025; q.hz = Math.sin(t * 1.1 + .6) * .05; q.aLz += br * .03; q.aRz -= br * .03; q.hy = Math.sin(t * .6) * .18 * (1 - run);
      q.lL = s * .95 * run; q.lR = -s * .95 * run; q.aLx = -s * .95 * run; q.aRx = s * .95 * run; q.aLz += .32 * run; q.aRz -= .32 * run; q.fL -= .8 * run; q.fR -= .8 * run;
      q.hip = Math.abs(c) * .085 * run; q.tx = .16 * run; q.tz += s * .07 * run; q.ty = s * .14 * run; q.hx = -.1 * run; q.hz += -s * .05 * run;
      if (air) { q.aLz = 2.2 + Math.sin(t * 20) * .12; q.aRz = -2.2 - Math.sin(t * 20) * .12; q.lL = -.75; q.lR = .55; q.tx = -.08; q.aLx = q.aRx = 0; }
    } else if (this.mode === 'sit') { q.hip = -.36; q.lL = q.lR = 1.5; q.aLx = q.aRx = -.5; q.fL = q.fR = -.5; q.tx = .1; q.hx = .12; q.hz = Math.sin(t * 1.4) * .04; }
    else if (this.mode === 'swing') { const w = this.swingV || 0; q.hip = -.02; q.lL = q.lR = -1.35 - w * .28; q.aLx = q.aRx = -.95; q.aLz = .34; q.aRz = -.34; q.fL = q.fR = -1.25; q.tx = -.06 - w * .12; q.hx = .05; }
    else if (this.mode === 'crouch') { q.hip = -.27; q.lL = -.8; q.lR = 1.1; q.tx = .5; q.hx = -.42; q.aLx = -.5; q.aRx = -1.15; q.fR = -.35; q.aLz = .25; }
    else if (this.mode === 'guard') { const w = Math.sin(t * 9) * .12; q.hip = -.10 + Math.abs(Math.sin(t * 7)) * .03; q.aLz = 1.55 + w; q.aRz = -1.55 + w; q.fL = q.fR = -.25; q.lL = -.35 + s * .5 * run; q.lR = .35 - s * .5 * run; q.tx = .2; q.hx = -.12; }
    for (const a of this.acts) { // gestures on top
      a.t += dt; const u = clamp(a.t / a.dur), w = Math.sin(Math.PI * clamp(u * 1.0));
      const on = Math.min(1, u * 6, (1 - u) * 6);
      if (a.name === 'wave') { q.aRz = lerp(q.aRz, -2.5, on); q.aRx *= 1 - on; q.fR = lerp(q.fR, 0, on); q.aRz += Math.sin(a.t * 13) * .32 * on; q.hz += .12 * on; }
      // ways to be happy about a win: a small fist pump, a high five, clapping, a shy hand behind the head, a pose for the photo, a nod
      else if (a.name === 'pump') { const k = u < .3 ? 0 : u < .5 ? ease((u - .3) / .2) : 1; q.aRx = lerp(q.aRx, lerp(-1.75, -.55, k), on); q.fR = lerp(q.fR, -2.05, on); q.aRz = lerp(q.aRz, -.22, on); q.aLx = lerp(q.aLx, .18, on); q.fL = lerp(q.fL, -.7, on); q.hip -= .07 * k * (1 - u) * 2 * on; q.tx += .12 * k * on; q.ty = .16 * k * on; q.hx += (.14 * k - .06) * on; }
      else if (a.name === 'five') { const k = u < .45 ? backOut(u / .45) : 1 - ease((u - .45) / .55); q.aRx = lerp(q.aRx, -2.55, k); q.aRz = lerp(q.aRz, -.12, k); q.fR = lerp(q.fR, -.18, k); q.tx += .1 * k; q.hx -= .12 * k; }
      else if (a.name === 'clap') { const k = Math.sin(a.t * 21 + (this.clapO ||= Math.random() * 6)); q.aLx = lerp(q.aLx, -.95, on); q.aRx = lerp(q.aRx, -.95, on); q.fL = lerp(q.fL, -1.05, on); q.fR = lerp(q.fR, -1.05, on); q.aLz = lerp(q.aLz, -.12 + k * .26, on); q.aRz = lerp(q.aRz, .12 - k * .26, on); q.hz += Math.sin(a.t * 3) * .05 * on; }
      else if (a.name === 'shy') { q.aRx = lerp(q.aRx, -2.55, on); q.aRz = lerp(q.aRz, -.62, on); q.fR = lerp(q.fR, -1.95 + Math.sin(a.t * 11) * .14, on); q.hz += .13 * on; q.hx += .09 * on; q.tz -= .04 * on; }
      else if (a.name === 'pose') { q.aRx = lerp(q.aRx, -.95, on); q.aRz = lerp(q.aRz, -.72, on); q.fR = lerp(q.fR, -2.05, on); q.hz -= .12 * on; q.hip -= .02 * on; }
      else if (a.name === 'cover') { q.aRx = lerp(q.aRx, -1.75, on); q.aLx = lerp(q.aLx, -1.75, on); q.aRz = lerp(q.aRz, .34, on); q.aLz = lerp(q.aLz, -.34, on); q.fR = lerp(q.fR, -1.55, on); q.fL = lerp(q.fL, -1.55, on); q.hx += .2 * on; q.hy *= 1 - on; } // hands over the eyes, counting
      else if (a.name === 'nod') { q.hx += Math.max(0, Math.sin(u * 12.5)) * .26 * on; }
      else if (a.name === 'ring' || a.name === 'throw') { const k = u < .35 ? backOut(u / .35) : lerp(1, -.25, clamp((u - .35) / .18)); q.aRx = lerp(q.aRx, -2.9 * Math.max(k, 0) - .9, on); q.aRz = lerp(q.aRz, -.1, on); q.fR = -.2; q.tx += (.35 - k * .5) * on; q.ty = -.35 * k * on; }
      else if (a.name === 'eat') { q.aRx = lerp(q.aRx, -1.55, on); q.fR = lerp(q.fR, -1.6, on); q.aRz = lerp(q.aRz, .35, on); q.hx = .12 * on + Math.sin(a.t * 16) * .05 * on; }
      else if (a.name === 'scoop') { q.aLx = lerp(q.aLx, -1.15, w); q.fL = lerp(q.fL, -.1, w); q.aLz = lerp(q.aLz, .3 - .9 * Math.sin(u * 6.28), w); q.tx += .3 * w; }
      else if (a.name === 'toss') { q.aRx = lerp(q.aRx, -1.3 - .6 * w, on); q.fR = lerp(q.fR, -.5, on); q.hx = -.35 * on; }
      else if (a.name === 'giggle') { q.hx += Math.sin(a.t * 22) * .07 * on; q.aLx = lerp(q.aLx, -1.2, on); q.fL = lerp(q.fL, -1.9, on); q.aLz = lerp(q.aLz, -.2, on); q.tx += .12 * on; }
      else if (a.name === 'kick') { const k = u < .22 ? u / .22 * -.4 : u < .5 ? lerp(-.4, 1, ease((u - .22) / .28)) : 1 - ease((u - .5) / .5); q.lR = lerp(q.lR, -1.5 * k, on); q.lL = lerp(q.lL, .12, on); q.tx -= .28 * k * on; q.aLz = lerp(q.aLz, 1.35, on); q.aRz = lerp(q.aRz, -1.35, on); q.ty = .3 * k * on; q.hx += .25 * on; }
      else if (a.name === 'catch') { q.aLx = lerp(q.aLx, -1.5, on); q.aRx = lerp(q.aRx, -1.5, on); q.aLz = lerp(q.aLz, -.25, on); q.aRz = lerp(q.aRz, .25, on); q.fL = q.fR = lerp(q.fL, -.35, on); q.hip -= .08 * on; q.tx += .15 * on; }
      else if (a.name === 'wind') { q.aRx = -1.1; q.aLx = -1.1; q.fR = -1.1 + Math.sin(a.t * 18) * .4; q.fL = -1.1; q.aRz = .25 + Math.cos(a.t * 18) * .2; q.aLz = -.1; q.hx = .25; }
    }
    this.acts = this.acts.filter(a => a.t < a.dur);
    if (this.look) { let a = Math.atan2(this.look.x - this.pos.x, this.look.z - this.pos.z) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); q.hy = clamp(a, -1, 1); }
    const K = 15; for (const k in q) p[k] = damp(p[k], q[k], K, dt);
    const b = this.b; b.hips.position.y = this.hipY + p.hip;
    b.armL.rotation.set(p.aLx, 0, p.aLz); b.armR.rotation.set(p.aRx, 0, p.aRz); b.foreL.rotation.x = p.fL; b.foreR.rotation.x = p.fR;
    b.legL.rotation.x = p.lL; b.legR.rotation.x = p.lR; b.torso.rotation.set(p.tx, p.ty, p.tz - turn * .35 * run); b.head.rotation.set(p.hx, p.hy, p.hz);
    b.bag.rotation.set(Math.sin(this.phase * 1 + 1) * .25 * run, 0, .1 + Math.abs(c) * .3 * run + clamp(this.hop, 0, .6));
    if (this.hop > 0 && this.spinLeft) this.spin += (this.spinLeft - this.spin) * (1 - Math.exp(-5 * dt));
    this.roll = damp(this.roll || 0, this.rollT || 0, 11, dt); this.body.rotation.z = this.roll; this.obj.rotation.y = this.yaw + this.spin; this.body.position.y = this.hop + Math.abs(Math.sin(this.roll)) * .22; this.body.scale.set(1 / Math.sqrt(this.sq), this.sq, 1 / Math.sqrt(this.sq));
    this.blob.scale.setScalar(.36 * (1 - clamp(this.hop * .35, 0, .5)));
    // face
    this.moodT -= dt; if (this.moodT < 0 && this.moodT > -9) { this.moodT = -10; this.mood = 'smile'; }
    this.blinkT -= dt; if (this.blinkT < -.12) this.blinkT = 2 + Math.random() * 3.5;
    const m = this.mood === 'smile' && run > .5 ? 'grin' : this.mood; this.face(this.blinkT < 0 && (m === 'smile' || m === 'grin' || m === 'focus') ? 1 : FACE[m]);
  }
}

export const CAST = [
  { id: 'koko', my: 'ကိုကို', en: 'Ko Ko', skin: C.skin[1], style: 'short', face: { thanaka: 1 }, bagTint: C.teal, size: 1.03 },
  { id: 'susu', my: 'စုစု', en: 'Su Su', skin: C.skin[0], girl: true, style: 'braids', bow: C.pink, face: { lash: true, thanaka: 2 }, bagTint: C.pink, size: .97 },
  { id: 'phyo', my: 'ဖြိုး', en: 'Phyo', skin: C.skin[3], style: 'sweep', face: {}, bagTint: C.yellow, size: .9 },
  { id: 'mimi', my: 'မီမီ', en: 'Mi Mi', skin: C.skin[2], girl: true, style: 'pony', bow: C.yellow, flower: C.red, face: { lash: true }, bagTint: C.purple, size: .94 },
  { id: 'aung', my: 'အောင်', en: 'Aung', skin: C.skin[1], style: 'sweep', face: { thanaka: 2 }, bagTint: C.orange, size: 1.06 },
  { id: 'nila', my: 'နီလာ', en: 'Ni La', skin: C.skin[0], girl: true, style: 'bun', flower: C.pink, face: { lash: true, thanaka: 1 }, bagTint: C.teal, size: 1 },
];
export const AUNTIE = { id: 'auntie', my: 'အဒေါ်', en: 'Auntie', adult: true, girl: true, style: 'bun', khamauk: true, skin: C.skin[1], shirt: '#f08aa4', shirtLo: '#c65f8a', cloth: '#8f6cc8', face: { lash: true, thanaka: 0 }, size: 1.18 };

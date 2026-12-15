// Small modelling kit: make simple shapes, colour them, merge them into one mesh.
import * as THREE from '../vendor/three.module.js';
import { LAYER, TIER, surface, paint, windTime } from './look.js';
import { SKIN_OF } from './palette.js';
export { windTime, paint };

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

let cheap = false; export const setCheap = v => { cheap = v; }; // scenery mode: thin things become plain boxes
export const ball = (w = cheap ? 8 : 12, h = cheap ? 6 : 8) => memo(`b${w},${h}`, () => new THREE.SphereGeometry(1, w, h));
export const ico = (d = 2) => memo(`i${d}`, () => {
  // Indexed sphere-like blob: cube-sphere keeps triangles even, so foliage looks soft.
  const n = d * 2 + 2, g = new THREE.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); p.setXYZ(i, v.x, v.y, v.z); g.attributes.normal.setXYZ(i, v.x, v.y, v.z); }
  return g;
});
export const cyl = (rt = 1, rb = 1, seg = 12, open = false) => memo(`c${rt},${rb},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, 1, seg, 1, open));
export const cone = (seg = 10, open = false) => memo(`k${seg}${open}`, () => new THREE.ConeGeometry(1, 1, seg, 1, open));
export const ring = (tube = .2, seg = 18, ts = 8, arc = Math.PI * 2) => memo(`t${tube},${seg},${ts},${arc}`, () => new THREE.TorusGeometry(1, tube, ts, seg, arc));
export const disc = (seg = 24) => memo(`d${seg}`, () => new THREE.CircleGeometry(1, seg).rotateX(-Math.PI / 2));
export const flat = () => memo('flat', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
export const quad = () => memo('quad', () => new THREE.PlaneGeometry(1, 1));

// Box with soft rounded edges: the main toy shape.
export function rbox(w, h, d, r = .08, s = 1) {
  if (cheap && Math.min(w, h, d) < .2) return memo(`x${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
  return memo(`r${w},${h},${d},${r},${s}`, () => {
    r = Math.min(r, w / 2, h / 2, d / 2);
    const n = s * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
    const p = g.attributes.position, nn = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), half = new THREE.Vector3(w / 2, h / 2, d / 2);
    const map = (t, H) => { // grid line -> flat middle, curved rim
      const k = Math.round((t + .5) * n), side = k <= s ? -1 : 1, a = (side < 0 ? (s - k) : (k - s - 1)) / s;
      return [side * (H - r), side * Math.tan(a * Math.PI / 4) * r];
    };
    for (let i = 0; i < p.count; i++) {
      const X = map(p.getX(i), half.x), Y = map(p.getY(i), half.y), Z = map(p.getZ(i), half.z);
      c.set(X[0], Y[0], Z[0]); v.set(X[1], Y[1], Z[1]).normalize();
      nn.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
    }
    return g;
  });
}
export function tube(points, r = .1, seg = 16, rs = 7) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg, r, rs);
}
export function lathe(pts, seg = 16) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg); }

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color(), _bp = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3();

export class Kit {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; this.idx = []; this.si = []; this.sw = []; this.dp = []; this.dn = []; this.m = null; this.base = new THREE.Matrix4(); this.stack = []; }
  push(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    this.stack.push(this.base.clone());
    this.base.multiply(_m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), Array.isArray(s) ? _s.set(...s) : _s.setScalar(s)));
    return this;
  }
  pop() { this.base.copy(this.stack.pop()); return this; }
  // o: m surface kind (see LAYER; guessed from the colour when left out), p position, r rotation, s scale, lo colour at the bottom, uv [x,y,w,h] rect, bone index or skin(x,y,z) => [[bone,weight]..]
  add(geo, color, o = {}) {
    const { p = [0, 0, 0], r = [0, 0, 0], s = 1, lo, uv, bone = 0, skin } = o, kind = LAYER[o.m || this.m || SKIN_OF[color] || 'plain'];
    _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), Array.isArray(s) ? _s.set(...s) : _s.setScalar(s)).premultiply(this.base);
    _n.getNormalMatrix(_m);
    const gp = geo.attributes.position, gn = geo.attributes.normal, gu = geo.attributes.uv, at = this.pos.length / 3;
    _c.set(color); if (lo) _c2.set(lo);
    // own-axes coordinates for surface detail: the longest side runs along x, so wood grain follows the plank
    if (!geo.boundingBox) geo.computeBoundingBox(); const bs = new THREE.Vector3(); geo.boundingBox.getSize(bs); this.base.decompose(_bp, _bq, _bs); const sx = (Array.isArray(s) ? s[0] : s) * _bs.x, sy = (Array.isArray(s) ? s[1] : s) * _bs.y, sz = (Array.isArray(s) ? s[2] : s) * _bs.z, dim = [bs.x * sx, bs.y * sy, bs.z * sz], sc = [sx, sy, sz];
    const ord = o.grain ? ['xyz'.indexOf(o.grain[0]), 'xyz'.indexOf(o.grain[1]), 'xyz'.indexOf(o.grain[2])] : [0, 1, 2].sort((a, b) => dim[b] - dim[a]), off = (this.pieces = (this.pieces || 0) + 1) * .37 % 7, G3 = ['getX', 'getY', 'getZ'];
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < gp.count; i++) {
      _v.fromBufferAttribute(gp, i).applyMatrix4(_m); this.pos.push(_v.x, _v.y, _v.z);
      y0 = Math.min(y0, _v.y); y1 = Math.max(y1, _v.y);
      if (skin) { const w = skin(_v.x, _v.y, _v.z); for (let k = 0; k < 4; k++) { this.si.push(w[k]?.[0] ?? 0); this.sw.push(w[k]?.[1] ?? 0); } }
      else { this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); }
      _v.fromBufferAttribute(gn, i).applyMatrix3(_n).normalize(); this.nor.push(_v.x, _v.y, _v.z);
      this.dp.push(gp[G3[ord[0]]](i) * sc[ord[0]] + off, gp[G3[ord[1]]](i) * sc[ord[1]] + off * .7, gp[G3[ord[2]]](i) * sc[ord[2]] + off * .3);
      { const a = gn[G3[ord[0]]](i), b = gn[G3[ord[1]]](i), c = gn[G3[ord[2]]](i), q = 127 / (Math.hypot(a, b, c) || 1); this.dn.push(a * q, b * q, c * q, kind); }
      if (uv) this.uv.push(uv[0] + gu.getX(i) * uv[2], uv[1] + gu.getY(i) * uv[3]); else this.uv.push(.98, .02);
    }
    for (let i = 0; i < gp.count; i++) {
      const t = lo ? Math.min(1, (this.pos[(at + i) * 3 + 1] - y0) / (y1 - y0 || 1) * 1.25) : 1;
      const a = lo ? _c2 : _c; this.col.push(a.r + (_c.r - a.r) * t, a.g + (_c.g - a.g) * t, a.b + (_c.b - a.b) * t);
    }
    const flip = _m.determinant() < 0, id = geo.index;
    const N = id ? id.count : gp.count;
    for (let i = 0; i < N; i += 3) {
      const a = id ? id.getX(i) : i, b = id ? id.getX(i + 1) : i + 1, c = id ? id.getX(i + 2) : i + 2;
      flip ? this.idx.push(at + a, at + c, at + b) : this.idx.push(at + a, at + b, at + c);
    }
    return this;
  }
  geometry(skinned = false) {
    const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    f('position', this.pos, 3); f('normal', this.nor, 3); f('color', this.col, 3); f('uv', this.uv, 2); f('aD', this.dp, 3); g.setAttribute('aN', new THREE.Int8BufferAttribute(this.dn, 4, true));
    if (skinned) { g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4)); f('skinWeight', this.sw, 4); }
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere(); return g;
  }
  mesh(mat = toon, shadow = true) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
}

// Kept name from the first version: every modelled thing uses the shared detailed surface now.
export const toonMat = (opts = {}, wind = 0, byHeight = false, extra = {}) => surface(opts, { wind, byHeight, ...extra });
export const toon = toonMat();

export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; Object.assign(t, opts); return t;
}
export const rnd = (seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; })(20102015);
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export const backOut = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

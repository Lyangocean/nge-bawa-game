// Small real physics for small round things: gravity, bounce, sliding that turns into rolling, spin, curve and knocks.
import * as THREE from '../vendor/three.module.js';
const Q = new THREE.Quaternion(), AX = new THREE.Vector3();
export const body = (r, mass = 1, o = {}) => ({ x: 0, y: r, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, r, mass, q: new THREE.Quaternion(), air: false, ...o });
export const speed = b => Math.hypot(b.vx, b.vz);
export const still = b => { b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; };
// mu: grip while sliding, res: rolling resistance, e: bounce, mag: how much spin bends the flight, ground(x,z): height
export function move(b, dt, { g = 9.8, mu = .5, res = .16, e = .55, mag = 0, drag = 0, ground = null, onBounce = null } = {}) {
  b.vy -= g * dt; if (mag && b.air) { const ax = (b.wy * b.vz - b.wz * b.vy) * mag, az = (b.wx * b.vy - b.wy * b.vx) * mag; b.vx += ax * dt; b.vz += az * dt; } if (drag) { const k = Math.exp(-drag * dt); b.vx *= k; b.vy *= k; b.vz *= k; }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const h = (ground ? ground(b.x, b.z) : 0) + b.r;
  if (b.y <= h + .002) {
    if (b.vy < -.55) { const v = -b.vy; onBounce && onBounce(v); b.vy = v * e; b.air = true; grip(b, mu * v * (1 + e)); } else { b.vy = 0; b.air = false; } b.y = Math.max(b.y, h);
    if (!b.air) { grip(b, mu * g * dt); const s = speed(b); if (s > 0) { const n = Math.max(0, s - res * g * dt) / s; b.vx *= n; b.vz *= n; b.wx *= n; b.wz *= n; } b.wy *= Math.exp(-2 * dt); }
  } else b.air = true;
  const w = Math.hypot(b.wx, b.wy, b.wz); if (w > 1e-4) { Q.setFromAxisAngle(AX.set(b.wx / w, b.wy / w, b.wz / w), w * dt); b.q.premultiply(Q); }
}
function grip(b, max) { // friction at the contact point: slows the slide and winds up the roll
  const sx = b.vx + b.wz * b.r, sz = b.vz - b.wx * b.r, s = Math.hypot(sx, sz); if (s < 1e-5) return; const d = Math.min(max, s * 2 / 7), fx = -d * sx / s, fz = -d * sz / s; b.vx += fx; b.vz += fz; b.wx += -2.5 / b.r * fz; b.wz += 2.5 / b.r * fx;
}
export function knock(a, b, e = .92, mu = .12) { // two spheres; returns how hard they hit
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz), m = a.r + b.r; if (d >= m || d < 1e-5) return 0; const nx = dx / d, ny = dy / d, nz = dz / d, ov = m - d, wa = b.mass / (a.mass + b.mass), wb = 1 - wa; a.x -= nx * ov * wa; a.z -= nz * ov * wa; b.x += nx * ov * wb; b.z += nz * ov * wb;
  const rvx = a.vx - b.vx, rvy = a.vy - b.vy, rvz = a.vz - b.vz, rn = rvx * nx + rvy * ny + rvz * nz; if (rn <= 0) return 0; const J = (1 + e) * rn / (1 / a.mass + 1 / b.mass); a.vx -= J / a.mass * nx; a.vz -= J / a.mass * nz; a.vy -= J / a.mass * ny; b.vx += J / b.mass * nx; b.vz += J / b.mass * nz; b.vy += J / b.mass * ny;
  const tx = rvx - rn * nx, tz = rvz - rn * nz, t = Math.hypot(tx, tz); if (t > .01) { const f = Math.min(mu * J, t * .15 / (1 / a.mass + 1 / b.mass)); a.vx -= f / a.mass * tx / t; a.vz -= f / a.mass * tz / t; b.vx += f / b.mass * tx / t; b.vz += f / b.mass * tz / t; } return rn;
}
export function post(b, x, z, r, e = .6) { // a fixed round thing
  const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz), m = b.r + r; if (d >= m || d < 1e-5) return 0; const nx = dx / d, nz = dz / d; b.x = x + nx * m; b.z = z + nz * m; const v = b.vx * nx + b.vz * nz; if (v >= 0) return 0; b.vx -= (1 + e) * v * nx; b.vz -= (1 + e) * v * nz; return -v;
}
export const arc = (x0, y0, z0, x1, y1, z1, t, g = 9.8) => ({ vx: (x1 - x0) / t, vz: (z1 - z0) / t, vy: (y1 - y0 + .5 * g * t * t) / t }); // throw that lands at a point after t seconds

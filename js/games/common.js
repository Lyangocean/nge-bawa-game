// Shared bits for the running games.
import { clamp, damp } from '../geo.js';
export function run(k, dx, dz, v, dt, box) { // walk a kid in a direction; box = [x0, x1, z0, z1]
  const m = Math.min(1, Math.hypot(dx, dz)); k.goal = null; k.speed = damp(k.speed, m * v, 13, dt); if (m > .05) { k.dx = dx / Math.hypot(dx, dz); k.dz = dz / Math.hypot(dx, dz); k.yawT = Math.atan2(dx, dz); } const ox = k.pos.x, oz = k.pos.z; if (k.dx != null && k.speed > .03) { k.pos.x += k.dx * k.speed * dt; k.pos.z += k.dz * k.speed * dt; } if (box) { k.pos.x = clamp(k.pos.x, box[0], box[1]); k.pos.z = clamp(k.pos.z, box[2], box[3]); } k.vx = (k.pos.x - ox) / Math.max(dt, 1e-3); k.vz = (k.pos.z - oz) / Math.max(dt, 1e-3);
}
export function aim(input, yawDeg) { const a = yawDeg * Math.PI / 180; return [input.x * Math.cos(a) + input.y * Math.sin(a), -input.x * Math.sin(a) + input.y * Math.cos(a)]; }
export const hearts = (n, of) => '♥'.repeat(Math.max(0, n)) + '♡'.repeat(Math.max(0, of - n));
export const place = (k, x, z, fx, fz) => { k.goal = null; k.acts = []; k.mode = 'stand'; k.rollT = 0; k.speed = 0; k.pos.set(x, 0, z); if (fx != null) k.faceTo(fx, fz); };

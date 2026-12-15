// Dodgeball, "middle person" style: throwers at both ends, you in the middle. Run, or tap to catch for an extra heart.
import * as THREE from '../../vendor/three.module.js';
import { C } from '../palette.js';
import { Kit, ball, ring, clamp, lerp } from '../geo.js';
import { T } from '../text.js';
import { SPOT, chalkPlane } from '../world.js';
import { blobShadow } from '../character.js';
import { body, move, arc } from '../physics.js';
import { run, aim, hearts, place } from './common.js';
const [CX, CZ] = SPOT.dodge, W = 3.3, D = 1.95, BR = .17, BOX = [CX - W + .2, CX + W - .2, CZ - D + .2, CZ + D - .2];
// level: seconds, ball speed, balls, wind-up time, how well they lead you
const LV = [[18, 4.7, 1, .9, 0], [22, 5.5, 1, .75, .3], [25, 5.8, 2, .85, .35], [28, 6.3, 2, .7, .5], [30, 6.7, 3, .72, .6]];
export class Dodge {
  constructor(g) {
    this.g = g; this.id = 'dodge'; this.stick = true; chalkPlane(g.scene, 9.6, 5, CX, CZ, c => { c.strokeStyle = '#fff'; c.lineWidth = .08; c.strokeRect(4.8 - W, 2.5 - D, W * 2, D * 2); c.lineWidth = .05; c.strokeRect(4.8 - W + .03, 2.5 - D - .04, W * 2, D * 2); c.setLineDash([.2, .15]); c.beginPath(); c.moveTo(4.8, 2.5 - D); c.lineTo(4.8, 2.5 + D); c.stroke(); c.setLineDash([]); for (const s of [-1, 1]) { c.beginPath(); c.arc(4.8 + s * (W + .95), 2.5, .5, 0, 7); c.stroke(); } });
    this.balls = [C.red, C.teal, C.yellow].map((c, i) => { const k = new Kit(); k.add(ball(20, 14), c, { s: BR, m: 'cloth' }); for (const r of [[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0]]) k.add(ring(.07, 26, 6), '#fff3d4', { r, s: BR * 1.0, m: 'cloth' }); const m = k.mesh(), sh = blobShadow(.2); g.scene.add(m, sh); return Object.assign(body(BR, 1), { m, sh, st: 'off', i }); }); this.rest();
  }
  goal(l) { return [`Dodge for ${LV[l - 1][0]} seconds!`, `${LV[l - 1][0]} စက္ကန့် ရှောင်ရအောင်!`]; }
  rest() { this.balls.forEach((b, i) => { b.st = 'off'; b.x = CX + (i - 1) * .5; b.z = CZ - .3 * (i % 2); b.y = BR; b.vx = b.vy = b.vz = 0; this.pose(b); }); }
  pose(b) { b.m.position.set(b.x, b.y, b.z); b.m.quaternion.copy(b.q); b.sh.position.set(b.x, .025, b.z); b.sh.scale.setScalar(.2 / (1 + Math.max(0, b.y - BR) * .4)); }
  begin(o) {
    const { g } = this; this.duel = o.duel; this.L = this.duel ? [999, lerp(4.8, 6.0, g.skill), 2, lerp(.8, .6, g.skill), lerp(.2, .7, g.skill)] : LV[o.level - 1]; this.max = 3 + (g.perk('thanaka') && !this.duel ? 1 : 0); this.t = 0; this.phase = 'ready'; this.catches = this.hits = 0; place(g.hero, CX, CZ + .5, CX - 3, CZ); this.run = [{ k: g.hero, hp: this.max, inv: 0, c: 0, me: true }]; if (this.duel) { place(this.duel, CX, CZ - .8, CX + 3, CZ); this.run.push({ k: this.duel, hp: this.max, inv: 0, c: 0, ax: 0, az: 0 }); }
    const c = g.cast(2, [], this.duel); this.th = c.map((k, i) => { const s = i ? 1 : -1; place(k, CX + s * (W + .95), CZ, CX, CZ); return { k, s, t: 0, b: null }; }); g.gather([[CX - 1.5, CZ - D - 1.1], [CX + 1.5, CZ - D - 1.2], [CX, CZ - D - 1.4]], CX, CZ, [this.duel, ...c].filter(Boolean), true); this.balls.forEach((b, i) => { b.st = 'off'; b.m.visible = b.sh.visible = i < this.L[2]; }); this.give(this.balls[0], this.th[0]); this.join = 5; this.n = 1;
  }
  give(b, t) { b.st = 'held'; b.to = t; b.wait = .15; }
  hold(b, t) { const k = t.k; b.x = k.pos.x - t.s * .22; b.z = k.pos.z + .1; b.y = 1.0; b.vx = b.vy = b.vz = 0; }
  hurt(r, b) {
    const { g } = this, { snd, fx, ui, cam } = g, k = r.k; if (r.c > 0) { r.c = 0; this.catches += r.me ? 1 : 0; r.hp = Math.min(this.max, r.hp + 1); snd.catch(); snd.good(1); fx.sparkle(b.x, b.y, b.z, 22, '#ffd24a'); k.feel('joy', 1.5); r.inv = .5; if (r.me) { ui.shout(T.caught); cam.kick(.08); g.crowd(4); } const far = this.th[b.vx > 0 ? 1 : 0]; b.st = 'back'; b.to = far; Object.assign(b, arc(b.x, b.y, b.z, far.k.pos.x, 1, far.k.pos.z, .7), { air: true }); b.tt = .7; k.act('throw', .4); return; }
    r.hp--; r.inv = 1.3; r.me && this.hits++; b.st = 'dead'; b.dt = 0; b.vx *= -.25; b.vz = (Math.random() - .5) * 2; b.vy = 2.6; k.squash(-5); k.feel('oops', 1.2); snd.boing(); fx.dust(k.pos.x, k.pos.z, 8); fx.sparkle(b.x, b.y, b.z, 10, '#fff'); if (r.me) { cam.kick(.16); ui.shout(r.hp > 0 ? T.oops : T.close); g.later(.2, () => snd.giggle()); } else { ui.shout(T.point); g.hero.feel('joy', 1); } if (r.hp <= 0) { k.act('giggle', 1.4); }
  }
  update(dt) {
    const { g } = this, { input, ui, snd, fx, hero, cam } = g, pt = innerWidth < innerHeight; this.t += dt; cam.shot([CX + (hero.pos.x - CX) * (pt ? .55 : .2), .7, CZ - .2], Math.sin(this.t * .3) * 2, pt ? 34 : 27, pt ? 6.4 : 10, pt ? 7 : 5, 4); const [dx, dz] = aim(input, cam.yaw), me = this.run[0];
    if (this.phase === 'ready') { if (this.t > .9) { this.phase = 'play'; this.t = 0; snd.whistle(); ui.shout(T.goGo); } }
    if (this.phase === 'play') {
      for (const r of this.run) { r.inv -= dt; r.c -= dt; r.cd = (r.cd || 0) - dt; r.k.obj.visible = r.inv <= 0 || r.inv < .5 && r.c > 0 || Math.sin(this.t * 34) > -.35; } run(hero, dx, dz, g.perk('shoes') ? 4.5 : 3.9, dt, BOX); const live = this.balls.filter(b => b.st === 'air'), nb = live.sort((a, b) => Math.abs(a.x - hero.pos.x) - Math.abs(b.x - hero.pos.x))[0]; if (Math.hypot(dx, dz) < .1) hero.faceTo(nb ? nb.x : CX - 9, nb ? nb.z : hero.pos.z);
      if (input.down && me.cd <= 0) { me.c = .26; me.cd = .62; hero.act('catch', .34); snd.flick(); if (nb) hero.faceTo(nb.x, nb.z); } if (this.duel) this.ai(this.run[1], dt);
      if (this.n < this.L[2] && this.t > this.join) { this.give(this.balls[this.n], this.th[this.n % 2]); this.n++; this.join += 5; ui.shout(T.moreBalls, true); }
      for (const t of this.th) { const b = this.balls.find(b => b.st === 'held' && b.to === t), tz = this.run[0].k.pos.z; t.k.goal = null; const d = clamp(CZ + (tz - CZ) * .6 + Math.sin(this.t * 1.3 + t.s) * .5, CZ - D, CZ + D) - t.k.pos.z; t.k.pos.z += clamp(d, -1, 1) * 2.2 * dt; t.k.speed = Math.abs(d) > .1 ? 1 : 0; t.k.faceTo(CX, hero.pos.z); if (!b) continue; this.hold(b, t); b.wait += dt; const wu = this.L[3]; if (b.wait > wu * .45 && !b.wu) { b.wu = true; t.k.act('throw', .6); t.k.feel('focus', .5); } if (b.wait > wu) { b.wu = false; const pool = this.run.filter(r => r.hp > 0), r = pool[Math.floor(Math.random() * pool.length)], p = r.k.pos, v = this.L[1] * (1 + this.t * (this.duel ? .010 : .004)), d = Math.hypot(p.x - b.x, p.z - b.z), tm = d / v, lead = this.L[4] * (.6 + Math.random() * .6), tx = p.x + (r.k.vx || 0) * tm * lead, tz2 = p.z + (r.k.vz || 0) * tm * lead + (Math.random() - .5) * .5; b.y = 1.25; Object.assign(b, arc(b.x, b.y, b.z, tx, .75, tz2, tm), { air: true, wz: t.s * 14, wx: 3, wy: 0 }); b.st = 'air'; b.near = 9; b.slip = Math.random() < lerp(.52, .36, g.skill); b.from = t; snd.whoosh(.25); } }
    }
    for (const b of this.balls) {
      if (b.st === 'air' && this.phase === 'play') { move(b, dt, { e: .6, mu: .3, res: .04, onBounce: () => { snd.land(); fx.dust(b.x, b.z, 4); b.st = 'dead'; b.dt = 0; } }); if (Math.random() < dt * 30) fx.smoke.emit({ x: b.x, y: b.y, z: b.z, g: 0, s: .06, life: .25, grow: 1, c: '#ffffff' }); for (const r of this.run) { if (r.hp <= 0) continue; const d = Math.hypot(b.x - r.k.pos.x, b.z - r.k.pos.z), R = r.c > 0 ? .62 : .38; if (b.st === 'air' && d < R && b.y < 1.5 && b.y > r.k.hop && r.inv <= 0) this.hurt(r, b); else if (r.me) { if (d > b.near && b.near < .78 && !b.zip) { b.zip = true; fx.sparkle(hero.pos.x, 1.2, hero.pos.z, 9, '#9be8ff'); snd.whoosh(.12); this.zips = (this.zips || 0) + 1; if (this.zips % 3 === 0) ui.shout(T.wow); } b.near = Math.min(b.near, d); } } if (b.x < CX - W - 2.2 || b.x > CX + W + 2.2) { b.st = 'dead'; b.dt = 0; } }
      else if (b.st === 'dead') { b.dt += dt; b.zip = false; move(b, dt, { e: .55, mu: .5, res: .07 }); b.x = clamp(b.x, CX - W - 2.4, CX + W + 2.4); b.z = clamp(b.z, CZ - D - 1, CZ + D + 1.3); if (b.dt > .45) { const t = b.x > CX ? this.th[1] : this.th[0]; b.st = 'back'; b.to = t; b.tt = .55; Object.assign(b, arc(b.x, b.y, b.z, t.k.pos.x, 1, t.k.pos.z, .55), { air: true }); } }
      else if (b.st === 'back') { b.tt -= dt; move(b, dt); if (b.tt <= 0) { this.give(b, b.to); snd.catch(.4); } } else if (b.st === 'held' && this.phase !== 'play') this.hold(b, b.to); this.pose(b);
    }
    if (this.phase === 'play') { const out = this.run.find(r => r.hp <= 0); if (out || this.t >= this.L[0]) { this.phase = 'end'; this.won = !out || !out.me; this.t2 = this.t; this.t = 0; snd.whistle(); for (const r of this.run) r.k.obj.visible = true; if (this.won) hero.act('pump', .95); } }
    else if (this.phase === 'end' && this.t > 1.1) { this.phase = 'done'; g.finish(this.duel ? { id: this.id, me: Math.max(0, this.run[0].hp), them: Math.max(0, this.run[1].hp) } : { id: this.id, stars: !this.won ? 0 : this.hits === 0 || this.catches > 3 ? 3 : this.hits === 1 || this.catches > 1 ? 2 : 1, close: this.t2 > this.L[0] * .6 }); return; }
    if (this.duel) ui.duel(hearts(me.hp, 0) || '0', hearts(this.run[1].hp, 0) || '0'); ui.help(T.hDodge, 0, 0, this.duel ? null : `⏱ ${Math.max(0, Math.ceil(this.L[0] - (this.phase === 'play' ? this.t : this.phase === 'ready' ? 0 : 99)))}  ·  ${hearts(me.hp, this.max)}`); ui.action(T.catchIt, 'dodge', this.balls.some(b => b.st === 'air' && Math.hypot(b.x - hero.pos.x, b.z - hero.pos.z) < 1.7));
  }
  ai(r, dt) { // the rival reads the throw a moment late
    const sk = this.g.skill, p = r.k.pos, b = this.balls.filter(b => b.st === 'air' && (p.x - b.x) * b.vx > 0).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))[0]; let ax = 0, az = 0; if (b) { const t = (p.x - b.x) / b.vx, z = b.z + b.vz * t, off = p.z - z; if (Math.abs(p.x - b.x) < (b.slip ? 1.1 : lerp(3.0, 5.0, sk)) && Math.abs(off) < .85) { az = (off >= 0 ? 1 : -1); if (p.z > CZ + D - .5) az = -1; if (p.z < CZ - D + .5) az = 1; if (t < .16 && r.cd <= 0 && Math.random() < sk * .12) { r.c = .26; r.cd = .9; r.k.act('catch', .34); } } } else { ax = Math.sin(this.t * .9) * .5 + (CX - p.x) * .2; az = Math.cos(this.t * 1.1) * .4 + (CZ - .3 - p.z) * .3; } r.ax = lerp(r.ax, ax, 1 - Math.exp(-lerp(6, 14, sk) * dt)); r.az = lerp(r.az, az, 1 - Math.exp(-lerp(6, 14, sk) * dt)); run(r.k, r.ax, r.az, lerp(3.0, 4.0, sk), dt, BOX);
  }
  idle(dt) { for (const b of this.balls) if (b.m.visible) { move(b, dt, { e: .5, res: .07 }); this.pose(b); } }
  end() { for (const r of this.run || []) r.k.obj.visible = true; this.balls.forEach(b => { b.m.visible = b.sh.visible = true; }); this.rest(); this.g.hero.pos.set(CX, 0, CZ + D + .7); }
}

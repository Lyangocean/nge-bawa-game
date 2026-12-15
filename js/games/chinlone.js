// Chinlone: a circle of friends keeps the rattan ball in the air. Run under it, tap when the rings meet.
import * as THREE from '../../vendor/three.module.js';
import { C } from '../palette.js';
import { clamp, lerp, canvasTex } from '../geo.js';
import { T } from '../text.js';
import { SPOT, chalkPlane } from '../world.js';
import { chinloneGeo } from '../stickers.js';
import { Kit } from '../geo.js';
import { blobShadow } from '../character.js';
import { body, move, arc } from '../physics.js';
import { run, aim, hearts, place } from './common.js';
const [CX, CZ] = SPOT.chinlone, R = 2.75, H = .52, BR = .19;
// level: kicks to reach, flight time, half window, how far it lands from you, drops allowed
const LV = [[6, 1.65, .19, .5, 3], [9, 1.5, .16, .9, 3], [12, 1.36, .135, 1.25, 3], [15, 1.22, .115, 1.6, 3], [18, 1.1, .10, 1.9, 2]];
export class Chinlone {
  constructor(g) {
    this.g = g; this.id = 'chinlone'; this.stick = true; chalkPlane(g.scene, 6.4, 6.4, CX, CZ, c => { c.strokeStyle = '#fff'; c.lineWidth = .07; c.beginPath(); c.arc(3.2, 3.2, R, 0, 7); c.stroke(); c.beginPath(); c.arc(3.23, 3.18, R + .05, 1, 5.5); c.stroke(); c.lineWidth = .05; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(3.2, 3.2, .75, .22, i * Math.PI / 6, 0, 7); c.stroke(); } });
    this.ball = chinloneGeo(new Kit(), BR).mesh(); this.ball.castShadow = true; this.sh = blobShadow(.22); this.b = body(BR, 1); g.scene.add(this.ball, this.sh);
    const t = canvasTex(128, 128, c => { c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.arc(64, 64, 52, 0, 7); c.stroke(); c.lineWidth = 5; c.setLineDash([14, 12]); c.beginPath(); c.arc(64, 64, 34, 0, 7); c.stroke(); }); this.mark = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); this.mark.visible = false; g.scene.add(this.mark); this.rest();
  }
  rest() { const b = this.b; b.x = CX; b.z = CZ; b.y = BR; this.draw(0); }
  goal(l) { return [`Kick it ${LV[l - 1][0]} times!`, `${LV[l - 1][0]} ချက် ခတ်ရအောင်!`]; }
  begin(o) {
    const { g } = this, { hero } = g; this.duel = o.duel; this.L = this.duel ? [99, lerp(1.45, 1.12, g.skill), lerp(.15, .115, g.skill), 1.0, 9] : LV[o.level - 1]; this.max = this.L[4] + (g.perk('thanaka') ? 1 : 0); this.win = this.L[2] * (g.perk('ball') ? 1.3 : 1); this.ok = false; this.kicks = this.drops = this.combo = this.rally = this.me = this.them = 0; this.t = 0; place(hero, CX, CZ + 1.5, CX, CZ);
    if (this.duel) { this.ring = [this.duel]; place(this.duel, CX, CZ - 1.7, CX, CZ); g.gather([[CX - 3.6, CZ - .6], [CX + 3.6, CZ - .6], [CX + 2.4, CZ - 3.1]], CX, CZ, this.duel); } else { this.ring = g.cast(4); this.ring.forEach((k, i) => { const a = Math.PI + (i - 1.5) * .78; place(k, CX + Math.sin(a) * 2.35, CZ + Math.cos(a) * 2.35, CX, CZ); k.hx = k.pos.x; k.hz = k.pos.z; }); }
    this.serve();
  }
  serve() { const k = this.ring[this.kicks % this.ring.length]; this.b.vx = this.b.vz = 0; this.phase = 'serve'; this.t = 0; this.from = k; this.rally = 0; }
  send(x, y, z, tx, tz, T, who) { const b = this.b; Object.assign(b, { x, y, z }, arc(x, y, z, tx, H, tz, T)); this.p0 = [x, y, z]; this.v0 = [b.vx, b.vy, b.vz]; this.T = T; this.ft = 0; this.to = who; this.land = [tx, tz]; this.tapped = false; this.phase = 'fly'; b.w = [b.vz * 2.2, 0, -b.vx * 2.2]; }
  toHero() { const p = this.g.hero.pos, a = Math.random() * 6.283, r = this.L[3] * (.35 + Math.random() * .65); let x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; const d = Math.hypot(x - CX, z - CZ - .7), m = 1.6; if (d > m) { x = CX + (x - CX) * m / d; z = CZ + .7 + (z - CZ - .7) * m / d; } const b = this.b, quick = Math.max(.72, 1 - this.rally * .012) ; this.send(b.x, b.y, b.z, x, z, this.L[1] * quick, 'hero'); }
  kicked(k, hard) { const { snd, fx } = this.g, b = this.b; k.act('kick', .42); snd.kick(hard ? 1 : .7); fx.sparkle(b.x, b.y, b.z, hard ? 18 : 6, hard ? '#ffd24a' : '#fff6d0'); fx.dust(k.pos.x, k.pos.z, 3); }
  update(dt) {
    const { g } = this, { input, ui, snd, fx, hero, cam } = g, b = this.b, pt = innerWidth < innerHeight; this.t += dt; cam.shot([CX + (hero.pos.x - CX) * .25, 1.35, CZ - .1], Math.sin(this.t * .25) * 4, 21, pt ? 5 : 7.6, pt ? 6.4 : 5.4, 4); const [dx, dz] = aim(input, cam.yaw);
    if (this.phase !== 'done') { run(hero, dx, dz, g.perk('shoes') ? 4.4 : 3.9, dt, [CX - 2.5, CX + 2.5, CZ - (this.duel ? .3 : 1.2), CZ + 2.5]); if (Math.hypot(dx, dz) < .1) hero.faceTo(b.x, b.z - .01); } [hero, ...this.ring].forEach(k => { if (k !== hero && !k.goal) k.faceTo(b.x, b.z); });
    if (this.phase === 'serve') { const k = this.from, s = Math.sin(k.yawT), c = Math.cos(k.yawT); b.x = k.pos.x + s * .34; b.z = k.pos.z + c * .34; b.y = .95 + Math.sin(this.t * 5) * .04; k.act('toss', .2); if (this.t > 1.0) { snd.jump(); k.act('kick', .4); snd.kick(.7); b.y = H; this.toHero(); } }
    else if (this.phase === 'fly') {
      this.ft += dt; const t = this.ft; b.x = this.p0[0] + this.v0[0] * t; b.z = this.p0[2] + this.v0[2] * t; b.y = this.p0[1] + this.v0[1] * t - 4.9 * t * t; this.ball.rotation.x += b.w[0] * dt; this.ball.rotation.z += b.w[2] * dt; const left = this.T - t;
      if (this.to === 'hero') {
        const d = Math.hypot(hero.pos.x - this.land[0], hero.pos.z - this.land[1]), near = d < .85, hit = Math.abs(left) < this.win && near; if (!this.tapped) ui.rings(new THREE.Vector3(this.land[0], H + .1, this.land[1]), clamp(1 + left * 2.2, .4, 3.2), hit); if (t > this.T * .45) hero.feel('wow', .2);
        if (input.down && !this.tapped && t > .25) { this.tapped = true; ui.rings(null); if (hit) { const fine = Math.abs(left) < this.win * .42; this.kicks++; this.rally++; this.combo = fine ? this.combo + 1 : 0; this.kicked(hero, fine); hero.feel('joy', 1); snd.note(Math.min(10, this.kicks % 11)); if (fine) { ui.shout(this.combo > 2 ? T.onFire : T.perfect); cam.kick(.08); if (this.combo > 1) { hero.jump(4.2, Math.PI * 2); fx.confetti(b.x, 1.2, b.z, 18, .6); } g.crowd(2); } else if (this.kicks % 4 === 0) ui.shout(T.nice);
          if (!this.duel && this.kicks >= this.L[0]) { this.phase = 'end'; this.t = 0; this.send2 = true; b.vy = 7.5; b.vx = b.vz = 0; b.y = H; this.ok = true; snd.good(3); return; }
          const k = this.ring[this.duel ? 0 : Math.floor(Math.random() * this.ring.length)], ox = this.duel ? (Math.random() - .5) * 1.8 : 0; this.next = k; if (this.duel) this.foeMiss = Math.random() < lerp(.24, .05, g.skill) + this.rally * .012 + (fine ? .14 : 0); const tx = k.pos.x + ox + Math.sin(k.yawT) * .35, tz = k.pos.z + Math.cos(k.yawT) * .35; this.send(b.x, Math.max(.35, b.y), b.z, tx, tz, this.L[1] * (fine ? .92 : .84), 'friend'); this.kx = k.pos.x + ox; return; } hero.act('kick', .42); hero.feel('oops', 1); }
        if (left < -this.win) this.drop('hero');
      } else { const k = this.next; if (this.duel && !this.foeMiss) k.goTo(clamp(this.kx, CX - 2.3, CX + 2.3), CZ - 1.7, null, 4); if (left <= 0) { if (this.duel && this.foeMiss) { this.drop('friend'); return; } b.y = H; this.kicked(k); k.feel('joy', .8); this.toHero(); } }
    } else if (this.phase === 'drop' || this.phase === 'end') {
      if (this.phase === 'end') hero.act('pump', .95); move(b, dt, { e: .62, mu: .5, res: .05, onBounce: v => { snd.thud(); v > 2 && fx.dust(b.x, b.z, 5); } }); this.ball.rotation.x += b.vz * dt / BR; this.ball.rotation.z -= b.vx * dt / BR;
      if (this.t > (this.phase === 'end' ? 1.1 : 1.15)) { if (this.ok || this.drops >= this.max || this.me >= 3 || this.them >= 3) { this.phase = 'done'; g.finish(this.duel ? { id: this.id, me: this.me, them: this.them } : { id: this.id, stars: !this.ok ? 0 : this.drops === 0 ? 3 : this.drops === 1 ? 2 : 1, close: this.kicks > this.L[0] * .6 }); return; } this.serve(); }
    }
    this.draw(dt); this.mark.visible = this.phase === 'fly' && this.to === 'hero' && !this.tapped; if (this.mark.visible) { this.mark.position.set(this.land[0], .03, this.land[1]); this.mark.rotation.y += dt * 1.5; const n = Math.hypot(hero.pos.x - this.land[0], hero.pos.z - this.land[1]) < .85; this.mark.material.color.set(n ? '#7dffa0' : '#ffe27a'); this.mark.scale.setScalar(1 + Math.sin(this.t * 9) * .05); }
    if (this.duel) ui.duel(this.me, this.them); ui.help(T.hChin, 0, 0, this.duel ? `×${this.rally}` : `${this.kicks}/${this.L[0]}  ·  ${hearts(this.max - this.drops, this.max)}`); ui.action(T.kick, 'chinlone', this.mark.visible);
  }
  drop(who) { const { g } = this, b = this.b; g.ui.rings(null); this.phase = 'drop'; this.t = 0; this.combo = 0; b.vx = this.v0[0] * .6; b.vz = this.v0[2] * .6; b.vy = this.v0[1] - 9.8 * this.ft; if (who === 'hero') { this.drops++; this.them++; g.hero.feel('oops', 1.4); g.snd.oops(); g.ui.shout(this.duel || this.drops < this.max ? T.oops : T.close); this.ring.forEach(k => { k.act('giggle', .9); k.feel('joy', 1); }); } else { this.me++; this.next.feel('oops', 1.5); g.hero.act('pump', .95); g.hero.feel('joy', 1.4); g.snd.good(2); g.ui.shout(T.point); g.crowd(3); } }
  draw() { const b = this.b; this.ball.position.set(b.x, b.y, b.z); this.sh.position.set(b.x, .025, b.z); this.sh.scale.setScalar(.24 / (1 + Math.max(0, b.y) * .35)); }
  idle(dt) { move(this.b, dt, { e: .6, res: .05 }); this.draw(); }
  end() { this.mark.visible = false; this.g.ui.rings(null); this.rest(); this.g.hero.pos.set(CX, 0, CZ + 2.2); }
}

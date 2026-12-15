// Small things to try next: three missions at a time, a gift for each new day you play, and golden bottle caps hidden in the yard.
import { mm } from './text.js';
// what: [goal numbers], English, Burmese, icon. The number grows each time the same kind comes back.
const KINDS = {
  coin: [[40, 80, 150, 250], n => `Pick up ${n} coins on the run`, n => `ပြေးရင်း ဒင်္ဂါး ${n} ပြား ကောက်`, 'kyat'],
  far: [[500, 1200, 2500, 4000], n => `Score ${n} in one run`, n => `တစ်ခါပြေး အမှတ် ${n} ရအောင်`, 'p_shoes', 1],
  leap: [[5, 12, 20, 30], n => `Jump over ${n} things`, n => `အရာဝတ္ထု ${n} ခု ခုန်ကျော်`, 'jump'],
  kite: [[1, 2, 3, 4], n => `Fly with the kite ${n}×`, n => `စွန်နဲ့ ${n} ခါ ပျံ`, 'run'],
  star: [[3, 5, 7, 9], n => `Win ${n} stars in the yard`, n => `ကွင်းထဲမှာ ကြယ် ${n} ပွင့် ရအောင်`, 'day'],
  three: [[1, 2, 3, 4], n => `Get 3 stars at once ${n}×`, n => `ကြယ် ၃ ပွင့် အပြည့် ${n} ခါ`, 'top'],
  match: [[1, 1, 2, 2], n => `Beat a classmate ${n}×`, n => `သူငယ်ချင်းကို ${n} ခါ နိုင်အောင်`, 'board'],
  secret: [[1, 2, 2, 2], n => `Find ${n} yard secret${n > 1 ? 's' : ''}`, n => `ကွင်းထဲက လျှို့ဝှက်ချက် ${n} ခု ရှာ`, 's_lost'],
  seek: [[3, 6, 9, 12], n => `Find ${n} hiding friends`, n => `ပုန်းနေတဲ့ သူငယ်ချင်း ${n} ယောက် ရှာ`, 's_hide'],
  help: [[1, 2, 2, 4], n => `Bring back ${n} lost thing${n > 1 ? 's' : ''}`, n => `ပျောက်တဲ့ပစ္စည်း ${n} ခု ပြန်ရှာပေး`, 's_lost'],
  cap: [[3, 5, 6, 6], n => `Find ${n} golden caps`, n => `ရွှေပုလင်းဖုံး ${n} ခု ရှာ`, 'k_phyo'],
  five: [[2, 4, 6, 6], n => `High five ${n} friends`, n => `သူငယ်ချင်း ${n} ယောက်နဲ့ လက်ဝါးရိုက်`, 'friends'],
  splash: [[3, 5, 8, 10], n => `Jump in the puddle ${n}×`, n => `ရေအိုင်ထဲ ${n} ခါ ခုန်`, 'frog'],
  snack: [[1, 2, 2, 3], n => `Buy ${n} snacks`, n => `မုန့် ${n} ခု ဝယ်`, 'icepop'],
};
const ORDER = ['secret', 'five', 'star', 'help', 'coin', 'cap', 'seek', 'far', 'splash', 'secret', 'leap', 'snack', 'three', 'kite', 'match'];
export const GIFTS = [30, 40, 50, 60, 80, 100, 200], CAPS = 6;
export class Missions {
  constructor(S, save, onDone) { this.S = S; this.save = save; this.onDone = onDone; const s = S(); s.mis ||= { done: 0, at: {}, cur: [] }; this.fill(); }
  get m() { return this.S().mis; }
  fill() { const m = this.m; m.cur = m.cur.filter(c => KINDS[c.k]); let i = m.i || 0; while (m.cur.length < 3) { const k = ORDER[i++ % ORDER.length]; if (m.cur.some(c => c.k === k) || (k === 'match' && !this.ready)) continue; const lv = Math.min(3, m.at[k] || 0); if (k === 'secret' && this.left2() < KINDS[k][0][lv]) continue; m.cur.push({ k, n: KINDS[k][0][lv], v: 0 }); } m.i = i % ORDER.length; }
  left2() { return 20 - Object.keys(this.S().sec || {}).length; } // secrets still to find
  get ready() { return (this.S().rank || 0) < 6 && this.stars?.() >= 3; }
  track(k, v = 1) { let hit = false; for (const c of this.m.cur) { if (c.k !== k || c.v >= c.n) continue; c.v = KINDS[k][4] ? Math.max(c.v, Math.min(c.n, v)) : Math.min(c.n, c.v + v); hit = true; if (c.v >= c.n) { this.m.done++; this.m.at[k] = (this.m.at[k] || 0) + 1; this.onDone(this.view(c)); } } return hit; }
  renew() { this.m.cur = this.m.cur.filter(c => c.v < c.n); this.fill(); this.save(); } // finished ones make room for new ones
  view(c) { const K = KINDS[c.k]; return { t: [K[1](c.n), K[2](mm(c.n))], icon: K[3], v: c.v, n: c.n, pay: 40 + 20 * Math.min(3, Math.max(0, (this.m.at[c.k] || 0) - (c.v >= c.n ? 1 : 0))) }; }
  list() { return this.m.cur.map(c => this.view(c)); }
  onRun(score) { const c = this.m.cur.find(c => c.v < c.n && ['coin', 'far', 'leap', 'kite'].includes(c.k)); return c && { icon: KINDS[c.k][3], v: c.k === 'far' ? Math.min(c.n, score) : c.v, n: c.n }; } // the one to show while running
  get mult() { return 1 + Math.min(9, Math.floor(this.m.done / 3)); } // every three missions, the run counts for more
  get left() { return 3 - this.m.done % 3; }
}

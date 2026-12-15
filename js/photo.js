// Photo mode: time stops for the hero, the camera goes all the way round, pick a pose and the light,
// and the picture is kept in the album (My photos in the sticker book), ready to save to the device.
import { T } from './text.js';
const two = ([e, m]) => `<b>${e}</b><span lang="my">${m}</span>`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const POSES = [[null, 'smile'], ['pose', 'grin'], ['wave', 'joy'], ['shy', 'smile'], ['pump', 'joy'], ['giggle', 'grin']];
const LIGHT = [[.25, T.morning], [1, T.noon], [1.8, T.afternoon], [2.65, T.sunset]];
const NEAR = 1.6, FAR = 15, MAX = 60, W = 1600;
const ICON = {
  x: '<svg viewBox="0 0 24 24"><path class="q" d="M6 6l12 12M18 6 6 18"/></svg>',
  pose: '<svg viewBox="0 0 24 24"><circle cx="12" cy="4.6" r="2.4"/><path class="s" d="M12 8v7m0 0-3.5 6M12 15l3.5 6M5 7.5 12 10l6-6.5"/></svg>',
  light: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.4"/><path class="s" d="M12 2.5v2.4m0 14.2v2.4M2.5 12h2.4m14.2 0h2.4M5.3 5.3l1.7 1.7m10 10 1.7 1.7m0-13.4L17 7M7 17l-1.7 1.7"/></svg>',
  name: '<svg viewBox="0 0 24 24"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h13A2.5 2.5 0 0 1 21 7.5v6a2.5 2.5 0 0 1-2.5 2.5H14l-2 3-2-3H5.5A2.5 2.5 0 0 1 3 13.5z"/></svg>',
  album: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path class="s w" d="m5.5 16 4.5-5 3.5 3.5 2-2 3 3.5"/><circle class="w" cx="15.5" cy="9" r="1.6"/></svg>',
};

// ---------- the album: pictures live in the browser's database (IndexedDB), newest first ----------
let mem = null; // when the database is not allowed (some private windows): keep them for this visit only
const open = () => new Promise((ok, no) => { const r = indexedDB.open('ngebawa-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 't' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('p', mode), r = f(t.objectStore('p')); t.oncomplete = () => { ok(r?.result); d.close(); }; t.onerror = t.onabort = () => no(t.error); }); };
export const Snaps = {
  async all() { if (mem) return [...mem]; try { return ((await tx('readonly', s => s.getAll())) || []).sort((a, b) => b.t - a.t); } catch { mem = []; return []; } },
  async add(p) { if (mem) { mem.unshift(p); mem.length = Math.min(mem.length, MAX); return; } try { await tx('readwrite', s => s.put(p)); const all = await this.all(); for (const q of all.slice(MAX)) await this.del(q.t); } catch { mem = [p]; } },
  async del(t) { if (mem) { mem = mem.filter(p => p.t !== t); return; } try { await tx('readwrite', s => s.delete(t)); } catch { /* already gone */ } },
};
const when = p => new Date(p.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
// Phones: the share sheet (Save Image, send to a friend). Computers: a normal download.
export async function keep(p) {
  const f = new File([p.blob], `nge-bawa-day${p.day}-${p.t}.jpg`, { type: 'image/jpeg' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: 'Nge Bawa · ငယ်ဘဝ' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'), u = URL.createObjectURL(p.blob); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}

// My photos page of the sticker book: el gets the pictures, count the number on the tab
export async function fillAlbum(el, count, ui, snd) {
  const urls = []; const draw = async () => {
    urls.splice(0).forEach(u => URL.revokeObjectURL(u)); const all = await Snaps.all(); if (count) count.textContent = all.length;
    if (!all.length) { el.innerHTML = `<p class="none">${ICON.album}${two(T.noPhotos)}</p>`; return; }
    el.innerHTML = all.map((p, i) => { const u = URL.createObjectURL(p.blob); urls.push(u); return `<button style="--r:${[-2.5, 1.8, -1.2, 2.4, -1.8, 1.2][i % 6]}deg"><img alt="" loading="lazy" src="${u}"><em>${T.day[0]} ${p.day}</em></button>`; }).join('');
    el.querySelectorAll('button').forEach((b, i) => b.onclick = () => { snd.page(); view(all[i], urls[i]); });
  };
  const view = (p, u) => { // one picture, big, with Save and Delete
    const card = el.closest('.card'), v = document.createElement('div'); v.className = 'viewer'; let sure = false;
    v.innerHTML = `<div class="polaroid"><img alt="" src="${u}"><div class="cap"><b>${T.day[0]} ${p.day}</b><span>${p.name ? p.name + ' · ' : ''}${when(p)}</span></div></div><div class="row"><button class="btn alt" data-k="back">${two(T.backYard)}</button><button class="btn alt" data-k="del">${two(T.del)}</button><button class="btn" data-k="save" data-main>${two(T.save)}</button></div>`;
    const close = () => { v.remove(); ui.onKeyClose = prevKey; ui.sel = null; }, prevKey = ui.onKeyClose; ui.onKeyClose = close; card.append(v); ui.sel = v.querySelector('[data-main]');
    v.querySelector('[data-k=back]').onclick = () => { snd.tap(); close(); };
    v.querySelector('[data-k=save]').onclick = () => { snd.tap(); keep(p); };
    v.querySelector('[data-k=del]').onclick = e => { const b = e.currentTarget; if (!sure) { sure = true; snd.hey(); b.innerHTML = two(T.sure); b.classList.add('warn'); return; } snd.scratch(); close(); Snaps.del(p.t).then(draw); };
  };
  await draw();
}

// ---------- photo mode ----------
// g: { cam, camera, hero, input, ui, snd, world, canvas, draw, days(), name(), exit(), album(back) }
export class PhotoMode {
  constructor(g) { this.g = g; this.on = false; this.showName = true; this.poseI = 0; this.lightI = -1; }
  open() {
    const { g } = this, { cam, hero, ui } = g; this.on = true; this.yaw = cam.yaw; this.pitch = 12; this.dist = 4.6; this.day0 = g.world.dayT; this.back0 = ui.onBack; ui.onBack = () => this.close();
    hero.goal = null; hero.speed = 0; hero.acts = []; this.setPose(this.poseI, true); this.build(); g.snd.shutter(); this.thumb();
  }
  close() {
    const { g } = this, { hero, ui } = g; if (!this.on) return; this.on = false; this.el?.remove(); this.el = null; ui.onBack = this.back0; hero.acts = []; hero.look = null; hero.feel('smile', 1); g.world.setDay(this.day0); g.snd.tap(); g.exit();
  }
  build() {
    const { g } = this, e = document.createElement('div'); e.id = 'pm'; this.el = e;
    e.innerHTML = `<div class="vf"><i></i><i></i><i></i><i></i></div>
      <button class="round" id="pmX" aria-label="Back">${ICON.x}</button>
      <div class="hint paper">${two(g.input.touch ? T.pmTouch : T.pmMouse)}</div>
      <div class="zoom paper"><svg viewBox="0 0 24 24"><path class="s" d="M12 6v12M6 12h12"/></svg><input type="range" min="0" max="100" aria-label="Zoom"><svg viewBox="0 0 24 24"><path class="s" d="M6 12h12"/></svg></div>
      <div class="pmbar"><button class="pb paper" data-k="pose">${ICON.pose}${two(T.pose)}</button><button class="pb paper" data-k="light">${ICON.light}<span class="lt">${two(this.lightI < 0 ? T.light : LIGHT[this.lightI][1])}</span></button>
      <button id="shot" aria-label="Take a photo"><i></i></button>
      <button class="pb paper ${this.showName ? 'on' : ''}" data-k="name">${ICON.name}${two(T.name)}</button><button class="pb paper alb" data-k="album" aria-label="${T.myPhotos[0]}">${ICON.album}<img alt="" hidden></button></div>`;
    document.body.append(e); const z = e.querySelector('input'); z.value = this.zoomV(); z.oninput = () => { this.dist = FAR * (NEAR / FAR) ** (z.value / 100); };
    e.querySelector('#pmX').onclick = () => this.close(); e.querySelector('#shot').onclick = () => this.shoot();
    e.querySelectorAll('.pb').forEach(b => b.onclick = () => this[b.dataset.k]());
    setTimeout(() => e.querySelector('.hint')?.classList.add('off'), 5200);
  }
  zoomV() { return Math.round(Math.log(this.dist / FAR) / Math.log(NEAR / FAR) * 100); }
  setPose(i, quiet) { const { hero } = this.g, [act, mood] = POSES[i]; this.poseI = i; hero.acts = []; if (act) hero.act(act, 999); hero.feel(mood, 999); if (!quiet) { hero.jump(1.4); this.g.snd.pop(i * 2); } }
  pose() { this.setPose((this.poseI + 1) % POSES.length); }
  light() { this.lightI = (this.lightI + 1) % LIGHT.length; this.g.world.setDay(LIGHT[this.lightI][0]); this.g.snd.tap(); this.el.querySelector('.lt').innerHTML = two(LIGHT[this.lightI][1]); }
  name() { this.showName = !this.showName; this.g.snd.tap(); this.el.querySelector('[data-k=name]').classList.toggle('on', this.showName); }
  album() { const { g } = this; g.snd.page(); this.el.hidden = true; g.album(() => { if (this.el) { this.el.hidden = false; this.thumb(); } }); }
  async thumb() { const p = (await Snaps.all())[0], img = this.el?.querySelector('.alb img'); if (!img) return; if (this.thumbU) URL.revokeObjectURL(this.thumbU); img.hidden = !p; if (p) img.src = this.thumbU = URL.createObjectURL(p.blob); }
  update(dt) {
    const { g } = this, { input, cam, camera, hero } = g;
    this.yaw -= input.lx * .3 + (input.x + input.turn) * 95 * dt; this.pitch += input.ly * .22 + input.y * 60 * dt; this.dist = clamp(this.dist * input.zoom, NEAR, FAR);
    if (input.zoom !== 1) { const z = this.el?.querySelector('input'); if (z) z.value = this.zoomV(); }
    const f = (this.dist - NEAR) / (FAR - NEAR), y = lerp(1.12, .8, Math.sqrt(f)) * (hero.o.size || 1); this.pitch = clamp(this.pitch, Math.asin(clamp((.28 - y) / this.dist, -1, 1)) * 180 / Math.PI, 80);
    const t = Math.tan(camera.fov * Math.PI / 360); cam.shot([hero.pos.x, y, hero.pos.z], this.yaw, this.pitch, 0, 2 * t * this.dist, input.looking ? 12 : 6);
    hero.look = camera.position; hero.speed = 0; if (input.down) this.shoot();
  }
  shoot() { // what is inside the frame, as a 16:9 picture
    const { g } = this, { canvas, ui, snd, hero } = g; if (this.busy) return; this.busy = true; g.draw();
    const iw = innerWidth, ih = innerHeight, fw = Math.min(iw, ih * 16 / 9), fh = fw * 9 / 16, s = canvas.width / iw, w = Math.round(Math.min(W, fw * s)), h = Math.round(w * 9 / 16);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(canvas, (iw - fw) / 2 * s, (ih - fh) / 2 * s, fw * s, fh * s, 0, 0, w, h);
    const nm = g.name(); if (this.showName && nm) { const k = w / fw, [px, py, behind] = ui.project(hero.headTop()), X = (px - (iw - fw) / 2) * k, Y = (py - (ih - fh) / 2) * k - 6 * k; if (!behind) { x.font = `900 ${Math.round(19 * k)}px NgeBawa`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 6 * k; x.strokeStyle = '#f0564a'; x.fillStyle = '#fff'; x.strokeText(nm, X, Y); x.fillText(nm, X, Y); } }
    snd.shutter(); ui.flash();
    c.toBlob(async blob => { this.busy = false; if (!blob) return; const p = { t: Date.now(), day: g.days(), name: nm, blob }; await Snaps.add(p); if (!this.el) return; this.fly(c.toDataURL('image/jpeg', .5)); this.thumb(); }, 'image/jpeg', .9);
  }
  fly(url) { // the picture shrinks into the album button, so you see where it went
    const a = this.el.querySelector('.alb').getBoundingClientRect(), iw = innerWidth, ih = innerHeight, fw = Math.min(iw, ih * 16 / 9), fh = fw * 9 / 16, im = document.createElement('img'); im.className = 'flyPic'; im.src = url;
    Object.assign(im.style, { left: (iw - fw) / 2 + 'px', top: (ih - fh) / 2 + 'px', width: fw + 'px', height: fh + 'px' }); this.el.append(im);
    requestAnimationFrame(() => requestAnimationFrame(() => { Object.assign(im.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', transform: 'rotate(-6deg)', opacity: .2 }); }));
    setTimeout(() => im.remove(), 800); const s = document.createElement('div'); s.className = 'saved paper'; s.innerHTML = two(T.saved); this.el.append(s); setTimeout(() => s.remove(), 1900);
  }
}

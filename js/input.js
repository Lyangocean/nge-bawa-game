// One scheme: a direction and one action. Keyboard, touch stick + big button, or pointer drag on the scene.
export const input = {
  x: 0, y: 0, held: false, down: false, up: false, drag: null, dragEnd: null, touch: false, enabled: true, tapAnywhere: false, dragMode: false, steer: 0,
  // looking around: look 0 off, 1 mouse anywhere / touch on the right side, 2 anywhere (photo mode). lx, ly: drag this frame (px), turn: Q/E, zoom: pinch or wheel (x per frame)
  look: 0, lx: 0, ly: 0, turn: 0, zoom: 1, looking: false,
};
const keys = new Set(), MOVE = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
let stick = null, stickV = [0, 0], src = new Set(), pinchD = 0;
let lastTap = { t: 0, p: [0, 0] };
const turnKeys = new Set(), lookPts = new Map(), spread = () => { const [a, b] = [...lookPts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
const press = who => { if (!src.size) input.down = true; src.add(who); input.held = true; };
const release = who => { if (src.delete(who) && !src.size) { input.held = false; input.up = true; } };
export const virtualPress = press, virtualRelease = release;

export function initInput(canvas, ui, onFirst) {
  const $ = id => document.getElementById(id), btn = $('act'), base = $('stick'), nub = $('nub');
  const overlay = () => ui.modal;
  addEventListener('keydown', e => {
    onFirst(); if (e.target.tagName === 'INPUT') { if (e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); e.target.blur(); } return; } // typing a name
    if (overlay()) { ui.key(e); return; }
    if (e.code === 'Escape') ui.onBack && ui.onBack();
    if (MOVE[e.code]) { keys.add(e.code); e.preventDefault(); }
    if (e.code === 'KeyQ' || e.code === 'KeyE') turnKeys.add(e.code);
    if (e.code === 'KeyC' && !e.repeat) ui.onCamera?.();
    if (e.code === 'KeyR' && !e.repeat) ui.onRecentre?.();
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) press('key');
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyM' && !e.repeat) ui.onMute();
  });
  addEventListener('keyup', e => { keys.delete(e.code); turnKeys.delete(e.code); if (e.code === 'Space' || e.code === 'Enter') release('key'); });
  addEventListener('blur', () => { keys.clear(); turnKeys.clear(); lookPts.clear(); input.looking = false; src.clear(); input.held = false; stickV = [0, 0]; });
  const setTouch = () => { if (!input.touch) { input.touch = true; document.body.classList.add('touch'); } };
  if (matchMedia('(pointer: coarse)').matches) setTouch();
  btn.addEventListener('pointerdown', e => { e.preventDefault(); onFirst(); if (e.pointerType === 'touch') setTouch(); btn.setPointerCapture(e.pointerId); press('btn'); });
  for (const n of ['pointerup', 'pointercancel']) btn.addEventListener(n, () => release('btn'));
  canvas.addEventListener('pointerdown', e => {
    onFirst(); if (e.pointerType === 'touch') setTouch(); canvas.setPointerCapture(e.pointerId); const p = [e.clientX, e.clientY];
    if (input.dragMode) { input.drag = { id: e.pointerId, s: p, p }; return; }
    if (input.tapAnywhere) { press('tap' + e.pointerId); return; }
    if (input.look && lookPts.size < 2 && (e.pointerType !== 'touch' || input.look === 2 || p[0] > innerWidth * .45)) { const now = performance.now(); if (input.look === 1 && lookPts.size === 0 && now - lastTap.t < 320 && Math.hypot(p[0] - lastTap.p[0], p[1] - lastTap.p[1]) < 40) { lastTap.t = 0; ui.onRecentre?.(); } else lastTap = { t: now, p }; lookPts.set(e.pointerId, p); pinchD = lookPts.size === 2 ? spread() : 0; input.looking = true; return; }
    if (!stick && e.pointerType === 'touch') { stick = { id: e.pointerId, o: p }; base.style.left = p[0] + 'px'; base.style.top = p[1] + 'px'; base.classList.add('on'); }
  });
  canvas.addEventListener('pointermove', e => {
    const p = [e.clientX, e.clientY];
    if (input.drag && input.drag.id === e.pointerId) input.drag.p = p;
    const o = lookPts.get(e.pointerId); if (o) { lookPts.set(e.pointerId, p); if (lookPts.size === 1) { input.lx += p[0] - o[0]; input.ly += p[1] - o[1]; } else { const d = spread(); if (pinchD > 0 && d > 0) input.zoom *= pinchD / d; pinchD = d; } }
    if (stick && stick.id === e.pointerId) { let dx = p[0] - stick.o[0], dy = p[1] - stick.o[1]; const d = Math.hypot(dx, dy), R = 56; if (d > R) { dx *= R / d; dy *= R / d; } nub.style.transform = `translate(${dx}px,${dy}px)`; stickV = [dx / R, dy / R]; }
  });
  const end = e => {
    if (input.drag && input.drag.id === e.pointerId) { input.dragEnd = input.drag; input.drag = null; }
    release('tap' + e.pointerId);
    if (lookPts.delete(e.pointerId)) { pinchD = lookPts.size === 2 ? spread() : 0; input.looking = lookPts.size > 0; }
    if (stick && stick.id === e.pointerId) { stick = null; stickV = [0, 0]; nub.style.transform = ''; base.classList.remove('on'); base.style.left = base.style.top = ''; }
  };
  canvas.addEventListener('wheel', e => { if (!input.look) return; e.preventDefault(); input.zoom *= Math.exp(clampW(e.deltaY) * .0016); }, { passive: false });
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
}
export function pollInput() {
  let x = 0, y = 0; for (const k of keys) { x += MOVE[k][0]; y += MOVE[k][1]; }
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (!x && !y) { const d = Math.hypot(...stickV); if (d > .14) { const k = Math.min(1, (d - .14) / .6) / d; x = stickV[0] * k; y = stickV[1] * k; } }
  input.x = x; input.y = y; input.turn = (turnKeys.has('KeyE') ? 1 : 0) - (turnKeys.has('KeyQ') ? 1 : 0);
}
const clampW = d => Math.max(-120, Math.min(120, d));
export function endFrame() { input.down = input.up = false; input.dragEnd = null; input.lx = input.ly = 0; input.zoom = 1; }
export function flushInput() { keys.clear(); src.clear(); input.held = input.down = input.up = false; input.drag = input.dragEnd = null; lookPts.clear(); pinchD = 0; input.looking = false; input.lx = input.ly = 0; input.zoom = 1; }

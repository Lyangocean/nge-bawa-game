// One scheme: a direction and one action. Keyboard, touch stick + big button, or pointer drag on the scene.
export const input = {
  x: 0, y: 0, held: false, down: false, up: false, drag: null, dragEnd: null, touch: false, enabled: true, tapAnywhere: false, dragMode: false, steer: 0,
};
const keys = new Set(), MOVE = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
let stick = null, stickV = [0, 0], src = new Set();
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
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) press('key');
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyM' && !e.repeat) ui.onMute();
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space' || e.code === 'Enter') release('key'); });
  addEventListener('blur', () => { keys.clear(); src.clear(); input.held = false; stickV = [0, 0]; });
  const setTouch = () => { if (!input.touch) { input.touch = true; document.body.classList.add('touch'); } };
  if (matchMedia('(pointer: coarse)').matches) setTouch();
  btn.addEventListener('pointerdown', e => { e.preventDefault(); onFirst(); if (e.pointerType === 'touch') setTouch(); btn.setPointerCapture(e.pointerId); press('btn'); });
  for (const n of ['pointerup', 'pointercancel']) btn.addEventListener(n, () => release('btn'));
  canvas.addEventListener('pointerdown', e => {
    onFirst(); if (e.pointerType === 'touch') setTouch(); canvas.setPointerCapture(e.pointerId); const p = [e.clientX, e.clientY];
    if (input.dragMode) { input.drag = { id: e.pointerId, s: p, p }; return; }
    if (input.tapAnywhere) { press('tap' + e.pointerId); return; }
    if (!stick && e.pointerType === 'touch') { stick = { id: e.pointerId, o: p }; base.style.left = p[0] + 'px'; base.style.top = p[1] + 'px'; base.classList.add('on'); }
  });
  canvas.addEventListener('pointermove', e => {
    const p = [e.clientX, e.clientY];
    if (input.drag && input.drag.id === e.pointerId) input.drag.p = p;
    if (stick && stick.id === e.pointerId) { let dx = p[0] - stick.o[0], dy = p[1] - stick.o[1]; const d = Math.hypot(dx, dy), R = 56; if (d > R) { dx *= R / d; dy *= R / d; } nub.style.transform = `translate(${dx}px,${dy}px)`; stickV = [dx / R, dy / R]; }
  });
  const end = e => {
    if (input.drag && input.drag.id === e.pointerId) { input.dragEnd = input.drag; input.drag = null; }
    release('tap' + e.pointerId);
    if (stick && stick.id === e.pointerId) { stick = null; stickV = [0, 0]; nub.style.transform = ''; base.classList.remove('on'); base.style.left = base.style.top = ''; }
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
}
export function pollInput() {
  let x = 0, y = 0; for (const k of keys) { x += MOVE[k][0]; y += MOVE[k][1]; }
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (!x && !y) { const d = Math.hypot(...stickV); if (d > .14) { const k = Math.min(1, (d - .14) / .6) / d; x = stickV[0] * k; y = stickV[1] * k; } }
  input.x = x; input.y = y;
}
export function endFrame() { input.down = input.up = false; input.dragEnd = null; }
export function flushInput() { keys.clear(); src.clear(); input.held = input.down = input.up = false; input.drag = input.dragEnd = null; }

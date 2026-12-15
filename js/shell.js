// Phones always play sideways. The game runs in a frame that is as wide as the phone is long: when the
// phone is upright the frame is turned a quarter, so taps, layout and camera inside need no special cases.
const root = document.documentElement, q = new URLSearchParams(location.search); q.set('in', 1);
const frame = document.createElement('iframe'); frame.id = 'frame'; frame.allow = 'fullscreen; autoplay; screen-wake-lock'; frame.title = 'Nge Bawa'; frame.src = location.pathname + '?' + q;
const turn = document.createElement('div'); turn.id = 'turn'; turn.innerHTML = '<svg viewBox="0 0 64 64"><rect x="19" y="6" width="26" height="52" rx="6"/><circle cx="32" cy="51" r="2.4"/></svg><b>Turn your phone!</b><span lang="my">ဖုန်းကို ဘေးတိုက် လှည့်လိုက်!</span>';
const probe = document.createElement('i'); probe.id = 'probe';
document.body.className = 'shell'; document.body.replaceChildren(frame, probe, turn);
let up = null, asking = false;
function fit() {
  if (asking) return; // the phone's keyboard is open
  const w = innerWidth, h = innerHeight, tall = h > w, c = getComputedStyle(probe), [t, r, b, l] = ['Top', 'Right', 'Bottom', 'Left'].map(k => c['padding' + k]);
  frame.style.width = (tall ? h : w) + 'px'; frame.style.height = (tall ? w : h) + 'px'; frame.style.transform = tall ? `translateX(${w}px) rotate(90deg)` : '';
  const d = frame.contentDocument?.documentElement?.style; if (d) [t, r, b, l].forEach((v, i) => d.setProperty('--s' + 'trbl'[tall ? (i + 3) % 4 : i], v)); // keep clear of the notch, whichever way it points
  if (tall !== up) { up = tall; turn.classList.toggle('go', tall); }
}
addEventListener('resize', fit); screen.orientation?.addEventListener('change', fit); frame.addEventListener('load', () => { fit(); frame.contentWindow.focus(); }); fit();
// called by the Play button: full screen, held sideways, where the phone allows it (iPhones do not: there the turned frame does the job)
window.nbBig = async () => { try { if (!document.fullscreenElement) await (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { /* still playable */ } fit(); };
// Typing a name: the box sits in the phone's own direction, above its keyboard, even while the game is turned sideways.
window.nbName = (value, max, title, cb) => {
  if (asking) return; asking = true; const f = document.createElement('form'); f.id = 'ask'; f.innerHTML = `<div><b>${title[0]}</b><span lang="my">${title[1]}</span><p><input type="text" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" maxlength="${max * 4}"><button>OK</button></p></div>`; document.body.append(f);
  const i = f.querySelector('input'), end = ok => { if (!asking) return; cb(ok ? i.value : value); i.blur(); f.remove(); setTimeout(() => { asking = false; fit(); frame.contentWindow.focus(); }, 350); }; i.value = value; f.onsubmit = e => { e.preventDefault(); end(true); }; f.onpointerdown = e => { if (e.target === f) { e.preventDefault(); end(true); } }; i.focus(); i.select();
};

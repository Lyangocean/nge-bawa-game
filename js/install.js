// Installing the game as an app. Chrome and Edge: the Install button on the title screen asks the browser.
// Safari on a Mac: the button explains File > Add to Dock. Phones use Add to Home Screen, so the button is PC only.
// Also starts the offline copy (sw.js) on the real website; on localhost add ?sw=1 to test it.
(() => {
  const local = /^(localhost|127\.|\[::1\]$)/.test(location.hostname), q = location.search;
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && (!local || /[?&]sw=1/.test(q)) && !/[?&]in=/.test(q))
    navigator.serviceWorker.register('sw.js').catch(() => { /* still plays online */ });

  const ua = navigator.userAgent, safari = /Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox|FxiOS|CriOS/.test(ua);
  const isApp = () => navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches;
  const pc = window.top === window && !matchMedia('(pointer: coarse)').matches;
  let ask = null, btn = null;
  const show = () => { if (btn) btn.hidden = !(pc && !isApp() && (ask || safari)); };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; show(); });
  addEventListener('appinstalled', () => { ask = null; show(); });

  const note = () => {
    if (document.getElementById('inote')) return;
    const n = document.createElement('div'); n.id = 'inote'; n.className = 'paper';
    n.innerHTML = '<b>In Safari: File → Add to Dock</b><span lang="my">Safari ရဲ့ File → Add to Dock ကို နှိပ်ပါ</span><em>The game then opens from the Dock, even offline.</em>';
    n.onclick = () => n.remove(); document.body.append(n); setTimeout(() => n.remove(), 9000);
  };
  // ui.title() hands over its (hidden) Install button each time the title screen opens
  window.nbInstall = b => {
    btn = b; show();
    b.onclick = async () => {
      if (!ask) return note();
      ask.prompt(); const { outcome } = await ask.userChoice; if (outcome === 'accepted') { ask = null; show(); }
    };
  };
})();

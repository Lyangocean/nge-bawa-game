// Keeps the game playable offline and lets browsers install it as an app.
// Online, every file is checked with the website first, so a new version shows up the first time the game is opened;
// the saved copy is only used offline (or when the network takes too long).
// release/build.sh fills in VERSION and FILES for each release; this copy is only used when testing with ?sw=1.
const VERSION = 'nge-bawa-n-0a1b82e413', FILES = ["./", "fonts/MyanmarBlack.ttf", "fonts/MyanmarNayone.ttf", "fonts/MyanmarThuriya-Latin.ttf", "icon-192.png", "icon.png", "index.html", "js/audio.js", "js/character.js", "js/explore.js", "js/fx.js", "js/games/boats.js", "js/games/chinlone.js", "js/games/common.js", "js/games/dodge.js", "js/games/goal.js", "js/games/grid.js", "js/games/marbles.js", "js/games/run.js", "js/games/seeds.js", "js/games/top.js", "js/geo.js", "js/input.js", "js/install.js", "js/look.js", "js/main.js", "js/me.js", "js/missions.js", "js/nature.js", "js/palette.js", "js/photo.js", "js/physics.js", "js/post.js", "js/secrets.js", "js/sheet.js", "js/shell.js", "js/stickers.js", "js/text.js", "js/ui.js", "js/world.js", "manifest.webmanifest", "sounds/schoolyard-memories.mp3", "sounds/sounds.mp3", "style.css", "vendor/three.core.js", "vendor/three.module.js"], WAIT = 4000;

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('nge-bawa-') && k !== VERSION); await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  // the first offline copies (before Dec 2026) always showed the saved game first: pages still showing it reload once
  if (old.some(k => !k.startsWith('nge-bawa-n-'))) for (const c of await self.clients.matchAll({ type: 'window' })) if (c.frameType !== 'nested') c.navigate(c.url).catch(() => {});
})()));

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION), key = u.origin + u.pathname;
    try {
      const res = await Promise.race([fetch(r, { cache: 'no-cache' }), new Promise((_, no) => setTimeout(() => no(new Error('slow')), WAIT))]);
      if (res.ok && res.type === 'basic' && !res.redirected) c.put(key, res.clone()).catch(() => {});
      return res;
    } catch {
      return (await c.match(key)) || (await c.match(r, { ignoreSearch: true })) || fetch(r);
    }
  })());
});

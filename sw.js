// Keeps the game playable offline and lets browsers install it as an app.
// release/build.sh fills in VERSION and FILES for each release; this copy is only used when testing with ?sw=1.
const VERSION = 'nge-bawa-0a1b82e413', FILES = ["./", "fonts/MyanmarBlack.ttf", "fonts/MyanmarNayone.ttf", "fonts/MyanmarThuriya-Latin.ttf", "icon-192.png", "icon.png", "index.html", "js/audio.js", "js/character.js", "js/explore.js", "js/fx.js", "js/games/boats.js", "js/games/chinlone.js", "js/games/common.js", "js/games/dodge.js", "js/games/goal.js", "js/games/grid.js", "js/games/marbles.js", "js/games/run.js", "js/games/seeds.js", "js/games/top.js", "js/geo.js", "js/input.js", "js/install.js", "js/look.js", "js/main.js", "js/me.js", "js/missions.js", "js/nature.js", "js/palette.js", "js/photo.js", "js/physics.js", "js/post.js", "js/secrets.js", "js/sheet.js", "js/shell.js", "js/stickers.js", "js/text.js", "js/ui.js", "js/world.js", "manifest.webmanifest", "sounds/schoolyard-memories.mp3", "sounds/sounds.mp3", "style.css", "vendor/three.core.js", "vendor/three.module.js"];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nge-bawa-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});

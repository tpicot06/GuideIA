// Tout GuideIA Pro tient dans le cache : le trajet doit s'ouvrir sans réseau. Réseau d'abord, copie locale s'il tarde.
const NAME = 'gpro-4', PATIENCE = 2500;
const FILES = ['./', 'pro.js', 'pro.css', 'soir.svg', '../vendor/red-hat-display.woff2', 'trajet.js', 'manifest.webmanifest', 'trajets/alpilles.json', '../lib.js', '../rando.js', '../vendor/leaflet.js', '../vendor/leaflet.css', '../vendor/anthropic.js', '../icon-180.png'];
const ROOT = new URL('../', self.location).href;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('gpro-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
async function shell(req) {
  const c = await caches.open(NAME), hit = await c.match(req, { ignoreSearch: true });
  const net = fetch(req).then(async r => { if (r.ok) await c.put(req, r.clone()); return r; });
  if (!hit) return net;
  let timer; const wait = new Promise(ok => { timer = setTimeout(ok, PATIENCE, hit); });
  return Promise.race([net, wait]).catch(() => hit).finally(() => clearTimeout(timer));
}
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && e.request.url.startsWith(ROOT)) e.respondWith(shell(e.request)); });

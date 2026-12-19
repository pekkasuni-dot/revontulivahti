// Päätös 101 (29.11.2026): verkkoversio pois julkisesta käytöstä. GitHub Pagesin juuressa ei ole enää sovellusta
// (sovellus on vain kansiossa dev/ Aurora Dev -lataimen käytössä), mutta aiemmin sivulla käyneiden selaimiin on
// asennettu service worker, joka palvelisi vanhaa sovellusta välimuistista. Selain hakee tämän tiedoston
// päivityksenä: se tyhjentää välimuistit (myös rv-data/rv-tiles), poistaa itsensä ja lataa avoimet sivut uudelleen
// -> 404. Julkaisu: .github/actions/publish-pages/publish.sh (gh-pagesin juureen nimellä sw.js).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  try{ const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k))); }catch(_){}
  try{ await self.registration.unregister(); }catch(_){}
  try{ for(const c of await self.clients.matchAll({type: 'window'})) c.navigate(c.url); }catch(_){}
})()));

/* Sísifo — service worker: guarda la app en el celular para que abra sin internet.
   - Archivos de la app (html, js, css): primero internet (para recibir las versiones nuevas); si no hay señal
     o tarda más de 4 segundos, la copia guardada.
   - Fuentes e imágenes: primero la copia guardada.
   - La API, Supabase y otros sitios no pasan por aquí (los datos sin conexión los maneja app.js). */
var CACHE = 'sisifo-app-62';
var BASE = ['./', 'index.html', 'app.js', 'calc.js', 'pegado.js', 'lista.js', 'dialogos.js', 'graficas.js', 'styles.css', 'config.js', 'vendor/supabase.js',
  'manifest.webmanifest', 'aviso-privacidad.html', 'marca/logo.webp', 'marca/isotipo.webp', 'marca/isotipo-grande.webp', 'marca/icono-192.png', 'marca/favicon-32.png',
  'fuentes/inter-var.woff2'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(BASE.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () { /* se guarda al usarlo */ }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('sisifo-app-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function guardar(req, res) {
  if (res && res.ok && res.type === 'basic') { var copia = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copia); }); }
  return res;
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/\/(auth|rest|functions)\/v1\/|^\/api(\/|$)/.test(url.pathname)) return;
  var esNavegacion = req.mode === 'navigate';
  var clave = esNavegacion ? new Request(new URL('index.html', self.registration.scope).href) : req;

  if (/\/(fuentes|marca)\//.test(url.pathname)) {
    e.respondWith(caches.match(req).then(function (r) { return r || fetch(req).then(function (res) { return guardar(req, res); }); }));
    return;
  }

  e.respondWith(new Promise(function (ok) {
    var listo = false;
    var deCache = function () { return caches.match(clave, { ignoreSearch: true }); };
    var red = fetch(req).then(function (res) { guardar(clave, res); return res; });
    var t = setTimeout(function () { deCache().then(function (r) { if (r && !listo) { listo = true; ok(r); } }); }, 4000);
    red.then(function (res) { clearTimeout(t); if (!listo) { listo = true; ok(res); } }, function () {
      clearTimeout(t);
      deCache().then(function (r) { if (!listo) { listo = true; ok(r || Response.error()); } });
    });
  }));
});

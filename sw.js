/* Service worker: deixa a app abrir sem internet no Android e nos iPhones/iPads recentes.
   (O iPad com iOS 9 não usa isto; usa o app.appcache.)
   Sempre que mudares a app, muda também a VERSAO aqui. */
var VERSAO = 'encomendas-1.9';
var FICHEIROS = ['./', 'index.html', 'manifest.json', 'icone-192.png', 'icone-512.png', 'icone-maskable-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSAO)
      .then(function (c) { return c.addAll(FICHEIROS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (nomes) {
        return Promise.all(nomes.filter(function (n) { return n !== VERSAO; }).map(function (n) { return caches.delete(n); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

// Primeiro tenta a internet (para apanhar versões novas); se não houver ou demorar mais de 4 s, usa a cópia guardada.
self.addEventListener('fetch', function (e) {
  var pedido = e.request;
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== self.location.origin) return;

  var daRede = fetch(pedido).then(function (resp) {
    if (resp && resp.ok) {
      var copia = resp.clone();
      caches.open(VERSAO).then(function (c) { c.put(pedido, copia); });
    }
    return resp;
  });

  var comLimite = new Promise(function (ok, falha) {
    var t = setTimeout(function () { falha(new Error('demorou demasiado')); }, 4000);
    daRede.then(function (r) { clearTimeout(t); ok(r); }, function (err) { clearTimeout(t); falha(err); });
  });

  e.respondWith(
    comLimite.catch(function () {
      return caches.match(pedido, { ignoreSearch: true }).then(function (r) {
        if (r) return r;
        if (pedido.mode === 'navigate') {
          return caches.match('index.html').then(function (r2) { return r2 || daRede; });
        }
        return daRede;
      });
    })
  );
});

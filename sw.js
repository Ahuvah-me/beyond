// sw.js - the service worker: a small helper that runs in the background and lets Beyond open with no internet.
//
// WHAT: it keeps a copy of every app file (pages, scripts, styles, fonts, icons) in the browser's "Cache Storage".
// HOW:  NETWORK FIRST. When you are online it fetches the newest file (and refreshes its copy). If the network fails or takes
//       longer than 4 seconds, it serves the saved copy. So: online = always the latest version; offline = the last version you opened.
// WHY NETWORK FIRST: you never have to bump a version number when you update the app, and the page you are writing on never
//       changes underneath you (a page that is already open keeps its own files until it is reopened).
// NOTES: your NOTES are not here. They live in IndexedDB, which works with or without this file.

const CACHE = 'beyond-shell-v1';                                    // change the number only if the list of files below changes shape
const WAIT_MS = 4000;                                               // how long to wait for the network before using the saved copy

// Every file the app needs. A missing file never breaks the install (see below).
const FILES = [
  './', 'index.html', 'style.css', 'handwriting.css', 'manifest.webmanifest',
  'app.js', 'storage.js', 'atmospheres.js', 'apply-atmosphere.js', 'atmosphere-picker.js', 'photos.js', 'layout.js',
  'prompts.js', 'prompt-bar.js', 'today.js', 'strip.js', 'editor.js', 'format-bar.js', 'search.js', 'backup.js',
  'autoclose.js', 'refs.js', 'library.js', 'marks.js', 'mini-logo.js', 'profile.js', 'install.js', 'phone.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // add each file on its own, so one missing file cannot stop the whole install
      return Promise.all(FILES.map(function (file) {
        return cache.add(new Request(file, { cache: 'reload' })).catch(function () { /* skip this file */ });
      }));
    }).then(function () { return self.skipWaiting(); })              // the new helper takes over at once (safe: network first)
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.filter(function (name) { return name.indexOf('beyond-shell-') === 0 && name !== CACHE; })
        .map(function (name) { return caches.delete(name); }));      // throw away older copies
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
    return;                                                          // only our own files; anything else goes straight to the network
  }
  event.respondWith(networkFirst(request));
});

function networkFirst(request) {
  return caches.open(CACHE).then(function (cache) {
    const fresh = fetch(request, { cache: 'no-cache' }).then(function (response) {
      if (response && response.ok) {
        cache.put(request, response.clone());                        // keep the newest copy for next time offline
      }
      return response;
    });
    const timer = new Promise(function (resolve) { setTimeout(function () { resolve(null); }, WAIT_MS); });
    return Promise.race([fresh, timer]).then(function (response) {
      if (response) {
        return response;
      }
      return cache.match(request, { ignoreSearch: true }).then(function (saved) { return saved || fresh; });   // too slow: use the saved copy if there is one
    }).catch(function () {
      return cache.match(request, { ignoreSearch: true }).then(function (saved) {
        return saved || (request.mode === 'navigate' ? cache.match('index.html') : Response.error());
      });
    });
  });
}
// sw.js - the service worker: a small helper that runs in the background and lets Beyond open with no internet.
//
// WHAT: it keeps a copy of every app file (pages, scripts, styles, fonts, icons) in the browser's "Cache Storage".
// HOW:  NETWORK FIRST, BUT NEVER SLOW. When you are online it fetches the newest file (and refreshes its copy). If the network fails or
//       takes longer than 1.5 seconds, it serves the saved copy, and for the next 30 seconds it skips the waiting altogether.
//       So: online = always the latest version; offline or on a dead connection = the last version you opened, straight away.
// WHY NETWORK FIRST: you never have to bump a version number when you update the app, and the page you are writing on never
//       changes underneath you (a page that is already open keeps its own files until it is reopened).
// NOTES: your NOTES are not here. They live in IndexedDB, which works with or without this file.

const CACHE = 'beyond-shell-v1';                                    // change the number only if the list of files below changes shape
const WAIT_MS = 1500;                                               // how long to wait for the network before using the saved copy
const SLOW_FOR_MS = 30000;                                          // after one slow answer, use saved copies straight away for this long

// Every file the app needs. A missing file never breaks the install (see below).
const FILES = [
  './', 'index.html', 'style.css', 'handwriting.css', 'manifest.webmanifest',
  'app.js', 'storage.js', 'atmospheres.js', 'apply-atmosphere.js', 'atmosphere-picker.js', 'photos.js', 'layout.js',
  'prompts.js', 'prompt-bar.js', 'today.js', 'strip.js', 'editor.js', 'format-bar.js', 'search.js', 'backup.js',
  'autoclose.js', 'refs.js', 'library.js', 'marks.js', 'mini-logo.js', 'profile.js', 'install.js', 'phone.js', 'pages.js', 'homework.js', 'hw-util.js', 'reflections.js',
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

let slowUntil = 0;                                                  // "the network is dead or very slow until this time"

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
    return;                                                          // only our own files; anything else goes straight to the network
  }
  event.respondWith(answer(event));
});

function saved(cache, request) {
  return cache.match(request, { ignoreSearch: true });
}

function answer(event) {
  const request = event.request;
  return caches.open(CACHE).then(function (cache) {
    function fresh() {
      return fetch(request, { cache: 'no-cache' }).then(function (response) {
        if (response && response.ok) {
          cache.put(request, response.clone());                      // keep the newest copy for next time offline
        }
        return response;
      });
    }
    function lastResort() {
      return saved(cache, request).then(function (copy) {
        return copy || (request.mode === 'navigate' ? saved(cache, new Request('index.html')) : Response.error());
      });
    }

    // Offline, or the network was slow a moment ago: answer from the saved copy AT ONCE.
    // (No quiet refresh here: on a dead connection that would only pile up requests. The next normal visit refreshes everything.)
    if (!self.navigator.onLine || Date.now() < slowUntil) {
      return saved(cache, request).then(function (copy) {
        return copy || fresh().catch(lastResort);
      });
    }

    // Online: newest file first, but never wait long. One slow answer switches us to saved copies for a while.
    const started = fresh();
    started.catch(function () { /* handled below */ });
    const timer = new Promise(function (resolve) { setTimeout(function () { resolve(null); }, WAIT_MS); });
    return Promise.race([started, timer]).then(function (response) {
      if (response) {
        return response;
      }
      slowUntil = Date.now() + SLOW_FOR_MS;
      return saved(cache, request).then(function (copy) { return copy || started; });
    }).catch(lastResort);
  });
}
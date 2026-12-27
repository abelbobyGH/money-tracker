// Keeps a copy of the app so it opens without internet. The app's files are always
// fetched and replaced as one set, so an update never mixes old and new files.
// After changing any file, raise the number in CACHE.

const CACHE = 'money-tracker-4';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/calendar.js',
  'js/category.js',
  'js/entry.js',
  'js/fields.js',
  'js/format.js',
  'js/icons.js',
  'js/ledger.js',
  'js/more.js',
  'js/parse.js',
  'js/qr.js',
  'js/repeat.js',
  'js/screens.js',
  'js/sheets.js',
  'js/split.js',
  'js/statement.js',
  'js/store.js',
  'js/ui.js',
  'js/year.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  // Other projects share this address on GitHub Pages, so only remove our own old copies.
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names
        .filter((name) => name.startsWith('money-tracker-') && name !== CACHE)
        .map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true }))
      .then((hit) => hit || fetch(request)),
  );
});

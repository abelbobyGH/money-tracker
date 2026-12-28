// Keeps a copy of the app so it opens without internet. The app's own files are always
// fetched and replaced as one set, so an update never mixes old and new files.
// After changing any file, raise the number in CACHE.

const CACHE = 'money-tracker-16';
// Pictures, icons and the font: most of the download, and they rarely change, so they are kept
// from one version to the next. Raise this number too if one of them changes. The checks notice.
const PICTURES = 'money-tracker-pictures-1';
// The bill reader: 21 MB, loaded the first time a photo is read and kept apart, so updating the
// app does not load it again. Raise this number only if a file in reader/ changes.
const READER = 'money-tracker-reader-1';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/coco.css',
  'css/themes.css',
  'js/app.js',
  'js/bill-screen.js',
  'js/bill.js',
  'js/buzz.js',
  'js/calendar.js',
  'js/category.js',
  'js/coco.js',
  'js/entry.js',
  'js/fields.js',
  'js/format.js',
  'js/icons.js',
  'js/iphone.js',
  'js/ledger.js',
  'js/lock.js',
  'js/look.js',
  'js/menu.js',
  'js/more.js',
  'js/pages.js',
  'js/parse.js',
  'js/pull.js',
  'js/qr.js',
  'js/reader.js',
  'js/repeat.js',
  'js/scan.js',
  'js/screens.js',
  'js/sheets.js',
  'js/split.js',
  'js/statement.js',
  'js/store.js',
  'js/themes.js',
  'js/ui.js',
  'js/who.js',
  'js/year.js',
];
const PICTURE_FILES = [
  'fonts/nunito.woff2',
  'art/chart.webp',
  'art/evening.svg',
  'art/fetch.webp',
  'art/foot-backwater-left.svg',
  'art/foot-backwater-right.svg',
  'art/foot-coco-left.svg',
  'art/foot-coco-right.svg',
  'art/foot-thrissur-left.svg',
  'art/foot-thrissur-right.svg',
  'art/foot-varkala-left.svg',
  'art/foot-varkala-right.svg',
  'art/foot-wayanad-left.svg',
  'art/foot-wayanad-right.svg',
  'art/ground.svg',
  'art/hug.webp',
  'art/leap.webp',
  'art/list.webp',
  'art/place-backwater.webp',
  'art/place-coco.webp',
  'art/place-thrissur.webp',
  'art/place-varkala.webp',
  'art/place-wayanad.webp',
  'art/rays.svg',
  'art/rich.webp',
  'art/save.webp',
  'art/sleep.webp',
  'art/tile.webp',
  'icons/kudukka-180.png',
  'icons/kudukka-192.png',
];
const PICTURE_PAGES = new Set(PICTURE_FILES.map((file) => new URL(file, location.href).pathname));

const fill = async (name, files) => (await caches.open(name)).addAll(files.map((file) => new Request(file, { cache: 'reload' })));
// Only fetches what is not there yet.
async function fillGaps(name, files) {
  const kept = new Set((await (await caches.open(name)).keys()).map((request) => request.url));
  return fill(name, files.filter((file) => !kept.has(new URL(file, location.href).href)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([fill(CACHE, FILES), fillGaps(PICTURES, PICTURE_FILES)]).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  // Other projects share this address on GitHub Pages, so only remove our own old copies.
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names
        .filter((name) => name.startsWith('money-tracker-') && ![CACHE, PICTURES, READER].includes(name))
        .map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.url.startsWith(new URL('reader/', location.href).href)) {
    event.respondWith(caches.open(READER).then(async (cache) => {
      const hit = await cache.match(request, { ignoreSearch: true });
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(request, response.clone()));
      return response;
    }));
    return;
  }
  event.respondWith(
    caches.open(PICTURE_PAGES.has(new URL(request.url).pathname) ? PICTURES : CACHE)
      .then((cache) => cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true }))
      .then((hit) => hit || fetch(request)),
  );
});

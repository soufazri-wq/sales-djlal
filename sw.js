// Service worker لبرنامج المبيعات: يخزّن هيكل الموقع للفتح السريع فقط،
// ولا يتدخل إطلاقًا في طلبات Firebase أو Google حتى لا تنكسر المزامنة.
const CACHE = 'sales-shell-v1';
const SHELL = [
  './',
  'index.html',
  'firebase-config.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'fonts/Amiri-Regular.ttf',
  'fonts/Amiri-Bold.ttf',
  'fonts/Cairo-Regular.ttf',
  'fonts/Cairo-Bold.ttf'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  // لا نلمس إلا طلبات GET من نفس نطاق الموقع؛ طلبات Firebase/Google تمر كما هي.
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    // الصفحة نفسها: الشبكة أولًا حتى تصل التحديثات، والنسخة المخزنة عند انقطاع الاتصال.
    event.respondWith(
      fetch(event.request)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put('index.html', copy));
          return res;
        })
        .catch(() => caches.match('index.html'))
    );
    return;
  }

  // بقية ملفات الهيكل (خطوط وأيقونات وإعدادات): المخزن أولًا مع تحديثه من الشبكة.
  event.respondWith(
    caches.match(event.request).then(cached => {
      const network = fetch(event.request).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});

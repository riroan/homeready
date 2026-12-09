// 홈레디 서비스 워커: 오프라인에서도 앱을 열 수 있게 한다.
// - 화면(HTML): 네트워크 먼저, 안 되면 마지막으로 받은 화면
// - /_next/static, /fonts: 이름에 내용이 들어 있어 캐시 먼저
// - /api/market: 네트워크 먼저, 안 되면 마지막으로 받은 시세 (오류 응답은 저장하지 않는다)
const VERSION = 'v1';
const SHELL = `shell-${VERSION}`;
const STATIC = `static-${VERSION}`;
const DATA = `data-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.add('/')).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  const keep = new Set([SHELL, STATIC, DATA]);
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(req, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(fallbackUrl ?? req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(fallbackUrl ?? req);
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await cache.put(req, res.clone());
    trim(cache, 300);
  }
  return res;
}

/** 배포가 바뀌면 예전 파일이 쌓이므로 오래 넣은 것부터 지운다 */
async function trim(cache, max) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(k);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // 주소의 ?q= 같은 조건은 화면이 읽으므로 화면 자체는 '/' 하나로 저장한다
    e.respondWith(networkFirst(req, SHELL, url.pathname === '/' ? '/' : undefined));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/fonts/')) {
    e.respondWith(cacheFirst(req));
    return;
  }
  if (url.pathname.startsWith('/api/market/')) {
    e.respondWith(networkFirst(req, DATA));
  }
});

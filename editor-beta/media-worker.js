const MEDIA_CACHE = 'editor-beta-media-v1';
const MEDIA_PREFIX = '/_editor-beta-media/';
const MEDIA_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const INLINE_MEDIA = /^(?:image\/(?:avif|bmp|gif|jpeg|png|webp)|video\/(?:mp4|ogg|quicktime|webm)|audio\/(?:mpeg|ogg|wav|webm))$/;

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data === 'claim-preview-media') event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && url.pathname.startsWith(MEDIA_PREFIX)) {
    event.respondWith(readMedia(event.request, url.pathname));
  }
});

async function readMedia(request, path) {
  if (!MEDIA_ID.test(path.slice(MEDIA_PREFIX.length))) return new Response(null, { status: 404 });
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const cache = await caches.open(MEDIA_CACHE);
  const saved = await cache.match(path);
  if (!saved) return new Response(null, { status: 404 });

  const mime = saved.headers.get('Content-Type');
  const inline = INLINE_MEDIA.test(mime);
  const size = Number(saved.headers.get('Content-Length'));
  const headers = new Headers({
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
    'Content-Length': String(size),
    'Content-Type': inline ? mime : 'application/octet-stream',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
  });
  if (!inline) headers.set('Content-Disposition', saved.headers.get('Content-Disposition') || 'attachment');

  if (request.method === 'HEAD') return new Response(null, { headers });
  const range = request.headers.get('Range');
  if (!range) return new Response(saved.body, { headers });

  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range) || [];
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(size - 1, Number(to)) : size - 1;
  if ((!from && !to) || start >= size || end < start) {
    headers.set('Content-Range', `bytes */${size}`);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  const blob = await saved.blob();
  return new Response(blob.slice(start, end + 1), { status: 206, headers });
}

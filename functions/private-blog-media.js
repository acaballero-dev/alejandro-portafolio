const { randomUUID, timingSafeEqual } = require('node:crypto');
const { pipeline } = require('node:stream/promises');

const root = '/_blog-media';
const cookie = `__session=; Path=${root}; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
const mediaPath = /^(?:blog-images|blog-media|blog-files)\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,511}$/;
const inlineType = /^(?:image\/(?:png|jpeg|webp|gif|avif)|video\/(?:mp4|webm|ogg|quicktime)|audio\/(?:mpeg|wav|ogg|webm))$/;
const publicPath = `${root}/public-file/`;

function isMediaPath(value) {
  return typeof value === 'string' && mediaPath.exec(value)?.[0] === value;
}

function documentDisposition(value) {
  if (typeof value !== 'string') return '';
  const match = /^attachment; filename\*=UTF-8''((?:[\w.!~-]|%[\da-f]{2})+)$/i.exec(value);
  if (match?.[0] !== value) return '';
  try {
    return /[/\\\u0000-\u001f\u007f-\u009f]/.test(decodeURIComponent(match[1])) ? '' : value;
  } catch {
    return '';
  }
}

function send(res, status, value) {
  res.statusCode = status;
  if (value === undefined) return res.end();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.end(JSON.stringify(value));
}

function methodNotAllowed(res, allow) {
  res.setHeader('Allow', allow);
  return send(res, 405);
}

function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2]) || size === 0) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return Number.isSafeInteger(start) && start <= end ? { start, end } : null;
}

function validDownloadToken(requested, metadata) {
  if (!requested || !/^[a-z0-9_-]{1,256}$/i.test(requested)) return false;
  const provided = Buffer.from(requested);
  return String(metadata?.firebaseStorageDownloadTokens || '').split(',').some(value => {
    const stored = Buffer.from(value.trim());
    return stored.length === provided.length && timingSafeEqual(stored, provided);
  });
}

async function serveObject(bucket, path, req, res, publicAccess) {
  try {
    const [object] = await bucket.file(path).getMetadata();
    if (publicAccess && !validDownloadToken(publicAccess.token, object.metadata)) return send(res, 404);
    const size = Number(object.size);
    if (!Number.isSafeInteger(size) || size < 0) return send(res, 500);
    const header = req.headers?.range;
    const range = header === undefined ? undefined : byteRange(header, size);
    res.setHeader('Accept-Ranges', 'bytes');
    if (range === null) {
      res.setHeader('Content-Range', `bytes */${size}`);
      return send(res, 416);
    }
    const contentType = object.contentType || '';
    const isPdf = publicAccess && path.startsWith('blog-files/') && contentType === 'application/pdf';
    const inline = !publicAccess?.download && (inlineType.test(contentType) || isPdf);
    res.statusCode = range ? 206 : 200;
    res.setHeader('Content-Type', inline ? contentType : 'application/octet-stream');
    const disposition = path.startsWith('blog-files/') && documentDisposition(object.contentDisposition);
    const name = disposition ? disposition.replace(/^attachment/, inline ? 'inline' : 'attachment')
      : `${inline ? 'inline' : 'attachment'}; filename="${path.split('/')[1]}"`;
    res.setHeader('Content-Disposition', name);
    res.setHeader('Content-Length', String(range ? range.end - range.start + 1 : size));
    if (range) res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
    if (object.contentEncoding) res.setHeader('Content-Encoding', object.contentEncoding);
    if (req.method === 'HEAD' || size === 0) return res.end();
    const file = bucket.file(path, { generation: object.generation });
    await pipeline(file.createReadStream({ ...range, decompress: false }), res);
  } catch (error) {
    if (res.destroyed || res.writableEnded) return;
    if (res.headersSent) return res.destroy();
    if (res.removeHeader) for (const name of ['Content-Length', 'Content-Range', 'Content-Encoding']) res.removeHeader(name);
    return send(res, Number(error.code) === 404 ? 404 : 500);
  }
}

async function publishedUrl(bucket, path) {
  const file = bucket.file(path);
  for (let attempt = 0; attempt < 3; attempt++) {
    const [object] = await file.getMetadata();
    const metadata = object.metadata || {};
    const existing = String(metadata.firebaseStorageDownloadTokens || '').split(',').map(value => value.trim()).find(Boolean);
    const token = existing || randomUUID();
    if (!existing) {
      try {
        await file.setMetadata({ metadata: { ...metadata, firebaseStorageDownloadTokens: token } }, {
          ifGenerationMatch: object.generation,
          ifMetagenerationMatch: object.metageneration
        });
      } catch (error) {
        if (Number(error.code) === 412 && attempt < 2) continue;
        throw error;
      }
    }
    return `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket.name)}/o/${encodeURIComponent(path)}?alt=media&token=${encodeURIComponent(token)}`;
  }
}

function createPrivateMediaHandler({ verifyIdToken, bucket, adminEmail }) {
  const expectedEmail = String(adminEmail || '').toLowerCase();

  return async (req, res) => {
    const { method, headers = {} } = req;
    const [path, search] = (req.originalUrl || req.url || '').split('?', 2);
    const session = path === `${root}/session`;
    const publish = path === `${root}/token`;
    const filePath = path.startsWith(`${root}/file/`) ? path.slice(`${root}/file/`.length) : '';
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

    if (path.startsWith(publicPath)) {
      if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
      const object = path.slice(publicPath.length);
      if (!isMediaPath(object) || !/^blog-(?:files|images)\//.test(object)) return send(res, 404);
      const params = new URLSearchParams(search);
      const token = params.get('token');
      if (!token || !/^[a-z0-9_-]{1,256}$/i.test(token)) return send(res, 404);
      return serveObject(bucket, object, req, res, { token, download: params.get('download') === '1' });
    }

    if (!session && !publish && !isMediaPath(filePath)) return send(res, 404);
    if (session && method !== 'POST' && method !== 'DELETE') return methodNotAllowed(res, 'POST, DELETE');
    if (publish && method !== 'POST') return methodNotAllowed(res, 'POST');
    if (!session && !publish && method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    if ((session || publish) && ['cross-site', 'same-site'].includes(headers['sec-fetch-site'])) return send(res, 403);
    if (session && method === 'DELETE') {
      res.setHeader('Set-Cookie', cookie);
      return send(res, 204);
    }

    const token = session || publish
      ? /^Bearer ([\w.-]{1,4096})$/i.exec(headers.authorization || '')?.[1]
      : /(?:^|;\s*)__session=([\w.-]{1,4096})(?:;|$)/.exec(headers.cookie || '')?.[1];
    if (!token) return send(res, 401);
    let claims;
    try { claims = await verifyIdToken(token); } catch { return send(res, 401); }
    const expiresIn = Math.min(900, Math.floor(claims?.exp - Date.now() / 1000));
    if (!(expiresIn > 0)) return send(res, 401);
    if (!expectedEmail || claims.email_verified !== true || typeof claims.email !== 'string' || claims.email.toLowerCase() !== expectedEmail) return send(res, 403);

    if (session) {
      res.setHeader('Set-Cookie', `__session=${token}; Path=${root}; HttpOnly; Secure; SameSite=Strict; Max-Age=${expiresIn}`);
      return send(res, 200, { expiresIn });
    }

    if (!publish) return serveObject(bucket, filePath, req, res);
    if (!isMediaPath(req.body?.path)) return send(res, 400);
    try { return send(res, 200, { url: await publishedUrl(bucket, req.body.path) }); }
    catch (error) { return send(res, Number(error.code) === 404 ? 404 : 500); }
  };
}

module.exports = { createPrivateMediaHandler };

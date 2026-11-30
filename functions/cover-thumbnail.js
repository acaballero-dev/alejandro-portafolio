const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const maxInputBytes = 8 * 1024 * 1024;
const variants = {
  card: { maxBytes: 32000, sizes: [[640, 84], [520, 79], [480, 75]] },
  banner: { maxBytes: 110000, sizes: [[1600, 84], [1400, 80], [1200, 77], [1200, 68], [1000, 69]] }
};
const thumbnails = new Map();
const seedDir = path.join(__dirname, 'cover-thumbnails');

function thumbnailKey(url, variant = 'card') {
  const hash = createHash('sha256').update(url).digest('hex');
  return variant === 'banner' ? `banner-${hash}` : hash;
}

function allowedSource(source) {
  const url = new URL(source);
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  return (url.hostname === 'firebasestorage.googleapis.com' &&
      url.pathname.startsWith('/v0/b/alejandro-portafolio.firebasestorage.app/o/blog-images%2F') &&
      url.searchParams.get('alt') === 'media') ||
    (url.hostname === 'images.unsplash.com' && url.pathname.startsWith('/photo-'));
}

async function downloadImage(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(2500) });
  const type = (response.headers.get('content-type') || '').split(';')[0];
  if (!response.ok || !/^image\/(?:jpeg|png|webp|avif|gif|bmp)$/.test(type) ||
      Number(response.headers.get('content-length')) > maxInputBytes) {
    await response.body?.cancel();
    return null;
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxInputBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

async function generateThumbnail(url, variant, key) {
  const seed = path.join(seedDir, `${key}.webp`);
  try {
    return await fs.promises.readFile(seed);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const input = await downloadImage(url);
  if (!input) return null;
  const image = sharp(input, { limitInputPixels: 24000000 });
  const { maxBytes, sizes } = variants[variant];
  for (const [size, quality] of sizes) {
    const resized = await image.clone().rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true }).webp({ quality }).toBuffer();
    if (resized.length <= maxBytes) return resized;
  }
  return null;
}

async function coverThumbnail(url, variant = 'card') {
  try {
    if (!allowedSource(url)) return '';
    const key = thumbnailKey(url, variant);
    if (!thumbnails.has(key)) {
      if (thumbnails.size >= 24) thumbnails.delete(thumbnails.keys().next().value);
      thumbnails.set(key, generateThumbnail(url, variant, key).then((image) => image ? `data:image/webp;base64,${image.toString('base64')}` : '').catch(() => ''));
    }
    const task = thumbnails.get(key);
    const thumbnail = await task;
    if (!thumbnail && thumbnails.get(key) === task) thumbnails.delete(key);
    return thumbnail;
  } catch {
    return '';
  }
}

module.exports = { coverThumbnail, thumbnailKey };

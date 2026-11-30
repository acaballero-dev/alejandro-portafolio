const SOURCE_CACHE_KEY = 'asir_editor_beta_source_posts';
const OVERLAY_KEY_PREFIX = 'asir_editor_beta_post:';
const MEDIA_CACHE = 'editor-beta-media-v1';
const MEDIA_PREFIX = '/_editor-beta-media/';
const MEDIA_WORKER = '/editor-beta-media.js';
const MEDIA_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const MEDIA_METADATA = 'X-Editor-Beta-Media';
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MEDIA_TYPES = {
  avif: 'image/avif', bmp: 'image/bmp', gif: 'image/gif', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  png: 'image/png', webp: 'image/webp', mov: 'video/quicktime', mp4: 'video/mp4',
  ogg: 'video/ogg', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav',
};

let mediaReady;

async function activateMediaWorker() {
  const workers = navigator.serviceWorker;
  if (!workers || !globalThis.caches) {
    throw new Error('El navegador no permite guardar archivos locales en esta página.');
  }

  const scriptURL = new URL(MEDIA_WORKER, location.origin).href;
  await workers.register(MEDIA_WORKER);
  const registration = await workers.ready;
  if (workers.controller?.scriptURL === scriptURL) return;

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      workers.removeEventListener('controllerchange', checkController);
      reject(new Error('No se pudo activar el acceso a los archivos locales. Recarga la página.'));
    }, 5000);
    function checkController() {
      if (workers.controller?.scriptURL !== scriptURL) return;
      clearTimeout(timeout);
      workers.removeEventListener('controllerchange', checkController);
      resolve();
    }
    workers.addEventListener('controllerchange', checkController);
    registration.active?.postMessage('claim-preview-media');
    checkController();
  });
}

export function preparePreviewMedia() {
  mediaReady ??= activateMediaWorker().catch(error => {
    mediaReady = undefined;
    throw error;
  });
  return mediaReady;
}

function readOverlay(id) {
  try {
    return JSON.parse(localStorage.getItem(OVERLAY_KEY_PREFIX + id));
  } catch {
    return null;
  }
}

function readOverlays() {
  return Object.keys(localStorage)
    .filter(key => key.startsWith(OVERLAY_KEY_PREFIX))
    .map(key => key.slice(OVERLAY_KEY_PREFIX.length))
    .map(id => [id, readOverlay(id)])
    .filter(([, record]) => record?.deleted || record?.post);
}

function localMediaPath(value) {
  try {
    const url = new URL(value, location.origin);
    if (url.origin === location.origin && url.pathname.startsWith(MEDIA_PREFIX) &&
        MEDIA_ID.test(url.pathname.slice(MEDIA_PREFIX.length))) return url.pathname;
  } catch { /* una URL inválida no apunta a un archivo local */ }
  return '';
}

async function readMediaItem(cache, path) {
  const response = await cache.match(path);
  const metadata = response?.headers.get(MEDIA_METADATA);
  return metadata ? JSON.parse(decodeURIComponent(metadata)) : null;
}

async function uploadMedia(fileOrBlob, filename, options = {}) {
  if (!(fileOrBlob instanceof Blob)) throw new Error('Selecciona un archivo válido.');
  if (fileOrBlob.size > MAX_FILE_SIZE) throw new Error('El archivo supera el límite de 50MB.');

  const name = String(filename || fileOrBlob.name || 'archivo').split(/[/\\]/).pop() || 'archivo';
  const extension = name.split('.').pop().toLowerCase();
  const blobType = fileOrBlob.type.split(';')[0].trim().toLowerCase();
  if (blobType === 'image/svg+xml' || ['svg', 'svgz'].includes(extension)) {
    throw new Error('Usa PNG, JPG, WebP, GIF o AVIF para las imágenes.');
  }
  const inferredType = Object.hasOwn(MEDIA_TYPES, extension) ? MEDIA_TYPES[extension] : 'application/octet-stream';
  const contentType = blobType && blobType !== 'application/octet-stream' ? blobType : inferredType;
  const isImage = contentType.startsWith('image/');
  const isVideo = contentType.startsWith('video/');
  const folder = options.folder || (isVideo ? 'blog-media' : (isImage ? 'blog-images' : 'blog-files'));

  await preparePreviewMedia();
  const cache = await caches.open(MEDIA_CACHE);
  const storageId = crypto.randomUUID();
  const url = MEDIA_PREFIX + storageId;
  const path = `${folder}/${storageId}`;
  const item = { name, fullPath: path, path, url, size: fileOrBlob.size, contentType, updated: new Date().toISOString() };
  const downloadName = encodeURIComponent(name).replace(/['()*]/g, char => `%${char.charCodeAt(0).toString(16)}`);
  await cache.put(url, new Response(fileOrBlob, { headers: {
    'Content-Length': String(fileOrBlob.size),
    'Content-Type': contentType,
    'Content-Disposition': `attachment; filename*=UTF-8''${downloadName}`,
    [MEDIA_METADATA]: encodeURIComponent(JSON.stringify(item)),
  } }));
  return { ...item, success: true, storageId, folder, isImage, isVideo, compressed: false };
}

async function uploadFromUrl(value, filename = '', options = {}) {
  const existingPath = localMediaPath(value);
  if (existingPath) {
    const item = await readMediaItem(await caches.open(MEDIA_CACHE), existingPath);
    if (!item) throw new Error('El archivo local ya no está disponible.');
    return { ...item, success: true };
  }
  if (!/^https?:\/\//i.test(value)) throw new Error('La URL no es válida.');
  const response = await fetch(value, { mode: 'cors', credentials: 'omit' });
  if (!response.ok) throw new Error(`No se pudo descargar la URL (${response.status}).`);
  const file = await response.blob();
  if (!filename) {
    try { filename = decodeURIComponent(new URL(response.url || value).pathname.split('/').pop()); } catch { /* usar el nombre genérico */ }
  }
  return uploadMedia(file, filename, options);
}

async function listLocalMedia(path) {
  const cache = await caches.open(MEDIA_CACHE);
  const requests = await cache.keys();
  const records = await Promise.all(requests.map(request => readMediaItem(cache, request)));
  const items = [];
  const prefixes = new Set();
  const prefix = path ? `${path}/` : '';
  for (const record of records) {
    if (!record?.fullPath.startsWith(prefix)) continue;
    const child = record.fullPath.slice(prefix.length);
    const slash = child.indexOf('/');
    if (slash === -1) items.push(record);
    else prefixes.add(prefix + child.slice(0, slash));
  }
  return { items, prefixes };
}

async function deleteMediaByPath(path) {
  const id = path?.split('/').pop();
  if (!MEDIA_ID.test(id)) return false;
  const cache = await caches.open(MEDIA_CACHE);
  const url = MEDIA_PREFIX + id;
  const item = await readMediaItem(cache, url);
  return item?.fullPath === path && await cache.delete(url);
}

async function deleteMediaByUrl(value) {
  const path = localMediaPath(value);
  return path ? (await caches.open(MEDIA_CACHE)).delete(path) : false;
}

async function cleanOrphanMedia(activeUrls = new Set()) {
  const cache = await caches.open(MEDIA_CACHE);
  const requests = await cache.keys();
  const active = new Set(Array.from(activeUrls, localMediaPath));
  const overlayContents = JSON.stringify(readOverlays());
  for (const [url] of overlayContents.matchAll(/\/_editor-beta-media\/[a-f0-9-]{36}\b/gi)) active.add(url);

  const unused = requests.map(request => localMediaPath(request.url)).filter(path => path && !active.has(path));
  const results = await Promise.allSettled(unused.map(path => cache.delete(path)));
  return {
    success: true,
    deletedCount: results.filter(result => result.status === 'fulfilled' && result.value).length,
    errors: results.filter(result => result.status === 'rejected').map(result => result.reason),
  };
}

function removePrivateSourceCache(source) {
  const cached = source?.getLocalPosts?.();
  if (Array.isArray(cached) && cached.some(post => post?.isPrivate)) {
    localStorage.setItem(SOURCE_CACHE_KEY, JSON.stringify(cached.filter(post => !post?.isPrivate)));
  }
}

export async function createPreviewDataService(original) {
  // El lector original guarda su caché usando this.storageKey.
  const source = original && Object.assign(Object.create(original), {
    storageKey: SOURCE_CACHE_KEY,
    async getPosts(options) {
      try {
        return await original.getPosts.call(this, options);
      } finally {
        removePrivateSourceCache(this);
      }
    },
  });
  const originalsById = new Map();
  const isConnectedAdmin = async () => Boolean(await source?.isAdmin());

  function rememberOriginal(post) {
    originalsById.set(post.id, { ...post });
    return post;
  }

  async function requireOriginalAccess(id, overlay, privateSource = false) {
    const requiresAdmin = Boolean(privateSource || overlay?.requiresAdmin || originalsById.get(id)?.isPrivate);
    if (requiresAdmin && !await isConnectedAdmin()) throw new Error('Inicia sesión para editar esta entrada privada.');
    return requiresAdmin;
  }

  return {
    auth: source?.auth || null,
    authReady: source?.authReady || Promise.resolve(null),
    getCurrentUser: async () => await source?.getCurrentUser() || null,
    isAdmin: async () => true,
    isConnectedAdmin,
    async signIn(email, password) {
      if (!source?.auth) throw new Error('Firebase Auth no está disponible.');
      return source.signIn(email, password);
    },
    async signOut() {
      try {
        await source?.signOut();
      } finally {
        removePrivateSourceCache(source);
      }
    },

    async getPosts(options) {
      const originals = await source?.getPosts(options) || [];
      const connected = await isConnectedAdmin();
      const posts = new Map();
      for (const post of originals) {
        if (post && (!post.isPrivate || connected)) posts.set(post.id, rememberOriginal(post));
      }
      for (const [id, record] of readOverlays()) {
        if (record.deleted) posts.delete(id);
        else if (!record.requiresAdmin || connected) posts.set(id, record.post);
      }
      const list = [...posts.values()];
      return source ? source.sortPosts(list) : list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },

    async getPostById(id) {
      if (!id) return null;
      const overlay = readOverlay(id);
      if (overlay?.deleted) return null;
      if (overlay?.post && (!overlay.requiresAdmin || await isConnectedAdmin())) return overlay.post;
      const post = await source?.getPostById(id);
      return post && (!post.isPrivate || await isConnectedAdmin()) ? rememberOriginal(post) : null;
    },

    async savePost(post) {
      const id = post.id || `post_${crypto.randomUUID()}`;
      const overlay = readOverlay(id);
      const requiresAdmin = await requireOriginalAccess(id, overlay, post.betaPrivateSource === true);
      const saved = { ...originalsById.get(id), ...overlay?.post, ...post, id };
      if (requiresAdmin) saved.betaPrivateSource = true;
      saved.updatedAt = new Date().toISOString();
      saved.createdAt = saved.createdAt?.toDate?.().toISOString() || saved.createdAt || saved.updatedAt;
      localStorage.setItem(OVERLAY_KEY_PREFIX + id, JSON.stringify({ post: saved, requiresAdmin }));
      return saved;
    },

    async deletePost(id) {
      if (!id) return false;
      const requiresAdmin = await requireOriginalAccess(id, readOverlay(id));
      localStorage.setItem(OVERLAY_KEY_PREFIX + id, JSON.stringify({ deleted: true, requiresAdmin }));
      return true;
    },

    uploadMedia,
    uploadImage: (file, name = 'image.png') => uploadMedia(file, name),
    uploadFromUrl,
    async listMedia(path = '') {
      const { items, prefixes } = await listLocalMedia(path);
      if (source?.storage && await isConnectedAdmin()) {
        try {
          const cloud = await source.listMedia(path);
          if (cloud.success) {
            items.push(...cloud.items.map(item => ({ ...item, readOnly: true })));
            cloud.prefixes.forEach(prefix => prefixes.add(prefix));
          }
        } catch (error) {
          console.warn('No se pudieron leer los archivos de Firebase:', error);
        }
      }
      return { success: true, items, prefixes: [...prefixes] };
    },
    deleteMediaByPath,
    deleteMediaByUrl,
    cleanOrphanMedia,
  };
}

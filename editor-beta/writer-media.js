const IMAGE_FOLDER = 'blog-images';
const DOCUMENT_FOLDER = 'blog-files';
const OWNER_KEY = 'asir_writer_media_owner_v1';
const LOCK_NAME = 'asir-writer-media-v1';
const MANAGED_PATH = /^(?:blog-images|blog-files)\/\d+_[a-z0-9]{0,5}_writer-([a-f0-9]{32})_[\w.-]+$/;
const PRIVATE_MEDIA_PREFIX = '/_blog-media/file/';
const MAX_DOCUMENT_SIZE = 8 * 1024 * 1024;
const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif' };

function* storagePaths(text) {
  // The generated filenames are ASCII. Include encoded object paths in Firebase URLs,
  // plain Storage paths and gs:// references independently of download token or markup.
  for (const [, folder, name] of text.matchAll(/(blog-images|blog-files)(?:\/|%2f|\\\/)((?:[\w.-]|%[a-f0-9]{2})+)/gi)) {
    try { yield `${folder.toLowerCase()}/${decodeURIComponent(name)}`; } catch { /* invalid object encoding */ }
  }
}

function collectPaths(value, paths, seen = new WeakSet()) {
  if (typeof value === 'string') {
    for (const path of storagePaths(value)) paths.add(path);
  } else if (value && typeof value === 'object' && !seen.has(value)) {
    seen.add(value);
    for (const item of Object.values(value)) collectPaths(item, paths, seen);
  }
}

function readOwner(create = false) {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner !== null) {
    if (!/^[a-f0-9]{32}$/.test(owner)) throw new Error('No se pudo verificar la propiedad de los archivos de Writer.');
    return owner;
  }
  if (!create) return null;
  const id = crypto.randomUUID().replaceAll('-', '');
  localStorage.setItem(OWNER_KEY, id);
  return id;
}

export function createWriterMedia(service, {
  getDrafts, getCurrentBlocks, getCurrentCover, draftsStorageKey = 'asir_editor_drafts_v2',
}) {
  function collectBrowserPaths(paths) {
    try {
      const storedDrafts = JSON.parse(localStorage.getItem(draftsStorageKey) ?? '[]');
      const drafts = getDrafts();
      const blocks = getCurrentBlocks();
      if (!Array.isArray(storedDrafts) || !Array.isArray(drafts) || !Array.isArray(blocks)) {
        throw new Error('Formato de borradores no válido.');
      }
      collectPaths([storedDrafts, drafts, blocks, getCurrentCover()], paths);

      const keys = ['asir_editor_draft', 'asir_active_lab_editing', 'asir_lab_saved_result',
        'cyberlab6_project', 'cyberlab6_project_beta_private'];
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (key?.startsWith('asir_editor_beta_post:')) keys.push(key);
      }
      for (const key of keys) {
        const raw = localStorage.getItem(key);
        if (raw !== null) collectPaths(JSON.parse(raw), paths);
      }
    } catch (error) {
      throw new Error('No se pudieron verificar los borradores y laboratorios del navegador.', { cause: error });
    }
  }

  async function upload(asset, file) {
    if (!service.isFirebaseReady || !service.storage) throw new Error('Firebase Storage no está disponible.');
    const { blob } = asset;
    if (!(blob instanceof Blob) || !blob.size || !Object.hasOwn(EXTENSIONS, blob.type)) {
      throw new Error('Una imagen de Writer tiene un formato no admitido.');
    }
    const ext = EXTENSIONS[blob.type];
    const name = String(asset.name || file?.name || 'imagen').split(/[/\\]/).at(-1)
      .replace(/\.[^.]+$/, '').replace(/[^\w.-]/g, '_').slice(0, 100) || 'imagen';
    const owner = readOwner(true);
    const uploaded = await service.uploadMedia(blob, `writer-${owner}_${name}.${ext}`, {
      folder: IMAGE_FOLDER,
      maxEdge: 1600,
      quality: 0.82,
      preserveTransparency: true,
      cacheControl: 'public,max-age=31536000,immutable',
      customMetadata: { writerImportOwner: owner },
    });
    if (!uploaded.success || !uploaded.url) throw new Error('No se pudo guardar una imagen en Firebase Storage.');
    return uploaded;
  }

  function withMediaLock(run) {
    return navigator.locks ? navigator.locks.request(LOCK_NAME, run) : run();
  }

  async function uploadDocument(blob, originalName, apply) {
    if (!service.isFirebaseReady || !service.storage) throw new Error('Firebase Storage no está disponible.');
    if (!(blob instanceof Blob) || !blob.size || typeof originalName !== 'string' || !originalName.trim()) {
      throw new Error('Selecciona un archivo válido.');
    }
    if (blob.size > MAX_DOCUMENT_SIZE) throw new Error('El archivo supera el límite de 8 MiB.');
    if (typeof apply !== 'function') throw new Error('No se puede añadir el archivo al borrador.');
    return withMediaLock(async () => {
      const owner = readOwner(true);
      const name = originalName.replace(/[^\w.-]/g, '_').slice(0, 350);
      const uploaded = await service.uploadMedia(blob, `writer-${owner}_${name}`, {
        folder: DOCUMENT_FOLDER,
        privateMedia: true,
        downloadName: originalName,
        customMetadata: { writerImportOwner: owner },
      });
      const { url } = uploaded;
      if (!uploaded.success || !url?.startsWith(`${PRIVATE_MEDIA_PREFIX}${DOCUMENT_FOLDER}/`) ||
          MANAGED_PATH.exec(url.slice(PRIVATE_MEDIA_PREFIX.length))?.[1] !== owner) {
        throw new Error('No se pudo guardar el archivo en Firebase Storage.');
      }
      const reference = { name: originalName, url, size: blob.size };
      apply(reference);
      return reference;
    });
  }

  function withImport(task) {
    const run = async () => {
      const pending = [];
      try {
        return await task((asset, file) => {
          const request = upload(asset, file);
          pending.push(request);
          return request;
        });
      } finally {
        // A rejected batch can leave sibling uploads running.
        await Promise.allSettled(pending);
      }
    };
    return withMediaLock(run);
  }

  async function cleanOrphanMedia() {
    if (!navigator.locks) throw new Error('Este navegador no puede coordinar la limpieza de archivos entre pestañas.');
    if (!service.isFirebaseReady || !service.storage || !service.db) {
      throw new Error('Firebase Storage y Firestore deben estar disponibles para limpiar los archivos.');
    }
    return navigator.locks.request(LOCK_NAME, async () => {
      await service.requireAdmin();
      const result = { success: true, deletedCount: 0, retainedCount: 0, errors: [] };
      const owner = readOwner();
      if (!owner) return result;
      const listings = await Promise.all([IMAGE_FOLDER, DOCUMENT_FOLDER].map(folder => service.storage.ref(folder).listAll()));
      const candidates = listings.flatMap(({ items }) => items).filter(item => MANAGED_PATH.exec(item.fullPath)?.[1] === owner);
      const paths = new Set();
      collectBrowserPaths(paths);
      const verified = [];
      for (const item of candidates) {
        if (paths.has(item.fullPath)) continue;
        try {
          const metadata = await item.getMetadata();
          if (metadata.customMetadata?.writerImportOwner === owner) verified.push(item);
        } catch (error) {
          result.errors.push(error);
        }
      }

      if (verified.length) {
        try {
          const snapshot = await service.db.collection('posts').get({ source: 'server' });
          if (snapshot.metadata?.fromCache !== false || snapshot.metadata.hasPendingWrites !== false) {
            throw new Error('La consulta no contiene datos confirmados por el servidor.');
          }
          for (const doc of snapshot.docs) collectPaths(doc.data(), paths);
          if (service.callPracticePages) collectPaths((await service.callPracticePages('references')).pages, paths);
          collectPaths(JSON.parse(localStorage.getItem('portfolio-topic-pages-live-v1:draft') || 'null'), paths);
        } catch (error) {
          throw new Error('No se pudieron verificar todas las entradas de Firestore.', { cause: error });
        }
        collectBrowserPaths(paths);

        for (const item of verified) {
          if (paths.has(item.fullPath)) continue;
          try {
            await item.delete();
            result.deletedCount++;
          } catch (error) {
            result.errors.push(error);
          }
        }
      }

      result.retainedCount = candidates.length - result.deletedCount;
      result.success = result.errors.length === 0;
      return result;
    });
  }

  return {
    withImport,
    upload: (asset, file) => withImport(upload => upload(asset, file)),
    uploadDocument,
    isWriterMedia: value => typeof value === 'string' && [...storagePaths(value)].some(path => MANAGED_PATH.test(path)),
    cleanOrphanMedia,
  };
}

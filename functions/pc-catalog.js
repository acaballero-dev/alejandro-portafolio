const objectPath = 'pc-virtual/catalogo.json';
const route = '/pc-virtual/catalogo-publico.json';
const maxBytes = 6 * 1024 * 1024;
const allowedAttachment = /\.(?:pdf|odt|docx?|odp|pptx?|ods|xlsx?|txt|zip)$/i;

function validPath(value) {
  if (typeof value !== 'string' || value.length > 1024) return false;
  const parts = value.split('/');
  return parts.length <= 24 && parts[0] !== 'Del equipo' &&
    parts.every(part => part && part !== '.' && part !== '..' && !/[\\\u0000-\u001f\u007f]/.test(part));
}

function validAttachment(url, bucketName) {
  if (typeof url !== 'string' || url.length > 2048) return false;
  const params = new URLSearchParams(url.includes('?') ? url.slice(url.indexOf('?') + 1) : '');
  const token = params.get('token');
  if (!token || !/^[a-z0-9_-]{1,256}$/i.test(token)) return false;
  const sameOrigin = /^\/_blog-media\/public-file\/blog-files\/[a-z0-9_-][a-z0-9_.-]{0,511}\?/i;
  if (sameOrigin.test(url)) {
    return url === url.split('?')[0] + '?token=' + token ||
      url === url.split('?')[0] + '?token=' + token + '&download=1';
  }
  const storage = 'https://firebasestorage.googleapis.com/v0/b/' + encodeURIComponent(bucketName) + '/o/';
  if (!url.startsWith(storage)) return false;
  const objectName = url.slice(storage.length, url.indexOf('?'));
  return /^blog-files%2f[a-z0-9_-][a-z0-9_.-]{0,511}$/i.test(objectName) &&
    params.get('alt') === 'media' && params.size === 2;
}

function readCatalog(data, bucketName) {
  const catalog = JSON.parse(data.toString('utf8'));
  if (!Array.isArray(catalog?.directories) || !Array.isArray(catalog.files) ||
      catalog.directories.length + catalog.files.length > 2500) throw new Error('Índice del PC no válido');
  const folders = new Set();
  for (const directory of catalog.directories) {
    if (!validPath(directory)) throw new Error('Ruta de carpeta no válida');
    let path = '';
    for (const part of directory.split('/')) {
      path = path ? path + '/' + part : part;
      folders.add(path);
    }
  }
  const files = new Map();
  for (const entry of catalog.files) {
    const { path, content, url } = entry || {};
    if (!validPath(path) || files.has(path)) throw new Error('Ruta de archivo no válida');
    if (/\.py$/i.test(path)) {
      if (typeof content !== 'string' || content.length > 700000 ||
          Buffer.from(content, 'base64').toString('base64') !== content) throw new Error('Contenido Python no válido');
      files.set(path, { path, content });
    } else {
      if (!allowedAttachment.test(path) || !validAttachment(url, bucketName)) throw new Error('Adjunto no válido');
      files.set(path, { path, url });
    }
    let folder = path;
    while (folder.includes('/')) {
      folder = folder.slice(0, folder.lastIndexOf('/'));
      folders.add(folder);
    }
  }
  if ([...files.keys()].some(path => folders.has(path))) throw new Error('Rutas de archivo y carpeta solapadas');
  return { directories: [...folders], files: [...files.values()] };
}

function createPcCatalogHandler(bucket) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.set('Cross-Origin-Resource-Policy', 'same-origin');
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.set('Allow', 'GET, HEAD').status(405).end();
    try {
      let metadata;
      try {
        [metadata] = await bucket.file(objectPath).getMetadata();
      } catch (error) {
        if (Number(error.code) === 404) return res.json({ directories: [], files: [] });
        throw error;
      }
      const size = Number(metadata.size);
      if (!Number.isSafeInteger(size) || size <= 0 || size > maxBytes || metadata.contentEncoding ||
          !/^application\/json(?:\s*;|$)/i.test(metadata.contentType || '')) throw new Error('Objeto de catálogo no válido');
      const [data] = await bucket.file(objectPath, { generation: metadata.generation }).download();
      if (data.length !== size) throw new Error('Tamaño de catálogo no válido');
      return res.json(readCatalog(data, bucket.name));
    } catch (error) {
      console.error('Error al leer el catálogo del PC:', error.message);
      return res.status(503).json({ error: 'No se pudo cargar la carpeta de Lenguaje de marcas.' });
    }
  };
}

module.exports = { createPcCatalogHandler, route };

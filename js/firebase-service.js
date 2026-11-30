// Capa de Datos Híbrida: Firebase Firestore con Fallback Automático a LocalStorage

const BLOG_MEDIA_FOLDERS = ["blog-images", "blog-media", "blog-files"];
const BLOG_MEDIA_ROOT = "/_blog-media";
const BLOG_MEDIA_FILE = `${BLOG_MEDIA_ROOT}/file/`;
const BLOG_MEDIA_PATH = /^(?:blog-images|blog-media|blog-files)\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,511}$/;
const BLOG_MEDIA_LINK = /(?<![^\s"'(<\[=])\/_blog-media\/file\/((?:blog-images|blog-media|blog-files)\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,511})(?![\w.%/?#-])/g;
const ABSOLUTE_BLOG_LINK = /https?:\/\/[^\s"'<>()[\]{}]+/gi;

function mapBlogMediaStrings(value, transform) {
  if (typeof value === "string") return transform(value);
  if (Array.isArray(value)) return value.map((item) => mapBlogMediaStrings(item, transform));
  if (value && (value.constructor?.name === "Object" || Object.getPrototypeOf(value) === null)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, mapBlogMediaStrings(item, transform)]));
  }
  return value;
}

function mapPostMedia(post, transform) {
  if (!post?.properties || typeof post.properties !== "object") return mapBlogMediaStrings(post, transform);
  const { statement, attachments, ...metadata } = post.properties;
  const media = {};
  if (statement) media.statement = statement;
  if (attachments) media.attachments = attachments;
  const mapped = mapBlogMediaStrings({ ...post, properties: media }, transform);
  mapped.properties = { ...mapBlogMediaStrings(metadata, value => value), ...mapped.properties };
  return mapped;
}

class BlogDataService {
  constructor() {
    this.isFirebaseReady = false;
    this.db = null;
    this.storage = null;
    this.auth = null;
    this.authReady = Promise.resolve(null);
    this.storageKey = "asir_portfolio_posts";
    this.initFirebase();
    if (this.usesPublicPostCache()) this.getLocalPosts();
  }

  initFirebase() {
    const cfg = window.PORTFOLIO_CONFIG ? window.PORTFOLIO_CONFIG.firebase : null;
    if (cfg && cfg.apiKey && cfg.projectId && window.firebase) {
      try {
        if (!firebase.apps.length) {
          firebase.initializeApp(cfg);
        }
        this.db = firebase.firestore();
        if (typeof firebase.storage === "function") {
          this.storage = firebase.storage();
          console.log("?? Firebase Storage conectado con �xito.");
        }
        if (typeof firebase.auth === "function") {
          this.auth = firebase.auth();
          this.authReady = new Promise((resolve) => {
            const unsubscribe = this.auth.onAuthStateChanged(
              (user) => { resolve(user || null); unsubscribe(); },
              () => resolve(null)
            );
          });
        }
        this.isFirebaseReady = true;
        console.log("🔥 Firebase Firestore conectado con éxito.");
      } catch (e) {
        console.warn("⚠️ Error inicializando Firebase. Usando almacenamiento local:", e);
        this.isFirebaseReady = false;
      }
    } else {
      console.log("💾 Modo almacenamiento local activo.");
    }
  }

  toMillis(value) {
    if (!value) return 0;
    if (typeof value.toMillis === "function") return value.toMillis();
    if (typeof value.toDate === "function") return value.toDate().getTime();
    const millis = new Date(value).getTime();
    return Number.isNaN(millis) ? 0 : millis;
  }

  sortPosts(posts) {
    return posts.sort((a, b) => this.toMillis(b.createdAt) - this.toMillis(a.createdAt));
  }

  async getCurrentUser() {
    if (!this.auth) return null;
    await this.authReady;
    return this.auth.currentUser || null;
  }

  async isAdmin() {
    const user = await this.getCurrentUser();
    const adminEmail = window.PORTFOLIO_CONFIG && window.PORTFOLIO_CONFIG.adminEmail;
    return Boolean(user && user.emailVerified && adminEmail && user.email &&
      user.email.toLowerCase() === String(adminEmail).toLowerCase());
  }

  async signIn(email, password) {
    if (!this.auth) throw new Error("Firebase Auth no está disponible.");
    await this.auth.signInWithEmailAndPassword(String(email || "").trim(), password);
    if (!await this.isAdmin()) {
      await this.auth.signOut();
      throw new Error("Esta cuenta no tiene permisos de administración.");
    }
    return this.auth.currentUser;
  }

  async signOut() {
    if (!this.auth) return;
    const pending = this.privateMediaSession?.pending;
    this.privateMediaSession = null;
    await this.auth.signOut();
    if (!this.isFirebaseReady) return;
    await pending?.catch(() => {});
    try {
      const response = await fetch(`${BLOG_MEDIA_ROOT}/session`, { method: "DELETE", credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error("No se pudo cerrar la sesión de archivos privados.");
    } catch (error) {
      console.warn("No se pudo cerrar la sesión de archivos privados:", error);
    }
  }

  async requireAdmin() {
    if (this.isFirebaseReady && !await this.isAdmin()) {
      throw new Error("No autorizado. Inicia sesión como administrador.");
    }
  }

  async callPracticePages(action, payload = {}) {
    await this.requireAdmin();
    const user = await this.getCurrentUser();
    const project = window.PORTFOLIO_CONFIG?.firebase?.projectId;
    if (!user || !project) throw new Error('Inicia sesión en el editor para gestionar las páginas.');
    const response = await fetch(`https://europe-west1-${project}.cloudfunctions.net/managePracticePages`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await user.getIdToken() },
      body: JSON.stringify({ data: { action, ...payload } }),
    });
    const value = await response.json();
    if (!response.ok || value.error) throw new Error(value.error?.message || 'No se pudo guardar la página. El borrador sigue en este navegador.');
    return value.result;
  }

  requiresServerValidation(post) {
    const legacy = ['status', 'difficulty', 'requirements', 'resources', 'statement', 'attachments'];
    return Object.hasOwn(post || {}, 'slug') || Boolean(post?.properties && Object.keys(post.properties).some(key => !legacy.includes(key)));
  }

  async commitPost(post, expectedVersion) {
    await this.requireAdmin();
    const user = await this.getCurrentUser();
    const project = window.PORTFOLIO_CONFIG?.firebase?.projectId;
    if (!user || !project || !this.isFirebaseReady) throw new Error("Inicia sesión para guardar la entrada en Firebase.");
    const response = await fetch(`https://europe-west1-${project}.cloudfunctions.net/saveBlogPost`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + await user.getIdToken() },
      body: JSON.stringify({ data: { post, expectedVersion: expectedVersion ?? null } }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.error) throw new Error(result.error?.message || "No se pudo guardar la entrada.");
    const saved = result.result?.post;
    if (!saved || saved.id !== post.id) throw new Error("El servidor no confirmó el guardado. Tus cambios siguen en el borrador.");
    return saved;
  }

  usesPublicPostCache() {
    const config = window.PORTFOLIO_CONFIG?.firebase;
    return this.isFirebaseReady || Boolean(config?.apiKey && config.projectId);
  }

  storeLocalPosts(posts) {
    const visible = this.usesPublicPostCache() ? posts.filter((post) => post?.isPrivate === false) : posts;
    this.postCacheRevision = (this.postCacheRevision || 0) + 1;
    try { localStorage.setItem(this.storageKey, JSON.stringify(visible)); }
    catch (error) { console.warn("No se pudo guardar la caché de entradas:", error); }
  }

  // Obtener todos los posts
  async getPosts(options = {}) {
    const includePrivate = !options.publicOnly && await this.isAdmin();
    const requirePrivate = options.requireServer && options.includePrivate && !options.publicOnly;
    if (requirePrivate && !includePrivate) {
      throw new Error("Inicia sesión como administrador para consultar todas las entradas.");
    }
    const revision = this.postCacheRevision;

    if (this.isFirebaseReady && this.db) {
      try {
        let query = this.db.collection("posts");
        if (!includePrivate) query = query.where("isPrivate", "==", false);
        const snapshot = await query.get({ source: "server" });
        if (snapshot.metadata?.fromCache || snapshot.metadata?.hasPendingWrites) {
          throw new Error("La consulta no contiene entradas confirmadas por el servidor.");
        }
        const posts = [];
        snapshot.forEach((doc) => {
          posts.push({ ...doc.data(), id: doc.id });
        });
        this.sortPosts(posts);
        if (revision === this.postCacheRevision) this.storeLocalPosts(posts);
        if (includePrivate && await this.isAdmin()) return posts;
        if (requirePrivate) throw new Error("La sesión de administrador ha terminado.");
        return posts.filter((post) => post.isPrivate === false);
      } catch (err) {
        if (options.requireServer) throw err;
        console.warn("Error leyendo de Firestore, usando caché local:", err);
      }
    } else if (options.requireServer) {
      throw new Error("Firestore no está disponible.");
    }

    const local = this.getLocalPosts();
    if (local.length) return this.sortPosts(!includePrivate ? local.filter((post) => post?.isPrivate !== true) : local);

    // Si aún no hay posts creados, cargamos los ejemplos de laboratorio
    if (this.usesPublicPostCache()) return [];
    const samples = this.getDefaultSamplePosts();
    this.storeLocalPosts(samples);
    return samples;
  }

  // Obtener un post por ID
  async getPostById(id) {
    if (!id) return null;
    await this.getCurrentUser();
    if (this.isFirebaseReady && this.db) {
      try {
        const doc = await this.db.collection("posts").doc(id).get({ source: "server" });
        if (doc.metadata?.fromCache || doc.metadata?.hasPendingWrites) return null;
        if (!doc.exists) {
          this.evictCachedPost(id);
          return null;
        }
        const post = { ...doc.data(), id: doc.id };
        if (post.isPrivate === false) return post;
        this.evictCachedPost(id);
        return await this.isAdmin() ? post : null;
      } catch (err) {
        if (err.code === "permission-denied") this.evictCachedPost(id);
        console.warn("Error leyendo post de Firestore:", err);
        return null;
      }
    }

    if (this.usesPublicPostCache()) return null;
    const posts = await this.getPosts();
    return posts.find((p) => p.id === id) || null;
  }

  // Guardar o Actualizar un post
  async savePost(post) {
    await this.requireAdmin();
    if (this.usesPublicPostCache() && (!this.isFirebaseReady || !this.db)) throw new Error("Firestore no está disponible.");
    if (!post.id) {
      post.id = "post_" + Date.now();
    }
    // Guardar en Firestore si está conectado
    if (this.isFirebaseReady && this.db) {
      try {
        const current = await this.db.collection('posts').doc(post.id).get({ source: 'server' });
        const stamp = post.updatedAt ?? (current.exists ? current.data().updatedAt : null);
        const seconds = stamp?.seconds ?? stamp?._seconds;
        const nanoseconds = stamp?.nanoseconds ?? stamp?._nanoseconds;
        const version = !current.exists ? null : Number.isInteger(seconds) && Number.isInteger(nanoseconds)
          ? JSON.stringify({ seconds, nanoseconds }) : stamp == null ? '' : JSON.stringify(stamp);
        post = post.isPrivate ? await this.preparePrivateMedia(post) : await this.preparePublicMedia(post);
        post = await this.commitPost(post, version);
        console.log("Post guardado en Firestore:", post.id);
      } catch (err) {
        console.error("Error guardando en Firestore:", err);
        throw err;
      }
    } else {
      post.updatedAt = new Date().toISOString();
      if (!post.createdAt) post.createdAt = post.updatedAt;
    }

    const localPosts = this.getLocalPosts().filter((entry) => entry.id !== post.id);
    if (!this.usesPublicPostCache() || post.isPrivate === false) localPosts.unshift(post);
    this.storeLocalPosts(localPosts);
    return post;
  }

  async changePostPrivacy(original) {
    const next = { ...original, isPrivate: !original.isPrivate };
    if (!this.isFirebaseReady || !this.db) return this.savePost(next);
    await this.requireAdmin();
    const prepared = next.isPrivate ? await this.preparePrivateMedia(next) : await this.preparePublicMedia(next);
    const ref = this.db.collection("posts").doc(original.id);
    const saved = this.requiresServerValidation(prepared)
      ? await this.commitPost(prepared, original.updatedAt == null ? '' : JSON.stringify(original.updatedAt))
      : await this.db.runTransaction(async transaction => {
      const document = await transaction.get(ref);
      const current = document.exists ? document.data() : null;
      if (!current || JSON.stringify(current.updatedAt) !== JSON.stringify(original.updatedAt) ||
          current.isPrivate !== original.isPrivate) {
        throw new Error("La entrada cambió. Actualiza la lista antes de cambiar su visibilidad.");
      }
      const patch = {
        isPrivate: next.isPrivate,
        updatedAt: new Date(Math.max(Date.now(), this.toMillis(current.updatedAt) + 1)).toISOString()
      };
      for (const key of ["blocks", "content", "coverImage", "description", "toc", "properties"]) {
        if (JSON.stringify(original[key]) !== JSON.stringify(prepared[key])) patch[key] = prepared[key];
      }
      transaction.update(ref, patch);
      return { ...current, ...patch, id: original.id };
    });
    const local = this.getLocalPosts().filter(post => post.id !== original.id);
    if (saved.isPrivate === false) local.unshift(saved);
    this.storeLocalPosts(local);
    return saved;
  }

  // Eliminar un post
  async deletePost(id) {
    await this.requireAdmin();
    if (this.usesPublicPostCache() && (!this.isFirebaseReady || !this.db)) throw new Error("Firestore no está disponible.");
    if (this.isFirebaseReady && this.db) {
      try {
        await this.db.collection("posts").doc(id).delete();
      } catch (err) {
        console.error("Error eliminando en Firestore:", err);
        throw err;
      }
    }

    this.evictCachedPost(id);
    return true;
  }

  mediaStoragePath(value) {
    if (typeof value !== "string") return "";
    let path = value;
    if (value.startsWith(BLOG_MEDIA_FILE)) {
      path = value.slice(BLOG_MEDIA_FILE.length);
    } else if (/^https:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        const bucket = window.PORTFOLIO_CONFIG?.firebase?.storageBucket;
        if (!bucket || url.username || url.password || url.port) return "";
        const parts = url.pathname.split("/");
        if (url.hostname === "firebasestorage.googleapis.com" && parts[1] === "v0" && parts[2] === "b" && parts[3] === bucket && parts[4] === "o") {
          path = decodeURIComponent(parts.slice(5).join("/"));
        } else if (url.hostname === "storage.googleapis.com" && parts[1] === bucket) {
          path = decodeURIComponent(parts.slice(2).join("/"));
        } else return "";
      } catch {
        return "";
      }
    }
    return BLOG_MEDIA_PATH.exec(path)?.[0] === path ? path : "";
  }

  async requestPrivateMedia(path, user, body) {
    const headers = { Authorization: `Bearer ${await user.getIdToken()}` };
    if (body) headers["Content-Type"] = "application/json";
    const response = await fetch(`${BLOG_MEDIA_ROOT}${path}`, {
      method: "POST", credentials: "same-origin", cache: "no-store", headers, body: body && JSON.stringify(body)
    });
    if (!response.ok) throw new Error("No se pudo autorizar el acceso al archivo del blog.");
    return response.json();
  }

  async ensurePrivateMediaSession() {
    if (!await this.isAdmin()) throw new Error("Inicia sesión como administrador para ver los archivos privados.");
    const user = await this.getCurrentUser();
    if (!user) throw new Error("La sesión de administrador ha terminado.");
    const session = this.privateMediaSession;
    if (session?.uid === user.uid && (session.pending || session.expiresAt > Date.now() + 30000)) return session.pending;

    const next = { uid: user.uid, expiresAt: 0 };
    this.privateMediaSession = next;
    next.pending = this.requestPrivateMedia("/session", user).then(({ expiresIn }) => {
      if (!Number.isFinite(expiresIn) || expiresIn <= 0) throw new Error("Sesión de archivos privados no válida.");
      next.expiresAt = Date.now() + expiresIn * 1000;
    }).finally(() => { next.pending = null; });
    return next.pending;
  }

  async preparePrivateMedia(post) {
    if (!this.isFirebaseReady || !post) return post;
    let needsSession = false;
    const prepared = mapPostMedia(post, (text) => {
      const result = post.isPrivate === true ? text.replace(ABSOLUTE_BLOG_LINK, (link) => {
        const path = this.mediaStoragePath(link);
        return path ? `${BLOG_MEDIA_FILE}${path}` : link;
      }) : text;
      if (!needsSession) needsSession = !result.matchAll(BLOG_MEDIA_LINK).next().done;
      return result;
    });
    if (needsSession) await this.ensurePrivateMediaSession();
    return prepared;
  }

  async preparePublicMedia(post) {
    const paths = new Set();
    const prepared = mapPostMedia(post, (text) => {
      if (this.isFirebaseReady) for (const [, path] of text.matchAll(BLOG_MEDIA_LINK)) paths.add(path);
      return text;
    });
    if (!paths.size) return prepared;
    await this.requireAdmin();
    if (!this.storage) throw new Error("Firebase Storage no está disponible.");

    const urls = new Map();
    for (const path of paths) {
      let url;
      try {
        url = await this.storage.ref(path).getDownloadURL();
      } catch (error) {
        if (error.code !== "storage/no-download-url") throw error;
        const user = await this.getCurrentUser();
        if (!user) throw new Error("La sesión de administrador ha terminado.");
        ({ url } = await this.requestPrivateMedia("/token", user, { path }));
      }
      if (!url?.startsWith("https://") || this.mediaStoragePath(url) !== path || !new URL(url).searchParams.get("token")) {
        throw new Error("Firebase Storage no devolvió una URL de publicación válida.");
      }
      urls.set(path, url);
    }
    return mapPostMedia(prepared, (text) => text.replace(BLOG_MEDIA_LINK, (link, path) => urls.get(path)));
  }

  // Subir imagen, vídeo o documento a Firebase Storage (hasta 50MB)
  // ==========================================================================
  // Compresión de imágenes en el navegador (Canvas → WebP/JPEG).
  // Se aplica antes de subir cualquier imagen a Storage: recorta el lado
  // largo a 1920px y comprime a calidad 0.85. Ahorra ~70% de espacio.
  // ==========================================================================
  async compressImageForUpload(fileOrBlob, options = {}) {
    try {
      const type = String(fileOrBlob.type || "");
      const name = String(options.filename || "");
      const isRaster = ["image/png", "image/jpeg", "image/webp", "image/bmp"].includes(type)
        || /\.(png|jpe?g|webp|bmp)$/i.test(name);
      // No comprimimos GIF (se aplaniaria la animación) ni SVG/AVIF.
      if (!isRaster || typeof createImageBitmap !== "function" || typeof document === "undefined") {
        return fileOrBlob;
      }

      const bitmap = await createImageBitmap(fileOrBlob);
      try {
        const maxEdge = options.maxEdge || 1920;
        const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(bitmap, 0, 0, width, height);

        // JPEG pierde la transparencia de PNG y WebP.
        const quality = options.quality != null ? options.quality : 0.85;
        const formats = [["image/webp", "webp"]];
        if (!options.preserveTransparency || type === "image/jpeg") formats.push(["image/jpeg", "jpg"]);
        let best = null;
        for (const [mime, ext] of formats) {
          try {
            const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
            if (blob && blob.type === mime && blob.size > 0 && (!best || blob.size < best.blob.size)) {
              best = { blob, mime, ext };
            }
          } catch (e) { /* navegador sin soporte para ese formato */ }
        }

        if (best && best.blob.size < fileOrBlob.size) {
          const baseName = name.replace(/\.[a-z0-9]+$/i, "").replace(/[^a-zA-Z0-9._-]/g, "_");
          const finalName = (baseName || `imagen_${Date.now()}`) + "." + best.ext;
          return new File([best.blob], finalName, { type: best.mime });
        }
      } finally {
        bitmap.close();
      }
      return fileOrBlob;
    } catch (err) {
      // Si algo falla (navegador, imagen corrupta...), se sube el original.
      console.warn("Compresión de imagen omitida, se sube el original:", err);
      return fileOrBlob;
    }
  }

  async uploadMedia(fileOrBlob, filename = "file.png", options = {}) {
    await this.requireAdmin();
    // Si Storage est� activo y configurado
    if (this.isFirebaseReady && this.storage) {
      try {
        const type = fileOrBlob.type || "";
        if (type === "image/svg+xml" || /\.svg$/i.test(filename)) {
          throw new Error("Los archivos SVG no están permitidos por seguridad. Usa PNG, JPG, WebP, GIF o AVIF.");
        }
        const isVideo = type.startsWith("video/") || /\.(mp4|webm|ogg|mov)$/i.test(filename);
        const isImage = type.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i.test(filename);
        const folder = options.folder || (isVideo ? "blog-media" : (isImage ? "blog-images" : "blog-files"));
        const privateMedia = (options.privateMedia ?? window.editorInstance?.isPrivate) === true;

        // Compresión client-side para todas las rutas de subida de imágenes
        // (portada, contenido, pegados, URLs externas...) antes de tocar Storage.
        let payload = fileOrBlob;
        let cleanName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
        if (isImage) {
          payload = await this.compressImageForUpload(fileOrBlob, {
            filename,
            maxEdge: options.maxEdge,
            quality: options.quality,
            preserveTransparency: options.preserveTransparency
          });
          if (payload !== fileOrBlob) {
            const extForType = { "image/webp": ".webp", "image/jpeg": ".jpg" }[payload.type];
            if (extForType) {
              cleanName = cleanName.replace(/\.(png|jpe?g|webp|bmp)$/i, "") + extForType;
            }
          }
        }

        const fileId = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}_${cleanName}`;
        const path = `${folder}/${fileId}`;
        const ref = this.storage.ref().child(path);

        const metadata = {
          contentType: payload.type || type || (isVideo ? "video/mp4" : (isImage ? "image/png" : "application/octet-stream"))
        };
        if (typeof options.cacheControl === "string") metadata.cacheControl = options.cacheControl;
        if (folder === "blog-files" && typeof options.downloadName === "string") {
          const name = options.downloadName.split(/[/\\]/).pop()
            .replace(/[\u0000-\u001f\u007f-\u009f]/g, "_").trim().slice(0, 255)
            .replace(/[\uD800-\uDFFF]/gu, "_");
          if (name) {
            const encoded = encodeURIComponent(name).replace(/['()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
            metadata.contentDisposition = `attachment; filename*=UTF-8''${encoded}`;
          }
        }
        if (options.customMetadata && typeof options.customMetadata === "object") {
          metadata.customMetadata = Object.fromEntries(
            Object.entries(options.customMetadata).filter(([, value]) => typeof value === "string")
          );
        }

        if (privateMedia) {
          if (!this.mediaStoragePath(path)) throw new Error("Ruta de archivo privado no válida.");
          metadata.cacheControl = "private, no-store";
          metadata.customMetadata = { ...metadata.customMetadata, privateMedia: "true" };
          delete metadata.customMetadata.firebaseStorageDownloadTokens;
          await this.ensurePrivateMediaSession();
        }

        const snapshot = await ref.put(payload, metadata);
        const downloadUrl = privateMedia ? `${BLOG_MEDIA_FILE}${path}` : await snapshot.ref.getDownloadURL();
        return { success: true, url: downloadUrl, storageId: fileId, path, folder, isVideo, isImage, contentType: metadata.contentType, compressed: payload !== fileOrBlob };
      } catch (err) {
        console.error("?? Fall� subida a Firebase Storage:", err);
        if (this.isFirebaseReady) throw err;
      }
    }

    // Fallback: Si no hay conexión a Storage o falló la red, leer como Base64 Data URL
    try {
      const dataUrl = await this.readAsDataURL(fileOrBlob);
      return { success: false, url: dataUrl, isFallback: true };
    } catch (readErr) {
      console.error("Error leyendo archivo:", readErr);
      throw readErr;
    }
  }

  // Alias compatible para imágenes
  async uploadImage(fileOrBlob, filename = "image.png") {
    return this.uploadMedia(fileOrBlob, filename);
  }

  // Descargar una URL externa y guardarla en Firebase Storage
  async uploadFromUrl(url, filename = "", options = {}) {
    if (!url || !/^https?:\/\//i.test(url)) {
      throw new Error("La URL no es válida.");
    }
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error(`No se pudo descargar la URL (${res.status}).`);
    const blob = await res.blob();
    if (blob.size > 50 * 1024 * 1024) {
      throw new Error("El archivo supera el límite de 50MB.");
    }
    let finalName = filename;
    if (!finalName) {
      try {
        finalName = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
      } catch (e) {
        finalName = "";
      }
    }
    if (!finalName) {
      const ext = (blob.type.split("/")[1] || "bin").split("+")[0];
      finalName = `archivo_${Date.now()}.${ext}`;
    }
    const uploaded = await this.uploadMedia(blob, finalName, options);
    return { ...uploaded, name: finalName };
  }

  // Listar archivos y subcarpetas de una ruta de Firebase Storage
  async listMedia(path = "") {
    await this.requireAdmin();
    if (!this.isFirebaseReady || !this.storage) {
      return { success: false, items: [], prefixes: [], error: "Storage no disponible." };
    }
    if (!path) return { success: true, items: [], prefixes: [...BLOG_MEDIA_FOLDERS] };
    try {
      const ref = this.storage.ref(path);
      const res = await ref.listAll();
      const items = await Promise.all(res.items.map(async (itemRef) => {
        let url = "";
        let metadata = {};
        try {
          metadata = await itemRef.getMetadata();
          const canonical = this.mediaStoragePath(itemRef.fullPath) ? `${BLOG_MEDIA_FILE}${itemRef.fullPath}` : "";
          if (metadata.customMetadata?.privateMedia === "true") {
            url = canonical;
          } else {
            try { url = await itemRef.getDownloadURL(); }
            catch (error) {
              if (error.code !== "storage/no-download-url") throw error;
              url = canonical;
            }
          }
        } catch (e) {
          console.warn("No se pudo leer metadatos de", itemRef.fullPath, e);
        }
        return {
          name: itemRef.name,
          fullPath: itemRef.fullPath,
          path: itemRef.fullPath,
          url,
          size: Number(metadata.size) || 0,
          contentType: metadata.contentType || "",
          updated: metadata.updated || metadata.timeCreated || ""
        };
      }));
      if (items.some((item) => item.url.startsWith(BLOG_MEDIA_FILE))) {
        try { await this.ensurePrivateMediaSession(); }
        catch (error) { console.warn("No se pudo autorizar la vista de archivos privados en Storage:", error); }
      }
      return {
        success: true,
        items,
        prefixes: res.prefixes.map((p) => p.fullPath)
      };
    } catch (err) {
      console.warn("Error listando Storage:", err);
      return { success: false, items: [], prefixes: [], error: err.message || String(err) };
    }
  }

  // Eliminar un archivo de Firebase Storage por su ruta interna
  async deleteMediaByPath(path) {
    await this.requireAdmin();
    const storagePath = this.mediaStoragePath(path);
    if (!storagePath || !this.isFirebaseReady || !this.storage) return false;
    try {
      await this.storage.ref(storagePath).delete();
      console.log("🗑️ Archivo eliminado de Firebase Storage:", path);
      return true;
    } catch (err) {
      console.warn("⚠️ No se pudo eliminar el archivo de Storage:", err.message || err);
      return false;
    }
  }

  // Eliminar un archivo multimedia de Firebase Storage por su URL de descarga
  async deleteMediaByUrl(downloadUrl) {
    await this.requireAdmin();
    const path = this.mediaStoragePath(downloadUrl);
    if (!path || !this.isFirebaseReady || !this.storage) return false;
    try {
      const activePaths = await this.getActiveMediaPaths();
      return activePaths.has(path) ? false : await this.deleteMediaByPath(path);
    } catch (error) {
      console.warn("No se pudieron verificar los archivos en uso:", error);
      return false;
    }
  }

  async getActiveMediaPaths(activeUrls = []) {
    const posts = await this.getPosts({ requireServer: true, includePrivate: true });
    const editor = window.editorInstance;
    const drafts = JSON.parse(localStorage.getItem("asir_editor_drafts_v2") || "[]");
    const legacyDraft = JSON.parse(localStorage.getItem("asir_editor_draft") || "null");
    if (!Array.isArray(drafts)) throw new Error("No se pudieron verificar los borradores locales.");
    const activePaths = new Set();
    const current = [editor?.blocks, editor?.coverImage, editor?.history, editor?.postProperties?.value()];
    if (window.PORTFOLIO_CONFIG?.practicePagesEnabled) {
      current.push((await this.callPracticePages('references')).pages);
      current.push(JSON.parse(localStorage.getItem('portfolio-topic-pages-live-v1:draft') || 'null'));
    }
    mapBlogMediaStrings([posts, drafts, legacyDraft, current, [...activeUrls]], (text) => {
      const direct = this.mediaStoragePath(text);
      if (direct) activePaths.add(direct);
      for (const [url] of text.matchAll(ABSOLUTE_BLOG_LINK)) {
        const path = this.mediaStoragePath(url);
        if (path) activePaths.add(path);
      }
      for (const [, path] of text.matchAll(BLOG_MEDIA_LINK)) activePaths.add(path);
      return text;
    });
    return activePaths;
  }

  // Inspecciona Storage con las referencias actuales de las entradas y los borradores.
  async cleanOrphanMedia(activeUrlsSet = new Set()) {
    await this.requireAdmin();
    if (!this.isFirebaseReady || !this.storage) return { success: false, deletedCount: 0 };
    const activePaths = await this.getActiveMediaPaths(activeUrlsSet);
    let deletedCount = 0;
    const errors = [];

    const scanFolder = async (folderPath) => {
      const folderRef = this.storage.ref(folderPath);
      const res = await folderRef.listAll();
      for (const itemRef of res.items) {
        try {
          const path = this.mediaStoragePath(itemRef.fullPath);
          if (path && !activePaths.has(path)) {
            await itemRef.delete();
            deletedCount++;
            console.log(`🧹 Eliminado archivo huérfano (${folderPath}): ${itemRef.name}`);
          }
        } catch (itemErr) {
          errors.push(itemErr);
        }
      }
    };

    for (const folder of BLOG_MEDIA_FOLDERS) {
      try {
        await scanFolder(folder);
      } catch (fErr) {
        console.warn(`No se pudo listar carpeta ${folder}:`, fErr);
      }
    }

    return { success: true, deletedCount, errors };
  }

  readAsDataURL(fileOrBlob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = (e) => reject(e);
      reader.readAsDataURL(fileOrBlob);
    });
  }

  getLocalPosts() {
    try {
      const local = localStorage.getItem(this.storageKey);
      const posts = local ? JSON.parse(local) : [];
      if (!Array.isArray(posts)) return [];
      if (!this.usesPublicPostCache()) return posts.filter(Boolean);
      const visible = posts.filter((post) => post?.isPrivate === false);
      if (visible.length !== posts.length) this.storeLocalPosts(visible);
      return visible;
    } catch (e) {
      return [];
    }
  }

  evictCachedPost(id) {
    this.storeLocalPosts(this.getLocalPosts().filter((entry) => entry.id !== id));
  }

  // Artículos de muestra técnica de 1º ASIR
  getDefaultSamplePosts() {
    return [
      {
        id: "post_sample_1",
        title: "Laboratorio: Configuración de Servidor DHCP en Debian 12",
        icon: "🐧",
        tag: "ISO",
        readTime: "4 min",
        createdAt: new Date().toISOString(),
        blocks: [
          {
            type: "callout",
            icon: "💡",
            style: "info",
            text: "Práctica de ISO: Asignación de rangos dinámicos y reservas estáticas por dirección MAC en el taller de ASIR."
          },
          {
            type: "h2",
            text: "1. Instalación del paquete del servidor"
          },
          {
            type: "p",
            text: "Comenzamos actualizando repositorios e instalando el servicio isc-dhcp-server en Debian:"
          },
          {
            type: "code",
            lang: "bash",
            code: "sudo apt update && sudo apt install isc-dhcp-server -y"
          },
          {
            type: "h2",
            text: "2. Declaración de la subred en dhcpd.conf"
          },
          {
            type: "p",
            text: "Editamos /etc/dhcp/dhcpd.conf para establecer el rango para los clientes del aula:"
          },
          {
            type: "code",
            lang: "bash",
            code: "subnet 192.168.10.0 netmask 255.255.255.0 {\n  range 192.168.10.50 192.168.10.150;\n  option routers 192.168.10.1;\n  option domain-name-servers 8.8.8.8, 1.1.1.1;\n  default-lease-time 600;\n  max-lease-time 7200;\n}"
          },
          {
            type: "h2",
            text: "3. Checklist de verificación del servicio"
          },
          {
            type: "todo",
            checked: true,
            text: "Especificar interfaz de escucha en /etc/default/isc-dhcp-server (INTERFACESv4=\"eth0\")"
          },
          {
            type: "todo",
            checked: true,
            text: "Reiniciar el servicio: systemctl restart isc-dhcp-server"
          },
          {
            type: "todo",
            checked: false,
            text: "Comprobar logs con journalctl -u isc-dhcp-server -f y verificar concesión en el cliente"
          }
        ]
      }
    ];
  }
}

window.blogDataService = new BlogDataService();
window.adminBlogService = window.blogDataService; // Compatibilidad dual

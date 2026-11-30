const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build } = require('esbuild');

const repo = path.resolve(__dirname, '..');
const publicOrigin = 'https://alejandro-portafolio.web.app';

function replaceOnce(source, from, to) {
  if (!source.includes(from) || source.indexOf(from) !== source.lastIndexOf(from)) {
    throw new Error(`No se encontró un único punto de integración: ${from}`);
  }
  return source.replace(from, to);
}

const read = (file) => fs.readFileSync(path.join(repo, file), 'utf8').replace(/\r\n/g, '\n');

async function buildEditorSite(site, { live = false } = {}) {
  const write = (file, text) => fs.writeFileSync(path.join(site, file), text, 'utf8');
  fs.copyFileSync(path.join(repo, 'editor-beta/editor.css'), path.join(site, 'css/editor-beta.css'));
  fs.copyFileSync(path.join(repo, 'editor-beta/organization-panel.css'), path.join(site, 'css/organization-panel.css'));
  fs.copyFileSync(path.join(repo, 'editor-beta/property-fields.css'), path.join(site, 'css/property-fields.css'));
  fs.copyFileSync(path.join(repo, 'js/blog-routes.js'), path.join(site, 'js/blog-routes.js'));
  if (!live) fs.copyFileSync(path.join(repo, 'editor-beta/media-worker.js'), path.join(site, 'editor-beta-media.js'));

  let editor = read('editor.html');
  const sharedStyles = '  <link rel="stylesheet" href="css/blog.css">\n  <link rel="stylesheet" href="css/article-rich.css">\n  <link rel="stylesheet" href="css/editor-beta.css">\n  <link rel="stylesheet" href="css/organization-panel.css">\n  <link rel="stylesheet" href="css/article-properties.css">\n  <link rel="stylesheet" href="css/property-fields.css">\n';
  editor = replaceOnce(editor, '</head>', `${sharedStyles}</head>`);
  editor = replaceOnce(editor, '<body class="editor-page">', `<body class="editor-page editor-beta${live ? ' editor-live' : ''}">`);
  editor = replaceOnce(editor, '<script src="js/editor.js"></script>', '<script src="js/blog-routes.js"></script>\n  <script src="js/blog-organization.js"></script>\n  <script src="js/blog-properties.js"></script>\n  <script src="js/article-rich.js"></script>\n  <script src="js/blog-renderer.js"></script>\n  <script src="js/editor-beta.js"></script>\n  <script src="js/editor-writer-controller.js"></script>');
  if (!live) {
    editor = replaceOnce(editor, '<title>Editor de Laboratorio · Alejandro Caballero</title>', '<title>Editor de laboratorio · Vista previa</title>');
    editor = editor.replaceAll('href="index.html"', `href="${publicOrigin}/"`)
      .replaceAll('href="comments.html"', `href="${publicOrigin}/comments.html"`)
      .replace('<script src="js/comments-moderation.js"></script>', '')
      .replace('<p>Modera la conversación sin salir del editor.</p>', '<p>Abre el gestor de la web pública para moderar los comentarios.</p>')
      .replace('<div id="comments-moderation"><p class="moderation-empty">Comprobando sesión de administrador…</p></div>', '');
  }
  write('editor.html', editor);

  const base = read('js/editor.js');
  const withStudio = replaceOnce(base, 'const activePayload = {', `const activePayload = {
          returnTo: window.location.pathname + window.location.search,
          columnKey: colContext?.colKey,
          privateSource: Boolean(this.isPrivate || this.isPrivateLabSource?.()),`);
  let controller = replaceOnce(withStudio, 'window.blockEditor = new BlockEditor();', 'window.startEditorBeta(BlockEditor);');
  controller = replaceOnce(controller, '      if (e.data && e.data.type === "LAB_SAVED" && e.data.labData) {', `      if (e.data && e.data.type === "LAB_SAVED" && e.data.labData) {
        this.applySavedLabResult();
        return;`);
  controller = controller.replace(/        const blockIdx = typeof e\.data\.blockIndex[\s\S]+?(?=\n      \}\n    \}\);)/, '');
  controller = replaceOnce(controller, '      if (!res || !res.labData) return false;', '      if (!res || !res.labData || (res.returnTo && res.returnTo !== window.location.pathname + window.location.search)) return false;');
  const originalLabUpdate = /      let blockIdx = typeof res\.blockIndex[\s\S]+?(?=\n      this\.pushHistory\(\);)/;
  if (!originalLabUpdate.test(controller)) throw new Error('No se encontró la integración de Studio en el editor.');
  controller = controller.replace(originalLabUpdate, `      const parent = this.blocks[res.blockIndex];
      const block = res.columnKey ? parent?.[res.columnKey] : (parent?.type === 'interactive-lab' ? parent : this.blocks.find((item) => item.type === 'interactive-lab'));
      if (block?.type !== 'interactive-lab') return false;
      block.labData = res.labData;
      if (res.labData.title && (!block.title || block.title === 'Simulación interactiva')) block.title = res.labData.title;`);
  if (live) {
    const cleaningHandler = /    if \(btnCleanStorage\) \{[\s\S]+?(?=\n\n    const btnCloseModal)/;
    if (!cleaningHandler.test(controller)) throw new Error('No se encontró el botón de limpieza de Storage.');
    controller = controller.replace(cleaningHandler, '    btnCleanStorage?.addEventListener("click", () => this.cleanWriterStorage(btnCleanStorage));');
    const legacy = replaceOnce(withStudio, 'window.blockEditor = new BlockEditor();', `class LegacyEditor extends BlockEditor {
      async deleteMediaIfUnused() {}
      async deleteStorageItem() {}
      usesWriterBlocks(post) {
        const newer = (block) => block && (typeof block.html === 'string' || block.columnCount || newer(block.col1) || newer(block.col2));
        return post.slug || post.writerSourceId || Object.keys(post.properties || {}).length || (post.blocks || []).some(newer);
      }
      async loadPostData(post) {
        if (this.usesWriterBlocks(post)) {
          location.replace('editor.html?id=' + encodeURIComponent(post.id));
          return;
        }
        super.loadPostData(await window.blogDataService.preparePrivateMedia(post).catch(() => post));
      }
      async loadDraftData(draft) {
        if (draft.classification || this.usesWriterBlocks(draft)) {
          location.replace('editor.html?draft=' + encodeURIComponent(draft.id));
          return;
        }
        super.loadDraftData(await window.blogDataService.preparePrivateMedia(draft).catch(() => draft));
      }
    }
    window.blockEditor = new LegacyEditor();`);
    write('js/editor.js', legacy);
    write('editor-anterior.html', replaceOnce(read('editor.html'), '</head>', '  <style>#btn-modal-clean-storage, #media-picker-modal .media-item-delete { display:none }</style>\n</head>'));
  } else {
    controller = controller.replace('¿Estás seguro de eliminar esta entrada publicada del blog? No se puede deshacer.', '¿Ocultar esta entrada en esta vista previa?')
      .replace('¿Deseas escanear y eliminar los archivos huérfanos de Storage que no se utilizan en ninguna entrada publicada ni borrador?', '¿Eliminar los archivos locales de prueba que ya no utiliza ningún borrador?');
  }
  write('js/editor-writer-controller.js', controller);

  let studio = read('studio.html');
  studio = replaceOnce(studio, '<script id="player-runtime" src="js/player/player-runtime.js"></script>',
    `<script id="player-runtime">\n${read('js/player/player-runtime.js').replace(/<\/script/gi, '<\\/script')}\n</script>`);
  studio = replaceOnce(studio, '<link id="player-css" rel="stylesheet" href="css/player.css">',
    `<style id="player-css">\n${read('css/player.css')}\n</style>`);
  if (!live) studio = studio.replace(/    \/\/ Comprobar sesión de administrador con Firebase Auth\s+\(async \(\) => \{[\s\S]*?    \}\)\(\);/, "    document.body.style.visibility = 'visible';");
  studio = replaceOnce(studio, '    const STORAGE_KEY =', `    const betaLabContext = (() => {
      try { return JSON.parse(localStorage.getItem('asir_active_lab_editing')); } catch { return null; }
    })();
    const betaReturn = betaLabContext?.returnTo;
    const betaLabReturn = typeof betaReturn === 'string' && /^[/]editor(?:-anterior)?[.]html(?:[?]|$)/.test(betaReturn) ? betaReturn : 'editor.html';

    const STORAGE_KEY =`);
  studio = replaceOnce(studio, "const STORAGE_KEY = 'cyberlab6_project';", "const STORAGE_KEY = betaLabContext?.privateSource ? 'cyberlab6_project_beta_private' : 'cyberlab6_project';");
  studio = replaceOnce(studio, "        const activeEditing = localStorage.getItem('asir_active_lab_editing');\n        let blockIndex = null;", "        const activeEditing = betaLabContext ? JSON.stringify(betaLabContext) : null;\n        let blockIndex = null;");
  studio = replaceOnce(studio, '          blockIndex: blockIndex,\n          labData:', '          blockIndex: blockIndex,\n          columnKey: betaLabContext?.columnKey,\n          returnTo: betaLabReturn,\n          labData:');
  studio = replaceOnce(studio, "{ type: 'LAB_SAVED', blockIndex: blockIndex, labData: this.project }", "{ type: 'LAB_SAVED', ...payload }");
  studio = replaceOnce(studio, "window.location.href = 'editor.html';", 'window.location.href = betaLabReturn;');
  write('studio.html', studio);

  let article = read('articulo.html');
  article = replaceOnce(article, '</head>', '  <link rel="stylesheet" href="css/editor-beta.css">\n</head>');
  if (live) article = replaceOnce(article, '<body>', '<body data-editor-reader="live">');
  article = replaceOnce(article, '<script defer src="js/article.js"></script>', `<script defer src="https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js"></script>
  <script defer src="https://www.gstatic.com/firebasejs/8.10.1/firebase-auth.js"></script>
  <script defer src="https://www.gstatic.com/firebasejs/8.10.1/firebase-firestore.js"></script>
  <script defer src="js/firebase-service.js"></script>
  <script defer src="js/editor-beta-reader.js"></script>`);
  write(live ? 'borrador.html' : 'articulo.html', live ? article : article.replaceAll('href="blog.html"', `href="${publicOrigin}/blog.html"`)
    .replaceAll('href="index.html', `href="${publicOrigin}/`));

  await build({
    absWorkingDir: repo,
    entryPoints: {
      'editor-beta': 'editor-beta/index.js',
      'editor-beta-reader': 'editor-beta/reader.js',
      'article-rich': 'editor-beta/article-content.js',
    },
    outdir: path.join(site, 'js'),
    bundle: true,
    minify: true,
    target: 'es2022',
    logLevel: 'warning',
  });
}

async function buildEditorPreview(output = path.join(os.tmpdir(), 'portfolio-editor-preview')) {
  const target = path.resolve(output);
  if (target === repo || target === path.join(repo, 'public')) {
    throw new Error('La vista previa necesita una carpeta de salida separada.');
  }
  const site = path.join(target, 'site');
  fs.mkdirSync(site, { recursive: true });
  for (const file of ['favicon.svg', 'robots.txt', 'laboratorio-operacion-sombra.json', 'assets', 'data', 'css', 'js']) {
    fs.cpSync(path.join(repo, file), path.join(site, file), { recursive: true });
  }
  await buildEditorSite(site);
  const { hosting: { headers, site: siteId } } = JSON.parse(read('firebase.json'));
  const contentPolicy = headers.flatMap((item) => item.headers).find(({ key }) => key === 'Content-Security-Policy');
  const strictPolicy = { ...contentPolicy, value: contentPolicy.value.replace("script-src 'self' 'unsafe-inline'", "script-src 'self'") };
  fs.writeFileSync(path.join(target, 'firebase.json'), JSON.stringify({
    hosting: {
      site: siteId,
      public: 'site',
      headers: [
        ...headers.map(({ headers, ...item }) => ({ ...item, headers: headers.filter(({ key }) => key !== 'Content-Security-Policy') })),
        { source: '/editor.html', headers: [strictPolicy] },
        { source: '/articulo.html', headers: [strictPolicy] },
        { source: '/studio.html', headers: [contentPolicy] },
        { source: '**', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      ],
      redirects: [{ source: '/', destination: '/editor.html', type: 302 }],
    },
  }, null, 2));
  return { target, site };
}

module.exports = { buildEditorPreview, buildEditorSite };

if (require.main === module) {
  buildEditorPreview(process.argv[2]).then(({ target }) => console.log(`Vista previa lista en ${target}`)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

const fs = require("fs");
const path = require("path");
const { build } = require('esbuild');
const { buildEditorSite } = require('./build-editor-preview');
const { buildLaboratorio } = require('./build-laboratorio.cjs');
const {buildTopicSite,buildPublicLayout}=require('../previews/topic-pages/build.cjs');

const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "public");

async function buildBlogFunction() {
  const blogDir = path.join(root, 'functions', 'blog-site');
  for (const file of ['blog.html', 'articulo.html', '404.html', 'js/blog-renderer.js', 'js/blog-routes.js', 'js/blog-organization.js', 'js/blog-properties.js', 'js/practices-page.js', 'js/vendor/purify.min.js']) {
    const dest = path.join(blogDir, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(root, file), dest);
  }
  await build({
    absWorkingDir: root,
    entryPoints: ['editor-beta/article-content.js'],
    outfile: path.join(blogDir, 'js', 'article-rich.js'),
    bundle: true,
    minify: true,
    target: 'es2022',
  });
  await buildPublicLayout(blogDir);
  await build({
    absWorkingDir: root,
    entryPoints: ['editor-beta/publish.js'],
    outfile: path.join(blogDir, 'js', 'writer-publish.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
  });
  console.log(`Plantillas del blog listas: ${blogDir}`);
}

const files = [
  "index.html",
  "404.html",
  "blog.html",
  "comments.html",
  "articulo.html",
  "editor.html",
  "studio.html",
  "favicon.svg",
  "robots.txt",
  "sitemap.xml"
];

const dirs = ["css", "js", "assets"];

async function buildPublic() {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  for (const file of files) {
    const source = path.join(root, file);
    if (!fs.existsSync(source)) continue;
    fs.copyFileSync(source, path.join(outDir, file));
  }

  for (const dir of dirs) {
    const source = path.join(root, dir);
    if (!fs.existsSync(source)) continue;
    fs.cpSync(source, path.join(outDir, dir), { recursive: true });
  }
  await buildEditorSite(outDir, { live: true });
  await buildTopicSite(outDir,{live:true});
  await buildPublicLayout(outDir);
  buildLaboratorio(outDir);
  const editorPath=path.join(outDir,'editor.html');
  fs.writeFileSync(editorPath,fs.readFileSync(editorPath,'utf8').replace('        <!-- Toggle de Visibilidad en Cabecera -->','        <a class="btn-secondary" href="/paginas/">Páginas de prácticas</a>\n        <!-- Toggle de Visibilidad en Cabecera -->'));
  for(const file of fs.readdirSync(outDir).filter(name=>name.endsWith('.html'))){
    const target=path.join(outDir,file);
    const html=fs.readFileSync(target,'utf8').replace(/((?:href|action)=["'])(blog|practicas|articulo|editor|studio|comments)\.html(?=[?"'#])/g,'$1/$2').replace(/(href=["'])index\.html(?=["'#])/g,'$1/');
    fs.writeFileSync(target,html);
  }
  console.log(`Public build listo: ${outDir}`);
}

const run = process.argv.includes('--blog-function') ? buildBlogFunction : buildPublic;
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

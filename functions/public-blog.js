const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const site = path.join(__dirname, 'blog-site');
const readSite = (name) => fs.readFileSync(path.join(site, name), 'utf8');
const blogTemplate = readSite('blog.html');
const articleTemplate = readSite('articulo.html');
const notFoundTemplate = readSite('404.html');
const { window } = new JSDOM('', { url: 'https://portfolio.invalid', runScripts: 'outside-only' });
window.eval(readSite('js/vendor/purify.min.js'));
window.eval(readSite('js/article-rich.js'));
window.eval(readSite('js/blog-organization.js'));
window.eval(readSite('js/blog-routes.js'));
window.eval(readSite('js/blog-properties.js'));
window.eval(readSite('js/blog-renderer.js'));
window.eval(readSite('js/practice-layout.js'));
window.eval(readSite('js/practices-page.js'));
const renderer = window.blogRenderer;
const organization = window.blogOrganization;
const practicePage = window.blogPractices;

// Public pages are shared by the CDN. The browser revalidates on a new visit.
const publicCache = 'public, max-age=0, s-maxage=30';
const timestamp = (date) => date?.toMillis?.() ?? (Date.parse(date) || 0);

function validPostId(id) {
  return id && Buffer.byteLength(id) <= 1500 && !id.includes('/') && id !== '.' && id !== '..' && !/^__[\s\S]*__$/.test(id);
}

function renderPage(template, render) {
  const dom = new JSDOM(template);
  try {
    render(dom.window.document);
    // Slug URLs are nested: asset paths must start at the site root, while TOC anchors stay local.
    for(const node of dom.window.document.querySelectorAll('[href], [src]'))for(const attr of ['href','src']){
      let value=node.getAttribute(attr);if(!value||/^(?:[a-z][a-z0-9+.-]*:|\/|#|\?)/i.test(value))continue;
      value='/'+value;value=value.replace(/^\/index\.html(?=[?#]|$)/,'/').replace(/^\/(blog|practicas|articulo|editor|studio|comments)\.html(?=[?#]|$)/,'/$1');node.setAttribute(attr,value);
    }
    return dom.serialize();
  } finally {
    dom.window.close();
  }
}

async function renderBlog(posts, catalog, coverThumbnail, url, pages={}) {
  const publicPosts = posts.filter(post => post.isPrivate === false).sort((a, b) => timestamp(b.createdAt) - timestamp(a.createdAt));
  catalog = organization.catalogWithLegacyTags(catalog, publicPosts);
  const isPractices = url.pathname === '/practicas';
  const visible = publicPosts.filter(post => Boolean(organization.practiceLocation(post, catalog)) === isPractices);
  const classification = visible.map(organization.classificationOf);
  const selection = practicePage.readSelection(catalog, url.search, classification);
  const first = visible.map((post, index) => ({ post, index }))
    .filter(({ index }) => !isPractices || practicePage.matches(classification[index], selection)).slice(0, 4);
  const firstCovers = [];
  await Promise.all(first.map(async ({ post, index }) => {
    firstCovers[index] = await coverThumbnail(renderer.getPostCover(post));
  }));
  return renderPage(blogTemplate, (document) => {
    for(const [practices,id]of [[false,'blog-posts-grid'],[true,'practice-grid']]){
      const grid=document.getElementById(id),subset=publicPosts.filter(p=>Boolean(organization.practiceLocation(p,catalog))===practices);
      renderer.renderList(subset,grid,practices===isPractices?firstCovers:[],catalog);grid.dataset.rendered='true';
      if(practices&&!subset.length)grid.replaceChildren();
    }
    document.querySelectorAll('script[data-blog-fallback]').forEach((script) => script.remove());
    const hero=document.querySelector('.blog-page-hero h1'),intro=document.querySelector('.blog-page-hero p');
    hero.dataset.blogTitle=hero.textContent;intro.dataset.blogDescription=intro.textContent;
    document.body.dataset.page=isPractices?'practicas':'blog';
    document.title=(isPractices?'Prácticas':'Blog')+' · Alejandro Caballero';
    if(isPractices){
      document.querySelector('meta[name="description"]').content='Prácticas de SMR y ASIR organizadas por curso, asignatura y tema.';
      hero.textContent='Mis prácticas.';intro.textContent='Trabajos de clase organizados por curso, asignatura y tema.';
    }
    document.querySelectorAll('.blog-section-tabs a').forEach(a=>{if((a.getAttribute('href')==='/practicas')===isPractices)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    document.querySelector('.site-nav a[aria-current]').href='/blog';
    document.getElementById('practicas').hidden=!isPractices;
    document.getElementById('articulos').hidden=isPractices;
    // Public names, colors and paths only; no draft content or executable text.
    const routeCatalog = catalog;
    document.getElementById('practice-catalog').textContent = JSON.stringify(routeCatalog).replace(/</g, '\\u003c');
    document.getElementById('practice-page-layouts').textContent=JSON.stringify(pages).replace(/</g,'\\u003c');
    practicePage.paint(document, routeCatalog, url.search);
  });
}

async function renderArticle(post, catalog, coverThumbnail) {
  const inlineCover = post.coverImage ? await coverThumbnail(String(post.coverImage).trim(), 'banner') : '';
  return renderPage(articleTemplate, (document) => {
    document.title = `${post.title || 'Artículo'} · Alejandro Caballero`;
    const target = document.querySelector('[data-article]');
    target.dataset.postId = post.id;
    renderer.renderArticleContent(post, target, inlineCover, organization.catalogWithLegacyTags(catalog, [post]));
  });
}

function createBlogHandler({ listPosts, getPost, getSlugOwner=async()=>null, getCatalog = async () => null, getPages=async()=>({}), coverThumbnail }) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.set('Allow', 'GET, HEAD');
      return res.status(405).send('Método no permitido');
    }
    const url = new URL(req.originalUrl, 'https://portfolio.invalid');
    try {
      const redirect=location=>res.set('Location',location).status(301).send('');
      if (url.pathname === '/_blog-recent') {
        const [posts, catalog] = await Promise.all([listPosts(), getCatalog()]);
        const normalized = organization.catalogWithLegacyTags(catalog, posts);
        const recent = posts.filter(post => post.isPrivate === false && !organization.practiceLocation(post, normalized))
          .sort((a, b) => timestamp(b.createdAt) - timestamp(a.createdAt)).slice(0, 3)
          .map(post => {
            const paragraph = (Array.isArray(post.blocks) ? post.blocks : []).find(block => block && ['p', 'callout'].includes(block.type));
            const summary = typeof post.description === 'string' && post.description.trim() ? post.description : paragraph?.text;
            return {
              title: String(post.title || 'Artículo').slice(0, 180),
              href: window.blogRoutes.articleUrl(post),
              summary: typeof summary === 'string' ? summary.trim().slice(0, 180) : '',
              publishedAt: timestamp(post.createdAt),
            };
          });
        return res.set('Cache-Control', publicCache).json(recent);
      }
      if(/^\/(blog|practicas)\.html$/.test(url.pathname))return redirect(url.pathname.replace(/\.html$/,'')+url.search);
      if (url.pathname === '/practicas/') return redirect('/practicas' + url.search);
      if (url.pathname === '/blog' || url.pathname === '/practicas') {
        const [posts, catalog, pages] = await Promise.all([listPosts(), getCatalog(),getPages()]);
        const html = await renderBlog(posts, catalog, coverThumbnail, url, pages);
        return res.set('Cache-Control', publicCache).send(html);
      }
      const slugPath = /^\/(?:articulos|practicas)\//.test(url.pathname);
      if (['/articulo', '/articulo.html'].includes(url.pathname) || slugPath) {
        const match = /^\/(?:articulos|practicas)\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(url.pathname);
        if (slugPath && (!match || !window.blogRoutes.validSlug(match[1]))) return res.status(404).send(notFoundTemplate);
        const id = match ? await getSlugOwner(match[1]) : url.searchParams.get('id');
        if (!match&&url.searchParams.get('preview') === '1') return res.send(renderPage(articleTemplate,()=>{}));
        const post = validPostId(id) ? await getPost(id) : null;
        if (!post || post.isPrivate !== false) return res.status(404).send(notFoundTemplate);
        const canonical=window.blogRoutes.articleUrl(post);
        if(url.pathname!==canonical.split('?')[0]||(match&&match[1]!==post.slug)){
          const extras=new URLSearchParams(url.search);extras.delete('id');extras.delete('preview');
          return redirect(canonical+(extras.size?(canonical.includes('?')?'&':'?')+extras:''));
        }
        const display = await window.blogProperties.resolveRelated(post, getPost);
        const html = await renderArticle(display, await getCatalog(), coverThumbnail);
        return res.set('Cache-Control', publicCache).send(html);
      }
      return res.status(404).send(notFoundTemplate);
    } catch (error) {
      console.error('Error al renderizar el blog:', error);
      return res.status(503).send('El blog no está disponible en este momento. Inténtalo de nuevo en unos segundos.');
    }
  };
}

module.exports = { createBlogHandler };

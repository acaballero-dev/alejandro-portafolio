(function (root, factory) {
  const routes = factory();
  if (typeof module === 'object' && module.exports) module.exports = routes;
  else root.blogRoutes = routes;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function slugify(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
      .slice(0, 80).replace(/-+$/g, '');
  }
  const validSlug = value => typeof value === 'string' && value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  const articlePrefix = post => post?.classification?.kind === 'practice' ? '/practicas/' : '/articulos/';
  const articleUrl = post => validSlug(post?.slug) ? articlePrefix(post) + post.slug : '/articulo?id=' + encodeURIComponent(post?.id || '');
  return { slugify, validSlug, articlePrefix, articleUrl };
});

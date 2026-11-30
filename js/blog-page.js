(function () {
  document.addEventListener('DOMContentLoaded', async () => {
    const grid = document.getElementById('blog-posts-grid');
    const filters = document.getElementById('blog-filters');
    const search = document.getElementById('blog-search');
    if (!grid || !filters || !search) return;
    if (grid.dataset.filtersReady) return;
    grid.dataset.filtersReady = 'true';

    if (!grid.dataset.rendered) {
      try {
        const posts = await window.blogDataService.getPosts({ publicOnly: true });
        window.blogRenderer.renderList(posts, grid);
      } catch (error) {
        console.error(error);
        grid.textContent = 'No se han podido cargar los artículos.';
        return;
      }
    }

    const cards = [...grid.querySelectorAll('[data-post-id]')];
    const cardTags = new Map(cards.map(card => [card, [...card.querySelectorAll('[data-tag-id]')]
      .map(badge => [badge.dataset.tagId, badge.textContent])]));
    const tags = new Map();
    for (const card of cards) {
      if (!cardTags.get(card).length && card.dataset.postTag) cardTags.get(card).push([card.dataset.postTag, card.dataset.postTag]);
      cardTags.get(card).forEach(([id, label]) => tags.set('tag:' + id, label));
    }
    let active = 'all';
    for (const [tag, label] of [['all', 'Todos'], ...tags, ['unread', 'No leídos']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'filter-btn';
      button.classList.toggle('active', tag === active);
      button.setAttribute('aria-pressed', String(tag === active));
      button.dataset.tag = tag;
      button.textContent = label;
      filters.append(button);
    }

    const empty = document.createElement('p');
    empty.className = 'blog-filter-empty';
    empty.textContent = 'No hay artículos publicados en esta categoría todavía.';
    if (cards.length) grid.append(empty);

    const update = () => {
      let readPosts = {};
      try { readPosts = JSON.parse(localStorage.getItem('portfolio-read-posts') || '{}') || {}; } catch (_) {}
      const query = search.value.trim().toLowerCase();
      let hasMatch = false;
      cards.forEach((card) => {
        const { postId, postSearch } = card.dataset;
        const read = Boolean(readPosts[postId]);
        const matchesTag = active === 'all' || (active === 'unread' ? !read : cardTags.get(card).some(([id]) => 'tag:' + id === active));
        card.hidden = !matchesTag || !postSearch.includes(query);
        card.classList.toggle('is-read', read);
        card.querySelector('.post-read-state').textContent = read ? '✓ Leído' : '';
        hasMatch ||= !card.hidden;
      });
      empty.hidden = hasMatch;
    };

    filters.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-tag]');
      if (!button) return;
      active = button.dataset.tag;
      filters.querySelectorAll('button').forEach(item => {
        item.classList.toggle('active', item === button);
        item.setAttribute('aria-pressed', String(item === button));
      });
      update();
    });
    search.addEventListener('input', update);
    window.addEventListener('pageshow', update);
    update();
  });
})();

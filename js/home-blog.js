(() => {
  document.addEventListener('DOMContentLoaded', async () => {
    const list = document.getElementById('home-blog-recent');
    if (!list) return;
    try {
      const response = await fetch('/_blog-recent');
      if (!response.ok) throw new Error('Blog no disponible');
      const posts = await response.json();
      if (!Array.isArray(posts)) throw new Error('Respuesta inválida');
      list.replaceChildren();
      if (!posts.length) {
        const empty = document.createElement('p');
        empty.className = 'section-desc';
        empty.textContent = 'Todavía no hay entradas públicas.';
        list.append(empty);
        return;
      }
      for (const post of posts) {
        if (typeof post.href !== 'string' || !/^\/(?:articulos\/|practicas\/|articulo\?)/.test(post.href)) continue;
        const card = document.createElement('a');
        card.className = 'home-blog-card';
        card.href = post.href;
        if (Number.isFinite(post.publishedAt) && post.publishedAt > 0) {
          const time = document.createElement('time');
          time.dateTime = new Date(post.publishedAt).toISOString();
          time.textContent = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(post.publishedAt);
          card.append(time);
        }
        const title = document.createElement('strong');
        title.textContent = post.title;
        card.append(title);
        if (post.summary) {
          const summary = document.createElement('p');
          summary.textContent = post.summary;
          card.append(summary);
        }
        list.append(card);
      }
    } catch {
      list.replaceChildren();
      const message = document.createElement('p');
      message.className = 'section-desc';
      message.textContent = 'No se pudieron cargar las entradas. Puedes abrir el blog desde el enlace.';
      list.append(message);
    }
  }, { once: true });
})();

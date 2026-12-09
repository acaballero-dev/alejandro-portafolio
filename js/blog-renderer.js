(function () {
  const dateLabel = (value, options) => {
    const date = value && typeof value.toDate === 'function' ? value.toDate() : new Date(value || 0);
    return Number.isNaN(date.getTime())
      ? ''
      : date.toLocaleDateString('es-ES', options || { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const escapeHtml = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  }[c]));

  const sanitizeInline = (html) => {
    const source = String(html == null ? '' : html);
    if (window.DOMPurify) {
      const withMarkdown = source
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/`(.*?)`/g, '<code>$1</code>');
      const clean = window.DOMPurify.sanitize(withMarkdown, {
        ALLOWED_TAGS: ['strong', 'b', 'em', 'i', 'u', 's', 'code', 'br', 'a', 'span', 'mark', 'small', 'ul', 'ol', 'li', 'sub', 'sup'],
        ALLOWED_ATTR: ['href', 'title', 'target', 'rel', 'class', 'style'],
        ALLOW_DATA_ATTR: false
      });
      // Post-procesado: limpiar style para permitir solo color y background-color
      return clean.replace(/style="([^"]*)"/gi, (match, styleContent) => {
        const allowed = ['color', 'background-color', 'list-style-type'];
        const cleaned = styleContent.split(';')
          .map(s => s.trim())
          .filter(s => {
            const prop = s.split(':')[0].trim().toLowerCase();
            return allowed.includes(prop);
          })
          .join('; ');
        return cleaned ? `style="${cleaned}"` : '';
      });
    }
    return escapeHtml(source)
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.*?)`/g, '<code>$1</code>');
  };

  const safeUrl = (value, allowDataImage = false) => {
    const url = String(value == null ? '' : value).trim();
    if (!url) return '';
    if (/^(?:javascript|vbscript|file):/i.test(url)) return '';
    if (/^data:/i.test(url)) return allowDataImage && /^data:image\/(?:png|jpe?g|gif|webp|avif);/i.test(url) ? url : '';
    if (/^(?:https?:|blob:|\/|\.\/|\.\.\/|#)/i.test(url)) return url;
    return '';
  };

  const safeCssSize = (value, fallback = '100%') => {
    const size = String(value == null ? '' : value).trim();
    return /^\d+(?:\.\d+)?(?:%|px|rem|em|vw|vh)?$/.test(size) ? size : fallback;
  };

  const safeAlign = (value) => ['left', 'center', 'right'].includes(value) ? value : 'center';

  const excerpt = (post) => {
    if (post.description && typeof post.description === 'string' && post.description.trim()) {
      return post.description.trim();
    }
    return (
      ((post.blocks || []).find((block) => block.type === 'p' || block.type === 'callout') || {}).text ||
      'Tutorial y notas de clase en 1º ASIR.'
    );
  };

  const defaultImages = {
    redes: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=600&q=80',
    linux: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=600&q=80',
    homelab: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
    seguridad: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=600&q=80',
    soc: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=600&q=80',
    docker: 'https://images.unsplash.com/photo-1605745341112-85968b19335b?auto=format&fit=crop&w=600&q=80',
    default: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=600&q=80'
  };

  function getPostCover(post) {
    const cover = safeUrl(post.coverImage, true);
    if (cover) return cover;
    const tag = (post.tag || '').toLowerCase();
    for (const key of Object.keys(defaultImages)) {
      if (tag.includes(key)) return defaultImages[key];
    }
    return defaultImages.default;
  }

  function containsLab(block, autoOnly = false) {
    if (block.type === 'interactive-lab') return !autoOnly || block.autoLaunch;
    return block.type === 'columns' && [2, 3, 4].includes(block.columnCount) &&
      ['col1', 'col2', 'col3', 'col4'].slice(0, block.columnCount).some((key) => block[key] && containsLab(block[key], autoOnly));
  }

  function hasInteractiveLab(post) {
    return post.hasLab || (post.blocks || post.content || []).some((block) => block && containsLab(block));
  }

  function formatTag(tag, baseClass) {
    const color = window.blogOrganization?.safeColor(tag.color);
    return `<span class="${baseClass} blog-taxonomy-tag${color ? ' has-tag-color' : ''}" data-tag-id="${escapeHtml(tag.id)}"${color ? ` style="--tag-color:${color}"` : ''}>${escapeHtml(tag.name)}</span>`;
  }

  function renderList(posts, target, firstCovers = [], catalog = window.blogOrganization?.defaultCatalog()) {
    // Filtrar posts privados para la parrilla pública del blog
    const visiblePosts = (posts || []).filter((p) => !p.isPrivate);
    if (!visiblePosts || !visiblePosts.length) {
      target.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 40px; background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); text-align: center; color: var(--text-muted); font-size: 14px;">
          No hay artículos publicados en esta categoría todavía.
        </div>`;
      return;
    }

    target.innerHTML = visiblePosts
      .map(
        (post, index) => {
          const isLab = hasInteractiveLab(post);
          const inlineCover = firstCovers[index];
          const cover = inlineCover || getPostCover(post);
          const loading = inlineCover ? 'eager' : 'lazy';
          const postExcerpt = excerpt(post);
          const interactiveTag = isLab
            ? '<span class="badge-label badge-interactive">Interactivo</span>'
            : '';
          const iconPrefix = post.icon ? `${escapeHtml(post.icon)} ` : '';
          const title = escapeHtml(post.title || 'Sin título');
          const tags = catalog ? window.blogOrganization.tagsFor(post, catalog) : (post.tag ? [{ id: post.tag, name: post.tag }] : []);
          const practice = catalog && window.blogOrganization.practiceLocation(post, catalog);
          const location = practice ? ` data-course="${practice.course.id}" data-subject="${practice.subject.id}" data-topic="${practice.topic.id}"` : '';
          const topic = practice ? `<span class="practice-card-topic">${escapeHtml(practice.subject.name)} · Tema ${practice.topic.number}</span>` : '';
          const readTime = escapeHtml(post.readTime || '3 min');
          const searchText = `${post.title || ''} ${tags.map(item => item.name).join(' ')} ${post.description || ''} ${practice?.topic.name || ''}`.toLowerCase();
          let readPosts = {};
          try { readPosts = JSON.parse(localStorage.getItem('portfolio-read-posts') || '{}') || {}; } catch (_) {}
          const isRead = Boolean(readPosts[post.id]);
          return `
      <a class="card-4col spotlight-card ${isRead ? 'is-read' : ''}" data-post-id="${escapeHtml(post.id)}"${location} data-post-search="${escapeHtml(searchText)}" href="${escapeHtml(window.blogRoutes?.articleUrl(post) || '/articulo?id=' + encodeURIComponent(post.id))}">
        <div class="card-4col-img">
          <div class="thumb">
            <img src="${escapeHtml(cover)}" alt="" loading="${loading}"${inlineCover ? ' decoding="sync"' : ''}>
          </div>
          <div class="card-4col-overlay-strip">
            <h3 class="card-4col-title">${iconPrefix}${title}</h3>
          </div>
        </div>
        <div class="card-4col-body">
          <div class="card-4col-header">
            <div class="card-4col-tags">
              ${tags.map(item => formatTag(item, 'badge-label')).join('')}
              ${interactiveTag}
            </div>
            <span class="card-4col-date">${dateLabel(post.createdAt)}</span>
          </div>
          ${topic}<p class="card-4col-desc">${sanitizeInline(postExcerpt)}</p>
          <div class="card-4col-footer">
            <span class="card-4col-time">⏱️ ${readTime}</span><span class="post-read-state">${isRead ? '✓ Leído' : ''}</span>
            <span class="card-4col-readmore">Leer →</span>
          </div>
        </div>
      </a>`;
        }
      )
      .join('');
  }

  function renderBlock(block, idx = -1, autoLaunchLab = false) {
    if (typeof block.html === 'string' && window.renderBetaRichText) return window.renderBetaRichText(block, idx);
    const text = block.text || '';
    const headingId = idx === -1 ? '' : ` id="heading-${idx}"`;
    switch (block.type) {
      case 'h1':
        return `<h1${headingId}>${sanitizeInline(text)}</h1>`;
      case 'h2':
        return `<h2${headingId}>${sanitizeInline(text)}</h2>`;
      case 'h3':
        return `<h3${headingId}>${sanitizeInline(text)}</h3>`;
      case 'code':
        const isCodeTrans = Boolean(block.transparent);
        return `
          <div class="block-code ${isCodeTrans ? 'is-transparent' : ''}">
            <div class="code-header">
              <span>${block.filename ? `${escapeHtml(block.filename)} (${escapeHtml(block.lang || 'bash')})` : escapeHtml(block.lang || 'terminal / bash')}</span>
              <button class="code-copy-btn" type="button" data-copy-code="${encodeURIComponent(block.code || '')}">Copiar</button>
            </div>
            <pre class="code-content"><code>${String(block.code || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]))}</code></pre>
          </div>`;
      case 'troubleshooting':
        const isTroubleTrans = Boolean(block.transparent);
        const headerHtml = block.customTitle ? `<div class="troubleshoot-header">${sanitizeInline(block.customTitle)}</div>` : '';
        return `
          <div class="block-troubleshooting ${isTroubleTrans ? 'is-transparent' : ''}">
            ${headerHtml}
            <div class="troubleshoot-panel trouble-error">
              <span class="troubleshoot-badge">${sanitizeInline(block.errorLabel || 'Problema / Error')}</span>
              <div class="troubleshoot-text">${sanitizeInline(block.error || 'Error no especificado')}</div>
            </div>
            <div class="troubleshoot-panel trouble-solution">
              <span class="troubleshoot-badge">${sanitizeInline(block.solutionLabel || 'Causa & Solución')}</span>
              <div class="troubleshoot-text">${sanitizeInline(block.solution || 'Solución no especificada')}</div>
            </div>
          </div>`;
      case 'callout':
        const isCalloutTrans = Boolean(block.transparent);
        return `
          <aside class="block-callout ${isCalloutTrans ? 'is-transparent' : ''}">
            <span class="callout-icon">${escapeHtml(block.icon || '💡')}</span>
            <div class="callout-body">${sanitizeInline(text)}</div>
          </aside>`;
      case 'toggle':
        return `
          <details class="block-toggle">
            <summary>${escapeHtml(block.title || 'Ver detalles')}</summary>
            <div class="toggle-inner">${sanitizeInline(block.body || '')}</div>
          </details>`;
      case 'table':
        const headers = block.headers || ['Equipo / Parámetro', 'IP / Valor', 'Función / Notas'];
        const rows = block.rows || [];
        return `
          <div class="block-table-wrapper">
            <table class="block-table">
              <thead>
                <tr>${headers.map((h) => `<th>${sanitizeInline(h)}</th>`).join('')}</tr>
              </thead>
              <tbody>
                ${rows.length > 0 ? rows.map((row) => `<tr>${row.map((cell) => `<td>${sanitizeInline(cell)}</td>`).join('')}</tr>`).join('') : '<tr><td colspan="3" style="text-align:center; color:var(--text-muted);">Tabla sin datos</td></tr>'}
              </tbody>
            </table>
          </div>`;
      case 'todo':
        return `
          <div class="block-todo">
            <input type="checkbox" disabled ${block.checked ? 'checked' : ''}>
            <span>${sanitizeInline(text)}</span>
          </div>`;
      case 'image':
        const imgWidth = safeCssSize(block.customWidth || block.size || '100%');
        const mediaUrl = safeUrl(block.url, true);
        if (!mediaUrl) return '';
        const alignMode = safeAlign(block.align);
        const isVidFile = /\.(mp4|webm|ogg|mov)(\?|$)/i.test(mediaUrl);
        const hasBorder = Boolean(block.hasBorder);

        if (isVidFile) {
          return `<figure class="block-video align-${alignMode} ${hasBorder ? 'has-border' : ''}">
                    <video src="${escapeHtml(mediaUrl)}" controls playsinline preload="auto" style="width:${imgWidth}; max-width:100%; border-radius:8px; margin:0 auto; display:block; background:#09090b;"></video>
                    ${block.caption ? `<figcaption>${sanitizeInline(block.caption)}</figcaption>` : ''}
                  </figure>`;
        }
        return `<figure class="block-image align-${alignMode} ${hasBorder ? 'has-border' : ''}">
                 <img src="${escapeHtml(mediaUrl)}" alt="${escapeHtml(block.alt ?? (block.caption || 'Captura de laboratorio'))}"${block.odtAsset ? ` data-odt-asset="${escapeHtml(block.odtAsset)}"` : ''} style="width:${imgWidth}; max-width:100%;" loading="eager">
                 ${block.caption ? `<figcaption>${sanitizeInline(block.caption)}</figcaption>` : ''}
               </figure>`;
      case 'columns': {
        const explicit = [2, 3, 4].includes(block.columnCount);
        const count = explicit ? block.columnCount : 2;
        const columns = Array.from({ length: count }, (_, i) => block[`col${i + 1}`]);
        if (!columns[0] && block.col1Text) columns[0] = { type: 'p', text: block.col1Text };
        if (!columns[1] && block.col2Image) columns[1] = { type: 'image', url: block.col2Image, caption: block.col2Caption || '' };
        const autoColumn = explicit && autoLaunchLab ? columns.findIndex(col => col?.type === 'interactive-lab' && col.autoLaunch) : -1;
        const fallback = block.ratio === '60-40' ? 60 : block.ratio === '40-60' ? 40 : 50;
        const split = Number.isFinite(block.splitPct) ? block.splitPct : fallback;
        let attributes = `style="grid-template-columns: ${split}% 1fr;"`;
        if (explicit) {
          let widths = Array(count).fill(1);
          if (count === 2) {
            const first = Math.max(15, Math.min(85, split));
            widths = [first, 100 - first];
          } else if (Array.isArray(block.columnWidths) && block.columnWidths.length === count &&
              block.columnWidths.every(width => Number.isFinite(width) && width > 0)) {
            widths = block.columnWidths;
          }
          const template = widths.map(width => `minmax(0, ${width}fr)`).join(' ');
          attributes = `data-column-count="${count}" style="--blog-column-tracks: ${template};"`;
        }
        const markup = columns.map((col, i) => {
          let html = '';
          if (typeof col === 'string') html = `<div class="col-text-content" style="line-height:1.7;">${sanitizeInline(col)}</div>`;
          else if (col?.type && (!explicit || col.type !== 'columns')) {
            const childIndex = explicit && idx !== -1 ? `${idx}-col${i + 1}` : -1;
            html = renderBlock(col, childIndex, i === autoColumn);
          }
          return `<div class="block-col">${html}</div>`;
        }).join('');
        return `<div class="block-columns-grid" ${attributes}>${markup}</div>`;
      }
      case 'attachment':
        const attUrl = safeUrl(block.url);
        if (!attUrl) return '';
        let attName = block.name || 'Adjunto';
        if (!block.name) {
          try { attName = decodeURIComponent((attUrl.split('?')[0].split('/').pop() || 'Adjunto')); } catch (e) { attName = 'Adjunto'; }
        }
        const attLower = attName.toLowerCase();
        const attIcon = /\.pdf$/i.test(attLower) ? '📕'
          : /\.(zip|rar|7z|tar|gz)$/i.test(attLower) ? '🗜️'
          : /\.(docx?|odt|rtf)$/i.test(attLower) ? '📝'
          : /\.(xlsx?|csv|ods)$/i.test(attLower) ? '📊'
          : /\.(pptx?|odp)$/i.test(attLower) ? '📽️'
          : /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(attLower) ? '🖼️'
          : '📎';
        const attSize = Number(block.size) > 0
          ? (block.size < 1024 * 1024 ? `${(block.size / 1024).toFixed(1)} KB` : `${(block.size / (1024 * 1024)).toFixed(2)} MB`)
          : '';
        const attType = block.mime ? String(block.mime).split('/').pop().toUpperCase() : (attName.includes('.') ? attName.split('.').pop().toUpperCase() : 'ARCHIVO');
        return `<a class="block-attachment" href="${escapeHtml(window.blogProperties?.publicMediaUrl(attUrl, true) || attUrl)}" download="${escapeHtml(attName)}" target="_blank" rel="noopener">
                  <span class="block-attachment-icon">${attIcon}</span>
                  <span class="block-attachment-info">
                    <span class="block-attachment-name">${escapeHtml(attName)}</span>
                    <span class="block-attachment-meta">${escapeHtml(attType)}${attSize ? ` · ${attSize}` : ''}</span>
                  </span>
                  <span class="block-attachment-action">Descargar</span>
                </a>`;
      case 'video':
        const vidSize = safeCssSize(block.customWidth || block.size || '100%');
        const videoUrl = safeUrl(block.url);
        if (!videoUrl) return '';
        const vAlignMode = safeAlign(block.align);
        const ytMatch = videoUrl.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
        const videoElement = ytMatch
          ? `<div class="video-embed-container" style="position:relative; padding-bottom:56.25%; height:0; overflow:hidden; border-radius:8px; width:${vidSize}; margin:0 auto;">
               <iframe src="https://www.youtube-nocookie.com/embed/${ytMatch[1]}" style="position:absolute; top:0; left:0; width:100%; height:100%; border:none;" allowfullscreen></iframe>
             </div>`
          : `<video src="${escapeHtml(videoUrl)}" controls playsinline preload="auto" style="width:${vidSize}; max-width:100%; border-radius:8px; margin:0 auto; display:block; background:#09090b; border:1px solid rgba(255,255,255,0.1);"></video>`;

        return `<figure class="block-video align-${vAlignMode}" style="text-align:center; margin:32px 0;">
                  ${videoElement}
                  ${block.caption ? `<figcaption style="margin-top:8px; font-size:12px; color:var(--text-muted); font-family:var(--font-mono);">${sanitizeInline(block.caption)}</figcaption>` : ''}
                </figure>`;
      case 'divider':
        return '<hr class="block-divider">';
      case 'interactive-lab':
        const badge = block.badgeText || 'LABORATORIO ASIR';
        const title = block.title || 'Simulación y práctica interactiva';
        const desc = block.description || '';
        const btnText = block.buttonText || 'PUSH TO ENGAGE';
        const labJsonStr = block.labData ? encodeURIComponent(JSON.stringify(block.labData)) : '';
        const autoLaunchAttr = autoLaunchLab ? ' data-lab-autostart' : '';
        const isTransparent = Boolean(block.transparent);
        const isOnlyButton = Boolean(block.onlyButton);

        if (isOnlyButton) {
          return `
            <div class="interactive-lab-container only-button-mode" data-lab-json="${labJsonStr}"${autoLaunchAttr}>
              <button type="button" class="btn-blade-engage btn-launch-lab" title="Iniciar laboratorio interactivo">
                <span class="blade-led-dot"></span>
                <span class="btn-text">${sanitizeInline(btnText)}</span>
                <span class="blade-interactive-badge" style="margin-left:4px; font-size:9.5px; padding:1px 5px;">INTERACTIVO</span>
              </button>
            </div>`;
        }

        return `
          <div class="interactive-lab-card ${isTransparent ? 'is-transparent' : ''}" data-lab-json="${labJsonStr}"${autoLaunchAttr}>
            <div class="blade-ears">
              <span class="blade-badge lab-card-badge">${sanitizeInline(badge)}</span>
              <span class="blade-interactive-badge">
                <span class="blade-led-dot"></span> INTERACTIVO
              </span>
            </div>
            <div class="blade-body">
              <div class="blade-info">
                <h3 class="blade-title">${sanitizeInline(title)}</h3>
                ${desc ? `<p class="blade-desc">${sanitizeInline(desc)}</p>` : ''}
              </div>
              <button type="button" class="btn-blade-engage btn-launch-lab">
                <span class="blade-led-dot"></span>
                <span class="btn-text">${sanitizeInline(btnText)}</span>
              </button>
            </div>
          </div>`;
      default:
        // Un párrafo vacío es una línea en blanco intencional: se muestra como
        // <p><br></p> para que el texto no se junte. Si el bloque contiene
        // listas se renderiza como <div> (un <ul> dentro de <p> es HTML inválido).
        if (text && /<ul[\s>]|<ol[\s>]/i.test(text)) {
          return `<div class="article-list-block">${sanitizeInline(text)}</div>`;
        }
        return text ? `<p>${sanitizeInline(text)}</p>` : '<p><br></p>';
    }
  }

  // Datos del índice: los h1/h2/h3 del post (compartido entre render y preview)
  function gatherTocHeadings(articleBlocks) {
    function blockHeadings(b, i) {
      if (typeof b?.html === 'string' && window.getBetaRichHeadings) {
        return window.getBetaRichHeadings(b, i).map((heading) => ({ ...heading, text: escapeHtml(heading.text) }));
      }
      if (b?.type === 'columns' && [2, 3, 4].includes(Number(b.columnCount))) {
        return Array.from({ length: Number(b.columnCount) }, (_, slot) => blockHeadings(b[`col${slot + 1}`], `${i}-col${slot + 1}`)).flat();
      }
      if (!b || !/^h[1-3]$/.test(b.type)) return [];
      const tmp = document.createElement('div');
      tmp.innerHTML = b.text || '';
      const clean = (tmp.textContent || '').trim();
      return clean ? [{ blockIndex: i, level: parseInt(b.type[1], 10), text: escapeHtml(clean) }] : [];
    }
    return (articleBlocks || []).flatMap(blockHeadings);
  }

  function tocNumberItems(items) {
    const counters = [0, 0, 0];
    return items.map((item) => {
      counters[item.level - 1] += 1;
      for (let l = item.level; l < 3; l++) counters[l] = 0;
      return { ...item, number: counters.slice(0, item.level).join('.') };
    });
  }

  function renderTocBlock(block, headings) {
    const depth = Math.min(3, Math.max(1, block.depth || 2));
    let items = headings.filter((h) => h.level <= depth);
    if (block.numbered !== false) items = tocNumberItems(items);
    const linked = block.linked !== false;
    let html = '';
    let openLevel = 0;
    items.forEach((item) => {
      while (openLevel < item.level) { html += '<ul>'; openLevel++; }
      while (openLevel > item.level) { html += '</ul>'; openLevel--; }
      const num = block.numbered !== false ? `<span class="toc-num">${item.number}</span>` : '';
      const inner = linked
        ? `<a class="toc-link" href="#heading-${item.blockIndex}"><span class="toc-txt">${item.text}</span></a>`
        : `<span class="toc-txt">${item.text}</span>`;
      html += `<li>${num}${inner}</li>`;
    });
    while (openLevel > 0) { html += '</ul>'; openLevel--; }
    const styleClass = block.style === 'lineal' ? 'toc-lineal' : 'toc-card';
    const classes = [
      'article-toc',
      styleClass,
      block.compact ? 'toc-compact' : '',
      String(block.cols) === '2' ? 'toc-cols-2' : ''
    ].filter(Boolean).join(' ');
    const accentStyle = block.color ? ` style="--toc-accent:${escapeHtml(block.color)}"` : '';
    const hasTitle = block.title && block.title.trim();
    const titleText = escapeHtml(hasTitle ? block.title : 'Índice');
    const titleHtml = (hasTitle || block.collapsible)
      ? `<div class="article-toc-title">${titleText}</div>`
      : '';
    if (!items.length) {
      return `<nav class="${classes}"${accentStyle} aria-label="Índice de secciones"><div class="toc-empty">Este índice está vacío: añade títulos (h1/h2/h3) al artículo.</div></nav>`;
    }
    const listHtml = `<div class="article-toc-list">${html}</div>`;
    return `
      <nav class="${classes}"${accentStyle} aria-label="Índice de secciones">
        ${block.collapsible
          ? `<details class="article-toc-details" open><summary class="article-toc-title">${titleText}</summary>${listHtml}</details>`
          : titleHtml + listHtml}
      </nav>`;
  }

  // Resaltar la sección actual mientras se hace scroll (clic en el índice)
  function initTocHighlight(root) {
    const nav = root.querySelector('.article-toc');
    if (!nav || nav.dataset.tocBound) return;
    nav.dataset.tocBound = '1';
    const links = Array.from(nav.querySelectorAll('a.toc-link[href^="#heading-"]'));
    if (!links.length) return;
    const sections = links
      .map((l) => document.getElementById(l.getAttribute('href').slice(1)))
      .filter(Boolean);
    if (!sections.length) return;
    const update = () => {
      let activeId = null;
      sections.forEach((sec) => {
        if (sec.getBoundingClientRect().top + window.scrollY <= window.scrollY + 110) {
          activeId = sec.id;
        }
      });
      links.forEach((l) => l.classList.toggle('toc-active', !!activeId && l.getAttribute('href') === `#${activeId}`));
    };
    let raf = null;
    window.addEventListener('scroll', () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = null; update(); });
    }, { passive: true });
    update();
  }

  function renderProperties(post, tags, practice, isLab) {
    const model = window.blogProperties;
    const values = model?.normalize(post.properties) || {};
    const pill = (value, tone) => `<span class="article-property-pill"${tone ? ` data-tone="${tone}"` : ''}>${escapeHtml(value)}</span>`;
    const row = (key, name, content, files = false, field = {}) => content ? `<div class="article-property-row${field.color ? ' article-property-colored' : ''}${field.type === 'textarea' ? ' article-property-multiline' : ''}" data-property="${key}"${field.order != null ? ` style="order:${field.order}${field.color ? `;--property-color:${field.color}` : ''}"` : ''}>
      <dt class="article-property-label">${escapeHtml(name)}</dt>
      <dd class="article-property-value${files ? ' article-property-files' : ''}">${content}</dd>
    </div>` : '';
    const attachment = (file, primary = false) => {
      const artwork = model.fileTypeIcon(file.name);
      return `<a class="article-property-chip article-property-file${primary ? ' article-property-file-primary' : ''}" href="${escapeHtml(model.publicMediaUrl(file.url, true))}" download="${escapeHtml(file.name)}" target="_blank" rel="noopener">
      <span class="article-property-chip-mark${artwork ? ' article-property-chip-artwork' : ''}" aria-hidden="true">${artwork ? `<img src="${artwork}" alt="" width="28" height="32">` : model.fileTypeLabel(file.name)}</span>
      <span class="article-property-chip-body">
        <span class="article-property-chip-purpose">${primary ? 'Enunciado' : 'Archivo adjunto'}</span>
        <span class="article-property-chip-title">${escapeHtml(file.name)}</span>
        <small class="article-property-chip-meta">${model.formatFileSize(file.size)}</small>
      </span>
      <span class="article-property-chip-arrow" aria-hidden="true">↓</span>
    </a>`;
    };
    const type = [
      pill(practice ? 'Práctica' : 'Entrada de blog'),
      isLab && pill('Interactivo', 'blue'),
      post.isPrivate && pill('Privado'),
    ].filter(Boolean).join('');
    const context = practice ? `<div class="article-property-context">${[
      row('course', 'Curso', escapeHtml(practice.course.name)),
      row('subject', 'Asignatura', escapeHtml(practice.subject.name)),
      row('topic', 'Tema', escapeHtml(`Tema ${practice.topic.number} · ${practice.topic.name}`)),
    ].join('')}</div>` : '';
    const optional = (model?.entries(values) || []).map((field, index) => {
      let content;
      if (field.type === 'url') {
        content = `<a class="article-property-resource" href="${escapeHtml(field.value)}" target="_blank" rel="noopener noreferrer">${escapeHtml(field.value.replace(/^https?:\/\//i, ''))} <span aria-hidden="true">↗</span></a>`;
      } else if (field.type === 'related') {
        const targets = new Map((post.relatedPosts || []).map(target => [target.id, target]));
        content = field.value.flatMap(id => {
          const target = targets.get(id);
          return target ? [`<a class="article-property-resource" href="${escapeHtml(window.blogRoutes?.articleUrl(target) || '/articulo?id=' + encodeURIComponent(id))}">${escapeHtml(target.title)} <span aria-hidden="true">↗</span></a>`] : [];
        }).join('');
      } else if (field.type === 'resources') {
        content = field.value.map(link => `<a class="article-property-resource" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)} <span aria-hidden="true">↗</span></a>`).join('');
      } else if (field.type === 'multi') {
        content = field.value.map(value => pill(value)).join('');
      } else if (['select', 'checkbox'].includes(field.type)) {
        const tone = field.id === 'status' && { done: 'green', updated: 'blue', working: 'amber' }[field.value];
        content = pill(model.formatValue(field), tone);
      } else {
        content = `<span class="article-property-text">${escapeHtml(model.formatValue(field))}</span>`;
      }
      return row(field.id, field.name, content, false, { ...field, order: index + 2 });
    }).join('');
    const details = [
      context,
      row('kind', 'Tipo', type),
      row('tags', 'Etiquetas', tags.map(item => formatTag(item, 'article-tag-badge')).join('')),
      optional,
    ].join('');
    const materials = [
      row('statement', 'Enunciado', values.statement && attachment(values.statement, true), true),
      row('attachments', 'Archivos adjuntos', values.attachments?.map(file => attachment(file)).join(''), true),
    ].join('');
    return `<section class="article-properties article-properties-reader" aria-label="Ficha de la publicación">
      <dl class="article-property-details">${details}</dl>
      ${materials ? `<dl class="article-property-materials">${materials}</dl>` : ''}
    </section>`;
  }

  function renderArticleContent(post, target, inlineCover = '', catalog = window.blogOrganization?.defaultCatalog()) {
    const isLab = hasInteractiveLab(post);
    const coverUrl = inlineCover || safeUrl(post.coverImage, true);
    const articleTitle = escapeHtml(post.title || 'Sin título');
    // Los párrafos vacíos del final son el hueco que deja el editor: fuera.
    const articleBlocks = (post.blocks || post.content || []).slice();
    while (articleBlocks.length > 0) {
      const last = articleBlocks[articleBlocks.length - 1];
      if (last && last.type === 'p' && !String(last.text || '').trim()) articleBlocks.pop();
      else break;
    }
    const headings = gatherTocHeadings(articleBlocks);
    const tocHtml = (post.toc && typeof post.toc === 'object') ? renderTocBlock(post.toc, headings) : '';
    const autoLabIndex = articleBlocks.findIndex((block) => block && (block.type === 'interactive-lab' && post.autoLaunchLab || containsLab(block, true)));
    const coverHtml = coverUrl ? `
      <div class="article-cover-banner" style="width:100%; height:260px; border-radius:12px; overflow:hidden; margin:16px 0 28px; border:1px solid rgba(255,255,255,0.1);">
        <img src="${escapeHtml(coverUrl)}" alt="" fetchpriority="high"${inlineCover ? ' decoding="sync"' : ''} style="width:100%; height:100%; object-fit:cover; display:block;" />
      </div>` : '';
    const descHtml = post.description ? `
      <p class="article-lead" style="font-size:16px; color:var(--text-secondary); line-height:1.65; margin:14px 0 20px; font-style:italic; border-left:3px solid #38bdf8; padding-left:14px;">
        ${sanitizeInline(post.description)}
      </p>` : '';
    const icon = post.icon ? `<div class="article-heading-icon" aria-hidden="true">${escapeHtml(post.icon)}</div>` : '';
    const articleTags = catalog ? window.blogOrganization.tagsFor(post, catalog) : (post.tag ? [{ id: post.tag, name: post.tag }] : []);
    const practice = catalog && window.blogOrganization.practiceLocation(post, catalog);
    const backHref = practice ? window.blogOrganization.practiceUrl(window.blogOrganization.classificationOf(post)) : '/blog';
    const backLabel = practice ? 'Volver a prácticas' : 'Volver al blog';
    const backData = practice ? ` data-practice-return="${escapeHtml(post.id)}"` : '';
    const articleReadTime = escapeHtml(post.readTime || '3 min');

    target.innerHTML = `
      <a class="article-back" data-article-back${backData} href="${escapeHtml(backHref)}">← ${backLabel}</a>
      ${coverHtml}
      <header class="article-header">
        ${icon}
        <h1>${articleTitle}</h1>
        ${renderProperties(post, articleTags, practice, isLab)}
        ${descHtml}
        <div class="article-meta">
          <span>📅 ${dateLabel(post.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          <span>⏱️ ${articleReadTime} de lectura</span>
        </div>
        ${tocHtml}
      </header>
      <div class="article-content ${post.layoutWidth === 'full' ? 'layout-full' : 'layout-centered'}">
        ${articleBlocks.map((b, i) => renderBlock(b, i, i === autoLabIndex)).join('')}
      </div>
      <div style="margin-top: 60px; padding-top: 24px; border-top: 1px solid var(--border-subtle); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;">
        <a class="btn btn-secondary btn-sm" data-article-back${backData} href="${escapeHtml(backHref)}">← ${practice ? backLabel : 'Volver a todos los artículos'}</a>
        <button class="btn btn-secondary btn-sm" id="btn-share-post">🔗 Compartir artículo</button>
      </div>
    `;
    if (window.blogProperties?.publicMediaUrl) {
      for (const image of target.querySelectorAll('img[src]')) {
        const src = image.getAttribute('src');
        const local = window.blogProperties.publicMediaUrl(src);
        if (local !== src) image.setAttribute('src', local);
      }
    }
  }

  function activateArticle(target, title) {
    try {
      const previous = JSON.parse(sessionStorage.getItem('portfolio-practices-return') || 'null');
      target.querySelectorAll('[data-practice-return]').forEach(link => {
        if (previous?.postId === link.dataset.practiceReturn && typeof previous.search === 'string' &&
            (previous.search === '' || previous.search.startsWith('?'))) {
          link.href = '/practicas' + previous.search;
        }
      });
    } catch (_) {}
    initTocHighlight(target);
    target.querySelectorAll('.beta-rich-document [data-spoiler]').forEach((spoiler) => {
      const toggle = (event) => {
        event.preventDefault();
        const expanded = spoiler.getAttribute('aria-expanded') === 'true';
        spoiler.setAttribute('aria-expanded', String(!expanded));
        spoiler.setAttribute('aria-label', expanded ? 'Mostrar spoiler' : 'Ocultar spoiler');
      };
      spoiler.addEventListener('click', toggle);
      spoiler.addEventListener('keydown', (event) => {
        if (['Enter', ' '].includes(event.key)) toggle(event);
      });
    });
    // Botones de lanzar laboratorio interactivo
    target.querySelectorAll('.interactive-lab-card, .interactive-lab-container').forEach((card) => {
      const btn = card.querySelector('.btn-launch-lab');
      if (!btn) return;
      btn.addEventListener('click', () => {
        try {
          const raw = card.getAttribute('data-lab-json');
          const data = raw ? JSON.parse(decodeURIComponent(raw)) : {};
          if (window.PlayerRuntime && typeof window.PlayerRuntime.launchFullscreen === 'function') {
            window.PlayerRuntime.launchFullscreen(data);
          } else {
            console.warn('PlayerRuntime no está disponible en la página');
          }
        } catch (err) {
          console.error('Error lanzando laboratorio:', err);
        }
      });
    });

    // Autolanzamiento en pantalla completa si está configurado en el bloque o en el artículo
    try {
      const urlHasAuto = new URLSearchParams(window.location.search).get('autolab') === '1';
      const card = target.querySelector('[data-lab-autostart]') || (urlHasAuto && target.querySelector('[data-lab-json]'));
      if (card && card.dataset.labJson) {
        setTimeout(() => card.querySelector('.btn-launch-lab').click(), 250);
      }
    } catch (e) {
      console.warn('Error procesando autolanzamiento de laboratorio:', e);
    }

    // Botones de copiar código
    target.querySelectorAll('[data-copy-code]').forEach((button) =>
      button.addEventListener('click', async () => {
        try {
          const rawCode = decodeURIComponent(button.getAttribute('data-copy-code') || '');
          await navigator.clipboard.writeText(rawCode);
          button.textContent = '✓ Copiado';
          setTimeout(() => {
            button.textContent = 'Copiar';
          }, 1500);
        } catch (error) {
          button.textContent = 'No disponible';
        }
      })
    );

    // Botón de compartir enlace
    const shareBtn = target.querySelector('#btn-share-post');
    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        const publicUrl = new URL(window.location.href);
        publicUrl.searchParams.delete('preview');
        const url = publicUrl.href;
        if (navigator.share) {
          try {
            await navigator.share({ title, url });
          } catch (e) {}
        } else {
          try {
            await navigator.clipboard.writeText(url);
            shareBtn.textContent = '✓ Enlace copiado';
            setTimeout(() => {
              shareBtn.textContent = '🔗 Compartir artículo';
            }, 1800);
          } catch (e) {
            prompt('Copia el enlace al artículo:', url);
          }
        }
      });
    }
  }

  function renderArticle(post, target, catalog) {
    renderArticleContent(post, target, '', catalog);
    activateArticle(target, post.title);
  }

  window.blogRenderer = { renderList, renderArticle, renderArticleContent, activateArticle, getPostCover, dateLabel, excerpt, gatherTocHeadings };
})();

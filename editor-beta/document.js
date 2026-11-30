const safeTags = [
  'p', 'br', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'sub', 'sup',
  'mark', 'code', 'pre', 'blockquote', 'a', 'ul', 'ol', 'li', 'img', 'figure', 'figcaption', 'hr',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'colgroup', 'col',
];
const safeAttributes = [
  'alt', 'title', 'href', 'target', 'rel', 'src', 'width', 'height', 'style', 'id', 'class', 'start', 'type', 'value',
  'colspan', 'rowspan', 'colwidth', 'data-colwidth', 'data-table-fill', 'data-spoiler', 'data-odt-asset', 'data-odt-row', 'data-odt-style',
];
const safeStyles = new Set([
  'color', 'background-color', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-decoration', 'text-align',
  'line-height', 'text-indent', 'vertical-align', 'padding', 'padding-top', 'padding-left', 'padding-right', 'padding-bottom', 'padding-inline-start',
  'margin', 'margin-left', 'margin-right', 'margin-top', 'margin-bottom', 'margin-inline-start', 'margin-inline-end',
  'list-style-type', 'width', 'height', 'max-width', 'min-width', 'aspect-ratio', 'white-space',
  'border', 'border-color', 'border-width', 'border-style', 'border-top', 'border-bottom', 'border-left', 'border-right',
  ...['top', 'right', 'bottom', 'left'].flatMap(side => ['width', 'style', 'color'].map(property => `border-${side}-${property}`)),
]);

export function fillInk(value) {
  const channels = value?.startsWith('#') ? value.slice(1).match(/.{2}/g)?.map(pair => parseInt(pair, 16))
    : value?.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  if (!channels || channels.length !== 3) return null;
  const [red, green, blue] = channels.map(channel => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.179 ? '#000000' : '#ffffff';
}

export function richMarkup(html) {
  const template = document.createElement('template');
  const source = String(html || '');
  if (!window.DOMPurify) {
    template.content.append(document.createTextNode(source));
    return template;
  }

  template.content.append(window.DOMPurify.sanitize(source, {
    ALLOWED_TAGS: safeTags,
    ALLOWED_ATTR: safeAttributes,
    ALLOW_DATA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  }));
  for (const node of template.content.querySelectorAll('[style]')) {
    const styles = Array.from(node.style)
      .filter((name) => safeStyles.has(name) && !/url\s*\(|expression\s*\(/i.test(node.style.getPropertyValue(name)))
      .map((name) => `${name}:${node.style.getPropertyValue(name)}`);
    if (styles.length) node.setAttribute('style', styles.join(';'));
    else node.removeAttribute('style');
  }
  for (const link of template.content.querySelectorAll('a[target="_blank"]')) link.rel = 'noopener noreferrer';
  return template;
}

export function legacyTextHtml(block) {
  if (typeof block.html === 'string') return richMarkup(block.html).innerHTML;
  const source = richMarkup(block.text);
  const root = document.createElement('div');
  let current = null;
  for (const node of [...source.content.childNodes]) {
    if (node.nodeType === 1 && /^(H[1-6]|P|UL|OL|TABLE|PRE|BLOCKQUOTE|DIV|HR)$/.test(node.tagName)) {
      if (node.tagName === 'DIV' && node.querySelector(':scope > ul, :scope > ol, :scope > table, :scope > p')) {
        root.append(...node.childNodes);
      } else {
        root.append(node);
      }
      current = null;
    } else {
      if (!current) {
        current = document.createElement(block.type);
        root.append(current);
      }
      current.append(node);
    }
  }
  return root.innerHTML || `<${block.type}></${block.type}>`;
}

export function richHeadings(block, blockIndex) {
  const documentPart = richMarkup(block.html);
  return [...documentPart.content.querySelectorAll('h1,h2,h3')].map((node, offset) => ({
    blockIndex: `${blockIndex}-${offset}`,
    level: Number(node.tagName.at(-1)),
    text: node.textContent.trim(),
  })).filter(({ text }) => text);
}

export function renderBetaRichText(block, blockIndex) {
  const html = richMarkup(block.html);
  html.content.querySelectorAll('h1,h2,h3').forEach((heading, offset) => {
    if (heading.id) {
      const anchor = document.createElement('span');
      anchor.id = heading.id;
      heading.before(anchor);
    }
    heading.id = `heading-${blockIndex}-${offset}`;
  });
  for (const spoiler of html.content.querySelectorAll('[data-spoiler]')) {
    spoiler.tabIndex = 0;
    spoiler.setAttribute('role', 'button');
    spoiler.setAttribute('aria-expanded', 'false');
    spoiler.setAttribute('aria-label', 'Mostrar spoiler');
  }
  for (const image of html.content.querySelectorAll('img')) image.loading = 'eager';
  for (const table of html.content.querySelectorAll('table')) {
    if (table.parentElement?.classList.contains('tableWrapper')) continue;
    const scroll = document.createElement('div');
    scroll.className = 'tableWrapper';
    table.replaceWith(scroll);
    scroll.append(table);
  }
  return `<section class="beta-rich-document">${html.innerHTML}</section>`;
}

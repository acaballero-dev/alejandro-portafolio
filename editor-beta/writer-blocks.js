import { fillInk, richMarkup } from './document.js';

const textTypes = new Set(['p', 'h1', 'h2', 'h3']);
const printStyles = ['font-family', 'font-size', 'line-height', 'margin-top', 'margin-bottom'];
const nativeImageAttributes = new Set(['src', 'alt', 'width', 'height', 'class', 'data-odt-asset']);

function isPaperInk(color) {
  if (color === 'black') return true;
  const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);
  if (!rgb) return false;
  const channels = rgb.slice(1).map(Number);
  return Math.max(...channels) <= 40 && Math.max(...channels) - Math.min(...channels) <= 8;
}

function hasColorContext(element) {
  for (let node = element; node; node = node.parentElement) {
    const { color, backgroundColor } = node.style;
    if (node.localName === 'mark' || (backgroundColor && backgroundColor !== 'transparent' && !backgroundColor.endsWith(', 0)'))) return true;
    if (color && !isPaperInk(color)) return true;
  }
  return false;
}

function applyBlogStyles(root) {
  for (const node of root.querySelectorAll('[style]')) {
    const { style } = node;
    if (/^(p|h[1-6])$/.test(node.localName)) {
      for (const name of printStyles) style.removeProperty(name);
      for (const name of ['margin-left', 'margin-right', 'text-indent']) {
        if (Number.parseFloat(style.getPropertyValue(name)) === 0) style.removeProperty(name);
      }
      const background = style.backgroundColor;
      if (!style.color && background && background !== 'transparent' && !background.startsWith('rgba')) {
        style.color = fillInk(background) || '';
      }
    }
    // Writer's unstyled paper ink follows the blog theme. Keep ink used with an authored fill.
    if (isPaperInk(style.color) && !hasColorContext(node) &&
        !(node.localName === 'span' && node.querySelector('mark'))) {
      style.removeProperty('color');
    }
    if (!style.length) node.removeAttribute('style');
  }
}

function htmlBlock(type, element) {
  let text = element.textContent.trim();
  if (textTypes.has(type)) text = element.innerHTML;
  if (type === 'table') {
    text = Array.from(element.querySelectorAll('th,td'), cell => cell.textContent.trim()).filter(Boolean).join(' ');
  }
  return { type, html: element.outerHTML, text };
}

function imageDimension(image, name) {
  const value = image.getAttribute(name);
  return /^[1-9]\d{0,3}$/.test(value) ? Number(value) : undefined;
}

function nativeImage(image, align = 'center') {
  const url = image.getAttribute('src');
  // The legacy image widget interpolates the stored URL into a quoted attribute.
  if (!url || /["<>]/.test(url) ||
      Array.from(image.attributes).some(({ name }) => !nativeImageAttributes.has(name)) ||
      (image.className && image.className !== 'beta-inline-image')) return null;
  const width = imageDimension(image, 'width');
  const height = imageDimension(image, 'height');
  const size = width ? `${width}px` : '100%';
  return { type: 'image', url, width, height, size, customWidth: size, align, caption: '', alt: image.alt, odtAsset: image.dataset.odtAsset };
}

function plainTextBlock(node) {
  return /^(p|h[1-6])$/.test(node.localName) &&
    Array.from(node.attributes).every(({ name }) => name === 'style') &&
    Array.from(node.style).every(name => name === 'text-align');
}

function pictureBlocks(paragraph) {
  const rows = [[]];
  for (const node of paragraph.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) continue;
    if (node.localName === 'img') rows.at(-1).push(node);
    else if (node.localName === 'br' && !node.attributes.length) rows.push([]);
    else return null;
  }
  // Leave leading/trailing breaks and empty lines within image paragraphs in place.
  if (rows.some(row => !row.length)) return null;
  const alignment = paragraph.style.textAlign;
  const align = ['left', 'start'].includes(alignment) ? 'left' : ['right', 'end'].includes(alignment) ? 'right' : 'center';
  return rows.map(row => {
    if (row.length === 1) {
      const image = nativeImage(row[0], align);
      if (image) return image;
    }
    if (row.length >= 2 && row.length <= 4) {
      const images = row.map(image => nativeImage(image, align));
      if (images.every(Boolean)) {
        const block = { type: 'columns', columnCount: images.length };
        images.forEach((image, index) => { block[`col${index + 1}`] = image; });
        const widths = images.map(image => image.width);
        if (images.length === 2) {
          const [left, right] = widths;
          const split = left && right ? Math.round(100 * left / (left + right)) : 50;
          block.splitPct = Math.max(15, Math.min(85, split));
        } else if (widths.every(Boolean)) {
          block.columnWidths = widths;
        }
        return block;
      }
    }
    if (rows.length === 1) return htmlBlock(row.length > 1 ? 'image-row' : 'p', paragraph);
    const line = paragraph.cloneNode(false);
    line.append(...row.map(image => image.cloneNode(true)));
    return htmlBlock(row.length > 1 ? 'image-row' : 'p', line);
  });
}

export function writerHtmlToBlocks(html) {
  const root = richMarkup(html).content;
  applyBlogStyles(root);
  const blocks = [];
  for (const child of root.childNodes) {
    let node = child;
    if (child.nodeType === Node.TEXT_NODE && child.textContent.trim()) {
      node = document.createElement('p');
      node.textContent = child.textContent;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    if (/^(p|h[1-6])$/.test(node.localName) && !node.id && !node.textContent.trim() && !node.querySelector('img, [id]')) continue;
    if (plainTextBlock(node)) {
      const pictures = pictureBlocks(node);
      if (pictures) {
        blocks.push(...pictures);
        continue;
      }
    }
    const type = node.localName;
    if (type === 'img') {
      const image = nativeImage(node);
      if (image) {
        blocks.push(image);
        continue;
      }
    }
    blocks.push(htmlBlock(textTypes.has(type) || type === 'table' ? type : 'rich-text', node));
  }

  return blocks.length ? blocks : [{ type: 'p', html: '<p><br></p>', text: '' }];
}

export function convertWriterPaperBlocks(blocks) {
  const isWriterPaper = block => block?.type === 'rich-text' && block.paper === true;
  if (!blocks.some(isWriterPaper)) return blocks;
  return blocks.flatMap(block => isWriterPaper(block) ? writerHtmlToBlocks(block.html) : [block]);
}

export function convertWriterDraftBlocks(blocks) {
  return convertWriterPaperBlocks(blocks).flatMap(block => {
    const html = block?.html;
    if (typeof html !== 'string' || !/^<h[1-6][\s>]/i.test(html) || !html.includes('data-odt-asset')) return [block];
    const converted = writerHtmlToBlocks(html);
    return converted.every(({ type }) => type === 'image' || type === 'columns') ? converted : [block];
  });
}

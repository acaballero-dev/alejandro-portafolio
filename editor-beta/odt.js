import { Unzip, UnzipInflate } from 'fflate';
import { bakeWriterDrawings } from './odt-drawings.js';
import { renderWriterFormula } from './odt-math.js';

const MEGABYTE = 1024 * 1024;
const XML_LIMIT = 8 * MEGABYTE;
const IMAGE_LIMIT = 16 * MEGABYTE;
const PACKAGE_LIMIT = 32 * MEGABYTE;
const EXPANDED_LIMIT = 64 * MEGABYTE;
const NODE_LIMIT = 120_000;
const LIMIT_ERROR = 'El documento de Writer supera los límites de tamaño o complejidad de la importación.';
const ZIP_ERROR = 'No se pudo leer el archivo como un documento de Writer (.odt).';
const INVALID_XML = 'El documento contiene XML de Writer no válido.';
const WRITER_TYPE = 'application/vnd.oasis.opendocument.text';
const NS = {
  office: 'urn:oasis:names:tc:opendocument:xmlns:office:1.0',
  text: 'urn:oasis:names:tc:opendocument:xmlns:text:1.0',
  table: 'urn:oasis:names:tc:opendocument:xmlns:table:1.0',
  draw: 'urn:oasis:names:tc:opendocument:xmlns:drawing:1.0',
  style: 'urn:oasis:names:tc:opendocument:xmlns:style:1.0',
  fo: 'urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0',
  svg: 'urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0',
  xlink: 'http://www.w3.org/1999/xlink',
  dc: 'http://purl.org/dc/elements/1.1/',
  xml: 'http://www.w3.org/XML/1998/namespace',
  math: 'http://www.w3.org/1998/Math/MathML',
};
const prefixes = new Map(Object.entries(NS).map(([prefix, uri]) => [uri, prefix]));
const tag = node => `${prefixes.get(node?.namespaceURI)}:${node?.localName}`;

function attr(node, name) {
  const [prefix, local] = name.split(':');
  return node?.getAttributeNS(NS[prefix], local) ?? '';
}

function child(node, name) {
  return Array.from(node?.children ?? []).find(element => tag(element) === name);
}

function descendants(node, name) {
  const [prefix, local] = name.split(':');
  return node?.getElementsByTagNameNS(NS[prefix], local) ?? [];
}

function extractEntries(bytes, limits) {
  const entries = new Map();
  const seen = new Set();
  let total = 0;
  let count = 0;
  const archive = new Unzip(file => {
    if (++count > 2048) throw new Error(LIMIT_ERROR);
    const limit = limits.get(file.name);
    if (!limit) return;
    if (seen.has(file.name)) throw new Error(ZIP_ERROR);
    if (file.originalSize > limit) throw new Error(LIMIT_ERROR);
    seen.add(file.name);

    const chunks = [];
    let size = 0;
    file.ondata = (error, chunk, final) => {
      if (error) throw new Error(ZIP_ERROR);
      size += chunk.length;
      total += chunk.length;
      if (size > limit || total > EXPANDED_LIMIT) throw new Error(LIMIT_ERROR);
      if (chunk.length) chunks.push(chunk);
      if (!final) return;
      if (file.originalSize !== undefined && size !== file.originalSize) throw new Error(ZIP_ERROR);

      const entry = new Uint8Array(size);
      let offset = 0;
      for (const part of chunks) {
        entry.set(part, offset);
        offset += part.length;
      }
      entries.set(file.name, entry);
    };
    file.start();
  });
  archive.register(UnzipInflate);

  try {
    // Bound each increment of inflated output before processing the next part of the ZIP.
    const chunkSize = 8192;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const end = offset + chunkSize;
      archive.push(bytes.subarray(offset, end), end >= bytes.length);
    }
  } catch (error) {
    if (error.message === LIMIT_ERROR) throw error;
    throw new Error(ZIP_ERROR);
  }
  return entries;
}

function readXml(bytes, rootTag) {
  if (!bytes) return null;
  let xml;
  try {
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
    const content = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    if (/<!doctype/i.test(content)) throw new Error(INVALID_XML);
    xml = new DOMParser().parseFromString(content, 'application/xml');
  } catch {
    throw new Error(INVALID_XML);
  }
  const root = xml.documentElement;
  if (tag(root) !== rootTag || xml.getElementsByTagNameNS('*', 'parsererror').length) {
    throw new Error(INVALID_XML);
  }

  const walker = xml.createTreeWalker(root, NodeFilter.SHOW_ALL);
  let depth = 1;
  let nodes = 1;
  for (;;) {
    if (walker.firstChild()) depth++;
    else {
      while (depth > 1 && !walker.nextSibling()) {
        walker.parentNode();
        depth--;
      }
      if (depth === 1) break;
    }
    if (depth > 96 || ++nodes > NODE_LIMIT) throw new Error(LIMIT_ERROR);
  }
  return root;
}

function unescapeUrl(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function imagePath(node) {
  const path = unescapeUrl(attr(node, 'xlink:href').trim()).replace(/^(\.\/)+/, '');
  const unsafe = /[:\\#?\u0000-\u001f\u007f]/.test(path);
  return !unsafe && path && path.split('/').every(part => part && part !== '.' && part !== '..') ? path : '';
}

function imageType(bytes) {
  if (!bytes) return '';
  const startsWith = (...signature) => signature.every((value, index) => bytes[index] === value);
  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (startsWith(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (startsWith(0x47, 0x49, 0x46, 0x38) && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) return 'image/gif';
  if (startsWith(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return 'image/webp';
  return '';
}

const lengthPattern = /^(?:-?(?:\d{1,5}(?:\.\d{1,6})?|\.\d{1,6})(?:cm|mm|in|pt|pc|px|em|rem|%)|0)$/i;
const pixelsPerUnit = { cm: 96 / 2.54, mm: 96 / 25.4, in: 96, pt: 96 / 72, pc: 16, px: 1 };

function pixels(length) {
  if (!lengthPattern.test(length)) return 0;
  return (pixelsPerUnit[length.slice(-2).toLowerCase()] ?? 0) * parseFloat(length);
}

function number(value, fallback = 1, limit = 1000) {
  if (!/^\d+$/.test(value) || Number(value) < 1) return fallback;
  if (Number(value) > limit) throw new Error(LIMIT_ERROR);
  return Number(value);
}

function color(value) {
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : '';
}

function fontFamily(value) {
  return value?.split(',').map(name => name.trim().replace(/^(['"])(.*)\1$/, '$2'))
    .filter(name => /^[\p{L}\p{M}\p{N} ._'\-]{1,100}$/u.test(name))
    .map(name => /^[a-z][a-z0-9-]*$/i.test(name) ? name : `"${name}"`).join(', ') ?? '';
}

const styleGroups = {
  'style:text-properties': 'text',
  'style:paragraph-properties': 'paragraph',
  'style:table-cell-properties': 'cell',
  'style:graphic-properties': 'graphic',
};

function readStyles(documents, missing) {
  const fonts = new Map();
  const styles = new Map();
  const defaults = new Map();
  const lists = new Map();
  const cache = new Map();
  for (const root of documents) {
    for (const face of descendants(child(root, 'office:font-face-decls'), 'style:font-face')) {
      fonts.set(attr(face, 'style:name'), attr(face, 'svg:font-family'));
    }
  }

  for (const root of documents) {
    for (const group of [child(root, 'office:styles'), child(root, 'office:automatic-styles')]) {
      for (const element of group?.children ?? []) {
        if (tag(element) === 'text:list-style') {
          lists.set(attr(element, 'style:name'), new Map(
            Array.from(element.children, level => [attr(level, 'text:level'), level]),
          ));
          continue;
        }
        const isDefault = tag(element) === 'style:default-style';
        if (!isDefault && tag(element) !== 'style:style') continue;
        const family = attr(element, 'style:family');
        const properties = { parent: attr(element, 'style:parent-style-name') };
        for (const part of element.children) {
          const key = styleGroups[tag(part)];
          if (!key) continue;
          const values = Object.fromEntries(Array.from(part.attributes, attribute => [tag(attribute), attribute.value]));
          if (key === 'text' && !values['fo:font-family'] && values['style:font-name']) {
            values['fo:font-family'] = fonts.get(values['style:font-name']) || values['style:font-name'];
          }
          properties[key] = values;
        }
        if (isDefault) defaults.set(family, properties);
        else styles.set(`${family}:${attr(element, 'style:name')}`, properties);
      }
    }
  }

  function resolve(family, name) {
    const key = `${family}:${name}`;
    if (cache.has(key)) return cache.get(key);
    const history = [];
    const visited = new Set();
    while (name) {
      const current = `${family}:${name}`;
      const style = styles.get(current);
      if (!style || visited.has(name) || visited.size >= 96) {
        missing.add(current);
        break;
      }
      visited.add(name);
      history.unshift(style);
      name = style.parent;
    }
    const result = { text: {}, paragraph: {}, cell: {}, graphic: {} };
    for (const style of [defaults.get(family), ...history]) {
      for (const group of Object.keys(result)) Object.assign(result[group], style?.[group]);
    }
    cache.set(key, result);
    return result;
  }

  return { resolve, lists };
}

function paragraphAnchors(root) {
  const byName = new Map();
  const byParagraph = new Map();
  for (const element of descendants(root, 'text:*')) {
    let name = attr(element, 'xml:id');
    if (['text:bookmark', 'text:bookmark-start', 'text:reference-mark', 'text:reference-mark-start'].includes(tag(element))) {
      name = attr(element, 'text:name');
    }
    if (!name || byName.has(name)) continue;
    let paragraph = element;
    while (paragraph && !['text:p', 'text:h'].includes(tag(paragraph))) paragraph = paragraph.parentElement;
    if (!paragraph) continue;
    if (!byParagraph.has(paragraph)) byParagraph.set(paragraph, `odt-anchor-${byParagraph.size + 1}`);
    byName.set(name, byParagraph.get(paragraph));
  }
  return { byName, byParagraph };
}

function linkAddress(value, anchors) {
  const href = value.trim();
  if (href.startsWith('#')) {
    const identifier = href.slice(1);
    const id = anchors.get(identifier) || anchors.get(unescapeUrl(identifier));
    return id ? `#${id}` : '';
  }
  return /^(https?:\/\/|mailto:)[^\u0000-\u0020\u007f]+$/i.test(href) ? href : '';
}

function bounds(element) {
  const [x, y, width, height] = ['x', 'y', 'width', 'height'].map(name => pixels(attr(element, `svg:${name}`)));
  return { x, y, width, height };
}

function embeddedImage(frame, media) {
  for (const source of frame.children) {
    if (tag(source) !== 'draw:image') continue;
    const path = imagePath(source);
    const entry = media.get(path);
    if (entry) return { path, ...entry };
  }
  return null;
}

function isRectangle(element) {
  return tag(element) === 'draw:custom-shape' && attr(child(element, 'draw:enhanced-geometry'), 'draw:type') === 'rectangle';
}

async function convert(root, styleDocuments, media, formulas = new Map()) {
  const missingStyles = new Set();
  const { resolve, lists } = readStyles(styleDocuments, missingStyles);
  const page = styleDocuments.map(root => descendants(root, 'style:page-layout-properties')[0]).find(Boolean);
  const pageWidth = pixels(attr(page, 'fo:page-width')) - pixels(attr(page, 'fo:margin-left')) - pixels(attr(page, 'fo:margin-right'));
  const { bakedImages, bakedShapes, offPageShapes = new Set(), bakedParagraphs = new Set() } = await bakeWriterDrawings(root, { resolve, imageFor: frame => embeddedImage(frame, media), pageWidth: pageWidth || 643 });
  const anchors = paragraphAnchors(root);
  const assignedIds = new Set();
  const assetsBySource = new Map();
  const listPositions = new Map();
  const stats = { paragraphs: 0, headings: 0, lists: 0, images: 0, tables: 0 };
  let missingImages = 0;
  let removedDrawings = 0;
  let missingLinks = 0;
  let editableCallouts = 0;
  let adjustedLayout = false;
  let adjustedNumbering = false;
  let outputNodes = 0;
  let outputChars = 0;

  function htmlElement(name) {
    if (++outputNodes > NODE_LIMIT) throw new Error(LIMIT_ERROR);
    return document.createElement(name);
  }

  function typography(output, text) {
    const textColor = color(text['fo:color']);
    const family = fontFamily(text['fo:font-family']);
    const size = text['fo:font-size'];
    if (textColor) output.style.color = textColor;
    if (family) output.style.fontFamily = family;
    if (lengthPattern.test(size) && parseFloat(size) > 0) output.style.fontSize = size;
  }

  function appendText(target, value, text, base) {
    if (!value) return;
    outputChars += value.length;
    if (outputChars > XML_LIMIT || ++outputNodes > NODE_LIMIT) throw new Error(LIMIT_ERROR);
    let parent = target;
    const highlight = color(text['fo:background-color']);
    const size = text['fo:font-size'] === base['fo:font-size'] ? '' : text['fo:font-size'];
    const family = text['fo:font-family'] === base['fo:font-family'] ? '' : text['fo:font-family'];
    const textColor = text['fo:color'] === base['fo:color'] ? '' : text['fo:color'];
    if (size || family || textColor) {
      const span = htmlElement('span');
      typography(span, { 'fo:font-size': size, 'fo:font-family': family, 'fo:color': textColor });
      if (span.style.length) {
        parent.append(span);
        parent = span;
      }
    }
    if (highlight) {
      const mark = htmlElement('mark');
      mark.style.backgroundColor = highlight;
      parent.append(mark);
      parent = mark;
    }

    const bold = /^(bold|[6-9]00)$/.test(text['fo:font-weight']);
    const italic = /^(italic|oblique)$/.test(text['fo:font-style']);
    const underline = text['style:text-underline-style'] && text['style:text-underline-style'] !== 'none';
    const crossed = text['style:text-line-through-style'] && text['style:text-line-through-style'] !== 'none';
    const position = text['style:text-position']?.split(' ')[0] ?? '';
    const superscript = position === 'super' || (position.endsWith('%') && parseFloat(position) > 0);
    const subscript = position === 'sub' || (position.endsWith('%') && parseFloat(position) < 0);
    for (const [active, name] of [[bold, 'strong'], [italic, 'em'], [underline, 'u'], [crossed, 's'], [superscript, 'sup'], [subscript, 'sub']]) {
      if (!active) continue;
      const mark = htmlElement(name);
      parent.append(mark);
      parent = mark;
    }
    parent.append(value);
  }

  function imageAnchor(frame) {
    return attr(frame, 'text:anchor-type') || resolve('graphic', attr(frame, 'draw:style-name')).graphic['text:anchor-type'];
  }

  function picture(frame) {
    if (bakedShapes.has(frame)) return null;
    const baked = bakedImages.get(frame);
    const entry = formulas.get(frame) || embeddedImage(frame, media)
      || (baked ? { path: 'figura-writer.png', type: 'image/png', alt: 'Diagrama' } : null);
    if (!entry) {
      if (child(frame, 'draw:image')) missingImages++;
      else removedDrawings++;
      return null;
    }
    const key = baked || formulas.has(frame) ? frame : entry.path;
    if (!assetsBySource.has(key)) {
      const asset = {
        id: `odt-image-${assetsBySource.size + 1}`,
        name: baked ? `${entry.path.split('/').at(-1).replace(/\.[^.]+$/, '')}-anotado.png` : entry.path.split('/').at(-1),
        blob: baked?.blob ?? new Blob([entry.bytes], { type: entry.type }),
      };
      assetsBySource.set(key, asset);
    }

    const image = htmlElement('img');
    image.dataset.odtAsset = assetsBySource.get(key).id;
    image.alt = child(frame, 'svg:title')?.textContent.trim() || child(frame, 'svg:desc')?.textContent.trim() || entry.alt || attr(frame, 'draw:name');
    if (baked?.labels.length) image.alt += ` — ${baked.labels.join(' · ')}`;
    const { x, y, width, height } = baked ?? bounds(frame);
    const scale = Math.min(1, 8192 / Math.max(width, height, 1));
    if (width > 0) image.width = Math.max(1, Math.round(width * scale));
    if (height > 0) image.height = Math.max(1, Math.round(height * scale));
    if (imageAnchor(frame) !== 'as-char') adjustedLayout = true;
    stats.images++;
    return { image, x, y, height: Math.max(1, height) };
  }

  function labelsFor(shape) {
    const source = child(shape, 'draw:text-box') || shape;
    return Array.from(source.children).filter(element => tag(element) === 'text:p' && element.textContent.trim());
  }

  function renderCallout(target, shape) {
    if (bakedShapes.has(shape) || offPageShapes.has(shape)) return;
    if (bakedImages.has(shape)) {
      const paragraph = htmlElement('p');
      appendPictures(paragraph, [shape]);
      if (paragraph.childElementCount) target.append(paragraph);
      return;
    }
    const labels = labelsFor(shape);
    if (labels.length) {
      const { graphic } = resolve('graphic', attr(shape, 'draw:style-name'));
      const fill = graphic['draw:fill'] === 'none' ? '' : color(graphic['draw:fill-color']);
      for (const label of labels) renderParagraph(target, label, fill);
      editableCallouts++;
      adjustedLayout = true;
    } else if (!bakedShapes.has(shape)) {
      removedDrawings++;
    }
  }
  function appendPictures(target, frames, floatingRows) {
    const positioned = [];
    for (const frame of frames) {
      const placement = picture(frame);
      if (!placement) continue;
      if (imageAnchor(frame) === 'as-char') {
        target.append(placement.image);
        continue;
      }
      positioned.push({ ...placement, frame });
    }

    const rows = [];
    for (const placement of positioned.sort((a, b) => a.y - b.y)) {
      const row = rows.at(-1);
      const end = placement.y + placement.height;
      const overlap = row && Math.min(row.bottom, end) - Math.max(row.top, placement.y);
      // Adjacent rows may overlap slightly because Writer rounds the frame coordinates.
      if (row && overlap > Math.min(row.bottom - row.top, placement.height) / 4) {
        row.images.push(placement);
        row.top = Math.max(row.top, placement.y);
        row.bottom = Math.min(row.bottom, end);
      } else {
        rows.push({ top: placement.y, bottom: end, images: [placement] });
      }
    }
    for (const [index, row] of rows.entries()) {
      const separator = index ? htmlElement('br') : null;
      if (separator) target.append(separator);
      const images = row.images.sort((a, b) => a.x - b.x).map(({ image }) => image);
      target.append(...images);
      floatingRows?.push({ images, frame: row.images[0].frame, top: row.top, separator });
    }
  }

  function appendInline(target, source, text, base, callouts, floatingRows) {
    const frames = [];
    const flushFrames = () => {
      if (frames.length) appendPictures(target, frames.splice(0), floatingRows);
    };
    for (const node of source.childNodes) {
      const kind = tag(node);
      if (kind === 'draw:frame' && child(node, 'draw:text-box')) {
        callouts.push(node);
        continue;
      }
      if (kind === 'draw:frame' && imageAnchor(node) !== 'as-char') {
        frames.push(node);
        continue;
      }
      if (kind === 'text:soft-page-break') {
        adjustedLayout = true;
        continue;
      }
      if (['text:bookmark', 'text:bookmark-start', 'text:bookmark-end', 'text:reference-mark', 'text:reference-mark-start', 'text:reference-mark-end'].includes(kind)) continue;
      if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE) {
        if (frames.length && !node.data.trim() && tag(node.nextSibling) === 'draw:frame') continue;
        flushFrames();
        appendText(target, node.data, text, base);
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (kind.startsWith('draw:') && !['draw:frame', 'draw:g', 'draw:a'].includes(kind)) {
        callouts.push(node);
        continue;
      }
      if (kind === 'draw:g' && Array.from(node.children).every(isRectangle)) {
        for (const shape of node.children) callouts.push(shape);
        continue;
      }

      flushFrames();
      switch (kind) {
        case 'text:span': {
          const applied = resolve('text', attr(node, 'text:style-name'));
          appendInline(target, node, { ...text, ...applied.text }, base, callouts, floatingRows);
          break;
        }
        case 'text:a':
        case 'draw:a': {
          const address = linkAddress(attr(node, 'xlink:href'), anchors.byName);
          let destination = target;
          if (address) {
            destination = htmlElement('a');
            destination.setAttribute('href', address);
            target.append(destination);
          } else {
            missingLinks++;
          }
          appendInline(destination, node, text, base, callouts, floatingRows);
          break;
        }
        case 'text:s':
          appendText(target, '\u00a0'.repeat(number(attr(node, 'text:c'))), text, base);
          break;
        case 'text:tab':
          appendText(target, '\u00a0'.repeat(4), text, base);
          break;
        case 'text:line-break':
          target.append(htmlElement('br'));
          break;
        case 'draw:frame':
          appendPictures(target, [node]);
          break;
        case 'text:note':
          appendInline(target, child(node, 'text:note-citation') ?? node, text, base, callouts, floatingRows);
          adjustedLayout = true;
          break;
        default:
          if (kind.startsWith('text:') || kind === 'draw:g') appendInline(target, node, text, base, callouts, floatingRows);
      }
    }
    flushFrames();
  }

  function renderParagraph(target, source, calloutFill = '') {
    if (bakedParagraphs.has(source)) {
      for (const shape of bakedImages.keys()) if (source.contains(shape)) renderCallout(target, shape);
      return;
    }
    const isHeading = tag(source) === 'text:h';
    const level = isHeading ? Math.min(6, number(attr(source, 'text:outline-level'))) : 0;
    const paragraph = htmlElement(isHeading ? `h${level}` : 'p');
    const { paragraph: properties, text } = resolve('paragraph', attr(source, 'text:style-name'));
    const id = anchors.byParagraph.get(source);
    if (id && !assignedIds.has(id)) {
      paragraph.id = id;
      assignedIds.add(id);
    }
    const alignment = properties['fo:text-align'];
    if (/^(left|right|center|justify|start|end)$/.test(alignment)) {
      paragraph.style.textAlign = alignment === 'start' ? 'left' : alignment === 'end' ? 'right' : alignment;
    }
    const background = calloutFill || color(properties['fo:background-color']);
    if (background) paragraph.style.backgroundColor = background;
    for (const name of ['margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'text-indent', 'line-height']) {
      const value = properties[`fo:${name}`];
      if (lengthPattern.test(value)) {
        const converted = name === 'line-height' && value.endsWith('%') ? `${parseFloat(value) / 100}` : value;
        paragraph.style.setProperty(name, converted);
      }
    }
    if (properties['fo:break-before'] === 'page' || properties['fo:break-after'] === 'page') adjustedLayout = true;
    typography(paragraph, text);
    const callouts = [];
    const floatingRows = [];
    appendInline(paragraph, source, text, text, callouts, floatingRows);
    if (!paragraph.childNodes.length) paragraph.append(htmlElement('br'));
    target.append(paragraph);
    // An object anchored to a character can float outside the line that contains that character.
    if (floatingRows.length && paragraph.textContent.trim()) {
      for (const { images, frame, top, separator } of floatingRows) {
        const row = htmlElement('p');
        row.style.textAlign = paragraph.style.textAlign;
        const link = images[0].closest('a');
        const linkedRow = link?.cloneNode(false);
        (linkedRow || row).append(...images);
        if (linkedRow) row.append(linkedRow);
        separator?.remove();
        if (link && !link.hasChildNodes()) link.remove();

        const { graphic } = resolve('graphic', attr(frame, 'draw:style-name'));
        const above = top < 0 && graphic['style:vertical-pos'] === 'from-top' &&
          ['paragraph', 'paragraph-content'].includes(graphic['style:vertical-rel']);
        if (above) paragraph.before(row);
        else target.append(row);
      }
    }
    if (isHeading) stats.headings++;
    else stats.paragraphs++;
    for (const shape of callouts) renderCallout(target, shape);
  }

  function renderList(target, source, depth, inheritedName) {
    const name = attr(source, 'text:style-name') || inheritedName;
    const style = lists.get(name);
    if (name && !style) missingStyles.add(`list:${name}`);
    const level = style?.get(String(depth)) ?? style?.get('1');
    const format = attr(level, 'style:num-format');
    const ordered = tag(level) === 'text:list-level-style-number' && format !== '';
    const list = htmlElement(ordered ? 'ol' : 'ul');
    const key = `${depth}:${name}`;
    const continues = attr(source, 'text:continue-list');
    let index = number(attr(level, 'text:start-value'), 1, 1_000_000);
    if (continues || attr(source, 'text:continue-numbering') === 'true') {
      index = listPositions.get(continues ? `id:${continues}` : key) ?? index;
    }
    if (ordered && ['a', 'A', 'i', 'I'].includes(format)) list.type = format;
    else if (ordered && format !== '1') adjustedNumbering = true;
    if (ordered && (attr(level, 'style:num-prefix') || !['', '.'].includes(attr(level, 'style:num-suffix')) || Number(attr(level, 'text:display-levels')) > 1)) adjustedNumbering = true;
    if (tag(level) === 'text:list-level-style-image') adjustedNumbering = true;
    for (const item of source.children) {
      if (tag(item) === 'text:list-header') {
        renderBlocks(target, item, depth + 1, name);
        continue;
      }
      if (tag(item) !== 'text:list-item') continue;
      const li = htmlElement('li');
      const restart = number(attr(item, 'text:start-value'), 0, 1_000_000);
      if (ordered && restart) index = restart;
      if (ordered && !list.childElementCount && index !== 1) list.start = index;
      if (ordered && list.childElementCount && restart) li.value = restart;
      renderBlocks(li, item, depth + 1, name);
      if (li.firstElementChild?.localName !== 'p') li.prepend(htmlElement('p'));
      list.append(li);
      index++;
    }
    if (!list.childElementCount) return;
    target.append(list);
    if (ordered) {
      listPositions.set(key, index);
      const id = attr(source, 'xml:id');
      if (id) listPositions.set(`id:${id}`, index);
    }
    stats.lists++;
  }

  function renderTable(target, source) {
    const table = htmlElement('table');
    const body = htmlElement('tbody');
    table.append(body);
    function renderRows(group, header = false) {
      for (const row of group.children) {
        const kind = tag(row);
        if (['table:table-header-rows', 'table:table-rows', 'table:table-row-group'].includes(kind)) {
          renderRows(row, header || kind === 'table:table-header-rows');
        }
        if (kind !== 'table:table-row') continue;
        const rowCount = number(attr(row, 'table:number-rows-repeated'));
        for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {
          const tr = htmlElement('tr');
          for (const cell of row.children) {
            // Covered cells are accounted for by the owning cell's colspan or rowspan.
            if (tag(cell) !== 'table:table-cell') continue;
            const count = number(attr(cell, 'table:number-columns-repeated'));
            const colspan = number(attr(cell, 'table:number-columns-spanned'));
            const rowspan = number(attr(cell, 'table:number-rows-spanned'));
            const { cell: props } = resolve('table-cell', attr(cell, 'table:style-name') || attr(row, 'table:default-cell-style-name'));
            const vertical = props['style:vertical-align'];
            const background = color(props['fo:background-color']);
            for (let index = 0; index < count; index++) {
              const td = htmlElement(header ? 'th' : 'td');
              if (colspan > 1) td.colSpan = colspan;
              if (rowspan > 1) td.rowSpan = rowspan;
              if (background) td.style.backgroundColor = background;
              if (/^(top|middle|bottom)$/.test(vertical)) td.style.verticalAlign = vertical;
              renderBlocks(td, cell);
              if (!td.childElementCount) td.append(htmlElement('p'));
              tr.append(td);
            }
          }
          if (tr.childElementCount || child(row, 'table:covered-table-cell')) body.append(tr);
        }
      }
    }
    renderRows(source);
    if (body.childElementCount) {
      target.append(table);
      stats.tables++;
    }
  }

  function renderBlocks(target, source, depth = 1, listName = '') {
    for (const block of source?.children ?? []) {
      const kind = tag(block);
      switch (kind) {
        case 'text:p':
        case 'text:h':
          renderParagraph(target, block);
          break;
        case 'text:list':
          renderList(target, block, depth, listName);
          break;
        case 'table:table':
          renderTable(target, block);
          break;
        case 'text:section':
        case 'text:index-title':
        case 'text:index-body':
        case 'draw:g':
          renderBlocks(target, block, depth, listName);
          break;
        case 'draw:frame': {
          if (child(block, 'draw:text-box')) {
            renderCallout(target, block);
            break;
          }
          const paragraph = htmlElement('p');
          appendPictures(paragraph, [block]);
          if (paragraph.childElementCount) target.append(paragraph);
          break;
        }
        default:
          if (kind.startsWith('text:')) renderBlocks(target, child(block, 'text:index-body'), depth, listName);
          else if (kind.startsWith('draw:')) renderCallout(target, block);
      }
    }
  }

  const output = htmlElement('div');
  renderBlocks(output, root);
  const html = output.innerHTML || '<p><br></p>';
  if (html.length > XML_LIMIT) throw new Error(LIMIT_ERROR);

  const warnings = [];
  if (offPageShapes.size) warnings.push(`Se ignoraron ${offPageShapes.size} formas situadas fuera del área de la página en Writer.`);
  if (removedDrawings) warnings.push(removedDrawings === 1 ? 'Se omitió un objeto de dibujo que no se pudo colocar.' : `Se omitieron ${removedDrawings} objetos de dibujo que no se pudieron colocar.`);
  if (missingImages) warnings.push(missingImages === 1 ? 'Se omitió una imagen no disponible o de formato incompatible.' : `Se omitieron ${missingImages} imágenes no disponibles o de formato incompatible.`);
  if (missingLinks) warnings.push(missingLinks === 1 ? 'Se omitió un enlace sin un destino válido.' : `Se omitieron ${missingLinks} enlaces sin un destino válido.`);
  if (missingStyles.size) warnings.push(missingStyles.size === 1 ? 'Un estilo de Writer carecía de una definición utilizable.' : `${missingStyles.size} estilos de Writer carecían de una definición utilizable.`);
  if (bakedImages.size) warnings.push(bakedImages.size === 1 ? 'Se conservaron las anotaciones de una figura dentro de su imagen.' : `Se conservaron las anotaciones de ${bakedImages.size} figuras dentro de sus imágenes.`);
  if (editableCallouts) warnings.push(editableCallouts === 1 ? 'Se conservó un recuadro de Writer como texto editable.' : `Se conservaron ${editableCallouts} recuadros de Writer como texto editable.`);
  if (adjustedLayout) warnings.push('La colocación de objetos y los saltos de página se adaptaron al flujo del editor.');
  if (adjustedNumbering) warnings.push('La numeración personalizada se adaptó a listas web.');
  return { html, assets: [...assetsBySource.values()], warnings, stats };
}

export async function importWriterOdt(file, { afterToc = false } = {}) {
  if (!file?.size) throw new Error(ZIP_ERROR);
  if (file.size > PACKAGE_LIMIT) throw new Error(LIMIT_ERROR);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) throw new Error(ZIP_ERROR);

  const entries = extractEntries(bytes, new Map([
    ['mimetype', 256], ['content.xml', XML_LIMIT], ['styles.xml', XML_LIMIT], ['meta.xml', XML_LIMIT],
  ]));
  if (entries.has('mimetype') && new TextDecoder().decode(entries.get('mimetype')).trim() !== WRITER_TYPE) throw new Error(ZIP_ERROR);
  const content = readXml(entries.get('content.xml'), 'office:document-content');
  const root = child(child(content, 'office:body'), 'office:text');
  if (!root) throw new Error(ZIP_ERROR);
  const styles = readXml(entries.get('styles.xml'), 'office:document-styles');
  const meta = readXml(entries.get('meta.xml'), 'office:document-meta');
  const title = descendants(child(meta, 'office:meta'), 'dc:title')[0]?.textContent.trim()
    || file.name?.replace(/\.odt$/i, '').trim() || 'Documento de Writer';

  const toc = descendants(root, 'text:table-of-content')[0];
  const trimmed = Boolean(afterToc && toc);
  if (trimmed) {
    // The index can live in a Writer section. Keep the surrounding containers with
    // their remaining content, but remove predecessors before collecting assets or anchors.
    for (let node = toc; node !== root; node = node.parentElement) {
      while (node.previousSibling) node.previousSibling.remove();
    }
    toc.remove();
  }

  const limits = new Map();
  for (const image of descendants(root, 'draw:image')) {
    const path = imagePath(image);
    if (path) limits.set(path, IMAGE_LIMIT);
  }
  const objects = new Map();
  for (const object of descendants(root, 'draw:object')) {
    const path = imagePath(object);
    if (path) objects.set(object, `${path}/content.xml`);
  }
  if (objects.size > 128) throw new Error(LIMIT_ERROR);
  for (const path of objects.values()) limits.set(path, 512 * 1024);
  const media = new Map();
  let binaries = new Map();
  if (limits.size) {
    binaries = extractEntries(bytes, limits);
    for (const [path, image] of binaries) {
      const type = imageType(image);
      if (type) media.set(path, { bytes: image, type });
    }
  }
  const formulas = new Map();
  for (const [object, path] of objects) {
    const frame = object.parentElement;
    if (tag(frame) !== 'draw:frame' || embeddedImage(frame, media) || !binaries.has(path)) continue;
    try {
      const math = readXml(binaries.get(path), 'math:math');
      const { width, height } = bounds(frame);
      const blob = await renderWriterFormula(math, { width: width || undefined, height: height || undefined });
      const alt = Array.from(descendants(math, 'math:annotation')).find(node => node.getAttribute('encoding') === 'StarMath 5.0')?.textContent.trim() || math.textContent.trim();
      formulas.set(frame, { path: `formula-${formulas.size + 1}.png`, bytes: new Uint8Array(await blob.arrayBuffer()), type: blob.type, alt: alt.slice(0, 1000) });
    } catch (error) {
      if (error.message === LIMIT_ERROR || /supera los límites/.test(error.message)) throw error;
      // Keep the standard fallback and warning for objects that are not usable MathML.
    }
  }
  const result = await convert(root, [styles, content], media, formulas);
  if (afterToc && !toc) result.warnings.unshift('No se encontró un índice automático de Writer. Se importó el documento completo.');
  return { title, ...result, hasToc: Boolean(toc), afterToc: trimmed };
}

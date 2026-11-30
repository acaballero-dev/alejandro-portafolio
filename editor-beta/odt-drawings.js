const NS = {
  draw: 'urn:oasis:names:tc:opendocument:xmlns:drawing:1.0',
  text: 'urn:oasis:names:tc:opendocument:xmlns:text:1.0',
  svg: 'urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0',
};
const kind = node => `${Object.keys(NS).find(key => NS[key] === node?.namespaceURI)}:${node?.localName}`;
const attr = (node, name) => { const [prefix, local] = name.split(':'); return node?.getAttributeNS(NS[prefix], local) || ''; };
const units = { cm: 96 / 2.54, mm: 96 / 25.4, in: 96, pt: 96 / 72, pc: 16, px: 1 };
const px = value => /^-?(?:\d+(?:\.\d+)?|\.\d+)(cm|mm|in|pt|pc|px)$/.test(value || '') ? parseFloat(value) * units[value.slice(-2)] : 0;
const ink = value => /^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(value || '') ? value : '';
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const children = (node, type) => Array.from(node?.children || []).filter(child => kind(child) === type);
const box = node => {
  if (!['draw:line', 'draw:connector'].includes(kind(node))) return Object.fromEntries(['x', 'y', 'width', 'height'].map(key => [key, px(attr(node, `svg:${key}`))]));
  const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map(key => px(attr(node, `svg:${key}`)));
  const x = Math.min(x1, x2), y = Math.min(y1, y2);
  return { x, y, width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), x1: x1 - x, y1: y1 - y, x2: x2 - x, y2: y2 - y };
};
const intersects = (a, b, gap = 0) => a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;

function hasBodyText(node) {
  if ([Node.TEXT_NODE, Node.CDATA_SECTION_NODE].includes(node.nodeType)) return Boolean(node.textContent.trim());
  if (kind(node).startsWith('draw:')) return false;
  if (['text:s', 'text:tab'].includes(kind(node))) return true;
  return Array.from(node.childNodes).some(hasBodyText);
}

function bodyText(node) {
  if ([Node.TEXT_NODE, Node.CDATA_SECTION_NODE].includes(node.nodeType)) return node.textContent;
  if (kind(node).startsWith('draw:')) return '';
  if (kind(node) === 'text:tab') return '\t';
  if (kind(node) === 'text:s') return ' '.repeat(clamp(+attr(node, 'text:c') || 1, 1, 1000));
  if (kind(node) === 'text:line-break') return '\n';
  return Array.from(node.childNodes).map(bodyText).join('');
}

function drawings(node, result = [], group = null) {
  for (const child of node.children) {
    const type = kind(child);
    if (type === 'draw:g') {
      if (!attr(child, 'draw:transform')) drawings(child, result, child);
    } else if (type.startsWith('draw:') && type !== 'draw:a') result.push({ node: child, group });
    else if (type.startsWith('text:') || type === 'draw:a') drawings(child, result, group);
  }
  return result;
}

function shapeType(node) {
  if (kind(node) === 'draw:frame' && children(node, 'draw:text-box').length) return 'rectangle';
  if (['draw:rect', 'draw:ellipse', 'draw:line', 'draw:connector'].includes(kind(node))) return kind(node).slice(5);
  if (kind(node) !== 'draw:custom-shape') return '';
  const type = attr(children(node, 'draw:enhanced-geometry')[0], 'draw:type');
  return ['rectangle', 'round-rectangle', 'ellipse', 'cloud', 'star12', 'down-arrow', 'left-arrow', 'right-arrow', 'up-arrow'].includes(type) ? type : '';
}

function traceShape(ctx, item) {
  const { x, y, width: w, height: h } = item;
  ctx.beginPath();
  if (item.type === 'line' || item.type === 'connector') { ctx.moveTo(x + item.x1, y + item.y1); ctx.lineTo(x + item.x2, y + item.y2); }
  else if (item.type === 'rectangle' || item.type === 'rect') ctx.rect(x, y, w, h);
  else if (item.type === 'round-rectangle') ctx.roundRect(x, y, w, h, Math.min(w, h) / 6);
  else if (item.type === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (item.type === 'cloud') {
    // Known ODF shape templates never execute draw:equation or enhanced-path data.
    ctx.moveTo(x + w * .2, y + h * .8);
    for (const curve of [[-.05, .8, -.05, .35, .2, .3], [.15, -.05, .5, -.1, .6, .16], [.85, -.05, 1.08, .25, .9, .45], [1.15, .75, .85, 1.05, .65, .9], [.5, 1.1, .23, 1, .2, .8]]) {
      ctx.bezierCurveTo(...curve.map((value, index) => (index % 2 ? y : x) + value * (index % 2 ? h : w)));
    }
    ctx.closePath();
  } else if (item.type === 'star12') {
    for (let index = 0; index < 24; index++) {
      const angle = index * Math.PI / 12 - Math.PI / 2, radius = index % 2 ? .35 : .5;
      ctx[index ? 'lineTo' : 'moveTo'](x + w * (.5 + Math.cos(angle) * radius), y + h * (.5 + Math.sin(angle) * radius));
    }
    ctx.closePath();
  } else {
    const geometry = children(item.node, 'draw:enhanced-geometry')[0];
    const modifiers = attr(geometry, 'draw:modifiers').trim().split(/\s+/).map(Number);
    const head = clamp(Number.isFinite(modifiers[0]) && modifiers[0] > 0 ? modifiers[0] / 21600 : .75, .05, .95);
    const inset = clamp(Number.isFinite(modifiers[1]) ? modifiers[1] / 21600 : .25, .01, .49);
    let points;
    if (item.type.endsWith('left-arrow') || item.type.endsWith('right-arrow')) {
      const tip = modifiers.length > 1 ? head : .25;
      points = [[1, inset], [tip, inset], [tip, 0], [0, .5], [tip, 1], [tip, 1 - inset], [1, 1 - inset]];
      if (item.type === 'right-arrow') points = points.map(([x, y]) => [1 - x, y]);
    } else {
      points = [[inset, 0], [inset, head], [0, head], [.5, 1], [1, head], [1 - inset, head], [1 - inset, 0]];
      if (item.type === 'up-arrow') points = points.map(([x, y]) => [x, 1 - y]);
    }
    points.forEach(([dx, dy], index) => ctx[index ? 'lineTo' : 'moveTo'](x + dx * w, y + dy * h));
    ctx.closePath();
  }
}

function font(style) {
  const family = (style['fo:font-family'] || '"Times New Roman", serif').replace(/[;{}<>]/g, '');
  return `${/^(italic|oblique)$/.test(style['fo:font-style']) ? 'italic ' : ''}${/^(bold|[6-9]00)$/.test(style['fo:font-weight']) ? 'bold ' : ''}${px(style['fo:font-size']) || 16}px ${family}`;
}

function paintMarkers(ctx, item) {
  if (!['line', 'connector'].includes(item.type)) return;
  for (const end of ['start', 'end']) {
    const marker = item.style[`draw:marker-${end}`];
    if (!['Square', 'Arrow', 'Arrow_20_short'].includes(marker)) continue;
    const width = clamp(px(item.style[`draw:marker-${end}-width`]) || 3, .6, 128);
    const [x, y, otherX, otherY] = end === 'end' ? [item.x2, item.y2, item.x1, item.y1] : [item.x1, item.y1, item.x2, item.y2];
    ctx.save(); ctx.translate(item.x + x, item.y + y); ctx.rotate(Math.atan2(y - otherY, x - otherX));
    ctx.fillStyle = ink(item.style['svg:stroke-color']) || '#000000'; ctx.beginPath();
    if (marker === 'Square') ctx.rect(-width / 2, -width / 2, width, width);
    else { ctx.moveTo(0, 0); ctx.lineTo(-width, -width / 2); ctx.lineTo(-width, width / 2); ctx.closePath(); }
    ctx.fill(); ctx.restore();
  }
}

function paintLabel(ctx, item, resolve, measureOnly = false) {
  const source = children(item.node, 'draw:text-box')[0] || item.node;
  const paragraphLabel = item.type === 'paragraph';
  const padding = paragraphLabel ? 0 : Math.max(0, px(item.style['fo:padding']) || 2);
  const available = Math.max(1, item.width - padding * 2);
  const lines = [];
  for (const paragraph of paragraphLabel ? [item.node] : children(source, 'text:p')) {
    const base = resolve('paragraph', attr(paragraph, 'text:style-name') || attr(item.node, 'draw:text-style-name'));
    let line = { runs: [], width: 0, height: 0, align: base.paragraph['fo:text-align'] || 'left' };
    const flush = () => { line.height ||= (px(base.text['fo:font-size']) || 16) * 1.15; lines.push(line); line = { ...line, runs: [], width: 0, height: 0 }; };
    function append(value, style) {
      ctx.font = font(style);
      for (const token of value.split(/(\s+)/u)) {
        if (!token) continue;
        const width = ctx.measureText(token).width;
        if (line.width && line.width + width > available && token.trim()) flush();
        if (!paragraphLabel && !line.width && !token.trim()) continue;
        line.runs.push({ value: token, style, width, offset: line.width }); line.width += width;
        line.height = Math.max(line.height, (px(style['fo:font-size']) || 16) * 1.15);
      }
    }
    function walk(node, style) {
      for (const child of node.childNodes) {
        if ([Node.TEXT_NODE, Node.CDATA_SECTION_NODE].includes(child.nodeType)) append(child.data, style);
        else if (kind(child) === 'text:line-break') flush();
        else if (kind(child) === 'text:s') append(' '.repeat(clamp(+attr(child, 'text:c') || 1, 1, 1000)), style);
        else if (kind(child) === 'text:tab') {
          if (!paragraphLabel) append('    ', style);
          else {
            const interval = clamp(px(base.paragraph['style:tab-stop-distance']) || 48, 1, 8192);
            const next = (Math.floor((line.width + .01) / interval) + 1) * interval;
            if (next > available) flush(); else line.width = next;
          }
        }
        else if (kind(child).startsWith('text:')) walk(child, kind(child) === 'text:span' ? { ...style, ...resolve('text', attr(child, 'text:style-name')).text } : style);
      }
    }
    walk(paragraph, base.text); flush();
  }
  if (!lines.length) return { height: 0, ink: null };
  const total = lines.reduce((sum, line) => sum + line.height, 0);
  let y = item.y + padding;
  if (item.style['draw:textarea-vertical-align'] === 'middle') y = item.y + Math.max(padding, (item.height - total) / 2);
  else if (item.style['draw:textarea-vertical-align'] === 'bottom') y = item.y + Math.max(padding, item.height - padding - total);
  ctx.textBaseline = 'middle';
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const line of lines) {
    let x = item.x + padding;
    if (line.align === 'center') x += (available - line.width) / 2;
    else if (['end', 'right'].includes(line.align)) x += available - line.width;
    for (const run of line.runs) {
      ctx.font = font(run.style); ctx.fillStyle = ink(run.style['fo:color']) || '#000000';
      if (!measureOnly) ctx.fillText(run.value, x + run.offset, y + line.height / 2);
      if (run.value.trim()) { left = Math.min(left, x + run.offset); right = Math.max(right, x + run.offset + run.width); top = Math.min(top, y); bottom = Math.max(bottom, y + line.height); }
    }
    y += line.height;
  }
  return { height: total, ink: Number.isFinite(left) ? { x: left, y: top, width: right - left, height: bottom - top } : null };
}

// Writer keeps a plan and its callouts as separate, paragraph-anchored objects.
// Rasterize only connected figures, before their paragraphs become web blocks.
export async function bakeWriterDrawings(root, { resolve, imageFor, pageWidth = 643 }) {
  const bakedImages = new Map();
  const bakedShapes = new Set();
  const offPageShapes = new Set();
  const bakedParagraphs = new Set();
  let totalPixels = 0;
  const graphic = node => resolve('graphic', attr(node, 'draw:style-name')).graphic;

  async function compose(paragraphs) {
    if (bakedImages.size >= 64 || paragraphs.length > 512) return;
    const items = [];
    const rows = [];
    const lists = paragraphs.map(paragraph => kind(paragraph).startsWith('draw:') ? (kind(paragraph) === 'draw:g' ? drawings(paragraph, [], paragraph) : [{ node: paragraph, group: null }]) : drawings(paragraph));
    const hasImages = lists.some(list => list.some(({ node }) => kind(node) === 'draw:frame' && imageFor(node)));
    const scratch = document.createElement('canvas'); scratch.width = 1; scratch.height = 1;
    const measure = scratch.getContext('2d');
    let offset = 0, previousHeight = 0, previousMargin = 0;
    for (const [paragraphIndex, paragraph] of paragraphs.entries()) {
      const props = resolve('paragraph', attr(paragraph, 'text:style-name'));
      offset += previousHeight + Math.max(previousMargin, px(props.paragraph['fo:margin-top']));
      const size = px(props.text['fo:font-size']) || 16;
      const lineHeight = props.paragraph['fo:line-height'];
      previousHeight = lineHeight?.endsWith('%') ? size * clamp(parseFloat(lineHeight) / 100, .5, 5) : px(lineHeight) || size * 1.15;
      previousMargin = px(props.paragraph['fo:margin-bottom']);
      const row = { node: paragraph, type: 'paragraph', style: {}, x: px(props.paragraph['fo:margin-left']), y: offset, width: pageWidth - px(props.paragraph['fo:margin-left']) - px(props.paragraph['fo:margin-right']), height: previousHeight, paragraphIndex, order: 512 + paragraphIndex, z: Infinity };
      if (!hasImages && ['text:p', 'text:h'].includes(kind(paragraph))) {
        const measured = paintLabel(measure, row, resolve, true); row.ink = measured.ink;
        previousHeight = row.height = Math.max(previousHeight, measured.height);
      }
      rows.push(row);
      const drawingNodes = lists[paragraphIndex];
      for (const { node, group } of drawingNodes) {
        const style = graphic(node), positioning = group ? graphic(group) : style;
        const anchor = attr(group || node, 'text:anchor-type') || positioning['text:anchor-type'];
        if (!['paragraph', 'char'].includes(anchor) || attr(node, 'draw:transform') || attr(group, 'draw:transform')) continue;
        if (!['paragraph', 'paragraph-content'].includes(positioning['style:vertical-rel']) || !['paragraph', 'paragraph-content'].includes(positioning['style:horizontal-rel'])) continue;
        const entry = kind(node) === 'draw:frame' ? imageFor(node) : null;
        const type = entry ? 'image' : shapeType(node);
        const area = box(node), linear = ['line', 'connector'].includes(type);
        if (linear ? !(area.width > 0 || area.height > 0) : !(area.width > 0 && area.height > 0)) continue;
        if (Math.max(area.width, area.height, Math.abs(area.x), Math.abs(area.y)) > 8192) {
          if (!entry && type && Math.max(area.width, area.height) <= 8192 && (Math.abs(area.x) > 8192 || Math.abs(area.y) > 8192)) offPageShapes.add(node);
          continue;
        }
        if (!['top', 'from-top'].includes(positioning['style:vertical-pos'])) continue;
        const available = pageWidth - px(props.paragraph['fo:margin-left']) - px(props.paragraph['fo:margin-right']);
        if (positioning['style:horizontal-pos'] === 'center') area.x = (available - area.width) / 2;
        else if (positioning['style:horizontal-pos'] === 'right') area.x = available - area.width;
        else if (positioning['style:horizontal-pos'] !== 'from-left') continue;
        area.x += px(props.paragraph['fo:margin-left']); area.y += offset;
        if (!type || (!entry && !['none', 'solid', undefined].includes(style['draw:fill'])) || (!entry && !['none', 'solid', undefined].includes(style['draw:stroke']))) continue;
        items.push({ node, group, entry, style, type, ...area, paragraphIndex, rawY: box(node).y, z: +(attr(group || node, 'draw:z-index') || 0), order: items.length });
      }
    }
    scratch.width = 0; scratch.height = 0;
    if (items.length > 512) return;
    const images = items.filter(item => item.type === 'image');
    const supported = new Set(items.map(item => item.node));
    const safeParagraph = row => kind(row.node) === 'text:p' && !row.node.hasAttributeNS('http://www.w3.org/XML/1998/namespace', 'id') && lists[row.paragraphIndex].every(({ node }) => supported.has(node) || offPageShapes.has(node)) && !Array.from(row.node.getElementsByTagName('*')).some(node => node.hasAttributeNS('http://www.w3.org/XML/1998/namespace', 'id') || ![NS.text, NS.draw, NS.svg].includes(node.namespaceURI) || node.namespaceURI === NS.text && !['p', 'span', 's', 'tab', 'line-break'].includes(node.localName) || attr(node, 'draw:transform'));
    const prose = rows.findIndex(row => bodyText(row.node).trim() && !row.node.getElementsByTagNameNS(NS.text, 'tab').length);
    const sceneRows = prose < 0 ? rows : rows.slice(0, prose);
    const vectorScene = !images.length && items.length >= 6 && new Set(items.map(item => item.paragraphIndex)).size >= 3 && items.every(item => item.paragraphIndex < sceneRows.length) && sceneRows.every(row => safeParagraph(row) && attr(row.node, 'text:style-name') === attr(sceneRows[0].node, 'text:style-name'));
    let capturedRows = vectorScene ? sceneRows : [];
    if (!images.length && items.length === 1) {
      const outline = items[0], next = rows[outline.paragraphIndex + 1];
      if (['ellipse', 'rect', 'rectangle', 'round-rectangle'].includes(outline.type) && outline.style['draw:fill'] === 'none' && !outline.node.textContent.trim() && next?.ink && safeParagraph(rows[outline.paragraphIndex]) && safeParagraph(next) && bodyText(next.node).trim().length <= 240 && outline.width >= pageWidth / 2 && intersects(outline, next.ink) && next.ink.y + next.ink.height <= outline.y + outline.height + 2) capturedRows = [rows[outline.paragraphIndex], next];
    }
    const groups = new Map(images.map(image => [image, new Set([image])]));
    const vectors = [];
    for (const shape of items.filter(item => item.type !== 'image')) {
      const distance = image => Math.abs(image.paragraphIndex - shape.paragraphIndex);
      const horizontalGap = image => Math.max(0, image.x - shape.x - shape.width, shape.x - image.x - image.width);
      const candidates = images.filter(image => distance(image) <= 12 && horizontalGap(image) < 24);
      candidates.sort((a, b) => horizontalGap(a) - horizontalGap(b) || distance(a) - distance(b) || Number(intersects(b, shape)) - Number(intersects(a, shape)) || Math.abs(a.x + a.width / 2 - shape.x - shape.width / 2) - Math.abs(b.x + b.width / 2 - shape.x - shape.width / 2));
      let image = candidates[0];
      if (!image) { vectors.push(shape); continue; }
      // A callout below a full-width photo can label the following photo. Writer
      // places that next anchor after the first photo's wrapped area.
      if (image.paragraphIndex === shape.paragraphIndex && shape.y >= image.y + image.height) {
        const next = candidates.find(candidate => candidate.paragraphIndex > image.paragraphIndex);
        if (next) {
          shape.y = next.y + (shape.y - image.y - image.height) - shape.height;
          image = next;
        }
      } else if (!intersects(image, shape, 24) && image.paragraphIndex !== shape.paragraphIndex) {
        // Separate paragraphs can move to a new page while retaining offsets
        // from their individual anchors. Keep their nearby caption with its photo.
        shape.y = image.y + shape.rawY;
      }
      groups.get(image).add(shape);
    }
    const vectorGroups = vectorScene ? [new Set(vectors)] : [];
    for (const shape of vectorScene ? [] : vectors) {
      const connected = vectorGroups.filter(group => [...group].some(item => shape.group ? item.group === shape.group : !item.group && intersects(item, shape, 24)));
      const group = connected[0] || new Set();
      if (!connected.length) vectorGroups.push(group);
      group.add(shape);
      for (const other of connected.slice(1)) {
        for (const item of other) group.add(item);
        vectorGroups.splice(vectorGroups.indexOf(other), 1);
      }
    }
    for (const group of [...groups.values(), ...vectorGroups]) {
      const shapes = [...group].filter(item => item.type !== 'image');
      if (!shapes.length || bakedImages.size >= 64) continue;
      const groupRows = capturedRows.length && [...group].length === items.length ? capturedRows : [];
      const all = [...group, ...groupRows.filter(row => row.ink)];
      const padding = item => item.type === 'image' || item.style['draw:stroke'] === 'none' ? 0 : Math.max(.6, px(item.style['svg:stroke-width']), ...['start', 'end'].map(end => ['Square', 'Arrow', 'Arrow_20_short'].includes(item.style[`draw:marker-${end}`]) ? clamp(px(item.style[`draw:marker-${end}-width`]) || 3, .6, 128) : 0)) / 2;
      const bounds = item => item.ink || item;
      const left = Math.min(...all.map(item => bounds(item).x - padding(item)));
      const top = Math.min(...all.map(item => bounds(item).y - padding(item)));
      const width = Math.max(...all.map(item => bounds(item).x + bounds(item).width + padding(item))) - left;
      const height = Math.max(...all.map(item => bounds(item).y + bounds(item).height + padding(item))) - top;
      const scale = Math.min(2.5, 2400 / Math.max(width, height));
      const w = Math.ceil(width * scale), h = Math.ceil(height * scale);
      if (!w || !h || w * h > 6_000_000 || totalPixels + w * h > 32_000_000) continue;
      const canvas = document.createElement('canvas');
      const bitmaps = [];
      try {
        for (const item of all.filter(item => item.type === 'image')) {
          // Refuse a decompression bomb before asking the browser to decode it.
          if (item.entry.type !== 'image/png' || item.entry.bytes.length < 24) throw new Error('Unbounded drawing image');
          const header = new DataView(item.entry.bytes.buffer, item.entry.bytes.byteOffset, item.entry.bytes.byteLength);
          const sourceWidth = header.getUint32(16), sourceHeight = header.getUint32(20);
          if (header.getUint32(12) !== 0x49484452 || !sourceWidth || !sourceHeight || Math.max(sourceWidth, sourceHeight) > 8192 || sourceWidth * sourceHeight > 32_000_000) throw new Error('Unbounded drawing image');
          const bitmap = await createImageBitmap(new Blob([item.entry.bytes], { type: item.entry.type }));
          bitmaps.push(bitmap); item.bitmap = bitmap;
        }
        totalPixels += w * h;
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d'); ctx.scale(scale, scale); ctx.translate(-left, -top);
        if (!all.some(item => item.type === 'image')) { ctx.fillStyle = '#ffffff'; ctx.fillRect(left, top, width, height); }
        for (const item of all.sort((a, b) => a.z - b.z || a.order - b.order)) {
          if (item.type === 'image') ctx.drawImage(item.bitmap, item.x, item.y, item.width, item.height);
          else if (item.type === 'paragraph') paintLabel(ctx, item, resolve);
          else {
            ctx.save();
            ctx.globalAlpha = item.style['draw:opacity']?.endsWith('%') ? clamp(parseFloat(item.style['draw:opacity']) / 100, 0, 1) : 1;
            traceShape(ctx, item);
            if (!['line', 'connector'].includes(item.type) && item.style['draw:fill'] !== 'none') { ctx.fillStyle = ink(item.style['draw:fill-color']) || '#ffffff'; ctx.fill(); }
            ctx.globalAlpha = 1;
            if (item.style['draw:stroke'] !== 'none') { ctx.strokeStyle = ink(item.style['svg:stroke-color']) || '#000000'; ctx.lineWidth = px(item.style['svg:stroke-width']) || .6; ctx.stroke(); }
            paintMarkers(ctx, item);
            paintLabel(ctx, item, resolve); ctx.restore();
          }
        }
        const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
        if (!blob || blob.size > 16 * 1024 * 1024) continue;
        const first = all.filter(item => item.type === 'image').sort((a, b) => a.order - b.order)[0] || all.toSorted((a, b) => a.order - b.order)[0];
        const labels = [...shapes.map(item => item.node.textContent.trim()), ...groupRows.map(row => bodyText(row.node).replace(/\s+/gu, ' ').trim())].filter(Boolean);
        bakedImages.set(first.node, { blob, width, height, x: left, y: top, labels });
        for (const item of group) if (item !== first) bakedShapes.add(item.node);
        for (const row of groupRows) bakedParagraphs.add(row.node);
      } catch {
        // Leave originals and editable labels in place if compositing is unavailable.
      } finally {
        for (const bitmap of bitmaps) bitmap.close();
        canvas.width = 0; canvas.height = 0;
      }
    }
  }

  async function walk(container) {
    let run = [];
    const flush = async () => { await compose(run); run = []; };
    for (const block of container.children) {
      if (run.length >= 512) await flush();
      const paragraph = ['text:p', 'text:h'].includes(kind(block));
      if (paragraph) {
        const props = resolve('paragraph', attr(block, 'text:style-name')).paragraph;
        if (props['fo:break-before'] === 'page') await flush();
        const current = drawings(block);
        const hasImage = list => list.some(({ node }) => kind(node) === 'draw:frame' && imageFor(node));
        if (hasImage(current)) {
          const pending = run.flatMap(item => drawings(item));
          if (pending.length >= 6 && !hasImage(pending) && pending.some(({ node }) => ['draw:line', 'draw:connector'].includes(kind(node)))) await flush();
        }
        if (!hasBodyText(block) || current.length || run.length && block.getElementsByTagNameNS(NS.text, 'tab').length) run.push(block);
        else { if (run.length) run.push(block); await flush(); }
        if (props['fo:break-after'] === 'page') await flush();
      } else {
        await flush(); if (kind(block).startsWith('draw:')) await compose([block]); else await walk(block);
      }
    }
    await flush();
  }
  await walk(root);
  return { bakedImages, bakedShapes, offPageShapes, bakedParagraphs };
}

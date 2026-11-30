const MATH_NS = 'http://www.w3.org/1998/Math/MathML';
const SVG_NS = 'http://www.w3.org/2000/svg';
const LIMIT_ERROR = 'La fórmula de Writer supera los límites de tamaño o complejidad.';
const RENDER_ERROR = 'No se pudo convertir la fórmula de Writer en una imagen.';
const ELEMENTS = new Set(('math semantics mrow mi mn mo mtext ms mspace mfrac msqrt mroot '
  + 'mstyle merror mpadded mphantom mfenced menclose msub msup msubsup munder mover '
  + 'munderover mmultiscripts mprescripts none mtable mtr mtd mlabeledtr').split(' '));
const TOKENS = new Set(['mi', 'mn', 'mo', 'mtext', 'ms']);
const EXPRESSIONS = new Set(['math', 'mrow', 'mstyle', 'mtd']);
const BOOLEAN = /^(true|false)$/;
const LENGTH = /^(?:[+-]?(?:\d{1,2}(?:\.\d{1,3})?|\.\d{1,3})(?:em|ex|px|pt|cm|mm|in|%)?|(?:negative)?(?:veryverythin|verythin|thin|medium|thick|verythick|veryverythick)mathspace)$/;
const ATTRIBUTES = {
  display: /^(block|inline)$/,
  mathvariant: /^(normal|bold|italic|bold-italic|double-struck|bold-fraktur|script|bold-script|fraktur|sans-serif|bold-sans-serif|sans-serif-italic|sans-serif-bold-italic|monospace|initial|tailed|looped|stretched)$/,
  displaystyle: BOOLEAN, stretchy: BOOLEAN, symmetric: BOOLEAN, fence: BOOLEAN,
  separator: BOOLEAN, accent: BOOLEAN, accentunder: BOOLEAN, largeop: BOOLEAN, movablelimits: BOOLEAN,
  form: /^(prefix|infix|postfix)$/,
  scriptlevel: /^[+-]?[0-8]$/,
  linethickness: LENGTH, lspace: LENGTH, rspace: LENGTH,
  width: LENGTH, height: LENGTH, depth: LENGTH, voffset: LENGTH,
  columnspan: /^[1-9]\d?$/, rowspan: /^[1-9]\d?$/,
  columnalign: /^(left|center|right)( (left|center|right)){0,15}$/,
  rowalign: /^(top|bottom|center|baseline|axis)( (top|bottom|center|baseline|axis)){0,15}$/,
  notation: /^(longdiv|actuarial|radical|box|roundedbox|circle|left|right|top|bottom|updiagonalstrike|downdiagonalstrike|verticalstrike|horizontalstrike)( (longdiv|actuarial|radical|box|roundedbox|circle|left|right|top|bottom|updiagonalstrike|downdiagonalstrike|verticalstrike|horizontalstrike)){0,7}$/,
};

function safeMath(root) {
  if (root?.namespaceURI !== MATH_NS || root.localName !== 'math') throw new Error(RENDER_ERROR);
  let nodes = 0;
  let characters = 0;
  function copy(source, depth = 0) {
    if (++nodes > 4096 || depth > 48) throw new Error(LIMIT_ERROR);
    if (source.nodeType === 3) {
      if (!TOKENS.has(source.parentElement?.localName)) return null;
      characters += source.textContent.length;
      if (characters > 16_384) throw new Error(LIMIT_ERROR);
      return document.createTextNode(source.textContent);
    }
    if (source.nodeType !== 1 || source.namespaceURI !== MATH_NS || !ELEMENTS.has(source.localName)) return null;
    const target = document.createElementNS(MATH_NS, source.localName);
    for (const [name, pattern] of Object.entries(ATTRIBUTES)) {
      const value = source.getAttribute(name);
      if (value !== null && value.length < 256 && pattern.test(value)) target.setAttribute(name, value);
    }
    const variant = target.getAttribute('mathvariant') || '';
    // MathML Core only retains the normal variant; Writer also uses italic words.
    if (variant.includes('italic')) target.style.fontStyle = 'italic';
    if (variant.includes('bold')) target.style.fontWeight = 'bold';
    for (const sourceChild of source.childNodes) {
      const targetChild = copy(sourceChild, depth + 1);
      if (!targetChild) continue;
      const previous = target.lastElementChild;
      const isWord = node => node?.localName === 'mi' && /\p{L}{2}/u.test(node.textContent);
      if (EXPRESSIONS.has(target.localName) && previous && targetChild.nodeType === 1
        && !['mo', 'mspace'].includes(previous.localName) && !['mo', 'mspace'].includes(targetChild.localName)
        && (isWord(previous) || isWord(targetChild))) {
        // LibreOffice's StarMath spaces word tokens; native MathML otherwise joins them.
        const space = document.createElementNS(MATH_NS, 'mspace');
        space.setAttribute('width', '0.16em');
        target.append(space);
      }
      target.append(targetChild);
    }
    return target;
  }
  const math = copy(root);
  if (!math.textContent.trim()) throw new Error(RENDER_ERROR);
  Object.assign(math.style, { display: 'block', width: 'max-content', margin: '0' });
  return math;
}

/** Rasterize presentation MathML locally. Dimensions are CSS pixels; ink defaults to the dark reader's light text. */
export async function renderWriterFormula(mathRoot, { width, height, color = '#f5f5f5' } = {}) {
  for (const dimension of [width, height]) {
    if (dimension !== undefined && (!Number.isFinite(dimension) || dimension <= 0 || dimension > 16_384)) throw new Error(LIMIT_ERROR);
  }
  if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) throw new Error(RENDER_ERROR);
  if (!CSS.supports('math-style', 'normal')) throw new Error(RENDER_ERROR);
  const math = safeMath(mathRoot);
  const surface = document.createElement('div');
  surface.dataset.writerFormula = '';
  surface.style.cssText = 'all:initial;position:fixed;left:-100000px;top:0;visibility:hidden;width:max-content;pointer-events:none';
  const shadow = surface.attachShadow({ mode: 'closed' });
  const content = document.createElement('div');
  content.style.cssText = `display:inline-block;width:max-content;margin:0;padding:4px;font-family:math;font-size:24px;line-height:normal;color:${color};color-scheme:only light;white-space:pre`;
  content.append(math);
  shadow.append(content);
  (document.body || document.documentElement).append(surface);
  try {
    const natural = content.getBoundingClientRect();
    if (!natural.width || !natural.height || natural.width > 4096 || natural.height > 2048) throw new Error(LIMIT_ERROR);
    const targetWidth = width ?? (height ? natural.width * height / natural.height : natural.width);
    const targetHeight = height ?? (width ? natural.height * width / natural.width : natural.height);
    const fit = Math.min(targetWidth / natural.width, targetHeight / natural.height);
    const resolution = Math.min(2, 4096 / targetWidth, 4096 / targetHeight, Math.sqrt(4_000_000 / (targetWidth * targetHeight)));
    const pixelWidth = Math.max(1, Math.floor(targetWidth * resolution));
    const pixelHeight = Math.max(1, Math.floor(targetHeight * resolution));

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', pixelWidth);
    svg.setAttribute('height', pixelHeight);
    svg.setAttribute('viewBox', `0 0 ${targetWidth} ${targetHeight}`);
    const group = document.createElementNS(SVG_NS, 'g');
    group.setAttribute('transform', `translate(${(targetWidth - natural.width * fit) / 2} ${(targetHeight - natural.height * fit) / 2}) scale(${fit})`);
    const foreign = document.createElementNS(SVG_NS, 'foreignObject');
    foreign.setAttribute('width', Math.ceil(natural.width));
    foreign.setAttribute('height', Math.ceil(natural.height));
    foreign.append(content.cloneNode(true));
    group.append(foreign);
    svg.append(group);

    const image = new Image();
    // SVG foreignObject can taint a canvas when loaded through an object URL in Chromium.
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error(RENDER_ERROR);
    context.drawImage(image, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob || blob.size > 4 * 1024 * 1024) throw new Error(RENDER_ERROR);
    return blob;
  } finally {
    surface.remove();
  }
}

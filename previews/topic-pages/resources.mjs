const choices = {
  file: ['row', 'tile', 'icon', 'compact', 'minimal'],
  link: ['row', 'card', 'icon', 'button', 'pill'],
};
export const fileIconChoices = [
  ['auto', 'Automático según la extensión'],
  ['notepad', 'Bloc de notas'],
  ['generic', 'Documento genérico'],
];
const bounded = (value, fallback, min, max) => Number.isFinite(+value) ? Math.max(min, Math.min(max, +value)) : fallback;

export function resourceOptions(block) {
  const views = choices[block.type] || choices.link;
  const view = views.includes(block.resourceView) ? block.resourceView : 'row';
  const plain = view === 'icon';
  const tile = plain || view === 'tile' || view === 'card';
  const columns = Math.round(bounded(block.resourceColumns ?? (tile ? 3 : 1), 1, 1, 4));
  return {
    view, tile, plain, columns,
    iconSize: bounded(block.resourceIconSize ?? (tile ? 88 : block.type === 'file' ? view === 'compact' ? 30 : 44 : 36), 36, 20, 160),
    color: /^#[0-9a-f]{6}$/i.test(block.resourceColor || '') ? block.resourceColor : block.type === 'link' ? '#60a5fa' : '#ef4444',
    align: ['left', 'center', 'right'].includes(block.resourceAlign) ? block.resourceAlign : tile ? 'center' : 'left',
    metadata: !plain && block.resourceMetadata !== false,
    actions: !plain && block.resourceActions !== false,
    icon: plain || block.resourceIcon !== false,
    fileIcon: fileIconChoices.some(([value]) => value === block.resourceFileIcon) ? block.resourceFileIcon : 'auto',
  };
}

export function decorateResourceBlock(node, block) {
  if (!['file', 'link'].includes(block.type)) return;
  const options = resourceOptions(block);
  node.classList.add('resource-block');
  node.classList.toggle('resource-tile', options.tile);
  node.style.setProperty('--resource-span', String(12 / options.columns));
}

export function decorateResource(node, block) {
  const options = resourceOptions(block);
  node.dataset.resourceView = options.view;
  node.style.setProperty('--resource-icon-size', options.iconSize + 'px');
  node.style.setProperty('--resource-color', options.color);
  node.style.setProperty('--resource-align', options.align);
  node.style.setProperty('--resource-icon-start', options.align === 'left' ? '0' : 'auto');
  node.style.setProperty('--resource-icon-end', options.align === 'right' ? '0' : 'auto');
  node.style.setProperty('--resource-icon-align', options.align === 'left' ? 'flex-start' : options.align === 'right' ? 'flex-end' : 'center');
  if (block.resourceRadius !== undefined) node.style.borderRadius = bounded(block.resourceRadius, 8, 0, 40) + 'px';
  return options;
}

export function documentIcon(doc, label) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 64 80');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = doc.createElementNS(ns, 'path');
  path.setAttribute('d', 'M10 3h29l15 16v54a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4ZM39 3v17h15');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '3');
  path.setAttribute('stroke-linejoin', 'round');
  const text = doc.createElementNS(ns, 'text');
  text.setAttribute('x', '30'); text.setAttribute('y', '52');
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('font-family', 'system-ui, sans-serif');
  text.setAttribute('font-size', label.length > 4 ? '10' : '14');
  text.setAttribute('font-weight', '700');
  text.setAttribute('fill', 'currentColor');
  text.textContent = label;
  svg.append(path, text);
  return svg;
}

export function linkIcon(doc, video = false) {
  const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  const path=doc.createElementNS(ns,'path');
  path.setAttribute('d',video?'M25 17 47 32 25 47Z':'M27 21l6-6a12 12 0 0 1 17 17l-9 9a12 12 0 0 1-17 0m13 2-6 6a12 12 0 0 1-17-17l9-9a12 12 0 0 1 17 0M24 40l16-16');
  path.setAttribute('fill',video?'currentColor':'none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width',video?'2':'4');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);return svg;
}

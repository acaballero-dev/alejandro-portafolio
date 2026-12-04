import { showApp } from './windows.js';

const byId = id => document.getElementById('pdf-' + id);
const viewport = byId('viewport');
const sheet = byId('sheet');
const message = byId('message');
const status = byId('status');
const previous = byId('prev');
const next = byId('next');
const pageInput = byId('page');
const total = byId('total');
const zoom = byId('zoom');
const zoomOut = byId('zoom-out');
const zoomIn = byId('zoom-in');
const rotate = byId('rotate');
const pageList = byId('pages');
const pageToggle = byId('toggle-pages');
const download = byId('download');
const external = byId('external');
const runtime = new URL('./pdf-runtime/', import.meta.url);
const zoomSteps = [...zoom.options].map(option => Number(option.value)).filter(Number.isFinite);
let session;
let frame;

function mediaUrl(href) {
  const url = new URL(href, location.origin);
  const storage = '/v0/b/alejandro-portafolio.firebasestorage.app/o/';
  const proxy = '/_blog-media/public-file/blog-files/';
  if (url.origin === 'https://firebasestorage.googleapis.com' && url.pathname.startsWith(storage)) {
    const object = url.pathname.slice(storage.length);
    if (/^blog-files%2f[a-z0-9_-][a-z0-9_.-]*$/i.test(object)) {
      return mediaUrl(proxy + object.slice('blog-files%2f'.length) + '?token=' + url.searchParams.get('token'));
    }
  }
  if (url.origin !== location.origin || !url.pathname.startsWith(proxy)) throw new Error('Dirección de PDF no válida');
  url.searchParams.delete('download');
  return url;
}

function showMessage(text, offerExternal = false) {
  sheet.hidden = true;
  status.textContent = text;
  external.hidden = !offerExternal;
  message.hidden = false;
}

function showPages(show) {
  pageToggle.setAttribute('aria-expanded', String(show));
  pageList.hidden = !show;
  if (show) pageList.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
}

function updateControls() {
  const count = session?.document?.numPages || 0;
  const page = session?.page || 1;
  pageInput.value = count ? page : '';
  pageInput.max = count || 1;
  total.textContent = count ? '/ ' + count : '';
  for (const control of [pageInput, zoom, rotate, pageToggle]) control.disabled = !count;
  previous.disabled = !count || page === 1;
  next.disabled = !count || page === count;
  zoomOut.disabled = !count || (session?.scale ?? 1) <= zoomSteps[0];
  zoomIn.disabled = !count || (session?.scale ?? 1) >= zoomSteps.at(-1);
}

function selectPage(page, fromBottom = false) {
  if (!session?.document) return;
  const oldPage = session.page;
  const number = Math.max(1, Math.min(Number.isFinite(page) ? Math.round(page) : oldPage, session.document.numPages));
  session.page = number;
  updateControls();
  if (number === oldPage) return;
  pageList.children[oldPage - 1].removeAttribute('aria-current');
  const current = pageList.children[number - 1];
  current.setAttribute('aria-current', 'page');
  if (!pageList.hidden) current.scrollIntoView({ block: 'nearest' });
  session.scrollToBottom = fromBottom;
  viewport.scrollTo(0, 0);
  scheduleRender();
}

function setZoom(value) {
  if (!session?.document) return;
  zoom.value = value;
  scheduleRender();
}

function stepZoom(direction) {
  if (!session?.document) return;
  const steps = direction > 0 ? zoomSteps : zoomSteps.toReversed();
  const step = steps.find(value => direction * (value - session.scale) > 0.001);
  if (step) setZoom(String(step));
}

function stopSession() {
  const previousSession = session;
  session = null;
  cancelAnimationFrame(frame);
  previousSession?.render?.cancel();
  previousSession?.textLayer?.cancel();
  previousSession?.task?.destroy().catch(() => {});
  sheet.replaceChildren();
  pageList.replaceChildren();
}

function addTextLayer(current, page, view, paper) {
  const layer = document.createElement('div');
  layer.className = 'pdf-text-layer';
  layer.style.setProperty('--total-scale-factor', view.scale * view.userUnit);
  const textLayer = new current.TextLayer({
    textContentSource: page.streamTextContent(),
    container: layer,
    viewport: view,
  });
  current.textLayer = textLayer;
  paper.append(layer);
  textLayer.render().catch(() => layer.remove()).finally(() => {
    if (current.textLayer === textLayer) current.textLayer = null;
  });
}

async function render(current, revision) {
  if (!viewport.clientWidth || !viewport.clientHeight) return;
  const isCurrent = () => current === session && revision === current.revision;
  try {
    const page = await current.document.getPage(current.page);
    if (!isCurrent()) return;
    const rotation = (page.rotate + current.rotation) % 360;
    const base = page.getViewport({ scale: 1, rotation });
    const margin = 2 * parseFloat(getComputedStyle(viewport).getPropertyValue('--pdf-margin'));
    const fitWidth = Math.max(1, viewport.clientWidth - margin) / base.width;
    const fitHeight = Math.max(1, viewport.clientHeight - margin) / base.height;
    const scale = zoom.value === 'width' ? fitWidth : zoom.value === 'page' ? Math.min(fitWidth, fitHeight) : Number(zoom.value);
    current.scale = scale;
    updateControls();
    const view = page.getViewport({ scale, rotation });
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(12000000 / (view.width * view.height)),
      8192 / Math.max(view.width, view.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(view.width * ratio));
    canvas.height = Math.max(1, Math.floor(view.height * ratio));
    canvas.style.width = view.width + 'px';
    canvas.style.height = view.height + 'px';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Página ' + current.page + ' de ' + current.document.numPages);
    current.render = page.render({ canvas, viewport: view, transform: [ratio, 0, 0, ratio, 0, 0] });
    await current.render.promise;
    if (!isCurrent()) return;
    const paper = document.createElement('div');
    paper.className = 'pdf-paper';
    paper.append(canvas);
    sheet.replaceChildren(paper);
    sheet.hidden = false;
    message.hidden = true;
    if (current.scrollToBottom) {
      viewport.scrollTop = viewport.scrollHeight;
      current.scrollToBottom = false;
    }
    addTextLayer(current, page, view, paper);
  } catch (error) {
    if (isCurrent() && error.name !== 'RenderingCancelledException') {
      showMessage('No se pudo mostrar esta página.', true);
    }
  } finally {
    if (isCurrent()) current.render = null;
  }
}

function scheduleRender() {
  if (!session?.document) return;
  const current = session;
  const revision = ++current.revision;
  current.render?.cancel();
  current.textLayer?.cancel();
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => { render(current, revision); });
}

export async function openPdf(file) {
  if (session?.file.path === file.path && session.document) {
    showApp('pdf');
    return;
  }
  stopSession();
  const current = { file, page: 1, rotation: 0, scale: 1, revision: 0, wheelPauseUntil: 0 };
  session = current;
  const title = byId('title');
  title.textContent = title.title = file.name;
  zoom.value = 'page';
  showPages(false);
  updateControls();
  download.hidden = true;
  download.removeAttribute('href');
  external.removeAttribute('href');
  showMessage('Abriendo PDF…');
  showApp('pdf');
  try {
    const url = mediaUrl(file.url);
    external.href = url.href;
    url.searchParams.set('download', '1');
    download.href = url.href;
    download.download = file.name;
    download.hidden = false;
    const pdfjs = await import('./pdf-runtime/pdf.min.mjs');
    if (session !== current) return;
    current.TextLayer = pdfjs.TextLayer;
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', runtime).href;
    current.task = pdfjs.getDocument({
      url: external.href,
      cMapUrl: new URL('cmaps/', runtime).href,
      standardFontDataUrl: new URL('standard_fonts/', runtime).href,
      iccUrl: new URL('iccs/', runtime).href,
      wasmUrl: new URL('wasm/', runtime).href,
      useWasm: false,
    });
    const pdf = await current.task.promise;
    if (session !== current) return;
    current.document = pdf;
    const pages = document.createDocumentFragment();
    for (let number = 1; number <= pdf.numPages; number++) {
      const link = document.createElement('button');
      link.type = 'button';
      link.textContent = number;
      link.setAttribute('aria-label', 'Página ' + number);
      if (number === 1) link.setAttribute('aria-current', 'page');
      link.addEventListener('click', () => selectPage(number));
      pages.append(link);
    }
    pageList.replaceChildren(pages);
    updateControls();
    scheduleRender();
  } catch {
    if (session === current) showMessage('No se pudo abrir el PDF.', external.hasAttribute('href'));
  }
}

previous.addEventListener('click', () => selectPage(session.page - 1));
next.addEventListener('click', () => selectPage(session.page + 1));
pageInput.addEventListener('change', () => selectPage(pageInput.valueAsNumber));
pageInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') selectPage(pageInput.valueAsNumber);
});
pageToggle.addEventListener('click', () => showPages(pageList.hidden));
zoom.addEventListener('change', () => setZoom(zoom.value));
zoomOut.addEventListener('click', () => stepZoom(-1));
zoomIn.addEventListener('click', () => stepZoom(1));
rotate.addEventListener('click', () => {
  session.rotation = (session.rotation + 90) % 360;
  viewport.scrollTo(0, 0);
  scheduleRender();
});
document.getElementById('pdf').addEventListener('keydown', event => {
  if (!session?.document || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.target.closest('input, select, [data-resize]')) return;
  const step = { ArrowLeft: -1, ArrowUp: -1, PageUp: -1, ArrowRight: 1, ArrowDown: 1, PageDown: 1 }[event.key];
  if (!step) return;
  event.preventDefault();
  selectPage(session.page + step);
});
viewport.addEventListener('wheel', event => {
  if (!session?.document || sheet.hidden || event.ctrlKey || event.shiftKey ||
      !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  const step = Math.sign(event.deltaY);
  const remaining = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
  if (step > 0 ? remaining > 2 : viewport.scrollTop > 2) {
    session.wheelPauseUntil = 0;
    return;
  }
  event.preventDefault();
  const page = session.page + step;
  if (event.timeStamp < session.wheelPauseUntil || page < 1 || page > session.document.numPages) return;
  session.wheelPauseUntil = event.timeStamp + 230;
  selectPage(page, step < 0 && remaining > 2);
}, { passive: false });
new ResizeObserver(scheduleRender).observe(viewport);
document.addEventListener('closepdf', stopSession);

import { messages } from './public-messages.js';
import { mountLanguageRack } from './language-rack.js';

const languages = ['es', 'en', 'fr', 'de', 'pt'];
const storageKey = 'portfolio-interface-language';
const originals = new WeakMap();
const accessibleAttributes = ['aria-label', 'title', 'alt', 'placeholder'];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let language = 'es';
try {
  const saved = localStorage.getItem(storageKey);
  if (languages.includes(saved)) language = saved;
} catch { /* Storage is optional. */ }

// Only the reader's controls are eligible. Titles, excerpts, user-defined
// properties, comments, course material and uploaded blocks are outside this list.
const ui = [
  '.site-header', '.site-footer', 'body[data-page="home"] main', '#project-modal', '#timeline-modal',
  '.blog-page-hero', '.blog-section-tabs', '#blog-search', '#practice-search',
  '#blog-filters [data-tag="all"]', '#blog-filters [data-tag="unread"]',
  '.blog-filter-empty', '#blog-posts-grid > div:only-child',
  '.practice-sidebar > h2', '#practice-title', '#practice-count', '#practice-empty', '#practice-pc',
  '#practice-upcoming strong', '#practice-courses a:first-child', '#practice-subjects a:first-child',
  '#practice-breadcrumbs a:first-child', '#practice-topics a > span:first-child', '.practice-nav-count',
  '.card-4col-readmore', '.card-4col-date', '.post-read-state', '.badge-interactive', '[data-article-back]',
  '#btn-share-post', '.article-meta', '[data-property="kind"]', '.article-property-chip-purpose',
  '.article-property-row:not([data-property^="custom_"]) > dt', '[data-property="difficulty"] .article-property-pill',
  '[data-property="status"] .article-property-pill', '[data-property="workMode"] .article-property-pill',
  '[data-property="attachments"] dt', '[data-article] > div:only-child', '[data-article-missing]',
  '[data-article] > h1', '[data-article] > p', '[data-article] > a', '.blog-social-heading',
  '.blog-reactions > span', '.blog-comment-form-main', '.blog-comment-actions', '[data-comment-collapse]',
  '[data-comment-reply]', '.blog-social textarea', '.blog-social button', '.blog-comments-empty',
].join(',');
const excluded = 'script,style,svg,.language-rack,[contenteditable="true"],.article-content,.article-lead,.card-4col-title,.card-4col-desc,[data-tag-id],.blog-comment-form-main strong,.blog-comment-body > p,.practice-topic-name';

function localize(source) {
  const index = languages.indexOf(language) - 1;
  if (index < 0) return source;
  const key = source.trim().replace(/\s+/g, ' ');
  let value = messages.get(key)?.[index];
  const date = !value && key.match(/^(📅 )?(\d{1,2}) (?:de )?([a-zé]+) (?:de )?(\d{4})$/i);
  if (date) {
    const month = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'].indexOf(date[3].slice(0, 3));
    if (month >= 0) {
      const stamp = new Date(Number(date[4]), month, Number(date[2]));
      value = (date[1] || '') + stamp.toLocaleDateString(language === "pt" ? "pt-PT" : language, { day: 'numeric', month: date[1] ? 'long' : 'short', year: 'numeric' });
    }
  }
  if (!value) {
    const patterns = [
      [/^(\d+) práctica(s?)$/, ['$1 lab$2', '$1 TP', '$1 Übungen', '$1 prática$2']],
      [/^(\d+) comentario(s?)$/, ['$1 comment$2', '$1 commentaire$2', '$1 Kommentare', '$1 comentário$2']],
      [/^([+−] \d+) respuestas$/, ['$1 replies', '$1 réponses', '$1 Antworten', '$1 respostas']],
      [/^Tema (\d+)(.*)$/, ['Topic $1$2', 'Thème $1$2', 'Thema $1$2', 'Tema $1$2']],
      [/^\+(\d+) anteriores$/, ['+$1 earlier', '+$1 précédentes', '+$1 frühere', '+$1 anteriores']],
      [/^👁️ ([\d.,]+) visita(s?)$/, ['👁️ $1 view$2', '👁️ $1 visite$2', '👁️ $1 Aufrufe', '👁️ $1 visita$2']],
      [/^⏱️ (.+) de lectura$/, ['⏱️ $1 read', '⏱️ $1 de lecture', '⏱️ $1 Lesezeit', '⏱️ $1 de leitura']],
    ];
    for (const [pattern, formats] of patterns) {
      if (pattern.test(key)) { value = key.replace(pattern, formats[index]); break; }
    }
    if (index === 2 && key === '1 práctica') value = '1 Übung';
    if (index === 2 && key === '1 comentario') value = '1 Kommentar';
    if (index === 2 && key === '👁️ 1 visita') value = '👁️ 1 Aufruf';
  }
  return value ? source.replace(/\S[\s\S]*\S|\S/, () => value) : source;
}

// Keep the original text node (and all existing listeners on its parent).
// UI code may replace its source at any time, e.g. after filtering a list.
function translate(node, field, animate) {
  const text = field === 'text';
  const read = () => text ? node.data : node.getAttribute(field);
  const write = value => { if (text) node.data = value; else node.setAttribute(field, value); };
  const current = read();
  if (!current?.trim()) return;
  const fields = originals.get(node) || {};
  const old = fields[field];
  const source = old?.shown === current ? old.source : current;
  const result = localize(source);
  if (old?.shown === current && old.result === result) return;
  if (old?.frame) cancelAnimationFrame(old.frame);
  if (!old && result === source) return;
  const record = { source, shown: current, result, frame: 0 };
  fields[field] = record;
  originals.set(node, fields);
  const show = value => { record.shown = value; if (read() !== value) write(value); };
  if (animate && text && result !== current && !reducedMotion.matches) {
    const rect = node.parentElement.getBoundingClientRect();
    if (rect.height && rect.bottom > 0 && rect.top < innerHeight) {
      const start = performance.now();
      const tick = now => {
        if (!node.isConnected || read() !== record.shown) return;
        const t = Math.min(1, (now - start) / 400);
        if (t >= 1) { show(result); return; }
        const edge = Math.floor(t * (Math.max(current.length, result.length) + 4));
        show(result.slice(0, Math.max(0, edge - 2)) + result.slice(Math.max(0, edge - 2), edge).replace(/\S/g, '▒') + current.slice(edge));
        record.frame = requestAnimationFrame(tick);
      };
      record.frame = requestAnimationFrame(tick);
      return;
    }
  }
  show(result);
}

function eligible(el) {
  return el && !el.closest(excluded) && el.closest(ui);
}
function visit(node, animate = false) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.data.trim() && eligible(node.parentElement)) translate(node, 'text', animate);
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || node.matches(excluded)) return;
  if (eligible(node) || node.matches('.blog-section-tabs,.practice-courses,.practice-topics,.practice-breadcrumbs,#practice-subjects,.article-properties,.blog-social')) {
    for (const field of accessibleAttributes) if (node.hasAttribute(field)) translate(node, field, false);
  }
  for (const child of node.childNodes) visit(child, animate);
}

function setLanguage(next, animate = false) {
  language = next;
  document.documentElement.lang = language === "pt" ? "pt-PT" : language;
  visit(document.body, animate);
  updateTitle();
}
function updateTitle() {
  const title = document.querySelector('title')?.firstChild;
  if (title?.nodeType === Node.TEXT_NODE && !document.querySelector('[data-article]')) translate(title, 'text', false);
}
function init() {
  const header = document.querySelector('.site-header .header-inner');
  if (!header) return;
  const rack = mountLanguageRack(header, language, next => {
    try { localStorage.setItem(storageKey, next); } catch { /* Private browsing. */ }
    setLanguage(next, true);
  });
  setLanguage(language);
  const observer = new MutationObserver(records => {
    if (language === 'es') return;
    for (const record of records) {
      if (record.type === 'childList') for (const node of record.addedNodes) visit(node);
      else if (record.type === 'attributes') {
        if (eligible(record.target)) translate(record.target, record.attributeName, false);
      } else visit(record.target);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: accessibleAttributes });
  window.addEventListener('blog-library-view', updateTitle);
  const sync = () => {
    let next;
    try { next = localStorage.getItem(storageKey) || 'es'; } catch { return; }
    if (next !== language && languages.includes(next)) { rack?.select(next); setLanguage(next); }
  };
  window.addEventListener('pageshow', sync);
  window.addEventListener('storage', sync);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();

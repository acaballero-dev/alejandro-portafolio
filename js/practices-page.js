(function () {
  const model = window.blogOrganization;
  const marker = 'portfolio-practices-return';
  const allCourses = 'todos';
  const normalize = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const escape = (text) => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const formatCount = (count) => count + (count === 1 ? ' práctica' : ' prácticas');
  const urlFor = (courseId, subjectId, topicId) => model.practiceUrl({ courseId, subjectId, topicId });
  const hasPracticePC = (courseId, subjectId) => courseId === 'asir1' && subjectId === 'lmsgi';

  function readSelection(catalog, query, items) {
    const params = new URLSearchParams(query);
    const courseId = params.get('curso');
    const defaultCourse = catalog.courses.find(course => course.id === model.DEFAULT_COURSE &&
      (!items.length || items.some(item => item.courseId === course.id)));
    const course = courseId === allCourses ? null : courseId
      ? catalog.courses.find(item => item.id === courseId)
      : defaultCourse || catalog.courses.find(item => items.some(item2 => item2.courseId === item.id));
    const subject = catalog.subjects.find(item => item.id === params.get('asignatura') && item.courseId === course?.id);
    const topic = catalog.topics.find(item => item.id === params.get('tema') && item.subjectId === subject?.id);
    return { course, subject, topic };
  }

  function matches(item, { course, subject, topic }) {
    return (!course || course.id === item.courseId) && (!subject || subject.id === item.subjectId) && (!topic || topic.id === item.topicId);
  }

  function paint(document, catalog, query) {
    const cards = [...document.querySelectorAll('#practice-grid [data-post-id]')];
    const items = cards.map(card => ({
      card, courseId: card.dataset.course, subjectId: card.dataset.subject, topicId: card.dataset.topic,
    }));
    const { course, subject, topic } = readSelection(catalog, query, items);
    const title = topic ? `Tema ${topic.number} · ${topic.name}` : subject?.name || course?.name || 'Todas las prácticas';
    document.getElementById('practice-title').textContent = title;
    const pc = document.getElementById('practice-pc');
    if (pc) pc.hidden = !hasPracticePC(course?.id, subject?.id);
    const count = (selection) => items.filter(item => matches(item, selection)).length;
    const anchor = (label, href, total, current, color, { detail, hasPC } = {}) => `<a href="${escape(href)}"${current ? ' aria-current="page"' : ''}${color ? ` style="--practice-color:${model.safeColor(color)}"` : ''}>
      <span>${escape(label)}</span>${detail ? `<span class="practice-topic-name">${escape(detail)}</span>` : ''}${total == null ? '' : ` <span class="practice-nav-count" aria-label="${formatCount(total)}">${total}</span>`}${hasPC ? '<span class="practice-subject-notice" aria-hidden="true">!</span>' : ''}</a>`;
    const courses = catalog.courses.filter(item => !item.archived || count({ course: item }));
    document.getElementById('practice-courses').innerHTML =
      anchor('Todos', urlFor(allCourses), items.length, !course) + courses.map(item =>
        anchor(item.name, urlFor(item.id), count({ course: item }), course?.id === item.id, item.color)).join('');
    const subjects = catalog.subjects.filter(item => (!course || course.id === item.courseId) && (!item.archived || count({ subject: item })));
    document.getElementById('practice-subjects').innerHTML =
      anchor('Todas las asignaturas', urlFor(course?.id || allCourses), count({ course }), !subject) + subjects.map(item => {
        const parent = !course && catalog.courses.find(courseItem => courseItem.id === item.courseId);
        const tag = catalog.tags.find(tag => tag.id === model.legacyTagId(item.id) || normalize(tag.name) === normalize(item.name));
        return anchor(`${item.name}${parent ? ' · ' + parent.name : ''}`, urlFor(item.courseId, item.id), count({ subject: item }), subject?.id === item.id, model.safeColor(tag?.color) || item.color, {
          hasPC: hasPracticePC(item.courseId, item.id),
        });
      }).join('');
    const topics = subject ? catalog.topics.filter(item => item.subjectId === subject.id && (!item.archived || count({ topic: item }))) : [];
    const topicNav = document.getElementById('practice-topics');
    topicNav.hidden = !subject || !topics.length;
    topicNav.innerHTML = subject ? anchor('Todos', urlFor(course.id, subject.id), count({ subject }), !topic) +
      topics.map(item => anchor('Tema ' + item.number, urlFor(course.id, subject.id, item.id), count({ topic: item }), topic?.id === item.id, item.color, { detail: item.name })).join('') : '';
    document.getElementById('practice-breadcrumbs').innerHTML = [
      anchor('Prácticas', urlFor(allCourses), null, !course),
      course && anchor(course.name, urlFor(course.id), null, !subject),
      subject && anchor(subject.name, urlFor(course.id, subject.id), null, !topic),
      topic && anchor('Tema ' + topic.number, urlFor(course.id, subject.id, topic.id), null, true),
    ].filter(Boolean).join('<span aria-hidden="true">/</span>');

    const search = normalize(document.getElementById('practice-search').value.trim());
    let shown = 0;
    items.forEach(({ card, ...item }) => {
      card.hidden = !matches(item, { course, subject, topic }) || !normalize(card.dataset.postSearch).includes(search);
      if (!card.hidden) shown++;
    });
    document.getElementById('practice-count').textContent = formatCount(shown);
    const empty = document.getElementById('practice-empty');
    const upcoming = { smr1: 'PRÓXIMAMENTE', smr2: 'PRÓXIMAMENTE', asir2: 'PRÓXIMAMENTE EN 2027' }[course?.id];
    let notice = document.getElementById('practice-upcoming');
    if (upcoming) {
      if (!notice) {
        notice = document.createElement('p');
        notice.id = 'practice-upcoming';
        notice.className = 'practice-upcoming';
        notice.setAttribute('role', 'status');
        empty.before(notice);
      }
      notice.style.setProperty('--practice-color', model.safeColor(course.color));
      notice.innerHTML = `<span>${escape(course.name)}</span><strong>${upcoming}</strong>`;
    } else notice?.remove();
    empty.hidden = shown > 0 || Boolean(upcoming && !search);
    empty.textContent = search ? 'No hay prácticas que coincidan con la búsqueda.' : 'Todavía no hay prácticas publicadas en esta selección.';
    window.renderPracticePageLayout?.(document,catalog,{course,subject,topic});
  }

  window.blogPractices = { paint, readSelection, matches };
  document.addEventListener('DOMContentLoaded', () => {
    const section = document.getElementById('practicas');
    if (!section) return;
    const catalog = model.normalizeCatalog(JSON.parse(document.getElementById('practice-catalog').textContent));
    const search = document.getElementById('practice-search');
    const paintCurrent = () => paint(document, catalog, location.search);
    search.addEventListener('input', paintCurrent);
    section.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link) return;
      if (link.matches('[data-post-id]')) {
        try { sessionStorage.setItem(marker, JSON.stringify({ postId: link.dataset.postId, search: location.search })); } catch (_) {}
        return;
      }
      const nav = link.closest('#practice-courses, #practice-subjects, #practice-topics, #practice-breadcrumbs');
      if (!nav || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      const href = link.getAttribute('href');
      if (location.pathname + location.search !== href) history.pushState(null, '', href);
      search.value = '';
      paintCurrent();
      [...nav.querySelectorAll('a')].find(item => item.getAttribute('href') === href)?.focus({ preventScroll: true });
    });
    window.addEventListener('popstate', paintCurrent);
    window.addEventListener('blog-library-view', paintCurrent);
    paintCurrent();
  });
})();

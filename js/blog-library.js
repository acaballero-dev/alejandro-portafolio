import('./public-language.js');

(function(){
  const pc = document.getElementById('practice-pc');
  if (pc) {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let launchTimer;
    const clearLaunch = () => {
      clearTimeout(launchTimer);
      launchTimer = undefined;
      document.body.classList.remove('pc-launching');
    };
    pc.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey || reducedMotion.matches) return;
      event.preventDefault();
      if (launchTimer !== undefined) return;
      document.body.classList.add('pc-launching');
      launchTimer = setTimeout(() => location.assign(pc.href), 150);
    });
    window.addEventListener('pagehide', clearLaunch);
    window.addEventListener('pageshow', clearLaunch);
  }

  document.addEventListener('DOMContentLoaded',()=>{
    const tabs=document.querySelector('.blog-section-tabs'),blog=document.getElementById('articulos'),practices=document.getElementById('practicas');
    if(!tabs||!blog||!practices)return;
    const hero=document.querySelector('.blog-page-hero h1'),desc=document.querySelector('.blog-page-hero p');
    const blogTitle=hero.dataset.blogTitle||hero.textContent,blogDesc=desc.dataset.blogDescription||desc.textContent;
    let lastPractice='/practicas',lastBlog='/blog';
    const isPractice=()=>/^\/practicas(?:\.html)?\/?$/.test(location.pathname);
    const remember=()=>{if(isPractice())lastPractice=location.pathname+location.search;else lastBlog=location.pathname+location.search;};
    function paint(){
      const active=isPractice();blog.hidden=active;practices.hidden=!active;document.body.dataset.page=active?'practicas':'blog';
      document.title=(active?'Prácticas':'Blog')+' · Alejandro Caballero';
      hero.textContent=active?'Mis prácticas.':blogTitle;
      desc.textContent=active?'Trabajos de clase organizados por curso, asignatura y tema.':blogDesc;
      tabs.querySelectorAll('a').forEach(a=>{if((a.getAttribute('href')==='/practicas')===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
      remember();window.dispatchEvent(new Event('blog-library-view'));
    }
    tabs.addEventListener('click',event=>{
      const a=event.target.closest('a');if(!a||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();remember();const href=a.getAttribute('href')==='/practicas'?lastPractice:lastBlog;
      if(location.pathname+location.search!==href)history.pushState(null,'',href);
      paint();
    });
    window.addEventListener('popstate',paint);paint();
  });
})();

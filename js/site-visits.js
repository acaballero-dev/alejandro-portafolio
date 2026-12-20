(() => {
  const loads = new Map();
  function load(src) {
    if (!loads.has(src)) {
      loads.set(src, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = () => { loads.delete(src); script.remove(); reject(new Error('No se pudo cargar ' + src)); };
        document.head.append(script);
      }));
    }
    return loads.get(src);
  }
  let authReady;
  window.portfolioFirebaseAuth = () => {
    if (!authReady) {
      authReady = (async () => {
        const sdk = 'https://www.gstatic.com/firebasejs/8.10.1/';
        if (!window.PORTFOLIO_CONFIG) await load('/js/config.js');
        if (!window.firebase?.apps) await load(sdk + 'firebase-app.js');
        if (!window.firebase.auth) await load(sdk + 'firebase-auth.js');
        if (!firebase.apps.length) firebase.initializeApp(window.PORTFOLIO_CONFIG.firebase);
        return firebase.auth();
      })().catch(error => { authReady = null; throw error; });
    }
    return authReady;
  };
  function currentUser(auth) {
    return new Promise((resolve, reject) => {
      const unsubscribe = auth.onAuthStateChanged(user => { unsubscribe(); resolve(user); }, reject);
    });
  }
  async function mount() {
    const labels = [...document.querySelectorAll('[data-site-visits]')];
    if (!labels.length) return;
    const show = count => {
      if (!Number.isSafeInteger(count) || count < 0) return;
      for (const label of labels) label.querySelector('b').textContent = new Intl.NumberFormat('es-ES').format(count);
    };
    try {
      const response = await fetch('/_site-visit', { cache: 'no-store' });
      if (response.ok) show((await response.json()).count);
    } catch {}
    try {
      let last = 0;
      try { last = Number(localStorage.getItem('portfolio-last-site-visit')) || 0; } catch {}
      if (Date.now() - last < 24 * 60 * 60 * 1000) return;
      const auth = await window.portfolioFirebaseAuth();
      const user = await currentUser(auth) || (await auth.signInAnonymously()).user;
      const token = await user.getIdToken();
      const response = await fetch('/_site-visit', { method: 'POST', headers: { Authorization: 'Bearer ' + token } });
      if (!response.ok) return;
      show((await response.json()).count);
      try { localStorage.setItem('portfolio-last-site-visit', String(Date.now())); } catch {}
    } catch {}
  }
  document.addEventListener('DOMContentLoaded', mount, { once: true });
})();

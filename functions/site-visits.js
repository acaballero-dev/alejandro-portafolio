'use strict';

function createSiteVisitHandler({ db, verifyIdToken }) {
  const metric = db.collection('siteMetrics').doc('visits');
  const receipts = db.collection('siteVisitReceipts');
  const countOf = snapshot => {
    const count = snapshot.exists ? snapshot.data().count : 0;
    return Number.isSafeInteger(count) && count >= 0 ? count : 0;
  };
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (req.method === 'GET') {
      try { return res.json({ count: countOf(await metric.get()) }); }
      catch (error) {
        console.error('No se pudo leer el contador del sitio.', error);
        return res.status(503).json({ error: 'Contador no disponible' });
      }
    }
    if (req.method !== 'POST') {
      res.set('Allow', 'GET, POST');
      return res.status(405).json({ error: 'Método no permitido' });
    }
    const token = /^Bearer (.+)$/.exec(req.get('Authorization') || '')?.[1];
    let uid;
    try {
      if (!token) throw new Error('Falta el token');
      uid = (await verifyIdToken(token)).uid;
      if (!uid || uid.includes('/')) throw new Error('Identidad inválida');
    } catch {
      return res.status(401).json({ error: 'Identidad no válida' });
    }
    try {
      const now = Date.now();
      const receipt = receipts.doc(uid);
      const count = await db.runTransaction(async transaction => {
        const [total, previous] = await transaction.getAll(metric, receipt);
        const current = countOf(total);
        if (previous.exists && now - previous.data().lastVisitMs < 24 * 60 * 60 * 1000) return current;
        transaction.set(metric, { count: current + 1 });
        transaction.set(receipt, { lastVisitMs: now });
        return current + 1;
      });
      return res.json({ count });
    } catch (error) {
      console.error('No se pudo registrar la visita al sitio.', error);
      return res.status(503).json({ error: 'Contador no disponible' });
    }
  };
}

module.exports = { createSiteVisitHandler };

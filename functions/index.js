const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');
const { HttpsError, onCall, onRequest } = require('firebase-functions/v2/https');
const { createBlogHandler } = require('./public-blog');
const { coverThumbnail } = require('./cover-thumbnail');
const { createPrivateMediaHandler } = require('./private-blog-media');
const { createPcCatalogHandler, route: pcCatalogRoute } = require('./pc-catalog');
const { createSiteVisitHandler } = require('./site-visits');
const { createWriteBlogPost } = require('./write-blog-post');
const {createPracticePagesManager,readPublishedPages}=require('./practice-pages');
const properties = require('./blog-site/js/blog-properties.js');
const { publishPost } = require('./blog-site/js/writer-publish.cjs');
const { validSlug } = require('./blog-site/js/blog-routes.js');

initializeApp();
const database = getFirestore();
const posts = database.collection('posts');
const adminEmail = 'alejandrocaballeromoreno123@gmail.com';
let catalogRead;
let catalogAt = 0;
const getPageCatalog=async()=>{
  const doc=await database.collection('siteConfig').doc('blogOrganization').get();
  return doc.exists?doc.data():require('./blog-site/js/blog-organization').defaultCatalog();
};

const blog = createBlogHandler({
  coverThumbnail,
  getPages:()=>readPublishedPages(database),
  async getSlugOwner(slug) {
    const doc = await database.collection('postSlugs').doc(slug).get();
    return doc.exists && typeof doc.data().postId === 'string' ? doc.data().postId : null;
  },
  async listPosts() {
    const snapshot = await posts.where('isPrivate', '==', false).get();
    return snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
  },
  async getCatalog() {
    if (!catalogRead || Date.now() - catalogAt > 15000) {
      catalogAt = Date.now();
      catalogRead = database.collection('siteConfig').doc('blogOrganization').get()
        .then(document => document.exists ? document.data() : null)
        .catch(error => { catalogRead = null; throw error; });
    }
    return catalogRead;
  },
  async getPost(id) {
    const doc = await posts.doc(id).get();
    return doc.exists ? { ...doc.data(), id: doc.id } : null;
  }
});

const bucket = getStorage().bucket('alejandro-portafolio.firebasestorage.app');
const privateMedia = createPrivateMediaHandler({
  verifyIdToken: (token) => getAuth().verifyIdToken(token),
  bucket,
  adminEmail,
});
const pcCatalog = createPcCatalogHandler(bucket);
const siteVisits = createSiteVisitHandler({
  db: database,
  verifyIdToken: (token) => getAuth().verifyIdToken(token),
});

exports.saveBlogPost = onCall({ region: 'europe-west1', memory: '256MiB', maxInstances: 1 },
  createWriteBlogPost({ db: database, adminEmail, properties, publishPost, validSlug, HttpsError }));
exports.managePracticePages=onCall({region:'europe-west1',memory:'256MiB',maxInstances:1},
  createPracticePagesManager({db:database,adminEmail,HttpsError,getCatalog:getPageCatalog}));

exports.publicBlog = onRequest({ region: 'europe-west1', memory: '512MiB', maxInstances: 3 }, (req, res) => {
  const route = req.originalUrl || req.url || '';
  if (route.split('?', 1)[0] === '/_site-visit') return siteVisits(req, res);
  if (route.split('?', 1)[0] === pcCatalogRoute) return pcCatalog(req, res);
  return route.startsWith('/_blog-media/') ? privateMedia(req, res) : blog(req, res);
});

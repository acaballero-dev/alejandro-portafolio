const {isDeepStrictEqual}=require('node:util');
const properties=require('./blog-site/js/blog-properties.js');
const map=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const id=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(v);
const text=(v,n)=>typeof v==='string'&&v.length<=n;
const url=v=>!v||(typeof v==='string'&&/^https?:\/\//i.test(v)&&v.length<4096);
function validPage(page){
  if(!map(page)||!text(page.title,500)||!text(page.description,2000)||!text(page.icon||'',30)||!['wide','narrow'].includes(page.width)||!Array.isArray(page.blocks)||page.blocks.length>80)return false;
  const raw=JSON.stringify(page);if(Buffer.byteLength(raw)>300000||/data:|blob:|_editor-beta-media/i.test(raw))return false;
  const seen=new Set();let grids=0;
  for(const b of page.blocks){
    if(!map(b)||!id(b.id)||seen.has(b.id)||!['text','heading','callout','image','columns','practices','link','file','divider'].includes(b.type))return false;
    seen.add(b.id);if(b.type==='practices'&&++grids>1)return false;
    if(b.html!==undefined&&!text(b.html,100000))return false;
    if(!url(b.url))return false;
    if(b.type==='file'&&(!map(b.file)||!properties.normalize({attachments:[b.file]}).attachments?.length||(b.title!==undefined&&!text(b.title,500))))return false;
    if(b.type==='columns'&&(!Array.isArray(b.cells)||b.cells.length<2||b.cells.length>4||b.cells.some(c=>!map(c)||!['text','image'].includes(c.type)||!url(c.url)||(c.html!==undefined&&!text(c.html,50000)))))return false;
    if(b.cards!==undefined&&(!map(b.cards)||Object.keys(b.cards).length>500))return false;
    if(b.order!==undefined&&(!Array.isArray(b.order)||b.order.length>500||b.order.some(x=>!text(x,512))))return false;
  }
  if(page.designs!==undefined&&(!map(page.designs)||Object.keys(page.designs).length>2000||Object.entries(page.designs).some(([k,v])=>!text(k,700)||!map(v)||!url(v.url)||(v.text!==undefined&&!text(v.text,5000)))))return false;
  return true;
}
async function readPublishedPages(db){
  const snapshot=await db.collection('practicePages').get();
  const pages={};for(const doc of snapshot.docs){const value=doc.data();if(id(value.subjectId)&&id(value.topicId)&&validPage(value.page))pages[value.subjectId+':'+value.topicId]={page:value.page,updatedAt:value.updatedAt};}
  return pages;
}
function createPracticePagesManager({db,adminEmail,HttpsError,getCatalog}){
  return async({auth,data})=>{
    if(!auth)throw new HttpsError('unauthenticated','Inicia sesión en el editor.');
    if(auth.token?.email_verified!==true||auth.token.email!==adminEmail)throw new HttpsError('permission-denied','Solo el administrador puede editar estas páginas.');
    if(!map(data))throw new HttpsError('invalid-argument','Solicitud no válida.');
    if(data.action==='references'){
      const snapshot=await db.collection('practicePages').get();return {pages:snapshot.docs.map(d=>d.data())};
    }
    const catalog=await getCatalog();
    if(data.action==='load'){
      const [snapshot,pages]=await Promise.all([db.collection('posts').where('isPrivate','==',false).get(),readPublishedPages(db)]);
      const fields=['title','slug','description','icon','coverImage','tag','readTime','classification'];
      const posts=snapshot.docs.map(doc=>{const p=doc.data();return {id:doc.id,...Object.fromEntries(fields.filter(k=>p[k]!==undefined).map(k=>[k,p[k]])),createdAt:p.createdAt?.toDate?.().toISOString()||p.createdAt||''};});
      return {catalog,posts,pages};
    }
    if(data.action!=='publish'||!id(data.subjectId)||!id(data.topicId)||!validPage(data.page)||!(data.expectedVersion===null||text(data.expectedVersion,100)))throw new HttpsError('invalid-argument','Revisa los datos del diseño. Las imágenes deben estar subidas a Storage.');
    if(!catalog?.subjects?.some(s=>s.id===data.subjectId)||(data.topicId!=='all'&&!catalog.topics?.some(t=>t.id===data.topicId&&t.subjectId===data.subjectId)))throw new HttpsError('invalid-argument','La asignatura o el tema ya no existen.');
    const ref=db.collection('practicePages').doc(data.subjectId+'__'+data.topicId);
    return db.runTransaction(async transaction=>{
      const snapshot=await transaction.get(ref);const old=snapshot.exists?snapshot.data():null;
      if(old&&isDeepStrictEqual(old.page,data.page))return {updatedAt:old.updatedAt};
      if((old?.updatedAt||null)!==data.expectedVersion)throw new HttpsError('failed-precondition','Otra pestaña cambió esta página. Vuelve a abrirla antes de publicar.');
      const updatedAt=new Date(Math.max(Date.now(),(Date.parse(old?.updatedAt)||0)+1)).toISOString();
      transaction.set(ref,{subjectId:data.subjectId,topicId:data.topicId,page:data.page,previousPage:old?.page||null,updatedAt});
      return {updatedAt};
    });
  };
}
module.exports={validPage,readPublishedPages,createPracticePagesManager};

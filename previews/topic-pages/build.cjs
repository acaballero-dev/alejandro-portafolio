const fs=require('node:fs/promises');
const path=require('node:path');
const {build}=require('esbuild');
const repo=path.resolve(__dirname,'../..');
async function buildTopicSite(site,{live=false}={}){
  const dest=path.join(site,'paginas');await fs.mkdir(dest,{recursive:true});
  for(const file of ['index.html','pages.css'])await fs.copyFile(path.join(__dirname,file),path.join(dest,file));
  await fs.appendFile(path.join(dest,'pages.css'),'\n'+await fs.readFile(path.join(__dirname,'resources.css'),'utf8'));
  await fs.appendFile(path.join(dest,'pages.css'),'\n'+await fs.readFile(path.join(__dirname,'responsive.css'),'utf8'));
  if(live){
    let html=await fs.readFile(path.join(dest,'index.html'),'utf8');
    html=html.replace('<body>','<body class="topic-pages-live">').replace('Aplicar a esta prueba','Publicar página').replace('VISTA PREVIA','PÁGINAS').replace('Los visitantes solo ven el resultado.','Los visitantes solo ven lo publicado.').replace('Tus cambios se guardan en este navegador. Esta prueba no modifica tus artículos ni publica en la web real.','El borrador se guarda en este navegador. Publicar actualiza solo el diseño de esta página.').replace('Vista previa de diseño · Publicaciones de ejemplo','Vista previa de tu borrador');
    html=html.replace('<title>Páginas de prácticas · Vista previa</title>','<title>Páginas de prácticas · Editor</title>');
    const sdk=['app','auth','firestore','storage'].map(name=>`<script src="https://www.gstatic.com/firebasejs/8.10.1/firebase-${name}.js"></script>`).join('');
    html=html.replace('<script defer src="pages.js"></script>',sdk+'<script src="../js/config.js"></script><script src="../js/firebase-service.js"></script><script defer src="pages.js"></script>');
    await fs.writeFile(path.join(dest,'index.html'),html);
  }
  await fs.copyFile(path.join(repo,'js/vendor/purify.min.js'),path.join(dest,'purify.min.js'));
  for(const file of ['blog-organization.js','blog-routes.js','blog-properties.js','blog-renderer.js'])await fs.copyFile(path.join(repo,'js',file),path.join(dest,file));
  const mainCss=await fs.readFile(path.join(repo,'css/main.css'),'utf8'),blogCss=await fs.readFile(path.join(repo,'css/blog.css'),'utf8');
  const root=mainCss.slice(mainCss.indexOf(':root {'),mainCss.indexOf('/* Reset'));
  const end=mainCss.indexOf('}',mainCss.indexOf('.card-4col:hover .card-4col-readmore {'))+1;
  const library=blogCss.slice(blogCss.indexOf('.blog-section-tabs {')).replaceAll('@media (max-width:', '@container (max-width:');
  await fs.writeFile(path.join(dest,'live-components.css'),root+'\n'+mainCss.slice(mainCss.indexOf('.card-4col {'),end)+'\n'+library);
  await build({entryPoints:[path.join(__dirname,'app.js')],outfile:path.join(dest,'pages.js'),bundle:true,minify:true,target:'es2022',plugins:live?[{name:'real-data-only',setup(b){b.onLoad({filter:/topic-pages[\\/]data\.json$/},()=>({contents:JSON.stringify({catalog:{courses:[],subjects:[],topics:[],tags:[]},posts:[]}),loader:'json'}));}}]:[]});
}
async function buildPublicLayout(site){
  await build({entryPoints:[path.join(__dirname,'public.js')],outfile:path.join(site,'js/practice-layout.js'),bundle:true,minify:true,target:'es2022'});
  const css=await fs.readFile(path.join(__dirname,'pages.css'),'utf8');
  const variants=css.slice(css.indexOf('.page-canvas .practice-cards{gap:var(--tile-gap')).replaceAll('@container(', '@media(');
  await fs.mkdir(path.join(site,'css'),{recursive:true});
  await fs.writeFile(path.join(site,'css/practice-layout.css'),await fs.readFile(path.join(__dirname,'public.css'),'utf8')+'\n'+variants+'\n'+await fs.readFile(path.join(__dirname,'resources.css'),'utf8')+'\n'+await fs.readFile(path.join(__dirname,'responsive.css'),'utf8'));
}
module.exports={buildTopicSite,buildPublicLayout};
if(require.main===module){const target=process.argv[2];if(!target){console.error("Indica la carpeta del sitio ya compilado.");process.exitCode=1;}else buildTopicSite(path.resolve(target),{live:true}).catch(error=>{console.error(error);process.exitCode=1;});}

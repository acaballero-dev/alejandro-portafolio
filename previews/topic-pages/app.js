import { createRichTextEditor } from '../../editor-beta/rich-text.js';
import { richMarkup } from '../../editor-beta/document.js';
import { defaultPage, groupedPractices, pageKey, newId, safeImage, cardPlacement, topicFile } from './model.mjs';
import data from './data.json';
import {decorateCard,applyElementDesign,renderFile,renderLink,decorateResourceBlock} from './rendering.mjs';
import {fileIconChoices,resourceOptions} from './resources.mjs';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone = x => structuredClone(x);
const params = new URLSearchParams(location.search);
const reader = params.get('view') === 'reader';
const live=document.body.classList.contains('topic-pages-live');
document.body.classList.toggle('reader', reader);
const storageKey = live?'portfolio-topic-pages-live-v1':'portfolio-topic-pages-preview-v1';
let state;
try { state = JSON.parse(localStorage.getItem(storageKey + (reader && !params.has('draft') ? ':published' : ':draft'))); } catch {}
if (!state || state.version !== 1 || !state.pages || typeof state.pages !== 'object') state = {version:1,pages:{}};
let subject = data.catalog.subjects.find(s=>s.id === params.get('subject')) || data.catalog.subjects.find(s=>s.id==='par') || data.catalog.subjects[0];
let topic = params.get('topic') || 'par-t2';
if (!data.catalog.topics.some(t=>t.id===topic && t.subjectId===subject?.id)) topic='all';
let selected = null, panel = 'block', editors = [], activeRich = null;
let elementSelection = null, actualSize = false;
const undo = [];
let textCheckpoint = 0, toastTimer;
const typeNames = {text:'Texto',heading:'Título',callout:'Aviso',image:'Imagen',columns:'Columnas',practices:'Prácticas automáticas',link:'Enlace o recurso',file:'Archivo',divider:'Separador'};
function currentPage() {
  if (!subject) return null;
  const key = pageKey(subject.id,topic);
  if (!state.pages[key]) state.pages[key] = defaultPage(topic==='all'?subject:data.catalog.topics.find(t=>t.id===topic),topic==='all');
  const page=state.pages[key];
  // Keep existing local layouts; replace only the old sample headline.
  if(page.title==='Pequeños pasos.\nRedes que conectan.')page.title=subject.name;
  page.designs ||= {};
  return state.pages[key];
}
function toast(message) { $('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,3500); }
function save() {
  try { localStorage.setItem(storageKey+':draft',JSON.stringify(state));$('#save-state').textContent='✓ Borrador guardado'; }
  catch { $('#save-state').textContent='No se pudo guardar';toast('El navegador no permite guardar más datos. Reduce las imágenes o los archivos de prueba antes de cerrar.'); }
}
function checkpoint() { undo.push(clone(state));if(undo.length>35)undo.shift();$('#undo').disabled=false; }
function change(fn, render=true) { checkpoint();fn();save();if(render) renderCanvas();renderInspector(); }
function blockById(id=selected) { return currentPage()?.blocks.find(b=>b.id===id); }
function safeHtml(html) { const el=document.createElement('div');el.append(richMarkup(html).content);return el.innerHTML; }
const countFor = id => data.posts.filter(p=>p.topicId===id).length;
function pageTitle() { return topic==='all'?'Todos los temas':`Tema ${data.catalog.topics.find(t=>t.id===topic)?.number}`; }
function renderNavigation() {
  $('#course').innerHTML=data.catalog.courses.map(c=>`<option value="${esc(c.id)}" ${c.id===subject?.courseId?'selected':''}>${esc(c.name)}</option>`).join('');
  const subjects=data.catalog.subjects.filter(s=>s.courseId===subject?.courseId);
  $('#subject').innerHTML=subjects.map(s=>`<option value="${esc(s.id)}" ${s.id===subject.id?'selected':''}>${esc(s.name)}</option>`).join('');
  const topics=data.catalog.topics.filter(t=>t.subjectId===subject?.id);
  $('#page-tree').innerHTML=`<button class="tree-item ${topic==='all'?'active':''}" data-topic="all"><span class="tree-icon">▦</span><span>Todos los temas<small>Página de la asignatura</small></span></button><div class="tree-separator">PÁGINAS DE TEMAS</div>`+topics.map(t=>`<button class="tree-item ${topic===t.id?'active':''}" data-topic="${esc(t.id)}"><span class="tree-icon">${String(t.number).padStart(2,'0')}</span><span>Tema ${t.number}<small>${esc(t.name)}</small></span></button>`).join('');
  $('#topic-tabs').innerHTML=`<button class="topic-tab ${topic==='all'?'active':''}" data-topic="all">Todos <small>${topics.reduce((n,t)=>n+countFor(t.id),0)}</small></button>`+topics.map(t=>`<button class="topic-tab ${topic===t.id?'active':''}" data-topic="${esc(t.id)}">Tema ${t.number}<small>${countFor(t.id)}</small></button>`).join('');
  $('#page-location').textContent=`${data.catalog.courses.find(c=>c.id===subject?.courseId)?.name||''} / ${subject?.name||''} / ${pageTitle()}`;
  $('#public-courses').innerHTML=data.catalog.courses.map(c=>`<button data-public-course="${esc(c.id)}" class="${subject.courseId===c.id?'active':''}">${esc(c.name)} <small>${data.posts.filter(p=>data.catalog.topics.some(t=>t.id===p.topicId&&data.catalog.subjects.some(s=>s.id===t.subjectId&&s.courseId===c.id))).length}</small></button>`).join('');
  $('#public-subjects').innerHTML=subjects.map(s=>{
    const model=window.blogOrganization;
    const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const tag=data.catalog.tags.find(tag=>tag.id===model.legacyTagId(s.id)||normalize(tag.name)===normalize(s.name));
    const color=model.safeColor(tag?.color)||model.safeColor(s.color);
    const count=data.catalog.topics.filter(t=>t.subjectId===s.id).reduce((n,t)=>n+countFor(t.id),0);
    return `<button data-public-subject="${esc(s.id)}" class="${s.id===subject.id?'active':''}"${color?` style="--practice-color:${color}"`:''}><span>${esc(s.name)}</span><span class="public-subject-count" aria-label="${count} ${count===1?'práctica':'prácticas'}">${count}</span></button>`;
  }).join('');
}
function selectPage(id) {
  topic=id;selected=null;elementSelection=null;panel='page';params.set('topic',topic);params.set('subject',subject.id);history.replaceState(null,'','?'+params);
  renderNavigation();renderCanvas();renderInspector();
}
function card(post,b,index) {
  const target=document.createElement('div');
  window.blogRenderer.renderList([{...post,classification:{kind:'practice',courseId:subject.courseId,subjectId:subject.id,topicId:post.topicId,tagIds:['legacy-iso']}}],target,[],data.catalog);
  const a=target.firstElementChild;a.classList.add('practice-card-live');a.href='https://alejandro-portafolio.web.app/articulo.html?id='+encodeURIComponent(post.id);a.target='_blank';a.rel='noopener noreferrer';
  decorateCard(a,b,index,currentPage().designs);
  if(a.dataset.variant==='poster'){
    const descriptionKey=`card:${post.id}:description`;
    if(elementSelection===`card:${post.id}:location`)elementSelection=descriptionKey;
    if(!currentPage().designs[descriptionKey])currentPage().designs[descriptionKey]=Object.fromEntries(Object.entries(currentPage().designs[`card:${post.id}:location`]||{}).filter(([key])=>!['text','visible'].includes(key)));
  }
  return a.outerHTML;
}
function renderPractices(b) {
  const groups=groupedPractices(data.posts,data.catalog.topics,subject.id,topic);
  const composition=b.layout&&b.layout!=='uniform';
  return `<h2 class="practices-title" ${b.title?'':'hidden'}>${esc(b.title||'')}</h2>`+groups.map(g=>{
    const posts=[...g.posts].sort((a,z)=>{const order=b.order||[];const rank=id=>order.includes(id)?order.indexOf(id):order.length+g.posts.findIndex(p=>p.id===id);return rank(a.id)-rank(z.id);});
    return `${topic==='all'?`<div class="group-heading"><span>${String(g.number).padStart(2,'0')}</span><h3>${esc(g.name)}</h3></div>`:''}${posts.length?`<div class="practice-cards practice-grid ${composition?'composition':''} ${b.view==='list'&&!composition?'list':''} ${b.covers?'':'no-covers'}" style="--cols:${Math.max(1,Math.min(4,b.columns||3))};--tile-height:${Math.max(100,Math.min(400,b.rowHeight||180))}px;--tile-gap:${Math.max(0,Math.min(48,b.gap??16))}px">${posts.map((p,i)=>card(p,b,i)).join('')}</div>`:'<div class="empty-state">Todavía no hay prácticas en este tema.</div>'}`;
  }).join('') || '<div class="empty-state">Esta asignatura todavía no tiene temas.</div>';
}
function rich(host,html,update) {
  host.classList.add('rich-content');
  if(reader) { host.innerHTML=safeHtml(html);return; }
  const editor=createRichTextEditor({element:host,content:safeHtml(html),onUpdate(e){
    if(Date.now()-textCheckpoint>1500){checkpoint();textCheckpoint=Date.now();}update(e.getHTML());save();
  },onFocus(e){activeRich=e;},onSelectionUpdate(e){
    activeRich=e;
    const bar=$('#format-bar');
    if(e.state.selection.empty){bar.hidden=true;return;}
    const sel=window.getSelection();if(!sel?.rangeCount)return;
    const rect=sel.getRangeAt(0).getBoundingClientRect();
    bar.hidden=false;bar.style.left=Math.max(8,Math.min(innerWidth-265,rect.left))+'px';bar.style.top=Math.max(68,rect.top-43)+'px';
  }});
  editors.push(editor);
}
function renderCell(host,cell,update) {
  if(cell.type==='image') {
    const src=safeImage(cell.url||'');host.innerHTML=src?`<img class="block-image" src="${esc(src)}" alt="${esc(cell.alt||'')}">`:'<div class="image-empty">Ajunta una imagen desde Personalizar →</div>';
  } else rich(host,cell.html||'<p>Escribe aquí…</p>',html=>update(html));
}
function renderCanvas() {
  const scroll=$('.canvas-scroll').scrollTop;
  editors.forEach(e=>e.destroy());editors=[];activeRich=null;$('#format-bar').hidden=true;
  const page=currentPage();if(!page)return;
  $('#page-title').textContent=page.title;$('#page-description').textContent=page.description;
  $('#add-description').hidden=Boolean(page.description);
  $('#page-title').dataset.design='header:title';$('#page-description').dataset.design='header:description';$('#eyebrow').dataset.design='header:eyebrow';
  $('#public-count').textContent=groupedPractices(data.posts,data.catalog.topics,subject.id,topic).reduce((n,g)=>n+g.posts.length,0)+' prácticas';
  $('#eyebrow').textContent=`${page.icon||'↳'}　${data.catalog.courses.find(c=>c.id===subject.courseId)?.name||''}　/　${topic==='all'?subject.name.toUpperCase():pageTitle().toUpperCase()+' · LABORATORIO'}`;
  $('#page-document').classList.toggle('narrow',page.width==='narrow');
  $('#blocks').querySelectorAll('[data-local-url]').forEach(node=>URL.revokeObjectURL(node.dataset.localUrl));
  $('#blocks').replaceChildren();
  for(const b of page.blocks) {
    const wrap=document.createElement('section');wrap.className='canvas-block'+(selected===b.id?' selected':'');wrap.dataset.id=b.id;wrap.dataset.width=b.width||'full';
    decorateResourceBlock(wrap,b);
    wrap.style.setProperty('--size',`${Number(b.size)||17}px`);wrap.style.setProperty('--space',`${Number(b.space)||0}px`);wrap.dataset.design=`block:${b.id}`;
    if(!reader)wrap.innerHTML=`<div class="block-actions admin"><button class="block-handle" draggable="true" title="Arrastrar bloque">⠿</button><button data-action="up" title="Subir bloque">↑</button><button data-action="down" title="Bajar bloque">↓</button><button data-action="duplicate" title="Duplicar bloque">⧉</button><button data-action="insert" title="Insertar después">＋</button></div>`;
    const content=document.createElement('div');wrap.append(content);
    if(['text','heading'].includes(b.type))rich(content,b.html,html=>b.html=html);
    if(b.type==='callout'){content.className='callout';content.innerHTML='<span class="callout-icon">✳</span>';const text=document.createElement('div');content.append(text);rich(text,b.html,html=>b.html=html);}
    if(b.type==='image')renderCell(content,b,()=>{});
    if(b.type==='file')content.append(renderFile(document,b,{allowLocal:true}));
    if(b.type==='columns') {
      content.className='columns-block';content.style.gridTemplateColumns=`repeat(${b.cells.length},minmax(0,1fr))`;
      b.cells.forEach((cell,i)=>{const host=document.createElement('div');host.className='column-cell';host.dataset.design=`cell:${b.id}:${i}`;content.append(host);renderCell(host,cell,html=>cell.html=html);});
    }
    if(b.type==='practices')content.innerHTML=renderPractices(b);
    if(b.type==='divider')content.innerHTML='<hr class="divider-block">';
    if(b.type==='link') {
      content.append(renderLink(document,b));
    }
    $('#blocks').append(wrap);
  }
  $('#canvas').querySelectorAll('[data-design]').forEach(node=>applyDesign(node,page.designs[node.dataset.design]));
  applySearch();fitCanvas();
  $('.canvas-scroll').scrollTop=scroll;
}
function applyDesign(node, design={}) {
  applyElementDesign(node,design,currentPage().designs);
  node.classList.toggle('element-selected',!reader&&node.dataset.design===elementSelection);
}
function fitCanvas(){
  const canvas=$('#canvas'),host=$('.canvas-viewport');
  if(reader){canvas.style.removeProperty('width');canvas.style.removeProperty('transform');host.style.removeProperty('height');return;}
  const width=canvas.classList.contains('mobile')?390:1280;
  const scale=actualSize?1:Math.min(1,$('.canvas-scroll').clientWidth/width-0.025);
  canvas.style.width=width+'px';canvas.style.maxWidth='none';canvas.style.transform=`scale(${Math.max(.2,scale)})`;
  host.style.height=canvas.scrollHeight*Math.max(.2,scale)+'px';host.style.width=actualSize?width+'px':'100%';
  $('#zoom-label').textContent=Math.round(scale*100)+' % · '+width+' px';$('#zoom-toggle').classList.toggle('active',actualSize);
}
function applySearch(){const q=($('#public-search').value||'').trim().toLocaleLowerCase('es');$('#blocks').querySelectorAll('[data-card-id]').forEach(el=>el.hidden=!el.dataset.postSearch.includes(q));}
const field=(title,name,value,kind='text')=>`<label class="field-label" for="field-${name}">${esc(title)}</label>${kind==='textarea'?`<textarea id="field-${name}" data-field="${name}" rows="3">${esc(value)}</textarea>`:`<input id="field-${name}" data-field="${name}" type="${kind}" value="${esc(value)}">`}`;
const select=(title,name,value,options)=>`<label class="field-label" for="field-${name}">${esc(title)}</label><select id="field-${name}" data-field="${name}">${options.map(([v,l])=>`<option value="${v}" ${String(v)===String(value)?'selected':''}>${l}</option>`).join('')}</select>`;
const range=(title,name,value,min,max)=>`<label class="field-label range-row" for="field-${name}">${title}<output>${value} px</output></label><input id="field-${name}" type="range" data-field="${name}" min="${min}" max="${max}" value="${value}">`;
const check=(title,name,value)=>`<label class="check-row">${title}<input type="checkbox" data-field="${name}" ${value?'checked':''}></label>`;
const partLabels={card:'Tarjeta completa',cover:'Portada',title:'Título',description:'Descripción',metadata:'Información',tags:'Etiqueta',date:'Fecha',location:'Asignatura y tema',footer:'Pie de tarjeta',readTime:'Tiempo de lectura',readMore:'Enlace Leer',eyebrow:'Ruta y contexto'};
function designControls(key){
  const d=currentPage().designs[key]||{};
  const control=(label,prop,value,kind='text')=>field(label,prop,value,kind).replaceAll('data-field=','data-design-field=');
  const choice=(label,prop,value,options)=>select(label,prop,value,options).replaceAll('data-field=','data-design-field=');
  let html='<div class="design-tools"><h3>Aspecto del elemento</h3>';
  html+=control('Color de texto','color',d.color||'#fafafa','color')+control('Color de fondo','backgroundColor',d.backgroundColor||'#121215','color');
  html+=control('Tamaño de texto (px)','fontSize',d.fontSize??'','number')+choice('Tipografía','fontFamily',d.fontFamily||'', [['','Heredar del blog'],['Inter','Inter'],['JetBrains Mono','JetBrains Mono']])+choice('Grosor','fontWeight',d.fontWeight||'', [['','Heredar'],['400','Normal'],['500','Medio'],['600','Seminegrita'],['700','Negrita'],['800','Muy negrita']])+choice('Alineación','textAlign',d.textAlign||'', [['','Heredar'],['left','Izquierda'],['center','Centrado'],['right','Derecha'],['justify','Justificado']]);
  html+=control('Interlineado (ej. 1.5)','lineHeight',d.lineHeight??'','number')+control('Relleno interior (px)','padding',d.padding??'','number')+control('Espacio antes (px)','marginTop',d.marginTop??'','number')+control('Espacio después (px)','marginBottom',d.marginBottom??'','number')+control('Redondeado (px)','borderRadius',d.borderRadius??'','number')+control('Grosor del borde (px)','borderWidth',d.borderWidth??'','number')+control('Color del borde','borderColor',d.borderColor||'#27272a','color');
  if(key.endsWith(':cover'))html+=control('Altura de la portada (px)','height',d.height??148,'number')+choice('Encuadre','objectFit',d.objectFit||'cover',[['cover','Cubrir'],['contain','Imagen completa']])+control('Portada alternativa (URL)','url',d.url||'','url');
  if(key.endsWith(':card'))html+=control('Ancho máximo (px, vacío = automático)','maxWidth',d.maxWidth??'','number');
  if(/:(title|description)$/.test(key))html+=control('Líneas visibles','lines',d.lines??2,'number');
  html+=`<label class="check-row">Mostrar elemento<input type="checkbox" data-design-field="visible" ${d.visible===false?'':'checked'}></label><button class="wide-button" data-reset-design>Restablecer este elemento</button></div>`;
  return html;
}
function renderElementInspector(){
  const key=elementSelection,parts=key.split(':'),d=currentPage().designs[key]||{},node=[...$('#canvas').querySelectorAll('[data-design]')].find(n=>n.dataset.design===key);
  let html='<button class="wide-button" data-back-block>← Configurar bloque completo</button>';
  if(parts[0]==='card'){
    const b=blockById(),grid=node?.closest('.practice-cards'),cards=grid?[...grid.querySelectorAll('[data-card-id]')]:[];
    const index=cards.findIndex(n=>n.dataset.cardId===parts[1]),place=cardPlacement(b,parts[1],Math.max(0,index));
    html+=`<h3>Diseño de esta tarjeta</h3><p>Combina tamaños y formatos. Las demás tarjetas conservan su diseño.</p>`;
    html+=select('Tipo de tarjeta','variant',place.variant,[['standard','Clásica del blog'],['poster','Portada protagonista'],['horizontal','Imagen a un lado'],['minimal','Solo texto'],['compact','Compacta']]).replaceAll('data-field=','data-tile-field=');
    html+=select('Ancho que ocupa','span',place.span,[[3,'¼ del espacio'],[4,'⅓ del espacio'],[5,'5 de 12 columnas'],[6,'½ del espacio'],[7,'7 de 12 columnas'],[8,'⅔ del espacio'],[9,'¾ del espacio'],[12,'Ancho completo']]).replaceAll('data-field=','data-tile-field=');
    html+=select('Altura que ocupa','rows',place.rows,[[1,'Una fila'],[2,'Dos filas'],[3,'Tres filas'],[4,'Cuatro filas']]).replaceAll('data-field=','data-tile-field=');
    html+='<div class="tile-order"><button data-card-move="-1">← Antes</button><button data-card-move="1">Después →</button></div><button class="wide-button" data-back-block>▦ Cambiar composición general</button>';
    html+=`<label class="field-label">Personalizar un elemento</label><select data-card-part>${Object.entries(partLabels).filter(([p])=>p!=='eyebrow'&&(place.variant!=='poster'||p!=='location')).map(([p,label])=>`<option value="${p}" ${p===parts[2]?'selected':''}>${label}</option>`).join('')}</select>`;
  }
  else html+=`<h3>${parts[0]==='cell'?'Columna '+(Number(parts[2])+1):partLabels[parts[1]]||'Elemento'}</h3>`;
  if(parts[0]==='header'||['title','description','date','location','readTime','readMore'].includes(parts[2])){
    const text=parts[0]==='header'&&parts[1]!=='eyebrow'?currentPage()[parts[1]]:d.text??node?.textContent??'';
    html+=`<label class="field-label" for="element-text">Texto de este elemento</label><textarea id="element-text" data-design-field="text" rows="3">${esc(text)}</textarea>`;
  }
  $('#inspector-content').innerHTML=html+designControls(key);
}
function renderInspector() {
  document.querySelectorAll('[data-panel]').forEach(e=>e.classList.toggle('active',e.dataset.panel===panel));
  const page=currentPage(),b=blockById();let html='';
  if(!page)return;
  if(elementSelection&&panel==='block'){renderElementInspector();return;}
  if(panel==='page') {
    html=`<h3>${esc(pageTitle())}</h3><p>Este diseño solo pertenece a esta página. ${topic==='all'?'Los bloques de otros temas no se mezclan aquí.':''}</p>`+field('Título de la página','title',page.title,'textarea')+field('Descripción','description',page.description,'textarea')+field('Símbolo o emoji','icon',page.icon)+select('Ancho del contenido','width',page.width,[['wide','Amplio'],['narrow','Centrado']]);
  } else if(!b) html='<h3>Tu página, a tu manera.</h3><p>Selecciona un bloque para ajustar su diseño, o añade uno nuevo.</p><button class="wide-button" data-add>＋ Añadir un bloque</button>';
  else {
    html=`<h3>${typeNames[b.type]}</h3><p>${b.type==='practices'?'La lista se rellena automáticamente. Aquí decides cómo se presenta.':'Selecciona el texto para darle formato.'}</p>`;
    if(b.type==='practices') html+=layoutPresets(b)+field('Título del apartado','title',b.title)+select('Presentación','view',b.view,[['cards','Tarjetas'],['list','Lista compacta']])+select('Tarjetas por fila','columns',b.columns,[[1,'Una'],[2,'Dos'],[3,'Tres'],[4,'Cuatro']])+range('Altura mínima de fila','rowHeight',b.rowHeight||180,100,400)+range('Separación entre tarjetas','gap',b.gap??16,0,48)+check('Mostrar portadas','covers',b.covers)+check('Mostrar descripción','descriptions',b.descriptions)+check('Mostrar información','metadata',b.metadata)+'<p>Haz clic en una tarjeta para cambiar solo su tamaño y formato.</p>';
    if(b.type==='image') html+=imageFields(b);
    if(b.type==='file') html+=field('Título (opcional)','title',b.title||'')+'<label class="field-label" for="topic-file-upload">'+(b.file?'Reemplazar archivo':'Seleccionar archivo')+'</label><input id="topic-file-upload" type="file" data-file-upload accept="'+esc(window.blogProperties.fileAccept)+'"><p>PDF, documentos, texto, SQL o ZIP. Hasta 8 MB por archivo.</p>'+(b.file?'<p class="file-selection">'+esc(b.file.name)+' · '+esc(window.blogProperties.formatFileSize(b.file.size))+'</p><button class="wide-button" data-remove-file>Quitar archivo</button>':'');
    if(b.type==='link') html+=field('Nombre del recurso','title',b.title)+field('Dirección del enlace','url',b.url||'','url');
    if(['file','link'].includes(b.type))html+=resourceControls(b);
    if(b.type==='columns') {
      html+=select('Número de columnas','cellCount',b.cells.length,[[2,'Dos'],[3,'Tres'],[4,'Cuatro']]);
      b.cells.forEach((cell,i)=>{html+=`<div class="subsection"><label class="field-label" for="cell-${i}">Columna ${i+1}</label><select id="cell-${i}" data-cell-type="${i}"><option value="text" ${cell.type==='text'?'selected':''}>Texto y formato</option><option value="image" ${cell.type==='image'?'selected':''}>Imagen</option></select>${cell.type==='image'?`<label class="field-label">Imagen (URL)</label><input type="url" data-cell-url="${i}" value="${esc(cell.url||'')}"><label class="field-label">O subir desde el equipo</label><input type="file" data-upload="${i}" accept="image/png,image/jpeg,image/webp,image/gif">`:''}</div>`;});
    }
    html+='<div class="subsection">'+select('Ancho del bloque','width',b.width,[['full','Completo'],['narrow','78 % · Centrado'],['half','50 % · Centrado']])+range('Tamaño del texto','size',b.size||17,12,36)+range('Espacio después','space',b.space??24,0,64)+'</div>'+designControls('block:'+b.id)+'<button class="danger" data-remove>Eliminar bloque</button>';
  }
  $('#inspector-content').innerHTML=html;
}
function layoutPresets(b){
  const layouts=[['uniform','▤','Uniforme'],['feature-left','▌☷','Grande + dos'],['feature-right','☷▐','Dos + grande'],['mosaic','▰▪','Mosaico'],['custom','▦','A medida']];
  return '<h3>Composición de tarjetas</h3><div class="layout-presets">'+layouts.map(([id,icon,label])=>`<button data-layout="${id}" class="${(b.layout||'uniform')===id?'active':''}"><span>${icon}</span>${label}</button>`).join('')+'</div>';
}
function makeCustom(b){
  if(b.layout==='custom')return;
  const cards={};
  $('#blocks').querySelector(`[data-id="${b.id}"]`).querySelectorAll('.practice-cards').forEach(grid=>grid.querySelectorAll('[data-card-id]').forEach((n,i)=>{const place=cardPlacement(b,n.dataset.cardId,i);cards[n.dataset.cardId]={span:place.span,rows:place.rows,variant:place.variant};}));
  b.cards=cards;b.layout='custom';b.view='cards';
}
function imageFields(b) { return field('Imagen (URL)','url',b.url||'','url')+'<label class="field-label">O subir desde el equipo</label><input type="file" data-upload="block" accept="image/png,image/jpeg,image/webp,image/gif">'+field('Texto alternativo','alt',b.alt||''); }
function resourceControls(b){
  const o=resourceOptions(b),file=b.type==='file';
  const views=file?[['row','Fila clásica'],['tile','Tarjeta con icono'],['icon','Solo icono y nombre'],['compact','Fila compacta'],['minimal','Sin tarjeta']]:[['row','Lista clásica'],['card','Tarjeta'],['icon','Solo icono y nombre'],['button','Botón'],['pill','Etiqueta redondeada']];
  let html='<div class="subsection"><h3>Presentación del recurso</h3>'+select('Estilo','resourceView',o.view,views);
  if(o.tile)html+=select('Tarjetas por fila','resourceColumns',o.columns,[[1,'Una'],[2,'Dos'],[3,'Tres'],[4,'Cuatro']])+select('Alineación','resourceAlign',o.align,[['left','Izquierda'],['center','Centrada'],['right','Derecha']]);
  if(file)html+=select('Icono del archivo','resourceFileIcon',o.fileIcon,fileIconChoices);
  if(o.plain)return html+range('Tamaño del icono','resourceIconSize',o.iconSize,20,160)+'</div>';
  html+=check('Mostrar icono','resourceIcon',o.icon)+range('Tamaño del icono','resourceIconSize',o.iconSize,20,160)+field('Color del icono y acento','resourceColor',o.color,'color')+range('Redondeado de la tarjeta','resourceRadius',b.resourceRadius??(o.tile?12:8),0,40)+check(file?'Mostrar tipo y tamaño':'Mostrar dominio','resourceMetadata',o.metadata);
  if(file)html+=check('Mostrar Abrir y Descargar','resourceActions',o.actions);
  else html+=field('Símbolo (opcional)','resourceGlyph',b.resourceGlyph||'')+field('Descripción (opcional)','resourceDescription',b.resourceDescription||'','textarea');
  return html+'</div>';
}
function openInsert() {
  const types=[['text','T','Texto','Una idea, un apunte o una explicación.'],['heading','H','Título','Un nuevo apartado para tu página.'],['callout','✳','Aviso','Destaca algo que conviene recordar.'],['image','▧','Imagen','Tu esquema, una captura o una portada.'],['columns','◫','Columnas','De dos a cuatro espacios en paralelo.'],['practices','▦','Prácticas automáticas','Tus publicaciones, siempre al día.'],['link','↗','Recurso','Un enlace que merece estar a mano.'],['file','PDF','Archivo','Adjunta un PDF, documento, SQL o ZIP.'],['divider','—','Separador','Un poco de aire entre tus ideas.']];
  $('#insert-options').innerHTML=types.map(([type,icon,title,desc])=>`<button class="insert-option" data-insert="${type}" ${type==='practices'&&currentPage().blocks.some(b=>b.type==='practices')?'disabled':''}><span class="option-icon">${icon}</span><span><strong>${title}</strong><small>${desc}</small></span></button>`).join('');$('#insert-dialog').showModal();
}
function insert(type) {
  const defaults={text:{html:'<p>Una nueva idea empieza aquí…</p>'},heading:{html:'<h2>Un nuevo apartado</h2>'},callout:{html:'<p>Algo que merece la pena recordar.</p>'},image:{url:'',alt:''},columns:{cells:[{type:'text',html:'<h3>Primera columna</h3><p>Escribe aquí…</p>'},{type:'text',html:'<h3>Segunda columna</h3><p>Escribe aquí…</p>'}]},practices:{title:'Prácticas',columns:2,view:'cards',covers:true,descriptions:true,metadata:true},link:{title:'Un recurso útil',url:''},divider:{}};
  defaults.file={title:'',file:null};
  if(!defaults[type])return;
  if(type==='practices'&&currentPage().blocks.some(b=>b.type==='practices'))return;
  change(()=>{const list=currentPage().blocks;const index=selected?list.findIndex(b=>b.id===selected)+1:list.length;const b={id:newId(),type,width:'full',size:17,space:24,...clone(defaults[type])};list.splice(index,0,b);selected=b.id;elementSelection=null;panel='block';});$('#insert-dialog').close();
}
document.addEventListener('click',e=>{
  const preset=e.target.closest('[data-layout]');if(preset){change(()=>{const b=blockById();b.layout=preset.dataset.layout;b.view='cards';b.cards={};});return;}
  const move=e.target.closest('[data-card-move]');if(move){change(()=>{const b=blockById(),card=[...$('#blocks').querySelectorAll('[data-card-id]')].find(n=>n.dataset.cardId===elementSelection.split(':')[1]),ids=[...card.closest('.practice-cards').querySelectorAll('[data-card-id]')].map(n=>n.dataset.cardId);const at=ids.indexOf(elementSelection.split(':')[1]),to=at+Number(move.dataset.cardMove);if(to>=0&&to<ids.length)[ids[at],ids[to]]=[ids[to],ids[at]];b.order=[...ids,...(b.order||[]).filter(id=>!ids.includes(id))];});return;}
  const publicSubject=e.target.closest('[data-public-subject]');if(publicSubject){subject=data.catalog.subjects.find(s=>s.id===publicSubject.dataset.publicSubject);selectPage('all');return;}
  const publicCourse=e.target.closest('[data-public-course]');if(publicCourse){const next=data.catalog.subjects.find(s=>s.courseId===publicCourse.dataset.publicCourse);if(next){subject=next;selectPage('all');}else toast('Este curso todavía no tiene asignaturas en esta muestra.');return;}
  if(e.target.closest('[data-back-block]')){elementSelection=null;panel=selected?'block':'page';renderCanvas();renderInspector();return;}
  if(e.target.closest('[data-reset-design]')){change(()=>delete currentPage().designs[elementSelection||'block:'+selected]);return;}
  const nav=e.target.closest('button[data-topic]');if(nav){selectPage(nav.dataset.topic);return;}
  const p=e.target.closest('[data-panel]');if(p){panel=p.dataset.panel;if(panel==='page')elementSelection=null;renderInspector();return;}
  const ins=e.target.closest('[data-insert]');if(ins){insert(ins.dataset.insert);return;}
  if(e.target.closest('[data-add]')){openInsert();return;}
  if(e.target.closest('[data-remove-file]')){change(()=>{const b=blockById();if(b?.type==='file')b.file=null;});return;}
  if(e.target.closest('[data-remove]')){change(()=>{currentPage().blocks=currentPage().blocks.filter(b=>b.id!==selected);selected=null;});return;}
  const target=e.target.closest('[data-design]');
  if(!reader&&target&&!target.dataset.design.startsWith('block:')&&!e.target.closest('[data-action]')){
    e.preventDefault();selected=target.closest('.canvas-block')?.dataset.id||null;elementSelection=target.dataset.design;panel='block';$('#canvas').querySelectorAll('.element-selected').forEach(n=>n.classList.remove('element-selected'));target.classList.add('element-selected');renderInspector();return;
  }
  const wrap=e.target.closest('.canvas-block');if(!wrap||reader)return;
  if(e.target.closest('a'))e.preventDefault();
  const id=wrap.dataset.id;const action=e.target.closest('[data-action]')?.dataset.action;
  if(action){selected=id;if(action==='insert'){openInsert();return;}change(()=>{const list=currentPage().blocks,i=list.findIndex(b=>b.id===id);if(action==='duplicate'){if(list[i].type==='practices'){toast('Cada página tiene una lista automática de prácticas.');return;}const copy=clone(list[i]);copy.id=newId();list.splice(i+1,0,copy);selected=copy.id;}else{const j=i+(action==='up'?-1:1);if(j>=0&&j<list.length)[list[i],list[j]]=[list[j],list[i]];}});return;}
  selected=id;elementSelection=null;panel='block';document.querySelectorAll('.canvas-block').forEach(el=>el.classList.toggle('selected',el===wrap));renderInspector();
});
$('#inspector-content').addEventListener('change',e=>{
  if(e.target.dataset.tileField){change(()=>{const b=blockById(),id=elementSelection.split(':')[1],prop=e.target.dataset.tileField;if(prop!=='variant')makeCustom(b);b.cards||={};b.cards[id]||={};b.cards[id][prop]=prop==='variant'?e.target.value:Number(e.target.value);});return;}
  if(e.target.matches('[data-card-part]')){const parts=elementSelection.split(':');elementSelection=`card:${parts[1]}:${e.target.value}`;renderCanvas();renderInspector();return;}
  if(e.target.dataset.designField){
    const key=elementSelection||'block:'+selected,prop=e.target.dataset.designField;
    let value=e.target.type==='checkbox'?e.target.checked:e.target.value;
    if(prop==='url'&&value&&!safeImage(value)){toast('Usa una dirección http o https válida.');return;}
    if(e.target.type==='number'&&value!==''&&!Number.isFinite(+value))return;
    change(()=>{const d=currentPage().designs[key]||={};if(key.startsWith('header:')&&prop==='text'&&key!=='header:eyebrow'){currentPage()[key.split(':')[1]]=value;delete d.text;}else if(value==='')delete d[prop];else d[prop]=value;});return;
  }
  if(e.target.matches('[data-upload]')){upload(e.target);return;}
  if(e.target.matches('[data-file-upload]')){uploadFile(e.target);return;}
  const fieldName=e.target.dataset.field,b=blockById();
  const cellType=e.target.dataset.cellType,cellUrl=e.target.dataset.cellUrl;
  if(cellType!==undefined&&b?.cells){change(()=>b.cells[+cellType].type=e.target.value);return;}
  if(cellUrl!==undefined&&b?.cells){if(e.target.value&&!safeImage(e.target.value)){toast('Usa una dirección http o https válida.');return;}change(()=>b.cells[+cellUrl].url=e.target.value);return;}
  if(!fieldName)return;
  let value=e.target.type==='checkbox'?e.target.checked:e.target.value;
  if(fieldName==='url'&&value&&!safeImage(value)){toast('Usa una dirección http o https válida.');return;}
  if(['size','space','cardSize','columns','cellCount','rowHeight','gap','resourceColumns','resourceIconSize','resourceRadius'].includes(fieldName))value=Number(value);
  change(()=>{const dest=panel==='page'?currentPage():b;if(!dest)return;if(fieldName==='cellCount'){while(dest.cells.length<value)dest.cells.push({type:'text',html:'<p>Escribe aquí…</p>'});dest.cells.length=value;}else dest[fieldName]=value;if(fieldName==='columns'||(fieldName==='view'&&value==='list'))dest.layout='uniform';});
});
// Text edits are saved while typing; their persistence does not depend on blur.
let inspectorFrame;
$('#inspector-content').addEventListener('input',e=>{
  const name=e.target.dataset.field;if(!name||!['text','url','textarea','range','color','number'].includes(e.target.type))return;
  if(name==='url'&&e.target.value&&!safeImage(e.target.value))return;
  const dest=panel==='page'?currentPage():blockById();if(!dest)return;
  if(Date.now()-textCheckpoint>1500){checkpoint();textCheckpoint=Date.now();}
  dest[name]=['range','number'].includes(e.target.type)?Number(e.target.value):e.target.value;
  if(name==='size'&&panel==='block'&&currentPage().designs['block:'+dest.id]?.fontSize!==undefined)currentPage().designs['block:'+dest.id].fontSize=dest[name];
  save();cancelAnimationFrame(inspectorFrame);inspectorFrame=requestAnimationFrame(()=>renderCanvas());
});
$('#inspector-content').addEventListener('input',e=>{if(e.target.type==='range')e.target.previousElementSibling.querySelector('output').textContent=e.target.value+' px';});
$('#inspector-content').addEventListener('input',e=>{
  const prop=e.target.dataset.designField;if(!prop||!['number','color'].includes(e.target.type)||e.target.value==='')return;
  const key=elementSelection||'block:'+selected;
  if(e.target.type==='number'&&!Number.isFinite(+e.target.value))return;
  if(Date.now()-textCheckpoint>1500){checkpoint();textCheckpoint=Date.now();}
  const design=currentPage().designs[key]||={};design[prop]=e.target.value;
  const node=[...$('#canvas').querySelectorAll('[data-design]')].find(n=>n.dataset.design===key);
  if(node)applyDesign(node,design);save();fitCanvas();
});
async function upload(input) {
  const file=input.files[0];if(!file)return;
  if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>10*1024*1024){toast('Elige una imagen de menos de 10 MB.');return;}
  const target=input.dataset.upload==='block'?blockById():blockById()?.cells[+input.dataset.upload];if(!target)return;
  try { const bitmap=await createImageBitmap(file);const ratio=Math.min(1,1400/bitmap.width);const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const url=canvas.toDataURL('image/webp',.85);change(()=>target.url=url);toast('Imagen añadida a esta prueba.'); }catch{toast('No se ha podido abrir la imagen.');}
}
async function storeFile(file){
  const prepared=await window.blogProperties.prepareFile(file);
  const result=await window.blogDataService.uploadMedia(prepared.blob,prepared.name,{folder:'blog-files',privateMedia:false,downloadName:prepared.name});
  const normalized=topicFile({name:prepared.name,size:prepared.blob.size,url:result?.url});
  if(!result?.success||!normalized)throw new Error(result?.error||'No se pudo subir el archivo. Inténtalo de nuevo.');
  return normalized;
}
async function uploadFile(input){
  const file=input.files[0],target=blockById();if(!file||target?.type!=='file')return;
  input.disabled=true;
  try{
    let attached;
    if(live){toast('Subiendo archivo…');attached=await storeFile(file);}
    else{
      const prepared=await window.blogProperties.prepareFile(file);
      const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('No se pudo leer el archivo.'));reader.readAsDataURL(prepared.blob);});
      attached=topicFile({name:prepared.name,size:prepared.blob.size,url},{allowLocal:true});
      if(!attached)throw new Error('No se pudo preparar el archivo.');
    }
    change(()=>target.file=attached);toast(live?'Archivo añadido al borrador. Publica la página para mostrarlo.':'Archivo añadido a esta prueba.');
  }catch(error){toast(error.message);}finally{input.disabled=false;input.value='';}
}
$('#course').onchange=e=>{const next=data.catalog.subjects.find(s=>s.courseId===e.target.value);if(!next){toast('Este curso todavía no tiene asignaturas en la muestra.');renderNavigation();return;}subject=next;selectPage('all');};
$('#subject').onchange=e=>{subject=data.catalog.subjects.find(s=>s.id===e.target.value);selectPage('all');};
$('#add-bottom').onclick=()=>{selected=null;openInsert();};$('#close-insert').onclick=()=>$('#insert-dialog').close();
$('#add-description').onclick=()=>{elementSelection='header:description';panel='block';renderInspector();$('#element-text').focus();};
$('#insert-dialog').addEventListener('click',e=>{if(e.target===$('#insert-dialog'))$('#insert-dialog').close();});
$('#undo').disabled=true;$('#undo').onclick=()=>{if(!undo.length)return;state=undo.pop();selected=null;save();renderCanvas();renderInspector();$('#undo').disabled=!undo.length;};
$('#preview').onclick=()=>{save();const q=new URLSearchParams({view:'reader',draft:'1',subject:subject.id,topic});window.open('?'+q,'_blank','noopener');};
$('#apply').onclick=async()=>{
  save();
  if(live){
    const button=$('#apply');button.disabled=true;button.textContent='Publicando…';
    try{
      const key=pageKey(subject.id,topic),page=await preparePublication(clone(currentPage()));
      const saved=await window.blogDataService.callPracticePages('publish',{subjectId:subject.id,topicId:topic,page,expectedVersion:state.versions?.[key]||null});
      state.pages[key]=page;(state.versions||={})[key]=saved.updatedAt;save();renderCanvas();toast('Página publicada. Los artículos conservan su contenido.');
    }catch(error){toast(error.message);}finally{button.disabled=false;button.textContent='Publicar página';}return;
  }
  try{localStorage.setItem(storageKey+':published',JSON.stringify(state));toast('Aplicado a esta vista previa. Tu web real sigue intacta.');}catch{toast('No hay espacio suficiente para guardar esta prueba.');}
};
document.querySelectorAll('[data-device]').forEach(el=>el.onclick=()=>{$('#canvas').classList.toggle('mobile',el.dataset.device==='mobile');document.querySelectorAll('[data-device]').forEach(b=>b.classList.toggle('active',b===el));fitCanvas();});
$('#zoom-toggle').onclick=()=>{actualSize=!actualSize;fitCanvas();};
$('#public-search').oninput=applySearch;
window.addEventListener('resize',fitCanvas);
new ResizeObserver(()=>requestAnimationFrame(fitCanvas)).observe($('#blocks'));
$('#format-bar').addEventListener('pointerdown',e=>{if(e.target.closest('button'))e.preventDefault();});
$('#format-bar').onclick=e=>{const type=e.target.closest('[data-format]')?.dataset.format;if(!type||!activeRich)return;const chain=activeRich.chain().focus();({bold:()=>chain.toggleBold().run(),italic:()=>chain.toggleItalic().run(),bulletList:()=>chain.toggleBulletList().run(),orderedList:()=>chain.toggleOrderedList().run(),table:()=>chain.insertTable({rows:3,cols:3,withHeaderRow:true}).run()})[type]?.();};
$('#text-color').oninput=e=>activeRich?.chain().focus().setColor(e.target.value).run();
let dragging=null;
$('#blocks').addEventListener('dragstart',e=>{if(!e.target.matches('.block-handle'))return;dragging=e.target.closest('[data-id]').dataset.id;e.dataTransfer.setData('text/plain',dragging);e.dataTransfer.effectAllowed='move';});
$('#blocks').addEventListener('dragover',e=>{if(dragging)e.preventDefault();});
$('#blocks').addEventListener('dragend',()=>dragging=null);
$('#blocks').addEventListener('drop',e=>{if(!dragging)return;e.preventDefault();const dest=e.target.closest('[data-id]')?.dataset.id;if(dest&&dest!==dragging)change(()=>{const blocks=currentPage().blocks;const index=blocks.findIndex(b=>b.id===dragging);if(index<0)return;const [b]=blocks.splice(index,1);blocks.splice(blocks.findIndex(x=>x.id===dest),0,b);selected=b.id;});dragging=null;});
function startCanvas(){renderNavigation();selected=currentPage()?.blocks.find(b=>b.type==='practices')?.id;renderCanvas();renderInspector();}
async function preparePublication(value){
  if(value?.type==='file'){
    const file=topicFile(value.file,{allowLocal:true});if(!file)throw new Error('Selecciona un archivo en cada bloque Archivo o elimina el bloque vacío.');
    if(file.url.startsWith('data:')){const blob=await(await fetch(file.url)).blob();value.file=await storeFile(new File([blob],file.name,{type:blob.type}));}
    else value.file=file;
  }
  if(typeof value==='string'&&value.startsWith('data:image/')){const blob=await (await fetch(value)).blob();const result=await window.blogDataService.uploadMedia(blob,'pagina-'+Date.now()+'.webp',{privateMedia:false});if(!result.success)throw new Error('No se pudo subir la imagen a Storage.');return result.url;}
  if(Array.isArray(value))return Promise.all(value.map(preparePublication));
  if(value&&typeof value==='object'){for(const key of Object.keys(value))value[key]=await preparePublication(value[key]);}
  return value;
}
async function startLive(){
  const dialog=document.createElement('dialog');dialog.innerHTML='<h2>Abriendo tus páginas…</h2><p>Comprobando tu sesión de administrador.</p>';document.body.append(dialog);dialog.showModal();
  dialog.addEventListener('cancel',event=>event.preventDefault());
  try{
    const service=window.blogDataService;if(!await service.isAdmin())throw new Error('Inicia sesión desde el editor de artículos y vuelve a abrir Páginas de prácticas.');
    const remote=await service.callPracticePages('load');
    data.catalog=window.blogOrganization.catalogWithLegacyTags(remote.catalog,remote.posts);
    data.posts=remote.posts.filter(p=>window.blogOrganization.practiceLocation(p,data.catalog)).map(p=>({...p,cover:p.coverImage||'',topicId:p.classification.topicId}));
    state.versions||={};for(const [key,record] of Object.entries(remote.pages)){if(!state.pages[key]){state.pages[key]=record.page;state.versions[key]=record.updatedAt;}}
    subject=data.catalog.subjects.find(s=>s.id===params.get('subject'))||data.catalog.subjects.find(s=>s.id==='par')||data.catalog.subjects[0];
    topic=data.catalog.topics.some(t=>t.id===params.get('topic')&&t.subjectId===subject?.id)?params.get('topic'):'all';
    startCanvas();dialog.close();dialog.remove();
  }catch(error){dialog.replaceChildren();const h=document.createElement('h2');h.textContent='Páginas de prácticas';const p=document.createElement('p');p.textContent=error.message;const a=document.createElement('a');a.href='../editor.html';a.className='primary';a.textContent='Volver al editor';dialog.append(h,p,a);}
}
if(live)startLive();else startCanvas();

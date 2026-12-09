import {cardPlacement,safeImage,topicFile} from './model.mjs';
import {richMarkup} from '../../editor-beta/document.js';
import {decorateResource,decorateResourceBlock,documentIcon,linkIcon} from './resources.mjs';
export {decorateResourceBlock} from './resources.mjs';

const portfolioOrigins = new Set([
  'https://alejandro-portafolio.web.app',
  'https://alejandro-portafolio.firebaseapp.com',
]);

export function renderFile(doc,block,{allowLocal=false}={}){
  const file=topicFile(block.file,{allowLocal});
  const card=doc.createElement('div');card.className='topic-file';
  const options=decorateResource(card,block);
  if(!file){card.classList.add('image-empty');card.textContent=allowLocal?'Selecciona un archivo desde Personalizar →':'Archivo no disponible.';return card;}
  const properties=window.blogProperties;
  const typeLabel = properties.fileTypeLabel(file.name);
  const icon=doc.createElement('span');icon.className='topic-file-icon';icon.setAttribute('aria-hidden','true');
  icon.hidden=!options.icon;
  const artwork = options.fileIcon === 'auto' && options.plain && typeLabel === 'PDF'
    ? '/assets/icons/pdf-document.png'
    : properties.fileTypeIcon(file.name, options.fileIcon);
  if (options.icon) {
    if (artwork) {
      const image = doc.createElement('img');
      image.src = artwork;
      image.alt = '';
      icon.classList.add('topic-file-artwork');
      icon.append(image);
    } else if (options.tile || options.fileIcon === 'generic') {
      icon.append(documentIcon(doc, typeLabel));
    } else {
      icon.textContent = typeLabel;
    }
  }
  const info=doc.createElement('div');info.className='topic-file-info';
  const title=doc.createElement('strong');title.className='topic-file-title';title.textContent=options.plain?file.name:block.title||file.name;
  const name=doc.createElement('span');name.className='topic-file-name';name.textContent=file.name;
  const metadata=doc.createElement('small');metadata.textContent=typeLabel+' · '+properties.formatFileSize(file.size);
  metadata.hidden=!options.metadata;
  name.hidden=!options.metadata;
  info.append(title);if(!options.plain){if(block.title)info.append(name);info.append(metadata);}
  let href=properties.publicMediaUrl(file.url);
  const view=doc.defaultView;
  if(href.startsWith('data:')&&view?.URL.createObjectURL){
    const [header,encoded]=href.split(',');const bytes=Uint8Array.from(view.atob(encoded),c=>c.charCodeAt(0));
    href=view.URL.createObjectURL(new view.Blob([bytes],{type:header.slice(5,header.indexOf(';'))}));card.dataset.localUrl=href;
  }
  const actions=doc.createElement('div');actions.className='topic-file-actions';
  actions.hidden=!options.actions;
  for(const download of [false,true]){const link=doc.createElement('a');link.href=download&&!card.dataset.localUrl?properties.publicMediaUrl(file.url,true):href;link.textContent=download?'Descargar':'Abrir ↗';link.setAttribute('aria-label',(download?'Descargar ':'Abrir ')+file.name);if(download)link.download=file.name;else{link.target='_blank';link.rel='noopener noreferrer';}actions.append(link);}
  const primary=doc.createElement('a');primary.className='topic-file-primary';primary.href=href;primary.target='_blank';primary.rel='noopener noreferrer';primary.setAttribute('aria-label','Abrir '+file.name);primary.append(icon,info);
  card.append(primary);if(!options.plain)card.append(actions);return card;
}

export function renderLink(doc,block){
  const candidate=safeImage(block.url||'');
  const url=/^https?:\/\//i.test(candidate)?candidate:'';
  if(!url){const empty=doc.createElement('div');empty.className='image-empty';empty.textContent='Añade la dirección del recurso en el panel lateral.';return empty;}
  const destination = new URL(url);
  const link=doc.createElement('a');link.className='resource-link';link.href=url;
  if (destination.origin !== doc.location?.origin && !portfolioOrigins.has(destination.origin)) {
    link.target='_blank';
    link.rel='noopener noreferrer';
  }
  const options=decorateResource(link,block);
  if(options.icon){const icon=doc.createElement('span');icon.className='resource-link-icon';icon.setAttribute('aria-hidden','true');const video=/(^|\.)(youtube\.com|youtu\.be)$/.test(destination.hostname);if(options.plain)icon.append(linkIcon(doc,video));else icon.textContent=String(block.resourceGlyph||(video?'▶':'🔗')).slice(0,20);link.append(icon);}
  const copy=doc.createElement('span');copy.className='resource-link-copy';
  const title=doc.createElement('strong');title.className='resource-link-title';title.textContent=block.title||'Recurso';copy.append(title);
  if(!options.plain&&block.resourceDescription){const description=doc.createElement('span');description.className='resource-link-description';description.textContent=String(block.resourceDescription).slice(0,2000);copy.append(description);}
  if(options.metadata){const domain=doc.createElement('small');domain.textContent=destination.hostname.replace(/^www\./,'');copy.append(domain);}
  link.append(copy);return link;
}

export function applyElementDesign(node,design={},designs={}){
  const numeric={fontSize:[10,60],lineHeight:[1,3],padding:[0,60],borderRadius:[0,40],borderWidth:[0,8],marginTop:[0,100],marginBottom:[0,100],height:[40,400],maxWidth:[100,900]};
  for(const [key,[min,max]] of Object.entries(numeric))if(design[key]!==undefined&&Number.isFinite(+design[key]))node.style[key]=Math.max(min,Math.min(max,+design[key]))+(key==='lineHeight'?'':'px');
  for(const key of ['color','backgroundColor','borderColor'])if(/^#[0-9a-f]{6}$/i.test(design[key]||''))node.style[key]=design[key];
  if(design.borderColor||design.borderWidth)node.style.borderStyle='solid';
  if(['left','center','right','justify'].includes(design.textAlign))node.style.textAlign=design.textAlign;
  if(['400','500','600','700','800'].includes(String(design.fontWeight)))node.style.fontWeight=design.fontWeight;
  if(['Inter','JetBrains Mono'].includes(design.fontFamily))node.style.fontFamily='"'+design.fontFamily+'", sans-serif';
  if(['cover','contain'].includes(design.objectFit)){const image=node.querySelector('img');if(image)image.style.objectFit=design.objectFit;}
  if(design.text!==undefined)node.textContent=String(design.text);
  if(design.url&&safeImage(design.url)){const image=node.querySelector('img');if(image)image.src=safeImage(design.url);}
  if(typeof design.visible==='boolean')node.hidden=!design.visible;
  if(design.lines)node.style.webkitLineClamp=String(Math.max(1,Math.min(12,+design.lines||2)));
  // Whole-card typography reaches children with fixed theme sizes. Individual overrides win.
  if(node.matches('.card-4col'))for(const child of node.querySelectorAll('[data-design]'))for(const property of ['fontSize','color','fontFamily','fontWeight','lineHeight','textAlign'])if(design[property]!==undefined&&designs[child.dataset.design]?.[property]===undefined)child.style[property]=node.style[property];
}

export function decorateCard(a,b,index,designs={}){
  const id=a.dataset.postId||a.dataset.cardId;
  a.classList.add('practice-card-live');a.dataset.design=`card:${id}:card`;a.dataset.cardId=id;
  const place=cardPlacement(b,id,index);a.dataset.variant=place.variant;
  if(b.layout&&b.layout!=='uniform'){
    a.style.gridColumn=`span ${place.span}`;a.style.gridRow=`span ${place.rows}`;
    if(b.layout==='feature-right'&&index%3===0){a.style.gridColumn='6 / span 7';a.style.gridRow=`${place.row} / span ${place.rows}`;}
  }
  if(place.variant!=='standard'){
    a.querySelector('.card-4col-body').prepend(a.querySelector('.card-4col-title'));
    a.querySelector('.card-4col-overlay-strip')?.remove();
  }
  if(place.variant==='poster')a.querySelector('.practice-card-topic')?.remove();
  const parts={cover:'.card-4col-img',title:'.card-4col-title',description:'.card-4col-desc',metadata:'.card-4col-header',tags:'.badge-label',date:'.card-4col-date',location:'.practice-card-topic',footer:'.card-4col-footer',readTime:'.card-4col-time',readMore:'.card-4col-readmore'};
  const scale=(Number(b.size)||17)/17;
  const fonts={title:place.variant==='poster'?23:place.variant==='minimal'?17:['horizontal','compact'].includes(place.variant)?14:13.5,description:place.variant==='horizontal'?11:12.5,tags:10,date:['horizontal','compact'].includes(place.variant)?9:11,location:10,footer:11};
  for(const [part,selector] of Object.entries(parts)){
    const node=a.querySelector(selector);if(!node)continue;node.dataset.design=`card:${id}:${part}`;
    if(scale!==1&&fonts[part])node.style.fontSize=(fonts[part]*scale)+'px';
    if(part==='cover'&&!b.covers)node.classList.add('cover-hidden');
    if(part==='description'&&!b.descriptions)node.hidden=true;
    if(['metadata','location','footer'].includes(part)&&!b.metadata)node.hidden=true;
    if(part==='title'&&b.cardSize)node.style.fontSize=b.cardSize+'px';
  }
  for(const node of [a,...a.querySelectorAll('[data-design]')]){
    const key=node.dataset.design;
    // Preserve an earlier font adjustment made on the replaced location line.
    const legacy=place.variant==='poster'&&key.endsWith(':description')?designs[key.replace(/:description$/,':location')]:undefined;
    const fallback=legacy?Object.fromEntries(Object.entries(legacy).filter(([key])=>!['text','visible'].includes(key))):undefined;
    applyElementDesign(node,designs[key]||fallback||{},designs);
  }
  return a;
}

export function renderBlocks(doc,page,groups){
  const root=doc.createElement('div');root.className='page-canvas published-topic-layout';
  const rich=(host,html)=>{host.classList.add('rich-content');host.append(richMarkup(html||'').content);};
  const cell=(host,c)=>{if(c.type==='image'){const src=safeImage(c.url||'');if(src){const img=doc.createElement('img');img.className='block-image';img.src=src;img.alt=c.alt||'';host.append(img);}}else rich(host,c.html);};
  for(const b of page.blocks||[]){
    const wrap=doc.createElement('section');wrap.className='canvas-block';wrap.dataset.width=b.width||'full';wrap.dataset.design='block:'+b.id;
    decorateResourceBlock(wrap,b);
    wrap.style.setProperty('--size',`${Number(b.size)||17}px`);wrap.style.marginBottom=`${Math.max(0,Math.min(100,+b.space||0))}px`;
    if(['text','heading'].includes(b.type))rich(wrap,b.html);
    if(b.type==='callout'){const box=doc.createElement('div');box.className='callout';rich(box,b.html);wrap.append(box);}
    if(b.type==='image')cell(wrap,b);
    if(b.type==='columns'){
      const box=doc.createElement('div');box.className='columns-block';box.style.gridTemplateColumns=`repeat(${b.cells.length},minmax(0,1fr))`;
      b.cells.forEach((c,i)=>{const part=doc.createElement('div');part.className='column-cell';part.dataset.design=`cell:${b.id}:${i}`;cell(part,c);box.append(part);});wrap.append(box);
    }
    if(b.type==='divider'){const hr=doc.createElement('hr');hr.className='divider-block';wrap.append(hr);}
    if(b.type==='file')wrap.append(renderFile(doc,b));
    if(b.type==='link')wrap.append(renderLink(doc,b));
    if(b.type==='practices'){
      if(b.title){const h=doc.createElement('h2');h.className='practices-title';h.textContent=b.title;wrap.append(h);}
      for(const group of groups){
        if(!group.cards.length)continue;
        if(group.heading){const h=doc.createElement('h3');h.className='group-heading';h.textContent=`Tema ${group.number} · ${group.name}`;wrap.append(h);}
        const grid=doc.createElement('div');const composition=b.layout&&b.layout!=='uniform';
        grid.className='practice-cards practice-grid '+(composition?'composition':b.view==='list'?'list':'');
        grid.style.setProperty('--cols',String(Math.max(1,Math.min(4,b.columns||3))));grid.style.setProperty('--tile-height',`${Math.max(100,Math.min(400,b.rowHeight||180))}px`);grid.style.setProperty('--tile-gap',`${Math.max(0,Math.min(48,b.gap??16))}px`);
        const cards=[...group.cards],order=b.order||[],rank=id=>order.includes(id)?order.indexOf(id):order.length+cards.findIndex(c=>c.dataset.postId===id);
        cards.sort((a,z)=>rank(a.dataset.postId)-rank(z.dataset.postId)).forEach((a,i)=>{const copy=a.cloneNode(true);copy.hidden=false;grid.append(decorateCard(copy,b,i,page.designs||{}));});wrap.append(grid);
      }
    }
    root.append(wrap);
  }
  for(const node of root.querySelectorAll('[data-design]'))applyElementDesign(node,page.designs?.[node.dataset.design]||{},page.designs||{});
  return root;
}

export function paintPublishedLayout(doc,catalog,selection){
  const bank=doc.getElementById('practice-grid');if(!bank)return;
  const previous=doc.getElementById('practice-custom-layout');previous?.remove();
  let records={};try{records=JSON.parse(doc.getElementById('practice-page-layouts')?.textContent||'{}');}catch{}
  const page=selection.subject?records[selection.subject.id+':'+(selection.topic?.id||'all')]?.page:null;
  bank.hidden=false;
  doc.querySelector('.practice-layout-description')?.remove();
  doc.getElementById('practice-title').removeAttribute('style');
  if(!page)return;
  const all=[...bank.querySelectorAll('[data-post-id]')].filter(c=>!c.hidden);
  const groups=catalog.topics.filter(t=>t.subjectId===selection.subject.id&&(!selection.topic||t.id===selection.topic.id)).map(t=>({...t,heading:!selection.topic,cards:all.filter(c=>c.dataset.topic===t.id)}));
  const holder=doc.createElement('div');holder.id='practice-custom-layout';
  try{holder.append(renderBlocks(doc,page,groups));}
  catch(error){console.warn('No se pudo mostrar el diseño del tema; se mantienen las prácticas.',error);return;}
  bank.before(holder);bank.hidden=true;
  const title=doc.getElementById('practice-title');title.removeAttribute('style');title.textContent=page.title;
  applyElementDesign(title,page.designs?.['header:title']);
  if(page.description){const p=doc.createElement('p');p.className='practice-layout-description';p.textContent=page.description;doc.querySelector('.practice-toolbar').after(p);applyElementDesign(p,page.designs?.['header:description']);}
  if(page.width==='narrow')holder.style.maxWidth='740px';
}

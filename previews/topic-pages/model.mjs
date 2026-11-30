export const pageKey = (subject, topic) => `${subject}:${topic}`;
export const newId = () => crypto.randomUUID();
export function topicFile(input,{allowLocal=false}={}){
  const properties=window.blogProperties;
  const file=properties.normalize({attachments:[input]}).attachments?.[0];
  if(file)return file;
  if(!allowLocal||typeof input?.url!=='string'||!/^data:(?:application\/(?:pdf|json|zip|vnd\.oasis\.opendocument\.(?:text|spreadsheet|presentation)|vnd\.openxmlformats-officedocument\.(?:wordprocessingml\.document|spreadsheetml\.sheet|presentationml\.presentation))|text\/(?:plain|csv|markdown));base64,[a-z0-9+/]*={0,2}$/i.test(input.url))return null;
  const local=properties.normalize({attachments:[{...input,url:'/_blog-media/file/blog-files/local-draft'}]}).attachments?.[0];
  if(!local||!properties.fileAccept.split(',').some(extension=>local.name.toLowerCase().endsWith(extension)))return null;
  const encoded=input.url.slice(input.url.indexOf(',')+1);
  if(encoded.length%4||encoded.length/4*3-(encoded.endsWith('==')?2:encoded.endsWith('=')?1:0)!==local.size)return null;
  return {...local,url:input.url};
}
export function cardPlacement(block,id,index){
  const at=index%3,batch=Math.floor(index/3),layout=block.layout||'uniform';
  let base={col:0,row:0,span:12/(block.columns||3),rows:1,variant:'standard'};
  if(['feature-left','feature-right'].includes(layout))base=at===0?{col:layout==='feature-right'?6:1,row:batch*2+1,span:7,rows:2,variant:'poster'}:{col:layout==='feature-right'?1:8,row:batch*2+at,span:5,rows:1,variant:'horizontal'};
  if(layout==='mosaic')base={col:0,row:0,span:[8,4,4,8][index%4],rows:index%4===0?2:1,variant:index%4===0?'poster':'minimal'};
  if(layout==='custom')base={col:0,row:0,span:4,rows:1,variant:'minimal'};
  const value={...base,...block.cards?.[id]};
  value.span=Math.max(1,Math.min(12,Math.round(Number(value.span)||4)));
  value.rows=Math.max(1,Math.min(6,Math.round(Number(value.rows)||1)));
  if(!['standard','poster','horizontal','minimal','compact'].includes(value.variant))value.variant=base.variant;
  return value;
}
export function groupedPractices(posts, topics, subject, topic) {
  return topics.filter(t => t.subjectId === subject && (topic === 'all' || t.id === topic))
    .map(t => ({ ...t, posts: posts.filter(p => p.topicId === t.id) }));
}
export function safeImage(value) {
  if (/^data:image\/(png|jpeg|webp|gif);base64,/i.test(value)) return value;
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
}
export function defaultPage(topic, overview) {
  const block = (type, extra) => ({ id: newId(), type, width: 'full', size: 17, space: 24, ...extra });
  return {
    title: overview ? topic.name : `Tema ${topic.number} · ${topic.name}`,
    description: '',
    icon: '', width: 'wide',
    blocks: [
      block('practices', { title: '', columns: 3, view: 'cards', layout:topic.id==='par-t3'?'feature-left':'uniform', covers: true, descriptions: true, metadata: true }),
    ],
  };
}

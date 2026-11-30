const { spawnSync } = require('node:child_process');
function git(...args) {
  const r=spawnSync('git',args,{encoding:'utf8'});
  if(r.error||r.status!==0)throw new Error(r.stderr?.trim()||r.error?.message||'No se pudo ejecutar Git.');
  return r.stdout.trim();
}
try {
  const upstream=git('rev-parse','--abbrev-ref','--symbolic-full-name','@{upstream}');
  const remote=git('config','--get','branch.'+git('branch','--show-current')+'.remote');
  if(!remote||remote==='.')throw new Error('Configura una rama remota de seguimiento antes de continuar.');
  git('fetch','--prune',remote);
  const [ahead,behind]=git('rev-list','--left-right','--count','HEAD...@{upstream}').split(/\s+/).map(Number);
  if(behind){
    console.error(`Faltan ${behind} commits de ${upstream}${ahead?`; además tienes ${ahead} commits locales`:''}.`);
    console.error('Conserva tu trabajo. Si el árbol está limpio y no hay divergencia, usa git pull --ff-only.');process.exitCode=1;
  }else console.log(`Sin cambios remotos pendientes en ${upstream}.${ahead?` Hay ${ahead} commits locales por subir.`:''}`);
}catch(error){console.error('No se ha podido verificar la versión remota: '+error.message);process.exitCode=1;}

const {spawnSync}=require('node:child_process');
for(const args of [
 ['config','--local','core.hooksPath','.githooks'],
 ['config','--local','pull.ff','only'],
 ['config','--local','fetch.prune','true'],
 ['config','--local','push.default','simple'],
]){
 const r=spawnSync('git',args,{stdio:'inherit'});if(r.error||r.status!==0){console.error('No se pudo configurar Git.');process.exit(1);}
}
console.log('Git preparado: comprobación remota antes de commit y push, y pull sin sobrescribir el historial.');

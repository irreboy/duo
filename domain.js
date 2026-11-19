/* Dominio de Dúo: lógica pura compartida entre servidor (require) y cliente (<script>). Montos = enteros CLP. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.DuoDomain=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const CATS=['Hogar','Súper','Salidas','Transporte','Salud','Ocio','Otros'];
const PRES0={Hogar:450000,'Súper':300000,Salidas:120000,Transporte:90000,Salud:60000,Ocio:80000,Otros:50000};
const MAX=1e10, SEEN_MAX=2000;
class DomainError extends Error{constructor(m){super(m);this.name='DomainError'}}
const fail=m=>{throw new DomainError(m)};
const int=(v,min,max,n)=>{if(!Number.isSafeInteger(v)||v<min||v>max)fail(`${n} inválido`);return v};
const str=(v,max,n,req=true)=>{if(v==null){if(req)fail(`${n} requerido`);return ''}if(typeof v!=='string'||v.length>max)fail(`${n} inválido`);v=v.trim();if(!v&&req)fail(`${n} requerido`);return v};
const id=(v,n='id')=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{4,40}$/.test(v))fail(`${n} inválido`);return v};
const date=(v,n='fecha')=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||isNaN(Date.parse(v+'T12:00:00Z')))fail(`${n} inválida`);return v};
const person=(v,n='p')=>{if(v!==0&&v!==1)fail(`${n} inválido`);return v};
const bool=(v,n)=>{if(typeof v!=='boolean')fail(`${n} inválido`);return v};
const oneOf=(v,values,n)=>values.includes(v)?v:fail(`${n} inválido`);

function ingresoMensual(i){return Math.round(i.monto*({mensual:1,quincenal:2,semanal:4.33}[i.frecuencia]||0))}
function ingresoMensualPersona(personas,ingresos,p){
  const activos=(ingresos||[]).filter(i=>i.p===p&&i.activo);
  return activos.length?activos.reduce((t,i)=>t+ingresoMensual(i),0):(+personas[p].i||0);
}

function emptyState(personas){
  return normalizeState({personas:personas||[{n:'Persona A',i:0},{n:'Persona B',i:0}],pres:{...PRES0},gastos:[],metas:[],favs:[],ingresos:[],recurrentes:[],escenarios:[],categorias:[],seen:[]});
}
const MODS={};
function normalizeState(s){
  s.favs=s.favs||[];s.ingresos=s.ingresos||[];s.recurrentes=s.recurrentes||[];s.escenarios=s.escenarios||[];s.categorias=s.categorias||[];s.seen=s.seen||[];s.modulos=s.modulos||{};
  for(const m of Object.values(MODS)){if(s[m.slice]===undefined)s[m.slice]=m.init();if(!Array.isArray(s.modulos[m.id]))s.modulos[m.id]=[m.defaultOn,m.defaultOn]}
  return s;
}
function pesos(personas,div,ingresos){
  if(div==='prop'){
    const vals=[0,1].map(p=>ingresoMensualPersona(personas,ingresos,p));
    const t=vals[0]+vals[1];if(t>0)return[vals[0]/t,vals[1]/t]
  }
  return[.5,.5];
}
/* >0: B le debe a A. Float interno; se redondea solo al mostrar. */
function balance(s){
  let a=0;
  for(const g of s.gastos){
    if(g.t==='pago'){a+=g.p===0?g.monto:-g.monto;continue}
    a+=(g.p===0?g.monto:0)-g.monto*pesos(s.personas,g.div,s.ingresos)[0];
  }
  return Math.round(a);
}
function pagado(s){const r=[0,0];for(const g of s.gastos)if(g.t==='g')r[g.p]+=g.monto;return r}
function resumenMes(s,mes){
  const gs=s.gastos.filter(g=>g.t==='g'&&g.f.startsWith(mes));
  const cats=[...new Set([...Object.keys(s.pres),...gs.map(g=>g.cat)])];
  return {mes,total:gs.reduce((t,g)=>t+g.monto,0),presupuesto:Object.values(s.pres).reduce((t,v)=>t+v,0),
    porCategoria:cats.map(c=>({cat:c,total:gs.filter(g=>g.cat===c).reduce((t,g)=>t+g.monto,0),presupuesto:s.pres[c]||0,n:gs.filter(g=>g.cat===c).length}))};
}

/* ---------- Cierre de mes y tendencia (puro) ---------- */
function mesAnterior(m){const[y,mo]=m.split('-').map(Number);return new Date(Date.UTC(y,mo-2,1)).toISOString().slice(0,7)}
function pagoPorMes(s,mes){const r=[0,0];for(const g of s.gastos)if(g.t==='g'&&g.f.startsWith(mes))r[g.p]+=g.monto;return r}
function tendencia(s,hasta,n){
  const out=[];let m=hasta;for(let i=0;i<(n||6);i++){const r=resumenMes(s,m);out.unshift({mes:m,total:r.total,presupuesto:r.presupuesto,pagoPor:pagoPorMes(s,m)});m=mesAnterior(m)}
  return out;
}
function cierreMes(s,mes){
  const r=resumenMes(s,mes),prev=resumenMes(s,mesAnterior(mes));
  const gs=s.gastos.filter(g=>g.t==='g'&&g.f.startsWith(mes)),cats=r.porCategoria.filter(c=>c.total>0).sort((a,b)=>b.total-a.total);
  const may=gs.slice().sort((a,b)=>b.monto-a.monto)[0]||null;
  const bal=balance({...s,gastos:s.gastos.filter(g=>g.f.startsWith(mes))});
  return {mes,total:r.total,presupuesto:r.presupuesto,usoPct:r.presupuesto?Math.round(r.total/r.presupuesto*100):0,prevTotal:prev.total,
    deltaPct:prev.total?Math.round((r.total-prev.total)/prev.total*100):null,n:gs.length,pagoPor:pagoPorMes(s,mes),balanceMes:bal,
    top:cats.slice(0,3),pasadas:r.porCategoria.filter(c=>c.presupuesto>0&&c.total>c.presupuesto).map(c=>({cat:c.cat,exceso:c.total-c.presupuesto})).sort((a,b)=>b.exceso-a.exceso),
    mayor:may?{desc:may.desc,monto:may.monto,cat:may.cat,p:may.p,icon:may.icon||null}:null};
}
function derived(s,mes){return {balance:balance(s),pagado:pagado(s),mes:resumenMes(s,mes)}}


/* ---------- Simulador: escenarios = diferencias sobre la base real, nunca la modifican ---------- */
const sint=(v,n)=>{if(!Number.isSafeInteger(v)||Math.abs(v)>MAX)fail(`${n} inválido`);return v};
const optMes=(v,n)=>v==null?null:int(v,0,60,n);
const arr=(v,max,n)=>{if(v==null)return[];if(!Array.isArray(v)||v.length>max)fail(`${n} inválido`);return v};
const who=(v,extra)=>{if(v===0||v===1||(v===2&&extra))return v;fail('persona inválida')};
function normEscenario(p){
  const extra=p.extra==null?null:{n:str(p.extra.n,20,'nombre extra'),ingreso:int(p.extra.ingreso==null?0:p.extra.ingreso,0,MAX,'ingreso extra')};
  return {id:id(p.id),p:person(p.p),nombre:str(p.nombre,40,'nombre'),vis:oneOf(p.vis,['personal','compartido'],'vis'),
    plantilla:p.plantilla==null?null:str(p.plantilla,20,'plantilla'),reparto:oneOf(p.reparto||'prop',['prop','igual'],'reparto'),extra,
    ingresos:arr(p.ingresos,12,'ingresos').map(x=>({nombre:str(x.nombre,40,'nombre'),monto:sint(x.monto,'monto'),p:who(x.p,extra),desde:optMes(x.desde,'desde'),hasta:optMes(x.hasta,'hasta')})),
    gastos:arr(p.gastos,24,'gastos').map(x=>({nombre:str(x.nombre,40,'nombre'),monto:int(x.monto,0,MAX,'monto'),cat:str(x.cat||'Otros',30,'cat'),quien:x.quien==='compartido'?'compartido':who(x.quien,extra),desde:optMes(x.desde,'desde'),hasta:optMes(x.hasta,'hasta')})),
    quitar:arr(p.quitar,30,'quitar').map(x=>id(x,'quitar'))};
}
/* Base mensual visible para `me` (índice) o null en modo local. El otro miembro entra solo por su impacto agregado (privacidad). */
function baseDesdeEstado(s,me){
  normalizeState(s);const pi=s.privadoImpacto;
  const ing=[0,1].map(p=>(me!=null&&p!==me&&pi)?pi.ingresosMensuales:ingresoMensualPersona(s.personas,s.ingresos,p));
  const act=s.recurrentes.filter(r=>r.activo);
  const comp=act.filter(r=>r.vis==='compartido').map(r=>({id:r.id,nombre:r.nombre,monto:r.monto}));
  const pers=[0,1].map(p=>(me!=null&&p!==me&&pi)?pi.gastosMensuales:act.filter(r=>r.vis==='personal'&&r.p===p).reduce((t,r)=>t+r.monto,0));
  const persItems=act.filter(r=>r.vis==='personal'&&(me==null||r.p===me)).map(r=>({id:r.id,nombre:r.nombre,monto:r.monto,p:r.p}));
  return {nombres:s.personas.map(x=>x.n),ing,pers,comp,persItems,metas:s.metas.map(m=>({nombre:m.nombre,faltan:Math.max(0,m.objetivo-m.ahorrado)}))};
}
const activo=(x,m)=>(x.desde==null||m>=x.desde)&&(x.hasta==null||m<x.hasta);
function repartir(ings,reparto){const t=ings.reduce((a,b)=>a+b,0);return reparto==='prop'&&t>0?ings.map(v=>v/t):ings.map(()=>1/ings.length)}
/* Foto de un mes m. esc=null -> base. */
function fotoMes(b,esc,m,reparto){
  const n=esc&&esc.extra?3:2,ing=b.ing.slice(0,2),pers=b.pers.slice(0,2);let pool=b.comp.reduce((t,c)=>t+c.monto,0);
  if(n===3){ing.push(esc.extra.ingreso);pers.push(0)}
  if(esc){
    const q=new Set(esc.quitar);pool-=b.comp.filter(c=>q.has(c.id)).reduce((t,c)=>t+c.monto,0);
    b.persItems.filter(r=>q.has(r.id)).forEach(r=>{pers[r.p]-=r.monto});
    esc.ingresos.filter(x=>activo(x,m)).forEach(x=>{ing[x.p]+=x.monto});
    esc.gastos.filter(x=>activo(x,m)).forEach(x=>{if(x.quien==='compartido')pool+=x.monto;else pers[x.quien]+=x.monto});
  }
  for(let i=0;i<n;i++)ing[i]=Math.max(0,ing[i]);
  const sh=repartir(ing,reparto),parte=sh.map(v=>pool*v),margen=ing.map((v,i)=>v-pers[i]-parte[i]);
  const R=Math.round;
  return {ing:ing.map(R),pers:pers.map(R),pool:R(pool),parte:parte.map(R),share:sh,margenP:margen.map(R),
    ingTotal:R(ing.reduce((a,c)=>a+c,0)),compromisos:R(pool+pers.reduce((a,c)=>a+c,0)),margen:R(margen.reduce((a,c)=>a+c,0))};
}
function mesesPara(faltan,margen){return faltan<=0?0:margen<=0?null:Math.ceil(faltan/margen)}
function simular(b,esc,horizonte){
  const H=horizonte||12,reparto=esc.reparto||'prop';
  const lim=Math.max(0,...esc.ingresos.concat(esc.gastos).map(x=>x.desde==null?0:x.desde));
  const regimen=Math.min(lim,H-1);
  const serie=Array.from({length:H},(_,m)=>({m,base:fotoMes(b,null,m,reparto).margen,esc:fotoMes(b,esc,m,reparto).margen}));
  let ab=0,ae=0;serie.forEach(x=>{ab+=x.base;ae+=x.esc;x.acumBase=ab;x.acumEsc=ae});
  const base=fotoMes(b,null,regimen,reparto),sim=fotoMes(b,esc,regimen,reparto);
  const nombres=b.nombres.concat(esc.extra?[esc.extra.n]:[]);
  return {regimen,nombres,base,esc:sim,delta:{margen:sim.margen-base.margen,ingreso:sim.ingTotal-base.ingTotal,compromisos:sim.compromisos-base.compromisos},serie,
    metas:b.metas.map(g=>({nombre:g.nombre,faltan:g.faltan,mesesBase:mesesPara(g.faltan,base.margen),mesesEsc:mesesPara(g.faltan,sim.margen)})),
    avisos:[...(sim.margen<0?['Con este escenario los compromisos superan los ingresos.']:[]),...(sim.margenP.some(v=>v<0)&&sim.margen>=0?['Alguien queda en negativo aunque el total alcance.']:[])]};
}

const H={
  'modulo.set'(s,p){const m=MODS[id(p.id)];if(!m)fail('módulo inexistente');const q=person(p.p);s.modulos[m.id][q]=bool(p.activo,'activo')},
  'ingreso.set'(s,p){
    const x={id:id(p.id),nombre:str(p.nombre,60,'nombre'),monto:int(p.monto,1,MAX,'monto'),frecuencia:oneOf(p.frecuencia,['mensual','quincenal','semanal'],'frecuencia'),p:person(p.p),vis:oneOf(p.vis,['compartido','personal'],'vis'),activo:bool(p.activo,'activo')};
    const n=s.ingresos.findIndex(i=>i.id===x.id&&i.p===x.p);if(n<0)s.ingresos.push(x);else s.ingresos[n]=x;
  },
  'ingreso.del'(s,p){id(p.id);if(p.p==null)s.ingresos=s.ingresos.filter(i=>i.id!==p.id);else{const owner=person(p.p);s.ingresos=s.ingresos.filter(i=>i.id!==p.id||i.p!==owner)}},
  'recurrente.set'(s,p){
    const x={id:id(p.id),nombre:str(p.nombre,60,'nombre'),monto:int(p.monto,1,MAX,'monto'),cat:str(p.cat,30,'cat'),p:person(p.p),vis:oneOf(p.vis,['compartido','personal'],'vis'),medio:oneOf(p.medio,['directo','tarjeta'],'medio'),dia:int(p.dia,1,31,'día'),activo:bool(p.activo,'activo')};
    const n=s.recurrentes.findIndex(r=>r.id===x.id&&r.p===x.p);if(n<0)s.recurrentes.push(x);else s.recurrentes[n]=x;
  },
  'recurrente.del'(s,p){id(p.id);if(p.p==null)s.recurrentes=s.recurrentes.filter(r=>r.id!==p.id);else{const owner=person(p.p);s.recurrentes=s.recurrentes.filter(r=>r.id!==p.id||r.p!==owner)}},
  'escenario.set'(s,p){
    const e=normEscenario(p);const n=s.escenarios.findIndex(x=>x.id===e.id&&x.p===e.p);
    if(n<0){if(s.escenarios.filter(x=>x.p===e.p).length>=20)fail('demasiados escenarios');s.escenarios.push(e)}else s.escenarios[n]=e;
  },
  'escenario.del'(s,p){id(p.id);if(p.p==null)s.escenarios=s.escenarios.filter(x=>x.id!==p.id);else{const o=person(p.p);s.escenarios=s.escenarios.filter(x=>x.id!==p.id||x.p!==o)}},
  'gasto.add'(s,p){
    const g={id:id(p.id),t:'g',desc:str(p.desc,60,'desc'),monto:int(p.monto,1,MAX,'monto'),cat:str(p.cat,30,'cat'),p:person(p.p),
      div:(p.div==='prop'||p.div==='igual')?p.div:fail('div inválido'),f:date(p.f)};
    if(p.icon!=null)g.icon=str(p.icon,30,'icon');
    if(s.gastos.some(x=>x.id===g.id))return 'duplicate';
    s.gastos.push(g);
  },
  'gasto.edit'(s,p){
    const i=s.gastos.findIndex(x=>x.id===id(p.id));if(i<0||s.gastos[i].t!=='g')fail('gasto inexistente');
    const g={id:p.id,t:'g',desc:str(p.desc,60,'desc'),monto:int(p.monto,1,MAX,'monto'),cat:str(p.cat,30,'cat'),p:person(p.p),
      div:(p.div==='prop'||p.div==='igual')?p.div:fail('div inválido'),f:date(p.f)};
    if(p.icon!=null)g.icon=str(p.icon,30,'icon');s.gastos[i]=g;
  },
  'cat.add'(s,p){
    const n=str(p.n,24,'nombre'),c={id:id(p.id),n,ic:p.ic==null?'receipt':str(p.ic,30,'ícono')};
    if(s.categorias.some(x=>x.id===c.id))return 'duplicate';
    if([...CATS,...s.categorias.map(x=>x.n)].some(x=>x.toLowerCase()===n.toLowerCase()))fail('esa categoría ya existe');
    if(s.categorias.length>=20)fail('demasiadas categorías');s.categorias.push(c);
  },
  'cat.del'(s,p){id(p.id);s.categorias=s.categorias.filter(c=>c.id!==p.id)},
  'gasto.del'(s,p){id(p.id);s.gastos=s.gastos.filter(g=>g.id!==p.id)},
  'pago.add'(s,p){
    const g={id:id(p.id),t:'pago',desc:'Pago entre nosotros',monto:int(p.monto,1,MAX,'monto'),p:person(p.p),f:date(p.f)};
    if(s.gastos.some(x=>x.id===g.id))return 'duplicate';
    s.gastos.push(g);
  },
  'meta.add'(s,p){
    const m={id:id(p.id),nombre:str(p.nombre,40,'nombre'),objetivo:int(p.objetivo,1,MAX,'objetivo'),ahorrado:p.ahorrado==null?0:int(p.ahorrado,0,MAX,'ahorrado')};
    if(s.metas.some(x=>x.id===m.id))return 'duplicate';
    s.metas.push(m);
  },
  'meta.aporte'(s,p){
    id(p.id);const m=s.metas.find(x=>x.id===p.id);if(!m)fail('meta inexistente');
    m.ahorrado+=int(p.monto,1,MAX,'monto');
  },
  'meta.del'(s,p){id(p.id);s.metas=s.metas.filter(m=>m.id!==p.id)},
  'ajustes.set'(s,p){
    if(!Array.isArray(p.personas)||p.personas.length!==2)fail('personas inválidas');
    const ps=p.personas.map(x=>({n:str(x.n,20,'nombre'),i:int(x.i==null?0:x.i,0,MAX,'ingreso')}));
    let pres=s.pres;
    if(p.pres!=null){if(typeof p.pres!=='object'||Array.isArray(p.pres))fail('pres inválido');pres={};
      for(const[k,v]of Object.entries(p.pres)){str(k,30,'categoría');pres[k]=int(v,0,MAX,'presupuesto')}}
    s.personas=ps;s.pres=pres;
  },
  'fav.add'(s,p){
    const f={id:id(p.id),n:str(p.n,40,'nombre'),cat:str(p.cat,30,'cat')};
    if(p.monto!=null)f.monto=int(p.monto,1,MAX,'monto');if(p.icon!=null)f.icon=str(p.icon,30,'icon');
    if(s.favs.some(x=>x.id===f.id))return 'duplicate';
    if(s.favs.length>=40)fail('demasiados frecuentes');
    s.favs.push(f);
  },
  'fav.del'(s,p){id(p.id);s.favs=s.favs.filter(f=>f.id!==p.id)}
};

function registrarModulo(m){
  if(!m||!/^[a-z][a-z0-9]{1,11}$/.test(m.id)||!/^[a-z][A-Za-z0-9]{1,30}$/.test(m.slice)||typeof m.init!=='function'||!m.ops)throw new Error('módulo inválido');
  if(MODS[m.id]||m.slice in emptyState()||Object.values(MODS).some(x=>x.slice===m.slice))throw new Error('módulo duplicado');
  const reg={...m,defaultOn:m.defaultOn===true};MODS[m.id]=reg;
  for(const[k,fn]of Object.entries(m.ops)){const type=m.id+'.'+k;if(H[type]||typeof fn!=='function'){delete MODS[m.id];throw new Error('operación duplicada')}H[type]=fn}
  return reg;
}

/* Aplica ops en orden sobre `s` (muta). Cada op valida antes de mutar. Idempotente por op.id. */
function applyOps(s,ops,authorize){
  normalizeState(s);
  const seen=new Set(s.seen),results=[];
  for(const op of ops){
    const oid=op&&op.id;
    try{
      id(oid,'op.id');if(!H[op.type])fail('tipo desconocido');
      if(seen.has(oid)){results.push({id:oid,status:'duplicate'});continue}
      if(!op.payload||typeof op.payload!=='object')fail('payload requerido');
      const permission=authorize?authorize(s,op):true;if(permission===false)fail('no autorizado');
      const r=permission==='noop'?undefined:H[op.type](s,op.payload);
      seen.add(oid);s.seen.push(oid);if(s.seen.length>SEEN_MAX)s.seen.splice(0,s.seen.length-SEEN_MAX);
      results.push({id:oid,status:r||'applied'});
    }catch(e){
      if(!(e instanceof DomainError))throw e;
      results.push({id:typeof oid==='string'?oid:null,status:'error',error:e.message});
    }
  }
  return results;
}
return {registrarModulo,v:{int,str,id,oneOf,person,date,bool,fail,MAX},CATS,PRES0,DomainError,emptyState,normalizeState,baseDesdeEstado,simular,mesAnterior,tendencia,cierreMes,ingresoMensual,ingresoMensualPersona,pesos,balance,pagado,resumenMes,derived,applyOps};
});

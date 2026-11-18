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
  return {personas:personas||[{n:'Persona A',i:0},{n:'Persona B',i:0}],pres:{...PRES0},gastos:[],metas:[],favs:[],ingresos:[],recurrentes:[],seen:[]};
}
function normalizeState(s){s.favs=s.favs||[];s.ingresos=s.ingresos||[];s.recurrentes=s.recurrentes||[];s.seen=s.seen||[];return s}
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
    if(g.div==='solo')continue;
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
function derived(s,mes){return {balance:balance(s),pagado:pagado(s),mes:resumenMes(s,mes)}}

const H={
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
  'gasto.add'(s,p){
    const g={id:id(p.id),t:'g',desc:str(p.desc,60,'desc'),monto:int(p.monto,1,MAX,'monto'),cat:str(p.cat,30,'cat'),p:person(p.p),
      div:(p.div==='prop'||p.div==='igual'||p.div==='solo')?p.div:fail('div inválido'),f:date(p.f)};
    if(p.icon!=null)g.icon=str(p.icon,30,'icon');
    if(s.gastos.some(x=>x.id===g.id))return 'duplicate';
    s.gastos.push(g);
  },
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
return {CATS,PRES0,DomainError,emptyState,normalizeState,ingresoMensual,ingresoMensualPersona,pesos,balance,pagado,resumenMes,derived,applyOps};
});

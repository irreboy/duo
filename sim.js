'use strict';
/* Simulador de escenarios. Usa los globales de app.js (S, link, D, dispatch, esc, clp, num, uid, countTo, toast, go). Nunca toca la base: solo guarda deltas. */
const SIM_PLANTILLAS=[
 {id:'hijo',n:'Tenemos un hijo',d:'Gastos de bebé, sala cuna y ingreso reducido por postnatal.',ic:'baby',mk:(b,me)=>({plantilla:'hijo',reparto:'prop',
   gastos:[['Pañales, fórmula y leche',90000,0],['Controles, vacunas y pediatra',40000,0],['Ropa y artículos',40000,0],['Sala cuna o cuidadora',280000,6]].map(([nombre,monto,desde])=>({nombre,monto,cat:'Otros',quien:'compartido',desde,hasta:null})),
   ingresos:[{nombre:'Ingreso reducido (postnatal)',monto:-300000,p:me==null?0:me,desde:0,hasta:6}]})},
 {id:'pareja',n:'Viene mi pareja',d:'Suma su ingreso y los gastos del hogar que se reparten.',ic:'house',mk:()=>({plantilla:'pareja',reparto:'prop',extra:{n:'Mi pareja',ingreso:650000},
   gastos:[['Supermercado extra',120000],['Cuentas del hogar',35000],['Salidas y panoramas',60000]].map(([nombre,monto])=>({nombre,monto,cat:'Otros',quien:'compartido',desde:0,hasta:null})),ingresos:[]})},
 {id:'arriendo',n:'Cambio de arriendo',d:'Reemplaza tu arriendo actual por uno nuevo.',ic:'receipt',mk:b=>{
   const a=b.comp.concat(b.persItems).find(c=>/arriendo|dividendo|hipoteca/i.test(c.nombre));
   return {plantilla:'arriendo',reparto:'prop',quitar:a?[a.id]:[],gastos:[{nombre:'Nuevo arriendo',monto:a?Math.round(a.monto*1.2/1000)*1000:500000,cat:'Hogar',quien:'compartido',desde:0,hasta:null}],ingresos:[]}}},
 {id:'blanco',n:'En blanco',d:'Parte de cero y agrega lo que quieras probar.',ic:'sparkles',mk:()=>({plantilla:null,reparto:'prop',gastos:[],ingresos:[]})}
];
let dr=null,drNuevo=false,drOpen=null;
const simMe=()=>link?link.p:null,simOwner=()=>link?link.p:0;
const simBase=()=>D.baseDesdeEstado(S,simMe());
const snum=v=>{const t=String(v).trim(),neg=t.startsWith('-');const n=+t.replace(/\D/g,'')||0;return neg?-n:n};
const fS=n=>(n<0?'−':'')+clp(Math.abs(n));
const fD=n=>(n>0?'+':n<0?'−':'')+clp(Math.abs(n));
const simVis=()=>S.escenarios.slice().sort((a,b)=>a.nombre.localeCompare(b.nombre));
function personaOpts(sel,conCompartido,extra){
  const n=simBase().nombres.concat(extra?[extra.n]:[]);
  return (conCompartido?[`<option value="compartido"${sel==='compartido'?' selected':''}>Compartido</option>`]:[]).concat(n.map((x,i)=>`<option value="${i}"${sel===i?' selected':''}>${esc(x)}</option>`)).join('');
}
function renderSim(){
  const root=$('#simBody');if(!root)return;
  if(drNuevo){root.innerHTML=`<div class="sim-top"><button class="ghost" data-sim="back">← Volver</button></div><div class="kicker"><span>01</span> Elige un punto de partida</div><div class="sim-tpl">${SIM_PLANTILLAS.map(t=>`<button class="card tpl" data-sim="tpl" data-id="${t.id}">${lu(t.ic,44)}<strong>${t.n}</strong><span>${t.d}</span></button>`).join('')}</div><p class="nota">Los montos de las plantillas son estimaciones para partir. Ajústalos a tu realidad.</p>`;return}
  if(dr){editor(root);return}
  const b=simBase(),lista=simVis();
  root.innerHTML=`<div class="plan-head"><div><span class="tag">Qué pasaría si…</span><h2>Escenarios</h2></div><button class="btn compact" data-sim="nuevo">+ Nuevo</button></div>
  <p class="privacy">Un escenario solo guarda diferencias. Tu presupuesto real no cambia nunca.</p>
  ${lista.length?lista.map(e=>{const r=D.simular(b,e,12),mine=!link||e.p===link.p;
    return `<button class="card sim-card" data-sim="open" data-id="${esc(e.id)}" data-p="${e.p}"><div><strong>${esc(e.nombre)}</strong><span class="tag">${e.vis==='personal'?'Privado':'Compartido'}${mine?'':' · de '+esc(b.nombres[e.p])}</span></div><div class="sim-d ${r.delta.margen<0?'neg':'pos'}">${fD(r.delta.margen)}<small>/mes</small></div></button>`}).join(''):'<p class="vacio">Aún no tienes escenarios. Crea el primero: ¿y si viene tu pareja? ¿y si tienen un hijo?</p>'}`;
}
function editor(root){
  const b=simBase(),mine=!link||drOpen==null||drOpen===link.p,ro=!mine;
  const row=(k,x,i)=>`<div class="srow" data-k="${k}" data-i="${i}"><input class="sn" data-f="nombre" value="${esc(x.nombre)}" maxlength="40" placeholder="Nombre" ${ro?'disabled':''}><input class="sm" data-f="monto" inputmode="numeric" value="${x.monto?x.monto.toLocaleString('es-CL'):''}" placeholder="$ al mes" ${ro?'disabled':''}>
    <select data-f="${k==='ing'?'p':'quien'}" ${ro?'disabled':''}>${personaOpts(k==='ing'?x.p:x.quien,k==='gas',dr.extra)}</select>
    <label class="sd">desde mes<input data-f="desde" inputmode="numeric" value="${x.desde==null?'':x.desde}" placeholder="0" ${ro?'disabled':''}></label><label class="sd">hasta<input data-f="hasta" inputmode="numeric" value="${x.hasta==null?'':x.hasta}" placeholder="∞" ${ro?'disabled':''}></label>${ro?'':'<button class="x" data-sim="rm" type="button" aria-label="Quitar">×</button>'}</div>`;
  const quitables=b.comp.concat(b.persItems);
  root.innerHTML=`<div class="sim-top"><button class="ghost" data-sim="back">← Escenarios</button>${ro?'<button class="ghost" data-sim="dup">Duplicar como mío</button>':''}</div>
  <input class="sim-name" id="simNombre" value="${esc(dr.nombre)}" maxlength="40" placeholder="Nombre del escenario" ${ro?'disabled':''}>
  <div class="card sim-res" id="simRes"></div>
  <div class="plan-head"><div><span class="tag">Se suma a tu base</span><h2>Ingresos</h2></div>${ro?'':'<button class="btn compact" data-sim="addIng">+ Agregar</button>'}</div>
  <div class="sim-rows">${dr.ingresos.length?dr.ingresos.map((x,i)=>row('ing',x,i)).join(''):'<p class="nota">Sin ingresos adicionales. Usa un monto negativo para una baja de sueldo.</p>'}</div>
  <div class="plan-head"><div><span class="tag">Se suma a tu base</span><h2>Gastos</h2></div>${ro?'':'<button class="btn compact" data-sim="addGas">+ Agregar</button>'}</div>
  <div class="sim-rows">${dr.gastos.length?dr.gastos.map((x,i)=>row('gas',x,i)).join(''):'<p class="nota">Sin gastos adicionales.</p>'}</div>
  <div class="plan-head"><div><span class="tag">Persona nueva en el hogar</span><h2>${dr.extra?esc(dr.extra.n):'Tercera persona'}</h2></div>${ro?'':`<button class="btn compact" data-sim="extra">${dr.extra?'Quitar':'+ Agregar'}</button>`}</div>
  ${dr.extra?`<div class="srow ex"><input class="sn" data-ex="n" value="${esc(dr.extra.n)}" maxlength="20" ${ro?'disabled':''}><input class="sm" data-ex="ingreso" inputmode="numeric" value="${dr.extra.ingreso?dr.extra.ingreso.toLocaleString('es-CL'):''}" placeholder="Ingreso al mes" ${ro?'disabled':''}></div>`:''}
  ${quitables.length?`<div class="plan-head"><div><span class="tag">Dejan de existir en este escenario</span><h2>Quitar de la base</h2></div></div><div class="chips">${quitables.map(c=>`<button type="button" class="chip${dr.quitar.includes(c.id)?' on':''}" data-sim="q" data-id="${esc(c.id)}" ${ro?'disabled':''}>${esc(c.nombre)} · ${clp(c.monto)}</button>`).join('')}</div>`:''}
  <div class="plan-head"><div><span class="tag">Opciones</span><h2>Reparto y privacidad</h2></div></div>
  <div class="seg" id="simRep"><button type="button" data-sim="rep" data-v="prop" class="${dr.reparto==='prop'?'on':''}" ${ro?'disabled':''}>Proporcional</button><button type="button" data-sim="rep" data-v="igual" class="${dr.reparto==='igual'?'on':''}" ${ro?'disabled':''}>50/50</button></div>
  <div class="seg" style="margin-top:8px"><button type="button" data-sim="vis" data-v="personal" class="${dr.vis==='personal'?'on':''}" ${ro?'disabled':''}>Privado</button><button type="button" data-sim="vis" data-v="compartido" class="${dr.vis==='compartido'?'on':''}" ${ro?'disabled':''}>Compartido</button></div>
  ${ro?'':`<div class="acts"><button class="btn danger" data-sim="del" type="button">Borrar</button><button class="btn pri" data-sim="save" type="button">Guardar escenario</button></div>`}`;
  simResultado(true);
}
function simResultado(anim){
  const r=$('#simRes');if(!r||!dr)return;
  const b=simBase(),R=D.simular(b,drPayloadSafe(),12),mm=R.serie.map(x=>x.acumBase).concat(R.serie.map(x=>x.acumEsc)),lo=Math.min(0,...mm),hi=Math.max(1,...mm),W=320,Hh=96;
  const X=i=>6+i*(W-12)/11,Y=v=>Hh-6-(v-lo)/(hi-lo||1)*(Hh-14);
  const pl=k=>R.serie.map((x,i)=>X(i).toFixed(1)+','+Y(x[k]).toFixed(1)).join(' ');
  const neg=R.delta.margen<0,a12=R.serie[11].acumEsc-R.serie[11].acumBase;
  r.className='card sim-res'+(R.esc.margen<0?' neg':'');
  r.innerHTML=`<div class="tag">Margen mensual${R.regimen?' (desde el mes '+R.regimen+')':''}</div>
   <div class="sim-cmp"><div><small>Hoy</small><b>${fS(R.base.margen)}</b></div><i>→</i><div><small>Escenario</small><b class="${R.esc.margen<0?'neg':''}" id="simEsc">${fS(R.esc.margen)}</b></div></div>
   <div class="sim-delta ${neg?'neg':'pos'}"><span id="simDelta">${fD(R.delta.margen)}</span> al mes</div>
   <svg class="sim-chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Dinero acumulado a 12 meses, hoy contra escenario"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" class="z"/><polyline points="${pl('acumBase')}" class="b"/><polyline points="${pl('acumEsc')}" class="e"/><text x="6" y="${Hh-0}" >mes 1</text><text x="${W-6}" y="${Hh-0}" text-anchor="end">mes 12</text></svg>
   <div class="sim-leg"><span class="lb">Hoy</span><span class="le">Escenario</span><em>Acumulado 12 meses: <b class="${a12<0?'neg':'pos'}">${fD(a12)}</b></em></div>
   <div class="sim-p">${R.nombres.map((n,i)=>`<div><span>${esc(n)}</span><b class="${R.esc.margenP[i]<0?'neg':''}">${fS(R.esc.margenP[i])}</b><small>ingresa ${clp(R.esc.ing[i])} · aporta ${clp(R.esc.parte[i]||0)} al hogar</small></div>`).join('')}</div>
   ${R.metas.length?`<div class="sim-m">${R.metas.map(m=>`<div><span>${esc(m.nombre)}</span><b>${m.mesesEsc==null?'no se alcanza':m.mesesEsc===0?'lista':m.mesesEsc+(m.mesesEsc===1?' mes':' meses')}</b><small>hoy: ${m.mesesBase==null?'no se alcanza':m.mesesBase===0?'lista':m.mesesBase+(m.mesesBase===1?' mes':' meses')}</small></div>`).join('')}</div>`:''}
   ${R.avisos.map(a=>`<p class="sim-av">${esc(a)}</p>`).join('')}`;
}
function drPayloadSafe(){const c=drFromEsc(dr);c.ingresos=c.ingresos.map(x=>({...x,monto:Math.round(+x.monto||0)}));c.gastos=c.gastos.map(x=>({...x,monto:Math.round(+x.monto||0)}));c.quitar=c.quitar||[];return c}
function drFromEsc(e){return JSON.parse(JSON.stringify(e))}
function drNew(t){const b=simBase(),me=simMe(),p=t.mk(b,me);return {id:uid('e'),p:simOwner(),nombre:t.id==='blanco'?'Mi escenario':t.n,vis:'personal',plantilla:p.plantilla||null,reparto:p.reparto||'prop',extra:p.extra||null,ingresos:p.ingresos||[],gastos:p.gastos||[],quitar:p.quitar||[]}}
function drPayload(){
  const c=drFromEsc(dr);c.nombre=(c.nombre||'').trim();
  c.ingresos=c.ingresos.map(x=>({nombre:(x.nombre||'').trim()||'Ingreso',monto:Math.round(+x.monto||0),p:x.p,desde:x.desde,hasta:x.hasta}));
  c.gastos=c.gastos.map(x=>({nombre:(x.nombre||'').trim()||'Gasto',monto:Math.round(+x.monto||0),cat:x.cat||'Otros',quien:x.quien,desde:x.desde,hasta:x.hasta}));
  if(!c.extra)delete c.extra;if(c.plantilla==null)delete c.plantilla;return c;
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-sim]');if(!t||!t.closest('#v-sim'))return;
  const a=t.dataset.sim;
  if(a==='nuevo'){drNuevo=true;renderSim();scrollTo(0,0)}
  else if(a==='tpl'){drNuevo=false;dr=drNew(SIM_PLANTILLAS.find(x=>x.id===t.dataset.id));drOpen=null;renderSim();scrollTo(0,0)}
  else if(a==='open'){const x=S.escenarios.find(s=>s.id===t.dataset.id&&s.p===+t.dataset.p);if(x){dr=drFromEsc(x);drOpen=x.p;renderSim();scrollTo(0,0)}}
  else if(a==='back'){if(drNuevo)drNuevo=false;else dr=null;renderSim()}
  else if(a==='dup'){dr.id=uid('e');dr.p=simOwner();dr.nombre+=' (copia)';dr.vis='personal';drOpen=null;renderSim()}
  else if(a==='addIng'){dr.ingresos.push({nombre:'',monto:0,p:simMe()==null?0:simMe(),desde:0,hasta:null});renderSim()}
  else if(a==='addGas'){dr.gastos.push({nombre:'',monto:0,cat:'Otros',quien:'compartido',desde:0,hasta:null});renderSim()}
  else if(a==='rm'){const r=t.closest('.srow'),k=r.dataset.k==='ing'?'ingresos':'gastos';dr[k].splice(+r.dataset.i,1);renderSim()}
  else if(a==='extra'){dr.extra=dr.extra?null:{n:'Mi pareja',ingreso:0};if(!dr.extra){dr.ingresos.forEach(x=>{if(x.p===2)x.p=0});dr.gastos.forEach(x=>{if(x.quien===2)x.quien='compartido'})}renderSim()}
  else if(a==='q'){const i=dr.quitar.indexOf(t.dataset.id);i<0?dr.quitar.push(t.dataset.id):dr.quitar.splice(i,1);t.classList.toggle('on');simResultado()}
  else if(a==='rep'||a==='vis'){dr[a==='rep'?'reparto':'vis']=t.dataset.v;t.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===t));simResultado()}
  else if(a==='save'){if(dispatch('escenario.set',drPayload())){drOpen=dr.p;toast('Escenario guardado');dr=null;renderSim()}}
  else if(a==='del'){if(!S.escenarios.some(x=>x.id===dr.id&&x.p===dr.p)){dr=null;renderSim();return}if(confirm('¿Borrar este escenario?')){const id=dr.id,p=dr.p;if(dispatch('escenario.del',{id,p})){dr=null;renderSim()}}}
});
document.addEventListener('input',e=>{
  if(!dr||!e.target.closest('#v-sim'))return;const t=e.target,row=t.closest('.srow');
  if(t.id==='simNombre'){dr.nombre=t.value;return}
  if(row&&t.dataset.ex){const k=t.dataset.ex;if(k==='n')dr.extra.n=t.value;else{const v=num(t.value);t.value=v?v.toLocaleString('es-CL'):'';dr.extra.ingreso=v}simResultado();return}
  if(row&&t.dataset.f){const x=(row.dataset.k==='ing'?dr.ingresos:dr.gastos)[+row.dataset.i],f=t.dataset.f;
    if(f==='nombre')x.nombre=t.value;
    else if(f==='monto'){const v=snum(t.value);t.value=v?(v<0?'-':'')+Math.abs(v).toLocaleString('es-CL'):(t.value.trim()==='-'?'-':'');x.monto=v}
    else if(f==='desde'||f==='hasta'){const s=t.value.replace(/\D/g,'');t.value=s;x[f]=s===''?null:Math.min(60,+s)}
    else if(f==='p'||f==='quien'){x[f]=t.value==='compartido'?'compartido':+t.value}
    simResultado()}
});
document.addEventListener('change',e=>{if(dr&&e.target.matches('#v-sim select[data-f]')){const row=e.target.closest('.srow'),x=(row.dataset.k==='ing'?dr.ingresos:dr.gastos)[+row.dataset.i],f=e.target.dataset.f;x[f]=e.target.value==='compartido'?'compartido':+e.target.value;simResultado()}});
$('#btnSim')&&($('#btnSim').onclick=()=>{dr=null;drNuevo=false;go('sim');renderSim()});
renderSim();

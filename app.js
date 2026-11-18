
'use strict';
const D=window.DuoDomain;
const KEY='duo2-v1',LK='duo2-link',OB='duo2-outbox';
const CATS=D.CATS,PRES0=D.PRES0;
const REDUCE=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const clp=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(Math.round(n));
const uid=p=>(p||'')+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const hoy=()=>iso(new Date());
const COL=['var(--a)','var(--b)'];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
function esc(s){const d=document.createElement('div');d.textContent=s==null?'':s;return d.innerHTML}
const num=v=>+String(v).replace(/\D/g,'')||0;
const fmtIn=el=>el.addEventListener('input',()=>{const n=num(el.value);el.value=n?n.toLocaleString('es-CL'):''});

/* ---------- íconos ---------- */
const CAT=Object.fromEntries(DUO_CATALOG.map(c=>[c.id,c]));
const lumOf=h=>{const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16);return(.299*r+.587*g+.114*b)/255};
function lu(name,size){
  const st=size?` style="--s:${size}px"`:'';
  return `<span class="ic"${st}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DUO_ICONS.lucide[name]||''}</svg></span>`;
}
const catIc=(cat,size)=>lu(DUO_CATICON[cat]||'receipt',size);
function ic(id,size){
  const c=CAT[id];if(!c)return '';
  const s=size?`--s:${size}px;`:'';
  if(c.k==='img')return `<span class="ic ic-i" style="${s}"><img src="brands/${c.i}.webp" alt="" loading="lazy"></span>`;
  if(c.k==='brand'){const b=DUO_ICONS.brand[c.i];if(!b)return catIc(c.cat,size);
    const fg=lumOf(b.h)>.72?'#111':'#fff';
    return `<span class="ic" style="${s}background:#${b.h};box-shadow:inset 0 0 0 1px rgba(246,238,255,.2)"><svg viewBox="0 0 24 24" fill="${fg}" aria-hidden="true"><path d="${b.p}"/></svg></span>`}
  return lu(c.i,size);
}
const gIc=(g,size)=>g.t==='pago'?lu('piggy-bank',size):(g.icon&&CAT[g.icon]?ic(g.icon,size):catIc(g.cat,size));

/* ---------- estado local ---------- */
function demo(){
  const d=n=>{const x=new Date();x.setDate(x.getDate()-n);return iso(x)};
  const g=(desc,monto,cat,p,div,n,icon)=>({id:uid('g'),t:'g',desc,monto,cat,p,div,f:d(n),icon});
  return {personas:[{n:'Ana',i:1800000},{n:'Tomás',i:1200000}],pres:{...PRES0},
    gastos:[g('Arriendo',420000,'Hogar',0,'prop',12,'arriendo'),g('Jumbo',68500,'Súper',1,'igual',9,'jumbo'),g('Cena Barrio Italia',42000,'Salidas',0,'igual',7,'comer'),
      g('Copec',35000,'Transporte',1,'igual',5,'copec'),g('Internet + luz',74000,'Hogar',1,'prop',3,'internet'),g('Ahumada',18900,'Salud',0,'igual',1,'ahumada')],
    metas:[{id:uid('m'),nombre:'Viaje al sur',objetivo:1500000,ahorrado:620000}],favs:[],
    ingresos:[{id:uid('i'),nombre:'Sueldo Ana',monto:1800000,frecuencia:'mensual',p:0,vis:'compartido',activo:true},{id:uid('i'),nombre:'Sueldo Tomás',monto:1200000,frecuencia:'mensual',p:1,vis:'compartido',activo:true}],
    recurrentes:[{id:uid('r'),nombre:'Arriendo',monto:420000,cat:'Hogar',p:0,vis:'compartido',medio:'directo',dia:5,activo:true},{id:uid('r'),nombre:'Internet',monto:32000,cat:'Hogar',p:1,vis:'compartido',medio:'tarjeta',dia:12,activo:true}],seen:[],demo:true};
}
function markDemoData(s){
  if(!s.demo)return s;
  ['gastos','metas','favs','ingresos','recurrentes'].forEach(k=>(s[k]||[]).forEach(x=>x._demo=true));
  return s;
}
let S=load();
function load(){try{const r=JSON.parse(localStorage.getItem(KEY));if(r&&r.personas)return markDemoData(D.normalizeState(r))}catch(e){}return markDemoData(D.normalizeState(demo()))}
function save(){localStorage.setItem(KEY,JSON.stringify(S))}
const mesActual=()=>hoy().slice(0,7);
const delMes=()=>S.gastos.filter(g=>g.t==='g'&&g.f.startsWith(mesActual()));
const categorias=()=>[...new Set([...CATS,...Object.keys(S.pres||{}),...S.gastos.filter(g=>g.t==='g').map(g=>g.cat),...S.recurrentes.map(r=>r.cat)])];
function ingresoEfectivo(p){
  if(link&&S.privadoImpacto&&p!==link.p)return +S.privadoImpacto.ingresosMensuales||0;
  return D.ingresoMensualPersona(S.personas,S.ingresos,p);
}
const pesos=g=>{
  if(g.div==='solo')return g.p===1?[0,1]:[1,0];
  if(g.div==='prop'){const vals=[ingresoEfectivo(0),ingresoEfectivo(1)],t=vals[0]+vals[1];if(t>0)return[vals[0]/t,vals[1]/t]}
  return[.5,.5];
};
const balance=()=>{
  let a=0;
  for(const g of S.gastos){if(g.t==='pago'){a+=g.p===0?g.monto:-g.monto;continue}if(g.div==='solo')continue;a+=(g.p===0?g.monto:0)-g.monto*pesos(g)[0]}
  return Math.round(a);
};
const pagado=()=>D.pagado(S);

/* ---------- vínculo con el servidor + cola offline ---------- */
let link=JSON.parse(localStorage.getItem(LK)||'null'),outbox=JSON.parse(localStorage.getItem(OB)||'[]'),syncing=false,syncSt=link?'sync':'local';
const saveOutbox=()=>localStorage.setItem(OB,JSON.stringify(outbox));
async function api(path,opt={}){
  const r=await fetch(link.base+path,{...opt,headers:{'Content-Type':'application/json',...(link.token?{Authorization:'Bearer '+link.token}:{})}});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(j.error||('HTTP '+r.status)),{status:r.status});
  return j;
}
function setSync(st){
  syncSt=st;const b=$('#btnHogar');b.className='ghost sync '+st;
  $('#syncTxt').textContent={local:'Solo aquí',ok:'Sincronizado',sync:'Sincronizando',off:'Sin conexión'+(outbox.length?' · '+outbox.length:''),auth:'Sesión expirada'}[st];
  if($('#dHogar').open)hogarRender();
}
function adopt(st){
  S=D.normalizeState(st);
  if(outbox.length)D.applyOps(S,outbox.map(o=>({...o})));
  save();render(false);
}
async function flush(){
  if(!link||syncing)return;
  if(!navigator.onLine){setSync('off');return}
  syncing=true;setSync('sync');
  try{
    const batch=outbox.slice(0,200);
    const j=await api('/api/sync',{method:'POST',body:JSON.stringify({ops:batch})});
    const sent=new Set(batch.map(o=>o.id));outbox=outbox.filter(o=>!sent.has(o.id));saveOutbox();
    const bad=j.results.filter(r=>r.status==='error');if(bad.length)toast('El servidor rechazó '+bad.length+' cambio(s): '+bad[0].error);
    adopt(j.state);syncing=false;
    if(outbox.length)return flush();
    setSync('ok');
  }catch(e){syncing=false;setSync(e.status===401?'auth':'off')}
}
setInterval(()=>{if(!document.hidden)flush()},15000);
addEventListener('online',flush);addEventListener('offline',()=>link&&setSync('off'));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)flush()});

/* toda mutación pasa por aquí: dominio compartido -> local -> cola */
function dispatch(type,payload){
  const op={id:uid('o'),type,payload};
  const r=D.applyOps(S,[op])[0];
  if(r.status==='error'){toast(r.error);return false}
  if(type==='meta.aporte'){const m=S.metas.find(x=>x.id===payload.id);if(m)delete m._demo}
  S.demo=false;save();render(false);
  if(link){outbox.push(op);saveOutbox();flush()}
  return true;
}

/* ---------- animación de números ---------- */
function countTo(el,to,fmt=clp,dur=1100){
  const from=el._v??0;el._v=to;cancelAnimationFrame(el._raf);
  if(REDUCE||from===to){el.textContent=fmt(to);return}
  const t0=performance.now();
  const step=t=>{const k=clamp((t-t0)/dur),e=1-Math.pow(1-k,4);el.textContent=fmt(from+(to-from)*e);if(k<1)el._raf=requestAnimationFrame(step)};
  el._raf=requestAnimationFrame(step);
}
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.1});
function reveal(root){
  let i=0;root.querySelectorAll('.rv:not(.in)').forEach(el=>{
    if(el.getBoundingClientRect().top<innerHeight*.98){const d=(i++%7)*70;setTimeout(()=>el.classList.add('in'),30+d)}
    else{el.style.setProperty('--d','0ms');io.observe(el)}
  });
}
function replay(root){root.querySelectorAll('.rv').forEach(el=>{io.unobserve(el);el.classList.remove('in')});void root.offsetWidth;reveal(root)}

/* ---------- render ---------- */
let filt=null,view='resumen',fresh=null;
function render(anim){
  D.normalizeState(S);
  const rv=anim?'rv':'rv in';
  const [A,B]=S.personas,bal=balance(),abs=Math.abs(bal);
  $('#mesLbl').textContent=new Date().toLocaleDateString('es-CL',{month:'long',year:'numeric'});
  if(abs<1){$('#balTxt').innerHTML='Están <b>a mano</b>.';$('#btnSaldar').hidden=true;$('#miniTxt').innerHTML='<i class="dA"></i>A mano'}
  else{
    const [deu,acr]=bal>0?[B,A]:[A,B];
    $('#balTxt').innerHTML=`<b>${esc(deu.n)}</b> le debe a <b>${esc(acr.n)}</b>`;$('#btnSaldar').hidden=false;
    $('#miniTxt').innerHTML=`${esc(deu.n)} → ${esc(acr.n)} <b>${clp(abs)}</b>`;
  }
  countTo($('#balNum'),abs);
  const pa=pagado(),tp=pa[0]+pa[1]||1;
  $('#sA').style.width=pa[0]/tp*100+'%';$('#sB').style.width=pa[1]/tp*100+'%';
  $('#splitLbl').innerHTML=`<span><span class="dA"></span>${esc(A.n)} ${clp(pa[0])}</span><span><span class="dB"></span>${esc(B.n)} ${clp(pa[1])}</span>`;

  const mes=delMes(),tot=mes.reduce((s,g)=>s+g.monto,0),pres=Object.values(S.pres).reduce((s,v)=>s+v,0),pct=pres?tot/pres*100:0;
  countTo($('#spTot'),tot);countTo($('#spPct'),pct,v=>Math.round(v));
  $('#spend').style.setProperty('--v',Math.min(100,pct));$('#spPres').textContent='de '+clp(pres)+' presupuestados';

  const cats=[...new Set([...CATS,...mes.map(g=>g.cat)])];
  $('#cats').innerHTML=cats.map(c=>{
    const its=mes.filter(g=>g.cat===c),v=its.reduce((s,g)=>s+g.monto,0),p=S.pres[c]||0;
    if(!v&&!p)return'';
    const over=p&&v>p;
    return `<div class="cat ${rv}" data-cat="${esc(c)}"><button class="cat-h" aria-expanded="false"><span>${catIc(c,26)}${esc(c)}<small>${its.length}</small></span><span class="m ${over?'over':''}">${clp(v)} / ${clp(p)}</span></button>
    <div class="bar"><i class="${over?'over':''}" style="--w:${p?Math.min(1,v/p):(v?1:0)}"></i></div>
    <div class="cat-body"><div><ul>${its.length?its.map(g=>`<li><span>${esc(g.desc)}</span><b>${clp(g.monto)}</b></li>`).join(''):'<li><span>Sin gastos</span></li>'}</ul></div></div></div>`;
  }).join('');

  renderMovs(rv);renderMetas(rv);renderPlan(rv);bgTarget();
  reveal($('#v-'+view));
}
function diaLbl(f){
  if(f===hoy())return'Hoy';const y=new Date();y.setDate(y.getDate()-1);if(f===iso(y))return'Ayer';
  return new Date(f+'T12:00').toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short'});
}
function renderMovs(rv){
  const [A,B]=S.personas;
  $('#filt').innerHTML=[['Todos',null],[A.n,0],[B.n,1]].map(([n,v])=>`<button class="chip ${filt===v?'on':''}" data-f="${v}">${esc(n)}</button>`).join('');
  const lista=S.gastos.filter(g=>filt===null||g.p===filt).sort((x,y)=>y.f.localeCompare(x.f));
  if(!lista.length){$('#movs').innerHTML='<p class="vacio">Sin movimientos todavía. Usa Registrar para agregar el primero.</p>';return}
  let out='',last='';
  lista.forEach(g=>{
    if(g.f!==last){out+=`<div class="day ${rv}">${diaLbl(g.f)}</div>`;last=g.f}
    const p=S.personas[g.p];
    const reparto=g.div==='prop'?'proporcional':g.div==='solo'?'personal':'50/50';
    const sub=g.t==='pago'?`pago a ${esc(S.personas[1-g.p].n)}`:`${esc(g.cat)} · ${reparto}`;
    out+=`<div class="mov ${rv}${g.id===fresh?' fresh':''}" data-id="${g.id}"><span class="del">QUITAR</span><div class="mv-in"><div class="av" style="color:${COL[g.p]};border-color:${COL[g.p]}" title="${esc(p.n)}">${gIc(g)}</div>
      <div><div class="d">${esc(g.desc||'Pago')}</div><div class="s">${esc(p.n)} · ${sub}</div></div>
      <div><div class="a">${g.t==='pago'?'↔ ':''}${clp(g.monto)}</div><button class="x" data-del="${g.id}">quitar</button></div></div></div>`;
  });
  $('#movs').innerHTML=out;
}
function renderMetas(rv){
  $('#metas').innerHTML=S.metas.length?S.metas.map(m=>{
    const pc=Math.min(100,m.ahorrado/m.objetivo*100),done=pc>=100;
    return `<div class="card meta ${done?'done ':''}${rv}" style="--v:${pc}">
      <div class="ringw"><svg viewBox="0 0 120 120" class="ring" aria-hidden="true"><circle cx="60" cy="60" r="50" class="trk"/><circle cx="60" cy="60" r="50" class="prg" pathLength="100" transform="rotate(-90 60 60)"/></svg><div class="ringc">${Math.round(pc)}<small>%</small></div></div>
      <div class="mi"><strong>${esc(m.nombre)}</strong><div class="num">${clp(m.ahorrado)}</div><small>de ${clp(m.objetivo)}</small>
      <form data-meta="${m.id}"><input inputmode="numeric" placeholder="Aportar" required><button class="btn pri">Aportar</button></form></div>${done?'<span class="badge">LOGRADA</span>':''}</div>`;
  }).join(''):'<p class="vacio">Aún no tienen metas. Creen la primera.</p>';
  $$('.mi form input').forEach(fmtIn);
}

function planTotals(){
  const activos=S.recurrentes.filter(r=>r.activo),priv=S.privadoImpacto;
  const ingreso=ingresoEfectivo(0)+ingresoEfectivo(1);
  const compromisos=activos.reduce((t,r)=>t+r.monto,0)+(link&&priv?(+priv.gastosMensuales||0):0);
  return {ingreso,compromisos,margen:ingreso-compromisos};
}
function editable(p){return !link||p===link.p}
function renderPlan(rv){
  const t=planTotals(),hero=$('#planHero');hero.classList.toggle('neg',t.margen<0);
  countTo($('#planMargen'),t.margen);countTo($('#planIngreso'),t.ingreso);countTo($('#planCompromisos'),t.compromisos);
  $('#planBalance').textContent=t.margen<0?'Los compromisos superan el ingreso mensual.':t.margen===0?'El mes está completamente comprometido.':'Queda libre después de cubrir los gastos fijos.';
  const priv=S.privadoImpacto,otro=link?1-link.p:1;
  $('#planPrivado').innerHTML=link&&priv&&(+priv.ingresosMensuales||+priv.gastosMensuales)?`<div class="card private-card ${rv}"><div><span class="tag">Solo impacto mensual</span><h3>Plan personal de ${esc(S.personas[otro].n)}</h3><p>Sin mostrar nombres, montos individuales ni fechas.</p></div><div class="private-nums"><span>Ingresos<b>${clp(+priv.ingresosMensuales||0)}</b></span><span>Gastos personales<b>${clp(+priv.gastosMensuales||0)}</b></span></div></div>`:'';
  const freq={mensual:'mensual',quincenal:'quincenal',semanal:'semanal'};
  $('#planIngresos').innerHTML=S.ingresos.length?S.ingresos.slice().sort((a,b)=>b.activo-a.activo||a.p-b.p||a.nombre.localeCompare(b.nombre)).map(i=>{
    const can=editable(i.p),tag=`${esc(S.personas[i.p].n)} · ${i.vis==='personal'?'personal':'compartido'} · ${i.activo?'activo':'pausado'}`;
    const inner=`<span class="plan-icon">${lu('piggy-bank',22)}</span><span class="plan-copy"><strong>${esc(i.nombre)}</strong><small>${esc(freq[i.frecuencia])} · ${tag}</small></span><span class="plan-amount"><b>${clp(D.ingresoMensual(i))}</b><small>${clp(i.monto)} por pago</small></span>`;
    return can?`<button class="plan-item income ${i.activo?'':'paused'} ${rv}" data-plan-kind="ingreso" data-p="${i.p}" data-id="${esc(i.id)}" aria-label="Editar ingreso ${esc(i.nombre)}">${inner}</button>`:`<div class="plan-item income readonly ${i.activo?'':'paused'} ${rv}">${inner}</div>`;
  }).join(''):'<p class="plan-empty">Agrega el primer ingreso para calcular el margen real del mes.</p>';
  $('#planRecurrentes').innerHTML=S.recurrentes.length?S.recurrentes.slice().sort((a,b)=>b.activo-a.activo||a.dia-b.dia||a.nombre.localeCompare(b.nombre)).map(r=>{
    const can=editable(r.p),tag=`${esc(S.personas[r.p].n)} · ${r.vis==='personal'?'personal':'compartido'} · ${r.activo?'activo':'pausado'}`;
    const inner=`<span class="plan-icon">${catIc(r.cat,22)}</span><span class="plan-copy"><strong>${esc(r.nombre)}</strong><small>${esc(r.cat)} · día ${r.dia} · ${r.medio==='tarjeta'?'tarjeta':'directo'}<br>${tag}</small></span><span class="plan-amount"><b>${clp(r.monto)}</b><small>al mes</small></span>`;
    return can?`<button class="plan-item ${r.activo?'':'paused'} ${rv}" data-plan-kind="recurrente" data-p="${r.p}" data-id="${esc(r.id)}" aria-label="Editar gasto fijo ${esc(r.nombre)}">${inner}</button>`:`<div class="plan-item readonly ${r.activo?'':'paused'} ${rv}">${inner}</div>`;
  }).join(''):'<p class="plan-empty">Agrega arriendo, cuentas y suscripciones para anticipar el mes.</p>';
  const mes=delMes(),total=Object.values(S.pres).reduce((a,b)=>a+b,0);
  $('#planPresupuesto').innerHTML=`<div class="budget-total"><span>Presupuesto conjunto</span><b>${clp(total)}</b></div>`+Object.keys(S.pres).map(c=>{const p=S.pres[c]||0,g=mes.filter(x=>x.cat===c).reduce((a,x)=>a+x.monto,0);return `<div class="budget-row"><span>${esc(c)}</span><b>${clp(g)} / ${clp(p)}</b><div class="bar"><i style="--w:${p?Math.min(1,g/p):0}"></i></div></div>`}).join('');
}

/* ---------- navegación ---------- */
const tabs=$('#tabs');
function go(v){
  if(v===view)return;
  view=v;$$('.view').forEach(x=>x.hidden=x.id!=='v-'+v);
  $$('#tabs button').forEach((b,i)=>{b.classList.toggle('on',b.dataset.v===v);if(b.dataset.v===v)tabs.style.setProperty('--i',i)});
  scrollTo(0,0);replay($('#v-'+v));syncMini();
}
$$('#tabs button').forEach(b=>b.onclick=()=>go(b.dataset.v));
const mini=$('#mini');let heroOut=false;
new IntersectionObserver(([e])=>{heroOut=!e.isIntersecting&&e.boundingClientRect.top<0;syncMini()},{threshold:0}).observe($('#hero'));
function syncMini(){mini.classList.toggle('on',heroOut&&view==='resumen')}
document.addEventListener('click',e=>{
  const h=e.target.closest('.cat-h');
  if(h){const c=h.parentElement;c.classList.toggle('open');h.setAttribute('aria-expanded',c.classList.contains('open'))}
  const f=e.target.closest('[data-f]');
  if(f){filt=f.dataset.f==='null'?null:+f.dataset.f;renderMovs('rv in')}
  const del=e.target.closest('[data-del]');
  if(del)quitar(del.dataset.del);
});

/* ---------- quitar con deshacer + swipe ---------- */
let toastT;
function toast(msg,action,fn){
  const t=$('#toast');t.innerHTML=`<span>${esc(msg)}</span>${action?`<button>${action}</button>`:''}`;t.classList.add('on');
  if(action)t.querySelector('button').onclick=()=>{fn();t.classList.remove('on')};
  clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),5000);
}
function quitar(id){
  const g=S.gastos.find(x=>x.id===id);if(!g)return;const copy={...g};
  if(!dispatch('gasto.del',{id}))return;
  toast('Movimiento quitado','Deshacer',()=>{
    if(copy.t==='pago')dispatch('pago.add',{id:copy.id,monto:copy.monto,p:copy.p,f:copy.f});
    else{const{t,...rest}=copy;dispatch('gasto.add',rest)}
  });
}
let sw=null;
$('#movs').addEventListener('pointerdown',e=>{
  const m=e.target.closest('.mv-in');if(!m||e.target.closest('button'))return;
  sw={m,x:e.clientX,dx:0,id:e.target.closest('.mov').dataset.id};m.classList.add('drag');m.setPointerCapture(e.pointerId);
});
$('#movs').addEventListener('pointermove',e=>{if(!sw)return;sw.dx=Math.min(0,e.clientX-sw.x);sw.m.style.transform=`translateX(${sw.dx}px)`});
const endSw=()=>{if(!sw)return;const{m,dx,id}=sw;m.classList.remove('drag');sw=null;
  if(dx<-100){m.style.transform='translateX(-110%)';setTimeout(()=>quitar(id),250)}else m.style.transform=''};
$('#movs').addEventListener('pointerup',endSw);$('#movs').addEventListener('pointercancel',endSw);

/* ---------- hoja: nuevo gasto + atajos ---------- */
let sel={cat:'Súper',p:0,div:'igual',icon:null},tiles=new Map(),panelTab='todos';
const dG=$('#dGasto'),inM=$('#inMonto'),fG=$('#fGasto');fmtIn(inM);fmtIn($('#inSaldo'));fmtIn($('#inObj'));fmtIn($('#inIngresoMonto'));fmtIn($('#inRecurrenteMonto'));
function atajos(){
  const out=[],seen=new Set(),push=o=>{if(seen.has(o.key))return;seen.add(o.key);out.push(o)};
  S.favs.forEach(f=>push({key:'f'+f.id,fav:f,n:f.n,icon:f.icon,cat:f.cat,monto:f.monto}));
  const cnt={};S.gastos.filter(g=>g.t==='g'&&g.icon).forEach(g=>cnt[g.icon]=(cnt[g.icon]||0)+1);
  Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,8).forEach(([id])=>{const c=CAT[id];if(c)push({key:'c'+id,n:c.n,icon:id,cat:c.cat})});
  ['super','jumbo','bencina','comer','uber','netflix','farmacia','luz','arriendo','pedidosya','copec','spotify'].forEach(id=>{const c=CAT[id];if(c&&out.length<12)push({key:'c'+id,n:c.n,icon:id,cat:c.cat})});
  return out;
}
function tile(o){
  tiles.set(o.key,o);const on=sel.icon&&o.icon===sel.icon&&fG.desc.value.trim().toLowerCase()===o.n.toLowerCase();
  return `<button type="button" class="qt${on?' on':''}" data-k="${esc(o.key)}">${o.icon?ic(o.icon,o.big?54:null):catIc(o.cat)}<span>${esc(o.n)}</span>${o.fav?'<i class="st">★</i>':''}</button>`;
}
function pintaAtajos(){
  tiles=new Map();
  $('#qa').innerHTML=atajos().map(tile).join('')+`<button type="button" class="qt more" data-k="__more"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14M12 5v14"/></svg></span><span>Todos</span></button>`;
  if(!$('#catPanel').hidden)pintaPanel();
}
function pintaPanel(){
  const q=$('#catQ').value.trim().toLowerCase();
  const list=DUO_CATALOG.filter(c=>(panelTab==='todos'||c.t===panelTab)&&(!q||c.n.toLowerCase().includes(q)));
  $('#cgrid').innerHTML=list.length?list.map(c=>tile({key:'p'+c.id,n:c.n,icon:c.id,cat:c.cat})).join(''):'<p class="nota">Nada con ese nombre. Escribe el gasto a mano.</p>';
}
function pintaHoja(){
  $('#chCat').innerHTML=categorias().map(c=>`<button type="button" class="chip ${sel.cat===c?'on':''}" data-c="${esc(c)}">${catIc(c,18)}${esc(c)}</button>`).join('');
  $('#sgPay').innerHTML=S.personas.map((p,i)=>`<button type="button" data-p="${i}" class="${sel.p===i?'on':''}"><i style="background:${COL[i]}"></i>${esc(p.n)}</button>`).join('');
  $$('#sgDiv button').forEach(b=>b.classList.toggle('on',b.dataset.v===sel.div));
  const m=num(inM.value),w=pesos({div:sel.div,p:sel.p});
  $('#pv').innerHTML=!m?'':sel.div==='solo'?`Gasto personal de <b>${esc(S.personas[sel.p].n)}</b>. No modifica el balance entre ambos.`:`A ${esc(S.personas[0].n)} le corresponden <b>${clp(m*w[0])}</b> y a ${esc(S.personas[1].n)} <b>${clp(m*w[1])}</b>`;
  const d=fG.desc.value.trim(),fb=$('#btnFav'),ex=d&&S.favs.find(f=>f.n.toLowerCase()===d.toLowerCase());
  fb.hidden=!d;fb.textContent=ex?'★ Quitar de frecuentes':'☆ Guardar como frecuente'+(m?' · '+clp(m):'');fb.dataset.id=ex?ex.id:'';
}
function pick(o){
  sel.cat=o.cat;sel.icon=o.icon||null;fG.desc.value=o.n;
  if(o.monto)inM.value=o.monto.toLocaleString('es-CL');
  pintaHoja();pintaAtajos();
  (o.monto?$('#btnGuardar'):inM).focus();
}
dG.addEventListener('click',e=>{
  const t=e.target.closest('.qt');
  if(t){if(qaSuppressClick){qaSuppressClick=false;return}const k=t.dataset.k;if(k==='__more'){const p=$('#catPanel');p.hidden=!p.hidden;if(!p.hidden){pintaPanel();$('#catQ').focus()}return}const o=tiles.get(k);if(o)pick(o);return}
  const tb=e.target.closest('#catTabs button');if(tb){panelTab=tb.dataset.t;$$('#catTabs button').forEach(b=>b.classList.toggle('on',b===tb));pintaPanel();return}
  const c=e.target.closest('[data-c]'),p=e.target.closest('[data-p]'),d=e.target.closest('#sgDiv button');
  if(c){sel.cat=c.dataset.c;sel.icon=null}if(p)sel.p=+p.dataset.p;if(d)sel.div=d.dataset.v;if(c||p||d){pintaHoja();pintaAtajos()}
});
$('#catQ').addEventListener('input',pintaPanel);
inM.addEventListener('input',pintaHoja);fG.desc.addEventListener('input',()=>{pintaHoja()});
const qa=$('#qa');let qaDrag=null,qaSuppressClick=false;
qa.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;qaDrag={x:e.clientX,left:qa.scrollLeft,moved:false};qa.setPointerCapture(e.pointerId)});
qa.addEventListener('pointermove',e=>{if(!qaDrag)return;const dx=e.clientX-qaDrag.x;if(Math.abs(dx)>4){qaDrag.moved=true;qa.classList.add('dragging');qa.scrollLeft=qaDrag.left-dx}});
const endQa=()=>{if(!qaDrag)return;qaSuppressClick=qaDrag.moved;qaDrag=null;qa.classList.remove('dragging')};qa.addEventListener('pointerup',endQa);qa.addEventListener('pointercancel',endQa);
qa.addEventListener('wheel',e=>{if(qa.scrollWidth<=qa.clientWidth||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;e.preventDefault();qa.scrollLeft+=e.deltaY},{passive:false});
$('#qaPrev').onclick=()=>qa.scrollBy({left:-260,behavior:REDUCE?'auto':'smooth'});$('#qaNext').onclick=()=>qa.scrollBy({left:260,behavior:REDUCE?'auto':'smooth'});
$('#btnNuevaCat').onclick=()=>{const box=$('#newCategory');box.hidden=!box.hidden;if(!box.hidden)$('#catNueva').focus()};
function crearCategoria(){
  const input=$('#catNueva'),nombre=input.value.trim().replace(/\s+/g,' ');if(!nombre){input.focus();return}
  const existe=categorias().find(c=>c.toLowerCase()===nombre.toLowerCase());
  if(!existe&&!dispatch('ajustes.set',{personas:S.personas,pres:{...S.pres,[nombre]:0}}))return;
  sel.cat=existe||nombre;input.value='';$('#newCategory').hidden=true;pintaHoja();toast(existe?'Categoría seleccionada':'Categoría compartida creada');
}
$('#saveCategory').onclick=crearCategoria;$('#catNueva').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();crearCategoria()}});
$('#btnFav').onclick=e=>{
  const id=e.currentTarget.dataset.id;
  if(id)dispatch('fav.del',{id});
  else{const m=num(inM.value),pl={id:uid('f'),n:fG.desc.value.trim(),cat:sel.cat};if(sel.icon)pl.icon=sel.icon;if(m)pl.monto=m;dispatch('fav.add',pl)}
  pintaHoja();pintaAtajos();
};
function openGasto(){
  fG.reset();sel={cat:'Súper',p:link?link.p:0,div:'igual',icon:null};panelTab='todos';$('#catPanel').hidden=true;$('#catQ').value='';
  $('#newCategory').hidden=true;$('#catNueva').value='';pintaHoja();pintaAtajos();qa.scrollLeft=0;dG.showModal();setTimeout(()=>inM.focus(),80);
}
const dRegistrar=$('#dRegistrar');$('#fab').onclick=()=>dRegistrar.showModal();$('#closeRegistrar').onclick=()=>dRegistrar.close();
dRegistrar.addEventListener('click',e=>{const b=e.target.closest('[data-create]');if(!b)return;dRegistrar.close();if(b.dataset.create==='gasto')openGasto();if(b.dataset.create==='ingreso')openIngreso();if(b.dataset.create==='pago')openPago()});
fG.addEventListener('submit',e=>{
  e.preventDefault();if(e.submitter.value==='cancel'){dG.close();return}
  const monto=num(inM.value);if(!monto){inM.focus();return}
  const from=$('#btnGuardar').getBoundingClientRect(),id=uid('g');
  const pl={id,desc:fG.desc.value.trim()||sel.cat,monto,cat:sel.cat,p:sel.p,div:sel.div,f:hoy()};if(sel.icon)pl.icon=sel.icon;
  fresh=id;if(!dispatch('gasto.add',pl)){fresh=null;return}
  dG.close();volar(from,sel.p);setTimeout(()=>fresh=null,2000);
});
function volar(from,p){
  if(REDUCE)return;
  const to=$('#tabs button[data-v="movs"]').getBoundingClientRect(),el=document.createElement('div');el.className='paper';
  el.style.background=p===0?'#FF7A59':'#B7A1FF';
  el.style.left=from.left+from.width/2-22+'px';el.style.top=from.top+'px';document.body.appendChild(el);
  const dx=to.left+to.width/2-(from.left+from.width/2),dy=to.top-from.top;
  el.animate([{transform:'translate(0,0) rotate(0) scale(1.2)',opacity:1},{transform:`translate(${dx*.4}px,${dy*.6-90}px) rotate(-18deg) scale(1)`,opacity:1,offset:.45},{transform:`translate(${dx}px,${dy}px) rotate(12deg) scale(.2)`,opacity:.4}],{duration:900,easing:'cubic-bezier(.5,0,.3,1)'}).onfinish=()=>{el.remove();tabs.classList.remove('pulse');void tabs.offsetWidth;tabs.classList.add('pulse')};
}

/* ---------- saldar, sello ---------- */
function sello(txt){const s=$('#stamp');$('#stampTxt').textContent=txt;s.classList.remove('show');void s.offsetWidth;s.classList.add('show')}
function openPago(){
  const f=$('#fSaldar'),bal=balance();
  f.de.innerHTML=S.personas.map((p,i)=>`<option value="${i}">${esc(p.n)}</option>`).join('');
  f.de.value=bal>0?1:0;$('#inSaldo').value=Math.round(Math.abs(bal)).toLocaleString('es-CL');$('#dSaldar').showModal();
}
$('#btnSaldar').onclick=openPago;
$('#fSaldar').addEventListener('submit',e=>{
  e.preventDefault();const d=$('#dSaldar');if(e.submitter.value==='cancel'){d.close();return}
  const f=e.target,m=num($('#inSaldo').value);if(!m)return;
  if(!dispatch('pago.add',{id:uid('p'),monto:m,p:+f.de.value,f:hoy()}))return;d.close();
  if(Math.abs(balance())<1)setTimeout(()=>sello('A MANO'),250);
});

/* ---------- metas ---------- */
$('#btnMeta').onclick=()=>{$('#fMeta').reset();$('#dMeta').showModal()};
$('#fMeta').addEventListener('submit',e=>{
  e.preventDefault();const d=$('#dMeta');if(e.submitter.value==='cancel'){d.close();return}
  if(dispatch('meta.add',{id:uid('m'),nombre:e.target.nombre.value.trim(),objetivo:num($('#inObj').value)}))d.close();
});
document.addEventListener('submit',e=>{
  const id=e.target.dataset&&e.target.dataset.meta;if(!id)return;
  e.preventDefault();const m=S.metas.find(x=>x.id===id),antes=m.ahorrado>=m.objetivo;
  if(dispatch('meta.aporte',{id,monto:num(e.target.querySelector('input').value)})){const n=S.metas.find(x=>x.id===id);if(!antes&&n.ahorrado>=n.objetivo)setTimeout(()=>sello('LOGRADA'),300)}
});

/* ---------- plan: ingresos, recurrentes y presupuesto ---------- */
const fI=$('#fIngreso'),fR=$('#fRecurrente');
function setSeg(form,name,value){form.dataset[name]=value;form.querySelectorAll(`[data-seg="${name}"] button`).forEach(b=>{const on=b.dataset.value===value;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))})}
function ownerSelect(form,p,editing){
  const s=form.elements.p;s.innerHTML=S.personas.map((x,i)=>`<option value="${i}">${esc(x.n)}</option>`).join('');s.value=String(p);
  form.querySelector('.owner-field').hidden=!!link;s.disabled=!!editing;
}
function openIngreso(item){
  fI.reset();const x=item||{id:'',nombre:'',monto:0,frecuencia:'mensual',p:link?link.p:0,vis:'compartido',activo:true};
  fI.elements.id.value=x.id;fI.elements.nombre.value=x.nombre;fI.elements.monto.value=x.monto?x.monto.toLocaleString('es-CL'):'';fI.elements.activo.checked=x.activo;
  setSeg(fI,'frecuencia',x.frecuencia);setSeg(fI,'vis',x.vis);ownerSelect(fI,x.p,!!item);
  $('#ingresoTitulo').textContent=item?'Editar ingreso':'Nuevo ingreso';fI.querySelector('.delete-record').hidden=!item;updateIngresoEq();$('#dIngreso').showModal();
}
function updateIngresoEq(){const x={monto:num(fI.elements.monto.value),frecuencia:fI.dataset.frecuencia};$('#ingresoEq').textContent=x.monto?'Equivale a '+clp(D.ingresoMensual(x))+' al mes.':''}
function openRecurrente(item){
  fR.reset();const x=item||{id:'',nombre:'',monto:0,cat:'Hogar',p:link?link.p:0,vis:'compartido',medio:'directo',dia:1,activo:true};
  fR.elements.cat.innerHTML=categorias().map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
  fR.elements.id.value=x.id;fR.elements.nombre.value=x.nombre;fR.elements.monto.value=x.monto?x.monto.toLocaleString('es-CL'):'';fR.elements.cat.value=x.cat;fR.elements.dia.value=x.dia;fR.elements.activo.checked=x.activo;
  setSeg(fR,'medio',x.medio);setSeg(fR,'vis',x.vis);ownerSelect(fR,x.p,!!item);
  $('#recurrenteTitulo').textContent=item?'Editar gasto fijo':'Nuevo gasto fijo';fR.querySelector('.delete-record').hidden=!item;$('#dRecurrente').showModal();
}
[fI,fR].forEach(form=>form.addEventListener('click',e=>{const b=e.target.closest('[data-seg] button');if(b)setSeg(form,b.parentElement.dataset.seg,b.dataset.value)}));
fI.elements.monto.addEventListener('input',updateIngresoEq);
$('#btnIngreso').onclick=()=>openIngreso();$('#btnRecurrente').onclick=()=>openRecurrente();
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-plan-kind]');if(!b)return;const p=+b.dataset.p,id=b.dataset.id;
  if(b.dataset.planKind==='ingreso')openIngreso(S.ingresos.find(x=>x.p===p&&x.id===id));
  else openRecurrente(S.recurrentes.find(x=>x.p===p&&x.id===id));
});
fI.addEventListener('submit',e=>{
  e.preventDefault();if(e.submitter&&e.submitter.value==='cancel'){$('#dIngreso').close();return}
  const f=e.target,p=link?link.p:+f.elements.p.value,pl={id:f.elements.id.value||uid('i'),nombre:f.elements.nombre.value.trim(),monto:num(f.elements.monto.value),frecuencia:f.dataset.frecuencia,p,vis:f.dataset.vis,activo:f.elements.activo.checked};
  if(dispatch('ingreso.set',pl))$('#dIngreso').close();
});
fR.addEventListener('submit',e=>{
  e.preventDefault();if(e.submitter&&e.submitter.value==='cancel'){$('#dRecurrente').close();return}
  const f=e.target,p=link?link.p:+f.elements.p.value,pl={id:f.elements.id.value||uid('r'),nombre:f.elements.nombre.value.trim(),monto:num(f.elements.monto.value),cat:f.elements.cat.value,p,vis:f.dataset.vis,medio:f.dataset.medio,dia:+f.elements.dia.value,activo:f.elements.activo.checked};
  if(dispatch('recurrente.set',pl))$('#dRecurrente').close();
});
$$('.delete-record').forEach(b=>b.onclick=()=>{
  const form=b.closest('form'),kind=b.dataset.kind,p=link?link.p:+form.elements.p.value,id=form.elements.id.value;if(!id)return;
  if(!confirm(`¿Eliminar este ${kind==='ingreso'?'ingreso':'gasto fijo'}?`))return;
  if(dispatch(kind+'.del',{p,id}))form.closest('dialog').close();
});
$('#btnPresupuesto').onclick=()=>{
  const cats=[...new Set([...CATS,...Object.keys(S.pres)])];$('#budgetForm').innerHTML=cats.map(c=>`<label>${esc(c)}<input inputmode="numeric" data-budget-cat="${esc(c)}" value="${(S.pres[c]||0).toLocaleString('es-CL')}"></label>`).join('');
  $$('#budgetForm input').forEach(fmtIn);$('#dPresupuesto').showModal();
};
$('#fPresupuesto').addEventListener('submit',e=>{
  e.preventDefault();if(e.submitter&&e.submitter.value==='cancel'){$('#dPresupuesto').close();return}
  const pres={};$$('#budgetForm [data-budget-cat]').forEach(i=>pres[i.dataset.budgetCat]=num(i.value));
  const personas=S.personas.map(x=>({n:x.n,i:+x.i||0}));if(dispatch('ajustes.set',{personas,pres}))$('#dPresupuesto').close();
});

/* ---------- ajustes ---------- */
$('#btnAjustes').onclick=()=>{
  const f=$('#fAjustes');f.n0.value=S.personas[0].n;f.i0.value=S.personas[0].i||'';f.n1.value=S.personas[1].n;f.i1.value=S.personas[1].i||'';
  [0,1].forEach(i=>{const off=!!link&&i!==link.p;f['n'+i].disabled=off;f['i'+i].disabled=off});
  $('#ajustesNota').textContent=link?'Cada persona edita sus propios datos. Agrega ingresos recurrentes desde Plan; el ingreso legado queda solo por compatibilidad.':'Agrega ingresos recurrentes desde Plan. Estos valores se conservan para compatibilidad y división proporcional.';
  $('#dAjustes').showModal()
};
$('#fAjustes').addEventListener('submit',e=>{
  e.preventDefault();const d=$('#dAjustes'),v=e.submitter.value,f=e.target;
  if(v==='cancel'){d.close();return}
  if(v==='reset'){
    if(link){toast('Desvincula el hogar antes de borrar los datos locales');return}
    if(!confirm('¿Borrar todos los datos de este dispositivo?'))return;
    S=D.emptyState();save();d.close();render(false);return}
  const personas=S.personas.map(x=>({n:x.n,i:+x.i||0}));
  if(link){const p=link.p;personas[p]={n:f['n'+p].value.trim(),i:+f['i'+p].value||0}}
  else personas.splice(0,2,{n:f.n0.value.trim(),i:+f.i0.value||0},{n:f.n1.value.trim(),i:+f.i1.value||0});
  if(dispatch('ajustes.set',{personas}))d.close();
});

/* ---------- hogar compartido ---------- */
const dH=$('#dHogar');
function hogarRender(){
  const b=$('#hogarBody');
  if(!link){
    const dflt=location.protocol.startsWith('http')?location.origin:'http://localhost:3100';
    const omit=S.ingresos.filter(x=>x.p===1).length+S.recurrentes.filter(x=>x.p===1).length;
    b.innerHTML=`<div class="hg-sec"><p class="nota" style="margin-top:0">Vincula este dispositivo para compartir los gastos con tu pareja. Sigue funcionando sin conexión y se sincroniza solo.</p>
      <label>Servidor<input id="hgBase" value="${esc(dflt)}" autocomplete="off"></label>
      <label>Tu nombre<input id="hgNom" value="${esc(S.personas[0].n)}" maxlength="20" autocomplete="off"></label></div>
      <div class="hg-sec"><button class="btn pri" id="hgCrear">Crear hogar nuevo</button><p class="nota">${S.demo?'Los datos de ejemplo no se suben.':`Se subirán los datos de ${esc(S.personas[0].n)}.${omit?' Los '+omit+' registros de la otra persona se omitirán y podrá agregarlos desde su dispositivo.':''}`}</p></div>
      <div class="hg-sec"><label>Tengo un código<input id="hgCode" placeholder="XXXX-XXXX" maxlength="9" autocomplete="off"></label><button class="btn" id="hgUnir">Unirme</button></div>
      <div class="hg-err" id="hgErr"></div>`;
  }else{
    b.innerHTML=`<div class="hg-sec"><span class="tag">Código de invitación</span><div class="code">${esc(link.code||'')}</div><p class="nota">Compártelo con tu pareja. Solo pueden entrar dos personas.</p></div>
      <div class="hg-sec"><span class="tag">Estado</span><p>${{local:'Solo aquí',ok:'Sincronizado',sync:'Sincronizando',off:'Sin conexión',auth:'Sesión expirada'}[syncSt]}${outbox.length?' · '+outbox.length+' pendiente(s)':''}</p><p class="nota">${esc(link.base)} · eres ${esc(S.personas[link.p].n)}</p><button class="btn" id="hgSync">Sincronizar ahora</button></div>
      <div class="hg-sec"><button class="btn danger" id="hgOut">Desvincular este dispositivo</button><p class="nota">Los datos siguen en el servidor; aquí queda una copia local.</p></div>
      <div class="hg-err" id="hgErr"></div>`;
  }
}
const hgErr=m=>{const e=$('#hgErr');if(e)e.textContent=m||''};
$('#btnHogar').onclick=()=>{hogarRender();dH.showModal()};
$('#hgClose').onclick=()=>dH.close();
dH.addEventListener('click',async e=>{
  const id=e.target.id;
  if(id==='hgSync'){flush();return}
  if(id==='hgOut'){if(!confirm('¿Desvincular? Las operaciones pendientes sin sincronizar se perderían.'))return;
    link=null;outbox=[];localStorage.removeItem(LK);localStorage.removeItem(OB);setSync('local');hogarRender();return}
  if(id!=='hgCrear'&&id!=='hgUnir')return;
  const base=$('#hgBase').value.trim().replace(/\/$/,''),nombre=$('#hgNom').value.trim()||'Persona';
  if(!/^https?:\/\//.test(base)){hgErr('El servidor debe empezar con http:// o https://');return}
  e.target.disabled=true;hgErr('');
  try{
    if(id==='hgCrear'){
      link={base,token:null};
      const j=await api('/api/households',{method:'POST',body:JSON.stringify({nombre})});
      link={base,token:j.token,p:0,code:j.code};localStorage.setItem(LK,JSON.stringify(link));
      const ops=[],mk=(type,payload)=>ops.push({id:uid('o'),type,payload});
      const personas=S.personas.map((p,i)=>i===0?{...p,n:nombre}:p);
      mk('ajustes.set',{personas,pres:S.pres});
      let omitidos=0;
      S.gastos.filter(x=>!x._demo).forEach(g=>g.t==='pago'?mk('pago.add',{id:g.id,monto:g.monto,p:g.p,f:g.f}):mk('gasto.add',{id:g.id,desc:g.desc,monto:g.monto,cat:g.cat,p:g.p,div:g.div,f:g.f,...(g.icon?{icon:g.icon}:{})}));
      S.metas.filter(x=>!x._demo).forEach(m=>mk('meta.add',{id:m.id,nombre:m.nombre,objetivo:m.objetivo,ahorrado:m.ahorrado}));
      S.ingresos.filter(x=>!x._demo).forEach(x=>{if(x.p===0)mk('ingreso.set',{...x});else omitidos++});
      S.recurrentes.filter(x=>!x._demo).forEach(x=>{if(x.p===0)mk('recurrente.set',{...x});else omitidos++});
      S.favs.filter(x=>!x._demo).forEach(f=>mk('fav.add',f));
      outbox=ops;saveOutbox();hogarRender();await flush();hogarRender();if(omitidos)toast(`Se omitieron ${omitidos} registros de ${S.personas[1].n}; debe agregarlos desde su dispositivo.`);
    }else{
      const code=$('#hgCode').value.trim();if(!code){hgErr('Escribe el código');e.target.disabled=false;return}
      if(!S.demo&&(S.gastos.length||S.ingresos.length||S.recurrentes.length||S.metas.length||S.favs.length)&&!confirm('Tus datos locales se reemplazarán por los del hogar. ¿Continuar?')){e.target.disabled=false;return}
      link={base,token:null};
      const j=await api('/api/join',{method:'POST',body:JSON.stringify({code,nombre})});
      link={base,token:j.token,p:j.p,code:j.code};localStorage.setItem(LK,JSON.stringify(link));outbox=[];saveOutbox();
      adopt(j.state);setSync('ok');hogarRender();
    }
  }catch(err){
    if(!(link&&link.token))link=null;
    hgErr(err.status?err.message:'No se pudo conectar con el servidor ('+base+')');
    hogarRender();hgErr(err.status?err.message:'No se pudo conectar con el servidor');
  }
});

/* ---------- fondo vivo: dos cuerpos, uno por persona ---------- */
const cv=$('#bg'),gl=cv.getContext('webgl',{antialias:false,alpha:false});let uRes,uT,uA,uB;
if(gl){
  const vs='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs=`precision highp float;uniform vec2 u_res;uniform float u_t;uniform vec3 u_A;uniform vec3 u_B;
  void main(){vec2 uv=gl_FragCoord.xy/u_res;vec2 p=(uv*2.-1.)*vec2(u_res.x/u_res.y,1.);
    p+=.04*vec2(sin(p.y*3.1+u_t*.7),cos(p.x*2.7+u_t*.6));
    vec2 dA=p-u_A.xy,dB=p-u_B.xy;float fA=u_A.z*u_A.z/max(dot(dA,dA),1e-4),fB=u_B.z*u_B.z/max(dot(dB,dB),1e-4),f=fA+fB;
    vec3 cA=vec3(1.,.478,.349),cB=vec3(.718,.631,1.),col=(cA*fA+cB*fB)/f;
    vec3 bg=mix(vec3(.078,.055,.141),vec3(.11,.075,.2),uv.y);
    float m=smoothstep(.96,1.04,f),halo=smoothstep(.3,1.,f)*(1.-m);
    vec3 c=bg+col*halo*.16;c=mix(c,bg+(col*(.7+.25*smoothstep(1.,3.,f))-bg)*.5,m);
    float g=fract(sin(dot(gl_FragCoord.xy+fract(u_t)*91.,vec2(12.9898,78.233)))*43758.5453);c+=(g-.5)*.025;gl_FragColor=vec4(c,1.);}`;
  const mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
  const pr=gl.createProgram();gl.attachShader(pr,mk(gl.VERTEX_SHADER,vs));gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const l=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
  uRes=gl.getUniformLocation(pr,'u_res');uT=gl.getUniformLocation(pr,'u_t');uA=gl.getUniformLocation(pr,'u_A');uB=gl.getUniformLocation(pr,'u_B');
}
function sizeBg(){cv.width=Math.round(innerWidth*.5);cv.height=Math.round(innerHeight*.5);if(gl)gl.viewport(0,0,cv.width,cv.height)}
sizeBg();addEventListener('resize',sizeBg);
let tgA=[-.3,.5,.25],tgB=[.3,.5,.25];const curA=[...tgA],curB=[...tgB];
function bgTarget(){
  const pa=pagado(),tp=pa[0]+pa[1]||1,sa=pa[0]/tp,asp=innerWidth/innerHeight,x=Math.min(.5,asp*.5);
  tgA=[-x,.5,.17+.2*sa];tgB=[x,.5,.17+.2*(1-sa)];
}
let last=0;
function frame(t){
  const dt=Math.min(100,t-last||16);last=t;const k=1-Math.exp(-dt/260),T=t*.001,off=scrollY/innerHeight*.9;
  for(let i=0;i<3;i++){curA[i]+=(tgA[i]-curA[i])*k;curB[i]+=(tgB[i]-curB[i])*k}
  if(gl){gl.uniform2f(uRes,cv.width,cv.height);gl.uniform1f(uT,REDUCE?0:T);
    gl.uniform3f(uA,curA[0]+Math.sin(T*.5)*.04,curA[1]+off+Math.cos(T*.65)*.03,curA[2]);
    gl.uniform3f(uB,curB[0]+Math.sin(T*.5+2)*.04,curB[1]+off+Math.cos(T*.65+2)*.03,curB[2]);
    gl.drawArrays(gl.TRIANGLES,0,3)}
  requestAnimationFrame(frame);
}


render(true);bgTarget();curA.splice(0,3,...tgA);curB.splice(0,3,...tgB);requestAnimationFrame(frame);
setSync(link?'sync':'local');if(link)flush();
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js');

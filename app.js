'use strict';
const KEY='duo2-v1';
const CATS=['Hogar','Súper','Salidas','Transporte','Salud','Ocio','Otros'];
const PRES0={Hogar:450000,'Súper':300000,Salidas:120000,Transporte:90000,Salud:60000,Ocio:80000,Otros:50000};
const REDUCE=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clp=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(Math.round(n));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const hoy=()=>iso(new Date());
const COL=['var(--a)','var(--b)'];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
function esc(s){const d=document.createElement('div');d.textContent=s;return d.innerHTML}
const num=v=>+String(v).replace(/\D/g,'')||0;
const fmtIn=el=>el.addEventListener('input',()=>{const n=num(el.value);el.value=n?n.toLocaleString('es-CL'):''});

/* ---------- datos ---------- */
function demo(){
  const d=n=>{const x=new Date();x.setDate(x.getDate()-n);return iso(x)};
  return {personas:[{n:'Ana',i:1800000},{n:'Tomás',i:1200000}],pres:{...PRES0},
    gastos:[
      {id:uid(),t:'g',desc:'Arriendo',monto:420000,cat:'Hogar',p:0,div:'prop',f:d(12)},
      {id:uid(),t:'g',desc:'Súper semanal',monto:68500,cat:'Súper',p:1,div:'igual',f:d(9)},
      {id:uid(),t:'g',desc:'Cena Barrio Italia',monto:42000,cat:'Salidas',p:0,div:'igual',f:d(7)},
      {id:uid(),t:'g',desc:'Bencina',monto:35000,cat:'Transporte',p:1,div:'igual',f:d(5)},
      {id:uid(),t:'g',desc:'Internet + luz',monto:74000,cat:'Hogar',p:1,div:'prop',f:d(3)},
      {id:uid(),t:'g',desc:'Farmacia',monto:18900,cat:'Salud',p:0,div:'igual',f:d(1)}],
    metas:[{id:uid(),nombre:'Viaje al sur',objetivo:1500000,ahorrado:620000}],demo:true};
}
let S=load();
function load(){try{const r=JSON.parse(localStorage.getItem(KEY));if(r&&r.personas)return r}catch(e){}return demo()}
function save(){localStorage.setItem(KEY,JSON.stringify(S))}

const mesActual=()=>hoy().slice(0,7);
const delMes=()=>S.gastos.filter(g=>g.t==='g'&&g.f.startsWith(mesActual()));
function pesos(g){
  if(g.div==='prop'){const [a,b]=S.personas.map(p=>+p.i||0),t=a+b;if(t>0)return[a/t,b/t]}
  return[.5,.5];
}
function balance(){ // >0: B le debe a A
  let a=0;
  S.gastos.forEach(g=>{
    if(g.t==='pago'){a+=g.p===0?g.monto:-g.monto;return}
    a+=(g.p===0?g.monto:0)-g.monto*pesos(g)[0];
  });
  return a;
}
const pagado=()=>{const pa=[0,0];S.gastos.filter(g=>g.t==='g').forEach(g=>pa[g.p]+=g.monto);return pa};

/* ---------- animación de números ---------- */
function countTo(el,to,fmt=clp,dur=1100){
  const from=el._v??0;el._v=to;cancelAnimationFrame(el._raf);
  if(REDUCE||from===to){el.textContent=fmt(to);return}
  const t0=performance.now();
  const step=t=>{const k=clamp((t-t0)/dur),e=1-Math.pow(1-k,4);el.textContent=fmt(from+(to-from)*e);if(k<1)el._raf=requestAnimationFrame(step)};
  el._raf=requestAnimationFrame(step);
}

/* ---------- revelado por scroll ---------- */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.1});
function reveal(root){
  let i=0;root.querySelectorAll('.rv:not(.in)').forEach(el=>{
    if(el.getBoundingClientRect().top<innerHeight*.98){const d=(i++%7)*70;setTimeout(()=>el.classList.add('in'),30+d)}
    else{el.style.setProperty('--d','0ms');io.observe(el)}
  });
}
function replay(root){root.querySelectorAll('.rv').forEach(el=>{io.unobserve(el);el.classList.remove('in')});void root.offsetWidth;reveal(root)}

/* ---------- render ---------- */
let filt=null,view='resumen';
function render(anim){
  const rv=anim?'rv':'rv in';
  const [A,B]=S.personas,bal=balance(),abs=Math.abs(bal);
  $('#mesLbl').textContent=new Date().toLocaleDateString('es-CL',{month:'long',year:'numeric'})+' · balance';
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

  $('#cats').innerHTML=CATS.map(c=>{
    const its=mes.filter(g=>g.cat===c),v=its.reduce((s,g)=>s+g.monto,0),p=S.pres[c]||0;
    if(!v&&!p)return'';
    const over=p&&v>p;
    return `<div class="cat ${rv}" data-cat="${c}"><button class="cat-h" aria-expanded="false"><span>${c}<small>${its.length}</small></span><span class="m ${over?'over':''}">${clp(v)} / ${clp(p)}</span></button>
    <div class="bar"><i class="${over?'over':''}" style="--w:${p?Math.min(1,v/p):0}"></i></div>
    <div class="cat-body"><div><ul>${its.length?its.map(g=>`<li><span>${esc(g.desc)}</span><b>${clp(g.monto)}</b></li>`).join(''):'<li><span>Sin gastos</span></li>'}</ul></div></div></div>`;
  }).join('');

  renderMovs(rv);renderMetas(rv);bgTarget();
  reveal($('#v-'+view));
}
function diaLbl(f){
  if(f===hoy())return'Hoy';const y=new Date();y.setDate(y.getDate()-1);if(f===iso(y))return'Ayer';
  return new Date(f+'T12:00').toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short'});
}
function renderMovs(rv){
  const [A,B]=S.personas;
  $('#filt').innerHTML=[['Todos',null],[A.n,0],[B.n,1]].map(([n,v])=>`<button class="chip ${filt===v?'on':''}" data-f="${v}">${esc(n)}</button>`).join('');
  const lista=S.gastos.filter(g=>filt===null||g.p===filt).sort((x,y)=>y.f.localeCompare(x.f)||0);
  if(!lista.length){$('#movs').innerHTML='<p class="vacio">Sin movimientos todavía. Toca + para agregar el primero.</p>';return}
  let out='',last='';
  lista.forEach(g=>{
    if(g.f!==last){out+=`<div class="day ${rv}">${diaLbl(g.f)}</div>`;last=g.f}
    const p=S.personas[g.p];
    const sub=g.t==='pago'?`pago a ${esc(S.personas[1-g.p].n)}`:`${g.cat} · ${g.div==='prop'?'proporcional':'50/50'}`;
    out+=`<div class="mov ${rv}${g.id===fresh?' fresh':''}" data-id="${g.id}"><span class="del">QUITAR</span><div class="mv-in"><div class="av" style="color:${COL[g.p]};border-color:${COL[g.p]}">${esc((p.n[0]||'?').toUpperCase())}</div>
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

/* ---------- navegación ---------- */
const tabs=$('#tabs');
function go(v){
  if(v===view)return;
  const doIt=()=>{
    view=v;$$('.view').forEach(x=>x.hidden=x.id!=='v-'+v);
    $$('#tabs button').forEach((b,i)=>{b.classList.toggle('on',b.dataset.v===v);if(b.dataset.v===v)tabs.style.setProperty('--i',i)});
    scrollTo(0,0);replay($('#v-'+v));syncMini();
  };
  doIt();
}
$$('#tabs button').forEach(b=>b.onclick=()=>go(b.dataset.v));

const mini=$('#mini');let heroOut=false;
new IntersectionObserver(([e])=>{heroOut=!e.isIntersecting&&e.boundingClientRect.top<0;syncMini()},{threshold:0}).observe($('#hero'));
function syncMini(){mini.classList.toggle('on',heroOut&&view==='resumen')}

/* acordeón de categorías, filtros */
document.addEventListener('click',e=>{
  const h=e.target.closest('.cat-h');
  if(h){const c=h.parentElement;c.classList.toggle('open');h.setAttribute('aria-expanded',c.classList.contains('open'))}
  const f=e.target.closest('[data-f]');
  if(f){filt=f.dataset.f==='null'?null:+f.dataset.f;renderMovs('rv in')}
  const del=e.target.closest('[data-del]');
  if(del)quitar(del.dataset.del);
});

/* ---------- quitar con deshacer + swipe ---------- */
let undo=null,toastT;
function toast(msg,action,fn){
  const t=$('#toast');t.innerHTML=`<span>${msg}</span>${action?`<button>${action}</button>`:''}`;t.classList.add('on');
  if(action)t.querySelector('button').onclick=()=>{fn();t.classList.remove('on')};
  clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),5000);
}
function quitar(id){
  const i=S.gastos.findIndex(g=>g.id===id);if(i<0)return;
  const [g]=S.gastos.splice(i,1);undo={g,i};save();render(false);
  toast('Movimiento quitado','Deshacer',()=>{S.gastos.splice(undo.i,0,undo.g);save();render(false)});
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

/* ---------- hoja: nuevo gasto ---------- */
let sel={cat:'Súper',p:0,div:'igual'};
const dG=$('#dGasto'),inM=$('#inMonto');fmtIn(inM);fmtIn($('#inSaldo'));fmtIn($('#inObj'));
function pintaHoja(){
  $('#chCat').innerHTML=CATS.map(c=>`<button type="button" class="chip ${sel.cat===c?'on':''}" data-c="${c}">${c}</button>`).join('');
  $('#sgPay').innerHTML=S.personas.map((p,i)=>`<button type="button" data-p="${i}" class="${sel.p===i?'on':''}"><i style="background:${COL[i]}"></i>${esc(p.n)}</button>`).join('');
  $$('#sgDiv button').forEach(b=>b.classList.toggle('on',b.dataset.v===sel.div));
  const m=num(inM.value),w=pesos({div:sel.div});
  $('#pv').innerHTML=m?`Le corresponde a ${esc(S.personas[0].n)} <b>${clp(m*w[0])}</b> y a ${esc(S.personas[1].n)} <b>${clp(m*w[1])}</b>`:'';
}
dG.addEventListener('click',e=>{
  const c=e.target.closest('[data-c]'),p=e.target.closest('[data-p]'),d=e.target.closest('#sgDiv button');
  if(c)sel.cat=c.dataset.c;if(p)sel.p=+p.dataset.p;if(d)sel.div=d.dataset.v;if(c||p||d)pintaHoja();
});
inM.addEventListener('input',pintaHoja);
$('#fab').onclick=()=>{$('#fGasto').reset();sel={cat:'Súper',p:0,div:'igual'};pintaHoja();dG.showModal();setTimeout(()=>inM.focus(),350)};
$('#fGasto').addEventListener('submit',e=>{
  e.preventDefault();if(e.submitter.value==='cancel'){dG.close();return}
  const f=e.target,monto=num(inM.value);if(!monto){inM.focus();return}
  const from=$('#btnGuardar').getBoundingClientRect();
  const g={id:uid(),t:'g',desc:f.desc.value.trim()||sel.cat,monto,cat:sel.cat,p:sel.p,div:sel.div,f:hoy()};
  S.demo=false;S.gastos.push(g);save();dG.close();fresh=g.id;render(false);volar(from,sel.p);setTimeout(()=>fresh=null,2000);
});
let fresh=null;
function volar(from,p){
  if(REDUCE)return;
  const to=$('#tabs button[data-v="movs"]').getBoundingClientRect(),el=document.createElement('div');el.className='paper';
  el.style.background=COL[p].replace('var(--a)','#FF7A59').replace('var(--b)','#B7A1FF');
  el.style.left=from.left+from.width/2-22+'px';el.style.top=from.top+'px';document.body.appendChild(el);
  const dx=to.left+to.width/2-(from.left+from.width/2),dy=to.top-from.top;
  el.animate([{transform:'translate(0,0) rotate(0) scale(1.2)',opacity:1},{transform:`translate(${dx*.4}px,${dy*.6-90}px) rotate(-18deg) scale(1)`,opacity:1,offset:.45},{transform:`translate(${dx}px,${dy}px) rotate(12deg) scale(.2)`,opacity:.4}],{duration:900,easing:'cubic-bezier(.5,0,.3,1)'}).onfinish=()=>{el.remove();tabs.classList.remove('pulse');void tabs.offsetWidth;tabs.classList.add('pulse')};
}

/* ---------- saldar, sello ---------- */
function sello(txt){const s=$('#stamp');$('#stampTxt').textContent=txt;s.classList.remove('show');void s.offsetWidth;s.classList.add('show')}
$('#btnSaldar').onclick=()=>{
  const f=$('#fSaldar'),bal=balance();
  f.de.innerHTML=S.personas.map((p,i)=>`<option value="${i}">${esc(p.n)}</option>`).join('');
  f.de.value=bal>0?1:0;$('#inSaldo').value=Math.round(Math.abs(bal)).toLocaleString('es-CL');$('#dSaldar').showModal();
};
$('#fSaldar').addEventListener('submit',e=>{
  e.preventDefault();const d=$('#dSaldar');if(e.submitter.value==='cancel'){d.close();return}
  const f=e.target,m=num($('#inSaldo').value);if(!m)return;
  S.gastos.push({id:uid(),t:'pago',desc:'Pago entre nosotros',monto:m,p:+f.de.value,f:hoy()});save();d.close();render(false);
  if(Math.abs(balance())<1)setTimeout(()=>sello('A MANO'),250);
});

/* ---------- metas ---------- */
$('#btnMeta').onclick=()=>{$('#fMeta').reset();$('#dMeta').showModal()};
$('#fMeta').addEventListener('submit',e=>{
  e.preventDefault();const d=$('#dMeta');if(e.submitter.value==='cancel'){d.close();return}
  S.metas.push({id:uid(),nombre:e.target.nombre.value.trim(),objetivo:num($('#inObj').value),ahorrado:0});save();d.close();render(false);
});
document.addEventListener('submit',e=>{
  const id=e.target.dataset&&e.target.dataset.meta;if(!id)return;
  e.preventDefault();const m=S.metas.find(x=>x.id===id),antes=m.ahorrado>=m.objetivo;
  m.ahorrado+=num(e.target.querySelector('input').value);save();render(false);
  if(!antes&&m.ahorrado>=m.objetivo)setTimeout(()=>sello('LOGRADA'),300);
});

/* ---------- ajustes ---------- */
$('#btnAjustes').onclick=()=>{const f=$('#fAjustes');f.n0.value=S.personas[0].n;f.i0.value=S.personas[0].i||'';f.n1.value=S.personas[1].n;f.i1.value=S.personas[1].i||'';$('#dAjustes').showModal()};
$('#fAjustes').addEventListener('submit',e=>{
  e.preventDefault();const d=$('#dAjustes'),v=e.submitter.value,f=e.target;
  if(v==='cancel'){d.close();return}
  if(v==='reset'){if(!confirm('¿Borrar todos los datos de este dispositivo?'))return;S={personas:[{n:'Persona A',i:0},{n:'Persona B',i:0}],pres:{...PRES0},gastos:[],metas:[]};save();d.close();render(false);return}
  S.personas=[{n:f.n0.value.trim(),i:+f.i0.value||0},{n:f.n1.value.trim(),i:+f.i1.value||0}];save();d.close();render(false);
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
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js');

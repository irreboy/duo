'use strict';
/* Ambiente: celebraciones, números rojos y alertas de presupuesto. Todo configurable, por dispositivo (localStorage 'duo2-amb'). */
const Ambiente=(function(){
  const KEYA='duo2-amb',DEF={celebra:'normal',rojo:'sutil',alerta:'80',vibra:'on'};
  let A={...DEF};try{A={...DEF,...JSON.parse(localStorage.getItem(KEYA)||'{}')}}catch(_){}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const save=()=>localStorage.setItem(KEYA,JSON.stringify(A));
  const vib=p=>{if(A.vibra==='on'&&navigator.vibrate)try{navigator.vibrate(p)}catch(_){}};

  /* ---- papelitos: caen, se posan un momento en el borde inferior y se desvanecen ---- */
  let cv,cx,parts=[],raf=0,W=0,H=0;
  const COLS=['#FF7A59','#B7A1FF','#F6EEFF','#FF9E7F','#D3C6FF'];
  function ensure(){if(cv)return;cv=document.createElement('canvas');cv.id='fx';cv.setAttribute('aria-hidden','true');cv.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;z-index:60;pointer-events:none';document.body.appendChild(cv);cx=cv.getContext('2d');size();addEventListener('resize',size)}
  function size(){const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*d;cv.height=H*d;cx.setTransform(d,0,0,d,0,0)}
  function burst(n,originY,spread){
    for(let i=0;i<n;i++){const a=(Math.random()-.5)*spread,v=6+Math.random()*9;
      parts.push({x:W/2+(Math.random()-.5)*W*.6,y:originY,vx:Math.sin(a)*v*.7,vy:-Math.cos(a)*v*(.4+Math.random()),w:7+Math.random()*10,h:11+Math.random()*14,r:Math.random()*6.3,vr:(Math.random()-.5)*.3,c:COLS[i%COLS.length],g:.16+Math.random()*.1,rest:H-4-Math.random()*38,t:0,life:0})}
    if(!raf)raf=requestAnimationFrame(tick);
  }
  function tick(){
    cx.clearRect(0,0,W,H);
    parts=parts.filter(p=>{
      if(p.y<p.rest){p.vy+=p.g;p.vx*=.992;p.x+=p.vx+Math.sin((p.life+=.04)+p.r)*.6;p.y+=p.vy;p.r+=p.vr}
      else{p.y=p.rest;p.vx=p.vy=p.vr=0;p.t+=1}
      const a=p.t>70?Math.max(0,1-(p.t-70)/50):1;if(a<=0)return false;
      cx.save();cx.globalAlpha=a;cx.translate(p.x,p.y);cx.rotate(p.r);cx.fillStyle=p.c;cx.fillRect(-p.w/2,-p.h/2,p.w,p.h);cx.restore();return true});
    raf=parts.length?requestAnimationFrame(tick):0;if(!raf)cx.clearRect(0,0,W,H);
  }
  function celebrar(nivel){
    if(A.celebra==='off'||reduce)return;
    const lv=nivel||A.celebra;ensure();
    const n={sutil:40,normal:110,epica:200}[lv]||110;burst(n,H*.45,3.2);
    if(lv==='epica'){setTimeout(()=>burst(120,H*.3,4),380);setTimeout(()=>burst(90,H*.4,4),800)}
    vib(lv==='epica'?[40,60,40,60,120]:[40,40,60]);
  }

  /* ---- metas ---- */
  function metaCambio(nombre,antes,despues){
    if(despues>=100&&antes<100){
      if(A.celebra!=='off'){celebrar();setTimeout(()=>sello('LOGRADA'),250)}
      else toast(`Meta lograda: ${nombre}`);
      return}
    const hito=[75,50,25].find(h=>antes<h&&despues>=h);
    if(hito){toast(`${nombre}: ya van en el ${hito}%`);if(A.celebra!=='off')celebrar('sutil')}
  }

  /* ---- números rojos + alertas ---- */
  let prev=null;
  const bar=()=>document.getElementById('rojoBar');
  function sync(){
    if(typeof S==='undefined')return;
    const mes=delMes(),tot=mes.reduce((s,g)=>s+g.monto,0),pres=Object.values(S.pres).reduce((s,v)=>s+v,0);
    const planNeg=!!document.getElementById('planHero')&&document.getElementById('planHero').classList.contains('neg');
    const sobre=pres>0&&tot>pres,rojo=sobre||planNeg;
    document.body.classList.toggle('rojo-s',A.rojo!=='off'&&rojo);document.body.classList.toggle('rojo-m',A.rojo==='marcado'&&rojo);
    window.__redT=(A.rojo==='marcado'&&rojo)?1:0;
    const b=bar();
    if(b){
      if(A.rojo!=='off'&&rojo){
        const cats=[...new Set(mes.map(g=>g.cat))].map(c=>({c,v:mes.filter(g=>g.cat===c).reduce((s,g)=>s+g.monto,0),p:S.pres[c]||0})).filter(x=>x.p&&x.v>x.p).sort((x,y)=>(y.v-y.p)-(x.v-x.p));
        b.innerHTML=sobre?`Este mes van <b>${clp(tot-pres)}</b> sobre el presupuesto${cats.length?`. Lo que más se pasó: <b>${esc(cats[0].c)}</b>`:''}.`:'Los compromisos fijos superan los ingresos. Revisen el Plan o prueben un escenario.';
        b.hidden=false}else b.hidden=true}
    // alertas por categoría (solo cuando cruzan el umbral entre una actualización y la siguiente)
    const now={};[...new Set([...Object.keys(S.pres),...mes.map(g=>g.cat)])].forEach(c=>{const p=S.pres[c]||0;if(p>0)now[c]={v:mes.filter(g=>g.cat===c).reduce((s,g)=>s+g.monto,0),p}});
    if(prev&&A.alerta!=='off'){
      for(const c in now){const x=now[c],o=prev[c],ratio=x.v/x.p,before=o?o.v/o.p:0,th=A.alerta==='100'?[1]:[.8,1];
        const cruzo=th.filter(t=>before<t&&ratio>=t).pop();
        if(cruzo){toast(cruzo>=1?`${c} se pasó de su tope: ${clp(x.v)} de ${clp(x.p)}`:`${c} va en ${Math.round(ratio*100)}% de su tope (${clp(x.v)} de ${clp(x.p)})`);vib(cruzo>=1?[80,50,80]:[40]);break}}
    }
    prev=now;
  }

  /* ---- panel en Ajustes ---- */
  function pintaPanel(){document.querySelectorAll('[data-amb]').forEach(g=>g.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===A[g.dataset.amb])))}
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-amb] button');if(b){A[b.closest('[data-amb]').dataset.amb]=b.dataset.v;save();pintaPanel();sync();return}
    if(e.target.closest('#ambProbar')){if(A.celebra==='off'){toast('Las celebraciones están apagadas');return}celebrar();setTimeout(()=>sello('LOGRADA'),250)}
  });
  document.getElementById('btnAjustes')&&document.getElementById('btnAjustes').addEventListener('click',pintaPanel);
  pintaPanel();
  const _r=render;render=function(a){_r(a);sync()};sync();
  return {metaCambio,celebrar,sync,get ajustes(){return {...A}}};
})();

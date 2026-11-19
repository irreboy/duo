'use strict';
/* Tendencia de 6 meses y cierre de mes (escenas con scroll-snap). Globales de app.js: S, D, clp, esc, gIc, catIc, countTo, REDUCE. */
const mesNom=(m,larga)=>new Date(m+'-15T12:00').toLocaleDateString('es-CL',{month:larga?'long':'short'}).replace('.','');
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
function mesCierre(){const hoyM=new Date().toISOString().slice(0,7),ant=D.mesAnterior(hoyM);
  return S.gastos.some(g=>g.t==='g'&&g.f.startsWith(ant))?ant:hoyM}
function renderTendencia(){
  const box=$('#tendencia');if(!box)return;
  const hoyM=new Date().toISOString().slice(0,7),t=D.tendencia(S,hoyM,6),mx=Math.max(1,...t.map(x=>Math.max(x.total,x.presupuesto)));
  const pres=t[5].presupuesto,cm=mesCierre(),hay=S.gastos.some(g=>g.t==='g');
  box.innerHTML=`<div class="trend-bars" role="img" aria-label="Gasto de los últimos 6 meses">${t.map((x,i)=>{
    const h=Math.max(2,x.total/mx*100),over=pres&&x.total>x.presupuesto;
    return `<div class="tb${i===5?' now':''}"><b>${x.total?clp(x.total).replace('$',''):''}</b><div class="tcol"><i class="${over?'over':''}" style="--h:${h}%"></i></div><span>${cap(mesNom(x.mes))}</span></div>`}).join('')}<u class="tpres" style="bottom:calc(${pres/mx*100}% * .62 + 22px)" title="Presupuesto"></u></div>
   ${hay?`<button class="btn pri" id="btnCierre">Ver cierre de ${esc(mesNom(cm,true))}${cm===hoyM?' (en curso)':''}</button>`:'<p class="nota">Cuando registren gastos verás aquí la tendencia y el cierre del mes.</p>'}`;
}
function slides(c){
  const A=S.personas[0].n,B=S.personas[1].n,pp=c.pagoPor,tp=pp[0]+pp[1]||1,mn=cap(mesNom(c.mes,true)),bal=c.balanceMes,abs=Math.abs(bal);
  const deu=bal>0?B:A,acr=bal>0?A:B,cmp=c.deltaPct==null?'Primer mes con datos.':(c.deltaPct>=0?'+':'−')+Math.abs(c.deltaPct)+'% frente a '+mesNom(D.mesAnterior(c.mes),true)+'.';
  const out=[];
  out.push(`<section class="cs"><div class="cs-in"><span class="k">${mn}</span><div class="big" data-count="${c.total}">$0</div><p>${c.n} gasto${c.n===1?'':'s'} entre los dos. ${cmp}</p>${c.presupuesto?`<p class="sub">${c.usoPct}% de los ${clp(c.presupuesto)} presupuestados.</p>`:''}</div></section>`);
  if(c.top.length)out.push(`<section class="cs"><div class="cs-in"><span class="k">Dónde se fue</span><h3>${esc(c.top[0].cat)}</h3><div class="big sm">${clp(c.top[0].total)}</div><div class="ctop">${c.top.map(x=>`<div>${catIc(x.cat,30)}<span>${esc(x.cat)}</span><b>${clp(x.total)}</b><i style="--w:${x.total/c.top[0].total}"></i></div>`).join('')}</div></div></section>`);
  out.push(`<section class="cs"><div class="cs-in"><span class="k">Presupuesto</span>${c.pasadas.length?`<h3>Se pasaron en ${c.pasadas.length===1?'una categoría':c.pasadas.length+' categorías'}</h3><div class="ctop">${c.pasadas.map(x=>`<div>${catIc(x.cat,30)}<span>${esc(x.cat)}</span><b class="neg">+${clp(x.exceso)}</b></div>`).join('')}</div>`:'<h3>Nadie se pasó de ningún tope.</h3><p>Todas las categorías quedaron dentro de su presupuesto.</p>'}</div></section>`);
  out.push(`<section class="cs"><div class="cs-in"><span class="k">Quién puso más</span><h3>${pp[0]>=pp[1]?esc(A):esc(B)}</h3><div class="csplit"><i style="--w:${pp[0]/tp*100}%" class="a"></i><i style="--w:${pp[1]/tp*100}%" class="b"></i></div><div class="clbl"><span><s class="dA"></s>${esc(A)} ${clp(pp[0])}</span><span><s class="dB"></s>${esc(B)} ${clp(pp[1])}</span></div><p>${abs<1?'Quedaron a mano en este mes.':`<b>${esc(deu)}</b> le debe a <b>${esc(acr)}</b> ${clp(abs)} por lo de ${esc(mn.toLowerCase())}.`}</p></div></section>`);
  if(c.mayor)out.push(`<section class="cs"><div class="cs-in"><span class="k">El gasto más grande</span><div class="mayor">${gIc({t:'g',cat:c.mayor.cat,icon:c.mayor.icon},72)}</div><h3>${esc(c.mayor.desc)}</h3><div class="big sm">${clp(c.mayor.monto)}</div><p>Lo pagó ${esc(S.personas[c.mayor.p].n)}.</p></div></section>`);
  out.push(`<section class="cs fin"><div class="cs-in"><div class="cseal"><span>${abs<1?'A MANO':'MES CERRADO'}</span></div><button class="btn pri" id="cClose">Listo</button></div></section>`);
  return out.join('');
}
function abrirCierre(){
  const c=D.cierreMes(S,mesCierre()),d=$('#dCierre');
  $('#cierreBody').innerHTML=slides(c);d.showModal();$('#cierreBody').scrollTop=0;
  const io2=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');const b=e.target.querySelector('[data-count]');if(b&&!b._d){b._d=1;countTo(b,+b.dataset.count,clp,1300)}}}),{root:$('#cierreBody'),threshold:.55});
  $$('#cierreBody .cs').forEach(x=>io2.observe(x));
}
document.addEventListener('click',e=>{
  if(e.target.closest('#btnCierre'))abrirCierre();
  if(e.target.closest('#cClose'))$('#dCierre').close();
});
const _r=render;render=function(a){_r(a);renderTendencia()};
renderTendencia();

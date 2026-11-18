/* UI del módulo Cine. El catálogo remoto TMDB se conectará mediante el servidor. */
'use strict';
let cineFiltro='pendiente';
const cineActor=()=>link?link.p:0;
const cineOn=()=>S.modulos&&S.modulos.cine&&S.modulos.cine[cineActor()];
const cinePoster=x=>x.poster?`<img src="https://image.tmdb.org/t/p/w342${esc(x.poster)}" alt="" loading="lazy">`:`<span>${esc(x.titulo.slice(0,1).toUpperCase())}</span>`;

function renderModulos(){
  const t=$('[data-module-toggle="cine"]'),card=$('[data-module="cine"]');if(!t||!card)return;
  t.checked=!!cineOn();card.classList.toggle('off',!cineOn());
}
function cineCard(x){
  const p=cineActor(),quiero=x.ganas.includes(p),ambos=x.ganas.length===2,r=x.rating[p];
  return `<article class="cine-card rv in" data-cine-id="${esc(x.id)}"><div class="cine-poster">${cinePoster(x)}<span class="cine-kind">${x.tipo==='serie'?'SERIE':'PELÍCULA'}</span></div><div class="cine-copy"><div><span class="tag">${x.anio||'Sin año'} · ${x.estado==='vista'?'vista':x.estado==='elegida'?'elegida':'por ver'}</span><h2>${esc(x.titulo)}</h2>${x.sinopsis?`<p>${esc(x.sinopsis)}</p>`:''}</div><div class="cine-people"><span class="${x.ganas.includes(0)?'on':''}">${esc(S.personas[0].n)}</span><span class="${x.ganas.includes(1)?'on':''}">${esc(S.personas[1].n)}</span>${ambos?'<b>LOS DOS</b>':''}</div><div class="cine-actions"><button class="cine-want ${quiero?'on':''}" data-cine-action="ganas">${quiero?'♥ Quiero verla':'♡ Quiero verla'}</button><button data-cine-action="elegir">${x.estado==='elegida'?'Elegida':'Elegir'}</button><button data-cine-action="vista">${x.estado==='vista'?'Volver a pendientes':'Ya la vimos'}</button></div>${x.estado==='vista'?`<div class="cine-rate" aria-label="Tu calificación">${[1,2,3,4,5].map(n=>`<button data-cine-rate="${n}" class="${r>=n?'on':''}" aria-label="${n} estrellas">★</button>`).join('')}</div>`:''}</div></article>`;
}
function renderCine(){
  if(!$('#cineLista'))return;D.normalizeState(S);renderModulos();
  const elegida=S.cine.find(x=>x.estado==='elegida');
  $('#cineElegida').innerHTML=elegida?`<button class="cine-pick rv in" data-jump-cine="${esc(elegida.id)}"><span>ESTA NOCHE</span><strong>${esc(elegida.titulo)}</strong><small>${elegida.ganas.length===2?'Los dos quieren verla':'Ya está elegida'}</small></button>`:'';
  const list=S.cine.filter(x=>cineFiltro==='todas'||(cineFiltro==='pendiente'?x.estado!=='vista':x.estado==='vista'));
  $('#cineLista').innerHTML=list.length?list.map(cineCard).join(''):`<div class="cine-empty"><span>◌</span><h2>${cineFiltro==='vista'?'Aún no han marcado ninguna como vista.':'Su cartelera está vacía.'}</h2><p>Agreguen una película o serie y decidan juntos.</p></div>`;
  $$('#cineFiltros button').forEach(b=>b.classList.toggle('on',b.dataset.cf===cineFiltro));
}

$('[data-open-module="cine"]').onclick=()=>cineOn()?go('cine'):toast('Activa Cine para mostrar este módulo');
$('[data-module-toggle="cine"]').onchange=e=>{dispatch('modulo.set',{id:'cine',p:cineActor(),activo:e.target.checked});if(!e.target.checked&&view==='cine')go('mas')};
$('#cineBack').onclick=()=>go('mas');
$('#btnCine').onclick=()=>{$('#fCine').reset();$('#dCine').showModal()};
$('#fCine').addEventListener('submit',e=>{e.preventDefault();if(e.submitter&&e.submitter.value==='cancel'){$('#dCine').close();return}const f=e.currentTarget,pl={id:uid('film'),titulo:f.titulo.value.trim(),tipo:f.tipo.value,por:cineActor()};if(f.anio.value)pl.anio=+f.anio.value;if(dispatch('cine.add',pl)){$('#dCine').close();toast('Agregada a su cartelera')}});
$('#cineFiltros').onclick=e=>{const b=e.target.closest('[data-cf]');if(!b)return;cineFiltro=b.dataset.cf;renderCine()};
$('#cineLista').onclick=e=>{
  const card=e.target.closest('[data-cine-id]');if(!card)return;const id=card.dataset.cineId,x=S.cine.find(i=>i.id===id);if(!x)return;
  const rate=e.target.closest('[data-cine-rate]');if(rate){dispatch('cine.rating',{id,p:cineActor(),r:+rate.dataset.cineRate});return}
  const a=e.target.closest('[data-cine-action]');if(!a)return;
  if(a.dataset.cineAction==='ganas')dispatch('cine.ganas',{id,p:cineActor(),v:!x.ganas.includes(cineActor())});
  if(a.dataset.cineAction==='elegir')dispatch('cine.estado',{id,estado:x.estado==='elegida'?'pendiente':'elegida'});
  if(a.dataset.cineAction==='vista')dispatch('cine.estado',{id,estado:x.estado==='vista'?'pendiente':'vista'});
};
$('#cineElegida').onclick=e=>{const b=e.target.closest('[data-jump-cine]');if(!b)return;cineFiltro='todas';renderCine();requestAnimationFrame(()=>document.querySelector(`[data-cine-id="${CSS.escape(b.dataset.jumpCine)}"]`)?.scrollIntoView({behavior:REDUCE?'auto':'smooth'}))};
renderModulos();renderCine();

/* Cine: cartelera compartida y sala sincronizada. */
'use strict';
let cineHeroIndex=0;
const cineActor=()=>link?link.p:0;
const cineOn=()=>S.modulos&&S.modulos.cine&&S.modulos.cine[cineActor()];
let cineFound=[];
const cineSala0=()=>({estado:'inactiva',listos:[],inicio:null});
const cineNorm=x=>{if(!x.sala)x.sala=cineSala0();return x};
const cinePosterUrl=x=>x.poster?`https://image.tmdb.org/t/p/w780${esc(x.poster)}`:'';
const cineIcon=(name)=>({
  heart:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5a5.5 5.5 0 0 0 1.1-8.9Z"/></svg>',
  play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg>',
  check:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
  trash:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></svg>',
  star:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/></svg>'
}[name]||'');

function renderModulos(){
  const t=$('[data-module-toggle="cine"]'),card=$('[data-module="cine"]');if(!t||!card)return;
  t.checked=!!cineOn();card.classList.toggle('off',!cineOn());
}
function cineWantLabel(x){
  if(x.ganas.length===2)return `${S.personas[0].n} y ${S.personas[1].n} quieren verla`;
  if(x.ganas.length===1)return `${S.personas[x.ganas[0]].n} quiere verla`;
  return 'Todavía sin votos';
}
function cinePoster(x,hero=false){
  const url=cinePosterUrl(x),letter=esc(x.titulo.slice(0,1).toUpperCase());
  return url?`<img src="${url}" alt="" loading="lazy">`:`<span class="cine-letter" aria-hidden="true">${letter}</span><span class="cine-film-lines" aria-hidden="true"></span>`;
}
function cineHero(){
  const items=S.cine.slice().sort((a,b)=>({elegida:0,pendiente:1,vista:2}[a.estado]-{elegida:0,pendiente:1,vista:2}[b.estado])||b.ganas.length-a.ganas.length);
  const host=$('#cineHero');
  if(!items.length){
    host.className='cine-stage cine-stage-empty rv in';host.style.removeProperty('--cine-backdrop');
    host.innerHTML=`<div class="cine-empty-beam" aria-hidden="true"></div><div><h2>La cartelera empieza con una propuesta.</h2><p>Sumen esa película que siempre dicen que van a ver.</p><button class="btn pri" data-cine-add>Proponer la primera</button></div>`;return;
  }
  cineHeroIndex=((cineHeroIndex%items.length)+items.length)%items.length;const x=cineNorm(items[cineHeroIndex]),url=cinePosterUrl(x);
  host.className='cine-stage rv in';host.style.setProperty('--cine-backdrop',url?`url("${url}")`:'none');
  host.innerHTML=`<div class="cine-projector" aria-hidden="true"></div><div class="cine-hero-poster">${cinePoster(x,true)}</div><div class="cine-hero-copy"><span>${x.estado==='elegida'?'Próxima función':'En cartelera'}</span><h2>${esc(x.titulo)}</h2><p>${x.sinopsis?esc(x.sinopsis):`${x.tipo==='serie'?'Serie':'Película'}${x.anio?' · '+x.anio:''} · ${cineWantLabel(x)}`}</p><div class="cine-hero-actions">${x.estado==='elegida'?`<button class="btn pri" data-cine-room="${esc(x.id)}">${cineIcon('play')} Preparar sala</button>`:`<button class="btn" data-cine-choose="${esc(x.id)}">Elegir para esta noche</button>`}</div></div>${items.length>1?`<button class="cine-arrow prev" data-cine-slide="-1" aria-label="Título anterior">‹</button><button class="cine-arrow next" data-cine-slide="1" aria-label="Título siguiente">›</button><div class="cine-dots" aria-label="${cineHeroIndex+1} de ${items.length}">${items.map((_,i)=>`<button class="${i===cineHeroIndex?'on':''}" data-cine-dot="${i}" aria-label="Mostrar título ${i+1}"></button>`).join('')}</div>`:''}`;
}
function cineStats(){
  const vistas=S.cine.filter(x=>x.estado==='vista').length,votos=S.cine.reduce((n,x)=>n+x.ganas.length,0);
  $('#cineStats').innerHTML=`<div><strong>${S.cine.length}</strong><span>en cartelera</span></div><i></i><div><strong>${votos}</strong><span>votos juntos</span></div><i></i><div><strong>${vistas}</strong><span>vistas</span></div>`;
}
function cineSeat(p,listos){
  const listo=listos.includes(p),n=S.personas[p].n;
  return `<div class="cine-seat ${listo?'ready':''}" style="--seat:${p?'var(--b)':'var(--a)'}"><span class="cine-avatar">${esc(n.slice(0,1).toUpperCase())}${listo?`<i>${cineIcon('check')}</i>`:''}</span><strong>${esc(n)}</strong><small>${listo?'Listo para empezar':p===cineActor()?'Tu asiento':'Su asiento'}</small></div>`;
}
function cineSala(){
  const host=$('#cineSala'),x=S.cine.map(cineNorm).find(i=>i.sala.estado!=='inactiva');
  if(!x){host.hidden=true;host.innerHTML='';return}
  host.hidden=false;const me=cineActor(),listos=x.sala.listos||[],mine=listos.includes(me),waiting=x.sala.estado==='esperando';
  if(waiting){
    host.className='cine-sala waiting rv in';
    host.innerHTML=`<div class="cine-sala-head"><div><span>Preparando nuestra función</span><h2>Dos asientos, una misma historia.</h2></div><button data-cine-close="${esc(x.id)}">Salir</button></div><div class="cine-lobby"><div class="cine-lobby-film"><div class="cine-mini-poster">${cinePoster(x)}</div><div><span>Esta noche</span><strong>${esc(x.titulo)}</strong><small>${x.tipo==='serie'?'Serie':'Película'}${x.anio?' · '+x.anio:''}</small></div></div><div class="cine-seats">${cineSeat(0,listos)}<span class="cine-thread" aria-hidden="true"></span>${cineSeat(1,listos)}</div></div><p class="cine-wait-copy">${mine?`Esperando a ${esc(S.personas[me?0:1].n)}…`:'Cuando ambos estén listos, la función comienza sincronizada.'}</p><div class="cine-lobby-actions">${mine?'<span class="cine-ready-label">Tu asiento está listo</span>':`<button class="btn pri" data-cine-ready="${esc(x.id)}">${cineIcon('check')} Estoy listo</button>`}</div>`;
  }else{
    const left=Math.max(0,(x.sala.inicio||0)-Date.now()),elapsed=Math.max(0,Date.now()-(x.sala.inicio||Date.now()));
    host.className='cine-sala live rv in';
    host.innerHTML=left>0?`<div class="cine-countdown"><span>Prepárense para dar play</span><strong>${Math.max(1,Math.ceil(left/1000))}</strong><small>La función empieza para los dos</small></div><button class="cine-live-exit" data-cine-close="${esc(x.id)}">Cancelar función</button>`:`<div class="cine-now"><div class="cine-mini-poster">${cinePoster(x)}</div><div><span>Ahora están viendo</span><h2>${esc(x.titulo)}</h2><strong>${String(Math.floor(elapsed/60000)).padStart(2,'0')}:${String(Math.floor(elapsed/1000)%60).padStart(2,'0')}</strong></div></div><button class="cine-live-exit" data-cine-close="${esc(x.id)}">Terminar función</button>`;
  }
}
function cineRating(x){
  const r=x.rating[cineActor()]||0;
  return `<div class="cine-rate" aria-label="Tu calificación">${[1,2,3,4,5].map(n=>`<button data-cine-rate="${n}" class="${r>=n?'on':''}" aria-label="${n} estrellas">${cineIcon('star')}</button>`).join('')}</div>`;
}
function cineCard(x){
  cineNorm(x);const p=cineActor(),quiero=x.ganas.includes(p),ambos=x.ganas.length===2;
  return `<article class="cine-card" data-cine-id="${esc(x.id)}"><div class="cine-card-poster">${cinePoster(x)}<span>${x.tipo==='serie'?'Serie':'Película'}</span></div><div class="cine-card-body"><div><small>${x.anio||'Año sin definir'}</small><h3>${esc(x.titulo)}</h3>${x.sinopsis?`<p>${esc(x.sinopsis)}</p>`:''}</div><div class="cine-votes"><span class="${x.ganas.includes(0)?'on':''}">${esc(S.personas[0].n)}</span><span class="${x.ganas.includes(1)?'on':''}">${esc(S.personas[1].n)}</span>${ambos?'<b>Coincidencia</b>':''}</div><button class="cine-want ${quiero?'on':''}" data-cine-action="ganas">${cineIcon('heart')} ${quiero?'Quiero verla':'Votar'}</button><div class="cine-card-actions">${x.estado==='pendiente'?'<button data-cine-action="elegir">Elegir</button>':''}${x.estado==='elegida'?`<button data-cine-action="sala">${cineIcon('play')} Preparar sala</button><button data-cine-action="vista">Ya la vimos</button>`:''}${x.estado==='vista'?`<button data-cine-action="pendiente">Volver a cartelera</button>`:''}<button class="danger" data-cine-action="del" aria-label="Eliminar ${esc(x.titulo)}">${cineIcon('trash')}</button></div>${x.estado==='vista'?cineRating(x):''}</div></article>`;
}
function cineColumn(estado,id){
  const list=S.cine.filter(x=>x.estado===estado);$(id).innerHTML=list.length?list.map(cineCard).join(''):`<div class="cine-col-empty">${estado==='elegida'?'Elijan una historia para esta noche.':estado==='vista'?'Las que terminen aparecerán aquí.':'Propongan la primera película o serie.'}</div>`;
  $('#cineN'+estado[0].toUpperCase()+estado.slice(1)).textContent=list.length;
}
function renderCine(){
  if(!$('#cineTablero'))return;D.normalizeState(S);S.cine.forEach(cineNorm);renderModulos();cineHero();cineStats();cineSala();cineColumn('pendiente','#cinePendiente');cineColumn('elegida','#cineElegida');cineColumn('vista','#cineVista');
}

$('[data-open-module="cine"]').onclick=()=>cineOn()?go('cine'):toast('Activa Cine para mostrar este módulo');
$('[data-module-toggle="cine"]').onchange=e=>{dispatch('modulo.set',{id:'cine',p:cineActor(),activo:e.target.checked});if(!e.target.checked&&view==='cine')go('mas')};
$('#cineBack').onclick=()=>go('mas');
function cineRenderSearch(){
  const host=$('#cineSearch');host.innerHTML=cineFound.map((x,i)=>`<article class="cine-search-card"><div class="cine-search-poster">${x.poster?`<img src="https://image.tmdb.org/t/p/w185${esc(x.poster)}" alt="" loading="lazy">`:`<span>${esc(x.titulo.slice(0,1))}</span>`}</div><div><strong>${esc(x.titulo)}</strong><small>${x.tipo==='serie'?'Serie':'Película'}${x.anio?' · '+x.anio:''}</small>${x.sinopsis?`<p>${esc(x.sinopsis)}</p>`:''}</div><button class="btn compact" type="button" data-tmdb-add="${i}">Agregar</button></article>`).join('');
}
async function cineSearch(){
  const q=$('#cineQ').value.trim(),msg=$('#cineSearchMsg'),btn=$('#cineBuscar');if(q.length<2){msg.textContent='Escribe al menos 2 caracteres.';return}
  btn.disabled=true;btn.textContent='Buscando…';msg.textContent='';cineFound=[];cineRenderSearch();
  try{const base=(link&&link.base?link.base:window.DUO_API_BASE||'').replace(/\/$/,'');if(!base)throw new Error('Configura el servidor en Hogar para buscar en TMDB');const r=await fetch(`${base}/api/tmdb/search?q=${encodeURIComponent(q)}`);const j=await r.json();if(!r.ok)throw new Error(j.error||'No pudimos consultar TMDB');cineFound=j.results||[];cineRenderSearch();msg.textContent=cineFound.length?'':`No encontramos “${q}”. Puedes agregarla manualmente.`}
  catch(err){msg.textContent=err.message==='catálogo TMDB no configurado'?'Falta configurar la llave de TMDB en el servidor. Mientras tanto puedes agregarla manualmente.':err.message}
  finally{btn.disabled=false;btn.textContent='Buscar'}
}
$('#btnCine').onclick=()=>{$('#fCine').reset();cineFound=[];cineRenderSearch();$('#cineSearchMsg').textContent='';$('#dCine').showModal();setTimeout(()=>$('#cineQ').focus(),80)};
$('#cineBuscar').onclick=cineSearch;
$('#cineQ').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();cineSearch()}});
$('#cineSearch').onclick=e=>{const b=e.target.closest('[data-tmdb-add]');if(!b)return;const x=cineFound[+b.dataset.tmdbAdd];if(!x)return;const pl={id:uid('film'),titulo:x.titulo,tipo:x.tipo,por:cineActor(),tmdb:x.tmdb};if(x.anio)pl.anio=x.anio;if(x.poster)pl.poster=x.poster;if(x.sinopsis)pl.sinopsis=x.sinopsis;if(dispatch('cine.add',pl)){$('#dCine').close();toast('Agregada desde TMDB')}};
$('#fCine').addEventListener('submit',e=>{e.preventDefault();if(e.submitter&&e.submitter.value==='cancel'){$('#dCine').close();return}const f=e.currentTarget,titulo=f.titulo.value.trim();if(!titulo){toast('Escribe un título o búscalo en TMDB');return}const pl={id:uid('film'),titulo,tipo:f.tipo.value,por:cineActor()};if(f.anio.value)pl.anio=+f.anio.value;if(dispatch('cine.add',pl)){$('#dCine').close();toast('Agregada a su cartelera')}});
$('#cineHero').onclick=e=>{
  if(e.target.closest('[data-cine-add]')){$('#btnCine').click();return}
  const slide=e.target.closest('[data-cine-slide]');if(slide){cineHeroIndex+=+slide.dataset.cineSlide;cineHero();return}
  const dot=e.target.closest('[data-cine-dot]');if(dot){cineHeroIndex=+dot.dataset.cineDot;cineHero();return}
  const choose=e.target.closest('[data-cine-choose]');if(choose)dispatch('cine.estado',{id:choose.dataset.cineChoose,estado:'elegida'});
  const room=e.target.closest('[data-cine-room]');if(room)dispatch('cine.sala',{id:room.dataset.cineRoom,estado:'esperando'});
};
$('#cineTablero').onclick=e=>{
  const card=e.target.closest('[data-cine-id]');if(!card)return;const id=card.dataset.cineId,x=S.cine.find(i=>i.id===id);if(!x)return;
  const rate=e.target.closest('[data-cine-rate]');if(rate){dispatch('cine.rating',{id,p:cineActor(),r:+rate.dataset.cineRate});return}
  const a=e.target.closest('[data-cine-action]');if(!a)return;
  if(a.dataset.cineAction==='ganas')dispatch('cine.ganas',{id,p:cineActor(),v:!x.ganas.includes(cineActor())});
  if(a.dataset.cineAction==='elegir')dispatch('cine.estado',{id,estado:'elegida'});
  if(a.dataset.cineAction==='sala')dispatch('cine.sala',{id,estado:'esperando'});
  if(a.dataset.cineAction==='vista')dispatch('cine.estado',{id,estado:'vista'});
  if(a.dataset.cineAction==='pendiente')dispatch('cine.estado',{id,estado:'pendiente'});
  if(a.dataset.cineAction==='del'&&confirm(`¿Eliminar “${x.titulo}” de la cartelera?`))dispatch('cine.del',{id});
};
$('#cineSala').onclick=e=>{
  const ready=e.target.closest('[data-cine-ready]');if(ready)dispatch('cine.listo',{id:ready.dataset.cineReady,p:cineActor(),v:true,ahora:Date.now()+3000});
  const close=e.target.closest('[data-cine-close]');if(close)dispatch('cine.sala',{id:close.dataset.cineClose,estado:'inactiva'});
};
setInterval(()=>{const active=S.cine&&S.cine.some(x=>x.sala&&x.sala.estado==='en_vivo');if(active&&view==='cine')cineSala()},1000);
renderModulos();renderCine();

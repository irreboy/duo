'use strict';
/* Categorías propias del hogar (nombre + ícono). Compartidas: cualquiera de los dos las crea; se usan en gastos, recurrentes y presupuesto. */
(function(){
  const ICONS=['house','shopping-cart','zap','droplet','flame','wifi','fuel','pill','utensils','coffee','paw-print','dumbbell','bus','car','gift','shirt','clapperboard','plane','stethoscope','graduation-cap','bike','shopping-bag','baby','wrench','ticket','receipt','smartphone','piggy-bank','sparkles'];
  let ic='receipt';const d=document.getElementById('dCat'),f=document.getElementById('fCat');
  const grid=()=>{document.getElementById('icGrid').innerHTML=ICONS.map(n=>`<button type="button" class="icb${n===ic?' on':''}" data-ic="${n}" aria-label="${n}" aria-pressed="${n===ic}">${lu(n,34)}</button>`).join('')};
  const propias=()=>{const l=S.categorias||[];document.getElementById('catPropias').innerHTML=l.length?`<div class="lbl">Tus categorías</div><div class="chips">${l.map(c=>`<span class="chip">${lu(c.ic,18)}${esc(c.n)}<button type="button" class="xc" data-delcat="${esc(c.id)}" aria-label="Quitar ${esc(c.n)}">×</button></span>`).join('')}</div>`:''};
  function abrir(){f.reset();ic='receipt';grid();propias();document.getElementById('catErr').textContent='';d.showModal();f.n.focus()}
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-newcat]')){abrir();return}
    const b=e.target.closest('#icGrid [data-ic]');if(b){ic=b.dataset.ic;grid();return}
    const x=e.target.closest('[data-delcat]');if(x){const c=S.categorias.find(k=>k.id===x.dataset.delcat);
      if(c&&confirm(`¿Quitar la categoría "${c.n}"? Los gastos que ya la usan se conservan.`)){dispatch('cat.del',{id:c.id});propias();if(typeof pintaHoja==='function')pintaHoja()}}
  });
  f.addEventListener('submit',e=>{
    e.preventDefault();if(e.submitter.value==='cancel'){d.close();return}
    const n=f.n.value.trim(),id=uid('c');if(!n)return;
    const before=S.categorias.length;if(!dispatch('cat.add',{id,n,ic}))return;
    if(S.categorias.length>before){sel.cat=n;sel.icon=null;d.close();pintaHoja();toast('Categoría creada')}
  });
  // si dispatch rechaza, app.js ya muestra el motivo en el toast
})();

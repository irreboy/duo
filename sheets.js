'use strict';
/* Hojas inferiores: arrastrar hacia abajo para cerrar (barra y contenido), tocar el fondo para cerrar. Cerrar = cancelar, nunca guarda. */
(function(){
  const REDUCE=matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('dialog.sheet').forEach(dlg=>{
    let st=null,tm=0;
    const setY=y=>{dlg.style.transform=y?`translateY(${y}px)`:'';dlg.style.setProperty('--dim',Math.max(0,1-y/Math.max(240,dlg.offsetHeight*.7)))};
    const settle=close=>{
      if(!dlg.open)return;
      dlg.style.transition=REDUCE?'none':'transform .28s cubic-bezier(.2,.9,.2,1)';
      clearTimeout(tm);
      if(close){setY(dlg.offsetHeight+40);tm=setTimeout(()=>{dlg.close();dlg.style.transition='';setY(0)},REDUCE?0:260)}
      else{setY(0);tm=setTimeout(()=>dlg.style.transition='',300)}
    };
    const start=(y,t)=>{clearTimeout(tm);st={y0:y,t0:performance.now(),dy:0,on:false,t};dlg.style.transition='none'};
    const move=(y,e)=>{if(!st)return;const dy=y-st.y0;
      if(!st.on){if(dy>6&&(st.t==='grab'||dlg.scrollTop<=0))st.on=true;else{if(dy<-6)st=null;return}}
      if(e.cancelable)e.preventDefault();st.dy=Math.max(0,dy);setY(st.dy)};
    const end=()=>{if(!st)return;const s=st;st=null;if(!s.on){dlg.style.transition='';return}
      const v=s.dy/Math.max(1,performance.now()-s.t0);settle(s.dy>Math.min(140,dlg.offsetHeight*.28)||(s.dy>70&&v>.6))};
    // barra y cabecera: puntero (mouse y touch)
    dlg.addEventListener('pointerdown',e=>{
      const zone=e.target.closest('.grab')||(e.target.closest('.kicker')&&e.target.closest('dialog')===dlg&&e.pointerType==='mouse'&&e.target.closest('.kicker').getBoundingClientRect().top-dlg.getBoundingClientRect().top<70);
      if(!zone||e.button>0||e.pointerType==='touch')return;start(e.clientY,'grab');try{dlg.setPointerCapture(e.pointerId)}catch(_){}});
    dlg.addEventListener('pointermove',e=>{if(st&&e.pointerType!=='touch')move(e.clientY,e)});
    dlg.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')end()});dlg.addEventListener('pointercancel',e=>{if(e.pointerType!=='touch')end()});
    // táctil: desde la barra o desde el contenido cuando ya está arriba del todo
    dlg.addEventListener('touchstart',e=>{if(e.touches.length!==1)return;const g=!!e.target.closest('.grab');
      if(!g&&(dlg.scrollTop>0||e.target.closest('.qa,.cgrid,input,select,textarea')))return;start(e.touches[0].clientY,g?'grab':'body')},{passive:true});
    dlg.addEventListener('touchmove',e=>move(e.touches[0].clientY,e),{passive:false});
    dlg.addEventListener('touchend',end);dlg.addEventListener('touchcancel',end);
    // tocar fuera de la hoja
    dlg.addEventListener('click',e=>{if(e.target!==dlg)return;const r=dlg.getBoundingClientRect();
      if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right)settle(true)});
    dlg.addEventListener('close',()=>{clearTimeout(tm);dlg.style.transition='';setY(0)});
  });
})();

/* Fila de atajos: arrastrar con mouse, rueda vertical -> horizontal, flechas y bordes difuminados */
(function(){
  const qa=document.getElementById('qa'),w=document.getElementById('qaw');if(!qa||!w)return;
  const L=w.querySelector('.l'),R=w.querySelector('.r');
  const sync=()=>{const max=qa.scrollWidth-qa.clientWidth,x=qa.scrollLeft,can=max>4;
    w.classList.toggle('fl',can&&x>4);w.classList.toggle('fr',can&&x<max-4);L.hidden=!(can&&x>4);R.hidden=!(can&&x<max-4)};
  qa.addEventListener('scroll',sync,{passive:true});addEventListener('resize',sync);
  new MutationObserver(()=>requestAnimationFrame(sync)).observe(qa,{childList:true});
  new MutationObserver(()=>{requestAnimationFrame(sync);setTimeout(sync,600)}).observe(document.getElementById('dGasto'),{attributes:true,attributeFilter:['open']});
  const go=d=>qa.scrollBy({left:d*qa.clientWidth*.75,behavior:'smooth'});L.onclick=()=>go(-1);R.onclick=()=>go(1);
  qa.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){qa.scrollBy({left:120,behavior:'smooth'});e.preventDefault()}if(e.key==='ArrowLeft'){qa.scrollBy({left:-120,behavior:'smooth'});e.preventDefault()}});
  qa.addEventListener('wheel',e=>{if(qa.scrollWidth<=qa.clientWidth)return;if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){qa.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
  let d=null,moved=false;
  qa.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button>0)return;d={x:e.clientX,sl:qa.scrollLeft,id:e.pointerId};moved=false});
  qa.addEventListener('pointermove',e=>{if(!d)return;const dx=e.clientX-d.x;
    if(!moved&&Math.abs(dx)>5){moved=true;qa.classList.add('dragging');try{qa.setPointerCapture(d.id)}catch(_){}}
    if(moved)qa.scrollLeft=d.sl-dx});
  const up=()=>{if(!d)return;d=null;qa.classList.remove('dragging');setTimeout(()=>moved=false,0)};
  qa.addEventListener('pointerup',up);qa.addEventListener('pointercancel',up);
  qa.addEventListener('click',e=>{if(moved){e.stopPropagation();e.preventDefault()}},true);
  qa.addEventListener('dragstart',e=>e.preventDefault());
  sync();
})();


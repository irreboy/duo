const test=require('node:test');const assert=require('node:assert/strict');
const D=require('../../domain.js');require('../../mod-cine-domain.js');
const op=(id,type,payload)=>({id,type,payload});const st=()=>D.emptyState([{n:'Ana',i:0},{n:'Tomás',i:0}]);

test('Cine parte activo y agrega un título compartido validado',()=>{
  const s=st();assert.deepEqual(s.modulos.cine,[true,true]);assert.deepEqual(s.cine,[]);
  const r=D.applyOps(s,[op('oc001','cine.add',{id:'film01',titulo:'Arrival',tipo:'pelicula',anio:2016,tmdb:329865,poster:'/xY.jpg',sinopsis:'Una lingüista intenta comunicarse.',por:0})]);
  assert.equal(r[0].status,'applied');assert.equal(s.cine[0].estado,'pendiente');assert.deepEqual(s.cine[0].ganas,[]);assert.deepEqual(s.cine[0].rating,[null,null]);
});

test('Cine evita duplicados por TMDB y mantiene una sola elegida',()=>{
  const s=st();D.applyOps(s,[op('oc101','cine.add',{id:'film11',titulo:'Arrival',tipo:'pelicula',tmdb:329865,por:0}),op('oc102','cine.add',{id:'film12',titulo:'Dune',tipo:'pelicula',tmdb:438631,por:1})]);
  assert.equal(D.applyOps(s,[op('oc103','cine.add',{id:'film13',titulo:'Arrival otra',tipo:'pelicula',tmdb:329865,por:1})])[0].status,'error');
  D.applyOps(s,[op('oc104','cine.estado',{id:'film11',estado:'elegida'}),op('oc105','cine.estado',{id:'film12',estado:'elegida'})]);
  assert.equal(s.cine.find(x=>x.id==='film11').estado,'pendiente');assert.equal(s.cine.find(x=>x.id==='film12').estado,'elegida');
});

test('cada persona guarda sus ganas y calificación',()=>{
  const s=st();D.applyOps(s,[op('oc201','cine.add',{id:'film21',titulo:'Past Lives',tipo:'pelicula',por:0}),op('oc202','cine.ganas',{id:'film21',p:0,v:true}),op('oc203','cine.ganas',{id:'film21',p:1,v:true}),op('oc204','cine.rating',{id:'film21',p:1,r:5})]);
  assert.deepEqual(s.cine[0].ganas,[0,1]);assert.deepEqual(s.cine[0].rating,[null,5]);
  D.applyOps(s,[op('oc205','cine.ganas',{id:'film21',p:0,v:false}),op('oc206','cine.nota',{id:'film21',texto:'Para verla el viernes'})]);
  assert.deepEqual(s.cine[0].ganas,[1]);assert.equal(s.cine[0].nota,'Para verla el viernes');
});

test('la sala espera a ambos y comienza con una hora compartida',()=>{
  const s=st();D.applyOps(s,[op('os001','cine.add',{id:'film41',titulo:'Her',tipo:'pelicula',por:0}),op('os002','cine.sala',{id:'film41',estado:'esperando'})]);
  assert.deepEqual(s.cine[0].sala,{estado:'esperando',listos:[],inicio:null});
  D.applyOps(s,[op('os003','cine.listo',{id:'film41',p:0,v:true,ahora:1000})]);
  assert.deepEqual(s.cine[0].sala,{estado:'esperando',listos:[0],inicio:null});
  D.applyOps(s,[op('os004','cine.listo',{id:'film41',p:1,v:true,ahora:2500})]);
  assert.deepEqual(s.cine[0].sala,{estado:'en_vivo',listos:[0,1],inicio:2500});
});

test('solo puede haber una sala activa y al cerrarla se reinicia',()=>{
  const s=st();D.applyOps(s,[op('os101','cine.add',{id:'film51',titulo:'Her',tipo:'pelicula',por:0}),op('os102','cine.add',{id:'film52',titulo:'Dune',tipo:'pelicula',por:1}),op('os103','cine.sala',{id:'film51',estado:'esperando'}),op('os104','cine.sala',{id:'film52',estado:'esperando'})]);
  assert.equal(s.cine[0].sala.estado,'inactiva');assert.equal(s.cine[1].sala.estado,'esperando');
  D.applyOps(s,[op('os105','cine.sala',{id:'film52',estado:'inactiva'})]);
  assert.deepEqual(s.cine[1].sala,{estado:'inactiva',listos:[],inicio:null});
});

test('Cine rechaza datos inválidos sin mutar',()=>{
  const s=st(),bad=[
    op('ob001','cine.add',{id:'f1',titulo:'',tipo:'pelicula',por:0}),
    op('ob002','cine.add',{id:'film31',titulo:'X',tipo:'video',por:0}),
    op('ob003','cine.add',{id:'film32',titulo:'X',tipo:'pelicula',poster:'https://otro.test/x',por:0}),
    op('ob004','cine.rating',{id:'noexiste',p:0,r:6})
  ];
  assert.deepEqual(D.applyOps(s,bad).map(x=>x.status),['error','error','error','error']);assert.deepEqual(s.cine,[]);
});

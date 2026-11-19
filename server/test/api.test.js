const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {buildApp}=require('../src/app');const {createFileRepo}=require('../src/repo');
const clientDir=path.resolve(__dirname,'..','..');
function mk(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'duo-'));return {dir,app:buildApp({repo:createFileRepo(dir),clientDir})}}
const post=(app,url,body,tok)=>app.inject({method:'POST',url,payload:body,headers:tok?{authorization:'Bearer '+tok}:{}});
const op=(id,type,payload)=>({id,type,payload});
async function probeDelete(type,target){
  const {app}=mk(),a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const b=(await post(app,'/api/join',{code:a.code,nombre:'Tomás'})).json();
  await post(app,'/api/sync',{ops:[
    op('own01','ingreso.set',{id:'ibshr',nombre:'Ingreso compartido Tomás',monto:310000,frecuencia:'mensual',p:1,vis:'compartido',activo:true}),
    op('own02','recurrente.set',{id:'rbshr',nombre:'Recurrente compartido Tomás',monto:91000,cat:'Hogar',p:1,vis:'compartido',medio:'directo',dia:7,activo:true})
  ]},b.token);
  const body={ops:[op('probe',type,{id:target})]};
  const response=(await post(app,'/api/sync',body,a.token)).json();
  const replay=(await post(app,'/api/sync',body,a.token)).json();
  const owner=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+b.token}})).json();
  return {response,replay,owner};
}
async function probeSet(type,foreign){
  const {app}=mk(),a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const b=(await post(app,'/api/join',{code:a.code,nombre:'Tomás'})).json();
  const id=foreign?'same1':'other1';
  const mine=type==='ingreso.set'
    ?{id:'same1',nombre:'Ingreso Ana',monto:410000,frecuencia:'mensual',p:0,vis:'compartido',activo:true}
    :{id:'same1',nombre:'Recurrente Ana',monto:81000,cat:'Hogar',p:0,vis:'compartido',medio:'directo',dia:6,activo:true};
  const theirs=type==='ingreso.set'
    ?{id,nombre:'Ingreso privado Tomás',monto:120000,frecuencia:'mensual',p:1,vis:'personal',activo:true}
    :{id,nombre:'Recurrente privado Tomás',monto:21000,cat:'Ocio',p:1,vis:'personal',medio:'tarjeta',dia:9,activo:true};
  await post(app,'/api/sync',{ops:[op('their',type,theirs)]},b.token);
  const response=(await post(app,'/api/sync',{ops:[op('probe',type,mine)]},a.token)).json();
  const owner=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+b.token}})).json();
  return {response,owner};
}

test('crear hogar, unirse con código, sincronizar y ver el mismo balance',async()=>{
  const {app}=mk();
  const a=(await post(app,'/api/households',{nombre:'Ana'})).json();assert.match(a.code,/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  const b=(await post(app,'/api/join',{code:a.code.toLowerCase(),nombre:'Tomás'})).json();assert.equal(b.p,1);assert.equal(b.state.personas[1].n,'Tomás');
  const r=await post(app,'/api/sync',{ops:[op('op0001','gasto.add',{id:'g0001',desc:'Súper',monto:100000,cat:'Súper',p:0,div:'igual',f:new Date().toISOString().slice(0,10)})]},a.token);
  assert.equal(r.statusCode,200);assert.equal(r.json().derived.balance,50000);
  const s=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+b.token}})).json();
  assert.equal(s.derived.balance,50000);assert.equal(s.state.gastos.length,1);assert.equal(s.state.seen,undefined);
});
test('reintento offline: la misma op dos veces no duplica',async()=>{
  const {app}=mk();const a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const body={ops:[op('op0001','gasto.add',{id:'g0001',desc:'x',monto:1000,cat:'Hogar',p:0,div:'igual',f:'2026-11-01'})]};
  await post(app,'/api/sync',body,a.token);const r=(await post(app,'/api/sync',body,a.token)).json();
  assert.equal(r.results[0].status,'duplicate');assert.equal(r.state.gastos.length,1);
});
test('sin token o con token falso: 401',async()=>{
  const {app}=mk();assert.equal((await app.inject({method:'GET',url:'/api/state'})).statusCode,401);
  assert.equal((await post(app,'/api/sync',{ops:[]},'falso')).statusCode,401);
});
test('código inválido 404; tercera persona 409',async()=>{
  const {app}=mk();const a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  assert.equal((await post(app,'/api/join',{code:'AAAA-AAAA'})).statusCode,404);
  assert.equal((await post(app,'/api/join',{code:a.code,nombre:'B'})).statusCode,201);
  assert.equal((await post(app,'/api/join',{code:a.code,nombre:'C'})).statusCode,409);
});
test('aislamiento: un hogar no ve los datos de otro',async()=>{
  const {app}=mk();const a=(await post(app,'/api/households',{nombre:'Ana'})).json(),c=(await post(app,'/api/households',{nombre:'Carla'})).json();
  await post(app,'/api/sync',{ops:[op('op0001','gasto.add',{id:'g0001',desc:'x',monto:1000,cat:'Hogar',p:0,div:'igual',f:'2026-11-01'})]},a.token);
  const s=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+c.token}})).json();assert.equal(s.state.gastos.length,0);
});
test('persistencia: reabrir el repositorio conserva todo',async()=>{
  const {app,dir}=mk();const a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  await post(app,'/api/sync',{ops:[op('op0001','gasto.add',{id:'g0001',desc:'x',monto:1000,cat:'Hogar',p:0,div:'igual',f:'2026-11-01'})]},a.token);
  const app2=buildApp({repo:createFileRepo(dir),clientDir});
  const s=(await app2.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+a.token}})).json();assert.equal(s.state.gastos.length,1);
});
test('concurrencia: 30 syncs en paralelo no pierden ni duplican gastos',async()=>{
  const {app}=mk();const a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  await Promise.all(Array.from({length:30},(_,i)=>post(app,'/api/sync',{ops:[op('op'+String(i).padStart(4,'0'),'gasto.add',{id:'g'+String(i).padStart(4,'0'),desc:'x',monto:100,cat:'Hogar',p:0,div:'igual',f:'2026-11-01'})]},a.token)));
  const s=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+a.token}})).json();assert.equal(s.state.gastos.length,30);
});
test('estáticos: solo la lista blanca; server/ y datos no se exponen',async()=>{
  const {app}=mk();
  assert.equal((await app.inject({url:'/'})).statusCode,200);
  for(const u of ['/server/package.json','/server/src/app.js','/ESTADO.md','/tools/build-icons.mjs','/%2e%2e/%2e%2e/etc/passwd','/..%2f..%2fetc/passwd','/brands/../app.js/../../x'])
    assert.equal((await app.inject({url:u})).statusCode,404,u);
});
test('cuerpo no JSON o ops excesivas: 400, sin 500',async()=>{
  const {app}=mk();const a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  assert.equal((await post(app,'/api/sync',{ops:'x'},a.token)).statusCode,400);
  assert.equal((await post(app,'/api/sync',{ops:Array.from({length:201},()=>({}))},a.token)).statusCode,400);
  const bad=await app.inject({method:'POST',url:'/api/sync',payload:'{no json',headers:{authorization:'Bearer '+a.token,'content-type':'application/json'}});assert.equal(bad.statusCode,400);
});

test('cada miembro recibe solo sus personales, los compartidos y el impacto privado agregado del otro',async()=>{
  const {app}=mk();const a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const b=(await post(app,'/api/join',{code:a.code,nombre:'Tomás'})).json();
  await post(app,'/api/sync',{ops:[
    op('pi0001','ingreso.set',{id:'ia001',nombre:'Ingreso ultrasecreto A',monto:111111,frecuencia:'mensual',p:0,vis:'personal',activo:true}),
    op('pi0002','ingreso.set',{id:'ia002',nombre:'Segundo secreto A',monto:22222,frecuencia:'quincenal',p:0,vis:'personal',activo:true}),
    op('pr0001','recurrente.set',{id:'ra001',nombre:'Gasto ultrasecreto A',monto:12345,cat:'Otros',p:0,vis:'personal',medio:'tarjeta',dia:9,activo:true}),
    op('pr0002','recurrente.set',{id:'ra002',nombre:'Segundo gasto secreto A',monto:23456,cat:'Salud',p:0,vis:'personal',medio:'directo',dia:10,activo:true}),
    op('ps0001','ingreso.set',{id:'is001',nombre:'Ingreso compartido',monto:300000,frecuencia:'mensual',p:0,vis:'compartido',activo:true})
  ]},a.token);
  const bSync=await post(app,'/api/sync',{ops:[
    op('pi1001','ingreso.set',{id:'ib001',nombre:'Personal de Tomás',monto:55555,frecuencia:'mensual',p:1,vis:'personal',activo:true}),
    op('pr1001','recurrente.set',{id:'rb001',nombre:'Personal gasto Tomás',monto:66666,cat:'Ocio',p:1,vis:'personal',medio:'directo',dia:11,activo:true})
  ]},b.token);
  for(const secreto of ['Ingreso ultrasecreto A','Segundo secreto A','Gasto ultrasecreto A','Segundo gasto secreto A','111111','22222','12345','23456'])assert.equal(bSync.body.includes(secreto),false,'sync: '+secreto);
  const av=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+a.token}})).json();
  assert.deepEqual(av.state.ingresos.map(x=>x.id).sort(),['ia001','ia002','is001']);
  assert.deepEqual(av.state.recurrentes.map(x=>x.id).sort(),['ra001','ra002']);
  assert.deepEqual(av.state.privadoImpacto,{ingresosMensuales:55555,gastosMensuales:66666});
  const br=await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+b.token}});const bv=br.json(),raw=br.body;
  assert.deepEqual(bv.state.ingresos.map(x=>x.id).sort(),['ib001','is001']);
  assert.deepEqual(bv.state.recurrentes.map(x=>x.id).sort(),['rb001']);
  assert.deepEqual(bv.state.privadoImpacto,{ingresosMensuales:455555,gastosMensuales:35801});
  for(const secreto of ['Ingreso ultrasecreto A','Segundo secreto A','Gasto ultrasecreto A','Segundo gasto secreto A','111111','22222','12345','23456'])assert.equal(raw.includes(secreto),false,secreto);
  assert.equal(bv.state.seen,undefined);
});

test('la API normaliza estados antiguos al leerlos',async()=>{
  const {app,dir}=mk();const a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const file=path.join(dir,'households',fs.readdirSync(path.join(dir,'households'))[0]);const old=JSON.parse(fs.readFileSync(file,'utf8'));
  delete old.ingresos;delete old.recurrentes;fs.writeFileSync(file,JSON.stringify(old));
  const r=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+a.token}})).json();
  assert.deepEqual(r.state.ingresos,[]);assert.deepEqual(r.state.recurrentes,[]);assert.deepEqual(r.state.privadoImpacto,{ingresosMensuales:0,gastosMensuales:0});
});

test('sync impide atribuir sets al otro y conserva sus homónimos al crear pares propios',async()=>{
  const {app}=mk();const a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const b=(await post(app,'/api/join',{code:a.code,nombre:'Tomás'})).json();
  await post(app,'/api/sync',{ops:[
    op('bo001','ingreso.set',{id:'ibown',nombre:'Sueldo privado Tomás',monto:707071,frecuencia:'mensual',p:1,vis:'personal',activo:true}),
    op('bo004','ingreso.set',{id:'ibpr2',nombre:'Segundo ingreso privado Tomás',monto:111119,frecuencia:'mensual',p:1,vis:'personal',activo:true}),
    op('bo002','ingreso.set',{id:'ibshr',nombre:'Bono compartido Tomás',monto:303031,frecuencia:'mensual',p:1,vis:'compartido',activo:true}),
    op('bo003','recurrente.set',{id:'rbshr',nombre:'Arriendo compartido Tomás',monto:808081,cat:'Hogar',p:1,vis:'compartido',medio:'directo',dia:5,activo:true})
  ]},b.token);
  const ataque=await post(app,'/api/sync',{ops:[
    op('atk01','ingreso.set',{id:'fake1',nombre:'Spoof',monto:1,frecuencia:'mensual',p:1,vis:'personal',activo:true}),
    op('atk02','ingreso.set',{id:'ibshr',nombre:'Tomado por Ana',monto:2,frecuencia:'mensual',p:0,vis:'compartido',activo:true}),
    op('atk03','recurrente.set',{id:'rbshr',nombre:'Tomado por Ana',monto:3,cat:'Ocio',p:0,vis:'compartido',medio:'tarjeta',dia:20,activo:false}),
    op('atk04','ingreso.del',{id:'ibshr'}),
    op('atk05','recurrente.del',{id:'rbshr'}),
    op('atk06','ingreso.set',{id:'iaok1',nombre:'Ingreso Ana',monto:400000,frecuencia:'mensual',p:0,vis:'personal',activo:true})
  ]},a.token);
  assert.deepEqual(ataque.json().results.map(x=>x.status),['error','applied','applied','applied','applied','applied']);
  for(const privado of ['Sueldo privado Tomás','Segundo ingreso privado Tomás','707071','111119'])assert.equal(ataque.body.includes(privado),false,privado);
  const bv=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+b.token}})).json();
  assert.equal(bv.state.ingresos.some(x=>x.id==='fake1'),false);
  assert.deepEqual(bv.state.ingresos.find(x=>x.id==='ibshr'),{id:'ibshr',nombre:'Bono compartido Tomás',monto:303031,frecuencia:'mensual',p:1,vis:'compartido',activo:true});
  assert.deepEqual(bv.state.recurrentes.find(x=>x.id==='rbshr'),{id:'rbshr',nombre:'Arriendo compartido Tomás',monto:808081,cat:'Hogar',p:1,vis:'compartido',medio:'directo',dia:5,activo:true});
  const av=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+a.token}})).json();
  assert.equal(av.state.ingresos.some(x=>x.id==='iaok1'),true);assert.equal(av.state.ingresos.some(x=>x.id==='ibshr'&&x.p===0),false);assert.equal(av.state.recurrentes.some(x=>x.id==='rbshr'&&x.p===0),false);
});

test('las cuatro respuestas públicas ocultan personas[otro].i pero conservan ambos nombres',async()=>{
  const {app}=mk();const crear=await post(app,'/api/households',{nombre:'Ana'}),a=crear.json();
  assert.deepEqual(a.state.personas,[{n:'Ana',i:0},{n:'Persona B',i:0}]);
  const set=await post(app,'/api/sync',{ops:[op('leg01','ajustes.set',{personas:[{n:'Ana',i:135791},{n:'Tomás falso',i:999999}],pres:a.state.pres})]},a.token);
  assert.deepEqual(set.json().state.personas,[{n:'Ana',i:135791},{n:'Persona B',i:0}]);assert.equal(set.body.includes('999999'),false);
  const unir=await post(app,'/api/join',{code:a.code,nombre:'Tomás'}),b=unir.json();
  assert.deepEqual(b.state.personas,[{n:'Ana',i:0},{n:'Tomás',i:0}]);assert.equal(b.state.privadoImpacto.ingresosMensuales,135791);
  const bs=await post(app,'/api/sync',{ops:[op('leg02','ajustes.set',{personas:[{n:'Ana falsa',i:888888},{n:'Tomás',i:246802}],pres:b.state.pres})]},b.token);
  assert.deepEqual(bs.json().state.personas,[{n:'Ana',i:0},{n:'Tomás',i:246802}]);assert.equal(bs.json().state.privadoImpacto.ingresosMensuales,135791);
  const ag=await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+a.token}});
  assert.deepEqual(ag.json().state.personas,[{n:'Ana',i:135791},{n:'Tomás',i:0}]);assert.equal(ag.json().state.privadoImpacto.ingresosMensuales,246802);
});

test('ingreso.del responde igual para un ID ajeno y uno inexistente sin borrar el ajeno',async()=>{
  const ajeno=await probeDelete('ingreso.del','ibshr'),inexistente=await probeDelete('ingreso.del','none1');
  assert.deepEqual(ajeno.response,inexistente.response);
  assert.deepEqual(ajeno.replay,inexistente.replay);assert.equal(ajeno.replay.results[0].status,'duplicate');
  assert.equal(ajeno.owner.state.ingresos.some(x=>x.id==='ibshr'),true);
});

test('recurrente.del responde igual para un ID ajeno y uno inexistente sin borrar el ajeno',async()=>{
  const ajeno=await probeDelete('recurrente.del','rbshr'),inexistente=await probeDelete('recurrente.del','none2');
  assert.deepEqual(ajeno.response,inexistente.response);
  assert.deepEqual(ajeno.replay,inexistente.replay);assert.equal(ajeno.replay.results[0].status,'duplicate');
  assert.equal(ajeno.owner.state.recurrentes.some(x=>x.id==='rbshr'),true);
});

test('ajustes.set solo cambia la persona autenticada, conserva la otra y deja continuar el lote',async()=>{
  const {app}=mk(),a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const b=(await post(app,'/api/join',{code:a.code,nombre:'Tomás'})).json();
  const ar=(await post(app,'/api/sync',{ops:[
    op('adj01','ajustes.set',{personas:[{n:'Ana Nueva',i:111111},{n:'Tomás hackeado',i:999999}],pres:{Hogar:123456}}),
    op('adj02','ingreso.set',{id:'iaadj',nombre:'Ingreso posterior Ana',monto:500000,frecuencia:'mensual',p:0,vis:'personal',activo:true})
  ]},a.token)).json();
  assert.deepEqual(ar.results.map(x=>x.status),['applied','applied']);
  let bv=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+b.token}})).json();
  assert.deepEqual(bv.state.personas,[{n:'Ana Nueva',i:0},{n:'Tomás',i:0}]);assert.deepEqual(bv.state.pres,{Hogar:123456});
  const br=(await post(app,'/api/sync',{ops:[
    op('adj03','ajustes.set',{personas:[{n:'Ana hackeada',i:888888},{n:'Tomás Nuevo',i:222222}],pres:{Ocio:654321}}),
    op('adj04','recurrente.set',{id:'rbadj',nombre:'Recurrente posterior Tomás',monto:70000,cat:'Ocio',p:1,vis:'personal',medio:'directo',dia:8,activo:true})
  ]},b.token)).json();
  assert.deepEqual(br.results.map(x=>x.status),['applied','applied']);
  const av=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+a.token}})).json();
  bv=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+b.token}})).json();
  assert.deepEqual(av.state.personas,[{n:'Ana Nueva',i:111111},{n:'Tomás Nuevo',i:0}]);assert.deepEqual(av.state.pres,{Ocio:654321});
  assert.deepEqual(bv.state.personas,[{n:'Ana Nueva',i:0},{n:'Tomás Nuevo',i:222222}]);assert.equal(bv.state.recurrentes.some(x=>x.id==='rbadj'),true);
});

test('privadoImpacto publica el fallback legado exacto que usa el reparto proporcional',async()=>{
  const {app}=mk(),a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const b=(await post(app,'/api/join',{code:a.code,nombre:'Tomás'})).json();
  await post(app,'/api/sync',{ops:[op('fal01','ajustes.set',{personas:[{n:'Ana',i:100000},{n:'Tomás',i:0}],pres:a.state.pres})]},a.token);
  await post(app,'/api/sync',{ops:[op('fal02','ajustes.set',{personas:[{n:'Ana falsa',i:1},{n:'Tomás',i:300000}],pres:a.state.pres})]},b.token);
  const r=(await post(app,'/api/sync',{ops:[op('fal03','gasto.add',{id:'gfall',desc:'Total proporcional',monto:400000,cat:'Hogar',p:0,div:'prop',f:'2026-11-05'})]},a.token)).json();
  assert.equal(r.state.personas[1].i,0);assert.equal(r.state.privadoImpacto.ingresosMensuales,300000);assert.equal(r.derived.balance,300000);
});

test('privadoImpacto usa ingresos activos normalizados sin sumar el fallback legado',async()=>{
  const {app}=mk(),a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const b=(await post(app,'/api/join',{code:a.code,nombre:'Tomás'})).json();
  await post(app,'/api/sync',{ops:[op('act01','ajustes.set',{personas:[{n:'Ana',i:100000},{n:'Tomás',i:0}],pres:a.state.pres})]},a.token);
  await post(app,'/api/sync',{ops:[
    op('act02','ajustes.set',{personas:[{n:'Ana falsa',i:1},{n:'Tomás',i:300000}],pres:a.state.pres}),
    op('act03','ingreso.set',{id:'ibac1',nombre:'Privado mensual Tomás',monto:200000,frecuencia:'mensual',p:1,vis:'personal',activo:true}),
    op('act04','ingreso.set',{id:'ibac2',nombre:'Privado semanal Tomás',monto:100000,frecuencia:'semanal',p:1,vis:'personal',activo:true})
  ]},b.token);
  const res=await post(app,'/api/sync',{ops:[op('act05','gasto.add',{id:'gacti',desc:'Total activo proporcional',monto:733000,cat:'Hogar',p:0,div:'prop',f:'2026-11-05'})]},a.token),r=res.json();
  assert.equal(r.state.personas[1].i,0);assert.equal(r.state.privadoImpacto.ingresosMensuales,633000);assert.equal(r.derived.balance,633000);
  assert.equal(res.body.includes('Privado mensual Tomás'),false);assert.equal(res.body.includes('Privado semanal Tomás'),false);
});

test('ingreso.set no distingue un id usado por el otro de uno inexistente y ambos pares coexisten',async()=>{
  const ajeno=await probeSet('ingreso.set',true),inexistente=await probeSet('ingreso.set',false);
  assert.deepEqual(ajeno.response,inexistente.response);
  assert.equal(ajeno.response.results[0].status,'applied');
  assert.equal(ajeno.owner.state.ingresos.filter(x=>x.id==='same1').length,2);
  assert.deepEqual(ajeno.owner.state.ingresos.filter(x=>x.id==='same1').map(x=>x.p).sort(),[0,1]);
});

test('recurrente.set no distingue un id usado por el otro de uno inexistente y ambos pares coexisten',async()=>{
  const ajeno=await probeSet('recurrente.set',true),inexistente=await probeSet('recurrente.set',false);
  assert.deepEqual(ajeno.response,inexistente.response);
  assert.equal(ajeno.response.results[0].status,'applied');
  assert.equal(ajeno.owner.state.recurrentes.filter(x=>x.id==='same1').length,2);
  assert.deepEqual(ajeno.owner.state.recurrentes.filter(x=>x.id==='same1').map(x=>x.p).sort(),[0,1]);
});

test('delete elimina solo el par del actor aunque ambos propietarios usen el mismo id',async()=>{
  const {app}=mk(),a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const b=(await post(app,'/api/join',{code:a.code,nombre:'Tomás'})).json();
  await post(app,'/api/sync',{ops:[
    op('du001','ingreso.set',{id:'dual1',nombre:'Ingreso B',monto:100000,frecuencia:'mensual',p:1,vis:'compartido',activo:true}),
    op('du002','recurrente.set',{id:'dual2',nombre:'Recurrente B',monto:20000,cat:'Hogar',p:1,vis:'compartido',medio:'directo',dia:4,activo:true})
  ]},b.token);
  await post(app,'/api/sync',{ops:[
    op('du003','ingreso.set',{id:'dual1',nombre:'Ingreso A',monto:300000,frecuencia:'mensual',p:0,vis:'compartido',activo:true}),
    op('du004','recurrente.set',{id:'dual2',nombre:'Recurrente A',monto:40000,cat:'Ocio',p:0,vis:'compartido',medio:'tarjeta',dia:8,activo:true})
  ]},a.token);
  const antes=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+a.token}})).json();
  assert.deepEqual(antes.state.ingresos.filter(x=>x.id==='dual1').map(x=>x.p).sort(),[0,1]);
  assert.deepEqual(antes.state.recurrentes.filter(x=>x.id==='dual2').map(x=>x.p).sort(),[0,1]);
  const del=(await post(app,'/api/sync',{ops:[
    op('du005','ingreso.del',{id:'dual1',p:1}),op('du006','recurrente.del',{id:'dual2',p:1})
  ]},a.token)).json();
  assert.deepEqual(del.results.map(x=>x.status),['applied','applied']);
  const av=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+a.token}})).json();
  const bv=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+b.token}})).json();
  assert.equal(av.state.ingresos.some(x=>x.id==='dual1'&&x.p===0),false);assert.equal(av.state.recurrentes.some(x=>x.id==='dual2'&&x.p===0),false);
  assert.equal(bv.state.ingresos.some(x=>x.id==='dual1'&&x.p===1),true);assert.equal(bv.state.recurrentes.some(x=>x.id==='dual2'&&x.p===1),true);
});

test('módulos: Cine sincroniza y el servidor canoniza persona y preferencias',async()=>{
  const {app}=mk(),a=(await post(app,'/api/households',{nombre:'Ana'})).json();
  const b=(await post(app,'/api/join',{code:a.code,nombre:'Tomás'})).json();
  let r=(await post(app,'/api/sync',{ops:[
    op('mc001','modulo.set',{id:'cine',p:1,activo:false}),
    op('mc002','cine.add',{id:'filmapi1',titulo:'Arrival',tipo:'pelicula',por:1}),
    op('mc003','cine.ganas',{id:'filmapi1',p:1,v:true}),
    op('mc004','cine.sala',{id:'filmapi1',estado:'esperando'}),
    op('mc005','cine.listo',{id:'filmapi1',p:1,v:true,ahora:1})
  ]},a.token)).json();
  assert.deepEqual(r.state.modulos.cine,[false,true]);
  assert.equal(r.state.cine[0].por,0);assert.deepEqual(r.state.cine[0].ganas,[0]);assert.deepEqual(r.state.cine[0].sala.listos,[0]);
  r=(await app.inject({method:'GET',url:'/api/state',headers:{authorization:'Bearer '+b.token}})).json();
  assert.equal(r.state.cine[0].titulo,'Arrival');assert.deepEqual(r.state.modulos.cine,[false,true]);
});

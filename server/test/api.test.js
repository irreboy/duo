const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {buildApp}=require('../src/app');const {createFileRepo}=require('../src/repo');
const clientDir=path.resolve(__dirname,'..','..');
function mk(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'duo-'));return {dir,app:buildApp({repo:createFileRepo(dir),clientDir})}}
const post=(app,url,body,tok)=>app.inject({method:'POST',url,payload:body,headers:tok?{authorization:'Bearer '+tok}:{}});
const op=(id,type,payload)=>({id,type,payload});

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

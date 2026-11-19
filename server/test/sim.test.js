const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const D=require('../../domain.js');const {buildApp}=require('../src/app');const {createFileRepo}=require('../src/repo');
const op=(id,type,payload)=>({id,type,payload});
function base(){
  const s=D.emptyState([{n:'Juan',i:0},{n:'B',i:0}]);
  D.applyOps(s,[
    op('o0001','ingreso.set',{id:'i0001',nombre:'Sueldo',monto:1000000,frecuencia:'mensual',p:0,vis:'compartido',activo:true}),
    op('o0002','recurrente.set',{id:'r0001',nombre:'Arriendo',monto:400000,cat:'Hogar',p:0,vis:'compartido',medio:'directo',dia:5,activo:true}),
    op('o0003','recurrente.set',{id:'r0002',nombre:'Gym',monto:30000,cat:'Salud',p:0,vis:'personal',medio:'directo',dia:1,activo:true}),
    op('o0004','meta.add',{id:'m0001',nombre:'Viaje',objetivo:1200000,ahorrado:0})]);
  return s;
}
const mk=(o)=>{const s=D.emptyState();D.applyOps(s,[op('oe001','escenario.set',{id:'e0001',p:0,nombre:'x',vis:'personal',...o})]);return s.escenarios[0]};

test('la base no cambia al simular (no muta el estado)',()=>{
  const s=base(),antes=JSON.stringify(s),b=D.baseDesdeEstado(s,null);
  D.simular(b,mk({extra:{n:'Vale',ingreso:700000},ingresos:[],gastos:[{nombre:'Comida',monto:100000,quien:'compartido'}]}));
  assert.equal(JSON.stringify(s),antes)});
test('sin deltas el escenario es igual a la base',()=>{
  const r=D.simular(D.baseDesdeEstado(base(),null),mk({}));assert.equal(r.delta.margen,0);assert.equal(r.base.margen,1000000-400000-30000)});
test('viene mi novia: ingreso extra + gasto compartido, reparto proporcional',()=>{
  const r=D.simular(D.baseDesdeEstado(base(),null),mk({extra:{n:'Vale',ingreso:600000},gastos:[{nombre:'Súper extra',monto:160000,quien:'compartido'}]}));
  assert.equal(r.esc.ingTotal,1600000);assert.equal(r.esc.pool,560000);
  assert.deepEqual(r.esc.parte,[350000,0,210000]);
  assert.equal(r.delta.margen,600000-160000);assert.equal(r.nombres[2],'Vale')});
test('hijo: gasto desde el mes 9, la serie cambia en ese mes',()=>{
  const r=D.simular(D.baseDesdeEstado(base(),null),mk({gastos:[{nombre:'Sala cuna',monto:250000,quien:'compartido',desde:9}]}),12);
  assert.equal(r.serie[8].esc,r.serie[8].base);assert.equal(r.serie[9].esc,r.serie[9].base-250000);assert.equal(r.regimen,9)});
test('quitar un compromiso base lo descuenta solo en el escenario',()=>{
  const r=D.simular(D.baseDesdeEstado(base(),null),mk({quitar:['r0001']}));assert.equal(r.delta.margen,400000)});
test('meta: con déficit no hay fecha; con más margen se adelanta',()=>{
  const b=D.baseDesdeEstado(base(),null);
  const a=D.simular(b,mk({ingresos:[{nombre:'Extra',monto:300000,p:0}]}));
  assert.equal(a.metas[0].mesesBase,Math.ceil(1200000/570000));assert.equal(a.metas[0].mesesEsc,Math.ceil(1200000/870000));
  const c=D.simular(b,mk({gastos:[{nombre:'Auto',monto:900000,quien:0}]}));assert.equal(c.metas[0].mesesEsc,null);assert.ok(c.avisos.length)});
test('validación: montos no enteros, persona inexistente y demasiados deltas se rechazan',()=>{
  const s=D.emptyState();
  const r=D.applyOps(s,[op('oa001','escenario.set',{id:'e0001',p:0,nombre:'x',vis:'personal',gastos:[{nombre:'a',monto:1.5,quien:'compartido'}]}),
    op('oa002','escenario.set',{id:'e0002',p:0,nombre:'x',vis:'personal',ingresos:[{nombre:'a',monto:5,p:2}]}),
    op('oa003','escenario.set',{id:'e0003',p:0,nombre:'x',vis:'personal',gastos:Array.from({length:25},()=>({nombre:'a',monto:1,quien:'compartido'}))})]);
  assert.deepEqual(r.map(x=>x.status),['error','error','error']);assert.equal(s.escenarios.length,0)});
test('API: un escenario personal no lo ve la pareja; uno compartido sí, pero solo el dueño lo borra',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'duo-'));const app=buildApp({repo:createFileRepo(dir),clientDir:path.resolve(__dirname,'..','..')});
  const post=(u,b,t)=>app.inject({method:'POST',url:u,payload:b,headers:t?{authorization:'Bearer '+t}:{}});
  const a=(await post('/api/households',{nombre:'Ana'})).json(),b=(await post('/api/join',{code:a.code,nombre:'Tomás'})).json();
  await post('/api/sync',{ops:[op('opa0001','escenario.set',{id:'e0001',p:0,nombre:'Secreto',vis:'personal'}),op('opa0002','escenario.set',{id:'e0002',p:0,nombre:'Hijo',vis:'compartido'})]},a.token);
  const vb=(await post('/api/sync',{ops:[]},b.token)).json().state.escenarios;
  assert.deepEqual(vb.map(e=>e.nombre),['Hijo']);
  const r=(await post('/api/sync',{ops:[op('opb0001','escenario.set',{id:'e0002',p:0,nombre:'Hackeado',vis:'compartido'}),op('opb0002','escenario.del',{id:'e0002',p:0})]},b.token)).json();
  assert.deepEqual(r.results.map(x=>x.status),['error','applied']);
  const va=(await post('/api/sync',{ops:[]},a.token)).json().state.escenarios;assert.equal(va.length,2)});

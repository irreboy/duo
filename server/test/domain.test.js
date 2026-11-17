const test=require('node:test');const assert=require('node:assert/strict');const D=require('../../domain.js');
const st=()=>D.emptyState([{n:'Ana',i:1800000},{n:'Tomás',i:1200000}]);
const op=(id,type,payload)=>({id,type,payload});
const g=(id,monto,p,div)=>op('op'+id,'gasto.add',{id:'g'+id,desc:'x',monto,cat:'Hogar',p,div,f:'2026-11-05'});

test('50/50: Ana paga 100.000, Tomás le debe 50.000',()=>{
  const s=st();D.applyOps(s,[g('1111',100000,0,'igual')]);assert.equal(D.balance(s),50000)});
test('proporcional por ingreso: Ana 60% / Tomás 40%',()=>{
  const s=st();D.applyOps(s,[g('1111',100000,0,'prop')]);assert.equal(D.balance(s),40000)});
test('pago entre ellos salda la deuda',()=>{
  const s=st();D.applyOps(s,[g('1111',100000,0,'igual'),op('opp1','pago.add',{id:'p1111',monto:50000,p:1,f:'2026-11-06'})]);assert.equal(D.balance(s),0)});
test('idempotencia: reenviar la misma op no duplica',()=>{
  const s=st(),o=g('1111',100000,0,'igual');D.applyOps(s,[o]);const r=D.applyOps(s,[o]);
  assert.equal(r[0].status,'duplicate');assert.equal(s.gastos.length,1)});
test('mismo gasto con otra op.id tampoco duplica',()=>{
  const s=st();D.applyOps(s,[g('1111',100,0,'igual')]);const r=D.applyOps(s,[{...g('1111',100,0,'igual'),id:'otraop'}]);
  assert.equal(r[0].status,'duplicate');assert.equal(s.gastos.length,1)});
test('rechaza montos no enteros, negativos y fechas falsas sin mutar',()=>{
  const s=st();const r=D.applyOps(s,[g('1111',10.5,0,'igual'),g('2222',-5,0,'igual'),op('opx','gasto.add',{id:'g3333',desc:'x',monto:5,cat:'Hogar',p:0,div:'igual',f:'2026-13-45'}),g('4444',5,2,'igual')]);
  assert.deepEqual(r.map(x=>x.status),['error','error','error','error']);assert.equal(s.gastos.length,0)});
test('un op inválido no frena a los siguientes',()=>{
  const s=st();const r=D.applyOps(s,[g('1111',-1,0,'igual'),g('2222',1000,1,'igual')]);assert.equal(r[1].status,'applied');assert.equal(s.gastos.length,1)});
test('aporte a meta inexistente falla; a existente suma',()=>{
  const s=st();let r=D.applyOps(s,[op('o1xx','meta.aporte',{id:'nope',monto:5})]);assert.equal(r[0].status,'error');
  D.applyOps(s,[op('o2xx','meta.add',{id:'m1111',nombre:'Viaje',objetivo:1000}),op('o3xx','meta.aporte',{id:'m1111',monto:250})]);assert.equal(s.metas[0].ahorrado,250)});
test('tipo desconocido y payload ausente dan error, no excepción',()=>{
  const s=st();const r=D.applyOps(s,[op('oaaa','hack.eval',{}),{id:'obbb',type:'gasto.add'}]);assert.deepEqual(r.map(x=>x.status),['error','error'])});
test('resumenMes agrupa por categoría',()=>{
  const s=st();D.applyOps(s,[g('1111',1000,0,'igual'),g('2222',500,1,'igual')]);const m=D.resumenMes(s,'2026-11');
  assert.equal(m.total,1500);assert.equal(m.porCategoria.find(c=>c.cat==='Hogar').n,2)});

const test=require('node:test');const assert=require('node:assert/strict');const D=require('../../domain.js');
const st=()=>D.emptyState([{n:'Ana',i:1800000},{n:'Tomás',i:1200000}]);
const op=(id,type,payload)=>({id,type,payload});
const g=(id,monto,p,div)=>op('op'+id,'gasto.add',{id:'g'+id,desc:'x',monto,cat:'Hogar',p,div,f:'2026-11-05'});

test('50/50: Ana paga 100.000, Tomás le debe 50.000',()=>{
  const s=st();D.applyOps(s,[g('1111',100000,0,'igual')]);assert.equal(D.balance(s),50000)});
test('proporcional por ingreso: Ana 60% / Tomás 40%',()=>{
  const s=st();D.applyOps(s,[g('1111',100000,0,'prop')]);assert.equal(D.balance(s),40000)});
test('gasto solo de quien paga no cambia el balance compartido',()=>{
  const s=st();const r=D.applyOps(s,[g('solo0',100000,0,'solo'),g('solo1',80000,1,'solo')]);
  assert.deepEqual(r.map(x=>x.status),['applied','applied']);assert.equal(D.balance(s),0);
});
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

test('ingreso.set crea y actualiza por id con normalización mensual',()=>{
  const s=st();
  let r=D.applyOps(s,[op('oi001','ingreso.set',{id:'ing01',nombre:'Sueldo',monto:100000,frecuencia:'quincenal',p:0,vis:'personal',activo:true})]);
  assert.equal(r[0].status,'applied');assert.equal(s.ingresos.length,1);assert.equal(D.ingresoMensual(s.ingresos[0]),200000);
  r=D.applyOps(s,[op('oi002','ingreso.set',{id:'ing01',nombre:'Sueldo nuevo',monto:100000,frecuencia:'semanal',p:0,vis:'compartido',activo:false})]);
  assert.equal(r[0].status,'applied');assert.equal(s.ingresos.length,1);assert.equal(s.ingresos[0].nombre,'Sueldo nuevo');assert.equal(D.ingresoMensual(s.ingresos[0]),433000);
  D.applyOps(s,[op('oi003','ingreso.del',{id:'ing01'})]);assert.equal(s.ingresos.length,0);
});

test('recurrente.set reemplaza completo y recurrente.del elimina',()=>{
  const s=st();
  let r=D.applyOps(s,[op('or001','recurrente.set',{id:'rec01',nombre:'Arriendo',monto:450000,cat:'Hogar',p:1,vis:'personal',medio:'directo',dia:5,activo:true})]);
  assert.equal(r[0].status,'applied');assert.deepEqual(s.recurrentes[0],{id:'rec01',nombre:'Arriendo',monto:450000,cat:'Hogar',p:1,vis:'personal',medio:'directo',dia:5,activo:true});
  D.applyOps(s,[op('or002','recurrente.set',{id:'rec01',nombre:'Arriendo 2',monto:460000,cat:'Hogar',p:1,vis:'compartido',medio:'tarjeta',dia:31,activo:false})]);
  assert.equal(s.recurrentes.length,1);assert.equal(s.recurrentes[0].nombre,'Arriendo 2');assert.equal(s.recurrentes[0].medio,'tarjeta');
  D.applyOps(s,[op('or003','recurrente.del',{id:'rec01'})]);assert.equal(s.recurrentes.length,0);
});

test('reparto proporcional usa ingresos activos mensuales y fallback por persona',()=>{
  const s=st();
  D.applyOps(s,[
    op('oi101','ingreso.set',{id:'ing11',nombre:'Ana semanal',monto:100000,frecuencia:'semanal',p:0,vis:'personal',activo:true}),
    op('oi102','ingreso.set',{id:'ing12',nombre:'Ana inactivo',monto:999999,frecuencia:'mensual',p:0,vis:'compartido',activo:false})
  ]);
  const w=D.pesos(s.personas,'prop',s.ingresos);
  assert.deepEqual(w,[433000/1633000,1200000/1633000]);
  D.applyOps(s,[g('prop1',1633000,0,'prop')]);assert.equal(D.balance(s),1200000);
});

test('normaliza perezosamente estados antiguos sin ingresos ni recurrentes',()=>{
  const s={personas:[{n:'Ana',i:100},{n:'Tomás',i:200}],pres:{},gastos:[],metas:[],favs:[],seen:[]};
  assert.equal(D.normalizeState(s),s);assert.deepEqual(s.ingresos,[]);assert.deepEqual(s.recurrentes,[]);
  const r=D.applyOps(s,[op('oi201','ingreso.del',{id:'old01'})]);assert.equal(r[0].status,'applied');assert.deepEqual(s.ingresos,[]);
});

test('ingresos y recurrentes rechazan campos inválidos sin mutar',()=>{
  const s=st();const r=D.applyOps(s,[
    op('iv001','ingreso.set',{id:'ingi1',nombre:'   ',monto:100,frecuencia:'mensual',p:0,vis:'personal',activo:true}),
    op('iv002','ingreso.set',{id:'ingi2',nombre:'Sueldo',monto:10.5,frecuencia:'mensual',p:0,vis:'personal',activo:true}),
    op('iv003','ingreso.set',{id:'ingi3',nombre:'Sueldo',monto:100,frecuencia:'anual',p:0,vis:'personal',activo:true}),
    op('rv001','recurrente.set',{id:'reci1',nombre:'Cuenta',monto:100,cat:'Hogar',p:1,vis:'personal',medio:'efectivo',dia:1,activo:true}),
    op('rv002','recurrente.set',{id:'reci2',nombre:'Cuenta',monto:100,cat:'Hogar',p:1,vis:'personal',medio:'directo',dia:32,activo:true}),
    op('rv003','recurrente.set',{id:'reci3',nombre:'Cuenta',monto:100,cat:'Hogar',p:1,vis:'personal',medio:'directo',dia:1,activo:'sí'})
  ]);
  assert.deepEqual(r.map(x=>x.status),Array(6).fill('error'));assert.deepEqual(s.ingresos,[]);assert.deepEqual(s.recurrentes,[]);
});

test('ajustes.set edita presupuestos completos',()=>{
  const s=st();const r=D.applyOps(s,[op('ap001','ajustes.set',{personas:s.personas,pres:{Hogar:500000,Ocio:75000}})]);
  assert.equal(r[0].status,'applied');assert.deepEqual(s.pres,{Hogar:500000,Ocio:75000});
});

test('ajustes.set rechaza presupuestos inválidos sin mutar',()=>{
  const s=st(),antes=structuredClone(s);const r=D.applyOps(s,[op('ap002','ajustes.set',{personas:s.personas,pres:{Hogar:-1}})]);
  assert.equal(r[0].status,'error');assert.deepEqual({...s,seen:[]},antes);
});

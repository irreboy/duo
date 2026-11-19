const test=require('node:test');const assert=require('node:assert/strict');const D=require('../../domain.js');
const op=(id,type,payload)=>({id,type,payload});
const base=()=>{const s=D.emptyState([{n:'Ana',i:0},{n:'Tomás',i:0}]);
  D.applyOps(s,[op('o0001','gasto.add',{id:'g0001',desc:'Jumbo',monto:50000,cat:'Súper',p:0,div:'igual',f:'2026-11-05',icon:'jumbo'})]);return s};
test('gasto.edit cambia monto, categoría y fecha conservando el id, y recalcula el balance',()=>{
  const s=base();assert.equal(D.balance(s),25000);
  const r=D.applyOps(s,[op('o0002','gasto.edit',{id:'g0001',desc:'Jumbo grande',monto:80000,cat:'Hogar',p:1,div:'igual',f:'2026-11-06'})]);
  assert.equal(r[0].status,'applied');assert.equal(s.gastos.length,1);assert.equal(s.gastos[0].cat,'Hogar');assert.equal(s.gastos[0].icon,undefined);assert.equal(D.balance(s),-40000)});
test('gasto.edit rechaza ids inexistentes, pagos y datos inválidos sin mutar',()=>{
  const s=base();D.applyOps(s,[op('o0003','pago.add',{id:'p0001',monto:1000,p:1,f:'2026-11-07'})]);const antes=JSON.stringify(s.gastos);
  const r=D.applyOps(s,[op('o0004','gasto.edit',{id:'nope',desc:'x',monto:5,cat:'Hogar',p:0,div:'igual',f:'2026-11-06'}),
    op('o0005','gasto.edit',{id:'p0001',desc:'x',monto:5,cat:'Hogar',p:0,div:'igual',f:'2026-11-06'}),
    op('o0006','gasto.edit',{id:'g0001',desc:'x',monto:1.5,cat:'Hogar',p:0,div:'igual',f:'2026-11-06'})]);
  assert.deepEqual(r.map(x=>x.status),['error','error','error']);assert.equal(JSON.stringify(s.gastos),antes)});
test('categorías propias: crear, duplicados (también contra las base) y borrar sin perder gastos',()=>{
  const s=base();const r=D.applyOps(s,[op('o0007','cat.add',{id:'c0001',n:'Mascotas',ic:'paw-print'}),op('o0008','cat.add',{id:'c0002',n:'mascotas',ic:'gift'}),op('o0009','cat.add',{id:'c0003',n:'hogar'}),op('o0010','cat.add',{id:'c0001',n:'Otra'})]);
  assert.deepEqual(r.map(x=>x.status),['applied','error','error','duplicate']);assert.equal(s.categorias.length,1);
  D.applyOps(s,[op('o0011','gasto.add',{id:'g0002',desc:'Croquetas',monto:20000,cat:'Mascotas',p:0,div:'igual',f:'2026-11-08'}),op('o0012','cat.del',{id:'c0001'})]);
  assert.equal(s.categorias.length,0);assert.equal(s.gastos.find(g=>g.id==='g0002').cat,'Mascotas')});
test('tope de 20 categorías propias',()=>{
  const s=base();const ops=Array.from({length:21},(_,i)=>op('oc'+String(i).padStart(4,'0'),'cat.add',{id:'c'+String(i).padStart(4,'0'),n:'Cat'+i}));
  const r=D.applyOps(s,ops);assert.equal(s.categorias.length,20);assert.equal(r[20].status,'error')});

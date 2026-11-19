const test=require('node:test');const assert=require('node:assert/strict');const D=require('../../domain.js');
const op=(id,type,payload)=>({id,type,payload});
const g=(n,monto,cat,p,f)=>op('o'+n,'gasto.add',{id:'g'+n,desc:'d'+n,monto,cat,p,div:'igual',f});
function st(){const s=D.emptyState([{n:'Ana',i:0},{n:'Tomás',i:0}]);
  D.applyOps(s,[g('0001',100000,'Hogar',0,'2026-10-05'),g('0002',200000,'Súper',1,'2026-10-10'),g('0003',500000,'Hogar',0,'2026-11-03'),g('0004',60000,'Salidas',1,'2026-11-08'),
   op('op001','pago.add',{id:'p0001',monto:10000,p:1,f:'2026-11-09'})]);return s}
test('mesAnterior cruza el año',()=>{assert.equal(D.mesAnterior('2026-01'),'2025-12');assert.equal(D.mesAnterior('2026-11'),'2026-10')});
test('tendencia: 6 meses en orden, con ceros donde no hay datos',()=>{
  const t=D.tendencia(st(),'2026-11',6);assert.equal(t.length,6);assert.equal(t[0].mes,'2026-06');assert.equal(t[5].mes,'2026-11');
  assert.equal(t[3].total,0);assert.equal(t[4].total,300000);assert.equal(t[5].total,560000);assert.deepEqual(t[5].pagoPor,[500000,60000])});
test('cierre: total, variación vs mes anterior, top categorías, pasadas de presupuesto',()=>{
  const c=D.cierreMes(st(),'2026-11');assert.equal(c.total,560000);assert.equal(c.prevTotal,300000);assert.equal(c.deltaPct,87);
  assert.equal(c.top[0].cat,'Hogar');assert.equal(c.mayor.monto,500000);
  assert.ok(c.pasadas.some(x=>x.cat==='Hogar'&&x.exceso===50000));assert.equal(c.pasadas.some(x=>x.cat==='Salidas'),false)});
test('cierre: el balance del mes ignora meses anteriores y descuenta pagos del mes',()=>{
  const c=D.cierreMes(st(),'2026-11');assert.equal(c.balanceMes,(500000-60000)/2-10000)});
test('mes sin datos: cierre vacío sin errores',()=>{const c=D.cierreMes(D.emptyState(),'2026-11');assert.equal(c.total,0);assert.equal(c.mayor,null);assert.equal(c.deltaPct,null)});

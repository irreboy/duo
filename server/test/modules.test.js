const test=require('node:test');const assert=require('node:assert/strict');
const D=require('../../domain.js');
const op=(id,type,payload)=>({id,type,payload});

test('un módulo registrado inicializa su estado y su preferencia por persona',()=>{
  D.registrarModulo({id:'prueba',slice:'pruebaItems',init:()=>[],defaultOn:false,ops:{add(s,p){s.pruebaItems.push(p.valor)}}});
  const s=D.emptyState();D.normalizeState(s);
  assert.deepEqual(s.pruebaItems,[]);assert.deepEqual(s.modulos.prueba,[false,false]);
  assert.equal(D.applyOps(s,[op('om001','modulo.set',{id:'prueba',p:0,activo:true})])[0].status,'applied');
  assert.deepEqual(s.modulos.prueba,[true,false]);
  assert.equal(D.applyOps(s,[op('om002','prueba.add',{valor:'ok'})])[0].status,'applied');assert.deepEqual(s.pruebaItems,['ok']);
});

test('el registro rechaza ids, slices y operaciones que colisionan',()=>{
  assert.throws(()=>D.registrarModulo({id:'Malo!',slice:'x',init:()=>[],ops:{}}));
  assert.throws(()=>D.registrarModulo({id:'otro',slice:'gastos',init:()=>[],ops:{}}));
  assert.throws(()=>D.registrarModulo({id:'prueba',slice:'otra',init:()=>[],ops:{}}));
});

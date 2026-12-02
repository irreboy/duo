const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../..'),html=fs.readFileSync(path.join(root,'app.html'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
test('la app expone Más y Cine sin sumar una quinta pestaña',()=>{
  assert.match(html,/id="v-mas"/);assert.match(html,/data-v="mas"/);assert.match(html,/id="v-cine"/);
  assert.doesNotMatch(html,/data-v="metas"/);assert.match(html,/id="planMetas"/);
});
test('carga el dominio de Cine antes del cliente y lo conserva offline',()=>{
  assert.ok(html.indexOf('mod-cine-domain.js')<html.indexOf('app.js'));assert.ok(html.indexOf('cine.js')>html.indexOf('app.js'));
  assert.match(sw,/mod-cine-domain\.js/);assert.match(sw,/cine\.js/);
});
test('Cine tiene cartelera protagonista, sala compartida, búsqueda TMDB y alta manual',()=>{
  assert.match(html,/id="dCine"/);assert.match(html,/data-module="cine"/);
  assert.match(html,/id="cineHero"/);assert.match(html,/id="cineStats"/);assert.match(html,/id="cineSala"/);assert.match(html,/id="cineTablero"/);assert.match(html,/id="cineQ"/);assert.match(html,/id="cineSearch"/);assert.match(html,/Este producto utiliza TMDB/);
});
test('al vincular un hogar conserva Cine y advierte antes de reemplazarlo',()=>{
  const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
  assert.match(app,/S\.cine\.forEach/);assert.match(app,/mk\('modulo\.set'/);assert.match(app,/S\.cine\.length/);
});

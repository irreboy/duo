const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {buildApp}=require('../src/app');const {createFileRepo}=require('../src/repo');
const mk=(opt={})=>buildApp({repo:createFileRepo(fs.mkdtempSync(path.join(os.tmpdir(),'duo-tmdb-'))),tmdbToken:'',tmdbApiKey:'',...opt});

test('TMDB busca películas y series, normaliza la respuesta y usa caché',async()=>{
  let calls=0,auth='';
  const tmdbFetch=async(url,opt)=>{calls++;auth=opt.headers.Authorization;return {ok:true,json:async()=>({results:[
    {id:329865,media_type:'movie',title:'Arrival',release_date:'2016-11-10',poster_path:'/x.jpg',overview:'Una lingüista.'},
    {id:1399,media_type:'tv',name:'Game of Thrones',first_air_date:'2011-04-17',poster_path:'/g.jpg',overview:'Nueve familias.'},
    {id:9,media_type:'person',name:'Alguien'}
  ]})}};
  const app=mk({tmdbToken:'token-secreto',tmdbFetch});
  let r=await app.inject({method:'GET',url:'/api/tmdb/search?q=arrival'});assert.equal(r.statusCode,200);
  assert.deepEqual(r.json().results,[
    {tmdb:329865,titulo:'Arrival',tipo:'pelicula',anio:2016,poster:'/x.jpg',sinopsis:'Una lingüista.'},
    {tmdb:1399,titulo:'Game of Thrones',tipo:'serie',anio:2011,poster:'/g.jpg',sinopsis:'Nueve familias.'}
  ]);assert.equal(auth,'Bearer token-secreto');
  r=await app.inject({method:'GET',url:'/api/tmdb/search?q=ARRIVAL'});assert.equal(r.statusCode,200);assert.equal(calls,1);
});

test('TMDB valida consulta, no expone la llave y falla claramente si no está configurada',async()=>{
  const app=mk();
  assert.equal((await app.inject({method:'GET',url:'/api/tmdb/search?q=a'})).statusCode,400);
  const r=await app.inject({method:'GET',url:'/api/tmdb/search?q=arrival'});assert.equal(r.statusCode,503);assert.deepEqual(r.json(),{error:'catálogo TMDB no configurado'});
});

test('TMDB admite la API key v3 como alternativa al token',async()=>{
  let seen='';const app=mk({tmdbApiKey:'key-v3',tmdbFetch:async(url,opt)=>{seen=url;assert.equal(opt.headers.Authorization,undefined);return {ok:true,json:async()=>({results:[]})}}});
  const r=await app.inject({method:'GET',url:'/api/tmdb/search?q=arrival'});assert.equal(r.statusCode,200);assert.match(seen,/api_key=key-v3/);
});

test('TMDB convierte errores del proveedor en 502',async()=>{
  const app=mk({tmdbToken:'x',tmdbFetch:async()=>({ok:false,status:429})});
  const r=await app.inject({method:'GET',url:'/api/tmdb/search?q=arrival'});assert.equal(r.statusCode,502);assert.deepEqual(r.json(),{error:'TMDB no disponible'});
});

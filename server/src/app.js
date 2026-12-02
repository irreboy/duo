'use strict';
const Fastify=require('fastify');const crypto=require('node:crypto');const fs=require('node:fs');const path=require('node:path');
const D=require('../../domain.js');
require('../../mod-cine-domain.js');

const ALPHA='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const genCode=()=>Array.from(crypto.randomBytes(8),b=>ALPHA[b%ALPHA.length]).join('');
const fmtCode=c=>c.slice(0,4)+'-'+c.slice(4);
const normCode=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const sha=t=>crypto.createHash('sha256').update(t).digest('hex');
const newToken=()=>crypto.randomBytes(32).toString('base64url');
const mesHoy=()=>new Date().toISOString().slice(0,7);
const puedeMutar=(s,op,p)=>{
  const tipo=op&&op.type,payload=op&&op.payload;
  if(!['ingreso.set','ingreso.del','recurrente.set','recurrente.del','escenario.set','escenario.del'].includes(tipo))return true;
  if(!payload||payload.p!==p)return false;
  return true;
};
const prepararOp=(s,op,p)=>{
  if(op&&op.payload&&typeof op.payload==='object'){
    if(op.type==='modulo.set'||op.type==='cine.ganas'||op.type==='cine.rating')return {...op,payload:{...op.payload,p}};
    if(op.type==='cine.listo')return {...op,payload:{...op.payload,p,ahora:Date.now()+3000}};
    if(op.type==='cine.add')return {...op,payload:{...op.payload,por:p}};
  }
  if(op&&['ingreso.del','recurrente.del','escenario.del'].includes(op.type)&&op.payload&&typeof op.payload==='object')return {...op,payload:{...op.payload,p}};
  if(!op||op.type!=='ajustes.set'||!op.payload||!Array.isArray(op.payload.personas)||op.payload.personas.length!==2)return op;
  const personas=op.payload.personas.map((x,i)=>i===p?x:s.personas[i]);
  return {...op,payload:{...op.payload,personas}};
};
const pub=(s,p)=>{
  D.normalizeState(s);const{seen,...rest}=s,otro=p===0?1:0;
  return {...rest,
    personas:s.personas.map((x,i)=>({n:x.n,i:i===p?x.i:0})),
    ingresos:s.ingresos.filter(i=>i.vis==='compartido'||i.p===p),
    recurrentes:s.recurrentes.filter(r=>r.vis==='compartido'||r.p===p),
    escenarios:s.escenarios.filter(e=>e.vis==='compartido'||e.p===p),
    privadoImpacto:{
      ingresosMensuales:D.ingresoMensualPersona(s.personas,s.ingresos,otro),
      gastosMensuales:s.recurrentes.filter(r=>r.vis==='personal'&&r.p===otro&&r.activo).reduce((t,r)=>t+r.monto,0)
    }
  };
};
const view=(s,p)=>({state:pub(s,p),derived:D.derived(s,mesHoy())});

const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.json':'application/json'};
// Solo estos archivos del directorio del cliente son públicos.
const PUBLIC=/^\/(index\.html|app\.html|landing\.css|landing\.js|app\.css|app\.js|domain\.js|mod-cine-domain\.js|cine\.js|icons\.js|catalog\.js|sim\.js|cierre\.js|sheets\.js|categorias\.js|ambiente\.js|sw\.js|manifest\.webmanifest|icon\.svg|icon-(192|512)\.png|brands\/[a-z0-9]+\.webp)$/;

function buildApp({repo,clientDir,logger=false,tmdbToken=process.env.TMDB_READ_ACCESS_TOKEN||'',tmdbApiKey=process.env.TMDB_API_KEY||'',tmdbFetch=globalThis.fetch}){
  const app=Fastify({logger,bodyLimit:256*1024,trustProxy:false});
  const hits=new Map(),tmdbCache=new Map();
  const limited=(ip,max=20)=>{const now=Date.now(),a=(hits.get(ip)||[]).filter(t=>now-t<60000);a.push(now);hits.set(ip,a);return a.length>max};

  app.addHook('onRequest',async(req,reply)=>{
    reply.header('X-Content-Type-Options','nosniff').header('Referrer-Policy','no-referrer')
      .header('Access-Control-Allow-Origin','*').header('Access-Control-Allow-Headers','Authorization, Content-Type').header('Access-Control-Allow-Methods','GET,POST,OPTIONS');
    if(req.method==='OPTIONS')return reply.code(204).send();
  });
  const auth=async(req,reply)=>{
    const m=/^Bearer (\S+)$/.exec(req.headers.authorization||'');
    const a=m&&await repo.authToken(sha(m[1]));
    if(!a)return reply.code(401).send({error:'no autorizado'});
    req.auth=a;
  };

  app.get('/api/health',async()=>({ok:true}));

  app.get('/api/tmdb/search',async(req,reply)=>{
    if(limited('tmdb:'+req.ip,30))return reply.code(429).send({error:'demasiadas búsquedas'});
    const q=String(req.query&&req.query.q||'').trim();
    if(q.length<2||q.length>80)return reply.code(400).send({error:'búsqueda inválida'});
    if(!tmdbToken&&!tmdbApiKey)return reply.code(503).send({error:'catálogo TMDB no configurado'});
    const key=q.toLocaleLowerCase('es'),cached=tmdbCache.get(key),now=Date.now();
    if(cached&&cached.expires>now)return cached.body;
    try{
      const url='https://api.themoviedb.org/3/search/multi?query='+encodeURIComponent(q)+'&include_adult=false&language=es-CL&page=1'+(tmdbToken?'':'&api_key='+encodeURIComponent(tmdbApiKey));
      const headers={accept:'application/json'};if(tmdbToken)headers.Authorization='Bearer '+tmdbToken;
      const r=await tmdbFetch(url,{headers,signal:AbortSignal.timeout(7000)});
      if(!r.ok)throw new Error('tmdb '+r.status);
      const j=await r.json(),results=(Array.isArray(j.results)?j.results:[]).filter(x=>x&&['movie','tv'].includes(x.media_type)).slice(0,20).map(x=>{
        const fecha=x.media_type==='movie'?x.release_date:x.first_air_date,titulo=x.media_type==='movie'?x.title:x.name;
        return {tmdb:x.id,titulo:String(titulo||'').slice(0,80),tipo:x.media_type==='movie'?'pelicula':'serie',...(fecha&&/^\d{4}/.test(fecha)?{anio:+fecha.slice(0,4)}:{}),...(typeof x.poster_path==='string'&&/^\/[A-Za-z0-9_.-]+$/.test(x.poster_path)?{poster:x.poster_path}:{}),...(x.overview?{sinopsis:String(x.overview).slice(0,500)}:{})};
      }).filter(x=>Number.isSafeInteger(x.tmdb)&&x.tmdb>0&&x.titulo);
      const body={results};if(tmdbCache.size>=100)tmdbCache.delete(tmdbCache.keys().next().value);tmdbCache.set(key,{expires:now+15*60*1000,body});return body;
    }catch(error){app.log.error({err:error},'TMDB search failed');return reply.code(502).send({error:'TMDB no disponible'})}
  });

  app.post('/api/households',async(req,reply)=>{
    if(limited(req.ip))return reply.code(429).send({error:'demasiadas solicitudes'});
    const b=req.body||{};let nombre;
    try{nombre=b.nombre==null?'Persona A':String(b.nombre).trim().slice(0,20)||'Persona A'}catch{return reply.code(400).send({error:'nombre inválido'})}
    const state=D.emptyState([{n:nombre,i:0},{n:'Persona B',i:0}]);
    let hid,token,code;
    for(let i=0;;i++){
      hid=crypto.randomBytes(12).toString('hex');token=newToken();code=genCode();
      try{await repo.createHousehold({hid,code,tokenHash:sha(token),state});break}
      catch(e){if(i>=4||e.message!=='código en uso')throw e}
    }
    return reply.code(201).send({token,p:0,code:fmtCode(code),...view({...state,version:1},0)});
  });

  app.post('/api/join',async(req,reply)=>{
    if(limited(req.ip,10))return reply.code(429).send({error:'demasiadas solicitudes'});
    const b=req.body||{},code=normCode(b.code),token=newToken();
    const r=await repo.join(code,sha(token));
    if(r===null)return reply.code(404).send({error:'código inválido'});
    if(r==='full')return reply.code(409).send({error:'este hogar ya tiene dos personas'});
    const nombre=String(b.nombre||'Persona B').trim().slice(0,20)||'Persona B';
    const{state}=await repo.update(r.hid,s=>{s.personas[1].n=nombre});
    return reply.code(201).send({token,p:1,code:fmtCode(code),...view(state,1)});
  });

  app.get('/api/state',{preHandler:auth},async(req)=>{
    const s=await repo.load(req.auth.hid);return {p:req.auth.p,code:fmtCode(await repo.codeOf(req.auth.hid)),...view(s,req.auth.p)};
  });

  app.post('/api/sync',{preHandler:auth},async(req,reply)=>{
    const ops=req.body&&req.body.ops;
    if(!Array.isArray(ops)||ops.length>200)return reply.code(400).send({error:'ops inválidas (máx. 200)'});
    const{result,state}=await repo.update(req.auth.hid,s=>{
      D.normalizeState(s);
      const prepared=ops.map(op=>prepararOp(s,op,req.auth.p));
      return D.applyOps(s,prepared,(state,current)=>puedeMutar(state,current,req.auth.p));
    });
    return {p:req.auth.p,results:result,...view(state,req.auth.p)};
  });

  // Cliente estático con lista blanca (sin directory listing ni path traversal)
  if(clientDir){
    const serve=(url,reply)=>{
      let p;try{p=decodeURIComponent(url.split('?')[0])}catch{return reply.code(400).send()}
      if(p==='/')p='/index.html';
      if(!PUBLIC.test(p))return reply.code(404).send({error:'no encontrado'});
      const f=path.join(clientDir,p);if(!f.startsWith(clientDir+path.sep)||!fs.existsSync(f))return reply.code(404).send({error:'no encontrado'});
      reply.header('Content-Type',MIME[path.extname(f)]||'application/octet-stream').header('Cache-Control',p==='/sw.js'?'no-cache':'no-cache');
      return reply.send(fs.readFileSync(f));
    };
    app.get('/*',(req,reply)=>serve(req.url,reply));
  }
  app.setNotFoundHandler((req,reply)=>reply.code(404).send({error:'no encontrado'}));
  app.setErrorHandler((err,req,reply)=>{
    if(err.validation||err.statusCode===400||err.statusCode===413)return reply.code(err.statusCode||400).send({error:'solicitud inválida'});
    req.log.error(err);return reply.code(500).send({error:'error interno'});
  });
  return app;
}
module.exports={buildApp};

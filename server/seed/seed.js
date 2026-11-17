'use strict';
/* Datos de PRUEBA para desarrollo. Uso: npm run seed  (o DATA_DIR=/ruta npm run seed)
   Crea un hogar con Ana y gastos de ejemplo (fechas relativas a hoy) y deja libre el
   lugar de la segunda persona: en la app, "unirse con código" como Tomás.
   No toca nada si ya hay datos (usa FORZAR=1 para sembrar igual en otro hogar). */
const fs=require('node:fs');const path=require('node:path');
const {buildApp}=require('../src/app');const {createFileRepo}=require('../src/repo');
const dir=process.env.DATA_DIR||path.join(__dirname,'..','data');
if(fs.existsSync(path.join(dir,'index.json'))&&!process.env.FORZAR){console.log('Ya hay datos en '+dir+' (FORZAR=1 para sembrar igual).');process.exit(0)}
(async()=>{
  const app=buildApp({repo:createFileRepo(dir)});
  const h=await app.inject({method:'POST',url:'/api/households',payload:{nombre:'Ana'}});
  const {token,code}=h.json();
  const hoy=Date.now();
  const ops=require('./gastos.json').map((g,i)=>({id:'seed'+String(i+1).padStart(4,'0'),type:'gasto.add',payload:{
    id:'gseed'+String(i+1).padStart(3,'0'),desc:g.desc,monto:g.monto,cat:g.cat,p:g.p,div:g.div,
    f:new Date(hoy-g.dias*864e5).toISOString().slice(0,10)}}));
  const r=await app.inject({method:'POST',url:'/api/sync',payload:{ops},headers:{authorization:'Bearer '+token}});
  const bad=(r.json().results||[]).filter(x=>x.status!=='applied');
  if(bad.length){console.error('ops con error:',JSON.stringify(bad));process.exit(1)}
  console.log('Hogar de prueba creado en '+dir+'\nCódigo: '+code+'  (unirse como Tomás desde la app)');
})();

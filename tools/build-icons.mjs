// Genera icons.js con un subconjunto de Lucide (ISC) y Simple Icons (CC0). Uso: node tools/build-icons.mjs <dir con node_modules>
import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const base=path.resolve(process.argv[2]||'.');const req=createRequire(base+'/');
const si=req('simple-icons');
const LUCIDE=['house','shopping-cart','zap','droplet','flame','wifi','fuel','pill','utensils','coffee','paw-print','dumbbell','bus','car','gift','shirt','clapperboard','plane','stethoscope','graduation-cap','bike','shopping-bag','baby','wrench','ticket','receipt','smartphone','piggy-bank','sparkles','plus','x'];
const BRANDS=['uber','netflix','spotify','youtube','hbomax','steam','playstation','starbucks','mcdonalds','apple','google','icloud','shell','waze','ubereats','mercadopago','movistar','twitch','audible','crunchyroll'];
const out={lucide:{},brand:{}};
for(const n of LUCIDE){const f=path.join(base,'node_modules/lucide-static/icons',n+'.svg');if(!fs.existsSync(f)){console.error('falta lucide',n);process.exit(1)}
  out.lucide[n]=fs.readFileSync(f,'utf8').replace(/<!--[\s\S]*?-->/g,'').replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'').replace(/\s+/g,' ').trim()}
for(const b of BRANDS){const k='si'+b[0].toUpperCase()+b.slice(1);const v=Object.values(si).find(x=>x&&x.slug===b);if(!v){console.error('falta marca',b);process.exit(1)}out.brand[b]={p:v.path,h:v.hex}}
fs.writeFileSync(new URL('../icons.js',import.meta.url),'/* generado por tools/build-icons.mjs · Lucide (ISC) + Simple Icons (CC0) */\nwindow.DUO_ICONS='+JSON.stringify(out)+';\n');
console.log('ok',Object.keys(out.lucide).length,'lucide',Object.keys(out.brand).length,'marcas');

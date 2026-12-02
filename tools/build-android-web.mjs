import {cp,copyFile,mkdir,rm,readFile,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=join(root,'android-web');
const files=['app.css','app.js','domain.js','mod-cine-domain.js','cine.js','icons.js','catalog.js','sim.js','cierre.js','sheets.js','categorias.js','ambiente.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'];

await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
for(const file of files)await copyFile(join(root,file),join(out,file));
await cp(join(root,'brands'),join(out,'brands'),{recursive:true});

const apiBase=String(process.env.DUO_API_BASE||'').replace(/\/$/,'');
await writeFile(join(out,'native-config.js'),`window.DUO_API_BASE=${JSON.stringify(apiBase)};\n`);
let html=await readFile(join(root,'app.html'),'utf8');
html=html.replace('href="index.html"','href="index.html" data-native-home');
html=html.replace('<script src="domain.js"></script>','<script src="native-config.js"></script>\n<script src="domain.js"></script>');
await writeFile(join(out,'index.html'),html);
console.log(`Android web: ${files.length+3} entradas preparadas en ${out}${apiBase?' con API '+apiBase:''}`);

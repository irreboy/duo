'use strict';
/* Repositorio de hogares. Contrato (lo único que la API conoce):
   createHousehold({hid,code,tokenHash,state}) · join(code,tokenHash)->{hid,p}|null|'full' · authToken(hash)->{hid,p}|null
   load(hid)->state|null · update(hid, fn(state)->result) con exclusión mutua y version++ ·
   Para pasar a Postgres se reemplaza este archivo por otro que cumpla el mismo contrato. */
const fs=require('node:fs');const path=require('node:path');

function createFileRepo(dir){
  fs.mkdirSync(path.join(dir,'households'),{recursive:true});
  const idxFile=path.join(dir,'index.json');
  let idx={codes:{},tokens:{}};try{idx=JSON.parse(fs.readFileSync(idxFile,'utf8'))}catch{}
  const chains=new Map();
  const lock=(key,fn)=>{const prev=chains.get(key)||Promise.resolve();const run=prev.then(fn);chains.set(key,run.catch(()=>{}));return run};
  const hfile=hid=>{if(!/^[a-f0-9]{16,64}$/.test(hid))throw new Error('hid inválido');return path.join(dir,'households',hid+'.json')};
  const atomic=(file,data)=>{const tmp=file+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,data,{mode:0o600});fs.renameSync(tmp,file)};
  const saveIdx=()=>atomic(idxFile,JSON.stringify(idx));
  const read=hid=>{try{return JSON.parse(fs.readFileSync(hfile(hid),'utf8'))}catch{return null}};
  const members=hid=>Object.values(idx.tokens).filter(t=>t.hid===hid).length;
  return {
    createHousehold({hid,code,tokenHash,state}){return lock('idx',async()=>{
      if(idx.codes[code])throw new Error('código en uso');
      atomic(hfile(hid),JSON.stringify({...state,version:1}));idx.codes[code]=hid;idx.tokens[tokenHash]={hid,p:0};saveIdx()})},
    join(code,tokenHash){return lock('idx',async()=>{
      const hid=idx.codes[code];if(!hid)return null;if(members(hid)>=2)return 'full';
      idx.tokens[tokenHash]={hid,p:1};saveIdx();return {hid,p:1}})},
    async authToken(hash){return idx.tokens[hash]||null},
    async codeOf(hid){return Object.keys(idx.codes).find(c=>idx.codes[c]===hid)||null},
    async load(hid){return read(hid)},
    update(hid,fn){return lock(hid,async()=>{
      const s=read(hid);if(!s)throw new Error('hogar inexistente');
      const result=await fn(s);s.version=(s.version||0)+1;atomic(hfile(hid),JSON.stringify(s));return {result,state:s}})},
    async memberCount(hid){return members(hid)}
  };
}
module.exports={createFileRepo};

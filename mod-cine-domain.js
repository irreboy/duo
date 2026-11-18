/* Cine: lista compartida de películas y series. Lógica pura cliente/servidor. */
(function(root,factory){if(typeof module==='object'&&module.exports)factory(require('./domain.js'));else factory(root.DuoDomain)})(typeof self!=='undefined'?self:this,function(D){
'use strict';
const {int,str,id,oneOf,person,fail}=D.v,MAX_ITEMS=300;
const find=(s,p)=>{const x=s.cine.find(i=>i.id===id(p.id));if(!x)fail('título inexistente');return x};
D.registrarModulo({id:'cine',slice:'cine',init:()=>[],defaultOn:true,ops:{
  add(s,p){
    const poster=p.poster==null?null:str(p.poster,80,'póster');
    if(poster&&!/^\/[A-Za-z0-9_.-]+$/.test(poster))fail('póster inválido');
    const x={id:id(p.id),titulo:str(p.titulo,80,'título'),tipo:oneOf(p.tipo||'pelicula',['pelicula','serie'],'tipo'),estado:'pendiente',ganas:[],rating:[null,null],nota:'',por:person(p.por)};
    if(p.anio!=null)x.anio=int(p.anio,1880,2100,'año');
    if(p.tmdb!=null)x.tmdb=int(p.tmdb,1,1000000000,'tmdb');
    if(poster)x.poster=poster;
    if(p.sinopsis)x.sinopsis=str(p.sinopsis,500,'sinopsis');
    if(s.cine.some(i=>i.id===x.id))return 'duplicate';
    if(x.tmdb&&s.cine.some(i=>i.tmdb===x.tmdb))fail('ya está en la lista');
    if(s.cine.length>=MAX_ITEMS)fail('la lista está llena');
    s.cine.push(x);
  },
  estado(s,p){const x=find(s,p),estado=oneOf(p.estado,['pendiente','elegida','vista'],'estado');if(estado==='elegida')s.cine.forEach(i=>{if(i.estado==='elegida')i.estado='pendiente'});x.estado=estado},
  ganas(s,p){const x=find(s,p),q=person(p.p),on=p.v===true;x.ganas=x.ganas.filter(n=>n!==q);if(on)x.ganas.push(q)},
  rating(s,p){const x=find(s,p),q=person(p.p),r=int(p.r,0,5,'calificación');x.rating[q]=r||null},
  nota(s,p){find(s,p).nota=p.texto==null||p.texto===''?'':str(p.texto,200,'nota')},
  del(s,p){id(p.id);s.cine=s.cine.filter(i=>i.id!==p.id)}
}});
});

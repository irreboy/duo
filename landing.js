'use strict';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const sm=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;
const REDUCE=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=s=>document.querySelector(s);
const clp=n=>'$'+Math.round(n).toLocaleString('es-CL');

/* ---------- motor de escenas ---------- */
const scenes=[];
function scene(id,fn){const el=document.getElementById(id);scenes.push({id,el,fn,p:0,top:0,len:1})}
function measure(){scenes.forEach(s=>{s.top=s.el.getBoundingClientRect().top+scrollY;s.len=Math.max(1,s.el.offsetHeight-innerHeight)});buildKeys()}
const sc=id=>scenes.find(s=>s.id===id);

/* ---------- WebGL: dos cuerpos que se acercan, se funden y se reparten ---------- */
const cv=$('#gl'),gl=cv.getContext('webgl',{antialias:false,alpha:false});
let prog,uRes,uT,uA,uB;
if(gl){
  const vs='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs=`precision highp float;uniform vec2 u_res;uniform float u_t;uniform vec3 u_A;uniform vec3 u_B;
  void main(){
    vec2 uv=gl_FragCoord.xy/u_res;vec2 p=(uv*2.-1.)*vec2(u_res.x/u_res.y,1.);
    p+=.035*vec2(sin(p.y*3.1+u_t*.7),cos(p.x*2.7+u_t*.6));
    vec2 dA=p-u_A.xy,dB=p-u_B.xy;
    float fA=u_A.z*u_A.z/max(dot(dA,dA),1e-4),fB=u_B.z*u_B.z/max(dot(dB,dB),1e-4);
    float f=fA+fB;
    vec3 cA=vec3(1.,.478,.349),cB=vec3(.718,.631,1.);
    vec3 col=(cA*fA+cB*fB)/f;
    vec3 bg=mix(vec3(.078,.055,.141),vec3(.13,.085,.23),uv.y*.8+.1);
    float m=smoothstep(.96,1.04,f),shade=smoothstep(1.,3.5,f);
    vec3 blob=col*(.72+.32*shade)+vec3(.1)*shade*shade;
    float halo=smoothstep(.3,1.,f)*(1.-m);
    vec3 c=bg+col*halo*.22;c=mix(c,blob,m);
    float g=fract(sin(dot(gl_FragCoord.xy+fract(u_t)*91.,vec2(12.9898,78.233)))*43758.5453);
    c+=(g-.5)*.03;gl_FragColor=vec4(c,1.);
  }`;
  const mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
  prog=gl.createProgram();gl.attachShader(prog,mk(gl.VERTEX_SHADER,vs));gl.attachShader(prog,mk(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);gl.useProgram(prog);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  uRes=gl.getUniformLocation(prog,'u_res');uT=gl.getUniformLocation(prog,'u_t');uA=gl.getUniformLocation(prog,'u_A');uB=gl.getUniformLocation(prog,'u_B');
}
function sizeGL(){const d=Math.min(1.5,devicePixelRatio||1);cv.width=Math.round(innerWidth*d);cv.height=Math.round(innerHeight*d);if(gl)gl.viewport(0,0,cv.width,cv.height)}
sizeGL();

/* keyframes: [escena, fracción, A(x,y,r), B(x,y,r)]  (x en unidades de alto; y: arriba +) */
const KEYS=[
 ['hero',0,   [.55,.30,.44],[1.05,-.30,.38]],
 ['hero',1,   [.45,.15,.42],[.95,-.10,.36]],
 ['boletas',0,[-.9,.35,.45],[-.55,-.35,.36]],
 ['boletas',1,[-.85,.1,.5],[-.5,-.5,.38]],
 ['juntos',.1,[.62,.05,.44],[1.0,-.05,.38]],
 ['juntos',.5,[.8,.0,.44],[.98,.0,.44]],
 ['juntos',.95,[.7,.0,.54],[1.12,.02,.33]],
 ['phone',.05,[-1.05,.5,.5],[1.05,-.55,.5]],
 ['phone',1,  [-1.1,-.3,.55],[1.1,.4,.5]],
 ['ticker',0, [-.8,-.9,.7],[.8,-1.0,.6]],
 ['meta',.1,  [-1.0,-.15,.42],[-.55,.5,.3]],
 ['meta',1,   [-.95,.25,.5],[-.6,-.35,.36]],
 ['cierre',.1,[-.35,-1.25,.62],[.35,-1.3,.58]],
 ['cierre',1, [-.2,-1.2,.62],[.2,-1.2,.62]]
];
let keyY=[];
function buildKeys(){
  keyY=KEYS.map(k=>{
    if(k[0]==='ticker'){const e=$('#ticker');return e.getBoundingClientRect().top+scrollY-innerHeight*.6}
    const s=sc(k[0]);return s.top+k[1]*s.len});
}
const cur={A:[.55,.3,.44],B:[1.05,-.3,.38]};
function target(y){
  let i=0;while(i<KEYS.length-2&&y>keyY[i+1])i++;
  const a=KEYS[i],b=KEYS[i+1],span=Math.max(1,keyY[i+1]-keyY[i]),t=sm(0,1,clamp((y-keyY[i])/span));
  return{A:a[2].map((v,k)=>lerp(v,b[2][k],t)),B:a[3].map((v,k)=>lerp(v,b[3][k],t))};
}
function drawGL(time,dt){
  if(!gl)return;
  const asp=innerWidth/innerHeight,port=asp<.9,tg=target(scrollY),k=1-Math.exp(-dt/220),T=time*.001;
  ['A','B'].forEach((n,j)=>{for(let i=0;i<3;i++)cur[n][i]+=(tg[n][i]-cur[n][i])*k});
  const fx=(c,j)=>{
    let x=c[0],y=c[1],r=c[2];
    if(port){x=x*.55;y=y*.55-.5;r=r*.82}
    const ph=T*.5+j*2.1;x+=Math.sin(ph)*.05;y+=Math.cos(ph*1.3)*.04;
    return[x,y,r];
  };
  const A=fx(cur.A,0),B=fx(cur.B,1);
  gl.uniform2f(uRes,cv.width,cv.height);gl.uniform1f(uT,T);gl.uniform3f(uA,A[0],A[1],A[2]);gl.uniform3f(uB,B[0],B[1],B[2]);
  gl.drawArrays(gl.TRIANGLES,0,3);
}

/* ---------- escenas ---------- */
const heroIn=$('#heroIn');
scene('hero',p=>{const a=sm(.18,.7,p);heroIn.style.opacity=1-a;heroIn.style.transform=`translateY(${-a*80}px)`;heroIn.style.filter=`blur(${a*16}px)`});


/* ---------- Boletas: 90 papeles sueltos -> una sola cuenta ---------- */
const rc=$('#rc'),rx=rc.getContext('2d'),boT1=$('#boT1'),boT2=$('#boT2');
const ITEMS=[['Arriendo','$420.000',0],['Súper semanal','$68.500',1],['Cena Barrio Italia','$42.000',0],['Bencina','$35.000',1],['Internet + luz','$74.000',1],['Farmacia','$18.900',0]];
const NR=90,RP=[];let RW=0,RH=0,rdpr=1,rec={x:0,y:0,w:0,h:0,rowH:0};
const rr=(a,b)=>a+Math.random()*(b-a);
for(let i=0;i<NR;i++)RP.push({row:i%ITEMS.length,sx:Math.random(),sy:Math.random(),w:rr(46,84),h:rr(70,120),r:rr(-.9,.9),ph:rr(0,6.3),sp:rr(.4,1),d:Math.random(),lil:Math.random()<.5,ln:2+Math.floor(Math.random()*3)});
function sizeRc(){
  rdpr=Math.min(2,devicePixelRatio||1);RW=innerWidth;RH=innerHeight;rc.width=RW*rdpr;rc.height=RH*rdpr;rx.setTransform(rdpr,0,0,rdpr,0,0);
  const wide=RW>820,w=Math.min(380,RW*.86),rowH=wide?Math.min(46,RH*.078):Math.min(34,RH*.056),pad=wide?22:16,head=wide?64:46,foot=wide?92:70,h=head+ITEMS.length*rowH+foot+pad;
  rec={w,h,rowH,pad,head,foot,x:wide?RW*.68-w/2:RW/2-w/2,y:wide?Math.max(RH*.5-h/2,RH*.1):Math.max(RH-h-10,RH*.3)};
}
sizeRc();addEventListener('resize',sizeRc);
let boP=0;
function drawReceipts(time){
  rx.clearRect(0,0,RW,RH);
  const p=boP,conv=sm(.12,.62,p),paper=sm(.42,.64,p),fadeP=sm(.5,.66,p);
  // la cuenta (papel crema)
  if(paper>0){
    const R=rec,sl=(1-paper)*40;
    rx.save();rx.globalAlpha=paper;rx.shadowColor='rgba(0,0,0,.45)';rx.shadowBlur=40;rx.shadowOffsetY=18;
    rx.fillStyle='#F6EEFF';
    // borde dentado inferior
    rx.beginPath();rx.moveTo(R.x,R.y+sl);rx.lineTo(R.x+R.w,R.y+sl);rx.lineTo(R.x+R.w,R.y+sl+R.h);
    const t=10;for(let x=R.x+R.w;x>R.x;x-=t){rx.lineTo(x-t/2,R.y+sl+R.h+6);rx.lineTo(x-t,R.y+sl+R.h)}
    rx.closePath();rx.fill();rx.restore();
    rx.save();rx.globalAlpha=paper;rx.fillStyle='#140E24';rx.textBaseline='middle';
    rx.font='700 22px "Bricolage Grotesque",system-ui,sans-serif';rx.fillText('Dúo',R.x+R.pad,R.y+sl+32);
    rx.font='400 11px "DM Mono",ui-monospace,monospace';rx.fillStyle='#6b5f86';rx.textAlign='right';rx.fillText('NOVIEMBRE 2026',R.x+R.w-R.pad,R.y+sl+32);
    rx.textAlign='left';
    ITEMS.forEach((it,i)=>{
      const a=sm(.56+i*.04,.64+i*.04,p),y=R.y+sl+R.head+i*R.rowH+R.rowH/2;
      rx.globalAlpha=a*paper;
      rx.fillStyle=it[2]?'#B7A1FF':'#FF7A59';rx.beginPath();rx.arc(R.x+R.pad+5,y,5,0,6.3);rx.fill();
      rx.fillStyle='#140E24';rx.font='500 14px "Bricolage Grotesque",system-ui,sans-serif';rx.fillText(it[0],R.x+R.pad+20,y);
      rx.textAlign='right';rx.font='500 13px "DM Mono",ui-monospace,monospace';rx.fillText(it[1],R.x+R.w-R.pad,y);rx.textAlign='left';
      rx.strokeStyle='rgba(20,14,36,.12)';rx.setLineDash([3,4]);rx.beginPath();rx.moveTo(R.x+R.pad,y+R.rowH/2);rx.lineTo(R.x+R.w-R.pad,y+R.rowH/2);rx.stroke();rx.setLineDash([]);
    });
    const ty=R.y+sl+R.head+ITEMS.length*R.rowH+R.foot/2+4,ta=sm(.84,.94,p);
    rx.globalAlpha=ta*paper;rx.fillStyle='#6b5f86';rx.font='400 11px "DM Mono",ui-monospace,monospace';rx.fillText('TOMÁS LE DEBE A ANA',R.x+R.pad,ty-14);
    rx.fillStyle='#FF7A59';rx.font='700 36px "Bricolage Grotesque",system-ui,sans-serif';rx.fillText('$102.300',R.x+R.pad,ty+14);
    rx.restore();
  }
  // papeles sueltos
  for(const q of RP){
    const t0=clamp((conv*1.6-q.d*.6)/.4),e=t0*t0*(3-2*t0);
    const row=rec.y+rec.head+q.row*rec.rowH+rec.rowH/2,tx=rec.x+rec.w/2,tw=rec.w-rec.pad*2,th=rec.rowH*.7;
    const tt=time*.0004*q.sp+q.ph,amp=REDUCE?0:24*(1-e);
    const x=lerp(q.sx*RW+Math.sin(tt)*amp,tx,e),y=lerp(q.sy*RH+Math.cos(tt*.8)*amp+(1-sm(0,.12,p))*-RH*.6,row,e);
    const w=lerp(q.w,tw,e),h=lerp(q.h,th,e),rot=lerp(q.r+Math.sin(tt)*.1,0,e);
    const a=(1-fadeP*e)*sm(0,.06,p+q.d*.05);
    if(a<=.01)continue;
    rx.save();rx.globalAlpha=a;rx.translate(x,y);rx.rotate(rot);
    rx.shadowColor='rgba(0,0,0,.35)';rx.shadowBlur=14*(1-e);rx.shadowOffsetY=6*(1-e);
    rx.fillStyle=q.lil?'#B7A1FF':'#FF7A59';rx.fillRect(-w/2,-h/2,w,h);
    rx.shadowColor='transparent';rx.fillStyle='rgba(20,14,36,.28)';
    const lm=1-e;if(lm>.05){for(let l=0;l<q.ln;l++){rx.fillRect(-w/2+7,-h/2+10+l*9,(w-14)*(l?.62:.9),3)}rx.fillRect(-w/2+7,h/2-14,w*.3,4)}
    rx.restore();
  }
}
scene('boletas',p=>{
  boP=p;
  const a=sm(.0,.08,p)*(1-sm(.3,.42,p));
  boT1.style.opacity=a;boT1.style.transform=(innerWidth>820?'translateY(-50%) ':'')+`translateY(${(1-sm(0,.08,p))*30-sm(.3,.42,p)*40}px)`;boT1.style.filter=`blur(${(1-a)*12}px)`;
  const b=sm(.8,.92,p);
  boT2.style.opacity=b;boT2.style.transform=(innerWidth>820?'translateY(-50%) ':'')+`translateY(${(1-b)*40}px)`;boT2.style.filter=`blur(${(1-b)*12}px)`;
});

const s1=$('#swap1'),s2=$('#swap2'),bA=$('#bA'),pA=$('#pA'),pB=$('#pB'),modo=$('#modo');
scene('juntos',p=>{
  const in1=sm(0,.1,p),out1=sm(.38,.5,p);
  s1.style.opacity=in1*(1-out1);s1.style.transform=`translateY(${(1-in1)*40-out1*50}px)`;s1.style.filter=`blur(${(1-in1)*12+out1*14}px)`;
  const in2=sm(.5,.62,p);
  s2.style.opacity=in2;s2.style.transform=`translateY(${(1-in2)*50}px)`;s2.style.filter=`blur(${(1-in2)*14}px)`;
  const m=sm(.66,.92,p),a=lerp(50,60,m);
  bA.style.clipPath=`inset(0 ${100-a}% 0 0)`;pA.textContent=Math.round(a);pB.textContent=Math.round(100-a);
  modo.textContent=m>.5?'Proporcional al ingreso':'Mitad y mitad';
});

const ph=$('#phoneEl'),sin=$('#sin'),sNum=$('#sNum'),cos=[...document.querySelectorAll('.co')];
scene('phone',p=>{
  const up=sm(0,.18,p);
  ph.style.transform=`translateY(${(1-up)*70}vh) scale(${lerp(.75,1,up)}) rotateX(${(1-up)*28}deg)`;
  ph.style.opacity=clamp(up*3);
  sNum.textContent=clp(102300*sm(.12,.34,p));
  const over=Math.max(0,sin.scrollHeight-ph.clientHeight+10);
  sin.style.transform=`translateY(${-over*sm(.4,.78,p)}px)`;
  const r=[[.12,.38],[.4,.66],[.7,.92]];
  cos.forEach((c,i)=>{const[a,b]=r[i];const t=sm(a,a+.06,p)*(1-sm(b-.06,b,p));c.style.opacity=t;c.style.transform=(innerWidth>820?`translateY(-50%) `:'')+`translateY(${(1-t)*30}px)`;c.style.filter=`blur(${(1-t)*10}px)`});
  ph.style.transform+=` translateY(${-sm(.9,1,p)*20}vh)`;
});

const r1=$('.r1'),r2=$('.r2'),tk=$('#ticker');
function ticker(){const t=tk.getBoundingClientRect(),prog=(innerHeight-t.top)/(innerHeight+t.height);
  r1.style.transform=`translate3d(${-prog*40}%,0,0)`;r2.style.transform=`translate3d(${-60+prog*40}%,0,0)`}

const prg=$('#prg'),rPct=$('#rPct');
scene('meta',p=>{const v=sm(.1,.8,p)*41.3;prg.style.strokeDashoffset=100-v;rPct.textContent=Math.round(v)});

const ci=$('#ci');
scene('cierre',p=>{const t=sm(.15,.5,p);ci.style.opacity=t;ci.style.transform=`translateY(${(1-t)*50}px) scale(${lerp(.96,1,t)})`});

/* ---------- loop ---------- */
addEventListener('resize',()=>{sizeGL();measure()});addEventListener('load',measure);
measure();
let last=0;
function frame(time){
  const dt=Math.min(600,time-last||16);last=time;const k=1-Math.exp(-dt/90);
  scenes.forEach(s=>{const tg=clamp((scrollY-s.top)/s.len);s.p=REDUCE?tg:s.p+(tg-s.p)*k;if(Math.abs(s.p-tg)<.0004)s.p=tg;s.fn(s.p)});
  ticker();drawGL(time,dt);drawReceipts(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

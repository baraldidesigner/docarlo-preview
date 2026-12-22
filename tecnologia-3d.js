/* Animação 3D — Tecnologia aplicada */
(()=>{
const root=document.getElementById('dc-peca-em-processo');
const view=root.querySelector('.dc-view');
const glc=root.querySelector('.dc-gl'), ovc=root.querySelector('.dc-overlay'), octx=ovc.getContext('2d');
const stage=root.querySelector('.dc-stage'), toggle=root.querySelector('.dc-toggle');
const toggleLabel=toggle.querySelector('.dc-toggle__label')||toggle;
// Etapas da jornada ao lado da animação (Fase 4 do redesign)
const stepBtns=[...root.querySelectorAll('.dc-tec__step')];

// Câmera ortográfica: largura visível em mm, deslocamento vertical e elevação
const VIEW_W=300, SY0=6, ELEV=40*Math.PI/180, SE=Math.sin(ELEV), CE=Math.cos(ELEV);

// Linha do tempo única: rótulos, barra de etapas e animação leem daqui
const PHASES=[
  {label:'Peça física',          start:0,   end:1.6,  show:0.8},
  {label:'Escaneamento 3D',      start:1.6, end:4.6,  show:3.1},
  {label:'Nuvem de pontos',      start:4.6, end:6.6,  show:5.6},
  {label:'Modelo CAD',           start:6.6, end:9.6,  show:8.6},
  {label:'Impressão em camadas', start:9.6, end:14.6, show:12.3},
  {label:'Protótipo',            start:14.6,end:17.8, show:15.6},
];
const LOOP=17.8, T_SCAN=[1.6,4.6], T_CAD=[6.6,7.8], T_PRINT=[9.6,14.6], T_RETURN=[16.8,17.8];
// Jornada em 4 etapas: Peça física → Escaneamento 3D → Modelo digital → Protótipo.
// Cada etapa agrupa fases da linha do tempo; "show" é o quadro exibido com a animação pausada.
const JOURNEY=[{from:0,to:0,show:0},{from:1,to:2,show:2},{from:3,to:3,show:3},{from:4,to:5,show:5}];

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};

const VERT=`attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}`;
const FRAG=`
precision highp float;
uniform vec2 uRes;
uniform float uK,uSy0,uSE,uCE,uRot;
uniform float uSweep,uBeam,uCad,uBuild,uPrint,uRet,uSolid,uComp;

struct Hit{float t;vec3 p;vec3 n;float e;float k;float R;vec2 c;};

float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
vec4 over(vec4 s,vec4 d){return s+d*(1.0-s.a);}
vec4 pm(vec3 c,float a){return vec4(c*a,a);}
float line(float d,float wpx,float fp){float w=0.5*wpx/uK;return 1.0-smoothstep(w,w+fp,d);}

// Face plana anular (com furos dos parafusos opcionais)
void plane(vec3 ro,vec3 rd,float h,float r0,float r1,float bolts,inout Hit H){
  float t=(h-ro.z)/rd.z; if(t<=0.0||t>=H.t)return;
  vec3 p=ro+rd*t; float r=length(p.xy);
  if(r<r0||r>r1)return;
  float e=min(r-r0,r1-r);
  if(bolts>0.5){
    for(int i=0;i<6;i++){
      float a=float(i)*1.0471976+0.26;
      float d=length(p.xy-81.0*vec2(cos(a),sin(a)))-7.6;
      if(d<0.0)return;
      e=min(e,d);
    }
  }
  H=Hit(t,p,vec3(0.0,0.0,1.0),e,0.0,r,vec2(0.0));
}
// Cilindro: lado externo ou parede interna (furo)
void cyl(vec3 ro,vec3 rd,vec2 c,float R,float z0,float z1,float inside,inout Hit H){
  if(z1<=z0)return;
  vec2 o=ro.xy-c; float a=dot(rd.xy,rd.xy), b=dot(o,rd.xy), cc=dot(o,o)-R*R;
  float disc=b*b-a*cc; if(disc<0.0)return;
  float s=sqrt(disc);
  float t=inside>0.5?(-b+s)/a:(-b-s)/a;
  if(t<=0.0||t>=H.t)return;
  vec3 p=ro+rd*t; if(p.z<z0||p.z>z1)return;
  vec2 q=(p.xy-c)/R*(inside>0.5?-1.0:1.0);
  H=Hit(t,p,vec3(q,0.0),min(p.z-z0,z1-p.z),inside>0.5?2.0:1.0,R,c);
}
// Flange cortada na altura "top" (48 = peça inteira; menor = impressão em andamento)
Hit geom(vec3 ro,vec3 rd,float top){
  Hit H=Hit(1e9,vec3(0.0),vec3(0.0,0.0,1.0),0.0,0.0,0.0,vec2(0.0));
  if(top<=0.0)return H;
  float ph=min(14.0,top), bt=min(48.0,top);
  if(top<=14.0) plane(ro,rd,ph,31.0,104.0,1.0,H);
  else{
    plane(ro,rd,14.0,57.0,104.0,1.0,H);
    plane(ro,rd,bt,31.0,57.0,0.0,H);
    cyl(ro,rd,vec2(0.0),57.0,14.0,bt,0.0,H);
  }
  cyl(ro,rd,vec2(0.0),104.0,0.0,ph,0.0,H);
  cyl(ro,rd,vec2(0.0),31.0,0.0,bt,1.0,H);
  for(int i=0;i<6;i++){
    float a=float(i)*1.0471976+0.26;
    cyl(ro,rd,81.0*vec2(cos(a),sin(a)),7.6,0.0,ph,1.0,H);
  }
  return H;
}
// Nuvem de pontos em grade hexagonal com leve variação, sem moiré quando o ponto fica menor que o pixel
float dotField(vec2 q,float cs,float wrapN,float fp,out float h){
  float row=floor(q.y/0.866+0.5);
  float off=mod(row,2.0)*0.5;
  float cx=floor(q.x-off+0.5);
  vec2 id=vec2(wrapN>0.5?mod(cx,wrapN):cx,row);
  h=hash(id);
  vec2 j=(vec2(hash(id+17.3),hash(id+41.7))-0.5)*0.3;
  vec2 ctr=vec2(cx+off+j.x,(row+j.y)*0.866);
  float d=length(q-ctr)*cs;
  float r=0.72;
  float cov=1.0-smoothstep(r-0.5*fp,r+0.5*fp,d);
  float frac=3.1416*r*r/(cs*cs*0.866);
  return mix(cov,frac,smoothstep(0.3*cs,0.85*cs,fp));
}
vec3 steel(vec3 n,vec3 V,vec3 L,Hit H,float fp){
  float dif=max(dot(n,L),0.0);
  vec3 hv=normalize(L+V); float sp=pow(max(dot(n,hv),0.0),70.0);
  vec3 rf=reflect(-V,n);
  float env=0.35*smoothstep(-0.4,1.0,rf.z)+0.55*exp(-pow((rf.z-0.12)*4.0,2.0));
  float fine=1.0-smoothstep(0.12,0.45,fp);
  float tool=H.k<0.5?sin(length(H.p.xy)*5.2):sin(H.p.z*6.5);
  float rim=1.0-smoothstep(0.0,0.8+fp,H.e);
  vec3 c=vec3(0.24,0.27,0.29)*(0.3+0.9*dif)+vec3(0.62,0.68,0.71)*env*0.5+sp*0.75+tool*fine*0.02+rim*0.2;
  if(H.k>1.5) c*=0.4+0.6*clamp(H.p.z/(H.R>20.0?48.0:14.0),0.0,1.0);
  return c;
}
float beam(float s,float fp){
  float l=s-uSweep;
  float env=smoothstep(-20.0,-12.0,l)*(1.0-smoothstep(0.0,1.5,l));
  float d=abs(fract(l/4.5+0.5)-0.5)*4.5;
  return env*line(d,1.4,fp)+exp(-abs(l)/2.5)*0.3;
}

void main(){
  vec2 fc=gl_FragCoord.xy;
  float sx=(fc.x-0.5*uRes.x)/uK;
  float sy=(fc.y-0.5*uRes.y)/uK+uSy0;
  vec3 F=vec3(0.0,uCE,-uSE), U=vec3(0.0,uSE,uCE);
  vec3 roW=vec3(sx,0.0,0.0)+U*sy-F*400.0, rdW=F, V=-F;
  float cr=cos(uRot), sr=sin(uRot);
  mat2 toO=mat2(cr,-sr,sr,cr), toW=mat2(cr,sr,-sr,cr);
  vec3 ro=vec3(toO*roW.xy,roW.z), rd=vec3(toO*rdW.xy,rdW.z);
  float px=1.0/uK;
  vec3 L=normalize(vec3(-0.45,-0.6,0.72));
  vec3 cyan=vec3(0.53,0.73,1.0);

  // Mesa: sombra de contato e grade discreta (mais visível durante a impressão)
  vec4 acc=vec4(0.0);
  vec3 pg=roW+rdW*(-roW.z/rdW.z);
  acc=over(pm(vec3(0.0),uSolid*0.5*(1.0-smoothstep(88.0,132.0,length(pg.xy-vec2(7.0,10.0))))),acc);
  vec2 gq=abs(fract(pg.xy/10.0+0.5)-0.5)*10.0;
  float grid=max(line(gq.x,1.0,px),line(gq.y,1.0,px/uSE));
  acc=over(pm(vec3(0.62,0.80,0.86),grid*(0.05+0.11*uPrint)*(1.0-smoothstep(95.0,170.0,length(pg.xy)))),acc);
  float beamS=pg.x, beamF=px, beamW=0.3*(1.0-smoothstep(105.0,135.0,length(pg.xy)));

  Hit G=geom(ro,rd,48.0);
  if(G.t<1e8){
    vec3 nW=vec3(toW*G.n.xy,G.n.z);
    vec3 pW=roW+rdW*G.t;
    float ndv=max(dot(nW,V),0.0);
    float fp=px*(0.3+0.7/max(ndv,0.22));
    float isCyl=step(0.5,G.k);
    vec2 lp=G.p.xy-G.c;
    float ang=atan(lp.y,lp.x);
    float dif=max(dot(nW,L),0.0);
    float sproj=pW.x+0.55*pW.z;

    float scanned,cadM,polyReg;
    if(uComp>0.5){scanned=smoothstep(-60.0,-52.0,sx);cadM=smoothstep(-16.0,-8.0,sx);polyReg=smoothstep(34.0,42.0,sx);}
    else{scanned=smoothstep(-2.0,2.0,uSweep-sproj);cadM=smoothstep(0.0,14.0,uCad*130.0-length(G.p.xy));polyReg=1.0;}

    // Pontos
    float h, cs=3.6;
    float nC=floor(6.2832*G.R/cs+0.5);
    vec2 q=isCyl>0.5?vec2(ang/6.2832*nC,G.p.z/cs):G.p.xy/cs;
    float dcov=dotField(q,cs,isCyl>0.5?nC:0.0,fp,h);
    float reveal=uComp>0.5?1.0:clamp((uSweep-sproj)/5.0-h*1.5,0.0,1.0);
    float dotsA=scanned*(1.0-cadM)*dcov*reveal;

    // CAD: arestas, isolinhas e silhueta
    float r0=length(G.p.xy), iso;
    if(isCyl<0.5){
      float dr=abs(r0-12.0*floor(r0/12.0+0.5));
      float da=abs(ang-0.2618*floor(ang/0.2618+0.5))*r0;
      iso=max(line(dr,1.0,fp),line(da,1.0,fp));
    }else{
      float st=G.R>20.0?0.2618:1.5708;
      iso=line(abs(ang-st*floor(ang/st+0.5))*G.R,1.0,fp);
    }
    float sil=isCyl*(1.0-smoothstep(0.0,0.2,ndv));
    float lines=max(line(G.e,1.6,fp),max(sil,iso*0.45));
    vec3 cadFill=vec3(0.13,0.22,0.26)*(0.55+0.7*dif);

    vec4 part=vec4(0.0);
    // Polímero (geometria cortada na altura de impressão)
    Hit C=geom(ro,rd,uBuild);
    float polyA=0.0;
    if(C.t<1e8){
      vec3 nC2=vec3(toW*C.n.xy,C.n.z);
      float fpc=px*(0.3+0.7/max(max(dot(nC2,V),0.0),0.22));
      float w=clamp((dot(nC2,L)+0.3)/1.3,0.0,1.0);
      float sp=pow(max(dot(nC2,normalize(L+V)),0.0),28.0);
      float kc=step(0.5,C.k);
      float lay=kc>0.5?0.5+0.5*cos(C.p.z*6.98):0.5+0.5*cos((C.p.x+C.p.y)*4.44);
      float layAmt=(kc>0.5?0.15:0.06)*(1.0-smoothstep(0.25,0.7,fpc));
      vec3 pc=vec3(0.88,0.52,0.25)*(0.22+0.82*w)*(1.0-layAmt*lay)+sp*0.16;
      if(C.k>1.5) pc*=0.45+0.55*clamp(C.p.z/max(min(uBuild,48.0),1.0),0.0,1.0);
      float hot=uPrint*(kc>0.5?exp(-(uBuild-C.p.z)/1.2):0.3);
      pc+=vec3(1.0,0.55,0.2)*hot*0.45+line(C.e,1.2,fpc)*0.06;
      polyA=polyReg;
      part=over(pm(pc,polyA),part);
    }
    // Fantasma CAD da parte ainda não impressa
    float front=(C.t>1e8||G.t<C.t-0.05)?1.0:1.0-polyA;
    float ghost=cadM*front;
    part=over(pm(cadFill,ghost*(C.t<1e8?0.25:0.5)),part);
    part=over(pm(cyan*1.05,ghost*lines),part);
    float cloud=scanned*(1.0-cadM);
    part=over(pm(vec3(0.10,0.17,0.20)*(0.4+0.9*dif),cloud*0.35),part);
    part=over(pm(cyan*(0.35+0.95*dif)+line(G.e,2.0,fp)*0.25,min(1.0,dotsA*(1.0+0.8*line(G.e,2.5,fp)))),part);
    // Aço: antes do escaneamento e na volta ao início
    vec3 stc=steel(nW,V,L,G,fp);
    part=over(pm(stc,1.0-scanned),part);
    part=over(pm(stc,uRet),part);
    acc=over(part,acc);
    beamS=sproj; beamF=fp; beamW=1.0;
  }
  if(uBeam>0.0){
    float b=beam(beamS,beamF)*uBeam*beamW;
    acc.rgb+=vec3(0.42,0.82,1.0)*b;
    acc.a=max(acc.a,b*0.9);
  }
  gl_FragColor=acc;
}`;

let gl=null, prog=null, U={}, ready=false, W=0, H=0, k=1;

function init(){
  gl=glc.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'low-power'});
  if(!gl){root.classList.add('dc-no-gl');return false}
  const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
  try{
    prog=gl.createProgram();
    gl.attachShader(prog,sh(gl.VERTEX_SHADER,VERT));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FRAG));
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
  }catch(err){console.warn('[dc-peca-em-processo]',err);root.classList.add('dc-no-gl');return false}
  gl.useProgram(prog);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(prog,'aPos');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  for(const n of ['uRes','uK','uSy0','uSE','uCE','uRot','uSweep','uBeam','uCad','uBuild','uPrint','uRet','uSolid','uComp'])U[n]=gl.getUniformLocation(prog,n);
  ready=true;resize();
  stepBtns.forEach(b=>{b.disabled=false});
  return true;
}

function resize(){
  // O quadro pode ter qualquer proporção (no computador ele acompanha a altura das etapas).
  // A peça fica centralizada e cabe sempre: a escala segue a largura, limitada pela altura (ref. 16:10).
  const w=view.clientWidth;if(!w)return;
  const h=view.clientHeight||Math.round(w*0.625);
  let dpr=Math.min(window.devicePixelRatio||1,2);
  if(w*h*dpr*dpr>1.8e6)dpr=Math.sqrt(1.8e6/(w*h));
  W=Math.round(w*dpr);H=Math.round(h*dpr);k=Math.min(W/VIEW_W,H/(VIEW_W*0.625));
  for(const c of [glc,ovc]){c.width=W;c.height=H}
  if(ready)gl.viewport(0,0,W,H);
}

// Estado
const media=matchMedia('(prefers-reduced-motion: reduce)');
let playing=!media.matches, composite=media.matches, userSet=false;
let inView=false, clock=0, swayClock=0, prev=null, raf=0;

function params(t){
  if(composite)return {sweep:999,beam:0,cad:1,build:48,print:0,ret:0,solid:1,rot:0.12,nozzle:0};
  const scanP=smooth((t-T_SCAN[0])/(T_SCAN[1]-T_SCAN[0]));
  const beamOn=t>T_SCAN[0]&&t<T_SCAN[1]?Math.min(smooth((t-T_SCAN[0])/0.3),smooth((T_SCAN[1]-t)/0.3)):0;
  const buildP=clamp((t-T_PRINT[0])/(T_PRINT[1]-T_PRINT[0]));
  const printOn=Math.min(smooth((t-T_PRINT[0]+0.3)/0.4),smooth((T_PRINT[1]-t+0.3)/0.4));
  const ret=smooth((t-T_RETURN[0])/(T_RETURN[1]-T_RETURN[0]));
  return {
    sweep:-110+scanP*260, beam:beamOn,
    cad:smooth((t-T_CAD[0])/(T_CAD[1]-T_CAD[0])),
    build:t<T_PRINT[0]?-1:-0.5+buildP*48.5,
    print:printOn, ret,
    solid:0.15+0.85*Math.max(1-scanP,buildP,ret),
    rot:0.12+0.3*Math.sin(swayClock*2*Math.PI/22),
    nozzle:t>T_PRINT[0]-0.3&&t<T_PRINT[1]+0.3?printOn:0
  };
}

function project(x,y,z){return [W/2+x*k, H/2-(y*SE+z*CE-SY0)*k]}

function drawNozzle(p){
  octx.clearRect(0,0,W,H);
  if(p.nozzle<=0.001)return;
  const bz=Math.max(0,p.build), tt=swayClock+clock;
  const inner=35, outer=bz<14?100:54;
  const th=tt*6.5, rr=inner+(outer-inner)*(0.5+0.5*Math.sin(tt*2.7));
  let x=rr*Math.cos(th), y=rr*Math.sin(th);
  const c=Math.cos(p.rot), s=Math.sin(p.rot);
  [x,y]=[x*c-y*s,x*s+y*c];
  const [px,py]=project(x,y,bz), u=k*1.35;
  octx.save();octx.globalAlpha=p.nozzle;
  const g=octx.createRadialGradient(px,py,0,px,py,8*u);
  g.addColorStop(0,'rgba(136,185,255,.8)');g.addColorStop(1,'rgba(23,107,224,0)');
  octx.fillStyle=g;octx.beginPath();octx.arc(px,py,8*u,0,7);octx.fill();
  // Bico
  octx.fillStyle='#5797f9';
  octx.beginPath();octx.moveTo(px-0.7*u,py-0.4*u);octx.lineTo(px+0.7*u,py-0.4*u);octx.lineTo(px+2.6*u,py-5*u);octx.lineTo(px-2.6*u,py-5*u);octx.closePath();octx.fill();
  // Bloco aquecedor e dissipador
  octx.fillStyle='#34425b';octx.strokeStyle='#8793aa';octx.lineWidth=Math.max(1,0.35*u);
  octx.beginPath();octx.rect(px-8*u,py-12*u,16*u,7*u);octx.fill();octx.stroke();
  octx.beginPath();octx.rect(px-5.5*u,py-24*u,11*u,12*u);octx.fill();octx.stroke();
  octx.strokeStyle='rgba(135,147,170,0.55)';
  for(let i=1;i<5;i++){const yy=py-24*u+i*2.4*u;octx.beginPath();octx.moveTo(px-5.5*u,yy);octx.lineTo(px+5.5*u,yy);octx.stroke()}
  octx.restore();
}

// Etapas: a barra de cada uma enche durante as suas fases; clicar leva a animação até ela
stepBtns.forEach((b,j)=>b.addEventListener('click',()=>jumpStep(j)));
const stepP=stepBtns.map(()=>-1);

function updateUI(t){
  let label='Da peça ao protótipo';
  if(!composite){const i=PHASES.findIndex(ph=>t>=ph.start&&t<ph.end);label=PHASES[i<0?0:i].label}
  if(stage.textContent!==label)stage.textContent=label;
  stepBtns.forEach((b,j)=>{
    const s=PHASES[JOURNEY[j].from].start, e=PHASES[JOURNEY[j].to].end;
    const v=composite?0:t>=e?1:t<s?0:(t-s)/(e-s);
    if(Math.abs(v-stepP[j])>0.004){b.style.setProperty('--p',v.toFixed(3));stepP[j]=v}
    if(!composite&&t>=s&&t<e)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
  });
}

function render(){
  if(!ready||!W)return;
  const p=params(clock);
  gl.uniform2f(U.uRes,W,H);gl.uniform1f(U.uK,k);gl.uniform1f(U.uSy0,SY0);
  gl.uniform1f(U.uSE,SE);gl.uniform1f(U.uCE,CE);gl.uniform1f(U.uRot,p.rot);
  gl.uniform1f(U.uSweep,p.sweep);gl.uniform1f(U.uBeam,p.beam);gl.uniform1f(U.uCad,p.cad);
  gl.uniform1f(U.uBuild,p.build);gl.uniform1f(U.uPrint,p.print);gl.uniform1f(U.uRet,p.ret);
  gl.uniform1f(U.uSolid,p.solid);gl.uniform1f(U.uComp,composite?1:0);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES,0,3);
  drawNozzle(p);
  updateUI(clock);
}

function tick(now){
  if(prev!==null){const dt=Math.min(0.1,(now-prev)/1000);clock=(clock+dt)%LOOP;swayClock+=dt}
  prev=now;render();raf=requestAnimationFrame(tick);
}
function sync(){
  cancelAnimationFrame(raf);prev=null;
  toggleLabel.textContent=playing?'Pausar':'Reproduzir';
  toggle.dataset.state=playing?'playing':'paused';
  toggle.setAttribute('aria-label',playing?'Pausar demonstração':'Reproduzir demonstração');
  root.classList.toggle('is-playing',playing&&!composite);
  if(playing&&inView&&!document.hidden)raf=requestAnimationFrame(tick);else render();
}
function jumpStep(j){const J=JOURNEY[j];composite=false;clock=playing?PHASES[J.from].start:PHASES[J.show].show;sync()}

toggle.addEventListener('click',()=>{
  userSet=true;
  if(composite){composite=false;clock=0;playing=true}else playing=!playing;
  sync();
});
media.addEventListener('change',()=>{if(userSet)return;playing=!media.matches;composite=media.matches;sync()});
document.addEventListener('visibilitychange',sync);
new IntersectionObserver(([e])=>{inView=e.isIntersecting;sync()},{threshold:0}).observe(view);
new ResizeObserver(()=>{resize();render()}).observe(view);
glc.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);ready=false});
glc.addEventListener('webglcontextrestored',()=>{if(init())sync()});

if(init())sync();
})();

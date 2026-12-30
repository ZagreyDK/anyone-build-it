'use strict';
(() => {
 const TAU=2*Math.PI, states=new WeakMap();
 const clamp=x=>Math.min(1,Math.max(0,x));
 // Базовый икосаэдр. Дробление каждой грани даёт оболочки на 12, 42 и 92 узла.
 function shell(parts){
  const phi=(1+Math.sqrt(5))/2,base=[];
  for(const a of [-1,1])for(const b of [-phi,phi])base.push([0,a,b],[a,b,0],[b,0,a]);
  const points=[],edges=[],faces=[],seen=new Map(),wired=new Set();
  function point(a,b,c,i,j){
   const [x,y,z]=a.map((v,k)=>(parts-i-j)*v+i*b[k]+j*c[k]);
   const key=[x,y,z].map(v=>Math.round(v*1000)).join('/');
   if(seen.has(key))return seen.get(key);
   const length=Math.hypot(x,y,z),p={id:points.length,x:x/length,y:y/length,z:z/length,u:0,v:0,d:0};
   points.push(p);seen.set(key,p);
   return p;
  }
  function edge(p,q){
   const key=Math.min(p.id,q.id)*128+Math.max(p.id,q.id);
   if(wired.has(key))return;
   wired.add(key);edges.push({p,q});
  }
  function triangle(a,b,c){
   edge(a,b);edge(b,c);edge(c,a);faces.push({a,b,c});
  }
  const adjacent=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<2.01;
  for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++){
   const a=base[i],b=base[j],c=base[k];
   if(!adjacent(a,b)||!adjacent(b,c)||!adjacent(c,a))continue;
   const at=(u,v)=>point(a,b,c,u,v);
   for(let u=0;u<parts;u++)for(let v=0;v<parts-u;v++){
    triangle(at(u,v),at(u+1,v),at(u,v+1));
    if(u+v+1<parts)triangle(at(u+1,v),at(u,v+1),at(u+1,v+1));
   }
  }
  return {points,edges,faces};
 }
 // Повторно используем небольшую текстуру свечения, не размывая весь холст.
 function sprite(tone){
  const tile=document.createElement('canvas');tile.width=tile.height=128;
  const c=tile.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#ffffff');g.addColorStop(.08,tone+'ec');
  g.addColorStop(.24,tone+'8a');g.addColorStop(.55,tone+'34');g.addColorStop(1,tone+'00');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  return tile;
 }
 function create(canvas){
  const ctx=canvas.getContext('2d');
  return {ctx,meshes:[shell(1),shell(2),shell(3)],halo:new Map(),lastTime:-1};
 }
 function project(mesh,r,yaw,pitch,roll){
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
  for(const p of mesh.points){
   const x=p.x*cy+p.z*sy,h=p.z*cy-p.x*sy,y=p.y*cp-h*sp;
   p.d=p.y*sp+h*cp;
   const scale=r/(1-.15*p.d);
   p.u=scale*(x*cr-y*sr);p.v=scale*(x*sr+y*cr);
  }
 }
 function draw(canvas,model,{time,since,beatT,beats,stopped,paused,reduced}){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h||document.hidden)return;
  let state=states.get(canvas);
  if(!state){state=create(canvas);states.set(canvas,state)}
  const ctx=state.ctx,dpr=Math.min(2,window.devicePixelRatio||1);
  const W=Math.round(w*dpr),H=Math.round(h*dpr),R=Math.min(w,h)*.47;
  const level=model.level,tech=model.owned,links=model.links?.length||0;
  const rhythm=window.OrbitRhythm,hold=model.rhythmLeft||0,count=beats.count;
  const risk=window.Race.impulseInfo(model);
  const edge=stopped?0:risk.blocked?3:risk.remaining===0?2:risk.remaining<rhythm.goal?1:0;
  const delta=Math.abs(rhythm.phase(beatT)),light=stopped?0:clamp(1-delta/rhythm.tolerance);
  const hit=since>=0&&since<.52?1-since/.52:0;
  const power=stopped?0:Math.max(model.boost,tech['04'] ? .5 : 0);
  // Механика импульса живёт отдельно. Здесь только считываем фазу того же удара.
  const key=[W,H,dpr,level,model.id,model.last,links,paused,stopped,reduced,count,hold>0,model.crisis>0,edge].join('/');
  const tick=reduced?Math.floor(light*4):Math.floor(time*60);
  if(state.key===key&&state.tick===tick&&state.lastHit>=hit&&(!reduced||Math.abs(state.lastTime-time)<.1||paused))return;
  state.key=key;state.tick=tick;state.lastTime=time;state.lastHit=hit;
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  ctx.setTransform(dpr,0,0,dpr,W/2,H/2);ctx.clearRect(-w,-h,2*w,2*h);
  const t=reduced||stopped?0:time,moveHit=reduced?0:hit;
  const bright=count>0||hold>0;
  const tone=stopped?'#fb8971':window.Race.colors[model.id];
  const accent=stopped?tone:['#52c9ff','#ba9dff','#ff875b','#fb8bcc'][model.id];
  const beatColor=stopped?tone:bright?'#72ffd7':'#86d8ff';
  const unit=Math.max(.68,Math.min(1.5,R/94)),sparse=R<64;
  function glow(x,y,r,color,a){
   if(a<=0||r<.2)return;
   if(!state.halo.has(color))state.halo.set(color,sprite(color));
   ctx.globalAlpha=clamp(a);ctx.drawImage(state.halo.get(color),x-r,y-r,r*2,r*2);
  }
  function stroke(col,alpha,width){
   ctx.globalAlpha=clamp(alpha);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
  }
  function ring(radius,col,alpha,width=1,span=1,start=-Math.PI*.5){
   ctx.beginPath();ctx.arc(0,0,radius,start,start+TAU*span);stroke(col,alpha,width);
  }
  function dot(x,y,r,col,a){
   ctx.globalAlpha=clamp(a);ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  }
  const tilt=[-.37,.69,-.88,.18][model.id];
  const radius=R*(.585+.018*level+.025*power+.01*Math.sin(t*1.95)+.042*moveHit*moveHit);
  const mesh=state.meshes[level>=5&&!sparse?2:level>=2?1:0];
  project(mesh,radius,t*.24+model.id*.85+.44,.32+.33*Math.sin(t*.21+.9),tilt+.12*Math.cos(t*.17));
  glow(0,0,R*1.02,tone,.25+.14*power);
  // Задние и передние рёбра рисуются раздельно, чтобы кристалл имел глубину.
  function lattice(m,front,inner=false){
   const thickness=(inner ? .77 : 1)*unit;
   const intensity=inner ? .5 : 1;
   if(front&&!inner){
    // Свет падает слева сверху, на ближних гранях виден мягкий отражённый блик.
    ctx.fillStyle=tone;
    for(const {a,b,c} of m.faces){
     const depth=(a.d+b.d+c.d)/3;
     if(depth<.12)continue;
     const shade=clamp(.65*depth-.18*(a.u+b.u+c.u)/radius-.15*(a.v+b.v+c.v)/radius);
     if(shade<.25)continue;
     ctx.globalAlpha=.14*shade**4;
     ctx.beginPath();ctx.moveTo(a.u,a.v);ctx.lineTo(b.u,b.v);ctx.lineTo(c.u,c.v);ctx.fill();
    }
   }
   for(let group=front?1:0;group<=(front?2:0);group++){
    ctx.beginPath();
    for(const {p,q} of m.edges){
     const z=p.d+q.d;
     if((z<.27?0:z<1.27?1:2)!==group)continue;
     ctx.moveTo(p.u,p.v);ctx.lineTo(q.u,q.v);
    }
    const density=m.points.length>50 ? .78 : 1;
    stroke(group?tone:accent,[.19,.44,.64][group]*intensity*density*(1+.25*power),Math.max(.66,thickness));
   }
   for(const p of m.points){
    if((p.d>=.12)!==front)continue;
    const k=.55+.45*p.d,shine=.74+.26*Math.cos(t*2.7+1.93*p.id);
    const size=(.78+1.16*k)*unit*(m.points.length<20?1.26:1)*(inner ? .77 : 1);
    if(front&&(m.points.length<=42||p.id%3===0))glow(p.u,p.v,size*4.2,tone,.75*shine*k);
    dot(p.u,p.v,size,front?'#f0fcff':accent,(front ? .56+.41*shine : .53)*intensity);
   }
  }
  // Наклон орбит принадлежит модели. По этой же орбите движутся точки её центров.
  function orbit(angle,flat,r,front,color,phase,n){
   const start=front?0:Math.PI;
   ctx.beginPath();ctx.ellipse(0,0,r,r*flat,angle,start,start+Math.PI);
   stroke(color,front ? .66 : .29,unit);
   const ca=Math.cos(angle),sa=Math.sin(angle);
   for(let i=0;i<n;i++){
    const a=phase+i*TAU/n,x=r*Math.cos(a),y=r*flat*Math.sin(a);
    if((y>=0)!==front)continue;
    const u=x*ca-y*sa,v=x*sa+y*ca;
    const intensity=(front?1:.55)*(i ? .65 : 1),size=unit*(i?1.55:2.55);
    glow(u,v,size*5.4,color,intensity);
    dot(u,v,size,'#f1ffff',intensity);
    if(!i){
     ctx.beginPath();ctx.ellipse(0,0,r,r*flat,angle,a-.28,a);
     stroke(color,.86*intensity,1.76*unit);
    }
   }
  }
  const axis=tilt+.23*Math.sin(.51*t);
  function tracks(front){
   orbit(axis,.38+.13*Math.cos(t*.32),R*.785,front,tone,t*.89+.63,1+links);
   if(level>=1)orbit(axis+1.67,.35+.1*Math.sin(t*.29),R*.754,front,accent,-t*1.14,1);
   if(tech['34'])orbit(axis-.89,.48,R*.81,front,'#b4d4ff',t*.57+.29,3);
  }
  tracks(false);
  lattice(mesh,false);
  if(level>=3&&!sparse){
   const inner=state.meshes[0];
   project(inner,radius*.61,-t*.47,.88,tilt-.63);
   lattice(inner,false,true);lattice(inner,true,true);
  }
  // Специализация, рекурсия и квантовые алгоритмы изменяют внутренние слои.
  const size=R*(.125+.011*level+.01*(tech['00']||0)+.025*power+.045*moveHit**3);
  const lumen=.65+.11*light+.18*power+.3*hit;
  glow(0,0,size*3,accent,lumen*.62);
  glow(0,0,size*1.76,tone,lumen);
  if(level>=4||tech['03']){
   const n=level>=5?8:4;
   for(let j=0;j<n;j++)ring(size*1.48,tone,.63,1.2*unit,.55/n,t*.36+j*TAU/n);
  }
  if(tech['74']||level===6){
   ring(size*1.23,accent,.65,unit);
   dot(0,0,size*.96,'#041222',.96);
   ring(size*.94,tone,.93,2*unit);
   ring(size*.74,'#e1fdff',.9,unit);
   glow(0,0,size*.81,tone,1);
  }else{
   glow(0,0,size*1.04,tone,.87);
   ring(size*.66,'#ecffff',.43+.3*hit,unit);
  }
  dot(0,0,size*(.19+.03*light),'#f4ffff',.95);
  if(level===6){
   // У самоулучшающейся модели в центре появляется второй, вложенный кристалл.
   const seed=state.meshes[0];
   project(seed,size*.66,t*.77,.43,-tilt+.32);
   lattice(seed,true,true);
  }
  if(tech.Q){
   orbit(axis,.22,size*1.87,false,'#efd28b',t*1.6,2);
   orbit(axis,.22,size*1.87,true,'#efd28b',t*1.6,2);
  }
  lattice(mesh,true);
  if(level>=4&&!sparse&&!stopped){
   // С открытия исследователя по рёбрам идут пакеты между узлами.
   for(let i=0;i<mesh.edges.length;i+=9){
    const {p,q}=mesh.edges[i];
    if(p.d+q.d<.4)continue;
    const phase=(t*.83+i*.263)%1;
    const a=phase*phase*(3-2*phase),x=p.u+(q.u-p.u)*a,y=p.v+(q.v-p.v)*a;
    const opacity=Math.sin(phase*Math.PI)*(.5+.4*power);
    glow(x,y,unit*6,accent,opacity);
    dot(x,y,unit*1.35,'#f8feff',opacity);
   }
  }
  tracks(true);
  if(tech['54'])for(let i=0;i<6;i++)ring(R*.834,'#ffa989',.78,1.45*unit,.064,i*TAU/6-.2);
  if(tech.S)ring(R*.815,'#ede5a5',.95,unit*2,clamp(model.sim));
  // Единый неподвижный обод и сходящееся с ним кольцо сохраняют окно попадания.
  const target=.875*R;
  if(moveHit>0)ring(R*(.09+.77*(1-moveHit**2)),bright?'#a1ffe4':'#e3f7ff',moveHit*.8,unit*(1+moveHit));
  ring(target,beatColor,.28+.69*light,unit*(1+1.35*light));
  if(!reduced&&!stopped){
   const approach=clamp(delta/(rhythm.period/2));
   ring(target+R*.132*approach,beatColor,.83-.64*approach,unit*1.6);
  }
  ctx.beginPath();
  const ticks=sparse?32:64;
  for(let j=0;j<ticks;j++){
   const a=TAU*j/ticks,x=R*Math.cos(a),y=R*Math.sin(a),s=j%(ticks/8)===0 ? .921 : .955;
   ctx.moveTo(x*s,y*s);ctx.lineTo(x*.982,y*.982);
  }
  // Внешние деления следуют цвету кнопки. Внутреннее кольцо по-прежнему ведёт ритм.
  stroke(edge===2?'#ff8b74':edge?'#ffcb7b':beatColor,edge?.95:.51,unit*(edge?1.55:.85));
  if(bright&&!stopped){
   const fraction=clamp(count?count/rhythm.goal:hold/rhythm.seconds);
   ring(R*1.022,'#7beaca',.96,2.1*unit,fraction);
  }
  ctx.globalAlpha=1;
 }
 window.CoreView=Object.freeze({draw});
})();

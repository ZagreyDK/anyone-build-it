'use strict';
(()=>{
 const tau=2*Math.PI,rad=tau/360,grid=window.GameGrid,amber='#ffce82',ice='#a9c5e1',cyan='#75dfed';
 const coords=(lat,lon)=>[Math.cos(lat*rad)*Math.sin(lon*rad),Math.sin(lat*rad),Math.cos(lat*rad)*Math.cos(lon*rad)];

 const add=(a,b,f,g)=>a.map((v,i)=>v*f+b[i]*g);
const len=a=>Math.hypot(...a);
const scale=(a,x)=>a.map(v=>v*x);
const norm=a=>scale(a,1/len(a));
const clip=x=>Math.max(0,Math.min(1,x));

 const lerp=(a,b,t)=>add(a,b,1-t,t);
 const launched=new Map();
 let frame=null,outbound=false;
 const pulses=[];
 function transmit(){outbound=true}
 function orbitFrame(origin){
  if(frame?.id===origin.id)return frame;
  const latitude=Math.min(68,origin.lat+25);
  const pole=coords(latitude,origin.lon),tangent=norm(add(coords(0,origin.lon+90),coords(latitude-90,origin.lon),1,.21));
  const orb=a=>add(pole,tangent,1.31*Math.cos(a),1.31*Math.sin(a));
  frame={id:origin.id,orb,samples:Array.from({length:260},(_,i)=>orb(i*tau/259))};
  return frame;
 }
 function draw(ctx,view,dist,{width:w,height:h,focal:f},clock,reduced,world){
  const me=world.bots[world.player],origin=grid.at(grid.home(me)),targets=me.links.filter(e=>e.orbit);
  if(world.phase!=='race')return;
  ctx.save();ctx.globalAlpha=1;
  let opacity=1;
  const sz=Math.max(.68,Math.min(1.12,h/830,w/840)),radius=f/Math.sqrt(dist*dist-1);
 function project([x,y,z]){
  const X=view[0]*x+view[3]*y+view[6]*z,Y=view[1]*x+view[4]*y+view[7]*z,Z=view[2]*x+view[5]*y+view[8]*z;
  const k=f/(dist-Z),px=X*k,py=-Y*k;
  if(k<=0||Z<1/dist&&px*px+py*py<radius*radius-.02)return null;
  return [px+w/2,py+h/2];
 }
 function light(p,c,r,a=1){
  if(!p)return;
  const [x,y]=p,g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,c+'00');
  ctx.globalAlpha=a*opacity;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.globalAlpha=opacity;
 }
 function dot(p,c,r){
  if(!p)return;
  ctx.fillStyle=c;ctx.beginPath();ctx.arc(p[0],p[1],r,0,tau);ctx.fill();
 }
 function line(path,color,size,alpha,dash=false){
  ctx.strokeStyle=color;ctx.lineWidth=size;ctx.globalAlpha=alpha*opacity;ctx.lineJoin='round';
  ctx.setLineDash(dash?[3,5]:[]);ctx.beginPath();
  let pen=false;
  for(const p of path){if(p){if(!pen)ctx.moveTo(...p);else ctx.lineTo(...p)}pen=!!p}
  ctx.stroke();ctx.globalAlpha=opacity;ctx.setLineDash([]);
 }
 function beam(a,b,c,phase,lift=.026){
  const pos=t=>{const q=lerp(a,b,t);return scale(norm(q),len(a)*(1-t)+len(b)*t+4*lift*t*(1-t))};
  const muted=c===ice;
  const path=Array.from({length:54},(_,i)=>project(pos(i/53)));
  if(!muted)line(path,c,6*sz,.14);
  line(path,c,1.6*sz,muted?.55:.9,muted);
  if(!muted)for(let k=0;k<2;k++){
   const t=(clock*.47+k/2+phase)%1;
   const p=project(pos(t));light(p,c,9*sz,.95);dot(p,'#fffff6',1.65*sz);
  }
 }


  // Ночные кварталы затухают при потере связи, на дневной стороне остаются только маркеры.
  const sun=window.EarthView.state.sun;
  for(const bot of world.bots){
   const keep=grid.protectedLinks(bot);
   for(const e of bot.links){
    const u=grid.at(e.id).xyz,p=project(u);if(!p)continue;
    const d=[0,1,2].map(i=>view[i]*u[0]+view[i+3]*u[1]+view[i+6]*u[2]);
    const night=clip(.5-3*d.reduce((x,k,i)=>x+k*sun[i],0));
    const live=!window.Race.offline(bot)&&(keep.has(e.id)||window.Race.online(bot)>0);
    const c=live?window.Race.colors[bot.id]:'#718199';
    const coverage=clip((d[2]-1/dist)*5);
    if(night*coverage>.04&&live){
     const glow=night*coverage,area=Math.min(45,sz*18/(dist-1)**.55);
     light(p,c,area*1.6,.33*glow);
     for(let i=1;i<=27;i++){
      const a=i*2.39+e.id*.69;
      const r=area*(.22+.78*(i%9)/8);
      ctx.globalAlpha=glow*(.54+.34*Math.sin(clock*1.85+8*i));
      dot([p[0]+r*Math.cos(a),p[1]+r*Math.sin(a)*.58],c,sz*(i%3===0?1.35:.84));
     }
     ctx.globalAlpha=1;
    }
    if(world.threat?.stage==='warning'&&world.threat.center!=null&&bot===me&&grid.vulnerable(me,world.threat.center).some(edge=>edge.id===e.id)){
     const wave=(clock*.72)%1;
     light(p,'#ff9944',19*sz,.32);ctx.strokeStyle='#ffae70';ctx.lineWidth=1.5;
     ctx.beginPath();ctx.arc(...p,(11+wave*11)*sz,0,tau);ctx.globalAlpha=1-wave;ctx.stroke();ctx.globalAlpha=1;
    }
   }
  }
  for(const id of launched.keys())if(!targets.some(e=>e.id===id))launched.delete(id);
  const model=!!me.owned.O,solo=window.Race.orbitOnly(me);
  // Вблизи реальные модели спутников заменяют условные маркеры общей схемы.
  const k=clip((dist-1.67)/.38)*clip((4.05-dist)/.88);
  opacity=k*k*(3-2*k);
  if(!(targets.length||model)||!opacity||reduced){outbound=false;pulses.length=0}
  if(!(targets.length||model)||!opacity){ctx.restore();return}
  ctx.globalAlpha=opacity;
  for(const {id} of targets)if(!launched.has(id))launched.set(id,clock);
  const {samples,orb}=orbitFrame(origin);
  const orbitPath=samples.map(project);
  const alpha=world.wiring||solo?1:.72;
  const tint=model?cyan:amber;
  line(orbitPath,tint,5*sz,.10*alpha);line(orbitPath,tint,1.1*sz,.74*alpha);
  const step=tau/15;
  const sats=Array.from({length:15},(_,i)=>orb((clock*.045+step/2)%step-step/2+i*step));
  const linked=new Set();
  if(model){
   // Кольцо продолжает работать, даже когда у модели нет ни одного дата-центра.
   for(let i=0;i<5;i++){
    const a=clock*.14+tau*i/5;
    const glow=project(orb(a));
    if(!glow)continue;
    const path=Array.from({length:10},(_,n)=>project(orb(a-.13+n*.014)));
    line(path,tint,2*sz,.72);light(glow,tint,16*sz,.7);dot(glow,'#e5ffff',1.8*sz);
   }
  }
  for(const e of targets){
   const a=grid.at(e.id).xyz;
   const best=sats.reduce((k,s,i)=>len(add(a,s,1,-1))<len(add(a,sats[k],1,-1))?i:k,0);
   linked.add(best);
   const elapsed=reduced?10:clock-launched.get(e.id);
   if(elapsed<1.12){
    const t=clip(elapsed/1.12);
    const p=lerp(a,sats[best],t);
    line([project(a),project(p)],amber,1.8,.82);
    light(project(p),amber,25*sz,.9);dot(project(p),'#fffffe',2.9*sz);
   }else beam(sats[best],a,solo?ice:amber,(e.id%7)*.10,.004);
  }
  beam(origin.xyz,sats[0],tint,.4,.004);
  // Импульс летит от видимого аппарата к поверхности. Точки хранятся
  // в координатах планеты, поэтому можно поворачивать камеру во время передачи.
  if(outbound){
   outbound=false;
   const front=s=>view[2]*s[0]+view[5]*s[1]+view[8]*s[2];
   const from=sats.reduce((a,b)=>front(a)>front(b)?a:b);
   const ground=norm(from);
   const to=project(origin.xyz)&&len(add(ground,origin.xyz,1,-1))<.61?origin.xyz:ground;
   pulses.push({from,to,start:clock});
   if(pulses.length>3)pulses.shift();
  }
  while(pulses.length&&clock-pulses[0].start>1.16)pulses.shift();
  for(const pulse of pulses){
   const t=(clock-pulse.start)/.52;
   if(t<1){
    const tail=project(lerp(pulse.from,pulse.to,clip(t-.31)));
    const p=project(lerp(pulse.from,pulse.to,t));
    line([tail,p],cyan,3*sz,.83);light(p,cyan,24*sz);dot(p,'#fff',3.3*sz);
   }else{
    const p=project(pulse.to);if(!p)continue;
    const a=clip((t-1)*.82);
    light(p,cyan,36*sz,1-a);ctx.globalAlpha=(1-a)*opacity;
    ctx.strokeStyle=cyan;ctx.lineWidth=1.8*sz;
    ctx.beginPath();ctx.arc(...p,sz*(4+a*35),0,tau);ctx.stroke();ctx.globalAlpha=opacity;
   }
  }
  for(const [i,sat] of sats.entries()){
   const p=project(sat);if(!p)continue;
   const active=i===0||linked.has(i),c=linked.has(i)?amber:tint;
   const pulse=reduced?.7:.6+.4*Math.sin(clock*2.7+sat[0]*9+sat[1]*6);
   light(p,c,(active?21:8+6*pulse)*sz,active?.86:.33+.32*pulse);
   dot(p,active?'#ffffff':c,(active?2.45:1.15+.6*pulse)*sz);
   if(active){
    ctx.strokeStyle=c;ctx.lineWidth=1.1*sz;ctx.beginPath();
    ctx.arc(...p,sz*(4.8+pulse*1.35),0,tau);ctx.stroke();
   }
  }
  ctx.restore();

 }
 window.OrbitalLayer={draw,transmit};
})();

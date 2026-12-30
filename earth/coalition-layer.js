'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const grid=node?require('./network.js'):window.GameGrid;
 const race=node?require('./race.js'):window.Race;
 const paths=new Map(),clamp=x=>Math.max(0,Math.min(1,x));

 // Дуга идёт от присоединившейся лаборатории к ядру союза. Геометрию
 // рассчитываем один раз для каждой пары, проекцию меняем вместе с камерой.
 function route(from,to){
  const key=from*grid.labs.length+to;
  if(paths.has(key))return paths.get(key);
  const [x,y,z]=grid.labs[from].xyz,[u,v,w]=grid.labs[to].xyz;
  const angle=Math.acos(Math.max(-1,Math.min(1,x*u+y*v+z*w)));
  const n=Math.max(32,Math.ceil(angle*60)),inv=1/Math.sin(angle);
  // Отводим соединение от наземных линий. Длинные дуги проходят южнее полюса.
  const bend=(angle>1?-1:1)*Math.sign(z*u-x*w)*Math.min(.18,angle*.15);
  const points=[];
  for(let i=0;i<=n;i++){
   const f=i/n,s=Math.sin(f*Math.PI),a=Math.sin((1-f)*angle)*inv,b=Math.sin(f*angle)*inv;
   const c=s*bend*inv,X=x*a+u*b+(y*w-z*v)*c,Y=y*a+v*b+(z*u-x*w)*c,Z=z*a+w*b+(x*v-y*u)*c;
   const h=Math.hypot(X,Y,Z);
   points.push({x:X/h,y:Y/h,z:Z/h,lift:s*Math.min(.08,angle*.1),px:0,py:0,front:false});
  }
  const arc={points,count:angle>1?2:1,period:2.55+angle*1.45,offset:(.37+from*.29)%1};
  paths.set(key,arc);return arc;
 }
 function pulse(ctx,points,f,color,size,night){
  const j=Math.floor(f),p=points[j],q=points[j+1];
  if(!p.front||!q?.front)return;
  const dx=q.px-p.px,dy=q.py-p.py,len=Math.hypot(dx,dy);
  if(len<.08)return;
  const x=p.px+(f-j)*dx,y=p.py+(f-j)*dy;
  let k=j;
  while(k>0&&j-k<points.length*.12&&points[k-1].front)k--;
  if(k<j){
   const tail=points[k],trail=ctx.createLinearGradient(tail.px,tail.py,x,y);
   trail.addColorStop(0,color+'00');trail.addColorStop(1,'#ffffff');
   ctx.beginPath();ctx.moveTo(tail.px,tail.py);
   for(let i=k+1;i<=j;i++)ctx.lineTo(points[i].px,points[i].py);
   ctx.lineTo(x,y);ctx.strokeStyle=trail;ctx.globalAlpha=.98;ctx.lineWidth=2.8*size;ctx.stroke();
  }
  const r=(8+4*night)*size,halo=ctx.createRadialGradient(x,y,0,x,y,r);
  halo.addColorStop(0,color);halo.addColorStop(1,color+'00');
  ctx.globalAlpha=.84;ctx.fillStyle=halo;ctx.fillRect(x-r,y-r,r*2,r*2);
  // Шеврон сохраняет направление потока и при отключённой анимации.
  const a=dx*size/len,b=dy*size/len;
  ctx.beginPath();ctx.moveTo(x-3*a-3.4*b,y-3*b+3.4*a);ctx.lineTo(x+2*a,y+2*b);
  ctx.lineTo(x-3*a+3.4*b,y-3*b-3.4*a);
  ctx.globalAlpha=.9;ctx.strokeStyle='#04121d';ctx.lineWidth=3.65*size;ctx.stroke();
  ctx.globalAlpha=1;ctx.strokeStyle='#f6ffff';ctx.lineWidth=1.8*size;ctx.stroke();
 }
 function draw(ctx,view,distance,{width,height,focal},t,still,world){
  if(world?.phase!=='final'||!(distance>1&&width>0&&height>0&&focal>0))return;
  const radius=focal/Math.sqrt(distance*distance-1);
  const size=Math.max(.65,Math.min(1.25,radius/295)),cx=width/2,cy=height/2;
  const sun=node?null:window.EarthView?.state?.sun;
  function paint(arc,color){
   const {points,count,period,offset}=arc;
   let start=-1,end=-1,pen=false,shade=0,visible=0;
   ctx.beginPath();
   for(let i=0;i<points.length;i++){
    const p=points[i],{x,y,z}=p;
    const depth=view[2]*x+view[5]*y+view[8]*z,margin=depth-1/distance;
    p.front=margin>0;
    if(!p.front){pen=false;continue}
    const dx=view[0]*x+view[3]*y+view[6]*z,dy=view[1]*x+view[4]*y+view[7]*z;
    // У горизонта прижимаем дугу к сфере, скрывая обратную сторону.
    const u=clamp(margin*1.42),lift=p.lift*u*u*(3-2*u);
    const k=focal/(distance/(1+lift)-depth);
    p.px=cx+dx*k;p.py=cy-dy*k;
    if(pen)ctx.lineTo(p.px,p.py);else ctx.moveTo(p.px,p.py);
    pen=true;
    if(p.px<-12||p.px>width+12||p.py<-12||p.py>height+12)continue;
    if(start===-1)start=i;
    end=i;visible++;
    shade+=sun?clamp(.45-3*(dx*sun[0]+dy*sun[1]+depth*sun[2])):.5;
   }
   if(visible<2)return;
   const night=shade/visible;
   // Тёмная обводка сохраняет контраст на облаках. На ночной стороне
   // виднее свечение. Внутренний просвет отличает союз от линии к центру.
   ctx.strokeStyle='#03111f';ctx.globalAlpha=.88-.36*night;ctx.lineWidth=5.8*size;ctx.stroke();
   ctx.strokeStyle=color;ctx.globalAlpha=.14+.14*night;ctx.lineWidth=8.5*size;ctx.stroke();
   ctx.globalAlpha=.92;ctx.lineWidth=3.85*size;ctx.stroke();
   ctx.strokeStyle='#031523';ctx.globalAlpha=.94;ctx.lineWidth=1.65*size;ctx.stroke();
   if(still){pulse(ctx,points,start+(end-start)*.55,color,size,night);return}
   for(let i=0;i<count;i++)pulse(ctx,points,((t/period+offset+i/count)%1)*(points.length-1),color,size,night);
  }
  let begun=false;
  try{
   for(const bot of world.bots){
    if(!bot.active||!grid.labs[bot.id]||!bot.members?.length||bot.members.length<2)continue;
    for(const member of bot.members){
     if(member===bot.id||!Number.isInteger(member)||!grid.labs[member])continue;
     if(!begun){
      ctx.save();begun=true;ctx.lineCap=ctx.lineJoin='round';
      ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.clip();
     }
     paint(route(member,bot.id),race.colors[bot.id]);
    }
   }
  }finally{if(begun)ctx.restore()}
 }
 const api=Object.freeze({draw});
 if(node)module.exports=api;else window.CoalitionLayer=api;
})();

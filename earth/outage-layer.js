'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const grid=node?require('./network.js'):window.GameGrid;
 const amber='#ffc36d',mint='#84ffe1',ink='#051523',tau=2*Math.PI;
 const city=id=>Number.isInteger(id)&&!!grid.cities[id];
 let cache;

 // Дуга совпадает с обычной линией сети, включая изгиб и подъём над Землёй.
 function arc(via,id){
  const [x,y,z]=grid.at(via).xyz,[u,v,w]=grid.at(id).xyz;
  const angle=Math.acos(Math.max(-1,Math.min(1,x*u+y*v+z*w)));
  const count=Math.max(16,Math.ceil(angle*48)),inv=1/Math.sin(angle),points=[];
  for(let i=0;i<=count;i++){
   const f=i/count,s=Math.sin(Math.PI*f),a=Math.sin((1-f)*angle)*inv,b=Math.sin(f*angle)*inv;
   const k=s*.038,X=x*a+u*b+(y*w-z*v)*k,Y=y*a+v*b+(z*u-x*w)*k,Z=z*a+w*b+(x*v-y*u)*k;
   const h=Math.hypot(X,Y,Z);
   points.push({x:X/h,y:Y/h,z:Z/h,lift:s*Math.min(.046,angle*.072),front:false,px:0,py:0,len:0});
  }
  return {via,id,points};
 }
 function routes(world){
  const {center,links}=world.outage;
  if(!city(center)||!Array.isArray(links)||!links.length||links.length>grid.cities.length)return null;
  if(!cache||cache.center!==center||cache.lost.length!==links.length||
     links.some((e,i)=>e?.via!==cache.lost[i].via||e?.id!==cache.lost[i].id)){
   if(links.some(e=>!city(e?.via)||!city(e.id)||e.via===e.id||e.id===center))return null;
   cache={center,lost:links.map(e=>arc(e.via,e.id)),branch:new Set(),guide:null};
  }
  const {via,id}=world.rescue||{},me=world.bots?.[world.player];
  if(!Number.isInteger(via)||!grid.at(via)||via===center||!links.some(e=>e.id===id)||
     links.some(e=>e.id===via)||(me&&via!==grid.home(me)&&!me.links?.some(e=>e.id===via))){
   cache.guide=null;cache.branch.clear();
  }else if(cache.guide?.via!==via||cache.guide.id!==id){
   cache.guide=arc(via,id);
   cache.branch=new Set(grid.branch(world.outage,id).map(e=>e.id));
  }
  return cache;
 }
 function stroke(ctx,color,width,alpha){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.stroke();
 }
 function mark(ctx,p,color,r,selected,wiring,pulse){
  if(!p.front)return;
  const x=p.px,y=p.py;
  // Вне режима проводки нет кнопок центров. Небольшой ромб оставляет
  // привязку к городу, а в режиме проводки рамка не заслоняет саму кнопку.
  if(!wiring){
   ctx.beginPath();ctx.moveTo(x,y-3);ctx.lineTo(x+3,y);ctx.lineTo(x,y+3);
   ctx.lineTo(x-3,y);ctx.lineTo(x,y-3);
   stroke(ctx,ink,4,.96);stroke(ctx,color,1.6,1);
  }
  ctx.beginPath();
  const n=selected?4:2,span=selected?.083:.155;
  for(let i=0;i<n;i++){
   const a=tau*(i/n-span);
   ctx.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));
   ctx.arc(x,y,r,a,a+tau*2*span);
  }
  stroke(ctx,color,selected?8:5,.1+.14*pulse);
  stroke(ctx,ink,selected?4:3,.9);
  stroke(ctx,color,selected?2:1.55,selected?1:.72+.25*pulse);
 }
 // Отрезки измерены в экранных пикселях. Вырез в пунктире остаётся
 // видимым и на короткой линии, и после сильного приближения.
 function span(ctx,points,start,end){
  let drawing=false;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   if(!a.front||!b.front){drawing=false;continue}
   if(start>=b.len||end<=a.len||b.len===a.len)continue;
   const dx=(b.px-a.px)/(b.len-a.len),dy=(b.py-a.py)/(b.len-a.len);
   if(!drawing){
    const skip=Math.max(0,start-a.len);
    ctx.moveTo(a.px+dx*skip,a.py+dy*skip);drawing=true;
   }
   const take=Math.min(b.len,end)-a.len;
   ctx.lineTo(a.px+dx*take,a.py+dy*take);
  }
 }
 function draw(ctx,view,distance,{width,height,focal},t,still,world){
  if(world?.phase!=='race'||world.inspection||!world.outage||world.outage.left<=0||
     !(width>0&&height>0&&focal>0&&distance>1))return;
  const plan=routes(world);
  if(!plan)return;
  const {lost,guide,branch,center}=plan;
  const radius=focal/Math.sqrt(distance*distance-1),size=Math.max(.8,Math.min(1.25,radius/295));
  const cx=width/2,cy=height/2,clock=still?0:t,pulse=.5+.5*Math.sin(clock*3.2);
  function trace(line,active,restoring){
   const {points}=line;
   let last=null,length=0;
   for(const p of points){
    const {x,y,z}=p,depth=view[2]*x+view[5]*y+view[8]*z;
    p.front=depth*distance>1;
    if(!p.front){last=null;continue}
    // У горизонта не выпускаем штрихи за видимый диск планеты.
    const u=Math.min(1,(depth-1/distance)*1.8);
    const k=focal/(distance/(1+p.lift*u*u*(3-2*u))-depth);
    p.px=cx+k*(view[0]*x+view[3]*y+view[6]*z);
    p.py=cy-k*(view[1]*x+view[4]*y+view[7]*z);
    if(last)length+=Math.hypot(p.px-last.px,p.py-last.py);
    p.len=length;last=p;
   }
   if(!length)return;
   const broken=line.via===center&&length>42*size,mid=length/2;
   const color=active||restoring?mint:amber;
   ctx.beginPath();
   if(broken){
    span(ctx,points,0,mid-9*size);span(ctx,points,mid+9*size,length);
   }else span(ctx,points,0,length);
   if(active)stroke(ctx,mint,6*size,.19);
   ctx.setLineDash(active?[6*size,5*size]:[2.2*size,5.4*size]);
   ctx.lineDashOffset=active?-(clock*18%11)*size:0;
   stroke(ctx,ink,(active?4:3.3)*size,.85);
   stroke(ctx,color,(active?2:1.5)*size,active?1:restoring?.88:.76);
   ctx.setLineDash([]);
   if(!broken&&(!active||length<32))return;
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(!a.front||!b.front||a.len>mid||b.len<mid||b.len===a.len)continue;
    const dx=(b.px-a.px)/(b.len-a.len),dy=(b.py-a.py)/(b.len-a.len);
    const x=a.px+(mid-a.len)*dx,y=a.py+(mid-a.len)*dy;
    ctx.beginPath();
    if(broken){
     for(const f of [-2.4,2.4]){
      ctx.moveTo(x+size*((f-1.6)*dx-3.7*dy),y+size*((f-1.6)*dy+3.7*dx));
      ctx.lineTo(x+size*((f+1.6)*dx+3.7*dy),y+size*((f+1.6)*dy-3.7*dx));
     }
    }else{
     const r=4*size;
     ctx.moveTo(x-r*(dx+dy),y-r*(dy-dx));ctx.lineTo(x+r*.34*dx,y+r*.34*dy);
     ctx.lineTo(x-r*(dx-dy),y-r*(dy+dx));
    }
    stroke(ctx,ink,3.8*size,.95);stroke(ctx,broken?amber:'#fff',1.8*size,1);break;
   }
  }
  ctx.save();
  try{
   ctx.lineCap=ctx.lineJoin='round';ctx.setLineDash([]);
   ctx.beginPath();ctx.arc(cx,cy,radius,0,tau);ctx.clip();
   for(const line of lost)trace(line,false,branch.has(line.via));
   if(guide)trace(guide,true,true);
   const r=(world.wiring?12:5)+2*size;
   for(const line of lost)if(guide?.id!==line.id){
    mark(ctx,line.points.at(-1),branch.has(line.id)?mint:amber,r,false,world.wiring,pulse);
   }
   if(guide)mark(ctx,guide.points.at(-1),mint,r+2+1.5*pulse,true,world.wiring,pulse);
  }finally{ctx.restore()}
 }
 const api=Object.freeze({draw});
 if(node)module.exports=api;else window.OutageLayer=api;
})();

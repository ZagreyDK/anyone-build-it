'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const grid=node?require('./network.js'):window.GameGrid;
 const count=960,step=2*Math.PI/count,stride=count/24;
 let cache;
 // Смена ракурса меняет только проекцию. Координаты дуги привязаны к Земле.
 function geometry(site,km){
  if(cache?.site===site&&cache.km===km)return cache;
  const normal=site.xyz,[x,y,z]=normal,h=Math.hypot(x,z);
  const east=h?[z/h,0,-x/h]:[1,0,0];
  const north=[y*east[2],h,-y*east[0]];
  const radius=km/6371,ca=Math.cos(radius),sa=Math.sin(radius);
  function point(angle,c=ca,s=sa){
   const a=s*Math.cos(angle),b=s*Math.sin(angle);
   return normal.map((v,k)=>v*c+north[k]*a+east[k]*b);
  }
  const ring=Array.from({length:count},(_,i)=>point(i*step));
  const ticks=Array.from({length:24},(_,i)=>point(i*stride*step,Math.cos(radius-.027),Math.sin(radius-.027)));
  return cache={site,km,normal,east,north,ca,sa,point,ring,ticks};
 }

 function draw(ctx,view,distance,{width,height,focal},sourceId,reachKm){
  const site=Number.isInteger(sourceId)&&grid.at(sourceId);
  if(!site||!(reachKm>0&&reachKm<Math.PI*6371)||!(distance>1&&width>0&&height>0&&focal>0))return;
  const g=geometry(site,reachKm);
  const axis=(p,i)=>view[i]*p[0]+view[i+3]*p[1]+view[i+6]*p[2];
  // Глубина меняется по синусоиде. Рисуем только непрерывный видимый
  // интервал между двумя точными пересечениями окружности с горизонтом.
  const horizon=1/distance,a=axis(g.east,2),b=axis(g.north,2);
  const reach=g.sa*Math.hypot(a,b),edge=horizon-g.ca*axis(g.normal,2);
  if(edge>=reach)return;
  const partial=edge> -reach;
  const middle=partial?Math.atan2(a,b):Math.PI;
  const half=partial?Math.acos(edge/reach):Math.PI;
  const start=middle-half,end=middle+half;
  const first=Math.floor(start/step)+1,last=Math.ceil(end/step)-1;
  const scale=Math.min(1.2,Math.max(.82,focal/Math.sqrt(distance*distance-1)/260));
  function vertex(p,initial=false){
   const k=focal/(distance-axis(p,2));
   const x=width*.5+axis(p,0)*k,y=height*.5-axis(p,1)*k;
   if(initial)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.save();
  ctx.lineJoin=ctx.lineCap='round';
  ctx.beginPath();
  vertex(partial?g.point(start):g.ring[0],true);
  for(let i=first;i<=last;i++)vertex(g.ring[(i+count)%count]);
  vertex(partial?g.point(end):g.ring[0]);
  ctx.setLineDash([6*scale,5*scale]);
  ctx.strokeStyle='#04121d';ctx.lineWidth=3.1*scale;ctx.globalAlpha=.52;ctx.stroke();
  ctx.strokeStyle='#80ead0';ctx.lineWidth=5*scale;ctx.globalAlpha=.12;ctx.stroke();
  ctx.lineWidth=1.22*scale;ctx.globalAlpha=.94;ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  for(let i=0;i<24;i++){
   const p=g.ring[i*stride],q=g.ticks[i];
   const d=axis(p,2),u=axis(q,2);
   if(d<=horizon||u<=horizon)continue;
   const k=focal/(distance-d),l=focal/(distance-u);
   const x=axis(p,0)*k,y=-axis(p,1)*k;
   const dx=axis(q,0)*l-x,dy=-axis(q,1)*l-y,len=Math.hypot(dx,dy);
   if(len<1.5)continue;
   const f=Math.min(1,scale*(i%3?4:7)/len);
   ctx.moveTo(width*.5+x,height*.5+y);
   ctx.lineTo(width*.5+x+dx*f,height*.5+y+dy*f);
  }
  ctx.strokeStyle='#a1ffe6';ctx.globalAlpha=.86;ctx.lineWidth=1.1*scale;ctx.stroke();
  ctx.restore();
 }
 const api=Object.freeze({draw});
 if(node)module.exports=api;else window.ReachLayer=api;
})();

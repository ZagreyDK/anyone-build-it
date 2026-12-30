'use strict';
(()=>{
 // Геодезическая сетка строится один раз. В кадре обновляются только её проекции.
 const vertices=[],segments=[],visited=new Set(),midpoints=new Map();
 function vertex(x,y,z){
  const k=1/Math.hypot(x,y,z);
  return vertices.push({x:x*k,y:y*k,z:z*k,sx:0,sy:0,near:false})-1;
 }
 const golden=(1+Math.sqrt(5))*.5;
 for(const [x,y,z] of [[-1,golden,0],[1,golden,0],[-1,-golden,0],[1,-golden,0],[0,-1,golden],[0,1,golden],[0,-1,-golden],[0,1,-golden],[golden,0,-1],[golden,0,1],[-golden,0,-1],[-golden,0,1]])vertex(x,y,z);
 const pair=(a,b)=>a>b?b*4096+a:a*4096+b;
 function mid(a,b){
  const key=pair(a,b);
  if(!midpoints.has(key)){
   const A=vertices[a],B=vertices[b];
   midpoints.set(key,vertex(A.x+B.x,A.y+B.y,A.z+B.z));
  }
  return midpoints.get(key);
 }
 function edge(a,b){
  const id=pair(a,b);
  if(visited.has(id))return;
  visited.add(id);segments.push([vertices[a],vertices[b]]);
 }
 function tri(a,b,c,k=3){
  if(!k){edge(a,b);edge(a,c);edge(b,c);return}
  const i=mid(a,b),j=mid(b,c),z=mid(a,c);
  tri(a,i,z,k-1);tri(i,b,j,k-1);tri(z,j,c,k-1);tri(i,j,z,k-1);
 }
 for(const face of [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]])tri(...face);
 const tau=Math.PI*2;
 let lastScan=null,scan=0;
 function draw(ctx,view,distance,viewport,t,quiet,world){
  const m=world.bots[world.player];
  if(!m.owned.S||!world.projection||world.wiring||world.phase!=='race')return;
  const {width:w,height:h,focal:f}=viewport;
  const r=f/Math.sqrt(distance*distance-1),cx=w*.5,cy=h*.5;
  if(r<42)return;
  const a=m.sim,cut=!!(m.audit||m.crisis);
  const mode=window.Race.priority(m);
  const color=cut?'#f0a179':a>=1?'#83fbce':mode==='sim'?'#65ffcb':mode==='train'?'#90b8ff':'#81ecff';
  const unit=Math.max(.56,Math.min(1.35,r/280));
  // Переключение меняет скорость прохода без скачка по поверхности.
  const speed=mode==='sim'?1.3:mode==='train'?.7:1;
  if(lastScan==null||lastScan>t)scan=t/9.3%1;
  else if(!quiet&&!cut)scan=(scan+(t-lastScan)*speed/9.3)%1;
  lastScan=t;
  const sweep=quiet||cut||a>=1?.5:scan;
  ctx.save();
  ctx.globalCompositeOperation='screen';
  ctx.strokeStyle=ctx.fillStyle=color;
  const center=cy+(sweep*2.7-1.35)*r;
  const lens=1.008;
  for(const p of vertices){
   const depth=view[2]*p.x+view[5]*p.y+view[8]*p.z;
   if(!(p.near=depth>1/distance))continue;
   const k=f/(distance/lens-depth);
   p.sx=cx+(view[0]*p.x+view[3]*p.y+view[6]*p.z)*k;
   p.sy=cy-(view[1]*p.x+view[4]*p.y+view[7]*p.z)*k;
   p.band=Math.abs(p.sy-center)/r;
  }
  ctx.beginPath();
  for(const [p,q] of segments){
   if(!p.near||!q.near)continue;
   ctx.moveTo(p.sx,p.sy);ctx.lineTo(q.sx,q.sy);
  }
  ctx.lineWidth=.85*unit;ctx.globalAlpha=cut?.055:.12+.08*a;ctx.stroke();
  if(!quiet&&!cut&&a<1){
   ctx.beginPath();
   for(const [p,q] of segments){
    if(!p.near||!q.near||p.band>.12||q.band>.17)continue;
    ctx.moveTo(p.sx,p.sy);ctx.lineTo(q.sx,q.sy);
   }
   ctx.lineWidth=1.15*unit;ctx.globalAlpha=mode==='sim'?.64:mode==='train'?.31:.46;ctx.stroke();
  }
  ctx.globalAlpha=cut?.18:.61;
  ctx.beginPath();
  for(let i=0;i<vertices.length;i++){
   const p=vertices[i];if(!p.near)continue;
   const newPoint=!quiet&&!cut&&a<1&&p.band<.065;
   if(!newPoint&&(i*137%643)/643>a)continue;
   const size=unit*(newPoint?2.55:1.13);
   ctx.moveTo(p.sx+size,p.sy);ctx.arc(p.sx,p.sy,size,0,tau);
  }
  ctx.fill();
  // Сегменты по лимбу показывают именно процент расчёта, а не таймер анимации.
  const gap=7*unit,arcRadius=r+gap,zero=-Math.PI*.5;
  if(arcRadius<Math.hypot(cx,cy)){
   ctx.translate(cx,cy);
   ctx.beginPath();ctx.arc(0,0,arcRadius,0,tau);ctx.globalAlpha=.25;ctx.lineWidth=.7;ctx.stroke();
   for(let i=0;i<2;i++){
    ctx.beginPath();
    for(let n=0;n<100;n++){
     if((n<a*100)!==!!i)continue;
     const c=zero+tau*n*.01,l=(n%5===0?6:2.4)*unit;
     ctx.moveTo(Math.cos(c)*(arcRadius+2),Math.sin(c)*(arcRadius+2));
     ctx.lineTo(Math.cos(c)*(arcRadius+2+l),Math.sin(c)*(arcRadius+2+l));
    }
    ctx.lineWidth=unit;ctx.globalAlpha=i?.84:.25;ctx.stroke();
   }
   ctx.beginPath();ctx.arc(0,0,arcRadius,zero,zero+tau*a);
   ctx.globalAlpha=.94;ctx.lineWidth=2.25*unit;ctx.stroke();
   const x=arcRadius*Math.cos(zero+tau*a),y=arcRadius*Math.sin(zero+tau*a);
   const spot=ctx.createRadialGradient(x,y,0,x,y,14*unit);
   spot.addColorStop(0,'#ffffff');spot.addColorStop(.21,color);spot.addColorStop(1,color+'00');
   ctx.fillStyle=spot;ctx.fillRect(x-16*unit,y-16*unit,32*unit,32*unit);
  }
  ctx.restore();
 }
 window.ModelLayer=Object.freeze({draw});
})();

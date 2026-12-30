'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const grid=node?require('./network.js'):window.GameGrid;
 const tones=Object.freeze({science:'#8ccaff',power:'#ffd184',relay:'#c6a0ff'});
 const tau=Math.PI*2,ink='#06131f';
 let cache;

 // Та же дуга, что у построенной линии. Храним только две части текущей заявки.
 function arc(from,to){
  const [x,y,z]=grid.at(from).xyz,[u,v,w]=grid.at(to).xyz;
  const angle=Math.acos(Math.max(-1,Math.min(1,x*u+y*v+z*w)));
  const n=Math.max(16,Math.ceil(angle*48)),inv=1/Math.sin(angle),line=[];
  for(let i=0;i<=n;i++){
   const f=i/n,s=Math.sin(Math.PI*f),a=Math.sin((1-f)*angle)*inv,b=Math.sin(f*angle)*inv;
   const k=s*.038,X=x*a+u*b+(y*w-z*v)*k,Y=y*a+v*b+(z*u-x*w)*k,Z=z*a+w*b+(x*v-y*u)*k;
   const h=Math.hypot(X,Y,Z);
   line.push({x:X/h,y:Y/h,z:Z/h,lift:s*Math.min(.046,angle*.072),front:false,px:0,py:0,len:0});
  }
  return line;
 }
 function stroke(ctx,color,width,alpha){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.stroke();
 }
 function target(ctx,p,color,size,pulse){
  // Ромб центра занимает до 20 пикселей по диагонали независимо от зума.
  const r=12+2*size+1.6*pulse,x=p.px,y=p.py;
  ctx.beginPath();
  for(let i=0;i<4;i++){
   const a=tau*(i/4-.074);
   ctx.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));
   ctx.arc(x,y,r,a,a+tau*.148);
  }
  stroke(ctx,color,8,.12+.12*pulse);
  stroke(ctx,ink,4.2,.92);
  stroke(ctx,color,2.1,1);
 }
 function arrow(ctx,line,length,size){
  // Центр шеврона выбирается по экранной длине. На коротких линиях
  // оставляем свободными обе точки, за которые цепляется мышь.
  if(length<28)return;
  const mid=length*.5;
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i];
   if(!a.front||!b.front||a.len>mid||b.len<mid||b.len===a.len)continue;
   const dx=(b.px-a.px)/(b.len-a.len),dy=(b.py-a.py)/(b.len-a.len);
   const x=a.px+(mid-a.len)*dx,y=a.py+(mid-a.len)*dy;
   const r=Math.min(length/10,4*size);
   ctx.beginPath();
   ctx.moveTo(x-r*(dx+dy),y-r*(dy-dx));ctx.lineTo(x+r*.36*dx,y+r*.36*dy);
   ctx.lineTo(x-r*(dx-dy),y-r*(dy+dx));
   stroke(ctx,ink,4*size,.96);stroke(ctx,'#ffffff',1.9*size,1);return;
  }
 }
 function draw(ctx,view,distance,{width,height,focal},t,still,world){
  if(world?.phase!=='race'||world.wiring!==true||!world.project||!(distance>1&&width>0&&height>0&&focal>0))return;
  const {kind,a,b,via,step}=world.project,me=world.bots?.[world.player];
  if(!me||!Number.isInteger(me.id)||!grid.labs[me.id]||!Object.hasOwn(tones,kind)||
     !Number.isInteger(a)||!Number.isInteger(b)||!grid.cities[a]||!grid.cities[b]||
     a===b||!(step===0||step===1))return;
  const home=grid.home(me);
  if(via!==home&&via!==a)return;
  if(!cache||cache.home!==home||cache.a!==a||cache.b!==b||cache.via!==via){
   cache={home,a,b,via,first:arc(home,a),second:arc(via,b)};
  }
  const radius=focal/Math.sqrt(distance*distance-1),size=Math.max(.82,Math.min(1.25,radius/295));
  const cx=width/2,cy=height/2,color=tones[kind],clock=still?0:t;
  function paint(line,active){
   let prev=null,length=0;
   ctx.beginPath();
   for(const p of line){
    const {x,y,z}=p,depth=view[2]*x+view[5]*y+view[8]*z;
    const margin=depth-1/distance;
    p.front=margin>0;
    if(!p.front){prev=null;continue}
    const u=Math.min(1,margin*1.8);
    const scale=focal/(distance/(1+p.lift*u*u*(3-2*u))-depth);
    p.px=cx+scale*(view[0]*x+view[3]*y+view[6]*z);
    p.py=cy-scale*(view[1]*x+view[4]*y+view[7]*z);
    if(prev){
     ctx.lineTo(p.px,p.py);
     length+=Math.hypot(p.px-prev.px,p.py-prev.py);
    }else ctx.moveTo(p.px,p.py);
    p.len=length;prev=p;
   }
   if(length>0){
    if(active)stroke(ctx,color,6*size,.22);
    ctx.setLineDash(active?[5*size,5*size]:[size,5*size]);
    ctx.lineDashOffset=active?-(clock*17%10)*size:0;
    stroke(ctx,ink,(active?4.3:3.4)*size,active?.92:.6);
    stroke(ctx,color,(active?2.15:1.55)*size,active?1:.74);
    ctx.setLineDash([]);
    if(active)arrow(ctx,line,length,size);
   }
   const p=line.at(-1);
   if(active&&p.front)target(ctx,p,color,size,.5+.5*Math.sin(clock*3));
  }
  ctx.save();
  try{
   ctx.lineCap=ctx.lineJoin='round';ctx.setLineDash([]);
   ctx.beginPath();ctx.arc(cx,cy,radius,0,tau);ctx.clip();
   paint(cache.second,step===1);
   if(step===0)paint(cache.first,true);
  }finally{ctx.restore()}
 }
 const api=Object.freeze({draw});
 if(node)module.exports=api;else window.FirstLayer=api;
})();

'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const grid=node?require('./network.js'):window.GameGrid;
 const width=460,height=152,step=Math.PI/180;
 const pending=new WeakMap();
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n)};

 function layout(source,via,target){
  const sites=[source,via,target].map(id=>Number.isInteger(id)&&grid.at(id));
  if(!sites.every(Boolean)||new Set(sites).size!==3)return null;
  const [a,b,c]=sites.map(p=>p.xyz);
  // Середина короткой дуги крайних точек корректна и у линии перемены дат.
  // Оба участка короче четверти окружности, поэтому и пересадка видна.
  const axis=unit(a.map((x,i)=>x+c[i])),[x,y,z]=axis,h=Math.hypot(x,z);
  const east=h?[z/h,0,-x/h]:[1,0,0],down=[-y*east[2],-h,y*east[0]];
  const project=p=>[dot(east,p),dot(down,p)];
  function arc(u,v){
   // Нормализованные промежуточные точки лежат на большой окружности.
   return Array.from({length:41},(_,i)=>project(unit(u.map((n,k)=>n*(40-i)+v[k]*i))));
  }
  const arcs=[arc(a,b),arc(b,c)],points=arcs.flat();
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),d=Math.max(...ys);
  const radius=Math.min((width-56)/(r-l),(height-38)/(d-t));
  const cx=(width-radius*(r+l))/2,cy=(height-radius*(t+d))/2;
  const pixel=([u,v])=>[cx+radius*u,cy+radius*v];
  const lines=arcs.map(arc=>arc.map(pixel));
  const marks=[lines[0][0],lines[1][0],lines[1].at(-1)];
  return {axis,east,down,cx,cy,radius,lines,marks};
 }

 function globe(ctx,g,outline){
  const {axis:n,east:e,down:s,cx,cy,radius:r}=g;
  ctx.fillStyle='#06121f';ctx.fillRect(0,0,width,height);
  ctx.fillStyle='#193248';
  for(let i=6;i<width;i+=14)for(let j=6;j<height;j+=14)ctx.fillRect(i,j,1,1);
  const shade=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
  shade.addColorStop(0,'#112e42');shade.addColorStop(1,'#0a1c2b');
  ctx.beginPath();ctx.arc(cx,cy,r,0,2*Math.PI);
  ctx.fillStyle=shade;ctx.fill();ctx.strokeStyle='#355870';ctx.lineWidth=1;ctx.stroke();
  ctx.save();ctx.clip();
  const gap=[2,3,5,10,15,20,30].find(v=>v*step*r>28)||30;
  ctx.beginPath();
  function curve(lat,lon,dLat,dLon,count){
   let start=true;
   for(let i=0;i<=count;i++,lat+=dLat,lon+=dLon){
    const a=lat*step,b=lon*step,v=[Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)];
    if(dot(n,v)<0){start=true;continue}
    const x=cx+dot(e,v)*r,y=cy+dot(s,v)*r;
    if(start)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    start=false;
   }
  }
  for(let i=-180;i<180;i+=gap)curve(-90,i,2,0,90);
  for(let i=0;i<90;i+=gap){
   curve(i,-180,0,2,180);
   if(i)curve(-i,-180,0,2,180);
  }
  ctx.strokeStyle='#628fb032';ctx.lineWidth=.85;ctx.stroke();
  if(outline){
   const {segments:p,land}=outline,k=r/32767;
   // Пограничный файл хранит независимые отрезки. Отсеиваем невидимые
   // и попавшие за рамку до передачи в Canvas, особенно на крупном плане.
   function borders(first,end,color,weight){
    ctx.beginPath();
    for(let i=first;i<end;i+=6){
     const x=p[i],y=p[i+1],z=p[i+2];
     if(x*n[0]+y*n[1]+z*n[2]<0)continue;
     const a=cx+k*(x*e[0]+z*e[2]),b=cy+k*(x*s[0]+y*s[1]+z*s[2]);
     const u=p[i+3],v=p[i+4],w=p[i+5];
     const c=cx+k*(u*e[0]+w*e[2]),d=cy+k*(u*s[0]+v*s[1]+w*s[2]);
     if(Math.max(a,c)<-1||Math.min(a,c)>width+1||Math.max(b,d)<-1||Math.min(b,d)>height+1)continue;
     ctx.moveTo(a,b);ctx.lineTo(c,d);
    }
    ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke();
   }
   borders(0,land*6,'#426782',.78);
   borders(land*6,p.length,'#739ab1',1.04);
  }
  ctx.restore();
 }
 function route(ctx,{lines,marks}){
  const colors=['#91caff','#62e9c2','#ffc573'];
  const distances=lines.map(ps=>Math.hypot(ps[0][0]-ps.at(-1)[0],ps[0][1]-ps.at(-1)[1]));
  lines.forEach((ps,i)=>{
   const tone=colors[i+1];
   ctx.beginPath();ctx.moveTo(...ps[0]);
   for(let j=1;j<ps.length;j++)ctx.lineTo(...ps[j]);
   ctx.strokeStyle='#04121f';ctx.lineWidth=4.8;ctx.stroke();
   ctx.shadowBlur=12;ctx.shadowColor=tone;ctx.strokeStyle=tone;ctx.lineWidth=2.2;ctx.stroke();
   ctx.shadowBlur=0;
   if(distances[i]>48){
    ctx.save();ctx.translate(...ps[20]);
    ctx.rotate(Math.atan2(ps[21][1]-ps[19][1],ps[21][0]-ps[19][0]));
    ctx.beginPath();ctx.moveTo(-3,-4);ctx.lineTo(3,0);ctx.lineTo(-3,4);
    ctx.strokeStyle='#071824';ctx.lineWidth=4.5;ctx.stroke();
    ctx.strokeStyle=tone;ctx.lineWidth=2.2;ctx.stroke();ctx.restore();
   }
  });
  marks.forEach(([x,y],i)=>{
   const span=i===1?Math.min(...distances):distances[i/2];
   const size=Math.min([6,7,7][i],span*.36),tone=colors[i];
   ctx.beginPath();
   if(i===1){
    ctx.moveTo(x,y-size);ctx.lineTo(x+size,y);ctx.lineTo(x,y+size);ctx.lineTo(x-size,y);ctx.closePath();
   }else ctx.arc(x,y,size,0,2*Math.PI);
   ctx.fillStyle='#06141e';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='#06141e';ctx.stroke();
   ctx.shadowBlur=14;ctx.shadowColor=tone;ctx.strokeStyle=tone;ctx.lineWidth=2;ctx.stroke();
   ctx.shadowBlur=0;ctx.beginPath();ctx.arc(x,y,size*.4,0,2*Math.PI);ctx.fillStyle=tone;ctx.fill();
   if(i===2){
    ctx.beginPath();
    for(let j=0;j<4;j++){
     const dx=Math.cos(j*Math.PI/2),dy=Math.sin(j*Math.PI/2);
     ctx.moveTo(x+dx*size,y+dy*size);ctx.lineTo(x+dx*size*1.52,y+dy*size*1.52);
    }
    ctx.lineWidth=1.6;ctx.stroke();
   }
  });
 }
 function draw(canvas,source,via,target){
  const ctx=canvas?.getContext('2d');
  if(!ctx)return;
  const g=layout(source,via,target);
  pending.set(canvas,g);
  canvas.width=width*2;canvas.height=height*2;
  if(!g)return;
  function paint(outline){
   ctx.save();ctx.setTransform(2,0,0,2,0,0);ctx.lineCap=ctx.lineJoin='round';
   globe(ctx,g,outline);route(ctx,g);ctx.restore();
  }
  paint(null);
  const load=globalThis.EarthView?.outlines?.();
  if(load)return load.then(outline=>{
   if(outline&&pending.get(canvas)===g)paint(outline);
  },()=>{}); // При недоступных границах остаются сетка и обе линии.
 }
 if(node)module.exports={layout,draw};
 else window.RelayMap=Object.freeze({draw});
})();

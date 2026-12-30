'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const Grid=node?require('./network.js'):window.GameGrid;
 const Race=node?require('./race.js'):window.Race;
 const tau=2*Math.PI;
 const clamp=x=>Math.min(1,Math.max(0,x));

 // При выборе лаборатории строим дуги один раз в координатах Земли.
 // Дальше поворот камеры меняет только их проекцию.
 function arc(from,to){
  const [x,y,z]=from,[u,v,w]=to;
  const angle=Math.acos(Math.max(-1,Math.min(1,x*u+y*v+z*w)));
  const count=Math.max(16,Math.ceil(angle*48)),inv=1/Math.sin(angle);
  const points=[];
  for(let i=0;i<=count;i++){
   const f=i/count,s=Math.sin(Math.PI*f),bend=.038*s;
   const a=Math.sin((1-f)*angle)*inv,b=Math.sin(f*angle)*inv;
   const xx=x*a+u*b+(y*w-z*v)*bend,yy=y*a+v*b+(z*u-x*w)*bend,zz=z*a+w*b+(x*v-y*u)*bend;
   const len=Math.hypot(xx,yy,zz);
   points.push({x:xx/len,y:yy/len,z:zz/len,lift:s*Math.min(.046,angle*.072),front:false,px:0,py:0});
  }
  return points;
 }
 function routes(g){
  const me=g?.bots?.[g.player],id=g?.player;
  if(!Number.isInteger(id)||!Grid.labs[id]||!me||me.active===false||g.end||g.scenario)return [];
  const color=Race.colors[id],list=[];
  const final=g.phase==='final';
  const members=new Set([id,...(final&&Array.isArray(me.members)?me.members:[])]);
  // Сохранения до появления сети могут не содержать links или owned.
  const ready={...me,owned:me.owned||{},worry:me.worry||0};
  const share=final?1:Race.online(ready);
  const down=!final&&(me.crisis>0||me.audit>0||Race.offline(ready));
  function collect(root,links,cut){
   if(!Array.isArray(links)||!Grid.at(root))return;
   const reachable=new Map([[root,false]]);
   // Разбираем от корня. Циклы, устаревшие номера и чужие источники отбрасываем.
   for(let pass=0;pass<Grid.cities.length;pass++){
    const before=reachable.size;
    for(const e of links){
     if(!Number.isInteger(e?.id)||!Grid.cities[e.id]||reachable.has(e.id)||!reachable.has(e.via))continue;
     const reserve=!!e.orbit||reachable.get(e.via);
     reachable.set(e.id,reserve);
     const power=down||cut?0:reserve?1:share;
     const relay=!!e.orbit&&share<1&&power>0;
     const points=arc(Grid.at(e.via).xyz,Grid.cities[e.id].xyz);
     const disputed=!final&&g.threat?.stage==='warning'&&g.threat.kind==='center'&&g.threat.center===e.id;
     list.push({id:e.id,disputed,points,power,relay,cut,visible:false,offset:(list.length*.381966)%1,
      color:cut?'#ffac72':power?color:'#93a4b7'});
    }
    if(reachable.size===before)break;
   }
  }
  for(const owner of members){
   if(!Number.isInteger(owner)||!Grid.labs[owner])continue;
   if(owner!==id&&g.bots[owner]?.active!==false)continue;
   collect(-owner-1,g.bots[owner]?.links,false);
  }
  if(!final&&Number.isInteger(g.outage?.center)&&Grid.cities[g.outage.center]){
   collect(g.outage.center,g.outage.links,true);
  }
  return list;
 }

 function project(line,view,distance,{width,height,focal},sun){
  line.visible=false;
  const end=line.points.at(-1);
  for(const p of line.points){
   const {x,y,z}=p;
   const depth=view[2]*x+view[5]*y+view[8]*z;
   const margin=depth-1/distance;
   p.front=margin>0;
   if(!p.front)continue;
   // Подъём сходит к нулю у лимба. Дуга не появляется сквозь планету.
   const f=clamp(margin*1.72),k=focal/(distance/(1+p.lift*f*f*(3-2*f))-depth);
   const dx=view[0]*x+view[3]*y+view[6]*z,dy=view[1]*x+view[4]*y+view[7]*z;
   p.px=width*.5+dx*k;p.py=height*.5-dy*k;
   if(p.px>=-20&&p.px<=width+20&&p.py>=-20&&p.py<=height+20)line.visible=true;
   if(p===end)line.day=sun?clamp((dx*sun[0]+dy*sun[1]+depth*sun[2]+.145)/.385):.6;
  }
 }
 function create(canvas){
  const ctx=canvas?.getContext('2d');
  let list=[],picked=null,lastView='',frame=-1,animated=false,painted=false;
  function clear(){
   list=[];picked=null;lastView='';frame=-1;animated=false;
   if(!ctx||!painted)return;
   ctx.save();ctx.setTransform(1,0,0,1,0,0);
   ctx.clearRect(0,0,canvas.width,canvas.height);ctx.restore();painted=false;
  }
  function show(snapshot){
   clear();list=routes(snapshot);
   animated=list.some(l=>l.power>0||l.disputed);
   return list.filter(l=>!l.cut).sort((a,b)=>Number(b.disputed)-Number(a.disputed)).map(l=>Grid.at(l.id));
  }
  function focus(id){
   if(picked===id)return;
   picked=id;frame=-1;
  }
  function halo(x,y,r,color,alpha){
   const brush=ctx.createRadialGradient(x,y,0,x,y,r);
   brush.addColorStop(0,color);brush.addColorStop(.42,color+'80');brush.addColorStop(1,color+'00');
   ctx.globalAlpha=alpha;ctx.fillStyle=brush;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function dot(x,y,r,color){
   ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function trace(line,s,t){
   const {points,color,power}=line;
   if(!line.visible||line.relay)return;
   let joined=false;
   ctx.beginPath();
   for(const p of points){
    if(!p.front){joined=false;continue}
    if(joined)ctx.lineTo(p.px,p.py);else ctx.moveTo(p.px,p.py);
    joined=true;
   }
   if(power<1)ctx.setLineDash(power?[6*s,3*s]:[2*s,4*s]);
   ctx.globalAlpha=.6;ctx.strokeStyle='#04121d';ctx.lineWidth=3.1*s;ctx.stroke();
   ctx.strokeStyle=color;ctx.globalAlpha=power ? .21 : .07;ctx.lineWidth=5*s;ctx.stroke();
   ctx.globalAlpha=power===1?.96:.74;ctx.lineWidth=1.45*s;ctx.stroke();
   if(power<1)ctx.setLineDash([]);
   if(!power||!t)return;
   const n=points.length-1,phase=(line.offset+t*power/(1.95+n*.024))%1;
   const i=Math.floor(phase*n),p=points[i],q=points[i+1];
   if(!p?.front||!q?.front)return;
   const x=p.px+(q.px-p.px)*(phase*n-i),y=p.py+(q.py-p.py)*(phase*n-i);
   let tail=i;
   while(tail>0&&i-tail<Math.ceil(.17*n)&&points[tail-1].front)tail--;
   const first=points[tail];
   const gradient=ctx.createLinearGradient(first.px,first.py,x,y);
   gradient.addColorStop(0,color+'00');gradient.addColorStop(1,'#ffffff');
   ctx.beginPath();ctx.moveTo(first.px,first.py);
   for(let k=tail+1;k<=i;k++)ctx.lineTo(points[k].px,points[k].py);
   ctx.lineTo(x,y);ctx.strokeStyle=gradient;ctx.lineWidth=1.9*s;ctx.stroke();
   halo(x,y,7*s,color,.94);ctx.globalAlpha=1;dot(x,y,1.5*s,'#ffffff');
  }
  function center(line,s,t){
   const {points,color,day,power,relay,cut}=line;
   const {front,px:x,py:y}=points.at(-1);
   if(!line.visible||!front)return;
   if(power)halo(x,y,(12-2*day)*s,color,.89-.17*day);
   ctx.globalAlpha=1;
   dot(x,y,4.4*s,'#071323');dot(x,y,3.35*s,color);
   dot(x,y,power?1.52*s:2.08*s,power?'#f7ffff':'#071323');
   if(line.disputed||picked===line.id){
    const glow=line.disputed?'#ffbf68':'#effaff',radius=(picked===line.id?14:10)*s;
    const pulse=.5+.5*Math.sin(3*t);
    ctx.beginPath();ctx.arc(x,y,radius*(1+.35*pulse),0,tau);
    ctx.strokeStyle=glow;ctx.globalAlpha=.55-.35*pulse;ctx.lineWidth=1.6*s;ctx.stroke();
    ctx.globalAlpha=1;
    ctx.beginPath();ctx.arc(x,y,radius,0,tau);
    ctx.strokeStyle='#02101a';ctx.lineWidth=3.5*s;ctx.stroke();
    ctx.strokeStyle=glow;ctx.lineWidth=1.8*s;ctx.stroke();
   }
   if(relay||cut){
    ctx.beginPath();ctx.arc(x,y,(6.4+(relay ? .6*Math.sin(3*t) : 0))*s,0,tau);
    ctx.strokeStyle=relay?'#8fdaff':color;ctx.lineWidth=1.2*s;ctx.stroke();
   }
  }
  function draw(view,distance,viewport,clock,still){
   if(!ctx||!list.length||!(distance>1))return;
   const {width,height,focal}=viewport;
   if(!(width>0&&height>0&&focal>0))return;
   const scale=Math.min(globalThis.devicePixelRatio||1,2,Math.sqrt(2400000/(width*height)));
   const key=[...view,distance,width,height,focal,scale].join('/');
   const next=still||!animated?0:Math.floor(clock*30)+1;
   if(lastView===key&&frame===next)return;
   if(lastView!==key){
    const sun=node?null:window.EarthView?.state?.sun;
    for(const line of list)project(line,view,distance,viewport,sun);
    lastView=key;
   }
   frame=next;
   const w=Math.round(width*scale),h=Math.round(height*scale);
   if(canvas.width!==w)canvas.width=w;
   if(canvas.height!==h)canvas.height=h;
   const radius=focal/Math.sqrt(distance*distance-1);
   const size=Math.max(.65,Math.min(1.45,radius/300));
   const t=next?clock:0;
   ctx.save();
   try{
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,width,height);
    ctx.beginPath();ctx.arc(width/2,height/2,radius,0,tau);ctx.clip();
    ctx.lineJoin=ctx.lineCap='round';
    for(const line of list)trace(line,size,t);
    for(const line of list)center(line,size,t);
    painted=true;
   }finally{ctx.restore()}
  }
  return {show,draw,clear,focus};
 }
 const api=Object.freeze({create});
 if(node)module.exports=api;else window.LabPreview=api;
})();

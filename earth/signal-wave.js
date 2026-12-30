'use strict';
(function(){
 const node=typeof module!=='undefined';
 const N=node?require('./network.js'):window.GameGrid;
 const R=node?require('./race.js'):window.Race;
 const enabled=m=>!m.crisis&&!m.audit&&!R.offline(m)&&m.worry<100;

 // Время здесь экранное. Волна показывает порядок прохождения сигнала,
 // а мощность и темп рассчитываются сразу, как и для импульса без карты.
 function plan(m){
  const steps=new Map();
  if(!enabled(m))return steps;
  const online=R.online(m);
  const pending=new Map();
  for(const e of m.links){
   if(!pending.has(e.via))pending.set(e.via,[]);
   pending.get(e.via).push(e);
  }
  // Обходим даже обесточенную ветвь до первого спутникового резерва.
  const queue=[{id:N.home(m),end:0,share:online}];
  for(const parent of queue){
   const links=pending.get(parent.id);
   if(!links)continue;
   pending.delete(parent.id);
   for(const e of links){
    if(!N.cities[e.id])continue;
    const relay=!!e.orbit&&online<1;
    const start=relay?.14:parent.end,share=relay?1:parent.share;
    const seconds=.22+.24*Math.log1p(N.distance(parent.id,e.id)/1600);
    const end=start+(relay?.38:seconds*(1+.4*(1-share)));
    if(share)steps.set(e.id,{start,end,share,via:parent.id,relay});
    queue.push({id:e.id,end,share});
   }
  }
  return steps;
 }

 function layer(ctx,halo,dot,ring){
  const waves=[];
  function emit(m,clock,beat,revision){
   if(!enabled(m)||clock<0)return;
   // Клики засчитываются независимо от числа эффектов. Близкие сигналы
   // объединяем, чтобы при частых касаниях линии оставались различимыми.
   const last=waves.at(-1);
   if(last&&last.m===m&&last.revision===revision&&clock-last.time<.19){
    last.beat||=beat;
    return;
   }
   const steps=plan(m);
   let until=.55;
   for(const s of steps.values())until=Math.max(until,s.end+.48);
   waves.push({m,steps,time:clock,until,beat,revision,online:R.online(m)});
   if(waves.length>6)waves.shift();
  }
  function bloom(x,y,t,k,tint,alpha,home){
   if(t<0||t>=1)return;
   const glow=(1-t)**2*alpha;
   const r=(home?12:3)+k*(home?34:20)*(1-(1-t)**2);
   halo(x,y,k*(home?40:23),tint,glow*.84);
   ring(x,y,r,tint,(1-t)*alpha,1,1.8*k);
   if(!home){
    ctx.globalAlpha=glow;
    dot(x,y,3.8*k,'#fbffff');
   }
  }
  // Проекцию берём из текущего кадра, включая обрезку по горизонту.
  function trail(line,q,k,tint,alpha){
   if(!line||q<0||q>=1.55)return;
   const points=line.points,n=points.length-1,head=Math.min(q,1)*n;
   if(head>line.drawn)return;
   const i=Math.min(n-1,Math.floor(head)),a=points[i],b=points[i+1];
   if(!a.front||!b.front)return;
   const x=a.px+(b.px-a.px)*(head-i),y=a.py+(b.py-a.py)*(head-i);
   let j=i;
   while(j>0&&j>head-n*.55&&points[j-1].front)j--;
   if(head>j){
    const from=points[j],sweep=ctx.createLinearGradient(from.px,from.py,x,y);
    sweep.addColorStop(0,tint+'00');sweep.addColorStop(.7,tint);sweep.addColorStop(1,'#ffffff');
    ctx.beginPath();ctx.moveTo(from.px,from.py);
    for(let p=j+1;p<=i;p++)ctx.lineTo(points[p].px,points[p].py);
    ctx.lineTo(x,y);
    const fade=alpha*Math.min(1,(1.55-q)/.55);
    ctx.strokeStyle=sweep;ctx.globalAlpha=.23*fade;ctx.lineWidth=9*k;ctx.stroke();
    ctx.globalAlpha=fade;ctx.lineWidth=3*k;ctx.stroke();
   }
   if(q<1){
    halo(x,y,17*k,tint,alpha);
    ctx.globalAlpha=alpha;
    dot(x,y,3.1*k,'#ffffff');
   }
  }
  function draw(clock,still,world,site,paths,size,relayPoint){
   if(!waves.length)return;
   const m=world.bots[world.player];
   if(still||world.phase!=='race'||!enabled(m)){
    waves.length=0;return;
   }
   const online=R.online(m);
   for(let i=waves.length-1;i>=0;i--){
    const w=waves[i],age=clock-w.time;
    if(w.m!==m||age<0||age>w.until||w.revision!==world.revision||online!==w.online){
     waves.splice(i,1);continue;
    }
    if(world.inspection||world.wiring)continue;
    const tint=w.beat?'#6cffe2':'#82dfff',k=size*(w.beat?1.18:1);
    if(!site.pin.hidden)bloom(site.px,site.py,age/.55,k,tint,.93,true);
    for(const [id,s] of w.steps){
     if(age<s.start||age>s.end+.48)continue;
     const c=s.share<1?'#ffd48a':tint,alpha=.52+.48*s.share;
     const line=s.relay?null:paths.get(s.via+'_'+id);
     if(line)trail(line,(age-s.start)/(s.end-s.start),k,c,alpha);
     if(age<s.end)continue;
     const tip=s.relay?relayPoint(id):line?.points.at(-1);
     if(tip?.front&&(s.relay||line.drawn>=line.points.length-1))
      bloom(tip.px,tip.py,(age-s.end)/.48,k,c,alpha,false);
    }
   }
   ctx.globalAlpha=1;
  }
  return {emit,draw};
 }
 const api=Object.freeze({plan,layer});
 if(node)module.exports=api;else window.SignalWave=api;
})();

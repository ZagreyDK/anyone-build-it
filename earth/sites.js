'use strict';
(() => {
  const byId=id=>document.getElementById(id);
  const list=byId('siteList'),layer=byId('sites'),start=byId('startGame');
  // Внутри пары параметры общие, независимо от города и порядка карточек.
  const oneStar={stars:1,points:2,bonus:{speed:115},
    text:'Обучение идёт на 15% быстрее. Стартовые очки можно сразу потратить на улучшения.'};
  const twoStars={stars:2,points:0,bonus:{speed:100},
    text:'Обучение идёт с обычной скоростью. Первое очко вы получите за завершение цикла.'};
  const sites=[
    {name:'OpenAxis',city:'Сан-Франциско',country:'США',lat:37.775,lon:-122.419,color:'#62e9c2',rules:oneStar},
    {name:'AnthroLogic',city:'Бостон',country:'США',lat:42.36,lon:-71.059,color:'#79baff',rules:oneStar},
    {name:'DeepCortex',city:'Остин',country:'США',lat:30.267,lon:-97.743,color:'#ffc573',rules:twoStars,below:true},
    {name:'DeepTrace',city:'Ханчжоу',country:'Китай',lat:30.274,lon:120.155,color:'#ff827b',rules:twoStars}
  ];
  let selected=0,playing=false,lobby;
  const rad=Math.PI/180;
  const star='<svg><use href="#difficultyStar"/></svg>';
  const returnTo=new URLSearchParams(location.search).get('lunar');
  if(/^[123]$/.test(returnTo))byId('backHome').href='../lunar/index.html#'+returnTo;

  function select(index,focus=true){
    if(playing)return;
    selected=index;
    const site=sites[index];
    sites.forEach(({button,pin},i)=>{
      button.setAttribute('aria-pressed',String(i===index));
      pin.setAttribute('aria-pressed',String(i===index));
    });
    byId('sitePicker').style.setProperty('--tone',site.color);
    byId('labName').textContent=site.name;
    const {points,text}=site.rules;
    byId('labPoints').textContent=points+' '+['очков','очко','очка'][points]+' на старте';
    byId('labBonus').textContent=text;
    lobby?.highlight(index);
    if(focus)window.EarthView?.focusSite(site);
  }

  sites.forEach((site,i)=>{
    site.xyz=geo(site.lat,site.lon);
    const number='0'+(i+1);
    const difficulty='<span class="difficulty" aria-hidden="true">'+star.repeat(site.rules.stars)+'</span>';
    const rating=site.rules.stars===1?'сложность — одна звезда':'сложность — две звезды';
    const button=site.button=document.createElement('button');
    const pin=site.pin=document.createElement('button');
    for(const node of [button,pin]){
      node.style.setProperty('--tone',site.color);
      node.onclick=()=>{
        if(node===pin&&ignoreClick(pin))return;
        if(!playing)return select(i);
        if(i===selected&&window.EarthMenus.world()?.wiring)return window.EarthMenus.pickCity(-1-i);
        window.EarthMenus.viewLab(i);
      };
      node.setAttribute('aria-label',[site.name,site.city,site.country,rating].join(', '));
    }
    button.className='lab-option';
    button.innerHTML='<span class="lab-number">'+number+'</span>'+
      '<span class="lab-text"><b>'+site.name+'</b><small>'+site.city+' · '+site.country+'</small></span>'+difficulty;
    list.append(button);
    pin.hidden=true;
    pin.className='site-pin'+(site.below?' below':'');
    pin.innerHTML='<span class="site-dot"></span><span class="site-tag"><b>'+site.name+'</b>'+
      '<span class="site-id">'+number+'</span>'+difficulty+'</span>';
    site.counter=document.createElement('small');
    pin.querySelector('.site-tag').append(site.counter);
    layer.append(pin);
  });
  function begin(restored){
    const site=sites[selected];
    if(playing||!window.EarthView?.startGame(site))return;
    playing=true;lobby.close();
    window.EarthMenus.chooseLab(selected,restored);
    byId('playerSite').textContent=site.name;
    byId('playerSite').style.color=site.color;
    layer.inert=false;
    document.body.classList.remove('choosing');
    document.title=site.name+' · Anyone build it';
  };

  function geo(lat,lon){
    const y=lat*rad,x=lon*rad;
    return [Math.sin(x)*Math.cos(y),Math.sin(y),Math.cos(x)*Math.cos(y)];
  }
  // Небольшой подъём и боковое смещение делают дугу видимой даже при взгляде сверху.
  // Форма на сфере не зависит от того, как повёрнута камера.
  function arc(a,b,bend){
    const [x,y,z]=a,[u,v,w]=b;
    const theta=Math.acos(Math.max(-1,Math.min(1,x*u+y*v+z*w)));
    const n=Math.max(16,Math.ceil(theta*48)),inv=1/Math.sin(theta);
    const points=[];
    for(let i=0;i<=n;i++){
      const t=i/n,s=Math.sin(Math.PI*t),l=Math.sin((1-t)*theta)*inv,r=Math.sin(t*theta)*inv;
      const c=s*bend,ax=x*l+u*r+(y*w-z*v)*c,ay=y*l+v*r+(z*u-x*w)*c,az=z*l+w*r+(x*v-y*u)*c;
      const k=1/Math.hypot(ax,ay,az);
      points.push({x:ax*k,y:ay*k,z:az*k,lift:s*Math.min(.046,theta*.072),px:0,py:0,front:false});
    }
    return {points,theta};
  }
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.id='routes';canvas.setAttribute('aria-hidden','true');
  layer.prepend(canvas);
  const preview=LabPreview.create(canvas);
  lobby=LabLobby.attach(sites,preview,select,begin);
  lobby.initial();
  const grid=window.GameGrid,paths=new Map();
  const relayCount=m=>m.links?.length||0;
  const {at,cities}=grid;
  function route(from,to,clock){
    const key=from+'_'+to;
    let a=paths.get(key);
    if(!a){
      a=arc(at(from).xyz,at(to).xyz,.038);
      a.opened=lastTime===clock?null:clock;paths.set(key,a);
    }
    return a;
  }
  const tau=Math.PI*2;
  let lastFrame='',alertPath=null,alertId=-1,lastTime=-1,pactPath=null;
  function halo(x,y,r,color,alpha){
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);gradient.addColorStop(.38,color+'85');gradient.addColorStop(1,color+'00');
    ctx.globalAlpha=alpha;ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function dot(x,y,r,color){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function ring(x,y,r,color,opacity,progress,line){
    ctx.beginPath();ctx.arc(x,y,r,-tau/4,-tau/4+tau*progress);
    ctx.strokeStyle=color;ctx.globalAlpha=opacity;ctx.lineWidth=line;ctx.stroke();
  }
  // Шесть секций вокруг победителя. Каждая отвечает за половину игровых суток.
  // Текущая секция гаснет от края к краю, даже если анимация отключена.
  function leaseRing(x,y,r,color,fraction,t,still){
    const radius=r+10;
    const point=i=>{
      const a=i*tau/6-tau/4;
      return [x+radius*Math.cos(a),y+radius*Math.sin(a)];
    };
    ctx.save();
    halo(x,y,radius*1.45,color,.24);
    ctx.beginPath();
    for(let i=0;i<6;i++)ctx.lineTo(...point(i));
    ctx.closePath();
    ctx.strokeStyle='#051324';ctx.globalAlpha=.88;ctx.lineWidth=4;ctx.stroke();
    ctx.strokeStyle=color;ctx.globalAlpha=.4;ctx.lineWidth=1;ctx.stroke();
    const left=6*fraction;
    for(let i=0;i<Math.ceil(left);i++){
      const [x0,y0]=point(i),[x1,y1]=point(i+1);
      const f=Math.min(1,left-i)*.8+.1;
      const ex=x0+(x1-x0)*f,ey=y0+(y1-y0)*f;
      ctx.beginPath();ctx.moveTo(x0*.9+x1*.1,y0*.9+y1*.1);ctx.lineTo(ex,ey);
      ctx.strokeStyle=color;ctx.globalAlpha=1;ctx.lineWidth=2.2;ctx.stroke();
      if(i+1>=left){
        halo(ex,ey,6,color,still?.65:.64+.33*Math.sin(t*3));
        ctx.globalAlpha=1;dot(ex,ey,1.65,'#fff');
      }
    }
    ctx.restore();
  }
  const signals=window.SignalWave.layer(ctx,halo,dot,ring);
  function transmit(model,beat,revision){
    signals.emit(model,lastTime,beat,revision);
  }
  function drawNetwork(view,distance,{width,height,focal},clock,still,world){
    if(!ctx||!world)return;
    const {player,bots,threat,crisis,inspection,partner}=world;
    const hostile=threat&&threat.from!==player&&sites[threat.from];
    const active=threat?.stage==='active';
    const warning=active?'#ff604c':'#ffb553';
    const t=still?0:clock;
    const counts=bots.map(relayCount),reach=world.wiring?grid.reach(bots[player]):0;
    const key=[...view,distance,width,height,t,still,player,partner,threat?.from,active,crisis,world.phase,world.revision,world.projection,world.wiring,world.source,reach,inspection?.id,inspection?.owner,threat?.center,bots[player].owned.O,...counts,...bots.map(m=>!!(m.audit||m.crisis)),...bots.map(m=>window.Race.online(m)),
      world.project?.a,world.project?.b,world.project?.kind,world.project?.via,world.project?.step,
      world.outage?.center,world.rescue?.via,world.rescue?.id,
      world.watchId,world.clusterOwner,world.clusterFraction,bots[player].computePriority,...bots.map(m=>m.active?(m.owned.S?m.sim:m.progress):-1)].join('/');
    if(lastFrame===key)return;
    lastFrame=key;
    const scale=Math.min(devicePixelRatio||1,2,Math.sqrt(2400000/(width*height)));
    const w=Math.round(scale*width),h=Math.round(scale*height);
    if(w!==canvas.width)canvas.width=w;
    if(h!==canvas.height)canvas.height=h;
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,width,height);
    ctx.lineJoin=ctx.lineCap='round';
    const size=Math.max(.56,Math.min(1.3,focal/Math.sqrt(distance*distance-1)/255));
    window.ModelLayer.draw(ctx,view,distance,{width,height,focal},t,still,world);
    if(reach&&world.phase==='race'&&grid.owns(bots[player],world.source)){
      window.ReachLayer.draw(ctx,view,distance,{width,height,focal},world.source,reach);
    }
    const owners=[];
    for(const bot of bots)if(bot.active)for(const id of bot.members)owners[id]=bot.id;
    function project(points,progress){
      const end=Math.ceil(progress);
      let visible=false,prev=false;
      ctx.beginPath();
      for(let j=0;j<=end;j++){
        const p=points[j],{x,y,z}=p;
        const depth=view[2]*x+view[5]*y+view[8]*z;
        // У горизонта прижимаем след к поверхности. Обратная полусфера скрыта.
        const margin=depth-1/distance;
        p.front=margin>0;
        if(!p.front){prev=false;continue}
        const u=Math.min(1,margin*3.1);
        const k=focal/(distance/(1+p.lift*u*u*(3-2*u))-depth);
        p.px=width/2+(view[0]*x+view[3]*y+view[6]*z)*k;
        p.py=height/2-(view[1]*x+view[4]*y+view[7]*z)*k;
        if(prev&&j>progress){
          const a=points[j-1];
          p.px+=(a.px-p.px)*(j-progress);p.py+=(a.py-p.py)*(j-progress);
        }
        if(prev)ctx.lineTo(p.px,p.py);else ctx.moveTo(p.px,p.py);
        prev=visible=true;
      }
      return visible;
    }
    function trace(route,color,index,focus,alarm,dormant=false,muted=false){
      const {points,theta}=route,n=points.length-1;
      const duration=alarm?(active?1.18:2.2):2.5+theta*1.35;
      const f=((t/duration+index*.381966)%1)*n;
      const progress=still||route.opened==null?n:Math.min(n,n*(clock-route.opened)/1.45);
      const end=Math.ceil(progress);
      route.drawn=progress;
      if(!project(points,progress))return;
      const strength=muted?.2:dormant?.38:alarm?1:focus?.94:.73;
      if(muted){
        ctx.globalAlpha=strength;ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke();return;
      }
      ctx.globalAlpha=.42;ctx.strokeStyle='#04121d';ctx.lineWidth=(alarm?4:2.3)*size;ctx.stroke();
      ctx.strokeStyle=color;ctx.globalAlpha=dormant?.05:alarm?.32:.17;ctx.lineWidth=(alarm?7:4)*size;ctx.stroke();
      if(alarm&&!active)ctx.setLineDash([6*size,4*size]);
      ctx.globalAlpha=strength;ctx.lineWidth=(inspection&&focus?1.9:alarm?1.85:focus?1.24:.96)*size;ctx.stroke();
      if(alarm&&!active)ctx.setLineDash([]);
      const tip=points[end];
      if(tip.front&&!alarm){
        const {px,py}=tip;
        halo(px,py,8.4*size,color,strength*.91);
        ctx.globalAlpha=strength;dot(px,py,2.85*size,'#061322');dot(px,py,2*size,color);
        if(focus)dot(px,py,.92*size,'#e7fffb');
      }
      if(still||dormant||progress<n)return;
      // Хвост следует вдоль проекции, а его яркая головка показывает направление.
      const k=Math.floor(f),p=points[k],q=points[k+1];
      if(!p.front||!q.front)return;
      const x=p.px+(f-k)*(q.px-p.px),y=p.py+(f-k)*(q.py-p.py);
      const start=Math.max(0,k-Math.max(2,Math.floor(n*.17)));
      if(points[start].front){
        const brush=ctx.createLinearGradient(points[start].px,points[start].py,x,y);
        brush.addColorStop(0,color+'00');brush.addColorStop(1,'#ffffff');
        ctx.beginPath();ctx.moveTo(points[start].px,points[start].py);
        for(let j=start+1;j<=k;j++)ctx.lineTo(points[j].px,points[j].py);
        ctx.lineTo(x,y);
        ctx.strokeStyle=brush;ctx.globalAlpha=strength;ctx.lineWidth=(alarm?2.45:1.55)*size;ctx.stroke();
      }
      halo(x,y,(alarm?12:6)*size,color,strength);
      ctx.globalAlpha=strength;dot(x,y,(alarm?2.8:1.45)*size,'#ffffff');
    }
    function pact(){
      if(world.phase!=='race'||!Number.isInteger(partner)||partner===player||!sites[partner]){
        pactPath=null;return;
      }
      const source=sites[player],dest=sites[partner];
      if(pactPath?.source!==source||pactPath.dest!==dest){
        pactPath={source,dest,...arc(source.xyz,dest.xyz,.055)};
      }
      const {points,theta}=pactPath,n=points.length-1;
      if(!project(points,n))return;
      const muted=world.wiring||inspection;
      // Зазор измеряется в пикселях поперёк дуги. Даже на большом удалении
      // видны два направления. У горизонта и у лабораторий они сходятся.
      let first,last;
      const radius=focal/Math.sqrt(distance*distance-1);
      for(let j=0;j<=n;j++){
        const p=points[j];if(!p.front)continue;
        if(!first)first=p;
        last=p;
        const a=points[j-1]?.front?points[j-1]:p,b=points[j+1]?.front?points[j+1]:p;
        const dx=b.px-a.px,dy=b.py-a.py;
        const rim=radius-Math.hypot(p.px-width/2,p.py-height/2);
        const gap=Math.min(3.2*size*Math.min(1,Math.sin(Math.PI*j/n)*2.8),Math.max(0,rim*.68));
        const k=gap/Math.max(.001,Math.hypot(dx,dy));
        p.ox=-dy*k;p.oy=dx*k;
      }
      if(first===last)return;
      const brush=ctx.createLinearGradient(first.px,first.py,last.px,last.py);
      brush.addColorStop(0,source.color);brush.addColorStop(.5,'#b2f6ec');brush.addColorStop(1,dest.color);
      ctx.save();
      for(const side of [1,-1]){
        let prev=false;
        ctx.beginPath();
        for(const p of points){
          if(!p.front){prev=false;continue}
          p.xLane=p.px+side*p.ox;p.yLane=p.py+side*p.oy;
          if(prev)ctx.lineTo(p.xLane,p.yLane);else ctx.moveTo(p.xLane,p.yLane);
          prev=true;
        }
        ctx.strokeStyle='#04121e';ctx.globalAlpha=muted?.2:.8;ctx.lineWidth=3.1*size;ctx.stroke();
        ctx.strokeStyle=brush;
        if(!muted){ctx.globalAlpha=.16;ctx.lineWidth=5.6*size;ctx.stroke()}
        ctx.globalAlpha=muted?.28:.97;ctx.lineWidth=1.35*size;ctx.stroke();
        if(muted)continue;
        // Сигналы движутся навстречу по одним и тем же часам, которые
        // останавливаются на паузе. При сокращении движения метки неподвижны.
        const phase=still?.37:(t/(2.8+theta*1.05)+.21)%1;
        const pos=(side===1?phase:1-phase)*n;
        const j=Math.min(n-1,Math.floor(pos)),a=points[j],b=points[j+1];
        if(!a.front||!b.front)continue;
        const x=a.xLane+(b.xLane-a.xLane)*(pos-j),y=a.yLane+(b.yLane-a.yLane)*(pos-j);
        const tone=side===1?source.color:dest.color;
        const head=side===1?j:j+1;
        let tail=head;
        for(let i=0;i<Math.max(2,n*.1)&&points[tail-side]?.front;i++)tail-=side;
        if(tail!==head){
          const end=points[tail],trail=ctx.createLinearGradient(end.xLane,end.yLane,x,y);
          trail.addColorStop(0,tone+'00');trail.addColorStop(1,'#ffffff');
          ctx.beginPath();ctx.moveTo(end.xLane,end.yLane);
          for(let k=tail+side;k!==head+side;k+=side)ctx.lineTo(points[k].xLane,points[k].yLane);
          ctx.lineTo(x,y);ctx.lineWidth=2.1*size;ctx.strokeStyle=trail;ctx.stroke();
        }
        halo(x,y,9*size,tone,.94);
        ctx.globalAlpha=1;dot(x,y,2.1*size,'#ffffff');
      }
      ctx.restore();
    }
    const used=new Set();
    for(let j=1;j<=sites.length;j++){
      const id=(player+j)%sites.length,site=sites[id],owner=owners[id]??id,bot=bots[id];
      const count=counts[id],color=sites[owner].color;
      const watching=inspection?.owner===owner;
      site.pin.classList.toggle('viewMember',watching);
      site.pin.classList.toggle('viewPoint',inspection?.id===grid.home(bot));
      if(site.owner!==owner){site.owner=owner;site.pin.style.setProperty('--tone',color)}
      const dormant=world.phase==='race'&&(bots[owner].crisis>0||bots[owner].audit>0);
      if(site.cycle!==undefined&&site.cycle<bot.cycle)site.pulseAt=clock;
      site.cycle=bot.cycle;
      const status=world.phase==='final'&&bots[owner].members.length>1?'сеть · '+bots[owner].name:dormant?'обучение остановлено':world.phase==='race'&&window.Race.orbitOnly(bot)?'на орбите':'цикл '+bot.cycle;
      if(site.counter.textContent!==status)site.counter.textContent=status;
      const protectedSet=grid.protectedLinks(bot);
      for(let i=0;i<count;i++){
        const e=bot.links[i],line=route(e.via,e.id,clock);
        used.add(e.via+'_'+e.id);
        const share=world.phase!=='race'?1:window.Race.offline(bot)?0:protectedSet.has(e.id)?1:window.Race.online(bot);
        if(e.orbit&&world.phase==='race'&&window.Race.online(bot)<1)continue;
        trace(line,dormant||!share?'#77859a':share<1?'#e4b774':color,id*23+i,inspection?watching:owner===player||!world.wiring&&owner===world.watchId,false,dormant||!share,inspection&&!watching);
        if(watching&&inspection.affected?.includes(e.id)){
          const end=line.points.at(-1);
          if(end.front){
            ring(end.px,end.py,6.6*size,'#08101d',.87,1,3);
            ring(end.px,end.py,6.6*size,'#ffcb83',.98,1,1.3);
          }
        }
      }
      site.count=count;
    }
    for(const key of paths.keys())if(!used.has(key))paths.delete(key);
    window.OrbitalLayer.draw(ctx,view,distance,{width,height,focal},t,still,world);
    pact();
    if(world.project)window.FirstLayer?.draw(ctx,view,distance,{width,height,focal},t,still,world);
    if(world.outage)window.OutageLayer?.draw(ctx,view,distance,{width,height,focal},t,still,world);
    if(world.phase==='final')window.CoalitionLayer?.draw(ctx,view,distance,{width,height,focal},t,still,world);
    // У спутникового резерва во время санкций нет наземной дуги.
    // Отмечаем приём в городе, где снова начинается доступная сеть.
    signals.draw(clock,still,world,sites[player],paths,size,id=>{
      const [x,y,z]=at(id).xyz;
      const d=view[2]*x+view[5]*y+view[8]*z;
      if(d*distance<=1)return null;
      const k=focal/(distance-d);
      return {front:true,px:width/2+(view[0]*x+view[3]*y+view[6]*z)*k,py:height/2-(view[1]*x+view[4]*y+view[7]*z)*k};
    });
    if(hostile){
      const code=threat.from+'_'+threat.center+'_'+threat.via;
      if(alertId!==code){
        alertId=code;
        const obj=at(threat.center);
        alertPath=arc(at(threat.via)?.xyz||hostile.xyz,obj?.xyz||sites[player].xyz,.15);
      }
      trace(alertPath,warning,0,true,true);
      if(threat.center!=null){
        const end=alertPath.points.at(-1);
        if(end.front)ring(end.px,end.py,12,warning,.9,1,2);
      }
    }
    for(let id=0;id<sites.length;id++){
      const site=sites[id];if(site.pin.hidden)continue;
      const x=site.px,y=site.py,m=bots[id],mine=id===player,r=mine?13.5:9.5;
      const color=sites[owners[id]??id].color;
      const danger=hostile&&(mine||id===threat.from)||mine&&crisis;
      const tone=mine&&crisis?'#ff604c':danger?warning:color;
      if(world.watchId===id&&!inspection&&!world.wiring&&world.phase==='race'){
        // Такие же четыре уголка, как на кнопке наведения. Обратная сторона Земли уже отсечена.
        const d=15+(still?0:1.6*Math.sin(t*2.7));
        ctx.beginPath();
        for(const ox of [-1,1])for(const oy of [-1,1]){
          ctx.moveTo(x+ox*d,y+oy*(d-6));ctx.lineTo(x+ox*d,y+oy*d);ctx.lineTo(x+ox*(d-6),y+oy*d);
        }
        ctx.globalAlpha=.82;ctx.strokeStyle='#031222';ctx.lineWidth=3.5;ctx.stroke();
        ctx.globalAlpha=1;ctx.strokeStyle=tone;ctx.lineWidth=1.6;ctx.stroke();
      }
      if(world.phase==='race'){
        // Короткое кольцо отмечает завершение цикла, даже когда новый маршрут не открылся.
        const wave=still||site.pulseAt==null?1:(clock-site.pulseAt)/1.35;
        if(wave>=0&&wave<1&&!danger&&!m.audit)ring(x,y,r+(1-(1-wave)**2)*42*size,tone,(1-wave)*(mine?.92:.64),1,2*size);
        ring(x,y,r,'#021126',.72,1,2.9);
        ring(x,y,r,tone,.42,1,1);
        ring(x,y,r,tone,1,m.owned.S?m.sim:m.progress,1.75);
      }
      const leased=world.clusterOwner===id&&world.clusterFraction>0&&!inspection&&!world.wiring&&!danger;
      if(leased)leaseRing(x,y,r,color,world.clusterFraction,t,still);
      if(danger||mine&&!leased){
        const phase=still?.32:(t/(danger?1.32:2.8))%1;
        ring(x,y,r+3+phase*(danger?22:14),tone,(1-phase)*(danger?.98:.64),1,danger?2:1);
        if(danger)ring(x,y,r+3,tone,.95,1,1.4);
      }
    }
    if(inspection){
      const target=at(inspection.id),[x,y,z]=target.xyz;
      const depth=view[2]*x+view[5]*y+view[8]*z;
      const k=focal/(distance-depth);
      const sx=width/2+(view[0]*x+view[3]*y+view[6]*z)*k;
      const sy=height/2-(view[1]*x+view[4]*y+view[7]*z)*k;
      if(depth*distance>1&&sx>5&&sx<width-5&&sy>5&&sy<height-5){
        const c=sites[inspection.owner].color;
        const r=inspection.id<0?22:14;
        ring(sx,sy,r,'#021126',.72,1,3.8);
        ring(sx,sy,r,c,.95,1,1.5);
        if(!still)ring(sx,sy,r+14*(t%1),c,.7*(1-t%1),1,1.2);
        const caption=target.city;
        ctx.font='600 13px "Segoe UI",sans-serif';
        const w=ctx.measureText(caption).width+22,px=Math.max(6,Math.min(width-w-6,sx-w/2));
        const above=sy-r-39,below=sy+r+13;
        const overlap=sites.some(p=>!p.pin.hidden&&p.px>=px-10&&p.px<=px+w+10&&p.py>=above-12&&p.py<=above+38);
        const py=sy<158||overlap?below:above;
        if(width>w+16){
          ctx.globalAlpha=.95;ctx.fillStyle='#061322';ctx.strokeStyle=c;ctx.lineWidth=1;
          ctx.beginPath();ctx.roundRect(px,py,w,26,6);ctx.fill();ctx.stroke();
          ctx.fillStyle='#f3f8ff';ctx.fillText(caption,px+11,py+18);
        }
      }
    }
    lastTime=clock;
    ctx.globalAlpha=1;
  }

  // Используем ту же матрицу и перспективу, которыми WebGL рисует страны.
  function draw(view,distance,viewport,clock,still){
    const {width,height,focal}=viewport;
    if(!playing&&start.disabled){
      start.disabled=false;lobby.ready();
      window.QuickPlay.mount(g=>{select(g.player,false);begin(g)});
    }
    const labels=[];
    // Выбранная лаборатория сохраняет подпись, когда проекции сближаются у горизонта.
    for(let n=0;n<sites.length;n++){
      const i=(selected+n)%sites.length;
      const {pin,xyz:[x,y,z]}=sites[i];
      const depth=view[2]*x+view[5]*y+view[8]*z;
      const scale=focal/(distance-depth);
      const px=width/2+(view[0]*x+view[3]*y+view[6]*z)*scale;
      const py=height/2-(view[1]*x+view[4]*y+view[7]*z)*scale;
      const behind=depth*distance<=1||px<0||py<0||px>width||py>height;
      if(pin.hidden!==behind)pin.hidden=behind;
      if(behind)continue;
      pin.style.transform='translate3d('+px.toFixed(2)+'px,'+py.toFixed(2)+'px,0)';
      if(playing){sites[i].px=px;sites[i].py=py;continue}
      const cy=py+(sites[i].below?52:-52);
      const compact=width<530||px<80||px>width-80||cy<24||cy>height-24||
        labels.some(pos=>Math.abs(pos.x-px)<158&&Math.abs(pos.y-cy)<40);
      pin.classList.toggle('compact',compact);
      if(!compact)labels.push({x:px,y:cy});
    }
    if(playing){
      const world=window.EarthMenus.world();
      drawNetwork(view,distance,viewport,clock,still,world);
      positionCities(view,distance,viewport,world);
    }else preview.draw(view,distance,viewport,performance.now()/1000,still);
  }

  // Значки используют ту же проекцию, что и WebGL. Карта получает жесты по пустому месту.
  let drag=null,suppressed=null;
  const line=document.createElementNS('http://www.w3.org/2000/svg','svg');
  line.id='wirePreview';line.innerHTML='<path/><circle r="5"/>';line.style.display='none';layer.append(line);
  const point=id=>id<0?sites[-1-id]:cities[id];
  const wireView=window.WireView?.create(layer,point);
  function ignoreClick(b){
    if(suppressed?.pin===b&&performance.now()<suppressed.until){suppressed=null;return true}
    return false;
  }
  function positionCities(view,distance,{width,height,focal},world){
    if(!world)return;
    const show=world.wiring;
    if(!show&&unmark)unmark();
    layer.classList.toggle('showYield',show&&distance<=2.75&&width>=540);
    const mine=world.bots[world.player],reach=grid.reach(mine);
    for(const c of cities){
      const pin=c.pin;
      if(!show){if(!pin.hidden)pin.hidden=true;continue}
      const [x,y,z]=c.xyz,depth=view[2]*x+view[5]*y+view[8]*z;
      const k=focal/(distance-depth);
      c.px=width/2+(view[0]*x+view[3]*y+view[6]*z)*k;
      c.py=height/2-(view[1]*x+view[4]*y+view[7]*z)*k;
      const hide=depth*distance<=1||c.px<2||c.px>width-2||c.py<2||c.py>height-2;
      if(pin.hidden!==hide)pin.hidden=hide;
      if(hide)continue;
      pin.style.transform='translate3d('+c.px.toFixed(2)+'px,'+c.py.toFixed(2)+'px,0)';
      if(pin.classList.contains('newContract')||pin.classList.contains('locatedCity')){
        const above=p=>!p.pin.hidden&&Math.abs(p.px-c.px)<88&&c.py-p.py>0&&c.py-p.py<75;
        pin.classList.toggle('labelBelow',c.py<170||c.py<height-200&&(sites.some(above)||cities.some(p=>p.pin.classList.contains('mine')&&above(p))));
      }
      const b=grid.owner(world,c.id),state=[b?.id,world.revision,world.source,reach,world.threat?.center,c.px<114,c.px>width-114].join('/');
      if(pin.dataset.state===state)continue;
      pin.dataset.state=state;
      pin.style.setProperty('--tone',b?sites[b.id].color:'#a9c5de');
      pin.classList.toggle('owned',!!b);
      pin.classList.toggle('source',world.source===c.id);
      pin.classList.toggle('mine',b===mine);
      pin.classList.toggle('hostile',world.threat?.center===c.id);
      pin.classList.toggle('nearLeft',c.px<114);
      pin.classList.toggle('nearRight',c.px>width-114);
      const reserve=world.outage?.links.some(e=>e.id===c.id);
      pin.classList.toggle('reserved',!!reserve);
      const km=!b&&!reserve&&grid.owns(mine,world.source)?grid.distance(world.source,c.id):null;
      const near=km!==null&&km<=reach;
      pin.classList.toggle('inReach',near);
      const fee=km===null?'':near?' · 0 очк.':km<=reach*2?' · 1 очк.':' · 2 очк.';
      const info=(b?b.name:reserve?'Нет связи':'Свободен')+' · +'+c.units+' ед.'+fee;
      pin.querySelector('small').textContent=info;
      pin.setAttribute('aria-label',c.city+' · '+info);
    }
    if(drag?.moved){
      // Пока игрок держит линию, камера может менять масштаб и ракурс.
      if(!show||drag.pin.hidden||world.source!==drag.from||!grid.owns(mine,drag.from)||byId('options').open)endDrag();
      else if(performance.now()-drag.drawn>200||point(drag.from).px!==drag.ax||point(drag.from).py!==drag.ay||
              drag.to&&(drag.to.px!==drag.bx||drag.to.py!==drag.by||drag.to.pin.hidden))drawDrag(drag);
    }
  }
  function updateDrag(e){
    if(!drag||e.pointerId!==drag.id)return;
    const d=drag;
    if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;
    if(!d.moved){
      d.moved=true;
      window.EarthMenus.setSource(d.from);
    }
    d.clientX=e.clientX;d.clientY=e.clientY;d.touch=e.pointerType==='touch';
    drawDrag(d);
  }
  function drawDrag(d){
    d.drawn=performance.now();
    const rect=layer.getBoundingClientRect(),x=d.clientX-rect.left,y=d.clientY-rect.top;
    let best=null,dist=d.touch?34:22;
    for(const c of cities){
      if(c.id===d.from||c.pin.hidden)continue;
      const delta=Math.hypot(x-c.px,y-c.py);
      if(delta<dist){best=c;dist=delta}
    }
    if(best!==d.to){
      d.to?.pin.classList.remove('target');
      d.to=best;
      best?.pin.classList.add('target');
      window.EarthMenus.previewCity(best?.id,d.touch?'touch':'mouse');
      d.quoteAt=0;
    }
    const {px:ax,py:ay}=point(d.from);
    const bx=best?.px??x,by=best?.py??y;
    d.ax=ax;d.ay=ay;d.bx=bx;d.by=by;
    line.style.display='block';
    line.firstChild.setAttribute('d','M'+ax+' '+ay+' Q'+(ax+bx)/2+' '+((ay+by)/2-Math.min(60,Math.abs(bx-ax)*.22))+' '+bx+' '+by);
    line.lastChild.setAttribute('cx',bx);line.lastChild.setAttribute('cy',by);
    if(!wireView)return;
    if(!best){wireView.hide();return}
    if(!d.quoteAt||d.drawn-d.quoteAt>=200){
      d.advice=window.EarthMenus.wireAdvice(d.from,best.id);
      d.quoteAt=d.drawn;
    }
    if(d.advice)wireView.show(d.from,best,d.advice,rect,x,y,d.touch);
    else wireView.hide();
  }
  function endDrag(e){
    const d=drag;
    if(!d||e&&e.pointerId!==d.id)return;
    if(e?.type==='pointerup'&&d.moved)updateDrag(e);
    drag=null;line.style.display='none';
    wireView?.hide();
    d.to?.pin.classList.remove('target');
    if(d.pin.hasPointerCapture(d.id))d.pin.releasePointerCapture(d.id);
    if(!d.moved)return;
    suppressed={pin:d.pin,until:performance.now()+360};
    window.EarthMenus.previewCity();
    if(e?.type==='pointerup'&&d.to&&window.EarthMenus.world()?.source===d.from)window.EarthMenus.pickCity(d.to.id,true);
  }
  function bind(pin,id){
    pin.onpointerdown=e=>{
      if(!playing||drag||e.button!==0||!e.isPrimary)return;
      const w=window.EarthMenus.world();
      if(w.phase!=='race'||!grid.owns(w.bots[w.player],id))return;
      suppressed=null;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:id,pin,moved:false};
      pin.setPointerCapture(e.pointerId);
    };
    pin.onpointermove=updateDrag;
    pin.onpointerup=pin.onpointercancel=pin.onlostpointercapture=endDrag;
  }
  window.addEventListener('blur',()=>endDrag());
  sites.forEach((s,i)=>bind(s.pin,-1-i));
  for(const c of cities){
    const b=c.pin=document.createElement('button');
    b.type='button';b.className='dcPin';b.hidden=true;b.dataset.city=c.id;b.dataset.units=c.units;
    b.innerHTML='<i></i><span>'+c.city+'<small></small></span>';
    b.onclick=()=>{if(!ignoreClick(b))window.EarthMenus.pickCity(c.id)};
    b.onpointerenter=()=>{if(!drag)window.EarthMenus.previewCity(c.id)};
    b.onpointerleave=()=>{if(!drag)window.EarthMenus.previewCity()};
    bind(b,c.id);layer.append(b);
  }
  // Отмечаем обе стороны обмена и при ручной паузе. Поворот нужен
  // только при выборе нового центра на обратной стороне из списка.
  let clearExchange;
  function showExchange(id,old){
    clearExchange?.();
    const target=cities[id].pin,former=cities[old]?.pin;
    if(former&&target.hidden)window.EarthView.focusSite(grid.at(id),2.18);
    target.classList.add('newContract');former?.classList.add('oldContract');
    const timer=setTimeout(()=>clearExchange(),3200);
    clearExchange=()=>{
      clearTimeout(timer);
      target.classList.remove('newContract','labelBelow');former?.classList.remove('oldContract');
      clearExchange=null;
    };
  }
  let unmark;
  function locate(id){
    unmark?.();
    const pin=cities[id].pin;
    pin.classList.add('locatedCity');
    const timer=setTimeout(()=>unmark(),4600);
    unmark=()=>{
      clearTimeout(timer);pin.classList.remove('locatedCity','labelBelow');unmark=null;
    };
  }
  window.StartSites=Object.freeze({draw,relayCount,showExchange,transmit,locate});
})();

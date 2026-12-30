'use strict';
(function(){
 // У центров игровые параметры. Отрицательные номера зарезервированы под лаборатории.
 const homes=[['Сан-Франциско',37.775,-122.419],['Бостон',42.36,-71.059],['Остин',30.267,-97.743],['Ханчжоу',30.274,120.155]];
 const catalog=[
  ['Сиэтл',47.61,-122.33,1],['Лос-Анджелес',34.05,-118.24,2],['Денвер',39.74,-104.99,0],
  ['Чикаго',41.88,-87.63,2],['Монреаль',45.5,-73.56,0],['Атланта',33.75,-84.39,1],
  ['Мехико',19.43,-99.13,1],['Майами',25.76,-80.19,0],['Виннипег',49.9,-97.14,1],
  ['Анкоридж',61.22,-149.9,0],['Гонолулу',21.31,-157.86,1],['Богота',4.71,-74.07,0],
  ['Сан-Паулу',-23.55,-46.63,2],['Сантьяго',-33.45,-70.67,1],['Рейкьявик',64.14,-21.94,1],
  ['Лондон',51.51,-.13,2],['Мадрид',40.42,-3.7,1],['Франкфурт',50.11,8.68,2],
  ['Стокгольм',59.33,18.07,0],['Москва',55.75,37.62,1],['Стамбул',41.01,28.98,0],
  ['Лагос',6.52,3.38,1],['Кейптаун',-33.92,18.42,0],['Найроби',-1.29,36.82,1],
  ['Дубай',25.2,55.27,2],['Новосибирск',55.03,82.92,0],['Дели',28.61,77.21,1],
  ['Мумбаи',19.08,72.88,2],['Пекин',39.91,116.4,1],['Сеул',37.57,126.98,2],
  ['Токио',35.68,139.69,1],['Гонконг',22.32,114.17,0],['Манила',14.6,120.98,1],
  ['Сингапур',1.35,103.82,2],['Перт',-31.95,115.86,0],['Сидней',-33.87,151.21,2],
  ['Окленд',-36.85,174.76,1],['Бангкок',13.75,100.5,0],['Алматы',43.24,76.94,0],
  ['Лима',-12.05,-77.04,1],['Каир',30.04,31.24,0],['Буэнос-Айрес',-34.6,-58.38,0]
 ];
 const rad=Math.PI/180;
 function node([city,lat,lon,tier=0],id){
  const y=lat*rad,x=lon*rad;
  return {city,lat,lon,id,units:[6,9,12][tier],risk:[2,4,7][tier],speed:tier+2,
   xyz:[Math.sin(x)*Math.cos(y),Math.sin(y),Math.cos(x)*Math.cos(y)]};
 }
 const cities=catalog.map(node),labs=homes.map((h,i)=>node(h,-i-1));
 const home=m=>-m.id-1;
 const at=i=>i<0?labs[-1-i]:cities[i];
 const owns=(m,i)=>i===home(m)||m.links.some(e=>e.id===i);
 const owner=(g,i)=>g.bots.find(b=>owns(b,i));
 function partners(g,a,b){
  const p=g?.pact;
  if(!p||g.phase!=='race'||g.end||g.scenario||!Number.isFinite(p.until)||!(p.until>g.t))return false;
  if(a===b||!Number.isInteger(a)||!Number.isInteger(b))return false;
  return ((a===g.player&&b===p.id)||(b===g.player&&a===p.id))&&
   !!g.bots?.[a]?.active&&!!g.bots?.[b]?.active;
 }
 const lineSkills=Object.freeze(['30','31','32','33','34','acoustic','thermal']);
 const capacity=m=>2+Math.min(6,Math.floor((m.cycle-1)/16))+lineSkills.filter(k=>m.owned[k]).length+(m.firstGrant==='relay'?1:0);
 const reach=m=>4200+(m.owned['31']?1500:0)+(m.owned['34']?2800:0);
 const total=(edges,k)=>edges.reduce((a,e)=>a+cities[e.id][k],0);
 
 // Резерв на входе в центр защищает его поддерево от потери вышестоящего
 // узла. Сам договор на этот центр по-прежнему можно проиграть.
 function protectedLinks(m){
  const keep=new Set(m.links.filter(e=>e.orbit).map(e=>e.id));
  if(!keep.size)return keep;
  for(let n=0;n<m.links.length;n++){
   const prev=keep.size;
   for(const e of m.links)if(keep.has(e.via))keep.add(e.id);
   if(keep.size===prev)break;
  }
  return keep;
 }
 function vulnerable(m,id){
  const loss=new Set([id]);
  for(let n=0;n<m.links.length;n++){
   const prev=loss.size;
   for(const e of m.links)if(!e.orbit&&loss.has(e.via))loss.add(e.id);
   if(loss.size===prev)break;
  }
  return m.links.filter(e=>loss.has(e.id));
 }
 const orbitPrice=m=>m.owned['34']?4:8;
 function subscribe(g,id){
  const m=g.bots[g.player],e=m.links.find(e=>e.id===id),price=orbitPrice(m);
  if(g.phase!=='race'||m.audit||m.crisis||!e||e.orbit||m.points<price)return false;
  e.orbit=true;m.points-=price;refresh(m);g.network.revision++;return true;
 }
 function restore(g,mode){
  const m=g.bots[g.player],out=g.outage;
  if(g.phase!=='race'||!out||!['land','orbit','drop'].includes(mode))return false;
  if(mode==='drop'){g.outage=null;g.network.revision++;return true}
  const price=mode==='land'?2:orbitPrice(m);
  if(m.audit||m.crisis||m.points<price||m.links.length+out.links.length>capacity(m))return false;
  if(out.links.some(e=>owner(g,e.id)))return false;
  m.points-=price;
  for(const e of out.links){
   if(e.via===out.center){e.via=home(m);e.orbit=mode==='orbit'}
   m.links.push(e);
   g.network.locks[e.id]=g.t+90;
  }
  g.outage=null;g.network.revision++;refresh(m);
  return true;
 }
 function refresh(m){
  const keep=protectedLinks(m),edges=m.links.filter(e=>keep.has(e.id));
  m.orbPower=total(edges,'units');m.orbSpeed=Math.min(15,total(edges,'speed'));
  m.netPower=total(m.links,'units');
  m.netSpeed=Math.min(15,total(m.links,'speed'));
 }
 function init(g){
  if(g.network)return;
  g.network={next:g.t+8,index:0,locks:{},revision:0};
  for(const m of g.bots){m.links=[];refresh(m)}
 }
 function distance(from,to){
  const [a,b,c]=at(from).xyz,[p,q,r]=at(to).xyz;
  return Math.round(6371*Math.acos(Math.max(-1,Math.min(1,a*p+b*q+c*r))));
 }
 function branch(m,id){
  const set=new Set([id]);
  for(let n=0;n<m.links.length;n++){
   const prev=set.size;
   for(const e of m.links)if(set.has(e.via))set.add(e.id);
   if(set.size===prev)break;
  }
  return m.links.filter(e=>set.has(e.id));
 }
 const sources=m=>[home(m),...m.links.map(e=>e.id)];
 function closest(m,id){
  return sources(m).reduce((a,b)=>distance(a,id)<=distance(b,id)?a:b);
 }
 // Обмен касается только конца линии. Даже дочерний центр со своим
 // резервом должен сохранить действующий источник при мирной замене.
 function exchangeable(g,m){
  if(m.id!==g.player||g.phase!=='race'||!m.active||m.audit||m.crisis||m.links.length!==capacity(m))return [];
  const parents=new Set(m.links.map(e=>e.via));
  const disputed=g.threat?.stage==='warning'?g.threat.center:null;
  return m.links.filter(e=>!parents.has(e.id)&&e.id!==disputed);
 }
 function quote(g,m,via,id,replace){
  if(!cities[id]||!owns(m,via)||via===id)return {error:'Выбери другую точку сети.'};
  const city=cities[id],other=owner(g,id),km=distance(via,id),owned=other===m;
  const cut=other?(owned?branch(other,id):vulnerable(other,id)):[];
  // Смена владельца включает существующий канал провайдера.
  const fee=other&&!owned?0:km<=reach(m)?0:km<=reach(m)*2?1:2;
  const risk=owned?0:city.risk+2*fee;
  const q={city,other,km,fee,risk,owned,cut,via,id,units:total(cut,'units')};
  if(replace!=null)q.replace=replace;
  if(g.phase!=='race'||!m.active)q.error='Контракты закрыты.';
  else if(other&&partners(g,m.id,other.id))q.error='До окончания пакта нельзя оспаривать центры партнёра.';
  else if(g.outage?.links.some(e=>e.id===id))q.error='Этот центр ждёт решения по восстановлению сети.';
  else if(m.audit||m.crisis)q.error='Дождись запуска ядра.';
  else if(owned&&cut.some(e=>e.id===via))q.error='Линия замкнётся в кольцо.';
  else if(owned&&m.links.find(e=>e.id===id).via===via)q.error='Этот маршрут уже подключён.';
  else if(!owned&&other&&g.network.locks[id]>g.t)q.error='Контракт защищён ещё '+Math.ceil((g.network.locks[id]-g.t)/g.factor)+' с.';
  else if(other&&g.threat?.stage==='warning'&&g.threat.center===id)q.error='Идёт спор за этот центр. Ответь в верхней строке.';
  else if(replace!=null&&(owned||replace===via||!exchangeable(g,m).some(e=>e.id===replace)))q.error='Этот центр нельзя заменить. Выбери другой конец линии.';
  else if(!owned&&replace==null&&m.links.length>=capacity(m)){
   q.full=true;q.error='Нет свободных линий. Освободи центр или расширь сеть.';
  }
  else if(m.points<fee)q.error='Для дальней линии нужно '+fee+' очк. Выбери ближний центр.';
  return q;
 }
 function drop(m,id){
  const removed=branch(m,id);
  m.links=m.links.filter(e=>!removed.includes(e));refresh(m);return removed;
 }
 function attach(g,m,via,id){
  m.links.push({id,via});refresh(m);g.network.revision++;
 }
 function takeover(g,winner,loser,via,id){
  if(partners(g,winner.id,loser.id)||!owns(loser,id)||!owns(winner,via)||winner.links.length>=capacity(winner))return false;
  const lost=vulnerable(loser,id);
  const old=new Set(lost.map(e=>e.id));
  loser.links=loser.links.filter(e=>!old.has(e.id));
  for(const e of loser.links)if(old.has(e.via))e.via=home(loser);
  if(loser.id===g.player&&lost.length>1){
   const duration=Math.max(45,180/g.factor);
   g.outage={center:id,links:lost.filter(e=>e.id!==id),left:duration,duration};
  }
  refresh(loser);attach(g,winner,via,id);
  g.network.locks[id]=g.t+90;return lost;
 }
 function release(g,m,id){
  if(g.phase!=='race'||!cities[id]||!owns(m,id)||m.audit||m.crisis)return false;
  const branchIds=branch(m,id);
  if(g.threat?.stage==='warning'&&branchIds.some(e=>e.id===g.threat.center))return false;
  g.network.revision++;return drop(m,id);
 }
 function connect(g,m,via,id,outcome,replace){
  const q=quote(g,m,via,id,replace);
  if(q.error||outcome==='lose'&&(!q.other||q.owned))return false;
  // Пока новый договор не заключён, старая сеть остаётся нетронутой.
  const buyer=replace==null?m:{...m,links:m.links.filter(e=>e.id!==replace)};
  if(q.owned){
   m.links.find(e=>e.id===id).via=via;refresh(m);g.network.revision++;
  }else if(!q.other)attach(g,buyer,via,id);
  else if(outcome==='win'){
   if(!takeover(g,buyer,q.other,via,id))return false;
  }else if(outcome==='lose'){
   const loss=Math.min(m.charge,m.owned['50']?4:8);
   m.charge-=loss;g.network.locks[id]=g.t+90;
   return {loss,failed:true};
  }else return false;
  if(buyer!==m){m.links=buyer.links;refresh(m)}
  m.points-=q.fee;
  return q;
 }
 // Один соперник за ход. Сначала развивает свою сеть, затем борется за спорные площадки.
 function ai(g,log,alarm){
  const n=g.network;
  if(g.t<n.next)return;
  const rivals=g.bots.filter(b=>b.id!==g.player);
  const m=rivals[n.index++%rivals.length];
  n.next=g.t+(n.index<3?7:65);
  if(m.crisis||m.audit||!m.active||m.links.length>=capacity(m))return;
  const reserved=g.threat?.stage==='warning'&&g.threat.kind==='center'?g.threat:null;
  if(reserved?.from===m.id)return;
  let best=null;
  for(const c of cities){
   const other=owner(g,c.id);
   if(other&&(other===m||other.id===g.player||n.index<=6||other.id===reserved?.from))continue;
   const via=closest(m,c.id),q=quote(g,m,via,c.id);
   if(q.error||q.fee)continue;
   const score=q.km+(other?1950:0)-c.units*48+((c.id*997+m.id*431)%330);
   if(!best||score<best.score)best={q,score};
  }
  if(!best)return;
  const {q}=best;
  const event=connect(g,m,q.via,q.id,'win');
  if(!event)return;
  alarm(g,m,q.risk,'Центр · '+q.city.city);
  log(g,m,(q.other?'Выигран контракт у '+q.other.name:'Подключён центр')+' · '+q.city.city+' · +'+q.city.units+' ед.');
 }
 function rivalBid(g){
  if(g.outage)return null;
  const player=g.bots[g.player];
  let best=null;
  for(const e of player.links){
   if(g.network.locks[e.id]>g.t)continue;
   for(const m of g.bots){
    if(m===player||partners(g,player.id,m.id)||!m.active||m.crisis||m.audit||m.links.length>=capacity(m))continue;
    const via=closest(m,e.id),km=distance(via,e.id);
    const score=km-120*cities[e.id].units-920*(vulnerable(player,e.id).length-1)+(g.lastFrom===m.id?1900:0);
    if(!best||score<best.score)best={from:m.id,center:e.id,via,score};
   }
  }
  return best;
 }
 const api={refresh,partners,subscribe,restore,vulnerable,protectedLinks,orbitPrice,cities,labs,home,at,owns,owner,capacity,lineSkills,reach,total,distance,branch,sources,closest,quote,exchangeable,init,ai,rivalBid,connect,release,takeover};
 if(typeof module!=='undefined')module.exports=api;else window.GameGrid=Object.freeze(api);
})();

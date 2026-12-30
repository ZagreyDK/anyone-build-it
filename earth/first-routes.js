'use strict';
(()=>{
 const G=typeof module!=='undefined'&&module.exports?require('./network.js'):window.GameGrid;
 const kinds=['science','power','relay'];

 // Пока соперники разбирают первые свободные центры, избегаем их ближайших
 // целей. Копируем только сеть. В самой гонке ни время, ни заявки не меняются.
 function earlyBids(g){
  const taken=new Set();
  if(!(g.network.index>=0&&g.network.index<6))return taken;
  const sim={player:g.player,phase:g.phase,t:g.t,factor:g.factor,
   bots:g.bots.map(b=>({...b,links:b.links.map(e=>({...e})),owned:{...b.owned}})),
   network:{...g.network,locks:{...g.network.locks}},threat:g.threat,outage:g.outage,pact:g.pact};
  const noop=()=>{};
  for(let turn=sim.network.index;turn<6;turn++){
   sim.t=sim.network.next;
   G.ai(sim,noop,noop);
  }
  for(const bot of sim.bots)if(bot.id!==g.player)for(const e of bot.links)taken.add(e.id);
  return taken;
 }
 function list(g){
  const m=g?.bots?.[g.player];
  if(!m?.active||!g.network||g.scenario||g.end||g.phase!=='race'||m.level!==0||
     m.audit||m.crisis||!Array.isArray(m.links)||m.links.length>1)return [];
  const home=G.home(m),prior=m.links[0];
  if(prior&&(prior.via!==home||!G.cities[prior.id]))return [];
  const free=G.cities.filter(c=>!G.owner(g,c.id));
  const bids=earlyBids(g),offers=[];
  const valid=q=>!q.error&&!q.other&&q.fee===0;
  for(const A of prior?[G.at(prior.id)]:free){
   const a=A.id;
   if(!prior&&!valid(G.quote(g,m,home,a)))continue;
   // Первая линия уже есть или появится до второй. Её длина и параметры
   // входят в полный маршрут даже для ранее оплаченного дальнего центра.
   const after=prior?m:{...m,links:[{via:home,id:a}]};
   const first=G.distance(home,a);
   for(const B of free){
    const b=B.id;
    if(b===a)continue;
    for(const via of [a,home]){
     const q=G.quote(g,after,via,b);
     if(!valid(q))continue;
     offers.push({a,b,via,km:first+q.km,units:A.units+B.units,risk:A.risk+B.risk,speed:A.speed+B.speed});
    }
   }
  }
  // При равном качестве меняем географию от партии к партии. Прогноз
  // постоянен, поэтому повторное открытие выбора не перемешивает города.
  const variant=Math.round((g.forecast||0)*1000);
  const chosen=[];
  function pick(kind){
   let best=null,high=-Infinity;
   for(const r of offers){
    const {a,b,via,km,risk,units}=r;
    if(chosen.some(x=>x.a===a&&x.b===b||x.a===b&&x.b===a))continue;
    const chain=via===a;
    let score;
    if(kind==='science')score=-risk*4-km/3000+(chain?0:4);
    if(kind==='relay')score=units*3+(chain?5:0)-km/4000;
    if(kind==='power'){
     const distance=G.distance(home,b);
     score=(chain?18:0)+(distance>G.reach(m)?5:0)+distance/600+km/2000;
    }
    if(bids.has(a)||bids.has(b))score-=100;
    if(!prior&&chosen.some(x=>x.a===a||x.b===a))score-=4;
    if(chosen.some(x=>x.a===b||x.b===b))score-=3;
    score+=2*Math.sin((a+1)*731+(b+1)*173+(via+5)*variant);
    if(score>high){high=score;best=r}
   }
   if(best)chosen.push({kind,...best});
  }
  pick('science');pick('relay');pick('power');
  return chosen.sort((a,b)=>kinds.indexOf(a.kind)-kinds.indexOf(b.kind));
 }
 const api=Object.freeze({list});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.FirstRoutes=api;
})();

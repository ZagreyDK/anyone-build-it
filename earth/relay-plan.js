'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const Grid=node?require('./network.js'):window.GameGrid;
 const Race=node?require('./race.js'):window.Race;
 // Оба контракта свободны, меняется только сеть игрока. События прогноза
 // не должны попасть в историю партии и на график гонки.
 function trial(g){
  const m=g.bots[g.player],bots=g.bots.slice();
  bots[g.player]={...m,links:m.links.map(e=>({...e}))};
  return {...g,bots,log:[],trend:null,network:{...g.network,locks:{...g.network.locks}}};
 }
 function connect(g,source,target){
  const m=g.bots[g.player],q=Grid.quote(g,m,source,target);
  if(q.error||q.other||q.fee!==0||!Race.confirmLink(g,q))return null;
  return {km:q.km,risk:q.risk,power:Race.connectedPower(m),worry:m.worry,
   rate:Race.rate(m),orbit:Race.orbitOnly(m),crisis:!!m.crisis};
 }
 const compare=(a,b)=>b.power2-a.power2||a.worry2-b.worry2||
  (a.km1+a.km2)-(b.km1+b.km2)||a.via-b.via;

 function routes(g,source,only){
  const result=new Map();
  if(g?.phase!=='race'||g.end||!Number.isInteger(source))return result;
  const disputed=g.threat?.stage==='warning'?g.threat.center:null;
  if(disputed===source)return result;
  const m=g.bots[g.player];
  if(!m?.active||m.audit||m.crisis||!Grid.owns(m,source)||Grid.capacity(m)-m.links.length<2)return result;
  const near=[],far=[],reach=Grid.reach(m);
  for(const {id} of Grid.cities){
   if(disputed===id||Grid.owner(g,id)||g.outage?.links.some(e=>e.id===id))continue;
   if(Grid.distance(source,id)<=reach)near.push(id);
   else if(only===undefined||id===only){
    // У прямой линии цена известна и тогда, когда не хватает очков.
    const {fee}=Grid.quote(g,m,source,id);
    if(fee>0)far.push({target:id,fee});
   }
  }
  for(const via of near){
   const ends=far.filter(({target})=>Grid.distance(via,target)<=reach);
   if(!ends.length)continue;
   // Все пути через один узел имеют одинаковое состояние после первого шага.
   const half=trial(g),a=connect(half,source,via);
   if(!a||a.crisis)continue;
   for(const {target,fee} of ends){
    const b=connect(trial(half),via,target);
    if(!b)continue;
    if(!result.has(target))result.set(target,[]);
    result.get(target).push({source,via,target,km1:a.km,km2:b.km,risk1:a.risk,risk2:b.risk,
     power1:a.power,power2:b.power,worry1:a.worry,worry2:b.worry,rate1:a.rate,rate2:b.rate,
     orbit1:a.orbit,orbit2:b.orbit,crisis2:b.crisis,fee});
   }
  }
  for(const options of result.values())options.sort(compare);
  return result;
 }
 function list(g,source,target){
  return Number.isInteger(target)&&Grid.cities[target]?routes(g,source,target).get(target)||[]:[];
 }
 const api=Object.freeze({list,targets:(g,source)=>routes(g,source)});
 if(node)module.exports=api;
 else window.RelayPlan=api;
})();

'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const R=node?require('./race.js'):window.Race;
 const costs=[0,4,8];
 const outcomes=['none','first-win','first-loss','second-win','second-loss'];

 // Держим только состояние, нужное для двух расчётов. Прогноз не читает
 // случайные числа партии и не запускает розыгрыш дуэли.
 function afterWin(g,target,firstCost,prep){
  if(g?.phase!=='final'||g.end||!Number.isInteger(target)||!Array.isArray(g.bots)||
     !g.bots[g.player]?.active||!g.bots[target]?.active||target===g.player||
     !costs.includes(firstCost)||!outcomes.includes(prep))return null;
  const sim={phase:'final',player:g.player,duelPrep:g.duelPrep,t:0,log:[],events:0,
   bots:g.bots.map(b=>({...b,members:[...b.members]}))};
  if(sim.duelPrep)prep='none';
  if(prep.startsWith('first-'))R.duelBoost(sim,target,prep==='first-win');
  const plan=R.duelPlan(sim,target,firstCost);
  if(!plan?.affordable||!plan.others.length||plan.others.length>2)return null;

  // Дальше считаем только ветку победы. При поглощении мощность цели
  // передаётся по правилам duelPlan, а встречный союз получает её полностью.
  const {others,remaining,profit,chance:first}=plan;
  const me=sim.bots[g.player],foe=sim.bots[target];
  me.points=remaining;me.extra+=profit;me.members.push(...foe.members);
  foe.active=false;
  const [next,ally]=others.map(id=>sim.bots[id]);
  if(ally){
   next.extra+=R.own(ally)+ally.extra;
   next.members.push(...ally.members);
   ally.active=false;
  }
  return {sim,first,others,remaining,profit,prep};
 }
 function read(g,target,firstCost=0,prep='none'){
  const win=afterWin(g,target,firstCost,prep);
  if(!win)return null;
  const {sim,first,others,remaining,profit}=win;
  prep=win.prep;
  if(prep.startsWith('second-'))R.duelBoost(sim,others[0],prep==='second-win');
  const options=[];
  let best=null;
  for(const cost of costs){
   const second=R.duelPlan(sim,others[0],cost);
   if(!second?.affordable)continue;
   const chance=second.chance;
   const option={cost,chance,total:first*chance/100};
   options.push(option);
   if(!best||option.total>best.total)best=option;
  }
  return best?{id:target,cost:firstCost,first,others,remaining,profit,options,best,prep}:null;
 }
 function treaty(g,target,firstCost=0){
  if(g?.scenario)return null;
  const win=afterWin(g,target,firstCost,'none');
  if(!win)return null;
  const A=node?require('./accord.js'):window.Accord;
  const {sim,first,others,remaining}=win;
  const partner=others[0];
  if(g.accord?.talks)sim.accord={talks:structuredClone(g.accord.talks),signed:[]};
  const deal=A.offer(sim,partner);
  if(!deal?.last)return null;
  // Каждая строка — стоимость подписания после очередной успешной проверки.
  // Все испытания равноценны. Их исход игрок определит сам в переговорах.
  const paths=[];
  let q=deal;
  for(;;){
   if(q.count)paths.push({tests:q.count,cost:q.cost,affordable:q.allowed});
   if(q.secured)break;
   const index=q.tests.find(i=>!q.passed.includes(i));
   if(!A.attempt(sim,partner,index,true))return null;
   q=A.offer(sim,partner);
  }
  return {id:target,first,remaining,others,deal,paths};
 }
 const order=(a,b)=>b.best.total-a.best.total||
  (a.cost+a.best.cost)-(b.cost+b.best.cost)||a.cost-b.cost||a.id-b.id;
 function compare(g,prep='none'){
  if(!Array.isArray(g?.bots))return [];
  const results=[];
  for(const foe of g.bots){
   if(!foe.active||foe.id===g.player)continue;
   const first=costs.map(cost=>read(g,foe.id,cost,prep)).filter(Boolean).sort(order)[0];
   if(first)results.push(first);
  }
  return results.sort(order);
 }
 const api=Object.freeze({read,compare,treaty});
 if(node)module.exports=api;
 else window.DuelForecast=api;
})();

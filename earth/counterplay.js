'use strict';
(function(){
 const node=typeof module!=='undefined';
 const R=node?require('./race.js'):window.Race;
 const N=node?require('./network.js'):window.GameGrid;
 const Plan=node?require('./study-path.js'):window.StudyPath;
 const ready=g=>g.phase==='race'&&!g.end&&g.threat?.stage==='warning';
 const player=g=>g.bots[g.player];
 const stamp=g=>JSON.stringify([g.player,g.t,g.events,g.threat,g.network.revision,player(g)]);
 // Пробный исход использует те же правила, что и истечение времени на ответ.
 // В копии остаются и последствия для соперника, и возможный обрыв сети.
 function forecast(g){
  if(!ready(g))return null;
  const future=structuredClone(g);
  return R.respond(future,'lose')?future:null;
 }
 function choices(g){
  const m=player(g),kind=g.threat.kind;
  if(kind==='center'){
   return m.links.filter(e=>e.via===g.threat.center&&!e.orbit).map(e=>'orbit:'+e.id);
  }
  if(kind==='case'){
   return [R.has(m,'42')?'43':'42','audit'];
  }
  if(kind==='capacity')return ['32'];
  if(kind==='version')return ['52','51'];
  return [];
 }
 function prepare(g,id){
  const m=player(g);
  if(id==='audit'){
   if(g.scenario?.id==='orbit'||!R.lowerAlarm(g,m,true))return null;
   return {name:'Независимая экспертиза',steps:[]};
  }
  if(id.startsWith('orbit:')){
   const city=Number(id.slice(6));
   if(!R.protectCenter(g,city))return null;
   return {name:'Резерв · '+N.at(city).city,steps:[],city};
  }
  const plan=Plan.preview(g,id);
  if(!plan||plan.count!==plan.steps.length||!Plan.commit(g,plan))return null;
  return {name:R.skills[id].name,steps:plan.steps};
 }
 function options(g){
  if(!ready(g))return [];
  const offers=[],key=stamp(g);
  for(const id of choices(g)){
   const after=structuredClone(g),details=prepare(after,id);
   if(!details)continue;
   const risk=forecast(after);
   if(!risk&&after.threat)continue;
   offers.push({...details,id,cost:player(g).points-player(after).points,after,risk,stamp:key});
  }
  return offers;
 }
 function apply(g,offer){
  if(!ready(g)||!offer||offer.stamp!==stamp(g)||!choices(g).includes(offer.id))return false;
  const copy=structuredClone(g),result=prepare(copy,offer.id);
  if(!result||player(g).points-player(copy).points!==offer.cost)return false;
  return !!prepare(g,offer.id);
 }
 const api=Object.freeze({forecast,options,apply});
 if(node)module.exports=api;else window.Counterplay=api;
})();

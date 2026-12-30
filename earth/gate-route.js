'use strict';
(function(){
 const R=typeof module==='undefined'?window.Race:require('./race.js');
 // Единственное обязательное исследование и группы альтернатив берём из
 // правил перехода. Для специальностей важна ещё и недостающая численность.
 function describe(m){
  const required=[],options=[];
  if(R.gates[m.level]){
   for(const group of R.missing(m)){
    if(group.length===1)required.push(group[0]);
    else options.push(...group);
   }
  }
  const need=options.length?Math.max(1,R.required(m)-R.specialties(m)):0;
  return {required,options,need};
 }
 function normalize(route,picks){
  if(!Array.isArray(picks)||!route.need)return [];
  const chosen=[];
  for(const key of picks){
   if(route.options.includes(key)&&!chosen.includes(key))chosen.push(key);
   if(chosen.length===route.need)break;
  }
  return chosen;
 }
 function selected(m){
  const saved=m.gateRoute;
  return saved?.level===m.level?normalize(describe(m),saved.picks):[];
 }
 function preview(m,picks=[]){
  const route=describe(m);
  picks=normalize(route,picks);
  const after=structuredClone(m),steps=[];
  // Race.buy на отдельном журнале учитывает скидки, изменение тревоги,
  // расход лимита и снятие приоритета точно так же, как при изучении.
  const simulation={phase:'race',player:m.id,t:0,log:[],events:0};
  let total=0,blocked='';
  plan:for(const goal of [...route.required,...picks]){
   for(const key of R.path(after,goal)){
    if(R.has(after,key))continue;
    if(!R.available(after,key)){
     blocked='«'+R.skills[key].name+'» не помещается в бюджет с учётом резерва на следующие переходы.';
     break plan;
    }
    const cost=R.cost(after,key);
    after.points=Math.max(after.points,cost);
    R.buy(simulation,after,key);
    steps.push({key,cost});total+=cost;
   }
  }
  // Считаем накопление до покупки. Текущий цикл ещё не оплачен,
  // а доход от будущих навыков и награды за переход не гарантированы.
  const short=Math.max(0,total-m.points);
  let cycles=0;
  for(let rest=short;rest>0&&cycles<2*short;cycles++)rest-=R.income(m,m.cycle+cycles);
  const complete=!!R.gates[m.level]&&!blocked&&!R.missing(after).length;
  return {picks,steps,total,short,after,blocked,complete,cycles};
 }
 function target(m){
  const picks=selected(m);
  if(!picks.length)return null;
  const plan=preview(m,picks);
  return plan.blocked?null:plan.steps[0]?.key??null;
 }
 const api=Object.freeze({describe,preview,selected,target});
 if(typeof module!=='undefined')module.exports=api;
 else window.GateRoute=api;
})();

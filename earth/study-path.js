'use strict';
(function(){
 const R=typeof module==='undefined'?window.Race:require('./race.js');
 const {skills,has}=R;
 // Это цена только недостающих навыков. Для «Симуляций» учитываем
 // прямой доступ к «Модели мира» после перехода на II стадию.
 function quote(m,key){
  if(typeof key!=='string'||!Object.hasOwn(skills,key)||has(m,key)>=skills[key].max)return null;
  const keys=key==='S'?['Q','14','S'].filter(k=>!has(m,k)):
   has(m,key)?[key]:R.path(m,key);
  const projected={...m,owned:{...m.owned}};
  let total=0;
  const steps=keys.map(k=>{
   const cost=R.cost(projected,k);
   total+=cost;
   projected.owned[k]=has(projected,k)+1;
   return {key:k,cost,level:projected.owned[k],stage:key==='S'?6:skills[k].level};
  });
  return {key,steps,total};
 }
 const signature=g=>JSON.stringify([g.player,g.t,g.events,g.threat,g.bots[g.player]]);
 function blocker(m,step){
  if(m.level<step.stage)return 'stage';
  if(step.key==='O'&&m.isolated)return 'isolated';
  if(!R.available(m,step.key))return 'budget';
  if(m.points<step.cost)return 'points';
  return '';
 }
 // Игровой цикл m.cycle ещё не оплачен. На переходах или из других
 // источников очки могут прийти раньше, здесь считаем только обучение.
 function cyclesUntil(m,cost){
  let need=cost-m.points;
  for(let n=0;n<cost*2&&need>0;n++){
   need-=R.income(m,m.cycle+n);
   if(need<=0)return n+1;
  }
  return 0;
 }
 function preview(g,key,maxSteps=Infinity){
  if(g.phase!=='race'||g.end||maxSteps!==Infinity&&(!Number.isInteger(maxSteps)||maxSteps<0))return null;
  const route=quote(g.bots[g.player],key);
  if(!route)return null;
  // Не меняем реальную партию при просмотре, включая журнал и активный спор.
  const copy=structuredClone(g),m=copy.bots[g.player];
  let possible=0,amount=0,reason='',after=structuredClone(m);
  for(const step of route.steps){
   reason=blocker(m,step);
   if(reason)break;
   if(!R.buy(copy,m,step.key))return null;
   possible++;
   if(possible<=maxSteps){
    amount+=step.cost;
    after=structuredClone(m);
   }
  }
  const count=Math.min(possible,maxSteps);
  const cycles=reason==='points'?cyclesUntil(m,route.steps[possible].cost):0;
  return {...route,count,possible,amount,after,reason,cycles,stamp:signature(g)};
 }
 function commit(g,plan){
  if(!plan||!(plan.count>0)||plan.stamp!==signature(g))return false;
  // Проверка всей последовательности до первого списания.
  const next=preview(g,plan.key,plan.count);
  if(!next||next.count!==plan.count||next.amount!==plan.amount||next.total!==plan.total||
    JSON.stringify(next.steps)!==JSON.stringify(plan.steps))return false;
  const m=g.bots[g.player];
  for(const step of next.steps.slice(0,next.count))R.buy(g,m,step.key);
  return true;
 }
 const api=Object.freeze({preview,commit,quote});
 if(typeof module!=='undefined')module.exports=api;
 else window.StudyPath=api;
})();

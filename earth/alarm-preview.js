'use strict';
(function(){
 const R=typeof module==='undefined'?window.Race:require('./race.js');
 function metrics(m){
  return {worry:m.worry,rate:R.rate(m),network:R.connectedPower(m),
   review:R.review(m),load:R.capacity(m),sim:R.has(m,'S')?R.simRate(m):0};
 }
 function preview(g){
  if(g?.phase!=='race'||g.end)return null;
  const m=g.bots[g.player],current=metrics(m),price=R.auditPrice(m);
  const threshold=R.alarmLevels.find(n=>n>m.worry&&n<100);
  const next=threshold&&!m.audit&&!m.crisis&&!R.offline(m)?metrics({...m,worry:threshold}):null;
  // Проверка пишет в историю партии и график. Считаем её на полной копии.
  const copy=structuredClone(g),candidate=copy.bots[g.player];
  const canOpen=g.scenario?.id!=='orbit'&&R.lowerAlarm(copy,candidate);
  const canPay=canOpen&&m.points>=price;
  // Обе проверки снимают одинаковую тревогу. Для бесплатной показываем
  // темп после возобновления работы при прочих неизменных условиях.
  const delay=(canOpen?candidate.audit:60)/(g.factor||1);
  const after=canOpen?metrics({...candidate,audit:0}):null;
  return {current,after,canOpen,canPay,price,delay,points:m.points,next};
 }
 const api=Object.freeze({preview});
 if(typeof module!=='undefined')module.exports=api;
 else window.AlarmPreview=api;
})();

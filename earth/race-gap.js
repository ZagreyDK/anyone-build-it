'use strict';
(()=>{
 const R=typeof module==='undefined'?window.Race:require('./race.js');
 // Изменение на шкале за минуту игрового времени при текущем темпе.
 // Ещё не запущенная и уже завершённая симуляции стоят на месте.
 const simulation=m=>R.has(m,'S')&&m.sim<1?R.simRate(m)*100:0;
 const training=m=>R.rate(m)/R.duration(m);
 function read(g,foeId){
  if(g?.phase!=='race'||g.end||g.scenario||g.finalTime!==undefined||!Number.isInteger(foeId)||foeId===g.player)return null;
  const me=g.bots?.[g.player],foe=g.bots?.[foeId];
  if(!me?.active||!foe?.active)return null;
  let kind,mine,theirs,pace=null;
  if(me.level!==foe.level){
   kind='stage';mine=me.level;theirs=foe.level;
  }else if(me.level===6&&(me.sim>0||foe.sim>0||R.has(me,'S')&&R.has(foe,'S'))){
   kind='sim';mine=me.sim*100;theirs=foe.sim*100;
   pace=60*(simulation(me)-simulation(foe));
  }else{
   kind='cycle';mine=R.completed(me)+me.progress;theirs=R.completed(foe)+foe.progress;
   pace=60*(training(me)-training(foe));
  }
  // При равенстве на этой шкале не разрываем ничью номером лаборатории.
  return {ahead:Math.sign(mine-theirs),kind,gap:Math.abs(mine-theirs),pace,mine,theirs};
 }
 const api=Object.freeze({read,training,simulation});
 if(typeof module!=='undefined')module.exports=api;else window.RaceGap=api;
})();

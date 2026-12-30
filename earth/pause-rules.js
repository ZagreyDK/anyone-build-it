'use strict';
(function(){
 const node=typeof module!=='undefined'&&module.exports;
 const R=node?require('./race.js'):window.Race;
 const keys=Object.freeze(['rival','alarm','gate','reserve']);
 const inactive=Object.freeze({campaign:false});

 function normalize(value){
  return Object.fromEntries(keys.map(key=>[key,value?.[key]===true]));
 }
 function capture(g){
  const m=g?.bots?.[g.player];
  if(!m||g.phase!=='race'||g.end||g.scenario)return inactive;
  // Временный запрет обучения не отменяет уже открытый переход.
  const target=R.gates[m.level]?.[0];
  const gate=target!=null&&R.completed(m)>=target&&!R.missing(m).length;
  // Только значения. Объекты угрозы и задачи могут меняться на месте между кадрами.
  return Object.freeze({
   campaign:true,player:g.player,
   warning:g.threat?.stage==='warning'?(g.turn??0):null,
   outage:g.outage?(g.outage.center??-1):null,
   alarm:m.worry>=100?3:m.worry>=90?2:m.worry>=70?1:0,
   crisis:m.crisis>0,orbit:m.orbitLeft>0,
   gate:gate?m.level:null,working:!!m.reserveTask
  });
 }
 function reasons(before,after,settings){
  const result=[];
  if(!before?.campaign||!after?.campaign||before.player!==after.player)return result;
  if(settings?.rival===true&&(
   (after.warning!==null&&before.warning!==after.warning)||
   (after.outage!==null&&before.outage!==after.outage)
  ))result.push('rival');
  if(settings?.alarm===true&&(
   after.alarm>before.alarm||(!before.crisis&&after.crisis)||(!before.orbit&&after.orbit)
  ))result.push('alarm');
  if(settings?.gate===true&&after.gate!==null&&before.gate!==after.gate)result.push('gate');
  if(settings?.reserve===true&&before.working&&!after.working)result.push('reserve');
  return result;
 }
 const api=Object.freeze({keys,normalize,capture,reasons});
 if(node)module.exports=api;else window.PauseRules=api;
})();

'use strict';
(function(){
 const B=typeof module==='undefined'?window.OrbitRhythm:require('./rhythm.js');
 const limit=120,goal=12;
 function clamp(ms){
  if(!Number.isFinite(ms))return 0;
  return Math.max(-limit,Math.min(limit,Math.round(ms)))||0;
 }
 // Положительная поправка означает, что нажатие приходит позже удара.
 const time=(t,ms)=>t-clamp(ms)/1000;
 function median(values){
  const sorted=values.slice().sort((a,b)=>a-b),mid=sorted.length>>1;
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
 }
 function analyze(times){
  const taps=Array.isArray(times)?Array.from(times.slice(-goal)):[];
  const ready=taps.length===goal;
  const invalid={ready,offset:0,stable:false,spread:0,consecutive:0};
  if(!taps.length||!taps.every((t,i)=>Number.isFinite(t)&&(!i||t>taps[i-1])))return invalid;
  const phases=taps.map(t=>B.phase(t)*1000);
  if(!phases.every(Number.isFinite))return invalid;
  const center=median(phases),deviations=phases.map(ms=>Math.abs(ms-center));
  const mad=median(deviations);
  let consecutive=0,paused=false;
  for(let i=1;i<taps.length;i++){
   const gap=taps[i]-taps[i-1];
   if(Math.abs(gap-B.period)<=.100+1e-9)consecutive++;
   if(gap>2.35*B.period)paused=true;
  }
  // Один промах может испортить оба соседних интервала. Проверяем также
  // саму фазу, иначе ровная серия между ударами выглядела бы точной.
  const stable=ready&&!paused&&consecutive>=goal-3&&Math.abs(center)<=180+1e-6&&
   mad<=35+1e-6&&deviations.filter(ms=>ms<=65+1e-6).length>=goal-2;
  return {ready,offset:stable?clamp(center):0,stable,spread:Math.round(mad),consecutive};
 }
 const api=Object.freeze({limit,goal,clamp,time,analyze});
 if(typeof module!=='undefined')module.exports=api;
 else window.BeatOffset=api;
})();

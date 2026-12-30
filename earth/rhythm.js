'use strict';
(function(){
 // Общая сетка 112 BPM. «Орбита» — 272 удара, варианты «Полутени» — 64. Начало на 135 мс.
 const first=.135,period=(6994276/48000)/272,tolerance=.145,seconds=20;
 const goal=Math.ceil(seconds/period);
 function beatAt(t){return Math.round((t-first)/period)}
 function phase(t){return t-(first+beatAt(t)*period)}
 function clock(){
  // Непрерывное время в секундах. Когда музыку выключили, ведём тот же
  // ритм для экранного кольца. При запуске и зацикливании снова привязываемся к MP3.
  let position=0,stamp=null,shift=0,lastTrack=null;
  return (now,audio)=>{
   const dt=stamp===null?0:Math.max(0,now-stamp);
   const predicted=position+dt;
   stamp=now;
   const source=audio&&!audio.paused&&!audio.seeking&&audio.readyState>=2?audio.currentTime:null;
   if(source===null)position=predicted;
   else{
    if(lastTrack===null||source<lastTrack-.2||Math.abs(source+shift-predicted)>.31){
     shift=Math.round((predicted-source)/period)*period;
    }
    position=source+shift;
   }
   lastTrack=source;
   return position;
  };
 }
 function streak(){
  let count=0,last=null,start=0,blocked=null,waiting=false,partial=null;
  function reset(){
   count=0;last=blocked=partial=null;waiting=false;
  }
  function suspend(){
   waiting=true;blocked=partial=null;
  }
  // t следует за музыкальной сеткой, active — секунды игры без пауз и ускорения.
  function advance(t,active=t){
   if(waiting){
    waiting=false;
    if(count){
     // После паузы следующий полный удар — продолжение прежней серии.
     const next=Math.ceil((t-first)/period);
     last=next-1;partial=last;
    }
   }
   if(!count)return '';
   if(count>=goal&&active>=start+seconds){
    const used=last;reset();blocked=used;return 'award';
   }
   if(t>first+(last+1)*period+tolerance+.016){
    reset();return 'miss';
   }
   return '';
  }
  function press(t,active=t){
   const event=advance(t,active),beat=beatAt(t);
   if(Math.abs(phase(t))>tolerance){
    reset();return {event,hit:false,reason:phase(t)<0?'early':'late'};
   }
   // При выходе из паузы на затухающем ударе одна попытка не обрывает
   // серию и не даёт лишний балл. Считаем со следующего полного удара.
   if(beat===partial){partial=null;return {event,hit:false,reason:'resume'}}
   partial=null;
   if(beat===blocked||beat===last){
    reset();blocked=beat;return {event,hit:false,reason:'double'};
   }
   if(!count||beat!==last+1){count=0;start=active}
   last=beat;count=Math.min(goal,count+1);
   return {event,hit:true};
  }
  return {advance,press,suspend,reset,get count(){return count},
   progress:active=>count?Math.max(0,Math.min(seconds,active-start)):0};
 }
 const api={first,period,tolerance,goal,seconds,phase,clock,streak};
 if(typeof module!=='undefined')module.exports=api;else window.OrbitRhythm=Object.freeze(api);
})();

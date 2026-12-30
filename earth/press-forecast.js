'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const R=node?require('./race.js'):window.Race;
 const Press=node?require('./bulletins.js'):window.Bulletins;
 const snapshot=R.newsState;
 function read(g){
  if(g?.phase!=='race'||g.end||g.scenario||!Array.isArray(g.press?.archive))return null;
  const entry=Press.pending(g),m=g.bots?.[g.player];
  if(!entry||!m?.active||entry.id!==m.id)return null;
  const choices=Press.content(g,entry).options;
  if(!choices.length)return null;
  // Ответ может запустить отключение или перенести ядро на орбиту.
  // Для каждой альтернативы запускаем игровые правила с одной исходной позиции.
  const options=choices.map(({key})=>{
   const copy=structuredClone(g);
   const possible=R.answerNews(copy,key);
   return {key,possible,after:possible?snapshot(copy.bots[g.player]):null};
  });
  return {before:snapshot(m),options};
 }
 function telescope(g){
  if(!g||g.phase!=='race'||g.scenario||Press.pending(g)?.kind!=='school')return null;
  const copy=structuredClone(g),finish=R.startTelescope(copy);
  if(!finish)return null;
  const {before,after:loss}=copy.press.archive[0].impact;
  finish(true);
  return {before,loss,win:copy.press.archive[0].impact.after};
 }
 const api=Object.freeze({read,snapshot,telescope});
 if(node)module.exports=api;else window.PressForecast=api;
})();

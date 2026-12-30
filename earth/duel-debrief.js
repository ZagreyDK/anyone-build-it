'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const {labs}=node?require('./race.js'):window.Race;
 const inRange=(n,limit=100)=>Number.isInteger(n)&&n>=1&&n<=limit;
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

 // Берём только уже разыгранные дуэли. Старые сохранения могут быть без истории.
 function records(g){
  if(!Array.isArray(g?.duelHistory))return [];
  const rows=[];
  for(const entry of g.duelHistory.slice(-2)){
   const {foes,chance,roll,won,cost,bonus,impulse,base}=entry||{};
   if(!Array.isArray(foes)||!inRange(foes.length,3)||new Set(foes).size!==foes.length||
      ![...foes].every(id=>Number.isInteger(id)&&id>=0&&id<labs.length)||
      !inRange(chance,99)||!inRange(roll)||won!==(roll<=chance))continue;
   const team=foes.map(id=>labs[id]).join(' + ');
   const detail=[];
   if(inRange(base,99))detail.push('базовый шанс '+base+'%');
   if([0,4,8].includes(cost))detail.push(cost?'резерв '+cost+' очк.'+([8,14].includes(bonus)?' (+'+bonus+' п. п.)':''):'без затрат');
   if([18,-5].includes(impulse))detail.push('импульс '+(impulse>0?'+':'−')+Math.abs(impulse)+' п. п.');
   rows.push({team,chance,roll,won,result:won?'Победа':'Поражение',range:chance===1?'1':'1–'+chance,detail:detail.join(' · ')});
  }
  return rows;
 }
 function html(g){
  const rows=records(g);
  if(!rows.length)return '';
  // Число n ставим в центр его деления (n−1, n], в том числе у краёв шкалы.
  return `<section class="duelDebrief" aria-label="Итоги дуэлей">${rows.map(r=>`
   <div class="duelOutcome" data-result="${r.won?'won':'lost'}" title="${r.detail}">
    <div class="duelHeading"><b>${escape(r.team)}</b><strong>${r.result}</strong></div>
    <div aria-hidden="true" class="duelScale" style="--limit:${r.chance}%;--mark:${r.roll-.5}%"></div>
    <div class="duelReading"><span>Шанс <b>${r.chance}%</b></span><span>Выпало <b>${r.roll}</b></span><span>Нужно <b>${r.range}</b></span></div>
   </div>`).join('')}</section>`;
 }
 function report(g){
  return records(g).map(r=>[r.team,r.result,'шанс '+r.chance+'%','выпало '+r.roll+' из 100','для победы нужно '+r.range,r.detail].filter(Boolean).join(' · '));
 }
 const api=Object.freeze({html,report});
 if(node)module.exports=api;else window.DuelDebrief=api;
})();

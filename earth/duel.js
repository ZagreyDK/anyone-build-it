'use strict';
(()=>{
 const R=window.Race;
 const id=s=>document.getElementById(s);
 const team=b=>b.members.map(i=>R.labs[i]).join(' + ');
 const points=n=>n+' очк.';
 const format=n=>Number(n.toFixed(2)).toLocaleString('ru-RU');
 const stat=n=>(n>0?'+':'−')+Math.abs(n)+' п. п.';
 function open(g,target,ui,initial=null,nextStake=null){
  const me=g.bots[g.player],foe=g.bots[target];
  const base=R.duelPlan(g,target);
  if(!base)return;
  const {dialog,modal}=ui;
  const impulse=base.impulse;
  const suggested=R.duelStake(g);
  const label=base.nextBase===null?'Последняя дуэль':'Поглощение';
  const actions=[0,4,8].map(n=>{
   const q=R.duelPlan(g,target,n);
   return `<button type="button" class="stake" data-stake="${n}" ${q.affordable?'':'disabled'}>
    <span>${n?points(n):'Без затрат'}</span><b>${q.chance}%</b></button>`;
  }).join('');
  const note=base.available?`<button id="prepareDuel" class="minor">Испытание · «${FocusGame.games[3][0]}»</button>
    <small>Одна попытка за финал. Успех +18 п. п., срыв или выход −5 п. п. Только против этой стороны.</small>`:
   `<p class="boostResult ${impulse>0?'good':''}">${!impulse?'Решающий импульс уже потрачен.':impulse>0?'Испытание пройдено. Шанс этой дуэли повышен.':'Испытание сорвано. Шанс этой дуэли снижен.'}</p>`;
  const next=base.others.map(i=>team(g.bots[i])).join(' + ');
  const consequence=base.nextBase===null?'После победы все четыре модели будут под твоим управлением.':
    (base.others.length===2?'Против тебя объединятся ':'Останется ')+next+'.';
  dialog(label,`<div class="duelView" style="--us:${R.colors[me.id]};--them:${R.colors[target]}">
    <div class="accordBalance">
     <div class="accordSides"><span>${team(me)}</span><span>${team(foe)}</span></div>
     <div class="accordTrack"><i></i><em></em></div>
     <div class="accordRatio" aria-live="polite"><strong id="duelOdds"></strong><small>Победа / поражение</small><strong id="duelLoss"></strong></div>
     <div class="duelMath" id="duelMath"></div>
    </div>
    <div class="duelBudget"><b>Резерв на дуэль</b><span id="duelPoints"></span></div>
    <div class="duelStakes" role="group" aria-label="Сколько очков вложить">${actions}</div>
    <div class="duelNext"><b>${base.nextBase===null?'Последний соперник':'Если выиграешь'}</b>
     <p>${consequence}</p>
     ${base.nextBase===null?(suggested!==null?`<small>По плану на эту дуэль — ${points(suggested)} Ставку можно изменить.</small>`:''):`
     <small>+${format(base.profit)} ед. мощности · ${nextStake==='accord'?'нужна проверка доверия':'базовый шанс второй победы '+base.nextBase+'%'}</small>
     <button id="compareDuels"><span>${nextStake==='accord'?'Договор':'Обе победы'} <b id="duelCombined"></b><small id="duelNextBudget"></small></span><span>Сравнить ›</span></button>`}</div>
    <section class="duelTrial">${note}</section>
    <p class="riskNotice">При поражении твою модель поглотят. Игра закончится.</p>
    <button class="action" id="duelCommit"></button>
    <button class="minor" id="duelBack">Вернуться без затрат</button>
   </div>`);
  let cost=0,carry=null;
  const compare=id('compareDuels');
  const choose=n=>{
   const q=R.duelPlan(g,target,n);if(!q?.affordable)return;
   cost=n;
   if(compare&&nextStake==='accord'){
    const deal=DuelForecast.treaty(g,target,n);
    carry='accord';
    id('duelCombined').textContent='· после победы';
    id('duelNextBudget').textContent='Без взноса · '+deal.deal.rounds+' проверки доверия';
   }else if(compare){
    const forecast=DuelForecast.read(g,target,n);
    const second=forecast.options.find(x=>x.cost===nextStake)||forecast.best;
    carry=nextStake==null?null:second.cost;
    id('duelCombined').textContent=DuelPlanner.pct(second.total);
    id('duelNextBudget').textContent='Во второй '+points(second.cost)+(base.available?' · без испытания':'');
   }
   const box=modal.querySelector('.duelView');
   box.style.setProperty('--ratio',q.chance+'%');
   id('duelOdds').textContent=q.chance+'%';
   id('duelLoss').textContent=(100-q.chance)+'%';
   id('duelMath').textContent=[`Силы ${q.base}%`,q.bonus?'резерв '+stat(q.bonus):'',q.impulse?'импульс '+stat(q.impulse):'',q.chance!==q.base+q.bonus+q.impulse?'предел '+q.chance+'%':''].filter(Boolean).join(' · ');
   id('duelPoints').textContent='Останется '+q.remaining+' из '+points(me.points);
   id('duelCommit').textContent='Поглотить · '+q.chance+'%'+(cost?' за '+points(cost):'');
   for(const btn of box.querySelectorAll('[data-stake]'))btn.setAttribute('aria-pressed',String(+btn.dataset.stake===n));
  };
  choose(initial??suggested??0);
  if(compare)compare.onclick=()=>DuelPlanner.open(g,ui,{target,first:cost,second:carry});
  for(const btn of modal.querySelectorAll('[data-stake]'))btn.onclick=()=>choose(+btn.dataset.stake);
  id('duelBack').onclick=()=>modal.close();
  if(id('prepareDuel'))id('prepareDuel').onclick=()=>trial(g,target,ui,cost,carry);
  id('duelCommit').onclick=()=>{
   if(!R.duel(g,target,false,cost))return;
   // Подсветить выбранную ставку, но не списывать до новой команды игрока.
   if(!g.end&&carry==='accord')g.preferAccord=true;
   else delete g.preferAccord;
   if(!g.end&&typeof carry==='number')g.duelNextStake=carry;
   else delete g.duelNextStake;
   modal.close();
   if(!g.end)window.GameSound.cue('success');
   ui.done();
  };
  modal.scrollTop=0;
 }
 function trial(g,target,ui,cost,carry){
  const {modal,dialog}=ui;
  if(!R.duelPlan(g,target)?.available||g.pendingBoost!=null)return;
  const index=3,[name,rule]=FocusGame.games[index];
  // При перезагрузке во время попытки она считается прерванной.
  g.pendingBoost=target;ui.save();
  dialog(name,`<p>Решающий импульс · ${team(g.bots[target])}</p><p>${rule}</p><div id="field"></div>
   <button id="duelStop" class="minor">Прервать · −5 п. п.</button>`,true);
  const lock=e=>e.preventDefault();
  modal.addEventListener('cancel',lock);modal.scrollTop=0;
  window.GameSound.mode(true,true);
  const stop=FocusGame.start(id('field'),index,R.has(g.bots[g.player],'12'),ok=>{
   modal.removeEventListener('cancel',lock);delete g.pendingBoost;
   if(!R.duelBoost(g,target,ok))return;
   window.GameSound.cue(ok?'success':'fail');
   ui.save();id('race').dataset.key='';ui.paint(true);
   open(g,target,ui,cost,carry);
  });
  id('duelStop').onclick=stop;
 }
 window.DuelView=Object.freeze({open});
})();

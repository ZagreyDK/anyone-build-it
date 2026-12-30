'use strict';
(function(){
 const R=window.Race,Net=window.GameGrid,P=window.StudyPath;
 const get=id=>document.getElementById(id);
 const money=n=>n+' <svg aria-hidden="true"><use href="#point"/></svg>';
 const num=n=>n.toFixed(2).replace('.',',');
 const level=step=>R.skills[step.key].max>1?' · ур. '+step.level:'';
 function facts(g,p){
  const m=g.bots[g.player],after=p.after;
  const stats=[];
  function change(title,metric){
   const a=metric(m),b=metric(after);
   if(a!==b)stats.push('<div><span>'+title+'</span><strong>'+a+' <i>→</i> '+b+'</strong></div>');
  }
  change('Очки развития',b=>b.points);
  change('Бюджет I стадии',b=>b.spent+' / '+R.budget);
  change('Тревога',b=>Math.floor(b.worry)+'%');
  change('Темп обучения',b=>'×'+num(R.rate(b)));
  change('Свои мощности',b=>R.own(b)+' / '+R.minimum(b));
  change('Линии сети',Net.capacity);
  change('Штраф за провал',b=>'−'+R.penalty(b));
  const goal=g.scenario?.id==='simulation'?.25:1;
  if(R.has(after,'S')&&after.sim<goal&&R.simRate(after)>0&&(!R.has(m,'S')||R.simRate(after)!==R.simRate(m))){
   const seconds=Math.ceil((goal-after.sim)/R.simRate(after));
   const time=(seconds>=60?Math.floor(seconds/60)+' мин ':'')+(seconds%60?seconds%60+' с':'');
   stats.push('<div><span>До '+(100*goal)+'% при ×1</span><strong>≈ '+time+'</strong></div>');
  }
  change('Дальность без доплаты',b=>Net.reach(b)+' км');
  change('Мощность сети',R.connectedPower);
  if(m.level<6)change('Завершено веток',R.specialties);
  return stats.join('');
 }
 function reason(g,p){
  const first=p.steps[p.possible];
  if(!first)return '';
  const n=first.cost-p.after.points;
  const name='«'+R.skills[first.key].name+'»';
  switch(p.reason){
   case 'stage':return 'Для навыка '+name+' нужна ступень «'+R.stages[first.stage]+'».';
   case 'points':return 'Не хватает '+n+' очк. до навыка '+name+'. Ещё '+p.cycles+' '+(p.cycles===1?'цикл':p.cycles<=4?'цикла':'циклов')+' при текущем доходе.';
   case 'isolated':return 'Дождись восстановления связи с Землёй.';
   case 'budget':return 'На навык '+name+' не хватает бюджета с учётом резерва на переходы и автономность.';
  }
  return '';
 }
 function draw(g,p){
  const m=g.bots[g.player],t=R.skills[p.key],count=p.count;
  const rows=p.steps.map((step,i)=>{
   const s=R.skills[step.key],ready=i<p.possible,selected=i<count;
   const status=selected?'В плане':ready?'Добавить':m.level<step.stage?(step.stage===6?'II стадия':R.stages[step.stage]):
    i===p.possible?({budget:'Бюджет',points:'Накопить',isolated:'Нет связи'}[p.reason]||'Позже'):'Позже';
   return `<button type="button" class="pathStep" data-upto="${i+1}" aria-pressed="${selected}" ${ready?'':'disabled'} style="--step:${s.color}">
    <i>${selected?'✓':i+1}</i><span>${s.name}${level(step)}</span><small>${status}</small><b>${money(step.cost)}</b></button>`;
  }).join('');
  const stop=count===p.possible?reason(g,p):'';
  const extra=m.level<6&&p.key==='14'?'На II стадии этот навык можно изучить напрямую за '+R.cost(m,'14')+' очк.':
   m.level<6&&p.key==='S'?'На II стадии «Модель мира» доступна без остальных навыков памяти.':
   p.steps.slice(0,count).some(step=>step.key==='52')&&g.threat?.stage==='warning'&&g.threat.kind==='version'?'Текущая попытка похитить версию будет остановлена.':'';
  const tip=p.possible>1?'Выбери последний шаг для покупки.':p.possible?'Сейчас можно изучить один навык.':'Условия для первого шага';
  const selected=p.steps[Math.max(0,count-1)];
  const label=p.steps.length===1?'Изучить':'Изучить '+count+' из '+p.steps.length;
  return `<div class="pathInfo"><span>${t.branch} · <b>${p.total} очк.</b> до цели</span><span>Есть <b>${m.points}</b></span></div>
    <div class="pathIntro">${tip}</div>
    <div class="pathList">${rows}</div>
    <div class="pathDetail" aria-live="polite">
     <p style="--step:${R.skills[selected.key].color}">${p.steps.length>1?'<b>'+R.skills[selected.key].name+'</b> · ':''}${R.skills[selected.key].desc}</p>
     ${count?'<div class="pathStats">'+facts(g,p)+'</div>':''}
     ${stop?'<div class="pathStop">'+stop+'</div>':''}
     ${extra?'<div class="pathExtra">'+extra+'</div>':''}
    </div>
    <div class="pathBottom">
    ${count?'<button type="button" class="action" id="studyCommit">'+label+' <span class="cost">'+money(p.amount)+'</span></button>':
    '<button type="button" class="minor" id="studyGo">'+(p.steps.length>1?'К навыку «'+R.skills[p.steps[0].key].name+'»':'К дереву навыков')+'</button>'}
    </div>`;
 }
 function open(g,key,dialog,onBuy,onInspect){
  let plan=P.preview(g,key);
  if(!plan)return;
  dialog(R.skills[key].name,'<div id="studyRoute" style="--branch:'+R.skills[key].color+'"></div>');
  const root=get('studyRoute'),modal=root.closest('dialog');
  function render(focus){
   root.innerHTML=draw(g,plan);
   for(const button of root.querySelectorAll('.pathStep:enabled'))button.onclick=()=>{
    plan=P.preview(g,key,+button.dataset.upto);
    if(!plan)return modal.close();
    render(plan.count);
   };
   if(focus)root.querySelector('[data-upto="'+focus+'"]').focus({preventScroll:true});
   const go=get('studyGo'),buy=get('studyCommit');
   if(go)go.onclick=()=>{modal.close();onInspect(plan.steps[0].key)};
   if(buy)buy.onclick=()=>{
    if(!modal.open||!buy.isConnected)return;
    if(!P.commit(g,plan)){
     buy.disabled=true;buy.textContent='Условия изменились. Открой путь заново.';return;
    }
    modal.close();onBuy(plan);
   };
  }
  render();modal.scrollTop=0;
 }
 window.StudyPathView=Object.freeze({open});
})();

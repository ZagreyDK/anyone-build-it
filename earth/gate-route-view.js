'use strict';
(()=>{
 const R=window.Race,G=window.GateRoute,{skills}=R;
 const get=id=>document.getElementById(id);
 const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
 const num=n=>n.toFixed(2).replace('.',',');
 const count=(n,a,b,c)=>n+' '+(n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c);
 const credit=n=>count(n,'очко','очка','очков');
 const cycles=n=>count(n,'цикл','цикла','циклов');
 // Фоновой подсказке нужен порядок покупок, не прогноз денег.
 // Пересчитываем его только при смене технологий или самого плана.
 const plans=new WeakMap();
 function goals(m){
  const picks=G.selected(m);
  if(!picks.length)return R.goals(m);
  const id=[m.level,m.spent,m.last,...picks].join('/');
  let row=plans.get(m);
  if(row?.id!==id){
   const q=G.preview(m,picks);
   row={id,keys:q.blocked?[]:q.steps.map(s=>s.key)};
   plans.set(m,row);
  }
  return row.keys.length?row.keys:R.goals(m);
 }
 function milestone(m,plan){
  const {required,need,options}=G.describe(m),picks=G.selected(m);
  const pinned=picks.length>0;
  let note;
  if(!plan.length)note='Все нужные технологии изучены';
  else if(pinned){
   note=G.target(m)?'В плане · '+[...required,...picks].map(k=>skills[k].name).join(' → '):'Путь не укладывается в бюджет. Выбери другой.';
  }else if(!m.level){
   note=required.length?(need?'Нужны «Контекст» и один навык ядра на выбор.':'Осталось изучить «Контекст».'):'Остался один навык ядра на выбор.';
  }else if(m.level>=4){
   note='Завершено веток · '+R.specialties(m)+' из '+R.required(m);
  }else note='Нужна одна из '+options.length+' технологий на выбор.';
  return `<div class="milestone" id="gateMilestone">
    <div class="grHead"><small>Переход ${m.level+1} / 6</small><span id="cyclesLeft"></span></div>
    <div class="grMeter" aria-hidden="true"><i id="gateCycleMeter"></i></div>
    <h2>${R.stages[m.level+1]}</h2>
    <div class="grStatus${!plan.length?' grReady':pinned?' grActive':''}">${!plan.length?'✓ ':''}${note}</div>
    ${plan.length?`<div class="grLinks">
      <button id="objectiveTest" class="minor">К навыку «${skills[plan[0]].name}»</button>
      ${need?`<button id="openGateRoute" class="minor${pinned?' kept':''}" aria-haspopup="dialog">${icon('tree')}${pinned?'Мой путь':'Выбрать путь'}</button>`:''}
    </div>`:''}
   </div>`;
 }
 function updateCycles(m){
  const label=get('cyclesLeft'),bar=get('gateCycleMeter');
  if(!label||!bar)return;
  const max=R.gates[m.level][0],done=Math.min(max,R.completed(m)),value=done+' / '+max+' циклов';
  if(label.textContent!==value)label.textContent=value;
  bar.style.transform='scaleX('+Math.min(1,(done+m.progress)/max)+')';
 }
 function orderTip(m,q){
  if(q.picks.length<2)return null;
  let best=q;
  function compare(done,rest){
   if(rest.length){
    for(const k of rest)compare([...done,k],rest.filter(x=>x!==k));
   }else{
    const v=G.preview(m,done);
    if(!v.blocked&&(best.blocked||v.total<best.total))best=v;
   }
  }
  compare([],q.picks);
  return best===q?null:best;
 }
 function forecast(m,q){
  if(q.blocked)return '<div class="grWarn">'+q.blocked+'</div>';
  if(!q.steps.length)return '<div class="grExplain">Цена каждой ветки включает недостающие навыки. Если другой порядок окажется дешевле, здесь появится подсказка.</div>';
  const next=q.after,need=q.short;
  const effect=(name,a,b)=>a===b?'':'<span>'+name+' <b>'+a+' → '+b+'</b></span>';
  const changes=[
   effect('Темп','×'+num(R.rate(m)),'×'+num(R.rate(next))),
   effect('Свои мощности',R.own(m),R.own(next)),
   effect('Тревога',Math.floor(m.worry)+'%',Math.floor(next.worry)+'%'),
   effect('Предел разгона',Math.round(100*R.boostCap(m))+'%',Math.round(100*R.boostCap(next))+'%'),
   effect('Места в сети',GameGrid.capacity(m),GameGrid.capacity(next))
  ].filter(Boolean).slice(0,2).join('');
  return `<div class="grCost">
   <div><b>${q.complete?'Весь путь':'Выбрано'} · ${credit(q.total)}</b><span>Есть ${m.points}</span></div>
   <div class="grMeter" aria-hidden="true"><i style="transform:scaleX(${Math.min(1,m.points/q.total)})"></i></div>
   <div class="${need?'grMore':'grEnough'}">${need?'Накопить '+credit(need)+' · ещё '+cycles(q.cycles)+' при текущем доходе':'Очков хватает'}</div>
   <div class="grStats"><span>Остаток бюджета <b>${R.budget-m.spent} → ${R.budget-next.spent}</b></span>${changes}</div>
  </div>`;
 }
 function trail(q){
  if(q.blocked||!q.steps.length)return '';
  const toggle=q.steps.length>2?'<button type="button" id="grStepsToggle" aria-controls="grSteps" aria-expanded="false">Порядок изучения · '+q.steps.length+'</button>':'';
  return toggle+'<ol class="grTrail" id="grSteps" aria-label="Порядок изучения">'+q.steps.map(({key,cost},i)=>
   '<li style="--ink:'+skills[key].color+'"><i>'+(i+1)+'</i><span>'+skills[key].name+'</span><b>'+cost+' '+icon('point')+'</b></li>').join('')+'</ol>';
 }
 function rule(m,d,picks){
  if(m.level===0)return d.required.length?'«Контекст» обязателен. Выбери ещё один навык ядра.':'«Контекст» изучен. Выбери один навык ядра.';
  if(m.level<4)return 'Выбери одну технологию. Цена включает все недостающие навыки.';
  const status='Готово веток · '+R.specialties(m)+' из '+R.required(m)+'. ';
  if(d.need===1)return status+'Выбери ещё одну.';
  if(picks.length===d.need)return 'Для замены сними отметку с ветки.';
  const left=d.need-picks.length;
  return status+(left===1?'Выбери последнюю ветку.':'Выбери ещё '+left+' в порядке изучения.');
 }
 function open(m,dialog,save){
  const d=G.describe(m);
  if(!d.need)return;
  const saved=G.selected(m),single=d.need===1;
  let chosen=saved.slice();
  if(single&&!chosen.length){
   const def=R.goals(m).find(k=>d.options.includes(k));
   chosen=[def||d.options.find(k=>!G.preview(m,[k]).blocked)||d.options[0]];
  }
  dialog('Путь к переходу',`
   <section id="gateRoute" class="${d.options.length<=3?'grFirst':'grMany'}">
    <div class="grChoices">
     <div class="grLead"><b>${m.level+1} / 6 · ${R.stages[m.level+1]}</b><span id="grCount"></span></div>
     <div class="grRule"></div>
     <div class="grList" role="group" aria-label="Цели перехода">
      ${d.options.map(k=>`<button type="button" data-goal-skill="${k}" style="--ink:${skills[k].color}">
       <i aria-hidden="true"></i><span>${skills[k].name}</span><b></b>
      </button>`).join('')}
     </div>
    </div>
    <div class="grSummary">
     <div id="grResult" aria-live="polite"></div>
     <div class="grActions">
      ${saved.length?'<button type="button" class="minor" id="clearGateRoute">Снять</button>':''}
      <button type="button" class="action" id="pinGateRoute"></button>
     </div>
     <div class="grFoot">Закрепление не тратит очки.</div>
    </div>
   </section>`);
  const root=get('gateRoute'),pin=get('pinGateRoute'),result=get('grResult');
  const buttons=[...root.querySelectorAll('[data-goal-skill]')];
  let focusKey=chosen.at(-1);
  function paint(){
   const q=G.preview(m,chosen),swap=orderTip(m,q);
   const full=chosen.length===d.need;
   get('grCount').textContent=single?'':chosen.length+' / '+d.need;
   root.querySelector('.grRule').textContent=rule(m,d,chosen);
   for(const button of buttons){
    const k=button.dataset.goalSkill,slot=chosen.indexOf(k),on=slot>=0;
    button.setAttribute('aria-pressed',String(on));
    button.disabled=full&&!single&&!on;
    button.querySelector('i').textContent=on?single?'✓':slot+1:'';
    const before=on?chosen.slice(0,slot):single||full?[]:chosen;
    const start=G.preview(m,before),end=G.preview(m,[...before,k]);
    const price=button.querySelector('b');
    price.innerHTML=end.blocked?'Лимит':end.total-start.total+' '+icon('point');
    button.setAttribute('aria-label',skills[k].branch+' · '+skills[k].name+' · '+(end.blocked?'лимит бюджета':credit(end.total-start.total)));
   }
   const focus=skills[focusKey];
   const info=focus?'<div class="grExplain" style="--ink:'+focus.color+'"><b>'+focus.name+'</b> · '+focus.desc+'</div>':'';
   result.innerHTML=info+trail(q)+forecast(m,q)+(swap?
    '<button id="grReorder" class="minor" type="button">'+(q.blocked?'Поменять порядок, чтобы уложиться в бюджет':'Сэкономить '+credit(q.total-swap.total))+' · сначала «'+skills[swap.picks[0]].name+'»</button>':'');
   const toggle=get('grStepsToggle');
   if(toggle)toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
   if(swap)get('grReorder').onclick=()=>{
    chosen=swap.picks.slice();focusKey=chosen[0];paint();
    buttons.find(b=>b.dataset.goalSkill===focusKey).focus({preventScroll:true});
   };
   pin.disabled=!q.complete;
   pin.textContent=q.blocked?'Не хватает бюджета':!full?'Выбери ещё '+(d.need-chosen.length):'Закрепить путь';
   pin.onclick=()=>{if(root.isConnected&&q.complete)save(q.picks)};
  }
  for(const button of buttons)button.onclick=()=>{
   const k=button.dataset.goalSkill;
   if(single)chosen=[k];
   else if(chosen.includes(k))chosen=chosen.filter(x=>x!==k);
   else if(chosen.length<d.need)chosen.push(k);
   focusKey=chosen.includes(k)?k:chosen.at(-1);
   paint();
  };
  if(saved.length)get('clearGateRoute').onclick=()=>save([]);
  paint();
  root.closest('dialog').scrollTop=0;
 }
 window.GateRouteView=Object.freeze({goals,milestone,updateCycles,open});
})();

(()=>{
 'use strict';
 const Rules=window.PauseRules,R=window.Race;
 const choices={
  rival:['shield','Угроза сети','Вызов ИИ или обрыв ветки'],
  alarm:['concern','Санкции','Тревога 70%, 90% или 100%'],
  gate:['tree','Переход','Открылось испытание'],
  reserve:['chip','Резерв','Завершилась фоновая задача']
 };
 const available=g=>g.phase==='race'&&!g.end&&!g.scenario;
 const count=options=>Rules.keys.filter(k=>options[k]).length;
 function controls(g){
  if(!available(g))return '';
  const settings=Rules.normalize(g.pauseRules);
  return `<section class="eventStops" aria-labelledby="stopTitle">
   <div class="row"><h3 id="stopTitle">Автопауза</h3><span id="stopCount">${count(settings)} / ${Rules.keys.length}</span></div>
   <div id="stopRules">${Rules.keys.map(k=>{
    const [icon,label,explain]=choices[k];
    return `<button type="button" class="stopOption" role="switch" aria-checked="${settings[k]}" data-stop="${k}">
     <svg aria-hidden="true"><use href="#${icon}"/></svg>
     <span><b>${label}</b><small>${explain}</small></span><i aria-hidden="true"></i>
    </button>`;
   }).join('')}</div>
   <small id="stopGuide" role="status">Выбор сохранится в этой партии. Чтобы снять паузу, нажми «Продолжить» или P.</small>
  </section>`;
 }
 function create(tempo){
  let enabled=false,settings,prior=null,task='',hold=null,waiting=null;
  function refresh(g){
   settings=Rules.normalize(g.pauseRules);
   const n=available(g)?count(settings):0;
   enabled=n>0;
   tempo.classList.toggle('hasStops',enabled);
   tempo.title=g.scenario?'Скорость симуляции':'Скорость и автопауза'+(enabled?' · выбрано '+n:'');
   tempo.setAttribute('aria-label',tempo.title+' · ×'+g.factor);
  }
  function bind(g,save){
   const list=document.getElementById('stopRules');
   if(!list||!available(g))return;
   for(const button of list.querySelectorAll('[data-stop]')){
    button.onclick=()=>{
     const k=button.dataset.stop;
     g.pauseRules={...settings,[k]:!settings[k]};
     refresh(g);
     button.setAttribute('aria-checked',String(settings[k]));
     document.getElementById('stopCount').textContent=count(settings)+' / '+Rules.keys.length;
     if(!save())document.getElementById('stopGuide').textContent='Браузер не сохранил выбор. Настройки действуют в этой вкладке.';
    };
   }
  }
  function remember(g){
   prior=Rules.capture(g);
   task=g.bots[g.player].reserveTask?.kind;
  }
  // При ручном продолжении уже видимые события считаются принятыми.
  function resume(g){
   hold=null;prior=null;waiting=null;refresh(g);
   if(enabled)remember(g);
  }
  function check(g){
   if(!enabled||!available(g))return false;
   const before=prior,job=task;
   remember(g);
   if(!before)return false;
   const events=Rules.reasons(before,prior,settings);
   // Если последний навык куплен во время проверки, дождаться допуска к испытанию.
   if(events.includes('gate'))waiting=prior.gate;
   if(waiting!==prior.gate)waiting=null;
   if(waiting!==null){
    if(R.ready(g.bots[g.player])){
     if(!events.includes('gate'))events.push('gate');
     waiting=null;
    }else if(events.includes('gate'))events.splice(events.indexOf('gate'),1);
   }
   if(!events.length)return false;
   hold={events,job};
   return true;
  }
  // Предупреждение и кризис всегда остаются доступны из верхней строки.
  function current(g){
   if(!hold||!available(g))return '';
   const m=g.bots[g.player],events=hold.events;
   if(m.crisis)return 'crisis';
   if(g.threat?.stage==='warning')return 'rival';
   if(g.outage&&!m.audit)return 'outage';
   if(events.includes('alarm')){
    if(R.orbitOnly(m))return 'orbit';
    if(m.worry>=70)return 'alarm';
   }
   if(events.includes('gate')&&R.ready(m))return 'gate';
   if(events.includes('reserve')&&!m.reserveTask)return 'reserve';
   return '';
  }
  function acknowledge(kind){
   if(hold)hold.events=hold.events.filter(k=>k!==kind);
  }
  function jobTitle(){return R.reserveJobs[hold?.job]?.name||'Задача резерва'}
  return {controls,bind,resume,refresh,check,current,acknowledge,jobTitle};
 }
 window.PauseView=Object.freeze({create});
})();

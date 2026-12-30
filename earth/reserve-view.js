'use strict';
(()=>{
 const R=window.Race, get=id=>document.getElementById(id);
 const txt=(el,v)=>{if(el.textContent!==v)el.textContent=v};
 const pct=n=>Math.floor(100*n)+'%';
 const rate=(m,n)=>R.rate(m)?'×'+R.rate(m).toFixed(n).replace('.',','):'стоп';
 const names={audit:R.reserveJobs.audit.name,repair:R.reserveJobs.repair.name};
 const reward={audit:'Тревога −'+R.reserveJobs.audit.amount,repair:'До +'+R.reserveJobs.repair.amount+' к запасу'};
 const remaining=(g,m,kind,done=0)=>{
  const units=R.reserveUnits(m);
  if(!units)return 'пауза';
  const s=Math.max(1,Math.ceil((R.reserveJobs[kind].work-done)/units/g.factor));
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 };
 function task(g,m){
  const job=m.reserveTask;
  if(!job)return null;
  const {kind,done}=job,part=done/R.reserveJobs[kind].work;
  const seconds=remaining(g,m,kind,done);
  const title=names[kind]+' · '+pct(part);
  const speed=R.reserveUnits(m);
  const status=speed?speed+' ед. · осталось ≈ '+seconds:
   R.offline(m)?'Пауза до подключения Земли':!R.loadActive(g)?'Пауза до возобновления обучения':'Пауза · освободи мощность';
  return {title,status,part,seconds,speed};
 }
 function meter(g,m,button){
  const work=g.phase==='race'&&task(g,m);
  const label=innerWidth<1160?'Резерв':'Запас мощностей';
  if(!work){
   if(button.dataset.job){
    button.removeAttribute('data-job');button.removeAttribute('title');
    button.style.removeProperty('--work');
   }
   return label;
  }
  const state=work.speed?'active':'frozen';
  if(button.dataset.job!==state)button.dataset.job=state;
  button.style.setProperty('--work',work.part.toFixed(4));
  const hint=work.title+' · '+work.status;
  if(button.title!==hint)button.title=hint;
  return innerWidth<780?label:'Резерв · '+work.seconds;
 }
 const bar='<div class="reserveBar" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+
  '<div class="reserveKey">'+['Ядро','Проверки','Обучение','Резерв'].map(label=>'<span>'+label+' <b></b></span>').join('')+'</div>';
 function chart(el,m){
  const data=[R.minimum(m),Math.min(R.review(m),Math.max(0,R.total(m)-R.minimum(m))),R.capacity(m),R.free(m)];
  const key=data.join('/');
  if(el.dataset.values===key)return;
  el.dataset.values=key;
  if(!el.firstElementChild)el.innerHTML=bar;
  el.querySelectorAll('i').forEach((v,i)=>v.style.flexGrow=data[i]);
  el.querySelectorAll('b').forEach((v,i)=>txt(v,String(data[i])));
 }
 function delta(m,d){
  if(d<0)return Math.max(5-m.load,d);
  return Math.max(0,Math.min(R.loadAvailable(m)-m.load,d));
 }
 function summary(g,m){
  const root=get('reserveSplit'),work=task(g,m);
  chart(root,m);
  const enabled=R.loadActive(g);
  for(const [id,d] of [['loadDown',-5],['loadUp',5]]){
   const b=get(id);if(!b)continue;
   const by=delta(m,d);
   b.disabled=!enabled||!by;
   txt(b,(d>0?'+':'−')+Math.abs(by||d)+' на обучение');
  }
  const button=get('reserveOpen');
  if(button){
   button.disabled=!enabled&&!work;
   txt(button,work?'Управлять задачей →':'Нагрузка и задачи →');
  }
  const progress=get('reserveBrief');
  progress.hidden=!work;
  if(work)txt(progress,work.title+' · '+work.status);
  const shortfall=R.capacity(m)<m.load?'Из '+m.load+' ед. на обучение доступно '+R.capacity(m)+'. ':'';
  const leased=m.lease<0?'У соперника '+(-m.lease)+' ед. до конца конфликта. ':'';
  const network=!m.links.length?'Подключи дата-центр, чтобы увеличить мощность.':
   !R.connectedPower(m)?'Центры отключены от сети.':'Центры дают '+R.connectedPower(m)+' ед. и +'+R.networkBoost(m)+'% к темпу.';
  return shortfall+leased+network;
 }
 function open(g,dialog,done,requested=null){
  const m=g.bots[g.player],original=m.load,active=m.reserveTask;
  const allowed=R.loadActive(g),max=Math.max(original,R.loadAvailable(m),5);
  const room=R.total(m)-R.minimum(m)-R.review(m);
  const balanced=Math.max(5,Math.min(40,room-15));
  const offer=kind=>'<button type="button" class="jobChoice" data-job-kind="'+kind+'" aria-pressed="false">'+
   '<strong>'+names[kind]+'</strong><b>'+reward[kind]+'</b><span></span></button>';
  dialog('Распределение мощности',`
   <section id="reserveView">
    <div class="loadOverview"><span>Всего <b>${R.total(m)} ед.</b></span><span>Пауза · ×${g.factor}</span></div>
    <div id="reservePlan"></div>
    <div class="loadControl">
     <label for="loadSlide">На обучение</label><output id="loadCount" for="loadSlide"></output>
     <div class="loadRail">
      <button id="loadLess" aria-label="Уменьшить нагрузку на единицу">−</button>
      <input id="loadSlide" type="range" min="5" max="${max}" step="1" value="${original}">
      <button id="loadMore" aria-label="Увеличить нагрузку на единицу">+</button>
     </div>
     <button id="loadFocus" class="minor">Максимум</button>
     <button id="loadBalance" class="minor" title="Оставить до 15 единиц резерва для фоновой работы">Для задачи</button>
    </div>
    <div class="speedCompare"><span>Темп обучения</span><strong id="loadRate"></strong></div>
    ${R.has(m,'S')&&m.sim<1?'<div class="speedCompare"><span>Симуляции за минуту при ×1</span><strong id="loadSim"></strong></div>':''}
    <div class="reserveWork">
     ${active?`<div class="loadOverview"><b id="taskTitle"></b><span>${reward[active.kind]}</span></div>
      <div class="taskLine"><i></i></div>
      <div id="taskStatus"></div>`:g.scenario?.id==='orbit'?
       '<div>В этом сценарии фоновые задачи недоступны.</div>':
       '<b>Фоновая задача</b><div class="jobOptions">'+offer('audit')+offer('repair')+'</div>'}
     <div id="loadNote" aria-live="polite"></div>
    </div>
    <button class="action" id="reserveApply"></button>
    ${active?'<button id="reserveStop" class="minor">Отменить задачу</button>':''}
   </section>`);
  const slider=get('loadSlide'),confirm=get('reserveApply'),note=get('loadNote');
  const choices=[...get('reserveView').querySelectorAll('[data-job-kind]')];
  let selected=requested&&!R.reserveReason(g,{...m,load:5},requested)?requested:null,cancel=false;
  function paint(){
   const load=Number(slider.value),next={...m,load},capacity=R.capacity(next),work=task(g,next);
   chart(get('reservePlan'),next);
   txt(get('loadCount'),(capacity===load?load:capacity+' из '+load)+' ед.');
   get('loadLess').disabled=!allowed||load<=5;
   get('loadMore').disabled=!allowed||load>=max;
   slider.disabled=!allowed||max===5;
   get('loadFocus').disabled=!allowed||R.loadAvailable(m)<5;
   get('loadBalance').disabled=!allowed||room<6;
   const digits=R.rate(m)!==R.rate(next)&&rate(m,2)===rate(next,2)?3:2;
   const rateText=rate(m,digits)+(rate(m,digits)===rate(next,digits)?'':' → '+rate(next,digits));
   txt(get('loadRate'),rateText);
   if(get('loadSim')){
    const perMin=model=>(6000*R.simRate(model)).toFixed(2).replace('.',',')+'%';
    txt(get('loadSim'),perMin(m)+(load===original?'':' → '+perMin(next)));
   }
   for(const b of choices){
    const kind=b.dataset.jobKind,why=R.reserveReason(g,{...next,load:5},kind);
    const hint=why||(!R.free(next)?'Нужен резерв':'≈ '+remaining(g,next,kind)+' при ×'+g.factor);
    txt(b.querySelector('span'),hint);
    b.disabled=!!why;
    b.setAttribute('aria-pressed',String(selected===kind));
   }
   if(work){
    txt(get('taskTitle'),work.title);
    get('reserveView').querySelector('.taskLine i').style.transform='scaleX('+work.part+')';
    txt(get('taskStatus'),work.status);
    txt(get('reserveStop'),cancel?'Вернуться к задаче':'Отменить задачу');
   }
   const message=cancel?'Накопленная работа пропадёт. Нагрузка останется прежней.':
    !allowed?'Сейчас перераспределение недоступно.':
    capacity<load?'Из-за ограничений часть запрошенной мощности недоступна.':
    g.scenario?.id==='orbit'?'Нагрузка влияет на темп обучения и симуляций.':
    !R.free(next)?'Весь резерв занят. Освободи хотя бы 1 ед. для фоновой задачи.':
    selected==='repair'?'На сверку пойдёт '+R.reserveUnits(next)+' ед. резерва. Если запас сам достигнет 100, сверка завершится досрочно.':
    selected==='audit'?'На тесты пойдёт '+R.reserveUnits(next)+' ед. резерва. Тревога снизится в конце. При 100% задача встанет на паузу.':
    'Задача берёт до 15 ед. резерва. При нехватке мощности она замедлится или встанет на паузу.';
   txt(note,message);
   const disabled=!allowed||(selected?!!R.reserveReason(g,next,selected):load===original);
   confirm.disabled=!cancel&&disabled;
   txt(confirm,cancel?'Подтвердить отмену':selected&&!R.free(next)?'Освободи мощность':selected?'Запустить · '+names[selected]:
    load===original?'Выбери нагрузку или задачу':'Применить нагрузку');
   if(!cancel&&!selected&&load===original&&(work||!choices.length||choices.every(b=>b.disabled)))txt(confirm,allowed?'Измени нагрузку':'Нагрузка недоступна');
   confirm.classList.toggle('warn',cancel);
  }
  function change(n){cancel=false;slider.value=n;paint()}
  slider.oninput=()=>change(slider.value);
  get('loadLess').onclick=()=>change(Number(slider.value)-1);
  get('loadMore').onclick=()=>change(Number(slider.value)+1);
  get('loadFocus').onclick=()=>change(R.loadAvailable(m));
  get('loadBalance').onclick=()=>change(balanced);
  for(const b of choices)b.onclick=()=>{
   const k=b.dataset.jobKind;
   selected=selected===k?null:k;paint();
  };
  if(active)get('reserveStop').onclick=()=>{cancel=!cancel;paint()};
  confirm.onclick=()=>{
   if(!confirm.isConnected||!get('options').open||confirm.disabled)return;
   if(cancel?R.reserveCancel(g):R.reserveConfigure(g,Number(slider.value),selected))done();
   else paint();
  };
  paint();get('options').scrollTop=0;
 }
 window.ReserveView=Object.freeze({summary,delta,meter,open});
})();

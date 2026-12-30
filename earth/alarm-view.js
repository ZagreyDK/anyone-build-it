'use strict';
(function(){
 const R=window.Race;
 const time=seconds=>Math.ceil(seconds)+' с';
 const fmt=n=>n.toFixed(2).replace('.',',');
 const power=n=>n+' ед.';
 const percent=n=>Math.floor(n)+'%';
 const rate=n=>n?'×'+fmt(n):'Стоп';
 function status(m){
  if(m.crisis)return 'Обучение остановлено';
  if(m.audit)return m.isolated?'Перезапуск ядра':'Открытая проверка';
  if(R.orbitOnly(m))return 'Расчёты на орбите';
  if(m.worry>=90)return 'Жёсткие ограничения';
  if(m.worry>=70)return 'Санкции · нет интернета';
  return m.worry>=40?'Проверки':'Без ограничений';
 }
 function forecast(m,p){
  const cols=[['Сейчас','now',p.current]];
  if(p.after)cols.push(['После','better',p.after]);
  if(p.next)cols.push(['Риск','worse',p.next]);
  const rows=[['Тревога','worry',percent],['Обучение','rate',rate]];
  if(R.has(m,'S')&&m.sim<1)rows.push(['Симуляции¹','sim',x=>fmt(6000*x)+'%']);
  rows.push(['Сеть','network',power],['Проверки','review',power]);
  if(cols.some(c=>c[2].load!==m.load))rows.push(['Нагрузка','load',power]);
  return `<table class="auditTable" aria-label="Прогноз при текущих настройках">
   <thead><tr><th scope="col">Прогноз</th>${cols.map(([name,tone])=>'<th scope="col" class="'+tone+'">'+name+'</th>').join('')}</tr></thead>
   <tbody>${rows.map(([name,key,format])=>'<tr data-metric="'+key+'"><th scope="row">'+name+'</th>'+
    cols.map(([,tone,data])=>'<td class="'+tone+(data[key]!==p.current[key]?' changed':'')+'">'+format(data[key])+'</td>').join('')+'</tr>').join('')}</tbody>
  </table>`;
 }
 function consequences(g,m){
  const factor=g.factor||1;
  if(m.audit)return (m.isolated?'Аренда вернётся':'Обучение продолжится')+' через '+time(m.audit/factor)+' при ×'+factor+'.';
  if(R.orbitOnly(m))return 'Спутники поддерживают ядро. Земля вернётся в сеть через '+time(m.orbitLeft/factor)+' при ×'+factor+'.';
  if(R.has(m,'O'))return 'При 100% спутники продолжат расчёты без Земли. Наземные центры отключатся на '+time(120/factor)+' при ×'+factor+'.';
  const base=R.own(m),min=R.minimum(m);
  const own='Свои мощности · '+base+' из '+min+'. ';
  const event=m.crisis?'При отключении ': 'При 100% на ответ будет 30 с. ';
  if(base<min)return own+(m.crisis?'Сейчас отключение приведёт к поражению.':event+'Без своего ядра отключение приведёт к поражению.');
  return own+event+(m.crisis?'ядро':'Ядро')+' выживет, но на перезапуск уйдёт '+time(120/factor)+' при ×'+factor+'.';
 }
 function open(g,{dialog,done,tests,orbit}){
  const p=AlarmPreview.preview(g);
  if(!p)return;
  const m=g.bots[g.player],factor=g.factor||1;
  const canTest=!R.reserveReason(g,{...m,load:5},'audit');
  const canOrbit=m.level===6&&!R.has(m,'O')&&R.available(m,'O')&&m.points>=R.cost(m,'O')&&!m.audit;
  const channel=R.online(m);
  const warning=m.crisis||m.worry>=90?'critical':m.worry>=70?'cut':m.worry>=40?'check':'calm';
  const network=m.worry>=70&&!R.offline(m)&&m.netPower?
   (channel?'Каналы связи сохраняют '+Math.round(channel*100)+'% наземной мощности.':'Наземные линии отключены.'):'';
  const next=p.next?({40:'40% · начнутся проверки',70:'70% · отключат интернет',90:'90% · ужесточат ограничения'})[p.next.worry]:'';
  const note=p.after?'После проверки или экспертизы.':'';
  const info=(R.has(m,'S')&&m.sim<1?'¹ За минуту при ×1. ':'')+note;
  const testsTitle=m.reserveTask?R.reserveJobs[m.reserveTask.kind].name+' · управление задачей':'Открытые тесты · −'+R.reserveJobs.audit.amount+' тревоги в фоне';
  const testsAllowed=canTest||m.reserveTask&&R.loadActive(g);
  const title=m.crisis?'До отключения · '+time(m.crisis):'Тревога общества';
  dialog(title,`<section class="alarmReport ${warning}">
   <div class="alarmState">
    <div class="alarmHeading"><b>${percent(m.worry)}</b><strong>${status(m)}</strong></div>
    <div class="alarmGauge" aria-hidden="true" style="--level:${Math.max(0,Math.min(100,m.worry))}%">
     <div></div><i></i><span style="left:40%">40</span><span style="left:70%">70</span><span style="left:90%">90</span><span style="left:100%">100</span>
    </div>
    ${m.cause?'<div class="alarmCause"></div>':''}
   </div>
   <div class="alarmProjection">
    ${forecast(m,p)}
    ${info?'<small>'+info+'</small>':''}
   </div>
   <div class="alarmEffects">
    ${network?'<div>'+network+'</div>':''}
    ${next?'<div class="alarmNext">Риск при '+next+'</div>':''}
    <div class="alarmVerdict">${consequences(g,m)}</div>
   </div>
   <div class="alarmChoices">
    ${p.canOpen?`<div class="alarmBoth">
      <button id="publicAudit" type="button"><strong>Открытая проверка</strong><span>Стоп на ${time(p.delay)} · 0 очк.</span></button>
      <button id="fastAudit" type="button" ${p.canPay?'':'disabled'}><strong>Экспертиза · ${p.price} очк.</strong><span>${p.canPay?'Без паузы · остаток '+(p.points-p.price):'Доступно очков · '+p.points}</span></button>
     </div>
     <small>При ×${factor} проверка остановит только тебя.</small>`:
     m.audit?'':'<div class="alarmLock">'+(g.scenario?.id==='orbit'?'В этом сценарии проверки недоступны.':'Проверка и экспертиза доступны от 30% тревоги.')+'</div>'}
    ${testsAllowed?'<button type="button" id="alarmTests">'+testsTitle+' →</button>':''}
    ${canOrbit?'<button type="button" id="alarmOrbit">Орбитальная модель · '+R.cost(m,'O')+' очк. →</button>':''}
    <small class="alarmPause">Время остановлено до закрытия окна.</small>
   </div>
  </section>`);
  const root=document.querySelector('.alarmReport'),modal=root.closest('dialog');
  modal.scrollTop=0;
  if(m.cause)root.querySelector('.alarmCause').textContent=m.cause;
  function bind(key,fn){
   const b=root.querySelector('#'+key);
   if(b)b.onclick=()=>{if(b.isConnected&&modal.open&&!b.disabled)fn()};
  }
  bind('publicAudit',()=>{if(p.canOpen&&R.lowerAlarm(g,m,false))done('success')});
  bind('fastAudit',()=>{if(p.canPay&&R.lowerAlarm(g,m,true))done('success')});
  function inspect(fn){
   fn();
   const body=document.getElementById('modalBody');
   if(root.isConnected||!modal.open)return;
   const back=document.createElement('button');
   back.className='minor';back.id='backToAlarm';back.textContent='← Вернуться к тревоге';
   back.onclick=()=>{if(back.isConnected&&modal.open)open(g,{dialog,done,tests,orbit})};
   body.append(back);
  }
  bind('alarmTests',()=>inspect(tests));
  bind('alarmOrbit',()=>inspect(orbit));
 }
 window.AlarmView=Object.freeze({open});
})();

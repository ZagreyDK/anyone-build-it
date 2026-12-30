'use strict';
(()=>{
 const R=window.Race,B=window.OrbitRhythm;
 const get=id=>document.getElementById(id);
 const pad=get('impulsePad'),name=get('impulseName'),cost=get('impulseCost');
 const button=get('limitButton'),label=get('limitLabel'),core=get('coreTap');
 const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
 const number=x=>x.toFixed(2).replace('.',',');
 const percent=x=>number(Math.floor(x*100+1e-8)/100)+'%';
 const current=get('driveNow'),after=get('driveNext'),preview=get('ratePreview');
 function meter(m,available){
  if(get('activities').inert||get('run').hidden)return;
  const max=R.boostCap(m),now=R.boost(m);
  const future=available?R.impulseForecast(m):null;
  const label=' / '+Math.round(100*max)+'%';
  set(get('boostCap'),label);
  current.style.transform='scaleX('+now/max+')';
  after.style.transform='scaleX('+(future&&future.rate?future.boost/max:0)+')';
  preview.hidden=!future;
  if(!future)return;
  const x=R.rate(m),y=future.rate;
  const effect=number(x)===number(y)?'same':y<x?'loss':'gain';
  if(preview.dataset.effect!==effect)preview.dataset.effect=effect;
  const value=y?'×'+number(y):'стоп';
  set(get('rateNext'),value);
  const hint=y?'Скорость после одного импульса '+value:'Следующий импульс остановит обучение';
  if(preview.title!==hint){
   preview.title=hint;preview.setAttribute('aria-label',hint);
  }
 }
 const title=(m,n)=>({40:'Проверки',70:'Без интернета',90:'Запреты',100:R.has(m,'O')?'На орбиту':'Отключение'})[n];
 function paint(m,q,caption,inactive){
  meter(m,!inactive&&!q.blocked);
  const level=q.threshold,blocked=q.blocked&&!inactive;
  const state=inactive?'idle':blocked?'blocked':!q.remaining?'danger':q.remaining<B.goal?'near':'idle';
  if(pad.dataset.state!==state)pad.dataset.state=state;
  if(button.dataset.limit!==String(q.limit)){
   button.dataset.limit=q.limit;
   const description='Лимит тревоги от импульсов · '+(q.limit?q.limit+'%':'выключен');
   button.title=description;
   button.setAttribute('aria-label',description);
   set(label,q.limit?q.limit+'%':'Лимит');
  }
  const main=blocked?'Лимит '+q.limit+'%':caption;
  const risk='Тревога +'+number(q.cost);
  const warning=title(m,level)+' · '+level+'%';
  const sub=inactive?'':blocked?'Измени лимит':state==='danger'?warning:
    state==='near'?'Запас до '+level+'% · '+q.remaining:risk;
  set(name,main);set(cost,sub);cost.hidden=!sub;
  const hint=inactive?caption:blocked?'Импульсы остановлены лимитом '+q.limit+'%. Измени лимит или снизь тревогу.':
    risk+' за нажатие. '+(q.remaining?'До '+level+'% можно дать ещё '+q.remaining+' имп.':'Следующее нажатие · '+warning);
  if(core.getAttribute('aria-description')!==hint)core.setAttribute('aria-description',hint);
 }
 function open(g,dialog,apply,relief){
  const m=g.bots[g.player],q=R.impulseInfo(m);
  const future=R.impulseForecast(m);
  const status=!future?'Сейчас импульсы недоступны.':
   q.blocked?'Лимит '+q.limit+'% блокирует импульсы. Обучение идёт.':
   !q.remaining?'Следующий импульс · '+title(m,q.threshold).toLowerCase()+' при '+q.threshold+'%.':
   'Новая серия из '+B.goal+' точных нажатий добавит '+number(B.goal*q.cost)+' п. п. тревоги.';
  const row=n=>'<button type="button" class="cutoff" data-cutoff="'+n+'" aria-pressed="'+(q.limit===n)+'">'+
   '<i aria-hidden="true"></i><b>'+n+'%</b><span>'+title(m,n)+'</span><strong>'+R.impulsesBefore(m,n)+'</strong></button>';
  dialog('Лимит тревоги',`
   <section id="limitPanel">
    <div class="impulseProjection ${q.blocked||!q.remaining?'caution':''}">
     <div><span>${!future?'Тревога':q.blocked?'Прогноз без лимита':'Один импульс'}</span><b>+${number(q.cost)} п. п.</b></div>
     <strong>${percent(m.worry)}${future?' → '+percent(q.next):''}</strong>
     <div class="alarmTrack" aria-hidden="true"><i style="width:${m.worry}%"></i>${R.alarmLevels.map(n=>'<b class="'+(q.limit===n?'chosen':'')+'" style="right:'+(100-n)+'%"></b>').join('')}</div>
     ${future?'<div class="impulseRate">Темп обучения <b>×'+number(R.rate(m))+' → ×'+number(future.rate)+'</b></div>':''}
     <span>${status}</span>
    </div>
    <div class="cutoffHead"><b>Выбери порог</b><span>Запас нажатий</span></div>
    <div class="cutoffs">${R.alarmLevels.map(row).join('')}
     <button type="button" data-cutoff="0" aria-pressed="${!q.limit}" class="cutoff"><i aria-hidden="true"></i><span>Без лимита</span></button>
    </div>
    <small>Перед порогом остановятся только импульсы. Запас указан без учёта других изменений тревоги.</small>
   </section>
   ${m.worry>=30&&!m.audit&&g.scenario?.id!=='orbit'?'<button class="minor" id="limitRelief">Снизить тревогу →</button>':''}`);
  const root=get('limitPanel');
  for(const option of root.querySelectorAll('[data-cutoff]')){
   option.onclick=()=>{if(R.setImpulseLimit(g,Number(option.dataset.cutoff)))apply()};
  }
  if(get('limitRelief'))get('limitRelief').onclick=relief;
  root.closest('dialog').scrollTop=0;
 }
 window.ImpulseLimit=Object.freeze({paint,open});
})();

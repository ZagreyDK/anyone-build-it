'use strict';
(()=>{
 const Press=window.Bulletins,forecast=window.PressForecast,by=id=>document.getElementById(id);
 const number=(x,d=2)=>Number(x||0).toFixed(d).replace('.',',');
 const rate=v=>'×'+number(v);
 const time=t=>Math.max(0,Math.ceil(t))+' с';
 const same=(a,b)=>a===b?a:a+' → '+b;
 function change(before,after){
  if(after.orbit>0&&after.worry<before.worry&&before.worry>=90&&after.orbit!==before.orbit)
   return ['orbit','100% · переход на орбиту. Расчёты продолжаются на спутниках.'];
  if(after.crisis>0)return ['critical',after.independent?'До отключения 30 с. Восстановление на своих мощностях займёт ещё 120 с при ×1.':'До отключения 30 с. Без снижения тревоги возможно поражение.'];
  if(before.worry<90&&after.worry>=90)return ['risk','Запреты · новое ограничение темпа'];
  if(before.worry<70&&after.worry>=70)return ['risk',before.power&&after.power===0?'Санкции · отключение дата-центров':'Санкции · отключение интернета'];
  if(before.worry<40&&after.worry>=40)return ['risk','Начало общественных проверок'];
  if(before.worry>=70&&after.worry<70)return ['good','Санкции снимаются'];
  if(before.worry>=90&&after.worry<90)return ['good','Запреты сняты. Санкции остаются.'];
  if(before.worry>=40&&after.worry<40)return ['good','Общественные проверки прекращаются'];
  return [after.worry>before.worry?'rise':after.worry<before.worry?'drop':'neutral',''];
 }
 function impact(before,after){
  const [tone,note]=change(before,after);
  const a=before.worry,b=after.worry,peak=tone==='orbit'?100:b;
  const worry=tone==='orbit'?a+' → 100 → '+b:same(a,b);
  const row=(name,from,to,format=String)=>`<span class="impactRow"><span>${name}</span><b>${same(format(from),format(to))}</b></span>`;
  return `<span class="pressImpact" data-state="${tone}">
    <span class="impactRow"><span>Тревога</span><b>${worry}%</b></span>
    <span class="impactScale" aria-hidden="true" style="--level:${Math.min(a,peak)}%;--change:${Math.abs(peak-a)}%"><i></i><i></i></span>
    ${row('Темп',before.rate,after.rate,rate)}
    ${before.power||after.power?row('Мощность сети',before.power,after.power):''}
    ${before.sim!=null||after.sim!=null?row('Расчёт, п. п./мин',before.sim,after.sim,number):''}
    ${note?'<span class="impactNote">'+note+'</span>':''}
   </span>`;
 }
 const canRead=s=>s&&['worry','rate','points','charge','power'].every(key=>Number.isFinite(s[key]));
 function receipt(article){
  const {before,after}=article.impact||{};
  if(!canRead(before)||!canRead(after))return '';
  return `<section class="pressReceipt"><b>В момент решения</b>
   <div class="pressCosts"><span>Очки ${same(before.points,after.points)}</span><span>Запас ${same(before.charge,after.charge)}</span></div>
   ${impact(before,after)}</section>`;
 }
 function choice(m,o,p,before){
  const e=Press.effect(m,o);
  const locked=m.audit||m.crisis?'Обучение остановлено':m.points+e.points<0?
   'Не хватает очков · нужно '+(-e.points):'Нужно больше '+(-e.charge)+' ед. запаса';
  const costs=Press.changes({...e,worry:0});
  const price=e.points||e.charge?costs:o.charge>0?'Запас уже полон':'Без затрат';
  const relief=!p.possible&&e.worry<0?'<small>Тревога '+before.worry+' → '+(before.worry+e.worry)+'%</small>':'';
  return `<button type="button" class="pressOption" data-pick="${o.key}" ${p.possible?'':'disabled'}>
    <strong>${o.label}</strong><span class="pressPrice">${price}</span>
    ${p.possible?impact(before,p.after):'<span class="pressLocked">'+locked+'</span>'}
    ${relief}
    ${o.note?'<small>'+o.note+'</small>':''}
   </button>`;
 }
 function decisions(g,article){
  const m=g.bots[g.player],p=forecast.read(g);
  if(!p)return '';
  const choices=Press.content(g,article).options.map((o,i)=>choice(m,o,p.options[i],p.before)).join('');
  const school=article.kind==='school',lens=Press.lens;
  const possible=school&&m.charge>lens.stake&&!m.audit&&!m.crisis;
  return `<div class="wireBudget"><span>${m.points} очк.</span><span>Запас ${m.charge}</span><span>Тревога ${p.before.worry}%</span></div>
   <div class="pressChoices">${choices}</div>
   ${school?`<button type="button" id="pressLens" ${possible?'':'disabled'}><svg aria-hidden="true" viewBox="0 0 32 32"><path d="M7 12 23 5l4 10-17 5ZM8 15l-5 2 1 4 5-2m6 0-5 10m5-10 6 10m-6-10v9M21 4l5 13"/></svg><span><b>Настроить телескоп</b><small>${possible?'Оптика · успех −'+lens.cost+' запаса, срыв −'+lens.stake:m.audit||m.crisis?'Обучение остановлено':'Нужно хотя бы '+(lens.stake+1)+' запаса'}</small></span><i>›</i></button>`:''}`;
 }
 function show(g,entry,fromList,{dialog,modal,answer,back,lens}){
  const m=g.bots[entry.id],text=Press.content(g,entry),live=Press.pending(g)===entry;
  const incident=entry.kind==='incident',day=Press.day(entry.at);
  const banner=window.PressArt.banner(entry.kind);
  const date='День '+day+' · '+Press.places[m.id];
  const story=incident?`<div class="wireAnxiety"><div class="row"><span>Тревога общества</span><strong>${entry.before} → ${entry.orbit?'100 → ':''}${entry.after} из 100</strong></div>
    <div class="wireScale"><i style="width:${entry.before}%"></i><b style="width:${Math.max(0,(entry.orbit?100:entry.after)-entry.before)}%"></b></div>
    ${entry.orbit?'<p>При отключении Земли модель перешла на спутники.</p>':''}</div>`:
    live?decisions(g,entry):'<div class="wireResult"></div>'+receipt(entry);
  dialog(incident?'Экстренные новости':live?'Сводка дня':'Архив сводок',`<article class="wireStory ${incident?'pressAlert':''}" style="--ink:${Race.colors[m.id]}">
    <div class="wireMeta"><span>${date}</span><b>${Race.labs[m.id]}</b></div>
    ${banner}
    <h3>${text.title}</h3>
    <p class="wireText"></p>
    ${story}
   </article>
   <div class="wireFooter">${live?`<small>После паузы останется ${time(entry.left)}. Пропуск без штрафа.</small>`:''}
   <button id="wireBack" class="minor">${fromList?'← Все сводки':live?'Решить позже':'Продолжить'}</button></div>`);
  const body=by('modalBody');
  body.querySelector('.wireText').textContent=text.story;
  if(body.querySelector('.wireResult'))body.querySelector('.wireResult').textContent=entry.result||'Без ответа';
  for(const button of body.querySelectorAll('[data-pick]'))button.onclick=()=>answer(button.dataset.pick);
  if(by('pressLens'))by('pressLens').onclick=lens;
  by('wireBack').onclick=back;
  modal.scrollTop=0;
 }
 function briefing(g,{dialog,modal,back,play}){
  const p=forecast.telescope(g);
  if(!p)return;
  const lens=Press.lens,duration=FocusGame.duration(8,Race.has(g.bots[g.player],'12'));
  dialog('Настройка телескопа',`<section class="lensPlan">
   <p>Проведи луч через два кристалла к золотому кольцу. Если точно настроить телескоп, учёным понадобится меньше времени на обработку снимков.</p>
   <div class="lensResults">
    <section><strong>Успех · −${lens.cost} запаса</strong>${impact(p.before,p.win)}<small>Учёные бесплатно помогут с проверкой.</small></section>
    <section><strong>Срыв · −${lens.stake} запаса</strong>${impact(p.before,p.loss)}<small>Помощи на проверке не будет.</small></section>
   </div>
   <p>Одна попытка. На старте спишется ${lens.stake} единиц запаса. За успех вернут ${lens.stake-lens.cost}. Выход и перезагрузка после старта считаются срывом.</p>
   <div class="lensActions"><button id="lensBack" class="minor">К сводке</button><button id="lensStart" class="action">Начать · ${duration} с</button></div>
   </section>`);
  by('lensBack').onclick=back;by('lensStart').onclick=play;modal.scrollTop=0;
 }
 function game(g,dialog,modal,finish){
  dialog('Телескоп обсерватории',`<section class="pressOptic">
   <p>Сдвигай зеркала по рельсам. Проведи луч через оба кристалла к кольцу.</p>
   <div id="field"></div>
   <button id="lensAbort" class="minor">Прервать без возврата запаса</button>
  </section>`,true);
  modal.scrollTop=0;
  GameSound.mode(true,true);
  const field=by('field'),exit=by('lensAbort');
  const cancel=FocusGame.start(field,8,Race.has(g.bots[g.player],'12'),(ok,reason)=>{
   exit.disabled=true;field.inert=true;
   if(ok)field.classList.add('aligned');
   GameSound.cue(ok?'success':'fail');
   finish(ok,reason);
  });
  TraceBoard.control(exit,cancel);
 }
 function result(entry,ok,reason,{dialog,modal,back}){
  dialog(ok?'Комета в объективе':'Наблюдение прервано',`<section class="lensResult">
   ${window.PressArt.banner('school')}
   <p>${ok?'Снимки готовы. При следующей проверке астрономы бесплатно опубликуют независимый отчёт.':reason+' Обсерватория не успела получить снимки.'}</p>
   <b class="wireResult"></b>${receipt(entry)}
   <button class="minor" id="lensDone">Продолжить</button>
  </section>`);
  by('modalBody').querySelector('.wireResult').textContent=entry.result;
  by('lensDone').onclick=back;modal.scrollTop=0;
 }
 window.PressView=Object.freeze({show,briefing,game,result});
})();

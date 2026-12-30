'use strict';
(function(){
 const R=window.Race,N=window.GameGrid,P=window.Counterplay;
 const get=id=>document.getElementById(id);
 const me=g=>g.bots[g.player],sec=n=>Math.ceil(n)+' с';
 const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
 const points=n=>'<span class="cpPoints">'+n+icon('point')+'</span>';
 const worry=m=>Math.floor(m.worry)+'%';
 const rate=m=>R.rate(m)?'×'+R.rate(m).toFixed(2).replace('.',','):'стоп';
 const names=edges=>edges.map(e=>N.at(e.id).city).join(', ');
 const compare=(label,a,b)=>'<div class="cpCompare"><span>'+label+'</span><strong>'+a+' <i>→</i> '+b+'</strong></div>';
 const title={case:'Тревога',version:'Запас ядра',capacity:'Мощности',center:'Центры в сети'};
 function value(g,kind){
  const m=me(g);
  return kind==='case'?worry(m):kind==='version'?m.charge:kind==='capacity'?R.total(m):m.links.length;
 }
 function summary(g){
  const m=me(g),t=g.threat;
  if(t.kind!=='case')return R.moves[t.kind].name+' · '+R.impact(g);
  const target=Math.min(100,m.worry+R.stakes(g).alarm);
  const suffix=target<100?'':R.has(m,'O')?' · на орбиту':' · риск отключения';
  return 'Жалоба · тревога '+worry(m)+' → '+Math.floor(target)+'%'+suffix;
 }
 function danger(g,future){
  if(!future)return '<div>Условия изменились. Закрой окно для обновления.</div>';
  const t=g.threat,m=me(g),f=me(future),rival=g.bots[t.from],other=future.bots[t.from];
  const duration=sec(120/Math.min(g.factor,15)),kind=t.kind;
  let detail='',warnings='';
  if(kind==='center'){
   const lost=m.links.filter(e=>!N.owns(f,e.id));
   detail='К '+rival.name+' перейдёт контракт на центр «'+N.at(t.center).city+'».';
   const rest=lost.filter(e=>e.id!==t.center);
   if(rest.length)warnings='Обрыв связи — '+names(rest)+'. На восстановление будет '+sec(future.outage.left)+'.';
  }else if(kind==='version'){
   detail=rival.name+' получит старую версию и '+(other.points-rival.points)+' очк. Запас вернётся по мере обучения.';
  }else if(kind==='capacity'){
   detail='На '+duration+' '+rival.name+' заберёт '+R.stakes(g).units+' ед. мощности. Штраф к темпу −'+R.stakes(g).loss+'%.';
  }else if(f.crisis){
   warnings=R.own(f)<R.minimum(f)?'Если не снизить тревогу, через '+sec(f.crisis)+' тебя отключат. Для выживания нужно '+R.minimum(f)+' ед. мощности, у тебя '+R.own(f)+'.':
    'Через '+sec(f.crisis)+' ядро перейдёт на своё питание. Перезапуск займёт '+sec(120/g.factor)+'.';
  }else if(R.orbitOnly(f)&&!R.orbitOnly(m)){
   warnings='При 100% модель уйдёт на спутники. Земля отключится на '+sec(120/g.factor)+'.';
  }else if(f.worry>=100&&f.audit){
   warnings='Проверка идёт. После неё при 100% тревоги начнётся отключение.';
  }else if(m.worry<70&&f.worry>=70){
   warnings='Люди отключат интернет.';
   if(R.connectedPower(m)>R.connectedPower(f))warnings+=' Мощность сети снизится с '+R.connectedPower(m)+' до '+R.connectedPower(f)+'.';
  }else if(kind==='case'){
   detail='Штраф к темпу −'+R.stakes(g).loss+'% на '+duration+'. Тревога останется повышенной.';
  }
  if(m.reserveTask&&R.reserveUnits(f)<R.reserveUnits(m)){
   const name=R.reserveJobs[m.reserveTask.kind].name;
   warnings+=(warnings?' ':'')+'Задача «'+name+'» '+(R.reserveUnits(f)?'получит только '+R.reserveUnits(f)+' ед. мощности.':'встанет на паузу.');
  }
  const metrics=compare(title[kind],value(g,kind),value(future,kind))+compare('Темп обучения',rate(m),rate(f));
  const foe=kind==='center'?'':rival.name+' получит +'+other.contest+'% к темпу на '+duration+'.';
  return `<section class="cpRisk" data-crisis="${!!f.crisis}">
   <div class="cpCaption">Если уступить, проиграть или не ответить</div>
   <div class="cpMetrics">${metrics}</div>
   ${warnings?'<div class="cpUrgent">'+warnings+'</div>':''}
   <div class="cpNote">${detail} ${foe}</div>
   </section>`;
 }
 function heading(g){
  return '<div class="cpHead"><b style="color:'+R.colors[g.threat.from]+'">'+R.labs[g.threat.from]+'</b><span>'+icon('stopTime')+' Пауза · на ответ '+sec(g.threat.left)+'</span>'+points(me(g).points)+'</div>';
 }
 function warning(g,challenge,offers,receipt){
  const m=me(g),speed=Math.min(g.factor,15),duration=sec(120/speed),defense=sec(45/speed);
  const price=R.defensePrice(g);
  return `<div class="contestView">
   ${heading(g)}
   ${receipt?'<div class="cpReceipt" role="status">'+receipt+' · выбери ответ</div>':''}
   ${danger(g,P.forecast(g))}
   ${offers.length?'<button type="button" id="prepOpen">'+icon('shield')+'<b>Подготовиться</b><span>Контрмеры · '+offers.length+' →</span></button>':''}
   <button id="counter" class="action">Пройти испытание<small>${challenge} · за победу +20% на ${duration}</small></button>
   <div class="cpActions">
    <button id="guard" class="minor">Защититься<small>Темп −20% на ${defense}</small></button>
    <button id="pay" class="minor" ${m.points<price?'disabled':''}>Снять угрозу<small>${points(price)} из ${m.points}</small></button>
   </div>
   <div class="cpLast">
    ${!g.scenario&&R.pactOffer(g,g.threat.from).allowed?'<button class="minor" type="button" aria-haspopup="dialog" id="counterPact">Пакт · 1 очко ›</button>':''}
    <button id="yieldLab" class="minor">Уступить</button>
   </div>
  </div>`;
 }
 function measure(g,offer){
  const m=me(g),a=me(offer.after),r=me(offer.risk||offer.after),t=g.threat;
  const price=compare('Очки развития',m.points,a.points);
  const description=offer.steps.length?offer.steps.map(s=>R.skills[s.key].name).join(' → '):'';
  const explain=offer.id==='audit'?'Снизит тревогу без остановки обучения.':
   offer.city!=null?'Спутники сохранят связь с веткой «'+N.at(offer.city).city+'», даже если контракт выше по сети будет потерян.':
   R.skills[offer.id].desc;
  const initial=P.forecast(g),old=me(initial);
  let impact='',note='';
  if(!offer.risk){
   note='Копирование сорвётся сразу. Дополнительный ответ не потребуется.';
  }else if(t.kind==='center'){
   const kept=r.links.filter(e=>!N.owns(old,e.id));
   impact=compare('Доступная мощность сети',R.connectedPower(old),R.connectedPower(r));
   note='Под защитой — '+names(kept)+'. Резерв не защищает сам центр «'+N.at(t.center).city+'».';
  }else{
   impact=compare(title[t.kind],value(initial,t.kind),value(offer.risk,t.kind));
   if(t.kind==='version')impact+=compare('Очки сопернику',R.stakes(g).points,R.stakes(offer.after).points);
   if(t.kind==='capacity')impact+=compare('Потеря мощности',R.stakes(g).units,R.stakes(offer.after).units);
   if(t.kind==='case'){
    if(old.crisis&&!r.crisis)note='Угроза отключения из-за этой жалобы снята.';
    else if(r.crisis)note='Даже после подготовки эта жалоба приведёт к отключению.';
   }
  }
  const warning=offer.risk?'После подготовки нужно ещё ответить сопернику.':'';
  return `<div class="cpPreview">
    ${description?'<div class="cpTrail">'+description+'</div>':''}
    <div class="cpNote">${explain}</div>
    ${price}
    ${a.worry!==m.worry?compare('Тревога сейчас',worry(m),worry(a)):''}
    ${impact?'<div class="cpCaption">Итог уступки до и после подготовки</div>'+impact:''}
    ${note?'<div class="cpNote">'+note+'</div>':''}
   </div>
   ${warning?'<div class="cpPending">'+warning+'</div>':''}`;
 }
 function prepare(g,offers,dialog,applied,back){
  let selected=offers[0];
  const list=offers.map(o=>`<button type="button" class="cpOption" data-prep="${o.id}" aria-pressed="false">
   <i aria-hidden="true"></i><b>${o.name}</b>${points(o.cost)}</button>`).join('');
  dialog('Контрмеры',`<div class="contestView">${heading(g)}
   <div class="cpList" role="group" aria-label="Выбери меру">${list}</div>
   <div id="prepEffect" aria-live="polite"></div>
   <button id="prepCommit" class="action"></button>
   <button id="prepBack" class="minor">Назад к ответу</button>
  </div>`);
  const root=get('prepEffect'),commit=get('prepCommit');
  const buttons=[...get('modalBody').querySelectorAll('[data-prep]')];
  function select(index){
   selected=offers[index];
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===index)));
   root.innerHTML=measure(g,selected);
   const count=selected.steps.length;
   const action=count?count===1?'Изучить навык':'Изучить '+count+' навыка':selected.id==='audit'?'Провести экспертизу':'Подключить резерв';
   commit.innerHTML=action+' '+points(selected.cost);
  }
  buttons.forEach((b,i)=>b.onclick=()=>select(i));
  select(0);
  get('prepBack').onclick=back;
  commit.onclick=()=>{
   if(!commit.isConnected||!root.closest('dialog').open)return;
   if(P.apply(g,selected))applied(selected);
   else back();
  };
  root.closest('dialog').scrollTop=0;
 }
 window.CounterView=Object.freeze({summary,warning,prepare});
})();

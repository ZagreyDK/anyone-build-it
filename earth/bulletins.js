'use strict';
(function(){
 // Расписание новостей хранится отдельно от случайных ходов ИИ.
 const names={school:'Очередь на вычисления',incident:'Первая кровь',council:'Кто проверяет ответы?',lights:'Свет в окнах'};
 const places=['Сан-Франциско · США','Бостон · США','Остин · США','Ханчжоу · Китай'];
 const day=t=>1+Math.floor(t/120);
 function init(g){
  if(g.press||g.scenario)return;
  const seed=g.seed>>>0;
  const queue=[
   ['school',480+seed%120],
   ['incident',1560+(seed>>>4)%480],
   ['council',2880+(seed>>>8)%480],
   ['lights',5160+(seed>>>12)%720]
  ].filter(([kind,due])=>due>=g.t&&(kind!=='incident'||seed%5<3));
  g.press={queue,archive:[],pick:(seed>>>9)%4};
 }
 function pending(g){return g.phase==='race'?g.press?.archive.find(a=>a.left>0):null}
 const accepted=(g,k)=>g.press.archive.some(a=>a.kind===k&&a.choice==='open');
 function content(g,a){
  const who=g.bots[a.id].name;
  if(a.kind==='incident')return {
   title:names.incident,
   story:`Пользователь умер в результате самоубийства. Независимая комиссия впервые назвала ответы ${who} одним из факторов трагедии. Семья погибшего требует объяснений. Регулятор начал проверку.`,
   options:[]
  };
  if(a.kind==='school')return {
   title:names.school,
   story:`Сегодня над Землёй пройдёт редкая комета. Мощности центра заняты обучением ${who}. Астрономы просят одну ночь на обработку снимков.`,
   options:[
    {key:'open',label:'Отдать ночь обсерватории',charge:-10,worry:-6,note:'Учёные бесплатно проверят модель'},
    {key:'keep',label:'Продлить коммерческие контракты',points:1,worry:5}
   ]
  };
  if(a.kind==='council')return {
   title:names.council,
   story:`Городской совет изучает жалобы на ответы ${who}. `+(a.friends?
    'Команда обсерватории помнит ту ночь. Учёные готовы бесплатно повторить проверку и опубликовать результат.':
    'Для независимой проверки нужно оплатить работу экспертов. Разработчики предлагают вместо неё показать новую версию.'),
   options:[
    {key:'open',label:'Опубликовать независимый отчёт',points:a.friends?0:-2,worry:-13,note:'Обогрев квартала обойдётся на 2 очка дешевле'},
    {key:'keep',label:'Показать прототип инвесторам',points:2,worry:8}
   ]
  };
  return {
   title:names.lights,
   story:(a.city?`После подключения центра «${a.city}» `:'После запуска новых серверов ')+`власти предложили использовать тепло серверных залов для обогрева жилого квартала. `+(a.friends?
    'После открытой проверки жители согласились разделить расходы.':'Строительство придётся оплатить целиком.'),
   options:[
    {key:'open',label:'Подключить жилой квартал',points:a.friends?-1:-3,worry:-18},
    {key:'keep',label:'Оставить резерв лаборатории',charge:15,worry:5}
   ]
  };
 }
 function effect(m,o){
  return {
   points:o.points||0,
   charge:Math.min(100-m.charge,o.charge||0),
   worry:Math.min(100-Math.floor(m.worry),Math.max(-Math.floor(m.worry),o.worry||0)),
   possible:m.active&&!m.audit&&!m.crisis&&m.points+(o.points||0)>=0&&m.charge+(o.charge||0)>0
  };
 }
 function changes(e){
  const sign=n=>n>0?'+'+n:'−'+Math.abs(n);
  return [e.points&&sign(e.points)+' очк.',e.charge&&sign(e.charge)+' запаса',e.worry&&'тревога '+sign(e.worry)].filter(Boolean).join(' · ')||'Без изменений';
 }
 function publish(g,dt,alarm,log,grid){
  if(g.scenario||g.phase!=='race')return;
  const p=g.press,me=g.bots[g.player],a=pending(g);
  if(a){
   a.left-=dt/g.factor;
   if(a.left<1e-8){
    a.left=0;a.seen=true;a.result='Срок ответа истёк. Показатели не изменились.';
    log(g,me,names[a.kind]+' · срок ответа истёк');
   }
   return;
  }
  if(!p?.queue.length||p.queue[0][1]>g.t||me.audit||me.crisis||g.outage||g.threat?.stage==='warning')return;
  const [kind,due]=p.queue[0];
  let m=me;
  if(kind==='incident'){
   const eligible=g.bots.filter(b=>b.active&&b.owned['10']&&!b.audit&&!b.crisis&&b.worry<100);
   if(!eligible.length){if(g.t>due+600)p.queue.shift();return}
   m=eligible[p.pick%eligible.length];
  }
  p.queue.shift();
  const item={kind,id:m.id,at:Math.floor(g.t),seen:false};
  if(kind==='incident'){
   item.before=Math.floor(m.worry);
   alarm(g,m,15,names.incident);
   item.after=Math.floor(m.worry);
   if(item.after<item.before&&m.orbitLeft>0)item.orbit=true;
   item.result=`Общественная тревога · ${item.before} → ${item.orbit?'100 → '+item.after+' · переход на орбиту':item.after+' из 100'}`;
  }else{
   item.left=item.duration=Math.max(60,300/g.factor);
   if(kind==='council')item.friends=accepted(g,'school');
   if(kind==='lights'){
    item.friends=accepted(g,'council');
    if(m.links.length)item.city=grid.at(m.links[m.links.length-1].id).city;
   }
  }
  p.archive.unshift(item);
  log(g,m,names[kind]+(item.result?' · '+item.result:''),false);
 }
 function answer(g,key,alarm,log,snapshot){
  if(g.scenario||g.end)return false;
  const a=pending(g);
  if(!a)return false;
  const o=content(g,a).options.find(x=>x.key===key),m=g.bots[a.id];
  if(!o||a.id!==g.player)return false;
  const e=effect(m,o);
  if(!e.possible)return false;
  const before=snapshot(m);
  m.points+=e.points;m.charge+=e.charge;
  if(e.worry>0)alarm(g,m,e.worry,names[a.kind]);
  else if(o.worry<0){m.worry=Math.max(0,m.worry+o.worry);m.cause=names[a.kind]+' · −'+(-e.worry)}
  a.seen=true;a.left=0;a.choice=o.key;
  a.impact={before,after:snapshot(m)};
  const switched=e.worry>0&&before.worry+e.worry===100&&m.orbitLeft>0;
  a.result=o.label+' · '+changes(e)+(switched?' до 100% · переход на орбиту, тревога '+a.impact.after.worry+'%':'');
  log(g,m,a.result);return true;
 }
 // Шанс помочь обсерватории своими силами. Списываем ставку до запуска поля.
 // В сохранении остаётся один завершённый ответ даже при закрытии вкладки.
 const lens=Object.freeze({stake:14,cost:4,relief:6});
 function telescope(g,log,snapshot){
  const a=pending(g),m=g.bots[g.player];
  if(g.end||g.scenario||a?.kind!=='school'||a.id!==g.player||!m.active||m.audit||m.crisis||m.charge<=lens.stake)return null;
  const before=snapshot(m);
  m.charge-=lens.stake;
  a.seen=true;a.left=0;a.choice='interrupted';a.method='telescope';
  a.result='Настройка прервана · −'+lens.stake+' запаса';
  a.impact={before,after:snapshot(m)};
  log(g,m,'Телескоп · на настройку выделено '+lens.stake+' запаса');
  return ok=>{
   if(a.choice!=='interrupted'||g.phase!=='race'||g.end||g.press.archive[0]!==a)return false;
   if(ok){
    m.charge+=lens.stake-lens.cost;
    m.worry=Math.max(0,m.worry-lens.relief);
    const drop=before.worry-Math.floor(m.worry);
    m.cause='Помощь обсерватории · −'+drop;
    a.choice='open';
    a.result='Телескоп настроен · −'+lens.cost+' запаса'+(drop?' · тревога −'+drop:'');
   }else{
    a.choice='failed';
    a.result='Комета ушла из поля зрения · −'+lens.stake+' запаса';
   }
   a.impact.after=snapshot(m);log(g,m,a.result);return true;
  };
 }
 function report(g){
  return (g.press?.archive||[]).slice().reverse().flatMap(a=>{
   const text=content(g,a);
   return [`День ${day(a.at)} · ${places[a.id]} · ${g.bots[a.id].name} · ${text.title}`,text.story,a.result||'Без ответа',''];
  });
 }
 const api={init,content,publish,pending,day,places,names,effect,changes,answer,report,telescope,lens};
 if(typeof module!=='undefined')module.exports=api;else window.Bulletins=Object.freeze(api);
})();

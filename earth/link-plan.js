'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const Grid=node?require('./network.js'):window.GameGrid;
 const Race=node?require('./race.js'):window.Race;

 function pactSeconds(g,owner){
  return g.pact&&owner&&Grid.partners(g,g.player,owner.id)?
   Math.ceil((g.pact.until-g.t)/(g.factor||1)):0;
 }
 // Первой остаётся линия, которую провёл игрок. Нельзя замыкать свою ветку на себя.
 function routes(g,id,via,replace){
  const m=g.bots[g.player],home=Grid.home(m);
  if(!Grid.cities[id])return [];
  const exclude=new Set(Grid.branch(m,id).map(e=>e.id));
  const order=i=>i===via?0:i===home?1:2;
  // Если игрок сам протянул линию из дочернего узла, показываем причину
  // запрета для неё. Другой источник он должен выбрать явно.
  return Grid.sources(m).filter(i=>i!==replace&&(!exclude.has(i)||i===via&&i!==id))
    .map(i=>Grid.quote(g,m,i,id,replace))
    .sort((a,b)=>order(a.via)-order(b.via)||a.km-b.km);
 }
 // Проверяем успешное подключение тем же действием, что и при подтверждении.
 // Историю и журнал не копируем. Расчёт выполняется только при выборе маршрута.
 function forecast(g,q){
  if(!q||q.error)return null;
  const trial={...g,log:[],trend:null,
   network:{...g.network,locks:{...g.network.locks}},
   bots:g.bots.map(bot=>({...bot,links:bot.links.map(link=>({...link}))}))};
  if(!Race.confirmLink(trial,q,'win'))return null;
  const after=trial.bots[g.player];
  const result={power:Race.connectedPower(after),rate:Race.rate(after),worry:after.worry,
   protected:Grid.protectedLinks(after).has(q.id),crisis:!!after.crisis,orbit:Race.orbitOnly(after)};
  if(g.firstOrder&&!g.firstOrder.done){
   const orders=node?require('./first-order.js'):window.FirstOrder;
   result.order=orders.read(trial);
  }
  return result;
 }
 if(node){module.exports={routes,forecast,pactSeconds};return}

 const city=i=>Grid.at(i).city,price=q=>q.fee?q.fee+' очк.':'Бесплатно';
 const signed=n=>n===0?'0':(n<0?'−':'+')+Math.abs(n).toLocaleString('ru-RU');
 const label=(title,value,cls='')=>'<span>'+title+'<strong class="'+cls+'">'+value+'</strong></span>';
 function report(g,q){
  const m=g.bots[g.player],f=forecast(g,q);
  if(!f)return '<div class="netError">'+(q.error||'Маршрут недоступен.')+'</div>';
  const before=Race.connectedPower(m),rate=Race.rate(m);
  const delta=rate?Math.round((f.rate/rate-1)*1000)/10:0;
  const chain=q.via>=0,dep=city(q.via),risk=Math.floor(m.worry)+q.risk;
  // Переход на орбиту при достижении 100% снижает тревогу до 65%.
  const caution=f.crisis?'При 100% обучение остановится. На спасение ядра будет 30 с.':
   risk>=100&&f.orbit?'При 100% модель уйдёт на спутники. Земля отключится на 120 с при ×1.':
   f.orbit?'Наземные центры пока без питания.':
   f.worry>=90?'Запреты ограничивают темп. Интернет отключён.':
   f.worry>=70?'При тревоге от 70% интернет отключён.':
   m.worry<40&&f.worry>=40?'При 40% начинаются проверки. Они замедлят обучение.':'';
  const text=!chain?'Прямая линия из лаборатории. Потеря других центров её не затронет.':
   (q.owned&&m.links.find(e=>e.id===q.id)?.orbit)?'У центра свой резерв. Даже при потере узла «'+dep+'» связь сохранится.':
   'При потере узла «'+dep+'» отключится и '+city(q.id)+'.'+(f.protected?' Резерв выше по сети помогает при блокировке интернета.':'');
  const reserve=Grid.protectedLinks(m).has(q.id)&&!f.protected?'Центр лишится спутникового резерва.':'';
  return '<div class="planFacts">'+label('Мощность сети',before+' → '+f.power,f.power<before?'bad':f.power>before?'good':'')+
    label('Темп обучения',signed(delta)+'%',delta<0?'bad':delta>0?'good':'')+
    label('Тревога',Math.floor(m.worry)+' → '+Math.floor(f.worry)+'%',caution?'bad':'')+'</div>'+
    (f.order?window.FirstView.connection(g,f.order):'')+
    '<div class="planDependency">'+text+'</div>'+
    (reserve||caution?'<div class="netError">'+[reserve,caution].filter(Boolean).join(' ')+'</div>':'');
 }
 function option(q){
  const home=q.via<0;
  return '<button type="button" class="planOption" data-via="'+q.via+'" aria-pressed="false">'+
   '<svg aria-hidden="true" viewBox="0 0 42 20"><circle cx="6" cy="10" r="4"/><path d="M10 10H32"/>'+
   (home?'':'<path d="M21 5 26 10 21 15 16 10Z"/>')+'<path d="M36 5 41 10 36 15 31 10Z"/></svg>'+
   '<span><b>'+city(q.via)+'</b><small>'+(home?'Лаборатория':'Центр')+' · '+q.km+' км</small></span>'+
   '<span><b>'+price(q)+'</b><small>Тревога +'+q.risk+'</small></span><i aria-hidden="true"></i></button>';
 }
 function exchangeList(g,first,dialog,choose,back,study){
  const m=g.bots[g.player],c=first.city,battle=!!first.other;
  const expand=Grid.lineSkills.filter(k=>Race.available(m,k)).sort((a,b)=>Race.cost(m,a)-Race.cost(m,b))[0];
  const ends=Grid.exchangeable(g,m).sort((a,b)=>Grid.at(a.id).units-Grid.at(b.id).units);
  const covered=Grid.protectedLinks(m);
  let varies=false;
  const rows=ends.map(e=>{
   const old=Grid.at(e.id);
   // При санкциях разница паспортных мощностей вводит в заблуждение.
   // Показываем, сколько останется доступно со всеми допустимыми маршрутами.
   const forecasts=routes(g,c.id,first.via,e.id).map(q=>forecast(g,q)).filter(Boolean);
   const powers=[...new Set(forecasts.map(p=>p.power))];
   const low=Math.min(...powers),high=Math.max(...powers),before=Race.connectedPower(m);
   if(powers.length>1)varies=true;
   const output=powers.length?before+' → '+(low===high?low:low+(powers.length===2?' или ':'–')+high):'Нет очков';
   const reserve=e.orbit?' · свой резерв':covered.has(e.id)?' · под защитой':'';
   const order=forecasts.find(f=>f.order)?.order,prev=order&&window.FirstOrder.read(g);
   const mark=order?.done?'<small class="orderGain">Заказ будет выполнен</small>':
    prev&&(e.id===prev.a||e.id===prev.b)?'<small class="orderLoss">Центр заказа</small>':'';
   return '<button class="swapChoice" data-exchange="'+e.id+'">'+
    '<span><b>'+old.city+'</b><small>'+old.units+' ед.'+reserve+'</small>'+mark+'</span>'+
    '<strong class="'+(powers.length&&low>before?'gain':powers.length&&low<before?'loss':'')+'">'+output+'</strong>'+
    '<span aria-hidden="true">›</span></button>';
  }).join('');
  dialog(c.city+' · '+(battle?first.other.name:'замена'),
   '<section id="linkPlan">'+
   '<div class="planHeading"><b>Все линии заняты</b><span>'+m.links.length+' / '+Grid.capacity(m)+'</span></div>'+
   '<div class="swapTarget"><span>Новый центр · '+c.city+'</span><b>'+c.units+' ед.</b></div>'+
   (rows?'<div class="planHeading"><b>Что заменить?</b><span>Мощность сети</span></div>'+
    '<div class="swapList">'+rows+'</div><div class="planDependency">'+
    (battle?'Старый центр останется у тебя до победы в споре.':'Сначала сравни маршруты. Замена требует подтверждения.')+'</div>'+
    (varies?'<small>Разные значения показывают, как мощность зависит от начала линии.</small>':''):
    '<div class="netError">Сейчас нет подходящих центров для замены.</div>')+
   (ends.length<m.links.length?'<small>Нельзя заменить узел, от которого зависят другие центры или за который идёт спор.</small>':'')+
   '</section>'+
   (expand?'<button id="expandNet" class="minor">К навыку «'+Race.skills[expand].name+'» · '+Race.cost(m,expand)+' очк.</button>':'')+
   '<button id="netBack" class="minor">Все центры</button>');
  const root=document.getElementById('linkPlan');
  for(const button of root.querySelectorAll('[data-exchange]'))button.onclick=()=>choose(ends.find(e=>e.id===+button.dataset.exchange));
  if(expand)document.getElementById('expandNet').onclick=()=>study(expand);
  document.getElementById('netBack').onclick=back;
  root.closest('dialog').scrollTop=0;
 }
 function open(g,id,via,dialog,accept,back,study,old=null,relay=null){
  const m=g.bots[g.player],target=Grid.at(id);
  const owner=Grid.owner(g,id),seconds=pactSeconds(g,owner);
  if(seconds){
   dialog(target.city+' · '+owner.name,
    '<section id="linkPlan" aria-label="Временный пакт">'+
    '<div class="planHeading"><b>Пакт</b><span>Осталось '+seconds+' с</span></div>'+
    '<div class="planDependency">Пока действует пакт, вы с партнёром не можете оспаривать центры друг друга.</div>'+
    '</section><button id="netBack" class="minor">Все центры</button>');
   const button=document.getElementById('netBack');
   button.onclick=back;button.closest('dialog').scrollTop=0;
   return;
  }
  const choices=routes(g,id,old?.id===via?old.via:via,old?.id);
  if(!choices.length)return;
  const first=choices[0],battle=first.other&&!first.owned;
  if(first.full)return exchangeList(g,first,dialog,e=>open(g,id,via,dialog,accept,back,study,e),back,study);
  const allBlocked=choices.every(q=>q.error);
  const sameError=allBlocked&&choices.every(q=>q.error===first.error);
  const loss=Math.min(m.charge,Race.has(m,'50')?4:8);
  const context=battle?'При победе '+first.other.name+' потеряет '+first.units+' ед.'+
    (first.cut.length>1?' Ветка отключится.':'')+' При поражении или выходе −'+loss+' запаса ядра'+(old?', «'+city(old.id)+'» останется у тебя.':'.'):
    first.owned?'Меняется входящая линия. Дочерние узлы останутся подключёнными.':'';
  dialog(target.city+' · '+(battle?first.other.name:first.owned?'смена маршрута':old?'замена':'свободный центр'),
   '<section id="linkPlan" aria-label="Маршрут подключения">'+
   (old?'<div class="swapTarget"><span>'+city(old.id)+' → '+target.city+'</span><b>'+Grid.at(old.id).units+' → '+target.units+' ед.</b></div>'+
    (old.orbit?'<div class="netError">При замене резерв «'+city(old.id)+'» снимается без возврата очков.</div>':''):'')+
   '<div class="planHeading"><b>Начало линии</b><span>'+m.points+' очк. · '+(battle?'спор за контракт':'до '+Grid.reach(m)+' км бесплатно')+'</span></div>'+
   '<div class="planRoutes">'+(sameError?option(first):choices.map(option).join(''))+'</div>'+
   '<div class="planResult" aria-live="polite"></div>'+
   (!allBlocked&&context?'<div class="planContext">'+context+'</div>':'')+
   '</section><button id="acceptCenter" class="action"></button>'+
   (relay?'<button id="relayOffer" class="minor" hidden>Через другой центр · 0 очков</button>':'')+
   '<button id="netBack" class="minor">'+(old?'Назад':'Все центры · '+m.links.length+' / '+Grid.capacity(m))+'</button>');
  const root=document.getElementById('linkPlan'),buttons=root.querySelectorAll('[data-via]');
  const confirm=document.getElementById('acceptCenter');
  function select(q){
   for(const b of buttons)b.setAttribute('aria-pressed',String(+b.dataset.via===q.via));
   root.querySelector('.planResult').innerHTML=report(g,q);
   confirm.disabled=!!q.error;
   confirm.textContent=battle?'Оспорить контракт':(old?'Заменить «'+city(old.id)+'»':q.owned?'Переключить линию':'Подключить')+' · '+price(q).toLowerCase();
   confirm.onclick=()=>{if(!q.error)accept(q)};
   if(relay){
    const offer=document.getElementById('relayOffer');
    offer.hidden=!q.fee||!window.RelayPlan.list(g,q.via,id).length;
    if(!offer.hidden&&q.error&&m.points<q.fee)
     root.querySelector('.planResult').textContent='На прямую линию не хватает очков. Можно занять два порта и подключиться через другой центр.';
    offer.onclick=()=>relay(q.via);
   }
  }
  buttons.forEach((b,i)=>b.onclick=()=>select(choices[i]));
  select(first);
  document.getElementById('netBack').onclick=old?()=>open(g,id,via,dialog,accept,back,study):back;
  root.closest('dialog').scrollTop=0;
 }
 window.LinkPlan=Object.freeze({routes,forecast,pactSeconds,open});
})();

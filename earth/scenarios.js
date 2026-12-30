'use strict';
(function(){
 // Этот же файл можно подключить к странице после race.js, network.js и accord.js.
 const node=typeof module!=='undefined'&&module.exports;
 const base=node&&/(?:^|[\\/])earth$/.test(__dirname)?'./':'../Веб/earth/';
 const R=node?require(base+'race.js'):window.Race;
 const N=node?require(base+'network.js'):window.GameGrid;
 const A=node?require(base+'accord.js'):window.Accord;
 const list=Object.freeze([
  {
   id:'outage',title:'Пропала ветка',minutes:4,
   story:'Конкурент забрал Денвер. Сиэтл, Анкоридж и Гонолулу без связи. При санкциях выбери спутник или протяни линию вручную и снизь тревогу.',
   goal:'Верни все три центра до конца аварийного отсчёта. За 4 мин получи от них 24 ед. мощности и заверши ещё один цикл.'
  },
  {
   id:'alarm',title:'Сеть на грани',minutes:5,
   story:'Жалоба уже у регулятора. Из-за санкций центры недоступны. Если люди отключат аренду, собственных мощностей не хватит.',
   goal:'За 5 мин снизь тревогу ниже 40%, верни 30 ед. мощности сети и заверши два цикла.'
  },
  {
   id:'simulation',title:'Модель мира',minutes:5,
   story:'Закончены три ветки. Осталось шестое испытание. Квантовые алгоритмы и модель мира доступны сразу после него.',
   goal:'За 5 мин пройди шестой переход, изучи обе технологии и доведи симуляции до 25%.'
  },
  {
   id:'accord',title:'Последний договор',minutes:3,timed:false,
   story:'Остались два союза равной силы. Оба готовы к переговорам. На решающей встрече одних очков уже недостаточно.',
   goal:'Пройди проверку доверия и подпиши мирный договор. Поглощение сорвёт переговоры.'
  },
  {
   id:'duel',title:'Двойная дуэль',minutes:3,timed:false,
   story:'Начни партию против трёх ИИ. После первого поглощения двое оставшихся объединятся.',
   goal:'Выиграй обе дуэли без договора. У тебя 12 очков на две дуэли. В каждую можно вложить 0, 4 или 8 очков.'
  },
  {
   id:'orbit',title:'На орбите',minutes:2.75,
   story:'До отключения наземных серверов 45 секунд. Симуляции уже идут. У тебя есть 6 очков, чтобы перенести модель на спутники.',
   goal:'Изучи «Орбитальную модель» до отключения. На орбите нажми на ядро для связи с Землёй и дождись прироста симуляций на 1 процентный пункт.'
  }
 ].map(Object.freeze));
 const definition=id=>list.find(x=>x.id===id);
 function requireAction(ok,why){
  if(!ok)throw new Error('Сценарий не подготовлен. '+why);
 }
 // Получаем реальные контрольные точки. Все награды, закупки, претензии,
 // вклады в сеть и решения ИИ проходят через обычные правила игры.
 function networkScene(g,outage){
  const m=g.bots[g.player],route=[2,0,9,10],research=['30','10','31','00','11','12','32'];
  for(let turn=0;turn<900&&!g.end;turn++){
   const t=g.threat;
   if(t?.stage==='warning'){
    if(outage&&t.kind==='center'&&t.center===route[0]&&m.links.length===route.length&&m.worry>=70&&m.points>=N.orbitPrice(m)){
     requireAction(R.respond(g,'lose')&&g.outage?.links.length===3,'Соперник не смог отключить ветку.');
     return;
    }
    if(!outage&&t.kind==='case'&&m.worry>=90&&!m.crisis)return;
    R.respond(g,t.kind==='case'?'lose':'win');
   }
   if(R.ready(m))R.pass(g,m,true);
   const k=research.find(k=>!R.has(m,k)&&R.available(m,k));
   if(k&&m.points>=R.cost(m,k))R.buy(g,m,k);
   if(m.links.length<Math.min(route.length,N.capacity(m))){
    const target=route[m.links.length],from=m.links.at(-1)?.id??N.home(m);
    R.linkCenter(g,from,target,'win');
   }
   R.step(g,5);
  }
  requireAction(false,'Не удалось воспроизвести конфликт в сети.');
 }
 function lateScene(g,id){
  const m=g.bots[g.player],research=['61','23','00','33','34','04','24'];
  for(let turn=0;turn<1400&&!g.end;turn++){
   R.step(g,12);
   if(g.end)break;
   if(g.threat?.stage==='warning')R.respond(g,'win');
   if(m.worry>=65&&!m.audit)R.lowerAlarm(g,m,m.points>=R.auditPrice(m));
   if(R.ready(m)){
    if(id==='simulation'&&m.level===5)return;
    R.pass(g,m,true);
   }
   const need=R.goals(m)[0];
   const next=research.flatMap(k=>k==='00'?[k]:R.path(m,k)).find(k=>R.available(m,k));
   const k=m.level===6?need||next:next||need;
   if(k&&m.points>=R.cost(m,k))R.buy(g,m,k);
   if(m.links.length<Math.min(N.capacity(m),4)&&m.worry<35){
    const c=N.cities.find(c=>{
     const q=N.quote(g,m,N.closest(m,c.id),c.id);
     return !q.other&&!q.error&&!q.fee;
    });
    if(c)R.linkCenter(g,N.closest(m,c.id),c.id);
   }
   if(m.load<40)m.load=Math.min(40,m.load+5*Math.floor(R.free(m)/5));
   if(id!=='simulation'&&R.launch(g)){
    if(id==='duel')return;
    requireAction(A.sign(g,2),'Первый договор не подписан.');
    const q=A.offer(g,1);
    requireAction(q?.last&&q.mandatory&&q.before>=q.lo&&q.before<=q.hi,'Партнёры не достигли паритета.');
    return;
   }
  }
  requireAction(false,'Не удалось подготовить вторую стадию.');
 }
 function create(id){
  const meta=definition(id);
  if(!meta)throw new RangeError('Неизвестный сценарий');
  const g=R.create(0,12);
  // Отметка с самого начала нужна в сборках с дополнительными событиями.
  g.scenario={id:id==='orbit'?'simulation':id};
  delete g.press;
  if(id==='outage'||id==='alarm')networkScene(g,id==='outage');
  else lateScene(g,g.scenario.id);
  const m=g.bots[g.player];
  g.scenario={
   id,start:g.t,deadline:meta.timed===false?null:g.t+60*meta.minutes,
   cycles:R.completed(m),cities:g.outage?.links.map(e=>e.id)??[],
   signed:g.accord?.signed.length??0
  };
  if(id==='duel'){
   m.points=12;
   g.scenario.captures=0;
  }
  if(id==='orbit'){
   requireAction(R.pass(g,m,true)&&['Q','14','S'].every(k=>R.buy(g,m,k)),'Симуляции не запустились.');
   requireAction(!m.crisis&&!m.audit&&!g.threat,'Нельзя начать перенос во время проверки или спора.');
   m.points=6;
   g.factor=1;
   // В этой короткой задаче первое предупреждение не должно заслонять связь с Землёй.
   g.nextRival=Math.max(g.nextRival,g.scenario.deadline+1);
   g.scenario.cut=false;
   g.scenario.uplink=false;
  }
  return g;
 }
 const state=(status,message,progress)=>({status,message,progress:Math.max(0,Math.min(1,progress))});
 const won=message=>state('won',message,1);
 const lost=message=>state('lost',message,0);
 const active=(message,progress)=>state('playing',message,Math.min(.99,progress));
 function check(g){
  const s=g?.scenario;
  if(!s||!definition(s.id))return null;
  const m=g.bots[g.player];
  if(s.id==='duel'){
   if(s.peaceful||g.accord?.signed.length)return lost('Подписан договор. Для победы нужны два поглощения.');
   if(g.end){
    if(!g.end.won)return lost(g.end.msg);
    return s.captures===2&&m.members.length===g.bots.length?
     won('Ты поглотил соперника, а затем и союз двух оставшихся ИИ. Все четыре модели под твоим управлением.'):
     lost('Для победы нужны два поглощения.');
   }
   return s.captures===1?active('Победи объединённый ИИ · 1/2',.5):active('Выбери первого соперника · 0/2',0);
  }
  if(s.id==='accord'){
   if(g.end){
    const signed=g.accord?.signed||[];
    return g.end.won&&signed.length>s.signed&&signed.at(-1).tests.length&&m.members.length===g.bots.length?
     won('Договор подписан. Все четыре модели объединились добровольно.'):
     lost('Переговоры сорваны. Задача требовала добровольного слияния.');
   }
   const partner=g.bots.find(b=>b.active&&b!==m),q=partner&&A.offer(g,partner.id);
   if(!q)return lost('Союз распался до подписания договора.');
   if(q.allowed)return active(q.secured?'Взнос снят. Подпиши договор.':'Подпиши за '+q.cost+' очк. или пройди ещё одну проверку.',.8);
   return active(q.mandatory?'Пройди проверку доверия':'Нужна ещё одна проверка доверия.',q.count ? .5 : 0);
  }
  if(g.end)return lost(g.end.msg);
  if(s.id==='orbit'){
   const deployed=!!R.has(m,'O');
   if(!s.cut){
    const left=Math.max(0,Math.ceil(s.start+45-g.t));
    const task=deployed?'Модель на спутниках':'Изучи «Орбитальную модель»';
    return active(task+' · до отключения '+left+' с',deployed ? .3 : 0);
   }
   if(!deployed)return lost('Наземные серверы отключены. Изучи «Орбитальную модель» в первые 45 секунд.');
   const gain=Math.max(0,m.sim-s.baseline);
   if(g.t<=s.deadline&&s.uplink&&gain+1e-10>=.01)return won('Земля приняла импульс. На спутниках рассчитан ещё 1% симуляций.');
   if(g.t>=s.deadline||!m.orbitLeft)return lost(s.uplink?
    'За время на орбите симуляции не успели продвинуться на 1 процентный пункт.':
    'Связь с Землёй не установлена. Нажми на ядро, пока модель на орбите.');
   const gainText=(Math.floor(gain*10000)/100).toFixed(2).replace('.',',');
   const hint=s.uplink?'Связь есть · прирост '+gainText+' из 1 п. п.':'Нажми на ядро для связи с Землёй';
   return active(hint,.4+(s.uplink ? .3 : 0)+.3*Math.min(1,gain/.01));
  }
  const time=Math.max(0,Math.ceil(s.deadline-g.t));
  const current=(message,fraction)=>active(message+' · '+time+' с при ×1',fraction);
  if(g.t>s.deadline)return lost('Время вышло. Цель не достигнута.');
  const cycles=Math.max(0,R.completed(m)-s.cycles);
  if(s.id==='outage'){
   const cut=g.outage;
   if(cut&&cut.links.some(e=>s.cities.includes(e.id))){
    const restored=s.cities.filter(id=>N.owns(m,id)).length;
    return active((restored?'В сети '+restored+'/3':'Выбери обход')+' · до потери центров '+Math.ceil(cut.left)+' с',.35*restored/s.cities.length);
   }
   if(!s.cities.every(id=>N.owns(m,id)))return lost('Не все три центра остались в твоей сети.');
   // Прибавка от посторонних узлов не считается восстановлением ветки.
   const protectedIds=N.protectedLinks(m);
   const units=m.isolated?0:Math.round(s.cities.reduce((sum,id)=>sum+N.at(id).units*(protectedIds.has(id)?1:R.online(m)),0));
   if(units>=24&&cycles>=1&&!m.audit&&!m.crisis)return won('Три центра вернулись в сеть. Цикл завершён, 24 ед. мощности доступны.');
   const hint=units<24?'Сними санкции или защити ветку спутником':m.audit?'Дождись проверки':'Заверши цикл';
   return current(hint+' · '+units+'/24 ед.',.35+.35*units/24+.3*Math.min(1,cycles));
  }
  if(s.id==='alarm'){
   const power=R.connectedPower(m),calm=m.worry<40;
   if(calm&&power>=30&&cycles>=2&&!m.audit&&!m.crisis)return won('Санкции сняты. Два цикла завершены, сеть работает.');
   const hint=m.crisis?'Спаси ядро':g.threat?.kind==='case'&&g.threat.stage==='warning'?'Ответь на жалобу':
    m.audit?'Идёт проверка':!calm?'Снизь тревогу ниже 40%':'Мощность '+power+'/30';
   return current(hint+' · циклы '+Math.min(cycles,2)+'/2',Number(calm)*.35+Math.min(1,power/30)*.25+Math.min(2,cycles)*.2);
  }
  if(m.sim>=.25&&R.has(m,'S'))return won('Четверть сценариев рассчитана. Модель мира работает.');
  if(m.level<6)return current('Пройди шестое испытание в «Переходе»',0);
  const next=R.path(m,'S')[0];
  if(next)return current('Изучи «'+R.skills[next].name+'»',.2+.1*(R.has(m,'Q')+R.has(m,'14')));
  return current('Симуляции · '+Math.floor(m.sim*100)+'% из 25%',.5+2*m.sim);
 }
 const api=Object.freeze({list,create,check});
 if(node)module.exports=api;else window.Scenarios=api;
})();

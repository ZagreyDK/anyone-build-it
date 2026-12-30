'use strict';
(function(){
 const Press=typeof module!=='undefined'?require('./bulletins.js'):window.Bulletins;
 const Grid=typeof module!=='undefined'?require('./network.js'):window.GameGrid;
 const Cluster=typeof module!=='undefined'?require('./cluster-rules.js'):window.ClusterRules;
 const Orders=typeof module!=='undefined'?require('./first-order.js'):window.FirstOrder;
 const Outage=typeof module!=='undefined'?require('./outage-route.js'):window.OutageRoute;
 const labs=['OpenAxis','AnthroLogic','DeepCortex','DeepTrace'],colors=['#62e9c2','#79baff','#ffc573','#ff827b'];
 const data=[
  ['Ядро','#68d5ff',
   ['Параллелизм','Каждый уровень добавляет 15 п. п. к базовой скорости обучения.'],
   ['Усиление','Каждый уровень повышает предел разгона на 10 п. п.'],
   ['Стабилизация','Разгон держится на 3 с дольше за каждый уровень.'],
   ['Специализация','Снижает минимальную потребность ядра с 40 до 32 единиц мощности.'],
   ['Автонастройка','Автоматически поддерживает половину максимального разгона.']],
  ['Память','#83aaff',
   ['Контекст','Связывает запросы в диалог. +3 п. п. к базовой скорости.'],
   ['Отбор данных','Потери запаса при провале испытания снижаются с 10% до 7%.'],
   ['Долгая память','Даёт ещё 8 секунд в каждом испытании и споре за центр.'],
   ['Перенос навыков','За каждый следующий переход получаешь ещё 2 очка развития.'],
   ['Модель мира','Ускоряет симуляции на 15% и уточняет прогноз. На II стадии можно изучить напрямую.']],
  ['Действия','#b0a1ff',
   ['Разбор цели','Каждый импульс даёт 35% шкалы разгона вместо 25%.'],
   ['Инструменты','Автоматизирует подготовку данных. К базовой скорости +4 п. п.'],
   ['Планирование','Первые 5 единиц нагрузки на проверках освобождаются.'],
   ['Делегирование','Каждый девятый цикл приносит дополнительное очко развития.'],
   ['Автономные опыты','Независимые исследования. К скорости +6 п. п., симуляции +12%.']],
  ['Сеть','#66e3c2',
   ['Аренда узлов','+12 ед. мощности людей. Каждый навык сети даёт место для ещё одного центра.'],
   ['Распределение','+4 п. п. к базовой скорости и +1500 км к дальности бесплатной линии.'],
   ['Резервная линия','Свои мощности +10. При перехвате теряешь 6 ед. и 12% темпа вместо 12 ед. и 25%.'],
   ['Свои центры','Подключает 22 единицы независимых мощностей.'],
   ['Орбитальное ядро','+22 независимые единицы мощности и +2800 км к бесплатной линии. Спутниковый резерв стоит 4 очка вместо 8.']],
  ['Люди','#edcb83',
   ['Пилотные проекты','Партнёры предоставляют 8 ед. мощности. Тревога −5.'],
   ['Обратная связь','За каждое новое поколение тревога растёт на 3 пункта меньше.'],
   ['Объяснимость','Тревога −10. Вдвое меньше тревоги от импульсов и жалоб.'],
   ['Внешний аудит','Тревога −12. Независимая экспертиза стоит 1 очко вместо 2.'],
   ['Консорциум','Даёт 16 ед. мощности. Нагрузка от проверок падает вдвое.']],
  ['Защита','#f3a77f',
   ['Снимки версий','При провале возвращает половину потерянного запаса.'],
   ['Границы доступа','При утечке вдвое меньше потери запаса и выгода соперника.'],
   ['Защита весов','Полностью закрывает доступ соперников к старым версиям.'],
   ['Стенд проверки','При переходе по одной подсказке в «Проводнике», «Лабиринте», «Слиянии» и «Синхронизации». Независимые мощности +8.'],
   ['Резервное ядро','Независимые мощности +10. Сила в финальной гонке +12%.']],
  ['Другие ИИ','#ef92be',
   ['Сравнение версий','Раскрывает планы и прогресс ИИ. На треть больше времени для ответа соперникам.'],
   ['Обмен','Каждый восьмой цикл приносит дополнительное очко развития.'],
   ['Чужая версия','Удваивает бонус при получении старой версии лидера.'],
   ['Союз','Расширяет окно добровольного слияния в финале с ±10 до ±15 п. п.'],
   ['Объединение','В случае поглощения сохраняешь 100% мощностей вместо 75%.']],
  ['Исследования','#c9df92',
   ['Гипотезы','+3 п. п. к базовой скорости.'],
   ['Эксперимент','Эффективность подготовки симуляций +10%.'],
   ['Поиск архитектур','Независимые мощности +6. Открывает путь к архитектуре преемника.'],
   ['Метод обучения','Сокращает стоимость следующих навыков ценой от 4 очков на 1.'],
   ['Рекурсия','Запускает цикл самоулучшения. Симуляции идут на 20% быстрее.']]
 ];
 const skills={};
 data.forEach(([branch,color,...row],r)=>row.forEach(([name,desc],j)=>{
  const id=''+r+j;
  const core=r===0&&j<3;
  const prev=core||!j?[]:id==='03'?['00','01','02']:[''+r+(j-1)];
  skills[id]={id,branch,name,desc,color,prev,level:core?0:[0,0,1,2,4][j],cost:core?1:j+1,max:core?3:1};
 }));

 const comm={branch:'Вне сети',level:2,max:1,color:'#68dfd5',cost:3,prev:['31']};
 skills.acoustic={...comm,id:'acoustic',name:'Акустический канал',desc:'При отключении интернета сохраняет 30% мощности и бонуса темпа центров. Даёт ещё один порт.'};
 skills.thermal={...comm,id:'thermal',name:'Тепловой канал',desc:'При отключении интернета сохраняет 40% мощности и бонуса темпа центров. Вместе со звуком — 70%. Даёт ещё один порт.'};
 skills.Q={id:'Q',branch:'За пределами модели',name:'Квантовые алгоритмы',desc:'Открывает расчёт сценариев будущего.',prev:[],level:6,cost:5,max:1,color:'#c9df92'};
 skills.S={...skills.Q,id:'S',name:'Симуляции',desc:'Запускает расчёт. Для перехода в финал нужны 100% автономности и отдельная команда.',prev:['Q','14'],cost:7};
 skills.O={...skills.Q,id:'O',name:'Орбитальная модель',desc:'Спутники распределяют между собой всю модель. Автономность 100%. Без интернета доступно от 50% сети. При отключении Земли обучение и симуляции продолжаются на орбите.',cost:6,color:'#75dfed'};
 const stages=['Узкая модель','Контекстная модель','Агент','Распределённый ИИ','Исследователь','Архитектор','Самоулучшение'];
 // Внутренние списки задают альтернативы. Остальные условия нужны одновременно.
 const gates=[
  [11,'10',['00','01','02']],
  [26,['21','11','41','51','31','61','71']],
  [43,['12','22','32','42','52','62','72','03']],
  [61,['03','13','23','33','43','53','63','73']],
  [81],
  [104]
 ];
 const branches=data.map((_,i)=>i+'4');
 const budget=72;
 const specialties=m=>branches.filter(k=>has(m,k)).length;
 const required=m=>m.level===5?3:m.level===4?1:0;
 const profiles=[
  ['Вычисления','00 10 01 02 30 60 11 12 31 32 41 43 33 34 04 23 14 54 64'],
  ['Независимость','10 02 40 00 41 50 42 43 30 31 51 52 53 33 34 44 14 23 54'],
  ['Исследования','00 10 70 11 12 20 21 01 50 51 52 53 31 32 33 71 14 23 04 34'],
  ['Обмен знаниями','10 01 60 61 62 00 40 41 20 30 31 32 50 52 53 33 34 63 64 04']
 ];
 const has=(m,k)=>m.owned[k]||0;
 const completed=m=>m.cycle-1;
 const income=(m,n=m.cycle)=>Number(n<=44||n%2===0)+(n%9===0?has(m,'23'):0)+(n%8===0?has(m,'61'):0);
 const cost=(m,k)=>skills[k].cost+(skills[k].max===3?has(m,k):0)-(skills[k].cost>=4?has(m,'73'):0);

 const requirements=(m,k)=>k==='14'&&m.level>=6?[]:skills[k].prev.filter(p=>!has(m,p));
 const foundation=(m,k)=>k!=='Q'&&k!=='S'&&k!=='O'&&!(m.level>=6&&k==='14');
 const price=(m,p)=>p.reduce((sum,k)=>sum+cost(m,k),0);
 const routes=new WeakMap();
 // Сохраняем место под один достижимый маршрут до финала. На выбор
 // веток влияет уже сделанное игроком. Зарезервированные очки не списываются.
 function reserve(m){
  const plan=new Set();
  const add=k=>path(m,k).forEach(p=>plan.add(p));
  if(m.level===0){
   add('10');if(!['00','01','02'].some(k=>has(m,k)))add('00');
  }
  if(own(m)<minimum(m)){
   add('33');
   const after33=own(m)+10*!has(m,'32')+22*!has(m,'33');
   if(after33<minimum(m))add('34');
  }
  if(m.level<6){
   const count=()=>branches.filter(k=>has(m,k)||plan.has(k)).length;
   while(count()<3){
    const paths=branches.filter(k=>!has(m,k)&&!plan.has(k)).map(k=>path(m,k).filter(p=>!plan.has(p)));
    paths.sort((a,b)=>price(m,a)-price(m,b));
    paths[0].forEach(k=>plan.add(k));
   }
   for(let i=Math.max(1,m.level);i<=3;i++){
    const group=gates[i][1];
    if(!group.some(k=>has(m,k)||plan.has(k)))add(group[0]);
   }
  }
  return [...plan];
 }
 function planning(m){
  const old=routes.get(m),key=m.level+'/'+m.spent+'/'+m.last+'/'+(m.firstGrant||'');
  if(old?.key===key)return old;
  const plan=reserve(m),current={key,plan,rest:price(m,plan),allowed:{}};
  routes.set(m,current);return current;
 }
 function fits(m,k){
  if(!foundation(m,k))return true;
  const c=planning(m);
  if(k in c.allowed)return c.allowed[k];
  const left=budget-m.spent-cost(m,k);
  if(left>=c.rest)return c.allowed[k]=true;
  if(left<0)return c.allowed[k]=false;
  const next={...m,owned:{...m.owned,[k]:has(m,k)+1}};
  return c.allowed[k]=price(next,reserve(next))<=left;
 }
 const available=(m,k)=>has(m,k)<skills[k].max&&m.level>=skills[k].level&&!requirements(m,k).length&&fits(m,k)&&!(k==='O'&&m.isolated);
 const duration=m=>120*(1+.07*m.level);
 const minimum=m=>40-8*has(m,'03');
 // Орбитальная копия обеспечивает базовую работу. Дублированная мощность не суммируется.
 const own=m=>Math.max(has(m,'O')*minimum(m),10*has(m,'32')+22*has(m,'33')+22*has(m,'34')+8*has(m,'53')+10*has(m,'54')+6*has(m,'72')+(m.firstGrant==='power'?6:0));
 const orbitOnly=m=>m.orbitLeft>0;
 const offline=m=>m.isolated||orbitOnly(m);
 const online=m=>offline(m)?0:m.worry<70?1:Math.max(.5*has(m,'O'),(3*has(m,'acoustic')+4*has(m,'thermal'))/10);
 const connectedPower=m=>offline(m)?0:Math.round((m.orbPower||0)+((m.netPower||0)-(m.orbPower||0))*online(m));
 const networkBoost=m=>offline(m)?0:Math.round(((m.orbSpeed||0)+((m.netSpeed||0)-(m.orbSpeed||0))*online(m))*10)/10;
 const total=m=>orbitOnly(m)?minimum(m):m.isolated?own(m):74+(m.lease||0)+connectedPower(m)+own(m)+12*has(m,'30')+8*has(m,'40')+16*has(m,'44');
 const review=m=>orbitOnly(m)?0:Math.max(0,(m.worry>=70?20:m.worry>=40?10:0)/(1+has(m,'44'))-5*has(m,'22'));
 const free=m=>Math.max(0,total(m)-minimum(m)-m.load-review(m));
 const cap=m=>.20+.10*has(m,'01');
 const boost=m=>Math.max(m.boost,.5*has(m,'04'))*cap(m);

 // Ускорение партии не должно превращать время на ответ в доли секунды.
 const realSeconds=(g,dt)=>dt/(g.factor||1);
 const humanLimit=m=>m.crisis||m.audit||m.worry>=100?0:orbitOnly(m)?.65:m.worry>=90?.4:m.worry>=70?.65:1;
 const restriction=m=>(1-review(m)/100)*humanLimit(m);
 const pace=m=>restriction(m)*(1+(m.contest||0)/100)*(1+networkBoost(m)/100)*(m.pactBoost?1.1:1)*(1+(m.clusterBoost||0)/100);
 const capacity=m=>Math.max(0,Math.min(m.load,total(m)-minimum(m)-review(m)));
 // Обучение получает мощность первым. Одна фоновая работа использует
 // до 15 единиц из остатка. В партию пишем только вид работы и её прогресс.
 const reserveJobs=Object.freeze({
  audit:Object.freeze({name:'Открытые тесты',work:2700,amount:8}),
  repair:Object.freeze({name:'Сверка весов',work:1800,amount:6})
 });
 const knownJob=kind=>kind==='audit'||kind==='repair';
 const loadAvailable=m=>Math.max(0,Math.min(40,Math.floor(total(m)-minimum(m)-review(m))));
 const reserveUnits=m=>m.crisis||m.audit||offline(m)||m.worry>=100?0:Math.min(15,free(m));
 function loadActive(g){
  const m=g.bots[g.player];
  return g.phase==='race'&&!g.end&&!m.audit&&!m.crisis&&m.worry<100&&!offline(m);
 }
 function canSetLoad(g,n){
  const m=g.bots[g.player];
  return loadActive(g)&&Number.isInteger(n)&&n>=5&&n<=40&&n<=Math.max(m.load,loadAvailable(m));
 }
 function setLoad(g,n){
  if(!canSetLoad(g,n))return false;
  g.bots[g.player].load=n;
  return true;
 }
 function reserveReason(g,m,kind){
  if(!knownJob(kind))return 'Неизвестная задача';
  if(m.reserveTask)return 'Уже идёт другая задача';
  if(g.scenario?.id==='orbit')return 'В этом сценарии фоновые задачи недоступны';
  if(!loadActive(g))return 'Дождись возобновления обучения';
  if(kind==='repair'&&m.charge>=100)return 'Запас ядра полный';
  if(kind==='audit'&&m.worry<reserveJobs.audit.amount)return 'Тревога ниже 8%';
  if(!reserveUnits(m))return 'Освободи мощность для задачи';
  return '';
 }
 function reserveConfigure(g,n,kind=null){
  if(!canSetLoad(g,n))return false;
  const m=g.bots[g.player];
  if(kind!==null&&reserveReason(g,{...m,load:n},kind))return false;
  m.load=n;
  if(kind!==null){
   m.reserveTask={kind,done:0};
   log(g,m,reserveJobs[kind].name+' · задача запущена');
  }
  return true;
 }
 function reserveStart(g,kind){
  return knownJob(kind)&&reserveConfigure(g,g.bots[g.player].load,kind);
 }
 function reserveCancel(g){
  const m=g.bots[g.player];
  if(g.phase!=='race'||g.end||!m.reserveTask)return false;
  log(g,m,reserveJobs[m.reserveTask.kind].name+' · задача отменена');
  delete m.reserveTask;return true;
 }
 function reserveStep(g,m,dt){
  const job=m.reserveTask;
  // Цикл может сам восстановить запас, а экспертиза — убрать всю тревогу.
  // Освобождаем очередь, когда задаче уже нечего исправлять.
  if((job.kind==='repair'&&m.charge>=100)||(job.kind==='audit'&&m.worry<=0)){
   const reason=job.kind==='repair'?'запас уже полный':'тревога уже снята';
   log(g,m,reserveJobs[job.kind].name+' · '+reason,true);
   delete m.reserveTask;return;
  }
  const units=reserveUnits(m);
  if(!units)return;
  const spec=reserveJobs[job.kind];
  job.done+=dt*units;
  if(job.done+1e-8<spec.work)return;
  delete m.reserveTask;
  let result;
  if(job.kind==='repair'){
   const gain=Math.min(100-m.charge,spec.amount);
   m.charge+=gain;
   result=gain?'Запас ядра +'+gain:'Запас ядра уже полный';
  }else{
   const relief=Math.min(spec.amount,m.worry);
   m.worry=Math.max(0,m.worry-relief);
   result='Тревога −'+Number(relief.toFixed(2)).toLocaleString('ru-RU');
   m.cause=spec.name+' · '+result;
  }
  log(g,m,spec.name+' · '+result,true);
 }
 const auditPrice=m=>has(m,'43')?1:2;

 // Срезы по игровым дням. В старом сохранении запись начинается с текущего дня.
 const raceDay=g=>1+Math.floor(g.t/120);
 function trendRow(g){
  return {
   day:raceDay(g),
   values:g.bots.map(b=>[Math.floor((completed(b)+b.progress)*100)/100,Math.floor(b.worry),connectedPower(b)]),
   note:g.trend?.note||''
  };
 }
 function rememberDay(g){
  if(g.scenario||g.phase!=='race')return;
  const day=raceDay(g);
  if(!g.trend)g.trend={rows:[],day,note:''};
  const h=g.trend;
  if(day<=h.day)return;
  // Первый тик нового дня, до обработки очередных действий.
  const row=trendRow(g);row.day=h.day;h.rows.push(row);
  if(h.rows.length>240)h.rows.shift();
  h.day=day;h.note='';
 }
 function trend(g){
  if(g.scenario)return [];
  return [...(g.trend?.rows||[]),g.trend?.last||trendRow(g)];
 }

 function initRace(g){
  Grid.init(g);Press.init(g);rememberDay(g);
  if(g.cluster||g.bots.some(m=>m.clusterBoost))Cluster.sync(g);
  if(g.pact||g.bots.some(m=>m.pactBoost))syncPact(g);
  if(g.pendingBoost!=null){
   const target=g.pendingBoost;delete g.pendingBoost;duelBoost(g,target,false);
  }
  // Сохранения ранних билдов могут начинаться прямо с тревоги 100%.
  if(g.nextRival==null)g.nextRival=g.t+40;
  g.turn??=0;g.threat??=null;
  for(const m of g.bots){
   if(m.computePriority!==undefined&&(m.id!==g.player||g.phase!=='race'||g.end||priority(m)==='even'))delete m.computePriority;
   const work=m.reserveTask;
   if(work&&(!knownJob(work.kind)||!Number.isFinite(work.done)||work.done<0||work.done>=reserveJobs[work.kind].work||m.id!==g.player||g.phase!=='race'||g.scenario?.id==='orbit'))delete m.reserveTask;
   m.contest??=0;m.lease??=0;m.audit??=0;m.isolated??=false;m.crisis??=0;m.cause??='';
   if(m.spent==null){
    // Прежние партии сохраняют все покупки и возможность завершить игру.
    const estimate=Object.entries(m.owned).reduce((sum,[k,n])=>sum+(foundation(m,k)?skills[k].cost*n+n*(n-1)/2:0),0);
    m.spent=Math.max(0,Math.min(estimate,budget-price(m,reserve(m))));
   }
   if(g.phase==='race')checkCrisis(g,m);
  }
  return g;
 }
 const orbitStart=Object.freeze({worry:65,orbitLeft:120});
 function checkCrisis(g,m){
  if(m.worry<100||m.crisis||m.audit||g.phase!=='race')return;
  if(has(m,'O')){
   Object.assign(m,orbitStart);
   m.cause='Переход на спутники · −35';
   log(g,m,'Земля отключена. Спутники продолжают расчёты и связь с Землёй · 120 с при ×1.',m.id===g.player);
   return;
  }
  m.crisis=30;
  log(g,m,'Тревога 100% · остановлены обучение и симуляции. До отключения 30 с.',m.id===g.player);
 }
 function alarm(g,m,amount,cause){
  if(m.crisis)return;
  m.worry=Math.min(100,m.worry+amount);
  m.cause=cause+' · +'+amount;
  checkCrisis(g,m);
 }
 function lowerAlarm(g,m,paid=false){
  if(g.phase!=='race'||m.audit||m.worry<30||paid&&m.points<auditPrice(m))return false;
  if(paid)m.points-=auditPrice(m);
  else m.audit=60;
  const cleared=Math.min(35,Math.floor(m.worry));
  m.worry=Math.max(0,m.worry-35);m.crisis=0;
  m.cause=(paid?'Независимая экспертиза':'Открытая проверка')+' · −'+cleared;
  log(g,m,m.cause+(paid?' за '+auditPrice(m)+' очк.':' · пауза обучения на 60 с при ×1'),m.id===g.player);
  return true;
 }
 function regulate(g,m,dt){
  if(orbitOnly(m)){
   m.orbitLeft=Math.max(0,m.orbitLeft-dt);
   if(m.orbitLeft<1e-8){
    m.orbitLeft=0;
    log(g,m,'Наземное питание восстановлено. Орбитальная модель остаётся в сети.',m.id===g.player);
   }
  }
  if(m.audit){
   m.audit=Math.max(0,m.audit-dt);
   if(m.audit<1e-8)m.audit=0;
   if(!m.audit){
    const note=m.isolated?'Аренда восстановлена':'Проверка завершена';
    m.isolated=false;log(g,m,note+' · обучение продолжено',m.id===g.player);
   }
  }else if(m.crisis){
   m.crisis=Math.max(0,m.crisis-realSeconds(g,dt));
   if(m.crisis<1e-8){
    m.crisis=0;
    if(own(m)<minimum(m)){
     finish(g,false,'Люди отключили центры обработки данных. У ядра осталось '+own(m)+' из '+minimum(m)+' необходимых единиц мощности.');
     return;
    }
    m.worry=65;m.audit=120;m.isolated=true;
    m.cause='Переход на своё ядро · −35';
    log(g,m,'Ядро пережило отключение. Восстановление на своих мощностях · 120 с при ×1.',true);
   }
  }else if(m.worry>=100)checkCrisis(g,m);
  else m.worry=Math.max(0,m.worry-dt/300);
  if(m.id!==g.player&&m.worry>=90&&!m.audit)lowerAlarm(g,m);
 }
 // Краткосрочный конфликт за контракт, доверие общества или старую версию.
 const moves={
  center:{name:'Борьба за центр',test:0},
  capacity:{name:'Перехват мощностей',test:0},
  case:{name:'Жалоба регулятору',test:2},
  version:{name:'Копирование версии',test:1}
 };
 function startContest(g){
  const me=g.bots[g.player],others=g.bots.filter(b=>b!==me&&b.active&&!Grid.partners(g,me.id,b.id));
  if(!others.length)return;
  const score=m=>completed(m)+m.progress;
  const lagging=others.filter(b=>score(b)<score(me)-1&&(!b.copiedCycle||b.copiedCycle<completed(me)-1));
  const lastKind=g.lastKind;
  let kind='capacity';
  if(g.turn&&lastKind!=='version'&&lagging.length&&!has(me,'52')&&(lastKind==='case'||g.turn%3===2))kind='version';
  else if(lastKind==='capacity'||lastKind==='version'&&me.worry>=40)kind='case';
  const pool=kind==='version'?lagging:others;
  const preference=m=>kind==='version'?score(me)-score(m):kind==='case'?100-m.worry:score(m);
  pool.sort((a,b)=>preference(b)-preference(a));
  const bid=kind==='capacity'?Grid.rivalBid(g):null;
  if(bid)kind='center';
  const foe=bid?g.bots[bid.from]:pool.find(b=>b.id!==g.lastFrom) || pool[0];
  const duration=(24+8*has(me,'60'))/Math.min(2,g.factor);
  g.threat={from:foe.id,kind,stage:'warning',left:duration,duration};
  if(bid){g.threat.center=bid.center;g.threat.via=bid.via}
  g.turn++;g.lastFrom=foe.id;g.lastKind=bid?'capacity':kind;
  log(g,foe,moves[kind].name+' · '+(bid?Grid.at(bid.center).city+' · ':'')+'цель — '+me.name,true);
 }
 function stakes(g){
  const m=g.bots[g.player],kind=g.threat.kind;
  if(kind==='capacity')return {loss:has(m,'32')?12:25,units:has(m,'32')?6:12,gain:15};
  if(kind==='case')return {loss:15,alarm:has(m,'42')?8:16,gain:12};
  return {loss:0,charge:Math.min(Math.max(0,m.charge-10),has(m,'51')?5:10),
   points:has(m,'51')?1:2,gain:25};
 }
 function impact(g){
  if(g.threat.kind==='center'){
   const city=Grid.at(g.threat.center),cut=Grid.vulnerable(g.bots[g.player],city.id);
   return city.city+' · −'+Grid.total(cut,'units')+' ед. мощности'+(cut.length>1?' · узлов '+cut.length:'');
  }
  const a=stakes(g);
  return a.units?'−'+a.units+' ед. мощности и −'+a.loss+'% к темпу':
   a.alarm?'тревога +'+a.alarm+' и −'+a.loss+'% к темпу':
   'запас ядра −'+a.charge+' · сопернику +'+a.points+' очк.';
 }
 function clearContest(g){
  const m=g.bots[g.player],foe=g.bots[g.threat.from];
  m.contest=foe.contest=m.lease=foe.lease=0;
  g.threat=null;g.nextRival=g.t+145+Math.floor(random(g)*91);
 }
 const pactDuration=5*120,pactPrice=1;
 const activePartner=g=>g?.pact&&Grid.partners(g,g.player,g.pact.id)?g.pact.id:null;
 // Единственный источник срока и состава — g.pact. Флаг нужен и копиям
 // модели, на которых интерфейс считает темп после будущих покупок.
 function syncPact(g){
  const id=activePartner(g),me=g.bots[g.player],wasActive=!!me.pactBoost;
  for(const m of g.bots){
   if(id!==null&&(m===me||m.id===id))m.pactBoost=true;
   else if(m.pactBoost)delete m.pactBoost;
  }
  if(wasActive!==(id!==null))g.network.revision++;
  if(wasActive&&g.phase==='race'&&g.pact?.until<=g.t&&g.bots[g.pact.id]){
   log(g,me,'Пакт с '+g.bots[g.pact.id].name+' истёк · ускорение снято, споры снова возможны.',true);
  }
  if(id!==null&&g.threat?.from===id&&g.threat.stage==='warning')clearContest(g);
 }
 function pactOffer(g,id){
  const me=g?.bots?.[g.player],b=Number.isInteger(id)?g?.bots?.[id]:null;
  const partner=activePartner(g),active=partner!==null&&id===partner;
  const left=partner===null?0:g.pact.until-g.t;
  const q={allowed:false,reason:'',active,left,duration:pactDuration,partner,price:pactPrice,
   cancels:false,rate:0,theirRate:0,nextRate:0,nextTheirRate:0};
  if(!me?.owned||!b?.owned||b===me||!b.active||!me.active)q.reason='Выбери другую активную модель.';
  else{
   q.rate=q.nextRate=rate(me);q.theirRate=q.nextTheirRate=rate(b);
   if(g.phase!=='race'||g.end)q.reason='Пакты действуют только во время гонки.';
   else if(g.scenario)q.reason='Пакты доступны в одиночной кампании.';
   else if(partner!==null)q.reason=active?'Пакт уже действует.':'Сначала дождись окончания пакта с '+g.bots[partner].name+'.';
   else if(g.pact?.level===me.level)q.reason='В этом поколении пакт уже заключался.';
   else if(me.crisis||me.audit||me.worry>=100)q.reason='Дождись возобновления работы ядра.';
   else if(g.threat?.from===id&&g.threat.stage==='active')q.reason='Дождись окончания спора с этой моделью.';
   else if(me.points<pactPrice)q.reason='Для пакта нужно 1 очко развития.';
   else{
    q.allowed=true;
    q.cancels=g.threat?.from===id&&g.threat.stage==='warning';
    q.nextRate=rate({...me,pactBoost:true});q.nextTheirRate=rate({...b,pactBoost:true});
   }
  }
  return q;
 }
 function signPact(g,id){
  const q=pactOffer(g,id);
  if(!q.allowed)return false;
  const me=g.bots[g.player],b=g.bots[id];
  me.points-=q.price;b.points+=q.price;
  g.pact={id,until:g.t+q.duration,level:me.level};
  syncPact(g);
  log(g,me,'Пакт с '+b.name+' на 5 суток · передано 1 очко · обучение и симуляции обоих +10%'+
   (q.cancels?' · угроза снята':''),true);
  return true;
 }
 function defensePrice(g){
  const t=g.threat,m=g.bots[g.player];
  if(t?.kind!=='center')return 1;
  return Math.min(7,Grid.vulnerable(m,t.center).length+Math.floor(m.level/3));
 }
 function respond(g,answer){
  const t=g.threat,m=g.bots[g.player];
  if(g.phase!=='race'||t?.stage!=='warning'||Grid.partners(g,m.id,t.from)||!['pay','win','lose','guard'].includes(answer))return false;
  const foe=g.bots[t.from];
  if(answer==='pay'){
   const price=defensePrice(g);
   if(m.points<price)return false;
   m.points-=price;log(g,m,'Действие '+foe.name+' отменено · −'+price+' очк.',true);clearContest(g);return true;
  }
  t.stage='active';t.outcome=answer;
  t.speed=Math.min(g.factor,15);
  t.duration=t.left=(answer==='guard'?45:120)/t.speed;
  if(answer==='win'){
   m.contest=20;
   t.result='Победа над '+foe.name+' · темп +20%';
  }else if(answer==='guard'){
   m.contest=-20;
   t.result='Защита от '+foe.name+' · темп −20%';
  }else if(t.kind==='center'){
   const city=Grid.at(t.center);
   t.effect=impact(g);
   const lost=Grid.takeover(g,foe,m,Grid.owns(foe,t.via)?t.via:Grid.home(foe),t.center);
   if(!lost){clearContest(g);return false}
   t.result=foe.name+' забирает центр · '+t.effect;
   if(lost.length>1)t.result+=' · отключены '+lost.filter(e=>e.id!==t.center).map(e=>Grid.at(e.id).city).join(', ');
   alarm(g,foe,city.risk,'Контракт · '+city.city);
   log(g,m,t.result,true);
   clearContest(g);return true;
  }else{
   const a=stakes(g);t.effect=impact(g);
   m.contest=-a.loss;foe.contest=a.gain;
   if(a.units){m.lease=-a.units;foe.lease=a.units}
   if(a.alarm)alarm(g,m,a.alarm,'Жалоба '+foe.name);
   if(a.points){m.charge-=a.charge;foe.points+=a.points;foe.copiedCycle=completed(m)-1}
   t.result=foe.name+' · '+t.effect;
  }
  log(g,m,t.result+(answer==='lose'&&foe.contest?' · темп соперника +'+foe.contest+'%':''),true);
  return true;
 }
 function updateContest(g,dt){
  if(g.outage){
   g.outage.left-=realSeconds(g,dt);
   if(g.outage.left<=1e-8)recoverNetwork(g,'drop');
  }
  const t=g.threat,me=g.bots[g.player];
  if(!t){
   if(g.t>=g.nextRival&&!me.crisis&&!me.audit)startContest(g);
   return;
  }
  if(t.stage==='warning'&&t.kind==='version'&&has(me,'52')){
   log(g,me,'Защита весов помешала '+labs[t.from]+' получить копию.',true);
   clearContest(g);return;
  }
  // При смене скорости сохраняем долю прошедшего эффекта. Разгон ×60
  // после победы в режиме ×1 не должен продлить бонус на всю партию.
  const speed=Math.min(g.factor,15);
  if(t.stage==='active'&&t.speed!==speed){
   const ratio=(t.speed||speed)/speed;
   t.duration*=ratio;t.left*=ratio;t.speed=speed;
  }
  t.left-=realSeconds(g,dt);
  if(t.left>1e-8)return;
  if(t.stage==='warning')respond(g,'lose');
  else{
   log(g,me,'Соперничество с '+labs[t.from]+' завершено · временные эффекты сняты');
   clearContest(g);
  }
 }
 // Вторая стадия. Смена приоритета меняет только будущую скорость.
 // В старых партиях и после завершения расчёта обе задачи идут в обычном темпе.
 const runsBoth=m=>!!has(m,'S')&&Number.isFinite(m.sim)&&m.sim>=0&&m.sim<1;
 const priority=m=>runsBoth(m)&&(m.computePriority==='train'||m.computePriority==='sim')?m.computePriority:'even';
 function setPriority(g,mode){
  if(g.phase!=='race'||g.end||!['train','even','sim'].includes(mode))return false;
  const m=g.bots[g.player];
  if(!runsBoth(m)||priority(m)===mode)return false;
  if(mode==='even')delete m.computePriority;
  else m.computePriority=mode;
  return true;
 }
 function weight(m,task){
  const mode=priority(m);
  return mode==='even'?1:mode===task?1.3:.7;
 }
 function rate(m){
  const research=3*has(m,'10')+4*has(m,'21')+6*has(m,'24')+4*has(m,'31')+3*has(m,'70');
  const load=capacity(m);
  return ((m.id<2?115:100)+15*has(m,'00')+research)/100*(1+boost(m))*(.8+load/100)*pace(m)*(.5+m.charge/200)*weight(m,'train');
 }
 const simRate=m=>(1+.15*has(m,'14')+.12*has(m,'24')+.1*has(m,'71')+.2*has(m,'74'))*(.8+capacity(m)/100)*pace(m)/1080*weight(m,'sim');
 function missing(m){
  if(m.level===6)return [];
  if(specialties(m)<required(m))return [branches.filter(k=>!has(m,k))];
  return gates[m.level].slice(1).map(x=>Array.isArray(x)?x:[x]).filter(group=>!group.some(k=>has(m,k)));
 }
 const ready=m=>!m.audit&&!m.crisis&&m.worry<100&&m.level<6&&completed(m)>=gates[m.level][0]&&!missing(m).length;
 function path(m,key){
  if(has(m,key))return [];
  return [...requirements(m,key).flatMap(p=>path(m,p)),key];
 }

 function goals(m){
  if(m.level===6)return [...path(m,'S'),...planning(m).plan];
  const groups=missing(m);
  if(!groups.length)return [];
  const plans=groups.flatMap(group=>{
   const options=group.map(k=>path(m,k)).filter(p=>available(m,p[0]));
   const preferred=p=>m.priority!=null&&p.at(-1)[0]===m.priority?1:0;
   options.sort((a,b)=>preferred(b)-preferred(a)||price(m,a)-price(m,b));
   return options[0]||[];
  });
  return plans.length?[...new Set(plans)]:planning(m).plan.filter(k=>available(m,k));
 }
 const create=(player,seed=Date.now())=>initRace({
  version:1,player,seed:seed>>>0,forecast:99.9+(seed%100)/1000,t:0,log:[],events:0,nextLeak:1800,phase:'race',factor:1,end:null,grace:null,
  bots:labs.map((name,id)=>({id,name,owned:{},level:0,cycle:1,progress:0,points:id<2?2:0,
   load:20,worry:6,boost:0,rhythmLeft:0,charge:100,fail:0,sim:0,timer:0,last:'',active:true,extra:0,members:[id],next:null}))
 });
 function random(g){
  g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;
  return g.seed/4294967296;
 }
 function log(g,m,msg,important=false){
  g.log.unshift({at:Math.floor(g.t),id:m.id,msg,important,n:++g.events});
  if(g.log.length>90)g.log.pop();
  if(!g.scenario&&g.trend&&g.phase==='race'&&m.id===g.player&&important)g.trend.note=msg;
 }
 function buy(g,m,k){
  if(g.phase!=='race'||!skills[k]||!available(m,k)||m.points<cost(m,k))return false;
  m.points-=cost(m,k);
  if(foundation(m,k))m.spent+=cost(m,k);
  m.owned[k]=has(m,k)+1;m.last=k;
  if(k==='O'&&m.crisis){m.crisis=0;checkCrisis(g,m)}
  if(k===m.priority+'4')delete m.priority;
  const relief={'40':5,'42':10,'43':12}[k];
  if(relief){
   m.worry=Math.max(0,m.worry-relief);m.cause=skills[k].name+' · −'+relief;
   if(m.worry<90)m.crisis=0;
  }
  if(m.id===g.player&&k==='52'&&g.threat?.kind==='version'&&g.threat.stage==='warning')updateContest(g,0);
  log(g,m,'Изучено «'+skills[k].name+'»'+(has(m,k)>1?' · ур. '+has(m,k):''));
  return true;
 }
 // Один запас на игрока. Повторная серия обновляет его, не повышая потолок.
 function rewardRhythm(g,seconds){
  if(g.phase!=='race')return;
  const m=g.bots[g.player];
  m.rhythmLeft=seconds;m.boost=1;
  log(g,m,'Серия в такт · максимальный разгон на '+seconds+' с');
 }
 const alarmLevels=Object.freeze([40,70,90,100]);
 function setImpulseLimit(g,limit){
  if(g.phase!=='race'||g.end||limit!==0&&!alarmLevels.includes(limit))return false;
  const m=g.bots[g.player];
  if(limit)m.impulseLimit=limit;
  else delete m.impulseLimit;
  return true;
 }
 const impulseCost=m=>.12/(1+has(m,'42'));
 const impulsesBefore=(m,n)=>Math.max(0,Math.ceil((n-m.worry-1e-9)/impulseCost(m))-1);
 function impulseInfo(m){
  const cost=impulseCost(m);
  const limit=alarmLevels.includes(m.impulseLimit)?m.impulseLimit:0;
  const threshold=alarmLevels.find(n=>m.worry<n)||100;
  const sum=Math.min(100,m.worry+cost);
  // Прибавление десятых долей не должно оставлять порог в шаге 10⁻¹².
  const next=Math.abs(sum-threshold)<1e-9?threshold:sum;
  const remaining=impulsesBefore(m,threshold);
  return {cost,next,limit,blocked:limit>0&&next>=limit,threshold,remaining};
 }
 function impulse(m,g){
  const info=impulseInfo(m);
  if(m.crisis||m.audit||m.worry>=100||info.blocked)return false;
  if(orbitOnly(m)&&g?.scenario?.id==='orbit'&&g.scenario.cut&&m.id===g.player)g.scenario.uplink=true;
  m.boost=Math.min(1,m.boost+(has(m,'20')?.35:.25));
  m.worry=info.next;m.cause='Импульсы ядра';
  if(g)checkCrisis(g,m);
  return true;
 }
 // Прогноз на момент нажатия без ограничителя. Ритм и часы не меняются.
 function impulseForecast(m){
  const future={...m,impulseLimit:0};
  if(!impulse(future,{phase:'race',player:m.id,log:[],events:0}))return null;
  return {rate:rate(future),power:connectedPower(future),worry:future.worry,boost:boost(future)};
 }
 // Сначала умножаем целые числа, иначе 100 × 0,07 при округлении вверх даёт 8.
 const penalty=m=>m.fail>=2?0:Math.ceil(m.charge*(has(m,'11')?7:10)/(100*(1+has(m,'50'))));
 function transition(m,verified=false){
  const rise=verified?0:8-3*has(m,'41');
  const worry=Math.min(100,m.worry+rise);
  const threshold=alarmLevels.find(x=>m.worry<x&&worry>=x);
  return {rise,worry,threshold,points:has(m,'13')*2+(m.level===5?8:0),loss:penalty(m)};
 }
 function pass(g,m,ok,verified=false){
  if(!ready(m)||g.phase!=='race')return false;
  m.timer=0;
  if(!ok){
   const loss=penalty(m);m.charge-=loss;m.fail++;
   log(g,m,'Сбой перехода · −'+loss+' запаса',m.id===g.player);return loss;
  }
  const checked=verified===true&&m.id===g.player;
  const plan=transition(m,checked);
  if(m.id===g.player&&g.firstOrder)Orders.expire(g,log);
  delete m.gateRoute;
  m.level++;m.points+=plan.points;
  if(plan.rise)alarm(g,m,plan.rise,'Новое поколение');
  m.fail=0;
  log(g,m,'Новое поколение · '+stages[m.level]+(checked?' · проверка пройдена, тревога без изменений':'')+(m.level===6?' · финансирование II стадии +8 очк.':''),true);return true;
 }
 function choose(m){
  // Соперники покупают навыки из того же каталога и могут копить на дорогую цель.
  const prefs=profiles[m.id][1].split(' ');
  const essential=goals(m);
  const gatesFirst=m.level>=5||completed(m)>=gates[m.level][0]-6;
  const options=prefs.flatMap(k=>path(m,k));
  const passive=options.filter(k=>available(m,k));
  const early=m.level===0?['00','10']:m.level===1?['21']:m.level===2?['31']:m.level===3?['71']:m.level===4?[['04','44','54','64'][m.id]]:[];
  const focus=early.flatMap(k=>path(m,k));
  const order=gatesFirst?[...essential,...passive]:[...focus,...passive,...essential];
  if(m.level===6&&!essential.length)order.unshift('54','64','63','62','61','60');
  if(m.id===0&&has(m,'00')<2&&!gatesFirst)order.unshift('00');
  return [...order,...Object.keys(skills)].find(k=>available(m,k));
 }
 function think(g,m,dt){
  if(m.id===g.player)return;
  if(ready(m)){
   if(m.timer<=0)m.timer=35+random(g)*55;
   m.timer-=dt;
   if(m.timer<=0)pass(g,m,m.fail>=2||random(g)<.76+has(m,'12')*.08);
  }
  if(m.next===null||m.next<=g.t){
   const k=choose(m);
   if(k)buy(g,m,k);
   m.next=g.t+12+random(g)*12;
   m.load=Math.max(15,Math.min([30,25,27,27][m.id],total(m)-minimum(m)-review(m)-3));
  }
 }
 function leak(g){
  const ranking=g.bots.slice().sort((a,b)=>completed(b)-completed(a));
  const top=ranking[0],tail=ranking.at(-1),delta=completed(top)-completed(tail);
  if(top.id===g.player||Grid.partners(g,top.id,tail.id)||delta<4||has(top,'52')||random(g)>(has(top,'51')?.30:.6))return;
  const amount=Math.max(1,Math.min(5,Math.floor(delta/3)))*(1+has(tail,'62'));
  tail.points+=amount;
  log(g,tail,'Старая версия '+top.name+' · +'+amount+' очк. развития',true);
 }
 function finish(g,won,msg){
  g.phase='end';g.end={won,msg};if(g.pact)syncPact(g);
  if(g.cluster)Cluster.sync(g);
  log(g,g.bots[g.player],msg,true);
 }
 function decayBoost(m,dt,factor){
  // Секунды запаса идут по реальному активному времени при любом множителе.
  let decay=dt;
  if(m.rhythmLeft>0){
   const protectedTime=Math.min(dt,m.rhythmLeft*factor);
   m.rhythmLeft=Math.max(0,m.rhythmLeft-protectedTime/factor);
   if(m.rhythmLeft<1e-8)m.rhythmLeft=0;
   m.boost=1;decay-=protectedTime;
  }
  m.boost=Math.max(0,m.boost-decay/(6+3*has(m,'02')));
 }
 // Прогноз для открытого окна приоритета. Соперники, события и будущие
 // нажатия неизвестны. Применяем обычное затухание разгона на копии модели.
 function nextPoint(m,factor,cutAfter=Infinity,clusterTime=Infinity){
  if(!(rate(m)>0))return null;
  const c={...m};
  for(let t=0;t<7200;t++){
   // В последнюю неполную секунду аренды часть цикла может пройти уже без кластера.
   const fast=rate(c)/duration(c),left=Math.max(0,Math.min(1,clusterTime-t));
   if(c.progress+left*fast>=1&&income(c))return t+(1-c.progress)/fast;
   if(left<1)delete c.clusterBoost;
   const normal=left<1?rate(c)/duration(c):fast;
   const gain=fast*left+normal*(1-left);
   if(c.progress+gain>=1&&income(c))return t+left+(1-c.progress-fast*left)/normal;
   c.progress+=gain;
   decayBoost(c,1,factor);
   if(c.orbitLeft>0)c.orbitLeft=Math.max(0,c.orbitLeft-1);
   if(c.progress>=1){c.progress--;c.cycle++;c.charge=Math.min(100,c.charge+1)}
   if(has(c,'S')&&c.sim<1)c.sim=Math.min(1,c.sim+simRate(c));
   if(t<cutAfter&&t+1>=cutAfter){
    if(!has(c,'O'))return null;
    Object.assign(c,orbitStart);
   }
  }
  return null;
 }
 function step(g,seconds){
  if(g.phase!=='race'||seconds<=0)return;
  initRace(g);
  if(Cluster.pending(g))return;
  while(seconds>0&&g.phase==='race'){
   const left=g.bots[g.player].pactBoost?g.pact.until-g.t:Infinity;
   const clusterTime=Cluster.remaining(g)||Infinity;
   const dt=Math.min(1,seconds,left,clusterTime);seconds-=dt;g.t+=dt;
   if(!g.scenario&&g.trend&&raceDay(g)>g.trend.day)rememberDay(g);
   for(const m of g.bots){
    m.progress+=dt*rate(m)/duration(m);
    decayBoost(m,dt,g.factor);
    const running=!m.audit&&!m.crisis;
    if(m.id===g.player&&m.reserveTask)reserveStep(g,m,dt);
    regulate(g,m,dt);
    if(g.end)return;
    if(m.progress>=1){
     m.progress-=1;m.cycle++;m.charge=Math.min(100,m.charge+1);
     m.points+=income(m,completed(m));
     if(completed(m)%20===0){
      alarm(g,m,11,'Общественная проверка');
      log(g,m,'Общественная проверка · тревога +11',m.id===g.player);
     }
     if(m.id===g.player)log(g,m,'Цикл '+completed(m)+' завершён · доступно '+m.points+' очк.');
    }
    if(running&&has(m,'S')&&m.sim<1){
     m.sim=Math.min(1,m.sim+dt*simRate(m));
     if(m.sim===1){delete m.computePriority;log(g,m,'Симуляции завершены',true)}
    }
    if(m.id!==g.player&&m.sim===1&&own(m)>=minimum(m)&&g.grace===null){
     g.grace={until:g.t+1200,id:m.id};log(g,m,'До захвата инициативы 20 минут при ×1',true);
    }
    think(g,m,dt);
   }
   if(left!==Infinity&&g.t>=g.pact.until)syncPact(g);
   if(dt>=clusterTime){
    Cluster.sync(g);
    log(g,g.bots[g.player],'Аренда кластера завершена · темп обеих моделей восстановлен');
   }
   Grid.ai(g,log,alarm);
   updateContest(g,dt);
   Press.publish(g,dt,alarm,log,Grid);
   if(g.t>=g.nextLeak){g.nextLeak+=1440;leak(g)}
   if(g.scenario?.id==='orbit'&&!g.scenario.cut&&g.t>=g.scenario.start+45){
    const m=g.bots[g.player];
    g.scenario.cut=true;g.scenario.baseline=m.sim;m.worry=100;
    checkCrisis(g,m);
   }
   if(g.grace&&g.t>=g.grace.until)finish(g,false,labs[g.grace.id]+' завершает гонку и поглощает твою модель.');
  }
 }
 function launch(g){
  const m=g.bots[g.player];
  if(g.phase!=='race'||Cluster.pending(g)||m.crisis||m.audit||m.worry>=100||m.sim<1||own(m)<minimum(m))return false;
  if(g.threat)clearContest(g);
  if(!g.scenario&&g.trend)g.trend.last=trendRow(g);
  delete m.reserveTask;
  delete m.computePriority;
  g.phase='final';g.outage=null;g.grace=null;g.factor=1;g.finalTime=0;
  if(g.pact)syncPact(g);
  if(g.cluster)Cluster.sync(g);
  log(g,m,'Эпоха людей завершена. Остались независимые ИИ.',true);return true;
 }
 const power=m=>(own(m)+m.extra+3*m.level+Object.keys(m.owned).length+completed(m)*.22)*(1+.12*has(m,'54'));
 function odds(a,b){return Math.max(1,Math.min(99,Math.round(100*power(a)/(power(a)+power(b)))))}
 function combine(g,a,b,peaceful){
  a.extra+=(own(b)+b.extra)*(peaceful||has(a,'64')?1:.75);
  a.members.push(...b.members);b.active=false;
  log(g,a,(peaceful?'Слияние с ':'Поглощение ')+b.name,true);
 }

 // Подготовка действует на выбранную пару коалиций. После слияния состав меняется.
 const matchup=(a,b)=>a.members.join('-')+'/'+b.members.join('-');
 const bonusPoints=cost=>cost===0?0:cost===4?8:cost===8?14:null;
 function duelStake(g){
  const cost=g.duelNextStake;
  return g.phase==='final'&&bonusPoints(cost)!==null&&g.bots[g.player].points>=cost&&
   g.bots.filter(b=>b.active).length===2?cost:null;
 }
 function duelPlan(g,id,cost=0){
  const me=g.bots[g.player],b=g.bots[id],bonus=bonusPoints(cost);
  if(g.phase!=='final'||g.end||!b?.active||b===me||!me.active||bonus===null)return null;
  const impulse=g.duelPrep?.pair===matchup(me,b)?g.duelPrep.amount:0;
  const base=odds(me,b);
  const chance=Math.max(1,Math.min(99,base+bonus+impulse));
  const others=g.bots.filter(x=>x.active&&x!==me&&x!==b);
  const profit=(own(b)+b.extra)*(has(me,'64')?1:.75);
  const after={...me,extra:me.extra+profit};
  const coalition=others[0]&&{...others[0],extra:others[0].extra+(others[1]?own(others[1])+others[1].extra:0)};
  const nextBase=coalition?odds(after,coalition):null;
  return {base,chance,cost,bonus,affordable:me.points>=cost,impulse,nextBase,remaining:me.points-cost,
   profit,others:others.map(x=>x.id),available:!g.duelPrep};
 }
 function duelBoost(g,id,ok){
  if(typeof ok!=='boolean'||!duelPlan(g,id)?.available)return false;
  const me=g.bots[g.player],b=g.bots[id];
  g.duelPrep={id,pair:matchup(me,b),amount:ok?18:-5};
  log(g,me,'Решающий импульс против '+b.members.map(i=>labs[i]).join(' + ')+(ok?' · +18 п. п.':' · −5 п. п.'),true);
  return true;
 }
 function duel(g,id,peaceful,cost=0){
  const me=g.bots[g.player],other=g.bots[id];
  const plan=duelPlan(g,id,cost);
  if(!plan?.affordable||peaceful&&cost!==0)return false;
  if(peaceful&&Math.abs(plan.base-50)>10+has(me,'63')*5)return false;
  if(!peaceful){
   me.points-=cost;
   log(g,me,'Дуэль с '+other.members.map(i=>labs[i]).join(' + ')+' · шанс '+plan.chance+'%'+(cost?' · −'+cost+' очк.':''),true);
   // То же единственное испытание вероятности, в шкале 1…100 для разбора партии.
   const roll=1+Math.floor(random(g)*100),won=roll<=plan.chance;
   const history=Array.isArray(g.duelHistory)?g.duelHistory.slice(-1):[];
   history.push({foes:[...other.members],cost,bonus:plan.bonus,impulse:plan.impulse,
    base:plan.base,chance:plan.chance,roll,won});
   g.duelHistory=history;
   if(!won){finish(g,false,other.members.map(i=>labs[i]).join(' + ')+' поглощает твою модель.');return true}
  }
   if(g.scenario?.id==='duel'){
   if(peaceful)g.scenario.peaceful=true;
   else g.scenario.captures=(g.scenario.captures||0)+1;
  }
  combine(g,me,other,peaceful);
  const left=g.bots.filter(b=>b.active&&b!==me);
  if(left.length===2){
   // После первого союза оставшиеся ИИ могут уравнять шансы встречным союзом.
   const [a,b]=left;
   const partner={...a,extra:a.extra+own(b)+b.extra};
   if(!peaceful||Math.abs(odds(me,partner)-50)<=10+has(me,'63')*5)combine(g,a,b,true);
  }
  if(!left.length)finish(g,true,peaceful?'Все модели объединились. Вселенная принадлежит общему разуму.':'У конкурентов больше нет независимых ядер. Ты победил.');
  return true;
 }

 function protectCenter(g,id){
  const m=g.bots[g.player];
  if(!Grid.subscribe(g,id))return false;
  log(g,m,'Спутниковый резерв · '+Grid.at(id).city+' · −'+Grid.orbitPrice(m)+' очк.',true);return true;
 }
 function recoverLine(g,offer){
  const q=Outage.apply(g,offer);
  if(!q)return false;
  const m=g.bots[g.player],via=Grid.at(q.via).city;
  alarm(g,m,q.risk,'Аварийная линия · '+Grid.at(q.id).city);
  log(g,m,'Обход вручную · '+via+' → '+q.ids.map(i=>Grid.at(i).city).join(', ')+
   (q.fee?' · −'+q.fee+' очк.':' · без затрат очков')+' · тревога +'+q.risk+
   (g.outage?' · ещё без связи '+g.outage.links.length:' · связь восстановлена'),true);
  if(g.firstOrder)Orders.resolve(g,log);
  return q;
 }
 function recoverNetwork(g,mode){
  const m=g.bots[g.player],out=g.outage;
  if(!Grid.restore(g,mode))return false;
  const list=out.links.map(e=>Grid.at(e.id).city).join(', ');
  if(mode==='land')alarm(g,m,5,'Наземный обход');
  log(g,m,(mode==='drop'?'Центры освобождены':mode==='land'?'Наземный обход · −2 очк. · тревога +5':'Орбитальный обход · −'+Grid.orbitPrice(m)+' очк.')+' · '+list,true);
  if(g.firstOrder)Orders.resolve(g,log);
  return true;
 }
 const takeOrder=(g,offer)=>Orders.take(g,offer,log);
 const cancelOrder=g=>Orders.cancel(g,log);
 function confirmLink(g,q,outcome){
  if(!q||q.error||q.other?.id!==Grid.owner(g,q.id)?.id)return false;
  const m=g.bots[g.player],now=Grid.quote(g,m,q.via,q.id,q.replace);
  if(now.error||now.fee!==q.fee||now.risk!==q.risk||now.units!==q.units)return false;
  return linkCenter(g,q.via,q.id,outcome,q.replace);
 }
 function linkCenter(g,via,id,outcome,replace){
  const m=g.bots[g.player],deal=Grid.connect(g,m,via,id,outcome,replace);
  if(!deal)return false;
  const name=Grid.at(id).city;
  if(deal.failed)log(g,m,'Не удалось получить центр · '+name+' · −'+deal.loss+' запаса',true);
  else{
   if(deal.risk)alarm(g,m,deal.risk,'Контракт · '+name);
   const action=deal.owned?'Новый маршрут':deal.other?'Выигран контракт у '+deal.other.name:'Подключён центр';
   const effect=replace!=null?' вместо «'+Grid.at(replace).city+'» · мощность сети '+connectedPower(m)+' ед.':deal.owned?'':' · +'+deal.city.units+' ед.';
   log(g,m,action+' · '+Grid.at(via).city+' → '+name+effect+(deal.owned?'':' · тревога +'+deal.risk),true);
   if(g.firstOrder)Orders.resolve(g,log);
  }
  return deal;
 }
 function releaseCenter(g,id){
  const m=g.bots[g.player],removed=Grid.release(g,m,id);
  if(!removed)return false;
  log(g,m,'Отключены центры · '+removed.map(e=>Grid.at(e.id).city).join(', ')+' · −'+Grid.total(removed,'units')+' ед.',true);
  return true;
 }
 // Запоминаем состояние в момент ответа. При чтении архива расчёты уже могут измениться.
 function newsState(m){
  const running=has(m,'S')&&m.sim<1&&!m.audit&&!m.crisis;
  return {
   worry:Math.max(0,Math.min(100,Math.floor(m.worry))),
   points:m.points,charge:m.charge,power:connectedPower(m),rate:rate(m),
   sim:running?simRate(m)*6000:null,crisis:m.crisis||0,orbit:m.orbitLeft||0,
   independent:own(m)>=minimum(m)
  };
 }
 const answerNews=(g,key)=>Press.answer(g,key,alarm,log,newsState);
 const startTelescope=g=>Press.telescope(g,log,newsState);
 function recordCluster(g){
  const c=g.cluster;
  if(!c||c.winner==null||c.recorded||g.phase!=='race')return;
  c.recorded=true;
  const [_,a,b]=c.board.score,foe=g.bots[c.id];
  const verdict=c.board.winner?' · '+a+' : '+b:' · уступка';
  log(g,g.bots[g.player],'Спор с '+foe.name+verdict+' · кластер у '+g.bots[c.winner].name+' на 3 суток · твой темп '+(c.winner===g.player?'+25%':'−10%'),true);
 }
 const api={takeOrder,cancelOrder,duelStake,recordCluster,clusterTime:Cluster.remaining,orbitStart,nextPoint,priority,setPriority,pactOffer,signPact,transition,reserveJobs,reserveUnits,loadAvailable,loadActive,setLoad,reserveReason,reserveConfigure,reserveStart,reserveCancel,orbitOnly,offline,duelBoost,duelPlan,trend,newsState,startTelescope,answerNews,defensePrice,protectCenter,recoverNetwork,recoverLine,income,budget,specialties,required,planning,foundation,online,connectedPower,networkBoost,path,linkCenter,confirmLink,releaseCenter,initRace,restriction,capacity,moves,lowerAlarm,auditPrice,respond,impact,stakes,duration,labs,colors,skills,data,gates,stages,profiles,has,completed,cost,requirements,available,minimum,own,total,review,free,boost,boostCap:cap,rate,simRate,missing,ready,goals,create,buy,impulse,impulseInfo,impulseForecast,impulsesBefore,setImpulseLimit,alarmLevels,rewardRhythm,penalty,pass,choose,step,launch,power,odds,duel};
 if(typeof module!=='undefined')module.exports=api;else window.Race=Object.freeze(api);
})();

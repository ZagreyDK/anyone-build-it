'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const R=node?require('./race.js'):window.Race;
 const Cluster=node?require('./cluster-rules.js'):window.ClusterRules;
 const Press=node?require('./bulletins.js'):window.Bulletins;
 const Route=node?require('./gate-route.js'):window.GateRoute;
 const Grid=node?require('./network.js'):window.GameGrid;
 const Orders=node?require('./first-order.js'):window.FirstOrder;
 const Timing=node?require('./priority-view.js'):window.PriorityView;

 const note=(headline,detail,tone='normal')=>({headline,detail,tone});
 const seconds=n=>Math.max(1,Math.ceil(n))+' с';
 const bounded=n=>Math.max(0,Math.min(1,n));
 const next=m=>Route.target(m)||R.goals(m)[0];
 function advice(g,m,active,links){
  if(g.phase==='final'){
   if(active.length===2){
    const rival=active.find(b=>b!==m),stake=R.duelStake(g),plan=R.duelPlan(g,rival.id,stake??0);
    if(g.preferAccord)return note('План переговоров','Открой «Договор» в «Гонке ИИ». Можно пройти проверки вместо взноса.');
    if(stake!==null)return note('Последний соперник','По плану '+stake+' очк. · шанс '+plan.chance+'%. Можно изменить ставку или обсудить договор.');
    return note('Последний соперник','Шанс поглощения — '+plan.chance+'%. В «Гонке ИИ» можно обсудить договор.');
   }
   return note('Выбери соперника','В «Гонке ИИ» сравни силы и выбери переговоры или дуэль.');
  }
  if(Cluster.pending(g)){
   const {id,board}=g.cluster;
   const goal=(board.total+1)/2;
   return note('Спор за кластер','Счёт с '+R.labs[id]+' — '+board.score[1]+' : '+board.score[2]+'. Продолжи матч до '+goal+' очк.','warning');
  }
  const autonomous=R.own(m)>=R.minimum(m),t=g.threat;
  if(m.crisis)return note('Тревога 100%',autonomous?
   'Через '+seconds(m.crisis)+' начнётся восстановление. Снизь тревогу.':
   'Снизь тревогу за '+seconds(m.crisis)+', иначе люди отключат ядро.','danger');
  if(t?.stage==='warning'){
   const where=t.kind==='center'?Grid.at(t.center)?.city:'';
   return note(R.moves[t.kind].name,'Ответь на вызов '+R.labs[t.from]+(where?' за центр «'+where+'»':'')+'. Осталось '+seconds(t.left)+'.','warning');
  }
  // Окна реакции идут в реальном времени. Сроки гонки и проверок зависят от скорости.
  const real=dt=>seconds(dt/g.factor);
  if(g.grace){
   const left=real(g.grace.until-g.t);
   const action=m.audit?'Проверь срок остановки ядра.':m.sim===1&&autonomous?'Запусти финал.':
    !R.has(m,'S')?'Открой симуляции.':!autonomous?'Обеспечь автономность ядра.':'Проверь приоритет симуляций.';
   return note('До поражения '+left,R.labs[g.grace.id]+' завершает гонку. '+action,'danger');
  }
  if(m.audit)return note(m.isolated?'Ядро восстанавливается':'Идёт проверка','Обучение возобновится через '+real(m.audit)+'.');
  if(g.outage)return note('Ветка отключена','Центров без связи — '+g.outage.links.length+'. На восстановление есть '+seconds(g.outage.left)+'.','warning');
  if(m.sim===1&&autonomous)return note('Пора в финал','Нажми на цель внизу карты. После запуска прокачка закроется.','good');
  if(m.worry>=70)return note(m.worry>=90?'Запреты на обучение':'Действуют санкции','Темп снижен на '+Math.round((1-R.restriction(m))*100)+'%. Открой «Тревогу общества» и начни проверку.','warning');
  const issue=Press.pending(g);
  if(issue)return note('Сводка ждёт ответа','«'+Press.names[issue.kind]+'» · на решение осталось '+seconds(issue.left)+'.','warning');
  if(R.ready(m))return note('Переход открыт','Пройди испытание, чтобы перейти на ступень «'+R.stages[m.level+1]+'».','good');
  if(R.orbitOnly(m))return note('Модель на спутниках','Расчёты продолжаются. Земля вернётся в сеть через '+real(m.orbitLeft)+'.');
  if(R.has(m,'S')){
   if(!autonomous)return note('Нужна автономность','До финала не хватает '+(R.minimum(m)-R.own(m))+' ед. своих мощностей. Проверь «Сеть» и «Защиту».');
   if(R.priority(m)==='sim'&&Timing){
    const eta=Timing.simSeconds(m,{goal:1},R.clusterTime(g)||Infinity);
    if(Number.isFinite(eta))return note('Приоритет симуляций','До конца расчёта около '+Timing.time(eta/g.factor)+' при ×'+g.factor+'. Дождись 100%.');
   }
   return note('Симуляции запущены','В «Ядре» выбери приоритет симуляций, чтобы ускорить расчёт.');
  }
  const key=next(m),skill=R.skills[key];
  const item=g.firstOrder&&m.level===0&&Orders?.read(g);
  if(item&&!item.done)return note(Orders.catalog[item.kind].title+' · '+item.step+'/2',
   'Открой «Сеть» и протяни линию '+Grid.at(item.from).city+' → '+Grid.at(item.to).city+'.');
  if(item&&!g.firstOrder.seen)return note('Заказ выполнен',Orders.catalog[item.kind].title+' · '+Orders.catalog[item.kind].reward+'.');
  if(!links&&m.level===0)return note('Подключи первый центр','Нажми «Сеть» и протяни линию от лаборатории.'+(skill?' Цель — «'+skill.name+'».':''));
  if(skill){
   const cost=R.cost(m,key),left=cost-m.points;
   return left>0?note('Цель исследования','Накопи ещё '+left+' очк., чтобы изучить «'+skill.name+'».'):
    note('Хватает очков','Изучи «'+skill.name+'» за '+cost+' очк. в правой шторке.','good');
  }
  return note('Продолжай обучение','Для перехода заверши '+R.gates[m.level][0]+'-й цикл. Ускоряй обучение импульсами.');
 }

 function read(input){
  if(input?.version!==1||input.end||input.scenario||!['race','final'].includes(input.phase)||
    !Number.isInteger(input.player)||!Array.isArray(input.bots)||input.bots.length!==R.labs.length||
    !input.bots[input.player]?.active||!Number.isFinite(input.t)||input.t<0)return null;
  try{
   // Миграции прежних версий затрагивают журнал, сеть и очередь событий.
   // Здесь они выполняются на копии, без хода игрового времени.
   const g=structuredClone(input),m=g.bots[g.player],late=g.phase==='final';
   if(!g.bots.every((b,i)=>b?.id===i&&Number.isInteger(b.level)&&R.stages[b.level]&&
     b.owned&&typeof b.owned==='object'&&!Array.isArray(b.owned)&&Number.isInteger(b.cycle)&&b.cycle>0&&
     Number.isFinite(b.progress)&&Number.isFinite(b.points)&&Number.isFinite(b.worry)))return null;
   g.factor??=1;
   if(!Number.isFinite(g.factor)||g.factor<=0)return null;
   R.initRace(g);
   const active=g.bots.filter(b=>b.active).sort(late?(a,b)=>R.power(b)-R.power(a):Cluster.ranking);
   if(active.length<2)return null;
   const links=(m.members||[m.id]).reduce((n,id)=>n+(g.bots[id].links?.length||0),0);
   const sim=R.has(m,'S');
   const progress=late?1-g.finalTime/720:sim?m.sim:m.progress;
   if(!Number.isFinite(progress))return null;
   return {id:m.id,day:Press.day(g.t),stage:late?'Время машин':R.stages[m.level],
    rank:active.indexOf(m)+1,links,points:m.points,worry:Math.max(0,Math.min(100,Math.floor(m.worry))),
    progress:bounded(progress),metric:late?'Население':sim?'Симуляции':'Цикл '+m.cycle,
    ...advice(g,m,active,links)};
  }catch{return null}
 }
 const api=Object.freeze({read});
 if(node)module.exports=api;else window.LabDigest=api;
})();

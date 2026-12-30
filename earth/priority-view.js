'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const R=node?require('./race.js'):window.Race;
 const labels={train:'Обучение',even:'Баланс',sim:'Симуляции'};
 const enabled=g=>{
  const m=g.bots[g.player];
  return g.phase==='race'&&!g.end&&!!R.has(m,'S')&&Number.isFinite(m.sim)&&m.sim>=0&&m.sim<1;
 };
 const time=s=>{
  if(!Number.isFinite(s))return '—';
  const n=Math.max(0,Math.ceil(s-1e-8));
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
 };
 // В коротком сценарии «На орбите» учитывается только расчёт после отключения.
 function target(g){
  const s=g.scenario;
  if(s?.id==='orbit')return {title:'+1 п. п.',orbit:true,waiting:!s.cut,delay:Math.max(0,s.start+45-g.t),goal:s.cut?s.baseline+.01:null};
  return s?.id==='simulation'?{title:'До 25%',goal:.25}:{title:'До 100%',goal:1};
 }
 function simSeconds(m,dest,clusterTime=Infinity){
  if(dest.waiting){
   if(!R.has(m,'O'))return null;
   const rate=R.simRate({...m,...R.orbitStart});
   return rate>0?dest.delay+.01/rate:null;
  }
  const left=Math.max(0,dest.goal-m.sim),speed=R.simRate(m);
  if(!left)return 0;
  if(!(speed>0))return null;
  // Орбитальный режим и спор за кластер могут закончиться в разном порядке.
  const orbit=R.orbitOnly(m)?m.orbitLeft:Infinity;
  const stop=Math.min(orbit,clusterTime);
  if(left<=speed*stop)return left/speed;
  const next={...m,sim:m.sim+speed*stop};
  if(R.orbitOnly(m))next.orbitLeft=Math.max(0,orbit-stop);
  if(stop===clusterTime)delete next.clusterBoost;
  const rest=simSeconds(next,dest,stop===clusterTime?Infinity:clusterTime-stop);
  return rest==null?null:stop+rest;
 }
 function forecast(g,mode){
  const m={...g.bots[g.player],computePriority:mode};
  const dest=target(g),factor=g.factor||1;
  const remainingBoost=R.clusterTime(g)||Infinity;
  const point=R.nextPoint(m,factor,dest.waiting?dest.delay:Infinity,remainingBoost);
  const sim=simSeconds(m,dest,remainingBoost);
  const limit=g.scenario?.deadline??g.grace?.until;
  const remaining=Number.isFinite(limit)?Math.max(0,limit-g.t):null;
  return {point:point==null?null:point/factor,pointLate:point!=null&&remaining!=null&&point>remaining,
   sim:sim==null?null:sim/factor,
   remaining:remaining==null?null:remaining/factor,
   late:sim!=null&&remaining!=null&&(g.scenario?sim>remaining+1e-8:sim>=remaining)};
 }
 const helpers={enabled,forecast,simSeconds,target,time};
 if(node){module.exports=helpers;return}
 const $=id=>document.getElementById(id);
 function paint(button,g){
  const m=g.bots[g.player];
  if(!button)return;
  button.hidden=!enabled(g);
  if(button.hidden)return;
  const mode=R.priority(m);
  if(button.dataset.mode!==mode){
   button.dataset.mode=mode;
   button.textContent='Приоритет · '+labels[mode]+' ›';
   button.setAttribute('aria-label','Приоритет ядра. Сейчас выбран режим «'+labels[mode]+'». Изменить');
   button.setAttribute('aria-haspopup','dialog');
  }
 }
 function outlook(g,q){
  const s=g.scenario,m=g.bots[g.player],limit=q.remaining;
  if(m.crisis)return 'Обучение остановлено. Сначала спаси ядро. Выбор сохранится.';
  if(m.audit)return 'Обе задачи на паузе до конца проверки. Выбор сохранится.';
  if(s?.id==='orbit'){
   if(!s.cut){
    const timer=time((s.start+45-g.t)/g.factor);
    return R.has(m,'O')?'До отключения '+timer+'. Прогноз включает ожидание и расчёт на спутниках.':'Изучи «Орбитальную модель» до отключения через '+timer+'. Прирост засчитается после него.';
   }
   if(!s.uplink)return 'До конца '+time(limit)+'. Для связи с Землёй нажми на ядро.';
   if(q.sim===0)return 'Импульс принят. Цель расчёта достигнута.';
  }
  if(limit!=null){
   const clock=s?'До конца сценария':'До поражения';
   const buffer=Math.floor(limit-q.sim);
   const estimate=q.late?'По прогнозу не успеешь.':!s&&R.own(m)<R.minimum(m)?'Для финала нужна автономность.':buffer>0?'Останется ≈ '+time(buffer)+(s?'.':' на запуск финала.'):'Времени впритык.';
   return clock+' '+time(limit)+'. '+estimate;
  }
  if(m.orbitLeft>0)return 'Земля без питания ещё '+time(m.orbitLeft/g.factor)+'. В прогнозе учтено её возвращение в сеть.';
  if(R.own(m)<R.minimum(m))return 'Для финала нужно ещё '+(R.minimum(m)-R.own(m))+' ед. собственных мощностей. Очки помогут изучить технологии.';
  return 'Автономности достаточно для финала. При 100% симуляций ядро вернётся в режим «Баланс».';
 }
 function open(g,dialog,done){
  if(!enabled(g))return;
  const m=g.bots[g.player],initial=R.priority(m),dest=target(g);
  const modes=['train','even','sim'];
  const plans=Object.fromEntries(modes.map(k=>[k,forecast(g,k)]));
  const pct=n=>(100*n).toFixed(1).replace('.',',')+'%';
  const row=mode=>{
   const q=plans[mode];
   return '<button type="button" class="priorityMode" data-priority="'+mode+'" aria-pressed="false">'+
    '<span><i></i>'+labels[mode]+(initial===mode?' <small>Сейчас</small>':'')+'</span>'+
    '<b'+(q.pointLate?' class="miss" title="После срока"':'')+'>'+time(q.point)+'</b><b'+(q.late?' class="miss" title="После срока"':'')+'>'+time(q.sim)+'</b></button>';
  };
  dialog('Приоритет ядра','<section id="priorityPlan">'+
   '<div class="priorityWork">'+
    '<div><span>Цикл '+m.cycle+'</span><b>'+pct(m.progress)+'</b><div><i style="width:'+100*m.progress+'%"></i></div></div>'+
    '<div><span>Симуляции</span><b>'+pct(m.sim)+'</b><div><i style="width:'+100*m.sim+'%"></i></div></div>'+
   '</div>'+
   '<div class="priorityCompare" role="group" aria-label="Сравнить время до целей">'+
    '<div class="priorityLegend"><span>Режим</span><span>До очка</span><span>'+dest.title+'</span></div>'+
    modes.map(row).join('')+
   '</div>'+
   '<div class="priorityTimes">Прогноз при ×'+g.factor+' · мин и сек · без новых импульсов</div>'+
   '<div class="priorityEffects" aria-live="polite"><div id="priorityRates"></div><div id="priorityNote"></div></div>'+
   '<button type="button" id="priorityApply" class="action"></button></section>');
  const buttons=$('priorityPlan').querySelectorAll('[data-priority]'),apply=$('priorityApply');
  let chosen=initial;
  function select(mode){
   chosen=mode;
   for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.priority===mode));
   const q=plans[mode];
   const sign=k=>mode==='even'?'×1':mode===k?'+30%':'−30%';
   $('priorityRates').innerHTML='<span>Обучение <b>'+sign('train')+'</b></span><span>Симуляции <b>'+sign('sim')+'</b></span>';
   $('priorityNote').textContent=outlook(g,q);
   $('priorityNote').classList.toggle('miss',q.late);
   apply.disabled=mode===initial;
   apply.textContent=apply.disabled?'Выбери другой режим':'Включить «'+labels[mode]+'»';
  }
  for(const b of buttons)b.onclick=()=>select(b.dataset.priority);
  apply.onclick=()=>{
   if(chosen===initial||!$('options').open||!R.setPriority(g,chosen))return;
   done('choose');
  };
  select(chosen);
 }
 window.PriorityView=Object.freeze({...helpers,open,paint});
})();

'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const R=node?require('./race.js'):window.Race,Gap=node?require('./race-gap.js'):window.RaceGap;
 const number=(x,d)=>(Math.round((x+1e-10)*10**d)/10**d).toFixed(d).replace('.',',');
 const stages=n=>n===1?'ступень':n<5?'ступени':'ступеней';
 function normalize(g){
  if(!Gap.read(g,g.watchId))delete g.watchId;
  if(g.watchId==null||g.watchStop!==true)delete g.watchStop;
 }
 // Сравниваем только две выбранные модели. Ничья сама по себе не считается
 // обгоном. Момент отрыва со старта тоже не повод прерывать игру.
 function tracker(){
  let previous=0,held=0;
  function reset(g){
   held=0;previous=g.watchStop?Gap.read(g,g.watchId)?.ahead||0:0;
  }
  function check(g){
   if(!g.watchStop||g.watchId==null)return false;
   const now=Gap.read(g,g.watchId)?.ahead;
   if(!now)return false;
   if(!previous||previous===now){previous=now;return false}
   held=now;previous=0;delete g.watchStop;
   return true;
  }
  return {check,reset,held:()=>held};
 }
 // Пик при серии мгновенных импульсов. Не пересекаем ближайший порог
 // тревоги и не игнорируем выставленный игроком ограничитель.
 function peak(me){
  const future={...me};
  let speed=Gap.training(me);
  for(let i=0;i<4&&future.boost<1;i++){
   const {next,threshold}=R.impulseInfo(future);
   if(next>=threshold||!R.impulse(future))break;
   speed=Math.max(speed,Gap.training(future));
  }
  return speed;
 }
 function describe(g,id){
  const gap=Gap.read(g,id);
  if(!gap)return null;
  const me=g.bots[g.player],foe=g.bots[id];
  const {kind,ahead,pace}=gap;
  if(kind==='stage'){
   return {kind,metric:'Ступень '+(foe.level+1),line:(ahead>0?'Ты впереди на ':'Ты отстаёшь на ')+gap.gap+' '+stages(gap.gap),
    detail:'У тебя ступень «'+R.stages[me.level]+'», у '+foe.name+' — «'+R.stages[foe.level]+'».',share:null};
  }
  const sim=kind==='sim',reveal=sim||R.has(me,'60');
  const rate=sim?Gap.simulation:Gap.training;
  const a=rate(me),b=rate(foe),share=a+b?a/(a+b):null;
  const lead=ahead>0?'Ты впереди':ahead<0?'Ты отстаёшь':'Наравне';
  const places=sim?1:gap.gap<.1?3:2;
  const close=gap.gap<10**(-places);
  const unit=sim?' п. п.':' цикл.';
  const margin=number(gap.gap,places);
  const signed=!ahead?'Наравне':close?'Почти поровну':(ahead>0?'+':'−')+margin+unit;
  const metric=reveal?signed:'Цикл '+foe.cycle;
  const amount=close?'меньше '+number(10**(-places),places):margin;
  const cycles=me.cycle===foe.cycle?'Оба на '+me.cycle+'-м цикле.':'Твой цикл '+me.cycle+', у '+foe.name+' — '+foe.cycle+'.';
  const detail=!reveal?cycles+' Точный отрыв откроет навык «Сравнение версий».':
   !ahead?'Вы идёте наравне.':(ahead>0?'Твой отрыв ':'Твоё отставание ')+amount+(sim?' п. п.':' цикла.');
  let line=lead;
  if(sim&&(me.sim>=1||foe.sim>=1))line=me.sim>=1&&foe.sim>=1?'Оба расчёта завершены':me.sim>=1?'Твой расчёт завершён':'Соперник закончил расчёт';
  else if(sim&&(!R.has(me,'S')||!R.has(foe,'S')))line=R.has(me,'S')?'Ты начал симуляции первым':'Соперник начал симуляции';
  else if(!a&&!b)line='Обе модели остановлены';
  else if(!a)line='Твоя модель остановлена';
  else if(!b)line='Соперник остановлен';
  else{
   const change=100*(a/b-1),value=Math.abs(change);
   let trend=lead;
   if(ahead===1&&pace<0)trend='Тебя догоняют';
   if(ahead===-1&&pace>0)trend='Ты догоняешь';
   const diff=value<.00001?'равный темп':value<.1?'темп почти равный':'темп '+(change>0?'+':'−')+(value<.95?number(value,1):Math.round(value))+'%';
   line=trend+' · '+diff;
  }
  return {kind,metric,line,share,detail,a,b};
 }
 function create({open,locate,chase,save,paint}){
  const by=id=>document.getElementById(id);
  const text=(el,t)=>{if(el.textContent!==t)el.textContent=t};
  const watch=by('raceWatch'),stop=tracker();
  const heading=by('watchName'),metric=by('watchGap'),line=by('watchTrend');
  const launch=by('watchOpen'),target=by('watchLocate'),clear=by('watchClear');
  let game;
  function change(id){
   if(id==null||game.watchId===id)delete game.watchId;
   else if(Gap.read(game,id))game.watchId=id;
   else return;
   delete game.watchStop;stop.reset(game);
   save();paint();
  }
  function init(g){game=g;normalize(g);stop.reset(g)}
  launch.onclick=()=>open(game.watchId);
  target.onclick=()=>locate(game.watchId);
  clear.onclick=()=>{change(null);by('ranking').focus({preventScroll:true})};
  function render(g){
   const id=g.watchId;
   if(id!=null&&(g.phase!=='race'||g.end||g.scenario||!g.bots[id]?.active))normalize(g);
   const detail=g.watchId==null?null:describe(g,id);
   if(!detail){
    if(!watch.hidden){watch.hidden=true;delete watch.dataset.rival}
    return;
   }
   const name=R.labs[id],armed=!!g.watchStop,held=stop.held();
   if(watch.hidden)watch.hidden=false;
   if(watch.dataset.rival!==String(id)){
    watch.dataset.rival=id;
    watch.style.setProperty('--mine',R.colors[g.player]);
    watch.style.setProperty('--foe',R.colors[id]);
    target.setAttribute('aria-label','Показать '+name+' на Земле');
    text(heading,name);
   }
   watch.classList.toggle('watchArmed',armed);
   watch.classList.toggle('watchStopped',!!held);
   watch.classList.toggle('noRates',detail.share===null);
   text(metric,detail.metric);
   text(line,held?(held>0?'Пауза · ты впереди':'Пауза · тебя обогнали'):detail.line);
   const tip=detail.detail+(armed?' Автопауза при обгоне включена.':'')+' Открыть досье.';
   if(launch.title!==tip)launch.title=tip;
   const width=(100*(detail.share??.5)).toFixed(1)+'%';
   if(watch.style.getPropertyValue('--split')!==width)watch.style.setProperty('--split',width);
  }
  const button='<button id="watchRival" type="button" aria-pressed="false"></button>';
  const rateRow=id=>'<div class="watchRate" id="'+id+'"><span></span><i><i></i></i><b></b></div>';
  function bind(card,b){
   const pin=card.querySelector('#watchRival');
   if(!pin)return;
   const id=b.id,on=game.watchId===id;
   card.style.setProperty('--rival',R.colors[id]);
   pin.setAttribute('aria-pressed',String(on));
   pin.textContent=on?'Открепить':game.watchId!=null?'Сменить цель':'Следить';
   pin.title=on?'Убрать сравнение с карты':'Сравнивать темп с '+b.name+' на карте';
   pin.onclick=()=>{
    change(id);
    by('watchRival')?.focus({preventScroll:true});
    if(game.watchId===id)by('watchSettings')?.scrollIntoView({block:'nearest'});
   };
   if(!on)return;
   const section=document.createElement('section');
   section.id='watchSettings';
   section.style.setProperty('--player',R.colors[game.player]);
   section.innerHTML='<div id="watchBars"><small></small>'+rateRow('watchMine')+rateRow('watchFoe')+'</div>'+
    '<div id="watchReadout"></div>'+
    '<button id="watchChase" type="button"><span></span><b></b></button>'+
    '<button id="watchStop" role="switch" type="button" aria-describedby="watchHelp">Пауза при обгоне<i></i></button>'+
    '<small id="watchHelp">Один раз, когда вы поменяетесь местами друг с другом.</small>';
   card.querySelector('#labMetrics').after(section);
   by('watchChase').onclick=()=>chase(by('watchChase').dataset.mode);
   by('watchStop').onclick=()=>{
    if(game.watchId!==id)return;
    if(game.watchStop)delete game.watchStop;else game.watchStop=true;
    stop.reset(game);save();paint();
   };
  }
  function rateLine(row,name,value,top){
   text(row.firstChild,name);text(row.lastChild,number(value*60,2));
   const width=Number((100*value/(top||1)).toFixed(2))+'%';
   if(row.children[1].firstChild.style.width!==width)row.children[1].firstChild.style.width=width;
  }
  function refresh(g,b){
   if(g.watchId!==b.id||!by('watchSettings'))return;
   const info=describe(g,b.id);
   if(!info)return;
   const me=g.bots[g.player],bars=by('watchBars'),action=by('watchChase');
   if(bars.hidden!==(info.kind==='stage'))bars.hidden=info.kind==='stage';
   if(!bars.hidden){
    text(bars.firstChild,info.kind==='sim'?'Расчёт · п. п. за игровую минуту':'Циклов за игровую минуту');
    const top=Math.max(info.a,info.b);
    rateLine(by('watchMine'),'Ты',info.a,top);
    rateLine(by('watchFoe'),b.name,info.b,top);
   }
   text(by('watchReadout'),info.detail);
   const gate=R.ready(me);
   const mode=gate||info.kind==='stage'||me.audit||me.crisis?'goal':info.kind==='cycle'?'core':
    R.has(me,'S')&&me.sim<1?'priority':'goal';
   if(action.dataset.mode!==mode)action.dataset.mode=mode;
   if(mode==='core'){
    const speed=peak(me);
    const {threshold,remaining}=R.impulseInfo(me);
    const note=!remaining?'Предел до '+threshold+'%':speed<=info.a?'Предел разгона':info.a<=info.b&&speed>info.b?'Можно стать быстрее':'Пик до '+threshold+'%';
    text(action.firstChild,note+' · '+number(speed*60,2));
    text(action.lastChild,'К ядру ›');
    if(!action.title)action.title='Пиковый темп при быстрых импульсах до ближайшего порога тревоги. Реальный разгон со временем угасает.';
   }else{
    text(action.firstChild,gate?'Переход открыт':mode==='priority'?'Сменить приоритет':'Следующая цель');
    text(action.lastChild,gate?'К испытанию ›':'Открыть ›');action.removeAttribute('title');
   }
   const toggle=by('watchStop'),state=String(!!g.watchStop);
   if(toggle.getAttribute('aria-checked')!==state)toggle.setAttribute('aria-checked',state);
   text(by('watchHelp'),stop.held()?'Обгон состоялся. Автопауза выключена.':
    g.watchStop?'Игра остановится при следующем обгоне между вами.':'Разовая остановка, если ты обгонишь эту модель или она обгонит тебя.');
  }
  return {init,render,bind,refresh,button,check:stop.check,resume:stop.reset,held:stop.held};
 }
 const api=Object.freeze({normalize,describe,peak,tracker,create});
 if(node)module.exports=api;else window.RaceWatch=api;
})();

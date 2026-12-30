(()=>{
 'use strict';
 const G=window.GameGrid,R=window.Race,Guide=window.CenterGuide;
 const get=id=>document.getElementById(id);
 const filters=[['all','Все'],['near','Рядом'],['relay','В 2 шага'],['own','Свои'],['rival','Чужие']];
 const locate='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/></svg>';
 function row(g,r){
  const m=g.bots[g.player],owner=g.bots[r.owner];
  const tone=owner?R.colors[owner.id]:r.kind==='outage'?'#ffbe77':r.near?'#89e9cd':'#b8cce1';
  const who=r.kind==='own'?'Твой центр':owner?owner.name:r.kind==='outage'?'Обрыв':'Свободен';
  let badge='',detail='',warning='';
  if(r.relay){
   badge='0 очков';
   detail='Тревога '+Math.floor(m.worry)+' → '+r.worry+'%';
   if(r.limit)warning='Сеть '+R.connectedPower(m)+' → '+r.power+' ед. · '+r.limit;
  }else if(r.kind==='own'){
   badge=r.covered?'Спутник':'В сети';
   detail=r.exposed>r.units?'Под риском '+r.exposed+' ед.':'Без зависимых узлов';
  }else if(r.kind==='outage'){
   badge='Нет связи';detail='Восстановить';
  }else if(r.status==='pact'){
   badge='Пакт';detail='Осталось '+r.seconds+' с';
  }else{
   badge=r.kind==='rival'?'Спор':r.fee?r.fee+' очк.':'Бесплатно';
   detail={full:'Нужна замена',dispute:'Идёт спор',locked:'Защищён',paused:'Ядро на паузе',budget:'Мало очков'}[r.status]||'';
   if(r.worry!=null){
    const from=Math.floor(m.worry);
    detail=r.limit===100&&r.orbit?'Тревога 100 → 65%':'Тревога '+from+' → '+r.worry+'%';
    const threshold={40:'Проверки',70:'Интернет отключат',90:'Запреты',100:r.orbit?'Переход на орбиту':'Остановка ядра'}[r.limit];
    if(threshold||r.delta!==r.units||r.kind==='rival'){
     const effect=threshold?threshold+' · ':'';
     warning=(r.kind==='rival'?'При победе · ':'')+effect+'Сеть '+R.connectedPower(m)+' → '+r.power+' ед.';
    }
   }
  }
  return `<div style="--tone:${tone}" class="dirEntry${r.limit?' crosses':''}">
    <button data-open="${r.id}" type="button" class="dirDeal">
     <b>${r.city} <span>· ${r.relay?G.at(r.relay.via).units+' + '+G.at(r.id).units:r.units} ед.</span></b><em>${badge}</em>
     <small>${r.relay?'Через '+G.at(r.relay.via).city:who+' · '+r.km+' км'}</small><small>${detail}</small>
     ${warning?'<strong>'+warning+'</strong>':''}
    </button>
    <button type="button" data-locate="${r.id}" aria-label="Показать ${r.city} на карте" title="Показать на Земле">${locate}</button>
   </div>`;
 }
 function initial(){return {kind:'all',sort:'km',query:'',scroll:0}}
 function open(g,from,ui,prefs){
  const m=g.bots[g.player],reach=G.reach(m);
  let rows=Guide.survey(g,from),plans=window.RelayPlan.targets(g,from);
  const position=G.home(m),boost=R.networkBoost(m).toLocaleString('ru-RU');
  const sourceOptions=G.sources(m).map(id=>'<option value="'+id+'" '+(id===from?'selected':'')+'>'+G.at(id).city+(id===position?' · база':'')+'</option>').join('');
  const summary=R.orbitOnly(m)?'Земля без питания ещё '+Math.ceil(m.orbitLeft/g.factor)+' с.':
    m.worry>=70?'Интернет отключён. Связь с сетью · '+ui.ratio+'%.':'';
  ui.dialog('Дата-центры · '+ui.ports,`<section id="centerDirectory">
   <div class="dirTotals"><span>Сеть<b>${R.connectedPower(m)} ед.</b></span><span>Темп<b>+${boost}%</b></span><span>Тревога<b>${Math.floor(m.worry)}%</b></span><span>Развитие<b>${m.points} очк.</b></span></div>
   ${summary?'<div class="dirOutage">'+summary+'</div>':''}
   ${g.outage?'<button id="recoverList" class="minor">Восстановить отключённые центры</button>':''}
   <div class="dirOrigin"><label for="dirSource">Откуда</label><select id="dirSource">${sourceOptions}</select>
    <button type="button" id="rootSource" aria-label="Вернуться к лаборатории" title="Начать от лаборатории · ${G.at(position).city}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10"/></svg></button></div>
   <details class="dirHelp"><summary>Бесплатные линии до ${reach} км</summary>
   <p>Пунктир на Земле показывает радиус от выбранного источника. «Рядом» оставляет свободные центры внутри него. Дальние линии стоят 1 или 2 очка. При споре прогноз рассчитан на победу.</p>
   <p>«В 2 шага» показывает дальние центры, куда можно провести две бесплатные линии подряд через свободный узел. Потребуются два порта. В списке указана суммарная мощность обоих центров до ограничений.</p>
   <p>Каждый навык сети и каждые 16 циклов открывают ещё одну линию. Бонус к темпу ограничен 15%. При 70% тревоги интернет отключают. Спутниковый резерв можно подключить в карточке своего центра.</p></details>
   <div class="dirFilter" role="group" aria-label="Какие центры показать">${filters.map(([id,name])=>'<button type="button" data-filter-city="'+id+'">'+name+' <span></span></button>').join('')}</div>
   <div class="dirSearch"><input type="search" id="dirQuery" maxlength="60" placeholder="Поиск города" aria-label="Поиск города" autocomplete="off" spellcheck="false">
    <select id="dirSort" aria-label="Порядок центров"><option value="km">По расстоянию</option><option value="power">По мощности</option><option value="gain">По приросту сети</option><option value="risk">Меньше тревоги</option></select></div>
   <div class="centerList" id="dirRows"></div>
   <div id="dirEmpty" hidden><span>Совпадений нет</span><button class="minor" id="dirClear">Показать все</button></div>
  </section>`);
  const query=get('dirQuery'),sort=get('dirSort'),list=get('dirRows'),source=get('dirSource');
  const filterButtons=get('centerDirectory').querySelectorAll('[data-filter-city]');
  const chosen=new Map();
  query.value=prefs.query;sort.value=prefs.sort;
  function paint(restore=false){
   if(!plans.size&&prefs.kind==='relay')prefs.kind='all';
   const relay=prefs.kind==='relay';
   chosen.clear();
   const visible=relay?window.RelayView.rows(g,plans,prefs.sort):rows;
   if(relay)for(const r of visible)chosen.set(r.id,r.relay.via);
   const selected=Guide.select(visible,relay?'all':prefs.kind,prefs.sort,prefs.query);
   for(const b of filterButtons){
    const k=b.dataset.filterCity;
    b.hidden=k==='relay'&&!plans.size;
    b.setAttribute('aria-pressed',String(k===prefs.kind));
    b.querySelector('span').textContent=k==='relay'?plans.size:Guide.select(rows,k).length;
   }
   list.innerHTML=selected.map(r=>row(g,r)).join('');
   list.hidden=!selected.length;get('dirEmpty').hidden=!!selected.length;
   list.scrollTop=restore?prefs.scroll:0;
  }
  list.onclick=e=>{
   const button=e.target.closest('button');
   if(!button||!list.contains(button))return;
   prefs.scroll=list.scrollTop;
   if(button.dataset.open!=null&&chosen.has(+button.dataset.open))ui.relay(+button.dataset.open,chosen.get(+button.dataset.open));
   else if(button.dataset.open!=null)ui.open(+button.dataset.open);
   else ui.locate(+button.dataset.locate);
  };
  query.oninput=()=>{prefs.query=query.value;paint()};
  sort.onchange=()=>{prefs.sort=sort.value;paint()};
  source.onchange=()=>{
   ui.source(+source.value);rows=Guide.survey(g,+source.value);plans=window.RelayPlan.targets(g,+source.value);paint();
  };
  for(const button of filterButtons)button.onclick=()=>{prefs.kind=button.dataset.filterCity;paint()};
  get('rootSource').onclick=ui.home;
  get('dirClear').onclick=()=>{
   Object.assign(prefs,initial());sort.value=prefs.sort;query.value='';paint();query.focus({preventScroll:true});
  };
  if(g.outage)get('recoverList').onclick=ui.restore;
  paint(true);get('options').scrollTop=0;
 }
 window.CenterView=Object.freeze({initial,open});
})();

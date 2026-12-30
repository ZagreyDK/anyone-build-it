'use strict';
(()=>{
 const G=window.GameGrid,P=window.OutagePlan;
 const by=id=>document.getElementById(id),city=id=>G.at(id).city;
 const price=n=>n?n+' очк.':'Без очков';
 const names=ids=>ids.map(city).join(', ');
 const facts=f=>f.error||'Сеть '+f.before+' → '+f.power+' ед. · Тревога '+f.start+' → '+f.worry+'%';
 function card(id,title,f){
  return `<button id="${id}" class="cutCard ${f.mode}" ${f.error?'disabled':''}>
   <span><b>${title}</b><strong>${price(f.fee)}</strong></span>
   <span>${facts(f)}</span>${f.note?'<em>'+f.note+'</em>':''}</button>`;
 }
 function open(g,ui,selected){
  const m=g.bots[g.player],o=g.outage;
  if(!o)return;
  const choices=P.options(g),best=choices[0];
  const direct=selected&&choices.find(f=>f.q.via===selected.via&&f.q.id===selected.id);
  if(direct)return plan(g,ui,choices,direct);
  const orbit=P.preview(g,'orbit'),land=P.preview(g,'land');
  ui.dialog('Восстановить ветку',`<section id="cutDesk">
   <div class="cutHeader"><div><b>Потерян узел · ${city(o.center)}</b><span>${Math.ceil(o.left)} с</span></div>
    <strong>${names(land.ids)}</strong>
    <span>Без связи · ${G.total(o.links,'units')} ед. мощности</span></div>
   <div class="cutStats"><span>Очки <b>${m.points}</b></span><span>Свободно портов <b>${land.free}</b></span><span>Нужно <b>${land.ids.length}</b></span></div>
   <div class="cutWays">
   ${card('orbitalRoute','Спутниковый резерв',orbit)}
   ${card('groundRoute','Наземный обход',land)}
   ${best?`<button id="manualRoute" class="cutCard manual">
    <span><b>Протянуть вручную</b><strong>Выбрать ›</strong></span>
    <span>${best.error?'Выбери участок и источник':city(best.q.via)+' → '+city(best.q.id)+' · '+price(best.fee)}</span>
    <span>Можно вернуть часть ветки</span></button>`:''}
   </div>
   <button id="dropOutage" class="minor">Отпустить центры · ${land.ids.length}</button>
   <small>Пока окно открыто, время стоит.</small>
  </section>`);
  if(best)by('manualRoute').onclick=()=>plan(g,ui,choices,best);
  for(const [id,kind] of [['groundRoute','land'],['orbitalRoute','orbit'],['dropOutage','drop']])by(id).onclick=()=>ui.commit(kind);
 }
 function plan(g,ui,choices,start){
  const targets=g.outage.links.map(e=>choices.find(f=>f.q.id===e.id)).filter(Boolean);
  ui.dialog('Ручной обход',`<section id="rescuePlan">
   <div id="rescueSketch"></div>
   <div class="rescueSelect">
    <label>Откуда<select id="rescueFrom"></select></label>
    <label>Куда · центров<select id="rescueTo">${targets.map(f=>'<option value="'+f.q.id+'">'+city(f.q.id)+' · '+f.q.ids.length+'</option>').join('')}</select></label>
   </div>
   <div id="rescueFacts" aria-live="polite"></div>
   <div class="rescueActions">
    <button id="confirmRescue" class="action"></button>
    <button id="traceRescue" class="minor">Показать на Земле</button>
    <button id="backRescue" class="minor">Все обходы</button>
   </div>
  </section>`);
  const from=by('rescueFrom'),to=by('rescueTo'),confirm=by('confirmRescue');
  let chosen=start;
  function show(f){
   chosen=f;
   const q=f.q,m=g.bots[g.player];
   by('rescueSketch').innerHTML=window.OutagePath.svg(g,q);
   const more=f.remaining?'Без связи останется '+f.remaining+' · '+Math.ceil(g.outage.left)+' с':'Вернётся вся ветка';
   const extra=f.bonus?' · '+window.FirstOrder.catalog[f.bonus].reward:'';
   by('rescueFacts').innerHTML=`<strong>${names(q.ids)} · ${q.units} ед.</strong>
    <span>${more}</span><div class="rescueBalance">
     <span>${q.km} км</span><span>Порты ${q.ids.length} из ${q.free}</span><span>Очки ${m.points}</span>
    </div><b class="${f.error||f.crisis?'cutRisk':''}">${facts(f)}${extra}</b>
    ${f.note?'<em>'+f.note+'</em>':''}`;
   confirm.textContent='Подключить · '+price(q.fee).toLowerCase();
   confirm.disabled=!!f.error;
  }
  function select(f){
   to.value=String(f.q.id);
   from.innerHTML=choices.filter(x=>x.q.id===f.q.id).map(x=>'<option value="'+x.q.via+'">'+city(x.q.via)+'</option>').join('');
   from.value=String(f.q.via);show(f);
  }
  to.onchange=()=>select(choices.find(f=>f.q.id===+to.value&&f.q.via===chosen.q.via)||targets.find(f=>f.q.id===+to.value));
  from.onchange=()=>show(choices.find(f=>f.q.via===+from.value&&f.q.id===chosen.q.id));
  confirm.onclick=()=>ui.commit('manual',chosen.q);
  by('traceRescue').onclick=()=>ui.trace(chosen.q);
  by('backRescue').onclick=()=>open(g,ui);
  select(start);
 }
 window.OutageView=Object.freeze({open});
})();

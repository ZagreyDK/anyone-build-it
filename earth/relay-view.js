'use strict';
(()=>{
 const G=window.GameGrid,R=window.Race,Plan=window.RelayPlan;
 const by=id=>document.getElementById(id);
 const city=id=>G.at(id).city;
 const cost=p=>p.risk1+p.risk2;
 const distance=p=>p.km1+p.km2;
 const units=p=>G.at(p.via).units+G.at(p.target).units;
 const compare={
  km:(a,b)=>distance(a)-distance(b),
  power:(a,b)=>units(b)-units(a),
  gain:(a,b)=>b.power2-a.power2,
  risk:(a,b)=>cost(a)-cost(b)
 };
 function warning(m,p){
  if(p.crisis2)return 'Остановка ядра на втором шаге';
  if(m.worry+p.risk1>=100&&p.orbit1)return 'Переход на орбиту на первом шаге';
  if(p.worry1+p.risk2>=100&&p.orbit2)return 'Переход на орбиту на втором шаге';
  if(p.orbit2)return 'Наземная сеть пока без питания';
  if(p.worry2>=90)return 'Запреты замедлят обучение';
  if(p.worry2>=70)return m.worry>=70?'Интернет отключён':'Отключение интернета';
  if(p.worry2>=40&&m.worry<40)return 'Начнутся проверки';
  return '';
 }
 function rows(g,plans,sort){
  const m=g.bots[g.player],power=R.connectedPower(m);
  return Array.from(plans,([id,options])=>{
   const p=options.slice().sort(compare[sort]||compare.km)[0];
   return {id,city:city(id),relay:p,kind:'open',near:true,km:distance(p),risk:cost(p),
    units:units(p),worry:Math.floor(p.worry2),delta:p.power2-power,power:p.power2,limit:warning(m,p)};
  });
 }
 function open(g,from,id,preferred,ui){
  const m=g.bots[g.player],paths=Plan.list(g,from,id);
  const initial={power:R.connectedPower(m),rate:R.rate(m),worry:m.worry,ports:G.capacity(m)-m.links.length};
  let selected=paths.find(p=>p.via===preferred)||paths[0],step=1;
  function changed(){
   ui.dialog('Маршрут изменился','<p>'+(step===2?'Первая линия сохранена. ':'')+'Выбери следующий центр на Земле.</p>');
  }
  if(!selected)return changed();
  ui.dialog('Маршрут · '+city(id),`
   <section id="relayView">
    <div class="relayGeo">
     <canvas width="920" height="304" id="relayMap" aria-hidden="true"></canvas>
     <div class="relayStops">
      <span><b>${city(from)}</b><small>Начало</small></span>
      <span><b id="relayMiddle"></b><small id="relayKm1"></small></span>
      <span><b>${city(id)}</b><small id="relayKm2"></small></span>
     </div>
    </div>
    <div class="relayControl">
     <label for="relayVia" id="relayLabel">Через</label>
     <select id="relayVia">${paths.map(p=>'<option value="'+p.via+'">'+city(p.via)+' · '+G.at(p.via).units+' ед. · тревога +'+p.risk1+'</option>').join('')}</select>
     <b id="relayFixed" hidden></b>
    </div>
    <div id="relayNumbers" aria-live="polite"></div>
    <div class="relayBottom">
     <div id="relayNote"></div>
     <div id="relayWarning" role="status" hidden></div>
     <button type="button" class="action" id="relayAccept"></button>
     <div class="relayNav">
      <button type="button" class="minor" id="relayBack">Назад</button>
      <button type="button" class="minor" id="relayDirect" hidden>Прямая линия ›</button>
     </div>
    </div>
   </section>`);
  const root=by('relayView'),select=by('relayVia'),accept=by('relayAccept'),back=by('relayBack'),modal=root.closest('dialog');
  select.value=String(selected.via);
  function paint(){
   const p=selected,mid=city(p.via),fixed=step===2||paths.length===1;
   root.dataset.step=step;
   by('relayMiddle').textContent=mid;
   by('relayKm1').textContent=p.km1+' км';
   by('relayKm2').textContent=p.km2+' км';
   if(step===1)window.RelayMap.draw(by('relayMap'),from,p.via,id);
   select.hidden=fixed;by('relayFixed').hidden=!fixed;
   by('relayLabel').textContent=step===2?'Подключено':fixed?'Через':'Выбери центр';
   by('relayFixed').textContent=mid+' · '+G.at(p.via).units+' ед.';
   const value=(n,loss)=>'<td'+(loss?' class="relayLoss"':'')+'>'+n+'</td>';
   const cell=(label,v,a,b,lossA,lossB)=>'<tr><th scope="row">'+label+'</th><td>'+v+'</td>'+value(a,lossA)+value(b,lossB)+'</tr>';
   const pc=v=>Math.floor(v)+'%';
   const tempo=v=>{
    const d=initial.rate?Math.round((v/initial.rate-1)*1000)/10:0;
    return (d<0?'−':d>0?'+':'')+Math.abs(d).toLocaleString('ru-RU')+'%';
   };
   by('relayNumbers').innerHTML='<table><thead><tr><th>За 0 очков</th><th>Старт</th><th>'+(step===2?'Сейчас':'Шаг 1')+'</th><th>Шаг 2</th></tr></thead><tbody>'+
    cell('Мощность сети',initial.power,p.power1,p.power2,p.power1<initial.power,p.power2<p.power1||p.power2<initial.power)+
    cell('Темп обучения','—',tempo(p.rate1),tempo(p.rate2),p.rate1<initial.rate,p.rate2<initial.rate)+
    cell('Тревога',pc(initial.worry),pc(p.worry1),pc(p.worry2),p.worry1>=70,p.worry2>=70)+
    cell('Запас портов',initial.ports,initial.ports-1,initial.ports-2)+'</tbody></table>';
   by('relayNote').textContent=step===1?'Прямая линия стоит '+p.fee+' '+(p.fee===1?'очко':'очка')+'. Здесь каждый шаг занимает порт. Потеря узла «'+mid+'» оборвёт обе линии.':
    'Первая линия сохранена. Если потеряешь «'+mid+'», связь с «'+city(id)+'» тоже прервётся.';
   const risk=warning(initial,p);
   by('relayWarning').hidden=!risk;
   by('relayWarning').textContent=risk+(p.crisis2?'. До отключения будет 30 с.':'');
   accept.textContent=step+' / 2 · Подключить '+(step===1?mid:city(id));
   back.textContent=step===1?'Назад':'Оставить одну линию';
   by('relayDirect').hidden=step!==1||!ui.direct;
  }
  select.onchange=()=>{
   if(step!==1)return;
   selected=paths.find(p=>p.via===+select.value)||selected;
   paint();
  };
  back.onclick=()=>step===1?ui.back():ui.stop();
  by('relayDirect').onclick=()=>{if(step===1)ui.direct?.()};
  accept.onclick=()=>{
   if(!root.isConnected||!modal.open||accept.disabled)return;
   const p=selected,first=step===1;
   const source=first?from:p.via,node=first?p.via:id;
   // Не заключаем вместо свободного контракта спорный, платный или устаревший.
   const q=G.quote(g,m,source,node);
   if(g.end||q.error||q.other||q.fee||m.worry!==(first?initial.worry:p.worry1)||
    (first&&!Plan.list(g,from,id).some(r=>r.via===node))||!R.confirmLink(g,q))return changed();
   ui.connected(node,!first);
   if(!first)return;
   step=2;paint();
   // Двойной щелчок не подтверждает обе линии сразу.
   accept.disabled=true;
   back.focus({preventScroll:true});
   setTimeout(()=>{accept.disabled=false},420);
  };
  paint();modal.scrollTop=0;
  (select.hidden?back:select).focus({preventScroll:true});
 }
 window.RelayView=Object.freeze({rows,open});
})();

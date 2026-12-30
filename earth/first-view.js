'use strict';
(()=>{
 const O=window.FirstOrder,G=window.GameGrid,R=window.Race;
 const get=id=>document.getElementById(id);
 const city=id=>G.at(id).city;
 const icon=kind=>window.FirstArt.icon(kind);
 const same=(z,d)=>!!d&&z.kind===d.kind&&z.a===d.a&&z.b===d.b&&z.via===d.via;
 const wrap=html=>'<section id="firstOrders">'+html+'</section>';
 function choice(m,z){
  const c=O.catalog[z.kind],linked=G.owns(m,z.a),prior=linked?G.at(z.a):null;
  const risk=z.risk-(prior?.risk||0),power=z.units-(prior?.units||0);
  const names=city(z.a)+(z.via===z.a?' → ':' + ')+city(z.b);
  return `<button type="button" class="orderCard" data-order="${z.kind}" style="--ink:${c.tone}" aria-pressed="false">
    ${icon(z.kind)}
    <span class="orderData">
     <span class="orderHead"><strong>${c.title}</strong><b>${c.reward}</b></span>
     <span class="orderCities">${names}</span>
     <span class="orderCost">Сеть +${power} ед. <i></i> Тревога +${risk} п. п.</span>
    </span>
   </button>`;
 }
 function choose(g,ui,d){
  const m=g.bots[g.player],offers=O.list(g);
  if(!offers.length){
   ui.dialog('Первый заказ',wrap('<p>Нет свободной пары центров в пределах бесплатной связи. Загляни позже, до первого перехода.</p>'));
   return;
  }
  ui.dialog(d?'Сменить заказ':'Первый заказ',wrap(`
   <div class="orderIntro">${m.links.length?'Первый центр уже в сети. Подключи второй':'Подключи оба центра'} до первого перехода. Можно получить один бонус за партию.</div>
   <div class="orderList">${offers.map(z=>choice(m,z)).join('')}</div>
   <div id="orderInfo" aria-live="polite"></div>
   <button id="takeOrder" class="action"></button>
   ${d?'<button id="orderBack" class="minor">Оставить текущий заказ</button>':''}`));
  const root=get('firstOrders'),buttons=[...root.querySelectorAll('[data-order]')],action=get('takeOrder');
  let selected;
  function select(index){
   selected=offers[index];
   const info=O.catalog[selected.kind];
   root.style.setProperty('--ink',info.tone);
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
   get('orderInfo').innerHTML=`<span>${info.story}</span><b>${m.links.length?'Уже в сети · '+city(selected.a):'Начало · '+city(G.home(m))+' → '+city(selected.a)}</b>`;
   action.textContent=same(selected,d)?'Показать на Земле':d?'Сменить заказ':'Взять заказ и показать путь';
  }
  buttons.forEach((b,i)=>b.onclick=()=>select(i));
  select(Math.max(0,offers.findIndex(z=>same(z,d))));
  action.onclick=()=>{
   if(!same(selected,d)&&!R.takeOrder(g,selected))return open(g,ui);
   ui.guide();
  };
  if(d)get('orderBack').onclick=()=>open(g,ui);
 }
 function open(g,ui){
  const d=O.read(g),m=g.bots[g.player];
  if(!d)return choose(g,ui,null);
  const c=O.catalog[d.kind],canSwitch=O.canChoose(g);
  const other=g.bots[d.other];
  const tip=d.done?'Бонус уже у тебя. Он сохранится, даже если отключить центры.':
   other?'Центр удерживает '+R.labs[other.id]+'. Можно оспорить контракт или отказаться от заказа.':
   m.links.length>=G.capacity(m)?'Все линии заняты. Для нового центра потребуется замена.':
   'На Земле протяни линию по пунктиру или открой условия подключения здесь.';
  const names=[d.a,d.b].map(id=>{
   const linked=d.done||G.owns(m,id);
   return `<li class="${linked?'linked':''}"><span>${city(id)}</span><b>${linked?'✓ '+(d.done?'Выполнено':'В сети'):id===d.to?'Цель':'Далее'}</b></li>`;
  }).join('');
  ui.dialog(d.done?'Заказ выполнен':'Первый заказ · '+d.step+'/2',wrap(`
   <div class="orderPortrait">${icon(d.kind)}<div><strong>${c.title}</strong><b>${c.reward}</b></div></div>
   <ul class="orderSteps">${names}</ul>
   ${d.done?'':`<strong class="orderNext">${city(d.from)} → ${city(d.to)}</strong>`}
   <div class="orderIntro">${tip}</div>
   ${d.done?'<button id="finishOrder" class="action">Продолжить</button>':`
    <button id="guideOrder" class="action">Показать на Земле</button>
    <button id="orderOffer" class="minor">Условия · ${city(d.to)}</button>
    <div class="orderActions">${canSwitch?'<button id="switchOrder">Сменить заказ</button>':''}<button id="cancelOrder">Отказаться</button></div>
    <small>Срок — до первого перехода. При отказе сеть сохранится.</small>`}`));
  get('firstOrders').style.setProperty('--ink',c.tone);
  if(d.done){
   get('finishOrder').onclick=()=>{g.firstOrder={...g.firstOrder,seen:true};ui.done()};
   return;
  }
  get('guideOrder').onclick=ui.guide;
  get('orderOffer').onclick=()=>ui.offer(d);
  if(canSwitch)get('switchOrder').onclick=()=>choose(g,ui,d);
  get('cancelOrder').onclick=()=>{R.cancelOrder(g);ui.done('close')};
 }
 function connection(g,after){
  const prev=O.read(g),info=O.catalog[after.kind];
  if(!prev||prev.step===after.step&&prev.to===after.to)return '';
  const message=after.done?'2/2 · '+info.reward:prev.step===after.step?'Останется 1/2 · отключится '+city(after.to):
   after.step===1?'1/2 · Далее — '+city(after.to):'Отключится первый центр';
  return '<strong class="orderPreview" style="color:'+info.tone+'">'+info.title+' · '+message+'</strong>';
 }
 window.FirstView=Object.freeze({open,connection});
})();

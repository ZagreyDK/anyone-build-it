'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const G=node?require('./network.js'):window.GameGrid;
 const routes=node?require('./first-routes.js'):window.FirstRoutes;
 const catalog=Object.freeze({
  science:{title:'Обсерватория',reward:'+2 очка развития',tone:'#8ccaff',
   story:'Астрономы просят связать два центра обработки снимков. Взамен они откроют доступ к архиву наблюдений.'},
  power:{title:'Ветропарк',reward:'+6 ед. мощности',tone:'#ffd184',
   story:'Оператору нужен прогноз выработки в двух городах. Он выделит 6 единиц автономной мощности, независимых от аренды.'},
  relay:{title:'Узел связи',reward:'+1 место в сети',tone:'#c6a0ff',
   story:'Провайдеру нужен канал между двумя вычислительными площадками. За подключение он расширит твою сеть.'}
 });
 const validKind=kind=>typeof kind==='string'&&Object.hasOwn(catalog,kind);
 function open(g){
  const m=g?.bots?.[g.player];
  return !!(g?.phase==='race'&&!g.end&&!g.scenario&&m?.active&&m.level===0&&Array.isArray(m.links)&&!m.firstGrant);
 }
 function canChoose(g){
  if(!open(g))return false;
  const m=g.bots[g.player];
  return !m.audit&&!m.crisis&&m.links.length<2;
 }
 function list(g){return canChoose(g)?routes.list(g):[]}
 function active(g){
  const z=g?.firstOrder;
  if(!z||!validKind(z.kind)||!Number.isInteger(z.a)||!Number.isInteger(z.b)||
    z.a===z.b||!G.cities[z.a]||!G.cities[z.b]||g.scenario)return false;
  // Полученный бонус нужен в отчёте и после перехода к финалу.
  const m=g.bots?.[g.player];
  return !!m&&(z.via===G.home(m)||z.via===z.a)&&(z.done?m.firstGrant===z.kind:open(g));
 }
 function read(g){
  if(!active(g))return null;
  const m=g.bots[g.player],z=g.firstOrder;
  const {kind,a,b,via}=z;
  if(z.done)return {kind,a,b,via,step:2,done:true};
  const first=G.owns(m,a),second=G.owns(m,b);
  const step=Number(first)+Number(second);
  const from=first?via:G.home(m),to=first?b:a;
  const other=G.owner(g,to)?.id;
  // Если города подключены в обратном порядке, осталось вести линию в A.
  const path=second&&!first?{kind,a:b,b:a,via:from,step}: {kind,a,b,via,step};
  return {kind,a,b,via,step,from,to,other,path,done:false};
 }
 function take(g,offer,log){
  if(!offer||!canChoose(g))return false;
  const match=list(g).find(p=>['kind','a','b','via'].every(k=>p[k]===offer[k]));
  if(!match)return false;
  const {kind,a,b,via}=match;
  const old=g.firstOrder;
  if(old&&old.kind===kind&&old.a===a&&old.b===b&&old.via===via)return false;
  g.firstOrder={kind,a,b,via};
  log(g,g.bots[g.player],'Первый заказ · '+catalog[kind].title+' · '+G.at(a).city+' и '+G.at(b).city);
  return true;
 }
 function cancel(g,log){
  if(!active(g)||g.firstOrder.done)return false;
  log(g,g.bots[g.player],'Отказ от заказа · '+catalog[g.firstOrder.kind].title);
  delete g.firstOrder;return true;
 }
 function resolve(g,log){
  if(!active(g)||g.firstOrder.done)return false;
  const m=g.bots[g.player],z=g.firstOrder;
  if(!G.owns(m,z.a)||!G.owns(m,z.b))return false;
  // Прогноз сети использует отдельные копии игры. Не меняем вложенный
  // объект договора, который может быть общим с исходной партией.
  g.firstOrder={...z,done:true,at:g.t};
  m.firstGrant=z.kind;
  if(z.kind==='science')m.points+=2;
  const info=catalog[z.kind];
  log(g,m,'Заказ выполнен · '+info.title+' · '+info.reward,true);
  return true;
 }
 function expire(g,log){
  if(!active(g)||g.firstOrder.done)return;
  log(g,g.bots[g.player],'Срок заказа истёк · '+catalog[g.firstOrder.kind].title);
  delete g.firstOrder;
 }
 const api=Object.freeze({catalog,canChoose,list,read,take,cancel,expire,resolve});
 if(node)module.exports=api;else window.FirstOrder=api;
})();

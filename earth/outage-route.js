'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const G=node?require('./network.js'):window.GameGrid;
 const city=id=>Number.isInteger(id)&&id>=0&&id<G.cities.length;

 // После смены маршрута порядок рёбер в сохранении может отличаться
 // от порядка подключения. Возвращаем родителя перед его потомками.
 function descendants(children,root){
  const ids=[root];
  for(const id of ids)if(children.has(id))ids.push(...children.get(id));
  return ids;
 }
 function tree(links,root){
  const children=new Map(),seen=new Set([root]);
  for(const e of links){
   if(!city(e?.id)||!Number.isInteger(e.via)||seen.has(e.id))return null;
   seen.add(e.id);
   if(!children.has(e.via))children.set(e.via,[]);
   children.get(e.via).push(e.id);
  }
  // При единственном входе в каждый узел цикл или оборванная линия
  // оставят часть графа недоступной из корня.
  return descendants(children,root).length===seen.size?children:null;
 }
 function quote(g,via,id){
  const out=g?.outage,m=g?.bots?.[g.player],net=g?.network;
  if(!out||g.phase!=='race'||g.end||!m?.active||!Number.isInteger(g.player)||m.id!==g.player||
     !G.labs[m.id]||!m.owned||!Number.isInteger(m.cycle)||m.cycle<1||!Number.isFinite(m.points)||
     !Number.isInteger(net?.revision)||!net.locks||!Number.isFinite(g.t)||
     !Number.isFinite(out.left)||out.left<=0||!city(out.center)||!Array.isArray(out.links)||
     !Array.isArray(g.bots)||!Number.isInteger(via)||!city(id))return null;

  const occupied=new Set();
  for(const bot of g.bots){
   if(!Array.isArray(bot?.links))return null;
   for(const e of bot.links){
    if(!city(e?.id)||occupied.has(e.id))return null;
    occupied.add(e.id);
   }
  }
  if(!G.owns(m,via)||!tree(m.links,G.home(m)))return null;
  const children=tree(out.links,out.center);
  if(!children||!out.links.some(e=>e.id===id)||out.links.some(e=>e.orbit||occupied.has(e.id)))return null;
  const ids=descendants(children,id),units=ids.reduce((sum,k)=>sum+G.at(k).units,0);
  const km=G.distance(via,id),reach=G.reach(m),fee=km<=reach?0:km<=2*reach?1:2;
  const risk=G.at(id).risk+2+2*fee,free=G.capacity(m)-m.links.length;
  let error='';
  if(m.audit||m.crisis||m.worry>=100)error='Дождись запуска ядра.';
  else if(free<ids.length)error='Нужно портов — '+ids.length+', свободно — '+free+'.';
  else if(m.points<fee)error='Не хватает очков. Нужно ещё '+(fee-m.points)+'.';
  return {via,id,km,fee,risk,ids,units,free,revision:net.revision,center:out.center,error};
 }
 function apply(g,offer){
  if(!Array.isArray(offer?.ids))return false;
  const q=quote(g,offer.via,offer.id);
  if(!q||q.error||q.ids.length!==offer.ids.length||q.ids.some((id,i)=>id!==offer.ids[i]))return false;
  for(const key of Object.keys(q))if(key!=='ids'&&q[key]!==offer[key])return false;

  const m=g.bots[g.player],out=g.outage,edges=new Map(out.links.map(e=>[e.id,e]));
  const links=q.ids.map(id=>({...edges.get(id),via:id===q.id?q.via:edges.get(id).via}));
  const rest=out.links.filter(e=>!q.ids.includes(e.id));
  const locks={...g.network.locks};
  for(const id of q.ids)locks[id]=g.t+90;
  // Не меняем вложенные объекты старой ветки при расчёте на копии партии.
  m.links=m.links.concat(links);
  m.points-=q.fee;
  g.outage=rest.length?{...out,links:rest}:null;
  g.network={...g.network,locks,revision:q.revision+1};
  G.refresh(m);
  return q;
 }
 const api=Object.freeze({quote,apply});
 if(node)module.exports=api;else window.OutageRoute=api;
})();

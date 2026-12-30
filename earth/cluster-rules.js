'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const Hex=node?require('./cluster-hex.js'):window.ClusterHex;
 const Grid=node?require('./network.js'):window.GameGrid;
 const duration=360,winBoost=25,lossBoost=-10;
 const live=g=>g?.phase==='race'&&!g.end&&!g.scenario;
 const rivals=(g,id)=>Number.isInteger(id)&&id!==g?.player&&!!g?.bots?.[g.player]?.active&&!!g.bots[id]?.active;
 // После загрузки один раз проверяем всю доску. Дальше её меняет только Hex.take.
 const checked=new WeakSet();
 function valid(g){
  const c=g?.cluster;
  if(!c||!rivals(g,c.id)||!Number.isInteger(c.level)||c.level<0||c.level>g.bots[g.player].level)return false;
  const b=c.board;
  if(!b)return false;
  if(!checked.has(b)){
   if(!Hex.valid(b))return false;
   checked.add(b);
  }
  if(c.winner===null)return !b.winner&&c.until===0;
  // При сдаче на поле ещё нет большинства, победа присуждена противнику.
  return c.winner===(b.winner===1?g.player:c.id)&&Number.isFinite(c.until)&&c.until>0&&c.until-g.t<=duration+1e-8;
 }
 const pending=g=>live(g)&&g.cluster?.winner===null&&valid(g);
 function remaining(g){
  const c=g?.cluster;
  return live(g)&&c?.until>g.t&&c.winner!=null&&valid(g)?c.until-g.t:0;
 }
 function sync(g){
  if(!g?.bots)return;
  if(live(g)&&g.cluster&&!valid(g))delete g.cluster;
  const c=remaining(g)>0?g.cluster:null;
  for(const m of g.bots){
   if(c&&(m.id===g.player||m.id===c.id))m.clusterBoost=m.id===c.winner?winBoost:lossBoost;
   else if('clusterBoost' in m)delete m.clusterBoost;
  }
 }
 // Сила соперника определяется при старте и сохраняется в самой доске.
 const ranking=(a,b)=>b.level-a.level||b.sim-a.sim||b.cycle-a.cycle||b.progress-a.progress||a.id-b.id;
 function difficulty(g,id){
  const order=g.bots.filter(b=>b.active&&b.id!==g.player)
   .sort(ranking);
  return Math.max(0,2-order.findIndex(b=>b.id===id));
 }
 function offer(g,id){
  const me=g?.bots?.[g.player],foe=g?.bots?.[id];
  const ok=rivals(g,id);
  let reason='';
  if(!ok)reason='Выбери другую активную модель.';
  else if(!live(g))reason='Спор за кластер доступен только в основной гонке.';
  else if(pending(g))reason='Сначала заверши спор за кластер.';
  else if(remaining(g)>0)reason='Пока действует аренда, можно тренироваться.';
  else if(g.cluster?.level===me.level)reason=me.level===6?'На последней ступени вызов уже использован.':'Новый вызов откроется на следующей ступени.';
  else if(g.threat?.stage==='warning')reason='Сначала ответь на вызов соперника.';
  else if(g.outage)reason='Сначала реши, как восстановить сеть.';
  else if(Grid.partners(g,g.player,id))reason='До конца пакта нельзя вызвать партнёра.';
  else if(me.audit||me.crisis||me.worry>=100)reason='Дождись возобновления работы ядра.';
  else if(foe.audit||foe.crisis||foe.worry>=100)reason='Дождись возобновления работы соперника.';
  return {allowed:!reason,reason,difficulty:ok?difficulty(g,id):0};
 }
 function start(g,id){
  const q=offer(g,id);
  if(!q.allowed)return false;
  const level=g.bots[g.player].level;
  // Поле не расходует случайные числа основной партии.
  const seed=(g.seed^Math.imul(1+id+4*g.player+16*level,0x9e3779b1))>>>0;
  const board=Hex.create(seed,q.difficulty);
  checked.add(board);
  g.cluster={id,level,board,until:0,winner:null,history:[]};
  sync(g);
  return true;
 }
 function settle(g,winner){
  g.cluster.winner=winner;
  g.cluster.until=g.t+duration;
  sync(g);
  return true;
 }
 function move(g,id){
  const b=g.cluster.board;
  if(!Number.isInteger(id)||!Hex.take(b,id))return false;
  if(Array.isArray(g.cluster.history))g.cluster.history.push(id);
  if(b.winner)settle(g,b.winner===1?g.player:g.cluster.id);
  return true;
 }
 const play=(g,id)=>pending(g)&&g.cluster.board.turn===1&&move(g,id);
 function reply(g){
  if(!pending(g)||g.cluster.board.turn!==2)return -1;
  const id=Hex.choose(g.cluster.board);
  return move(g,id)?id:-1;
 }
 const yieldMatch=g=>pending(g)&&settle(g,g.cluster.id);
 // Один список ходов занимает до 17 чисел. Разбор всегда строим на чистой копии.
 function positions(c){
  if(!c||c.winner==null||!c.board||!Array.isArray(c.history)||c.history.length>17)return [];
  const b=Hex.create(c.board.seed,c.board.difficulty),decisions=[];
  for(const index of c.history){
   if(b.turn===1)decisions.push({index,board:structuredClone(b)});
   if(!Hex.take(b,index))return [];
  }
  return b.cells.every((v,i)=>c.board.cells[i]===v)?decisions:[];
 }
 const api=Object.freeze({ranking,positions,offer,start,pending,play,reply,yieldMatch,remaining,sync,duration,winBoost,lossBoost});
 if(node)module.exports=api;else window.ClusterRules=api;
})();

'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const grid=node?require('./network.js'):window.GameGrid;
 // Сначала лаборатории, затем развилки, потеря которых заденет больше всего мощности.
 // Считаем установленную мощность. Временные ограничения связи меняют доступную долю.
 function stops(game,lab){
  const owner=game.bots.find(b=>b.active&&b.members.includes(lab));
  if(!owner)return [];
  const homes=[],centers=[];
  for(const id of owner.members){
   const bot=game.bots[id];
   homes.push({owner:owner.id,lab:id,id:grid.home(bot),units:grid.total(bot.links,'units'),count:bot.links.length});
   for(const link of bot.links){
    const cut=grid.vulnerable(bot,link.id);
    centers.push({owner:owner.id,lab:id,id:link.id,units:grid.total(cut,'units'),count:cut.length,
     affected:game.phase==='race'?cut.filter(e=>e.id!==link.id).map(e=>e.id):[]});
   }
  }
  centers.sort((a,b)=>b.units-a.units||b.count-a.count||a.id-b.id);
  return homes.concat(centers);
 }
 if(node){module.exports={stops};return}
 const byId=id=>document.getElementById(id);
 const nav=byId('routeView'),prev=byId('routePrev'),next=byId('routeNext'),action=byId('routeAction');
 let current=null,list=[],key='',handlers;
 const active=()=>current;
 const keyOf=g=>[g.network.revision,g.phase,g.pact?.until>g.t?g.pact.until:0,...g.bots.map(b=>b.active?b.members.join('-'):'')].join('/');
 function close(){
  if(!current)return;
  current=null;list=[];key='';nav.hidden=true;
  document.body.classList.remove('inspecting');
 }
 function select(index,fly=true){
  current=list[(index+list.length)%list.length];
  const {id,owner,lab,count,units}=current;
  const g=handlers.game,bot=g.bots[lab],point=grid.at(id),home=id<0,late=g.phase==='final';
  const group=g.bots[owner].members.length>1;
  const coalition=group&&(owner!==g.player||g.accord?.signed?.length);
  const info=home?'Центров '+count+' · '+units+' ед.':late?'Мощность центра · '+point.units+' ед.':
   'Центр '+point.units+' ед.'+(count>1?' · под риском '+units+' ед.':'');
  nav.style.setProperty('--tone',Race.colors[owner]);
  byId('routeTitle').textContent=point.city+' · '+bot.name;
  byId('routeStats').textContent=(coalition?'Союз · ':group?'Твоя сеть · ':'')+info;
  byId('routeCount').textContent=(list.indexOf(current)+1)+' / '+list.length;
  prev.disabled=next.disabled=list.length<2;
  action.textContent=home||late?(coalition?'К союзу':'К модели'):owner===g.player?'Управлять':
   g.pact&&grid.partners(g,g.player,owner)?'О пакте':'К контракту';
  nav.hidden=false;document.body.classList.add('inspecting');
  if(fly)EarthView.focusSite(point,home?2.54:2.08);
 }
 function open(game,lab,back,contract){
  list=stops(game,lab);
  if(!list.length){close();return}
  handlers={game,back,contract,phase:game.phase};key=keyOf(game);
  select(Math.max(0,list.findIndex(p=>p.id<0&&p.lab===lab)));
  requestAnimationFrame(()=>{if(current)action.focus({preventScroll:true})});
 }
 function refresh(){
  if(!current)return;
  const g=handlers.game;
  if(g.end||g.phase!==handlers.phase)return close();
  const revision=keyOf(g);
  if(revision===key)return;
  const old=current;
  list=stops(g,old.lab);key=revision;
  if(!list.length)return close();
  // При смене владельца не подменяем текущий контракт незаметно для игрока.
  const index=list.findIndex(p=>p.id===old.id);
  select(Math.max(0,index),index<0);
 }
 function back(){
  if(!current)return;
  const {owner}=current;
  close();handlers.back(owner);
 }
 prev.onclick=()=>{if(current)select(list.indexOf(current)-1)};
 next.onclick=()=>{if(current)select(list.indexOf(current)+1)};
 byId('routeClose').onclick=close;
 byId('routeRecenter').onclick=()=>{if(current)select(list.indexOf(current))};
 action.onclick=()=>{
  const selected=current;
  refresh();
  if(!current||selected.id!==current.id)return;
  if(current.id<0||handlers.game.phase==='final')return back();
  const {id}=current;close();handlers.contract(id);
 };
 window.RouteView={active,open,close,refresh};
})();

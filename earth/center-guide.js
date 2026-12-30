'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const G=node?require('./network.js'):window.GameGrid;
 const R=node?require('./race.js'):window.Race;
 const Plan=node?require('./link-plan.js'):window.LinkPlan;

 // Котировки относятся к выбранному источнику. Для спора сравниваем исход победы.
 function survey(game,source){
  const m=game.bots[game.player];
  if(!G.owns(m,source))source=G.home(m);
  const reach=G.reach(m),covered=G.protectedLinks(m),current=R.connectedPower(m);
  return G.cities.map(c=>{
   const id=c.id,owner=G.owner(game,id),km=G.distance(source,id);
   const broken=game.outage?.links.some(e=>e.id===id);
   const kind=owner===m?'own':owner?'rival':broken?'outage':'open';
   const near=kind==='open'&&km<=reach;
   const row={id,km,near,kind,city:c.city,units:c.units,owner:owner?.id,via:source};
   if(kind==='own'){
    row.covered=covered.has(id);
    row.exposed=G.total(G.vulnerable(m,id),'units');
   }else if(!broken){
    const seconds=Plan.pactSeconds(game,owner);
    if(seconds)return {...row,status:'pact',seconds};
    const q=G.quote(game,m,source,id);
    row.fee=q.fee;row.risk=q.risk;
    row.status=q.full?'full':!q.error?'ready':game.threat?.stage==='warning'&&game.threat.center===id?'dispute':
      m.crisis||m.audit?'paused':owner&&game.network.locks[id]>game.t?'locked':'budget';
    if(row.status==='ready'){
     const f=Plan.forecast(game,q);
     if(f){
      row.power=f.power;row.delta=f.power-current;row.worry=Math.floor(f.worry);
      row.limit=R.alarmLevels.filter(n=>m.worry<n&&m.worry+q.risk>=n).at(-1);
      row.orbit=f.orbit;row.crisis=f.crisis;
     }
    }
   }
   return row;
  });
 }
 const normalized=s=>s.toLowerCase().replaceAll('ё','е').replace(/[\s-]/g,'');
 function select(rows,kind='all',sort='km',query=''){
  const term=normalized(query);
  const matches=rows.filter(r=>(kind==='all'||(kind==='near'?r.near:kind==='own'?(r.kind==='own'||r.kind==='outage'):r.kind===kind))&&normalized(r.city).includes(term));
  const order={outage:0,own:1,open:2,rival:2};
  return matches.sort((a,b)=>{
   let d;
   if(sort==='power')d=b.units-a.units;
   else if(sort==='risk')d=(a.risk??Infinity)-(b.risk??Infinity);
   else if(sort==='gain')d=(b.delta??-Infinity)-(a.delta??-Infinity);
   else d=order[a.kind]-order[b.kind];
   return d||a.km-b.km||a.id-b.id;
  });
 }
 const api=Object.freeze({survey,select});
 if(node)module.exports=api;else window.CenterGuide=api;
})();

'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const Grid=node?require('./network.js'):window.GameGrid;
 const Race=node?require('./race.js'):window.Race;

 function execute(g,id,via){
  const m=g.bots[g.player];
  if(via===null)return Race.protectCenter(g,id)&&{fee:Grid.orbitPrice(m),km:0};
  const q=Grid.quote(g,m,via,id);
  return q.owned&&Race.confirmLink(g,q);
 }

 function list(g,root){
  const m=g?.bots?.[g.player];
  if(!m?.active||g.phase!=='race'||g.end||m.audit||m.crisis||
     !Number.isInteger(root)||!Grid.cities[root]||Grid.owner(g,root)!==m)return [];
  const risk=Grid.vulnerable(m,root);
  if(risk.length<2||g.threat?.center!=null&&Grid.branch(m,root).some(e=>e.id===g.threat.center))return [];

  const before=Grid.total(risk,'units'),lost=new Set(risk.map(e=>e.id));
  const sources=Grid.sources(m).filter(via=>!lost.has(via));
  sources.push(null); // Спутниковый резерв на входе в зависимый центр.
  const offers=[];
  for(const {id} of risk){
   if(id===root)continue;
   for(const via of sources){
    // Проверяем даже дорогие варианты. Меняются только своя сеть, очки и журнал копии.
    const trial={...g,network:{...g.network},bots:g.bots.slice(),log:[],trend:null};
    const model={...m,points:Infinity,links:m.links.map(e=>({...e}))};
    trial.bots[g.player]=model;
    const deal=execute(trial,id,via);
    if(!deal)continue;
    const remaining=Grid.vulnerable(model,root),after=Grid.total(remaining,'units');
    if(after>=before)continue;
    const stillLost=new Set(remaining.map(e=>e.id));
    const saved=[...lost].filter(i=>!stillLost.has(i));
    offers.push({root,id,via,kind:via===null?'orbit':'land',fee:deal.fee,km:deal.km,
     saved,before,after,online:Race.connectedPower(model),blocked:m.points<deal.fee,revision:g.network.revision});
   }
  }
  return offers.sort((a,b)=>a.blocked-b.blocked||a.after-b.after||a.fee-b.fee||a.km-b.km||a.id-b.id);
 }

 function apply(g,offer){
  if(!offer||offer.blocked||!Array.isArray(offer.saved)||offer.revision!==g?.network?.revision)return false;
  const fresh=list(g,offer.root).find(o=>o.id===offer.id&&o.via===offer.via);
  if(!fresh||fresh.blocked||fresh.saved.length!==offer.saved.length||
     fresh.saved.some((id,i)=>id!==offer.saved[i]))return false;
  for(const key of Object.keys(fresh))if(key!=='saved'&&fresh[key]!==offer[key])return false;
  return !!execute(g,fresh.id,fresh.via);
 }

 const api=Object.freeze({list,apply});
 if(node)module.exports=api;else window.BranchPlan=api;
})();

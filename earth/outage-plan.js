'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const G=node?require('./network.js'):window.GameGrid;
 const R=node?require('./race.js'):window.Race;
 const Route=node?require('./outage-route.js'):window.OutageRoute;
 // Прогоняем штатную транзакцию на копии. Обычный обход меняет сами рёбра.
 function preview(g,mode,q){
  const m=g.bots[g.player],out=g.outage;
  if(!out||g.end||g.phase!=='race'||mode==='manual'&&!q)return null;
  const manual=mode==='manual',fee=manual?q.fee:mode==='land'?2:G.orbitPrice(m);
  const ids=manual?q.ids:out.links.map(e=>e.id);
  const free=G.capacity(m)-m.links.length;
  let error=manual?q.error:m.audit||m.crisis?'Дождись запуска ядра.':free<ids.length?'Не хватает портов.':
   m.points<fee?'Не хватает очков.':'';
  const base={mode,q,fee,ids,free,before:R.connectedPower(m),start:Math.floor(m.worry),remaining:out.links.length-ids.length};
  if(error)return {...base,error};
  const trial={...g,log:[],trend:null,bots:g.bots.slice(),network:{...g.network,locks:{...g.network.locks}},
   outage:{...out,links:out.links.map(e=>({...e}))}};
  const after=trial.bots[g.player]={...m,links:m.links.map(e=>({...e}))};
  const ok=manual?R.recoverLine(trial,q):R.recoverNetwork(trial,mode);
  if(!ok)return {...base,error:'Маршрут недоступен.'};
  const orbit=R.orbitOnly(after),power=R.connectedPower(after),worry=Math.floor(after.worry);
  const crisis=!!after.crisis,cut=after.worry>=70&&power<after.netPower;
  const note=crisis?'Тревога 100% · на спасение ядра 30 с':orbit?'До возврата питания сеть недоступна':
   cut?'Санкции ограничивают мощность сети':worry>=90?'Санкции замедляют обучение':
   worry>=40&&base.start<40?'Начнутся проверки':'';
  return {...base,error:'',power,worry,crisis,orbit,cut,note,bonus:!m.firstGrant&&after.firstGrant};
 }
 function options(g,via,id){
  if(!g?.outage)return [];
  const m=g.bots[g.player],list=[];
  for(const e of g.outage.links){
   if(id!=null&&id!==e.id)continue;
   for(const v of G.sources(m)){
    if(via!=null&&via!==v)continue;
    const q=Route.quote(g,v,e.id);
    if(q)list.push(preview(g,'manual',q));
   }
  }
  return list.filter(Boolean).sort((a,b)=>Number(!!a.error)-Number(!!b.error)||
   Number(!!a.crisis||a.orbit)-Number(!!b.crisis||b.orbit)||(b.power||0)-(a.power||0)||
   b.q.units-a.q.units||a.fee-b.fee||a.q.risk-b.q.risk||a.q.km-b.q.km);
 }
 function wire(g,via,id){
  const q=Route.quote(g,via,id),f=preview(g,'manual',q);
  if(!f)return null;
  return {kind:f.error?'blocked':'rescue',tone:f.error?'blocked':f.crisis||f.orbit?'danger':f.cut?'risk':q.fee?'cost':'free',
   fee:q.fee,km:q.km,beforePower:f.before,power:f.power??null,beforeWorry:f.start,worry:f.worry??null,
   flag:f.error||f.note||'Вернётся центров · '+f.ids.length,alternative:null};
 }
 const api=Object.freeze({preview,options,wire});
 if(node)module.exports=api;else window.OutagePlan=api;
})();

'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const G=node?require('./network.js'):window.GameGrid;
 const R=node?require('./race.js'):window.Race;
 const Plan=node?require('./link-plan.js'):window.LinkPlan;
 const Outage=node?require('./outage-plan.js'):window.OutagePlan;
 const [check,shutdown,limits,crisis]=R.alarmLevels;

 // Та же котировка с достаточным балансом отделяет нехватку очков от
 // запретов (включая замкнутую ветку и уже действующий маршрут).
 function needsPoints(g,m,q){
  if(g.end||q.full||m.points>=q.fee)return false;
  const funded={...m,points:q.fee},bots=g.bots.slice();
  bots[g.player]=funded;
  return !G.quote({...g,bots},funded,q.via,q.id).error;
 }

 function failure(g,m,q){
  if(g.phase!=='race'||!m.active||g.end)return 'Контракты закрыты';
  const left=Plan.pactSeconds(g,q.other);
  if(left)return 'Пакт · ещё '+left+' с';
  if(g.outage?.links.some(e=>e.id===q.id))return 'Сначала восстанови сеть';
  if(m.audit||m.crisis)return 'Дождись запуска ядра';
  if(g.threat?.stage==='warning'&&g.threat.center===q.id)return 'Идёт спор за этот центр';
  if(q.full)return 'Нет свободных линий';
  return q.error||'Маршрут недоступен';
 }

 // Цена поражения рассчитывается самой игрой. В этом исходе у игрока
 // меняется только запас, а у сети — срок защиты контракта.
 function loss(g,m,q){
  const copy={...g,network:{...g.network,locks:{...g.network.locks}}};
  return G.connect(copy,{...m},q.via,q.id,'lose')?.loss;
 }

 function status(g,m,q,f,exposed){
  const shield=G.protectedLinks(m).has(q.id);
  if(f.crisis)return ['danger','100% · 30 с на спасение ядра'];
  if(f.orbit&&m.worry+q.risk>=crisis)return ['danger','100% · на орбиту'];
  if(shield&&!f.protected)return ['danger','Потеря спутникового резерва'];
  if(f.orbit)return ['risk','Земля пока без питания'];
  if(f.worry>=limits)return ['danger','90% · ограничения темпа'];
  if(f.worry>=shutdown){
   if(m.worry<shutdown)return ['danger','70% · отключат интернет'];
   if(f.protected)return [q.other&&!q.owned?'risk':q.fee?'cost':'good','Спутниковый резерв'];
   return ['risk','Интернет отключён'];
  }
  if(m.worry<check&&f.worry>=check)return ['risk','40% · начнутся проверки'];
  if(exposed.some(e=>e.id===q.via))return ['risk','Источник под угрозой'];
  if(!q.owned&&q.other){
   const n=loss(g,m,q);
   return ['risk',n?'При проигрыше −'+n+' запаса':'Спор за центр'];
  }
  return [q.fee?'cost':'good',f.protected?'Спутниковый резерв':''];
 }

 // Сравниваем только готовые источники. Новые порты, замены и
 // потери действующей защиты не считаем однозначным улучшением.
 function better(g,m,q,f,exposed){
  if(!q.fee&&f&&f.worry<shutdown)return null;
  const protect=f?.protected||G.protectedLinks(m).has(q.id);
  let best=null;
  for(const other of Plan.routes(g,q.id,q.via)){
   if(other.error||other.via===q.via||other.fee>q.fee||other.risk>q.risk)continue;
   if(exposed.some(e=>e.id===other.via))continue;
   const next=Plan.forecast(g,other);
   if(!next||next.crisis||next.orbit&&m.worry+other.risk>=crisis||protect&&!next.protected)continue;
   if(f&&(next.power<f.power||other.fee===q.fee&&next.power===f.power))continue;
   if(!best||other.fee<best.fee||other.fee===best.fee&&next.power>best.power){
    best={via:other.via,fee:other.fee,worry:Math.floor(next.worry),power:next.power};
   }
  }
  return best;
 }

 function read(g,via,id){
  const m=g?.bots?.[g.player];
  if(!m||!Number.isInteger(id)||!G.cities[id]||!Number.isInteger(via)||!G.at(via)||
     via===id||!G.owns(m,via))return null;
  if(g.outage?.links.some(e=>e.id===id)){
   const line=Outage?.wire(g,via,id);
   if(line)return line;
  }
  const q=G.quote(g,m,via,id);
  const dispute=g.threat?.stage==='warning'?g.threat.center:null;
  const stable=q.owned&&m.links.some(e=>e.id===id&&e.orbit);
  const exposed=dispute==null||stable?[]:G.vulnerable(m,dispute);
  const out={kind:'blocked',tone:'blocked',fee:q.fee,km:q.km,beforePower:R.connectedPower(m),
   power:null,beforeWorry:Math.floor(m.worry),worry:null,flag:'',alternative:null};
  const f=g.end?null:Plan.forecast(g,q);
  if(!f){
   out.flag=failure(g,m,q);
   if(q.full&&!g.end&&G.exchangeable(g,m).length){
    out.kind='swap';out.tone='cost';out.flag='Все линии заняты · замена';
   }else if(needsPoints(g,m,q)){
    out.flag='Не хватает очков';
    out.alternative=better(g,m,q,null,exposed);
   }
   return out;
  }
  out.kind=q.owned?'own':q.other?'rival':q.fee?'paid':'free';
  if(out.kind==='rival')out.opponent=q.other.name;
  out.power=f.power;out.worry=Math.floor(f.worry);
  [out.tone,out.flag]=status(g,m,q,f,exposed);
  out.alternative=better(g,m,q,f,exposed);
  return out;
 }
 const api=Object.freeze({read});
 if(node)module.exports=api;
 else window.WireAdvice=api;
})();

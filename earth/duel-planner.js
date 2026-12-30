'use strict';
(()=>{
 const R=window.Race,F=window.DuelForecast,byId=s=>document.getElementById(s);
 const team=b=>b.members.map(i=>R.labs[i]).join(' + ');
 const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
 const pct=value=>fmt.format(value)+'%';
 const costs=[0,4,8];
 function terms(info){
  const q=info.deal;
  const paths=info.paths.map(path=>{
   const due=path.cost===0?'Без взноса':path.cost+' очк.';
   const status=path.affordable?'Доступно':'Не хватает '+(path.cost-info.remaining)+' очк.';
   return '<div class="agreementPath" data-available="'+path.affordable+'"><span>'+path.tests+
    (path.tests===1?' проверка':' проверки')+'</span><b>'+due+'</b><small>'+status+'</small></div>';
  }).join('');
  const details=[];
  if(q.gift)details.push('Ты уступишь партнёру '+q.gift+' ед. мощности.');
  if(q.lease)details.push('Для паритета '+(q.lease>0?'тебе':'партнёру')+' понадобится в аренду '+Math.abs(q.lease)+' ед. мощности.');
  if(!details.length)details.push('Силы позволяют договориться без передачи мощностей.');
  return '<div class="planCaption"><b>Проверки доверия</b><span>После победы · '+info.remaining+' очк.</span></div>'+
   paths+'<p>'+details.join(' ')+'</p><p>Одна проверка обязательна. Срыв изменит условия. Взнос можно заменить проверками.</p>';
 }
 function stakes(round){
  return '<div class="planStakes" role="group" aria-label="Резерв на '+(round===1?'первую':'вторую')+' дуэль">'+costs.map(c=>
   '<button data-duel-'+round+'="'+c+'"><span>'+c+' очк.</span><b></b></button>').join('')+'</div>';
 }
 function step(round){
  return '<section class="planStep"><div class="planOpponent"><span>'+round+'</span><b id="duelFoe'+round+'"></b></div>'+stakes(round)+'</section>';
 }
 function open(g,ui,previous=null){
  const best=F.compare(g);
  if(!best.length||g.scenario?.id==='accord')return;
  const budget=g.bots[g.player].points;
  let target=previous?.target??best[0].id,first=previous?.first??best[0].cost,second=previous?.second;
  const prepared=g.bots[g.duelPrep?.id]?.members?g.duelPrep:null;
  let peace=!g.scenario&&previous?.second==='accord';
  const modes=g.scenario?'':'<div class="planModes" role="group" aria-label="Как завершить партию">'+
   '<button id="twoDuels">Две дуэли</button><button id="duelTreaty">Дуэль и договор</button></div>';
  const cards=best.map(p=>{
   const b=g.bots[p.id];
   return '<button data-plan-target="'+p.id+'" style="--opponent:'+R.colors[p.id]+'">'+
    '<span>'+team(b)+'</span><b>'+pct(p.best.total)+'</b><small>'+p.cost+' + '+p.best.cost+' очк.</small></button>';
  }).join('');
  const tests=prepared?
   '<p class="planUsed">Испытание использовано. Результат действует только против '+team(g.bots[prepared.id])+'.</p>':
   '<div class="planAttempts"><span>Когда пройти испытание</span><span>Успех</span><span>Срыв</span>'+
   '<span>В первой дуэли</span><b id="winFirst"></b><b id="lostFirst"></b>'+
   '<span>Во второй дуэли</span><b id="winSecond"></b><b id="lostSecond"></b></div>';
  ui.dialog(g.scenario?'Две дуэли':'План финала',`<div id="duelPlanner" style="--us:${R.colors[g.player]}">
    ${modes}
    <div class="planTargets">
     <div class="planCaption"><b>Первая цель</b><span id="planCaptionMode"></span></div>
     <div role="group" aria-label="С кого начать" class="planFoes">${cards}</div>
    </div>
    <div class="planGame">
     <div class="planCaption"><b>Резерв · ${budget} очк.</b><span id="planLeft"></span></div>
     <div class="planPair">${step(1)}${step(2)}
      <section id="agreementStep" hidden><div class="planOpponent"><span>2</span><b id="agreementFoe"></b></div>
       <div id="nextAgreement"><b>Договор</b><small id="levelAgreement"></small></div>
      </section></div>
     <p id="planCoalition"></p>
    </div>
    <section id="agreementPreview" hidden aria-live="polite"></section>
    <div class="planOutcome" aria-live="polite" aria-atomic="true">
     <div class="planAnswer"><span>Две победы <small id="duelProduct"></small></span><b id="duelTotal"></b></div>
     <div class="outcomeMeter" aria-hidden="true"><i></i><i></i><i></i></div>
     <div class="planBreakdown"><span>Поражение в 1-й <b id="lossFirst"></b></span><span>Во 2-й <b id="lossSecond"></b></span></div>
    </div>
    <div class="planAlternatives">${tests}
     ${prepared?'':'<p>Шанс двух побед с учётом единственной попытки.</p>'}
    </div>
    <div class="planFooter"><button class="action" id="planSelect"></button>
    <button class="minor" id="planBack">Назад</button></div>
    <p id="planNotice">Выбор плана не расходует очки.</p>
   </div>`);
  const root=byId('duelPlanner'),value=(name,s)=>byId(name).textContent=s;
  const foes=root.querySelectorAll('[data-plan-target]');
  const choices=[root.querySelectorAll('[data-duel-1]'),root.querySelectorAll('[data-duel-2]')];
  function paint(){
   const p=F.read(g,target,first);
   if(!p)return;
   const q=p.options.find(x=>x.cost===second)||p.best;
   second=q.cost;
   const next=p.others.map(id=>team(g.bots[id])).join(' + ');
   if(!g.scenario){
    byId('duelTreaty').setAttribute('aria-pressed',String(peace));
    byId('twoDuels').setAttribute('aria-pressed',String(!peace));
   }
   value('planCaptionMode',peace?'Шанс и проверки без взноса':prepared?'Лучший шанс выиграть обе':'Максимум без испытания');
   root.querySelector('.planStep:nth-child(2)').hidden=peace;
   root.querySelector('.planOutcome').hidden=peace;
   root.querySelector('.planAlternatives').hidden=peace;
   const body=byId('agreementPreview');
   byId('agreementStep').hidden=body.hidden=!peace;
   for(const [i,button] of foes.entries()){
    const pick=best[i];
    button.setAttribute('aria-pressed',String(pick.id===target));
    const deal=peace?F.treaty(g,pick.id,first):null;
    button.querySelector('b').textContent=pct(peace?deal.first:pick.best.total);
    button.querySelector('small').textContent=peace?deal.deal.rounds+' проверки':pick.cost+' + '+pick.best.cost+' очк.';
    if(peace&&target===pick.id){
     value('agreementFoe',next);
     value('levelAgreement','Баланс '+pct(deal.deal.before)+(deal.deal.before!==deal.deal.after?' → '+pct(deal.deal.after):''));
     body.innerHTML=terms(deal);
    }
   }
   value('duelFoe1',team(g.bots[target]));value('duelFoe2',next);
   value('planLeft',peace?'Первая дуэль · '+first+' очк.':'Останется '+(budget-first-second)+' очк.');
   value('planCoalition','Первая победа даст '+fmt.format(p.profit)+' ед. мощности.'+
    (p.others.length===2?' Остальные объединятся.':''));
   choices.forEach((row,k)=>row.forEach((btn,i)=>{
    const n=costs[i];
    const chance=k===0?F.read(g,target,n)?.first:p.options.find(x=>x.cost===n)?.chance;
    btn.disabled=chance==null;
    btn.setAttribute('aria-pressed',String(n===(k===0?first:second)));
    btn.querySelector('b').textContent=btn.disabled?'—':pct(chance);
   }));
   value('planNotice',peace?'На втором шаге можно передумать и выбрать дуэль.':'Выбор плана не расходует очки.');
   if(peace){value('planSelect','Выбрать · '+first+' очк. и договор');return}
   value('duelProduct',pct(p.first)+' × '+pct(q.chance));
   value('duelTotal',pct(q.total));
   value('lossFirst',pct(100-p.first));value('lossSecond',pct(p.first-q.total));
   const parts=root.querySelectorAll('.outcomeMeter i');
   [100-p.first,p.first-q.total,q.total].forEach((w,i)=>parts[i].style.width=w+'%');
   if(!prepared){
    for(const round of ['First','Second']){
     for(const result of ['win','lost']){
      const what=round.toLowerCase()+(result==='win'?'-win':'-loss');
      const adjusted=F.read(g,target,first,what).options.find(o=>o.cost===second);
      value(result+round,pct(adjusted.total));
     }
    }
   }
   value('planSelect',first+second?'Выбрать · '+first+' + '+second+' очк.':'Выбрать без затрат');
  }
  foes.forEach(button=>button.onclick=()=>{
   const p=best.find(opt=>opt.id===+button.dataset.planTarget);
   target=p.id;
   if(!peace){first=p.cost;second=p.best.cost}
   paint();
  });
  choices[0].forEach((btn,i)=>btn.onclick=()=>{first=costs[i];second=null;paint()});
  choices[1].forEach((btn,i)=>btn.onclick=()=>{second=costs[i];paint()});
  if(!g.scenario){
   byId('twoDuels').onclick=()=>{peace=false;paint()};
   byId('duelTreaty').onclick=()=>{peace=true;paint()};
  }
  byId('planSelect').onclick=()=>{
   ui.select(target);DuelView.open(g,target,ui,first,peace?'accord':second);
  };
  byId('planBack').onclick=()=>previous?
   DuelView.open(g,previous.target,ui,previous.first,previous.second):ui.modal.close();
  paint();ui.modal.scrollTop=0;
 }
 window.DuelPlanner=Object.freeze({open,pct});
})();

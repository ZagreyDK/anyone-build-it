'use strict';
(function(){
 const R=typeof module!=='undefined'?require('./race.js'):window.Race;
 const team=m=>m.members.map(id=>R.labs[id]).join(' + ');
 const votes=m=>m.members.slice().sort().join('');
 const available=m=>Math.max(0,Math.floor(R.own(m)+m.extra)-1);
 const move=(m,n)=>({...m,extra:m.extra+n});
 // Ищем минимальную уступку в целых единицах. Действующие в гонке
 // множители силы и округление процентов учитывает сама Race.odds.
 function minimum(test){
  if(test(0))return 0;
  let low=0,high=1;
  while(!test(high)){
   if(high>1e8)throw new RangeError('Не удалось рассчитать условия договора');
   high*=2;
  }
  while(high-low>1){
   const mid=Math.floor((high+low)/2);
   if(test(mid))high=mid;else low=mid;
  }
  return high;
 }
 function offer(g,id){
  const me=g.bots[g.player],b=g.bots[id];
  if(g.phase!=='final'||g.end||!me.active||!b?.active||b===me)return null;
  const key=votes(me)+'/'+votes(b),draft=g.accord?.talks?.[key];
  const last=g.bots.filter(x=>x.active).length===2;
  const windowSize=10+5*R.has(me,'63'),lo=50-windowSize,hi=50+windowSize;
  const before=R.odds(me,b);
  // Сильная сторона выделяет часть независимых мощностей партнёру.
  // Резерв остаётся вне распоряжения игрока и после объединения.
  const gift=before>hi?Math.min(available(me),minimum(n=>R.odds(move(me,-n),move(b,n))<=hi)):0;
  const ours=move(me,-gift),theirs=move(b,gift);
  // Если собственных мощностей недостаточно, слабая сторона арендует
  // резерв на время подписания. Гарантией служат очки или дополнительная проверка.
  const lease=before<lo?minimum(n=>R.odds(move(ours,n),theirs)>=lo):
    -minimum(n=>R.odds(ours,move(theirs,n))<=hi);
  const myDelta=-gift+Math.max(0,lease),theirDelta=gift+Math.max(0,-lease);
  const after=R.odds(move(me,myDelta),move(b,theirDelta));
  const tests=last?[3,4,5]:[0,1,2];
  const passed=tests.filter(i=>draft?.passed?.includes(i));
  const losses=draft?.losses||0;
  const floor=last?1:0,rounds=floor+1+Number(lease!==0);
  const count=passed.length,secured=count>=rounds;
  const fee=secured?0:(last?16:10)-2*R.has(me,'63')+Math.min(6,losses*2);
  const bond=lease&&count<=floor?Math.ceil(Math.abs(lease)/4):0;
  const cost=fee+bond;
  const allowed=after>=lo&&after<=hi&&me.points>=cost&&count>=floor;
  return {key,last,lo,hi,before,after,myDelta,theirDelta,gift,lease,tests,passed,losses,
   count,rounds,fee,bond,cost,allowed,secured,mandatory:count<floor,penalty:Math.min(3,available(me))};
 }
 function record(g,msg){
  g.log.unshift({at:Math.floor(g.t),id:g.player,msg,important:true,n:++g.events});
  if(g.log.length>90)g.log.pop();
 }
 function book(g){
  return g.accord??={talks:{},signed:[]};
 }
 function attempt(g,id,index,ok){
  const q=offer(g,id);
  if(!q||q.secured||q.passed.includes(index)||!q.tests.includes(index))return false;
  const ledger=book(g),me=g.bots[g.player],partner=team(g.bots[id]);
  const draft=ledger.talks[q.key]??={passed:[],losses:0};
  if(ok){
   draft.passed.push(index);
   record(g,'Договор с '+partner+' · пройдена проверка '+(q.count+1)+' из '+q.rounds);
  }else{
   draft.losses++;me.extra-=q.penalty;
   record(g,'Переговоры с '+partner+' · проверка сорвана · −'+q.penalty+' ед. мощности');
  }
  return true;
 }
 function sign(g,id){
  const q=offer(g,id);
  if(!q?.allowed)return false;
  const me=g.bots[g.player],b=g.bots[id],mine=me.extra,theirs=b.extra;
  const otherName=team(b);
  me.extra+=q.myDelta;b.extra+=q.theirDelta;
  // Общая проверка паритета и реакция двух оставшихся ИИ принадлежат Race.
  if(!R.duel(g,id,true)){
   me.extra=mine;b.extra=theirs;
   return false;
  }
  me.points-=q.cost;
  // В Race.combine поступает и временная мощность переговоров. После
  // подписания аренда заканчивается, переданный резерв остаётся у партнёра.
  me.extra=mine+R.own(b)+theirs-q.gift;
  b.extra=theirs;
  const ledger=book(g);
  ledger.signed.push({members:b.members.slice(),cost:q.cost,reserved:q.gift,
   before:q.before,after:q.after,tests:q.passed,failures:q.losses});
  ledger.talks={};
  record(g,'Договор с '+otherName+' · паритет '+q.after+'% · проверок '+q.count+
   (q.cost?' · −'+q.cost+' очк.':' · без взноса')+(q.gift?' · уступка '+q.gift+' ед.':''));
  if(g.end?.won&&ledger.signed.reduce((n,s)=>n+s.members.length,1)===me.members.length){
   g.end.msg='Все модели добровольно объединились. Вселенная принадлежит общему разуму.';
  }
  return true;
 }
 const colors=(m,b)=>'--us:'+R.colors[m.id]+';--them:'+R.colors[b.id];
 function balance(m,b,q){
  const labels=q.before===q.after?'Баланс сил':'Баланс после уступок';
  return `<div class="accordBalance" style="${colors(m,b)};--old:${q.before}%;--ratio:${q.after}%;--low:${q.lo}%;--width:${q.hi-q.lo}%">
    <div class="accordSides"><span>${team(m)}</span><span>${team(b)}</span></div>
    <div class="accordTrack" aria-hidden="true"><i></i><b></b><em></em></div>
    <div class="accordRatio"><strong>${q.after}%</strong><small>${labels}</small><strong>${100-q.after}%</strong></div>
    <p>${q.before===q.after?'Силы сопоставимы.':'До уступок твоя доля — '+q.before+'%.'} Для слияния нужно ${q.lo}–${q.hi}%.</p>
   </div>`;
 }
 function terms(q){
  const text=[];
  if(q.gift)text.push('Передай партнёру '+q.gift+' ед. мощности. Этот резерв останется у него после слияния.');
  if(q.lease)text.push('Для паритета '+(q.lease>0?'тебе':'партнёру')+' нужен временный резерв в '+Math.abs(q.lease)+' ед. '+
   (q.bond?'Аренда — '+q.bond+' очк. или ещё одна проверка.':'Резерв обеспечен проверкой.'));
  return text.length?'<p class="accordTerms">'+text.join(' ')+'</p>':'';
 }
 function options(q){
  const left=q.rounds-q.count;
  if(!left)return '<p class="accordReady">Проверки пройдены. Взнос снят.</p>';
  const next=q.mandatory?'Для последнего союза обязательна одна проверка.':q.bond?'Следующая проверка покроет аренду.':'Пройди проверку вместо уплаты взноса.';
  const games=window.FocusGame.games;
  return `<section class="accordCheck">
    <div class="accordRow"><b>Проверка доверия</b><span>${q.count} / ${q.rounds}</span></div>
    <p>${next}${left>1?' Чтобы сберечь все очки, выполни '+left+' разных задания.':''}</p>
    <div class="accordTests">${q.tests.map(i=>{
     const done=q.passed.includes(i);
     return `<button type="button" class="minor" data-agree-test="${i}" ${done?'disabled':''}>${done?'✓ ':''}${games[i][0]}</button>`;
    }).join('')}</div>
    <small>Выбери задание. При провале или выходе ${q.penalty?'потеряешь '+q.penalty+' ед. мощности. ': 'ядро уже защищено от потерь. '}${q.losses<3?'Взнос вырастет на 2 очка. ':''}Пройденные проверки сохранятся.</small>
   </section>`;
 }
 function open(g,id,ui,feedback=''){
  const q=offer(g,id);
  if(!q)return;
  const {dialog,modal}=ui,me=g.bots[g.player],b=g.bots[id];
  const amount=q.cost?' · '+q.cost+' очк.':' · без взноса';
  const action=q.mandatory?'Пройди проверку':!q.allowed?'Не хватает '+(q.cost-me.points)+' очк.':q.last?'Подписать и объединить все ИИ':'Подписать договор';
  dialog('Договор',`<div class="accordDialog">
    ${feedback}
    ${balance(me,b,q)}${terms(q)}
    <div class="accordRow"><span>Взнос ${q.fee}${q.bond?' · аренда '+q.bond:''}</span><b>Доступно ${me.points} очк.</b></div>
    <button class="action" id="accordSign" ${q.allowed?'':'disabled'}>${action}${q.allowed?amount:''}</button>
    ${options(q)}
    <button class="minor" id="accordLater">Вернуться к переговорам позже</button>
   </div>`);
  modal.scrollTop=0;
  const signButton=modal.querySelector('#accordSign');
  signButton.onclick=()=>{
   if(!sign(g,id))return;
   modal.close();
   if(!g.end)window.GameSound.cue('success');
   ui.done();
  };
  modal.querySelector('#accordLater').onclick=()=>modal.close();
  for(const button of modal.querySelectorAll('[data-agree-test]')){
   button.onclick=()=>challenge(g,id,+button.dataset.agreeTest,ui);
  }
 }
 function challenge(g,id,index,ui){
  const q=offer(g,id);
  if(!q||q.secured||q.passed.includes(index)||!q.tests.includes(index))return;
  const {dialog,modal}=ui;
  const [name,rule]=window.FocusGame.games[index];
  dialog(name,`<p>Проверка доверия · ${team(g.bots[id])}</p><p>${rule}</p>
    <div id="field"></div><button id="accordStop" class="minor">Прервать${q.penalty?' · −'+q.penalty+' ед. мощности':''}</button>`,true);
  const lock=e=>e.preventDefault();
  modal.addEventListener('cancel',lock);
  modal.scrollTop=0;
  window.GameSound.mode(true,true);
  const cancel=window.FocusGame.start(modal.querySelector('#field'),index,R.has(g.bots[g.player],'12'),(ok,reason)=>{
   modal.removeEventListener('cancel',lock);
   if(!attempt(g,id,index,ok))return;
   window.GameSound.cue(ok?'success':'fail');
   ui.save();
   document.getElementById('race').dataset.key='';
   ui.paint(true);
   open(g,id,ui,`<p class="accordResult ${ok?'pass':'miss'}" role="status">${reason}${!ok&&q.penalty?' −'+q.penalty+' ед. мощности.':''}</p>`);
  });
  modal.querySelector('#accordStop').onclick=cancel;
 }
 function card(root,g,id,ui){
  const q=offer(g,id);
  if(!q){root.innerHTML='<p>Выбери другую модель для переговоров.</p>';return}
  const b=g.bots[id],plan=R.duelPlan(g,id);
  const stake=R.duelStake(g),due=stake===null?null:R.duelPlan(g,id,stake);
  const costInfo=due?'По плану · '+due.cost+' очк. Ставку можно изменить. ':'Победа в дуэли без затрат · '+plan.chance+'%. ';
  const onlyPeace=g.scenario?.id==='accord',onlyDuel=g.scenario?.id==='duel';
  const preferred=!!g.preferAccord&&q.last&&!g.scenario;
  root.innerHTML=`<b>${team(b)}</b>
    <p>${onlyPeace?'':costInfo}${onlyDuel?(due?'':'Выбери объём резерва перед дуэлью.'):q.before===q.after?'Силы позволяют договориться.':'Для договора нужны уступки.'}</p>
    <button class="minor" id="join" ${preferred?'data-planned="true"':''} ${onlyDuel?'hidden':''}>${preferred?'По плану · договор':'Договор'} · ${q.secured?'можно подписать':'доверие '+q.count+'/'+q.rounds}</button>
    <button class="minor" id="absorb" ${onlyPeace?'hidden':''}>Подготовить дуэль · ${(due||plan).chance}%</button>`;
  root.querySelector('#join').onclick=()=>open(g,id,ui);
  root.querySelector('#absorb').onclick=ui.absorb;
 }
 const api=Object.freeze({offer,attempt,sign,card});
 if(typeof module!=='undefined')module.exports=api;else window.Accord=api;
})();

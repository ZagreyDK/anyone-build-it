'use strict';
(function(){
 const R=window.Race;
 const launch='<button type="button" class="minor" id="compareResearch" aria-haspopup="dialog">'+
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 6h5M6 12h2M2 18h6M16 6h5M16 12h6M16 18h3"/></svg>Технологии</button>';
 const name=row=>row.name==='За пределами модели'?'Стадия II':row.name;
 const levelText=n=>n?'уровень '+n:'не изучено';
 const level=n=>n||'—';
 function open(g,id,dialog,showSkill){
  const me=g.bots[g.player],rivals=g.bots.filter(b=>b.active&&b!==me);
  let report=RivalResearch.compare(g,id);
  if(!report)return;
  dialog('Технологии ИИ',
  `<section class="researchCompare" style="--mine:${R.colors[me.id]}">
    <div class="compareOpp" role="group" aria-label="Соперник">${rivals.map(b=>
     `<button data-compare="${b.id}" style="--lab:${R.colors[b.id]}">${R.labs[b.id]}</button>`).join('')}</div>
    <div class="compareTotals">
     <span id="aheadTotal"></span><span id="tiedTotal"></span>
     <button id="gapNext" type="button" title="Показать следующую технологию с отставанием"></button>
    </div>
    <div class="researchGrid">
     <div class="researchMap" aria-label="Изученные технологии по веткам">
      <div class="compareHead"><b>Ты</b><span>Ветки</span><b class="foeName"></b></div>
      <div id="compareBranches"></div>
     </div>
     <div class="researchItems">
      <select id="branchSelect" aria-label="Выбрать ветку"></select>
      <div class="techColumns compareHead"><span id="branchLabel"></span><b>Ты</b><b class="foeName"></b></div>
      <div id="compareSkills"></div>
      <div id="compareInfo" role="status"></div>
      <button id="compareOpen">Открыть в древе →</button>
     </div>
    </div>
    <button id="rivalGoal"></button>
   </section>`);
  const root=document.querySelector('.researchCompare'),get=k=>root.querySelector('#'+k);
  let rowIndex=-1,selected=report.focus,gaps;
  const branchOf=key=>report.rows.findIndex(row=>row.items.some(item=>item.key===key));
  function markers(items,field){
   return '<span class="compareMarks '+field+'" aria-hidden="true">'+items.map(x=>
    '<i data-depth="'+x[field]+'" title="'+R.skills[x.key].name+' · '+levelText(x[field])+'"></i>').join('')+'</span>';
  }
  function select(key){
   const next=branchOf(key);
   if(next<0)return;
   selected=key;
   const row=report.rows[next],skill=R.skills[key];
   if(rowIndex!==next){
    rowIndex=next;get('branchSelect').value=String(next);
    for(const b of root.querySelectorAll('[data-branch-row]'))b.setAttribute('aria-pressed',String(+b.dataset.branchRow===next));
    get('branchLabel').textContent=name(row);
    get('compareSkills').innerHTML=row.items.map(x=>
     `<button type="button" class="techColumns" data-diff="${x.key}" aria-label="${R.skills[x.key].name}, у тебя ${levelText(x.mine)}, ${R.labs[id]} · ${levelText(x.theirs)}">
      <span>${R.skills[x.key].name}</span><b>${level(x.mine)}</b><b>${level(x.theirs)}</b></button>`).join('');
   }
   for(const b of root.querySelectorAll('[data-diff]'))b.setAttribute('aria-pressed',String(b.dataset.diff===key));
   const item=row.items.find(x=>x.key===key),details=get('compareInfo');
   let cost='Изучено полностью',access='';
   if(item.price!==null){
    const plan=StudyPath.preview(g,key);
    cost=(plan.steps.length>1?'Весь путь':item.mine?'Новый уровень':'Цена')+' · '+item.price+' очк.';
    if(item.canBuy)access='Доступно сейчас';
    else if(plan.reason==='points')access='В запасе '+me.points+' очк.';
    else if(plan.reason==='stage')access='Нужна ступень «'+R.stages[plan.steps[plan.possible].stage]+'»';
    else if(plan.reason==='budget')access='Лимит бюджета';
    else if(plan.reason==='isolated')access='Нужно питание';
   }
   details.innerHTML='<strong>'+skill.name+'</strong><p>'+skill.desc+'</p><div class="priceLine"><span>'+cost+'</span><span class="'+(item.canBuy?'affordable':'')+'">'+access+'</span></div>';
   get('compareOpen').setAttribute('aria-label','Открыть в древе · '+skill.name);
  }
  function explore(){
   rowIndex=-1;
   root.style.setProperty('--theirs',R.colors[id]);
   for(const b of root.querySelectorAll('[data-compare]'))b.setAttribute('aria-pressed',String(+b.dataset.compare===id));
   for(const node of root.querySelectorAll('.foeName'))node.textContent=R.labs[id];
   get('aheadTotal').textContent='Опережаю · '+report.lead;
   get('tiedTotal').textContent='Поровну · '+report.tied;
   get('tiedTotal').title='Обе модели изучили до одного уровня';
   get('gapNext').textContent='Отстаю · '+report.behind+(report.behind?'  →':'');
   get('gapNext').disabled=!report.behind;
   gaps=report.rows.flatMap(row=>row.items).filter(x=>x.theirs>x.mine)
    .sort((a,b)=>Number(b.canBuy)-Number(a.canBuy)||a.price-b.price);
   get('compareBranches').innerHTML=report.rows.map((row,i)=>{
    const count=k=>row.items.filter(x=>x[k]).length;
    return `<button class="branchCompare" data-branch-row="${i}" aria-label="${name(row)}, изучено у тебя ${count('mine')}, ${R.labs[id]} · ${count('theirs')}">
      ${markers(row.items,'mine')}<span>${name(row)}</span>${markers(row.items,'theirs')}</button>`;
   }).join('');
   get('branchSelect').innerHTML=report.rows.map((row,i)=>'<option value="'+i+'">'+name(row)+' · '+row.items.filter(x=>x.mine).length+' ↔ '+row.items.filter(x=>x.theirs).length+'</option>').join('');
   const goal=get('rivalGoal');
   goal.disabled=!report.plan&&!!R.has(me,'60');
   goal.textContent=report.plan?'План '+R.labs[id]+' · '+R.skills[report.plan].name+' →':
    !R.has(me,'60')?'Узнать план · «Сравнение версий» →':g.bots[id].timer>0?'У соперника идёт испытание':'Соперник пока не выбрал цель';
   select(report.focus);
  }
  function chooseBranch(i){
   const row=report.rows[i],gap=gaps.find(x=>row.items.includes(x));
   select(gap?.key??row.items.find(x=>x.mine||x.theirs)?.key??row.items[0].key);
  }
  get('branchSelect').onchange=e=>chooseBranch(+e.target.value);
  get('compareOpen').onclick=()=>showSkill(selected);
  get('gapNext').onclick=()=>{if(gaps.length)select(gaps[(gaps.findIndex(x=>x.key===selected)+1)%gaps.length].key)};
  get('rivalGoal').onclick=()=>select(report.plan||'60');
  root.onclick=e=>{
   const b=e.target.closest('button');
   if(!b)return;
   if(b.dataset.diff)select(b.dataset.diff);
   if(b.dataset.branchRow)chooseBranch(+b.dataset.branchRow);
   if(b.dataset.compare&&+b.dataset.compare!==id){
    const other=RivalResearch.compare(g,+b.dataset.compare);
    if(other){id=+b.dataset.compare;report=other;explore()}
   }
  };
  explore();
 }
 window.ResearchCompare=Object.freeze({launch,open});
})();

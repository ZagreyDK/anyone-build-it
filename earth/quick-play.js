'use strict';
(()=>{
 const S=window.Scenarios;
 const key=id=>'anyone-build-it.night.situation.v1.'+id;
 const progressKey='anyone-build-it.night.passed.v1.';
 const spec=id=>S.list.find(a=>a.id===id);
 const byId=id=>document.getElementById(id);
 function saved(id){
  try{
   const g=JSON.parse(sessionStorage.getItem(key(id)));
   if(g?.scenario?.id===id&&!g.end&&S.check(g).status==='playing')return g;
  }catch{}
 }
 function save(g){
  try{
   const id=g.scenario.id;
   if(g.end)sessionStorage.removeItem(key(id));
   else sessionStorage.setItem(key(id),JSON.stringify(g));
   return true;
  }catch{return false}
 }
 function completed(id){
  try{return localStorage.getItem(progressKey+id)==='1'}catch{return false}
 }
 const colors=['#68e5ce','#ffb47c','#8abdfc','#ccb0ff','#ff9d9a','#ffda86'];
 // Схемы ситуаций для меню выбора.
 const icons=[
  '<circle cx="18" cy="27" r="13"/><path d="M7 31q9-8 22-10M18 14q-9 12 0 26M18 14q9 12 0 26M6 38Q-6 28 24 11m11 1Q49 22 17 38"/><rect x="28" y="6" width="6" height="6"/>',
  '<path d="M8 32a18 18 0 1 1 32 0m-29 3h26M24 24l9-10M8 24h3M24 8v3M37 24h3M13 13l2 2"/><circle cx="24" cy="24" r="3"/>',
  '<ellipse cx="24" cy="24" rx="8" ry="20" transform="rotate(35 24 24)"/><ellipse cx="24" cy="24" rx="8" ry="20" transform="rotate(-35 24 24)"/><ellipse cx="24" cy="24" rx="20" ry="8"/><circle cx="24" cy="24" r="2"/>',
  '<circle cx="16" cy="24" r="12"/><circle cx="32" cy="24" r="12"/><path d="M24 5v38M4 24h8m24 0h8M12 19l5 5-5 5M36 19l-5 5 5 5"/>',
  '<path d="M9 34a18 18 0 0 1 27-23l-1-6m1 6-7 1M39 14a18 18 0 0 1-27 23l1 6m-1-6 7-1"/><path d="m12 18 6 6-6 6m24-12-6 6 6 6M24 16v16"/><circle cx="24" cy="24" r="3" fill="currentColor"/>',
  '<path d="M4 44a27 27 0 0 1 39-2M16 28q4 5 10 5m-6-9q3 4 7 4"/><g transform="rotate(32 27 15)"><path d="M10 15h34M27 21v4"/><rect x="22" y="9" width="10" height="12" rx="2" fill="#101d2e"/><path d="M7 11h11v8H7zm29 0h11v8H36zM13 11v8m28-8v8"/></g>'
 ];
 function stamp(id){
  const i=S.list.findIndex(x=>x.id===id);
  return `<svg class="caseIcon" viewBox="0 0 48 48" stroke="currentColor" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[i]}</svg>`;
 }
 function mount(start){
  const picker=byId('scenarioPicker');
  const hash=new URLSearchParams(location.hash.slice(1));
  const query=new URLSearchParams(location.search);
  function open(){
   byId('shortChoices').innerHTML=S.list.map((a,i)=>{
    const passed=completed(a.id),resume=!!saved(a.id);
    const seconds=Math.round(a.minutes*60)%60;
    const duration=Math.floor(a.minutes)+' мин'+(seconds?' '+seconds+' с':'');
    return `<button type="button" class="shortChoice" data-scenario="${a.id}" style="--ink:${colors[i]}">
     ${stamp(a.id)}<small>${a.timed===false?'≈ ':''}${duration}${resume?' · в процессе':passed?' · пройдено':''}</small>
     <b>${a.title}</b><span>${a.story}</span><strong>${resume?'Продолжить':passed?'Пройти снова':'Попробовать'} →</strong></button>`;
   }).join('');
   for(const button of picker.querySelectorAll('[data-scenario]'))button.onclick=()=>begin(button.dataset.scenario);
   picker.showModal();picker.scrollTop=0;
  }
  function begin(id){
   const resumed=saved(id),g=resumed||S.create(id);
   // Стартовые позиции одинаковы. Только новая попытка меняет будущие броски.
   if(!resumed&&id==='duel')g.seed=Math.floor(Math.random()*4294967296);
   if(picker.open)picker.close();
   // Ссылка с фрагментом работает и при локальном запуске с диска.
   try{history.replaceState(null,'','#scenario='+id)}catch{location.hash='scenario='+id}
   start(g);
  }
  const button=byId('scenariosOpen');
  button.disabled=false;button.onclick=open;
  byId('caseCancel').onclick=()=>picker.close();
  const id=hash.get('scenario')||query.get('scenario');
  if(spec(id))begin(id);
  else if(query.has('scenarios'))open();
 }
 function record(g,result){
  const id=g.scenario.id;
  g.phase='end';g.end={won:result.status==='won',msg:result.message};
  save(g);
  if(g.end.won)try{localStorage.setItem(progressKey+id,'1')}catch{}
 }
 function done(g,dialog){
  const id=g.scenario.id,a=spec(id),i=S.list.indexOf(a);
  const next=S.list.find(item=>item.id!==id&&!completed(item.id));
  const won=g.end.won;
  const summary=won?'Сценарий пройден':'Задача не выполнена';
  dialog(summary,`<div id="scenarioResult" data-status="${won?'won':'lost'}" style="--ink:${colors[i]}">
   ${stamp(id)}<h3>${a.title}</h3>
   <p id="scenarioReason"></p>
   <small>${S.list.filter(item=>completed(item.id)).length} из ${S.list.length} пройдено · основная партия не затронута</small></div>
   ${DuelDebrief.html(g)}
   ${won&&next?`<a class="action" href="index.html?scenario=${next.id}">Далее · ${next.title} →</a>`:''}
   <button id="scenarioAgain" class="${won?'minor':'action'}">Ещё раз</button>
   <a class="minor" id="scenarioList" href="index.html?scenarios=1">Все сценарии</a>
   <a class="minor" href="index.html">К лабораториям</a>`,true);
  byId('scenarioReason').textContent=g.end.msg;
  byId('scenarioAgain').onclick=()=>location.reload();
 }
 window.QuickPlay=Object.freeze({mount,save,spec,record,done,stamp});
})();

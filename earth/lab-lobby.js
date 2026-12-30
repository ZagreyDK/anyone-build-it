'use strict';
(()=>{
 const get=id=>document.getElementById(id);
 const store=LabSlots.create(()=>localStorage);
 let transient='',failure='';
 const messages={
  storage:'Браузер не разрешил сохранять партии.',
  quota:'В браузере нет места для нового сохранения.',
  conflict:'В другой вкладке эта кампания изменилась. Её прогресс защищён от перезаписи.',
  corrupt:'Одно из сохранений не удалось прочитать. Его данные сохранены.',
  invalid:'Формат партии не распознан.'
 };
 const errorText=code=>messages[code]||'Не удалось сохранить партию.';
 const status=()=>failure?errorText(failure)+' Текущие изменения останутся только в этой вкладке.':
  'Автосохранение включено. У каждой лаборатории своя партия.';
 function write(game){
  const ok=!transient&&store.write(game);
  const next=ok?'':transient||store.error()||'storage';
  if(failure!==next){
   failure=next;
   const box=get('saveProblem');
   box.hidden=!failure;box.textContent=failure?errorText(failure):'';
   get('controls').classList.toggle('unsaved',!!failure);
  }
  return ok;
 }
 function attach(sites,preview,select,begin){
  const start=get('startGame'),resume=get('resumeSave'),recall=get('labRecall');
  const picker=get('sitePicker'),alert=get('labProblem'),confirm=get('labReset');
  const bonus=get('siteDetails'),labels=sites.map(site=>site.button.getAttribute('aria-label'));
  let games=[],stats=[],index=0,running=false,updated=false,issue='';
  const text=(id,value)=>{get(id).textContent=value};
  const day=d=>'День '+d.day;
  const dayTags=sites.map(({button})=>{
   const tag=document.createElement('span');tag.className='labDay';tag.hidden=true;button.append(tag);
   return tag;
  });
  function message(value=''){
   alert.hidden=!value;alert.textContent=value;
  }
  function refresh(){
   games=store.list();
   issue=store.error();
   stats=games.map(g=>LabDigest.read(g));
   const count=stats.filter(Boolean).length;
   picker.classList.toggle('hasGames',count>0);
   text('labCount',count?'Партии · '+count+' из 4':'');
   get('labCount').hidden=!count;
   sites.forEach(({button,pin},id)=>{
    const d=stats[id],tag=dayTags[id];
    tag.hidden=!d;tag.textContent=d?day(d):'';
    const name=labels[id]+(d?', сохранение, '+day(d)+', '+d.stage:'');
    button.setAttribute('aria-label',name);pin.setAttribute('aria-label',name);
   });
  }
  const tour=get('labTour'),locate=get('recallTour');
  let centers=[],cursor=-1;
  function endTour(home=false){
   cursor=-1;tour.hidden=true;preview.focus(null);
   locate.setAttribute('aria-expanded','false');
   if(home){EarthView.focusSite(sites[index]);locate.focus({preventScroll:true})}
  }
  function visit(n,fly=true){
   if(!centers.length||running)return;
   cursor=(n+centers.length)%centers.length;
   const c=centers[cursor];
   text('tourCity',c.city);text('tourStep',(cursor+1)+' / '+centers.length);
   tour.hidden=false;locate.setAttribute('aria-expanded','true');
   get('tourPrev').hidden=get('tourNext').hidden=centers.length===1;
   preview.focus(c.id);
   if(fly)EarthView.focusSite(c,2.14);
  }
  locate.onclick=()=>{
   if(cursor!==-1)return endTour(true);
   visit(0);get('tourCenter').focus({preventScroll:true});
  };
  get('tourPrev').onclick=()=>visit(cursor-1);
  get('tourNext').onclick=()=>visit(cursor+1);
  get('tourCenter').onclick=()=>visit(cursor);
  get('tourEnd').onclick=()=>endTour(true);
  window.addEventListener('keydown',e=>{
   if(cursor<0||running||e.target.closest?.('dialog')||e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.key==='Escape'){e.preventDefault();endTour(true);return}
   if(!tour.contains(e.target))return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();visit(cursor+(e.key==='ArrowLeft'?-1:1));
   }
  },true);
  function highlight(i,preserve=false){
   if(running)return;
   index=i;
   const d=stats[i];
   message(games[i]&&!d?'Сохранение не распознано. Новая игра будет доступна только в этой вкладке.':issue?errorText(issue):'');
   const previous=preserve?centers[cursor]?.id:null;
   centers=preview.show(d?games[i]:null);
   locate.disabled=!centers.length;
   const keep=centers.findIndex(c=>c.id===previous);
   if(keep>=0)visit(keep,false);else endTour();
   picker.classList.toggle('hasRun',!!d);
   bonus.hidden=!!d;recall.hidden=resume.hidden=!d;
   text('startLabel',d?'Заново':'Начать игру');
   start.setAttribute('aria-label',(d?'Начать заново · ':'Начать игру · ')+sites[i].name);
   if(!d)return;
   text('resumeText','Продолжить · '+day(d));
   resume.setAttribute('aria-label','Продолжить · '+sites[i].name+' · '+day(d));
   text('recallStage',d.stage);text('recallRank',d.rank+' место');
   text('recallMetric',d.metric);text('recallValue',Math.floor(d.progress*100+1e-7)+'%');
   get('recallBar').style.width=(100*d.progress)+'%';
   text('recallLinks',d.links);text('recallPoints',d.points);text('recallWorry',d.worry+'%');
   text('recallHeadline',d.headline);text('recallDetail',d.detail);
   get('recallNext').dataset.tone=d.tone;
   get('recallWorry').classList.toggle('high',d.worry>=70);
  }
  function reload(){
   if(running)return;
   if(confirm.open){updated=true;return}
   refresh();highlight(index,true);
  }
  function enter(fresh){
   if(running||!EarthView.state.ready)return;
   const previous=games[index];
   if(!fresh&&!previous)return;
   transient='';
   // Сравниваем с той же версией, которую видел игрок до подтверждения.
   if(previous&&!stats[index])transient='corrupt';
   else if(!store.begin(index,previous)){
    const why=store.error();
    if(why==='conflict'){
     reload();
     message('В другой вкладке изменился прогресс. Проверь обновлённую карточку и выбери действие ещё раз.');
     return;
    }
    transient=why;
   }
   begin(fresh?null:previous);
  }
  function replace(){
   const site=sites[index],d=stats[index];
   text('resetLab',site.name);
   text('resetState',day(d)+' · '+d.stage+' · '+d.metric+' · '+Math.floor(d.progress*100+1e-7)+'%');
   text('resetBonus',site.rules.text);
   confirm.style.setProperty('--tone',site.color);
   confirm.showModal();get('resetCancel').focus({preventScroll:true});
  }
  get('resetCancel').onclick=()=>confirm.close();
  get('resetApply').onclick=()=>{
   updated=false;confirm.close();enter(true);
  };
  confirm.onclose=()=>{if(updated){updated=false;reload()}};
  resume.onclick=()=>enter(false);
  start.onclick=()=>stats[index]?replace():enter(true);
  window.addEventListener('storage',e=>{
   if(e.key===null||e.key===LabSlots.key||e.key.startsWith(LabSlots.key+'.lab.'))reload();
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)reload()});
  return {
   initial(){
    refresh();
    const recent=store.latest()?.player,preferred=stats[recent]?recent:stats.findIndex(Boolean);
    select(preferred<0?0:preferred,preferred>=0);
   },
   highlight,
   ready(){resume.disabled=false},
   close(){
    running=true;endTour();preview.clear();centers=[];games=[];stats=[];
    sites.forEach(({pin},id)=>pin.setAttribute('aria-label',labels[id]));
   }
  };
 }
 window.LabLobby=Object.freeze({attach,write,status,saved:store.latest});
})();

'use strict';
(()=>{
 const key='anyone-build-it.night.race.v1';
 const archive=id=>key+'.lab.'+id;
 const lab=id=>Number.isInteger(id)&&id>=0&&id<4;
 const corrupt=Symbol('corrupt');
 function campaign(g){
  return g?.version===1&&!g.scenario&&lab(g.player)&&
   Array.isArray(g.bots)&&g.bots.length===4&&
   [0,1,2,3].every(i=>g.bots[i]?.id===i&&g.bots[i].owned&&typeof g.bots[i].owned==='object')&&
   Number.isFinite(g.t)&&g.t>=0&&['race','final','end'].includes(g.phase);
 }
 function decode(raw,id){
  if(raw===null)return null;
  let g;
  try{g=JSON.parse(raw)}catch{throw corrupt}
  if(!campaign(g)||(id!=null&&g.player!==id))throw corrupt;
  return g;
 }
 const live=g=>g?.phase==='end'||g?.end?null:g;
 function create(storage=()=>localStorage){
  let session=null,error='';
  function fail(code){error=code;return false}
  function attempt(fn,fallback=false){
   error='';
   try{return fn(storage())}
   catch(e){
    const full=e?.name==='QuotaExceededError'||e?.name==='NS_ERROR_DOM_QUOTA_REACHED'||e?.code===22||e?.code===1014;
    fail(e===corrupt?'corrupt':full?'quota':'storage');
    return fallback;
   }
  }
  // Главный ключ содержит ровно один снимок исходного формата. Архив
  // этой же лаборатории может быть старее, в том числе после поражения.
  const latest=()=>attempt(db=>live(decode(db.getItem(key))),null);
  function list(){
   const games=Array(4).fill(null);
   return attempt(db=>{
    // У нечитаемого главного ключа неизвестен владелец. Не предлагаем
    // его потенциально устаревшие дубликаты из архива.
    const main=decode(db.getItem(key));
    for(let i=0;i<games.length;i++){
     if(main?.player===i){games[i]=live(main);continue}
     try{games[i]=live(decode(db.getItem(archive(i)),i))}
     catch(e){if(e!==corrupt)throw e;error='corrupt'}
    }
    return games;
   },games);
  }
  // При выборе лаборатории фиксируем её исходный снимок. Просмотр
  // текущих сохранений в меню не меняет точку сравнения открытой игры.
  function begin(id,snapshot){
   session=null;
   if(!lab(id))return fail('invalid');
   return attempt(db=>{
    const head=db.getItem(key),main=decode(head);
    const raw=main?.player===id?head:db.getItem(archive(id));
    const g=main?.player===id?main:decode(raw,id);
    if(snapshot!==undefined&&JSON.stringify(snapshot)!==JSON.stringify(live(g)))return fail('conflict');
    session={id,raw,written:false};
    return true;
   });
  }
  function write(g){
   if(!session||!campaign(g)||g.player!==session.id)return fail('invalid');
   return attempt(db=>{
    const {id,raw}=session;
    const next=JSON.stringify(g);
    const head=db.getItem(key),main=decode(head);
    const switching=main?.player!==id;
    if((switching?db.getItem(archive(id)):head)!==raw)return fail('conflict');
    // Вкладка без изменений не должна возвращать фокус со свежей партии
    // в другой лаборатории при очередном автосохранении или закрытии.
    if(next===raw&&(!switching||session.written)){session.written=true;return true}
    if(switching&&main){
     // Только после успешного архивирования можно заменять главный
     // снимок. Даже если вторую запись отклонят, основная игра цела.
     if(db.getItem(key)!==head)return fail('conflict');
     const backup=archive(main.player);
     db.setItem(backup,head);
     if(db.getItem(backup)!==head)return fail('storage');
     if(db.getItem(archive(id))!==raw)return fail('conflict');
    }
    if(db.getItem(key)!==head)return fail('conflict');
    db.setItem(key,next);
    const saved=db.getItem(key);
    if(saved!==next)return fail(saved===head?'storage':'conflict');
    session={id,raw:next,written:true};
    return true;
   });
  }
  return Object.freeze({latest,list,begin,write,error:()=>error});
 }
 const api=Object.freeze({key,create});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.LabSlots=api;
})();

'use strict';
(function(){
 const R=typeof module==='undefined'?window.Race:require('./race.js');
 const Study=typeof module==='undefined'?window.StudyPath:require('./study-path.js');
 const groups=R.data.map(([, ,...skills],i)=>skills.map((_,j)=>''+i+j));
 groups.push(['acoustic','thermal'],['Q','S','O']);

 function compare(g,id){
  if(g?.phase!=='race'||g.end||!Number.isInteger(id)||id===g.player)return null;
  const me=g.bots[g.player],rival=g.bots[id];
  if(!me?.active||!rival?.active)return null;
  let lead=0,behind=0,tied=0,missing=null,catchUp=null;
  const rows=groups.map(keys=>{
   const items=keys.map(key=>{
    const mine=R.has(me,key),theirs=R.has(rival,key);
    const route=Study.quote(me,key);
    const price=route?.total??null;
    // У слишком дорогих и ещё закрытых путей можно не копировать всю партию.
    // Остальные проверяем целиком, в том числе резерв очков на переход.
    const canBuy=!!route&&price<=me.points&&route.steps.every(step=>step.stage<=me.level)&&
      Study.preview(g,key)?.possible===route.steps.length;
    const item={key,mine,theirs,price,canBuy};
    if(mine>theirs)lead++;
    else if(mine<theirs){
     behind++;
     if(!mine&&canBuy&&(!missing||price<missing.price))missing=item;
     if(!catchUp||price<catchUp.price)catchUp=item;
    }else if(mine)tied++;
    return item;
   });
   return {name:R.skills[keys[0]].branch,items};
  });
  const plan=R.has(me,'60')&&!(rival.timer>0)?R.choose(rival)??null:null;
  const focus=missing?.key??catchUp?.key??(Object.hasOwn(R.skills,rival.last)?rival.last:'00');
  return {rows,lead,behind,tied,plan,focus};
 }
 const api=Object.freeze({compare});
 if(typeof module!=='undefined')module.exports=api;
 else window.RivalResearch=api;
})();

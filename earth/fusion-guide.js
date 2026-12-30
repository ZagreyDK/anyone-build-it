'use strict';
(function(){
 // На поле 4×4 занятые клетки могут только исчезать. После разрыва
 // связности ни одно слияние уже не соединит две группы.
 const beside=Array.from({length:16},(_,i)=>
  [i-4,i+1,i+4,i-1].filter(j=>j>=0&&j<16&&Math.abs((i&3)-(j&3))+Math.abs((i>>2)-(j>>2))===1));
 function disconnected(mask){
  let seen=0,pending=mask&-mask;
  while(pending){
   seen|=pending;
   const horizontal=((seen&0x7777)<<1)|((seen&0xeeee)>>1);
   pending=(horizontal|(seen<<4)|(seen>>4))&mask&~seen;
  }
  return seen!==mask;
 }
 function analyze(cells){
  const field=cells.slice(),blocked=new Set();
  const mask=field.reduce((bits,x,i)=>x?bits|(1<<i):bits,0);
  const split=disconnected(mask);
  if(field.includes(32))return {solvable:true,move:null,split};
  function search(used){
   if(disconnected(used))return null;
   // В раскладе не больше 11 ядер. Состояния повторяются, когда пары
   // можно собрать в разном порядке. Кэш действует только до конца хода.
   const key=field.join('.');
   if(blocked.has(key))return null;
   for(let i=0;i<16;i++){
    const x=field[i];
    if(!x)continue;
    for(const j of beside[i]){
     if(field[j]!==x)continue;
     field[i]=0;field[j]=2*x;
     const ok=x===16||search(used^(1<<i));
     field[i]=field[j]=x;
     if(ok)return [i,j];
    }
   }
   blocked.add(key);
   return null;
  }
  const move=search(mask);
  return {solvable:!!move,move,split};
 }
 const api=Object.freeze({analyze});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else window.FusionGuide=api;
})();

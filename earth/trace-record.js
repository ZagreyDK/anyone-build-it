'use strict';
(()=>{
 // Последнее пройденное тренировочное поле каждого размера живёт отдельно от партии.
 // Положительный номер (и 0) добавляет клетку. Отрицательный оставляет столько клеток.
 const key=i=>'anyone-build-it.night.trace.v1.'+i;
 function save({index,layout,ghost}){
  if((index!==0&&index!==3)||!ghost||ghost.frames.length>2048)return false;
  try{
   let length=0;
   const moves=ghost.frames.map(({at,path})=>{
    const action=path.length>length?path.at(-1):-path.length;
    length=path.length;
    return [Math.round(at*1000),action];
   });
   localStorage.setItem(key(index),JSON.stringify([layout.marks,layout.walls,ghost.time,moves]));
   return true;
  }catch{return false}
 }
 function load(index){
  if(index!==0&&index!==3)return null;
  try{
   const raw=localStorage.getItem(key(index));
   if(!raw||raw.length>32768)return null;
   const n=index===0?5:6,[marks,walls,time,moves]=JSON.parse(raw);
   if(!Array.isArray(marks)||marks.length!==n-1||!Array.isArray(walls)||walls.length>(n===5?6:10)||
    !Number.isFinite(time)||time<=0||time>(n===5?28:37)||!Array.isArray(moves)||!moves.length||moves.length>2048)return null;
   const cells=marks.concat(walls),valid=i=>Number.isInteger(i)&&i>=0&&i<n*n;
   if(!cells.every(valid)||new Set(cells).size!==cells.length)return null;
   // Восстанавливаем только последовательность допустимых движений от А до Б.
   const path=[],frames=[];
   let last=0;
   for(const [ms,action] of moves){
    const from=path.at(-1);
    if(!Number.isInteger(ms)||ms<last||ms>Math.round(time*1000)||!Number.isInteger(action)||from===marks.at(-1))return null;
    last=ms;
    if(action<0){
     if(-action>=path.length)return null;
     path.length=-action;
    }else{
     if(!valid(action)||walls.includes(action)||path.includes(action))return null;
     if(!path.length? action!==marks[0] : Math.abs(from%n-action%n)+Math.abs((from/n|0)-(action/n|0))!==1)return null;
     if(marks.includes(action)&&action!==marks.find(i=>!path.includes(i)))return null;
     path.push(action);
    }
    frames.push({at:ms/1000,path:path.slice()});
   }
   if(path.at(-1)!==marks.at(-1))return null;
   return {index,layout:{n,marks,walls},ghost:{time,frames}};
  }catch{return null}
 }
 const api=Object.freeze({load,save});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.TraceRecord=api;
})();

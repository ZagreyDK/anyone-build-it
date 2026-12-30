'use strict';
(function(factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else window.SyncGrid=factory();
})(function(){
 // Нумерация по строкам, слева направо. Бит 0 — верхняя левая клетка.
 const full=511;
 const masks=Array.from({length:9},(_,i)=>{
  const bit=1<<i;
  return bit|(i>=3?bit>>3:0)|(i<6?bit<<3:0)|(i%3?bit>>1:0)|(i%3<2?bit<<1:0);
 });
 function cross(i){
  if(!Number.isInteger(i)||i<0||i>8)throw new RangeError('Номер клетки от 0 до 8');
  return masks[i];
 }
 function check(state){
  if(!Number.isInteger(state)||state<0||state>full)throw new RangeError('Поле должно содержать 9 бит');
 }
 function tap(state,i){
  check(state);
  return state^cross(i);
 }

 // Нажатие обратимо. При обходе от цели по слоям первый найденный путь кратчайший.
 const layers=[[full]],paths=Array(full+1);
 paths[full]=[];
 for(let d=0;d<layers.length;d++){
  for(const state of layers[d])for(let i=0;i<9;i++){
   const next=state^masks[i];
   if(paths[next])continue;
   paths[next]=[i,...paths[state]];
   (layers[d+1]??=[]).push(next);
  }
 }
 function moves(state){
  check(state);
  return paths[state].slice();
 }
 function create(count,rng=Math.random){
  if(!Number.isInteger(count)||!layers[count])throw new RangeError('Нет полей с такой длиной решения');
  const layer=layers[count],r=rng();
  if(!(r>=0&&r<1))throw new RangeError('Ожидается случайное число от 0 до 1, не включая 1');
  return layer[Math.floor(r*layer.length)];
 }
 return Object.freeze({full,cross,tap,moves,create});
});

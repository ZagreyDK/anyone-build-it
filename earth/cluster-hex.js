'use strict';
(function(factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else window.ClusterHex=factory();
})(function(){
 const nodes=[];
 for(let r=-2;r<=2;r++)for(let q=-2;q<=2;q++)if(Math.abs(q+r)<=2)nodes.push({q,r,neighbors:[]});
 const count=nodes.length,full=(1<<count)-1;
 const adj=nodes.map(a=>{
  let mask=0;
  nodes.forEach(({q,r},i)=>{
   const x=a.q-q,y=a.r-r;
   if(Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))===1){
    a.neighbors.push(i);mask|=1<<i;
   }
  });
  Object.freeze(a.neighbors);Object.freeze(a);
  return mask;
 });
 Object.freeze(nodes);
 function generator(seed){
  let x=seed>>>0;
  return ()=>{
   x=(x+0x9e3779b9)>>>0;
   let y=Math.imul(x^x>>>16,0x21f0aaad);
   y=Math.imul(y^y>>>15,0x735a2d97);
   return ((y^y>>>15)>>>0)/4294967296;
  };
 }
 function create(seed=1,difficulty=1){
  seed=seed>>>0;difficulty=Math.max(0,Math.min(2,difficulty|0));
  const random=generator(seed),cells=Array(count).fill(0),weights=Array(count).fill(0);
  cells[0]=1;cells[18]=2;weights[9]=3;
  // Одинаковая стартовая позиция у обеих лабораторий.
  for(let i=1;i<9;i++)weights[i]=weights[18-i]=1+Math.floor(random()*3);
  return {cells,weights,turn:1,winner:0,score:[0,0,0],total:weights.reduce((a,b)=>a+b),seed,difficulty};
 }
 const index=bit=>31-Math.clz32(bit);
 function ring(mask){
  let result=0;
  for(let bits=mask;bits;bits&=bits-1)result|=adj[index(bits&-bits)];
  return result;
 }
 function owned(cells,side){
  let mask=0;
  for(let i=0;i<count;i++)if(cells[i]===side)mask|=1<<i;
  return mask;
 }
 function moves(board,side=board.turn){
  const list=[];
  if(board.winner||(side!==1&&side!==2))return list;
  const {cells}=board;
  for(let bits=ring(owned(cells,side))&owned(cells,0);bits;bits&=bits-1)list.push(index(bits&-bits));
  return list;
 }
 function take(board,id){
  const side=board.turn;
  if(!Number.isInteger(id)||!moves(board).includes(id))return false;
  board.cells[id]=side;
  board.score[side]+=board.weights[id];
  if(2*board.score[side]>board.total){
   board.winner=side;board.turn=0;
  }else if(moves(board,3-side).length)board.turn=3-side;
  return true;
 }
 function connected(mask,start){
  let area=1<<start;
  while(true){
   const next=area|(ring(area)&mask);
   if(next===area)return area===mask;
   area=next;
  }
 }
 function valid(b){
  if(!b||!Number.isInteger(b.seed)||b.seed!==(b.seed>>>0)||![0,1,2].includes(b.difficulty))return false;
  const {cells,weights,turn,winner,score,total}=b;
  if(!Array.isArray(cells)||!Array.isArray(weights)||!Array.isArray(score)||
   cells.length!==count||weights.length!==count||score.length!==3||cells[0]!==1||cells[18]!==2)return false;
  const original=create(b.seed,b.difficulty);
  if(total!==original.total)return false;
  const sum=[0,0,0],taken=[0,0,0];
  for(let i=0;i<count;i++){
   const h=cells[i];
   if(![0,1,2].includes(h)||weights[i]!==original.weights[i])return false;
   if(h){sum[h]+=weights[i];taken[h]++}
  }
  if(!sum.every((z,i)=>score[i]===z))return false;
  const a=owned(cells,1),c=owned(cells,2),free=full&~(a|c);
  if(!connected(a,0)||!connected(c,18))return false;
  const diff=taken[1]-taken[2],canA=!!(ring(a)&free),canB=!!(ring(c)&free);
  // Когда граница полностью закрыта, ход всегда достаётся другой стороне.
  if((diff<0&&canA)||(diff>1&&canB))return false;
  const won=2*sum[1]>total?1:2*sum[2]>total?2:0;
  if(winner!==won)return false;
  if(won){
   if(turn!==0||(diff>0?1:2)!==won)return false;
  }else if(turn!==(!canA?2:!canB?1:diff===0?1:2))return false;
  // Связные территории при равном числе ходов можно выстроить от баз
  // по очереди. Проверяем исключения: решающий ход и серию без ответа.
  const extra=diff>0?diff-1:-diff;
  if(!extra&&!won)return true;
  const [ours,theirs,base]=diff>0?[a,c,0]:[c,a,18];
  const fixed=(1<<base)|(extra?ring(theirs):0),seen=new Set();
  function undo(mask,n,need){
   if(!n)return true;
   if(seen.has(mask))return false;
   seen.add(mask);
   // Когда соперник уже окружён, граница с ним не менялась.
   for(let bits=mask&~fixed;bits;bits&=bits-1){
    const bit=bits&-bits;
    if(weights[index(bit)]>=need&&connected(mask^bit,base)&&undo(mask^bit,n-1,0))return true;
   }
   return false;
  }
  return undo(ours,extra||1,won?sum[won]-Math.floor(total/2):0);
 }
 function choose(board){
  const side=board.turn;
  if(!side||board.winner)return -1;
  const {cells,weights,difficulty,score,total}=board;
  const me=owned(cells,side),them=owned(cells,3-side),free=full&~(me|them);
  const random=generator(board.seed^me^Math.imul(them,0x6d2b79f5));
  const first=ring(me)&free,second=ring(them)&free;
  if(!first)return -1;
  function value(bits){
   let sum=0;
   for(;bits;bits&=bits-1)sum+=weights[index(bits&-bits)];
   return sum;
  }
  // Оцениваем свободные узлы по числу ходов от границ двух сетей.
  // Одно и то же расстояние даёт небольшое преимущество тому, кто ходит.
  function potential(a,b,open){
   let pending=open,gain=0;
   while(pending&&(a||b)){
    const mine=a&pending,other=b&pending;
    gain+=value(mine&~other)-value(other&~mine)+.18*value(mine&other);
    pending&=~(mine|other);
    a=ring(mine)&pending;b=ring(other)&pending;
   }
   return gain;
  }
  function search(a,b,open,left,right,depth,alpha,beta){
   if(right*2>total)return -100-depth;
   // Когда ходов у одной стороны больше нет, другая достроит всю сеть.
   if(!a)return -100;
   if(!b)return 100;
   if(!depth)return left-right+.68*potential(a,b,open);
   let best=-Infinity;
   for(let bits=a;bits;bits&=bits-1){
    const bit=bits&-bits,id=index(bit),rest=open^bit;
    const gain=-search(b&rest,(a|adj[id])&rest,rest,right,left+weights[id],depth-1,-beta,-alpha);
    best=Math.max(best,gain);alpha=Math.max(alpha,gain);
    if(alpha>=beta)break;
   }
   return best;
  }
  // Случайная часть оценки воспроизводится после загрузки. На старших
  // уровнях меньше разброс и глубже просмотр. Решающие ходы важнее шума.
  const depth=[1,2,4][difficulty],noise=[27,12,6][difficulty];
  let choice=-1,best=-Infinity;
  for(let bits=first;bits;bits&=bits-1){
   const bit=bits&-bits,id=index(bit),rest=free^bit;
   const rank=-search(second&rest,(first|adj[id])&rest,rest,score[3-side],score[side]+weights[id],depth-1,-Infinity,Infinity);
   const v=rank+noise*random();
   if(v>best){choice=id;best=v}
  }
  return choice;
 }
 return Object.freeze({nodes,create,moves,take,choose,valid});
});

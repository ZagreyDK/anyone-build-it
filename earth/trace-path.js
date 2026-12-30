'use strict';
(()=>{
 // Нумерация клеток слева направо, затем сверху вниз.
 function grid(n){
  return Array.from({length:n*n},(_,i)=>[i-n,i+1,i+n,i-1].filter(j=>
   j>=0&&j<n*n&&Math.abs(i%n-j%n)+Math.abs((i/n|0)-(j/n|0))===1));
 }
 const edges={5:grid(5),6:grid(6)};
 function solve({n,marks,walls=[]},path=[]){
  if((n!==5&&n!==6)||marks.length<2)return null;
  const adj=edges[n],size=n*n;
  const valid=i=>Number.isInteger(i)&&i>=0&&i<size;
  // −1 означает стену, положительное число — позицию в линии.
  const used=new Int8Array(size),node=new Uint8Array(size);
  for(const i of walls){
   if(!valid(i))return null;
   used[i]=-1;
  }
  for(const i of marks){
   if(!valid(i)||used[i]||node[i])return null;
   node[i]=1;
  }
  const line=path.length?Array.from(path):[marks[0]];
  if(line[0]!==marks[0])return null;
  let next=0;
  for(let k=0;k<line.length;k++){
   const i=line[k];
   if(next===marks.length||!valid(i)||used[i]||k&&!adj[line[k-1]].includes(i))return null;
   if(node[i]){
    if(i!==marks[next])return null;
    next++;
   }
   used[i]=k+1;
  }
  if(next===marks.length)return line;

  // Считаем расстояния от конца через все узлы, запрещая проходить
  // через другие метки. Разные участки пока могут пересекаться, так
  // что это нижняя граница длины любого допустимого продолжения.
  const head=line.at(-1),bounds=[],queue=new Uint8Array(size);
  let tail=0;
  for(let k=marks.length-1;k>=next;k--){
   const from=k===next?head:marks[k-1],to=marks[k];
   const d=bounds[k]=new Int16Array(size).fill(-1);
   d[to]=tail;queue[0]=to;
   for(let p=0,end=1;p<end;p++){
    const i=queue[p];
    for(const j of adj[i]){
     if(d[j]>=0||used[j]&&j!==from)continue;
     d[j]=d[i]+1;
     if(!node[j]&&!used[j])queue[end++]=j;
    }
   }
   if(d[from]<0)return null;
   tail=d[from];
  }
  let best=null;
  function walk(i,k,start){
   if(k===marks.length){
    if(!best||line.length<best.length)best=line.slice();
    return;
   }
   const d=bounds[k];
   // Сначала пробуем шаги, приближающие к очередному узлу.
   for(let pass=0;pass<2;pass++)for(const j of adj[i]){
    if(best&&line.length+d[i]>=best.length)return;
    if(used[j]||d[j]<0||node[j]&&j!==marks[k]||(d[j]>d[i])!==!!pass)continue;
    // Петлю внутри одного участка всегда можно срезать, если её
    // конец соседствует с более ранней клеткой этого же участка.
    // Нарисованный игроком префикс сокращению не подлежит.
    if(adj[j].some(v=>v!==i&&used[v]>=start))continue;
    used[j]=line.push(j);
    if(node[j])walk(j,k+1,line.length);else walk(j,k,start);
    used[j]=0;line.pop();
   }
  }
  walk(head,next,line.length);
  return best;
 }
 function inspect(layout,path=[]){
  const exact=solve(layout,path);
  if(exact||!path.length)return {keep:path.length,route:exact};
  // Если продолжение невозможно, все более длинные префиксы тоже
  // непроходимы. Двоичным поиском находим последний рабочий ход.
  let keep=0,limit=path.length,route=solve(layout);
  if(route)while(limit-keep>1){
   const mid=(keep+limit)>>1,candidate=solve(layout,path.slice(0,mid));
   if(candidate){keep=mid;route=candidate}else limit=mid;
  }
  return {keep,route};
 }
 const api=Object.freeze({solve,inspect});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else window.TracePath=api;
})();

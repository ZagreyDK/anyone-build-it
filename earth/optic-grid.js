'use strict';
(function(factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else window.OpticGrid=factory();
})(function(){
 const size=7,point=(x,y)=>({x,y});
 const inside=({x,y})=>x>=0&&x<size&&y>=0&&y<size;
 const same=(a,b)=>a.x===b.x&&a.y===b.y;
 const gap=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
 function trace(board,positions=board.initial){
  const {source,target,rails,gems}=board;
  const mirrors=rails.map((r,i)=>{
   const at=r.slots[positions[i]];
   if(!Number.isInteger(positions[i])||!at)throw new RangeError('Нет такого положения зеркала');
   return at;
  });
  let {x,y}=source,dx=x<0?1:x>=size?-1:0,dy=y<0?1:y>=size?-1:0;
  const points=[point(x,y)],lit=[false,false];
  // У клетки четыре возможных направления входа. Более длинная
  // траектория в тех же границах обязательно содержит цикл.
  for(let n=0;n<=size*size*4;n++){
   const p=point(x+=dx,y+=dy);
   points.push(p);
   if(!inside(p)){
    const hit=same(p,target);
    return {points,lit,hit,won:hit&&lit[0]&&lit[1]};
   }
   for(let i=0;i<2;i++)if(same(gems[i],p))lit[i]=true;
   const j=mirrors.findIndex(m=>same(p,m));
   if(j>=0){
    // В экранных координатах / меняет знак обеих компонент после обмена.
    if(rails[j].slash)[dx,dy]=[-dy,-dx];
    else [dx,dy]=[dy,dx];
   }
  }
  return {points,lit,hit:false,won:false};
 }

 // Не более 3⁴ вариантов. Учитываем и другие пути, если они возникли
 // на поле при смещении зеркал.
 function scan(board){
  const positions=[],wins=[],starts=[];
  function walk(i){
   if(i===board.rails.length){
    const beam=trace(board,positions);
    if(beam.won)wins.push(positions.slice());
    else if(!beam.hit&&!beam.lit.every(Boolean)&&positions.some(Boolean))starts.push(positions.slice());
    return;
   }
   for(let k=0;k<board.rails[i].slots.length;k++){
    positions[i]=k;walk(i+1);
   }
  }
  walk(0);
  return {wins,starts};
 }
 function hint(board,positions=board.initial){
  const goals=scan(board).wins;
  let nearest,dist=Infinity;
  for(const goal of goals){
   const d=goal.filter((k,i)=>k!==positions[i]).length;
   if(d<dist){dist=d;nearest=goal}
  }
  if(!nearest||!dist)return null;
  // Сначала направляем свет на ближайший к источнику неверный поворот.
  for(const p of trace(board,nearest).points){
   const rail=board.rails.findIndex((r,i)=>positions[i]!==nearest[i]&&
    (same(r.slots[nearest[i]],p)||same(r.slots[positions[i]],p)));
   if(rail>=0)return {rail,slot:nearest[rail]};
  }
  return null;
 }

 // Сначала задаём ломаную из пяти отрезков. Вокруг точек поворота
 // прокладываем прямые рельсы, не перекрывая соседние зеркала.
 const rows=[];
 for(let a=0;a<size;a++)for(let b=0;b<size;b++)for(let c=0;c<size;c++)
  if(Math.abs(a-b)>=2&&Math.abs(b-c)>=2&&Math.abs(c-a)>=2)rows.push([a,b,c]);
 function layout(roll,pick){
  const [a,b,c]=pick(rows),left=1+roll(2),right=4+roll(2);
  const [u,v]=roll(2)?[left,right]:[right,left];
  const end=roll(2)?size:-1;
  const source=point(-1,a),target=point(end,c);
  const turns=[point(u,a),point(u,b),point(v,b),point(v,c)];
  const rails=[],occupied=[],initial=[];
  for(let i=0;i<4;i++){
   const anchor=turns[i],prev=turns[i-1]||source,next=turns[i+1]||target;
   const slash=(next.x-prev.x)*(next.y-prev.y)<0;
   const options=[];
   for(const axis of i?['x','y']:['x']){
    for(const n of [2,3])for(let offset=0;offset<n;offset++){
     const slots=Array.from({length:n},(_,j)=>({...anchor,[axis]:anchor[axis]+j-offset}));
     if(slots.every(s=>inside(s)&&!occupied.some(o=>gap(o,s)<2)&&
      turns.every(t=>anchor===t||gap(t,s)>=2)))options.push(slots);
    }
   }
   if(!options.length)return null;
   const slots=pick(options);occupied.push(...slots);
   rails.push({slots,slash});
   initial.push(slots.findIndex(s=>same(s,anchor)));
  }
  const board={source,target,rails,gems:[source,target],initial};
  const path=trace(board).points;
  const cells=path.filter(p=>inside(p)&&!occupied.some(s=>gap(s,p)<2)&&
   path.filter(q=>same(q,p)).length===1);
  const pairs=cells.flatMap((p,i)=>cells.slice(i+1).filter(t=>gap(p,t)>=2&&p.y!==t.y).map(t=>[p,t]));
  if(!pairs.length)return null;
  board.gems=pick(pairs);
  return board;
 }

 function orient(board,roll){
  const swap=roll(2),h=roll(2),v=roll(2);
  const map=p=>{
   const x=h?size-1-p.x:p.x,y=v?size-1-p.y:p.y;
   return swap?point(y,x):point(x,y);
  };
  const rails=board.rails.map(({slots,slash})=>({
   slots:slots.map(map).sort((a,b)=>a.x-b.x||a.y-b.y),
   slash:h===v?slash:!slash
  }));
  for(let i=rails.length-1;i>0;i--){
   const j=roll(i+1);[rails[i],rails[j]]=[rails[j],rails[i]];
  }
  return {source:map(board.source),target:map(board.target),gems:board.gems.map(map),rails};
 }
 // Этот вариант с четырьмя поворотами работает и при постоянном random.
 function fallback(){
  const row=(x,y)=>[point(x,y),point(x+1,y),point(x+2,y)];
  return {source:point(-1,0),target:point(-1,3),gems:[point(1,4),point(2,3)],rails:[
   {slots:row(0,0),slash:false},{slots:row(0,6),slash:false},
   {slots:row(4,6),slash:true},{slots:[point(5,2),point(5,3),point(5,4)],slash:false}
  ]};
 }
 function create(random=Math.random){
  const roll=n=>{
   const r=random();
   if(!Number.isFinite(r)||r<0||r>=1)throw new RangeError('Ожидается случайное число от 0 до 1, не включая 1');
   return Math.floor(r*n);
  };
  const pick=a=>a[roll(a.length)];
  const attempts=20;
  for(let i=0;i<=attempts;i++){
   const base=i<attempts?layout(roll,pick):fallback();
   if(!base)continue;
   const board=orient(base,roll);
   const {wins,starts}=scan(board);
   if(wins.length!==1)continue;
   const goal=wins[0];
   const options=starts.filter(a=>a.filter((k,j)=>k!==goal[j]).length>=3);
   if(options.length)return {...board,initial:pick(options)};
  }
  throw new Error('Не удалось собрать оптическое поле');
 }
 return Object.freeze({create,trace,hint});
});

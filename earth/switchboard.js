'use strict';
(function(){
 // Биты соответствуют выходам на север, восток, юг и запад.
 const rotate=x=>((x<<1)&15)|(x>>3);
 const pick=n=>Math.floor(Math.random()*n);
 function connected(cells,n,start,end){
  const found=new Set();
  if(!(cells[start]&8))return found;
  found.add(start);
  for(const i of found){
   const next=[i-n,i%n===n-1?-1:i+1,i+n,i%n===0?-1:i-1];
   next.forEach((j,d)=>{
    if((cells[i]&(1<<d))&&(cells[j]&(1<<((d+2)%4))))found.add(j);
   });
  }
  return found;
 }
 function puzzle(n){
  // Прокладываем решаемый путь слева направо, затем поворачиваем его звенья.
  const cells=Array.from({length:n*n},()=>[3,6,9,12,5,10][pick(6)]);
  let y=pick(n),start=y*n;
  const path=[];
  for(let col=0;col<n;col++){
   let dest=pick(n);
   if(col%2)dest=Math.max(0,Math.min(n-1,y+pick(3)-1));
   const sign=Math.sign(dest-y);
   for(let r=y;;r+=sign){
    const id=r*n+col;
    const enter=r===y?8:sign>0?1:4;
    const exit=r===dest?2:sign>0?4:1;
    cells[id]=enter|exit;path.push(id);
    if(r===dest)break;
   }
   y=dest;
  }
  const end=y*n+n-1;
  for(let i=0;i<path.length;i++){
   const j=path[i];
   // Вход всегда виден, остальные элементы требуют не более двух поворотов.
   if(i>0&&(i%2||pick(2)))for(let q=pick(2)+1;q>0;q--)cells[j]=rotate(rotate(rotate(cells[j])));
  }
  cells[end]=cells[end]&2?rotate(cells[end]):cells[end];
  while(cells[end]&2)cells[end]=rotate(cells[end]);
  return {cells,start,end};
 }
 function start(root,advanced,assist,finish){
  const n=advanced?5:4,{cells,start,end}=puzzle(n);
  const duration=(advanced?34:27)+(assist?8:0);
  root.innerHTML='<div class="row"><small>Вход слева · выход справа</small><b id="boardTime"></b></div><div class="switchTiles"></div><small>Отсчёт начнётся с первого поворота.</small>';
  const grid=root.querySelector('.switchTiles'),time=root.querySelector('b');
  grid.style.setProperty('--n',n);
  let frame=0,live=true,spent=0,last=0;
  const buttons=cells.map((_,i)=>{
   const b=document.createElement('button');b.type='button';
   b.setAttribute('aria-label','Повернуть участок, ряд '+(Math.floor(i/n)+1)+', столбец '+(i%n+1));
   if(i===start)b.className='start';
   if(i===end)b.className='end';
   b.onclick=()=>{
    if(!live||document.hidden)return;
    if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
    cells[i]=rotate(cells[i]);window.GameSound.cue('light');draw();
   };
   grid.append(b);return b;
  });
  function draw(){
   const lit=connected(cells,n,start,end);
   const lines=['V0','H40','V40','H0'];
   buttons.forEach((b,i)=>{
    const exits=lines.map((l,d)=>cells[i]&(1<<d)?'M20 20'+l:'').join(' ');
    b.innerHTML='<svg viewBox="0 0 40 40"><path d="'+exits+'"/><circle cx="20" cy="20" r="3.7"/></svg>';
    b.classList.toggle('lit',lit.has(i));
   });
   if(lit.has(end)&&(cells[end]&2))stop(true);
  }
  function wake(){last=performance.now()}
  function tick(now){
   if(!live)return;
   if(!document.hidden)spent+=Math.max(0,now-last)/1000;
   last=now;time.textContent=Math.max(0,Math.ceil(duration-spent))+' с';
   if(spent>=duration)stop(false);else frame=requestAnimationFrame(tick);
  }
  function stop(ok){
   if(!live)return;
   live=false;cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',wake);
   const time=spent+(frame&&!document.hidden?Math.max(0,performance.now()-last)/1000:0);
   if(time>duration)finish(false,'Время вышло.');
   else finish(ok,ok?'Сигнал дошёл до выхода.':'Линию не удалось замкнуть.',time);
  }
  time.textContent=duration+' с';document.addEventListener('visibilitychange',wake);draw();
  return ()=>stop(false);
 }
 window.Switchboard=Object.freeze({start});
})();

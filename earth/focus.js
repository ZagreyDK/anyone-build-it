
'use strict';
(function(){
 const games=[
  ['Проводник','Проведи линию от А через 1 и 2 к Б. Обходи преграды по клеткам. Веди назад, чтобы стереть участок.'],
  ['Сортировка','Смахивай пакеты к портам с такой же фигурой. Можно просто нажимать на нужный порт. Три ошибки прервут передачу.'],
  ['Коммутатор','Поворачивай звенья нажатием. Проведи сигнал от зелёной стрелки слева к золотой справа.'],
  ['Лабиринт','Дойди от А до Б через три узла по порядку. Линия не может пересечь себя. Можно отвести её назад.'],
  ['Смена частот','Направляй пакеты к таким же фигурам. Каждые три пакета порты меняются местами. Ошибиться можно дважды.'],
  ['Слияние','Собери 32. Найди два равных ядра с общей стороной. Перетащи первое на второе или нажми их по очереди.'],
  ['Созвездие','Собери три спутника в луче над Землёй. Вращай кольца пальцем или стрелками. Они движутся парами.'],
  ['Синхронизация','Зажги все 9 узлов. Нажатие переключает сам узел и соседей по сторонам. Удерживай, чтобы увидеть их.'],
  ['Оптика','Направь луч через оба кристалла в золотое кольцо. Двигай зеркала по рельсам или нажимай на пустые гнёзда.']
 ];
 const rand=n=>Math.floor(Math.random()*n);
 function shuffle(a){
  for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}
  return a;
 }
 const neighbours=(i,n)=>[i-n,i+1,i+n,i-1].filter(j=>j>=0&&j<n*n&&Math.abs(j%n-i%n)+Math.abs((j/n|0)-(i/n|0))===1);
 // Сначала строим непересекающийся путь. Преграды ставим только вне него.
 function course(n){
  const advanced=n===6;
  const count=advanced?3:2,steps=advanced?18:12;
  const route=[rand(n)*n];
  function walk(){
   const i=route.at(-1);
   if(route.length>=steps&&i%n===n-1)return true;
   for(const j of shuffle(neighbours(i,n))){
    if(route.includes(j))continue;
    route.push(j);
    if(walk())return true;
    route.pop();
   }
   return false;
  }
  walk();
  const marks=Array.from({length:count+2},(_,i)=>route[Math.round(i*(route.length-1)/(count+1))]);
  const walls=shuffle(Array.from({length:n*n},(_,i)=>i).filter(i=>!route.includes(i))).slice(0,advanced?10:6);
  return {marks,walls};
 }
 // Обратимые разбиения гарантируют хотя бы одну цепочку слияний.
 function cluster(){
  const cells=Array(16).fill(0);
  cells[5+rand(2)+4*rand(2)]=32;
  for(let k=0;k<10;k++){
   const choices=cells.flatMap((v,i)=>v>1?neighbours(i,4).filter(j=>!cells[j]).map(j=>[i,j]):[]);
   if(!choices.length)break;
   const [i,j]=choices[rand(choices.length)];
   cells[j]=cells[i]/=2;
  }
  return cells;
 }
 const limit=(index,assist)=>[20,18,27,29,25,55,48,42,32][index]+(assist?8:0);
 function start(root,index,assist,done,settings={}){
  if(index===2)return window.Switchboard.start(root,false,assist,done);
  const duration=limit(index,assist);
  let live=true,last=0,left=duration,frame=0;
  root.innerHTML=`<div class="row puzzleTop"><b></b><span>${duration} с</span></div><div class="clockLine"><i></i></div><div class="puzzle"></div><div class="puzzleNote">Время пойдёт с первого хода.</div>`;
  const board=root.querySelector('.puzzle'),info=root.querySelector('.puzzleNote'),score=root.querySelector('b'),clock=root.querySelector('span'),bar=root.querySelector('i');
  const sound=k=>window.GameSound.cue(k);
  let trace=null;
  const elapsed=()=>duration-left+(frame&&!document.hidden?Math.max(0,performance.now()-last)/1000:0);
  function finish(ok,message){
   if(!live)return;
   live=false;cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',wake);
   const spent=elapsed();
   if(ok&&spent>duration)done(false,'Время вышло.');
   else done(ok,message,spent);
  }
  function wake(){last=performance.now()}
  document.addEventListener('visibilitychange',wake);
  function tick(now){
   if(!live)return;
   if(!document.hidden)left-=Math.max(0,now-last)/1000;
   last=now;clock.textContent=Math.max(0,Math.ceil(left))+' с';
   bar.style.transform='scaleX('+Math.max(0,left/duration)+')';
   if(left<=5)clock.style.color=bar.style.background='#ff9387';
   if(trace&&!document.hidden)trace.tick(duration-left);
   if(left<=0)finish(false,'Время вышло.');else frame=requestAnimationFrame(tick);
  }
  function begin(){
   if(frame)return;
   info.textContent='';wake();frame=requestAnimationFrame(tick);
  }
  function buttons(n,label){
   return Array.from({length:n},(_,i)=>{
    const b=document.createElement('button');b.type='button';b.dataset.cell=i;
    b.setAttribute('aria-label',label+' '+(i+1));board.append(b);return b;
   });
  }
  function bind(n,select,move,end){
   let id=null,previous;
   function sample(e){
    const r=board.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width*n,y=(e.clientY-r.top)/r.height*n;
    return {x,y};
   }
   board.onpointerdown=e=>{
    if(!live||!e.isPrimary||e.button!==0||document.hidden)return;
    const b=e.target.closest('[data-cell]');if(!b)return;
    e.preventDefault();id=e.pointerId;previous=sample(e);
    board.setPointerCapture(id);select(+b.dataset.cell);
   };
   board.onpointermove=e=>{
    if(!live||e.pointerId!==id||!move)return;
    const to=sample(e),dx=to.x-previous.x,dy=to.y-previous.y;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)*5));
    for(let i=1;i<=steps&&live;i++){
     const x=previous.x+dx*i/steps,y=previous.y+dy*i/steps;
     if(x<0||y<0||x>=n||y>=n||Math.abs(x%1-.5)+Math.abs(y%1-.5)>.74)continue;
     move((y|0)*n+(x|0));
    }
    previous=to;
   };
   board.onpointerup=e=>{
    if(e.pointerId!==id)return;
    const {x,y}=sample(e);id=null;
    if(live&&end&&x>=0&&y>=0&&x<n&&y<n)end((y|0)*n+(x|0));
   };
   board.onpointercancel=()=>{id=null};
   board.onclick=e=>{
    const b=e.target.closest('[data-cell]');
    if(live&&e.detail===0&&b)select(+b.dataset.cell);
   };
  }
  if(index===8){
   const snapshot=window.OpticBoard.mount({board,info,score,begin,finish,live:()=>live,sound});
   settings.opticReady?.(snapshot);
  }else if(index===7){
   window.SyncBoard.mount({board,info,score,begin,finish,live:()=>live,sound,hint:settings.hint});
  }else if(index===6){
   window.Constellation.mount({board,info,score,begin,finish,live:()=>live,sound});
  }else if(index===0||index===3){
   const n=index===3?6:5,training=!!settings.training;
   const replay=training&&settings.rematch?.layout.n===n?settings.rematch:null;
   trace=window.TraceBoard.mount({root,board,score,info,buttons,bind,training,hint:settings.hint,
    layout:replay?.layout||{n,...course(n)},replay,begin,finish,live:()=>live,elapsed,sound});
   settings.traceReady?.(trace.snapshot);
  }else if(index===1||index===4){
   const advanced=index===4,limit=advanced?15:10;
   let errors=0,count=0,ports=shuffle([0,1,2]),batch=[],current;
   const shapes=['●','▲','◆'],names=['круг','треугольник','ромб'];
   board.classList.add('sortBoard');
   const [chip,...bins]=buttons(4,'Порт');
   chip.className='packet';
   function paint(b,k){
    b.dataset.kind=k;b.textContent=shapes[k];b.setAttribute('aria-label',(b===chip?'Пакет · ':'Порт · ')+names[k]);
   }
   function refill(){
    if(!batch.length)batch=shuffle([0,1,2]);
    current=batch.pop();paint(chip,current);
    bins.forEach((b,i)=>paint(b,ports[i]));
    score.textContent='Пакеты · '+count+' / '+limit;
   }
   function drop(i){
    if(!live||document.hidden)return;
    begin();
    const ok=ports[i]===current;
    if(!ok){
     errors++;sound('miss');
     if(errors===3)return finish(false,'Три ошибки при передаче.');
    }else{
     count++;sound('hit');
     if(count===limit)return finish(true,'Все пакеты доставлены.');
     if(advanced&&count%3===0)ports.push(ports.shift());
     refill();
    }
    info.textContent=(ok?'Доставлено':'Другой порт')+' · ошибок '+errors+' / 3';
    bins[i].animate([{background:ok?'#288474':'#994040'},{background:'#102332'}],{duration:280});
   }
   bins.forEach((b,i)=>b.onclick=()=>drop(i));
   let drag=null;
   chip.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    begin();drag=e;chip.setPointerCapture(e.pointerId);
   };
   chip.onpointermove=e=>{
    if(drag?.pointerId!==e.pointerId)return;
    chip.style.transform=`translate(${e.clientX-drag.clientX}px,${e.clientY-drag.clientY}px) scale(.85)`;
   };
   chip.onpointerup=e=>{
    if(drag?.pointerId!==e.pointerId)return;
    const dx=e.clientX-drag.clientX,dy=e.clientY-drag.clientY;
    drag=null;chip.style.transform='';
    if(Math.hypot(dx,dy)>20&&dy>-15)drop(Math.abs(dx)>Math.max(17,dy*.31)?dx<0?0:2:1);
   };
   chip.onpointercancel=()=>{drag=null;chip.style.transform=''};
   refill();
  }else{
   window.FusionBoard.mount({board,info,score,begin,finish,live:()=>live,sound,
    hint:settings.hint,initial:cluster(),buttons,bind,neighbours});
  }
  return ()=>finish(false,'Испытание прервано.');
 }
 window.FocusGame=Object.freeze({games,start,duration:limit});
})();

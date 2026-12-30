'use strict';
(()=>{
 const point=(i,n)=>[i%n+.5,Math.floor(i/n)+.5];
 const seconds=t=>Math.max(.01,t).toFixed(2).replace('.',',')+' с';
 // Сразу после протягивания линии Edge иногда пропускает click от касания.
 // Отпускание за пределами кнопки ничего не меняет.
 function control(button,action){
  let pressed=null,handled=false;
  button.onpointerdown=e=>{
   if(!e.isPrimary)return;
   handled=false;pressed=e.pointerType==='touch'?e.pointerId:null;
  };
  button.onpointercancel=()=>{pressed=null};
  button.onpointerup=e=>{
   if(pressed!==e.pointerId)return;
   pressed=null;handled=true;
   if(!button.disabled&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))action();
  };
  button.onclick=e=>{if(!e.detail||!handled)action()};
 }
 function mount({root,board,score,info,buttons,bind,layout,training,hint,replay,begin,finish,live,elapsed,sound}){
  const {n,marks,walls}=layout,path=[],tape=[],ghost=replay?.ghost;
  const best=window.TracePath.solve(layout);
  let guided=false,tip=-1,keep=0,stuck=false,started=false,repair=null;
  root.classList.add('traceField');
  board.classList.add('traceBoard');board.style.setProperty('--n',n);
  const cells=buttons(n*n,'Клетка');
  const poly=indices=>indices.map(i=>point(i,n).join(',')).join(' ');
  const replayLines=ghost?.frames.map(frame=>poly(frame.path));
  const near=(i,j)=>Math.abs(i%n-j%n)+Math.abs(Math.floor(i/n)-Math.floor(j/n))===1;
  const next=()=>marks.find(i=>!path.includes(i));
  for(const [i,b] of cells.entries()){
   b.tabIndex=i===marks[0]?0:-1;
   if(walls.includes(i)){b.disabled=true;b.className='wall';continue}
   const rank=marks.indexOf(i);
   if(rank===-1)continue;
   b.textContent=!rank?'А':rank===marks.length-1?'Б':rank;
   b.className='checkpoint';b.setAttribute('aria-label','Узел '+b.textContent);
  }
  board.insertAdjacentHTML('beforeend','<svg viewBox="0 0 '+n+' '+n+'" aria-hidden="true">'+
   '<polyline class="traceLine"/><polyline class="traceCut"/><polyline class="traceGlow"/>'+
   '<g class="traceReplay" visibility="hidden"><polyline/><circle r=".13"/></g></svg>');
  const line=board.querySelector('.traceLine'),cut=board.querySelector('.traceCut'),shine=board.querySelector('.traceGlow');
  const shadow=board.querySelector('.traceReplay');
  const tools=document.createElement('div');tools.className='traceTools';
  tools.innerHTML='<button id="traceUndo" type="button" disabled>Шаг назад</button>'+
   (hint?'<button id="traceHint" type="button">Подсказка</button>':'')+
   (ghost?'<button id="traceGhost" type="button">След · '+seconds(ghost.time)+'</button>':'');
  root.append(tools);
  const undo=tools.firstChild,help=tools.querySelector('#traceHint'),toggle=tools.querySelector('#traceGhost');
  info.setAttribute('role','status');
  // Повтор — только для этого поля и только в тренировке. Время берём
  // из того же таймера, который останавливается на скрытой вкладке.
  let showGhost=!!ghost&&!matchMedia('(prefers-reduced-motion: reduce)').matches,cursor=0;
  const replayNote=()=>showGhost?'Сиреневый след повторит твой лучший забег.':'След скрыт. Нажми «След», чтобы включить.';
  function tick(t){
   if(!showGhost||!started)return;
   const frames=ghost.frames;
   while(cursor+1<frames.length&&frames[cursor+1].at<=t)cursor++;
   const previous=frames[cursor],after=frames[cursor+1];
   const p=previous.path;
   const xy=point(p.at(-1),n);
   let points=replayLines[cursor];
   if(after&&after.path.length===p.length+1){
    const fraction=Math.min(1,Math.max(0,1-(after.at-t)/Math.max(.001,Math.min(.18,after.at-previous.at))));
    const to=point(after.path.at(-1),n);
    xy[0]+=(to[0]-xy[0])*fraction;xy[1]+=(to[1]-xy[1])*fraction;
    points+=' '+xy.join(',');
   }
   shadow.firstChild.setAttribute('points',points);
   shadow.lastChild.setAttribute('cx',xy[0]);shadow.lastChild.setAttribute('cy',xy[1]);
   shadow.setAttribute('visibility','visible');
  }
  if(toggle){
   const paint=()=>{
    toggle.setAttribute('aria-pressed',String(showGhost));
    toggle.setAttribute('aria-label','След лучшей попытки на этом поле · '+seconds(ghost.time));
    if(!started)info.textContent=replayNote();
    if(!showGhost)shadow.setAttribute('visibility','hidden');
    else tick(elapsed());
   };
   control(toggle,()=>{showGhost=!showGhost;paint()});
   paint();
  }
  function record(){
   if(!training||!path.length||tape.length>=2048)return;
   tape.push({path:path.slice(),at:elapsed()});
  }
  function snapshot(ok,spent){
   const learned=ok&&training&&tape.length&&tape.length<2048&&(!ghost||spent<ghost.time);
   return {layout,ghost:learned?{time:spent,frames:tape}:ghost,
    steps:Math.max(0,path.length-1),minimum:best.length-1,delta:ok&&ghost?spent-ghost.time:null};
  }
  function draw(){
   const target=next(),head=path.at(-1);
   if(repair!=null&&path.length<=repair)repair=null;
   keep=training?window.TracePath.inspect(layout,path).keep:repair??path.length;
   stuck=keep<path.length;
   root.classList.toggle('traceBlocked',stuck);
   cells.forEach((b,i)=>{
    const step=path.indexOf(i);
    b.classList.toggle('wired',step>=0);b.classList.toggle('head',i===head);
    b.classList.toggle('destination',i===target);b.classList.toggle('suggested',i===tip);
    b.classList.toggle('traceBad',step>=keep);
    b.classList.toggle('traceJoin',stuck&&step===keep-1);
    b.tabIndex=i===(head??marks[0])?0:-1;
   });
   const points=poly(path.slice(0,keep));
   line.setAttribute('points',points);shine.setAttribute('points',points);
   cut.setAttribute('points',stuck?poly(path.slice(keep-1)):'');
   if(target==null)return finish(true,'Маршрут проложен.');
   score.textContent=path.length?'Следующий узел · '+cells[target].textContent:'Старт · А';
   undo.disabled=path.length<2;
   undo.textContent=stuck?'К кольцу · '+(path.length-keep):'Шаг назад';
   if(help){
    help.disabled=guided||stuck;
    help.textContent=guided?'Подсказка 0/1':'Подсказка';
   }
   if(stuck)info.textContent='Тупик. Убери красный участок до кольца.';
   else if(tip>=0)info.textContent='Следующий шаг отмечен ромбом.';
   else if(!path.length)info.textContent=ghost?replayNote():hint?'Первый ход или подсказка запустит таймер.':'Время пойдёт с первого хода.';
   else info.textContent='Нажми на пройденную клетку, чтобы вернуться.';
  }
  function start(){
   if(started)return;
   begin();started=true;
  }
  function back(count){
   if(!live()||count<1||count>=path.length)return;
   path.length=count;tip=-1;record();draw();
  }
  function enter(i,down=false){
   if(!live()||!cells[i]||walls.includes(i)||path.at(-1)===i)return;
   if(!path.length&&i!==marks[0]){info.textContent='Начни с подсвеченной клетки А.';return}
   if(down&&path.includes(i))return back(path.indexOf(i)+1);
   if(path.length&&!near(path.at(-1),i))return;
   if(path.at(-2)===i)return back(path.length-1);
   if(path.includes(i))return;
   if(marks.includes(i)&&next()!==i){info.textContent='Сначала пройди подсвеченный узел.';return}
   start();path.push(i);
   if(i!==marks[0])tip=-1;
   record();sound(marks.includes(i)?'hit':'light');draw();
  }
  control(undo,()=>back(stuck?keep:path.length-1));
  if(help)control(help,()=>{
   if(!live()||guided||stuck)return;
   const {keep:length,route}=window.TracePath.inspect(layout,path);
   if(!route)return;
   start();guided=true;
   if(!path.length){path.push(marks[0]);record()}
   if(length&&length<path.length)repair=length;
   else tip=route[path.length];
   draw();
  });
  board.onkeydown=e=>{
   if(!live()||e.altKey||e.ctrlKey||e.metaKey)return;
   const offsets={ArrowDown:n,ArrowUp:-n,ArrowLeft:-1,ArrowRight:1};
   if(e.key==='Backspace'){e.preventDefault();back(path.length-1)}
   else if(Object.hasOwn(offsets,e.key)){
    e.preventDefault();
    if(!path.length)enter(marks[0]);
    enter(path.at(-1)+offsets[e.key]);
   }else return;
   if(live())cells[path.at(-1)??marks[0]].focus({preventScroll:true});
  };
  bind(n,i=>enter(i,true),i=>enter(i));
  draw();
  return {tick,snapshot};
 }
 function summary(s){
  const distance='Ходов · '+s.steps+(s.steps===s.minimum?' · кратчайший путь':' · минимум '+s.minimum);
  if(s.delta==null)return distance;
  return distance+' · '+(Math.abs(s.delta)<.005?'то же время':(s.delta<0?'быстрее на ':'медленнее на ')+seconds(Math.abs(s.delta)));
 }
 window.TraceBoard=Object.freeze({mount,summary,control});
})();

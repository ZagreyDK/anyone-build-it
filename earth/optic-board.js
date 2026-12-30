'use strict';
(()=>{
 const unit=40,side=unit*9;
 const xy=p=>[(p.x+1.5)*unit,(p.y+1.5)*unit];
 const at=p=>'translate('+xy(p).join(' ')+')';
 const guide=(a,b)=>'M'+xy(a).join(' ')+'L'+xy(b).join(' ');
 // Все точки и отражения лежат в одной сетке SVG. У каждого гнезда
 // своя кнопка поверх рисунка, размер поля может меняться во время хода.
 function rail({slots}){
  const first=slots[0],last=slots.at(-1),d=guide(first,last);
  return `<g class="opRail" fill="none" stroke-linecap="round">
    <path d="${d}" stroke="#47687d" stroke-width="33"/>
    <path d="${d}" stroke="#0f2433" stroke-width="31"/>
    <path d="${d}" stroke="#050f1b" stroke-width="9"/>
    <path d="${d}" stroke="#47768e" stroke-width="1.5" stroke-dasharray="2 4"/>
    ${slots.map(s=>`<g transform="${at(s)}"><circle r="10" stroke="#7195ad" stroke-width="1.3" fill="#0b1724"/>
      <circle r="3" fill="#87acc1"/></g>`).join('')}
   </g>`;
 }
 function mirror(r){
  return `<g class="opMirror">
   <circle r="16" stroke="#a3d8fb" stroke-width="1.6" fill="url(#opSteel)"/>
   <g transform="rotate(${r.slash?-45:45})">
    <path d="M-14 -2H14 M-14 3H14" stroke="#58bdea" stroke-width="1.8"/>
    <path d="M-16 0H16" stroke="#edffff" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M-7 -8L0 -12 7 -8M-7 8L0 12 7 8" stroke="#84aece" stroke-width="1.2" opacity=".8"/>
   </g>
  </g>`;
 }
 function gem(center){
  return `<g class="opGem" transform="${at(center)}" stroke-linejoin="round">
   <circle class="opHalo" r="30" fill="url(#opShine)"/>
   <path d="M0 -14 12 0 0 14 -12 0Z" fill="#392f26" stroke="#ffc370" stroke-width="1.9" class="opCrystal"/>
   <path d="M0 -14 5 0 0 14 -5 0ZM-12 0H12" stroke="#ffe0a2" stroke-width="1.1"/>
   <path class="opSpark" d="M0 -16 2 -2 14 0 2 2 0 16 -2 2 -14 0 -2 -2Z" fill="white"/>
  </g>`;
 }
 function picture(level){
  const {source:s,target:t}=level;
  const angle=s.x===-1?0:s.x===7?180:s.y===-1?90:-90;
  return `<svg class="opticDiagram" viewBox="0 0 ${side} ${side}" aria-hidden="true" stroke="none" fill="none">
   <defs>
    <pattern id="opPattern" width="40" height="40" patternUnits="userSpaceOnUse">
     <path d="M40 0H0V40" stroke="#52778d" stroke-opacity=".23"/>
     <path d="M17 20h6M20 17v6" stroke="#39586c" stroke-opacity=".6"/>
    </pattern>
    <linearGradient id="opSteel" x2=".24" y2="1">
     <stop stop-color="#48708f"/><stop offset=".5" stop-color="#1b364c"/><stop offset="1" stop-color="#102336"/>
    </linearGradient>
    <radialGradient id="opShine">
     <stop stop-color="#fffad8"/><stop offset=".35" stop-color="#ffa739" stop-opacity=".7"/><stop offset="1" stop-color="#ff8436" stop-opacity="0"/>
    </radialGradient>
   </defs>
   <rect x="40" y="40" width="280" height="280" fill="url(#opPattern)" stroke="#315164"/>
   <path d="M40 53V40H53 M307 40H320V53 M40 307V320H53 M307 320H320V307" stroke="#799db6" stroke-width="2"/>
   <path d="M44 31H316M44 329H316M31 44V316M329 44V316" stroke-dasharray="1 9" stroke="#44677d" stroke-width="3"/>
   ${level.rails.map(rail).join('')}
   ${level.rails.map(mirror).join('')}
   <g class="opBeam" stroke-linejoin="round" stroke-linecap="round">
    <path stroke-width="16" stroke="#22f6d8" opacity=".09"/>
    <path stroke-width="7" stroke="#1bffd2" opacity=".35"/>
    <path stroke-width="2.6" stroke="#6bffe1"/>
    <path class="opPulse" stroke-width="3.4" stroke="#f8ffff" stroke-dasharray="7 57"/>
   </g>
   ${level.gems.map(gem).join('')}
   <g transform="${at(s)} rotate(${angle})">
    <circle r="15" fill="#0c3839" stroke="#32d6b3" stroke-width="1.6"/>
    <path d="M-5 -8L8 0 -5 8Z" fill="#a5ffeb" stroke="#a5ffeb" stroke-width="1.5" stroke-linejoin="round"/>
   </g>
   <g transform="${at(t)}" class="opGoal">
    <circle class="opHalo" r="24" fill="url(#opShine)"/>
    <circle r="14" fill="#211f20" stroke="#e9b869" stroke-width="1.5"/>
    <circle class="opReceiver" r="8" stroke="#ffda86" stroke-width="3"/>
    <path d="M0 -12v-6 M0 12v6 M12 0h6M-12 0h-6" stroke="#ffda86" stroke-width="2"/>
   </g>
   <g class="opMiss"><circle r="6" fill="#092024" stroke="#99ebda"/><circle r="2" fill="#cefff8"/></g>
  </svg>`;
 }
 function renderRay(board,level,state){
  const trace=window.OpticGrid.trace(level,state);
  const d='M'+trace.points.map(p=>xy(p).join(' ')).join('L');
  for(const line of board.querySelectorAll('.opBeam path'))line.setAttribute('d',d);
  board.querySelectorAll('.opMirror').forEach((el,i)=>el.setAttribute('transform',at(level.rails[i].slots[state[i]])));
  board.querySelectorAll('.opGem').forEach((el,i)=>el.classList.toggle('lit',trace.lit[i]));
  board.querySelector('.opGoal').classList.toggle('lit',trace.hit);
  const miss=board.querySelector('.opMiss');
  miss.setAttribute('opacity',trace.hit?'0':'1');
  miss.setAttribute('transform',at(trace.points.at(-1)));
  return trace;
 }
 function mount({board,info,score,begin,finish,live,sound}){
  const grid=window.OpticGrid,level=grid.create(),field=board.parentElement;
  const {rails}=level;
  const history=[];
  let positions=level.initial.slice(),drag=null,tip=null,started=false;
  field.classList.add('opticField');
  board.classList.add('opticBoard');
  board.setAttribute('role','group');
  board.setAttribute('aria-label','Оптика. Выбирай зеркало клавишей Tab, двигай его стрелками.');
  board.innerHTML=picture(level);
  const buttons=rails.map((r,i)=>r.slots.map((p,j)=>{
   const b=document.createElement('button');
   b.type='button';b.dataset.rail=i;b.dataset.slot=j;
   b.style.left=(p.x+1)*100/9+'%';b.style.top=(p.y+1)*100/9+'%';
   b.setAttribute('aria-label','Зеркало '+(i+1)+', '+(r.slash?'наклон вправо':'наклон влево')+', гнездо '+(j+1)+' из '+r.slots.length);
   b.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowDown ArrowUp');
   board.append(b);return b;
  }));
  const row=document.createElement('div');
  row.className='opticTools';
  row.innerHTML='<button type="button" id="opticUndo">Отменить ход</button><button type="button" id="opticReset">Сначала</button><button type="button" id="opticHint" title="Одна подсказка за попытку. Запускает таймер.">Подсказка</button>';
  field.append(row);
  const [undo,reset,hint]=row.children;
  info.setAttribute('role','status');
  function active(){return live()&&field.isConnected&&!document.hidden}
  function start(){
   if(!started){started=true;begin()}
  }
  function draw(state=positions){
   const trace=renderRay(board,level,state),count=trace.lit.filter(Boolean).length;
   for(const i of rails.keys()){
    for(const [j,button] of buttons[i].entries()){
     button.tabIndex=state[i]===j?0:-1;
     button.setAttribute('aria-pressed',String(state[i]===j));
     button.classList.toggle('advised',i===tip?.rail&&j===tip.slot);
    }
   }
   score.textContent='Кристаллы · '+count+' / 2';
   undo.disabled=reset.disabled=!history.length;
   const label=trace.won?'Оптический мост замкнут':trace.hit?'Луч в кольце. Зажги оба кристалла.':
    count===2?'Теперь направь луч в кольцо.':'Зажги оба кристалла одним лучом.';
   info.textContent=tip?'Сдвинь зеркало в отмеченное гнездо.':!started?'Таймер запустит ход или подсказка.':label;
   return trace;
  }
  function move(i,j,keyboard=false){
   if(!active()||positions[i]===j||!buttons[i]?.[j])return;
   start();tip=null;
   const old=grid.trace(level,positions).lit.filter(Boolean).length;
   history.push(positions.slice());
   positions[i]=j;
   const trace=draw();
   if(trace.won){finish(true,'Свет дошёл до приёмника.');return}
   sound(trace.lit.filter(Boolean).length>old?'hit':'light');
   if(keyboard)buttons[i][j].focus({preventScroll:true});
  }
  function goBack(all){
   if(!active()||drag||!history.length)return;
   tip=null;positions=all?level.initial.slice():history.pop();
   if(all)history.length=0;
   draw();sound('light');
  }
  undo.onclick=()=>goBack(false);
  reset.onclick=()=>goBack(true);
  hint.onclick=()=>{
   if(!active()||drag||hint.disabled)return;
   start();tip=grid.hint(level,positions);
   hint.disabled=true;draw();sound('light');
  };
  function cycle(i,keyboard){move(i,(positions[i]+1)%buttons[i].length,keyboard)}
  function target(e){return e.target.closest('button[data-rail]')}
  board.onkeydown=e=>{
   const b=target(e);if(!b||!active()||drag)return;
   const i=+b.dataset.rail;
   if(['ArrowRight','ArrowDown','ArrowUp','ArrowLeft'].includes(e.key)){
    e.preventDefault();e.stopPropagation();
    const dir=e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1;
    move(i,positions[i]+dir,true);
   }
  };
  board.onclick=e=>{
   const b=target(e);
   if(!b||e.detail!==0||drag||!active())return;
   const i=+b.dataset.rail,j=+b.dataset.slot;
   if(j===positions[i])cycle(i,true);else move(i,j,true);
  };
  // При перетаскивании луч следует за ближайшим гнездом. Записываем
  // один ход только в момент отпускания, выход за рельс отменяет его.
  function nearest(e){
   const rect=board.getBoundingClientRect();
   const x=(e.clientX-rect.left)*side/rect.width,y=(e.clientY-rect.top)*side/rect.height;
   let distance=unit*.96,index=-1;
   rails[drag.rail].slots.forEach((s,j)=>{
    const [a,b]=xy(s),v=Math.hypot(x-a,y-b);
    if(v<distance){index=j;distance=v}
   });
   return index;
  }
  board.onpointerdown=e=>{
   const b=target(e);
   if(!b||!active()||drag||!e.isPrimary||e.button!==0)return;
   e.preventDefault();board.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,rail:+b.dataset.rail,from:+b.dataset.slot,moved:false,last:-1};
   board.classList.add('sliding');
  };
  board.onpointermove=e=>{
   if(drag?.id!==e.pointerId||!active())return;
   if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
   drag.moved=true;
   const j=nearest(e);
   if(j===drag.last)return;
   drag.last=j;
   const preview=positions.slice();
   if(j>=0){
    preview[drag.rail]=j;
    if(j!==positions[drag.rail])start();
   }
   draw(preview);
  };
  board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{
   if(drag?.id!==e.pointerId)return;
   const {rail:i,moved,from}=drag,j=moved?nearest(e):from;
   drag=null;board.classList.remove('sliding');
   if(!live())return;
   if(e.type!=='pointerup'||j<0||!active())return void draw();
   if(j!==positions[i])move(i,j);
   else if(!moved)cycle(i,false);
   else draw();
  };
  draw();
  return won=>({level,positions:positions.slice(),won});
 }
 // Повтор строится только по состоянию завершённого поля.
 // После неудачи первый кадр сохраняет все сделанные игроком ходы.
 function review({level,positions,won},dialog,modal){
  const grid=window.OpticGrid;
  const sequence=[(won?level.initial:positions).slice()],moves=[];
  while(moves.length<level.rails.length){
   const state=sequence.at(-1),step=grid.hint(level,state);
   if(!step)break;
   moves.push(step);
   const next=state.slice();next[step.rail]=step.slot;sequence.push(next);
  }
  dialog('Разбор оптики',`<section id="opticReplay">
   <div class="opticBoard">${picture(level)}</div>
   <div class="opSteps">
    <strong>${won?'От начала схемы':'С места остановки'}</strong>
    <div class="opProgress" aria-hidden="true">${'<i></i>'.repeat(moves.length)}</div>
    <div id="opGuide" role="status"></div>
    <div class="opControls">
     <button id="opticPrev" type="button" class="minor">Назад</button>
     <button id="opticNext" type="button" class="action">Показать ход</button>
    </div>
    <button id="opticClose" type="button" class="minor">Закрыть</button>
   </div>
  </section>`);
  const root=modal.querySelector('#opticReplay'),board=root.querySelector('.opticBoard');
  const prev=root.querySelector('#opticPrev'),next=root.querySelector('#opticNext');
  const svg=board.querySelector('svg');
  svg.insertAdjacentHTML('beforeend',`<g class="opShowStep">
   <circle r="18" stroke="#ffd681" stroke-width="2" stroke-dasharray="4 4"/>
   <path stroke="#082039" stroke-width="7"/>
   <path stroke="#ffd481" stroke-width="3.5"/>
   <circle class="opSlot" r="13" stroke="#ffd481" stroke-width="2.5" fill="#ffb53433"/>
  </g>`);
  const arrow=svg.querySelector('.opShowStep');
  let i=0;
  function show(n){
   i=Math.max(0,Math.min(moves.length,n));
   const state=sequence[i],step=moves[i],trace=renderRay(board,level,state);
   prev.disabled=i===0;next.disabled=!step;
   next.textContent=step?'Показать ход':'Решено';
   root.querySelectorAll('.opProgress i').forEach((el,k)=>el.classList.toggle('done',k<i));
   let detail='Оба кристалла горят. Луч дошёл до приёмника.';
   arrow.setAttribute('opacity',step?'1':'0');
   if(step){
    const slots=level.rails[step.rail].slots,a=slots[state[step.rail]],b=slots[step.slot];
    const dx=b.x-a.x,dy=b.y-a.y,len=unit*Math.hypot(dx,dy),tip=len-13;
    arrow.setAttribute('transform',at(a)+' rotate('+Math.atan2(dy,dx)*180/Math.PI+')');
    arrow.querySelector('.opSlot').setAttribute('cx',len);
    const d='M9 0 H'+tip+' l-6 -5 M'+tip+' 0 l-6 5';
    for(const p of arrow.querySelectorAll('path'))p.setAttribute('d',d);
    const dir=dx?(dx>0?'вправо':'влево'):(dy>0?'вниз':'вверх');
    detail='Сдвинь зеркало '+dir+' на '+(len===unit?'одно гнездо.':'два гнезда.');
   }
   root.querySelector('#opGuide').innerHTML='<b>'+(step?'Ход '+(i+1)+' из '+moves.length:'Схема замкнута')+'</b>'+
    '<span>'+detail+'</span><small>Кристаллы · '+trace.lit.filter(Boolean).length+' / 2</small>';
  }
  prev.onclick=()=>show(i-1);next.onclick=()=>show(i+1);
  root.querySelector('#opticClose').onclick=()=>modal.close();
  show(0);modal.scrollTop=0;
 }
 window.OpticBoard=Object.freeze({mount,review});
})();

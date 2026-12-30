(()=>{
 'use strict';
 function mount({board,info,score,begin,finish,live,sound,hint}){
  const grid=window.SyncGrid;
  const start=grid.create(4),history=[];
  let state=start,pressed=null,marked=-1,preview=-1;
  board.classList.add('syncBoard');
  board.parentElement.classList.add('syncField');
  board.setAttribute('role','group');
  board.setAttribute('aria-label','Поле синхронизации, три ряда по три узла');
  const controls=document.createElement('div');
  controls.className='syncTools';
  controls.innerHTML='<button id="syncUndo">Отменить ход</button><button id="syncReset">Сначала</button>'+
   (hint?'<button id="syncHint">Подсказка</button>':'');
  info.after(controls);
  const [undo,reset,help]=controls.children;
  if(help)info.textContent='Первый ход или подсказка запустит таймер.';
  const cells=Array.from({length:9},(_,i)=>{
   const b=document.createElement('button');
   b.type='button';b.className='syncNode';b.dataset.cell=i;
   b.setAttribute('aria-label','Узел '+(i+1)+', ряд '+(1+Math.floor(i/3))+', столбец '+(1+i%3));
   b.innerHTML='<span aria-hidden="true"></span>';
   board.append(b);
   b.onfocus=()=>{if(b.matches(':focus-visible'))highlight(i)};
   b.onblur=()=>{if(pressed===null)highlight(-1)};
   b.onclick=e=>{if(e.detail===0&&pressed===null)toggle(i)};
   return b;
  });
  score.setAttribute('aria-live','polite');
  function highlight(i){
   if(i===preview)return;
   preview=i;
   const mask=i<0?0:grid.cross(i);
   cells.forEach((b,j)=>{
    b.classList.toggle('affected',!!(mask&(1<<j)));
    b.classList.toggle('targetNode',i===j);
   });
  }
  function draw(){
   let n=0;
   cells.forEach((b,i)=>{
    const on=!!(state&(1<<i));
    n+=+on;
    b.setAttribute('aria-pressed',String(on));
    b.classList.toggle('suggested',i===marked);
    if(i===marked)b.setAttribute('aria-description','Рекомендуемый ход');
    else b.removeAttribute('aria-description');
   });
   score.textContent='Светятся '+n+' / 9';
   undo.disabled=reset.disabled=!history.length;
   if(state===grid.full){
    highlight(-1);
    info.textContent='Все узлы синхронизированы.';
    finish(true,'Синхронизация завершена.');
   }else if(marked>=0)info.textContent='Попробуй узел '+(marked+1)+' с золотой меткой.';
   else if(history.length)info.textContent='Ходов сделано · '+history.length+'   /   Осталось зажечь · '+(9-n);
   else if(help?.disabled)info.textContent='Таймер идёт. Зажги все узлы.';
  }
  function toggle(i){
   if(!live()||i<0)return;
   begin();marked=-1;history.push(state);
   state=grid.tap(state,i);
   if(state!==grid.full)sound('light');
   draw();
  }
  undo.onclick=()=>{
   if(!live()||!history.length)return;
   state=history.pop();marked=-1;info.textContent='Таймер идёт. Зажги все узлы.';draw();
  };
  reset.onclick=()=>{
   if(!live())return;
   state=start;history.length=0;marked=-1;info.textContent='Таймер идёт. Зажги все узлы.';draw();
  };
  if(help)help.onclick=()=>{
   if(!live()||help.disabled)return;
   begin();marked=grid.moves(state)[0];help.disabled=true;draw();
  };
  function at(e){
   const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('.syncNode');
   return b&&board.contains(b)?+b.dataset.cell:-1;
  }
  board.onpointerdown=e=>{
   if(!live()||e.button!==0||!e.isPrimary||pressed!==null||at(e)<0)return;
   pressed=e.pointerId;board.setPointerCapture(pressed);highlight(at(e));
  };
  board.onpointermove=e=>{
   if(live()&&(pressed===e.pointerId||pressed===null&&e.pointerType==='mouse'))highlight(at(e));
  };
  board.onpointerleave=()=>{if(pressed===null)highlight(-1)};
  board.onlostpointercapture=board.onpointercancel=e=>{
   if(pressed===e.pointerId){pressed=null;highlight(-1)}
  };
  board.onpointerup=e=>{
   if(pressed!==e.pointerId)return;
   const index=at(e);pressed=null;highlight(-1);toggle(index);
  };
  draw();
 }
 window.SyncBoard=Object.freeze({mount});
})();

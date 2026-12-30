'use strict';
(function(){
 function mount({board,info,score,begin,finish,live,sound,hint,initial,buttons,bind,neighbours}){
  let cells=initial,guide=FusionGuide.analyze(cells),selected=null,suggestion=null,used=false;
  const history=[];
  board.classList.add('fusionBoard');
  board.parentElement.classList.add('fusionField');
  board.setAttribute('role','group');
  board.setAttribute('aria-label','Поле слияния, четыре ряда по четыре клетки');
  info.setAttribute('role','status');
  const keys=buttons(16,'Ядро');
  const cores=keys.map(b=>b.appendChild(document.createElement('span')));
  const tools=document.createElement('div');
  tools.className='fusionTools';
  tools.innerHTML='<button class="undoFusion" type="button">Отменить ход</button>'+
   '<button class="rewindFusion" type="button" hidden></button>'+
   (hint?'<button class="hintFusion" type="button">Подсказка</button>':'');
  info.after(tools);
  const [undo,rewind,help]=tools.children;
  const arrow=document.createElement('span');
  arrow.className='fusionArrow';
  arrow.setAttribute('aria-hidden','true');
  arrow.innerHTML='<svg viewBox="0 0 32 32"><path d="M5 16h21M17 7l9 9-9 9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  board.append(arrow);
  function targets(i){
   return i===null?[]:neighbours(i,4).filter(j=>cells[i]===cells[j]);
  }
  function draw(){
   const match=targets(selected);
   const from=suggestion?.[0],to=suggestion?.[1];
   const stuck=!guide.solvable;
   board.parentElement.classList.toggle('blocked',stuck);
   keys.forEach((b,i)=>{
    const x=cells[i],label='Клетка '+(i+1)+' · '+(x||'пусто');
    cores[i].textContent=x||'';b.disabled=!x;
    b.dataset.value=x;
    b.setAttribute('aria-label',label+(from===i?' · откуда':to===i?' · куда':match.includes(i)?' · можно объединить':''));
    b.setAttribute('aria-pressed',String(selected===i));
    b.classList.toggle('selected',selected===i);
    b.classList.toggle('match',match.includes(i));
    b.classList.toggle('proposed',from===i||to===i);
   });
   arrow.hidden=!suggestion;
   if(suggestion){
    arrow.style.left=(from%4+to%4+1)*12.5+'%';
    arrow.style.top=((from>>2)+(to>>2)+1)*12.5+'%';
    arrow.style.setProperty('--turn',({1:0,4:90,'-1':180,'-4':270})[to-from]+'deg');
   }
   score.textContent='Цель · 32    /    Ядер · '+cells.filter(Boolean).length;
   undo.disabled=!history.length;
   const back=stuck?history.length-history.findLastIndex(s=>s.guide.solvable):0;
   rewind.hidden=back<2;
   if(!rewind.hidden)rewind.textContent='Назад на '+back+' '+(back<5?'хода':'ходов');
   if(help){
    help.disabled=used||stuck;
    help.hidden=!rewind.hidden;
    help.textContent=used?'Подсказка 0 / 1':'Подсказка 1 / 1';
   }
   if(cells.includes(32))return finish(true,'Все ядра объединены.');
   if(stuck){
    info.textContent=(guide.split?'Ядра разъединены.':'Здесь 32 не собрать.')+(back>1?' Вернись туда, где ещё есть решение.':' Отмени ход.');
   }else if(suggestion){
    const dir=({1:'вправо',4:'вниз','-1':'влево','-4':'вверх'})[to-from];
    info.textContent='Сдвинь '+cells[from]+' '+dir+' по стрелке, чтобы получить '+(cells[from]*2)+'.';
   }else if(selected!==null){
    const x=cells[selected];
    info.textContent=match.length?x+' + '+x+' → '+(2*x)+' во второй клетке.':'У этого ядра нет пары рядом.';
   }else if(!history.length&&!used){
    info.textContent=help?'Первый ход или подсказка запустит таймер.':'Время пойдёт с первого хода.';
   }else info.textContent='Сумма останется во второй клетке.';
  }
  function pulse(i,j){
   if(matchMedia('(prefers-reduced-motion: reduce)').matches||!board.isConnected)return;
   const dx=i%4-j%4,dy=(i>>2)-(j>>2);
   const target=cores[j];
   target.getAnimations().forEach(a=>a.cancel());
   target.animate([
    {transform:'translate('+dx*72+'%,'+dy*72+'%) scale(.8)',opacity:.65},
    {transform:'scale(1.09)',filter:'brightness(1.65)',offset:.58},
    {transform:'scale(1)',filter:'brightness(1)'}
   ],{duration:225,easing:'ease-out'});
  }
  function select(i){
   if(!live()||!cells[i])return;
   begin();
   if(targets(selected).includes(i)){
    const src=selected;
    history.push({cells,guide});
    cells=cells.slice();cells[i]*=2;cells[src]=0;
    guide=FusionGuide.analyze(cells);
    selected=null;suggestion=null;
    sound(guide.solvable?'hit':'miss');
    draw();pulse(src,i);
   }else{
    if(i!==suggestion?.[0])suggestion=null;
    selected=i;sound('light');draw();
   }
  }
  function restore(index){
   if(!live()||!history[index])return;
   ({cells,guide}=history[index]);
   history.length=index;
   selected=null;suggestion=null;
   cores.forEach(b=>b.getAnimations().forEach(a=>a.cancel()));
   sound('light');draw();
   if(index===0&&!used)info.textContent='Начальное поле. Таймер продолжает идти.';
  }
  undo.onclick=()=>restore(history.length-1);
  rewind.onclick=()=>restore(history.findLastIndex(s=>s.guide.solvable));
  if(help)help.onclick=()=>{
   if(!live()||used||!guide.move)return;
   begin();used=true;suggestion=guide.move;
   selected=suggestion[0];draw();sound('light');
  };
  bind(4,select,null,i=>{if(selected!==null&&i!==selected)select(i)});
  draw();
 }
 window.FusionBoard=Object.freeze({mount});
})();

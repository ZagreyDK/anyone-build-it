'use strict';
(()=>{
 const B=window.OrbitRhythm,A=window.BeatOffset,N=A.goal;
 const get=id=>document.getElementById(id);
 const key='anyone-build-it.night.beat-offset.v1';
 let offset=0;
 try{offset=A.clamp(Number(localStorage.getItem(key)))}catch{}
 const signed=n=>(n<0?'−':n>0?'+':'')+Math.abs(n)+' мс';
 function timing(time){
  const n=Math.round(B.phase(time)*1000);
  return n?(n<0?'Раньше':'Позже')+' на '+Math.abs(n)+' мс':'Точно в такт';
 }
 // Одинаковое время нажатия в репетиции и в игре, без второго щелчка при отпускании.
 function bind(button,press){
  button.onpointerdown=e=>{if(e.isPrimary&&e.button===0)press()};
  button.onkeydown=e=>{
   if(e.key!==' '&&e.key!=='Enter')return;
   e.preventDefault();
   if(!e.repeat)press();
  };
  button.onclick=e=>{if(e.detail===0)press()};
 }
 // Доля периода до следующего удара. В нуле огни встречаются в центре.
 const phase=t=>{const d=B.phase(t)/B.period;return d<=0?-d:1-d};
 function guide(el,t,reduced){
  const position=reduced?'50%':(50*(1-phase(t))).toFixed(2)+'%';
  if(el.style.getPropertyValue('--pulse-x')!==position)el.style.setProperty('--pulse-x',position);
 }
 function score(samples,shift){
  const series=B.streak();
  const taps=samples.map(raw=>{
   const t=A.time(raw,shift);
   return {t,hit:series.press(t).hit};
  });
  return {taps,hits:taps.filter(p=>p.hit).length};
 }
 function layout(){
  return `<section id="beatStudio">
   <div class="studioMain">
    <div class="studioMeta"><b>112 BPM</b><span>Партия на паузе</span></div>
    <div id="beatHelp">Нажимай на ядро или пробел, когда огни встречаются. Попробуй ${N} ударов подряд.</div>
    <button id="practicePad" type="button" aria-label="Учебный импульс" aria-describedby="beatHelp">
     <svg viewBox="0 0 440 142" aria-hidden="true">
      <defs>
       <radialGradient id="beatAura"><stop stop-color="#b5ecff" stop-opacity=".85"/><stop offset=".27" stop-color="#60c5ff" stop-opacity=".38"/><stop offset="1" stop-color="#4db8ff" stop-opacity="0"/></radialGradient>
       <linearGradient id="beatTrail"><stop stop-color="#6df2da" stop-opacity="0"/><stop offset="1" stop-color="#a7fff5"/></linearGradient>
       <g id="beatComet"><path d="M-65,0H0" stroke="url(#beatTrail)" stroke-width="2"/><circle r="19" fill="url(#beatAura)"/><circle r="4" fill="#dbffff"/></g>
      </defs>
      <g transform="translate(220 71)">
       <path stroke="#6bacca" opacity=".34" d="M-220 0H220M0 -71V71" />
       <g stroke="#6189aa" opacity=".62">${Array.from({length:25},(_,i)=>'<path d="M'+(i-12)*17+' '+(i%4?-2:-5)+'v'+(i%4?4:10)+'"/>').join('')}</g>
       <circle r="53" fill="#091a2b" stroke="#7eaac94d" stroke-dasharray="2 4"/>
       <circle r="43" fill="#10223a" stroke="#5888a7" stroke-width="1"/>
       <g id="beatHalo"><circle r="66" fill="url(#beatAura)"/><circle r="43" fill="none" stroke="#9deaff" stroke-width="2"/></g>
       <g stroke="#a9e3ff" stroke-width="1.25" fill="#5dd0ff15">
        <path d="M0 -30 26 -15 26 15 0 30 -26 15 -26 -15Z"/>
        <path d="M0 -30 26 15H-26ZM0 30 26 -15H-26Z" opacity=".65"/>
        <path d="M0 -16 13 0 0 16 -13 0Z" fill="#3475a3"/>
       </g>
       <circle r="6" fill="#f3ffff"/>
       <use id="beatWest" href="#beatComet"/><use id="beatEast" href="#beatComet"/>
      </g>
     </svg>
     <span id="beatCue">Нажми в такт</span>
    </button>
    <div class="studioRead"><span id="practiceCount"></span><b id="practiceHits"></b></div>
   </div>
   <div class="studioStats">
    <div id="practiceChart" aria-hidden="true">
     <div><span>Раньше</span><span>В такт</span><span>Позже</span></div>
     <div id="practiceMarks"></div>
    </div>
    <div id="practiceReport" role="status"></div>
    <div class="beatShift"><span>Поправка <b id="beatValue"></b></span><button type="button" id="beatClear">Сбросить</button></div>
    <button class="action" id="beatApply" hidden></button>
    <div class="studioActions"><button class="minor" id="beatRetry">Заново</button><button class="minor" id="beatExit">К игре</button></div>
   </div>
  </section>`;
 }
 function open(dialog,clock,motion){
  dialog('Репетиция ритма',layout());
  const root=get('beatStudio'),modal=root.closest('dialog'),pad=get('practicePad');
  const west=get('beatWest'),east=get('beatEast'),halo=get('beatHalo'),cue=get('beatCue');
  const marks=get('practiceMarks'),apply=get('beatApply'),reset=get('beatClear'),report=get('practiceReport');
  let frame=0,times=[],suggested=offset,finished=false;
  const active=()=>root.isConnected&&modal.open;
  const available=()=>active()&&!document.hidden&&!finished;
  function paint(now){
   const ratio=phase(now),strength=Math.max(0,1-Math.abs(B.phase(now))/B.tolerance);
   const x=motion.matches?0:Math.round(214*ratio);
   west.setAttribute('x',-x);
   east.setAttribute('transform','translate('+x+' 0) scale(-1 1)');
   west.style.opacity=east.style.opacity=motion.matches?'0':String(Math.min(1,(220-x)/53));
   halo.setAttribute('opacity',String(motion.matches?(strength>.18?1:.14):.24+.76*strength));
  }
  function animate(){
   frame=0;
   if(!available())return;
   paint(clock());
   frame=requestAnimationFrame(animate);
  }
  function update(message){
   const result=score(times,offset),last=result.taps.at(-1),summary=A.analyze(times);
   finished=summary.ready;
   const shift=summary.stable?summary.offset:offset;
   suggested=Math.abs(shift)<10?0:shift;
   const canApply=summary.stable&&Math.abs(suggested-offset)>=10;
   get('practiceCount').textContent='Нажатия · '+times.length+' / '+N;
   get('practiceHits').textContent='В такт · '+result.hits;
   get('beatValue').textContent=signed(offset);
   reset.disabled=offset===0;
   apply.hidden=!canApply;
   apply.textContent='Применить '+signed(suggested);
   cue.textContent=finished?'Готово':last?timing(last.t):'Нажми в такт';
   pad.dataset.grade=last?last.hit?'hit':'miss':'';
   pad.setAttribute('aria-disabled',String(finished));
   const markers=result.taps.map(tap=>{
    const y=50+91*B.phase(tap.t)/B.period;
    return '<i style="--y:'+y.toFixed(2)+'%" class="'+(tap.hit?'hit':'miss')+'"></i>';
   });
   marks.innerHTML=markers.join('')+'<i></i>'.repeat(N-markers.length);
   if(!message){
    if(!finished)message='Репетиция не расходует ресурсы и не повышает тревогу. Ритм виден и без звука.';
    else if(!summary.stable)message='Для поправки нужна ровная серия близко к удару. Попробуй ещё раз без пауз.';
    else if(canApply){
     const predicted=score(times,suggested).hits;
     message=predicted>result.hits?'С поправкой '+signed(suggested)+' попаданий было бы '+predicted+' из '+N+'. Сдвигается только момент зачёта.':
      'Нажатия идут ровно, чуть '+(suggested>offset?'позже':'раньше')+' удара. Можно сдвинуть момент зачёта или оставить как есть.';
    }else message='Ты попадаешь в ритм. Менять настройку не нужно.';
   }
   report.textContent=message;
  }
  function restart(message){
   cancelAnimationFrame(frame);
   times=[];finished=false;update(message);
   pad.focus({preventScroll:true});animate();
  }
  function change(n){
   offset=n;
   let saved=true;
   try{localStorage.setItem(key,String(offset))}catch{saved=false}
   restart((offset?'Поправка '+signed(offset)+' применяется к импульсам.':'Поправка сброшена.')+
    (saved?' Можно проверить ещё раз.':' Настройка действует до перезагрузки.'));
  }
  function visibility(){
   if(document.hidden){cancelAnimationFrame(frame);frame=0}
   else if(active()&&!finished)restart(times.length?'После перерыва начни заново. Поправка не изменилась.':'');
  }
  function stop(){
   cancelAnimationFrame(frame);
   document.removeEventListener('visibilitychange',visibility);
  }
  modal.addEventListener('close',stop,{once:true});
  document.addEventListener('visibilitychange',visibility);
  bind(pad,()=>{
   if(!available())return;
   const now=clock();
   times.push(now);paint(now);update();
   window.GameSound.cue(Math.abs(B.phase(A.time(now,offset)))<=B.tolerance?'onBeat':'impulse');
  });
  reset.onclick=()=>change(0);
  apply.onclick=()=>{if(!apply.hidden)change(suggested)};
  get('beatRetry').onclick=()=>restart();
  get('beatExit').onclick=()=>modal.close();
  const help=get('beatHelp');
  if(motion.matches)help.textContent='Нажимай на ядро или пробел, когда обод светлеет. Попробуй '+N+' ударов подряд.';
  modal.scrollTop=0;restart();
 }
 window.BeatPractice=Object.freeze({open,guide,bind,timing,get offset(){return offset}});
})();

'use strict';
(function(){
 // Сектор 0 — луч над северным полюсом. Ручки соединяют кольца I+II, II+III и III+I.
 const linked=(i,j)=>j===i||j===(i+1)%3;
 const turn=(a,i,d)=>a.map((v,j)=>linked(i,j)?(v+d)&7:v);
 const solved=a=>a[0]===0&&a[1]===0&&a[2]===0;
 const key=a=>a[0]*64+a[1]*8+a[2];
 let table,starts;
 function prepare(){
  if(table)return;
  // Идём от решения в ширину. Для каждого состояния знаем обратный ход
  // и какие из трёх пар колец потребуются в любом кратчайшем решении.
  const queue=[[0,0,0]];
  table=new Map([[0,{dist:0,needed:0,step:null}]]);
  for(const a of queue){
   const rec=table.get(key(a)),dist=rec.dist+1;
   for(let i=0;i<3;i++)for(const d of [1,-1]){
    const b=turn(a,i,d),k=key(b),prev=table.get(k),needed=rec.needed|(1<<i);
    if(!prev){
     table.set(k,{dist,needed,step:{i,d:-d}});
     queue.push(b);
    }else if(prev.dist===dist)prev.needed&=needed;
   }
  }
  starts=queue.filter(a=>{
   const {dist,needed}=table.get(key(a));
   return !a.includes(0)&&dist>=5&&dist<=6&&needed===7;
  });
 }
 function generate(){
  prepare();
  return starts[Math.floor(Math.random()*starts.length)].slice();
 }
 function hint(a){
  prepare();
  const step=table.get(key(a))?.step;
  return step?{...step}:null;
 }
 if(typeof module!=='undefined'){
  module.exports={turn,solved,generate,hint};return;
 }
 const radii=[137,96,55],names=['I','II','III'],tones=['#77d7ff','#f4bdff','#74efd0'];
 const station=(i)=>'<span style="color:'+tones[i]+'">'+names[i]+'</span>';
 const identity=i=>names[i]+' и '+names[(i+1)%3];
 const pair=i=>station(i)+' + '+station((i+1)%3);
 function art(){
  const stars=Array.from({length:112},(_,i)=>{
   const x=(i*179+11)%317,y=(i*i*31+139*i+17)%313;
   return '<circle cx="'+x+'" cy="'+y+'" r="'+(i%8?.58:1)+'" opacity="'+(.19+(i%5)*.11)+'"/>';
  }).join('');
  const rings=radii.map((r,i)=>{
   const ticks=Array.from({length:8},(_,j)=>'<g transform="rotate('+45*j+')"><path d="M0 -'+(r-4)+'v-8"/><circle cy="-'+r+'" r="2" fill="currentColor"/></g>').join('');
   return `<g class="trackPair" style="color:${tones[i]}">
    <circle r="${r}" fill="none" stroke="currentColor" stroke-width="12" opacity=".045"/>
    <circle r="${r}" fill="none" stroke="currentColor" stroke-opacity=".52" stroke-width="1.25"/>
    <g stroke="currentColor" opacity=".82">${ticks}</g>
    <circle r="${r+8}" stroke="currentColor" stroke-dasharray="1 9" opacity=".35" fill="none"/>
   </g>`;
  }).join('');
  const sats=radii.map((r,i)=>`<g style="color:${tones[i]}">
   <path class="socket" transform="translate(0 -${r})" d="M0 -11 11 0 0 11 -11 0Z" fill="#362d1b" stroke="#ffd484" stroke-width="1.8"/>
   <g class="carrier">
    <path d="M0 -${r}a${r} ${r} 0 0 0 -${r*.5} ${r*.134}" fill="none" opacity=".88" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    <g class="craft">
     <circle r="23" fill="currentColor" opacity=".07"/>
     <path d="M-19 0H19" stroke="currentColor" stroke-width="3"/>
     <path d="M-24 -6h11v12h-11Z M13 -6h11v12H13Z" stroke="currentColor" fill="#1d4261" stroke-width="1.6"/>
     <path d="M-18.5 -6v12M18.5 -6v12M-24 0h11m26 0h11" stroke="currentColor" opacity=".7"/>
     <rect x="-11" y="-11" width="22" height="22" rx="6" fill="currentColor" stroke="#effaff"/>
     <text y="4.6" font-family="Segoe UI, sans-serif" font-size="13" font-weight="800" text-anchor="middle" fill="#0b1b2b">${names[i]}</text>
    </g>
   </g>
  </g>`).join('');
  return `<svg viewBox="0 0 320 320" aria-hidden="true">
   <defs>
    <radialGradient id="oceanTint" cx=".35" cy=".2" r=".8"><stop stop-color="#6ac3ef"/><stop offset=".52" stop-color="#155691"/><stop offset=".93" stop-color="#0b1936"/><stop offset="1" stop-color="#2b77ab"/></radialGradient>
    <linearGradient id="skyBeam" x2="0" y2="1"><stop stop-color="#ffc460" stop-opacity=".04"/><stop offset="1" stop-color="#ffe4a8" stop-opacity=".46"/></linearGradient>
    <radialGradient id="nightSide" cx=".38" cy=".08" r=".97"><stop offset=".45" stop-color="#052741" stop-opacity="0"/><stop offset="1" stop-color="#030d20" stop-opacity=".95"/></radialGradient>
   </defs>
   <g fill="#c1e6ff">${stars}</g>
   <g transform="translate(160 160)">
    ${rings}
    <path d="M-23 -156H23L0 -16Z" fill="url(#skyBeam)"/>
    <path class="beamLine" d="M0 -147V-27" stroke="#ffda91" stroke-width="1.7" stroke-dasharray="2 4"/>
    <path d="M-6 -157H6L0 -150Z" fill="#ffda91"/>
    <circle r="32" fill="#4fc0ff" opacity=".1"/><circle r="28" fill="url(#oceanTint)" stroke="#78cef0" stroke-width="1.4"/>
    <path fill="#9cdcca" opacity=".8" d="M-22 -13l9 -9 11 -3 4 5 -10 3 -2 6 -4 1 -2 6 6 6 -6 -3 -5 -5Z M-11 2l9 1 4 5 -9 13 -2 -5 -5 -7Z M1 -13l5 -7 8 1 10 8 -6 4 -5 -2 -5 5 8 6 -2 7 -6 6 -3 -10 -6 -3 1 -7 6 -3 3 -4Z"/>
    <circle r="27.5" fill="url(#nightSide)"/>
    <path d="M-18 -18Q-1 -35 20 -17M-21 -10Q-9 -16 -6 -11T7 -13M-10 3Q-4 -1 4 2" fill="none" stroke="#d3f3ff" stroke-width="1.8" opacity=".65"/>
    <circle cy="-27" r="3" fill="#ffdb86"/>
    ${sats}
   </g>
  </svg>`;
 }
 function controls(){
  const arrow=(i,d)=>`<button type="button" class="stepSat" data-pair="${i}" data-dir="${d}" aria-label="Кольца ${identity(i)}, ${d>0?'по часовой стрелке':'против часовой стрелки'}"><svg viewBox="0 0 24 24" aria-hidden="true" style="transform:scaleX(${d})"><path d="M19 11a7.5 7.5 0 1 0-2 6M14 7l5 4 2-6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  return names.map((_,i)=>`<div class="satPair"><div>${pair(i)}</div>${arrow(i,-1)}${arrow(i,1)}</div>`).join('');
 }
 function mount({board,info,score,begin,finish,live,sound}){
  let a=generate(),held=null,tips=2,suggestion=null;
  const history=[],track=a.slice(),rad=Math.PI/4;
  const surface=board.parentElement;
  surface.classList.add('astroField');
  board.className='orbitPuzzle';
  board.innerHTML=art();
  board.insertAdjacentHTML('afterend','<div class="satControls">'+controls()+'</div><div class="satHelp"><button type="button" class="rewindSat">Отменить ход</button><button type="button" class="hintSat">Подсказка · 2</button></div>');
  const moves=[...surface.querySelectorAll('.stepSat')],undo=surface.querySelector('.rewindSat'),tip=surface.querySelector('.hintSat');
  const rings=[...board.querySelectorAll('.trackPair')],ships=[...board.querySelectorAll('.carrier')],ports=[...board.querySelectorAll('.socket')];
  info.setAttribute('aria-live','polite');
  info.textContent='Отсчёт с первого хода или подсказки.';
  ships.forEach((g,i)=>g.querySelector('.craft').setAttribute('transform','translate(0 -'+radii[i]+')'));
  const active=()=>live()&&!document.hidden;
  function illuminate(index){
   rings.forEach((g,j)=>{
    g.classList.toggle('coupled',index!==null&&linked(index,j));
    g.classList.toggle('muted',index!==null&&!linked(index,j));
   });
   moves.forEach(b=>b.classList.toggle('coupled',Number(b.dataset.pair)===index));
  }
  function position(i=null,delta=0){
   ships.forEach((g,j)=>{
    const angle=(track[j]+(i!==null&&linked(i,j)?delta:0))*rad;
    const x=Math.sin(angle)*radii[j],y=-Math.cos(angle)*radii[j];
    g.style.transform='rotate('+(angle*180/Math.PI)+'deg)';
    g.querySelector('text').style.transform='rotate('+(-angle*180/Math.PI)+'deg)';
    ports[j].classList.toggle('receiving',Math.abs(x)<4&&y<0);
   });
  }
  function describe(){
   position();
   const count=a.filter(v=>v===0).length;
   score.textContent='В луче · '+count+' / 3';
   score.setAttribute('aria-label',score.textContent+'. Положения колец по часовой стрелке, от 0 до 7. '+a.join(', '));
   board.dataset.positions=a.join(',');
   undo.disabled=!history.length;
   tip.disabled=tips===0||!!suggestion;
   tip.textContent='Подсказка · '+tips;
   moves.forEach(b=>b.classList.toggle('advice',!!suggestion&&+b.dataset.pair===suggestion.i&&+b.dataset.dir===suggestion.d));
   if(suggestion){
    info.textContent=identity(suggestion.i)+' · один шаг '+(suggestion.d>0?'по часовой стрелке':'против часовой стрелки')+'.';
   }else if(history.length){
    const n=table.get(key(a)).dist;
    info.textContent=n?'До цели · '+n+(n===1?' шаг':n<=4?' шага':' шагов'):'Сигнал передан.';
   }
  }
  function advance(i,d,reverse=false){
   if(!active()||held||!(d%8))return;
   begin();
   if(!reverse)history.push({i,d});
   suggestion=null;
   const before=a.filter(v=>v===0).length;
   a=turn(a,i,d);
   track.forEach((x,j)=>{if(linked(i,j))track[j]=x+d});
   describe();
   if(solved(a))return finish(true,'Все три спутника в луче.');
   sound(a.filter(v=>v===0).length>before?'hit':'light');
  }
  moves.forEach(b=>{
   const i=+b.dataset.pair;
   b.onclick=()=>advance(i,+b.dataset.dir);
   b.onpointerenter=()=>{if(!held)illuminate(i)};
   b.onpointerleave=()=>{if(!held)illuminate(suggestion?.i??null)};
   b.onfocus=()=>{if(!held)illuminate(i)};
   b.onblur=()=>{if(!held)illuminate(suggestion?.i??null)};
  });
  undo.onclick=()=>{
   if(!active()||held||!history.length)return;
   const h=history.pop();
   advance(h.i,-h.d,true);
   if(!history.length)info.textContent='Исходная позиция. Время идёт.';
   illuminate(null);
  };
  tip.onclick=()=>{
   if(!active()||held||suggestion||!tips)return;
   begin();suggestion=hint(a);tips--;illuminate(suggestion.i);describe();
  };
  function sample(e){
   const b=board.getBoundingClientRect();
   const x=(e.clientX-b.left)*320/b.width-160,y=(e.clientY-b.top)*320/b.height-160;
   return {r:Math.hypot(x,y),angle:Math.atan2(y,x)};
  }
  function ring(r){return r<32||r>160?null:r>116?0:r>75?1:2}
  board.onpointerdown=e=>{
   if(held||!active()||e.button!==0||!e.isPrimary)return;
   const {angle,r}=sample(e),i=ring(r);
   if(i===null)return;
   e.preventDefault();board.setPointerCapture(e.pointerId);
   held={id:e.pointerId,i,angle,offset:0};
   board.classList.add('tracking');illuminate(i);
  };
  function follow(e){
   const {angle,r}=sample(e);
   if(r<21){held.angle=null;return}
   const diff=held.angle===null?0:angle-held.angle;
   held.angle=angle;
   held.offset+=Math.atan2(Math.sin(diff),Math.cos(diff))/rad;
   if(Math.abs(held.offset)>.11)begin();
   position(held.i,held.offset);
  }
  board.onpointermove=e=>{
   if(!active())return;
   if(!held){if(e.pointerType==='mouse')illuminate(ring(sample(e).r));return}
   if(e.pointerId===held.id)follow(e);
  };
  board.onpointerleave=()=>{if(!held)illuminate(suggestion?.i??null)};
  function release(e){
   if(!held||held.id!==e.pointerId)return;
   const commit=e.type==='pointerup'&&active();
   if(commit)follow(e);
   const {i,offset}=held;held=null;
   board.classList.remove('tracking');
   const d=commit?Math.round(offset):0;
   if(d%8)advance(i,d);else position();
   illuminate(suggestion?.i??null);
  }
  board.onpointerup=board.onpointercancel=board.onlostpointercapture=release;
  describe();
 }
 window.Constellation=Object.freeze({mount});
})();

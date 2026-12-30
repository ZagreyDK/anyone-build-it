'use strict';
(()=>{
 const R=window.Race,G=window.GameGrid,get=id=>document.getElementById(id);
 const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 15H7a5 5 0 0 1 0-10h3a5 5 0 0 1 5 5M14 9h3a5 5 0 0 1 0 10h-3a5 5 0 0 1-5-5M8 12h8"/></svg>';
 const launch='<button type="button" class="minor" id="pactOpen" aria-haspopup="dialog">'+icon+'Пакт</button>';
 function time(left,speed){
  const n=Math.max(0,Math.ceil(left/speed));
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
 }
 function locate(player,id){
  const a=G.labs[player],b=G.labs[id];
  const [x,y,z]=a.xyz.map((n,k)=>n+b.xyz[k]);
  // Наклон камеры ограничен. На длинной дуге обе лаборатории ближе
  // к горизонту, если отсчитывать долготу от середины их короткого пути.
  const lon=a.lon+((b.lon-a.lon+540)%360-180)/2;
  const lat=Math.atan2(y,Math.hypot(x,z))*180/Math.PI;
  window.EarthView.focusSite({lon,lat},player===3||id===3?3.2:1.99);
 }
 const rate=x=>'×'+x.toFixed(2).replace('.',',');
 const delta=(a,b)=>a+'<span aria-label="станет"> → </span><b>'+b+'</b>';
 function symbol(x,side){
  return `<g transform="translate(${x} 39)" class="${side}">
   <circle r="35" fill="currentColor" opacity=".06"/>
   <circle r="32" fill="none" stroke="currentColor" opacity=".7" stroke-dasharray="2 4"/>
   <circle r="25" fill="#0c1c2a" stroke="currentColor" stroke-opacity=".55"/>
   <g stroke="currentColor" stroke-width="1" fill="currentColor" fill-opacity=".09">
    <path d="M0 -21 19 -9 16 13 0 21 -18 10 -16 -12Z M-18 10 0 -21 16 13Z M0 21 -16 -12 19 -9Z"/>
    <path d="M0 21V-21M-18 10 19 -9M16 13 -16 -12" opacity=".6"/>
   </g>
   <circle r="8" fill="currentColor" opacity=".4"/>
   <circle r="3" fill="white"/>
  </g>`;
 }
 const graphic=`<svg viewBox="0 0 380 78" aria-hidden="true">
   <path d="M98 35Q190 1 282 35M98 43Q190 77 282 43" fill="none" stroke="#688ca1" stroke-opacity=".5"/>
   <g fill="none" stroke-width="2.5" stroke-dasharray="6 192" stroke-linecap="round">
    <path class="pactFlow pactMe" stroke="currentColor" d="M98 35Q190 1 282 35"/>
    <path class="pactFlow pactThem" stroke="currentColor" d="M282 43Q190 77 98 43"/>
   </g>
   ${symbol(68,'pactMe')}${symbol(312,'pactThem')}
   <text x="190" y="46" text-anchor="middle" fill="#9bf2df" font-size="21" font-weight="600">+10%</text>
  </svg>`;
 function open(g,id,ui){
  const me=g.bots[g.player],b=g.bots[id];
  if(!b||me===b||g.phase!=='race'||g.end||g.scenario)return;
  const q=R.pactOffer(g,id);
  const active=q.active,choose=!active&&!ui.back;
  const blocked=!active&&!q.allowed;
  const rivals=ui.standings.filter(r=>r!==me);
  const picks=choose?'<div class="pactChoices" role="group" aria-label="Выбери партнёра">'+rivals.map(r=>
   '<button type="button" data-partner="'+r.id+'" aria-pressed="'+(r===b)+'" style="--identity:'+R.colors[r.id]+'"><b>'+r.name+'</b><small>№'+(ui.standings.indexOf(r)+1)+' · цикл '+r.cycle+'</small></button>').join('')+'</div>':'';
  const pair=(title,ours,theirs)=>'<div class="pactRow"><div class="pactMe">'+ours+'</div><span>'+title+'</span><div class="pactThem">'+theirs+'</div></div>';
  const figures=pair('',me.name+' · ты',b.name)+
   pair('Темп',active||blocked?rate(q.rate):delta(rate(q.rate),rate(q.nextRate)),active||blocked?rate(q.theirRate):delta(rate(q.theirRate),rate(q.nextTheirRate)))+
   pair('Очки',active||blocked?me.points:delta(me.points,me.points-q.price),active||blocked?b.points:delta(b.points,b.points+q.price));
  const deadline=time(active?q.left:q.duration,g.factor);
  const issue=g.threat?.stage==='warning'?g.threat:null;
  const alert=issue?(q.cancels&&q.allowed?'Подписание сразу снимет угрозу «'+R.moves[issue.kind].name+'».':
   issue.from!==id?'Угроза от '+R.labs[issue.from]+' останется в силе.':''):'';
  const notes=active?'Другие ИИ по-прежнему могут атаковать. При переходе в финал пакт прекратит действовать досрочно.':
   'Ты передаёшь 1 очко развития '+(b===ui.standings[0]?'лидеру гонки':'партнёру')+'. Пакт доступен раз за поколение и действует до начала финала или истечения срока.';
  ui.dialog(active?'Пакт действует':'Временный пакт',`
   <section id="pactView" style="--ours:${R.colors[me.id]};--theirs:${R.colors[id]}">
    <div class="pactChoiceArea">
     ${picks}
     <div class="pactGraphic">
      ${graphic}
      ${figures}
     </div>
    </div>
    <div class="pactTerms">
     <div class="pactTime"><strong>${active?'Осталось':'5 игровых суток'}</strong><span>${deadline} при ×${g.factor}</span></div>
     ${active?'<div class="pactMeter"><i style="width:'+Math.min(100,q.left/q.duration*100)+'%"></i></div>':''}
     <div>Оба ИИ на 10% быстрее обучаются и проводят симуляции. Пока действует пакт, нельзя атаковать друг друга и перехватывать центры партнёра.</div>
     <div>${notes}</div>
     ${alert?'<div class="pactAlert">'+alert+'</div>':''}
     ${blocked?'<div class="pactReason">'+q.reason+'</div>':''}
     ${active?'<button type="button" class="action" id="pactLocate">Показать на Земле</button>':
      '<button type="button" class="action" id="pactSign" '+(blocked?'disabled':'')+'>Заключить пакт с '+b.name+'</button>'}
     <button type="button" class="minor" id="pactBack">${ui.back&&!active?'К ответу на угрозу':active?'К игре':'Отмена'}</button>
    </div>
   </section>`);
  const root=get('pactView');
  for(const button of root.querySelectorAll('[data-partner]')){
   button.onclick=()=>{
    if(!root.isConnected||id===+button.dataset.partner)return;
    open(g,+button.dataset.partner,ui);
    get('pactView').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
   };
  }
  get('pactBack').onclick=()=>ui.back&&!active?ui.back():ui.modal.close();
  if(active)get('pactLocate').onclick=()=>ui.locate(id);
  else get('pactSign').onclick=()=>{
   if(!root.isConnected||!ui.modal.open||blocked)return;
   if(R.signPact(g,id))ui.signed(id);
   open(g,id,ui);
  };
  ui.modal.scrollTop=0;
 }
 window.PactView=Object.freeze({launch,open,locate,time});
})();

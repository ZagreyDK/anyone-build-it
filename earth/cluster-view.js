'use strict';
(()=>{
 const R=window.Race,C=window.ClusterRules,H=window.ClusterHex;
 const get=id=>document.getElementById(id);
 const glyph='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2l5 3v6l-5 3-5-3V5zM7 11l-5 3v5l5 3 5-3v-5m5-3 5 3v5l-5 3-5-3"/></svg>';
 const launch='<button type="button" class="minor" id="clusterOpen" aria-haspopup="dialog">'+glyph+'<span>Вызвать ИИ</span></button>';
 const speed=m=>'×'+R.rate(m).toFixed(2).replace('.',',');
 const level=['Лёгкий','Средний','Сильный'];
 const time=g=>PactView.time(C.remaining(g),g.factor);
 const share=amount=>amount>0?'+'+amount+'%':'−'+Math.abs(amount)+'%';
 const title=(m,b)=>'--home:'+R.colors[m.id]+';--away:'+R.colors[b.id];
 const showBoost=(who,amount)=>who.name+' '+share(amount);
 const icon='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 5h18l10 17-9 19H14L5 22z"/><path d="M15 5l9 17 9-17M5 22h19l10 19m9-19H24L14 41"/><circle cx="24" cy="22" r="6"/></svg>';
 const positions=H.nodes.map(({q,r})=>[245+(q+.5*r)*94,217+r*94*Math.sqrt(.75)]);
 const links=H.nodes.map(({neighbors},i)=>neighbors.filter(j=>j>i).map(j=>{
  const [x,y]=positions[i],[u,v]=positions[j];
  return {i,j,path:'M'+x+' '+y+' L'+u+' '+v};
 })).flat();
 function paintLaunch(g){
  const button=get('clusterOpen');
  if(!button)return;
  const live=C.remaining(g)>0,used=g.cluster?.level===g.bots[g.player].level;
  const label=live?'Кластер '+share(g.bots[g.player].clusterBoost):used?'Итог спора':'Вызвать ИИ';
  if(button.lastChild.textContent!==label)button.lastChild.textContent=label;
  button.classList.toggle('hasLease',live);
 }
 function chooseRival(g,id){
  const choices=g.bots.filter(b=>b.active&&b.id!==g.player);
  return choices.find(b=>b.id===id)||choices.find(b=>C.offer(g,b.id).allowed)||choices[0];
 }
 function open(g,id,ui){
  if(g.scenario||g.phase!=='race'||g.end)return;
  const {dialog,modal,lock,sync}=ui,me=g.bots[g.player];
  function invite(target){
   const b=chooseRival(g,target);
   if(!b)return;
   const q=C.offer(g,b.id);
   const comparison=(bot,mine)=>{
    const predict=won=>speed({...bot,clusterBoost:won?C.winBoost:C.lossBoost});
    return '<span>'+bot.name+(mine?' · ты':'')+'</span><span>'+speed(bot)+'</span><strong>'+predict(mine)+'</strong><b>'+predict(!mine)+'</b>';
   };
   function eta(bot,amount){
    if(!R.has(bot,'S'))return '—';
    if(bot.sim>=1)return 'Готово';
    const seconds=PriorityView.simSeconds({...bot,clusterBoost:amount},{goal:1},C.duration);
    return seconds===null?'Пауза':PriorityView.time(seconds/g.factor);
   }
   function simLine(bot,mine){
    return '<span>'+bot.name+'</span><span>'+eta(bot,0)+'</span><strong>'+eta(bot,mine?C.winBoost:C.lossBoost)+'</strong><b>'+eta(bot,mine?C.lossBoost:C.winBoost)+'</b>';
   }
   const timing=q.allowed&&[me,b].some(m=>R.has(m,'S')&&m.sim<1);
   const lineup=g.bots.filter(x=>x.id!==me.id&&x.active).map(x=>{
    const power=C.offer(g,x.id).difficulty;
    return '<button type="button" data-versus="'+x.id+'" aria-pressed="'+(x===b)+'" style="--bot:'+R.colors[x.id]+'">'+
     '<strong>'+x.name+'</strong><small>'+level[power]+'</small></button>';
   }).join('');
   dialog('Спор за кластер',`<section class="hexInvite" style="${title(me,b)}">
    <p>Один вызов на ступень. Лидер среди соперников играет сильнее. Кластер достанется победителю на три игровых дня.</p>
    <div class="hexOpponents" role="group" aria-label="Соперник">${lineup}</div>
    <div class="hexLesson">
     <div class="hexExample" aria-hidden="true"><i>${icon}</i><i>3</i><i>1</i></div>
     <p>Ты ходишь первым. Выбирай светлые соты рядом со своими. Цифра прибавится к счёту. Собери больше половины общей суммы.</p>
    </div>
    <div class="hexForecast">
     <span>Темп обучения</span><span>Сейчас</span><span>Победа</span><span>Поражение</span>
     ${comparison(me,true)}${comparison(b,false)}
    </div>
    ${timing?`<div class="hexForecast hexSimulation">
     <span>До 100%</span><span>Сейчас</span><span>Победа</span><span>Поражение</span>
     ${simLine(me,true)}${simLine(b,false)}
    </div><small>Симуляции при ×${g.factor} · Прогноз учитывает срок аренды</small>`:''}
    <p class="hexReward">Победитель получает +25% к обучению и симуляциям, проигравший теряет 10%. При ×${g.factor} — ${PactView.time(C.duration,g.factor)}.</p>
    ${!q.allowed?'<p class="hexReason">'+q.reason+'</p>':''}
    <div class="hexActions"><button type="button" class="minor" id="hexPractice">Тренировка</button>
     <button type="button" class="action" id="hexStart" ${q.allowed?'':'disabled'}>Бросить вызов</button></div>
    <small>Без таймера · Мир на паузе · В тренировке нет потерь</small>
   </section>`);
   modal.scrollTop=0;
   for(const btn of modal.querySelectorAll('[data-versus]'))btn.onclick=()=>{
    invite(+btn.dataset.versus);
    modal.querySelector('[aria-pressed=true][data-versus]')?.focus({preventScroll:true});
   };
   get('hexPractice').onclick=()=>practice(b.id,q.difficulty);
   get('hexStart').onclick=()=>{
    if(!C.start(g,b.id))return;
    sync();arena(g.cluster,false);
   };
  }
  function practice(id,difficulty){
   const board=H.create((Math.random()*4294967296)>>>0,difficulty);
   arena({board,id,winner:null},true);
  }
  function review(index){
   const list=C.positions(g.cluster);
   if(!list[index])return;
   const move=list[index];
   arena({id:g.cluster.id,board:move.board,winner:null},true,{index,length:list.length,played:move.index});
  }
  function arena(match,free,replay=null){
   let reviewing=!!replay;
   const returnToChoice=()=>{
    lock(false);
    if(replay)review(replay.index);
    else invite(match.id);
   };
   const b=g.bots[match.id],board=match.board;
   const goal=(board.total+1)/2;
   let latest=match.history?.at(-1)??-1,human=-1,confirming=false,byKeyboard=false;
   const finished=()=>match.winner!=null;
   const caption=reviewing?'Разбор партии':free?'Тренировка · Кластер':'Спор за кластер';
   lock(!finished());
   dialog(caption,`<section class="hexArena" style="${title(me,b)}">
    <div class="hexSide">
     <div class="hexScore">
      <div><span>${me.name} · ты</span><b id="hexMine"></b></div>
      <div><small>Цель</small><strong>${goal}</strong></div>
      <div><span>${b.name}</span><b id="hexTheir"></b></div>
     </div>
     <div class="hexTrack" aria-hidden="true"><i></i><i></i></div>
     <div id="hexStatus" aria-live="polite"></div>
    </div>
    <div id="hexGrid" role="group" aria-label="Вычислительный кластер">
     <svg aria-hidden="true" class="hexWires" viewBox="0 0 490 434"></svg>
     ${positions.map(([x,y],i)=>`<button type="button" data-hex="${i}" style="left:${100*x/490}%;top:${100*y/434}%">
       <span>${board.weights[i]||icon}</span></button>`).join('')}
    </div>
    <div class="hexFoot"><div id="hexHint"></div><div class="hexActions" id="hexTools"></div></div>
   </section>`,!finished());
   modal.scrollTop=0;
   const field=get('hexGrid'),buttons=Array.from(field.querySelectorAll('button'));
   const status=get('hexStatus'),hint=get('hexHint'),tools=get('hexTools');
   const show=(key,text)=>{if(get(key).textContent!==String(text))get(key).textContent=text};
   const end=()=>{
    lock(false);modal.close();
   };
   function paint(){
    const over=finished(),turn=over?0:board.turn;
    const legal=turn===1&&!confirming?H.moves(board):[];
    const [_,a,c]=board.score;
    const won=match.winner===me.id;
    show('hexMine',a);show('hexTheir',c);
    const bar=modal.querySelector('.hexTrack');
    bar.firstChild.style.width=a/board.total*100+'%';bar.lastChild.style.width=c/board.total*100+'%';
    status.dataset.side=over?(won?'1':'2'):turn;
    const last=latest>=0&&board.cells[latest]===2?b.name+' +'+board.weights[latest]:'';
    status.textContent=over?(won?'Кластер твой':'Кластер у '+b.name):confirming?'Уступить кластер?':
     turn===2?b.name+' выбирает соту…':!H.moves(board,2).length?'У соперника нет ходов. Ходи снова':last?'Твой ход · '+last:'Твой ход · выбери светлую соту';
    field.dataset.turn=String(turn);
    field.querySelector('.hexWires').innerHTML=links.map(({i,j,path})=>{
     const side=board.cells[i]&&board.cells[i]===board.cells[j]?board.cells[i]:0;
     return '<path d="'+path+'" data-side="'+side+'"/>';
    }).join('');
    for(const [i,button] of buttons.entries()){
     const side=board.cells[i],n=board.weights[i];
     const owner=side===1?'твоя':side===2?b.name:'свободна';
     button.dataset.side=String(side);
     button.setAttribute('aria-label',(n?'Сота '+i+' · '+n:'База')+' · '+owner);
     button.disabled=!legal.includes(i);
     button.classList.toggle('hexFresh',i===latest);
     button.classList.toggle('hexFrom',side===1&&i===human);
    }
    if(reviewing){
     const {index,length,played}=replay;
     status.textContent='Твой ход '+(index+1)+' из '+length;
     const last=buttons[played];
     last.classList.add('hexPlayed');
     last.setAttribute('aria-label',last.getAttribute('aria-label')+' · твой прошлый выбор');
     hint.textContent='Звёздочка отмечает твой прошлый ход. Выбери светлую соту и доиграй без риска для партии.';
     tools.innerHTML='<button class="minor" id="hexPrev">← Назад</button><button class="minor" id="hexNext">Вперёд →</button><button class="action" id="hexResult">К итогу</button>';
     get('hexPrev').disabled=index===0;get('hexNext').disabled=index===length-1;
     get('hexPrev').onclick=()=>review(index-1);get('hexNext').onclick=()=>review(index+1);
     get('hexResult').onclick=()=>arena(g.cluster,false);
     return;
    }
    if(over){
     lock(false);
     modal.querySelector('.dismiss').hidden=false;
     if(free)hint.textContent='Тренировка завершена. Показатели моделей не изменились.';
     else{
      const boosts=showBoost(me,won?C.winBoost:C.lossBoost)+' · '+showBoost(b,won?C.lossBoost:C.winBoost);
      hint.textContent=C.remaining(g)?boosts+' · осталось '+time(g)+' при ×'+g.factor:'Срок аренды кластера истёк.'+(me.level<6?' Новый вызов после перехода.':'');
     }
     const count=free?0:C.positions(match).length;
     tools.innerHTML=(count?'<button class="minor" id="hexReview">Разбор</button>':'')+
      '<button class="minor" id="hexAgain">'+(replay?'К итогу':free?'Ещё раз':'Тренировка')+'</button><button class="action" id="hexDone">'+(replay?'К разбору':free?'К выбору ИИ':'К гонке')+'</button>';
     if(count)get('hexReview').onclick=()=>review(count-1);
     get('hexAgain').onclick=()=>replay?arena(g.cluster,false):practice(match.id,board.difficulty);
     get('hexDone').onclick=free?returnToChoice:end;
     if(byKeyboard)get('hexDone').focus({preventScroll:true});
     return;
    }
    if(confirming){
     hint.textContent='Соперник получит +25% к темпу, ты потеряешь 10% на три игровых дня.';
     tools.innerHTML='<button class="minor" id="hexCancel">Вернуться</button><button class="minor" id="hexGive">Уступить</button>';
     get('hexCancel').onclick=()=>{confirming=false;paint()};
     get('hexGive').onclick=()=>{if(C.yieldMatch(g))advance(-1)};
     get('hexCancel').focus({preventScroll:true});
     return;
    }
    hint.textContent=free?'Тренировка · Цифра в соте добавится к твоему счёту. Соперник не пройдёт через твои соты.':
     turn===2&&H.moves(board,1).length===0?'У тебя нет свободных соседей. Соперник ходит снова.':
     'Занимай соседние соты. Попробуй перекрыть сопернику путь к крупным узлам.';
    tools.innerHTML='<button type="button" id="hexLeave" class="minor">'+(replay?'К разбору':free?'К выбору ИИ':'Уступить…')+'</button>';
    get('hexLeave').disabled=turn!==1&&!free;
    get('hexLeave').onclick=()=>{
     if(free)returnToChoice();
     else{confirming=true;paint()}
    };
    if(turn===1&&byKeyboard&&legal.length)buttons[legal[0]].focus({preventScroll:true});
   }
   function advance(index){
    latest=index;
    if(free&&board.winner)match.winner=board.winner===1?me.id:b.id;
    if(!free){
     if(finished())R.recordCluster(g);
     sync();
    }
    GameSound.cue(finished()?(match.winner===me.id?'success':'fail'):'choose');
    paint();schedule();
   }
   function schedule(){
    if(finished()||board.turn!==2)return;
    setTimeout(()=>{
     if(!field.isConnected||!modal.open||board.turn!==2||finished())return;
     const i=free?H.choose(board):C.reply(g);
     if(i<0||free&&!H.take(board,i))return;
     advance(i);
    },matchMedia('(prefers-reduced-motion: reduce)').matches?320:610);
   }
   for(const [i,button] of buttons.entries()){
    button.onclick=e=>{
     if(!field.isConnected||finished()||confirming||board.turn!==1)return;
     byKeyboard=e.detail===0;
     if(free?H.take(board,i):C.play(g,i)){
      if(reviewing){
       reviewing=false;
       buttons[replay.played].classList.remove('hexPlayed');
       get('modalName').textContent='Тренировка · Другой ход';
      }
      human=i;advance(i);
     }
    };
    button.onkeydown=e=>{
     const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
     const dir=directions[e.key];if(!dir)return;
     e.preventDefault();e.stopPropagation();
     const [x,y]=positions[i];
     const dist=k=>{
      const dx=positions[k][0]-x,dy=positions[k][1]-y;
      const straight=dx*dir[0]+dy*dir[1],side=Math.abs(dy*dir[0]-dx*dir[1]);
      return straight>0?straight+side*1.35:Infinity;
     };
     const next=H.moves(board).filter(k=>dist(k)<Infinity).sort((a,b)=>dist(a)-dist(b))[0];
     if(next!=null)buttons[next].focus({preventScroll:true});
    };
   }
   paint();schedule();
   if(!finished()&&board.turn===1)(reviewing?buttons[replay.played]:buttons.find(el=>!el.disabled))?.focus({preventScroll:true});
  }
  if(C.pending(g)||C.remaining(g)||g.cluster?.level===me.level)arena(g.cluster,false);
  else invite(id);
 }
 window.ClusterView=Object.freeze({open,launch,paintLaunch,time,share});
})();

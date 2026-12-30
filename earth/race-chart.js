'use strict';
(()=>{
 const R=window.Race;
 const f=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
 const val=n=>f.format(n);
 const metrics=['Циклы','Тревога','Мощность сети'];
 const suffix=['','%',' ед.'];
 const get=(row,id,k)=>row.values[id][k];
 const plural=new Intl.PluralRules('ru');
 const cycleWord=n=>({one:'цикл',few:'цикла',many:'циклов',other:'цикла'})[plural.select(n)];
 const display=(n,k)=>val(n)+suffix[k];
 const label=(n,k)=>(n>0?'+':'')+(k===1?val(n)+' п. п.':display(n,k));
 // Переходы по важным изменениям, рассчитанным только из точек выбранного отрезка.
 function focusDay(rows,id,k){
  let index=0,score=-Infinity;
  for(let i=0;i<rows.length;i++){
   const now=get(rows[i],id,k);
   const v=k===1?now:!i?-Infinity:k===2?get(rows[i-1],id,k)-now:now-get(rows[i-1],id,k);
   if(v>score){index=i;score=v}
  }
  if(k===2&&score<=0){
   index=rows.reduce((best,row,i)=>get(row,id,k)>get(rows[best],id,k)?i:best,0);
   return [index,'Максимум сети'];
  }
  return [index,['Самый быстрый день','Пик тревоги','Потеря мощности'][k]];
 }
 function report(g){
  const rows=R.trend(g);
  return ['Ход гонки · циклы / тревога / мощность сети',R.labs.join(' | '),
   ...rows.map(row=>'День '+row.day+' · '+row.values.map(a=>a.map((n,k)=>display(n,k)).join(' / ')).join(' | ')+(row.note?' · '+row.note:'')),''];
 }
 const icon='<svg viewBox="0 0 24 18" width="21" height="16" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M2 15 9 8l5 3 8-9M16 2h6v6"/></svg>';
 const button=id=>`<button class="trendOpen minor" id="${id}">${icon}Ход гонки</button>`;
 function open(g,ui){
  const all=R.trend(g),me=g.player,locked=!!g.end;
  if(!all.length)return;
  ui.dialog('Ход гонки',`<section class="trendView" style="--mine:${R.colors[me]}">
   <nav class="trendNav" aria-label="Что сравнить">${metrics.map((m,i)=>`<button data-graph="${i}" aria-pressed="${!i}">${m}</button>`).join('')}</nav>
   <div class="trendHeader"><b id="trendDay"></b><span id="trendDelta"></span></div>
   <div class="trendFrame"><div id="trendPlot"></div><input id="trendRange" type="range" min="0" step="1" aria-label="День гонки"></div>
   <div class="trendSeries">${R.labs.map((m,id)=>`<button data-series="${id}" style="--line:${R.colors[id]}" aria-pressed="false" title="Выделить ${m}"><span><i></i>${m}${id===me?' · ты':''}</span><b></b></button>`).join('')}</div>
   <div class="trendTools"><button id="trendMoment"></button><button id="trendLatest">К концу →</button><button id="trendSpan" ${all.length<=10?'hidden':''}>Последние 10 дней</button></div>
   <div class="trendDetail"><strong id="trendFinding"></strong><small id="trendNote"></small></div>
   <button id="trendDone" class="minor">${locked?'К итогам партии':'Вернуться к игре'}</button>
  </section>`,locked);
  const el=id=>document.getElementById(id);
  const root=el('trendPlot'),seek=el('trendRange'),cards=Array.from(ui.modal.querySelectorAll('[data-series]'));
  const tabs=Array.from(ui.modal.querySelectorAll('[data-graph]'));
  let rows=all,k=0,idx=all.length-1,compare=-1,zoom=false,peak=0;
  let xpos,ypos;
  function refresh(){
   const row=rows[idx],v=get(row,me,k),prev=rows[idx-1];
   const diff=prev?v-get(prev,me,k):0;
   seek.value=String(idx);seek.setAttribute('aria-valuetext','День '+row.day);
   el('trendDay').textContent='День '+row.day;
   el('trendDelta').textContent=prev?'За день '+label(diff,k):'Первый замер';
   el('trendLatest').disabled=idx===rows.length-1;
   el('trendMoment').disabled=idx===peak;
   const cursor=el('graphCursor');
   if(cursor)cursor.setAttribute('transform',`translate(${xpos(idx)} 0)`);
   const rivals=R.labs.map((_,i)=>i).filter(i=>i!==me).sort((a,b)=>get(row,b,k)-get(row,a,k));
   const other=(compare>=0&&compare!==me)?compare:rivals[0];
   for(let id=0;id<4;id++){
    const n=get(row,id,k);
    const active=compare<0||id===compare||id===me;
    cards[id].setAttribute('aria-pressed',String(compare===id));
    cards[id].classList.toggle('low',!active);
    cards[id].querySelector('b').textContent=display(n,k);
    el('curve'+id).style.opacity=active?(id===me?'1':'.84'):'.12';
    const dot=el('graphDot'+id);
    if(dot){dot.setAttribute('cy',ypos(n));dot.style.opacity=active?'1':'.12'}
   }
   const name=R.labs[other],margin=Math.round((v-get(row,other,k))*100)/100;
   const lead=margin===0?'Вы с '+name+' завершили одинаковую долю циклов.':(margin>0?'Ты опережаешь '+name:name+' опережает тебя')+' на '+val(Math.abs(margin))+' '+cycleWord(margin)+'.';
   const span=Math.min(idx,5);
   let finding,extra='';
   if(k===0){
    finding=lead;
    if(span){
     const old=rows[idx-span];
     const net=Math.round((margin-get(old,me,k)+get(old,other,k))*100)/100;
     extra=net===0?'Разрыв за '+span+' дн. не изменился.':'За '+span+' дн. '+(net>0?'ты прошёл':name+' прошёл')+' на '+val(Math.abs(net))+' '+cycleWord(net)+' больше.';
    }
   }else if(k===1){
    finding=v>=100?'При 100% ядру грозит отключение.':v>=90?'Жёсткие ограничения. Интернет отключён.':v>=70?'Санкции. Интернет отключён.':v>=40?'Проверки занимают часть мощности.':'До проверок ещё '+(40-v)+' п. п.';
    extra='У '+name+' тревога '+get(row,other,k)+'%. Проверки с 40%, санкции с 70%.';
   }else{
    finding=v===0?'Сеть не даёт мощности.':margin===0?'У тебя и '+name+' равная мощность сети.':(margin>0?'У тебя на ':'У '+name+' на ')+val(Math.abs(margin))+' ед. больше, чем у '+(margin>0?name:'тебя')+'.';
    extra='Учтены отключения, резервные каналы и спутники.';
   }
   if(all.length===1)extra='Столбцы показывают первый замер. Линии появятся со следующего игрового дня.';
   const event=g.press?.archive?.find(a=>1+Math.floor(a.at/120)===row.day&&a.id===me);
   const note=event?window.Bulletins.names[event.kind]+(event.result?' · '+event.result:''):row.note;
   el('trendFinding').textContent=finding;
   el('trendNote').textContent=all.length===1?extra:note||extra;
  }
  function draw(){
   const width=Math.max(235,root.clientWidth||480),height=Math.max(115,root.clientHeight||180);
   const left=34,right=width-11,top=11,bottom=height-22;
   const values=rows.flatMap(row=>row.values.map(a=>a[k]));
   const stepSize=k===1?25:Math.max(1,Math.ceil((Math.max(...values)-(zoom&&k===0?Math.floor(Math.min(...values)):0))/4));
   const step=rows.length===1&&k===0&&Math.max(...values)<=1?.25:stepSize>10&&k!==1?Math.ceil(stepSize/5)*5:stepSize;
   const base=zoom&&k===0?Math.floor(Math.min(...values)):0;
   const max=base+Math.max(4,Math.ceil((Math.max(...values)-base)/step))*step;
   xpos=i=>rows.length===1?left+(right-left)/2:left+(right-left)*i/(rows.length-1);
   ypos=n=>bottom-(n-base)/(max-base)*(bottom-top);
   const lines=[];
   for(let n=base;n<=max;n+=step){
    const y=ypos(n);lines.push(`<path stroke="#bce0ff22" d="M${left} ${y}H${right}"/><text x="${left-7}" y="${y+4}" text-anchor="end">${val(n)}</text>`);
   }
   if(k===1)for(const n of [40,70]){
    const y=ypos(n);lines.push(`<path stroke="#ffb56eaa" stroke-dasharray="4 5" d="M${left} ${y}H${right}"/>`);
   }
   if(rows.length===1){
    const column=(right-left)/4;
    for(let id=0;id<4;id++){
     const x=left+column*(id+.5),n=get(rows[0],id,k),y=ypos(n),color=R.colors[id];
     lines.push(`<g id="curve${id}"><rect x="${x-column*.22}" y="${Math.min(y,bottom-2)}" width="${column*.44}" height="${Math.max(2,bottom-y)}" rx="2" fill="${color}" fill-opacity=".72"/>
      <text x="${x}" y="${height-4}" text-anchor="middle" style="fill:${color}">${width<450?['OA','AL','DC','DT'][id]:R.labs[id]}</text></g>`);
    }
    root.innerHTML=`<svg width="100%" height="100%" viewBox="0 0 ${width} ${height}" aria-hidden="true">${lines.join('')}</svg>`;
    seek.disabled=true;el('trendLatest').parentElement.hidden=true;
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===k)));
    refresh();return;
   }
   const count=Math.min(rows.length,width<400?4:6);
   for(let i=0;i<count;i++){
    const pos=count>1?Math.round(i*(rows.length-1)/(count-1)):0;
    lines.push(`<text x="${xpos(pos)}" y="${height-4}" text-anchor="${i===count-1&&count>1?'end':'middle'}">Д${rows[pos].day}</text>`);
   }
   const order=[0,1,2,3].filter(id=>id!==me).concat(me);
   for(const id of order){
    const points=rows.map((r,i)=>xpos(i)+','+ypos(get(r,id,k))).join(' ');
    const c=R.colors[id];
    if(id===me&&rows.length>1)lines.push(`<defs><linearGradient id="graphFade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".18"/><stop offset="1" stop-color="${c}" stop-opacity=".015"/></linearGradient></defs>
     <polygon points="${left},${bottom} ${points} ${right},${bottom}" fill="url(#graphFade)"/>`);
    lines.push(`<polyline id="curve${id}" points="${points}" fill="none" stroke="${c}" stroke-width="${id===me?2.7:1.55}" stroke-linejoin="round" stroke-linecap="round"/>`);
   }
   root.innerHTML=`<svg width="100%" height="100%" viewBox="0 0 ${width} ${height}" aria-hidden="true">${lines.join('')}<g id="graphCursor"><path d="M0 ${top-4}V${bottom+2}" stroke="#c5e0f0aa" stroke-dasharray="2 3"/>${order.map(id=>`<circle id="graphDot${id}" r="${id===me?5:3.7}" stroke-width="1.6" stroke="#061328" fill="${R.colors[id]}"/>`).join('')}</g></svg>`;
   seek.max=String(Math.max(1,rows.length-1));seek.disabled=rows.length===1;
   const target=focusDay(rows,me,k);
   peak=target[0];el('trendMoment').textContent=target[1]+' · Д'+rows[peak].day;
   tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===k)));
   refresh();
  }
  seek.oninput=()=>{idx=Number(seek.value);refresh()};
  for(const [id,b] of cards.entries())b.onclick=()=>{compare=compare===id?-1:id;refresh()};
  tabs.forEach((b,i)=>b.onclick=()=>{k=i;draw()});
  el('trendLatest').onclick=()=>{idx=rows.length-1;refresh()};
  el('trendMoment').onclick=()=>{idx=peak;refresh()};
  el('trendSpan').onclick=()=>{
   zoom=!zoom;
   const tail=rows.length-1-idx;
   rows=zoom?all.slice(-10):all;
   idx=Math.max(0,rows.length-1-tail);el('trendSpan').textContent=zoom?'Вся гонка':'Последние 10 дней';draw();
  };
  const observer=new ResizeObserver(()=>{if(root.isConnected)draw()});
  observer.observe(root);
  function cleanup(){observer.disconnect();ui.modal.removeEventListener('close',cleanup)}
  ui.modal.addEventListener('close',cleanup);
  el('trendDone').onclick=()=>{cleanup();if(locked)ui.back();else ui.modal.close()};
  ui.modal.scrollTop=0;draw();
 }
 window.RaceChart=Object.freeze({button,open,report});
})();

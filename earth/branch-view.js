(()=>{
 'use strict';
 const G=window.GameGrid,P=window.BranchPlan,R=window.Race;
 const get=id=>document.getElementById(id);
 const city=id=>G.at(id).city;
 const price=fee=>fee?fee+' очк.':'бесплатно';
 // Располагаем детей под родителем. После смены источника порядок links меняется не всегда.
 function ordered(m,root){
  const cut=G.vulnerable(m,root),rows=[];
  function append(id,parent,depth){
   const position=rows.length;
   rows.push({id,parent,depth});
   cut.filter(e=>e.via===id).forEach(e=>append(e.id,position,depth+1));
  }
  append(root,null,0);
  return rows;
 }
 function open(g,root,dialog,back,done){
  const choices=P.list(g,root);
  if(!choices.length)return back();
  const m=g.bots[g.player],rows=ordered(m,root);
  const oldPower=R.connectedPower(m),oldCover=G.protectedLinks(m);
  let selected=choices[0];
  dialog('Защита ветки',`<section class="bypass">
   <div class="bpRisk" aria-live="polite">
    <div>Потери при захвате центра <b>«${city(root)}»</b></div>
    <div class="bpNumbers"><b id="bpChange"></b><span id="bpSaved"></span></div>
    <div class="bpMeter" aria-hidden="true"><i id="bpLoss"></i></div>
   </div>
   <div id="bpHelp">Выбери узел для обходной линии.</div>
   <div id="bpTree" role="group" aria-labelledby="bpHelp">${rows.map(({id,parent,depth},i)=>{
    const x=14+Math.min(5,depth)*12;
    const px=14+Math.min(5,depth-1)*12;
    const y=parent===null?0:(i-parent)*40;
    const edge=i?`<svg aria-hidden="true" style="top:${20-y}px;width:${x+4}px;height:${y+2}px" viewBox="0 0 ${x+4} ${y+2}"><path d="M${px} 0 V${y-8} Q${px} ${y} ${x} ${y}"/></svg>`:'';
    const body=`${edge}<i aria-hidden="true" style="left:${x}px"></i><b>${city(id)}</b><span>${G.at(id).units} ед.</span><small></small>`;
    return i?`<button type="button" class="bpEdge" data-bypass="${id}" style="padding-left:${x+14}px">${body}</button>`:
     `<div class="bpRoot" style="padding-left:${x+14}px">${body}</div>`;
   }).join('')}</div>
   <div class="bpMethods" role="group" aria-label="Как сохранить связь">
    <button id="bpLand" type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 8v7a3 3 0 0 0 3 3h7a4 4 0 0 0 4-4v-3"/><circle cx="5" cy="5" r="3"/><circle cx="19" cy="8" r="3"/></svg>По земле</button>
    <button id="bpOrbit" type="button"><svg aria-hidden="true"><use href="#orbits"/></svg>Спутник</button>
   </div>
   <div id="bpSource"><label for="bpOrigin">Новый источник</label><select id="bpOrigin"></select></div>
   <div class="bpRoute" id="bpRoute"></div>
   <div class="bpFacts" aria-live="polite"><div>Сеть сейчас<b id="bpPower"></b></div><div>Очки развития<b id="bpPoints"></b></div></div>
   <small id="bpNote"></small>
   <div class="bpActions"><button id="bpReturn" class="minor">Назад</button><button id="bpApply" class="action"></button></div>
  </section>`);
  const tree=get('bpTree'),origin=get('bpOrigin');
  const buttons=[...tree.querySelectorAll('button')];
  const methods=[get('bpLand'),get('bpOrbit')];
  const group=(id,kind)=>choices.filter(a=>a.id===id&&a.kind===kind);
  function paint(){
   const a=selected;
   const land=a.kind==='land',previous=m.links.find(e=>e.id===a.id).via;
   get('bpChange').innerHTML=`<s>${a.before}</s> → ${a.after} ед.`;
   get('bpSaved').textContent='Сохраним '+(a.before-a.after)+' ед.';
   get('bpLoss').style.width=(100*a.after/a.before)+'%';
   tree.querySelector('.bpRoot small').textContent='Захват';
   for(const b of buttons){
    const id=+b.dataset.bypass,saved=a.saved.includes(id);
    b.disabled=!choices.some(o=>o.id===id);
    b.setAttribute('aria-pressed',String(id===a.id));
    b.classList.toggle('bpSafe',saved);
    b.querySelector('small').textContent=saved?'Связь':'Обрыв';
   }
   for(const [i,kind] of ['land','orbit'].entries()){
    methods[i].disabled=!group(a.id,kind).length;
    methods[i].setAttribute('aria-pressed',String(kind===a.kind));
   }
   const routes=group(a.id,'land');
   get('bpSource').hidden=!land||routes.length<2;
   if(land){
    origin.innerHTML=routes.map(o=>`<option value="${o.via}" ${o.via===a.via?'selected':''}>${city(o.via)} · ${o.fee} очк.</option>`).join('');
   }
   get('bpRoute').textContent=land?city(a.via)+' → '+city(a.id)+' · '+a.km+' км':'Спутниковый резерв → '+city(a.id);
   get('bpPower').textContent=oldPower+' → '+a.online+' ед.';
   get('bpPoints').textContent=a.blocked?'Нужно ещё '+(a.fee-m.points):m.points+' → '+(m.points-a.fee);
   get('bpPoints').classList.toggle('bpShort',a.blocked);
   const uncovered=land&&oldCover.has(a.id)&&!oldCover.has(a.via);
   const note=get('bpNote');
   note.classList.toggle('bpWarn',uncovered);
   note.textContent=uncovered?'Новая линия выйдет из зоны спутникового резерва.':
    R.offline(m)?'Наземное питание отключено. Мощности вернутся после запуска.':
    land&&oldCover.has(a.via)?'Источник «'+city(a.via)+'» уже защищён спутником. Резерв охватит и эту ветку.':
    land?'Старый источник — «'+city(previous)+'». '+(m.worry>=70?'Обход по земле не снимает санкции.':'Остальные линии не изменятся.'):
    'Линия останется на месте. Спутник сохранит связь при обрыве или блокировке интернета.';
   const commit=get('bpApply');
   commit.disabled=a.blocked;
   commit.textContent=(land?'Проложить':'Подключить')+' · '+price(a.fee);
  }
  function choose(id,kind){
   const offer=group(id,kind)[0]||choices.find(a=>a.id===id);
   if(offer){selected=offer;paint()}
  }
  for(const b of buttons)b.onclick=()=>choose(+b.dataset.bypass,selected.kind);
  methods[0].onclick=()=>choose(selected.id,'land');
  methods[1].onclick=()=>choose(selected.id,'orbit');
  origin.onchange=()=>{
   const quote=group(selected.id,'land').find(a=>a.via===+origin.value);
   if(quote){selected=quote;paint()}
  };
  get('bpReturn').onclick=back;
  get('bpApply').onclick=()=>{
   if(!P.apply(g,selected)){
    dialog('Условия изменились','<p>Проверь сеть заново. Очки не списаны.</p><button class="minor" id="bpReload">К центру</button>');
    get('bpReload').onclick=back;
    return;
   }
   done(selected);
  };
  paint();
  const picked=tree.querySelector('[aria-pressed="true"]');
  if(picked&&picked.offsetTop>tree.clientHeight-40)tree.scrollTop=Math.max(0,picked.offsetTop-40);
  get('options').scrollTop=0;
 }
 window.BranchView=Object.freeze({open});
})();

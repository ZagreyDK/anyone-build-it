'use strict';
(() => {
 const byId=id=>document.getElementById(id);
 const scene=byId('scene'),map=byId('map');
 const activities=byId('activities'),upgrades=byId('upgrades');
 const panels=[
  {side:'left',panel:activities,handle:byId('openActivities'),name:'Активности'},
  {side:'right',panel:upgrades,handle:byId('openUpgrades'),name:'Прокачка'}
 ];
 const order=[];
 // Единица ширины — треть окна. При нехватке места уступает соседняя панель.
 let drag=null;
 function setWidth(item,width){
  if(item.width===width)return;
  item.width=width;
  scene.style.setProperty('--'+item.side+'-size',width/3*100+'%');
  const amount=Math.round(width/3*100);
  item.grip.setAttribute('aria-valuenow',amount);
  item.grip.setAttribute('aria-valuetext',width===1?'Треть экрана':width===2?'Две трети экрана':amount+'%');
 }
 function resizePanel(item,width){
  width=Math.min(2,Math.max(1,width));
  if(width>1.97)width=2;
  if(width<1.03)width=1;
  const other=item===panels[0]?panels[1]:panels[0];
  if(!other.panel.inert&&other.width+width>3)setWidth(other,3-width);
  setWidth(item,width);
 }
 // До трети экрана меняем ширину, дальше двигаем всю шторку за край.
 // Внутренние элементы не сжимаются, а карта сразу занимает свободное место.
 function moveGrip(e){
  if(!drag||drag.id!==e.pointerId)return;
  const {item,unit,x,width,sign,pullVar}=drag;
  const pixels=width*unit+sign*(e.clientX-x);
  const pull=Math.min(unit,Math.max(0,unit-pixels));
  resizePanel(item,pixels/unit);
  scene.style.setProperty(pullVar,pull+'px');
  drag.closing=pull>=Math.min(210,unit*.45);
  item.grip.classList.toggle('closing',drag.closing);
 }
 function finishDrag(e){
  if(!drag||(e&&e.pointerId!==drag.id))return;
  const released=e?.type==='pointerup';
  if(released)moveGrip(e);
  const {item,id,closing,pullVar,before}=drag;
  drag=null;
  if(!released)panels.forEach((p,i)=>setWidth(p,before[i]));
  item.grip.classList.remove('held','closing');
  if(item.grip.hasPointerCapture(id))item.grip.releasePointerCapture(id);
  scene.style.removeProperty(pullVar);
  scene.classList.remove('resizing');
  if(released&&closing)change(item,false);
 }
 function enableResize(item){
  const grip=item.grip=item.panel.querySelector('.grip');
  const sign=item.side==='left'?1:-1;
  setWidth(item,1);
  grip.title='Потяни к краю экрана и отпусти, чтобы закрыть. Стрелки меняют ширину. Двойной щелчок переключает ⅓ и ⅔.';
  grip.onpointerdown=e=>{
   if(e.button!==0||drag||item.panel.inert||trial)return;
   e.preventDefault();
   grip.setPointerCapture(e.pointerId);
   drag={item,id:e.pointerId,x:e.clientX,width:item.width,sign,unit:scene.clientWidth/3,
    pullVar:'--'+item.side+'-pull',before:panels.map(p=>p.width),closing:false};
   scene.classList.add('resizing');
   grip.classList.add('held');
  };
  grip.onpointermove=moveGrip;
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=finishDrag;
  grip.ondblclick=()=>{if(!item.panel.inert)resizePanel(item,item.width<1.5?2:1)};
  grip.onkeydown=e=>{
   const steps={ArrowLeft:item.width-.1*sign,ArrowRight:item.width+.1*sign,Home:1,End:2};
   if(!Object.hasOwn(steps,e.key))return;
   e.preventDefault();
   resizePanel(item,steps[e.key]);
  };
 }
 window.addEventListener('blur',()=>finishDrag());
 window.addEventListener('resize',()=>finishDrag());
 new ResizeObserver(([entry])=>{
  map.inert=entry.contentRect.width<1;
 }).observe(map);
 function change(item,open){
  if(trial)return;
  byId('toast').hidden=true;
  const {panel,handle,side}=item;
  if(!open&&side==='right')hideStudy();
  if(open===!panel.inert)return;
  if(open)RouteView.close();
  finishDrag();
  if(open){resizePanel(item,scene.clientWidth<760?2:1);order.push(item)}
  else order.splice(order.indexOf(item),1);
  panel.inert=!open;
  handle.setAttribute('aria-expanded',String(open));
  handle.setAttribute('aria-label',(open?'Свернуть ':'Открыть ')+(side==='left'?'активности':'прокачку'));
  handle.querySelector('span').textContent=open?'Свернуть':item.name;
  document.body.classList.toggle('show-'+side,open);
  handle.focus({preventScroll:true});
  if(open)panel.querySelector('.content').scrollTop=0;
 }
 for(const item of panels){
  enableResize(item);
  item.handle.addEventListener('click',()=>change(item,item.panel.inert));
 }
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(byId('options').open||trial||!byId('explain').hidden)){
   e.stopImmediatePropagation();
   if(trial){e.preventDefault();return}
   if(!byId('explain').hidden){e.preventDefault();hideDetails()}
   return;
  }
  if(e.key==='Escape'&&RouteView.active()){e.preventDefault();e.stopImmediatePropagation();RouteView.close();return}
  if(e.key==='Escape'&&wiring){e.preventDefault();e.stopImmediatePropagation();setWiring(false);return}
  if(e.key==='Escape'&&order.length){
   e.preventDefault();
   if(!e.repeat)change(order[order.length-1],false);
  }
 },true);


 const networkCount=m=>m.members.reduce((sum,id)=>sum+(window.StartSites?.relayCount?.(game.bots[id])||0),0);

 const Net=window.GameGrid,netButton=byId('connectMode'),bar=byId('linkBar');
 let wiring=false,source=null,preview=null,previewInput=null,branchResult=null;
 const cityNames=edges=>edges.map(e=>Net.at(e.id).city).join(', ');
 const portText=()=>model.links.length+' / '+Net.capacity(model);
 const Orders=window.FirstOrder;
 const currentOrder=()=>game?.firstOrder?Orders.read(game):null;
 function orderSignal(){
  const item=currentOrder();
  if(item)return !item.done||(!game.firstOrder.seen&&model.level===0);
  return wiring&&game.watchId==null&&Orders.canChoose(game);
 }
 function focusOrder(item){
  // Середина дуги остаётся верной и при пересечении линии перемены дат.
  const a=Net.at(item.from).xyz,b=Net.at(item.to).xyz;
  const x=a[0]+b[0],y=a[1]+b[1],z=a[2]+b[2];
  const lat=Math.atan2(y,Math.hypot(x,z))*180/Math.PI,lon=Math.atan2(x,z)*180/Math.PI;
  source=item.from;
  const km=Net.distance(item.from,item.to),far=km>3300||Math.abs(lat)>46;
  const near=km<1200&&Math.abs(lat)<44;
  window.EarthView.focusSite({lat,lon},innerWidth<510?(far?2.36:near?1.44:1.9):(far?2.62:near?1.78:2.22));
 }
 function showOrder(){
  if(!model||trial||contestTest||game.end||final())return;
  window.FirstView.open(game,{
   dialog,done:actionDone,
   guide:()=>{setWiring(true,true);actionDone()},
   offer:item=>{source=item.from;setWiring(true);pickCity(item.to,false,item.from)}
  });
 }
 function setWiring(value,focus=false){
  if(!model||trial||contestTest)return;
  wiring=!!value&&!final()&&!game.end;preview=null;previewInput=null;
  if(!wiring){branchResult=null;rescue=null}
  document.body.classList.toggle('wiring',wiring);
  netButton.setAttribute('aria-pressed',String(wiring));
  bar.hidden=!wiring;
  if(wiring){
   RouteView.close();
   hideDetails();byId('toast').hidden=true;
   if(!Net.owns(model,source))source=Net.home(model);
   if(focus){
    if(map.clientWidth<450)panels.forEach(p=>{if(!p.panel.inert)change(p,false)});
    const item=currentOrder();
    const q=game.outage&&window.OutagePlan.options(game)[0]?.q;
    if(q)traceLine(q);
    else if(item&&!item.done)focusOrder(item);
    else window.EarthView.focusSite(Net.at(source),innerWidth<510?1.86:2.65);
   }
  }
  updateLinks();signal();
 }
 function setSource(i){
  if(!model||!Net.owns(model,i))return;
  source=i;setWiring(true);
 }
 function previewCity(id,input){
  preview=id;previewInput=input;updateLinks();
 }
 function updateLinks(){
  netButton.hidden=final();
  if((final()||game.end)&&wiring){setWiring(false);return}
  if(!Net.owns(model,source))source=Net.home(model);
  setText(byId('usedPorts'),portText());
  if(!wiring)return;
  const from=Net.at(source);
  setText(byId('goSource').lastElementChild,from.city);
  const target=Net.at(preview);
  let text='Пунктир · до '+Net.reach(model)+' км бесплатно. Тяни от своей точки';
  if(target&&source!==preview){
   const q=Net.quote(game,model,source,preview);
   text=target.city+' · '+q.km+' км · '+(q.owned?'твоя сеть':q.other?'спор с '+q.other.name:q.fee?q.fee+' очк.':'бесплатно');
   if(previewInput){
    const hint=q.other&&!q.owned?q.other.name:target.city;
    text=hint+' · Отпусти для подробностей'+(previewInput==='mouse'?' · Esc для отмены':'');
   }else if(!q.error&&!q.owned){
    const future=Math.min(100,Math.floor(model.worry+q.risk));
    text+=' · '+(future===100&&has(model,'O')?'на орбиту':'тревога '+future+'%');
   }
  }else if(model.links.length>=Net.capacity(model))text='Все линии заняты · выбери новый центр для замены';
  else if(game.outage){
   const cut=rescueTarget();
   text=cut?'Обход · протяни линию в '+Net.at(cut.id).city:'Янтарные ромбы · центры без связи';
  }else if(game.firstOrder){
   const item=currentOrder();
   if(item&&!item.done&&source===item.from)text='Тяни линию в '+Net.at(item.to).city+' · цель отмечена кольцом';
  }
  if(branchResult){
   const b=branchResult;
   if(performance.now()>b.until||game.network.revision!==b.revision||source!==b.id)branchResult=null;
   else if(!target)text=b.message;
  }
  setText(byId('linkTip'),text);
 }
 netButton.onclick=()=>setWiring(!wiring,!wiring);
 byId('stopLink').onclick=()=>setWiring(false);
 byId('goSource').onclick=()=>window.EarthView.focusSite(Net.at(source),2.25);
 byId('centersList').onclick=()=>centersList();
 
 function netRatio(m){
  if(R.offline(m))return 0;
  return Math.round(100*(m.netPower?R.connectedPower(m)/m.netPower:R.online(m)));
 }
 function showOrbit(id){
  if(!Net.at(id))return;
  window.EarthView.focusSite(Net.at(id),3.12);
 }
 let rescue=null;
 function rescueTarget(){
  if(!wiring||!game.outage)return null;
  const id=preview!=null&&game.outage.links.some(e=>e.id===preview)?preview:
   rescue?.outage===game.outage?rescue.id:null;
  return id!=null?{via:source,id}:null;
 }
 function traceLine(q){
  if(!q||!game.outage)return;
  rescue={outage:game.outage,id:q.id};
  if(map.clientWidth<450)panels.forEach(p=>{if(!p.panel.inert)change(p,false)});
  focusOrder({from:q.via,to:q.id});
 }
 function recoveryDialog(selected){
  const o=game.outage;
  if(!o||game.end||trial||contestTest||final())return;
  window.OutageView.open(game,{
   dialog,
   trace:q=>{
    traceLine(q);setWiring(true);actionDone();
   },
   commit:(mode,q)=>{
    const manual=mode==='manual';
    if(!(manual?R.recoverLine(game,q):R.recoverNetwork(game,mode)))return recoveryDialog();
    rescue=null;
    if(mode!=='drop'){
     source=manual?q.id:(o.links.find(e=>e.via===o.center)||o.links[0]).id;
     if(wiring&&game.outage)traceLine(window.OutagePlan.options(game)[0]?.q);
     else if(mode==='orbit')showOrbit(source);
     else window.EarthView.focusSite(Net.at(source),2.5);
    }
    actionDone(mode==='drop'?'close':'buy');
   }
  },selected);
 }
 function centersList(prefs=CenterView.initial()){
  if(!wiring)setWiring(true);
  if(!wiring)return;
  CenterView.open(game,source,{
   dialog,ports:portText(),ratio:netRatio(model),restore:recoveryDialog,
   source:setSource,
   home:()=>{setSource(Net.home(model));modal.close();byId('goSource').click()},
   open:id=>pickCity(id,false,source,prefs),
   relay:(id,via)=>planRelay(id,source,via,()=>centersList(prefs),()=>pickCity(id,false,source,prefs)),
   locate:id=>{
    modal.close();window.EarthView.focusSite(Net.at(id),2.25);window.StartSites.locate(id);
   }
  },prefs);
  const item=currentOrder();
  if((item||Orders.canChoose(game))&&byId('centerDirectory')){
   const shortcut=document.createElement('button');
   shortcut.id='dirProject';shortcut.className='minor';
   shortcut.textContent=item?Orders.catalog[item.kind].title+' · '+(item.done?'Бонус получен':item.step+' / 2'):'Первый заказ · выбрать бонус';
   shortcut.onclick=showOrder;
   byId('centerDirectory').querySelector('.dirTotals').after(shortcut);
  }
 }
 function planRelay(id,from,via,back,direct){
  window.RelayView.open(game,from,id,via,{
   dialog,back,direct,
   connected:(node,done)=>{
    source=node;preview=null;
    if(done){
     actionDone('buy');
     window.EarthView.focusSite(Net.at(node),2.34);
     window.StartSites.locate(node);
    }else{
     save();paint(true);window.GameSound.cue('buy');
    }
   },
   stop:()=>{
    modal.close();
    window.EarthView.focusSite(Net.at(source),2.34);
    window.StartSites.locate(source);
   }
  });
 }
 function playLink(title,desc,done){
  contestTest=true;
  dialog(title,`<p>${desc} Поворачивай участки нажатием, чтобы провести сигнал от входа к выходу.</p>
    <div id="field"></div><button id="surrender" class="minor">Уступить сопернику</button>`,true);
  modal.scrollTop=0;window.GameSound.mode(true,true);
  const cancel=Switchboard.start(byId('field'),model.level>=4,has(model,'12'),(ok,reason)=>{
   contestTest=false;done(ok,reason);
  });
  byId('surrender').onclick=cancel;
 }
 function pickCity(id,dragged=false,via=source,catalog){
  if(!model||game.end||trial||contestTest||final())return;
  if(id===Net.home(model)){setSource(id);return}
  if(!wiring||!Net.cities[id])return;
  if(game.threat?.stage==='warning'&&game.threat.center===id)return contestDialog();
  if(game.outage?.links.some(e=>e.id===id))return recoveryDialog({via,id});
  const m=model,c=Net.at(id),owner=Net.owner(game,id);
  const ownCenter=owner===m;
  if(ownCenter&&!dragged){
   const line=m.links.find(e=>e.id===id),cut=Net.branch(m,id);
   const alternative=LinkPlan.routes(game,id,via).find(q=>q.via!==line.via&&!cut.some(e=>e.id===q.via));
   const price=Net.orbitPrice(m),covered=Net.protectedLinks(m).has(id);
   const plans=window.BranchPlan.list(game,id);
   const exposed=Net.vulnerable(m,id);
   const loss=Net.total(exposed,'units'),dependent=loss-c.units;
   const locked=game.threat?.stage==='warning'&&cut.some(e=>e.id===game.threat.center);
   dialog(c.city+' · твой центр',`
     <div class="statusBrief benefit"><b>+${c.units} ед. мощности · источник — ${Net.at(line.via).city}</b><p>Центров в ветке — ${cut.length}. Мощность ветки — ${Net.total(cut,'units')} ед.</p></div>
     <button id="asSource" class="action">Продолжить отсюда</button>
     ${plans.length?`<button id="branchPlan" class="minor">Защитить зависимые центры<span>${dependent} ед. ›</span></button>`:''}
     ${alternative?'<button id="rewire" class="minor">Сменить начало линии</button>':''}
     ${line.orbit?'<button class="minor" id="viewReserve">Показать спутниковый резерв</button>':`<button id="leaseOrbit" class="recoveryChoice" ${m.points<price||stopped(m)?'disabled':''}><strong>Спутниковый резерв · ${price} очк.</strong><span>${covered?'Уже есть защита выше по сети. ':''}Резерв сохранит связь при потере узла выше и блокировке интернета. При захвате самого центра резерв на нём не сработает.</span></button>`}
     <p>При ручном отключении потеряешь ${cityNames(cut)}. ${locked?'Сейчас за один из центров идёт спор.':''}</p>
     <button class="minor" id="releaseCenter" ${locked||stopped(m)?'disabled':''}>Отключить ветку · −${Net.total(cut,'units')} ед.</button>`);
   if(byId('branchPlan'))byId('branchPlan').onclick=()=>{
    window.BranchView.open(game,id,dialog,()=>pickCity(id),offer=>{
     source=offer.id;preview=null;
     branchResult={id:source,revision:game.network.revision,until:performance.now()+5500,
      message:'Потери при захвате «'+c.city+'» · '+offer.before+' → '+offer.after+' ед.'};
     modal.addEventListener('close',()=>{
      if(!wiring||modal.open)return;
      if(offer.kind==='orbit')showOrbit(offer.id);
      else window.EarthView.focusSite(Net.at(offer.id),2.32);
      window.StartSites.showExchange(offer.id);
     },{once:true});
     actionDone('buy');
    });
   };
   if(byId('leaseOrbit'))byId('leaseOrbit').onclick=()=>{
    if(R.protectCenter(game,id)){showOrbit(id);actionDone('buy')}
   };
   if(byId('viewReserve'))byId('viewReserve').onclick=()=>{modal.close();showOrbit(id)};
   byId('asSource').onclick=()=>{setSource(id);modal.close()};
   if(byId('rewire'))byId('rewire').onclick=()=>pickCity(id,true,alternative.via);
   byId('releaseCenter').onclick=()=>{
    if(R.releaseCenter(game,id)){source=Net.owns(model,line.via)?line.via:Net.home(model);actionDone('close')}
   };
   return;
  }
  LinkPlan.open(game,id,via,dialog,q=>{
   const via=q.via,battle=!!owner&&!ownCenter;
   const originLabel=Net.at(via).city+' → '+c.city;
   const old=q.replace!=null?Net.at(q.replace).city:null;
   const declined=()=>dialog('Условия изменились','<p>Сеть осталась без изменений. Выбери центр заново.</p>');
   const connected=()=>{
    source=id;preview=null;
    const item=currentOrder();
    if(item&&!item.done&&(id===item.a||id===item.b))focusOrder(item);
    if(old)modal.addEventListener('close',()=>{
     if(wiring&&!modal.open)window.StartSites.showExchange(id,q.replace);
    },{once:true});
   };
   if(!battle){
    if(!R.confirmLink(game,q))return declined();
    connected();actionDone('buy');
    return;
   }
   playLink('Контракт · '+c.city,'Соперник — '+owner.name+'.'+(old?' При победе освободится «'+old+'».':''),(ok,reason)=>{
    const deal=R.confirmLink(game,q,ok?'win':'lose');
    if(!deal)return declined();
    const won=!deal.failed;
    if(won)connected();
    save();paint(true);window.GameSound.cue(won?'success':'fail');
    dialog(won?'Центр подключён':'Контракт остался у '+owner.name,`<p>${reason}</p>
      ${old?'<p>Центр «'+old+'» '+(won?'освобождён.':'остался у тебя.')+'</p>':''}
      <p>${won?originLabel+' · мощность сети '+R.connectedPower(m)+' ед. · тревога '+Math.floor(m.worry)+'%':'Запас ядра −'+deal.loss+'. Следующая попытка через '+countdown(90/game.factor)+'.'}</p>
      <button id="netDone" class="action">Вернуться на Землю</button>`);
    byId('netDone').onclick=()=>modal.close();
   });
  },()=>centersList(catalog),key=>{modal.close();jump(key)},null,
   from=>planRelay(id,from,null,()=>pickCity(id,dragged,from,catalog)));
 }
 const R=window.Race,{skills,stages,colors,labs,completed,has,ready,minimum,own}=R;
 const goals=m=>m===model&&m.gateRoute?GateRouteView.goals(m):R.goals(m);
 let game,model,choice='00',page='run',trial=null,viewId=0;
 let last=0,flash=-1,lastPaint=-1,previousEvent=0,previousKey='',lastSave=0;
 let selected=-1,toastTimer,dialogPause=false;
 const timeToggle=byId('timeToggle'),impulse=byId('impulse'),modal=byId('options');
 const point='<svg><use href="#point"/></svg>';
 const fmt=n=>String(n).padStart(2,'0'),pc=n=>Math.floor(100*n+.0000001)+'%';
 const decimal=(n,d=1)=>n.toFixed(d).replace('.',',');
 const final=()=>game.phase==='final'||game.finalTime!==undefined;
 const paused=()=>window.EarthView.state.paused;
 const wrap=byId('watches'),dials=byId('dials'),pop=byId('explain'),modelTones=colors;
 const split=()=>game.bots.map(m=>m.active?R.power(m):0);
 const share=()=>split()[game.player]/split().reduce((a,b)=>a+b,0);
 const humanCount=()=>8.2*Math.max(0,1-game.finalTime/720);
 function setText(el,t){if(el.textContent!==String(t))el.textContent=t}
 function html(el,s){if(el.innerHTML!==s)el.innerHTML=s}
 const saved=LabLobby.saved;
 function save(){
  if(!game)return;
  if(game.scenario)return QuickPlay.save(game);
  lastSave=performance.now();
  return LabLobby.write(game);
 }
 window.addEventListener('pagehide',save);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){beats.suspend();save()}});
 function notice(message){
  if(paused())return;
  const node=byId('toast');clearTimeout(toastTimer);
  node.textContent=message;node.hidden=false;toastTimer=setTimeout(()=>node.hidden=true,4200);
 }
 function showPause(p){
  window.GameSound.mode(p,!!trial);
  if(p)byId('toast').hidden=true;
  byId('pause').hidden=!p||!!trial||modal.open;
  timeToggle.title=p?'Продолжить игру':'Пауза';
  timeToggle.classList.toggle('is-paused',p);
  timeToggle.querySelector('use').setAttribute('href',p?'#resumeTime':'#stopTime');
  setText(timeToggle.querySelector('span'),p?'Продолжить':'Пауза');
  timeToggle.disabled=!!trial;
  coreTap.disabled=impulse.disabled=p||final()||stopped(model)||R.impulseInfo(model).blocked;
  if(p)beats.suspend();
 }
 let waitForSound=false;
 function pause(value){
  if(trial||modal.open||game.end)return;
  if(!value&&waitForSound){waitForSound=false;window.GameSound.start()}
  if(!value){timeStops.resume(game);watch.resume(game)}
  window.EarthView.setPaused(value);showPause(value);
 }
 function togglePause(){
  const stop=!paused();pause(stop);window.GameSound.cue(stop?'pause':'resume');
 }
 // Сразу после растягивания шторки Edge может пропустить click, хотя касание
 // прошло полностью. Учитываем отпускание пальца один раз, не удваивая click.
 let pauseFinger=null;
 timeToggle.onpointerdown=e=>{
  if(e.isPrimary)pauseFinger=e.pointerType==='touch'?e.pointerId:null;
 };
 timeToggle.onpointercancel=e=>{if(e.pointerId===pauseFinger)pauseFinger=null};
 timeToggle.onpointerup=e=>{
  if(e.pointerId===pauseFinger&&!timeToggle.disabled&&timeToggle.contains(document.elementFromPoint(e.clientX,e.clientY)))togglePause();
 };
 timeToggle.onclick=e=>{if(e.detail===0||pauseFinger===null)togglePause()};
 byId('pause').onclick=togglePause;
 byId('soundButton').onclick=()=>{hideDetails();window.GameSound.toggle()};
 function dialog(title,content,locked=false){
  if(trial)return;
  hideStudy();hideDetails();byId('toast').hidden=true;
  if(!modal.open)dialogPause=paused();
  window.EarthView.setPaused(true);
  modal.querySelector('.dismiss').hidden=locked;
  setText(byId('modalName'),title);
  byId('modalBody').innerHTML=content;
  if(!modal.open)modal.showModal();showPause(true);
 }
 modal.oncancel=e=>{if(game.end||contestTest)e.preventDefault()};
 modal.querySelector('.dismiss').onclick=()=>modal.close();
 modal.onclose=()=>{if(!game.end&&!modal.open)pause(dialogPause)};

 const dispatch=byId('dispatch'),countdown=n=>Math.ceil(n)+' с';
 const timeStops=window.PauseView.create(byId('tempo'));
 const watch=RaceWatch.create({save,paint:()=>paint(true),
  chase:mode=>{
   if(trial||modal.open||game.end||final())return;
   if(mode==='priority'&&priorities.enabled(game))return openPriority();
   if(mode==='goal')return go();
   switchTab('run');coreTap.focus({preventScroll:true});
  },
  open:id=>{
   if(trial||modal.open||id==null||game.end||final())return;
   viewId=id;switchTab('race');
   byId('watchRival')?.focus({preventScroll:true});
   byId('watchSettings')?.scrollIntoView({block:'nearest'});
  },
  locate:id=>{
   if(trial||modal.open||id==null||game.end||final())return;
   hideDetails();byId('toast').hidden=true;
   window.EarthView.focusSite(Net.at(Net.home(game.bots[id])),map.clientWidth<480?1.86:2.45);
  }
 });
 const stopped=m=>m.crisis>0||m.audit>0;
 const relative=m=>Math.round(100*(1-R.restriction(m)));
 const independent=m=>own(m)>=minimum(m);
 const orbitInfo=m=>R.orbitOnly(m)?
  'Наземные центры без питания ещё '+countdown(m.orbitLeft/game.factor)+'. Спутники поддерживают ядро. Импульсы, расчёты и управление сетью доступны.':
  'Модель распределена по спутникам. При отключении Земли расчёты продолжатся в автономном режиме. Поглощение другим ИИ по-прежнему опасно.';
 function orbitAction(){
  hideDetails();
  if(!has(model,'O'))return jump('O');
  panels.forEach(p=>{if(!p.panel.inert)change(p,false)});
  showOrbit(Net.home(model));
 }
 const tone=m=>m.crisis?'Отключение':m.audit?'Проверка':R.orbitOnly(m)?'Тревога':m.worry>=90?'Запреты':m.worry>=70?'Санкции':m.worry>=40?'Проверки':'Тревога';
 const costLabel=m=>m.crisis?'Стоп · '+countdown(m.crisis):m.audit?'Стоп · '+countdown(m.audit/game.factor):(R.orbitOnly(m)?'Орбита':tone(m))+' · −'+relative(m)+'%';
 function actionDone(sound='choose'){
  save();paint(true);modal.close();window.GameSound.cue(sound);
 }
 function relief(){
  if(final()||trial||game.end)return;
  AlarmView.open(game,{dialog,done:actionDone,
   tests:()=>ReserveView.open(game,dialog,actionDone,'audit'),
   orbit:()=>StudyPathView.open(game,'O',dialog,p=>finishStudy('O',p),jump)
  });
 }
 let contestTest=false;
 function counterTest(t){
  if(t!==game.threat||t.stage!=='warning'||contestTest)return;
  if(t.kind==='center')return playLink('Защита · '+Net.at(t.center).city,'Соперник — '+labs[t.from]+'.',(ok,reason)=>{
   R.respond(game,ok?'win':'lose');save();paint(true);window.GameSound.cue(ok?'success':'fail');
   if(ok)contestDialog(reason);
   else{
    dialog('Контракт перешёл к '+labs[t.from],`<p>${reason} ${t.effect}.</p><p>Снова оспорить контракт можно через ${countdown(90/game.factor)}.${game.outage?' Есть возможность восстановить отрезанную ветку.':''}</p><button id="resumeContest" class="action">Продолжить</button>`);
    byId('resumeContest').onclick=()=>game.outage?recoveryDialog():modal.close();
   }
  });
  const index=R.moves[t.kind].test+(model.level>=4?3:0);
  const [name,rule]=FocusGame.games[index];
  contestTest=true;
  dialog(name,`<p>Противник — ${labs[t.from]}. ${rule}</p><div id="field"></div><button id="surrender" class="minor">Уступить сопернику</button>`,true);
  window.GameSound.mode(true,true);
  const cancel=FocusGame.start(byId('field'),index,has(model,'12'),(ok,reason)=>{
   contestTest=false;
   R.respond(game,ok?'win':'lose');
   save();paint(true);window.GameSound.cue(ok?'success':'fail');
   contestDialog(reason);
  });
  byId('surrender').onclick=cancel;
 }
 function contestDialog(reason=''){
  const t=game.threat;
  if(!t||trial||game.end||contestTest)return;
  const b=game.bots[t.from],center=t.kind==='center',name=center?'Контракт · '+Net.at(t.center).city:R.moves[t.kind].name;
  if(t.stage==='active'){
   const gain=t.outcome==='win';
   dialog(gain?'Победа в испытании':name,`
    <div class="statusBrief ${gain?'benefit':'danger'}"><b>${t.result}</b>
     <p>${reason?reason+' ':''}До конца действия ${countdown(t.left)}. ${b.contest>0?'Темп '+b.name+' вырос на '+b.contest+'%.':''}</p></div>
     ${t.outcome==='lose'&&center?'<p>Контракт перешёл к конкуренту. Когда защита закончится, можно будет вернуть центр через «Сеть».</p>':t.outcome==='lose'&&t.kind!=='capacity'?'<p>Изменения запаса ядра, очков и тревоги сохраняются после завершения эффекта.</p>':''}
     ${model.worry>=30&&!model.audit?'<button id="ease" class="minor">Снизить тревогу</button>':''}
     <button id="resumeContest" class="action">Продолжить</button>`);
   if(byId('ease'))byId('ease').onclick=relief;
   byId('resumeContest').onclick=()=>modal.close();
   return;
  }
  const challenge=center?'Маршрутизация':FocusGame.games[R.moves[t.kind].test+(model.level>=4?3:0)][0];
  const offers=Counterplay.options(game);
  dialog(name,CounterView.warning(game,challenge,offers,reason));
  modal.scrollTop=0;
  if(byId('counterPact'))byId('counterPact').onclick=()=>openPact(t.from,()=>contestDialog(reason));
  if(offers.length)byId('prepOpen').onclick=()=>{
   CounterView.prepare(game,offers,dialog,offer=>{
    save();paint(true);window.GameSound.cue('buy');
    if(game.threat===t)contestDialog(offer.name+' · −'+offer.cost+' очк.');
    else{
     dialog('Версия защищена',`
      <div class="statusBrief benefit"><b>Копирование сорвано</b>
      <p>${b.name} не получил версию модели. «Защита весов» блокирует и следующие попытки копирования.</p></div>
      <p>Потрачено ${offer.cost} очк. · осталось ${model.points}.</p>
      <button id="resumeContest" class="action">Продолжить</button>`);
     byId('resumeContest').onclick=()=>modal.close();
    }
   },()=>contestDialog(reason));
  };
  byId('counter').onclick=()=>counterTest(t);
  for(const id of ['guard','pay','yieldLab'])byId(id).onclick=()=>{
   if(R.respond(game,id==='yieldLab'?'lose':id))actionDone(id==='yieldLab'?'miss':'choose');
  };
 }

 const Press=window.Bulletins;
 function seeArticle(entry,fromList=false){
  if(!entry||trial||contestTest)return;
  const back=fromList?archiveNews:()=>modal.close();
  function answer(key){
   if(Press.pending(game)!==entry||!R.answerNews(game,key))return;
   save();paint(true);
   if(fromList)archiveNews();
   else{modal.close();const answer=entry.result;setTimeout(()=>notice(answer),95)}
  }
  function play(){
   if(contestTest||!modal.open||Press.pending(game)!==entry)return;
   const finish=R.startTelescope(game);
   if(!finish)return;
   contestTest=true;
   save();paint(true);
   PressView.game(game,dialog,modal,(ok,reason)=>{
    if(!finish(ok))return;
    save();paint(true);
    function done(){
     contestTest=false;
     PressView.result(entry,ok,reason,{dialog,modal,back});
    }
    if(ok&&!reduced.matches)setTimeout(done,550);
    else done();
   });
  }
  const lens=()=>PressView.briefing(game,{dialog,modal,play,back:()=>seeArticle(entry,fromList)});
  PressView.show(game,entry,fromList,{dialog,modal,back,answer,lens});
  if(!entry.seen){entry.seen=true;save()}
 }
 function archiveNews(){
  const list=game.press?.archive||[];
  dialog('Сводки мира',list.length?`<div class="wireArchive">${list.map((a,i)=>`<button data-issue="${i}" style="--ink:${colors[a.id]}">
    <small>День ${Press.day(a.at)} · ${labs[a.id]}</small>
    <strong>${Press.names[a.kind]}</strong>
    <span></span></button>`).join('')}</div>`:
   '<p>Здесь появятся публикации о твоей модели и её соперниках. Можно будет перечитать новости и вернуться к отложенным решениям.</p>');
  for(const button of modal.querySelectorAll('[data-issue]')){
   const entry=list[button.dataset.issue];
   button.querySelector('span').textContent=Press.pending(game)===entry?'Ждёт ответа · '+countdown(entry.left):entry.result||'Без ответа';
   button.onclick=()=>seeArticle(entry,true);
  }
  modal.scrollTop=0;
 }
 function checkNews(){
  if(!game.press||game.phase!=='race'||modal.open||trial||contestTest||paused()||drag||document.hidden)return;
  const a=game.press.archive.find(x=>!x.seen);
  if(a)seeArticle(a);
 }

 function viewSignal(){
  if(trial||game.end||modal.open)return;
  if(game.scenario&&dispatch.dataset.mission)return shortAction();
  const reason=timeStops.current(game)||dispatch.dataset.stop;
  if(reason==='gate')return switchTab('test');
  if(reason==='reserve'){
   timeStops.acknowledge('reserve');
   return ReserveView.open(game,dialog,actionDone);
  }
  if(reason==='orbit')return showDetails(2);
  if(reason==='watch')return byId('watchOpen').click();
  if(model.crisis)return relief();
  if(game.threat?.stage==='warning')return contestDialog();
  if(game.outage&&!model.audit)return recoveryDialog();
  if(model.worry>=70||model.audit)return relief();
  if(Press.pending(game))return seeArticle(Press.pending(game));
  if(game.threat)return contestDialog();
  if(R.orbitOnly(model))return showDetails(2);
  if(game.grace&&has(model,'S'))return priorities.enabled(game)?openPriority():go();
  if(R.clusterTime(game))return openCluster();
  if(partner()!=null)return openPact(partner());
  if(orderSignal())return showOrder();
  if(!model.links.length&&!wiring)return setWiring(true,true);
  const foe=game.bots[game.watchId]||orderByProgress().find(b=>b!==model);
  if(foe)viewLab(foe.id);
 }
 dispatch.onclick=viewSignal;
 let lastSignal='';
 function signal(){
  const m=model,t=game.threat,late=final();
  dispatch.hidden=late||!!game.end;
  if(dispatch.hidden)return;
  const warning=t?.stage==='warning',stop=timeStops.current(game)||
   (watch.held()&&game.watchId!=null&&!warning&&!m.crisis&&!m.audit&&!game.outage&&m.worry<70&&!Press.pending(game)&&!game.grace?'watch':'');
  byId('stopLabel').hidden=!stop;
  if(stop){
   if(dispatch.dataset.stop!==stop)dispatch.dataset.stop=stop;
  }else if(dispatch.hasAttribute('data-stop'))delete dispatch.dataset.stop;
  let label,body,button,remaining='',tint='#85cfee',fill=0;
  if(m.crisis){
   label='Тревога 100%';remaining=countdown(m.crisis);tint='#ff827b';fill=m.crisis/30;
   body=(independent(m)?'До перезапуска на своих мощностях':'До отключения ядра и поражения')+(warning?' · ещё один ход ИИ':'');
   button='Спасти ядро';
  }else if(warning){
   label=labs[t.from];body=CounterView.summary(game);
   if(stop&&innerWidth<410&&t.kind!=='case')body=R.impact(game);
   button='Ответить';tint='#ffbf76';fill=t.left/t.duration;remaining=countdown(t.left);
  }else if(stop==='watch'){
   label=labs[game.watchId];body=watch.held()>0?'Ты обогнал соперника':'Соперник обогнал тебя';
   button='К сравнению';tint=R.colors[game.watchId];
  }else if(stop==='gate'){
   label='Переход открыт';body=stages[m.level+1]+' · условия выполнены';
   button='К испытанию';tint='#7fe7cf';
  }else if(stop==='reserve'){
   label=timeStops.jobTitle();body='Задача завершена · свободно '+R.free(m)+' ед.';
   button='К резерву';tint='#bfafff';
  }else if(stop==='orbit'){
   label='На орбите';body='Земля отключена. Спутники продолжают расчёты';
   remaining=countdown(m.orbitLeft/game.factor);button='Подробнее';tint='#79dced';
  }else if(m.audit){
   label=m.isolated?'Нет аренды':'Идёт проверка';body='Обучение и симуляции остановлены';remaining=countdown(m.audit/game.factor);button='Подробнее';tint='#eec588';
  }else if(game.outage){
   const o=game.outage;label='Ветка отключена';body='Центров без связи · '+o.links.length+'   −'+Net.total(o.links,'units')+' ед.';tint='#f4bf7e';remaining=countdown(o.left);fill=o.left/o.duration;button='Восстановить';
  }else if(m.worry>=70){
   label=tone(m)+' · '+Math.floor(m.worry)+'%';body='Без интернета · доступно '+netRatio(m)+'% сети · темп −'+relative(m)+'%';button='Снизить тревогу';tint='#ff9585';
  }else if(Press.pending(game)){
   const a=Press.pending(game);label="Сводка дня";body=Press.names[a.kind];button="Ответить";remaining=countdown(a.left);fill=a.left/a.duration;
  }else if(t){
   label=t.outcome==='win'?'Победа над '+labs[t.from]:labs[t.from];remaining=countdown(t.left);fill=t.left/t.duration;
   body=t.outcome==='lose'?t.effect:t.outcome==='win'?'Твой темп +20%':'Защита активна · темп −20%';
   button='Подробнее';tint=t.outcome==='win'?'#75e4c3':'#ffa77c';
  }else if(R.orbitOnly(m)){
   label='На орбите';body='Земля без питания · спутники ведут расчёт';button='Связь';remaining=countdown(m.orbitLeft/game.factor);fill=m.orbitLeft/120;tint='#75dfed';
  }else if(game.grace&&has(m,'S')){
   const left=Math.max(0,game.grace.until-game.t);
   const budget=(left-priorities.simSeconds(m,{goal:1},R.clusterTime(game)||Infinity))/game.factor;
   label='До поражения';remaining=priorities.time(left/game.factor);fill=Math.min(1,left/1200);
   tint=budget<=0?'#ff9386':'#ffce87';
   if(m.sim<1){
    body=budget<=0?'Расчёт не успеет завершиться':!independent(m)?'Нужна автономность':
     budget<1?'На запуск меньше секунды':'Запас на запуск ≈ '+priorities.time(Math.floor(budget));
    button='Приоритет';
   }else{
    body=independent(m)?'Симуляции завершены':'Нужна автономность';
    button=independent(m)?'К финалу':'К навыкам';
   }
  }else if(R.clusterTime(game)){
   const c=game.cluster;
   label='Кластер · '+labs[c.winner];body='Твой темп '+ClusterView.share(m.clusterBoost);
   button='Итог спора';tint=R.colors[c.winner];
   remaining=ClusterView.time(game);fill=R.clusterTime(game)/ClusterRules.duration;
  }else if(partner()!=null){
   const id=partner(),offer=R.pactOffer(game,id);
   label='Пакт · '+labs[id];body='Темп обоих +10%';button='Условия';
   remaining=PactView.time(offer.left,game.factor);fill=offer.left/offer.duration;tint='#8de4d2';
  }else if(orderSignal()){
   const item=currentOrder();
   if(!item){
    label='Первый заказ';body='Соедини два центра и получи бонус';button='Выбрать';tint='#99dfeb';
   }else{
    const info=Orders.catalog[item.kind];
    tint=info.tone;fill=item.step/2;
    label=item.done?'Заказ выполнен':'Заказ · '+item.step+'/2';
    body=item.done?info.reward:Net.at(item.from).city+' → '+Net.at(item.to).city;
    button=item.done?'Итоги':'К маршруту';
   }
  }else{
   const rival=game.bots[game.watchId]||orderByProgress().find(b=>b!==m);
   const count=networkCount(m);
   label=count?'Твоя сеть · '+count:'Гонка ИИ';tint=R.colors[m.id];
   body=rival.name+' · '+(has(rival,'S')?'симуляции '+pc(rival.sim):stages[rival.level]+' · цикл '+rival.cycle);
   button='К сопернику';
   if(!count&&!wiring){label='Сеть · 0 / '+Net.capacity(m);body='Подключи первый дата-центр';button='Протянуть линию'}
  }
  const key=m.crisis?'crisis':warning?'warning'+game.turn:m.worry>=90?'alert':'';
  if(key!==lastSignal){
   lastSignal=key;
   if(key){save();window.GameSound.cue(m.crisis?'fail':'miss')}
  }
  dispatch.style.setProperty('--tone',tint);
  dispatch.classList.toggle('urgent',!!key);
  setText(byId('signalName'),label);setText(byId('signalBody'),body);
  setText(byId('signalTime'),remaining);setText(byId('signalAct'),button);
  byId('signalFill').style.transform='scaleX('+fill+')';
 }
 function report(){
  const lines=['Anyone build it · Игровой отчёт',model.name+' · '+stages[model.level]+' · ×'+game.factor,
   'Время на ×1 — '+Math.floor(game.t/60)+' мин.  '+(game.end?.msg||'Партия в процессе'), ''];
  for(const m of game.bots){
   lines.push(m.name+' · '+stages[m.level]+' · циклов '+completed(m)+' · очков '+m.points+' · автономные мощности '+own(m)+' · запас '+m.charge+' · тревога '+Math.floor(m.worry),
     'Центры · '+m.links.map(e=>Net.at(e.via).city+' → '+Net.at(e.id).city).join(', '),
     Object.keys(m.owned).map(k=>skills[k].name+(has(m,k)>1?' ×'+has(m,k):'')).join(', '),'');
  }
  const order=currentOrder();
  if(order){
   const info=Orders.catalog[order.kind];
   lines.push('Первый заказ · '+info.title+' · '+Net.at(order.a).city+' и '+Net.at(order.b).city+
    (order.done?' · получено '+info.reward:' · '+order.step+'/2'),'');
  }
  if(game.press?.archive.length)lines.push('Сводки мира',...Press.report(game));
  if(!game.scenario)lines.push(...RaceChart.report(game));
  lines.push(...DuelDebrief.report(game));
  lines.push('Хроника партии');
  for(const entry of game.log.slice().reverse())lines.push('День '+(1+Math.floor(entry.at/120))+' · '+labs[entry.id]+' · '+entry.msg);
  const a=document.createElement('a');
  a.download='Anyone-build-it-'+model.name+'-'+Math.floor(game.t)+'.txt';
  a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }

 function shortIntro(){
  const {id,start}=game.scenario;
  const a=QuickPlay.spec(id),state=Scenarios.check(game);
  const resumed=game.t>start||game.scenario.started;
  const tips={
   outage:'Открой «Восстановить». Можно протянуть линию вручную или вернуть всю ветку через спутник.',
   alarm:'Ответь на жалобу в верхней строке. Нажми на шкалу тревоги для проверки. При 100% на спасение есть 30 секунд.',
   orbit:'Нажми «Перейти» над Землёй и изучи «Орбитальную модель». После отключения нажми на ядро слева.',
   simulation:'В «Переходе» начни испытание. Затем цель под очками развития поведёт к нужным навыкам.',
   duel:'В левой шторке выбери соперника. На обе дуэли даётся одно испытание. Успех прибавит 18 п. п., ошибка отнимет 5 п. п. в выбранной дуэли.',
   accord:'В левой шторке нажми «Договор». Пройди испытание, затем внеси очки или пройди ещё одно.'
  };
  dialog(a.title,`<div class="briefCase">${QuickPlay.stamp(id)}
    <p>${resumed?state.message:a.story}</p>
    <div><small>ЗАДАЧА</small><p>${a.goal}</p></div><p>${resumed?'Кнопка цели внизу откроет нужную панель.':tips[id]}</p></div>
    <button id="beginScenario" class="action">${resumed?'Продолжить':'Начать сценарий'} →</button>
    <a class="minor" id="scenarioList" href="index.html?scenarios=1">К другим сценариям</a>
    <small>Время стоит. Этот сценарий хранится отдельно в текущей вкладке.</small>`);
  byId('beginScenario').onclick=()=>{game.scenario.started=true;dialogPause=false;save();modal.close()};
  modal.scrollTop=0;
 }
 function shortAction(){
  if(!game.scenario)return go();
  const id=game.scenario.id;
  if(final()){
   viewLab(game.bots.find(b=>b.active&&b!==model&&b.id===viewId)?.id??game.bots.find(b=>b.active&&b!==model).id);
   byId(id==='duel'?'absorb':'join')?.click();return;
  }
  if(id==='orbit'){
   if(!has(model,'O'))return jump('O');
   if(!game.scenario.cut)return orbitAction();
   change(panels[1],false);return switchTab('run');
  }
  if(model.crisis||model.audit)return relief();
  if(game.threat?.stage==='warning')return contestDialog();
  if(game.outage)return recoveryDialog();
  if(id==='simulation')return has(model,'S')?showDetails(0):go();
  if(model.worry>=(id==='alarm'?40:70))return relief();
  if(!R.connectedPower(model))return centersList();
  switchTab('run');
 }
 function checkScenario(){
  if(!game.scenario||trial||contestTest||modal.open)return;
  const result=Scenarios.check(game);
  if(result.status!=='playing'){
   QuickPlay.record(game,result);
   return;
  }

 }
 function shortHUD(){
  const id=game.scenario.id,a=QuickPlay.spec(id);
  const result=Scenarios.check(game);
  const badge=byId('objective');
  const remaining=Math.ceil((game.scenario.deadline-game.t)/game.factor);
  const clock=game.scenario.deadline?Math.floor(Math.max(0,remaining)/60)+':'+String(Math.max(0,remaining)%60).padStart(2,'0'):'';
  setText(byId('currentTitle'),a.title);
  setText(byId('currentGoal'),[clock,Math.round(100*result.progress)+'% цели'].filter(Boolean).join(' · '));
  badge.style.setProperty('--completion',(100*result.progress)+'%');
  badge.title=a.goal;
  badge.classList.toggle('urgent',!!clock&&remaining<40);
  if(!model.crisis&&!game.outage&&game.threat?.stage!=='warning'&&!model.audit&&(!game.threat||game.threat.stage!=='active')){
   dispatch.hidden=false;dispatch.classList.remove('urgent');dispatch.style.setProperty('--tone','#8adace');
   let message=result.message.replace(/ · \d+ с при ×1$/,'');
   if(id==='orbit'&&!game.scenario.cut)message=message.split(' · ')[0]+' · до отключения '+countdown((game.scenario.start+45-game.t)/game.factor);
   setText(byId('signalName'),'Цель');setText(byId('signalBody'),message);
   const orbitButton=game.scenario.cut?'К ядру':has(model,'O')?'На орбиту':'Перейти';
   setText(byId('signalAct'),id==='accord'?'Договор':id==='duel'?'К дуэли':id==='orbit'?orbitButton:'Перейти');setText(byId('signalTime'),clock?'Лимит '+clock:'');
   byId('signalFill').style.transform='scaleX('+result.progress+')';
   dispatch.dataset.mission='1';
  }else dispatch.dataset.mission='';
 }

 function openChart(){
  RaceChart.open(game,{modal,dialog,back:()=>renderEnd(false)});
 }
 function renderEnd(sound=true){
  if(sound)window.GameSound.finish(game.end.won);
  if(game.scenario)return QuickPlay.done(game,dialog);
  save();
  const duels=DuelDebrief.html(game);
  dialog('Конец партии',`<section class="matchResult" data-result="${game.end.won?'won':'lost'}">
    <div class="matchOutcome"><strong>${game.end.won?'Победа':'Поражение'}</strong><span>${labs[game.player]}</span></div>
    <p id="endReason"></p>
    <dl class="matchStats">
     <div><dt>День</dt><dd>${Math.floor(game.t/120)+1}</dd></div>
     <div><dt>Циклы</dt><dd>${completed(model)}</dd></div>
     <div><dt>Технологии</dt><dd>${Object.keys(model.owned).length}</dd></div>
    </dl>
   </section>
   ${duels?'<details class="matchDuels"><summary>Итоги дуэлей</summary>'+duels+'</details>':''}
   <div class="matchActions">
    ${RaceChart.button('endChart')}<button id="exportLog" class="minor">Скачать отчёт</button>
    <a class="action" href="index.html">Новая партия</a><a class="minor" href="../index.html">Главное меню</a>
   </div>`,true);
  setText(byId('endReason'),game.end.msg);
  byId('exportLog').onclick=report;
  byId('endChart').onclick=openChart;
  modal.scrollTop=0;
 }
 function speeds(){
  dialog('Скорость партии',`<p class="timeGuide">При ×60 две минуты проходят за две секунды для всех моделей. Испытания идут в реальном времени.</p>
   <div class="speeds">${[1,5,20,60].map(n=>`<button class="minor" data-speed="${n}" aria-pressed="${game.factor===n}">×${n}</button>`).join('')}</div>
   ${game.scenario?'<small>Клавиша P ставит мир на паузу.</small>':timeStops.controls(game)}`);
  timeStops.bind(game,save);
  for(const btn of modal.querySelectorAll('[data-speed]'))btn.onclick=()=>{
   game.factor=Number(btn.dataset.speed);window.EarthView.setFactor(game.factor);timeStops.refresh(game);save();modal.close();paint(true)
  };
 }
 byId('tempo').onclick=speeds;
 byId('controls').onclick=()=>{
  const ok=save();
  if(game.scenario)return shortIntro();
  const pending=Press.pending(game);
  dialog('Партия · '+model.name,`<p id="saveStatus">${LabLobby.status()}</p>
   <button id="changeLab" class="minor" ${ok?'':'disabled'}>Сохранить и сменить лабораторию</button>
   ${pending?'<button id="pressReturn" class="minor">Сводка · '+Press.names[pending.kind]+' · '+countdown(pending.left)+' →</button>':''}
   ${RaceChart.button('menuChart')}
   <details id="partyHelp"><summary>Как опередить соперников</summary>
   <p>Справа нажимай на подсвеченные узлы и изучай навыки. Кнопка цели под счётом ведёт к следующему нужному навыку. Первые 44 цикла приносят по очку, дальше базовая награда приходит по чётным циклам. Импульсы слева ускоряют обучение.</p>
   <p>Накопи нужное число циклов и пройди испытание в «Активностях». К пятому переходу заверши одну ветку, к шестому — любые три из восьми. На I стадию отведено 72 очка исследований. Дальние линии и защита в этот лимит не входят. За шестой переход начисляется 8 очков. На II стадии можно напрямую изучить квантовые алгоритмы и модель мира. Подготовь независимые мощности в ветках «Сеть» и «Защита».</p>
   <p>Нажми на строку над глобусом, чтобы ответить на ход соперника. При 100% тревоги начни проверку до отключения. На II стадии можно перенести модель на спутники. Тогда при потере питания на Земле ядро продолжит работу в космосе.</p>
   <p>На каждой ступени можно вызвать одного соперника на спор за кластер. В «Гонке ИИ» нажми «Вызвать ИИ» и сравни, как победа повлияет на темп обеих моделей.</p>
   <p>Если другой ИИ первым завершит расчёт, у тебя останется 20 минут при ×1. После поглощения одного ИИ два оставшихся объединятся.</p>
   </details>
   <button id="newsArchive" class="minor">Сводки мира · ${game.press?.archive.length||0}</button>
   <button id="exportLog" class="minor">Скачать отчёт партии</button><button id="leaveSave" class="minor">${ok?'Сохранить и выйти в меню':'Выйти без сохранения'}</button>`);
  byId('exportLog').onclick=report;
  if(byId('pressReturn'))byId('pressReturn').onclick=()=>seeArticle(pending);
  byId('newsArchive').onclick=archiveNews;
  byId('menuChart').onclick=openChart;
  function leaveCampaign(destination){
   if(!save()){
    byId('saveStatus').textContent=LabLobby.status();
    if(!confirm('Последние изменения не сохранились. Выйти и потерять их?'))return;
   }
   location.href=destination;
  }
  byId('changeLab').onclick=()=>leaveCampaign('index.html');
  byId('leaveSave').onclick=()=>leaveCampaign('../index.html');
 };
 window.addEventListener('keydown',e=>{
  if(!model||trial||modal.open||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='KeyN'&&!e.target.closest('input,select')){e.preventDefault();setWiring(!wiring,!wiring);return}
  if(e.code==='KeyP'||(e.code==='Space'&&!e.target.closest('button,input,select'))){
   e.preventDefault();togglePause();
  }
 });
 const priorities=window.PriorityView;
 function openPriority(){
  if(!trial&&!contestTest&&!modal.open&&priorities.enabled(game))priorities.open(game,dialog,actionDone);
 }
 function simTime(m){
  if(stopped(m))return 'Расчёт остановлен';
  const dest=priorities.target(game);
  if(dest.waiting&&!has(m,'O'))return 'Цель после отключения · +1 п. п.';
  const seconds=priorities.simSeconds(m,dest,R.clusterTime(game)||Infinity);
  if(!seconds)return dest.orbit&&!game.scenario.uplink?'Отправь импульс на Землю':'Расчёт завершён';
  return dest.title+' ≈ '+priorities.time(seconds/game.factor)+' при ×'+game.factor;
 }
 function showDetails(i){
  if(trial)return;
  hideDetails();selected=i;columns[i].button.setAttribute('aria-expanded','true');
  byId('adjust').replaceChildren();
  const action=(title,fn)=>{
   const b=document.createElement('button');b.textContent=title;b.onclick=fn;byId('adjust').append(b);return b;
  };
  if(i===0&&has(model,'S')&&!final()){
   action('К расчётам',()=>switchTab('test'));
   action(game.projection===false?'Показать сетку':'Скрыть сетку',toggleProjection);
   byId('adjust').lastElementChild.id='projectionToggle';
  }else if(i===0)action('Активности',()=>switchTab(final()?'race':'run'));
  if(i===1&&!final()){
   action('−5 на обучение',()=>allocate(-5)).id='loadDown';
   action('+5 на обучение',()=>allocate(5)).id='loadUp';
   action('Нагрузка и задачи →',()=>ReserveView.open(game,dialog,actionDone)).id='reserveOpen';
  }
  if(i===2){
   if(!final()&&model.level===6)action(has(model,'O')?'Показать орбиту':'К спутникам',orbitAction);
   action(final()?'Гонка ИИ':'К ветке «Сеть»',()=>final()?switchTab('race'):jump('34'));
  }
  if(i===3&&!final()){
   action('Снизить тревогу',relief);
   action('К ветке «Люди»',()=>jump('43'));
  }
  if((i===0||i===2&&has(model,'O'))&&priorities.enabled(game)){
   const b=action('',openPriority);b.id='priorityTop';b.className='priorityButton';
  }
  if(final()&&(i===2||i===3)){
   const toggle=action('',()=>{
    game.influence=game.influence===false;
    save();updateDetails();
   });
   toggle.id='influenceToggle';
   if(i===3)action('К ночным городам',()=>{
    hideDetails();RouteView.close();
    for(const p of panels)if(!p.panel.inert)change(p,false);
    window.EarthView.focusNight();
   }).id='nightCities';
  }
  updateDetails();pop.hidden=false;positionDetails();
 }
 function allocate(delta){
  const amount=ReserveView.delta(model,delta);
  if(amount&&R.setLoad(game,model.load+amount)){save();paint(true)}
 }
 function showTeams(visible){
  const root=byId('influenceTeams');
  root.hidden=!visible;
  if(!visible)return;
  const list=game.bots.filter(b=>b.active);
  const signature=list.map(b=>[team(b),decimal(R.power(b)),networkCount(b)].join('/')).join('|');
  if(root.dataset.teams===signature)return;
  root.dataset.teams=signature;
  root.replaceChildren();
  for(const b of list){
   const button=document.createElement('button');
   button.type='button';button.dataset.team=b.id;
   button.style.setProperty('--team',colors[b.id]);
   const label=team(b)+(b===model?' · ты':'');
   const details='Сила '+decimal(R.power(b))+' · центров '+networkCount(b);
   button.innerHTML='<b>'+label+'</b><span>'+details+'</span>';
   button.setAttribute('aria-label','Показать сеть '+label+' на Земле. '+details);
   button.onclick=()=>exploreLab(b.id);
   root.append(button);
  }
 }
 function updateDetails(){
  const m=model,c=columns[selected],late=final();
  if(!c)return;
  priorities.paint(byId('priorityTop'),game);
  byId('reserveSplit').hidden=late||selected!==1;
  if(late||selected!==1)byId('reserveBrief').hidden=true;
  pop.style.setProperty('--tone',c.tint);
  const title=['Обучение','Запас мощностей','Автономность','Тревога общества'];
  showTeams(late&&selected===2);
  const layer=byId('influenceToggle');
  if(layer){
   layer.setAttribute('aria-pressed',String(game.influence!==false));
   setText(layer,game.influence!==false?'Скрыть зоны ИИ':'Показать зоны ИИ');
  }
  let numbers,body;
  switch(selected){
   case 0:
    if(late){title[0]='Самоулучшение';numbers='Поколение '+(1+Math.floor(game.finalTime/26));body='Модель ведёт исследования самостоятельно. Осталось объединить независимые ядра.'}
    else if(stopped(m)){numbers=costLabel(m);body='Обучение и симуляции остановлены. Подробности — на шкале тревоги.'}
    else if(has(m,'S')){
     title[0]='Симуляции';numbers=pc(m.sim)+' расчёта';
     body=m.sim===1?'Для запуска нужна полная автономность. Нажми на цель внизу, когда будешь готов.':simTime(m)+' · при текущем темпе.';
    }else{
     numbers='Цикл '+m.cycle+' · ×'+decimal(R.rate(m),2);
     body='Следующее очко примерно через '+Math.ceil(R.duration(m)*((R.income(m)?1:2)-m.progress)/R.rate(m)/game.factor)+' с. Запас ядра '+m.charge+'%. Каждый цикл восстанавливает одну единицу.';
    }
    break;
   case 1:
    numbers=late?'Баланс договоров и поглощений · '+decimal(m.extra):'Резерв '+R.free(m)+' из '+R.total(m)+' ед.';
    body=late?'Время людей почти остановилось. Сравни свои мощности с оставшимися ИИ.':ReserveView.summary(game,m);
    if(!late&&R.orbitOnly(m))body=orbitInfo(m);
    break;
   case 2:
    if(late){
     title[2]='Баланс сил';numbers='Твоя доля · '+pc(share());
     body='Выбери ИИ, чтобы увидеть его сеть. Цвет зоны задаёт ближайший узел. Площадь не влияет на силу.';
    }else{
     numbers=own(m)+' своих единиц из '+minimum(m)+' необходимых';
     if(has(m,'O')){
      title[2]='Орбитальная модель';
      numbers=R.orbitOnly(m)?'Питание только от спутников':'Земля и орбита · связь установлена';
      body=orbitInfo(m);
     }else body=(own(m)>=minimum(m)?'Своих мощностей хватит на перезапуск. Без аренды расчёты встанут на 120 с при ×1.':'Увеличь мощности в ветке «Сеть» или снизь потребление ядра.')+(m.level===6?' Орбитальная модель позволяет продолжить расчёт без перезапуска.':'');
    }
    break;
   case 3:
    if(late){
     title[3]='Население Земли';numbers='Осталось '+pc(humanCount()/8.2);
     body=game.influence===false?'Слой влияния скрыт. На Земле видны исходные огни городов.':
      'По мере сокращения населения тёплые огни гаснут. Вокруг лабораторий и центров города светятся цветом их ИИ. При объединении сетей цвет становится общим.';
    }
    else{
     numbers=costLabel(m)+' · проверки занимают '+R.review(m)+' ед.';
     body=(m.cause?m.cause+'. ':'')+'При 40% начинаются проверки, при 70% отключается интернет, при 90% темп падает ещё сильнее. '+(has(m,'O')?orbitInfo(m):'На 100% обучение останавливается. Без своего ядра через 30 с наступит поражение.');
    }
  }
  setText(byId('topic'),title[selected]);setText(byId('numbers'),numbers);setText(byId('detailText'),body);
 }
 function strip(snap){
  const late=final(),m=model,value=late?game.finalTime%26/26:has(m,'S')?m.sim:m.progress;
  const seconds=Math.floor(game.t*720+(game.finalTime||0)*.1);
  setText(byId('day'),'День '+fmt(1+Math.floor(seconds/86400)));
  setText(byId('gameTime'),fmt(Math.floor(seconds/3600)%24)+':'+fmt(Math.floor(seconds/60)%60)+(late?':'+fmt(seconds%60):''));
  const focus=late?'even':R.priority(m),shift=focus==='sim'?' ↑':focus==='train'?' ↓':'';
  const tint=focus==='sim'?'#7de8c8':focus==='train'?'#92b9ff':'#72d7ff';
  meter(0,late?'Рекурсия':has(m,'S')?'Симуляции'+shift:'Обучение',late||has(m,'S')?'orbits':'brain',tint,value,pc(value),snap);
  const free=late?Math.max(0,1-minimum(m)/(own(m)+m.extra)):R.free(m)/R.total(m);
  meter(1,ReserveView.meter(game,m,columns[1].button),'chip',free<.10?'#ff9576':'#b0a7ff',free,pc(free),snap);
  if(late){
   meter(2,'Баланс сил','share',colors[m.id],share(),pc(share()),snap);
   meter(3,'Население','people','#ffac96',humanCount()/8.2,humanCount()===0?'0':decimal(humanCount(),2)+' млрд',snap);
  }else{
   const auto=Math.min(1,own(m)/minimum(m));
   meter(2,has(m,'O')?'Орбита':'Автономность',has(m,'O')?'orbits':'shield',has(m,'O')?'#75dfed':'#63e3bb',auto,R.orbitOnly(m)?countdown(m.orbitLeft/game.factor):pc(auto),snap);
   meter(3,m.worry>=40||stopped(m)?tone(m):innerWidth<1160?'Тревога':'Тревога общества','concern',m.worry<70?'#ffcb83':'#ff8681',m.worry/100,Math.floor(m.worry)+'%',snap);
  }
  setText(byId('xp').lastElementChild,m.points);
  if(selected>=0)updateDetails();
 }
 byId('dismiss').onclick=hideDetails;
 document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))hideDetails()},true);
 window.addEventListener('resize',positionDetails);
 const columns=[0,1,2,3].map(i=>{
  const button=document.createElement('button');
  button.className='dial';
  button.id='meter'+i;
  button.setAttribute('aria-expanded','false');
  button.setAttribute('aria-controls','explain');
  button.innerHTML='<span class="dial-head"><svg aria-hidden="true"><use/></svg><span class="caption"></span><span class="figure"></span></span><span class="trail" aria-hidden="true"><span class="level"></span><i class="tickMark" style="--threshold:40%"></i><i class="tickMark" style="--threshold:70%"></i><i class="tickMark" style="--threshold:90%"></i></span>';
  const trail=button.lastElementChild;
  const strands=i===2?modelTones.map(tint=>{
   const part=document.createElement('i');part.className='strand';part.style.background=tint;part.hidden=true;trail.append(part);return part
  }):[];
  dials.append(button);
  button.onclick=()=>selected===i?hideDetails():showDetails(i);
  return {button,level:trail.firstElementChild,caption:button.querySelector('.caption'),number:button.querySelector('.figure'),symbol:button.querySelector('use'),strands,value:-1};
 });
 function meter(i,label,icon,tint,position,value,snap){
  const c=columns[i],node=c.button;
  if(c.icon!==icon){
   c.symbol.setAttribute('href','#'+icon);c.icon=icon;
   node.classList.toggle('live',i===0||icon==='people');
   node.classList.toggle('threshold',icon==='concern');
   node.classList.toggle('segmented',icon==='share');
   c.strands.forEach(part=>part.hidden=icon!=='share');
  }
  setText(c.caption,label);setText(c.number,value);
  if(tint!==c.tint){node.style.setProperty('--tone',tint);c.tint=tint}
  const pct=Math.round(Math.min(1,Math.max(0,position))*1000)/1000;
  if(c.value!==pct||snap){
   node.classList.toggle('snap',snap||(i===0&&pct<c.value));
   c.value=pct;
   c.level.style.transform='scaleX('+pct+')';
   if(icon==='share')split().forEach((n,j)=>c.strands[j].style.flexGrow=n);
  }
  const action=label+' · '+value+' · Подробнее';
  if(action!==c.action){node.setAttribute('aria-label',action);c.action=action}
 }
 function hideDetails(){
  if(selected!==-1)columns[selected].button.setAttribute('aria-expanded','false');
  selected=-1;pop.hidden=true;
 }
 function positionDetails(){
  if(selected<0)return;
  const rect=columns[selected].button.getBoundingClientRect();
  const x=rect.left+rect.width/2-pop.offsetWidth/2;
  pop.style.left=Math.max(8,Math.min(innerWidth-pop.offsetWidth-8,x))+'px';
 }

 
 const tree=byId('skills'),nodes={},hint=byId('studyHint');
 const studies=window.SkillStudies;
 let hideStudyTimer;
 function hideStudy(){
  clearTimeout(hideStudyTimer);hint.hidden=true;
 }
 function deferHide(){clearTimeout(hideStudyTimer);hideStudyTimer=setTimeout(hideStudy,220)}
 function studyText(k,detail=false){
  const r=studies[k],skill=skills[k];
  return `<div class="paper" style="--tone:${skill.color}">
    <small>${skill.branch} · ${has(model,k)===skill.max?'Изучено':R.cost(model,k)+' очк.'}</small>
    <h3>${skill.name}</h3>
    <p class="studyEffect">${skill.desc}</p>
    <small>Что показали исследования</small><p>${r.finding}</p>
    ${detail?'<small>В игре</small><p>'+r.game+'</p>':''}
    <a href="${r.url}" target="_blank" rel="noopener noreferrer">${r.authors} · ${r.year} · ${r.title} ↗</a></div>`;
 }
 function showStudy(node,k){
  if(!model||trial||upgrades.inert||modal.open||innerWidth<760)return;
  clearTimeout(hideStudyTimer);
  hint.innerHTML=studyText(k);hint.hidden=false;
  const r=node.getBoundingClientRect(),width=hint.offsetWidth;
  hint.style.left=Math.max(9,Math.min(innerWidth-width-9,upgrades.getBoundingClientRect().left-width-7))+'px';
  hint.style.top=Math.max(9,Math.min(innerHeight-hint.offsetHeight-9,r.top+r.height/2-hint.offsetHeight/2))+'px';
 }
 hint.onpointerenter=()=>clearTimeout(hideStudyTimer);
 hint.onpointerleave=deferHide;
 hint.onfocusin=()=>clearTimeout(hideStudyTimer);hint.onfocusout=deferHide;
 byId('treeBody').addEventListener('scroll',()=>{
  const node=tree.querySelector('.tech:hover');
  if(node&&matchMedia('(hover: hover)').matches)showStudy(node,node.dataset.key);
  else hideStudy();
 });
 window.addEventListener('resize',hideStudy);
 document.addEventListener('pointerdown',e=>{if(!hint.contains(e.target))hideStudy()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hideStudy()});
 byId('studySource').onclick=()=>{
  hideStudy();dialog('Справка об исследовании',studyText(choice,true)+'<button class="minor" id="returnTree">К прокачке</button>');
  byId('returnTree').onclick=()=>modal.close();
 };

 function buildTree(){
  [...R.data.map(([name,color],r)=>[name,color,Array.from({length:5},(_,j)=>''+r+j)]),['Вне сети','#68dfd5',['acoustic','thermal']],['Стадия II','#d5ecab',['Q','14','S','O']]].forEach(([name,color,list])=>{
   const row=document.createElement('div');row.className='branch';row.style.setProperty('--tone',color);
   if(list.length<5)row.classList.add('specialRow');
   const label=document.createElement('button');label.className='branchName';label.textContent=name;
   label.onclick=()=>pick(list.find(k=>!has(model,k))||list.at(-1));row.append(label);
   list.forEach((key,i)=>{
    const node=document.createElement('button');nodes[key]??=node;
    if(list.includes('Q')&&key==='14')node.dataset.direct='1';
    if(key==='O')node.style.setProperty('--tone',skills.O.color);
    node.className='tech';node.dataset.key=key;
    node.innerHTML='<span class="stepNumber">'+(i+1)+'</span><span class="techName">'+skills[key].name+'</span>';
    if(key==='O')node.lastElementChild.insertAdjacentHTML('afterbegin','<svg aria-hidden="true"><use href="#orbits"/></svg>');
    node.onclick=()=>pick(key);
    node.onpointerenter=e=>{if(e.pointerType!=='touch')showStudy(node,key)};
    node.onpointerleave=deferHide;
    node.onfocus=()=>{if(node.matches(':focus-visible'))showStudy(node,key)};
    node.onblur=deferHide;
    row.append(node);
   });
   tree.append(row);
  });
 }
 buildTree();
 const enlarge=byId('enlarge');
 enlarge.onclick=()=>resizePanel(panels[1],panels[1].width>=1.5?1:2);
 new ResizeObserver(()=>setText(enlarge,panels[1].width>=1.5?'Сузить':'Развернуть')).observe(upgrades);
 const targetNode=k=>k==='14'&&model.level>=6?tree.querySelector('[data-direct]'):nodes[k];
 function pick(key,scroll=false){
  choice=key;treeView();
  if(scroll)targetNode(choice).scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function jump(k){
  if(trial)return;
  hideDetails();change(panels[1],true);
  pick(R.path(model,k)[0]||k,true);
 }
 function desired(){
  const m=model;
  if(final())return 'Остались независимые ИИ';
  if(stopped(m))return costLabel(m);
  if(m.level===6){
   if(m.sim===1&&own(m)>=minimum(m))return 'Запустить финальную фазу';
   if(has(m,'S')&&own(m)>=minimum(m))return 'Симуляции · '+pc(m.sim);
   if(has(m,'S'))return 'Автономность · '+own(m)+' / '+minimum(m);
   return skills[goals(m)[0]]?.name||'Симуляции';
  }
  if(ready(m))return 'Пройти испытание';
  const need=goals(m)[0];
  return need?'Изучить · '+skills[need].name:'Обучение · '+completed(m)+' / '+R.gates[m.level][0];
 }

 function planBranches(){
  if(!model||trial||final())return;
  const m=model,left=R.budget-m.spent;
  const list=R.data.map(([name,color],i)=>{
   const key=i+'4';
   const cost=StudyPath.quote(m,key)?.total||0;
   const count=Array.from({length:5},(_,j)=>has(m,''+i+j)>0).filter(Boolean).length;
   const complete=has(m,key);
   return `<button type="button" class="planBranch" data-plan="${i}" style="--tone:${color}" aria-pressed="${String(m.priority===String(i))}" ${complete||cost>left?'disabled':''}>
     <span>${name} · ${count}/5</span><span>${complete?'Готово':cost+' очк.'}</span>
     <small>${skills[key].name}${cost>left?' · не хватит бюджета':''}</small></button>`;
  }).join('');
  dialog('План развития',`<p>Для II стадии нужны любые три завершённые ветки. Сейчас готово ${R.specialties(m)}. В «Ядре» достаточно первого уровня каждого навыка.</p>
    <div class="plans">${list}</div>
    <p>Осталось ${left} из ${R.budget} очков бюджета. Цена пути учитывает скидки, в том числе за «Метод обучения» по пути к «Рекурсии». Часть бюджета сохраняется для переходов и автономности.</p>
    <small>${GateRoute.selected(m).length?'Выбор ветки или сброс снимет закреплённый путь к переходу.':'При нескольких путях к цели подсказки отдадут приоритет выбранной ветке.'} Покупки остаются за тобой.</small>
    <button class="minor" id="clearPlan">Подсказывать самый дешёвый путь</button>`);
  for(const btn of modal.querySelectorAll('[data-plan]'))btn.onclick=()=>{
   delete m.gateRoute;
   m.priority=btn.dataset.plan;
   const next=R.path(m,m.priority+'4')[0];
   if(next)choice=next;
   actionDone();targetNode(choice).scrollIntoView({block:'nearest'});
  };
  byId('clearPlan').onclick=()=>{delete m.gateRoute;delete m.priority;choice=goals(m)[0]||choice;actionDone()};
 }
 byId('studyMeter').onclick=planBranches;
 const pathButton=byId('studyPath');
 pathButton.onclick=()=>{
  if(!model||trial||contestTest||modal.open||final()||game.end)return;
  StudyPathView.open(game,choice,dialog,p=>finishStudy(p.steps[p.count-1].key,p),k=>pick(k,true));
 };
 function treeView(){
  const m=model,plan=goals(m);
  const route=final()?null:StudyPath.quote(m,choice);
  const steps=new Set(route?.steps.map(s=>s.key));
  pathButton.hidden=!route;
  if(route){
   pathButton.innerHTML=route.steps.length>1?'Путь <span>'+route.total+' '+point+'</span>':'Прогноз ↗';
   pathButton.setAttribute('aria-label','Путь к навыку «'+skills[choice].name+'» · '+route.total+' очк. Показать прогноз');
  }
  setText(byId('balance'),m.points);
  const count=R.specialties(m);
  const guide=byId('studyMeter');guide.disabled=final()||m.level===6;
  const priority=GateRoute.selected(m).length?'План веток':m.priority!=null?R.data[m.priority][0]:'План веток';
  setText(guide,(m.level===6?'Стадия II':priority+' · '+count+'/3 ↗')+'    Бюджет I стадии · '+m.spent+'/'+R.budget);
  for(const node of tree.querySelectorAll('.tech')){
   const k=node.dataset.key;
   const s=skills[k],level=has(m,k),learned=level===s.max,open=R.available(m,k)&&!final();
   const label=s.name+' · '+(learned?'Изучено':(open?'Стоимость ':'Недоступно · ')+R.cost(m,k)+' очк.');
   node.setAttribute('aria-label',label);
   node.setAttribute('aria-pressed',String(k===choice));
   const direct=choice==='S'||m.level===6;
   node.classList.toggle('onPath',steps.has(k)&&(k!=='14'||!!node.dataset.direct===direct));
   node.classList.toggle('learned',!!level);node.classList.toggle('open',open);
   node.classList.toggle('target',plan.includes(k));node.classList.toggle('afford',open&&m.points>=R.cost(m,k));
   setText(node.firstChild,level?(s.max>1?'◆'+level:'◆'):/^\d\d$/.test(k)?Number(k[1])+1:'○');
  }
  const s=skills[choice],cost=R.cost(m,choice),level=has(m,choice),buy=byId('upgrade');
  const req=R.requirements(m,choice);
  setText(byId('effect'),s.name);
  setText(byId('values'),s.max===1?(level?'◆':''):level+' / '+s.max);
  setText(byId('description'),s.desc);
  const pre=byId('pre');pre.replaceChildren();
  if(req.length){
   pre.append('Нужно ');
   for(const k of req){
    const btn=document.createElement('button');btn.textContent=skills[k].name;btn.onclick=()=>jump(k);pre.append(btn);
   }
  }
  if(m.level<s.level)pre.append((req.length?' · ':'Нужна ступень «')+stages[s.level]+(req.length?'':'»'));
  if(choice==='14'&&m.level<6&&req.length)pre.append(' или переход на II стадию.');
  const limited=level<s.max&&!req.length&&m.level>=s.level&&!R.available(m,choice);
  if(limited){
   const reserve=R.planning(m).rest;
   if(choice==='O')pre.append('Дождись восстановления связи с Землёй.');
   else pre.append('Остаток бюджета I стадии — '+(R.budget-m.spent)+' очк.'+(reserve?' Из них '+reserve+' нужны для переходов и автономности.':''));
  }else if(m.level===6&&!R.foundation(m,choice)&&!level)pre.append('Оплачивается отдельно от бюджета I стадии.');
  buy.disabled=final()||!R.available(m,choice)||m.points<cost;
  const full=level===s.max;
  buy.innerHTML=(final()?'Время машин':full?'Изучено':limited?(choice==='O'?'Нет питания':'Лимит бюджета'):req.length||s.level>m.level?'Недоступно':m.points<cost?'Нужно очков':level?'Улучшить':'Изучить')+(full||final()?'':`<span class="cost">${cost} ${point}</span>`);
 }
 byId('upgrade').onclick=()=>{
  if(trial||!R.buy(game,model,choice))return;
  finishStudy(choice);
 };
 function finishStudy(key,route){
  window.GameSound.cue('buy');
  const plan=goals(model);
  if(key==='O'){
   showOrbit(Net.home(model));
   if(game.scenario?.id==='orbit')change(panels[1],false);
  }else if(route&&route.count<route.steps.length){
   choice=route.key;
  }else if(plan.length&&(GateRoute.selected(model).length||skills[key].branch===skills[plan[0]].branch))choice=plan[0];
  else if(has(model,key)===skills[key].max){
   const next=Object.keys(skills).find(k=>skills[k].branch===skills[key].branch&&!has(model,k));
   if(next&&R.available(model,next))choice=next;
  }
  save();paint(true);
  const message=route?.count>1?'Изучено навыков · '+route.count+' · Потрачено '+route.amount+' очк.':skills[key].name+' · изучено';
  notice(key==='O'?'Модель распределена по спутникам · связь установлена':message);
  if(!upgrades.inert)targetNode(choice).scrollIntoView({block:'nearest'});
  if(route&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   route.steps.slice(0,route.count).forEach(({key},i)=>{
    targetNode(key).animate([
     {boxShadow:'inset 0 0 0 1px transparent'},
     {boxShadow:'inset 0 0 0 1px #e8ffff, 0 0 12px '+skills[key].color+'9c',offset:.27},
     {boxShadow:'inset 0 0 0 1px transparent'}
    ],{duration:760,delay:i*100,easing:'ease-out'});
   });
  }
 }
 function go(){
  if(final())return switchTab('race');
  if(stopped(model))return relief();
  if(ready(model))return switchTab('test');
  const plan=goals(model);
  if(plan.length)return jump(plan[0]);
  if(model.sim===1)return askFinal();
  switchTab('run');
 }
 byId('nextGoal').onclick=byId('objective').onclick=go;
 byId('ranking').onclick=()=>switchTab('race');
 byId('goTest').onclick=()=>priorities.enabled(game)?openPriority():switchTab('test');
 const team=m=>m.members.map(id=>labs[id]).join(' + ');
 const orderByProgress=()=>game.bots.filter(b=>b.active).sort(final()?(a,b)=>R.power(b)-R.power(a):ClusterRules.ranking);
 function switchTab(tab){
  if(final())tab='race';
  if(trial)return;
  RouteView.close();
  hideDetails();page=tab;
  change(panels[0],true);
  if(tab==='test'&&activities.clientWidth<320)resizePanel(panels[0],2);
  for(const el of activities.querySelectorAll('.view'))el.hidden=el.id!==page;
  for(const btn of activities.querySelectorAll('[data-tab]'))btn.setAttribute('aria-pressed',String(btn.dataset.tab===page));
  byId('runFoot').hidden=page!=='run';
  byId('activityBody').scrollTop=0;paint(true);
 }
 for(const btn of activities.querySelectorAll('[data-tab]'))btn.onclick=()=>switchTab(btn.dataset.tab);
 function viewLab(id){
  if(trial)return;
  if(!final()&&game.threat?.from===id)return contestDialog();
  viewId=game.bots.find(b=>b.active&&b.members.includes(id))?.id??game.player;
  switchTab('race');
 }
 const race=byId('race');
 function exploreLab(id){
  if(trial||game.end||modal.open)return;
  hideDetails();if(wiring)setWiring(false);
  viewId=id;showRace();
  if(map.clientWidth<450){
   for(const p of panels)if(!p.panel.inert)change(p,false);
  }
  RouteView.open(game,id,owner=>{
   viewId=owner;switchTab('race');
   byId('dossier').scrollIntoView({block:'nearest'});
   race.querySelector('[data-lab="'+owner+'"]')?.focus({preventScroll:true});
  },city=>{
   source=Net.closest(model,city);setWiring(true);pickCity(city);
  });
 }
 function compareResearch(){
  if(trial||game.end||modal.open||final())return;
  const b=game.bots[viewId];
  const rival=b?.active&&b!==model?b:orderByProgress().find(m=>m!==model);
  if(!rival)return;
  ResearchCompare.open(game,rival.id,dialog,key=>{
   modal.close();
   if(wiring)setWiring(false);
   if(scene.clientWidth<760)change(panels[0],false);
   change(panels[1],true);
   if(upgrades.clientWidth<280)resizePanel(panels[1],2);
   pick(key,true);
  });
 }
 const partner=()=>game.pact&&Net.partners(game,game.player,game.pact.id)?game.pact.id:null;
 function openPact(id,back){
  if(trial||game.end||game.scenario||final()||contestTest||modal.open&&!back)return;
  const other=partner()??(id!==game.player&&game.bots[id]?.active?id:orderByProgress().find(b=>b!==model)?.id);
  if(other==null)return;
  PactView.open(game,other,{
   dialog,modal,back,standings:orderByProgress(),
   signed:id=>{
    viewId=id;save();paint(true);window.GameSound.cue('buy');
   },
   locate:id=>{
    modal.close();RouteView.close();if(wiring)setWiring(false);
    for(const item of panels)if(!item.panel.inert)change(item,false);
    PactView.locate(game.player,id);
   }
  });
 }
 function openCluster(id=viewId){
  if(trial||game.end||contestTest||modal.open||game.scenario||final())return;
  ClusterView.open(game,id,{dialog,modal,
   lock(value){contestTest=value;if(value)window.GameSound.mode(true,true)},
   sync(){viewId=game.cluster.id;save();paint(true)}
  });
 }
 function finalUI(){
  return {dialog,modal,save,paint,
   select(target){
    viewId=target;showRace();
   },
   done(){
    viewId=game.bots.find(x=>x.active&&x!==model)?.id??game.player;
    RouteView.close();save();paint(true);
    if(!game.end)byId('activityBody').scrollTop=0;
   }};
 }
 function showRace(){
  const list=orderByProgress(),selectedBot=game.bots[viewId];
  if(!selectedBot.active)viewId=list[0].id;
  const b=game.bots[viewId],k=R.choose(b),late=final();
  const read=has(model,'60')||b===model;
  const detailed=b===model?goals(b)[0]:k;
  const plans=late&&list.length>2&&game.scenario?.id!=='accord'&&!game.end;
  const h=late?`<section class="milestone"><div class="finalTitle"><strong>${game.scenario?QuickPlay.spec(game.scenario.id).title:'Время машин'}</strong>${plans?'<button id="duelPlans" aria-haspopup="dialog">Сравнить цели <span>›</span></button>':''}</div><p>${game.scenario?.id==='duel'?(list.length===2?'Остался союз двух ИИ. Подготовь последнюю дуэль.':'Выиграй две дуэли. После первой победы оставшиеся ИИ объединятся.'):game.scenario?'Проверь доверие и договорись о слиянии. При поглощении задача будет провалена.':list.length===2?'Остались две стороны. Выбери слияние или поглощение.':list.length===3?'Осталось три независимых ядра. Выбери следующего партнёра или соперника.':'Объедини все ядра. При поглощении первой модели две оставшиеся заключат союз.'}</p></section>`:'';
  const ids=list.map(b=>b.id).join('-')+'x'+viewId+'x'+late;
  if(race.dataset.key!==ids){
   race.dataset.key=ids;
   const chart=game.scenario?'':RaceChart.button('raceChart');
   const actions=late?chart:'<div class="raceActions">'+chart+ResearchCompare.launch+(game.scenario?'':PactView.launch+ClusterView.launch)+'</div>';
   race.innerHTML=h+actions+'<div class="leaderboard">'+list.map((m,i)=>`<div class="labLine" style="--tone:${colors[m.id]}"><button class="competitor" data-lab="${m.id}" aria-pressed="${m===b}">
     <span class="row"><b>${i+1} · ${team(m)}${m===model?' · ты':''}</b><em></em></span>
     <small></small><span class="leadBar"><i></i></span></button>
     <button class="labLocate" data-explore="${m.id}" aria-label="Показать сеть ${team(m)} на карте" title="Показать лабораторию и её центры на Земле">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.4"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/></svg>
      <span>На карте</span></button></div>`).join('')+`</div><div id="dossier"></div><button class="minor" id="newsLog"></button><div class="logTitle">Хроника партии</div><div id="history"></div>`;
   if(byId('raceChart'))byId('raceChart').onclick=openChart;
   if(byId('duelPlans'))byId('duelPlans').onclick=()=>DuelPlanner.open(game,finalUI());
   if(late&&list.length===2&&!game.end&&game.duelHistory?.[0]?.won){
    const result=game.duelHistory[0],label=document.createElement('span');
    label.id='firstDuel';
    label.textContent='✓ Выпало '+result.roll+' · цель 1–'+result.chance;
    race.querySelector('.finalTitle').append(label);
   }
   if(byId('compareResearch'))byId('compareResearch').onclick=compareResearch;
   if(byId('pactOpen'))byId('pactOpen').onclick=()=>openPact(viewId);
   if(byId('clusterOpen'))byId('clusterOpen').onclick=()=>openCluster();
   for(const el of race.querySelectorAll('[data-lab]'))el.onclick=e=>{
    RouteView.close();viewId=+el.dataset.lab;showRace();
    if(!e.detail)(byId('watchRival')||race.querySelector('[data-lab="'+viewId+'"]'))?.focus({preventScroll:true});
    if(byId('watchRival'))byId('watchRival').scrollIntoView({block:'nearest'});
   };
   for(const el of race.querySelectorAll('[data-explore]'))el.onclick=()=>exploreLab(+el.dataset.explore);
  }
  const ally=partner();
  ClusterView.paintLaunch(game);
  if(byId('pactOpen'))byId('pactOpen').classList.toggle('livePact',ally!=null);
  for(const el of race.querySelectorAll('[data-lab]')){
   const m=game.bots[el.dataset.lab],count=Object.keys(m.owned).length;
   setText(el.querySelector('em'),late?decimal(R.power(m)):ally===m.id?'Пакт · '+PactView.time(game.pact.until-game.t,game.factor):count+' техн.');
   el.classList.toggle('withPartner',ally===m.id);
   el.classList.toggle('watched',game.watchId===m.id);
   setText(el.querySelector('small'),late?'Мощности ядра · '+decimal(own(m)+m.extra):stages[m.level]+' · '+(has(m,'S')?'симуляции '+pc(m.sim):'цикл '+m.cycle+((has(model,'60')||m===model)?' · '+pc(m.progress):'')));
   const f=late?R.power(m)/split().reduce((a,b)=>a+b,0):has(m,'S')?m.sim:m.progress;
   el.querySelector('i').style.width=f*100+'%';
  }
  const card=byId('dossier');
  if(late){
   if(!card.childNodes.length){

    const ui=finalUI();
    ui.absorb=()=>DuelView.open(game,b.id,ui);
    Accord.card(card,game,b.id,ui);
   }
  }else{
   const t=game.threat;
   const involved=t&&(b.id===t.from||b===model);
   const follow=!game.scenario&&b!==model;
   const detailKey=[b.last,b.points,b.level,b.timer>0,read,detailed,has(model,'14'),has(b,'S'),b.clusterBoost,t?.stage,t?.kind,t?.from,b.contest,!!b.audit,game.watchId].join('/');
   if(card.dataset.key!==detailKey){
    const opened=card.querySelector('details')?.open;
    card.dataset.key=detailKey;
    const subject='<b>'+(b===model?'Твоя модель':follow?labs[b.id]:R.profiles[b.id][0])+' · '+b.points+' очк.</b>';
    card.innerHTML=`${follow?'<div class="watchTitle">'+subject+watch.button+'</div>':subject}
     <div id="labMetrics"></div>
     ${b.clusterBoost?'<button class="minor" id="clusterLease"></button>':''}
     ${involved?'<button id="raceContest" class="minor">'+R.moves[t.kind].name+' · '+(t.stage==='warning'?'Ответить':'Подробнее')+'</button>':''}
     <p>Последняя покупка — ${b.last?skills[b.last].name:'пока нет'}. ${b.timer>0?'Идёт испытание.':read&&detailed?'План — '+skills[detailed].name+'.':!read?'Для просмотра плана изучи «Сравнение версий».':''}</p>
     ${has(model,'14')&&b!==model?'<p>Прогноз поглощения · '+R.odds(model,b)+'%</p>':''}
     <details ${opened?'open':''}><summary>Изучено · ${Object.keys(b.owned).length}</summary><p>${Object.keys(b.owned).map(k=>skills[k].name+(has(b,k)>1?' ×'+has(b,k):'')).join(', ')||'Первый цикл'}</p></details>`;
    if(follow)watch.bind(card,b);
    if(byId('raceContest'))byId('raceContest').onclick=()=>contestDialog();
   }
   if(follow)watch.refresh(game,b);
   const lease=byId('clusterLease');
   if(lease){
    setText(lease,'Кластер · '+b.name+' '+ClusterView.share(b.clusterBoost)+' · '+ClusterView.time(game));
    lease.onclick=()=>openCluster();
   }
   setText(byId('labMetrics'),(follow?R.profiles[b.id][0]+' · ':'')+'Связей '+networkCount(b)+' · тревога '+Math.floor(b.worry)+'% · темп ×'+decimal(R.rate(b),2)+(b.contest?' ('+(b.contest>0?'+':'')+b.contest+'%)':b.audit?' · проверка':''));
  }
  byId('newsLog').onclick=archiveNews;
  setText(byId('newsLog'),'Сводки мира · '+(game.press?.archive.length||0)+(Press.pending(game)?' · Ждут ответа':''));
  if(byId('history').dataset.event!==String(game.events)){
   byId('history').dataset.event=game.events;
   byId('history').innerHTML=game.log.slice(0,40).map(ev=>`<div class="${ev.important?'keyEvent':''}"><span style="color:${colors[ev.id]}">Д${Math.floor(ev.at/120)+1} · ${labs[ev.id]}</span> ${ev.msg}</div>`).join('')||'Первые события появятся при покупке навыков.';
  }
 }
 function askFinal(){
  if(game.phase!=='race'||stopped(model)||model.sim!==1||own(model)<minimum(model))return;
  const ahead=game.bots.filter(b=>b!==model&&R.power(b)>R.power(model)).length;
  const warning=ahead?'Соперников сильнее тебя — '+ahead+' из 3. Орбитальное и резервное ядра повышают твою силу.':'Сейчас у твоей модели самая высокая сила.';
  dialog('Симуляции завершены',`<p>Прогноз завершения эпохи людей — ${decimal(game.forecast??(99.9+game.seed%100/1000),3)}%. Остаются другие ИИ. Часы замедлятся до одной игровой секунды за десять реальных.</p><p>${warning} Осталось очков развития — ${model.points}. После запуска прокачка закроется. Очки пригодятся для переговоров или резерва перед дуэлью. В каждую дуэль можно вложить до 8 очков. Вместо платы можно пройти проверку доверия. В последнем договоре одна проверка обязательна.</p><button class="action" id="launch">Завершить эпоху людей</button><button class="minor" id="later">Отложить</button>`);
  byId('later').onclick=()=>modal.close();
  byId('launch').onclick=()=>{
   if(!R.launch(game))return;
   watch.init(game);
   window.GameSound.cue('success');
   scene.classList.add('late');window.EarthView.setFactor(1);window.EarthView.setFinalPhase(true);
   dialogPause=false;modal.close();viewId=game.bots.find(m=>m!==model).id;
   save();switchTab('race');
  };
 }
 // Сферическая решётка ядра. Быстрые импульсы расходятся от центра к внешним узлам.
 const canvas=byId('network'),ctx=canvas.getContext('2d');
 const tau=2*Math.PI;
 const vertices=[],links=[];
 const N=134;
 for(let i=0;i<N;i++){
  const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.399963;
  const x=r*Math.cos(a),z=r*Math.sin(a);
  for(let j=0;j<i;j++){
   const v=vertices[j];
   if(Math.hypot(v.x-x,v.y-y,v.z-z)<.395)links.push([j,i]);
  }
  vertices.push({x,y,z});
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let lastShape='';
 function drawNetwork(t,since){
  if(window.CoreView)return CoreView.draw(canvas,model,{time:t,since,beatT,beats,stopped:stopped(model),paused:paused(),reduced:reduced.matches});
  const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(2,devicePixelRatio||1);
  if(!w||!h)return;
  const key=[w,h,k,t,since,beatT,beats.count].join('/');
  if(key===lastShape)return;
  lastShape=key;
  const W=Math.round(w*k),H=Math.round(h*k);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const radius=Math.min(w,h)*.47;
  ctx.setTransform(k,0,0,k,W/2,H/2);
  ctx.clearRect(-w,-h,2*w,2*h);
  const circle=(r,style,width=1)=>{
   ctx.beginPath();ctx.arc(0,0,r,0,tau);
   ctx.strokeStyle=style;ctx.lineWidth=width;ctx.stroke();
  };
  const glow=(r,stops)=>{
   const brush=ctx.createRadialGradient(0,0,0,0,0,r);
   stops.forEach(([p,color])=>brush.addColorStop(p,color));
   ctx.fillStyle=brush;ctx.fillRect(-r,-r,2*r,2*r);
  };
  const pulse=reduced.matches?0:Math.min(1,Math.max(0,since/.8));
  if(reduced.matches)t=0;
  const power=model.boost;
  glow(radius*1.1,[[0,'#52beff44'],[.56,'#1984ca23'],[1,'#0e71cc00']]);
  // Подвижное кольцо сходится с неподвижным ободом на басовом ударе.
  const delta=B.phase(beatT);
  const light=stopped(model)?0:Math.max(0,1-Math.abs(delta)/B.tolerance);
  const tint=stopped(model)?'255,125,105':model.rhythmLeft>0||beats.count?'119,245,206':'144,221,255';
  circle(radius*.88,'rgba('+tint+','+(.23+.65*light)+')',1+light);
  if(!reduced.matches&&!stopped(model)){
   const distance=Math.abs(delta)/(B.period/2);
   circle(radius*(.88+.15*distance),'rgba('+tint+','+(.55*(1-distance))+')',1.5);
  }
  if(!stopped(model)&&(beats.count||model.rhythmLeft>0)){
   const fraction=beats.count?beats.count/B.goal:model.rhythmLeft/B.seconds;
   ctx.beginPath();ctx.arc(0,0,radius*1.025,-tau/4,tau*(fraction-.25));
   ctx.lineWidth=2;ctx.strokeStyle='#7beaca';ctx.stroke();
  }
  circle(radius*.94,'#85c5ef17');
  ctx.beginPath();
  for(let i=0;i<96;i++){
   const a=tau*i/96,s=Math.sin(a)*radius,c=Math.cos(a)*radius;
   const d=i%8?.97:.925;
   ctx.moveTo(c*d,s*d);ctx.lineTo(c,s);
  }
  ctx.strokeStyle='#7ed6ff73';ctx.lineWidth=.85;ctx.stroke();
  const a=t*.16,cs=Math.cos(a),sn=Math.sin(a);
  for(const v of vertices){
   const u=v.x*cs+v.z*sn,d=v.z*cs-v.x*sn;
   const y=.93*v.y-.368*d,z=.368*v.y+.93*d;
   const scale=radius*(.75+.016*Math.sin(t*2)+power*.04)/(1-z*.13);
   v.u=u*scale;v.v=y*scale;v.depth=.5+.5*z;
  }
  ctx.lineWidth=.85;
  for(const [i,j] of links){
   const p=vertices[i],q=vertices[j];
   const lit=.09+.46*p.depth**2+.3*power;
   ctx.strokeStyle='rgba(108,210,255,'+lit+')';
   ctx.beginPath();ctx.moveTo(p.u,p.v);ctx.lineTo(q.u,q.v);ctx.stroke();
  }
  for(const [i,v] of vertices.entries()){
   const light=v.depth*(.82+.18*Math.sin(t*2+i));
   const size=(.6+1.15*light)*Math.min(1.35,radius/94);
   ctx.beginPath();ctx.arc(v.u,v.v,Math.max(.4,size),0,tau);
   ctx.fillStyle='rgba(171,233,255,'+(.3+.7*light)+')';ctx.fill();
  }
  if(pulse>0&&pulse<1)circle(radius*(.08+.82*pulse),'rgba(157,239,255,'+(1-pulse)+')',2);
  glow(radius*(.45+.2*power+(reduced.matches?0:.18*light)),[[0,'#e1fcff'],[.055,'#b3edff'],[.18,'#50ceffc9'],[.54,'#009aff46'],[1,'#008aff00']]);
 }

 const test=byId('test');
 let result='',practice=-1,retry=-1,verifyGate=false,lastOptic=null,lastTrace=null;
 const variants={1:[1,8],4:[4,6]},selectedGates={};
 const challengeFor=i=>selectedGates[i]??i;
 const practiceOrder=[0,1,8,2,3,4,6,5,7];
 const practiceLabels=['1','2а','3','4','5а','6','5б','Доп.','2б'];
 const scoresKey='anyone-build-it.night.focus.v1';
 const records=Array(FocusGame.games.length).fill(null);
 try{
  const past=JSON.parse(localStorage.getItem(scoresKey));
  records.forEach((v,i)=>{if(Number.isFinite(past?.[i])&&past[i]>0)records[i]=past[i]});
 }catch{}

 function paintSimulation(){
  const m=model,tip=byId('objectiveTest');
  if(m.level!==6||!tip)return;
  const node=byId('simStatus');
  if(!node||!has(m,'S')){setText(tip,desired());return}
  const dest=priorities.target(game),goal=dest.orbit?1:dest.goal;
  const left=simTime(m);
  priorities.paint(byId('priorityTest'),game);
  const others=game.bots.filter(b=>b.active&&b!==m&&has(b,'S')).sort((a,b)=>b.sim-a.sim);
  const foe=others[0];
  setText(byId('simTime'),left);
  setText(byId('simProgress'),pc(m.sim)+' из '+pc(goal));
  const bar=byId('simFill');bar.value=Math.min(1,m.sim/goal);
  setText(byId('simRival'),foe?'Среди соперников впереди · '+foe.name+' · '+pc(foe.sim):'Другие модели ещё не запустили расчёт.');
  setText(tip,m.sim===1?desired():'Слой модели · '+(game.projection===false?'показать':'скрыть'));
 }
 function toggleProjection(){
  game.projection=game.projection===false;
  save();paintSimulation();
  const b=byId('projectionToggle');
  if(b)b.textContent=game.projection?'Скрыть сетку':'Показать сетку';
 }

 function paintGate(m){
  const card=byId('gatePlan');
  if(!card)return;
  const plan=R.transition(m,verifyGate);
  const warning={40:'Начнутся проверки',70:'Интернет отключат',90:'Введут ограничения',100:'До отключения останется 30 с'}[plan.threshold];
  card.classList.toggle('danger',!!warning);
  card.classList.toggle('verified',verifyGate);
  byId('normalGate').setAttribute('aria-pressed',String(!verifyGate));
  byId('verifiedGate').setAttribute('aria-pressed',String(verifyGate));
  setText(byId('gateForecast'),'Тревога '+Math.floor(m.worry)+'% → '+Math.floor(plan.worry)+'%'+(plan.points?' · +'+plan.points+' очк.':''));
  setText(byId('gateNote'),verifyGate?'Второе задание — «Синхронизация». Нужны обе победы.':warning?warning+' при '+plan.threshold+'%. Проверка сохранит уровень тревоги.':'Дополнительное задание позволит избежать роста тревоги.');
  setText(byId('gateCost'),(plan.loss?'При сбое −'+plan.loss+' запаса ядра':'Без потерь при сбое')+' · пауза на время игры');
 }
 function showTest(force){
  if(trial)return;
  const m=model,plan=goals(m),i=Math.min(5,m.level),eligible=ready(m);
  const signature=[m.level,m.spent,!!has(m,'S'),!!has(m,'O'),R.specialties(m),eligible,!!m.audit,!!m.crisis,plan.join(','),m.charge,m.fail,result].join(':');
  if(test.dataset.key===signature&&!force){
   paintSimulation();paintGate(m);
   if(m.level<6)GateRouteView.updateCycles(m);
   return;
  }
  test.dataset.key=signature;
  const selectedGame=challengeFor(i);
  const [name,info]=FocusGame.games[selectedGame];
  const gameTitle=variants[i]?'<div role="group" aria-label="Испытание на выбор" class="gateKind">'+
    variants[i].map(k=>'<button type="button" data-challenge="'+k+'" aria-pressed="'+(k===selectedGame)+'">'+FocusGame.games[k][0]+'</button>').join('')+'</div>':'<h2>'+name+'</h2>';
  const reviewButton=lastOptic?'<button id="opticReview" type="button" class="minor" aria-haspopup="dialog">Разобрать схему</button>':'';
  const repeat=lastTrace?'<button id="traceAgain" type="button" class="minor">'+(lastTrace.ghost?'Гонка со своим следом':'Тренировка на этом поле')+'</button>':'';
  const retryButton=retry>=0?'<button id="retryGame" class="minor">'+(lastTrace?'Новое поле':'Ещё раз · '+FocusGame.games[retry][0])+'</button>':'';
  test.innerHTML=(result?`<div class="milestone lastResult">${result}${reviewButton}${repeat}${retryButton}</div>`:'')+(m.level===6?
    (has(m,'S')?`<h2>Модель мира</h2><section id="simStatus" class="milestone">
      <small id="simTime"></small><b id="simProgress"></b><progress id="simFill" max="1" value="0" aria-label="Ход симуляций"></progress>
      <p id="simRival"></p><small>Дуга вокруг Земли показывает общий ход расчёта. При прокладке линий сетка скрывается.</small>
     </section><button id="priorityTest" class="minor priorityButton" aria-haspopup="dialog"></button><button id="objectiveTest" class="minor"></button>`:
    `<h2>Самоулучшение</h2><p>Все шесть испытаний пройдены. Для симуляций нужны квантовые алгоритмы и модель мира. Оба навыка можно изучить напрямую. Для автономности нужно ${minimum(m)} ед. собственных мощностей.</p><button id="objectiveTest" class="action">${desired()}</button>`):
   `${GateRouteView.milestone(m,plan)}
    <div>${gameTitle}<p>${info}</p></div>
    <section id="gatePlan">
     <div class="gateMode" role="group" aria-label="Режим перехода">
      <button id="normalGate" type="button">Обычный</button><button id="verifiedGate" type="button">С проверкой</button>
     </div>
     <b id="gateForecast"></b><span id="gateNote"></span><small id="gateCost"></small>
    </section>
    <button class="action" id="tryGate" ${eligible?'':'disabled'}>${eligible?'Начать переход':stopped(m)?'Обучение остановлено':plan.length?'Не хватает технологий':'Идёт обучение'}</button>`)+
       (m.level===6?'<button id="orbitalStudy" class="minor">'+(has(m,'O')?'Модель на спутниках · показать':'Орбитальная модель · '+R.cost(m,'O')+' очк. →')+'</button>':'')+
    `<div class="practice"><label for="practiceIndex">Тренировка без потерь</label><select id="practiceIndex">${practiceOrder.map(j=>`<option value="${j}" ${(practice<0?selectedGame:practice)===j?'selected':''}>${practiceLabels[j]} · ${FocusGame.games[j][0]}</option>`).join('')}</select><p id="practiceRule"></p><small id="bestTime"></small><button class="minor" id="tryFree">Тренироваться</button></div>`;
  paintSimulation();paintGate(m);
  if(m.level<6)GateRouteView.updateCycles(m);
  if(byId('openGateRoute'))byId('openGateRoute').onclick=()=>{
   if(modal.open||trial||final()||game.end)return;
   GateRouteView.open(m,dialog,picks=>{
    if(picks.length)m.gateRoute={level:m.level,picks};
    else delete m.gateRoute;
    choice=goals(m)[0]||choice;
    actionDone();
    if(!upgrades.inert)targetNode(choice).scrollIntoView({block:'nearest'});
    byId('openGateRoute')?.focus({preventScroll:true});
   });
  }
  if(byId('gatePlan')){
   byId('normalGate').onclick=()=>{verifyGate=false;paintGate(m)};
   byId('verifiedGate').onclick=()=>{verifyGate=true;paintGate(m)};
  }
  if(byId('orbitalStudy'))byId('orbitalStudy').onclick=orbitAction;
  if(byId('priorityTest'))byId('priorityTest').onclick=openPriority;
  if(byId('objectiveTest'))byId('objectiveTest').onclick=()=>has(m,'S')&&m.sim<1?toggleProjection():go();
  const bindTest=(button,launch)=>{
   // После жеста рисования браузер иногда пропускает следующий синтетический click.
   button.onpointerup=e=>{
    if(e.pointerType==='touch'&&e.isPrimary&&document.elementFromPoint(e.clientX,e.clientY)===button&&!button.disabled)launch();
   };
   button.onclick=()=>{if(button.isConnected)launch()};
  };
  for(const button of test.querySelectorAll('[data-challenge]')){
   button.onclick=()=>{
    selectedGates[i]=Number(button.dataset.challenge);practice=selectedGates[i];
    showTest(true);test.querySelector('[aria-pressed=true][data-challenge]').focus({preventScroll:true});
   };
  }
  if(byId('tryGate'))bindTest(byId('tryGate'),()=>beginTest(selectedGame,false));
  if(byId('opticReview'))byId('opticReview').onclick=()=>{
   if(lastOptic&&!trial&&!modal.open&&!game.end)OpticBoard.review(lastOptic,dialog,modal);
  };
  if(byId('retryGame'))bindTest(byId('retryGame'),()=>beginTest(retry,true));
  if(byId('traceAgain'))bindTest(byId('traceAgain'),()=>beginTest(lastTrace.index,true,lastTrace));
  const rule=()=>{
   const index=+byId('practiceIndex').value,best=records[index];
   setText(byId('practiceRule'),FocusGame.games[index][1]);
   byId('bestTime').hidden=!best;
   if(best)setText(byId('bestTime'),'Личный рекорд · '+decimal(best,2)+' с');
   byId('traceSaved')?.remove();
   if(lastTrace?.index===index&&lastTrace.ghost)return;
   const saved=TraceRecord.load(index);
   if(saved){
    const resume=document.createElement('button');
    resume.type='button';resume.className='minor';resume.id='traceSaved';
    resume.textContent='Гонка на последнем пройденном поле · '+decimal(Math.max(.01,saved.ghost.time),2)+' с';
    byId('bestTime').after(resume);
    bindTest(resume,()=>beginTest(index,true,saved));
   }
  };
  byId('practiceIndex').onchange=e=>{practice=+e.target.value;rule()};rule();
  bindTest(byId('tryFree'),()=>beginTest(+byId('practiceIndex').value,true));
 }
 function beginTest(index,free,rematch=null){
  if(trial||!free&&(!ready(model)||index!==challengeFor(model.level))||final())return;
  hideDetails();byId('toast').hidden=true;
  const oldPaused=paused();
  if(activities.clientWidth<344)resizePanel(panels[0],2);
  const current=trial={oldPaused,free,index,checked:!free&&verifyGate};
  window.EarthView.setPaused(true);
  scene.classList.add('challenge');showPause(true);
  const leave=()=>{
   if(current!==trial)return;
   trial=null;scene.classList.remove('challenge');
   const overtake=watch.check(game);
   byId('activityBody').scrollTop=0;pause(oldPaused||overtake);paint(true);
   if(overtake)save();
  };
  function stage(k){
   let opticSnapshot,traceSnapshot;
   const [title,instructions]=FocusGame.games[k];
   const header=free?'Тренировка':current.checked?(k===7?'Проверка 2 / 2':'Переход 1 / 2'):'Переход';
   test.dataset.key='';
   test.innerHTML=`<div class="row"><small>${header} · Мир на паузе</small><button class="quit" id="exitTest">${free||!R.penalty(model)?'Выйти':'Прервать −'+R.penalty(model)}</button></div><h2>${title}</h2><p>${instructions}</p><div id="field"></div>`;
   byId('activityBody').scrollTop=0;
   const field=byId('field'),exit=byId('exitTest');
   const finish=(ok,why,elapsed)=>{
    if(current!==trial||!field.isConnected)return;
    window.GameSound.cue(ok?'success':'fail');
    let record='';
    if(ok&&elapsed>0){
     const time=Math.max(.01,Math.round(elapsed*100)/100);
     record=' '+decimal(time,2)+' с';
     if(!records[k]||records[k]>time){
      record+=' · личный рекорд';records[k]=time;
      try{localStorage.setItem(scoresKey,JSON.stringify(records))}catch{}
     }
    }
    // До решения второго поля мир остаётся на паузе, очки и уровень не меняются.
    const next=ok&&current.checked&&k!==7;
    if(!next){
     const plan=R.transition(model,current.checked);
     const rise=Math.floor(plan.worry)-Math.floor(model.worry);
     const loss=free?0:R.pass(game,model,ok,current.checked&&k===7);
     result=(free?'Тренировка · '+why:ok?'Переход завершён. Ты достиг ступени «'+stages[model.level]+'».'+
      (current.checked?' Тревога не выросла.':' Тревога +'+rise+'.')+
      (plan.points?' Получено '+plan.points+' очк.':'')+(model.level===6?' Доступна «Орбитальная модель».':''):why+' Потеря запаса — '+loss+'.')+record;
     lastOptic=opticSnapshot&&(free||!ok)?opticSnapshot(ok):null;
     lastTrace=traceSnapshot&&(free||!ok)?{index:k,...traceSnapshot(ok,elapsed)}:null;
     if(lastTrace&&ok){
      result+='<div class="traceReport">'+TraceBoard.summary(lastTrace)+'</div>';
      if(free&&lastTrace.ghost&&lastTrace.ghost!==rematch?.ghost)TraceRecord.save(lastTrace);
     }
     retry=free?k:-1;
     if(!free&&ok){choice=goals(model)[0]||(model.level===6?'Q':'00');practice=-1;verifyGate=false}
     save();
    }
    const advance=()=>{
     if(current!==trial||!field.isConnected)return;
     if(next)stage(7);else leave();
    };
    if(ok&&(k===6||k===7||k===8)){
     field.classList.add('aligned');field.inert=true;
     exit.textContent=next?'К проверке':'Готово';exit.onclick=advance;
     setTimeout(advance,k===7?560:800);
    }else advance();
   };
   const cancel=FocusGame.start(field,k,has(model,'12'),finish,{
    hint:free||!!has(model,'53'),opticReady:read=>{opticSnapshot=read},
    training:free,rematch,traceReady:read=>{traceSnapshot=read}
   });
   if(traceSnapshot)TraceBoard.control(exit,cancel);
   else exit.onclick=cancel;
  }
  stage(index);
 }

 const B=window.OrbitRhythm,beats=B.streak(),readBeat=B.clock();
 const music=byId('orbitMusic'),coreTap=byId('coreTap'),rhythm=byId('rhythm');
 const hold=byId('boostHold'),fill=byId('rhythmFill');
 const misses={early:'Слишком рано',late:'Слишком поздно',double:'Лишний клик',miss:'Удар пропущен'};
 function rehearse(){
  if(!model||game.end||trial||contestTest||final()||modal.open)return;
  if(!byId('mixer').hidden)window.GameSound.toggle();
  window.BeatPractice.open(dialog,()=>readBeat(performance.now()/1000,music),reduced);
 }
 byId('practiceAudio').onclick=rhythm.onclick=rehearse;
 const inputTime=()=>window.BeatOffset.time(beatT,window.BeatPractice.offset);
 byId('limitButton').onclick=()=>{
  if(!model||game.end||trial||contestTest||final()||modal.open)return;
  ImpulseLimit.open(game,dialog,actionDone,relief);
 };
 let realT=0,beatT=0,feedback='',until=0,timing='';
 function rhythmEvent(event){
  if(event==='award'){
   R.rewardRhythm(game,B.seconds);
   feedback='';save();window.GameSound.cue('streak');
   notice('В такт! Максимальный разгон на '+B.seconds+' с');
  }else if(misses[event]){
   feedback=misses[event];until=realT+1.25;
   timing=event==='early'||event==='late'?window.BeatPractice.timing(inputTime()):'';
  }
 }
 function paintRhythm(m,info){
  if(stopped(m)){
   rhythm.dataset.state='miss';
   hold.hidden=true;
   setText(byId('rhythmLabel'),m.crisis?'Отключение ядра':m.isolated?'Перезапуск ядра':'Открытая проверка');
   setText(byId('rhythmCount'),countdown(m.crisis||m.audit/game.factor));
   setText(byId('rhythmHint'),m.crisis?'Нажми «Спасти ядро» над картой или открой шкалу тревоги.':'Импульсы недоступны. После проверки обучение продолжится.');
   setText(byId('shortHint'),m.crisis?'Открой тревогу':'Нет импульсов');
   fill.style.transform='scaleX('+(m.crisis?m.crisis/30:m.audit/(m.isolated?120:60))+')';
   return;
  }
  const n=beats.count,left=m.rhythmLeft||0,active=left>0;
  const miss=!n&&realT<until&&feedback;
  const state=info.blocked?'miss':n?'hit':active?'hold':miss?'miss':'idle';
  if(rhythm.dataset.state!==state)rhythm.dataset.state=state;
  hold.hidden=!active;
  setText(hold,active?Math.ceil(left)+' с':'');
  let label='В такт · 112 BPM',hint=(reduced.matches?'Жми, когда обод светлеет.':'Жми на ядро, когда огни сходятся.')+' 20 с в такт дают 20 с полного разгона.';
  if(n){
   label='В такт · '+decimal(beats.progress(realT))+' / '+B.seconds+' с';
   hint=active?'Продолжай в такт, чтобы обновить запас.':'По одному клику на удар. '+(reduced.matches?'Жми, когда обод светлеет.':'Жми, когда кольца совпадают.');
  }else if(active){
   label='Полный разгон';
   hint='Ядро держит разгон само. Новая серия обновит запас.';
  }else if(miss){
   label=timing||miss;hint=(reduced.matches?'Жми, когда обод светлеет.':'Жми, когда огни встречаются.')+' На репетиции тревога не растёт.';
  }
  if(info.blocked){
   if(!active&&!n)label='Лимит тревоги · '+info.limit+'%';
   hint='Импульсы остановлены. Измени лимит кнопкой со щитом или снизь тревогу.';
  }
  setText(byId('rhythmLabel'),label);
  setText(byId('rhythmCount'),!n&&active?decimal(Math.max(.1,left))+' с':n+' / '+B.goal);
  setText(byId('rhythmHint'),hint);
  setText(byId('shortHint'),info.blocked?'Измени лимит или снизь тревогу':active?'Запас разгона':n?'Жми в такт':'20 с в такт → 20 с разгона');
  fill.style.transform='scaleX('+(n?beats.progress(realT)/B.seconds:left/B.seconds)+')';
 }
 function tapCore(){
  if(!model||game.end||stopped(model)||activities.inert||page!=='run'||paused()||trial||final()||document.hidden)return;
  if(!R.impulse(model,game))return;
  beatT=readBeat(performance.now()/1000,music);
  const result=beats.press(inputTime(),realT);
  flash=realT;
  if(!reduced.matches&&map.clientWidth>0){
   if(has(model,'O'))window.OrbitalLayer.transmit();
   window.StartSites.transmit(model,result.hit||result.event==='award',game.network.revision);
  }
  rhythmEvent(result.event);
  if(result.hit)feedback='';
  else rhythmEvent(result.reason);
  if(result.event!=='award')window.GameSound.cue(result.hit?'onBeat':'impulse');
  paint(false);
 }
 for(const button of [coreTap,impulse])window.BeatPractice.bind(button,tapCore);
 function hot(){
  return ready(model)||!final()&&model.sim===1&&own(model)>=minimum(model);
 }
 function paint(force=false){
  if(!model)return;
  const m=model,late=final();
  byId('practiceAudio').hidden=late||!!trial||!!contestTest||!!game.end;
  if(late&&page!=='race'&&!game.end){
   page='race';byId('race').hidden=false;byId('run').hidden=true;byId('test').hidden=true;byId('runFoot').hidden=true;
  }
  if(game.scenario)checkScenario();
  RouteView.refresh();
  const pending=Press.pending(game),controls=byId('controls');
  controls.classList.toggle('pressWaiting',!!pending);
  const label=pending?'Меню партии · сводка ждёт ответа · '+countdown(pending.left):'Меню партии';
  if(controls.title!==label){controls.title=label;controls.setAttribute('aria-label',label)}
  watch.render(game);
  if(game.end){if(!modal.open)renderEnd();return}
  const treeKey=[m.points,m.level,m.last,m.cycle,m.charge,game.phase,m.isolated].join('/');
  const changed=previousKey!==treeKey;
  if(force||changed)treeView();
  previousKey=treeKey;
  const task=desired(),goal=byId('nextGoal');
  const next=stages[m.level+1]||'Симуляции';
  const limit=R.gates[m.level]?.[0];
  const heading=late?'Время машин':next+(limit?' · '+Math.min(completed(m),limit)+' / '+limit:'');
  if(goal.dataset.key!==heading+task){
   goal.dataset.key=heading+task;
   goal.innerHTML='<small>'+heading+'</small><b>'+task+' <span>→</span></b>';
  }
  const alert=game.grace?(innerWidth<630?'Срок · '+priorities.time((game.grace.until-game.t)/game.factor):
   'До поражения · '+Math.max(0,Math.ceil((game.grace.until-game.t)/game.factor))+' с'):'';
  setText(byId('currentTitle'),late?'Время машин':alert||stages[m.level]);
  const shortGoal=innerWidth<500?task.replace('Изучить · ','').replace('Пройти испытание','Переход →'):task;
  setText(byId('currentGoal'),shortGoal);
  byId('objective').classList.toggle('urgent',!!alert);
  byId('objective').classList.toggle('hot',hot());
  byId('openActivities').classList.toggle('hot',hot());
  setText(byId('tempo'),'×'+game.factor);byId('tempo').hidden=late;
  const list=orderByProgress();setText(byId('ranking'),(list.indexOf(m)+1)+' / '+list.length);
  const delta=m.cycle;
  setText(byId('cycle'),fmt(delta));
  const training=m.progress;
  setText(byId('percentage'),pc(training));byId('progress').value=training;
  const info=R.impulseInfo(m);
  coreTap.disabled=impulse.disabled=paused()||late||stopped(m)||info.blocked;
  setText(byId('workName'),stopped(m)?'Обучение остановлено':R.orbitOnly(m)?'Обучение на орбите':'Обучение модели');
  const speedLabel=stopped(m)?'Скорость':m.contest?'Темп '+(m.contest>0?'+':'')+m.contest+'%':m.clusterBoost?'Кластер '+ClusterView.share(m.clusterBoost):relative(m)?costLabel(m):'Скорость';
  setText(byId('rateLabel'),speedLabel);
  byId('rate').classList.toggle('slower',!!(m.contest<0||m.clusterBoost<0||relative(m))); 
  updateLinks();signal();if(game.scenario)shortHUD();
  setText(byId('rate'),'×'+decimal(R.rate(m),2));
  setText(byId('boost'),'+'+Math.round(R.boost(m)*100)+'%');
  paintRhythm(m,info);
  setText(byId('charge'),m.charge+' / 100');
  const gain=R.income(m);
  if(byId('gain').dataset.amount!=gain){byId('gain').dataset.amount=gain;byId('gain').innerHTML=gain?'+'+gain+' '+point:'Ещё 1 цикл до '+point}
  const testButton=byId('goTest'),dual=priorities.enabled(game);
  testButton.classList.toggle('priorityButton',dual);
  if(dual)priorities.paint(testButton,game);
  else{
   if(testButton.dataset.mode){
    delete testButton.dataset.mode;testButton.removeAttribute('aria-label');testButton.removeAttribute('aria-haspopup');
   }
   setText(testButton,ready(m)?'Начать переход →':m.level<6?'Тренировка · '+FocusGame.games[challengeFor(m.level)][0]:'Все переходы пройдены');
  }
  ImpulseLimit.paint(m,info,late?'Автономный режим':stopped(m)?costLabel(m):paused()?'Пауза':R.orbitOnly(m)?'Импульс на Землю':'Импульс ядра',late||stopped(m)||paused());
  if(!trial&&page==='test')showTest(force);
  if(!activities.inert&&page==='race')showRace();
  if(!trial&&previousEvent!==game.events){
   const event=game.log.find(e=>e.n>previousEvent&&e.important);
   if(event&&!model.crisis&&(!game.threat||!event.msg.includes(R.moves[game.threat.kind].name))&&event.msg!==game.threat?.result)notice(labs[event.id]+' · '+event.msg);
   previousEvent=game.events;
  }
  strip(false);
 }
 function tick(seconds,gameSeconds,p){
  if(!model||game.end)return;
  const dt=Math.max(0,seconds-last);last=seconds;
  if(!p){
   if(final())game.finalTime+=dt*7200;
   else{
    R.step(game,dt);
    if(!modal.open&&!trial&&!contestTest){
     const overtake=watch.check(game);
     if(timeStops.check(game)||overtake){
      pause(true);p=true;save();lastPaint=-Infinity;
     }
    }
   }
  }
  const now=performance.now();
  if(!p&&!game.end&&!final()&&!document.hidden){
   realT+=dt/game.factor;
   beatT=readBeat(now/1000,music);
   if(stopped(model))beats.reset();
   else rhythmEvent(beats.advance(inputTime(),realT));
  }
  if(now-lastPaint>=90||game.end){
   lastPaint=now;paint();checkNews();
   if(now-lastSave>5000&&!trial)save();
  }
  if(page==='run'&&!activities.inert){
   drawNetwork(realT,realT-flash);
   if(!p&&!stopped(model))window.BeatPractice.guide(rhythm,beatT,reduced.matches);
  }
 }
 function chooseLab(id,restored){
  game=restored?R.initRace(restored):R.create(id);
  watch.init(game);
  model=game.bots[id];viewId=game.watchId??(id+1)%4;choice=goals(model)[0]||'00';
  previousEvent=game.events;
  timeStops.resume(game);
  window.EarthView.setFactor(game.factor);
  window.EarthView.setFinalPhase(final());scene.classList.toggle('late',final());
  pause(!!restored);
  if(game.scenario)waitForSound=true;
  else window.GameSound.start();
  byId('activityBody').querySelector('[id=run]').hidden=false;
  activities.querySelector('[data-tab=run]').setAttribute('aria-pressed','true');
  if(final())viewLab(game.bots.find(b=>b.active&&b!==model).id);
  else if(game.scenario?.id==='simulation')switchTab('test');
  paint(true);save();
  if(game.scenario){
   document.body.classList.add('scenarioMode');
   byId('objective').onclick=shortAction;
   shortIntro();return;
  }
  if(ClusterRules.pending(game))return openCluster(game.cluster.id);
  notice(restored?'Партия восстановлена · нажми «Продолжить»':'Кнопка «Сеть» внизу · протяни линию от лаборатории к дата-центру.');
 }
 function world(){
  if(!game)return null;
  const lease=R.clusterTime(game);
  return {player:game.player,rescue:rescueTarget(),project:wiring&&!game.outage?currentOrder()?.path:null,watchId:game.watchId,clusterOwner:lease?game.cluster.winner:null,clusterFraction:lease/ClusterRules.duration,partner:partner(),influence:game.influence!==false,populationFraction:final()?humanCount()/8.2:null,wiring,source,inspection:RouteView.active(),projection:game.projection!==false,outage:game.outage,revision:game.network.revision,phase:game.phase,bots:game.bots,threat:game.phase==='race'&&(!game.threat?.outcome||game.threat.outcome==='lose')?game.threat:null,crisis:!!model.crisis};
 }
 function wireAdvice(via,id){
  if(!wiring||game?.phase!=='race'||game.end||modal.open||trial||contestTest)return null;
  return window.WireAdvice.read(game,via,id);
 }
 window.EarthMenus=Object.freeze({tick,chooseLab,viewLab,saved,world,pickCity,previewCity,setSource,wireAdvice});

})();

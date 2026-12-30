'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
 const cost=fee=>fee?fee+' очк.':'Бесплатно';
 const name=id=>window.GameGrid.at(id).city;
 const numbers=(a,b)=>a===b?String(a):a+' → '+b;

 // Выбираем место возле цели, оставляя видимыми палец, обе линии и узлы.
 function place(rect,card,a,b,other,x,y,touch){
  const w=card.offsetWidth,h=card.offsetHeight,pad=7;
  const rail=rect.width<640&&rect.width>=w+70?35:pad;
  const maxX=rect.width-w-rail,maxY=rect.height-h-pad;
  const fitX=u=>clamp(u,rail,maxX);
  const fitY=v=>clamp(v,pad,maxY);
  const gap=touch?51:29;
  const left=b.px-gap-w,right=b.px+gap,center=b.px-w/2;
  const top=b.py-gap-h,bottom=b.py+gap,mid=b.py-h/2;
  const candidates=[[right,mid],[left,mid],[center,top],[center,bottom],
   [right,top],[left,top],[right,bottom],[left,bottom]];
  // На узком экране вынесем карточку за оба узла короткой линии.
  const pts=other?[a,b,other]:[a,b];
  const xs=pts.map(p=>p.px),ys=pts.map(p=>p.py);
  candidates.push([center,Math.min(...ys)-h-24],[center,Math.max(...ys)+24],
   [Math.min(...xs)-w-24,mid],[Math.max(...xs)+24,mid]);
  const obstacles=[];
  for(const id of ['watches','dispatch','linkBar','dock','openActivities','openUpgrades']){
   const el=$(id);
   if(!el||el.hidden||!el.offsetHeight)continue;
   const box=el.getBoundingClientRect();
   obstacles.push([box.left-rect.left-5,box.top-rect.top-5,box.right-rect.left+5,box.bottom-rect.top+5]);
  }
  if(rect.height<=570)candidates.push([rail,maxY],[maxX,maxY],[rail,mid],[maxX,mid]);
  let best=Infinity,px=0,py=0;
  for(const [index,[u,v]] of candidates.entries()){
   const l=fitX(u),t=fitY(v),r=l+w,d=t+h;
   const inside=(x,y,n=14)=>x>=l-n&&x<=r+n&&y>=t-n&&y<=d+n;
   let score=Math.abs(l-u)+Math.abs(t-v)+(index<8?0:60+Math.hypot(l+w/2-b.px,t+h/2-b.py)*.4);
   if(inside(b.px,b.py,18))score+=5000;
   if(inside(x,y,touch?42:16))score+=3500;
   for(const [x1,y1,x2,y2] of obstacles)if(l<x2&&r>x1&&t<y2&&d>y1)score+=2500;
   for(const p of [a,other]){
    if(!p)continue;
    if(inside(p.px,p.py))score+=1800;
    for(const f of [.25,.5,.75])if(inside(p.px+(b.px-p.px)*f,p.py+(b.py-p.py)*f,9))score+=140;
   }
   for(const c of window.GameGrid.cities)if(!c.pin.hidden&&inside(c.px,c.py))score+=15;
   if(score<best){best=score;px=l;py=t}
   if(!best)break;
  }
  card.style.transform='translate3d('+Math.round(px)+'px,'+Math.round(py)+'px,0)';
  return [clamp(b.px,px+6,px+w-6),clamp(b.py,py+6,py+h-6)];
 }

 function create(layer,point){
  const card=document.createElement('div'),detail=document.createElementNS('http://www.w3.org/2000/svg','svg');
  detail.id='wireGuide';detail.setAttribute('aria-hidden','true');
  detail.innerHTML='<path/><path/>';
  card.id='wireReadout';card.hidden=true;card.setAttribute('role','status');
  card.innerHTML='<div class="wireTitle"><strong></strong><b></b></div><div class="wireFrom"></div>'+
   '<div class="wireValues"><span>Сеть <b></b></span><span>Тревога <b></b></span></div>'+
   '<div class="wireFlag"></div><div class="wireAlt"><div><strong></strong><b></b></div>'+
   '<div class="wireValues"><span>Сеть <b></b></span><span>Тревога <b></b></span></div></div>';
  layer.append(detail,card);
  const [title,from,values,flag,alt]=card.children;
  let previous='';
  function hide(){
   if(card.hidden)return;
   card.hidden=true;previous='';layer.classList.remove('wireReading');
   delete layer.dataset.wire;delete card.dataset.city;delete card.dataset.via;
  }
  function show(via,target,q,rect,x,y,touch){
   const id=target.id,option=q.alternative;
   const key=via+'/'+id+'/'+JSON.stringify(q);
   if(key!==previous){
    previous=key;
    const prefix=q.kind==='rival'?'При победе · ':q.kind==='own'?'Перенос · ':q.kind==='rescue'?'Обход · ':'';
    Object.assign(card.dataset,{city:id,via,power:q.power??'',worry:q.worry??'',tone:q.tone,alt:option?.via??'',kind:q.kind});
    title.firstChild.textContent=name(id);
    title.lastChild.textContent=q.opponent||(q.kind==='blocked'&&!q.fee?'Недоступно':cost(q.fee));
    from.textContent=prefix+name(via)+' · '+q.km.toLocaleString('ru-RU')+' км';
    values.hidden=q.power==null;
    if(!values.hidden){
     values.firstChild.lastChild.textContent=numbers(q.beforePower,q.power);
     values.lastChild.lastChild.textContent=numbers(q.beforeWorry,q.worry)+'%';
    }
    flag.hidden=!q.flag;flag.textContent=q.flag;
    alt.hidden=!option;
    if(option){
     alt.firstChild.firstChild.textContent=name(option.via)+' → '+name(id);
     alt.firstChild.lastChild.textContent=cost(option.fee);
     alt.lastChild.firstChild.lastChild.textContent=option.power;
     alt.lastChild.lastChild.lastChild.textContent=option.worry+'%';
    }
    layer.dataset.wire=q.tone;layer.classList.add('wireReading');card.hidden=false;
   }
   const other=option&&point(option.via);
   const visible=other&&!other.pin.hidden?other:null;
   const {px,py}=target;
   const [cx,cy]=place(rect,card,point(via),target,visible,x,y,touch);
   detail.firstChild.setAttribute('d',visible?'M'+visible.px+' '+visible.py+' L'+px+' '+py:'');
   detail.lastChild.setAttribute('d','M'+cx+' '+cy+' L'+px+' '+py);
  }
  return {show,hide};
 }
 window.WireView=Object.freeze({create});
})();

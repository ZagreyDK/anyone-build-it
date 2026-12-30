'use strict';
(()=>{
 const node=typeof module!=='undefined'&&module.exports;
 const grid=node?require('./network.js'):window.GameGrid;
 const mint='#70efd0',bright='#dcfffb',amber='#ecaa62';
 const line=(d,c,w=1,opacity=1)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" opacity="${opacity}"/>`;
 const fill=(d,c)=>`<path d="${d}" fill="${c}"/>`;
 const dot=(x,y,r,c,opacity=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${opacity}"/>`;
 const at=(x,y,content)=>`<g transform="translate(${x} ${y})">${content}</g>`;
 const diamond=r=>`M0 -${r} ${r} 0 0 ${r} -${r} 0Z`;
 const city=id=>Number.isInteger(id)&&id>=0&&!!grid.cities[id];

 // В разметку попадают только собственные координаты. Порядок ссылок в
 // сохранении не важен, в том числе когда центр уже переподключали.
 function tree(out,q){
  if(!out||!q||!city(out.center)||!city(q.id)||!Number.isInteger(q.via)||!grid.at(q.via)||
     !Array.isArray(out.links)||!Array.isArray(q.ids)||!q.ids.length||
     out.links.length>grid.cities.length||q.ids.length>out.links.length)return null;
  const children=new Map([[out.center,[]]]);
  for(const e of out.links){
   if(!city(e?.id)||children.has(e.id))return null;
   children.set(e.id,[]);
  }
  if(children.has(q.via)&&q.via!==out.center||q.id===out.center||!children.has(q.id))return null;
  for(const e of out.links){
   if(!children.has(e.via))return null;
   children.get(e.via).push(e.id);
  }
  const rest=new Set(q.ids),seen=new Set();
  if(rest.size!==q.ids.length)return null;
  function visit(id,active){
   if(seen.has(id))return false;
   seen.add(id);
   if(active&&!rest.delete(id))return false;
   return children.get(id).every(k=>visit(k,active||k===q.id));
  }
  if(!visit(out.center,false)||seen.size!==children.size||rest.size)return null;
  return children;
 }
 // Три столбца и четыре ряда. В более крупных деревьях стопка ромбов
 // обозначает несколько узлов, так сохраняется читаемость на телефоне.
 function layout(tree,id){
  const nodes=[];
  let lanes=0,depth=0;
  function add(id,col,space,parent,group=false){
   const kids=tree.get(id);
   const fold=group||col===3&&kids.length>0;
   const p={col,parent,fold};
   depth=Math.max(depth,col);
   if(col)nodes.push(p);
   const start=lanes;
   if(fold||!kids.length)lanes++;
   else{
    const n=Math.min(space,kids.length);
    for(let i=0;i<n;i++)add(kids[i],col+1,space-(lanes-start)-(n-i-1),p,i===n-1&&kids.length>n);
   }
   p.lane=(start+lanes-1)/2;
   return p;
  }
  const root=add(id,0,4,null);
  root.x=350-depth*33;root.y=60;
  for(const p of nodes){
   p.x=depth===1?390:root.x+66+(p.col-1)*(390-root.x-66)/(depth-1);
   p.y=lanes===1?60:55+(p.lane-(lanes-1)/2)*[0,0,52,34,26][lanes];
  }
  return {x:root.x,nodes};
 }
 function sky(){
  const stars=[[13,37],[24,14],[34,23],[75,16],[100,39],[130,8],[168,33],[222,11],[250,42],
   [270,13],[294,28],[312,9],[355,22],[378,9],[405,27],[401,72],[189,43],[204,36],[86,69]];
  return '<rect width="420" height="110" rx="9" fill="#081523"/>'+
   stars.map(([x,y],i)=>dot(x,y,i%4?.85:1.35,'#c7e9ff',i%3?.55:.86)).join('')+
   fill('M1 99Q211 54 419 99V101Q419 109 411 109H9Q1 109 1 101Z','#10283a')+
   line('M2 99Q211 54 418 99M41 107Q210 76 379 107','#346179',.9,.55)+
   line('M73 109 114 82M158 109 169 78M262 109 251 78M347 109 306 82','#26475d',.9)+
   '<rect x=".6" y=".6" width="418.8" height="108.8" rx="8.5" stroke="#264457" stroke-width="1"/>';
 }
 function dispatch(){
  return dot(0,0,36,mint,.045)+dot(0,0,29,mint,.06)+
   fill('M-25 23 -18 15H17L25 23V26H-25Z','#133f4b')+
   line('M-25 23 -18 15H17L25 23M-11 20H11',mint,1.3)+
   fill('M-10 15 -4 -21H4L10 15Z','#102531')+
   line('M-10 15 -4 -19H4L10 15M-7 12 6 3M7 12 -6 3',mint,1.65)+
   fill('M-19 -16H19L12 -4H-12Z','#347980')+
   fill('M-17 -14H17L14 -9H-14Z',bright)+
   line('M-6 -14 -5 -9M6 -14 5 -9','#124957',1.8)+
   line('M-19 -16H19M-13 -4H13M0 -17V-28',mint,2)+
   dot(0,-29,3,bright)+line('M7 -33Q11 -29 7 -25M12 -37Q19 -29 12 -21',mint,1.6);
 }
 function rack(lost){
  const c=lost?amber:mint,d=lost?'#43323a':'#164a53',edge=lost?24:29;
  return dot(0,0,edge+8,c,.055)+fill(diamond(edge),'#0a1a29')+
   line(diamond(edge),c,lost?1.4:2,lost?.72:1)+
   (lost?'':line('M-8 -26 0 -34 8 -26M-8 26 0 34 8 26',bright,1.6))+
   [8,0,-8].map(y=>at(0,y,
    fill('M-13 -3 0 -8 13 -3V2L0 7 -13 2Z',d)+
    fill('M-13 -3 0 2 13 -3V2L0 7 -13 2Z','#0a1a29')+
    line('M-13 -3 0 2 13 -3M-13 -3 0 -8 13 -3',c,1.25)+
    dot(-8,2,1.1,lost?c:bright)+line('M5 2 10 0',c,1.3))).join('');
 }
 function small(x,y,c,fold){
  return at(x,y,(fold?line('M-7 4 0 11 7 4M-7 7 0 14 7 7',c,1.4,.74):'')+
   fill(diamond(8),'#081828')+line(diamond(8),c,1.7)+fill(diamond(3),c));
 }
 function svg(g,q){
  const out=g?.outage,branches=tree(out,q);
  if(!branches)return '';
  const {x,nodes}=layout(branches,q.id);
  // Если исходный узел успели отвоевать, он же может стать источником.
  const same=q.via===out.center;
  const lost=same?43:Math.round(x/2)+14,cut=Math.round((lost+x)/2)-2;
  const left=q.via<0?61:56,right=x-13,mid=(left+right)/2;
  const path=`M${left} 44Q${mid} -13 ${right} 44`;
  const disconnected=out.links.length-q.ids.length;
  const edge=p=>{
   const a=p.parent,u=a.col?a.x:a.x+28,half=(u+p.x)/2;
   return line(`M${u} ${a.y}C${half} ${a.y} ${half} ${p.y} ${p.x} ${p.y}`,mint,1.9,.9);
  };
  return '<svg class="outagePathMap" viewBox="0 0 420 110" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">'+
   '<g stroke="none" fill="none" stroke-linecap="round" stroke-linejoin="round">'+sky()+
   line(path,mint,11,.08)+line(path,mint,6,.16)+line(path,mint,2.4)+
   at(mid,15.5,fill('M-6 -6 7 0 -6 6 -3 0Z',bright))+
   '<g stroke-dasharray="4 5">'+line(`M${lost+24} 60H${cut-14}M${x-29} 60H${cut+14}`,amber,2,.75)+'</g>'+
   at(cut,60,dot(0,0,12,amber,.08)+line('M-5 -5 5 5M-5 5 5 -5',amber,2.5))+
   (disconnected?(same?line('M72 60Q82 60 92 77',amber,1.4,.7)+small(92,77,amber,disconnected>1):
    line(`M${lost-24} 60Q${lost-34} 60 ${lost-44} 71`,amber,1.4,.7)+small(lost-44,71,amber,disconnected>1)):'')+
   nodes.map(edge).join('')+nodes.map(p=>small(p.x,p.y,mint,p.fold)).join('')+
   at(43,60,q.via<0?dispatch():rack(false))+(same?'':at(lost,60,rack(true)))+at(x,60,rack(false))+
   '</g></svg>';
 }
 const api=Object.freeze({svg});
 if(node)module.exports=api;else window.OutagePath=api;
})();

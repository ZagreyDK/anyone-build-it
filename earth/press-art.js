'use strict';
(()=>{
 // Рисунок каждого выпуска воспроизводится без участия генератора партии.
 const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
 const shape=(d,fill)=>`<path fill="${fill}" d="${d}"/>`;
 const lines=(d,color,width=1,opacity=1)=>d?`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`:'';
 const group=(s,opacity=1)=>`<g opacity="${opacity}">${s}</g>`;
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 let serial=0;
 function banner(kind){
  if(kind!=='school'&&kind!=='council'&&kind!=='lights')return '';
  let seed=kind==='school'?317:kind==='council'?495:911;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
  const dice=n=>Math.floor(rand()*n);
  const prefix='wire'+(++serial)+'-';
  let defs='';
  function gradient(name,colors,axis='y'){
   const radial=axis==='r',tag=radial?'radialGradient':'linearGradient';
   defs+=`<${tag} id="${prefix+name}" ${axis==='y'?'x2="0" y2="1"':''}>`+
    colors.map(([x,c,o=1])=>`<stop offset="${x}" stop-color="${c}" stop-opacity="${o}"/>`).join('')+`</${tag}>`;
   return 'url(#'+prefix+name+')';
  }
  const glow=(name,c)=>gradient(name,[[0,c],[.33,c,.35],[1,c,0]],'r');
  const gold=glow('gold','#ffc77b'),ice=glow('ice','#86edff');
  const halo=(x,y,w,h,color)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${color}"/>`;
  // Объединяем световые точки одного плана в один контур.
  const dust=(n,spread,r,alpha)=>lines(repeat(n,()=>{
   const y=dice(140)-22,x=spread?Math.round(192+y*1.9+(rand()+rand()-1)*102):dice(620)-10;
   return 'M'+x+' '+y+'h.12';
  }),'#e4f9ff',r,alpha);
  function windows(x,y,n,m,dx,dy,w,h,colors){
   const rows=colors.map(()=>'');
   for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const k=dice(colors.length+1);
    if(k<rows.length)rows[k]+='M'+(x+dx*i)+' '+(y+dy*j)+'v'+h;
   }
   return '<g stroke-linecap="butt">'+rows.map((d,i)=>lines(d,colors[i],w)).join('')+'</g>';
  }
  function skyline(base){
   let mass='',lights='';
   for(let x=-5;x<600;){
    const w=4+dice(17),h=10+dice(34),y=base-h;
    mass+='M'+x+' '+base+'v-'+h+'h'+w+'v'+h+'z';
    for(let i=0;i<6;i++)lights+='M'+(x+1+dice(w-2))+' '+(y+2+dice(h-3))+'h1';
    x+=w+dice(7);
   }
   return shape(mass,'#193650')+lines(lights,'#ffdea4',.9,.53);
  }
  function lamp(x,y){
   return lines('M'+x+' '+y+'v12','#0a1524',1.4)+halo(x,y,13,13,gold)+rect(x-1,y-1,2,3,'#fff6ca');
  }
  function school(){
   const sky=gradient('sky',[[0,'#060f29'],[.47,'#194d77'],[.7,'#77c0d0'],[1,'#213d5a']]);
   const metal=gradient('metal',[[0,'#142944'],[.31,'#4b7798'],[.7,'#9cc5d8'],[1,'#edfaff']],'x');
   const tail=gradient('tail',[[0,'#f8fffe'],[.34,'#7bf3fb',.59],[1,'#77e7ff',0]],'x');
   const dome=`<g>
    ${rect(-29,0,58,22,metal)}
    ${shape('M-29 0a29 29 0 0 1 58 0Z',metal)}
    ${lines('M-20 0Q-20-24-2-29M-11 0Q-11-25 0-29M0-29V0M-26-12H26M-28-6H28','#052534',.65,.42)}
    ${shape('M0-29L9-30Q29-22 29-2H12Q14-19 0-29','#08162b')}
    ${lines('M0-29Q14-19 12-2M10-30Q30-22 30-2','#d0f9ff',1.35)}
    ${lines('M-31 0H31M-29 3H29M-29 16H29','#172c47',2)}
    ${lines('M-21 6v8M-10 6v8M1 6v8M12 6v8M23 6v8','#49718b',.65)}
    ${rect(-31,11,26,10,'#0b172a')+rect(-25,13,14,2,'#ffd289')+halo(-18,14,16,6,gold)}
   </g>`;
   return rect(0,0,600,108,sky)+halo(406,68,227,29,ice)+
    group(halo(300,0,182,89,ice)+halo(324,56,169,86,ice),.18)+
    '<g transform="rotate(26 249 28)">'+group(halo(249,28,187,21,ice)+halo(226,16,75,11,ice),.24)+'</g>'+
    dust(300,false,.9,.76)+dust(290,true,.75,.68)+dust(58,false,1.6,.94)+
    `<g class="pressComet">${shape('M337 34Q387 9 501-8Q382 25 337 37Z',tail)}
    ${lines('M337 36Q401 13 526-7M338 36Q362 31 450 16',tail,.85)}
    ${halo(337,36,22,15,ice)+halo(337,36,10,7,ice)+halo(337,36,3.8,2.4,'#ffffff')}
    ${lines('M337 28v16M329 36h16','#e8fffe',.7,.85)}</g>`+
    shape('M0 62L42 45L53 50L82 39L112 57L122 54L171 69L214 54L282 69L310 59L326 61L362 49L391 63L435 42L457 56L503 35L568 60L600 43V108H0Z','#39607d')+
    shape('M42 45L26 56L44 50L54 53ZM82 39L60 52L80 45L76 50L89 46L112 57ZM362 49L347 59L361 54L365 57L370 55L391 63ZM435 42L412 58L433 49L450 55ZM503 35L469 56L499 42L493 50L508 42L540 50Z','#9ed2e2')+
    shape('M0 51L63 67L90 62L123 72L178 62L238 74L302 71L349 80L414 57L428 62L472 49L498 59L539 44L600 65V108H0Z','#153554')+
    lines('M290 78l50 6 75-24 23 5 35-13 25 10 41-15','#517d96',1,.75)+
    lines(repeat(87,()=>{const x=310+dice(240);return 'M'+x+' '+(87+dice(7)-Math.floor((x-310)*.063))+'h1'}),'#ffc988',1,.91)+
    '<g transform="translate(154 76) scale(.43)">'+dome+'</g><g transform="translate(226 59)">'+dome+'</g>'+
    rect(136,81,161,9,'#0d2135')+rect(169,75,47,10,'#112336')+
    lines('M174 80h20M257 84h17M278 84h9','#ffc776',1.9)+
    lines('M186 75V51M182 63H190M178 75L186 59L194 75','#10273a',1)+rect(185,50,2,2,'#ff8b67')+
    shape('M0 67L94 86L169 82L242 80L299 86L357 98L390 94L513 73L600 58V108H0Z','#061222')+
    lines('M239 81L287 86L248 91L307 96L318 100L269 108','#577d8e',1.6,.75);
  }
  function council(){
   const sky=gradient('sky',[[0,'#0a1a33'],[.45,'#4a718e'],[.74,'#f4b77a'],[1,'#4c6676']]);
   const flood=gradient('flood',[[0,'#895c46'],[.43,'#ffb769'],[1,'#fff2be']]);
   const column=gradient('column',[[0,'#c9aa86'],[.26,'#536880'],[.77,'#203753'],[1,'#efc287']],'x');
   const water=gradient('river',[[0,'#142139'],[.5,'#345066'],[1,'#0c1a34']]);
   const crowd=repeat(32,()=>{
    const x=246+dice(109),y=60+dice(5);
    return 'M'+x+' '+y+'a1.8 1.8 0 1 1 0 3.6q2.8 0 2.8 6h-5.6q0-6 2.8-6Z';
   });
   return rect(0,0,600,108,sky)+group(halo(170,54,170,39,gold),.5)+
    lines('M20 24h118m23-4h39M376 14h91m-44 5h130','#7f98ad',1.1,.42)+
    skyline(73)+rect(0,70,600,14,'#091625')+
    rect(125,37,350,34,'#213448')+rect(121,33,358,5,'#435a70')+
    windows(134,42,34,2,10,14,5,10,['#d89359','#ffd398','#c8edee','#f7a868'])+
    lines('M125 46h350M125 60h350','#233245',1)+
    lines('M125 54h350M121 35h358','#9da7a8',.8)+
    rect(226,25,148,48,'#182638')+rect(233,38,134,30,flood)+
    lines(repeat(14,i=>'M'+(235+i*10)+' 37v31')+'M233 50H367','#2c3041',1.2)+
    shape(crowd,'#262738')+
    repeat(8,i=>`<g transform="translate(${230+i*20} 33)">`+rect(-3.7,0,7.4,37,column)+
     lines('M-5 2H5M-5 35H5','#d6ae81',2)+'</g>')+
    shape('M212 30L300 5L388 30V34H212Z','#1e334b')+
    shape('M228 28L300 9L372 28Z','#596e80')+
    shape('M240 27L300 12L360 27Z','#1e3249')+
    lines('M213 30L300 5L387 30M211 31H389M219 34H381M216 71H384M209 74H391M198 77H402','#e6c695',1.4,.95)+
    halo(300,16,9,9,gold)+rect(299,15,2,2,'#fff6cc')+
    repeat(10,i=>lamp(30+i*60,66))+
    rect(0,78,600,4,'#0a1422')+rect(0,82,600,26,water)+
    group(halo(305,85,110,31,gold),.29)+
    lines(repeat(96,()=>'M'+dice(600)+' '+(83+dice(25))+'h'+(3+dice(27))),'#a6d8e8',.7,.3)+
    '<g class="pressReflections">'+lines(repeat(218,i=>{
     const x=i<124?234+dice(134):30+60*dice(10),y=dice(24);
     return 'M'+(x-8+dice(15))+' '+(82+y)+'h'+(2+dice(1+Math.ceil(y*.3)));
    }),'#ffcf91',1,.72)+'</g>'+
    shape('M0 98L72 92H103L144 108H0ZM600 92L543 94L519 108H600Z','#071323');
  }
  function lights(){
   const sky=gradient('sky',[[0,'#0b213a'],[.52,'#62829d'],[1,'#edc3a0']]);
   const pipe=gradient('pipe',[[0,'#75edff'],[.35,'#93ffda'],[.69,'#ffb567'],[1,'#ffdd9e']],'x');
   const snow=gradient('snow',[[0,'#80a2bc'],[1,'#1c3551']]);
   const fir=(x,y,h)=>`<g transform="translate(${x} ${y}) scale(${h/30})">`+
    shape('M0-30L-6-18H-4L-9-9H-6L-12 0H12L6-9H9L4-18H6Z','#08192b')+
    lines('M-6-17L-2-20M-9-9l7-3M-12 0l9-4','#91b2c7',1.7)+'</g>';
   return rect(0,0,600,108,sky)+halo(377,56,157,48,gold)+group(skyline(67),.65)+
    group(shape('M171 50Q194 30 157 28T96 9Q135 15 166 10T210 50ZM228 50Q254 22 207 22T155 0H188Q198 7 241 10T250 50Z','#d4e5ef'),.17)+
    rect(0,69,600,39,snow)+
    rect(82,41,194,41,'#102941')+rect(97,32,55,9,'#254052')+rect(182,34,72,8,'#1a3043')+
    lines('M81 41H278M96 32H153M181 34H255','#deeff4',2.4)+
    repeat(13,i=>rect(88+i*14,47,10,27,'#091929')+
     lines(repeat(8,j=>'M'+(90+i*14)+' '+(49+j*3)+'h6'),i%3?'#3ea6c4':'#60f3e8',1,.7))+
    group(halo(212,60,78,20,ice),.37)+
    repeat(4,i=>{
     const x=312+i*63,y=[34,15,27,36][i];
     return rect(x,y,60,85-y,'#26344a')+rect(x+54,y,7,85-y,'#16263a')+
      rect(x+32,y-7,11,7,'#1c3246')+
      lines('M'+(x-1)+' '+y+'h63m-30-7h11','#e5f7ff',2.5)+
      windows(x+7,y+6,5,Math.floor((84-y)/11),10,11,5,7,['#ffc17c','#fff0ad','#486581','#d98950','#fff4ce'])+
      lines(repeat(5,j=>'M'+(x+6+j*10)+' '+(y+5)+'V84'),'#132336',.65,.78)+
      group(halo(x+24,y+18,33,23,gold),.28);
    })+
    shape('M0 73Q158 78 257 86T446 83T600 75V108H0Z',snow)+
    lines('M143 79H238L262 88H296L321 76H353','#061326',8)+
    lines('M143 79H238L262 88H296L321 76H353',pipe,2.6)+
    lines('M149 76H238M262 85H296M321 73H353','#e6f4f9',1.2)+
    shape('M178 108Q388 91 390 81Q386 97 297 108Z','#1e3549')+
    repeat(4,i=>lamp(319+i*29,80-i*2))+
    fir(116,83,34)+fir(155,96,44)+fir(184,102,25)+fir(451,91,36)+fir(470,104,57)+fir(503,99,36)+
    shape('M0 83L102 90L203 108H0ZM600 80L508 87L372 108H600Z','#102138')+
    dust(175,false,1,.6)+'<g class="pressSnow">'+dust(96,false,1.7,.86)+dust(24,false,3,.44)+'</g>';
  }
  const scene=kind==='school'?school():kind==='council'?council():lights();
  const shade=gradient('edges',[[0,'#010817',.74],[.28,'#010817',0],[.72,'#010817',0],[1,'#010817',.74]],'x');
  return `<svg class="pressPanorama" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 600 108" preserveAspectRatio="xMidYMid slice" style="stroke:none;fill:none;stroke-linecap:round;stroke-linejoin:round"><defs>${defs}</defs>${scene}${rect(0,0,600,108,shade)}</svg>`;
 }
 window.PressArt=Object.freeze({banner});
})();

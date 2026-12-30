'use strict';
(()=>{
 // Все координаты и цвета заданы в иллюстрациях. Случайные числа партии не используются.
 const path=(d,fill)=>`<path d="${d}" fill="${fill}"/>`;
 const line=(d,stroke,w=1)=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}"/>`;
 const dot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
 const group=(transform,s)=>`<g transform="${transform}">${s}</g>`;
 const night='#071322',ice='#ecf7ff';
 const stars=()=>'<g fill="#e1edff">'+[[8,28],[22,9],[26,33],[34,19],[38,6],[52,11],[59,21],[70,8],[82,32],[85,18],[91,7],[10,38],[77,27],[31,25],[46,17],[61,6],[11,8]].map(([x,y],i)=>dot(x,y,i%4?.55:1,ice)).join('')+'</g>';
 function science({haze,metal,tone}){
  return dot(20,19,25,haze)+stars()+
   path('M23 13a7 7 0 1 0 4 11 8 8 0 0 1-4-11',ice)+
   path('M0 43 12 35 25 43 45 39 61 46 79 30 96 39V76H0Z','#395d8b')+
   path('M71 37 79 30 91 37 83 35 78 33Z',tone)+
   path('M0 52 16 42 39 53 73 47 89 40 96 45V76H0Z','#183350')+
   path('M22 64V49H68V64Z',night)+
   path('M42 50H67V63L52 64Z','#27517b')+
   path('M24 48a21 21 0 0 1 42 0Z',metal)+
   line('M24 47a21 21 0 0 1 40-8M44 27q-11 5-11 21',tone,1.3)+
   path('M43 27Q56 29 55 48H64Q63 28 48 27Z',night)+
   group('translate(53 38) rotate(-44)',
    path('M0-3H23V3H0Z','#172f4a')+line('M1-2H23',ice,1.6)+
    path('M17-4H23V4H17Z',tone)+line('M24-4V4',night,2)+line('M25-3V3',ice,1.6))+
   path('M21 47H69V51H21Z',night)+line('M22 47H68',tone,1.8)+
   line('M28 54V57M35 54V57M42 54V57M49 54V57M56 54V57M63 54V57',tone,2.4)+
   line('M79 57V37M76 44H82M75 57 79 46 83 57',night,1.3)+dot(79,37,1.5,ice)+
   path('M0 54 15 57 22 62H48L69 59 82 54 96 55V76H0Z',night)+
   line('M0 54 15 57 22 62H48L69 59 82 54 96 55','#406990')+
   path('M55 61Q41 66 64 68Q78 70 58 76H40Q72 71 52 69Q35 65 55 61','#1a3855');
 }
 function power({haze,tone}){
  const turbine=(x,y,scale,rotate)=>group(`translate(${x} ${y}) scale(${scale})`,
   path('M-3 40 -1 0H1L3 40Z','#171c2b')+line('M1 1 2.8 38',tone)+
   [0,120,240].map(a=>group(`rotate(${a+rotate})`,
    path('M-1 0 -2 -7 0 -26 2 -8 1 0Z',night)+line('M0-26 2-8 1 0',tone,.85))).join('')+
   dot(0,0,3.2,night)+dot(.6,-.3,1.45,tone));
  return dot(67,34,41,haze)+dot(67,34,13,'#fff1c1')+
   line('M47 22H64M76 26H93M6 22H18M1 26H12M58 16H80','#f8c892',.85)+
   path('M0 41 13 32 19 39 29 31 40 42 51 35 59 42 73 37 82 44 96 35V76H0Z','#ad6c54')+
   path('M0 53 19 42 30 47 45 38 62 49 75 43 96 49V76H0Z','#714955')+
   path('M0 50Q17 46 35 55T96 48V76H0Z','#353245')+
   turbine(12,44,.39,10)+turbine(71,43,.62,14)+turbine(32,31,1,-14)+
   path('M0 55Q17 53 36 61T96 53V76H0Z','#161e31')+
   line('M0 55Q17 53 36 61T96 53','#f8b974',1.25)+
   path('M0 71Q39 59 96 66V76H0Z',night)+
   line('M48 65Q75 60 96 59M68 67 96 63','#554250',1.4);
 }
 function relay({haze,metal,tone}){
  const dish=(x,y,s)=>group(`translate(${x} ${y}) scale(${s})`,
   path('M-15 30 -5 9H4L13 30H8L0 15 -10 30Z',night)+
   line('M-10 29 0 13 10 29M-7 24H7',tone,1.2)+
   group('rotate(28)',
    path('M-27 0Q0 38 27 0Z',metal)+
    line('M-22 4Q0 31 22 4M-11 0Q-7 15 0 18M11 0Q7 15 0 18','#392b63',1.5)+
    path('M-27 0Q0-8 27 0Q0 9-27 0Z',night)+
    line('M-27 0Q0 9 27 0M-27 0Q0-8 27 0',tone,1.5)+
    line('M-15 2 0 -19 15 2M0 3V-18',ice,1.3)+
    dot(0,-19,3,ice)+dot(0,-19,1.55,tone)));
  return dot(53,26,38,haze)+stars()+
   line('M-7 37Q37-8 104 13','#7167aa',.85)+
   path('M0 48 18 42 29 50 42 39 61 54 76 41 96 47V76H0Z','#554878')+
   path('M0 49 23 54 38 50 49 58 75 49 96 53V76H0Z','#282947')+
   dish(75,49,.46)+dish(37,36,1)+
   group('translate(46 19) rotate(28)',line('M-6-5Q0-10 6-5M-10-10Q0-17 10-10',tone,1.8))+
   path('M0 66 18 63 22 60H50V64L96 59V76H0Z',night)+
   line('M18 64 22 60H50M55 64 96 59','#786ba9')+
   line('M27 65H32M36 65H41M45 65H48',tone,2);
 }
 let serial=0;
 function icon(kind){
  let paint,tone,mid,sky;
  switch(kind){
   case 'science':paint=science;tone='#8ccaff';mid='#294873';sky='#09172f';break;
   case 'power':paint=power;tone='#ffd184';mid='#d78b5f';sky='#453451';break;
   case 'relay':paint=relay;tone='#c6a0ff';mid='#593f84';sky='#170f35';break;
   default:return '';
  }
  const id='firstArt43-'+(++serial)+'-',ref=k=>'url(#'+id+k+')';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="firstArt" viewBox="0 0 96 76" aria-hidden="true" focusable="false">
   <defs>
    <clipPath id="${id}edge"><rect width="96" height="76" rx="8"/></clipPath>
    <linearGradient id="${id}sky" x2="0" y2="0.82"><stop stop-color="${sky}"/><stop offset=".58" stop-color="${mid}"/><stop offset="1" stop-color="${tone}"/></linearGradient>
    <radialGradient id="${id}haze"><stop stop-color="${tone}" stop-opacity=".85"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}metal"><stop stop-color="#132543"/><stop offset=".65" stop-color="${mid}"/><stop offset="1" stop-color="${tone}"/></linearGradient>
   </defs>
   <g stroke="none" stroke-linecap="round" stroke-linejoin="round" clip-path="${ref('edge')}">
    <rect width="96" height="76" fill="${ref('sky')}"/>
    ${paint({haze:ref('haze'),metal:ref('metal'),tone})}
    <rect x=".5" y=".5" width="95" height="75" rx="7.5" stroke="${tone}" stroke-opacity=".33" stroke-width="1" fill="none"/>
   </g>
  </svg>`;
 }
 window.FirstArt=Object.freeze({icon});
})();

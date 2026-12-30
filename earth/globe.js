'use strict';
(() => {
const canvas=document.getElementById('earth');
const map=document.getElementById('map');
const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,depth:true,stencil:false});
const fail=()=>document.getElementById('error').hidden=false;
if(!gl||!window.atlas||!window.earthClouds){fail();return}
const PI=Math.PI,TAU=2*PI,RAD=PI/180,clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
// Единица длины равна радиусу Земли. От центра до наблюдателя три радиуса.
const START=3, MAX_DISTANCE=5.1, WAIT=10000, TURN=120000, TILT=40*RAD, FOCAL=.943;
const SATELLITE_LIMIT=(START+MAX_DISTANCE)/2;
const START_YAW=-98*RAD,START_LAT=36*RAD,PREVIEW_DISTANCE=2.46;
let dist=PREVIEW_DISTANCE,target=dist,yaw=START_YAW,lat=START_LAT,spin=0;
let selecting=true,flight=null,home=null;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let lastInput=0,lastDraw=0,time=0,ready=false,slow=false,extra=false;
let paused=false,idle=0,timeFactor=1,signalTime=0,satelliteTime=0;
const viewport={left:0,width:1,height:1,focal:1};
const pointers=new Map();
let gesture,zoomOrigin,lastTap,touchStart;
let res=1,frame=0,centerMove=null;
const weatherSeed=Math.random();
// Столбцы матрицы перехода от геоцентрических координат к осям камеры.
// Для поверхности учитывается ещё и независимое собственное вращение Земли.
function orbitView(azimuth,latitude){
 const c=Math.cos(azimuth),s=Math.sin(azimuth),u=Math.sin(latitude),v=Math.cos(latitude);
 return new Float32Array([c,-s*u,s*v, 0,v,u, -s,-c*u,c*v]);
}
const vertex=`#version 300 es
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.-1.,0.,1.);
}`;
// Точная сфера в перспективе. Карты высот и облаков имеют отдельное освещение.
const fragment=`#version 300 es
precision highp float;
uniform vec2 size;
uniform mat3 surfaceView;
uniform vec3 light;
uniform float borders;
uniform highp sampler2D outlines;
uniform float distanceR;
uniform float focal;
uniform float terrain,clock,seed;
uniform highp sampler2DArray tileMap;
uniform highp sampler2D pageMap;
uniform sampler2D dayMap,nightMap,cloudMap,waterMap,noiseMap;
uniform highp sampler2D heightMap;
uniform highp sampler2D labDistance;
uniform mat4 labColors;
uniform float influence;
out vec4 outColor;
const float PI=3.14159265359;
vec2 uvOf(vec3 p){
 vec3 a=transpose(surfaceView)*p;
 return vec2(atan(a.x,a.z)/(2.*PI)+.5,.5-asin(clamp(a.y,-1.,1.))/PI);
}
// Плавная деформация пояса облаков. Целые частоты по долготе замыкают рисунок.
vec2 wind(vec2 uv,out float humidity){
 float a=(uv.x+seed)*6.2831853;
 float b=(uv.y-.5)*PI;
 float phase=seed*117.3;
 float t=clock;
 float c=cos(b);
 float front=sin(4.*a+sin(7.*b+phase)+t*.098);
 float zone=sin(9.*b+front*1.3+phase);
 float flow=sin(7.*a-6.*b-t*.155+phase);
 float swirl=sin(14.*a+3.*zone+9.*b+t*.212);
 humidity=.5+.24*zone+.16*flow+.1*swirl;
 vec2 offset=vec2(-.00058*t+.007*zone+.0035*flow+.0013*swirl,
                  c*(.009*front+.0038*swirl+.004*zone));
 return uv+vec2(seed,0.)+offset;
}
void main(){
 vec2 px=gl_FragCoord.xy-size*.5;
 vec3 ray=normalize(vec3(px,-focal));
 float impact=length(ray.xy)*distanceR;
 float alt=impact-1.;
 float aa=clamp(.5-alt/max(fwidth(impact),.000001),0.,1.);
 vec3 L=normalize(light);
 float rimZ=1./distanceR;
 vec3 rimNormal=vec3(px/max(length(px),.0001)*sqrt(1.-rimZ*rimZ),rimZ);
 float rimDay=smoothstep(-.27,.43,dot(rimNormal,L));
 vec3 airTint=mix(vec3(.075,.20,.43),vec3(.32,.68,1.),rimDay);
 float glow=(.70*exp(-max(alt,0.)*158.)+.105*exp(-max(alt,0.)*48.))*(.23+.77*rimDay);
 if(alt>.105)discard;
 if(aa<=.0){
   outColor=vec4(airTint*glow,glow);return;
 }
 vec3 center=vec3(0.,0.,distanceR);
 float chord=sqrt(max(0.,1.-impact*impact));
 float t=-distanceR*ray.z-chord;
 vec3 n=normalize(center+ray*t);
 float facing=clamp(dot(n,-ray),0.,1.);
 vec2 uv=uvOf(n);
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 dx.x-=round(dx.x);dy.x-=round(dy.x);
 vec3 raw=textureGrad(dayMap,uv,dx,dy).rgb;
 vec3 dark=textureGrad(nightMap,uv,dx,dy).rgb;
 float sea=textureGrad(waterMap,uv,dx,dy).r;
 float footprint=max(length(dx*vec2(5400,2700)),length(dy*vec2(5400,2700)));
 // Локальный контраст хребтов на общем плане.
 vec3 soft=textureGrad(dayMap,uv,dx*2.35,dy*2.35).rgb;
 raw=clamp(raw+.28*(1.-sea)*(raw-soft),0.,1.);
 if(distanceR<1.69){
   vec2 cell=vec2(fract(uv.x),clamp(uv.y,0.,.999999))*vec2(16.,8.);
   vec2 page=texelFetch(pageMap,ivec2(cell),0).rg;
   if(page.r>0.){
     vec2 local=(fract(cell)*1350.+4.)/1358.;
     vec3 fine=textureLod(tileMap,vec3(local,round(page.r*255.)-1.),0.).rgb;
     float blend=page.g*(1.-smoothstep(.21,.76,footprint))*(1.-smoothstep(1.47,1.69,distanceR));
     // Плавный переход к обычной карте на краю незагруженного участка.
     vec2 edge=min(fract(cell),1.-fract(cell));
     if(edge.x<.025||edge.y<.025){
       ivec2 id=ivec2(cell);
       ivec2 side=ivec2(sign(fract(cell)-.5));
       float westEast=texelFetch(pageMap,ivec2((id.x+side.x+16)%16,id.y),0).g;
       float northSouth=texelFetch(pageMap,ivec2(id.x,clamp(id.y+side.y,0,7)),0).g;
       blend*=min(mix(westEast,1.,smoothstep(0.,.025,edge.x)),
                  mix(northSouth,1.,smoothstep(0.,.025,edge.y)));
     }
     raw=mix(raw,fine,blend);
   }
 }
 float sun=dot(n,L);
 // Настоящая топография поверхности через дифференциалы в касательной плоскости.
 float height=textureGrad(heightMap,uv,dx,dy).r;
 vec3 pu=dFdx(n),pv=dFdy(n);
 vec3 A=cross(pv,n),B=cross(n,pu);
 vec3 gradient=(dFdx(height)*A+dFdy(height)*B)/max(dot(pu,A),.000000001);
 // При сильном зуме несколько экранных пикселей приходятся на одну высоту.
 // Склон по соседним отсчётам карты не создаёт полос от округления высот.
 if(distanceR<2.1&&terrain>0.){
   vec2 stepUV=1./vec2(textureSize(heightMap,0));
   vec2 du=vec2(stepUV.x,0.),dv=vec2(0.,stepUV.y);
   float eastSlope=textureLod(heightMap,uv+du,0.).r-textureLod(heightMap,uv-du,0.).r;
   float northSlope=textureLod(heightMap,uv-dv,0.).r-textureLod(heightMap,uv+dv,0.).r;
   vec3 tangent=cross(surfaceView[1],n);
   float parallel=length(tangent);
   vec3 east=tangent/max(.001,parallel);
   vec3 slope=east*(eastSlope/(4.*PI*stepUV.x*max(.18,parallel)))+
              cross(n,east)*(northSlope/(2.*PI*stepUV.y));
   gradient=mix(slope,gradient,smoothstep(1.75,2.1,distanceR));
 }
 vec3 N=normalize(n-gradient*.0023*terrain*(1.-sea)*smoothstep(.15,.55,facing));
 float localSun=dot(N,L);
 float sunlight=smoothstep(-.145,.24,sun);
 float lit=pow(max(.0,localSun),.43);
 vec3 water=vec3(.016,.08,.157)+raw*vec3(.82,1.,1.02);
 vec3 base=mix(raw*vec3(1.02,1.055,1.),water,sea);
 vec3 day=base*(vec3(.07,.105,.15)+vec3(1.08,1.04,.985)*lit);
 float haze=pow(1.-facing,2.);
 vec3 spec=normalize(L-ray);
 float refl=max(0.,dot(n,spec));
 day+=sea*(vec3(.52,.56,.58)*pow(refl,115.)+vec3(.12,.17,.22)*pow(refl,20.));
 day+=vec3(.017,.048,.104)*(.65+.35*lit);
 vec3 city=vec3(1.,.72,.4)*pow(max(0.,dark.r-.16),1.1)*1.6;
 // Небольшой холодный заполняющий свет повторяет реальный рельеф и
 // маску берегов. Огни и дневное освещение считаются независимо.
 float ground=1.-smoothstep(.15,.83,sea);
 float albedo=dot(raw,vec3(.28,.58,.14));
 float slopeLight=dot(N-n,vec3(-.69,.55,.3));
 float relief=clamp(.51+.91*albedo+.66*slopeLight,.34,1.19);
 vec3 ambient=vec3(.011,.026,.049)+ground*vec3(.041,.060,.074)*relief;
 vec3 night=ambient+dark*vec3(.052,.09,.13)+city;
 // Зоны привязаны к поверхности планеты, до облаков, атмосферы и границ.
 if(influence>=0.){
   vec4 dist4=textureGrad(labDistance,uv,dx,dy);
   float nearest=min(min(dist4.r,dist4.g),min(dist4.b,dist4.a));
   float width=max(.005,min(.014,footprint*.001));
   vec4 w=1.-smoothstep(vec4(0.),vec4(width),dist4-nearest);
   vec3 tint=(labColors*w).rgb/max(1.,dot(w,vec4(1.)));
   // У союзников совпадает владелец, поэтому внутри союза нет светлой границы.
   float boundary=0.;
   for(int a=0;a<3;++a)for(int b=a+1;b<4;++b){
    if(labColors[a].a!=labColors[b].a)boundary=max(boundary,w[a]*w[b]);
   }
   float reached=.062+.27*sqrt(influence);
   float front=nearest-reached;
   float strength=1.-smoothstep(-.032,.019,front);
   float coast=(1.-sea)*smoothstep(.0,.32,facing);
   float edge=1.-smoothstep(.0,width,abs(front));
   float zone=coast*strength;
   float signal=zone*(.072+.035*(1.-sunlight))+.20*coast*(edge+boundary*strength);
   // Вместо равномерного освещения города сохраняют рисунок исходной ночной карты.
   float energy=pow(max(0.,dark.r-.12),1.04);
   night-=city*(1.-(1.-influence)*(1.-.94*strength));
   night+=(tint*1.65+.16)*energy*strength;
   night+=signal*tint;
   day=mix(day,day*.62+tint*.54,zone*.48);
   day+=tint*signal*.66;
 }
 vec3 land=mix(night,day,sunlight);
 float cn=sqrt(max(0.,1.0056-impact*impact));
 vec2 cloudUv=uvOf(normalize(center+ray*(-distanceR*ray.z-cn)));
 float humidity;
 vec2 weather=wind(cloudUv,humidity);
 // Два масштаба турбулентности. MIP-фильтрация гасит мелкие вихри при отдалении.
 vec2 flow=textureGrad(noiseMap,weather*vec2(12.,6.)+vec2(.0009*clock,seed),dx*10.,dy*10.).rg-.5;
 vec2 eddy=textureGrad(noiseMap,weather*vec2(39.,19.5)+flow*.002+vec2(seed,.0015*clock),dx*31.,dy*31.).rg-.5;
 weather+=(flow+.46*eddy)*vec2(.00061,.00122);
 float profile=textureGrad(cloudMap,weather,dx,dy).r;
 vec2 highUv=vec2(2.*weather.x-seed*3.1+clock*.00084,.1+.8*cloudUv.y);
 float cirrus=textureGrad(cloudMap,highUv,dx*1.65,dy*1.65).r;
 float density=profile+.105*(humidity-.5)+.095*(cirrus-.42)+.118*flow.r+.082*eddy.g;
 vec2 shadeUv=uvOf(normalize(n+.0028*L/max(.3,sun)));
 float shadow=textureGrad(cloudMap,weather+shadeUv-cloudUv,dx,dy).r;
 float clouds=smoothstep(.57,1.,density)*.61+.083*smoothstep(.73,.98,cirrus)*humidity;
 land*=1.-smoothstep(.61,.98,shadow)*.155*sunlight;
 vec3 cloudColor=mix(vec3(.072,.093,.132),vec3(.99,1.,1.)*(.29+.76*lit),sunlight);
 vec3 color=mix(land,cloudColor,clouds);
 color=mix(color,airTint,(.09+.91*rimDay)*(.50*haze+.27*pow(1.-facing,7.)));
 color+=vec3(.019,.06,.105)*sunlight*(.28+1.25*haze);
 color+=vec3(.26,.32,.37)*pow(1.-facing,11.)*rimDay;
 color+=vec3(.015,.055,.12)*(1.-rimDay)*pow(1.-facing,10.);
 if(borders>0.){
   vec2 lines=texelFetch(outlines,ivec2(gl_FragCoord.xy),0).rg;
   float alpha=borders*smoothstep(.04,.44,facing);
   color*=1.-.56*alpha*lines.g;
   vec3 stroke=mix(vec3(.30,.58,.77),vec3(.85,.96,1.),sunlight);
   color=mix(color,stroke,alpha*lines.r*mix(.71,.95,sunlight));
 }
 outColor=vec4(mix(airTint*glow,color,aa),mix(glow,1.,aa));
}`;
function shader(type,source){
 const obj=gl.createShader(type);gl.shaderSource(obj,source);gl.compileShader(obj);
 if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj));
 return obj;
}
function link(vs,fs){
 const p=gl.createProgram();
 gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 return p;
}
let program,space,boundaries;
try{
 program=link(vertex,fragment);
 space=createSpace(gl,link,vertex);
 boundaries=createBorders(gl,link);
 gl.useProgram(program);
}catch(error){fail();throw error}
const loc=Object.fromEntries(['size','surfaceView','light','borders','outlines','distanceR','focal','terrain','clock','seed','dayMap','nightMap','cloudMap','waterMap','heightMap'].map(k=>[k,gl.getUniformLocation(program,k)]));
const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
const compact=limit<5400||(navigator.deviceMemory&&navigator.deviceMemory<=4&&innerWidth<900);
const terrain=createTerrain(gl,program,compact);
const updateInfluence=window.InfluenceView.create(gl,program);
gl.uniform1f(loc.seed,weatherSeed);
gl.uniform1i(loc.outlines,9);
const noise=new Uint8Array(256*256*2);
for(let i=0;i<noise.length;i++)noise[i]=Math.random()*256;
gl.activeTexture(gl.TEXTURE8);
gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,256,256,0,gl.RG,gl.UNSIGNED_BYTE,noise);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
gl.generateMipmap(gl.TEXTURE_2D);
gl.uniform1i(gl.getUniformLocation(program,'noiseMap'),8);
const ext=gl.getExtension('EXT_texture_filter_anisotropic');
async function upload(unit,name,src,mono=false){
 const img=new Image();img.src=src;await img.decode();
 let pixels=img;
 const maxW=Math.min(limit,compact?(mono?2048:3072):8192);
 if(img.width>maxW)pixels=await createImageBitmap(img,{resizeWidth:maxW,resizeHeight:maxW/2,resizeQuality:'high'});
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
 gl.texImage2D(gl.TEXTURE_2D,0,mono?gl.R8:gl.RGBA8,mono?gl.RED:gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 if(ext&&unit===0)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 gl.generateMipmap(gl.TEXTURE_2D);gl.useProgram(program);gl.uniform1i(loc[name],unit);
 if(pixels!==img)pixels.close();
}
function loadElevation(){
 if(extra||compact)return;
 extra=true;
 const script=document.createElement('script');script.src='relief.js';
 script.onload=async()=>{try{await upload(4,'heightMap',window.relief.elev,true);gl.uniform1f(loc.terrain,1);delete window.relief;requestDraw()}catch(e){console.warn(e)}};
 document.head.append(script);
}
function resize(){
 const {left,width,height}=canvas.getBoundingClientRect();
 if(width<1||height<1)return false;
 viewport.left=left;viewport.width=width;viewport.height=height;
 // В узком окне оставляем поля у краёв диска и сохраняем дистанцию камеры.
 viewport.focal=Math.min(innerWidth,height,width*1.30)*FOCAL;
 res=Math.min(devicePixelRatio||1,2,Math.sqrt(3900000/(width*height)));
 const w=Math.round(width*res),h=Math.round(height*res);
 if(canvas.width!==w)canvas.width=w;
 if(canvas.height!==h)canvas.height=h;
 gl.viewport(0,0,w,h);
 return true;
}
function render(now,lon){
 const w=canvas.width,h=canvas.height,f=viewport.focal*res;
 const view=orbitView(yaw,lat),surfaceView=orbitView(lon,lat);
 const bodies=space.positions(view,time*1000/TURN);
 gl.disable(gl.SCISSOR_TEST);gl.clear(gl.COLOR_BUFFER_BIT);
 const opacity=boundaries.draw(w,h,f,dist,surfaceView,res,now);
 space.drawSky(w,h,f,dist,view,res,bodies,signalTime);
 gl.useProgram(program);
 gl.uniform1f(loc.clock,time);gl.uniform1f(loc.borders,opacity);
 updateInfluence(slow&&window.EarthMenus?.world());
 gl.uniform3fv(loc.light,bodies.sun);gl.uniformMatrix3fv(loc.surfaceView,false,surfaceView);
 gl.uniform2f(loc.size,w,h);gl.uniform1f(loc.distanceR,dist);gl.uniform1f(loc.focal,f);
 const r=Math.ceil(f*1.11/Math.sqrt(Math.max(.01,dist*dist-1.11*1.11)))+3;
 gl.enable(gl.SCISSOR_TEST);gl.scissor(Math.floor(w*.5)-r,Math.floor(h*.5)-r,r*2+2,r*2+2);
 gl.drawArrays(gl.TRIANGLES,0,3);
 // Размер и яркость зависят от фактического положения камеры во время зума.
 const amount=clamp((SATELLITE_LIMIT-dist)/(SATELLITE_LIMIT-START),0,1);
 const visibility=amount*amount*(3-2*amount);
 space.drawSatellites(w,h,f,dist,view,satelliteTime,res,bodies.sun,visibility);
 window.StartSites?.draw(surfaceView,dist,viewport,signalTime,reducedMotion.matches);
 gl.useProgram(program);
}
const wrap=x=>x-TAU*Math.floor((x+PI)/TAU);
function point(x,y,d,pitch){
 const f=viewport.focal;
 x=(x-viewport.width/2)/f;y=(viewport.height/2-y)/f;
 const a=1+x*x+y*y,disc=d*d-a*(d*d-1);
 if(disc<=0)return null;
 const u=(d-Math.sqrt(disc))/a,s=Math.sin(pitch),c=Math.cos(pitch),z=d-u;
 return [Math.atan2(x*u,z*c-y*u*s),Math.asin(clamp(y*u*c+z*s,-1,1))];
}
function changeDistance(d){
 const p=zoomOrigin;
 if(p){
  const before=point(p.x,p.y,dist,lat),after=point(p.x,p.y,d,lat);
  if(before&&after){
   lat=clamp(lat+before[1]-after[1],-TILT,TILT);
   yaw=wrap(yaw+before[0]-point(p.x,p.y,d,lat)[0]);
  }
 }
 dist=d;
}
function requestDraw(){
 if(ready&&!frame&&!document.hidden)frame=requestAnimationFrame(loop);
}
function wake(){idle=0;lastInput=performance.now();requestDraw()}
// Наведение на лабораторию даёт время нажать на метку при автооблёте.
const markers=document.getElementById('sites');
for(const name of ['pointermove','pointerdown','focusin'])markers.addEventListener(name,wake);
function focusSite(site,distance=2.32){
 centerMove=null;zoomOrigin=null;target=dist;
 const turn=wrap(site.lon*RAD+spin-yaw);
 flight={yaw,lat,dist,turn,pitch:clamp(site.lat*RAD,-TILT,TILT),distance,
  start:performance.now(),duration:reducedMotion.matches?0:500+Math.abs(turn)*225};
 wake();
}
function focusNight(){
 const world=window.EarthMenus?.world();
 if(!slow||!world)return;
 const {sun}=space.positions(orbitView(spin,0),time*1000/TURN);
 focusSite(window.InfluenceView.night(world.bots,sun),2.48);
}
function startGame(site){
 if(!ready||!selecting)return false;
 selecting=false;home=site;lastDraw=performance.now();
 focusSite(site,START);
 return true;
}
function setPaused(value){
 if(paused===!!value)return;
 // Не засчитываем время, проведённое в меню, при продолжении.
 paused=!!value;lastDraw=performance.now();requestDraw();
}
function loop(now){
 frame=0;if(!ready||document.hidden)return;
 // Размер меняется и во время анимации шторок. Обновляем до отрисовки кадра.
 const visible=resize();
 const dt=Math.max(0,now-lastDraw);
 const speed=slow?TURN/864000000:timeFactor;
 if(!paused&&!selecting){
  time+=dt*.001*speed;
  // При ускорении кампании оставляем время разглядеть аппарат над поверхностью.
  satelliteTime+=dt*.001*Math.min(1.5,speed);
  // На ускоренной партии сигналы сети всё равно различимы глазом.
  signalTime+=dt*.001;
  if(document.body.classList.contains('wiring')||document.body.classList.contains('inspecting'))idle=0;
  else if(!pointers.size){
   idle+=dt;
   const elapsed=clamp(idle-WAIT,0,dt);
   // При ×60 полный оборот за две секунды не дал бы выбрать лабораторию.
   spin=wrap(spin+elapsed*TAU*Math.min(2,speed)/TURN);
  }
 }
 const auto=!selecting&&!paused&&!pointers.size&&idle>=WAIT;
 if(flight){
  const t=flight.duration?clamp((now-flight.start)/flight.duration,0,1):1;
  const k=t*t*(3-2*t);
  yaw=wrap(flight.yaw+flight.turn*k);
  lat=flight.lat+(flight.pitch-flight.lat)*k;
  target=dist=flight.dist+(flight.distance-flight.dist)*k;
  if(t===1)flight=null;
 }
 if(centerMove){
  const t=clamp((now-centerMove.start)/320,0,1);
  lat=centerMove.from*(1-t*t*(3-2*t));
  if(t===1){lat=0;centerMove=null}
 }
 if(!visible){
  // Обе панели заняли всё окно. Симуляция и часы продолжают работать без WebGL.
  zoomOrigin=null;
 }else if(Math.abs(target-dist)>.00001){
  changeDistance(dist+(target-dist)*(1-Math.exp(-Math.min(64,dt)/74)));
 }else if(target!==dist)changeDistance(target);
 if(visible){
  const lon=wrap(yaw-spin);
  terrain.update(now,dt,point,dist,lon,lat,viewport,!centerMove&&(!auto||slow)&&now-lastInput>150&&Math.abs(target-dist)<.001);
  render(now,lon);
 }
 lastDraw=now;
 if(!selecting)window.EarthMenus?.tick(time,time*86400000/TURN,paused);
 frame=requestAnimationFrame(loop);
}
function beginGesture(){
 const [a,b]=pointers.values();
 if(!a){gesture=null;canvas.classList.remove('hold');return}
 gesture={x:a.x,y:a.y,yaw,lat,dist,gap:b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):0};
}
function zoom(d,p){
 centerMove=null;flight=null;
 target=clamp(d,1.095,MAX_DISTANCE);zoomOrigin=p?{x:p.x-viewport.left,y:p.y}:null;
 if(target<2.8){loadElevation();boundaries.load()}
 wake();
}
canvas.onpointerdown=e=>{
 if(e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(e.pointerType==='touch'){
  touchStart=pointers.size===1?{x:e.clientX,y:e.clientY,t:performance.now()}:null;
  if(!touchStart)lastTap=null;
 }
 flight=null;centerMove=null;target=dist;canvas.classList.add('hold');beginGesture();wake();
};
canvas.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const [a,b]=pointers.values();
 if(b){
   const gap=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
   zoom(1+(gesture.dist-1)*gesture.gap/gap,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});return;
 }
 const scale=(gesture.dist-1)/viewport.focal;
 yaw=wrap(gesture.yaw-(a.x-gesture.x)*scale/Math.max(.5,Math.cos(gesture.lat)));
 lat=clamp(gesture.lat+(a.y-gesture.y)*scale*.60,-TILT,TILT);wake();
};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
 if(!pointers.delete(e.pointerId))return;
 beginGesture();wake();
 if(e.pointerType==='touch'){
  const t=performance.now();
  const tap=e.type==='pointerup'&&touchStart&&t-touchStart.t<300&&Math.hypot(e.clientX-touchStart.x,e.clientY-touchStart.y)<10;
  if(tap&&lastTap&&t-lastTap.t<330&&Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<24){
   lastTap=null;centerEquator();
  }else lastTap=tap?{x:e.clientX,y:e.clientY,t}:null;
  touchStart=null;
 }
};
canvas.onwheel=e=>{
 e.preventDefault();const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
 zoom(1+(target-1)*Math.exp(clamp(dy*.00135,-.65,.65)),{x:e.clientX,y:e.clientY});
};
document.getElementById('sites').addEventListener('wheel',canvas.onwheel,{passive:false});
function centerEquator(){
 flight=null;target=dist;zoomOrigin=null;
 centerMove={from:lat,start:performance.now()};
 wake();
}
function reset(){
 flight=null;centerMove=null;zoomOrigin=null;
 yaw=home?wrap(home.lon*RAD+spin):START_YAW;
 lat=home?clamp(home.lat*RAD,-TILT,TILT):START_LAT;
 target=selecting?PREVIEW_DISTANCE:START;wake();
}
canvas.ondblclick=()=>{if(!centerMove)centerEquator()};
window.addEventListener('keydown',e=>{
 if(e.target.closest?.('dialog,select,input')||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey)return;
 if(map.inert&&e.key!=='Escape')return;
 const step=RAD*5*(dist-1)*.5;
 if(e.key.startsWith('Arrow')){flight=null;centerMove=null}
 switch(e.key){
  case 'ArrowLeft':yaw=wrap(yaw-step);break;
  case 'ArrowRight':yaw=wrap(yaw+step);break;
  case 'ArrowUp':lat=clamp(lat+step,-TILT,TILT);break;
  case 'ArrowDown':lat=clamp(lat-step,-TILT,TILT);break;
  case '+':case '=':zoom(1+(target-1)*.78,null);break;
  case '-':zoom(1+(target-1)/.78,null);break;
  case 'Home':centerEquator();break;
  case '0':reset();break;
  case 'Escape':{
   const preview=new URLSearchParams(location.search).get('lunar');
   location.href=/^[123]$/.test(preview)?'../lunar/index.html#'+preview:'../index.html';return;
  }
  default:return;
 }
 e.preventDefault();wake();
});
window.addEventListener('resize',requestDraw);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){cancelAnimationFrame(frame);frame=0}
 else{lastDraw=performance.now();requestDraw()}
});
canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
canvas.addEventListener('webglcontextrestored',()=>location.reload());
window.EarthView=Object.freeze({
 outlines(){return boundaries.outlines()},
 get state(){
  const {sun,moon}=space.positions(orbitView(yaw,lat),time*1000/TURN);
  return {ready,longitude:wrap(yaw-spin)/RAD,latitude:lat/RAD,distance:dist,
   cameraAzimuth:yaw/RAD,rotation:spin/RAD,sun,moon,slow,
   satellites:space.count,borderSegments:boundaries.count,borders:boundaries.opacity,
   detailTiles:terrain.count,cloudSeed:weatherSeed,seconds:time,
   paused,selecting,site:home?.name,gameSeconds:time*86400000/TURN,automatic:ready&&!selecting&&!paused&&!pointers.size&&idle>=WAIT};
 },
 setFactor(value){timeFactor=value;lastDraw=performance.now();requestDraw()},
 setFinalPhase(value){slow=!!value;lastDraw=performance.now();requestDraw()},
 setPaused,reset,centerEquator,focusSite,focusNight,startGame
});
resize();
Promise.all([space.ready,upload(0,'dayMap',atlas.day),upload(1,'nightMap',atlas.night),upload(2,'cloudMap',window.earthClouds,true),upload(3,'waterMap',atlas.spec,true)])
 .then(()=>{gl.uniform1i(loc.heightMap,3);delete window.atlas;delete window.earthClouds;lastDraw=lastInput=performance.now();ready=true;requestDraw();setTimeout(loadElevation,900)})
 .catch(e=>{fail();console.error(e)});
})();

'use strict';
// Небесные тела видны в той же перспективе, что и Земля. Размеры в км.
function createSpace(gl, link, fullscreen) {
 const EARTH=6371, MOON=1737.4, SUN=695700;
 const MOON_DISTANCE=384400, SUN_DISTANCE=149597870.7, COUNT=OrbitFleet.count;
 const sky=link(fullscreen,`#version 300 es
 precision highp float;
 uniform vec2 size;
 uniform vec3 axis,light;
 uniform float angular,focal,clock;
 ${window.solarCorona}
 uniform bool solar;
 uniform sampler2D moon;
 out vec4 pixel;
 void main(){
   vec3 ray=normalize(vec3(gl_FragCoord.xy-.5*size,-focal));
   vec3 right=normalize(cross(axis,vec3(0,1,0)));
   vec3 up=cross(right,axis);
   vec2 xy=vec2(dot(ray,right),dot(ray,up))/angular;
   float r=length(xy),aa=max(.01,fwidth(r));
   float inside=1.-smoothstep(1.-aa*.55,1.+aa*.55,r);
   if(solar){
     pixel=solarCorona(xy,r,inside,clock);
   }else{
     float z=sqrt(max(0.,1.-r*r));
     vec3 n=normalize(vec3(xy,z));
     vec2 uv=vec2(.5+atan(n.x,n.z)/6.2831853,.5-asin(n.y)/3.14159265);
     vec3 color=textureLod(moon,uv,1.8).rgb;
     vec3 normal=right*n.x+up*n.y-axis*n.z;
     float sun=max(0.,dot(normal,light));
     color*=vec3(.165,.205,.26)+1.07*pow(sun,.58)*vec3(1.,.98,.93);
     pixel=vec4(color*inside+vec3(.055,.058,.068)*exp(-r*1.2),inside);
   }
 }`);
 // Обе программы получают одну позицию каждого аппарата в системе камеры.
 const orbits=`
 precision highp float;
 uniform float time,dist,orbitDist,focal,scale,visibility,detail;
 uniform vec3 light;
 uniform vec2 size;
 layout(location=4) in vec4 locationId;
 layout(location=5) in vec4 motion;
 float hash(float key){return fract(sin(key*12.869+7.13)*9451.52);}
 float sunlight(vec3 p){
   float facing=dot(p,light);
   return facing>0.?1.:smoothstep(.955,1.04,dot(p,p)-facing*facing);
 }
 // Проверяем отрезок до аппарата, а не весь луч. Планета остаётся
 // непрозрачной и для исходной камеры, и для перспективы орбит.
 float coverage(vec3 p,float distanceR){
   vec3 v=p-vec3(0.,0.,distanceR);
   float t=-distanceR*v.z;
   if(t<=0.||t>=dot(v,v))return 1.;
   float clearance=distanceR*distanceR-1.-t*t/dot(v,v);
   return smoothstep(0.,.042,clearance);
 }
 float visibleFraction(vec3 p){
   float amount=coverage(p,dist);
   return dist==orbitDist?amount:min(amount,coverage(p,orbitDist));
 }`;
 const orbit=link(`#version 300 es
 ${orbits}
 out vec3 tint;
 out float brightness,beacon;
 void main(){
   float i=locationId.w;
   vec3 p=locationId.xyz;
   float amount=motion.w*visibleFraction(p);
   gl_Position=amount<=0.?vec4(2.,2.,2.,1.):vec4(2.*focal*p.xy/size,0.,orbitDist-p.z);
   float spec=pow(max(0.,cos(time*(.83+hash(i+500.))+i*3.6)),20.);
   beacon=1.-smoothstep(-.42,.12,dot(normalize(p),light));
   brightness=(.54+.38*hash(i+600.)+.67*spec)*(.45+.55*sunlight(p));
   brightness=amount*visibility*mix(brightness,1.04+.26*hash(i+600.)+.48*spec,beacon);
   tint=mix(vec3(.71,.875,1.),vec3(1.,.86,.62),pow(hash(i+100.),4.));
   float flash=pow(max(0.,cos(time*4.9+i*3.6)),8.);
   brightness=mix(brightness,amount*(.085+.43*flash)*(.38+.65*beacon),detail);
   gl_PointSize=scale*mix(7.5+2.6*spec+2.8*hash(i+700.)+3.6*beacon,21.+11.*flash,detail);
 }`,`#version 300 es
 precision highp float;
 in vec3 tint;
 in float brightness,beacon;
 out vec4 pixel;
 void main(){
   vec2 q=gl_PointCoord-.5;
   float r=dot(q,q);
   vec3 core=mix(tint,vec3(.70,.95,1.),beacon);
   vec3 halo=mix(.26*tint,vec3(.075,.29,.51),beacon);
   pixel=vec4(brightness*(1.15*core*exp(-133.*r)+halo*exp(-26.*r)),0.);
 }`);
 const satellite=link(`#version 300 es
 ${orbits}
 layout(location=0) in vec3 point;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec2 uv;
 layout(location=3) in float surface;
 out vec3 n,toward;
 out vec2 tex;
 flat out float material,solar,pulse,alpha;
 void main(){
   float i=locationId.w;
   vec3 tangent=motion.xyz;
   vec3 p=locationId.xyz;
   float z=orbitDist-p.z;
   // Вне поля зрения отсекаем экземпляр до расчётов освещения и ориентации.
   alpha=motion.w*detail*visibleFraction(p);
   if(alpha<=0.||any(greaterThan(abs(focal*p.xy),z*.5*size+vec2(focal*.13)))){
     gl_Position=vec4(2.,2.,2.,1.);return;
   }
   vec3 observer=vec3(-p.xy,z);
   vec3 radial=normalize(p);
   vec3 axis=normalize(cross(radial,tangent));
   // Корпус следует траектории. Две батареи слегка доворачиваются к Солнцу.
   vec3 front=normalize(radial+.36*tangent+.38*normalize(observer));
   vec3 along=normalize(cross(front,axis));
   mat3 frame=mat3(cross(along,front),along,front);
   if(surface==1.){
     float tilt=.56*dot(along,light);
     float c=cos(tilt),s=sin(tilt);
     frame=frame*mat3(1.,0.,0., 0.,c,s, 0.,-s,c);
   }else if(surface==7.){
     float tilt=-.56*dot(frame[0],light);
     float c=cos(tilt),s=sin(tilt);
     frame=frame*mat3(c,0.,-s, 0.,1.,0., s,0.,c);
   }
   float span=clamp(.074*focal/z,42.*scale,min(127.*scale,size.x*.22))*mix(.09,1.,detail);
   vec3 v=frame*point*(.5*span*z/focal)-observer;
   gl_Position=vec4(2.*focal*v.xy/size,-.98*v.z-.1,-v.z);
   toward=-v;
   n=frame*normal;
   tex=uv;
   material=surface;
   solar=sunlight(p);
   pulse=pow(max(0.,cos(time*4.9+i*3.6)),8.);
 }`,`#version 300 es
 precision highp float;
 in vec3 n,toward;
 in vec2 tex;
 flat in float material,solar,pulse,alpha;
 uniform vec3 light;
 out vec4 pixel;
 float seam(vec2 uv,vec2 aa,float halfWidth){
   vec2 line=abs(fract(uv+.5)-.5)/max(aa,vec2(.0001));
   return 1.-smoothstep(halfWidth,halfWidth+.65,min(line.x,line.y));
 }
 void main(){
   vec3 N=normalize(n),V=normalize(toward);
   vec3 R=reflect(-V,N);
   float sun=solar*max(0.,dot(N,light));
   float rim=1.-max(0.,dot(N,V));
   float shine=pow(max(0.,dot(R,light)),18.)*solar;
   float sky=smoothstep(-.6,.7,dot(R,vec3(.15,.83,.5)));
   vec3 metal=vec3(.49,.63,.77)*(.51+.45*sky+.35*rim)+vec3(.51,.43,.33)*sun;
   vec3 color=metal+.65*shine;
   float opacity=alpha;
   if(material==1.||material==7.){
     // Фотоэлементы, три секции и алюминиевый обод с фильтрацией тонких линий.
     vec2 pix=max(fwidth(tex),vec2(.0001));
     vec2 edge=min(tex,1.-tex)/pix;
     float border=1.-smoothstep(.50,1.08,min(edge.x,edge.y));
     opacity*=smoothstep(-.15,.88,min(edge.x,edge.y));
     vec2 cellsUV=material==7.?tex.yx:tex;
     vec2 cellPix=material==7.?pix.yx:pix;
     float grid=seam(cellsUV*vec2(12.,5.),cellPix*vec2(12.,5.),.04);
     float spar=seam(cellsUV*vec2(3.,1.),cellPix*vec2(3.,1.),.3);
     vec3 cells=mix(vec3(.018,.056,.16),vec3(.08,.30,.68),sky*.6+.4*sun);
     cells+=vec3(.095,.14,.196)*grid+vec3(.13,.25,.38)*shine;
     cells*=.83+.28*tex.y;
     color=mix(cells,metal*.87+.08+shine*.23,max(border,.74*spar));
   }else if(material==2.){
     // Тёплая фольга экранирования.
     float fold=cos(tex.y*38.+sin(tex.x*17.)*4.);
     color=(.55+.18*fold+.33*sun+.42*shine)*vec3(1.,.65,.21);
   }else if(material==3.){
     color=vec3(.04,.081,.12)+.13*metal+.22*shine;
   }else if(material==4.){
     color=vec3(.22,.91,1.)*(.92+1.4*pulse);
   }else if(material==5.){
     color=vec3(1.,.28,.092)*(1.+pulse);
   }else if(material==6.){
     color=vec3(.27,.34,.43)+.36*metal+.31*sun+shine*.16;
   }
   pixel=vec4(color*opacity,opacity);
 }`);
 // По одной сетке на тип. В динамическом буфере только положение,
 // направление, яркость и номер орбиты, по 32 байта на спутник.
 const fleet=OrbitFleet.create();
 const stream=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,stream);
 gl.bufferData(gl.ARRAY_BUFFER,COUNT*32,gl.DYNAMIC_DRAW);
 function positionsAt(start,divisor){
   gl.bindBuffer(gl.ARRAY_BUFFER,stream);
   for(let field=0;field<2;field++){
     gl.vertexAttribPointer(4+field,4,gl.FLOAT,false,32,start*32+field*16);
     gl.enableVertexAttribArray(4+field);
     gl.vertexAttribDivisor(4+field,divisor);
   }
 }
 const dots=gl.createVertexArray();gl.bindVertexArray(dots);positionsAt(0,0);
 const fleetMeshes=Array.from({length:OrbitFleet.kinds},(_,type)=>{
   const {vertices,indices}=Spacecraft.mesh(type);
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
   for(const [idx,size,offset] of [[0,3,0],[1,3,3],[2,2,6],[3,1,8]]){
     gl.vertexAttribPointer(idx,size,gl.FLOAT,false,36,4*offset);
     gl.enableVertexAttribArray(idx);
   }
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
   positionsAt(type*OrbitFleet.batch,1);
   return {vao,count:indices.length};
 });
 gl.bindVertexArray(null);
 // Звёзды находятся на небесной сфере, их направления постоянны в мировых координатах.
 const arm=createGalacticArm(gl,link,fullscreen);
 const starBase=17800,starCount=starBase+27000;
 const stars=link(`#version 300 es
 precision highp float;
 uniform float focal,scale,clock;
 uniform mat3 view;
 uniform vec2 size;
 layout(location=0) in vec4 star;
 out vec3 tint;
 void main(){
   vec3 v=view*star.xyz;
   gl_Position=vec4(2.*focal*v.xy/size,0.,-v.z);
   float luminosity=abs(star.w);
   vec3 color=star.w>0.?vec3(.76,.87,1.):vec3(1.,.89,.71);
   bool dust=gl_VertexID>=${starBase};
   float t=dot(star.xyz,vec3(1731.,7951.,4193.));
   float sparkle=sin(t+clock*(.8+1.6*fract(t)))*.16+.1*sin(t*2.7+clock*1.12);
   float gleam=pow(max(0.,cos(.69*clock+t*3.1)),14.)*luminosity;
   float intensity=(dust?.086:.154)+luminosity*(dust?.42:.62);
   tint=color*intensity*(1.+sparkle+.34*gleam);
   gl_PointSize=(dust?1.98+1.83*luminosity:2.9+3.46*luminosity+.58*gleam)*scale;
 }`,`#version 300 es
 precision highp float;
 in vec3 tint;
 out vec4 pixel;
 void main(){
   vec2 v=gl_PointCoord-.5;
   float r=dot(v,v);
   pixel=vec4(tint*(exp(-60.*r)+.086*exp(-16.*r)),0.);
 }`);
 const starData=new Float32Array(starCount*4);
 let seed=87325;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<starBase;i++){
   const lon=2*Math.PI*random(),y=random()*2-1,r=Math.sqrt(1-y*y);
   starData.set([r*Math.sin(lon),y,r*Math.cos(lon),(random()<.23?-1:1)*random()**4],4*i);
 }
 for(let i=starBase;i<starCount;i++)starData.set(arm.star(),4*i);
 const starVao=gl.createVertexArray();
 gl.bindVertexArray(starVao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,starData,gl.STATIC_DRAW);
 gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
 gl.bindVertexArray(null);
 const locations=(prog,keys)=>Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(prog,k)]));
 const skyLoc=locations(sky,['size','axis','angular','focal','solar','moon','light','clock']);
 const starLoc=locations(stars,['size','view','focal','scale','clock']);
 const satUniforms=['time','size','dist','orbitDist','focal','scale','light','detail'];
 const satLoc=locations(orbit,[...satUniforms,'visibility']);
 const craftLoc=locations(satellite,satUniforms);
 gl.useProgram(sky);
 gl.uniform1i(skyLoc.moon,7);
 const lunar=new Image();
 lunar.src=window.lunarSource;
 const ready=lunar.decode().then(()=>{
   gl.activeTexture(gl.TEXTURE7);
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,lunar);
   gl.generateMipmap(gl.TEXTURE_2D);
   delete window.lunarSource;
 });
 // Широта Солнца задаёт сезон. Положение Луны отсчитывается от оси Земли.
 const radians=Math.PI/180,lon=-26*radians,dec=17*radians,inclination=14*radians;
 const sunWorld=[Math.sin(lon)*Math.cos(dec),Math.sin(dec),Math.cos(lon)*Math.cos(dec)];
 function transform(view,[x,y,z]){
   return [view[0]*x+view[3]*y+view[6]*z,
           view[1]*x+view[4]*y+view[7]*z,
           view[2]*x+view[5]*y+view[8]*z];
 }
 function positions(view,days) {
   const phase=2*Math.PI*days/27.3+Math.PI;
   const moonWorld=[Math.sin(phase),Math.cos(phase)*Math.sin(inclination),Math.cos(phase)*Math.cos(inclination)];
   return {sun:transform(view,sunWorld),moon:transform(view,moonWorld)};
 }
 const nightView=new Float32Array(9);
 function drawSky(w,h,f,dist,view,scale,bodies,clock) {
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   // Небо медленно скользит целиком, не смещая звёзды относительно пылевых полос.
   // Скорость не зависит от ускорения партии.
   const delta=.065*Math.sin(clock*.0095);
   const c=Math.cos(delta),s=Math.sin(delta);
   for(let i=0;i<3;i++){
     nightView[i]=view[i]*c-view[i+6]*s;
     nightView[i+3]=view[i+3];
     nightView[i+6]=view[i]*s+view[i+6]*c;
   }
   arm.draw(w,h,f,nightView);
   gl.useProgram(stars);gl.bindVertexArray(starVao);
   gl.uniform1f(starLoc.clock,clock);
   gl.uniformMatrix3fv(starLoc.view,false,nightView);gl.uniform2f(starLoc.size,w,h);
   gl.uniform1f(starLoc.focal,f);gl.uniform1f(starLoc.scale,scale);
   gl.drawArrays(gl.POINTS,0,starCount);gl.bindVertexArray(null);
   gl.useProgram(sky);
   gl.uniform3fv(skyLoc.light,bodies.sun);gl.uniform1f(skyLoc.clock,clock);
   gl.uniform2f(skyLoc.size,w,h);gl.uniform1f(skyLoc.focal,f);
   gl.enable(gl.SCISSOR_TEST);
   function disc(isSun,radius,distance,[x,y,z]) {
     x*=distance;y*=distance;z=z*distance-dist*EARTH;
     const len=Math.hypot(x,y,z),angular=radius/len;
     // Отбрасываем тела позади наблюдателя и бережём точность у плоскости камеры.
     if(z>=-.001*len)return;
     const halo=isSun?65:5;
     const half=Math.ceil(f*angular*(len/z)**2*halo)+2;
     const cx=Math.round(w*.5-f*x/z),cy=Math.round(h*.5-f*y/z);
     if(cx+half<0||cy+half<0||cx-half>w||cy-half>h)return;
     const left=Math.max(0,cx-half),bottom=Math.max(0,cy-half);
     gl.scissor(left,bottom,Math.min(w,cx+half)-left,Math.min(h,cy+half)-bottom);
     gl.uniform3f(skyLoc.axis,x/len,y/len,z/len);
     gl.uniform1f(skyLoc.angular,angular);gl.uniform1i(skyLoc.solar,isSun?1:0);
     gl.drawArrays(gl.TRIANGLES,0,3);
   }
   disc(true,SUN,SUN_DISTANCE,bodies.sun);
   disc(false,MOON,MOON_DISTANCE,bodies.moon);
 }
 function drawSatellites(w,h,f,dist,view,time,scale,light,visibility) {
   gl.disable(gl.SCISSOR_TEST);
   if(visibility<=0){gl.disable(gl.BLEND);return}
   const {data,counts,dist:orbitDist,focal,detail}=fleet.track(view,dist,f,w,h,time,scale);
   gl.bindBuffer(gl.ARRAY_BUFFER,stream);
   gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
   function setup(program,loc){
     gl.useProgram(program);
     gl.uniform2f(loc.size,w,h);gl.uniform1f(loc.time,time);
     gl.uniform1f(loc.dist,dist);gl.uniform1f(loc.orbitDist,orbitDist);
     gl.uniform1f(loc.focal,focal);gl.uniform1f(loc.detail,detail);
     gl.uniform3fv(loc.light,light);
     gl.uniform1f(loc.scale,scale*Math.sqrt(visibility));
   }
   if(detail>0){
     setup(satellite,craftLoc);
     gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
     gl.enable(gl.CULL_FACE);
     for(let type=0;type<counts.length;type++){
       if(!counts[type])continue;
       const craft=fleetMeshes[type];
       gl.bindVertexArray(craft.vao);
       gl.drawElementsInstanced(gl.TRIANGLES,craft.count,gl.UNSIGNED_SHORT,0,counts[type]);
     }
     gl.bindVertexArray(null);
     gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
   }
   // Свечение маяка остаётся поверх аппарата и в тени Земли.
   setup(orbit,satLoc);
   gl.uniform1f(satLoc.visibility,visibility);
   gl.bindVertexArray(dots);gl.drawArrays(gl.POINTS,0,COUNT);gl.bindVertexArray(null);
   gl.disable(gl.BLEND);
 }
 return {ready,positions,drawSky,drawSatellites,count:COUNT};
}

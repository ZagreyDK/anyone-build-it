'use strict';
// Неподвижный участок небесной сферы. И полоса пыли, и её звёзды используют
// одно преобразование из местной долготы и широты в мировые координаты.
window.createGalacticArm=function(gl,link,fullscreen){
 const rad=Math.PI/180,lon=-108*rad,lat=32*rad,tilt=25*rad;
 const c=Math.cos(lon),s=Math.sin(lon),u=Math.sin(lat),v=Math.cos(lat);
 const mid=[-s*v,-u,-c*v],east=[c,0,-s],up=[-s*u,v,-c*u];
 const width=3.12,height=.78;
 function direction(a,b){
  const front=Math.cos(a)*Math.cos(b),along=Math.sin(a)*Math.cos(b),side=Math.sin(b);
  const x=along*Math.cos(tilt)-side*Math.sin(tilt),y=side*Math.cos(tilt)+along*Math.sin(tilt);
  return [mid[0]*front+east[0]*x+up[0]*y,mid[1]*front+east[1]*x+up[1]*y,mid[2]*front+east[2]*x+up[2]*y];
 }
 const W=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),innerWidth<700?1024:2048),H=W/4;
 const bake=link(fullscreen,`#version 300 es
 precision highp float;
 uniform sampler2D field;
 uniform vec2 size;
 out vec4 pixel;
 vec4 noise(vec2 p){
   vec2 f=fract(p);
   return textureLod(field,(floor(p)+.5+f*f*(3.-2.*f))/256.,0.)-.5;
 }
 vec4 cloud(vec2 p){
   mat2 rot=mat2(1.63,1.26,-1.26,1.63);
   vec4 n=noise(p)*.52;
   for(int i=1;i<7;i++){
     p=rot*p+vec2(16.37,58.4);
     n+=noise(p)*(.52*pow(.62,float(i)));
   }
   return n;
 }
 float gauss(float x){return exp(-x*x);}
 void main(){
   vec2 st=gl_FragCoord.xy/size;
   vec2 p=(st-.5)*vec2(3.12,.78);
   float x=p.x,y=p.y;
   float fade=(1.-smoothstep(.72,1.54,abs(x)))*(1.-smoothstep(.245,.38,abs(y)));
   vec4 flow=cloud(p*4.85+vec2(14.,21.));
   vec4 dust=cloud(p*15.+.98*flow.xy+vec2(31.,3.));
   vec4 grain=noise(gl_FragCoord.xy);
   float bulge=gauss((x+.38)/.34);
   float lane=y-.023*sin(5.*x)-.012*cos(12.*x)+.044*flow.x+.019*dust.x;
   float broad=gauss(lane/(.132+.045*bulge));
   float narrow=gauss((lane+.033*flow.y)/(.047+.03*bulge));
   float light=(.43+.64*bulge+.42*flow.z)*(1.+1.16*dust.z+.44*flow.w);
   float ridge=gauss((lane+.016+.055*flow.y+.016*dust.y)/(.019+.022*bulge));
   float fork=gauss((lane-.029+.063*flow.w+.018*dust.z)/.013);
   float dark=clamp(ridge*(.74+1.6*dust.x)+.62*fork+.59*flow.x+.74*dust.w,0.,.97);
   vec3 haze=mix(vec3(.10,.18,.33),vec3(.29,.215,.21),.33+.36*flow.w+.25*bulge);
   vec3 stars=mix(vec3(.225,.285,.44),vec3(.52,.397,.266),smoothstep(.12,1.,bulge+flow.z*.86));
   vec3 cloudLight=haze*broad*light*.61+stars*narrow*light*.56;
   cloudLight*=1.-dark;
   cloudLight+=vec3(.055,.058,.094)*gauss(lane/.216)*(.5+flow.x+.4*dust.z);
   cloudLight+=vec3(.23,.044,.086)*broad*smoothstep(.22,.54,flow.z+.8*dust.z);
   float grainGain=1.+.55*grain.x+1.32*max(0.,grain.y-.33);
   float dustStars=pow(max(0.,grain.w+.5),24.)*(.09+.32*narrow)*broad*(1.-dark);
   vec3 rgb=max(vec3(0.),cloudLight*grainGain+vec3(.82,.88,1.)*dustStars);
   pixel=vec4(rgb*fade,1.);
 }`);
 // Шум туманностей просчитывается однократно, а не для каждого кадра.
 const before=gl.getParameter(gl.VIEWPORT),slot=gl.getParameter(gl.ACTIVE_TEXTURE);
 const tex=gl.createTexture(),noise=gl.createTexture(),fb=gl.createFramebuffer();
 const unit=11;
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 let seed=38155;
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const grains=new Uint8Array(256*256*4);
 for(let i=0;i<grains.length;i++)grains[i]=rng()*256;
 gl.bindTexture(gl.TEXTURE_2D,noise);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,grains);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.useProgram(bake);gl.uniform1i(gl.getUniformLocation(bake,'field'),unit);
 gl.uniform2f(gl.getUniformLocation(bake,'size'),W,H);gl.viewport(0,0,W,H);
 gl.drawArrays(gl.TRIANGLES,0,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);
 gl.deleteTexture(noise);gl.deleteProgram(bake);
 gl.bindTexture(gl.TEXTURE_2D,tex);gl.generateMipmap(gl.TEXTURE_2D);
 gl.activeTexture(slot);gl.viewport(...before);
 const arm=link(`#version 300 es
 precision highp float;
 uniform mat3 view;
 uniform vec2 size;
 uniform float focal;
 layout(location=0) in vec3 point;
 layout(location=1) in vec2 coord;
 out vec2 uv;
 void main(){
  vec3 v=view*point;
  gl_Position=vec4(2.*focal*v.xy/size,0.,-v.z);
  uv=coord;
 }`,`#version 300 es
 precision highp float;
 uniform sampler2D galaxy;
 in vec2 uv;
 out vec4 pixel;
 void main(){pixel=vec4(texture(galaxy,uv).rgb,0.);}
 `);
 const verts=[],indices=[],cols=96,rows=24;
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const a=i/cols,b=j/rows;
  verts.push(...direction((a-.5)*width,(b-.5)*height),a,b);
  if(i<cols&&j<rows){
   const n=j*(cols+1)+i;
   indices.push(n,n+1,n+cols+1,n+1,n+cols+2,n+cols+1);
  }
 }
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
 gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(0);
 gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);gl.enableVertexAttribArray(1);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 gl.bindVertexArray(null);gl.useProgram(arm);
 gl.uniform1i(gl.getUniformLocation(arm,'galaxy'),unit);
 const loc=['size','view','focal'].map(k=>gl.getUniformLocation(arm,k));
 function draw(w,h,f,view){
  gl.useProgram(arm);gl.bindVertexArray(vao);
  gl.uniform2f(loc[0],w,h);gl.uniformMatrix3fv(loc[1],false,view);gl.uniform1f(loc[2],f);
  gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
  gl.bindVertexArray(null);
 }
 function star(){
  const a=(rng()+rng()-1)*1.5;
  const b=.019*Math.sin(a*5.)+.104*(rng()+rng()+rng()-1.5)*(rng()<.66?1:1.9);
  return [...direction(a,b),(rng()<.24?-1:1)*(.028+.97*rng()**8)];
 }
 return {draw,star};
};

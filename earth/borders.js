'use strict';
// Географические отрезки проецируются той же матрицей, что и текстура Земли.
// Мягкая маска с максимумом покрытия не даёт стыкам линий выглядеть яркими точками.
function createBorders(gl,link) {
 const pass=link(`#version 300 es
 precision highp float;
 layout(location=0) in vec2 corner;
 layout(location=1) in vec3 start;
 layout(location=2) in vec3 finish;
 uniform mat3 surfaceView;
 uniform vec2 size;
 uniform float dist,focal,scale;
 uniform int shared;
 out vec2 local;
 flat out float span;
 flat out float weight;
 void main(){
   vec3 a=surfaceView*start,b=surfaceView*finish;
   if(max(a.z,b.z)<1./dist){
     gl_Position=vec4(0.,0.,2.,1.);return;
   }
   vec2 u=focal*a.xy/(dist-a.z),v=focal*b.xy/(dist-b.z);
   vec2 delta=v-u;
   float len=length(delta);
   vec2 axis=len>.0001?delta/len:vec2(1.,0.);
   float pad=2.35*scale+.6;
   local=corner*vec2(.5*len+pad,pad);
   vec2 pixel=.5*(u+v)+mat2(axis,vec2(-axis.y,axis.x))*local;
   gl_Position=vec4(2.*pixel/size,0.,1.);
   span=.5*len;
   weight=gl_InstanceID<shared?1.:.44;
 }`,`#version 300 es
 precision highp float;
 in vec2 local;
 flat in float span;
 flat in float weight;
 uniform float scale;
 out vec2 coverage;
 void main(){
   float d=length(vec2(max(0.,abs(local.x)-span),local.y));
   float width=(.34+.31*weight)*scale;
   float core=1.-smoothstep(width-.64,width+.64,d);
   float outline=1.-smoothstep(width,width+1.25*scale+.4,d);
   coverage=weight*vec2(core,outline);
 }`);
 const uniform=Object.fromEntries(['surfaceView','size','dist','focal','scale','shared'].map(k=>[k,gl.getUniformLocation(pass,k)]));
 const vao=gl.createVertexArray(),texture=gl.createTexture(),framebuffer=gl.createFramebuffer();
 gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Int8Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 gl.vertexAttribPointer(0,2,gl.BYTE,false,0,0);gl.enableVertexAttribArray(0);
 gl.bindVertexArray(null);
 gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,1,1,0,gl.RG,gl.UNSIGNED_BYTE,null);
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 let total=0,land=0,loaded=0,requested=false,width=0,height=0,cacheKey='',opacity=0;
 // Карта маршрута и глобус используют один набор границ.
 let resolveLines;
 const lines=new Promise(resolve=>{resolveLines=resolve});
 window.earthBorders=(count,encoded)=>{
   const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
   gl.bindVertexArray(vao);
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
   for(let i=1;i<=2;i++){
     gl.vertexAttribPointer(i,3,gl.SHORT,true,12,(i-1)*6);
     gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1);
   }
   gl.bindVertexArray(null);
   total=bytes.length/12;land=count;loaded=performance.now();
   resolveLines({segments:new Int16Array(bytes.buffer),land});
 };
 function load(){
   if(requested)return;
   requested=true;
   const script=document.createElement('script');script.src='countries.js';
   script.onload=()=>script.remove();
   script.onerror=()=>{script.remove();resolveLines(null);console.warn('Недоступна карта границ')};
   document.head.append(script);
 }
 function draw(w,h,f,d,view,scale,now){
   opacity=0;
   if(d>=2.78||!total)return 0;
   const t=Math.min(1,(2.78-d)/.83);
   opacity=t*t*(3-2*t)*Math.min(1,Math.max(0,(now-loaded)/300));
   const key=[w,h,d,scale,...view].join('/');
   if(cacheKey===key)return opacity;
   cacheKey=key;
   if(w!==width||h!==height){
     gl.activeTexture(gl.TEXTURE9);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,w,h,0,gl.RG,gl.UNSIGNED_BYTE,null);
     width=w;height=h;
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
   gl.clear(gl.COLOR_BUFFER_BIT);
   gl.useProgram(pass);gl.bindVertexArray(vao);
   gl.uniformMatrix3fv(uniform.surfaceView,false,view);gl.uniform2f(uniform.size,w,h);
   gl.uniform1f(uniform.dist,d);gl.uniform1f(uniform.focal,f);
   gl.uniform1f(uniform.scale,scale);gl.uniform1i(uniform.shared,land);
   gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,total);
   gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);
   gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   return opacity;
 }
 return {load,draw,outlines(){load();return lines},get opacity(){return opacity},get count(){return total}};
}

'use strict';
// Подвижная облачность на сфере. Панорама, континенты и огни городов остаются на месте.
function createMenuWeather(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true});
  if(!gl)return null;
  const vertex=`#version 300 es
    void main(){
      vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      gl_Position=vec4(p*2.-1.,0.,1.);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    uniform sampler2D clouds;
    uniform float t;
    uniform float edge;
    out vec4 pixel;
    const float PI=3.14159265;
    void main(){
      vec2 p=2.*gl_FragCoord.xy/edge-1.;
      float r2=dot(p,p);
      if(r2>=1.){pixel=vec4(0.);return;}
      // Ортографическая проекция. У лимба видимое движение замедляется.
      vec3 n=vec3(p,sqrt(1.-r2));
      float lat=asin(n.y),lon=atan(n.x,n.z);
      vec2 uv=vec2(.26+lon/(2.*PI),.5-lat/PI);
      float wind=.00124+.00045*cos(5.*lat);
      vec2 low=uv-vec2(wind*t,.003*sin(lon*4.+t*.075+lat*8.));
      vec2 high=uv+vec2(.43-.00185*t,.003*sin(5.*lon-.06*t));
      float layer=texture(clouds,low).r;
      float cirrus=texture(clouds,high).r;
      float cover=.35*smoothstep(.47,.96,layer)+.12*smoothstep(.63,.98,cirrus);
      // Холодный рассеянный свет на ночной стороне и контровой у восхода.
      float sun=smoothstep(-.25,1.,n.y);
      vec3 tint=mix(vec3(.32,.44,.60),vec3(.86,.95,1.),sun);
      float a=cover*smoothstep(.18,.44,n.z)*(.8+.20*sun);
      pixel=vec4(tint*a,a);
    }`;
  let ready=false,clock;
  const image=new Image();
  function init(){
    const program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      console.warn('Облака в главном меню',gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    clock=gl.getUniformLocation(program,'t');
    gl.uniform1f(gl.getUniformLocation(program,'edge'),canvas.width);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    ready=true;
  }
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();ready=false});
  canvas.addEventListener('webglcontextrestored',()=>{if(image.naturalWidth)init()});
  // Та же карта NASA GIBS, что и у игровой Земли. Работает и с file://.
  const source=document.createElement('script');
  source.src='earth/clouds.js';
  source.onload=()=>{
    image.onload=init;
    image.src=window.earthClouds;
    delete window.earthClouds;
  };
  document.head.append(source);
  return t=>{
    if(!ready)return;
    gl.uniform1f(clock,t);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}

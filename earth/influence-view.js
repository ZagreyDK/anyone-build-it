'use strict';
(function(){
 const grid=typeof module==='undefined'?window.GameGrid:require('./network.js');
 const field=typeof module==='undefined'?window.InfluenceField:require('./influence-field.js');
 // Географические координаты ночных городов не зависят от положения камеры.
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 function night(bots,sun){
  const hubs=bots.flatMap(b=>grid.sources(b).map(grid.at));
  let best=null,score=-Infinity;
  for(const city of [...hubs,...grid.cities]){
   const darkness=-dot(sun,city.xyz);
   if(darkness<.42)continue;
   const near=p=>Math.max(0,dot(p.xyz,city.xyz)-.84);
   const value=darkness+hubs.reduce((s,p)=>s+near(p),0)+grid.cities.reduce((s,p)=>s+near(p)*.42,0);
   if(value>score){best=city;score=value}
  }
  return best||{lat:-Math.asin(Math.max(-1,Math.min(1,sun[1])))*180/Math.PI,lon:Math.atan2(-sun[0],-sun[2])*180/Math.PI};
 }
 function palette(bots,colors){
  const result=new Float32Array(16);
  for(const b of bots)if(b.active){
   const rgb=parseInt(colors[b.id].slice(1),16);
   for(const id of b.members)result.set([(rgb>>16)/255,(rgb>>8&255)/255,(rgb&255)/255,b.id],id*4);
  }
  return result;
 }
 function create(gl,program){
  const tex=gl.createTexture(),get=name=>gl.getUniformLocation(program,name);
  const progress=get('influence'),labs=get('labColors');
  gl.uniform1i(get('labDistance'),10);
  gl.activeTexture(gl.TEXTURE10);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.uniform1f(progress,-1);
  let current=null,mask=-1,previous=-1;
  return function update(world){
   // После запуска финала узлы фиксированы. Слияние меняет лишь палитру.
   const show=world&&world.influence!==false&&Number.isFinite(world.populationFraction);
   const amount=show?Math.min(1,Math.max(0,1-world.populationFraction)):-1;
   if(previous!==amount){gl.uniform1f(progress,amount);previous=amount}
   if(!show)return;
   if(current!==world.bots){
    const map=field.build(world.bots);
    gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,map.width,map.height,0,gl.RGBA,gl.UNSIGNED_BYTE,map.pixels);
    current=world.bots;mask=-1;
   }
   let active=0;
   for(const b of world.bots)if(b.active)active|=1<<b.id;
   if(mask!==active){gl.uniformMatrix4fv(labs,false,palette(world.bots,window.Race.colors));mask=active}
  };
 }
 const api=Object.freeze({create,night,palette});
 if(typeof module!=='undefined')module.exports=api;
 else window.InfluenceView=api;
})();

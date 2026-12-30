'use strict';
(function(){
 const grid=typeof module==='undefined'?window.GameGrid:require('./network.js');
 // Значения RGBA относятся к исходным лабораториям даже после объединения.
 // Владелец и цвет могут смениться без пересчёта расстояний.
 function build(bots,width=512,height=256){
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)
   throw new RangeError('Размеры карты должны быть положительными целыми числами');
  const pixels=new Uint8Array(width*height*4).fill(255);
  const sin=new Float64Array(width),cos=new Float64Array(width);
  for(let x=0;x<width;x++){
   const lon=((x+.5)/width-.5)*2*Math.PI;
   sin[x]=Math.sin(lon);cos[x]=Math.cos(lon);
  }
  const best=new Float64Array(width);
  for(const bot of bots){
   if(!Number.isInteger(bot?.id)||bot.id<0||bot.id>=4)continue;
   const nodes=grid.sources(bot).map(id=>{
    const [a,b,c]=grid.at(id).xyz,line=new Float64Array(width);
    for(let x=0;x<width;x++)line[x]=a*sin[x]+c*cos[x];
    return {line,b};
   });
   for(let y=0;y<height;y++){
    const lat=(.5-(y+.5)/height)*Math.PI;
    const radius=Math.cos(lat),north=Math.sin(lat);
    best.fill(-1);
    // У ближайшего узла скалярное произведение максимально.
    for(const {line,b} of nodes){
     const offset=north*b;
     for(let x=0;x<width;x++)best[x]=Math.max(best[x],radius*line[x]+offset);
    }
    // Квадрат половины хорды равен (1 − cos угла) / 2.
    for(let x=0,i=y*width*4+bot.id;x<width;x++,i+=4)
     pixels[i]=Math.round(255*Math.sqrt(Math.max(0,(1-best[x])*.5)));
   }
  }
  return {pixels,width,height};
 }
 const api=Object.freeze({build});
 if(typeof module!=='undefined')module.exports=api;
 else window.InfluenceField=api;
})();

'use strict';
(()=>{
 const count=100,kinds=4,batch=count/kinds;
 const sat=x=>Math.min(1,Math.max(0,x));
 function fade(x){const t=sat(x);return t*t*(3-2*t)}
 // Радиус в долях земного, наклон, долгота восходящего узла и начальная
 // фаза. В каждой из десяти плоскостей по десять равномерно разнесённых
 // аппаратов. В пределах одной группы выдержаны общая высота и период.
 const planes=[
  [1.078,53, 12, 0],[1.078,53,102, 9],[1.078,53,192,18],[1.078,53,282,27],
  [1.131,72, 43, 4],[1.131,72,163,16],[1.131,72,283,28],
  [1.197,29, 66, 6],[1.197,29,246,24],[1.276,4,0,13]
 ];
 const inPlane=count/planes.length;
 function element(id){
   const [r,inclination,node,offset]=planes[Math.floor(id/inPlane)],rad=Math.PI/180;
   const c=Math.cos(node*rad),s=Math.sin(node*rad),inc=inclination*rad;
   return {id,r,phase:(offset+360*(id%inPlane)/inPlane)*rad,speed:.038*(1.13/r)**1.5,
    ax:c,az:s,bx:s*Math.cos(inc),by:Math.sin(inc),bz:-c*Math.cos(inc)};
 }
 function create(){
  const data=new Float32Array(count*8),counts=new Uint8Array(kinds),near=[];
  const bodies=Array.from({length:count},(_,id)=>element(id));
  const result={data,counts,dist:0,focal:0,detail:0};
  function track(view,dist,focal,width,height,time,scale=1){
   // На близком плане камера остаётся выше орбит. Продолжаем приближение
   // через угол обзора, чтобы аппараты разъезжались от центра кадра.
   const d=dist<2.16?1.90+.26*Math.exp((dist-2.16)/.26):dist;
   const zoom=fade((1.91-dist)/.815);
   const macro=fade((1.42-dist)/.325);
   const f=focal*(1+1.21*zoom+4.65*macro*macro);
   const detail=fade((1.90-dist)/.55);
   result.dist=d;result.focal=f;result.detail=detail;
   counts.fill(0);data.fill(0);near.length=0;
   const extra=zoom>.1?1.27:1.04;
   for(const b of bodies){
    const phi=b.phase+b.speed*time,c=Math.cos(phi),s=Math.sin(phi);
    const x=b.r*(b.ax*c+b.bx*s),y=b.r*b.by*s,z=b.r*(b.az*c+b.bz*s);
    const px=view[0]*x+view[3]*y+view[6]*z,py=view[1]*x+view[4]*y+view[7]*z,pz=view[2]*x+view[5]*y+view[8]*z;
    // Скрытый за планетой аппарат не должен отнять место у ближнего.
    if(pz<1/d&&d*d*(px*px+py*py)<=(px*px+py*py+(d-pz)*(d-pz)))continue;
    const k=f/(d-pz),mx=Math.abs(px*k),my=Math.abs(py*k);
    if(mx>extra*width*.5+74*scale||my>extra*height*.5+74*scale)continue;
    const tx=b.bx*c-b.ax*s,ty=b.by*c,tz=b.bz*c-b.az*s;
    b.px=px;b.py=py;b.pz=pz;
    b.tx=view[0]*tx+view[3]*ty+view[6]*tz;
    b.ty=view[1]*tx+view[4]*ty+view[7]*tz;
    b.tz=view[2]*tx+view[5]*ty+view[8]*tz;
    b.range=Math.max(mx/(width*.5+64*scale),my/(height*.5+64*scale));
    near.push(b);
   }
   // Плавно убираем дальние от центра кадра силуэты, если несколько орбит
   // совпали. В точке обмена видимость обоих аппаратов непрерывна.
   const trim=fade((1.49-dist)/.28),single=fade((1.29-dist)/.135);
   if(trim>0)near.sort((a,b)=>a.range-b.range);
   const limit=near[2]?.range??1.27,closest=near[1]?.range??1.27;
   for(const b of near){
    if(b.range>1.01)continue;
    const pair=1-trim*(1-fade((limit-b.range)/.19));
    const opacity=pair*(1-single*(1-fade((closest-b.range)/.19)));
    if(opacity<=.001)continue;
    const type=(b.id+(b.id>>4))%kinds,i=(type*batch+counts[type]++)*8;
    data[i]=b.px;data[i+1]=b.py;data[i+2]=b.pz;data[i+3]=b.id;
    data[i+4]=b.tx;data[i+5]=b.ty;data[i+6]=b.tz;data[i+7]=opacity;
   }
   return result;
  }
  return {track};
 }
 const api=Object.freeze({count,kinds,batch,inPlane,element,create});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.OrbitFleet=api;
})();

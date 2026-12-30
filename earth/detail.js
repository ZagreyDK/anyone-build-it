'use strict';
// Подробный атлас 21600 × 10800. В видеопамяти хранятся только выбранные участки.
// Каждая страница имеет 4 пикселя запаса по краям для фильтрации на стыках.
function createTerrain(gl,program,compact) {
 const N=compact?4:10, SIDE=1358, T=gl.TEXTURE_2D_ARRAY;
 const slots=Array.from({length:N},()=>({id:-1,fade:0}));
 const table=new Uint8Array(16*8*2), lookup=gl.createTexture();
 const inFlight=new Set(), failed=new Set();
 let pages,allocated=false,needed=[],lastCheck=-Infinity,previous='',changed=false;
 function setup(size,count){
   gl.activeTexture(gl.TEXTURE5);
   if(pages)gl.deleteTexture(pages);
   pages=gl.createTexture();
   gl.bindTexture(T,pages);
   gl.texStorage3D(T,1,gl.RGBA8,size,size,count);
   gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 }
 setup(1,1);
 gl.activeTexture(gl.TEXTURE6);
 gl.bindTexture(gl.TEXTURE_2D,lookup);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,16,8,0,gl.RG,gl.UNSIGNED_BYTE,table);
 gl.uniform1i(gl.getUniformLocation(program,'tileMap'),5);
 gl.uniform1i(gl.getUniformLocation(program,'pageMap'),6);

 function fetchNext(){
   for(const id of needed){
     if(inFlight.size>=2)return;
     if(inFlight.has(id)||failed.has(id)||slots.some(s=>s.id===id))continue;
     inFlight.add(id);
     const script=document.createElement('script');
     script.src='detail/'+id+'.js';
     script.onload=()=>script.remove();
     script.onerror=()=>{script.remove();failed.add(id);inFlight.delete(id);fetchNext()};
     document.head.append(script);
   }
 }
 window.earthDetail=async(id,uri)=>{
   try{
     if(!inFlight.has(id)||!needed.includes(id))return;
     const img=new Image();img.src=uri;await img.decode();
     if(!needed.includes(id))return;
     let index=slots.findIndex(slot=>slot.id===-1);
     if(index===-1)index=slots.findIndex(slot=>!needed.includes(slot.id));
     if(index===-1)return;
     if(!allocated){setup(SIDE,N);allocated=true}
     gl.activeTexture(gl.TEXTURE5);
     gl.texSubImage3D(T,0,0,0,index,SIDE,SIDE,1,gl.RGBA,gl.UNSIGNED_BYTE,img);
     const slot=slots[index];
     if(slot.id>=0)table.fill(0,slot.id*2,slot.id*2+2);
     slot.id=id;slot.fade=0;
     table[id*2]=index+1;changed=true;
   }catch(error){failed.add(id);console.warn('Пропущен участок карты',id,error)}
   finally{inFlight.delete(id);fetchNext()}
 };
 function visible(point,d,lon,lat,width,height){
   const scores=new Map();
   for(let j=-6;j<=6;j++)for(let i=-10;i<=10;i++){
     const hit=point(width*(.5+i/20),height*(.5+j/12),d,lat);
     if(!hit)continue;
     const col=Math.floor((.5+(lon+hit[0])/(Math.PI*2))*16)&15;
     const row=Math.min(7,Math.max(0,Math.floor((.5-hit[1]/Math.PI)*8)));
     const id=row*16+col;
     scores.set(id,(scores.get(id)||0)+1/(1+i*i+j*j));
   }
   return Array.from(scores.keys()).sort((a,b)=>scores.get(b)-scores.get(a)).slice(0,N);
 }
 function update(now,dt,point,d,lon,lat,{width,height},stable){
   // Во время полного оборота не скачиваем всю планету вслед за камерой.
   if(!stable||d>=1.69||(d-1)*860>Math.min(gl.drawingBufferWidth,gl.drawingBufferHeight)*.72){needed=[];previous=''}
   else if(now-lastCheck>180){
     lastCheck=now;
     const key=[d,lon,lat,width,height].join('/');
     if(key!==previous){
       previous=key;needed=visible(point,d,lon,lat,width,height);fetchNext();
     }
   }
   for(const slot of slots){
     if(slot.id<0||slot.fade>=255)continue;
     slot.fade=Math.min(255,slot.fade+Math.max(1,Math.round(dt*.8)));
     table[2*slot.id+1]=slot.fade;changed=true;
   }
   if(changed){
     gl.activeTexture(gl.TEXTURE6);
     gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,16,8,gl.RG,gl.UNSIGNED_BYTE,table);
     changed=false;
   }
 }
 return {update,get count(){return slots.filter(s=>s.id>=0).length}};
}

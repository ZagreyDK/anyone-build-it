'use strict';
(()=>{
 // Единица длины — половина размаха. Оси вращения батарей проходят
 // через начало координат. Тип 7 разворачивает фотоэлементы вдоль Y.
 const metal=0,panel=1,foil=2,carbon=3,blue=4,red=5,ceramic=6,panelY=7;
 function mesh(kind){
  const vertices=[],indices=[];
  function face(id,points,normal){
   const first=vertices.length/9;
   for(let i=0;i<points.length;i++){
    const u=+(i===1||i===2),v=+(i>=2);
    vertices.push(...points[i],...normal,...(id===panelY?[v,1-u]:[u,v]),id);
   }
   indices.push(first,first+1,first+2);
   if(points.length===4)indices.push(first,first+2,first+3);
  }
  function box(id,x,y,z,width,height,depth){
   const center=[x,y,z],r=[width*.5,height*.5,depth*.5];
   for(let k=0;k<3;k++)for(const side of [-1,1]){
    const u=(k+1)%3,v=(k+2)%3,normal=[0,0,0];
    normal[k]=side;
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
     const p=center.slice();
     p[k]+=side*r[k];p[u]+=side*a*r[u];p[v]+=b*r[v];
     return p;
    });
    face(id,corners,normal);
   }
  }
  // Профиль поверхности вращения. Каждый отрезок задаёт материал и
  // новую пару (радиус, высота). На оси оставляем по одному треугольнику.
  function profile(x,y,z,tilt,segments,[r0,z0],rings){
   const c=Math.cos(tilt),s=Math.sin(tilt),step=2*Math.PI/segments;
   const rotate=(a,b,h)=>[a,b*c-h*s,b*s+h*c];
   function point(a,r,h){
    const [u,v,w]=rotate(Math.cos(a)*r,Math.sin(a)*r,h);
    return [x+u,y+v,z+w];
   }
   for(const [id,r1,z1] of rings){
    const d=Math.hypot(r1-r0,z1-z0),nz=(r1-r0)/d,nr=(z0-z1)/d;
    for(let i=0;i<segments;i++){
     const a=i*step,b=a+step,mid=a+step/2;
     const n=rotate(nr*Math.cos(mid),nr*Math.sin(mid),nz);
     const pts=[point(a,r0,z0),point(a,r1,z1)];
     if(r1)pts.push(point(b,r1,z1));
     if(r0)pts.push(point(b,r0,z0));
     face(id,pts,n);
    }
    r0=r1;z0=z1;
   }
  }
  function relay(){
   box(metal,0,0,0,.62,.045,.045);
   for(const side of [-1,1]){
    box(panel,.6425*side,0,0,.715,.315,.022);
    box(foil,.209*side,0,0,.062,.16,.12);
    box(metal,.158*side,0,.13,.027,.449,.037);
   }
   box(metal,0,0,0,.336,.423,.244);
   box(foil,0,.03,.128,.296,.298,.079);
   box(carbon,0,-.147,.14,.285,.106,.066);
   box(metal,0,-.146,.181,.116,.093,.017);
   box(blue,0,-.146,.199,.073,.06,.021);
   box(red,.151,-.202,.173,.041,.045,.042);
   box(blue,-.151,-.202,.173,.041,.045,.042);
   profile(0,.082,.182,-.77,14,[0,0],[
    [ceramic,.085,.014],[ceramic,.15,.062],[metal,0,-.045]]);
   profile(0,.082,.182,-.77,14,[0,.145],[[blue,.024,.145],[carbon,.013,0]]);
  }
  function telescope(){
   // Ось трубы наклонена к наблюдателю, передний обод охватывает
   // утопленный объектив. У кормы шире служебный отсек в термоизоляции.
   profile(0,0,0,-1.02,16,[0,.82],[
    [carbon,.154,.82],[carbon,.19,.936],[metal,.23,.936],
    [metal,.23,.862],[carbon,.214,.846],[carbon,.214,.76],
    [ceramic,.223,.754],[metal,.223,.21],[carbon,.23,.20],
    [carbon,.23,.14],[ceramic,.27,.11],[ceramic,.27,-.23],
    [foil,.249,-.26],[foil,.249,-.61],[metal,.26,-.64],
    [metal,.26,-.73],[carbon,.155,-.775],[carbon,.155,-.86],
    [metal,0,-.86]]);
   profile(0,0,0,-1.02,10,[0,.835],[[blue,.043,.835],[metal,.053,.817]]);
   box(metal,0,0,0,.8,.059,.059);
   for(const side of [-1,1]){
    box(panel,side*.62,0,0,.55,.26,.023);
    box(foil,side*.294,0,0,.059,.14,.116);
    box(metal,side*.189,-.017,.17,.041,.275,.065);
    box(side<0?blue:red,side*.19,-.135,.206,.047,.046,.035);
   }
  }
  function weather(){
   // Широкая одностворчатая батарея уравновешивает раскрытый отражатель.
   box(metal,.158,0,0,.88,.074,.071);
   box(panel,-.647,0,0,.706,.474,.026);
   box(carbon,-.249,0,0,.093,.147,.105);
   box(metal,0,0,0,.405,.573,.343);
   box(foil,0,.071,.188,.359,.363,.062);
   box(carbon,-.017,-.186,.18,.291,.122,.069);
   box(blue,-.105,-.18,.219,.069,.061,.036);
   box(red,.134,.225,.224,.059,.042,.034);
   box(metal,.053,.384,0,.027,.245,.031);
   box(ceramic,.053,.5,0,.194,.039,.061);
   box(foil,.384,0,.025,.225,.175,.149);
   profile(.545,0,.117,-.5,20,[0,0],[
    [metal,.13,.015],[ceramic,.306,.088],[ceramic,.382,.15],
    [metal,.411,.159],[metal,.411,.131],[foil,.223,-.052],
    [carbon,.112,-.088],[carbon,0,-.088]]);
   profile(.545,0,.117,-.5,10,[0,.353],[
    [ceramic,.062,.353],[carbon,.062,.274],[metal,.023,.264],[metal,.023,-.01]]);
  }
  function survey(){
   // У аппарата обзора Земли четыре независимо подвешенных крыла
   // и объектив на восьмигранном оптическом блоке.
   box(metal,0,0,0,.753,.052,.044);
   box(metal,0,0,0,.052,.753,.044);
   for(const side of [-1,1]){
    box(panel,side*.655,0,0,.69,.293,.022);
    box(panelY,0,side*.655,0,.293,.69,.022);
    box(foil,side*.261,0,0,.079,.13,.095);
    box(foil,0,side*.261,0,.13,.079,.095);
    box(side<0?red:blue,side*.149,side*.149,.164,.051,.051,.042);
   }
   profile(0,0,0,0,8,[0,.281],[
    [blue,.047,.281],[carbon,.121,.281],[metal,.152,.288],
    [carbon,.158,.155],[ceramic,.228,.155],[foil,.272,.098],
    [foil,.272,-.12],[metal,.227,-.174],[ceramic,0,-.174]]);
  }
  const builders=[relay,telescope,weather,survey];
  if(!Number.isInteger(kind)||!builders[kind])throw new RangeError('Неизвестный тип спутника');
  builders[kind]();
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
 }
 const api=Object.freeze({mesh});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.Spacecraft=api;
})();

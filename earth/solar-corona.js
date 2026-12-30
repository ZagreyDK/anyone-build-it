'use strict';
// xy и r измеряются в видимых радиусах Солнца. Время меняет только
// рисунок короны, яркость диска и ширина общего ореола постоянны.
window.solarCorona = `
vec4 solarCorona(vec2 xy, float r, float inside, float clock){
  float x=max(0.,r-1.);
  float px=max(fwidth(r),.001);
  if(r>=61.)return vec4(0.);
  float a=r>.0001?atan(xy.y,xy.x):0.;
  float halo=.47*exp(-1.25*x)+.30*exp(-.295*x)
            +.144*exp(-.093*x)+.042*exp(-.041*x);

  // Независимое движение широких лепестков и тонких нитей.
  float u=a+.065*sin(3.*a+.24*clock-.046*x)+.021*cos(7.*a-.31*clock);
  float fan=.5+.24*cos(3.*u+.08*clock)+.16*sin(5.*u-1.3)
              +.10*cos(9.*u-.14*clock+.038*x);
  // Тонкие детали затухают, когда расстояние между нитями меньше пары пикселей.
  float fine=.5+.29*sin(15.*u-.39*clock+.088*x)*smoothstep(4.,10.,r/px)
               +.21*cos(31.*u+.16*clock-.11*x)*smoothstep(9.,19.,r/px);
  float streams=(.29+1.42*fan)*(.46+1.08*fine);
  float corona=.183*streams*smoothstep(.15,2.,x)*exp(-.162*x);
  float glint=.062*exp(-abs(xy.y)*2.65-abs(xy.x)*.052);
  float white=(halo+corona+glint)*(1.-smoothstep(39.,61.,r));
  // RGB ореола складывается с небом, альфа диска закрывает звёзды.
  return vec4(vec3(mix(white,1.,inside)),inside);
}
`;

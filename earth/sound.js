'use strict';
(function(){
 const el=id=>document.getElementById(id);
 const track=el('orbitMusic'),button=el('soundButton'),mixer=el('mixer');
 const storageKey='anyone-build-it.sound.v1';
 const settings={music:21,effects:32,mute:false,mixName:'umbra',tone:'muffle',toneVersion:2};
 const variants=el('mixChoice'),tones=el('toneChoice');
 try{
  const v=JSON.parse(localStorage.getItem(storageKey));
  for(const k of ['music','effects'])if(Number.isInteger(v?.[k])&&v[k]>=0&&v[k]<=100)settings[k]=v[k];
  settings.mute=v?.mute===true;
  if(['umbra','neon','chrome','orbit'].includes(v?.mixName))settings.mixName=v.mixName;
  // Старая версия сохраняла «клавиши» даже при одном изменении громкости.
  if(v?.toneVersion===2&&['muffle','felt','strings','classic'].includes(v.tone))settings.tone=v.tone;
 }catch{}
 function persist(){try{localStorage.setItem(storageKey,JSON.stringify(settings))}catch{}}
 let started=false,ended=false,away=false,attenuation=1,fadeFrame=0,target=-1;
 let ctx,fx,playAttempt=null;
 const bank={},recent=new Map();
 const silent=()=>document.hidden||away||settings.mute;
 track.volume=0;
 variants.value=settings.mixName;tones.value=settings.tone;
 if(settings.mixName!=='umbra')track.src='../media/'+settings.mixName+'.mp3';
 let strike=0;
 variants.onchange=()=>{
  settings.mixName=variants.value;persist();
  track.pause();track.volume=0;playAttempt=null;target=-1;
  track.src='../media/'+settings.mixName+'.mp3';
  mix(360);
 };
 tones.onchange=()=>{settings.tone=tones.value;strike=0;persist();cue('impulse')};
 // Отдельные выходы. Музыку браузер читает потоком, короткие сигналы хранятся в памяти.
 function unlock(){
  if(!settings.effects||silent())return;
  try{
   if(!ctx){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    ctx=new Context({latencyHint:'interactive'});
    fx=ctx.createGain();fx.gain.value=settings.effects/100;fx.connect(ctx.destination);
    for(const [name,data] of Object.entries({...window.GameCues,...window.CoreTones})){
     const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
     const samples=new Int16Array(bytes.buffer);
     const buf=ctx.createBuffer(1,samples.length,24000);
     buf.getChannelData(0).set(Float32Array.from(samples,v=>v/32768));
     bank[name]=buf;
    }
   }
   if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  }catch{}
 }
 function play(){
  if(!track.paused||playAttempt||track.error||target<=0)return;
  try{
   playAttempt=track.play();
   playAttempt?.catch(()=>{}).finally(()=>{playAttempt=null});
  }catch{}
 }
 function mix(ms=300,immediate=false){
  if(fx)fx.gain.setTargetAtTime(silent()?0:settings.effects/100,ctx.currentTime,.009);
  const next=started&&!ended&&!silent()?settings.music/100*attenuation:0;
  if(target===next&&!immediate){play();return}
  target=next;
  cancelAnimationFrame(fadeFrame);
  if(immediate){
   track.volume=next;
   if(next===0)track.pause();else play();
   return;
  }
  play();
  const from=track.volume,t0=performance.now();
  function update(t){
   const f=Math.max(0,Math.min(1,(t-t0)/ms));
   track.volume=Math.min(1,Math.max(0,from+(target-from)*f*f*(3-2*f)));
   if(f<1)fadeFrame=requestAnimationFrame(update);
   else if(target===0)track.pause();
  }
  fadeFrame=requestAnimationFrame(update);
 }
 // Фрагмент, сдвиг высоты, относительная громкость, задержка.
 const cues={
  tap:[['tap',1,.67]],
  choose:[['spark',.88,.85]],
  open:[['tap',.81,.68],['air',.76,.46,.014]],
  close:[['air',.64,.35],['tap',.64,.55,.10]],
  impulse:[['drop',.49,.62],['tap',.96,.21]],
  buy:[['note',.84,.77],['spark',1.25,.78,.089],['air',.85,.17,.04]],
  pause:[['drop',.77,.62],['tap',.58,.54,.088]],
  resume:[['tap',.6,.59],['note',.82,.7,.066]],
  light:[['spark',1,.52]],
  hit:[['note',1.12,.62]],
  miss:[['drop',.55,.83],['note',.39,.59,.056]],
  fail:[['drop',.62,.87],['note',.47,.72,.10],['drop',.35,.65,.205]],
  success:[['note',.75,.78],['spark',1,.85,.095],['note',1.5,.67,.205],['air',.59,.18,.063]]
 };
 function cue(name){
  const struck=name==='onBeat'||name==='streak';
  if(name==='streak')name=settings.tone==='muffle'?'onBeat':'success';
  if(name==='onBeat')name='impulse';
  if(silent()||!settings.effects||!cues[name])return;
  const t=performance.now();
  if(t-(recent.get(name)??-Infinity)<(name==='impulse'?115:46))return;
  recent.set(name,t);
  unlock();
  if(!fx||ctx.state==='closed')return;
  const at=ctx.currentTime+.004;
  let sequence=cues[name];
  if(name==='impulse'){
   if(settings.tone==='muffle')sequence=[['muffle',1,struck ? .79 : .65]];
   else if(settings.tone==='classic')sequence=struck?cues.hit:cues.impulse;
   else{
    const index=[0,1,2,1,0,2,3,4][strike++%8];
    sequence=[[settings.tone+index,1,struck?1:.76]];
   }
  }
  for(const [key,pitch,gain,delay=0] of sequence){
   if(!bank[key])continue;
   const node=ctx.createBufferSource(),amp=ctx.createGain();
   node.buffer=bank[key];node.playbackRate.value=pitch;amp.gain.value=gain;
   node.connect(amp);amp.connect(fx);
   node.onended=()=>{node.disconnect();amp.disconnect()};
   node.start(at+delay);
  }
 }
 function updateLabel(){
  const off=settings.mute||(!settings.music&&!settings.effects);
  button.classList.toggle('quiet',off);
  button.title=off?'Звук выключен · Настроить':'Музыка и эффекты · M выключает звук';
  button.setAttribute('aria-label',button.title);
  el('muteAudio').setAttribute('aria-pressed',String(settings.mute));
  el('muteAudio').textContent=settings.mute?'Включить звук':'Выключить звук';
  for(const name of ['music','effects']){
   el(name+'Vol').value=settings[name];
   el(name+'Value').textContent=settings[name]+'%';
   el(name+'Vol').style.setProperty('--pos',settings[name]+'%');
  }
 }
 function setMuted(value){
  settings.mute=value;
  if(!value&&!settings.music&&!settings.effects){settings.music=21;settings.effects=32}
  persist();updateLabel();mix(145);
  if(!value)cue('resume');
 }
 function showMixer(visible){
  if(visible)el('toast').hidden=true;
  mixer.hidden=!visible;
  button.setAttribute('aria-expanded',String(visible));
  el('watches').classList.toggle('mixing',visible);
 }
 function mode(paused,trial){
  attenuation=trial ? .28 : paused ? .52 : 1;
  mix(520);
 }
 function start(){
  started=true;ended=false;unlock();mix(2100);cue('resume');
 }
 function finish(won){
  showMixer(false);ended=true;mix(650);cue(won?'success':'fail');
 }
 function onVisibility(){
  if(away||document.hidden){
   mix(0,true);
   if(ctx?.state==='running')ctx.suspend().catch(()=>{});
  }else{
   if(started)unlock();
   mix(900);
  }
 }
 for(const name of ['music','effects']){
  const slider=el(name+'Vol');
  slider.oninput=()=>{
   settings[name]=+slider.value;
   if(settings[name])settings.mute=false;
   updateLabel();persist();mix(95);
  };
  if(name==='effects')slider.onchange=()=>cue('buy');
 }
 el('muteAudio').onclick=()=>setMuted(!(settings.mute||!settings.music&&!settings.effects));
 el('closeMixer').onclick=()=>{showMixer(false);button.focus({preventScroll:true})};
 window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!started)return;
  if(e.code==='KeyM'&&!e.repeat){
   e.preventDefault();e.stopPropagation();
   setMuted(!(settings.mute||!settings.music&&!settings.effects));return;
  }
  if(e.key==='Escape'&&!mixer.hidden){
   e.preventDefault();e.stopImmediatePropagation();showMixer(false);button.focus({preventScroll:true});
  }
 },true);
 document.addEventListener('pointerdown',e=>{
  if(!mixer.hidden&&!button.contains(e.target)&&!mixer.contains(e.target))showMixer(false);
  if(started&&target>0&&track.paused)play();
 },true);
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled||b.closest('#mixer,#field')||b.matches('#startGame,#resumeSave,#upgrade,#impulse,#coreTap,#practicePad,#exitTest,#timeToggle,#pause,#join,#absorb,#launch'))return;
  if(b.matches('.handle'))cue(b.getAttribute('aria-expanded')==='true'?'close':'open');
  else if(b.matches('.lab-option,.site-pin,.tech,.competitor'))cue('choose');
  else cue('tap');
 },true);
 document.addEventListener('visibilitychange',onVisibility);
 window.addEventListener('pagehide',()=>{away=true;onVisibility()});
 window.addEventListener('pageshow',()=>{away=false;onVisibility()});
 updateLabel();
 window.GameSound=Object.freeze({start,finish,cue,mode,toggle:()=>showMixer(mixer.hidden)});
})();

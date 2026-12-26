"use strict";
const el = id => document.getElementById(id);
for(let j=0;j<40;j++){
  const p=document.createElement("i");
  p.style.cssText="left:"+Math.random()*100+"%;animation-delay:-"+Math.random()*18+"s;animation-duration:"+(8+Math.random()*12)+"s";
  el("sparks").append(p);
}
document.querySelectorAll(".help").forEach(b=>b.onclick=()=>el("guide").showModal());
document.querySelectorAll(".done,.close").forEach(b=>b.onclick=()=>b.closest("dialog").close());
el("home").onclick=()=>el("leave").showModal();
el("quit").onclick=()=>location.reload();
el("fullscreen").onclick=async()=>{
  try{if(document.fullscreenElement) await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{el("fullscreen").title="Fullscreen unavailable"}
};
if(!document.fullscreenEnabled) el("fullscreen").hidden=true;
let audio, effectsGain, lastAction=-1;
const score=el("score"), mixer=el("mixer"), speaker=el("sound");
const music=el("music"), effects=el("effects"), muteAll=el("muteAll");
try {
  const levels=JSON.parse(localStorage.getItem("cf.vol"));
  if(Array.isArray(levels) && levels.length>=2 && levels.slice(0,2).every(n=>Number.isInteger(n)&&n>=0&&n<=100)){
    [music.value,effects.value]=levels;
    muteAll.checked=levels[2]===true;
  }
} catch {}
function mix(){
  score.volume=music.valueAsNumber/100;
  score.muted=muteAll.checked;
  if(effectsGain) effectsGain.gain.value=muteAll.checked ? 0 : effects.valueAsNumber/100;
  for(const slider of [music,effects]) slider.previousElementSibling.value=slider.value+"%";
  speaker.classList.toggle("muted",muteAll.checked || (music.value==="0" && effects.value==="0"));
}
mix();
function playMusic(){
  if(muteAll.checked || music.value==="0") score.pause();
  else if(score.paused) score.play().catch(()=>{});
}
for(const event of ["click","keydown"]) document.addEventListener(event,playMusic);
function saveMix(){
  mix();
  playMusic();
  try {localStorage.setItem("cf.vol",JSON.stringify([music.valueAsNumber,effects.valueAsNumber,muteAll.checked]))} catch {}
}
mixer.oninput=saveMix;
el("resetSound").onclick=()=>{
  music.value=music.defaultValue;
  effects.value=effects.defaultValue;
  muteAll.checked=muteAll.defaultChecked;
  saveMix();
};
effects.onchange=()=>sfx("coin");
function showMixer(open){
  mixer.hidden=!open;
  speaker.setAttribute("aria-expanded",open);
}
speaker.onclick=()=>showMixer(mixer.hidden);
document.addEventListener("pointerdown",e=>{
  if(!mixer.contains(e.target)&&!speaker.contains(e.target)) showMixer(false);
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!mixer.hidden){showMixer(false);speaker.focus()}
});
function enableEffects(){
  if(muteAll.checked || !effects.valueAsNumber || !window.AudioContext)return;
  if(!audio){
    audio=new AudioContext();
    effectsGain=audio.createGain();
    effectsGain.connect(audio.destination);
    mix();
  }
  if(audio.state==="suspended")audio.resume().catch(()=>{});
  return true;
}
function tone(freq,len,to,volume,delay=0,type="triangle"){
  if(!enableEffects())return;
  const t=audio.currentTime+delay;
  const wave=audio.createOscillator(),g=audio.createGain();
  wave.type=type;wave.frequency.setValueAtTime(freq,t);wave.frequency.exponentialRampToValueAtTime(to,t+len);
  const peak=volume*Math.SQRT2; // +3 dB before the player's effects slider
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+len);
  wave.connect(g);g.connect(effectsGain);wave.start(t);wave.stop(t+len);
}

document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  if(performance.now()-lastAction>35)sfx(b.dataset.difficulty?"ready":"click");
});
let toastTimer;
function announce(msg,duration){
  if(!duration && !/not enough|select a tower|you need|disabled|incoming|cleared|cannot|too many|unknown command|maximum/i.test(msg))return;
  const box=el("toast");box.textContent=msg;box.style.opacity=1;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.style.opacity=0,duration ?? 2000);
}

const buffers=new Map(), lastCue=new Map();
function sample(name,level,speed=1,delay=0){
  if(!buffers.has(name)){
    const raw=atob(samples[name]);
    const buffer=audio.createBuffer(1,raw.length/2,24000);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++){
      const value=raw.charCodeAt(2*i)+256*raw.charCodeAt(2*i+1);
      data[i]=(value>=32768?value-65536:value)/32768;
    }
    buffers.set(name,buffer);
  }
  const src=audio.createBufferSource(), gain=audio.createGain();
  src.buffer=buffers.get(name);
  src.playbackRate.value=speed*(.96+Math.random()*.08);
  gain.gain.value=level;
  src.connect(gain).connect(effectsGain);
  src.start(audio.currentTime+delay);
}

// Cooldowns run on the audio clock so accelerated waves stay intelligible.
const intervals={block:.15,cleave:.22,stand:.4,ward:.22,renewal:.35,starfall:.28,knockout:.18,
  bow:.09,hit:.11,sword:.14,blast:.26,bolt:.18,heal:.38,
  magic:.16,slow:.32,fire:.21,fall:.24,rustle:.2,ice:.25};
function sfx(name){
  if(!enableEffects())return;
  const now=audio.currentTime;
  if(now-(lastCue.get(name)??-1)<(intervals[name]??0))return;
  lastCue.set(name,now);
  if(!(name in intervals))lastAction=performance.now();
  switch(name){
    case "block": sample("steel",.22,.66);tone(107,.17,78,.12);break;
    case "cleave": sample("storm",.15,.78);sample("steel",.15,.86,.08);break;
    case "stand": tone(110,.58,220,.12);sample("steel",.14,.49);break;
    case "ward": tone(880,.38,880,.07);tone(887,.37,887,.058);break;
    case "renewal": tone(610,.4,1220,.07);tone(915,.4,1830,.045,.08);break;
    case "starfall": tone(1500,.24,120,.08);sample("cannon",.18,1.65,.07);break;
    case "knockout": sample("arrow",.17,.39);tone(195,.15,50,.074);break;
    case "bow": sample("arrow",.34);break;
    case "hit": sample("arrow",.15,.61);tone(150,.09,54,.08);break;
    case "sword": sample("steel",.21);break;
    case "blast": sample("cannon",.36);break;
    case "bolt": sample("storm",.23);tone(1400,.16,58,.052,0,"sawtooth");break;
    case "fire": sample("storm",.14,.54);break;
    case "rustle": sample("storm",.09,1.35);break;
    case "ice": sample("steel",.16,1.6);tone(1830,.28,1760,.04);break;
    case "fall": sample("steel",.13,.54);sample("arrow",.2,.45,.12);break;
    case "slow": tone(680,.35,130,.085,0,"sine");break;
    case "magic": tone(330,.2,1150,.085);tone(740,.14,410,.046,.045);break;
    case "heal": tone(530,.32,790,.08,0,"sine");tone(1060,.4,1190,.056,.09,"sine");break;
    case "build": sample("arrow",.38,.46);sample("steel",.22,.79,.13);break;
    case "recruit": sample("steel",.16,.72);sample("steel",.13,.93,.09);break;
    case "coin": tone(1280,.13,1280,.08);tone(1710,.28,1710,.067,.065);break;
    case "upgrade": sample("steel",.16,1.2);tone(390,.33,1170,.1);break;
    case "click": sample("arrow",.22,1.65);break;
    case "ready": sample("steel",.2,.84);tone(220,.28,330,.09);break;
    case "wave": tone(147,.55,147,.14);tone(220,.53,220,.1,.03);sample("cannon",.14,.82);break;
    case "clear": tone(784,.56,784,.09);tone(1176,.65,1176,.065,.14);break;
    case "defeat": sample("cannon",.28,.65);tone(196,1.45,49,.17);break;
  }
}

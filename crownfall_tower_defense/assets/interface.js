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
let audio, effectsGain, lastHit=-1;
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
mixer.oninput=()=>{
  mix();
  playMusic();
  try {localStorage.setItem("cf.vol",JSON.stringify([music.valueAsNumber,effects.valueAsNumber,muteAll.checked]))} catch {}
};
effects.onchange=()=>tone();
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
function tone(freq=500,len=.1,to=350,volume=.04, delay=0){
  if(muteAll.checked || !effects.valueAsNumber || !window.AudioContext)return;
  if(!audio){
    audio=new AudioContext();
    effectsGain=audio.createGain();
    effectsGain.connect(audio.destination);
    mix();
  }
  const t=audio.currentTime+delay;
  if(len===.07){if(t-lastHit<.09)return;lastHit=t}
  const wave=audio.createOscillator(),g=audio.createGain();
  wave.type='triangle';wave.frequency.setValueAtTime(freq,t);wave.frequency.exponentialRampToValueAtTime(to,t+len);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+len);
  wave.connect(g);g.connect(effectsGain);wave.start(t);wave.stop(t+len);
}

document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.difficulty||b.id==="nextWaveButton") [293,440,587].forEach((f,i)=>tone(f,.5,f,.07,.1*i));
  else tone();
});
let toastTimer;
function announce(msg,duration){
  if(!duration && !/not enough|select a tower|you need|disabled|incoming|cleared|cannot|too many|unknown command|maximum/i.test(msg))return;
  const box=el("toast");box.textContent=msg;box.style.opacity=1;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.style.opacity=0,duration ?? 2000);
}

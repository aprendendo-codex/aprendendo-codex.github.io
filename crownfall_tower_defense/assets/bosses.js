"use strict";

// Present the actual bosses and their rolled powers without holding the game
// clock. The guide and the banners share portraits of the playable models.
function createBossDisplay({enemies,state,under,X,Z}){
  const root=document.getElementById('bossDisplay');
  const banner=root.querySelector('.bossIntro'),rail=root.querySelector('.bossRail');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const styles={
    frostmaw:{portrait:'0%',color:'#89ecff',note:147},
    ashwing:{portrait:'33.3333%',color:'#ff9952',note:196},
    boss:{portrait:'66.6667%',color:'#ffce68',note:110},
    wraith:{portrait:'100%',color:'#dfa2ff',note:165}
  };
  const powers={
    triple:['Triple barrage','Fires three blades at one target.'],
    whirlwind:['Whirlwind','Strikes every troop within reach.'],
    sturdy:['Sturdy hide','Takes 35% less damage from every hit.'],
    speedy:['Lightning speed','Advances 40% faster than usual.']
  };
  function ability(e){
    if(e.type==='frostmaw')return ['Ice quake','Leave the blue circle before the rings meet.'];
    if(e.type==='ashwing')return ['Flame volley','At half health, fires at up to three troops.'];
    if(e.type==='wraith')return e.bossPower==='sturdy'
      ?['Sturdy spirits','Takes 35% less damage and splits three times.']
      :['Spirit boomerang','Throws a returning blade and splits three times.'];
    return powers[e.bossPower]||['Siege','Keeps advancing while firing at your troops.'];
  }
  function theme(node,type){
    node.style.setProperty('--aura',styles[type].color);
    node.style.setProperty('--portrait',styles[type].portrait);
  }
  const groups=new Map(),introduced=new Set(),queue=[],entries=[];
  let wave=-1,current=null,started=0;
  function introduce(e,now){
    current=e.type;started=now;
    const [power,hint]=ability(e);
    theme(banner,e.type);
    banner.querySelector('small').textContent='Wave '+state.wave+'   ◆   '+power;
    banner.querySelector('strong').textContent=e.stats.name;
    banner.querySelector('span').textContent=hint;
    banner.hidden=false;
    // Restart the same herald animation for successive distinct arrivals.
    for(const animation of banner.getAnimations({subtree:true}))animation.currentTime=0;
    const n=styles[e.type].note;
    tone(n,.56,n*.996,.055);tone(n*1.5,.62,n*1.5,.041,.15);tone(n*2,.74,n*2,.037,.32);
  }
  function addGroup(e,now){
    const node=document.createElement('div');
    node.className='bossMeter';
    node.innerHTML='<i></i><div><div class="bossTitle"><strong></strong><span></span></div><div class="bossTrack"><b></b></div></div>';
    theme(node,e.type);rail.appendChild(node);
    const group={node,title:node.querySelector('strong'),value:node.querySelector('span'),
      fill:node.querySelector('b'),name:e.stats.name,health:0,maximum:0,count:0,last:now};
    groups.set(e.type,group);
    if(!introduced.has(e.type)&&!e.splitStage){
      introduced.add(e.type);queue.push(e);
    }
    return group;
  }
  function meter(type,g,now){
    if(!g.count){
      // Wraith children arrive a fraction of a second after a parent falls.
      if(type==='wraith'&&g.splitting&&now-g.last<.44){
        g.value.textContent='Splitting';g.fill.style.width='0%';g.previous=null;
        return;
      }
      g.node.remove();groups.delete(type);return;
    }
    g.last=now;
    if(g.health===g.previous&&g.maximum===g.limit&&g.count===g.number)return;
    g.previous=g.health;g.limit=g.maximum;g.number=g.count;
    const ratio=Math.max(0,Math.min(1,g.health/g.maximum));
    g.title.textContent=g.name+(g.count>1?' ×'+g.count:'');
    g.value.textContent=g.health+' / '+g.maximum;
    g.fill.style.width=(ratio*100)+'%';
    g.fill.style.backgroundColor=healthColor(ratio);
  }

  // Rising light and fragments distinguish an arrival from a circular
  // attack warning, particularly Frostmaw's ice quake.
  function entrance(e,t,S){
    const x=X(e.x,e.y),y=Z(e.x,e.y),r=27+21*(1-(1-t)**3);
    under.save();under.translate(x,y);under.scale(S,S);
    const strength=Math.min(1,t*7)*(1-t*t);
    under.globalAlpha=strength;
    const hue=styles[e.type].color;
    const aura=under.createRadialGradient(0,-14,0,0,-14,65);
    aura.addColorStop(0,hue);aura.addColorStop(.55,hue+'86');aura.addColorStop(1,hue+'00');
    under.fillStyle=aura;under.fillRect(-65,-79,130,130);
    for(const side of [-1,1])for(let j=0;j<10;j++){
      const f=(t*.84+j*.381+side*.05+1)%1;
      const px=side*(r*(.48+.12*(j%5))+Math.sin(j*17+t*4)*4);
      const py=7+Math.cos(j*7)*12-f*68;
      const size=Math.sin(Math.PI*f)*(j%3===0?4.5:2.4);
      under.globalAlpha=strength*Math.sin(Math.PI*f);
      under.beginPath();under.moveTo(px,py);
      under.lineTo(px-2,py+20*f);under.lineTo(px+2,py+20*f);
      under.fillStyle=hue+'90';under.fill();
      under.beginPath();under.moveTo(px,py-2*size);under.lineTo(px-size,py);
      under.lineTo(px,py+2*size);under.lineTo(px+size,py);
      under.fillStyle=j%3?hue:'#fff4bb';under.fill();
    }
    under.restore();
  }
  const seen=new WeakSet();
  function frame(now,S){
    if(wave!==state.wave){
      wave=state.wave;introduced.clear();queue.length=entries.length=0;
      current=null;banner.hidden=true;rail.replaceChildren();groups.clear();
    }
    for(const g of groups.values())g.health=g.maximum=g.count=0;
    if(wave>0)for(const e of enemies){
      if(!styles[e.type]||e.removed)continue;
      const g=groups.get(e.type)||addGroup(e,now);
      g.health+=e.health;g.maximum+=e.maxHealth;g.count++;
      if(e.type==='wraith')g.splitting=(e.splitStage||0)<3;
      if(!seen.has(e)){
        seen.add(e);
        if(!e.splitStage&&!reduced.matches)entries.push({e});
      }
    }
    for(const [type,g] of groups)meter(type,g,now);
    if(!groups.size){
      if(!root.hidden){root.hidden=true;banner.hidden=true}
      current=null;queue.length=entries.length=0;return;
    }
    if(root.hidden)root.hidden=false;
    if(current&&(!groups.has(current)||now-started>(queue.length?2.45:3.25))){
      current=null;banner.hidden=true;
    }
    while(!current&&queue.length){
      const e=queue.shift();
      if(!e.removed&&groups.has(e.type))introduce(e,now);
    }
    for(let i=entries.length-1;i>=0;i--){
      const item=entries[i];
      if(item.e.removed||reduced.matches){entries.splice(i,1);continue}
      if(item.start===undefined){
        // Wait until the boss steps out from behind the live meter. The
        // banner height varies with screen width and simultaneous arrivals.
        if(item.e.y<40||Z(item.e.x,item.e.y)<root.offsetTop+root.offsetHeight+24*S)continue;
        item.start=now;
      }
      const age=(now-item.start)/1.45;
      if(age>=1)entries.splice(i,1);
      else entrance(item.e,age,S);
    }
  }
  return {frame};
}

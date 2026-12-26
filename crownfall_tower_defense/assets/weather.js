"use strict";

// The landscape clock drives everything here. Use repeatable variation so
// scenery never consumes any of the battle's random draws.
function createWeather({ctx,under,X,Z,river,bridgeZ,lamps,shrineX,shrineZ}){
  const {sin,cos,PI}=Math;
  const frac=x=>x-Math.floor(x);
  const noise=i=>frac(sin(71.39*i+8)*43758.5453);
  function ease(a,b,t){
    const f=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return f*f*(3-2*f);
  }
  function windowed(t,start,peak,fade,end){
    return ease(start,peak,t)*(1-ease(fade,end,t));
  }
  function sample(t){
    const day=t%150;
    const dusk=windowed(day,14,39,42,61);
    const night=windowed(day,38,64,90,117);
    const dawn=windowed(day,90,111,114,136);
    // Fronts arrive on their own schedule so a shower can cross any phase.
    const season=Math.floor(t/191);
    const local=t%191;
    const shower=windowed(local-9*noise(season),20,25,35,41);
    const stormTime=local-13*noise(season+1);
    const storm=windowed(stormTime,63,69,80,87);
    const fog=windowed(local-22*noise(season+2),112,120,131,140);
    return {dusk,night,dawn,rain:shower*.72+storm,storm,stormTime,fog,season};
  }

  // Soft, asymmetric clouds of valley fog. Cache the texture once.
  const mist=document.createElement('canvas');
  mist.width=512;mist.height=128;
  const g=mist.getContext('2d');
  for(let i=0;i<50;i++){
    const x=64+384*noise(i),y=47+34*noise(i+183),r=22+24*noise(i+559);
    const v=g.createRadialGradient(x,y,0,x,y,r);
    v.addColorStop(0,'#edfaff70');v.addColorStop(1,'#d9f0ff00');
    g.fillStyle=v;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function haze(t,w,h,density){
    ctx.fillStyle='rgba(189,212,230,'+density*.14+')';ctx.fillRect(0,0,w,h);
    for(let i=0;i<24;i++){
      const width=h*(.38+.55*noise(i+77));
      const x=frac(noise(i)+t*(.009+.004*noise(i+399)))*(w+width)-width;
      const y=(noise(i+227)+.023*sin(i+t*.25))*h-width*.125;
      const side=Math.min(1,Math.abs((x+width*.5)/w-.5)*4);
      ctx.globalAlpha=density*(.17+.26*side);
      ctx.drawImage(mist,x,y,width,width*.25);
    }
    ctx.globalAlpha=1;
  }
  function glow(x,y,r,color,alpha){
    const v=ctx.createRadialGradient(x,y,0,x,y,r);
    v.addColorStop(0,color);v.addColorStop(1,color+'00');
    ctx.globalAlpha=alpha;ctx.fillStyle=v;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function lanterns(t,S,amount){
    for(const [x,z,h=34] of lamps){
      const flicker=1+.05*sin(6*t+x)+.03*sin(11*t-z);
      const y=Z(x,z,h);
      glow(X(x,z,h),y,72*S*flicker,'#ff7628',amount*.43);
      glow(X(x,z,h),y,30*S*flicker,'#ffcd5e',amount*.58);
      if(h<50){
        ctx.save();ctx.translate(X(x,z),Z(x,z));ctx.scale(1,.54);
        glow(0,0,59*S,'#ffa538',amount*.38*flicker);
        ctx.restore();
      }
    }
    glow(X(shrineX,shrineZ,38),Z(shrineX,shrineZ,38),S*(72+5*sin(t*1.55)),'#00e7ff',amount*.45);
    ctx.globalAlpha=1;
  }
  function fireflies(t,S,intensity){
    for(let i=0;i<46;i++){
      const z=noise(i)*725+11*sin(i+t*.63);
      const x=(i%2?river(z)+45:374)+68*noise(i+305)+12*cos(i+t*.79);
      const y=Z(x,z,20+8*sin(i+t*.94));
      const light=intensity*Math.pow(.5+.5*sin(1.8*t+i*7.8),2);
      if(light<.06)continue;
      glow(X(x,z),y,7*S,'#e4ff74',light*.64);
      ctx.globalAlpha=light;ctx.fillStyle='#ffffc3';
      ctx.beginPath();ctx.arc(X(x,z),y,S*1.24,0,PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  const drops=Array.from({length:430},(_,i)=>[noise(i),noise(i+542),noise(i+1239)]);
  function rainfall(t,w,h,S,rain,storm){
    const slope=.18+.14*storm+.054*sin(t*1.4);
    ctx.strokeStyle='#def6ff';
    for(let layer=0;layer<3;layer++){
      ctx.globalAlpha=rain*(.22+.074*layer);
      ctx.lineWidth=Math.max(.65,S*(.52+layer*.17));
      ctx.beginPath();
      for(let i=layer;i<drops.length;i+=3){
        const [u,v,speed]=drops[i];
        const fall=v+t*(.88+layer*.34+.28*speed);
        const y=frac(fall)*(h+30)-15;
        const x=frac(u+Math.floor(fall)*.621)*w+(y-h*.5)*slope;
        const dx=x<0?x+w:x>w?x-w:x;
        const len=S*(5+layer*3+speed*4);
        ctx.moveTo(dx,y);ctx.lineTo(dx+slope*len,y+len);
      }
      ctx.stroke();
    }
    // Rings spread on the stream and smaller drops kick up from the road.
    ctx.lineWidth=Math.max(.7,.77*S);
    for(let i=0;i<68;i++){
      const [u,v,speed]=drops[i];
      const age=u+t*(1.55+speed);
      const f=frac(age),water=i%3===0;
      const z=frac(v+Math.floor(age)*.383)*642;
      if(water&&Math.abs(z-bridgeZ)<25)continue;
      const x=water?river(z)+(speed-.5)*57:220+(speed-.5)*214;
      const r=S*(.3+f*(water?6:3));
      ctx.globalAlpha=rain*(1-f)*(water?.76:.52);
      ctx.beginPath();ctx.ellipse(X(x,z),Z(x,z),r,r*.41,0,0,2*PI);ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  function lightning({stormTime,season},S,w,h){
    // Brief, localized light over the woods, away from tower targets.
    for(let i=0;i<3;i++){
      const seed=season*29+i;
      const age=stormTime-(68+i*5+noise(seed)*1.9);
      if(age<0||age>.85)continue;
      const flash=windowed(age,0,.09,.12,.85);
      const px=220+(i%2?-1:1)*(181+45*noise(seed+63)),pz=129+noise(seed+574)*135;
      const x=X(px,pz);
      const y=Z(px,pz);
      glow(x,0,h*.82,'#b5cfff',.36*flash);
      glow(x,y,S*93,'#80baff',.67*flash);
      if(age>.39||x<0||x>w)continue;
      ctx.globalAlpha=windowed(age,0,.05,.1,.39);
      ctx.beginPath();ctx.moveTo(x,y);
      for(let j=1;j<=14;j++){
        const nx=x+S*(j*1.3+25*(noise(j+seed*71)-.5)),ny=y*(1-j/14);
        ctx.lineTo(nx,ny);
        if(j===6||j===10){
          ctx.lineTo(nx-18*S,ny+7*S);ctx.lineTo(nx-14*S,ny+14*S);
          ctx.lineTo(nx-30*S,ny+24*S);ctx.moveTo(nx,ny);
        }
      }
      ctx.strokeStyle='#799bff99';ctx.lineWidth=5*S;ctx.stroke();
      ctx.strokeStyle='#efffff';ctx.lineWidth=1.42*S;ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  function paint(sky,t,S){
    const {night,dusk,dawn,rain,storm,fog}=sky;
    if(!(night||dusk||dawn||rain||fog))return;
    const w=under.canvas.clientWidth,h=under.canvas.clientHeight;
    under.save();
    if(dusk||dawn){
      const sun=under.createLinearGradient(dusk?0:w,0,dusk?w:0,h);
      sun.addColorStop(0,dusk?'#ffac40':'#ffdf8a');
      sun.addColorStop(.46,dusk?'#ef612f':'#ff9480');
      sun.addColorStop(1,'#451063');
      under.globalAlpha=.32*dusk+.23*dawn;under.fillStyle=sun;under.fillRect(0,0,w,h);
    }
    if(night||rain){
      const shade=under.createLinearGradient(0,0,w,0);
      shade.addColorStop(0,'#040d30');shade.addColorStop(.32,'#0c1b56');
      shade.addColorStop(.5,'#172966');shade.addColorStop(.68,'#0d1e56');shade.addColorStop(1,'#060c35');
      under.globalAlpha=.65*night+.22*rain*(1-.65*night);
      under.fillStyle=shade;under.fillRect(0,0,w,h);
    }
    under.restore();
    ctx.save();
    if(night)glow(X(river(190),190),0,h*.68,'#68c7ff',night*.14);
    if(dusk||dawn)glow(w*(dusk?.32:.68),0,h*.62,'#ffdb81',.29*(dusk+dawn));
    ctx.globalAlpha=1;
    const density=fog+.15*rain;
    if(density)haze(t,w,h,density);
    const warmth=Math.min(1,night+.62*(dusk+dawn)+.36*rain+.3*fog);
    lanterns(t,S,warmth);
    if(night)fireflies(t,S,night*(1-rain));
    if(storm)lightning(sky,S,w,h);
    if(rain)rainfall(t,w,h,S,rain,storm);
    ctx.restore();
  }
  return {sample,paint};
}

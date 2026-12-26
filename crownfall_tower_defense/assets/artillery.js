"use strict";

// The simulation owns projectiles. This view takes a snapshot of the release
// point and follows each live shot until a confirmed hit or cancellation.
function createArtillery({projection,model,armory,scene,ctx,under,X,Z,line,circle,shadow,towerSlots,fires=[]}){
  const T=THREE,{PI,sin,cos}=Math,tau=PI*2;
  const brass='#a05a21',gold='#ffb936',gilt='#ffe68a';
  const clamp=n=>Math.max(0,Math.min(1,n));
  function smooth(t){
    const x=clamp(t);
    return x*x*(3-2*x);
  }
  // Fade to the same hue at zero alpha so a hot core never has a black rim.
  function glow(x,y,r,color){
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color);
    grad.addColorStop(1,color.slice(0,7)+'00');
    ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  // No draws from the game's random stream for particle paths or lightning.
  function noise(i){
    const v=sin(i*17.419+1.96)*16452.333;
    return v-Math.floor(v);
  }
  function bolt(){
    return model('ballista-bolt',b=>{
      b.box('#53211a',0,0,0,2.9,2.9,26);
      b.box('#fff4cc',0,.95,0,1.4,.65,25);
      b.cyl(gold,0,0,-10,1.7,4,1.7,8,-PI/2);
      b.cyl('#dffaff',0,0,-15,4.8,10,0,4,-PI/2);
      b.box('#f96219',0,0,9,1,5.4,7);
      for(const s of [-1,1])b.box('#e24116',s*2.1,0,10,2.4,2,9,0,s*.36);
      b.box(gilt,0,0,13,3,3,1.7);
    });
  }
  function shell(){
    return model('iron-shell',b=>{
      b.gem('#28233a',0,0,0,6.25);
      b.cyl('#dd6720',0,0,0,6,1.8,6,12,-PI/2);
      b.cyl(brass,0,0,5,2.4,3,2,8,PI/2);
      b.gem('#ffdb4f',0,0,7.5,1.9);
    });
  }
  function equip(head,tower){
    const L=tower.level;
    if(tower.type==='cannon'){
      const barrel=model('bore'+L,b=>{
        const r=7+L*.54;
        const hoop=(c,z,r,h,rt=r)=>b.cyl(c,0,0,-z,r,h,rt,16,-PI/2);
        b.gem('#34354d',0,0,7,r,r,r);
        hoop('#353950',5,r,26,r*.91);
        hoop(brass,-6,r+1,3);hoop(gilt,-5,r+1.2,1);
        hoop(gold,4,r+.4,2);hoop(brass,14,r+.3,4,r+2);
        hoop(gold,17,r+2,3);hoop(gilt,18.6,r+2,.8,r+1);
        hoop('#181328',19,r*.78,.6);
        if(L>=3){
          hoop(gold,9,r,2);
          for(const s of [-1,1])b.gem('#ff7e22',s*11,0,7,3,4,4);
        }
      });
      barrel.name='barrel';
      head.add(barrel);
    }else{
      for(const s of [-1,1]){
        const arm=model('limb'+L+'_'+s,b=>{
          b.box('#211d33',s*7,0,2,16,5,4,0,-s*.29);
          b.box('#81462b',s*7,2,2,16,3,4,0,-s*.29);
          b.box('#e7983c',s*7,3.5,2,16,1,4,0,-s*.29);
          b.box(brass,s*16,1,7,10,4,4,0,-s*.77);
          b.box(gilt,s*19,1,10,3,5,4);
          if(L>=3)b.box('#c2d5ee',s*11,0,-2,11,2.5,3,0,-s*.32);
          if(L===4)b.cyl('#c2d5ee',s*12,1,-6,2.6,10,0,4,-1.41);
        });
        arm.position.set(0,11,-11);
        const string=model('bowstring',b=>b.box('#ffffd8',0,0,0,1,1,1));
        string.name='string';
        head.add(arm,string);
      }
      const ammo=bolt();
      ammo.name='loaded bolt';
      head.add(ammo);
    }
  }

  const shots=new Map(),pending=new WeakMap(),effects=[];
  const traces=createBattleTraces({projection,scene,model,under,X,Z,towerSlots,noise});
  const pool={arrow:[],cannon:[],sniper:[],rapid:[],heavy:[],fire:[]};
  let serial=0,scale=1,clock=0;
  function fire(tower,target,p){
    const dx=tower.x-target.x,dz=tower.y-target.y;
    const shot={kind:tower.type,id:p.branch?.id,angle:Math.atan2(dx,dz),range:Math.hypot(dx,dz),
      seed:++serial,age:0,origin:new T.Vector3(tower.x,30,tower.y),trail:[]};
    pending.set(tower,shot);
    shots.set(p,shot);
  }
  function impact(p,x,z){
    const shot=shots.get(p);
    if(shot){
      shot.impact={x,z,links:p.links,radius:p.splash||p.branch?.radius};
      traces.impact(shot,p,x,z);
    }
  }
  function event(kind,shot,point){
    effects.push({kind,id:shot.id,seed:shot.seed,age:0,origin:shot.origin,angle:shot.angle,...point});
  }
  function drawBow(head,age,rate){
    const cycle=clamp(age/rate);
    const release=smooth(age/.055)*(1-smooth((cycle-.12)/.55));
    const center=11-19*release+sin(age*61)*Math.exp(-age*13)*2;
    for(let i=0;i<4;i+=2){
      const arm=head.children[i],string=head.children[i+1],s=i-1;
      const a=s*.26*release;
      arm.rotation.y=a;
      const x=s*19*cos(a)+10*sin(a),z=-11+10*cos(a)-s*19*sin(a);
      string.position.set(x/2,12,(z+center)/2);
      string.rotation.y=Math.atan2(center-z,x);
      string.scale.x=Math.hypot(x,z-center);
    }
    const ammo=head.children[4],load=smooth((cycle-.46)/.3);
    ammo.visible=load>0;
    ammo.scale.setScalar(load);
    ammo.position.set(0,14,center-13+5*(1-load));
    ammo.rotation.x=.16;
  }
  const tip=new T.Vector3();
  function drawSpecialBow(head,id,age,shot,rate){
    if(id==='rapid'){
      if(shot)head.userData.side=1-(head.userData.side||0);
      for(const [i,bow] of head.children.entries()){
        if(shot&&i===head.userData.side)bow.userData.fired=clock;
        const t=clock-(bow.userData.fired??-10);
        const recoil=smooth((t+age*.05)/.045)*(1-smooth((t-.05)/.16));
        bow.position.z=6*recoil;
        bow.rotation.x=.12+.17*recoil;
        const load=smooth((t/rate-.55)/.85);
        bow.children[0].scale.setScalar(load);
        bow.children[0].position.z=6*(1-load);
      }
      if(shot)head.children[head.userData.side].localToWorld(shot.origin.set(0,6,-14));
    }else{
      const pull=smooth(age/.065)*(1-smooth((age-.09)/.8));
      const [left,right,ammo]=head.children;
      left.rotation.y=-pull*.51;right.rotation.y=pull*.51;
      ammo.scale.setScalar(smooth((age/rate-.37)/.38));
      ammo.position.set(0,16,-4-13*pull);
      ammo.rotation.x=.12;
      head.localToWorld(tip.set(0,20,2));
      glow(X(tip.x,tip.z,tip.y),Z(tip.x,tip.z,tip.y),scale*(6+5*ammo.scale.x),'#54faffdc');
      if(shot)head.localToWorld(shot.origin.set(0,17,-22));
    }
  }
  function animate(d,tower,target,dt,S){
    scale=S;
    const head=d.obj.children[1],shot=pending.get(tower);
    const bomb=tower.type==='cannon',storm=tower.type==='storm';
    const id=tower.branch?.id,heavy=id==='heavy',fire=id==='fire',chain=id==='chain';
    if(shot)pending.delete(tower);
    d.shotAge=shot?dt:Math.min(10,(d.shotAge??10)+dt);
    const age=d.shotAge;
    const pulse=1-smooth(age/.35);
    head.scale.setScalar(.81);
    if(storm){
      const phase=clock*1.7+tower.x*.05+tower.y*.03;
      const charge=target?1-clamp(tower.cooldown/tower.fireRate):0;
      head.rotation.set(-.57,chain?.35*sin(phase)+.3*pulse:phase+.85*pulse,0);
      head.position.set(0,19+2*tower.level+sin(phase*1.7)*1.8+charge*3+4*pulse+(id?6:0),8);
      if(id){
        const ring=head.children[0];
        ring.rotation.set(chain?.12:.67*sin(phase),-phase*(chain?2:1.25)-pulse,chain?.15:.48);
        ring.scale.setScalar(1+.22*pulse-.13*charge);
      }
      if(chain)head.material.emissive.setRGB(.06+.35*pulse,.29+.45*charge+.8*pulse,.42+.76*pulse);
      else head.material.emissive.setRGB(.063+.33*pulse+.08*charge,.003+.22*pulse,.29+.48*charge+.93*pulse);
      const core=head.localToWorld(new T.Vector3(0,13,0));
      if(shot)shot.origin.copy(core);
      const x=X(core.x,core.z,core.y),y=Z(core.x,core.z,core.y);
      glow(x,y,(16+7*charge+12*pulse)*S,pulse>.3?'#d6f4ffcc':chain?'#39fffaad':'#cb6eff98');
      for(let i=0;i<2;i++){
        if(chain){
          head.localToWorld(tip.set((i?1:-1)*11,32,0));
          lightning(x,y,X(tip.x,tip.z,tip.y),Z(tip.x,tip.z,tip.y),tower.x+i,.84,false,true);
          continue;
        }
        const a=phase*1.4+i*PI;
        const u=cos(a)*14*S,v=sin(a)*7*S;
        lightning(x+u,y+v,x+u*.46,y+v*.22,tower.x+i,.62+charge*.25,false);
      }
      return;
    }
    if(shot){
      head.rotation.y=shot.angle;
    }else if(target&&age>.14){
      const angle=Math.atan2(tower.x-target.x,tower.y-target.y)-head.rotation.y;
      head.rotation.y+=Math.atan2(sin(angle),cos(angle))*(1-Math.exp(-dt*18));
    }
    head.position.y=20+2*tower.level-(bomb?1.7:.7)*pulse*sin(Math.min(PI,age*15));
    if(bomb){
      const barrel=head.children[0];
      const kick=smooth(age/.054)*(1-smooth((age-.062)/(heavy?.61:.32)));
      const settle=sin(age*25)*Math.exp(-age*7);
      const pitch=(heavy?.36:fire?.76:.47)+.19*kick+.09*settle;
      barrel.rotation.x=pitch;
      const travel=(heavy?14:7.6)*kick+1.4*settle;
      barrel.position.set(0,(id?15:11)-sin(pitch)*travel,cos(pitch)*travel);
      if(fire)for(const flame of head.children.slice(1)){
        const phase=clock*12+flame.position.x+tower.x;
        flame.scale.y=1.16+.25*sin(phase)+.19*sin(phase*1.65)+pulse*.8;
        flame.rotation.z=.17*cos(phase*.8);
        flame.localToWorld(tip.set(0,8,0));
        glow(X(tip.x,tip.z,tip.y),Z(tip.x,tip.z,tip.y),13*scale,'#ff7419ce');
        const spark=(phase/8)%1;
        circle(ctx,X(tip.x+sin(phase)*3,tip.z,tip.y+spark*14),Z(tip.x+sin(phase)*3,tip.z,tip.y+spark*14),scale*(2-spark),'#ffef79');
      }
      if(shot){
        shot.origin.set(0,0,heavy?-35:fire?-24:-20);
        barrel.localToWorld(shot.origin);
        event('muzzle',shot);
      }
    }else if(id){
      drawSpecialBow(head,id,age,shot,tower.fireRate);
      if(shot)event('snap',shot);
    }else{
      drawBow(head,age,tower.fireRate);
      if(shot){
        shot.origin.set(0,14,-10);
        head.localToWorld(shot.origin);
        event('snap',shot);
      }
    }
  }

  // Draw a luminous core and a wider violet sheath along the same path.
  // Interpolate between noise samples to avoid frame-rate-dependent flicker.
  function lightning(x,y,u,v,seed,power,fork,cyan=false){
    const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
    if(len<.5||power<=0)return;
    const n=Math.max(4,Math.ceil(len/(11*scale))),nx=-dy/len,ny=dx/len;
    const amp=Math.min(9*scale,len*.17);
    const phase=clock*17,index=Math.floor(phase),mix=smooth(phase-index);
    const path=new Path2D(),branches=new Path2D();
    path.moveTo(x,y);
    for(let i=1;i<n;i++){
      const t=i/n,k=seed*61+i*11+index;
      const jitter=2*((1-mix)*noise(k)+mix*noise(k+1))-1;
      const shift=amp*(jitter+.32*sin(i*2+seed+clock*10));
      const ax=x+dx*t+nx*shift,ay=y+dy*t+ny*shift;
      path.lineTo(ax,ay);
      if(fork&&i%5===2){
        const span=(i%2?-1:1)*(1.3+noise(k)*.9)*amp;
        branches.moveTo(ax,ay);
        branches.lineTo(ax+dx*.045+nx*span*.6,ay+dy*.045+ny*span*.6);
        branches.lineTo(ax+dx*.09+nx*span*.47,ay+dy*.09+ny*span*.47);
        branches.lineTo(ax+dx*.13+nx*span,ay+dy*.13+ny*span);
      }
    }
    path.lineTo(u,v);
    ctx.save();
    ctx.lineCap='round';ctx.lineJoin='round';
    const width=scale*(fork?1:.53);
    function stroke(geometry,color,size,opacity){
      ctx.globalAlpha=clamp(power*opacity);ctx.strokeStyle=color;ctx.lineWidth=width*size;
      ctx.stroke(geometry);
    }
    if(fork){
      stroke(branches,cyan?'#238ddd':'#6a29ff',3,.5);
      stroke(branches,'#c4edff',1.1,.95);
    }
    stroke(path,cyan?'#0066ff':'#550aff',11,.19);
    stroke(path,cyan?'#00bedd':'#943cff',5.7,.77);
    stroke(path,cyan?'#72fff4':'#d69aff',3.6,.96);
    stroke(path,'#f6ffff',1.85,1);
    ctx.restore();
  }
  const forward=new T.Vector3(0,0,-1),dir=new T.Vector3();
  function fly(shot,p,dt){
    const {origin,kind,id}=shot;
    const sniper=id==='sniper',rapid=id==='rapid',fire=id==='fire',heavy=id==='heavy';
    const dist=Math.hypot(p.x-p.fromX,p.y-p.fromY);
    const left=Math.hypot(p.toX-p.x,p.toY-p.y);
    const q=dist/Math.max(1,dist+left);
    // Offset from the muzzle fades to zero at the actual impact point.
    // Only the display height follows a parabola; the same game projectile
    // supplies progress, homing, and the moment it reaches the target.
    const bomb=kind==='cannon',storm=kind==='storm';
    const arch=fire?Math.min(88,shot.range*.65):heavy?Math.min(53,shot.range*.32):
      sniper?3:Math.min(bomb?68:11,shot.range*(bomb ? .42 : .075));
    const x=p.x+(origin.x-p.fromX)*(1-q),z=p.y+(origin.z-p.fromY)*(1-q);
    const y=origin.y+(16-origin.y)*q+4*arch*q*(1-q);
    const sx=X(x,z,y),sy=Z(x,z,y);
    if(storm){
      if(id==='tempest'){
        // Lift the charge into a cloud above the moving target.
        const h=Z(x,z,y+95*q);
        lightning(X(origin.x,origin.z,origin.y),Z(origin.x,origin.z,origin.y),sx,h,shot.seed,.74,true);
        cloud(sx,h,shot.seed,q);
        glow(sx,h,scale*17,'#ecb5ff');
        return;
      }
      lightning(X(origin.x,origin.z,origin.y),Z(origin.x,origin.z,origin.y),sx,sy,shot.seed,1,true,id==='chain');
      glow(sx,sy,15*scale,'#97dfff');
      circle(ctx,sx,sy,2.6*scale,'#fff');
      return;
    }
    if(!shot.mesh){
      shot.mesh=pool[id||kind].pop()||(id?armory.ammo(id):bomb?shell():bolt());
      shot.mesh.name=kind+' projectile';
      scene.add(shot.mesh);
    }
    const mesh=shot.mesh;
    dir.set(p.toX-origin.x,16-origin.y+4*arch*(1-2*q),p.toY-origin.z).normalize();
    mesh.quaternion.setFromUnitVectors(forward,dir);
    mesh.position.set(x,y,z);
    mesh.scale.setScalar(bomb?1:rapid?.68:.8);
    if(!bomb)mesh.position.addScaledVector(dir,-8);
    else mesh.rotateX(shot.age*9);
    shadow(sx,Z(x,z),scale*(bomb?9:4));
    const trail=shot.trail;
    for(const pt of trail)pt.age+=dt;
    while(trail.length&&trail[0].age>(bomb ? .19 : .115))trail.shift();
    const tail=bomb?0:18;
    if(dt>0)trail.push({x:x-dir.x*tail,z:z-dir.z*tail,y:y-dir.y*tail,age:0});
    ctx.save();
    if(bomb){
      for(const pt of trail){
        const f=pt.age/.19;
        ctx.globalAlpha=.44*(1-f);
        if(fire){
          const px=X(pt.x,pt.z,pt.y+f*10),py=Z(pt.x,pt.z,pt.y+f*10);
          circle(ctx,px,py,(9-6*f)*scale,f<.35?'#ffde42':'#ff4616');
          circle(ctx,px+sin(f*8+shot.seed)*12*scale,py-10*scale,1.8*scale,'#ffe289');
        }else circle(ctx,X(pt.x,pt.z,pt.y+f*9),Z(pt.x,pt.z,pt.y+f*9),(heavy?5+f*7:2+f*4)*scale,heavy?'#362234':f<.4?'#ff8925':'#614033');
      }
      const tailX=sx-dir.x*6*scale,tailY=sy-(projection.depth*dir.z-projection.lift*dir.y)*6*scale;
      ctx.globalAlpha=.8;
      glow(tailX,tailY,(fire?21:11)*scale,fire?'#ff5b00':'#ff9b21');
      circle(ctx,tailX,tailY,1.8*scale,'#fffcb0');
    }else{
      if(sniper){
        line(ctx,X(origin.x,origin.z,origin.y),Z(origin.x,origin.z,origin.y),sx,sy,'#18caff70',scale*5);
        line(ctx,X(origin.x,origin.z,origin.y),Z(origin.x,origin.z,origin.y),sx,sy,'#d4ffff',scale*1.5);
      }
      for(let i=1;i<trail.length;i++){
        const a=trail[i-1],b=trail[i],strength=1-a.age/.115;
        ctx.globalAlpha=.7*strength;
        line(ctx,X(a.x,a.z,a.y),Z(a.x,a.z,a.y),X(b.x,b.z,b.y),Z(b.x,b.z,b.y),sniper?'#9effff':rapid?'#ff991b':'#fff6c0',scale*3.4*strength);
      }
      ctx.globalAlpha=.9;
      glow(sx+dir.x*7*scale,sy+(projection.depth*dir.z-projection.lift*dir.y)*7*scale,(sniper?12:6)*scale,sniper?'#66faff':rapid?'#ffb82b':'#fffce0');
    }
    ctx.restore();
  }

  // Shaded puffs rendered from cached radial gradients. Each puff has a
  // fixed velocity, expansion and lifetime, including at double speed.
  const plumes={};
  function puff(x,y,r,kind,alpha){
    if(alpha<=0||r<=0)return;
    if(!plumes[kind]){
      const tile=document.createElement('canvas');tile.width=tile.height=96;
      const g=tile.getContext('2d'),grad=g.createRadialGradient(38,32,5,48,48,47);
      const colors={
        fire:['#ffffd2','#ffcc31','#ff6414','#df3706a8','#e8370000'],
        smoke:['#ffe7bb','#ccb18b','#94817a','#75616366','#62545300'],
        cloud:['#e0caff','#b389ee','#6946ab','#3c286ce6','#26134500'],
        dust:['#ffedc2','#f6ce86','#d99657bd','#ba64394a','#a2522700']
      };
      colors[kind].forEach((c,i)=>grad.addColorStop([0,.29,.63,.87,1][i],c));
      g.fillStyle=grad;g.fillRect(0,0,96,96);
      plumes[kind]=tile;
    }
    ctx.globalAlpha=clamp(alpha);
    ctx.drawImage(plumes[kind],x-r,y-r,r*2,r*2);
  }
  function muzzle(f){
    const {origin,age,seed,angle}=f;
    const x=X(origin.x,origin.z,origin.y),y=Z(origin.x,origin.z,origin.y);
    const ux=-sin(angle)*scale,uy=(-cos(angle)*projection.depth-.5*projection.lift)*scale;
    const light=1-clamp(age/.135);
    if(f.kind==='snap'){
      ctx.globalAlpha=light;
      if(f.id==='sniper')circle(ctx,x,y,scale*(5+15*(1-light)),'#68f4ff',scale*2,projection.depth);
      if(f.id==='rapid')glow(x,y,scale*15,'#ff951b');
      for(const s of [-1,1]){
        const d=age*87;
        line(ctx,x-uy*s*5,y+ux*s*5,x+ux*d-uy*s*9,y+uy*d+ux*s*9,'#fff5c5',1.3*scale);
      }
      return;
    }
    for(let i=0;i<5;i++){
      const k=seed*7+i,a=k*2.4,d=(6+age*36)*(1+noise(k));
      puff(x+ux*d+scale*(cos(a)*age*27+age*9),y+uy*d+scale*(sin(a)*age*18-age*17),
        (4+age*16)*scale,'smoke',.45*(1-age/.56));
    }
    if(light>0){
      ctx.globalAlpha=light;
      glow(x,y,32*scale,'#ffae1a');
      // Flame jets point down the bore, followed by a scatter of sparks.
      for(const [size,color] of [[1,'#ff6813'],[.75,'#ffbd28'],[.48,'#ffffd9']]){
        ctx.beginPath();ctx.moveTo(x,y);
        for(const [a,b] of [[0,-5],[10,-6],[9,-13],[17,-6],[30,-10],[23,-3],
          [39,0],[19,4],[24,9],[13,7],[10,12],[7,5],[0,5]]){
          const k=size*(.48+.52*light)*(f.id==='heavy'?1.4:f.id==='fire'?.76:1);
          ctx.lineTo(x+(ux*a-uy*b)*k,y+(uy*a+ux*b)*k);
        }
        ctx.closePath();ctx.fillStyle=color;ctx.fill();
      }
      for(let i=0;i<10;i++){
        const a=i*2.4,d=12+noise(seed+i)*13+age*97;
        const tx=x+ux*d+cos(a)*13*scale,ty=y+uy*d+sin(a)*13*scale;
        line(ctx,tx,ty,tx+ux*5,ty+uy*5,'#fff9aa',1.5*scale);
      }
    }
  }

  function explode(f){
    const {age,seed}=f,x=X(f.x,f.z),ground=Z(f.x,f.z),y=Z(f.x,f.z,12);
    const t=clamp(age/.4),wave=1-(1-t)**3;
    const r=wave*f.radius*scale;
    under.save();
    under.globalAlpha=(1-t)**1.5;
    circle(under,x,ground,r,'#ff923339',0,projection.depth);
    circle(under,x,ground,r,'#ffb532',5*scale*(1-t),projection.depth);
    circle(under,x,ground,r,'#fff6b5',1.7*scale,projection.depth);
    if(f.id==='heavy'){
      circle(under,x,ground,r*.78,'#fff5d4',4*scale,projection.depth);
      for(let i=0;i<14;i++){
        const a=i*2.4+seed;
        const dx=cos(a)*r,dy=sin(a)*r*projection.depth;
        const k=.6+noise(i+seed)*.22;
        line(under,x+dx*k,ground+dy*k,x+dx*.87,ground+dy*.87,'#ffdf98',3*scale);
        puff(x+dx*.86,ground+dy*.86-19*t*scale,(6+16*t)*scale,'dust',.7*(1-t));
      }
    }
    under.restore();
    const fire=1-clamp(age/.32);
    if(t<1){
      for(let j=0;j<16;j++){
        const a=tau*j/16+seed,d=r*(.78+.21*noise(seed+j));
        puff(x+cos(a)*d,ground+sin(a)*d*projection.depth-10*t*scale,scale*(4+8*t),'dust',.53*(1-t));
      }
    }
    for(let j=0;j<7;j++){
      const a=2.4*j+seed,k=noise(seed+j*11);
      const dist=(12+44*age)*scale*(.61+k*.5);
      const px=x+cos(a)*dist+age*13*scale,py=y+sin(a)*dist*.76-age*(30+16*k)*scale;
      puff(px,py,scale*(6+8*k+8*age),'smoke',.46*smooth(age/.17)*(1-smooth((age-.14)/.53)));
    }
    if(fire>0){
      ctx.globalAlpha=fire;
      glow(x,y,scale*54,'#ff6b00b8');
      for(let i=0;i<8;i++){
        const a=i*2.4+seed,k=noise(seed+i),d=scale*(5+25*(1-fire))*(.54+k*.5);
        puff(x+cos(a)*d,y+sin(a)*d*projection.depth-age*scale*24,(7+k*11)*scale,'fire',fire*1.3);
      }
      // A ragged expanding blast breaks through the edge of the fireball.
      const expansion=scale*(.56+.44*smooth(age/.09));
      ctx.globalAlpha=fire**1.5;
      for(const [size,color] of [[1,'#ff7812'],[.76,'#ffdf4f'],[.48,'#fffbe2']]){
        ctx.beginPath();
        for(let j=0;j<32;j++){
          const a=tau*j/32;
          const d=(j%2?15+noise(seed+j)*6:23+noise(seed+j)*24)*expansion*size;
          ctx.lineTo(x+d*cos(a),y+.83*d*sin(a));
        }
        ctx.closePath();ctx.fillStyle=color;ctx.fill();
      }
      glow(x,y,scale*34,'#fffac9');
    }
    // Ballistic fragments lose their glow as they fall to the ground.
    for(let i=0;i<23;i++){
      const a=i*2.4+seed,k=noise(i+seed*13);
      const life=.29+k*.36,p=clamp((age+.038)/life);
      if(p>=1)continue;
      const d=(13+f.radius*.76*noise(i*9+seed))*scale;
      const dx=d*cos(a),dy=d*sin(a)*projection.depth,peak=(9+k*23)*scale;
      const px=x+dx*p,py=ground+dy*p-4*peak*p*(1-p);
      ctx.globalAlpha=1-p*p;
      if(i%4){
        line(ctx,px,py,px-dx*.09,py-(dy-4*peak*(1-2*p))*.09,'#fe7612',scale*2);
        circle(ctx,px,py,1.35*scale,'#fff8a9');
      }else{
        ctx.save();ctx.translate(px,py);ctx.rotate(p*10+a);
        ctx.fillStyle='#624034';ctx.fillRect(-2*scale,-1.3*scale,4*scale,2.6*scale);ctx.restore();
      }
    }
  }
  // Burning patches share their lifetime and footprint with the simulation.
  function embers(f){
    const x=X(f.x,f.y),y=Z(f.x,f.y),r=f.radius*scale;
    const fade=smooth(f.age/.23)*smooth((f.duration-f.age)/.36);
    under.save();
    under.globalAlpha=fade;
    circle(under,x,y,r,'#cf2d0f3b',0,projection.depth);
    circle(under,x,y,r,'#ff9225b5',1.7*scale,projection.depth);
    for(let i=0;i<25;i++){
      const a=i*2.4+f.x,d=r*(i<14?.94:noise(i)*.8);
      const px=x+cos(a)*d,py=y+sin(a)*d*projection.depth;
      const t=(f.age*1.9+noise(i+f.y))%1;
      const h=scale*(7+11*sin(PI*t)),w=scale*(5-3*t);
      under.globalAlpha=fade*(1-t*t);
      under.fillStyle='#ff5915';
      under.beginPath();under.moveTo(px-w,py);
      under.quadraticCurveTo(px-w,py-h*.8,px+sin(a+clock*7)*w,py-h);
      under.quadraticCurveTo(px+w,py-h*.42,px+w,py);under.fill();
      circle(under,px,py-w*.6,w*.72,'#ffdb58');
      circle(under,px+6*scale*t,py-24*scale*t,1.4*scale,'#ffdf60');
    }
    under.restore();
  }
  function cloud(x,y,seed,power){
    ctx.save();
    for(let i=0;i<7;i++){
      const a=i*2.4+seed;
      const px=x+cos(a)*23*scale,py=y-(6+sin(a)*6)*scale;
      const r=(11+noise(seed+i)*8)*scale;
      puff(px,py,r,'cloud',power);
    }
    puff(x,y-13*scale,21*scale,'cloud',power);
    ctx.globalAlpha=power;
    glow(x,y,scale*28,'#ffceffb0');
    ctx.restore();
  }
  function thunder(f){
    const x=X(f.x,f.z,16),y=Z(f.x,f.z,16),sky=Z(f.x,f.z,111),p=1-clamp(f.age/.48);
    cloud(x,sky,f.seed,p);
    lightning(x,sky,x,y,f.seed,p,true);
    for(const [i,pt] of (f.links||[]).entries()){
      const u=X(pt.x,pt.z,16),v=Z(pt.x,pt.z,16);
      if(i<6)lightning(x+(u-x)*.32,sky,u,v,f.seed+i+1,p,false);
      circle(under,u,Z(pt.x,pt.z),scale*(5+9*p),'#eed6ffaf',1.5*scale,projection.depth);
    }
    under.save();under.globalAlpha=p;
    const r=f.radius*scale*smooth(f.age/.18);
    circle(under,x,Z(f.x,f.z),r,'#c677ff64',0,projection.depth);
    circle(under,x,Z(f.x,f.z),r,'#ffd4ff',2*scale,projection.depth);
    under.restore();
    ctx.globalAlpha=p;
    glow(x,y,scale*38,'#f999ff');
  }
  function strike(f){
    if(f.id==='tempest')return thunder(f);
    const {origin,age,seed}=f,x=X(f.x,f.z,16),y=Z(f.x,f.z,16),power=1-clamp(age/.33);
    const chain=f.id==='chain';
    if(age<.14)lightning(X(origin.x,origin.z,origin.y),Z(origin.x,origin.z,origin.y),x,y,seed,1-(age/.14)**2,true,chain);
    let u=x,v=y;
    for(const [i,pt] of (f.links||[]).entries()){
      const tx=X(pt.x,pt.z,16),ty=Z(pt.x,pt.z,16);
      const energy=clamp(1-(age-.035*i)/.26);
      lightning(u,v,tx,ty,seed+i+1,energy,true,true);
      ctx.globalAlpha=energy;
      glow(tx,ty,scale*19,'#0affed');
      circle(ctx,tx,ty,scale*3,'#faffff');
      u=tx;v=ty;
    }
    ctx.globalAlpha=power;
    glow(x,y,34*scale,chain?'#30ffed':'#ba5aff');
    circle(ctx,x,y,(2+5*power)*scale,'#efffff');
    circle(under,x,Z(f.x,f.z),scale*(8+25*(1-power)),chain?'#59fff588':'#bd99ff88',scale*power*2,projection.depth);
    for(let j=0;j<6;j++){
      const a=j*tau/6+seed,r=(8+21*(1-power))*scale;
      lightning(x,y,x+cos(a)*r,y+sin(a)*r*.86,seed+j,power,false,chain);
    }
  }
  function splinters(f){
    const x=X(f.x,f.z,16),y=Z(f.x,f.z,16),p=clamp(f.age/.235);
    ctx.globalAlpha=1-p;
    if(f.id==='sniper'){
      glow(x,y,scale*28,'#2efaff');
      const r=(7+p*19)*scale;
      circle(ctx,x,y,r,'#aafaff',2*scale);
      for(let i=0;i<4;i++){
        const a=PI*i/2,dx=cos(a)*r,dy=sin(a)*r;
        line(ctx,x+dx*.6,y+dy*.6,x+dx*1.3,y+dy*1.3,'#f0ffff',2*scale);
      }
      return;
    }
    glow(x,y,scale*14,'#ffd047');
    for(let i=0;i<(f.id==='rapid'?5:9);i++){
      const a=i*2.4+f.seed,r=(9+noise(i+f.seed)*14)*scale;
      const dx=cos(a)*r,dy=sin(a)*r*projection.depth;
      line(ctx,x+dx*p,y+dy*p,x+dx*(p+.32),y+dy*(p+.32),f.id==='rapid'?'#ffa72a':i%3?'#fff7b7':'#d6640c',1.65*scale);
    }
  }
  const durations={muzzle:.56,snap:.135,cannon:.75,storm:.33,arrow:.235};
  function frame(dt,S){
    scale=S;clock+=dt;
    for(const patch of fires)embers(patch);
    for(const [p,shot] of shots){
      shot.age+=dt;
      if(!p.removed){
        fly(shot,p,dt);
        continue;
      }
      if(shot.mesh){
        scene.remove(shot.mesh);
        pool[shot.id||shot.kind].push(shot.mesh);
      }
      if(shot.impact)event(shot.kind,shot,shot.impact);
      shots.delete(p);
    }
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i];
      if(f.age>=(f.id==='tempest'?.48:durations[f.kind])){
        effects.splice(i,1);
        continue;
      }
      ctx.save();
      if(f.kind==='cannon')explode(f);
      else if(f.kind==='storm')strike(f);
      else if(f.kind==='arrow')splinters(f);
      else muzzle(f);
      ctx.restore();
      f.age+=dt;
    }
    return shots.size>0;
  }
  return {equip,fire,impact,animate,frame,ground:traces.frame};
}

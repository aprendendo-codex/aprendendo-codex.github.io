"use strict";
// Animation state lives entirely in the view. The simulation reports committed
// actions and damage, and never waits for a pose or reads a joint transform.
function createMotion(paint){
  const {sin,cos,PI}=Math,tau=2*PI;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(t){
    const x=clamp(t);
    return x*x*(3-2*x);
  }
  const actions=new WeakMap(),impacts=new WeakMap();
  const lit=paint.clone();
  lit.emissive.setHex(0x9a4823);
  const fade=Array.from({length:8},(_,i)=>{
    const material=paint.clone();
    material.transparent=true;
    material.opacity=1-(i+1)/9;
    return material;
  });

  function attack(actor,target,kind){
    // Capture the aim before a melee hit pushes its victim away.
    const dx=target?target.x-actor.x:0,dz=target?target.y-actor.y:1;
    actions.set(actor,{kind,target,aim:dx||dz?Math.atan2(dx,dz):null});
  }
  function hit(actor,source){
    const x=source?.fromX??source?.x,z=source?.fromY??source?.y;
    const angle=Number.isFinite(x)&&Number.isFinite(z)?Math.atan2(actor.x-x,actor.y-z):null;
    impacts.set(actor,angle);
  }
  function attach(data,e){
    const [body,weapon,left,right]=data.obj.children;
    const phase=e.x*.037+e.y*.025;
    Object.assign(data,{body,weapon,left,right,head:body.getObjectByName('head'),
      tail:body.getObjectByName('tail'),wings:body.children.filter(m=>m.name.startsWith('wing')),
      guard:body.getObjectByName('guard'),cape:body.getObjectByName('cape'),
      clock:phase,cycle:phase%1+1,stride:0,pace:0,hitAge:1,hitX:0,hitZ:0,
      age:1,ready:0,action:null,aim:null,trail:[]});
  }
  function receive(d,e,dt){
    const action=actions.get(e);
    if(action){
      actions.delete(e);
      d.action=action;
      d.aim=action.aim;
      d.age=0;
      d.charge=d.ready;
      d.trail.length=0;
    }
    d.age+=dt;
    if(impacts.has(e)){
      const a=(impacts.get(e)??(d.obj.rotation.y+PI))-d.obj.rotation.y;
      impacts.delete(e);
      d.hitX=sin(a);d.hitZ=cos(a);
      d.hitAge=0;
    }
    d.hitAge+=dt;
  }

  // Spend the planted part of a step travelling back at road speed in
  // local space. Lift and sweep the foot forward during the return.
  function step(thigh,phase,stride,length,hip){
    const shin=thigh.children[0],boot=shin.children[0];
    const swing=clamp((phase-.42)/.58);
    const lift=sin(PI*swing)**2*stride;
    const z=length*(.21-phase+smooth(swing))*stride;
    const ankle=2+3.2*lift;
    // Two equal links solve for the ankle position; counter-rotate the
    // boot to keep the sole level while it bears weight.
    const down=hip-ankle;
    const link=4+.65*stride;
    const bend=Math.acos(clamp(Math.hypot(z,down)/(2*link)));
    thigh.position.y=hip;
    thigh.rotation.x=-Math.atan2(z,down)-bend;
    shin.position.y=boot.position.y=-link;
    shin.rotation.x=2*bend;
    boot.rotation.x=-thigh.rotation.x-shin.rotation.x+.54*lift*sin(tau*swing);
  }

  function animate(d,e,ally,dt,speed,pushed){
    const {obj,body,weapon,head,guard,cape,left,right}=d;
    const ghost=e.type==='wraith',heavy=['boss','ironback','frostmaw'].includes(e.type);
    const melee=e.type==='melee'||e.type==='fox'||e.type==='shaman';
    const stunned=e.stunTimer>0;
    const moving=d.walking&&!pushed&&!stunned;
    d.clock+=dt;
    const breath=sin(d.clock*(heavy?2.35:3.1));
    const localSpeed=Math.min(speed,e.stats.speed*1.12)/obj.scale.x;
    const length=20+6*clamp(localSpeed/95);
    d.pace+=(localSpeed-d.pace)*(1-Math.exp(-dt*24));
    d.stride+=((moving?1:0)-d.stride)*(1-Math.exp(-dt*18));
    const walk=d.stride;
    d.cycle=(d.cycle+dt*walk*d.pace/length)%1;
    const cycle=tau*d.cycle;
    const swing=walk*cos(cycle+.23);
    const weight=walk*sin(cycle+.22);
    const bob=walk*(.52-.87*cos(cycle*2+.4));
    if(ghost){
      obj.position.y+=6+2.6*breath;
      left.rotation.x=.55+.25*sin(d.clock*4)+walk*.31;
      right.rotation.x=.55+.25*cos(d.clock*4)+walk*.31;
    }else{
      const hip=10+walk*(-.65-.74*cos(cycle*2+.4));
      step(left,d.cycle,walk,length,hip);
      step(right,(d.cycle+.5)%1,walk,length,hip);
    }

    // Raise the weapon in anticipation only for a nearby repeat target.
    // A new target gets a short draw on the first frame of the attack.
    const kind=d.action?.kind,target=d.action?.target;
    const cd=kind==='heal'?e.healCooldown:e.attackCooldown;
    const range=kind==='heal'?e.stats.healRange:e.stats.attackRange;
    const prepare=!stunned&&!pushed&&target&&!target.removed&&cd>0&&cd<.17&&
      Math.hypot(target.x-e.x,target.y-e.y)<range+3;
    d.ready+=(Number(!!prepare)-d.ready)*(1-Math.exp(-dt*18));
    const age=d.age,period=heavy ? .52:melee ? .36:.4;
    const t=clamp(age/period);
    const sweep=smooth((t-.05)/.24),rest=1-smooth((t-.36)/.64);
    const reach=sweep*rest;
    const draw=e.quake?1.35*smooth(age/.6):d.ready+(1-(d.charge||0))*sin(PI*clamp(t/.19))*.46;
    const cut=kind==='strike'?reach:0,cast=kind==='cast'?reach:0;
    const heal=kind==='heal'?sin(PI*t):0,spin=kind==='whirlwind'?smooth(t):0;
    const twist=melee||heavy ? .54*cut+.25*cast-.42*draw:.26*cast-.16*draw;
    // Recoil in the direction of the blow. The root already handles the
    // larger knockback, so only add a little shoulder motion in that case.
    const h=d.hitAge;
    const jolt=smooth(h/.053)*(1-smooth((h-.053)/.22));
    const shock=jolt*(pushed ? .28:heavy ? .65:1);
    const flinchX=shock*d.hitX,flinchZ=shock*d.hitZ;
    body.material=head.material=h<.08?lit:paint;
    const lean=walk*(heavy ? .095:.14)+cut*.23+cast*.115-draw*.1-heal*.1;
    const bounce=ghost ? .45*breath:bob+.35*(1-walk)*breath;
    body.position.set(-weight*.83+flinchX*1.7,9+bounce-.78*shock-.62*draw,
      cut*3.7+cast*1.8-draw*1.1+flinchZ*1.7);
    body.rotation.set(lean+flinchZ*.26+(stunned ? .19:0),
      -.18*swing+twist+tau*spin,.067*weight-.24*flinchX-.09*cut,'YXZ');
    head.rotation.set(-.62*lean-.041*breath+.12*flinchZ,
      .115*swing-.52*twist,-.045*weight-.09*flinchX);
    if(cape){
      cape.rotation.set(.058+.055*breath+walk*(.31+.1*sin(cycle*2-.72))+
        cut*.25+.11*shock,.14*weight-.42*twist,.08*swing);
    }
    guard.rotation.set(-.54*swing-.35*jolt+.25*cut,-.18*cut-.23*jolt,
      .12*walk+.23*draw+.28*jolt);
    if(d.tail){
      d.tail.rotation.y=.42*sin(d.clock*4)+.32*weight;
      d.tail.rotation.x=.18*sin(d.clock*5)+.15*walk;
      guard.rotation.x+=.9*cut;
    }
    if(d.wings.length){
      const furious=e.health<=e.maxHealth*.5;
      const flap=sin(d.clock*4.5)*(furious?.5:.32);
      for(const wing of d.wings){
        wing.rotation.z=Math.sign(wing.position.x)*(flap+.36*cast-.18);
        wing.rotation.x=.23*flap-.14*cast;
      }
    }

    // Place the wrist relative to the moving shoulder. A blade travels
    // across the body, a casting staff thrusts, and healing lifts it upright.
    weapon.position.set(-10.6+cut*2.2,4+draw*2.4+heal*3.8+cast*1.8,
      .8-1.8*swing+cut*3+cast*3);
    weapon.position.applyQuaternion(body.quaternion).add(body.position);
    const across=kind==='strike'?(.98*smooth((t-.16)/.34)-.34*sweep)*
      (1-smooth((t-.6)/.4)):.22*cast;
    weapon.rotation.set(.22-.19*swing+.052*breath+1.44*cut+
      (heavy?1.25:.88)*cast-.58*draw-.2*heal+.23*flinchZ+.86*sin(PI*spin),
      body.rotation.y+across-.56*draw,.24+.12*weight+.57*draw-.32*reach+.21*heal,'YXZ');
    d.glint=kind==='heal'?heal:kind==='cast'?cast:0;
    d.slash=kind==='strike'&&t<.54;
  }
  // A lethal blow removes the unit from play immediately. Keep only its
  // unselectable model for a short stagger and fade, without a health bar.
  function beginFall(d,e){
    if(!d.body||!e.removed||e.health>0||!impacts.has(e))return false;
    receive(d,e,0);
    d.fall=0;
    d.action=null;
    d.body.material=d.head.material=lit;
    return true;
  }
  function fall(d,dt){
    d.fall+=dt;
    const t=d.fall/.29;
    if(t>=1)return false;
    const drop=smooth(t);
    d.body.position.y=9-5*drop;
    d.body.rotation.x=d.hitZ*drop*1.14;
    d.body.rotation.z=-d.hitX*drop*1.14;
    d.weapon.position.y=13-9*drop;
    d.weapon.rotation.z=.4+1.2*drop;
    d.guard.rotation.x=-.65*drop;
    for(const leg of [d.left,d.right]){
      leg.rotation.x=-.8*drop;
      if(leg.children.length)leg.children[0].rotation.x=1.65*drop;
    }
    if(t>.24){
      const mat=fade[Math.floor((t-.24)/.76*fade.length)];
      d.obj.traverse(part=>{if(part.isMesh)part.material=mat});
    }
    return true;
  }
  return {attack,hit,attach,receive,animate,beginFall,fall};
}

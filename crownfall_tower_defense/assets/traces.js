"use strict";

// Only confirmed tower impacts reach this layer. All coordinates are on the
// ground plane so the marks stay put across resizes, lighting changes and waves.
function createBattleTraces({projection,scene,model,under,X,Z,towerSlots,noise}){
  const {sin,cos,PI}=Math,tau=PI*2;
  const marks=[],arrows=[],stones=[],stamps=[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const maxArrows=22;
  const T=THREE,pose=new T.Object3D(),axis=new T.Vector3(0,0,1),direction=new T.Vector3();
  let shafts;
  function embeddedBolts(){
    // The metal point has buried itself. The shaft and two vanes stick out.
    const bolt=model('embedded-bolt',b=>{
      b.box('#643017',0,0,9,1.65,1.65,18);
      b.box('#ffcc77',0,.68,9,.87,.44,18);
      b.cyl('#ffd263',0,0,13,1.2,2,1.2,6,PI/2);
      for(let j=0;j<3;j++){
        const a=j*tau/3;
        b.box(j===1?'#ffc73f':'#d73416',sin(a)*1.3,cos(a)*1.3,16,.86,3,5.3,0,0,-a);
      }
      b.gem('#ffe799',0,0,19,1.2);
    });
    shafts=new T.InstancedMesh(bolt.geometry,bolt.material,maxArrows);
    shafts.instanceMatrix.setUsage(T.DynamicDrawUsage);
    shafts.name='Embedded arrows';shafts.frustumCulled=false;shafts.count=0;
    scene.add(shafts);
  }

  // Cache the uneven lips, broken paving stones and branching scorch lines.
  // Painting each patch is a single draw, even during heavy bombardment.
  function stamp(index){
    if(stamps[index])return stamps[index];
    const lightning=index>=5;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=192;
    const g=canvas.getContext('2d');
    g.translate(96,96);
    const rand=k=>noise(index*701+k);
    const dirt=g.createRadialGradient(0,0,0,0,0,91);
    dirt.addColorStop(0,lightning?'#261b42b0':'#2f1812ec');
    dirt.addColorStop(.41,lightning?'#48213755':'#472116ba');
    dirt.addColorStop(1,'#55241500');
    g.fillStyle=dirt;g.fillRect(-94,-94,188,188);
    if(!lightning){
      const rim=new Path2D();
      for(let j=0;j<46;j++){
        const a=j*tau/46,r=34+rand(j)*16;
        rim.lineTo(cos(a)*r,sin(a)*r);
      }
      rim.closePath();
      g.lineWidth=5;g.strokeStyle='#ffce7a63';g.stroke(rim);
      const pit=g.createLinearGradient(0,-46,0,46);
      pit.addColorStop(0,'#1d1111ce');pit.addColorStop(.64,'#2c171498');pit.addColorStop(1,'#bc71415e');
      g.fillStyle=pit;g.fill(rim);
      for(let j=0;j<70;j++){
        const a=j*2.4,d=18+rand(j+110)*66,r=1.2+rand(j+220)*5;
        const x=d*cos(a),y=d*sin(a);
        g.fillStyle=j%4?'#36171794':'#d4905259';
        g.beginPath();g.ellipse(x,y,r,r*.6,a,0,tau);g.fill();
      }
    }
    for(let j=0;j<(lightning?8:10);j++){
      const a=j*2.4+rand(35+j)*.52;
      g.save();g.rotate(a);
      const crack=new Path2D();
      let x=lightning?0:33,y=0;
      crack.moveTo(x,y);
      for(let k=0;k<4;k++){
        x+=(lightning?16:10)*(.55+rand(71*j+k)*.8);
        y+=16*(rand(39*j+62+k)-.5);
        crack.lineTo(x,y);
        if(k===2){
          crack.lineTo(x+5,y-9);crack.lineTo(x+16,y-14);crack.moveTo(x,y);
        }
      }
      g.lineWidth=lightning?4:3;g.strokeStyle=lightning?'#211739df':'#2e1716cb';g.stroke(crack);
      g.lineWidth=1;g.strokeStyle=lightning?'#bd99ff99':'#ff9f474a';g.stroke(crack);
      g.restore();
    }
    stamps[index]=canvas;
    return canvas;
  }
  function insert(list,item,limit){
    if(list.length>=limit)list.shift();
    list.push(item);
  }
  function onPad(x,z){
    return towerSlots.some(p=>(p.x-x)**2+(p.y-z)**2<21**2);
  }
  function impact(shot,p,x,z){
    const {kind,seed,origin}=shot;
    if(kind==='arrow'){
      if(onPad(x,z)||arrows.some(a=>Math.hypot(a.x-x,a.z-z)<10))return;
      if(!shafts)embeddedBolts();
      let angle=Math.atan2(origin.x-x,origin.z-z)+(noise(seed)-.5)*.83;
      // A nearly head-on shaft projects to just its nock in this camera.
      if(Math.abs(angle)<.48)angle=angle<0?-.48:.48;
      insert(arrows,{x,z,angle,lean:.37+noise(seed+7)*.46,age:0,life:26+noise(seed+98)*13},maxArrows);
      return;
    }
    const bomb=kind==='cannon';
    const size=bomb?p.splash*.46:19+noise(seed)*7;
    // Refresh a repeatedly hit spot rather than blackening it indefinitely.
    const nearby=marks.findIndex(m=>Math.hypot(m.x-x,m.z-z)<(m.size+size)*.33);
    if(nearby>=0){
      if(!bomb&&marks[nearby].bomb&&marks[nearby].age<9)return;
      marks.splice(nearby,1);
    }
    insert(marks,{x,z,bomb,size,sprite:stamp(seed%5+(bomb?0:5)),angle:seed*2.4,
      age:0,life:(bomb?68:38)+noise(seed)*16},36);
    if(!bomb)return;
    // Match the six chunks in the cannon's airborne fragment animation.
    for(let i=0;i<23;i+=4){
      const angle=i*2.4+seed,dist=13+p.splash*.76*noise(i*9+seed);
      const px=x+cos(angle)*dist,pz=z+sin(angle)*dist;
      if(onPad(px,pz))continue;
      insert(stones,{x:px,z:pz,angle,size:1.6+noise(seed+i)*2.1,
        age:-(.29+noise(i+seed*13)*.36-.038),life:15+noise(i+seed+4)*14},76);
    }
  }
  function fade(item){return Math.min(1,(item.life-item.age)/(item.life*.38))}
  function frame(dt,S,active){
    // Freeze wear between waves. Short landing and cooling animations can
    // still settle while the player is choosing the next tower.
    for(const list of [marks,stones,arrows])for(let j=list.length-1;j>=0;j--){
      const item=list[j];
      if(active||item.age<1.5)item.age+=dt;
      if(item.age>=item.life)list.splice(j,1);
    }
    if(!marks.length&&!stones.length&&!arrows.length){
      if(shafts)shafts.count=0;
      return false;
    }
    under.save();
    if(marks.length){
      under.save();
      // Cut out the circular pads so no scar obscures an upgrade or build spot.
      under.beginPath();under.rect(0,0,under.canvas.clientWidth,under.canvas.clientHeight);
      for(const p of towerSlots){
        under.moveTo(X(p.x,p.y)+20*projection.scaleAt(p.y),Z(p.x,p.y));
        under.ellipse(X(p.x,p.y),Z(p.x,p.y),20*projection.scaleAt(p.y),20*projection.scaleAt(p.y)*projection.depth,0,0,tau);
      }
      under.clip('evenodd');
      for(const m of marks){
        under.save();under.translate(X(m.x,m.z),Z(m.x,m.z));under.scale(S,S*projection.depth);under.rotate(m.angle);
        under.globalAlpha=fade(m)*(m.bomb?.78:.68);
        under.drawImage(m.sprite,-m.size,-m.size,2*m.size,2*m.size);
        if(!reduced.matches&&m.age<1.5){
          under.globalAlpha=.9*(1-m.age/1.5);
          under.fillStyle=m.bomb?'#ff9523':'#b491ff';
          for(let j=0;j<8;j++){
            const a=j*2.4,r=m.size*(.27+.21*noise(j+m.angle));
            under.fillRect(cos(a)*r,sin(a)*r,2.2,1.5);
          }
        }
        under.restore();
      }
      under.restore();
    }
    for(const s of stones){
      if(s.age<0)continue;
      const r=s.size*S;
      under.save();under.globalAlpha=fade(s)*.85;
      under.translate(X(s.x,s.z),Z(s.x,s.z));under.scale(r,r*.95*projection.depth);
      under.fillStyle='#351a16a8';under.beginPath();under.ellipse(.38,.38,1.25,.81,0,0,tau);under.fill();
      const hop=reduced.matches?0:Math.max(0,1-s.age/.31)*Math.abs(sin(s.age*22))*2;
      under.translate(0,-hop);under.rotate(s.angle);
      under.fillStyle='#60362a';under.fillRect(-1,-.8,2,1.6);
      under.fillStyle='#ae7750';under.fillRect(-.88,-.76,1.55,.8);
      under.restore();
    }
    for(const [i,a] of arrows.entries()){
      const shake=reduced.matches?0:.14*Math.exp(-a.age*12)*sin(a.age*59);
      const lean=a.lean+shake;
      direction.set(sin(a.angle)*lean,1,cos(a.angle)*lean).normalize();
      pose.quaternion.setFromUnitVectors(axis,direction);
      pose.position.set(a.x,0,a.z);
      const size=fade(a);
      pose.scale.setScalar(size);
      pose.updateMatrix();shafts.setMatrixAt(i,pose.matrix);
      under.globalAlpha=size*.52;
      under.strokeStyle='#402225';under.lineWidth=S*1.7;
      under.beginPath();under.moveTo(X(a.x,a.z),Z(a.x,a.z));
      under.lineTo(X(a.x+size*(direction.x*18+10),a.z+size*(direction.z*18+3)),Z(a.x+size*(direction.x*18+10),a.z+size*(direction.z*18+3)));under.stroke();
    }
    if(shafts){
      shafts.count=arrows.length;shafts.visible=!!arrows.length;
      if(arrows.length)shafts.instanceMatrix.needsUpdate=true;
    }
    under.restore();
    return arrows.length>0;
  }
  return {impact,frame};
}

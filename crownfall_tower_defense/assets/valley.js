"use strict";
// A scene owns its geometry cache and shares it across articulated figures.
function createMiniatures(){
  const T=THREE, PI=Math.PI, tau=2*PI, {sin,cos}=Math;
  const ink="#211d33", stone="#cdbea4", silver="#c2d5ee", gold="#ffb936", wood="#81462b", blue="#164abb", sky="#50bcff";
  const brass='#a05a21', gilt='#ffe68a', slate='#474661', trimStone='#f2deba';
  // Build one vertex-colored mesh for each rigid assembly.
  const geometries=new Map(),paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,flatShading:true});
  function geo(key,fn){if(!geometries.has(key))geometries.set(key,fn());return geometries.get(key)}
  const transform=new T.Object3D(), pos=new T.Vector3(),color=new T.Color();
  class Batch{
    p=[];c=[];idx=[];
    shape(g,c,x,y,z,w,h,d,ax=0,ay=0,az=0){
      const a=g.attributes.position,first=this.p.length/3;
      transform.position.set(x,y,z);transform.rotation.set(ax,ay,az,'YXZ');transform.scale.set(w,h,d);
      transform.updateMatrix();color.set(c);
      for(let i=0;i<a.count;i++){
        pos.fromBufferAttribute(a,i).applyMatrix4(transform.matrix);
        this.p.push(pos.x,pos.y,pos.z);this.c.push(color.r,color.g,color.b);
      }
      if(g.index){for(const i of g.index.array)this.idx.push(i+first)}
      else for(let i=0;i<a.count;i++)this.idx.push(i+first);
    }
    box(c,x,y,z,w,h,d,...rot){this.shape(geo('cube',()=>new T.BoxGeometry()),c,x,y,z,w,h,d,...rot)}
    gem(c,x,y,z,w,h=w,d=w,...rot){this.shape(geo('gem',()=>new T.DodecahedronGeometry(1)),c,x,y,z,w,h,d,...rot)}
    cyl(c,x,y,z,r,h,rt=r,n=10,...rot){
      const k=rt/r;
      this.shape(geo('c'+n+'t'+k,()=>new T.CylinderGeometry(k,1,1,n)),c,x,y,z,r,h,r,...rot)
    }
    // Tapered rings for cloth, bevels, foliage and cut gemstones. A ring
    // can have a different tint and a shifted center at every height.
    profile(x,z,n,rings,angle=0){
      let base=this.p.length/3;
      for(let j=0;j<rings.length;j++){
        const [y,r,c,depth=r,ox=0,oz=0,flute=0,dip=0]=rings[j];
        color.set(c);
        for(let i=0;i<n;i++){
          const a=angle+tau*i/n,tip=i%2,k=1-flute*tip;
          this.p.push(x+ox+r*k*sin(a),y+dip*tip,z+oz+depth*k*cos(a));
          this.c.push(color.r,color.g,color.b);
          if(j){
            const u=base+i,v=base+(i+1)%n;
            this.idx.push(u-n,v-n,u, u,v-n,v);
          }
        }
        base+=n;
      }
    }
    mesh(){
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(this.p,3));g.setAttribute("color",new T.Float32BufferAttribute(this.c,3));
      g.setIndex(this.idx);g.computeVertexNormals();
      this.p=[];this.c=[];this.idx=[];
      const m=new T.Mesh(g,paint);m.castShadow=m.receiveShadow=true;return m;
    }
  }
  // Independently animated turrets, hands and feet. Clones share geometry.
  const library=new Map();
  function model(key,build){
    if(!library.has(key)){
      const batch=new Batch();build(batch);
      library.set(key,batch.mesh());
    }
    return library.get(key).clone();
  }
  // Translate each rigid part to its own pivot before caching the mesh.
  function joint(parent,key,name,x,y,z,build){
    const part=model(key+name,b=>{
      build(b);
      for(let i=0;i<b.p.length;i+=3){
        b.p[i]-=x;b.p[i+1]-=y;b.p[i+2]-=z;
      }
    });
    part.name=name;
    part.position.set(x,y-9,z);
    parent.add(part);
    return part;
  }
  function character(e,ally){
    const creature=!ally&&creatures[e.type];
    const gear=rankGear[e.rank];
    const regalia=ally&&e.level>1?troopRegalia(e.type,e.level):null;
    const key=(ally?'ally':'foe')+e.type+(regalia?e.level:gear?gear.tier:''),knight=ally&&e.type==='melee',boss=e.type==='boss',wraith=e.type==='wraith',medic=ally&&e.type==='healer';
    const caster=medic||wraith||e.type==='ranged',goblin=!ally&&!boss&&!wraith;
    const cloth=regalia?.cloth||(gear?(caster?gear.robe:gear.plate):ally?(medic?'#09865e':knight?blue:'#303bb5'):(wraith?'#6d21b1':boss?'#a1232b':'#d33218'));
    const deep=regalia?.lining||(gear?gear.edge:ally?(medic?'#124841':'#122567'):wraith?'#311051':'#5d182a');
    const trim=regalia?.metal||(gear?gear.trim:ally?gold:boss?'#ff9220':wraith?'#ceacff':'#74311a');
    const steel=knight?silver:'#50465d',skin=ally?'#ffbc90':boss?'#a94436':'#84b531';
    const magic=gear?gear.gem:medic?'#49ffc3':ally?'#42eaff':wraith?'#e88bff':'#ff5c21';
    const obj=new T.Group();
    const body=joint(obj,key,'chest',0,9,0,b=>{
      if(creature)return creature.chest(b,gear);
      if(regalia)regalia.chest(b);
      // Flared tunic with a belt, a mantle and a gold-edged, pleated cape.
      b.profile(0,0,10,[
        [3,7,deep],[5,7.8,cloth],[9,6,deep],[10,6.5,ink],[11,6.8,trim],
        [12,6,deep],[16,8.5,cloth],[17,5,deep]
      ]);
      for(const s of [-1,1]){
        const x=s*7.2;
        b.profile(x,0,8,[
          [9,3,ink],[11,4.6,deep],[12,5,trim],[13,5.2,trim],
          [14,5.1,knight||boss?slate:deep],[17,4,knight||boss?steel:cloth],
          [18,1.8,knight?'#effaff':boss?'#9b7780':trim],[18,0,trim]
        ]);
        if(boss)b.cyl('#fff0bb',x*1.38,18,0,2.6,10,0,5,0,0,-s*.62);
        if(gear&&!caster){
          b.box(gear.plate,x,14,4,8,7,3,0,s*.2);
          b.gem(trim,x,14,6,2);
          if(gear.tier>1)b.cyl(trim,s*11,18,0,2.6,9,0,5,0,0,-s*.7);
        }
      }
    });
    body.position.y=9;
    joint(body,key,'head',0,17,0,b=>{
      // Tilt the visor, tusks and eyes toward the elevated camera.
      if(!creature)b.gem(caster?ink:skin,0,21,1,8.5,7.8,8.2);
      if(creature)creature.head(b,gear);
      else if(knight||boss){
        b.profile(0,0,12,[
          [17,8,slate],[18,8.8,trim],[22,9,steel],[23,9.5,ink],[24,9.8,trim],
          [25,9.6,gilt],[27,8.6,steel],[30,6,knight?'#f3fcff':'#7c6478'],[31,0,steel]
        ]);
        b.box(ink,0,21,8,13,4,2);
        b.box(trim,0,21,9.2,1.8,9,2);
        for(const s of [-1,1]){
          b.box(boss?'#ff8616':'#9cffff',s*3.5,21,9,3.6,1.6,1,0,0,s*.23);
          if(boss){
            b.profile(s*7,0,6,[
              [22,3.4,brass],[25,4,'#ffd785',4,s*3],[29,3,'#ffffce',3,s*5],
              [35,0,'#fff4cf',0,s*4,2]
            ]);
          }
        }
        if(knight&&regalia)regalia.head(b);
        else if(knight){
          b.cyl(brass,0,31,0,3,3,2);
          b.gem('#1430a3',0,34,-5,3.6,4.3,9,.18);
          b.gem('#287bff',0,36,-5,2.8,3.2,8,.18);
          b.gem('#1232b3',0,31,-13,3.1,6,4,.53);
          b.gem('#5eaefe',0,37,-4,1.5,2,7,.18);
        }else{
          b.profile(0,0,5,[[29,3,'#67203c'],[32,4,'#ff5912'],[39,0,gilt,0,0,-4]]);
        }
      }else if(caster){
        const hood=medic&&!regalia?'#ffefce':cloth;
        b.profile(0,0,10,[
          [17,8,deep],[19,9,hood],[22,9.6,hood],[24,10,trim],[25,10,gilt],
          [26,9.8,hood],[30,7.5,hood,7,0,-2],[33,4,medic?'#fffbea':deep,4,0,-5],
          [34,0,trim,0,0,-10]
        ]);
        b.gem(medic?skin:'#151329',0,21,6,7,6.4,4.2);
        for(const s of [-1,1]){
          b.box(medic?ink:magic,s*2.8,21,10,2.8,2.1,1,0,0,s*.22);
          b.gem(medic?gold:hood,s*6,21,6.8,1.9,6,2,0,0,s*.25);
          if(wraith){
            b.profile(s*7,0,5,[[22,3,slate],[27,3.8,'#efdeff'],[36,0,'#ae54ff',0,s*4]]);
            b.gem('#a06cff',s*8,15,1,2,6,2);
          }
        }
        b.gem(trim,0,26,8,3.2,4.2,2);b.gem(magic,0,26,9.4,2.1,3,1.7);
        if(gear)for(const s of [-1,1]){
          b.gem(gear.plate,s*7,27,3,2,6,4,0,0,-s*.42);
          if(gear.tier>1)b.cyl(trim,s*6,32,-2,2.8,8+gear.tier,0,5,-.49,0,-s*.45);
        }
        if(regalia)regalia.head(b);
        else if(medic){
          for(let i=0;i<8;i++)b.gem(i%2?gold:'#2bad78',7*sin(i*PI/4),30,7*cos(i*PI/4)-2,2,1,2.4,0,i*PI/4);
        }else if(ally){
          b.gem(gold,0,32,-4,2.5,1.5,5);
          b.gem(sky,0,33,-4,1.4,1,3);
        }
      }else{
        b.gem('#9bbf39',0,19,7,6,4.8,4);
        b.box(ink,0,17,10,8,2,1);
        for(const s of [-1,1]){
          b.gem('#192132',s*3.3,22,7.6,3.3,2.8,1.8,0,0,s*.22);
          b.box('#ffdb45',s*3.4,22,9,3,1.9,1,0,0,s*.28);
          b.cyl('#fff2bb',s*3.8,18,10,1.5,4.8,0,5,0,0,-s*.2);
        }
        if(gear){
          b.profile(0,0,10,[[23,9,deep],[24,10,trim],[26,10,cloth],[30,8,cloth],[32,4,deep],[33,0,trim]]);
          b.gem(magic,0,26,10,2.5,3,2);
          for(const s of [-1,1]){
            b.box(cloth,s*7,22,5,3.7,9,5);
            if(gear.tier>1)b.cyl(trim,s*8,31,0,3,12,0,5,0,0,-s*.64);
          }
          if(gear.tier===3)b.gem(magic,0,34,-1,2.3,5,7,-.4);
        }else{
          b.profile(0,0,10,[[24,8.7,deep],[25,9.3,cloth],[28,9,'#ff5c20'],[29,6.5,deep],[30,0,ink]]);
          for(let j=-1;j<=1;j++)b.gem('#573036',0,31,j*4,2.4,4.8-Math.abs(j),3.3,-.34);
        }
      }
      if(goblin&&!creature)for(const s of [-1,1]){
        b.cyl(skin,s*10,21,0,4.2,11,0,5,0,0,-s*1.12);
        b.gem(gold,s*11,20,1.5,1.3,2,1);
      }
      const angle=ally ? .1 : -.39;
      for(let i=0;i<b.p.length;i+=3){
        const y=b.p[i+1]-21,z=b.p[i+2];
        b.p[i+1]=21+y*cos(angle)-z*sin(angle);
        b.p[i+2]=y*sin(angle)+z*cos(angle);
      }
    });
    if(creature?.back)joint(body,key,'tail',0,7,-5,b=>creature.back(b,gear));
    if(creature?.wing)for(const s of [-1,1])
      joint(body,key,'wing'+s,s*6,15,-3,b=>creature.wing(b,s));
    if(!goblin)joint(body,key,'cape',0,16,-5,b=>{
      b.profile(0,-5,12,[
        [3,9,deep,3,0,-5,.14,1],[4.4,9,trim,3,0,-5,.14,1],
        [5,8.9,cloth,3,0,-5,.14,1],[14,7.6,cloth,3,0,-1.5,.15],
        [17,6,deep,3]
      ]);
      b.box(trim,0,9,-11,4,4,1,.4,0,.785);
      b.gem(deep,0,9,-11.7,1.4,1.6,.8);
      if(regalia)regalia.cape(b);
    });
    joint(body,key,'guard',9,14,0,b=>{
      b.cyl(deep,9,11,1,2.4,6,2.9,7,-.32);
      b.gem(creature?ink:knight?steel:caster?deep:skin,9,8,2,2.9);
      if(creature)return creature.guard(b,gear);
      if(knight||boss){
        for(const [z,r,c] of [[5,8.6,ink],[6,8,gold],[7,6.6,cloth],[8,3,gilt]])
          b.cyl(c,10,11,z,r,2,r,8,PI/2,.32);
        if(regalia)regalia.shield(b);
      }
    });
    const hand=model(key+'weapon',b=>{
      b.gem(deep,1,-1,1,2.6,3,3.5,-.35);
      b.gem(caster?deep:steel,0,-3,3,3.4);
      if(creature)return creature.weapon(b,gear);
      if(regalia)return regalia.weapon(b);
      if(caster){
        b.cyl(wood,0,2,4,1.4,26);b.cyl(trim,0,12,4,2,5,4);
        b.gem(magic,0,18,4,4.4,6.6,4.4);b.gem('#fffbe6',-.8,20,5,2,4,2);
        for(const s of [-1,1])b.cyl(trim,s*3,15,4,2,8,0,5,0,0,-s*.45);
        if(gear)for(const s of [-1,1]){
          b.cyl(gear.plate,s*5,17,4,2,10+gear.tier,0,5,0,0,-s*.38);
          b.gem(magic,s*6,22,4,1.6);
        }
      }else if(gear){
        b.cyl(wood,0,5,4,1.7,28);
        b.cyl(trim,0,14,4,2.7,15,1,6);
        for(const s of [-1,1]){
          const r=5+gear.tier;
          b.gem(gear.plate,s*r*.62,14,4,r,7,2.8);
          b.gem(trim,s*r*1.24,14,4,2.7,7+gear.tier,2.5);
        }
        b.gem(magic,0,14,7,2.8,3.8,2);
      }else{
        b.box(wood,0,0,4,2.5,13,2.5);b.box(gold,0,3,4,10,2,3);
        b.profile(0,4,4,[[4,3.4,slate],[6,3.5,silver],[19,2.4,'#fffcdf'],[24,0,'#d2f9ff']]);
        if(!ally){
          for(const s of (boss?[-1,1]:[-1])){
            b.gem('#8587a1',s*4,13,4,5,6,2.4);
            b.gem(boss?'#ff8623':silver,s*7,13,4,2.5,7,2.4);
          }
        }
      }
    });hand.name='weapon';hand.position.set(-11,13,0);obj.add(hand);
    for(const d of [-1,1]){
      const leg=model(wraith?'wisp':'boot',b=>{
        if(wraith)b.gem('#9131da',0,-1,-3,3,7,3,.4);
        else b.cyl('#32253a',0,-2,0,2.15,5,2.6,7);
      });
      if(!wraith){
        const shin=model('shin',b=>b.cyl('#453047',0,-2,0,2.2,5,2.1,7));
        const boot=model('shoe',b=>{
          b.box('#281e31',0,-1,1.5,5,2,7.5);
          b.box('#714330',0,.2,2,5,1.9,6.8);
        });
        shin.position.y=boot.position.y=-4;
        leg.add(shin);shin.add(boot);
      }
      leg.name=d<0?'left':'right';leg.position.set(d*3,10,0);obj.add(leg);
    }
    obj.scale.setScalar(creature?creature.scale:boss?1.64:wraith?1.48*[1,.85,.7,.55][e.splitStage||0]:ally?1.02:.93);
    obj.rotation.y=ally?PI:0;
    return obj;
  }
  return {Batch,paint,model,character,ink,stone,silver,gold,wood,blue,sky,brass,gilt,slate,trimStone};
}

// Coordinates on the ground are identical to the original simulation.
// The camera orbits the center of the road in the vertical plane.
function createValley({towers,soldiers,enemies,projectiles,fires,towerSlots,handleSlotClick,selectTower,setBuildSelection,positionInspector,state}){
  const T=THREE, PI=Math.PI, tau=2*PI, {sin,cos}=Math;
  const board=el("board"), world=el("world"), fx=el("fx"), ctx=fx.getContext('2d');
  const renderer=new T.WebGLRenderer({canvas:world,antialias:true,alpha:true});
  const terrain=document.createElement('canvas');
  board.prepend(terrain);
  const overhead=new T.OrthographicCamera(-1,1,1,-1,1,3000);
  const perspective=new T.PerspectiveCamera();
  let camera=overhead;
  const scene=new T.Scene(), landscape=new T.Scene();
  function light(s){
    s.add(new T.HemisphereLight(0xfff9ff,0xa5a1e6,1.39));
    const rim=new T.DirectionalLight(0x94ceff,.78);
    rim.position.set(1,.3,1);s.add(rim);
    const sun=new T.DirectionalLight(0xffe6b9,2.63);
    sun.position.set(-310,730,-45);sun.target.position.set(220,0,360);
    s.add(sun,sun.target);
    return sun;
  }
  const keyLight=light(scene);
  keyLight.intensity=3.15;
  const sun=light(landscape);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-615,right:615,top:630,bottom:-630,near:5,far:1800});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00028;sun.shadow.normalBias=.62;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  let seed=221;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const rand=(a,b)=>a+(b-a)*random(),pick=a=>a[Math.floor(random()*a.length)];
  const {Batch,paint,model,character,ink,stone,silver,gold,wood,blue,sky,brass,gilt,slate,trimStone}=createMiniatures();
  const fixed=new Batch(),details=new Batch(),groves=new Map();
  let land=fixed;
  const B=(...args)=>land.box(...args),C=(...args)=>land.cyl(...args),G=(...args)=>land.gem(...args);
  const river=z=>-53+44*sin(z*.012)+19*cos(z*.021);
  const lane=z=>220+Math.max(0,1-z/390)*12*sin(z/48);
  const road=z=>105+9*sin(z/130)+4*cos(z/34);
  const trees=[],lamps=[],flags=[],banks=[];
  // Keep the near forest in narrow strips for camera culling. Bend is
  // measured from each root, so the layers of a pine move together.
  function plant(build,x,z,h){
    const original=land;
    if(Math.abs(x-220)<472&&z<790){
      const key=Math.floor(x/125);
      if(!groves.has(key))groves.set(key,Object.assign(new Batch(),{wind:[]}));
      land=groves.get(key);
    }else land=details;
    const start=land.p.length;
    build(x,z,h);
    if(land.wind){
      for(let j=start;j<land.p.length;j+=3){
        const v=Math.max(0,land.p[j+1]/h);
        land.wind.push(h*v*v*(build===pine ? .058 : .082),x*.012+z*.009);
      }
    }
    land=original;
  }
  function pine(x,z,h){
    trees.push([x,z,h*.31]);
    C('#482838',x,h*.2,z,h*.05,h*.4,h*.035,6);
    const [deep,mid,tip]=pick([
      ['#0d3543','#15705b','#6eaf62'],['#123647','#116055','#4b9b77'],
      ['#113b39','#357a43','#aabb44'],['#132d42','#195061','#3a9883']]);
    const lean=rand(-.046,.046)*h;
    for(let i=0;i<5;i++){
      const r=h*(.29-i*.046),y=h*(.18+.147*i),cx=x+lean*i/4;
      land.profile(cx,z,16,[
        [y+.065*h,0,deep],[y,r,deep,r,0,0,.27,h*.05],
        [y+.026*h,r*1.01,i===4?tip:mid,r,0,0,.31,h*.043],
        [y+.122*h,r*.7,i<2?mid:tip,r*.67,lean*.25,0,.2,h*.025],
        [y+(i===4?.26:.34)*h,0,i===4?tip:deep,0,lean*.35]
      ],z+i*1.02);
    }
  }
  function oak(x,z,h){
    trees.push([x,z,h*.51]);C('#522736',x,h*.33,z,h*.09,h*.66,h*.04,6);
    const [deep,mid,tip,lit]=pick([
      ['#294923','#629021','#acc830','#e2df58'],['#174633','#42832a','#82b833','#c9df57'],
      ['#762740','#bf3c17','#ff8621','#ffc436'],['#244d2a','#69921e','#a6bd20','#ffcf48']]);
    for(let i=0;i<11;i++){
      const a=i*2.4,d=(10-i)*h*.031,r=h*rand(.155,.239);
      const xx=x+cos(a)*d,zz=z+sin(a)*d,y=h*(.42+.043*i);
      land.profile(xx,zz,8,[
        [y-r,0,deep],[y-r*.22,r,i<6?deep:mid],[y+r*.47,r*.92,i<5?mid:tip],
        [y+r*.85,r*.57,i<5?tip:lit],[y+r*.94,0,tip]
      ],a);
      for(let k=0;k<3;k++)G(i<4?tip:lit,xx+cos(k*2)*r*.55,y+r*.79,zz+sin(k*2)*r*.5,r*.29,r*.16,r*.31,0,a);
    }
  }
  function rock(x,z,r,y=0){
    const h=r*rand(.56,1.16),dx=rand(-.25,.25)*r;
    const c=pick(['#798289','#91948d','#808392','#a29e90','#707685']);
    const moss=r>11&&random()<.75;
    land.profile(x,z,7,[
      [y-h*.65,r,'#39334b'],[y+h*.37,r*.96,c,r*.8,dx],
      [y+h*.81,r*.74,c,r*.63,dx*1.4],[y+h*.9,r*.67,moss?'#67852a':'#bab7ab',r*.6,dx*1.5],
      [y+h,0,moss?'#95ae38':'#aaa597',0,dx]
    ],rand(0,4));
  }
  function flag(x,z,h,red){
    C('#643932',x,h/2,z,1.6,h,1.2,8);G(gold,x,h+2,z,2.4,5,2.4);
    flags.push({x,z,h,red});
  }
  function torch(x,z){
    C(ink,x,3,z,6,6,5,6);C(wood,x,14,z,3,22,2.2,8);
    C('#483237',x,25,z,3,7,7,8);C(gold,x,27,z,6.8,2);
    G('#ff861e',x,32,z,5,9,5);lamps.push([x,z]);
  }
  function turret(x,z,h,r,roof){
    trees.push([x,z,r*1.5]);
    land.profile(x,z,16,[
      [0,r*1.15,slate],[9,r*1.09,'#9f9896'],[13,r,stone],[h-11,r*.93,'#a69989'],
      [h-9,r*1.05,stone],[h-4,r*1.1,slate],[h,r*1.14,trimStone],[h,r*.91,stone],
      [h-3,r*.86,'#5c5563'],[h-3,0,'#716478']
    ]);
    for(let i=0;i<12;i++){
      const a=i*PI/6,dx=sin(a),dz=cos(a);
      B(stone,x+dx*r,h+3,z+dz*r,r*.36,8,r*.23,0,a);
      B(trimStone,x+dx*r,h+7,z+dz*r,r*.39,2,r*.27,0,a);
      if(i%2===0){
        B('#443649',x+dx*r*.966,h*.53,z+dz*r*.966,5,h*.29,2,0,a);
        B('#ffb238',x+dx*r*.99,h*.53,z+dz*r*.99,2,h*.19,2,0,a);
      }
    }
    if(roof){
      for(let j=0;j<6;j++){
        const t=h+6+j*8,w=r*1.32*(1-j/6);
        land.profile(x,z,16,[
          [t-3,w*.83,'#152347'],[t,w,j===0?brass:'#132655'],[t+1.6,w,j===0?gilt:'#5587d9'],
          [t+2.3,w*.96,'#235ccc'],[t+10,Math.max(0,w-r*.31),'#112f7e']
        ]);
      }
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        G(gold,x+r*1.25*sin(a),h+9,z+r*1.25*cos(a),2,3,2);
      }
      C(gold,x,h+54,z,4,12,0,8);flag(x,z,h+79,false);
    }else{
      C(wood,x,h-2,z,r*.83,1);
      for(let j=-3;j<=3;j++)B('#af7042',x+j*4.6,h-1,z,4,1.5,2*Math.sqrt((r*.78)**2-(j*4.6)**2));
      C(ink,x,h+1,z,8,6,10);C(gold,x,h+4,z,10,2,9);
      G('#ff7b16',x,h+9,z,8,10,8);lamps.push([x,z,h+11]);
    }
  }
  // Forest, stream banks, boulder ridges and road markers.
  for(let z=-95;z<860;z+=39){
    for(let x=-590;x<1050;x+=41){
      const xx=x+rand(-17,17),zz=z+rand(-16,16);
      if(Math.abs(xx-220)<165 || Math.abs(xx-river(zz))<62 || (xx<60 && Math.abs(zz-172)<56))continue;
      if(xx>380&&xx<575&&zz>265&&zz<484)continue;
      if(random()<.67)plant(random()<.235?oak:pine,xx,zz,rand(43,111));
      else rock(xx,zz,rand(9,28));
    }
  }
  for(let i=0;i<145;i++){
    const z=rand(-70,830);
    if(Math.abs(z-166)>22){
      const x=river(z)+pick([-1,1])*rand(34,49),r=rand(3,19);
      rock(x,z,r,-2);
      if(Math.abs(x-river(z))-r<30)banks.push({x,z,r});
    }
  }
  // A humpback footbridge and a ruined ward in the eastern clearing.
  const bridgeZ=166;
  for(let j=-8;j<=8;j++){
    const x=river(bridgeZ)+j*7,y=14-j*j*.16;
    B('#4b2a28',x,y-3,bridgeZ,8,6,36,0,0,-j*.044);
    B(pick(['#b06e3a','#c38646','#99502d']),x,y,bridgeZ,6.6,3,rand(34,39),0,0,-j*.044);
    for(const s of [-1,1]){
      const z=bridgeZ+s*17;
      if(j%4===0){
        C(wood,x,y,z,3.7,34,3.3,8);C('#d89957',x,y+17,z,3.6,1.8);
        C(ink,x,y+13,z,3.6,3);C(brass,x,y+5,z,3.7,2);
      }
      B('#78402c',x,y+11,z,7.5,3,3,0,0,-j*.044);
      B('#df9853',x,y+12.5,z,7.5,1,3,0,0,-j*.044);
    }
  }
  for(let j=0;j<34;j++){
    const x=rand(408,550),z=rand(285,460);
    if(Math.hypot(x-445,z-380)>50)rock(x,z,rand(9,37));
  }
  for(let j=0;j<11;j++)plant(pine,rand(386,457),rand(294,364),rand(42,90));
  const shrineX=443,shrineZ=389;
  for(let j=0;j<7;j++){
    const a=(j+1)*PI/5,x=shrineX+44*sin(a),z=shrineZ+44*cos(a),h=rand(21,55);
    C(slate,x,3,z,13,7,11,8);
    C('#838997',x,h/2+5,z,9,h,7,6);
    C('#bbc096',x,h+6,z,8,3,7,6);
    G('#82a334',x,h+8,z,8,3,8);
    B('#425169',x,h*.58,z+6,3,h*.66,2);
    G('#69e4de',x,h*.72,z+7.3,2,5,1.2);
  }
  land.profile(shrineX,shrineZ,10,[
    [0,32,slate],[5,31,'#aaa58c'],[6,23,slate],[9,21,stone],[10,19,slate],
    [16,13,'#2f586a'],[17,13,'#91ffff'],[20,15,slate],[21,0,'#31d9de']
  ]);
  land.profile(shrineX,shrineZ,5,[[24,0,'#1758b0'],[41,10,'#0adacc'],[65,0,'#c7ffff']]);
  for(let j=0;j<8;j++)rock(rand(383,460),rand(425,457),rand(5,15));
  for(const side of [-1,1]){
    for(let i=0;i<58;i++){
      const z=rand(-10,745),x=lane(z)+side*(road(z)+rand(8,52));
      if(Math.abs(x-river(z))<41)continue;
      if(random()<.4)rock(x,z,rand(3,10));
      else G(pick(['#668f23','#487a29','#7da636']),x,4,z,rand(5,13),rand(5,12),rand(5,12));
    }
    for(const z of [78,252,465]){
      const x=220+side*133;
      for(let j=0;j<4;j++){
        const zz=z+j*23;
        B(wood,x,9,zz,5,19,5,.05,.1,rand(-.14,.14));
        B('#d39857',x,18,zz,5.5,2,5.5);
        if(j<3)for(const y of [6,13])B('#a56737',x,y,zz+12,3,3,26,rand(-.08,.08));
      }
      torch(x-side*6,z-11);
    }
    const x=220+side*121;
    flag(x,65,67,true);flag(x,582,58,false);
    turret(x,697,62,27,true);turret(220+side*55,696,51,23,false);
    B(stone,220+side*183,15,703,280,38,28);
    B('#e4d3b3',220+side*183,35,703,280,5,31);
    for(let j=0;j<15;j++){
      const u=220+side*(67+j*18);
      B('#c9c3b2',u,41,699,10,10,16);B(trimStone,u,46,699,12,2,18);
      if(j%4===1){
        B('#193a83',u,24,719,14,32,2);B(gold,u,25,721,7,7,2,0,0,.785);
      }
    }
    torch(220+side*34,667);
    B(blue,220+side*32,27,692,12,50,10);
    for(let j=0;j<5;j++)rock(220+side*rand(138,164),rand(-20,42),rand(14,35));
  }
  B('#583024',220,15,700,68,34,28);
  for(let i=-4;i<=4;i++)B('#8c4a27',220+i*7,17,687,6,34,4);
  B(stone,220,37,699,74,12,32);
  for(let j=0;j<5;j++)for(const side of [-1,1]){
    B(j===0?brass:'#142c61',220,44+j*5,699+side*(17-4*j),82-j*5,5,10,side*.75);
    B('#2057c4',220,46+j*5,699+side*(17-4*j),82-j*5,3,10,side*.75);
  }
  B(gold,220,68,699,67,3,4);
  B(brass,220,40,722,24,24,4,0,0,PI/4);B(blue,220,40,725,20,20,4,0,0,PI/4);
  for(let j=-1;j<=1;j++)C(gilt,220+j*5,40,729,3.4,j?10:16,1,4,0,0,-j*.33);
  B(gold,220,34,729,15,3,2);
  land=details;
  for(let j=0;j<1550;j++){
    const z=rand(-24,772),x=rand(-130,620);
    if(Math.abs(x-lane(z))<road(z)-1||Math.abs(x-river(z))<38)continue;
    const flowers=random()<.15,c=pick(['#ffe144','#f7f3c5','#c59dff','#ff8157']);
    for(let k=0;k<3;k++){
      const xx=x+rand(-5,5),zz=z+rand(-5,5);
      if(flowers)G(c,xx,rand(2,6),zz,1.8,1.3,1.8);
      else C(pick(['#64932b','#94b82e','#c1ce46']),xx,2,zz,1.45,rand(4,10),0,3,0,k,rand(-.6,.6));
    }
  }
  for(const {x,y:z} of towerSlots){
    land.profile(x,z,16,[
      [0,20,'#49312e'],[2,20,'#795845'],[4,18,stone],[4,15,trimStone],
      [4,14,brass],[2,13,ink],[2,0,'#63402c']
    ]);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      B('#54403b',x+16.6*sin(a),4,z+16.6*cos(a),1,1,3.8,0,a);
      if(i%2===0)G(gold,x+17*sin(a),5,z+17*cos(a),2,1.5,2);
    }
  }
  const stonework=fixed.mesh(),scenery=details.mesh();
  landscape.add(stonework,scenery);
  // Paint a seamless ground texture with scattered pavers, worn cart tracks and ripples.
  function ground(){
    const map=document.createElement('canvas');map.width=3584;map.height=2048;
    const g=map.getContext('2d');g.scale(2,2);g.translate(676,152);g.fillStyle='#709636';g.fillRect(-676,-152,1792,1024);
    function dot(x,z,w,h,col){g.fillStyle=col;g.beginPath();g.ellipse(x,z,w,h,0,0,tau);g.fill()}
    for(let i=0;i<25000;i++){
      const r=rand(.5,18);
      dot(rand(-570,1010),rand(-125,812),r,r*.8,pick(['#dce94827','#a4d22b25','#2e701326','#2466292c']));
    }
    function strip(center,width,c){
      g.beginPath();g.fillStyle=c;
      for(const d of [1,-1])for(let i=-120;i<=850;i+=5){
        const z=d>0?i:730-i;
        g.lineTo(center(z)+d*width(z)+rand(-2,2),z);
      }
      g.closePath();g.fill();
    }
    // Sandy path with old, partly buried cobbles. The middle is kept pale
    // and quiet so health bars and squad colors still read in a large wave.
    for(const [offset,c] of [[13,'#647327'],[8,'#8c7836'],[3,'#926039'],[-2,'#b47a44'],[-12,'#d59957'],[-23,'#dca765']])
      strip(lane,z=>road(z)+offset+2*sin(z*.14),c);
    for(let i=0;i<2100;i++){
      const z=rand(-40,764),x=lane(z)+rand(-1,1)*road(z),r=rand(2,18);
      dot(x,z,r*1.5,r,pick(['#ffe7b116','#97472912','#ffe6af26','#ce823212']));
    }
    function paver(x,z,w,h,a,c){
      g.save();g.translate(x,z);g.rotate(a);
      const path=new Path2D();
      for(const [u,v] of [[-1,-.56],[-.68,-1],[.61,-1],[1,-.64],[1,.56],[.7,1],[-.72,1],[-1,.62]])
        path.lineTo(u*w*rand(.86,1),v*h*rand(.86,1));
      path.closePath();g.fillStyle='#6f432a';g.fill(path);
      g.translate(-.7,-1.4);
      g.strokeStyle='#ffecab';g.lineWidth=1.35;g.stroke(path);g.fillStyle=c;g.fill(path);
      g.restore();
    }
    for(let z=-40;z<780;z+=14){
      for(let x=lane(z)-road(z)+12;x<lane(z)+road(z)-10;){
        const w=rand(7,16),d=Math.abs(x-lane(z))/road(z);
        if(random()<.28+d*.6){
          g.globalAlpha=.105+.29*d*d;
          paver(x,z+rand(-1,1),w,rand(5,7.5),rand(-.15,.15),pick(['#d7a46b','#deb480','#f4ce8b','#b6885b']));
        }
        x+=2*w+2;
      }
    }
    g.globalAlpha=1;
    for(let i=0;i<2200;i++){
      const z=rand(-40,764),x=lane(z)+rand(-1,1)*road(z),r=rand(.35,2.2);
      dot(x,z,r*1.25,r,pick(['#ffe59a42','#97552d32','#fff6cb63','#ce823232']));
    }
    for(const side of [-1,1]){
      for(let z=-30;z<764;z+=13){
        const x=lane(z)+side*(road(z)+rand(-3,4));
        g.globalAlpha=rand(.6,1);
        paver(x,z,rand(4,7),rand(5,8),rand(-.34,.34),pick(['#988670','#c6aa7d','#be9467']));
        g.globalAlpha=1;
      }
      for(let i=0;i<340;i++){
        const z=rand(-50,760),x=lane(z)+side*rand(.74,1.04)*road(z),r=rand(.65,3.2);
        dot(x,z+.9,r,r*.64,'#935732');dot(x,z,r,r*.7,'#f5ce85');
      }
    }
    for(const [w,c] of [[48,'#445c30'],[43,'#284840'],[40,'#b3f8d0'],[37,'#39c4b6'],[32,'#1c9eb1'],[24,'#1175a2'],[16,'#166392']])strip(river,()=>w,c);
    function shade(x,z,r){
      const grad=g.createRadialGradient(x,z,0,x,z,r);grad.addColorStop(0,'#0f241cb8');grad.addColorStop(1,'#14271900');
      g.fillStyle=grad;g.fillRect(x-r,z-r,r*2,r*2);
    }
    for(const [x,z,r] of trees)shade(x,z,r*1.85);
    for(const {x,y} of towerSlots)shade(x,y,29);
    const tex=new T.CanvasTexture(map);tex.colorSpace=T.SRGBColorSpace;
    const base=new T.Mesh(new T.PlaneGeometry(1792,1024),new T.MeshStandardMaterial({map:tex}));
    base.rotation.x=-PI/2;base.position.set(220,-.6,360);base.receiveShadow=true;landscape.add(base);
    return base;
  }
  const soil=ground();

  function towerModel(t){
    const obj=new T.Group(),key=t.type,L=t.level,dark=key==='storm',bomb=key==='cannon';
    const h=16+2*L,base=dark?'#554774':bomb?'#9c4923':'#a8afc5';
    const id=t.branch?.id;
    const band=t.branch?.color || (dark?'#7d23ce':bomb?'#c83b16':blue);
    const highlight=t.branch?.color || (dark?'#e887ff':bomb?'#ffb437':'#fff1ce');
    obj.add(model((id||key)+L,b=>{
      b.profile(0,0,16,[
        [0,20,ink],[3,20,slate],[5,18,L===4?gilt:base],[5,16,ink],
        [h-3,13,base],[h,16,ink],[h+2,17,band],[h+3,17,gold],
        [h+4,15,gilt],[h+4,13,ink],[h+4,0,slate]
      ]);
      for(let i=0;i<8;i++){
        const a=i*PI/4,x=sin(a),z=cos(a);
        if(dark){
          // Stone claws sweep up to hold the suspended crystal.
          b.profile(x*14,z*14,5,[
            [3,5,ink],[6,5,base],[h+2,3.6,gold,3.6,-2*x,-2*z],
            [h+4,3,gilt],[h+6,3,base],[h+9+L*2,0,highlight,0,2*x,2*z]
          ],a);
          b.gem(highlight,x*15,h*.61,z*15,1.65,5,1.65);
        }else{
          b.box(bomb?wood:stone,x*14,h*.58,z*14,5,h-4,4,0,a);
          b.box(bomb?brass:slate,x*15,6,z*15,6,4,5,0,a);
          b.box(bomb?brass:'#d1c6af',x*14,h+5,z*14,6,6,5,0,a);
          b.box(bomb?gold:trimStone,x*14,h+8,z*14,6.5,1.6,5.5,0,a);
        }
        if(L>=2&&i%2){
          b.gem(gold,x*16,h*.73,z*16,3.3,6,3.3);
          b.gem(band,x*17,h*.73,z*17,2,4,2);
        }
        if(L>=3&&i%2===0){
          b.cyl(brass,x*16,h+7,z*16,2.6,8,2.2,6);
          b.cyl(gilt,x*16,h+13,z*16,3.2,6,0,5);
        }
      }
      if(!dark){
        b.box(brass,0,13,17,11,11,2);b.box(band,0,13,18,9,10,2);
        b.gem(gilt,0,14,19,2.2,4,1);
      }
      if(L===4){
        b.cyl(gold,0,4,0,20.5,2,20,16);
        for(const s of [-1,1]){
          b.box(brass,s*17,h-1,5,7,15,5,0,s*.65,-s*.28);
          b.gem(gilt,s*19,h+6,5,3.6,6,3.6);
        }
      }
    }));
    const head=model((id||key)+'head'+L,b=>{
      if(id)return armory.head(b,id);
      if(dark){
        // Alternating cool shadows and hot facets keep the jewel legible
        // even when the overhead camera compresses its vertical axis.
        const r=8.5+.8*L;
        b.profile(0,0,6,[
          [-1,0,'#e6afff'],[10,r,'#5706ca'],[11,r,'#ff9eff'],
          [14,r*.88,'#a024fc'],[28,0,'#ffcfff']
        ]);
        if(L>=2)for(let j=0;j<L;j++){
          const a=j*tau/L;
          b.profile(16*sin(a),16*cos(a),4,[[6,0,'#a04cff'],[13,3,'#8631ff'],[22,0,'#ffe9ff']]);
        }
      }else if(bomb){
        // Cast iron with brass hoops, axle caps and a recessed bore.
        b.cyl('#492327',0,6,0,11,7,10,12);
        for(const s of [-1,1]){
          b.box(wood,s*8,6,0,5,10,15);
          for(const [x,r,c] of [[10,7,ink],[11,5,gold],[12,3,brass],[13,1.7,gilt]])
            b.cyl(c,s*x,8,0,r,2,r,10,0,0,PI/2);
        }
      }else{
        b.cyl(brass,0,5,0,7,9);
        b.box('#59281b',0,10,0,7,5,31,.19);
        b.box('#ba6025',0,12,0,6,3,32,.19);
        for(const s of [-1,1])b.box(gold,s*3,14,-9,2,3,7);
      }
    });
    if(id)armory.equip(head,id);
    else if(!dark)artillery.equip(head,t);
    head.position.y=h+4;obj.add(head);
    if(bomb)head.rotation.y=-.59;
    if(dark){
      head.material=paint.clone();
      head.material.emissive.setHex(0x47088e);
    }
    obj.scale.y=.82;
    return obj;
  }
  const buttons=towerSlots.map((slot,i)=>{
    const b=document.createElement('button');b.setAttribute('aria-label','Build pad '+(i+1));b.onclick=()=>handleSlotClick(slot,b);
    el('picks').append(b);return b;
  });
  function cancel(){selectTower(null);setBuildSelection(null)}
  board.onclick=e=>{if(e.target===board)cancel()};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))cancel()});
  let W,H,S,dpr,tilt=0,targetTilt=0,tiltVelocity=0,lastFrame;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  // Project the HUD and picking areas through the same camera as the meshes.
  const point=new T.Vector3();
  const X=(x,z=360,h=0)=>W*.5*(1+point.set(x,h,z).project(camera).x);
  const Z=(x,z,h=0)=>H*.5*(1-point.set(x,h,z).project(camera).y);
  const scaleAt=(z,h=0,x=220)=>X(x+1,z,h)-X(x,z,h);
  const projection={depth:.8,lift:.6,scaleAt};
  function changeTilt(value){
    targetTilt=Math.min(1,Math.max(0,value));
  }
  function advanceCamera(time){
    // A critically damped spring preserves velocity across wheel events.
    // Use real frame time so speeding up the battle never speeds up the camera.
    const seconds=Math.max(0,Math.min(.06,(time-(lastFrame??time))/1000));
    lastFrame=time;
    if(tilt===targetTilt && !tiltVelocity)return false;
    const rate=swipe?.active ? 38 : 22;
    const decay=Math.exp(-rate*seconds);
    const offset=tilt-targetTilt;
    const step=(tiltVelocity+rate*offset)*seconds;
    tilt=targetTilt+(offset+step)*decay;
    tiltVelocity=(tiltVelocity-rate*step)*decay;
    if(reducedMotion.matches || tilt<0 || tilt>1 || (Math.abs(tilt-targetTilt)<.0005 && Math.abs(tiltVelocity)<.01)){
      tilt=targetTilt;
      tiltVelocity=0;
    }
    return true;
  }
  const onMap=target=>target===board||target.closest('#picks');
  board.addEventListener('wheel',event=>{
    const popup=event.target.closest('.inspector');
    if(event.ctrlKey||popup && popup.scrollHeight>popup.clientHeight)return;
    event.preventDefault();
    const unit=event.deltaMode===1?18:event.deltaMode===2?H:1;
    changeTilt(targetTilt+event.deltaY*unit/600);
  },{passive:false});
  let swipe=null;
  board.addEventListener('touchstart',event=>{
    swipe=event.touches.length===1 && onMap(event.target)
      ? {y:event.touches[0].clientY,tilt:targetTilt,active:false} : null;
  },{passive:true});
  board.addEventListener('touchmove',event=>{
    if(!swipe)return;
    const dy=swipe.y-event.touches[0].clientY;
    if(!swipe.active && Math.abs(dy)<8)return;
    swipe.active=true;
    event.preventDefault();
    changeTilt(swipe.tilt+dy/Math.min(240,H*.5));
  },{passive:false});
  board.addEventListener('touchend',event=>{
    if(swipe?.active)event.preventDefault();
    swipe=null;
  },{passive:false});
  board.addEventListener('touchcancel',()=>swipe=null);
  function resize(resizeBuffers){
    W=board.clientWidth;H=board.clientHeight;
    const bounds=board.getBoundingClientRect();
    const panel=document.querySelector('.left').getBoundingClientRect();
    const side=panel.width && bounds.bottom>panel.top+1 ? panel.right-bounds.left : 0;
    // Arc slightly to the right as the camera drops toward the gate.
    const yaw=tilt*6*PI/180;
    const depth=projection.depth=.8-.36*tilt;
    const lift=projection.lift=Math.sqrt(1-depth*depth);
    // Ease out of the parallel overhead projection. Fit both ends of the
    // road, shifting the lens to compensate for the larger foreground.
    // Wheel steps can leave tilt a fraction above zero. Keep the camera
    // within GPU precision while still accumulating small trackpad inputs.
    const perspectiveTilt=tilt<.01 ? 0 : tilt;
    const distance=perspectiveTilt ? 1350/perspectiveTilt : 1500;
    const q=360*lift*cos(yaw)*perspectiveTilt/1350;
    const center=360*q/(1-q*q);
    const fitHeight=H*(1-q*q)/(720*depth);
    const fitWidth=(W-side*2)*(1-q*.65)/346;
    const fillGround=H/(2*depth*(470/(1+470*q/360)+center));
    S=Math.max(fillGround,Math.min(fitHeight,fitWidth));
    camera=perspectiveTilt ? perspective : overhead;
    if(camera===perspective){
      camera.fov=2*Math.atan(H/(2*S*distance))*180/PI;
      camera.aspect=W/H;
      camera.near=distance-900;
      camera.far=distance+900;
      // Keep the middle of the build grid centered as the road turns.
      camera.setViewOffset(W,H,-120*sin(yaw)*S,center*S*depth,W,H);
    }else{
      Object.assign(camera,{left:-W/2/S,right:W/2/S,top:H/2/S,bottom:-H/2/S});
    }
    camera.position.set(220+distance*lift*sin(yaw),distance*depth,360+distance*lift*cos(yaw));
    camera.lookAt(220,0,360);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if(resizeBuffers){
      dpr=Math.min(2,devicePixelRatio);
      renderer.setPixelRatio(dpr);renderer.setSize(W,H,false);
      fx.width=terrain.width=floor.width=world.width;
      fx.height=terrain.height=floor.height=world.height;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      under.setTransform(dpr,0,0,dpr,0,0);
    }
    ambience.bake(terrain,resizeBuffers);
    // Expand touch targets up to the distance between adjacent pad centers.
    buttons.forEach(positionPad);
    positionInspector();
  }
  function positionPad(b,i){
    const {x,y,towerId}=towerSlots[i];
    const size=matchMedia('(any-pointer: coarse)').matches?56:46;
    const half=(towerId?54:size)/2;
    const height=Z(x,y+half,3)-Z(x,y-half,3);
    b.style.cssText='left:'+X(x,y,3)+'px;top:'+Z(x,y,3)+'px;width:'+size*scaleAt(y,3,x)+'px;height:'+height+'px';
    if(towerId)b.style.transform='translate(-50%,-70%)';
  }
  let dirty=true;
  new ResizeObserver(()=>dirty=true).observe(board);
  world.addEventListener('webglcontextrestored',()=>dirty=true);
  const objects=new Map(),effects=[],falling=[];
  const motion=createMotion(paint);
  function knockback(enemy,distance){
    const data=objects.get(enemy);
    if(!data)return;
    // Only voluntary travel should steer the model. Move the tracking
    // point with the impulse, and animate the displacement separately.
    data.trailZ-=distance;
    data.heading=data.obj.rotation.y;
    data.recoil=0;
    data.slide=Math.min(42,data.offset+distance);
  }
  const impactSounds={
    cannon:"blast",arrow:"hit",storm:"bolt",fallen:"fall",
    "🗡️":"sword","💥":"hit","💢":"hit","🔥":"fire","❄️":"ice","🌿":"rustle",
    "✨":"magic","🌀":"slow","💫":"magic","🎯":"hit","⚡":"bolt","➶":"hit"
  };
  function burst(x,z,kind,cue=impactSounds[kind]){
    if(cue)sfx(cue);
    if(kind==='cannon'||kind==='arrow'||kind==='storm')return;
    const last=effects.at(-1);
    if(!(kind==='💥'&&last?.age===0&&last.x===x&&last.z===z))effects.push({x,z,kind,age:0});
  }
  function heal(target,amount){
    sfx('heal');
    effects.push({kind:'heal',age:0,target,amount});
  }
  const floor=document.createElement('canvas');
  world.before(floor);const under=floor.getContext('2d');
  function circle(g,x,y,r,c,line=0,k=1){
    g.beginPath();g.ellipse(x,y,r,r*k,0,0,tau);
    if(line){g.lineWidth=line;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
  }
  function line(g,x,y,u,v,c,w){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=w;g.strokeStyle=c;g.stroke();
  }
  function glow(x,y,r,col){
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,col);grad.addColorStop(1,'transparent');
    ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function shadow(x,y,r){
    under.save();under.translate(x,y);under.scale(1,.84*projection.depth);
    const shade=under.createRadialGradient(0,0,0,0,0,r);
    shade.addColorStop(0,'#241327ca');shade.addColorStop(.6,'#2b183181');shade.addColorStop(1,'#2d193100');
    under.fillStyle=shade;under.fillRect(-r,-r,2*r,2*r);under.restore();
  }
  function label(text,x,y,c,size){
    ctx.font='bold '+Math.max(10,size*S)+'px Nunito, sans-serif';ctx.textAlign='center';ctx.lineWidth=3;
    ctx.strokeStyle='#1e1921';ctx.strokeText(text,x,y);ctx.fillStyle=c;ctx.fillText(text,x,y);
  }
  // Inlay each cross in the horizontal plane of its stone socket.
  const cross=new Batch();
  cross.box('#fff',0,0,0,14,.8,3);
  for(const side of [-1,1])cross.box('#fff',0,0,side*4.25,3,.8,5.5);
  const sign=cross.mesh();
  sign.material=new T.MeshBasicMaterial({color:'#ffe9ac'});
  sign.castShadow=false;
  const signs=towerSlots.map(slot=>{
    const mesh=sign.clone();
    mesh.position.set(slot.x,3,slot.y);
    scene.add(mesh);
    return mesh;
  });
  function groundRing(x,z,r,fill,stroke,width){
    under.beginPath();
    for(let i=0;i<96;i++){
      const angle=tau*i/96,px=x+r*cos(angle),pz=z+r*sin(angle);
      under.lineTo(X(px,pz),Z(px,pz));
    }
    under.closePath();
    if(fill){under.fillStyle=fill;under.fill()}
    under.strokeStyle=stroke;under.lineWidth=width;under.stroke();
  }
  function pads(selected,pending,now){
    sign.material.color.set(pending?'#b3ff79':'#ffe9ac');
    const chosen=towers.find(t=>t.id===selected);
    if(chosen){
      groundRing(chosen.x,chosen.y,chosen.range,'#37c7ff33','#cfedff',2);
    }
    towerSlots.forEach((s,i)=>{
      const b=buttons[i];
      signs[i].visible=!s.towerId;
      if(s.towerId){
        const tower=towers.find(t=>t.id===s.towerId);
        if(tower){
          if(!b.dataset.built){
            b.dataset.built='1';b.setAttribute('aria-label',tower.stats.name+' '+(i+1));
            positionPad(b,i);
          }
          if(selected===s.towerId)groundRing(s.x,s.y,22,null,'#fff397',3);
        }
        return;
      }
      if(b.dataset.built){
        delete b.dataset.built;
        b.setAttribute('aria-label','Build pad '+(i+1));
        positionPad(b,i);
      }
      if(pending)groundRing(s.x,s.y,21+sin(now*6),'#25634399','#b3ff79',1.6);
    });
  }
  // Crowd separation can nudge a resting unit in opposite directions on
  // consecutive frames. Infer walking from sustained travel, keeping the
  // visual pose separate from the simulation's exact combat coordinates.
  function updatePose(data,e,ally,dt){
    const {obj}=data;
    data.recoil=Math.min(.24,data.recoil+dt);
    const pushed=data.recoil<.18;
    data.offset=data.slide*Math.max(0,1-data.recoil/.12)**2;
    const kick=Math.sin(PI*(data.recoil/.24)**.65)*Math.min(1,data.slide/24);
    obj.rotation.x=-.32*kick;
    obj.position.y=3*kick;
    const blend=1-Math.exp(-dt/.115);
    const dx=(e.x-data.trailX)*blend,dz=(e.y-data.trailZ)*blend;
    data.trailX+=dx;data.trailZ+=dz;
    const speed=dt>0?Math.hypot(dx,dz)/dt:0;
    // Between waves a large formation can slowly reshuffle for several
    // seconds. Only a deliberate march should animate the legs then.
    const regrouping=ally && !enemies.length;
    const startSpeed=regrouping ? e.stats.speed*.55 : Math.min(18,e.stats.speed*.36);
    data.walking=speed>(data.walking ? (regrouping ? .75 : .55) : 1)*startSpeed;
    motion.receive(data,e,dt);

    // Retain the last heading at rest. Turn along the shorter arc, including
    // when a forward-facing unit crosses the -pi / pi boundary.
    if(!pushed){
      if(data.aim!==null && data.age<.27 && !(e.type==='healer'&&data.walking)) data.heading=data.aim;
      else if(speed>startSpeed) data.heading=Math.atan2(dx,dz);
      else if(regrouping && !data.walking) data.heading=PI;
    }
    const diff=data.heading-obj.rotation.y;
    const arc=Math.atan2(sin(diff),cos(diff));
    const turn=10*dt;
    obj.rotation.y+=Math.max(-turn,Math.min(turn,arc*(1-Math.exp(-16*dt))));

    // Ease small position corrections within two units of the slide path.
    const ox=e.x-obj.position.x,oz=e.y+data.offset-obj.position.z;
    const distance=Math.hypot(ox,oz);
    if(distance>(data.walking?0:.7)){
      const follow=Math.max(1-Math.exp(-dt*30),1-2/distance);
      obj.position.x+=ox*follow;obj.position.z+=oz*follow;
    }
    motion.animate(data,e,ally,dt,speed,pushed);
  }
  const tip=new T.Vector3();
  function weaponFX(d,ally,dt){
    const {weapon,trail}=d;
    if(!d.slash&&!d.glint&&!trail.length)return;
    // Sample the real weapon tip in world space, so the arc follows both
    // the hand and body turn and remains aligned when the camera resizes.
    if(d.slash||d.glint){
      tip.set(0,d.slash?23:18,4);
      weapon.localToWorld(tip);
      if(d.glint){
        const heal=d.action.kind==='heal',x=X(tip.x,tip.z,tip.y),y=Z(tip.x,tip.z,tip.y);
        const col=heal?'#42ff9d':ally?'#53e7ff':'#ff6540';
        glow(x,y,S*(5+10*d.glint),col);
        circle(ctx,x,y,S*2.4*d.glint,'#fffae0');
      }
    }
    for(const p of trail)p.age+=dt;
    while(trail.length&&trail[0].age>.11)trail.shift();
    if(d.slash&&dt>0)trail.push({x:tip.x,y:tip.y,z:tip.z,age:0});
    for(let i=1;i<trail.length;i++){
      const a=trail[i-1],b=trail[i],power=1-b.age/.11;
      ctx.globalAlpha=.64*power;
      line(ctx,X(a.x,a.z,a.y),Z(a.x,a.z,a.y),X(b.x,b.z,b.y),Z(b.x,b.z,b.y),ally?'#e7faff':'#ffca7b',2.8*power*S);
    }
    ctx.globalAlpha=1;
  }
  const armory=createArmory(model);
  const artillery=createArtillery({projection,model,armory,scene,ctx,under,X,Z,line,circle,shadow,towerSlots,fires});
  const talents=createTroopEffects({projection,ctx,under,X,Z,circle,line,glow,label});
  const bosses=createBossDisplay({enemies,state,under,X,Z});
  const ambience=createAmbience({landscape,renderer,getCamera:()=>camera,soil,stonework,scenery,under,keyLight,
    groves,flags,lamps,river,bridgeZ,banks,shrineX,shrineZ,ctx,X,Z,circle});
  let serial=0;
  function renderEntity(e,type,t,dt){
    const tower=type==='tower',ally=type==='ally';
    let data=objects.get(e);
    if(ally&&data&&data.level!==e.level){
      // Keep facing, stride phase, recoil and the current gesture intact.
      const upgraded=character(e,true);
      for(const part of [data.body,data.head,data.guard,data.cape,data.weapon])
        part.geometry=upgraded.getObjectByName(part.name).geometry;
      data.level=e.level;
    }
    if(!data||tower&&(data.level!==e.level||data.branch!==e.branch)){
      if(data)release(data.obj);
      const obj=tower?towerModel(e):character(e,ally);
      obj.position.set(e.x,0,e.y);
      scene.add(obj);
      data={obj,level:e.level,branch:e.branch,trailX:e.x,trailZ:e.y,heading:obj.rotation.y,
        walking:false,recoil:.24,slide:0,offset:0};
      if(!tower)motion.attach(data,e);
      objects.set(e,data);
    }
    data.frame=serial;
    const {obj}=data;
    if(!tower)updatePose(data,e,ally,dt);
    const x=X(obj.position.x,obj.position.z),y=Z(obj.position.x,obj.position.z);
    if(tower){
      const target=enemies.reduce((a,f)=>!f.removed&&Math.hypot(f.x-e.x,f.y-e.y)<=e.range&&(!a||a.y<f.y)?f:a,null);
      artillery.animate(data,e,target,dt,S);
      label(e.branch?.badge||'Lv '+e.level,x,y+15*S,e.branch?.color||'#fff1bc',9);
      shadow(x+S*6,y+S*4,27*S);
    }else{
      const size=obj.scale.x;
      shadow(x+S*3,y+S,22*size*S*.76);
      weaponFX(data,ally,dt);
      if(ally&&e.level===4){
        tip.set(0,e.type==='melee'?18:21,4);
        data.weapon.localToWorld(tip);
        glow(X(tip.x,tip.z,tip.y),Z(tip.x,tip.z,tip.y),S*9,e.type==='healer'?'#67ffbdaf':e.type==='ranged'?'#d19bffbf':'#ffde51b3');
      }
      if(e.ward>0){
        circle(ctx,x,y-12*S,19*S,'#66ffe421');
        circle(ctx,x,y-12*S,19*S,'#9bffeaad',1.2*S);
      }
      if(e.rank&&(e.rank===3||e.type==='shaman'||e.type==='ranged'||e.type==='fox')){
        tip.set(0,e.type==='melee'?14:18,5);
        data.weapon.localToWorld(tip);
        glow(X(tip.x,tip.z,tip.y),Z(tip.x,tip.z,tip.y),S*(6+e.rank+sin(t*4+e.x)),rankGear[e.rank].gem+'ac');
      }
      if(e.quake){
        const q=e.quake,r=e.stats.quakeRadius*S,cx=X(q.x,q.y),cy=Z(q.x,q.y);
        const progress=1-q.remaining/e.stats.quakeDelay;
        circle(under,cx,cy,r,'#0a58887a',0,projection.depth);
        circle(under,cx,cy,r,'#a6faff',2*S,projection.depth);
        circle(under,cx,cy,progress*r,'#60e7ff',2*S,projection.depth);
        for(let i=0;i<8;i++){
          const a=tau*i/8;
          line(under,cx+r*.85*cos(a),cy+r*.85*projection.depth*sin(a),cx+r*cos(a),cy+r*projection.depth*sin(a),'#efffff',2*S);
        }
      }
      if(e.type==='ashwing'&&e.health<=e.maxHealth*.5){
        for(const side of [-1,1])glow(x+side*24*S,y-27*S,S*(17+3*sin(t*7)),'#ff5201b8');
      }
      if(e.element?.classList.contains('healed'))glow(x,y-12*S,23*S,'#89ff8dca');
      if(e.stunTimer>0||e.slowTimer>0)circle(ctx,x,y-8*S,14*S,'#a0eaff',1.5,.55);
    }
  }

  function meters(e,ally){
    const {obj}=objects.get(e),size=obj.scale.x;
    const tall=['boss','wraith','ashwing','frostmaw'].includes(e.type);
    const clearance=tall?55:ally?(e.level>1?60:52):e.type==='shaman'?59:e.rank?53:47;
    const h=clearance*size+obj.position.y;
    const w=22*size*scaleAt(obj.position.z,h,obj.position.x),top=Z(obj.position.x,obj.position.z,h),x=X(obj.position.x,obj.position.z,h);
    const bar=(yy,ratio,c)=>{
      ctx.fillStyle='#201c29';ctx.fillRect(x-w/2-1,yy-1,w+2,5);
      ctx.fillStyle=c;ctx.fillRect(x-w/2,yy,w*Math.max(0,ratio),3);
    };
    const hp=e.health/e.maxHealth;
    bar(top,hp,healthColor(hp));
    if(e.manaMax)bar(top+4,e.mana/e.manaMax,'#51caff');
    if(e.ward>0)bar(top+(e.manaMax?8:4),e.ward/24,'#9bffe0');
    // Keep allegiance visible even when both sides have the same HP.
    ctx.fillStyle='#201c29';ctx.fillRect(x-w/2-6,top-1,6,5);
    ctx.fillStyle=ally?'#60d7ff':'#ff6387';ctx.fillRect(x-w/2-5,top,3,3);
    if(e.rank){
      ctx.save();ctx.translate(x+w/2+4,top+1.5);
      for(let j=0;j<e.rank;j++){
        ctx.rotate(PI/4);
        ctx.fillStyle='#201c29';ctx.fillRect(-2.7,-2.7,5.4,5.4);
        ctx.fillStyle=rankGear[e.rank].trim;ctx.fillRect(-1.75,-1.75,3.5,3.5);
        ctx.rotate(-PI/4);ctx.translate(5.3,0);
      }
      ctx.restore();
    }
    const bossTitle=e.type==='frostmaw'?'Frostmaw':e.type==='ashwing'?(hp<=.5?'Ashwing • Fury':'Ashwing'):'';
    const status=e.stunTimer>0?'ϟ':e.slowTimer>0?'Slow':bossTitle||e.bossPower||((e.level>1)?'Lv '+e.level:'');
    if(status)label(status,x,top-4,'#fff2a9',10);
  }

  function missiles(){
    for(const p of projectiles){
      if(p.towerType)continue;
      const dx=p.x-p.fromX,dz=p.y-p.fromY;
      const a=Math.hypot(dx,dz),b=Math.hypot((p.toX??p.x)-p.x,(p.toY??p.y)-p.y);
      const ratio=a/Math.max(1,a+b);
      const color=p.tag==='starfall'?'#db83ff':p.tag==='chill'?'#cdf9ff':p.tag==='fork'?'#698bff':
        p.originType==='enemy'?'#ff532c':p.targetType==='soldier'?'#88ff82':'#67eaff';
      const h=16+(1-ratio)*6+9*sin(PI*ratio),x=X(p.x,p.y,h),y=Z(p.x,p.y,h);
      const u=dx/Math.max(1,a),v=dz/Math.max(1,a);
      if(p.tag==='fireball'){
        const tail=Math.min(25,a)*S;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v*projection.depth,u));
        glow(0,0,20*S,'#ff5600ef');
        for(const side of [-1,1]){
          ctx.beginPath();ctx.moveTo(0,side*5.7*S);
          ctx.quadraticCurveTo(-tail*.4,side*7*S,-tail,side*2*S);
          ctx.lineTo(-tail*.65,0);ctx.lineTo(0,0);
          ctx.fillStyle='#ff4e07';ctx.fill();
        }
        ctx.beginPath();ctx.moveTo(0,-4*S);ctx.lineTo(-tail*1.22,0);ctx.lineTo(0,4*S);
        ctx.fillStyle='#ffb315';ctx.fill();
        circle(ctx,0,0,6*S,'#ff9e0d');circle(ctx,0,0,4.3*S,'#fff9bc');
        ctx.restore();
      }else if(p.healAmount){
        const echo=p.tag==='echo';
        line(ctx,X(p.fromX,p.fromY,19),Z(p.fromX,p.fromY,19),x,y,echo?'#50eaffbb':'#45fdbb9c',3*S);
        glow(x,y,12*S,echo?'#48f7ff':'#21ff95');
        line(ctx,x-4*S,y,x+4*S,y,'#d8ffb9',2.5*S);
        line(ctx,x,y-4*S,x,y+4*S,'#d8ffb9',2.5*S);
      }else{
        line(ctx,x,y,x-u*13*S,y-v*13*S*projection.depth,color,3*S);
        glow(x,y,14*S,color);
        circle(ctx,x,y,3*S,'#fff8dc');
      }
    }
  }
  function release(obj){
    scene.remove(obj);
    if(obj.children.length===2&&obj.children[1].material!==paint)obj.children[1].material.dispose();
  }
  function frame(time,dt,selected,pending){
    if(advanceCamera(time)||dirty){
      resize(dirty);
      dirty=false;
    }
    const t=time*.001;
    serial++;ctx.clearRect(0,0,W,H);under.clearRect(0,0,W,H);
    artillery.ground(dt,S,enemies.length>0);
    ambience.frame(t,S);
    bosses.frame(t,S);
    pads(selected,pending,t);
    for(const e of towers)renderEntity(e,'tower',t,dt);
    for(const e of soldiers)renderEntity(e,'ally',t,dt);
    for(const e of enemies)renderEntity(e,'foe',t,dt);
    for(const [key,v] of objects)if(v.frame!==serial){
      if(motion.beginFall(v,key))falling.push(v);
      else release(v.obj);
      objects.delete(key);
    }
    for(let i=falling.length-1;i>=0;i--){
      if(motion.fall(falling[i],dt))continue;
      release(falling[i].obj);falling.splice(i,1);
    }
    artillery.frame(dt,S);
    // Preserve the castle and bridge depth from the landscape pass.
    renderer.autoClear=false;
    renderer.shadowMap.enabled=false;
    renderer.render(scene,camera);
    renderer.autoClear=true;
    missiles();
    talents.frame(dt,S);
    // Keep health, mana and status legible above bright impacts and smoke.
    for(const e of soldiers)meters(e,true);
    for(const e of enemies)meters(e,false);
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i],coin=f.kind==='gold';
      f.age+=dt;
      if(f.kind==='quake'){
        const q=f.age/.5;
        if(q>=1){effects.splice(i,1);continue}
        const x=X(f.x,f.z),y=Z(f.x,f.z),r=f.radius*S;
        ctx.globalAlpha=1-q;
        circle(ctx,x,y,r*Math.sqrt(q),'#a7ffff',S*4,projection.depth);
        for(let k=0;k<18;k++){
          const a=tau*k/18,d=r*(.52+.47*(k%2))*(.34+.66*Math.sqrt(q));
          const px=x+d*cos(a),py=y+projection.depth*d*sin(a),h=S*(14+k%4*6)*sin(PI*q);
          for(const side of [-1,1]){
            ctx.beginPath();ctx.moveTo(px,py);
            ctx.lineTo(px+side*h*.21,py-h*.21);
            ctx.lineTo(px+cos(a)*h*.38,py-h);
            ctx.fillStyle=side<0?'#f0ffff':'#30c9ff';ctx.fill();
          }
        }
        ctx.globalAlpha=1;continue;
      }
      if(f.kind==='mend'){
        const q=f.age/.52;
        if(q>=1||f.target.removed){effects.splice(i,1);continue}
        const x=X(f.target.x,f.target.y,16),y=Z(f.target.x,f.target.y,16);
        ctx.globalAlpha=1-q;
        ctx.strokeStyle='#baff45';ctx.lineWidth=2.5*S;ctx.beginPath();
        ctx.moveTo(X(f.x,f.z,28),Z(f.x,f.z,28));
        ctx.quadraticCurveTo((X(f.x,f.z,28)+x)*.5,y-46*S,x,y);ctx.stroke();
        circle(ctx,x,y,16*S*q,'#c6ff4e',2*S,projection.depth);
        label('+'+f.targetGain,x,y-(29+q*17)*S,'#deff81',12);
        ctx.globalAlpha=1;continue;
      }
      if(f.kind==='heal'){
        const progress=f.age/1.1;
        if(progress>=1||f.target.removed){effects.splice(i,1);continue}
        ctx.globalAlpha=Math.min(1,3*(1-progress));
        const x=X(f.target.x,f.target.y);
        circle(ctx,x,Z(f.target.x,f.target.y),S*(11+7*progress),'#78ffb6',2*S,.65);
        label('+'+f.amount,x,Z(f.target.x,f.target.y,53+progress*36),'#81ffac',14);
        ctx.globalAlpha=1;
        continue;
      }
      const spark=!coin&&f.kind!=='fallen';
      const q=f.age/(coin ? .94 : spark ? .21 : .42);
      if(q>=1){effects.splice(i,1);continue}
      const x=X(f.x,f.z,12+q*13),y=Z(f.x,f.z,12+q*13),c='#ff4f33';
      ctx.globalAlpha=1-q;
      if(coin)circle(ctx,x,y-30*q,4*S,'#ffe25f');
      else if(spark){
        // A short burst leaves the target's flinch and recovery visible.
        glow(x,y,9*S,'#ffeab0');
        for(let j=0;j<5;j++){
          const a=j*tau/5+f.x,dx=cos(a)*S,dz=sin(a)*S;
          line(ctx,x+dx*12*q,y+dz*9*q,x+dx*(6+12*q),y+dz*(5+9*q),'#fff5ce',1.5*S);
        }
      }else{
        const r=18*S*q;
        glow(x,y,r+7,c);circle(ctx,x,y,r,c,1.6*S,.74);
        for(let j=0;j<8;j++)circle(ctx,x+cos(j*2.4)*r*1.4,y+sin(j*2.4)*r,(3-q*2)*S,'#fff5c5');
      }
      ctx.globalAlpha=1;
    }
  }
  return {frame,burst,heal,knockback,skill:talents.skill,attack:motion.attack,hit:motion.hit,
    quake:(q,radius)=>effects.push({kind:'quake',x:q.x,z:q.y,radius,age:0}),
    mend:(source,target)=>effects.push({kind:'mend',x:source.x,z:source.y,target,targetGain:source.stats.mendAmount,age:0}),
    fire:artillery.fire,impact:artillery.impact};
}

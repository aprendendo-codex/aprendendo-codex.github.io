"use strict";
// A decorative patrol runs only while the title is visible.
function startPatrol(){
  const canvas=document.getElementById('patrol'),overlay=canvas.parentElement;
  if(!window.THREE || !canvas.getContext('webgl2',{alpha:true,antialias:true}))return;
  const T=THREE,renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,800);
  camera.position.set(0,112,300);
  camera.lookAt(0,15,0);
  const sun=new T.DirectionalLight(0xffd394,3.4);
  sun.position.set(-4,6,2);
  const rim=new T.DirectionalLight(0xffe197,3);
  rim.position.set(2,3,-4);
  scene.add(sun,rim,new T.HemisphereLight(0xe2f0ff,0xb5a4dd,1.7));
  const {Batch,character,paint}=createMiniatures(),motion=createMotion(paint);
  const landscape=createCitadel(Batch);
  renderer.autoClear=false;
  const path=new Batch();
  for(let row=-2;row<=2;row++){
    for(let i=-50;i<=50;i++){
      const shade=['#62566a','#514b60','#81706c','#766775'][Math.abs(7*i+row)%4];
      const x=i*23+(row%2)*11;
      path.box('#332e42',x,-6,row*13,23,10,13);
      path.box(shade,x,-2,row*13,22,4,12);
    }
  }
  scene.add(path.mesh());
  function figure(type,i,ally){
    const actor={type,level:3,x:i*37,y:0,stats:{speed:40}};
    const obj=character(actor,ally),data={obj,walking:true};
    motion.attach(data,actor);
    const shade=new T.Mesh(new T.CircleGeometry(14,32),new T.MeshBasicMaterial({
      color:0x160e2b,transparent:true,opacity:.49
    }));
    shade.rotation.x=-Math.PI/2;
    scene.add(obj,shade);
    return {obj,actor,data,shade};
  }
  const patrol=['melee','ranged','healer'].map((type,i)=>figure(type,i,true));
  const foes=['melee','fox'].map(type=>{
    const foe=figure(type,0,false);
    foe.obj.visible=foe.shade.visible=false;
    return foe;
  });
  const bolt=new T.Mesh(new T.OctahedronGeometry(4),new T.MeshBasicMaterial({color:0x79ffff}));
  const sparks=Array.from({length:10},(_,i)=>{
    const spark=new T.Mesh(new T.OctahedronGeometry(1.8),new T.MeshBasicMaterial({color:i%2?0xffda51:0xfff5da}));
    spark.visible=false;
    scene.add(spark);
    return spark;
  });
  bolt.visible=false;
  scene.add(bolt);
  let w,h,half,travel,last=0,id,encounter=null,round=0;
  const radius=15,speed=28;
  function legLength(){return 2*half+Math.PI*radius}
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,1920/w));
    renderer.setSize(w,h,false);
    const mobile=w<=h;
    const height=mobile?Math.min(.13*h,.25*w):Math.min(.21*h,.12*w);
    const span=32*w/height,offset=mobile?0:span*.45;
    const oldLength=half ? legLength() : 0;
    half=Math.max(70,Math.min(290,span*(mobile?1:.55)-43));
    travel=oldLength ? travel*legLength()/oldLength : -Math.min(76,half-34);
    Object.assign(camera,{left:-span-offset,right:span-offset,top:64*h/height-32,bottom:-32});
    camera.updateProjectionMatrix();
    draw(0);
  }
  function place(unit,x,z,angle){
    unit.actor.x=x;
    unit.actor.y=z;
    unit.obj.position.set(x,0,z);
    unit.obj.rotation.y=angle;
    unit.shade.position.set(x+2,.2,z);
  }
  // Keep the skirmish in the middle of a straight stretch, clear of the menu.
  function skirmish(dt){
    const {foe,side,time}=encounter;
    const {actor,obj,data,shade}=foe;
    const t=encounter.time+=dt;
    const crossed=at=>time<at && t>=at;
    const [knight,mage,healer]=patrol;
    const approach=Math.min(1,Math.max(0,(t-.25)/.55));
    const x=side*(91-24*approach+12*Math.max(0,t-1.08));
    const z=side*9;
    place(foe,x,z,-side*Math.PI/2);
    obj.position.y=8*Math.sin(Math.PI*Math.min(1,t/.38));
    obj.visible=shade.visible=true;
    if(crossed(.28))motion.attack(mage.actor,actor,'cast');
    if(crossed(.42))motion.attack(healer.actor,knight.actor,'heal');
    if(crossed(.76))motion.hit(actor,mage.actor);
    if(crossed(.9))motion.attack(knight.actor,actor,'strike');
    if(crossed(1.08)){
      motion.hit(actor,knight.actor);
      actor.health=0;
      actor.removed=true;
      motion.beginFall(data,actor);
    }
    if(t<1.08){
      data.walking=approach>0 && approach<1;
      motion.receive(data,actor,dt);
      motion.animate(data,actor,false,dt,44,false);
    }else{
      obj.visible=shade.visible=motion.fall(data,dt);
    }
    const flight=(t-.48)/.28;
    bolt.visible=flight>=0 && flight<1;
    bolt.position.set(x*flight,24-7*flight+12*Math.sin(Math.PI*flight),z);
    const burst=(t-1.08)/.38;
    sparks.forEach((spark,i)=>{
      const a=i*2.4,r=9+22*burst;
      spark.visible=burst>=0 && burst<1;
      spark.position.set(x+r*Math.cos(a),16+r*Math.sin(a),z+6);
      spark.scale.setScalar(1-burst);
    });
    if(t>=1.5)encounter=null;
  }
  // Straight stretches joined by semicircles keep the boots moving at a
  // constant speed through the turns.
  function draw(dt){
    const leg=legLength();
    if(!encounter){
      travel+=speed*dt;
      if(travel>=round*leg){
        travel=round*leg;
        const foe=foes[round%foes.length];
        foe.actor.health=foe.actor.maxHealth=1;
        foe.actor.removed=false;
        foe.obj.traverse(part=>{if(part.isMesh)part.material=paint});
        motion.attach(foe.data,foe.actor);
        encounter={foe,side:round%2?-1:1,time:0};
        round++;
      }
    }
    patrol.forEach((unit,i)=>{
      const distance=(travel+half+44*(1-i)+2*leg)%(2*leg);
      const d=distance%leg,side=distance<leg?1:-1;
      const angle=Math.max(0,d-2*half)/radius;
      const x=side*(Math.min(d,2*half)-half+radius*Math.sin(angle));
      const z=side*radius*Math.cos(angle);
      place(unit,x,z,side*Math.PI/2+angle);
      unit.data.walking=!encounter;
      if(encounter)unit.obj.rotation.y+=.19*Math.min(1,encounter.time*5,(1.5-encounter.time)*5);
    });
    if(encounter)skirmish(dt);
    for(const {actor,data} of patrol){
      motion.receive(data,actor,dt);
      motion.animate(data,actor,true,dt,data.walking?speed:0,false);
    }
    renderer.clear();
    landscape(renderer,w,h,dt);
    renderer.clearDepth();
    renderer.render(scene,camera);
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function tick(now){
    if(!reduced.matches && now-last>=30){
      draw(Math.min(.08,(now-last)/1000));
      last=now;
    }
    id=requestAnimationFrame(tick);
  }
  const size=new ResizeObserver(resize);
  size.observe(canvas);
  const visibility=new MutationObserver(()=>{
    if(!overlay.classList.contains('hidden'))return;
    visibility.disconnect();
    size.disconnect();
    cancelAnimationFrame(id);
    renderer.dispose();
    renderer.forceContextLoss();
  });
  visibility.observe(overlay,{attributes:true,attributeFilter:['class']});
  resize();
  id=requestAnimationFrame(tick);
}
startPatrol();

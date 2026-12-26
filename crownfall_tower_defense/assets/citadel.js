"use strict";
// The title landscape and the close-up patrol share one WebGL context.
function createCitadel(Batch){
  const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.1,240);
  let seed=71,time=0;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  const land=new Batch(),lights=new Batch(),flags=[];
  scene.fog=new T.FogExp2(0xffbfa4,.009);
  const sun=new T.DirectionalLight(0xffcf88,3.6);
  sun.position.set(-8,5,2);
  scene.add(sun,new T.HemisphereLight(0xffedff,0x9887cc,1.45));
  const sky=new T.Mesh(new T.SphereGeometry(180,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
    void main(){
      vec3 d=normalize(ray);
      float r=distance(d,normalize(vec3(-.29,.155,-1.)));
      vec3 c=mix(vec3(1.,.49,.19),vec3(.55,.22,.39),smoothstep(.035,.26,d.y));
      c=mix(c,vec3(.032,.085,.26),smoothstep(.2,.47,d.y));
      c+=vec3(1.,.54,.15)*exp(-r*7.)+vec3(1.,.85,.56)*(1.-smoothstep(.058,.061,r));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }));
  scene.add(sky);
  for(let i=0;i<29;i++){
    const x=rand()*190-95,y=14+rand()*36;
    for(let k=0;k<5;k++)land.gem('#f8a48d',x+k*3,y+rand(),-65,4+rand()*9,.2+rand()*.9,3);
  }
  // Ridges recede into the evening haze.
  for(let j=0;j<3;j++)for(let i=-14;i<=14;i++){
    const x=i*8+rand()*5,z=-76+j*26+rand()*6,h=12+rand()*21-j*5;
    land.cyl(['#776097','#483f74','#24345a'][j],x,h/2-4,z,10+rand()*9,h,1,6,0,rand());
  }
  function pine(x,y,z,h){
    land.cyl('#352032',x,y+h*.22,z,h*.046,h*.44,h*.03,5);
    for(let i=0;i<3;i++)land.cyl(['#0e2733','#124049','#20615a'][i],x,y+h*(.36+i*.19),z,h*(.24-i*.044),h*.52,0,7);
  }
  function crag(x,z,h,r){
    land.cyl('#34334f',x,h/2-1,z,r*1.35,h+2,r,7,0,x);
    land.cyl('#537347',x,h,z,r,.36,r*.91,7,0,x);
  }
  for(let i=0;i<180;i++){
    const x=rand()*110-55,z=-17+rand()*10,h=rand()*4+1;
    crag(x,z,h,3);
    pine(x,h,z,2+rand()*5);
  }
  crag(0,0,6,7);
  for(let i=0;i<64;i++){
    const a=i*2.4,r=6+rand()*2,h=1+rand()*4.7,x=Math.sin(a)*r,z=Math.cos(a)*r;
    crag(x,z,h,1+rand()*1.4);
    if(Math.abs(x)>2){
      const height=1+rand()*3;
      if(z<4 || Math.abs(x+.65*(z-5))>2.2)pine(x,h,z,height);
    }
  }
  for(const side of [-1,1])for(let i=0;i<95;i++){
    const z=rand()*26,x=side*(10+rand()*12-z*.19),h=rand()*4+z*.16;
    crag(x,z,h,2);
    pine(x,h,z,2+rand()*5);
  }
  const stone='#eac6a1',trim='#ffdfa9',roof='#193473',gold='#ffae38';
  function tower(x,z,y,r,spire=true){
    const ring=(color,height,width,depth,top=width)=>land.cyl(color,x,height,z,width,depth,top,12);
    ring(stone,(y+5)/2,r,y-5);
    ring('#ad7762',y-.67,r,.36,r*1.16);
    ring(trim,y-.3,r*1.16,.43);
    ring(gold,y,r*1.2,.15);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,s=Math.sin(a),c=Math.cos(a);
      if(!spire)land.box(trim,x+s*r,y+.24,z+c*r,.31,.48,.3,0,a);
      if(i%2)continue;
      for(let b=y-1.5;b>6.8;b-=2.1){
        land.box('#553647',x+s*r,b,z+c*r,.34,.98,.08,0,a);
        lights.box('#ffdc69',x+s*(r+.05),b,z+c*(r+.05),.16,.77,.04,0,a);
      }
    }
    if(!spire)return;
    for(let k=0;k<3;k++)ring(k===0?roof:'#284991',y+r*(.48+k*.9),r*(1.35-k*.43),r, r*(.81-k*.4));
    const tip=y+r*2.8;
    ring(gold,tip,.054,2);
    land.gem(gold,x,tip+1,z,.13);
    const flag=new T.Mesh(new T.PlaneGeometry(1.65,.61,12,2),new T.MeshBasicMaterial({color:0xe52c42,side:T.DoubleSide}));
    const cloth=flag.geometry.attributes.position;
    for(let i=0;i<cloth.count;i++)cloth.setY(i,cloth.getY(i)*(.65-.42*cloth.getX(i)));
    flag.position.set(x+.82,tip+.56,z);
    scene.add(flag);flags.push(flag);
  }
  land.box(stone,0,9,0,6,6,4);
  tower(0,-1,16,1.68);
  tower(-2.5,-1,13,1.18);
  tower(2.6,-.6,13.8,1.05);
  tower(.65,1.6,12,.92);
  for(const s of [-1,1]){
    land.box(stone,s*4,7.4,1,1,3,6);
    tower(s*4,0,10.7,1.07);
    tower(s*4,3.7,9.3,1.14,false);
    tower(s*1.64,4.6,10,.83);
  }
  land.box(stone,0,7.38,4,8,3,1);
  for(let i=-6;i<=6;i++)land.box(trim,i*.6,9,4,.34,.53,1);
  for(const x of [-3,3]){
    land.box('#203d89',x,7.83,4.55,.74,1.83,.1);
    land.gem(gold,x,7.94,4.62,.23,.39,.06);
  }
  land.cyl(trim,0,7.56,4.65,1.06,.52,1.06,16,Math.PI/2);
  lights.cyl('#ffb84d',0,7.56,4.93,.72,.05,.72,16,Math.PI/2);
  land.box('#46263a',0,6.78,4.7,1.85,1.6,.39);
  lights.box('#ffaf42',0,6.77,4.95,1.42,1.62,.08);
  // Stone causeway slopes down from the gate.
  for(let i=0;i<34;i++){
    const x=-i*.31,z=5+i*.48,y=6.1-i*.085;
    land.box('#867384',x,y-.3,z,2.3,.6,.68,.15,-.57);
    if(i%5===1){
      land.cyl('#594964',x,y/2-.4,z,1,y,.84,8);
      for(const s of [-1,1]){
        land.box('#50425a',x+s*.88,y+.22,z+s*.57,.29,.65,.29);
        lights.gem('#ffda68',x+s*.88,y+.65,z+s*.57,.15,.28,.15);
      }
    }
  }
  land.box('#285582',0,3.35,5,140,.5,68);
  for(let i=0;i<500;i++){
    const x=rand()*36-18,z=rand()*29;
    lights.box(rand()<.5?'#48799b':'#365e88',x,3.61,z,.2+rand()*2,.01,.065);
  }
  const ripples=new T.InstancedMesh(new T.BoxGeometry(1,.02,.07),new T.MeshBasicMaterial({color:0xffd180}),90);
  const ripple=new T.Object3D(),positions=Array.from({length:ripples.count},()=>[(rand()-.5)*3,3.64,8+rand()*14]);
  scene.add(ripples);
  const lit=lights.mesh();
  lit.material=new T.MeshBasicMaterial({vertexColors:true});
  scene.add(land.mesh(),lit);
  return function render(renderer,w,h,dt){
    time+=dt;
    const portrait=w<=h;
    camera.aspect=w/h;
    camera.position.set(2.3*Math.sin(time*.16),10+.32*Math.sin(time*.25),portrait?51:32);
    camera.lookAt(0,10,0);
    camera.setViewOffset(w,h,portrait?0:-w*.216,portrait?h*.17:0,w,h);
    sky.position.copy(camera.position);
    flags.forEach(flag=>{
      const p=flag.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)+.825;
        p.setZ(i,u*.15*Math.sin(5*u-time*5+flag.position.x));
      }
      p.needsUpdate=true;
    });
    positions.forEach((pos,i)=>{
      ripple.position.set(...pos);
      ripple.scale.x=.48+.45*Math.sin(i*23+time*2);
      ripple.updateMatrix();
      ripples.setMatrixAt(i,ripple.matrix);
    });
    ripples.instanceMatrix.needsUpdate=true;
    renderer.render(scene,camera);
  };
}


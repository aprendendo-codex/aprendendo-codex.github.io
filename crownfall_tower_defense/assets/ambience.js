"use strict";
// Scenery has its own wind field and clock. No combat state or random draws
// from the simulation enter this pass.
function createAmbience({landscape,renderer,getCamera,soil,stonework,scenery,under,keyLight,
  groves,flags,lamps,river,bridgeZ,banks,shrineX,shrineZ,ctx,X,Z,circle}){
  const T=THREE,{sin,cos,PI}=Math;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const weather=createWeather({ctx,under,X,Z,river,bridgeZ,lamps,shrineX,shrineZ});
  const wind={value:0},time={value:0};
  const foliage=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.88});
  foliage.onBeforeCompile=shader=>{
    shader.uniforms.valleyTime=time;
    shader.uniforms.gust=wind;
    shader.vertexShader='uniform float valleyTime, gust; attribute vec2 flex;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float phase = valleyTime * 1.64 - flex.y;
        float sway = .31 + .51*sin(phase) + .19*sin(phase*1.73 + position.y*.018);
        float flutter = sin(phase*3.3 + position.x*.16 + position.z*.07);
        float bend = flex.x * gust;
        transformed.x += bend * (sway + .063*flutter);
        transformed.z += bend * (.16*cos(phase*1.26) + .04*flutter);
        transformed.y -= bend * (.08*sway*sway + .035*flutter);`);
    // Sample the cached self-shading at each branch's resting position.
    // Otherwise a swaying crown slides through its own stationary shadow.
    shader.vertexShader=shader.vertexShader.replace('#include <shadowmap_vertex>',`
      #ifdef USE_SHADOWMAP
        worldPosition=modelMatrix*vec4(position,1.);
      #endif
      #include <shadowmap_vertex>`);
  };
  for(const batch of groves.values()){
    const tree=batch.mesh();
    tree.material=foliage;
    tree.name='Windblown grove';
    tree.geometry.setAttribute('flex',new T.Float32BufferAttribute(batch.wind,2));
    tree.geometry.computeBoundingSphere();
    tree.geometry.boundingSphere.radius+=12;
    landscape.add(tree);
  }
  groves.clear();

  // A sewn gold border, crown and lozenge travel with the folds.
  function banner(red){
    const canvas=document.createElement('canvas');
    canvas.width=256;canvas.height=128;
    const g=canvas.getContext('2d');
    g.fillStyle=red?'#cf1a31':'#1656d8';g.fillRect(0,0,256,128);
    g.fillStyle='#ffcc53';g.fillRect(0,0,256,8);g.fillRect(0,121,256,7);
    g.fillRect(12,0,5,128);
    g.translate(91,65);
    g.beginPath();
    for(const [x,y] of [[-35,-20],[-15,-7],[0,-33],[15,-7],[35,-20],[25,10],[-25,10]])g.lineTo(x,y);
    g.fill();g.fillRect(-24,15,48,6);
    g.rotate(PI/4);g.fillStyle='#fff2ad';g.fillRect(-7,-7,14,14);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    return new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:1,emissive:red?0x430610:0x051a47});
  }
  const dyes=[banner(false),banner(true)];
  const daylight=keyLight.color.clone(),twilight=new T.Color(0xffa763),moonlight=new T.Color(0x90c4ff);
  const streamLight={value:new T.Color()};
  function illuminate({dusk,dawn,night,rain}){
    const amber=dusk+.74*dawn,shade=night+.23*rain*(1-night);
    // Give troops and towers a high-contrast key light even in storms.
    keyLight.color.copy(daylight).lerp(twilight,amber).lerp(moonlight,shade);
    keyLight.intensity=3.15-.64*shade;
    foliage.color.setRGB(1-.91*shade,(1-.46*amber)*(1-.83*shade),(1-.58*amber)*(1-.55*shade));
    for(const dye of dyes)dye.color.copy(foliage.color);
    streamLight.value.setRGB(1-.76*shade,(1-.23*amber)*(1-.67*shade),(1-.4*amber)*(1-.27*shade));
  }
  const columns=22,rows=4;
  for(const f of flags){
    const mesh=new T.Mesh(new T.PlaneGeometry(1,1,columns,rows),dyes[+f.red]);
    mesh.position.set(f.x,f.h-11,f.z);
    mesh.castShadow=true;mesh.name='Pennant';
    mesh.frustumCulled=false;
    mesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
    f.mesh=mesh;landscape.add(mesh);
  }
  function flutter(t,gust){
    for(const f of flags){
      const geo=f.mesh.geometry,pos=geo.attributes.position;
      const phase=t*5.5-f.z*.031-f.x*.013;
      for(let i=0;i<=columns;i++){
        const u=i/columns;
        const fold=phase-u*7.4;
        const wave=sin(fold)+.19*sin(fold*2.1+t*1.7);
        const tail=Math.max(0,(u-.55)/.45);
        const x=.55+u*(30+2*gust)-u*1.25*gust*cos(fold);
        const y=.45-u*u*(3-2*gust)+u*gust*(2.6*cos(fold*.87)+1.2*sin(phase*1.4));
        const z=gust*wave*4.2*u;
        for(let j=0;j<=rows;j++){
          const edge=(.5-j/rows)*(20-14*tail);
          pos.setXYZ(j*(columns+1)+i,x,y+edge,z-edge*(.24+.08*u*gust*sin(fold)));
        }
      }
      pos.needsUpdate=true;geo.computeVertexNormals();
    }
  }
  flutter(0,.72);

  // The ribbon follows the same centerline as the riverbed. Flow coordinates
  // run downstream, so even the highlights turn with the channel.
  const waterGeo=new T.PlaneGeometry(2,1,2,240);
  const wp=waterGeo.attributes.position;
  for(let i=0;i<wp.count;i++){
    const z=(.5-wp.getY(i))*960-120;
    wp.setXYZ(i,river(z)+38*wp.getX(i),.1,z);
  }
  const water=new T.Mesh(waterGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:time,bridge:{value:bridgeZ},streamLight},
    vertexShader:`
      varying vec2 current;
      void main(){
        current=vec2((uv.x-.5)*76.,position.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 current;
      uniform float clock,bridge;
      uniform vec3 streamLight;
      void main(){
        float x=current.x,z=current.y,b=abs(x)/38.;
        float stream=z-clock*33.;
        float bend=x+1.6*sin(stream*.083+x*.085)+1.1*sin(stream*.14-x*.07);
        float ripples=sin(stream*.47+sin(bend*.12)*2.4)+sin(stream*.73-bend*.19)
                     +.75*sin(stream*1.33+cos(bend*.27)*1.6);
        float crest=smoothstep(1.74,2.54,ripples);
        float currentLine=sin(bend*.78+.6*sin(stream*.052));
        float foam=smoothstep(.63,.94,b)*smoothstep(.25,1.,currentLine+.17*ripples);
        float reef=smoothstep(.26,1.,b+.038*ripples);
        vec3 color=mix(vec3(.005,.125,.29),vec3(.026,.59,.51),reef);
        color*=.93+.078*ripples+.08*currentLine;
        color*=streamLight;
        color+=(vec3(.27,.49,.5)*crest+vec3(.3,.38,.35)*foam)*sqrt(streamLight);
        color*=.57+.43*smoothstep(16.,33.,abs(z-bridge-3.));
        gl_FragColor=vec4(color,.84*(1.-smoothstep(.9,1.,b)));
        #include <colorspace_fragment>
      }`
  }));
  water.name='River current';landscape.add(water);

  // A few standing eddies shed foam downstream of the larger bank stones.
  const flecks=new T.InstancedMesh(new T.SphereGeometry(1,6,3),
    new T.MeshBasicMaterial({color:0xd3ffff,transparent:true,opacity:.66,depthWrite:false}),banks.length*3+66);
  flecks.name='Whitewater';flecks.renderOrder=1;flecks.frustumCulled=false;
  flecks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  landscape.add(flecks);
  const temp=new T.Object3D();
  function whitewater(t){
    let n=0;
    function fleck(z,offset,length,tilt){
      temp.position.set(river(z)+offset,.36,z);
      temp.scale.set(length,.14,.5);
      temp.rotation.y=tilt;
      temp.updateMatrix();flecks.setMatrixAt(n++,temp.matrix);
    }
    for(const {x,z,r} of banks){
      const side=x>river(z)?1:-1;
      for(let k=0;k<3;k++){
        const f=(t*1.13+Math.abs(z)+k/3)%1;
        const offset=x-river(z)-side*r*(1.06+.18*sin(PI*f));
        fleck(z+r*.32+17*f,offset,2.9*sin(PI*f),side*(.95-f));
      }
    }
    for(let i=0;i<66;i++){
      const z=(i*137+t*(27+i%11))%940-110;
      fleck(z,sin(i*87)*25,1.2+1.1*sin(t*3+i),.17*sin(z*.21));
    }
    flecks.count=n;flecks.instanceMatrix.needsUpdate=true;
  }

  // Cache masonry, grass, the road and the sun's shadow map. During play
  // only depth is needed from the bridge, rocks and castle to hide water
  // and branches behind them. No second copy of the static color pass.
  const depthOnly=new T.MeshBasicMaterial({colorWrite:false});
  stonework.renderOrder=-1;
  const paint=stonework.material;
  function bake(terrain,refreshShadows=true){
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=refreshShadows;
    scenery.visible=soil.visible=true;
    stonework.material=paint;
    water.visible=flecks.visible=false;
    for(const mat of [foliage,...dyes])mat.colorWrite=mat.depthWrite=false;
    renderer.render(landscape,getCamera());
    const background=terrain.getContext('2d');
    background.clearRect(0,0,terrain.width,terrain.height);
    background.drawImage(renderer.domElement,0,0);
    for(const mat of [foliage,...dyes])mat.colorWrite=mat.depthWrite=true;
    water.visible=flecks.visible=true;
    scenery.visible=soil.visible=false;
    stonework.material=depthOnly;
  }
  function light(x,y,r,hue){
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,hue+'bf');grad.addColorStop(1,hue+'00');
    ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function fires(t,gust,S){
    for(const [x,z,h=34] of lamps){
      const a=t*8+x*.33+z*.28;
      const r=(h>50?4.9:3.45)+.48*sin(a)+.38*sin(a*1.73);
      const lean=gust*(3+1.7*sin(a*.66));
      ctx.save();ctx.translate(X(x,z,h),Z(x,z,h));ctx.scale(S,S);
      light(0,0,r*5.8,'#ffa30e');
      ctx.beginPath();ctx.moveTo(-r,1);
      ctx.bezierCurveTo(-r,-4,lean,-5,lean*1.4,-r*3.45);
      ctx.bezierCurveTo(lean+1,-6,r+2,-3,r,1);
      ctx.bezierCurveTo(r,7,-r,7,-r,1);
      ctx.fillStyle='#ffb22e';ctx.fill();
      circle(ctx,.35,-.5,r*.77,'#fff9aa',0,1.58);
      for(let j=0;j<3;j++){
        const u=(t*(.68+j*.09)+z+.333*j+x*.21)%1;
        ctx.globalAlpha=sin(PI*u);
        circle(ctx,lean*u*3+sin(a*.58+j*3)*2,-5-21*u,1.15-u*.64,'#ffe777');
      }
      ctx.restore();
    }
    const x=X(shrineX,shrineZ,43),y=Z(shrineX,shrineZ,43);
    light(x,y,S*(17+4*sin(t*1.55)),'#66fff2');
    for(let i=0;i<7;i++){
      const f=(i/7+t*.19)%1;
      ctx.globalAlpha=sin(f*PI)*.83;
      circle(ctx,x+S*15*sin(i*4.5+2*f),y+S*(15-33*f),S*1.1,'#baffff');
    }
    ctx.globalAlpha=1;
  }
  function leaves(t,gust,S){
    const palette=['#ffc441','#ed7422','#bbcd32','#edf57a'];
    for(let i=0;i<26;i++){
      const f=(i*.618+t*(.111+.014*(i%5)))%1;
      const x=(i%2?348:-154)+(i*47%165)+f*124+gust*6*sin(t*2+i);
      const z=(i*219%748)+24*f+7*sin(i+f*10);
      const margin=Math.min(1,Math.max(86-x,x-352)/24);
      if(margin<=0)continue;
      const h=(1-f)*74+4*sin(f*18);
      const a=i+t*(2.1+i%4*.49);
      ctx.save();ctx.translate(X(x,z,h),Z(x,z,h));ctx.scale(S,S);
      ctx.rotate(.5*sin(a)+.48);
      ctx.globalAlpha=.86*sin(PI*f)*margin;
      ctx.fillStyle=palette[i%palette.length];
      ctx.beginPath();ctx.ellipse(0,0,3.2,1.4*Math.abs(cos(a))+.27,0,0,2*PI);ctx.fill();
      ctx.restore();
    }
  }
  let last=null,elapsed=0;
  function frame(now,S){
    // Wall time keeps wind independent of the combat speed toggle. Cap
    // the first step after returning to a background tab.
    if(last!==null&&!reduced.matches)elapsed+=Math.max(0,Math.min(.1,now-last));
    last=now;
    const t=elapsed;
    const sky=weather.sample(reduced.matches?0:t);
    illuminate(sky);
    const gust=.72+.24*sin(t*.77)+.18*sin(t*1.23+1.5)+.19*sky.rain+.24*sky.storm;
    time.value=t;wind.value=gust;
    flutter(t,gust);whitewater(t);
    renderer.shadowMap.enabled=true;
    renderer.render(landscape,getCamera());
    weather.paint(sky,t,S);
    if(!reduced.matches)leaves(t,gust,S);
    fires(t,gust,S);
  }
  return {bake,frame};
}

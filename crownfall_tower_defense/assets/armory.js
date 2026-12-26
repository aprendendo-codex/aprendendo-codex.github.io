"use strict";

// One cached mesh per rigid part. The gun slides on its carriage, and
// the two rapid-fire bows have independent slides and reload clocks.
function createArmory(model) {
  const {PI,sin,cos}=Math, steel='#303653',ink='#17132a',gilt='#fff2a3',gold='#ee9931';
  const ice='#8cfbff',aqua='#11d4cf',red='#b91e21',silver='#bcd7ef';

  function head(b,id){
    if(id==='chain'){
      // A tuning fork with a suspended diamond between the conductors.
      b.profile(0,0,6,[[2,0,ice],[12,10,'#057e9b'],[15,10,aqua],[29,0,ice]]);
      for(const s of [-1,1]){
        b.profile(14*s,0,6,[[0,5,steel,5,-6*s],[6,5,gold],[18,4,steel],
          [22,5,gilt],[25,4,aqua],[36,0,ice,0,-5*s]]);
        for(let j=0;j<3;j++)b.cyl(j===1?ice:gold,s*14,9+j*4,0,6,2,6,10);
      }
    }else if(id==='tempest'){
      b.gem('#7532c4',0,13,0,14);
      b.gem('#edb8ff',0,22,0,7,6,7);
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        b.box(gold,10*sin(a),6,10*cos(a),5,13,3,-.56,a);
        b.gem('#fff2ff',13*sin(a),13,13*cos(a),2,5,2);
      }
    }else if(id==='sniper'){
      b.cyl(steel,0,6,0,10,9);
      b.box('#17347b',0,11,0,9,7,49,.12);
      for(const s of [-1,1]){
        b.box(silver,s*4,14,0,2,3,48,.12);
        b.box(steel,s*7,11,9,7,8,17,0,s*.14);
        b.gem(ice,s*7,16,10,3,3,7);
      }
      b.cyl(gold,0,20,10,4,14,5,10,-PI/2);
      b.cyl(ice,0,20,2,4,2,4,10,-PI/2);
    }else if(id==='rapid'){
      b.cyl(red,0,5,0,12,10);
      b.box(steel,0,8,0,32,6,14);
      b.box(gold,0,11,0,34,2,9);
      for(const s of [-1,1]){
        b.cyl(steel,s*15,12,9,5,10,5,10);
        b.cyl(gold,s*15,17,9,5.5,2,5,10);
        for(let j=-1;j<=1;j++)b.gem('#ff4825',s*15+j*2.6,20-j,9,1.8,5,2);
      }
    }else{
      const heavy=id==='heavy';
      b.cyl(steel,0,5,0,15,8,12,12);
      for(const s of [-1,1]){
        b.box(heavy?steel:red,s*13,8,2,7,14,27,.1);
        for(const [x,r,c] of [[16,10,ink],[18,8,gold],[19,6,steel],[20,3,heavy?silver:'#ff511c']])
          b.cyl(c,s*x,9,1,r,2,r,10,0,0,PI/2);
        if(heavy){
          b.box(silver,s*14,16,4,6,4,25,.14);
          b.box(red,s*14,18,4,4,1.5,21,.14);
        }else{
          b.profile(16*s,12,8,[[4,4,ink],[11,5,gold],[14,7,red],[18,8,steel],[20,8,gilt],[20,0,'#ff5200']]);
        }
      }
    }
  }

  function equip(parent,id){
    if(id==='chain'||id==='tempest'){
      const ring=model(id+'-orbit',b=>{
        const chain=id==='chain',n=chain?3:24,r=chain?23:21;
        for(let j=0;j<n;j++){
          const a=j*2*PI/n,x=r*sin(a),z=r*cos(a);
          if(!chain)b.box(j%3?gold:gilt,x,0,z,6,2.4,2,0,a);
          if(chain||j%6===0)b.gem(chain?ice:'#e479ff',x,0,z,3,chain?8:4,3);
        }
      });
      ring.position.y=13;
      parent.add(ring);
    }else if(id==='sniper'){
      for(const s of [-1,1]){
        const wing=model('sniper-wing'+s,b=>{
          b.box(steel,s*13,0,2,27,6,7,0,-s*.22);
          b.box(ice,s*13,3,2,27,1.4,3,0,-s*.22);
          b.box(silver,s*24,0,0,7,5,21,0,s*.34);
          b.cyl(ice,s*28,0,10,4,13,0,5,1.4);
          b.gem(gold,s*21,3,4,4);
        });
        wing.position.set(0,12,-14);parent.add(wing);
      }
      parent.add(ammo(id));
    }else if(id==='rapid'){
      for(const s of [-1,1]){
        const bow=model('rapid-slide',b=>{
          b.box(red,0,0,0,8,6,32);
          b.box(gold,0,3,0,6,2,30);
          for(const d of [-1,1]){
            b.box(steel,d*6,2,-9,14,4,6,0,-d*.39);
            b.box(gold,d*6,4,-9,14,2,5,0,-d*.39);
            b.gem('#ff6023',d*11,4,-6,3);
            b.box(gilt,d*6,2,1,1,1,20,0,-d*.67);
          }
        });
        bow.position.set(s*11,15,0);parent.add(bow);
        const bolt=ammo(id);bolt.position.y=6;bow.add(bolt);
      }
    }else{
      const barrel=model(id+'-bore',b=>{
        const hoop=(c,z,r,h,rt=r)=>b.cyl(c,0,0,-z,r,h,rt,16,-PI/2);
        b.gem(steel,0,0,10,12);
        if(id==='heavy'){
          hoop(steel,9,13,42,10);
          hoop(gold,-8,14,5);hoop(silver,5,13,4);
          hoop(silver,21,11,4);hoop(ink,28,12,7,15);
          hoop(gold,32,15,3);hoop(silver,34,15,2,14);hoop(ink,35,11,1);
          for(const s of [-1,1])b.box(red,s*6,10,-13,3,3,24);
        }else{
          hoop(red,3,12,26,15);hoop(gold,-6,13,4);
          for(let j=0;j<8;j++){
            const a=j*PI/4;
            b.box(steel,sin(a)*13,cos(a)*13,-6,5,4,20,0,0,-a);
          }
          hoop('#ff6212',10,15,3);hoop(ink,16,16,6);hoop(gold,20,16,3);
          hoop('#f43204',22,13,2);hoop('#ffcb34',23,9,1);
        }
      });
      barrel.name='barrel';parent.add(barrel);
      if(id==='fire')for(const s of [-1,1]){
        const flame=model('brazier-flame',b=>{
          b.profile(0,0,6,[[0,4,'#ff3300'],[6,7,'#ff7613'],[11,4,'#ffda31',4,2],[19,0,'#ffffb2',0,-2]]);
        });
        flame.position.set(s*16,19,12);parent.add(flame);
      }
    }
  }

  function ammo(id){
    return model(id+'-ammo',b=>{
      if(id==='sniper'||id==='rapid'){
        const long=id==='sniper',n=long?36:20,c=long?ice:'#ffbe27';
        b.box(long?'#12629b':red,0,0,0,3,3,n);
        b.box(c,0,1.5,0,2,1,n);
        b.cyl(c,0,0,-n/2,4,long?16:9,0,4,-PI/2);
        for(const s of [-1,1])b.box(c,s*2,0,n*.38,2,3,9,0,s*.35);
      }else{
        const fire=id==='fire';
        b.gem(fire?'#ff5212':ink,0,0,0,fire?8:10);
        b.cyl(fire?gilt:silver,0,0,0,fire?8:10,3,fire?8:10,12,-PI/2);
        for(let i=0;i<6;i++)b.gem(fire?'#ffea50':gold,7*sin(i*PI/3),7*cos(i*PI/3),4,2.5);
      }
    });
  }
  return {head,equip,ammo};
}

"use strict";
// Shared metals and gem colors make the same rank readable across species.
const rankGear = [
  null,
  {tier:1, plate:'#91aaca', trim:'#e6f6ff', edge:'#536782', gem:'#53eeff', fur:'#d69559', robe:'#286994'},
  {tier:2, plate:'#f3950d', trim:'#fff070', edge:'#9a4616', gem:'#ff5320', fur:'#fff7df', robe:'#ad281d'},
  {tier:3, plate:'#31254f', trim:'#c443ff', edge:'#160b31', gem:'#ff7adc', fur:'#292033', robe:'#3c1373'}
];
// Mesh recipes for the valley creatures. Coordinates use the same shoulder,
// wrist, neck and hip pivots as the original articulated miniatures.
const creatures = (() => {
  const dark='#231931',ivory='#fff0c6',gold='#f6ad31',steel='#949fb1',bark='#683325';
  const sides=[-1,1],ice='#60e4ff',ember='#ff5112',jade='#0d946a';
  function coat(b,cloth,collar,trim,width=8){
    b.profile(0,0,10,[[2,width,dark],[3,width,trim],[4,width,cloth],[9,width*.74,cloth],
      [10,width*.82,dark],[11,width*.84,trim],[13,width,cloth],[16,width,collar],[17,4,collar]]);
    b.gem(trim,0,11,width*.8,2,2,1);
    for(const s of sides)b.gem(collar,s*7,14,0,width*.55,4,5);
  }
  function eyes(b,c,x=3.4,z=8){
    for(const s of sides){
      b.gem(dark,s*x,22,z,3.5,2.8,2,0,0,s*.28);
      b.box(c,s*x,22,z+1.7,3.4,1.8,1,0,0,s*.28);
    }
  }
  function blade(b,x,y,z,s,g){
    b.box(bark,x,y-4,z,2,10,2);
    b.box(g?.trim||gold,x,y,z,8,2,2);
    b.profile(x,z,4,[[y+1,2,dark],[y+3,3,g?.plate||steel],[y+10,2,g?.gem||ivory,1,s*2],[y+16+(g?.tier||0),0,ivory,0,s*6]]);
    if(g)b.gem(g.gem,x,y,z+1,2,3,1.6);
  }
  return {
    fox:{
      scale:.88,
      chest(b,g){
        coat(b,g?.edge||'#632435',g?.plate||'#fa7019',g?.trim||'#ffd039',6.5);
        b.gem(g?.robe||'#ce113a',0,16,0,9,4,8);
        for(const s of sides)b.gem(g?.gem||'#e61936',s*5,15,-9,2,2,9,-.19,-s*.35);
      },
      head(b,g){
        b.gem(g?.fur||'#ee5115',0,22,0,9,8,8);
        for(const s of sides){
          b.profile(s*6,0,4,[[24,5,dark],[29,4,g?.fur||ember,3,s*2],[37,0,g?.trim||dark,0,s*4]]);
          b.gem(g?.gem||'#ffbc72',s*8,29,2,2.2,4,1,0,0,-s*.27);
          b.gem(ivory,s*5,19,6,5.6,3,3,0,0,s*.26);
        }
        b.gem(ivory,0,19,9,4,3.6,5);
        b.gem(dark,0,20,13,2,1.6,2);
        eyes(b,g?.gem||'#ffdc35');
        if(g){
          b.box(g.plate,0,26,7,11,2.5,2);
          b.gem(g.trim,0,26,9,2.5,3.6,1.5);
        }
      },
      back(b,g){
        b.profile(0,0,8,[[6,2,bark,2,0,-5],[9,4,g?.fur||ember,4,2,-10],[14,5.5,g?.fur||'#ff7c18',6,5,-15],
          [19,5,g?.trim||ivory,5,7,-17],[27,0,ivory,0,6,-19]]);
      },
      guard(b,g){blade(b,10,10,4,1,g)},
      weapon(b,g){blade(b,0,4,4,-1,g)}
    },
    ironback:{
      scale:1.13,
      chest(b,g){
        coat(b,g?.edge||'#455c48',g?.plate||'#435061',g?.trim||'#da8934',10);
        b.gem('#202837',0,13,-5,14,12,11);
        b.gem(g?.trim||'#a2632d',0,14,-6,13.5,11.8,10.6);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          const length=8+(g?.tier||0)*3.5*Math.min(1,1+Math.cos(a));
          b.gem(g?.plate||'#394d59',9*Math.sin(a),14+8*Math.cos(a),-10,5,5,5);
          b.cyl(g?.trim||ivory,(7+length/2)*Math.sin(a),14+(6+length/2)*Math.cos(a),-9,g?3:2.8,length,0,5,0,0,-a);
        }
      },
      head(b,g){
        b.gem('#74aa59',0,20,3,9,7,9);
        b.gem('#c6d677',0,18,9,7,3.5,5);
        b.box(dark,0,18,13,8,1,1);
        eyes(b,'#ffaf26',4.6,9);
        b.profile(0,1,8,[[23,10,dark],[24,11,g?.trim||gold],[25.5,11,g?.plate||'#45566b'],[30,7,g?.plate||steel],[31,3,g?.edge||'#394355'],[36,0,g?.gem||ivory]]);
        if(g)for(const s of sides)b.cyl(g.trim,s*8,29,1,2.5,5+g.tier*2,0,5,0,0,-s*.59);
      },
      guard(b,g){
        for(const [z,r,c] of [[6,10,dark],[7,9,g?.trim||gold],[8,7,g?.plate||'#425868'],[9,4,g?.edge||steel]])
          b.cyl(c,11,11,z,r,2,r,6,Math.PI/2,.2);
        b.cyl(g?.gem||ivory,11,11,12,3,7,0,6,Math.PI/2);
      },
      weapon(b,g){
        b.cyl(bark,0,3,4,1.6,21);
        b.gem(g?.plate||'#46576a',0,13,4,7);
        b.cyl(g?.trim||gold,0,13,4,7,2,7,8);
        for(const s of sides)b.cyl(g?.trim||steel,s*6,13,4,3,7,0,5,0,0,-s*1.57);
        b.cyl(g?.gem||ivory,0,19,4,3.5,8,0,5);
      }
    },
    shaman:{
      scale:1,
      chest(b,g){
        coat(b,g?.robe||'#163934',g?.plate||jade,g?.trim||'#e29520');
        for(const s of sides)for(let i=0;i<3;i++)
          b.gem(i%2?'#9cca24':'#42b836',s*(6+i*2),16-i,0,2.6,6,3,0,0,-s*.7);
      },
      head(b,g){
        b.gem(g?.robe||'#185634',0,23,0,9,9,9);
        b.profile(0,5,6,[[13,1,bark],[19,7,g?.edge||'#ad5926',6],[26,9,g?.plate||'#f7b954',6],[30,4,g?.trim||bark]]);
        for(const s of sides){
          b.profile(s*6,0,5,[[24,2.8,bark],[31,2.6,g?.plate||'#b87437',2,s*5],[39+(g?.tier||0)*2,0,g?.trim||ivory,0,s*4]]);
          b.cyl(g?.trim||ivory,s*13,33,0,2,9,0,5,0,0,-s*.92);
          if(g)for(let j=0;j<g.tier;j++){
            b.cyl(g.trim,s*(13+j*2),36+j*2,0,1.7,6+j,0,5,0,0,-s*.65);
            b.gem(g.gem,s*(14.5+j*2),38+j*2,0,1.7);
          }
          b.gem('#68d42b',s*6,30,1,2,6,3,0,0,-s*.72);
        }
        eyes(b,'#94ff37',3.3,9);
        b.gem(g?.gem||'#04ffd5',0,27,10,2,4,2);
      },
      guard(b,g){b.gem(g?.trim||'#4de651',9,10,6,4.4);b.gem(g?.gem||'#e5ff67',9,11,8,3)},
      weapon(b,g){
        b.cyl(bark,0,1,4,1.6,28);
        for(const s of sides)b.cyl(g?.plate||gold,s*4,15,4,2.7,12,0,5,0,0,-s*.44);
        b.gem(g?.gem||'#1edd73',0,18,4,5,6.5+(g?.tier||0),5);
        b.gem(g?.trim||'#dcff3a',0,19,7,3,4,3);
      }
    },
    frostmaw:{
      scale:1.7,
      chest(b){
        coat(b,'#193b73','#b9ecfa',steel,10);
        for(const s of sides)for(let j=0;j<3;j++){
          b.cyl(j===1?ivory:ice,s*(8+j*2),20-j,-3,3.3,16,0,5,-.45,0,-s*(.23+j*.36));
        }
        for(let j=-2;j<=2;j++)b.gem('#cbeeff',j*3,13,7,2.8,6-Math.abs(j),3);
      },
      head(b){
        b.gem('#b0dffc',0,22,0,10,9,9);
        b.gem('#266191',0,20,6,8,7,6);
        b.gem(dark,0,17,11,6,3,2);
        for(const s of sides){
          b.profile(s*7,0,7,[[21,4,'#17264d'],[26,4,'#2460ac',4,s*5],[31,3,ice,3,s*8],[39,0,'#efffff',0,s*6]]);
          b.cyl(ivory,s*4,18,12,1.9,7,0,5,0,0,-s*.18);
          b.gem('#e1fdff',s*5,26,7,6,2.2,3,0,0,s*.34);
        }
        eyes(b,'#39ffff',3.8,10);
        b.cyl(ice,0,31,0,4,11,0,5);
      },
      guard(b){for(let i=0;i<3;i++)b.gem(ice,9+i*2,10,6,2.4,5,3,-.3)},
      weapon(b){
        b.cyl('#20395a',0,0,4,2,25);
        b.box('#15527e',0,13,4,17,11,9);
        for(const s of sides){
          b.box(ice,s*7,13,4,4,13,11);
          b.box('#d6fcff',s*9,13,4,2,10,9);
        }
        b.box(ice,0,13,9,6,6,2,0,0,.785);
        b.cyl('#affbff',0,20,4,3,7,0,5);
      }
    },
    ashwing:{
      scale:1.45,
      chest(b){
        coat(b,'#7e1332','#ed3022',gold);
        for(let i=-2;i<=2;i++)b.gem(i%2?ember:gold,i*3,9,-7,3,4,13-Math.abs(i)*2,-.35,i*.22);
      },
      head(b){
        b.gem('#e52a16',0,22,0,9.5);
        for(let i=-2;i<=2;i++)b.cyl(i%2?ember:gold,i*4,30-Math.abs(i),-4,3.7,15,0,6,-.58,0,-i*.32);
        for(const s of sides)b.gem('#ff891e',s*7,22,1,4,3,10,-.24,-s*.6);
        eyes(b,'#fffa79');
        b.profile(0,9,5,[[14,0,'#9f270a',0,0,4],[19,4,gold,6],[23,2,'#fff488']]);
        b.gem('#ffee48',0,27,8,2.5,4,2);
      },
      guard(b){b.gem(ember,9,10,6,5);b.gem('#ffef65',9,11,8,3)},
      weapon(b){
        b.cyl('#691733',0,1,4,1.4,24);
        b.gem(ember,0,15,4,6);
        b.gem('#fff976',0,16,7,4);
        for(const s of sides)b.cyl(gold,s*5,16,4,2.5,15,0,6,0,0,-s*.28);
      },
      wing(b,s){
        for(let i=0;i<7;i++){
          const x=s*(10+2*i),y=13+i*1.65,z=-6-i*1.28;
          b.gem('#82132b',x,y,z,4,4,15,0,-s*.63);
          b.gem(i%2?ember:'#ff8923',x,y+1,z,3,4,14,0,-s*.63);
          b.gem('#ffdf44',x+s*6,y+1,z-8,1.8,2.2,6,0,-s*.63);
        }
        b.gem('#d92717',s*16,19,-5,14,5,5,0,.4*s,.52*s);
      }
    }
  };
})();

"use strict";
// Add equipment to the existing animated joints. Recipes share their pivots
// across all levels, so promotions can swap geometry in the middle of a swing.
function troopRegalia(type,level){
  const sword=type==='melee',priest=type==='healer',master=level===4;
  const sides=[-1,1],gold='#ffb72b',ivory='#fff6db',blue='#164cae';
  const cloth=(sword?['#13579e','#1245b8','#fff1c2']:
    priest?['#028568','#176b55','#ffffde']:['#283795','#207dc1','#341788'])[level-2];
  const metal=level===2?'#aecfe9':gold;
  const gem=sword?(master?'#ff8d1b':'#1fd7ff'):priest?'#31ffa3':master?'#eb9bff':'#61faff';
  const lining=priest?'#005940':sword?'#15336e':'#161c61';
  function feathers(b,s,x,y,z){
    for(let j=0;j<3;j++){
      b.gem(j===1?'#d6e8ff':ivory,s*(x+j*1.7),y+j*3,z-j,2,6+j*.8,2.4,-.21,0,-s*(.98-j*.14));
    }
    b.gem(gold,s*(x-2),y,z,3,3,3);
    b.gem(gem,s*(x-2),y+1,z+1,2.2);
  }
  return {
    cloth,metal,gem,lining,
    chest(b){
      for(const s of sides){
        b.gem(metal,s*9,16,0,5,3.8,6);
        b.gem(sword?cloth:lining,s*9.8,17,0,3.6,3,4.6);
        b.gem(gem,s*10.4,18,1,2.2);
        if(master&&priest)feathers(b,s,13,17,-4);
        if(!priest&&!sword&&level>=3){
          for(let i=0;i<3;i++)b.cyl(i===0?gem:master?gold:'#cefaff',s*(9+i*2),20-i,0,2.5,12-i,0,5,-.45,0,-s*(.2+i*.36));
        }
      }
      b.box(metal,0,14,7.4,6,6,1.5,0,0,.785);
      b.gem(gem,0,14,8.4,2.3,2.8,1.5);
    },
    head(b){
      if(sword){
        for(const s of sides){
          b.gem(metal,s*8,24,2,3,6,5,0,0,-s*.38);
          if(level===3)b.cyl(gold,s*7,30,-1,2.7,10,0,5,-.25,0,-s*.42);
          if(master)feathers(b,s,10,27,-2);
        }
        b.gem(gold,0,32,-3,3.5,4,8,.27);
        b.gem(master?ivory:level===3?'#cf2132':'#13baff',0,35,-6,3.8,5,11,.2);
        b.gem(master?gold:blue,0,31,-15,3,7,4,.52);
        b.gem(gem,0,26,9.7,2.1,3.4,1.6);
      }else if(priest){
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5;
          b.gem(j%2?metal:'#10ce76',7*Math.sin(a),30,7*Math.cos(a)-2,1.9,level-1,2.6,0,a);
        }
        if(level>=3){
          b.profile(0,-3,10,[[29,6,lining],[32,6,metal],[33,5,ivory],[39,1.5,ivory,1.5,0,-2],[40,0,gold]]);
          b.gem(gem,0,35,1,2.2,3.4,1.7);
        }
        if(master){
          // Open halo ring, with the lower surface visible from the gate.
          b.profile(0,-4,20,[[41,9,ivory],[41,11,gold],[43,11,'#ffdf48'],[43,9,ivory],[41,9,gold]]);
          for(const s of sides)b.gem(gold,s*10,42,-4,2,3,2);
        }
      }else{
        const brim=level===2?10:12;
        b.profile(0,-2,12,[[26,7,lining],[27,brim,lining],[28,brim,metal],[29,8.7,cloth],
          [31,8,metal],[32,7.7,cloth],[37,4.3,cloth,4,1,-2],[40,2.5,lining,2.5,3,-4],[41,0,metal,0,7,-6]]);
        b.gem(gem,0,31,6,2.2,3,2);
        if(level>=3)for(const s of sides){
          b.cyl(master?gold:'#cdfaff',s*8,32,-3,2.7,10,0,5,-.5,0,-s*.42);
          if(master)b.gem(gem,s*11,38,-6,1.85,3,2);
        }
        if(master)b.gem(gem,7,41,-8,3.3,4.2,3);
      }
    },
    cape(b){
      for(const s of sides)b.box(metal,s*6,9,-10.8,1.5,11,1,.4,0,s*.16);
      b.box(lining,0,10,-12,7,7,1,.39,0,.785);
      if(sword||priest){
        b.box(metal,0,9,-13.1,2,10,1,.38);
        b.box(metal,0,10,-13,8,2,1,.38);
      }else b.box(metal,0,9,-13,5,5,1,.38,0,.785);
      b.gem(gem,0,10,-14,1.8,2,1);
    },
    shield(b){
      b.box(ivory,10,11,9.3,2,12,1,0,.32);
      b.box(ivory,10,12,9.3,11,2,1,0,.32);
      b.gem(gem,10,12,10,2.4);
      if(master)for(const s of sides)b.gem(gold,10+s*6,16,8,2,4,2,0,0,-s*.68);
    },
    weapon(b){
      if(sword){
        b.cyl(lining,0,-2,4,1.5,13);
        b.profile(0,4,4,[[4,3,lining],[6,4,metal],[10,3.4,ivory],[20,2.5,master?gold:'#98dcff'],[26,0,ivory]]);
        b.gem(gem,0,6,7,2.4,3.5,1.6);
        for(const s of sides)b.gem(metal,s*4,5,4,5,1.8,2,0,0,s*.44);
      }else{
        b.cyl(lining,0,1,4,1.5,27);
        b.cyl(metal,0,9,4,1.9,7,3.8);
        b.gem(gem,0,17,4,4.8,6.7,4.8);
        b.gem(ivory,0,19,7,2.2,4,2);
        for(const s of sides){
          b.cyl(metal,s*4,15,4,2.6,10,0,5,0,0,-s*.6);
          if(level>=3)b.gem(metal,s*6,19,4,1.6,5,2,0,0,s*.32);
          if(master)b.gem(gem,s*5,24,4,1.7,2.5,1.7);
        }
        if(master)b.gem(gold,0,26,4,2,3.5,2);
      }
    }
  };
}

// Effect geometry follows actual cast targets, impact positions and radii.
// The simulation never waits for an animation to complete.
function createTroopEffects({projection,ctx,under,X,Z,circle,line,glow,label}){
  const active=[],tau=Math.PI*2;
  const duration={promote:1.32,block:.37,cleave:.33,stand:1,ward:.36,renewal:.43,starfall:.54};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function skill(kind,target,text,radius){
    if(kind==='promote'){
      tone(587,.25,659,.036);tone(880,.43,988,.036,.12);
    }else sfx(kind);
    active.push({kind,target,text,radius,x:target.x,z:target.y,age:0});
  }
  function frame(dt,S){
    for(let i=active.length-1;i>=0;i--){
      const f=active[i],q=(f.age+=dt)/duration[f.kind];
      const zone=f.kind==='cleave'||f.kind==='starfall';
      if(q>=1||(!zone&&f.target.removed)){active.splice(i,1);continue}
      const x=X(zone?f.x:f.target.x,zone?f.z:f.target.y),y=Z(zone?f.x:f.target.x,zone?f.z:f.target.y);
      const fade=Math.min(1,(1-q)*3);
      ctx.save();under.save();
      ctx.globalAlpha=under.globalAlpha=fade;
      if(zone){
        const star=f.kind==='starfall',r=f.radius*S;
        const hue=star?'#e4aeff':'#ffe57e';
        const progress=1-(1-q)**3;
        circle(under,x,y,r,hue+'44',0,projection.depth);
        if(star){
          glow(x,y,r*.8,'#b06affc4');
          circle(under,x,y,r*progress,hue,S*2,projection.depth);
          if(!reduced.matches)for(let j=0;j<8;j++){
            const a=tau*j/8;
            line(ctx,x+Math.cos(a)*r*progress*.65,y+Math.sin(a)*r*progress*.52,
              x+Math.cos(a)*r*progress,y+Math.sin(a)*r*progress*projection.depth,'#fef6ff',1.8*S);
          }
        }else{
          ctx.translate(x,y-10*S);ctx.scale(1,projection.depth);
          ctx.lineWidth=S*(1+4*(1-q));ctx.strokeStyle=hue;
          ctx.beginPath();ctx.arc(0,0,r*.89,Math.PI*.6,Math.PI*.6+tau*progress);ctx.stroke();
        }
      }else if(f.kind==='block'||f.kind==='ward'){
        const col=f.kind==='block'?'#ffdf63':'#66ffde';
        circle(ctx,x,y-12*S,(16+8*q)*S,col,2.4*S*fade);
        if(f.kind==='block')label('Block',x,y-(44+9*q)*S,col,11);
      }else if(f.kind==='renewal'){
        for(let j=0;j<4;j++)circle(ctx,x+S*12*Math.cos(j*2+q*3),y-S*(8+23*q),1.7*S,'#84efff');
      }else{
        const r=(13+10*Math.sin(Math.PI*q))*S;
        circle(under,x,y,r,'#ffdd69',S*2,projection.depth);
        if(!reduced.matches)for(let j=0;j<10;j++){
          const a=j*tau/10+q*2;
          const u=x+r*Math.cos(a),v=y+r*.62*Math.sin(a)-q*S*34;
          line(ctx,u,v,u,v-5*S,'#fff5a5',2*S);
        }
        label(f.text||'Last Stand',x,y-(54+10*q)*S,'#ffe993',13);
      }
      ctx.restore();under.restore();
    }
  }
  return {skill,frame};
}

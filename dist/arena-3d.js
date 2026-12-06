"use strict";

// World positions use X/Z along the ground and Y for height. The camera looks
// down toward negative Z, so screen right and screen down match the joystick.
const Arena3D = (() => {
  const PITCH_SIN = .78;
  const PITCH_COS = Math.sqrt(1 - PITCH_SIN ** 2);
  const TAU = Math.PI * 2;
  const colorCache = new Map();
  function rgb(hex) {
    if (!colorCache.has(hex)) {
      colorCache.set(hex,[1,3,5].map((start)=>parseInt(hex.slice(start,start+2),16)/255));
    }
    return colorCache.get(hex);
  }
  function shader(gl,type,source) {
    const code=gl.createShader(type);
    gl.shaderSource(code,source);
    gl.compileShader(code);
    if (!gl.getShaderParameter(code,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(code));
    return code;
  }
  function lightPalette() {
    if (currentArena.id==="frost") return {ambient:[.56,.68,.83],sun:[.46,.44,.39]};
    if (currentArena.id==="gorge") return {ambient:[.65,.48,.52],sun:[.61,.51,.39]};
    return {ambient:[.52,.61,.68],sun:[.64,.57,.43]};
  }
  function makeProgram(gl) {
    const vertex=shader(gl,gl.VERTEX_SHADER,`
      attribute vec3 aPosition;
      attribute vec3 aNormal;
      attribute vec4 aColor;
      uniform vec2 uCenter;
      uniform vec2 uScale;
      uniform vec3 uAmbient;
      uniform vec3 uSun;
      varying mediump vec4 vColor;
      varying mediump vec3 vPosition;
      void main() {
        vec3 local = aPosition - vec3(uCenter.x, 0., uCenter.y);
        vec2 screen = vec2(local.x, local.y * ${PITCH_COS} - local.z * ${PITCH_SIN});
        float depth = dot(local.yz, vec2(${PITCH_SIN}, ${PITCH_COS}));
        gl_Position = vec4(screen * uScale, -depth / 2400., 1.);
        vec3 normal = normalize(aNormal);
        float sun = max(0., dot(normal, normalize(vec3(-.54, .9, -.44))));
        float rim = max(0., dot(normal, normalize(vec3(.63,.25,.62))));
        vec3 shade = uAmbient + sun * uSun + rim * vec3(.08,.10,.12);
        vColor = vec4(mix(aColor.rgb * shade, aColor.rgb, aColor.a), 1.);
        vPosition = aPosition;
      }`);
    const fragment=shader(gl,gl.FRAGMENT_SHADER,`
      precision mediump float;
      uniform bool uGround;
      uniform sampler2D uMap;
      uniform vec2 uMapSize;
      varying mediump vec3 vPosition;
      varying mediump vec4 vColor;
      void main() {
        if (uGround) {
          vec2 uv = vPosition.xz / uMapSize;
          vec3 ground = texture2D(uMap, uv).rgb;
          float fine = sin(vPosition.x * .35) * sin(vPosition.z * .31) * .018;
          gl_FragColor = vec4(ground + fine, 1.);
        } else {
          gl_FragColor = vColor;
        }
      }`);
    const program=gl.createProgram();
    gl.attachShader(program,vertex);
    gl.attachShader(program,fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  }
  function tri(out,a,b,c,hex,glow=0) {
    const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
    const v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    const x=u[1]*v[2]-u[2]*v[1], y=u[2]*v[0]-u[0]*v[2], z=u[0]*v[1]-u[1]*v[0];
    const n=Math.hypot(x,y,z);
    if (n<.001) return;
    const [r,g,bColor]=rgb(hex);
    for (const p of [a,b,c]) out.push(p[0],p[1],p[2],x/n,y/n,z/n,r,g,bColor,glow);
  }
  function quad(out,a,b,c,d,hex,glow=0) {
    tri(out,a,b,c,hex,glow);
    tri(out,a,c,d,hex,glow);
  }
  function frustum(out,x,y,z,bottom,top,height,hex,sides=6,turn=0,glow=0) {
    for (let i=0;i<sides;i++) {
      const a=turn+i*TAU/sides, b=turn+(i+1)*TAU/sides;
      const ax=Math.cos(a),az=Math.sin(a),bx=Math.cos(b),bz=Math.sin(b);
      const p=[x+ax*bottom,y,z+az*bottom], q=[x+bx*bottom,y,z+bz*bottom];
      const r=[x+bx*top,y+height,z+bz*top], s=[x+ax*top,y+height,z+az*top];
      quad(out,p,s,r,q,hex,glow);
      if (top>0) tri(out,[x,y+height,z],r,s,hex,glow);
    }
  }
  function box(out,x,y,z,wide,high,deep,turn,hex,glow=0) {
    const c=Math.cos(turn),s=Math.sin(turn);
    const at=(a,h,b)=>[x+a*c-b*s,y+h,z+a*s+b*c];
    const a=at(-wide/2,0,-deep/2),b=at(wide/2,0,-deep/2),c0=at(wide/2,0,deep/2),d=at(-wide/2,0,deep/2);
    const e=at(-wide/2,high,-deep/2),f=at(wide/2,high,-deep/2),g=at(wide/2,high,deep/2),h=at(-wide/2,high,deep/2);
    quad(out,a,e,f,b,hex,glow); quad(out,b,f,g,c0,hex,glow);
    quad(out,c0,g,h,d,hex,glow); quad(out,d,h,e,a,hex,glow);
    quad(out,e,h,g,f,hex,glow);
  }
  function ring(out,x,y,z,r,width,hex,glow=0,segments=28) {
    for (let i=0;i<segments;i++) {
      const a=TAU*i/segments, b=TAU*(i+1)/segments;
      const p=(angle,rad)=>[x+Math.cos(angle)*rad,y,z+Math.sin(angle)*rad];
      quad(out,p(a,r),p(a,r-width),p(b,r-width),p(b,r),hex,glow);
    }
  }
  function crystal(out,x,y,z,r,height,hex,turn=0,glow=.35) {
    const apex=[x,y+height,z], foot=[x,y,z];
    for (let i=0;i<5;i++) {
      const a=turn+i*TAU/5,b=turn+(i+1)*TAU/5;
      const p=[x+Math.cos(a)*r,y+height*.43,z+Math.sin(a)*r];
      const q=[x+Math.cos(b)*r,y+height*.43,z+Math.sin(b)*r];
      tri(out,apex,q,p,hex,glow);
      tri(out,foot,p,q,hex,glow*.45);
    }
  }
  function shadow(out,x,z,r) { frustum(out,x+4,.35,z+5,r,r,0,"#222e27",12,0,.84); }
  function rock(out,x,z,r,variation) {
    shadow(out,x,z,r*.94);
    const stone={x,y:z,r,variant:variation};
    const shape = (i,level)=>{
      const v=rockVertex(stone,i,level);
      return [v.x,level===0?1:(level===1?.34:.81)*r+(Math.sin(i*1.7+variation)*r*.1),v.y];
    };
    const palette=currentArena.id==="frost"?["#91adbf","#5e788c","#b7ccd2","#7898b6"]:currentArena.id==="gorge"?["#7f4a42","#683e46","#b27554","#996252"]:variation%3<1?["#536c68","#495e5c","#5c7468","#788774"]:["#58665b","#515d58","#637366","#6b7b69"];
    for (let i=0;i<7;i++) {
      for (let level=0;level<2;level++) {
        quad(out,shape(i,level),shape(i,level+1),shape(i+1,level+1),shape(i+1,level),
          palette[(i+level*2)%palette.length]);
      }
      const a=shape(i,2),b=shape(i+1,2);
      tri(out,[x+6,r*.90,z-4],b,a,palette[(i+2)%4]);
      if (r>36 && i%2===0) {
        const lower=shape(i,1),upper=shape(i+1,1);
        const crest=[(lower[0]+upper[0])*.5,(lower[1]+upper[1])*.5-2,(lower[2]+upper[2])*.5];
        const tip=[(a[0]+crest[0])*.50+1,(a[1]+crest[1])*.50+2,(a[2]+crest[2])*.50];
        tri(out,[lower[0],lower[1]+1.5,lower[2]],crest,tip,i%4===0?"#879266":"#83a29a",.21);
      }
    }
  }
  function pine(out,x,z,s) {
    shadow(out,x,z,s*.43);
    frustum(out,x,0,z,s*.115,s*.068,s*.83,"#55493a",6,.22);
    const palette=currentArena.id==="frost"?["#365c70","#507786","#759aa8","#b0ced7"]:
      currentArena.id==="gorge"?["#583732","#754038","#8d523e","#be7955"]:["#294a40","#315544","#3c6450","#50745a"];
    const offset=Math.sin(x+z);
    for (let layer=0;layer<4;layer++) {
      const y=s*(.31+.235*layer),r=s*(.53-.079*layer),turn=offset+layer*.70;
      const peak=[x+layer*.8,y+s*(.69-layer*.025),z-1.3*layer];
      const tips=[];
      for (let i=0;i<12;i++) {
        const a=i*TAU/12+turn,deep=i%2===0?.99:.59;
        const rr=r*deep*(1+.09*Math.sin(i*2+x));
        tips.push([x+Math.cos(a)*rr,y+(i%2===0?-.07:.12)*s,z+Math.sin(a)*rr]);
      }
      for (let i=0;i<12;i++) {
        tri(out,tips[i],peak,tips[(i+1)%12],palette[layer],i%2?.04:.13);
        tri(out,[x,y+s*.09,z],tips[i],tips[(i+1)%12],"#294c3f",.12);
      }
    }
  }
  function fern(out,x,z,s,turn) {
    for (let i=0;i<7;i++) {
      const a=i*TAU/7+turn,cs=Math.cos(a),sn=Math.sin(a);
      const tip=[x+cs*13*s,5*s,z+sn*13*s], ridge=[x+cs*6*s,9*s,z+sn*6*s];
      const right=[x+cs*6*s-sn*2*s,6*s,z+sn*6*s+cs*2*s];
      const left=[x+cs*6*s+sn*2*s,6*s,z+sn*6*s-cs*2*s];
      const foot=[x,1,z];
      quad(out,foot,ridge,tip,left,"#748c5c",.22);quad(out,foot,right,tip,ridge,"#507552",.23);
    }
  }
  function pennant(out,x,z,height,color,mirror) {
    frustum(out,x,0,z,15,11,7,"#46534e",6);
    frustum(out,x,7,z,8,5,12,"#9c9276",6);
    frustum(out,x,18,z,2.8,2,height-18,"#9f936f",6);
    crystal(out,x,height-3,z,4.2,11,"#efd59a",0,.54);
    box(out,x+mirror*12,height-5,z,28,3,3,0,"#d2b681");
    const a=[x+mirror*3,height-6,z], b=[x+mirror*25,height-6,z];
    const c=[x+mirror*25,height-26,z+3], d=[x+mirror*11,height-42,z+7], e=[x+mirror*3,height-31,z+4];
    quad(out,a,b,c,e,color,.32);
    tri(out,e,c,d,color,.20);
    quad(out,e,c,b,a,color,.32);
    tri(out,d,c,e,color,.20);
    const crest=[x+mirror*14,height-17,z+2.5];
    tri(out,[crest[0]-5,crest[1],crest[2]], [crest[0],crest[1]+6,crest[2]-.6], [crest[0]+5,crest[1],crest[2]],"#e8cf9a",.85);
    tri(out,[crest[0]-5,crest[1],crest[2]], [crest[0]+5,crest[1],crest[2]], [crest[0],crest[1]-7,crest[2]+1.5],"#e8cf9a",.85);
  }
  function afterlightStone(out,x,z,r,i) {
    const side=i%2?1:-1;
    const xx=x+side*r*.35,zz=z-r*.12;
    const hue=currentArena.id==="frost"?"#b2e8ff":currentArena.id==="gorge"?"#ed977c":i%3===0?"#89c8bc":i%3===1?"#c5acd7":"#a9c78c";
    crystal(out,xx,r*.57,zz,6.8,21,hue,.3,.35);
    crystal(out,xx+7,r*.52,zz+4,4,13,hue,1,.5);
    tri(out,[xx-9,r*.72,zz-4],[xx+1,r*.86,zz],[xx+9,r*.68,zz+3],hue,.52);
  }
  function makeScenery(bases,teams) {
    const objects=[];
    const add=(x,z,build,floor=false)=>{
      const vertices=[];
      build(vertices);
      objects.push({x,z,vertices,floor});
    };
    for (const stone of Landscape.stones) {
      add(stone.x,stone.y,(out)=>{
        rock(out,stone.x,stone.y,stone.r,stone.variant);
        if (stone.main===undefined) return;
        const i=stone.main;
        fern(out,stone.x+5,stone.y+stone.r*.67,1.04,i);
        if (currentArena.id==="frost") {
          crystal(out,stone.x+5,stone.r*.57,stone.y,stone.r*.19,stone.r*.76,"#a2dce7",i*.45,.48);
          crystal(out,stone.x-9,stone.r*.47,stone.y+5,stone.r*.10,stone.r*.55,"#d2f0f3",i*.28,.54);
        } else if (currentArena.id==="gorge") {
          frustum(out,stone.x+5,stone.r*.50,stone.y,stone.r*.54,stone.r*.42,stone.r*.18,"#c5845f",7,i*.17);
          frustum(out,stone.x+5,stone.r*.67,stone.y,stone.r*.42,stone.r*.26,stone.r*.22,"#8e5045",7,i*.17);
          if (i%4===0) afterlightStone(out,stone.x,stone.y,stone.r,i);
        } else if (i%3!==1) afterlightStone(out,stone.x,stone.y,stone.r,i);
        else pine(out,stone.x-7,stone.y-10,stone.r*.52);
      });
    }
    for (const tree of Landscape.trees) add(tree.x,tree.y,(out)=>pine(out,tree.x,tree.y,tree.size));
    for (const [i,base] of bases.entries()) {
      add(base.x,base.y,(out)=>{
        frustum(out,base.x,0,base.y,126,117,10,"#515949",10,Math.PI/10);
        frustum(out,base.x,10,base.y,108,105,4,"#707460",10,Math.PI/10);
        ring(out,base.x,14.3,base.y,93,2.4,teams[i],.35,40);
        ring(out,base.x,14.3,base.y,112,1.1,teams[i],.2,40);
        const inner=i===0?"#396c68":"#794b49";
        ring(out,base.x,14.6,base.y,75,7,inner,.48,12);
        ring(out,base.x,15,base.y,71,1.9,"#d0b582",.63,12);
        for (let j=0;j<20;j++) {
          const a=j*TAU/20, co=Math.cos(a),si=Math.sin(a);
          box(out,base.x+86*co,14.4,base.y+86*si,j%5===0?17:9,1.4,2.6,a,"#ccb687",.56);
        }
        for (let j=0;j<8;j++) {
          const a=j*TAU/8;
          box(out,base.x+100*Math.cos(a),14.5,base.y+100*Math.sin(a),7,2,3,a,teams[i],.52);
        }
      },true);
    }
    for (const [team,base] of bases.entries()) {
      const mirror=team===0?1:-1;
      for (const side of [-1,1]) {
        const x=base.x-74*mirror,z=base.y+side*111;
        add(x,z,(out)=>pennant(out,x,z,78,team===0?"#237877":"#a95647",mirror));
        const xx=base.x-157*mirror,zz=base.y+side*78;
        add(xx,zz,(out)=>{
          frustum(out,xx,0,zz,26,23,7,"#43534f",6);
          frustum(out,xx,7,zz,18,11,44,"#536761",5,.4);
          frustum(out,xx,40,zz,13,16,5,"#af9672",5,.4);
          crystal(out,xx,45,zz,11,36,teams[team],.4,.56);
        });
      }
    }
    let seed=156973;
    const rnd=()=>{seed=(seed*16807)%2147483647; return seed/2147483647;};
    const grass=currentArena.id==="frost"?["#3c665a","#719886","#b5c9ac"]:
      currentArena.id==="gorge"?["#345144","#63775a","#a1a773"]:["#2b5342","#59865f","#aac27d"];
    for (const zone of BRUSHES) {
      add(zone.x,zone.y,(out)=>{
        for (let i=0;i<65;i++) {
          const angle=i*2.399963, d=Math.sqrt((i+.5)/65)*.90;
          const x=zone.x+Math.cos(angle)*d*zone.rx,z=zone.y+Math.sin(angle)*d*zone.ry;
          if (i%6===0) fern(out,x,z,.88+rnd()*.62,angle);
          for (let leaf=0;leaf<4;leaf++) {
            const direction=angle+leaf*1.93;
            const dx=Math.cos(direction),dz=Math.sin(direction);
            const h=10+rnd()*14+d*9, spread=5+rnd()*6;
            const left=[x-dz*1.9,1,z+dx*1.9],right=[x+dz*1.9,1,z-dx*1.9];
            const rib=[x+dx*spread*.62,h*.68,z+dz*spread*.62];
            const blade=[x+dx*spread,h,z+dz*spread];
            tri(out,left,right,rib,grass[0],.06);
            tri(out,left,rib,blade,grass[leaf%3===0?2:1],.16);
            tri(out,rib,right,blade,grass[1],.11);
          }
        }
      },true);
    }
    for (const camp of CAMP_LAYOUT) {
      const {x,y,r}=camp;
      add(x,y,(out)=>{
        const color=camp.color||"#b0a37a";
        ring(out,x,1,y,r+37,2.6,color,.42,34);
        if (camp.buff) {
          for (let i=0;i<6;i++) {
            const angle=i*TAU/6+.25;
            const radius=r+45;
            const xx=x+Math.cos(angle)*radius,zz=y+Math.sin(angle)*radius;
            frustum(out,xx,0,zz,9,7,19,"#546658",6,angle);
            crystal(out,xx,14,zz,5,12,color,angle,.52);
          }
        }
      },true);
    }
    for (const bridge of BRIDGE_DATA) {
      const {x,y,angle,width:wide,depth}=bridge;
      add(x,y,(out)=>{
        const plank=(dx,z,h,w,high,d,hex)=>{
          const xx=x+dx*Math.cos(angle)-z*Math.sin(angle);
          const zz=y+dx*Math.sin(angle)+z*Math.cos(angle);
          box(out,xx,h,zz,w,high,d,angle,hex);
        };
        const cols=10,rows=8;
        // Small masonry sections also keep the software painter's depth sort local.
        for (let row=0;row<rows;row++) {
          for (let col=0;col<cols;col++) {
            const xx=(col+.5-cols*.5)*wide/cols,zz=(row+.5-rows*.5)*depth/rows;
            plank(xx,zz,.63,wide/cols+.05,3.8,depth/rows+.05,(row+col)%3===0?"#54594d":"#64645a");
          }
        }
        for (let row=0;row<rows;row++) {
          for (let col=0;col<cols;col++) {
            const xx=(col+.5-cols*.5)*wide/cols,zz=(row+.5-rows*.5)*(depth-20)/rows;
            const palette=["#92906e","#9a9279","#7d7f6e","#8d8a76"];
            plank(xx,zz,4.43,wide/cols-2.25,1.75,(depth-20)/rows-1.65,palette[(row*7+col*3)%palette.length]);
          }
        }
        for (const side of [-1,1]) {
          const rail=side*(depth/2-9),length=wide*.80;
          for (let segment=0;segment<6;segment++) {
            const px=(segment+.5-3)*length/6;
            plank(px,rail,3.1,length/6,8,8,"#4d5950");
            plank(px,rail,11,length/6,3,10,"#c0aa83");
          }
          for (let i=-3;i<=3;i++) {
            const px=i*length/6;
            plank(px,rail,6,9,17,9,"#4d625a");
            plank(px,rail,23,13,3,12,"#baa688");
            if (Math.abs(i)===3 || i===0) {
              const p=Landscape.world(bridge,px,rail);
              crystal(out,p.x,26,p.y,4.8,10,i===0?"#bbefdc":"#8fd4bf",0,.67);
            }
          }
          plank(side*(wide/2-10),0,3.45,15,2.65,depth-14,"#b1a383");
        }
        for (const side of [-1,1]) {
          const rail=side*(depth/2-9);
          for (const end of [-1,1]) {
            const p=Landscape.world(bridge,wide*.40*end,rail);
            ring(out,p.x,4,p.y,11,1.4,"#d4c6a3",.55,10);
          }
        }
      },true);
    }
    return objects;
  }
  const floorHeight=(unit)=>unit.kind==="core" ? 15 : 0;
  function towerMasonry(out,u,color) {
    const core=u.kind==="core",y=floorHeight(u),x=u.x,z=u.y;
    const scale=core?1.47:u.tier===2?1.1:1, stone=u.team===0?"#415c62":"#624f52";
    const plinth=(h,base,top,tall,shade,sides=8)=>frustum(out,x,y+h*scale,z,base*scale,top*scale,tall*scale,shade,sides,.39);
    shadow(out,x,z,37*scale);
    plinth(0,37,35,5,"#3c4646");
    plinth(5,34,31,4,"#a6987a");
    plinth(9,28,19,19,stone);
    plinth(28,20,16,13,stone);
    plinth(38,16,22,5,"#b59b76");
    plinth(43,22,21,4,"#45545a");
    const count=core?6:4;
    for (let i=0;i<count;i++) {
      const a=i*TAU/count+.35,cs=Math.cos(a),sn=Math.sin(a);
      const pos=(r,side,h)=>[x+(r*cs-side*sn)*scale,y+h*scale,z+(r*sn+side*cs)*scale];
      quad(out,pos(32,-4,8),pos(32,4,8),pos(20,3,34),pos(20,-3,34),"#9c8e75");
      quad(out,pos(29,-1.2,15),pos(29,1.2,15),pos(22,.7,31),pos(22,-.7,31),color,.8);
      crystal(out,x+cs*21*scale,y+44*scale,z+sn*21*scale,4.6*scale,(core?20:13)*scale,color,a,.58);
    }
    ring(out,x,y+9.4*scale,z,30*scale,1.8*scale,color,.8,12);
  }
  function tower(out,u,time,color,protectedCore,crownOnly=false) {
    const core=u.kind==="core",y=floorHeight(u),x=u.x,z=u.y;
    const size=core?1.47:u.tier===2?1.1:1;
    if (u.hp<=0) {rock(out,x,z,core?31:27,2.4); return;}
    if (!crownOnly) towerMasonry(out,u,color);
    const hover=Math.sin(time*2.3)*2.7,phase=u.team*.9+time*.64;
    crystal(out,x,y+48*size+hover,z,14*size,36*size,u.flash>0?"#fff4d9":color,phase,.58);
    if (core) {
      for (let i=0;i<3;i++) {
        const a=i*TAU/3+phase;
        crystal(out,x+Math.cos(a)*22*size,y+57*size+hover+Math.sin(a)*3,z+Math.sin(a)*22*size,3.6*size,12*size,"#e4d2aa",a,.76);
      }
    }
    if (protectedCore) ring(out,x,core?16:1,z,core?72:52,2.1,color,.58);
  }
  // Each cross-section is described in the hero's own forward, lateral and vertical axes.
  function champion(out,u,time,teamColor) {
    const role=u.index,scale=role===3?1.1:1;
    const co=Math.cos(u.face),si=Math.sin(u.face),step=Math.sin(u.walk);
    const swing=u.windup?Math.sin(Math.max(0,1-u.windup.time/.22)*Math.PI):0;
    const armor=u.spec.armor,gem=u.flash>0?"#fff1ce":u.spec.color;
    const metals=["#cc985e","#b6cbe0","#9fa980","#b59eaa","#abc7af"];
    const metal=metals[role],shadowCloth=["#54332f","#344866","#304c3f","#443b57","#244b48"][role];
    const bob=Math.abs(step)*1.3;
    const f=(a,b,h)=>[u.x+(a*co-b*si)*scale,(h+bob)*scale,u.y+(a*si+b*co)*scale];
    // Ring profile (forward, lateral, height, forward radius, lateral radius).
    const shell=(rows,colors,sides=7)=>{
      const loops=rows.map(([a,b,h,ra,rb])=>Array.from({length:sides},(_,j)=>{
        const theta=TAU*j/sides;return f(a+Math.cos(theta)*ra,b+Math.sin(theta)*rb,h);
      }));
      for (let k=0;k<loops.length-1;k++) for (let j=0;j<sides;j++) {
        const next=(j+1)%sides;quad(out,loops[k][j],loops[k+1][j],loops[k+1][next],loops[k][next],colors[k]);
      }
      const top=rows.at(-1),rim=loops.at(-1);
      for (let j=0;j<sides;j++) tri(out,f(top[0],top[1],top[2]),rim[(j+1)%sides],rim[j],colors.at(-1));
    };
    const flare=(a,b,h,r,height,shade)=>{
      const v=f(a,b,h);crystal(out,...v,r*scale,height*scale,shade,u.face,.64);
    };
    const bar=(a,b,h,wide,high,deep,shade,turn=0)=>{
      const v=f(a,b,h);box(out,...v,wide*scale,high*scale,deep*scale,u.face+turn,shade);
    };
    const facet=(a,b,c,shade)=>{tri(out,a,b,c,shade,.20);tri(out,c,b,a,shade,.20);};
    shadow(out,u.x,u.y,21*scale);
    ring(out,u.x,.82,u.y,24,1.65,u.player?"#ffdf96":teamColor,.82,28);
    if (u.shield>0 || u.rapid>0) ring(out,u.x,4,u.y,32+Math.sin(time*6),1.8,gem,.8);
    const bulky=role===3?1.16:role===0?1.08:1;
    for (const side of [-1,1]) {
      const foot=side*step*5.7;
      shell([[foot+2,side*5.6,1,6,3.4],[foot,side*5.7,5,4.8,3.7],[foot*.6,side*6.3,13,3.3,3.5],[0,side*5,20,4.3,4.1]],
        ["#373b38",metal,shadowCloth],5);
    }
    if (role===1 || role===4) {
      shell([[-2,0,5,9,13],[-1,0,9,8,12],[0,0,22,5.8,7.5]],[metal,armor],8);
    }
    shell([[0,0,17,6.8,8],[1,0,21,7.5,9.8],[.5,0,30,8.8,11.7*bulky],[-1,0,34,6,10*bulky],[0,0,36,4.3,5]],
      [metal,armor,armor,metal],8);
    const sweep=-13-2.3*Math.cos(time*3+u.walk);
    for (const side of [-1,1]) {
      const dyn=side*(step*2+.5);
      facet(f(-4,side*10,34),f(-7,0,34),f(sweep,side*5+dyn,6),shadowCloth);
      facet(f(-4,side*10,34),f(sweep,side*5+dyn,6),f(-13,side*12+dyn,11),armor);
      facet(f(-12,side*11+dyn,12),f(sweep,side*5+dyn,6),f(-13,side*8+dyn,11),metal);
      const hand=side===1?8+swing*14:6-step*1.4;
      shell([[hand,side*12,18,3.6,3.5],[hand-1,side*13,22,4.1,4.2],[1,side*12,29,3.7,4.0]], [metal,armor],5);
      shell([[0,side*12,27,6*bulky,5.8*bulky],[-1,side*13,31,7.6*bulky,6.6*bulky],[-2,side*12,35,4.8,4.9]],
        [shadowCloth,metal],6);
    }
    shell([[1,0,35,4.1,4.1],[3,0,38,5.6,5.3],[2,0,45,6.5,5.9],[0,0,48,5.7,5.4]],
      ["#8c715f","#d3ad89","#ae8a74"],7);
    const hood=["#704a35","#c2d4e5","#4f6c52","#594c64","#506b65"][role];
    shell([[0,0,43,6.2,6.6],[-1,0,48,7.0,6.6],[-2,0,52,4.2,4.3],[-2.5,0,53,2.1,2.4]],[hood,hood,metal],7);
    facet(f(7,-4.7,44),f(8,4.8,44),f(9,0,42),role===3?"#dcd1d4":metal);
    flare(8,0,25,2.6,6,gem);
    if (role===0) {
      for (const side of [-1,1]) {
        facet(f(0,side*5,49),f(-5,side*7,46),f(-11,side*11,55),metal);
        flare(-2,side*14,32,3.9,9,gem);
      }
      const x=10+swing*19,edge=27+swing*5;
      bar(x,13,18,12,3.6,3.2,"#6b543d");bar(x+5,13,17,3.2,7,11,metal);
      const tip=f(x+32,13,edge),ridge=f(x+15,13,23),lo=f(x+7,13,17),hi=f(x+6,13,25);
      facet(lo,ridge,tip,"#fbb876");facet(hi,tip,ridge,"#fff0c5");facet(lo,hi,ridge,metal);
    } else if (role===1 || role===4) {
      const cold=role===1,side=14;
      bar(12,side,5,3.2,38,3.2,cold?"#8e9fab":"#937d5d");
      for (const sign of [-1,1]) {
        facet(f(12,side+sign*1,36),f(12,side+sign*6,40),f(12,side+sign*7,48),metal);
        facet(f(0,sign*5,49),f(-4,sign*6,46),f(-8,sign*(cold?10:16),cold?57:55),metal);
      }
      flare(12,side,42,5.5,cold?18:13,gem);
      if (!cold) {flare(-3,-13,31,3.8,10,"#c8e5ae");flare(0,0,49,2.2,7,gem);}
    } else if (role===2) {
      bar(-6,-7,22,5.5,20,5.5,"#766040");
      for (const b of [-9,-6,-3]) flare(-6,b,39,1.7,7,metal);
      const x=11+swing*6;
      for (const sign of [-1,1]) {
        const hand=f(x+7,13,22),mid=f(x+5,13+sign*8,24+sign*4),tip=f(x-4,13+sign*14,24+sign*8);
        facet(hand,mid,f(x+3,13+sign*8,22+sign*4),metal);
        facet(mid,tip,f(x+3,13+sign*8,22+sign*4),metal);
        facet(tip,f(x-7,13,22),f(x-6.2,13,22.7),"#ecd8a9");
      }
    } else {
      const x=11,side=-15;
      const peak=f(x+4,side,32),bottom=f(x+3,side,8),l=f(x,side-9,26),r=f(x,side+9,26);
      facet(peak,bottom,l,metal);facet(peak,r,bottom,"#806286");flare(15,side,18,3.2,8,gem);
      const hand=12+swing*17;
      bar(hand+6,14,18,25,4.4,4.4,"#c5a47a");
      shell([[hand+18,14,13,6.1,6],[hand+19,14,16,8.3,7.6],[hand+18,14,26,7.7,7.3],[hand+18,14,29,4.9,5.3]],[metal,armor,gem],6);
    }
  }
  function unitMesh(out,u,time,teamColor,teamDark) {
    if (u.kind==="hero") {champion(out,u,time,teamColor);return;}
    const s=u.extra?.69:.50,angle=u.face,step=Math.sin(u.walk)*5,cs=Math.cos(angle),sn=Math.sin(angle);
    const point=(a,b,h)=>[u.x+(a*cs-b*sn)*s,h*s,u.y+(a*sn+b*cs)*s];
    const part=(a,b,h,w,d,l,color)=>box(out,...point(a,b,h),w*s,d*s,l*s,angle,color);
    const light=u.flash>0?"#fff5dc":teamColor;
    shadow(out,u.x,u.y,18*s);
    part(step,-6,1,12,12,8,"#303a32");part(-step,6,1,12,12,8,"#303a32");
    frustum(out,...point(0,0,11),13*s,14*s,18*s,teamDark,6,angle);
    part(2,-11,24,11,8,8,light);part(2,11,24,11,8,8,light);
    frustum(out,...point(2,0,28),8*s,8*s,12*s,"#858875",6,angle);
    frustum(out,...point(0,0,36),10*s,3*s,11*s,teamDark,6,angle);
    if (u.ranged) {
      part(12,12,19,23,4,5,light);part(19,12,20,4,3,19,"#cab987");
    } else {
      part(18,12,17,28,4,4,light);part(9,12,17,3,5,11,"#c4aa73");
    }
    if (u.extra) {part(-9,0,25,18,14,21,teamDark);crystal(out,...point(-10,0,37),5*s,12*s,light,angle,.55);}
  }
  function fxMesh(out,fx) {
    const {x,y,color,size,type}=fx;
    if (["text","coin","dash","splash","impact","ultimate"].includes(type)) return;
    const t=1-fx.ttl/fx.life;
    if (type==="zone" || type==="ring" || type==="marker") {
      const r=size*(type==="zone"?.70+t*.30:.35+t*.65);
      ring(out,x,2.5,y,r,type==="marker"?1.8:2.7,color,.82);
      if (type==="zone") ring(out,x,3,y,size*.55,1.4,color,.43,22);
    } else if (type==="slash") {
      const edge=size*(.46+t*.54);
      const knots=8;
      for (let i=0;i<knots;i++) {
        const a=fx.rotation-1.08+i*2.16/knots,b=a+2.16/knots;
        const width=(1-Math.abs(i-knots*.5)/knots)*12*(1-t)+2;
        const at=(theta,r,h)=>[x+Math.cos(theta)*r,h,y+Math.sin(theta)*r];
        quad(out,at(a,edge,10+t*5),at(b,edge,10+t*5),at(b,edge-width,5),at(a,edge-width,5),color,1);
      }
    } else {
      for (let i=0;i<5;i++) {
        const a=fx.seed+i*TAU/5, r=(.18+t)*size;
        crystal(out,x+Math.cos(a)*r,9+Math.sin(t*Math.PI)*size*.7,y+Math.sin(a)*r,
          2.5*(1-t)+1,5,color,a,.68);
      }
    }
  }
  function monsterMesh(out,u,time) {
    const size=u.r/27,x=u.x,z=u.y;
    const color=u.color||(u.name==="이끼뿔"?"#94ab79":"#bbaa88");
    const pulse=(Math.sin(time*4+u.walk)+1)*2;
    shadow(out,x,z,u.r);
    frustum(out,x,2,z,25*size,20*size,18*size,"#334740",6,u.face);
    frustum(out,x,16*size,z,21*size,12*size,20*size,u.flash>0?"#f1e4c8":color,6,u.face);
    const frontX=x+Math.cos(u.face)*13*size, frontZ=z+Math.sin(u.face)*13*size;
    frustum(out,frontX,26*size,frontZ,11*size,8*size,13*size,"#34473e",6,u.face);
    crystal(out,x,29*size+pulse,z,10*size,15*size,color,time*.62,.6);
    for (const side of [-1,1]) {
      const xx=frontX-Math.sin(u.face)*side*9*size,zz=frontZ+Math.cos(u.face)*side*9*size;
      crystal(out,xx,32*size,zz,4*size,12*size,color,u.face,.66);
    }
    if (!u.buff) return;
    ring(out,x,1.6,z,u.r+12,2.2,color,.82);
    if (u.buff==="fury") {
      for (const side of [-1,1]) {
        const a=u.face+side*1.1,dx=Math.cos(a),dz=Math.sin(a);
        frustum(out,x+dx*29*size,12*size,z+dz*29*size,10*size,7*size,22*size,"#573e36",5,a);
        crystal(out,x+dx*29*size,30*size,z+dz*29*size,8*size,25*size,"#f5ab76",a,.66);
        const crest=[x+dx*35*size,32*size,z+dz*35*size];
        const root=[x+dx*19*size,27*size,z+dz*19*size];
        const tip=[x+dx*44*size,55*size,z+dz*44*size];
        tri(out,root,crest,tip,"#ba7350",.51);tri(out,root,tip,crest,"#d38b57",.60);
      }
    } else {
      for (let i=0;i<5;i++) {
        const a=i*TAU/5+time*.47,r=23*size+Math.sin(i+time*1.9)*3;
        const h=(22+Math.cos(a+time)*6)*size;
        crystal(out,x+Math.cos(a)*r,h,z+Math.sin(a)*r,4.5*size,(11+i%2*4)*size,"#b99bee",a,.68);
      }
    }
  }
  function wardMesh(out,ward,time) {
    const {x,y}=ward;
    frustum(out,x,1,y,7,3,13,"#657874",5);
    crystal(out,x,12+Math.sin(time*5)*2,y,4.8,12,"#c3f0c7",time,.78);
    ring(out,x,1.3,y,18,1.5,"#95eab8",.56,14);
  }
  function actorMesh(out,u,time,teams,darkTeams,protectedCore) {
    if (u.kind==="tower" || u.kind==="core") tower(out,u,time,teams[u.team],protectedCore(u));
    else if (u.hp>0) {
      const first=out.length;
      if (u.kind==="monster") monsterMesh(out,u,time);
      else unitMesh(out,u,time,teams[u.team],darkTeams[u.team]);
      if (Landscape.surfaceAt(u.x,u.y)==="bridge") {
        for (let i=first+1;i<out.length;i+=10) out[i]+=6;
      }
    }
  }
  function boltMesh(out,bolt) {
    const r=Math.max(2.4,bolt.r*.54),angle=bolt.dir??bolt.source.face??0;
    const cs=Math.cos(angle),sn=Math.sin(angle);
    const p=(f,side,h)=>[bolt.x+f*cs-side*sn,bolt.altitude+h,bolt.y+f*sn+side*cs];
    const arrow=bolt.source.index===2,spirit=bolt.source.index===4;
    const tip=p((arrow?4.3:3.1)*r,0,0),tail=p(-r*(arrow?5:2.9),0,0);
    const extent=(arrow?.70:spirit?1.08:.91)*r;
    const rim=Array.from({length:5},(_,i)=>{
      const a=TAU*i/5;return p(r*.45,Math.cos(a)*extent,Math.sin(a)*extent);
    });
    for (let i=0;i<5;i++) {
      const j=(i+1)%5;
      tri(out,tip,rim[j],rim[i],i===1?"#fff8e8":bolt.color,.85);
      tri(out,tail,rim[i],rim[j],i===4?"#e6f2db":bolt.color,.68);
    }
    if (arrow) {
      for (const side of [-1,1]) {
        tri(out,tail,p(-r*3.4,side*r*1.45,r*.26),p(-r*1.6,0,0),bolt.color,.82);
      }
    } else if (spirit && !bolt.target) {
      crystal(out,bolt.x-sn*r*1.25,bolt.altitude-.8*r,bolt.y+cs*r*1.25,r*.45,r*1.3,"#d4f6d9",angle,.75);
    }
  }
  function targetMesh(out,selected) {
    const deck=Landscape.surfaceAt(selected.x,selected.y)==="bridge"?6:0;
    ring(out,selected.x,floorHeight(selected)+deck+1.5,selected.y,selected.r+9,3.5,"#ffd68c",1);
  }
  function create(canvas,terrain,bases,teams,darkTeams) {
    const gl=canvas.getContext("webgl",{alpha:false,antialias:true,depth:true,powerPreference:"high-performance"});
    if (!gl) return null;
    const width=WIDTH, height=HEIGHT;
    const program=makeProgram(gl);
    gl.useProgram(program);
    const attributes=["aPosition","aNormal","aColor"].map((name)=>gl.getAttribLocation(program,name));
    for (const attribute of attributes) gl.enableVertexAttribArray(attribute);
    const uniform=(name)=>gl.getUniformLocation(program,name);
    const uniforms={center:uniform("uCenter"),scale:uniform("uScale"),ground:uniform("uGround")};
    gl.uniform2f(uniform("uMapSize"),width,height);
    gl.uniform1i(uniform("uMap"),0);
    const light=lightPalette();
    gl.uniform3fv(uniform("uAmbient"),light.ambient);
    gl.uniform3fv(uniform("uSun"),light.sun);
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const maxTexture=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    let textureSource=terrain;
    if (Math.max(terrain.width,terrain.height)>maxTexture) {
      textureSource=document.createElement("canvas");
      const scale=maxTexture/Math.max(terrain.width,terrain.height);
      textureSource.width=Math.floor(terrain.width*scale);
      textureSource.height=Math.floor(terrain.height*scale);
      textureSource.getContext("2d").drawImage(terrain,0,0,textureSource.width,textureSource.height);
    }
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,textureSource);
    const floor=[];
    quad(floor,[0,0,0],[0,0,height],[width,0,height],[width,0,0],"#5b6c54");
    const upload=(data)=>{
      const buffer=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      return {buffer,count:data.length/10};
    };
    const ground=upload(new Float32Array(floor));
    const scenery=upload(new Float32Array(makeScenery(bases,teams).flatMap((object)=>object.vertices)));
    const dynamic=gl.createBuffer();
    const vertices=[];
    const draw=(buffer,count)=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.vertexAttribPointer(attributes[0],3,gl.FLOAT,false,40,0);
      gl.vertexAttribPointer(attributes[1],3,gl.FLOAT,false,40,12);
      gl.vertexAttribPointer(attributes[2],4,gl.FLOAT,false,40,24);
      gl.drawArrays(gl.TRIANGLES,0,count);
    };
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(.065,.098,.084,1);
    return {
      dispose() {
        gl.deleteBuffer(ground.buffer);gl.deleteBuffer(scenery.buffer);gl.deleteBuffer(dynamic);
        gl.deleteTexture(texture);gl.deleteProgram(program);
      },
      render(scene,camera,surface,protectedCore,visible) {
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(uniforms.center,camera.x,camera.y);
        gl.uniform2f(uniforms.scale,2*surface.zoom/surface.width,2*surface.zoom/surface.height);
        gl.uniform1i(uniforms.ground,1);
        draw(ground.buffer,ground.count);
        gl.uniform1i(uniforms.ground,0);
        draw(scenery.buffer,scenery.count);
        vertices.length=0;
        for (const u of scene.units) {
          if (!visible(u,125)) continue;
          actorMesh(vertices,u,scene.time,teams,darkTeams,protectedCore);
        }
        for (const ward of scene.wards) if (visible(ward,35)) wardMesh(vertices,ward,scene.time);
        for (const bolt of scene.projectiles) {
          if (!visible(bolt,30)) continue;
          boltMesh(vertices,bolt);
        }
        for (const fx of scene.fx) if (visible(fx,260)) fxMesh(vertices,fx);
        if (scene.p.target?.hp>0 && visible(scene.p.target,40)) targetMesh(vertices,scene.p.target);
        gl.bindBuffer(gl.ARRAY_BUFFER,dynamic);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);
        draw(dynamic,vertices.length/10);
      }
    };
  }
  function createSoftware(canvas,terrain,bases,teams,darkTeams) {
    const context=canvas.getContext("2d",{alpha:false});
    if (!context) return null;
    const lightLength=Math.hypot(.54,.9,.44);
    const rimLength=Math.hypot(.63,.25,.62);
    const {ambient,sun:sunTint}=lightPalette();
    const objectDepth=(a,b)=>a.z-b.z;
    function paintMesh(ctx,vertices) {
      const faces=[];
      for (let i=0;i<vertices.length;i+=30) {
        if (vertices[i+4]*PITCH_SIN+vertices[i+5]*PITCH_COS<-.001) continue;
        const height=vertices[i+1]+vertices[i+11]+vertices[i+21];
        const z=vertices[i+2]+vertices[i+12]+vertices[i+22];
        faces.push({i,depth:height*PITCH_SIN+z*PITCH_COS});
      }
      faces.sort((a,b)=>a.depth-b.depth);
      for (const {i} of faces) {
        const sun=Math.max(0,(-.54*vertices[i+3]+.9*vertices[i+4]-.44*vertices[i+5])/lightLength);
        const glow=vertices[i+9];
        const rim=Math.max(0,(.63*vertices[i+3]+.25*vertices[i+4]+.62*vertices[i+5])/rimLength);
        const shade=(k)=>Math.min(255,Math.round(255*vertices[i+6+k]*
          (glow+(1-glow)*(ambient[k]+sun*sunTint[k]+rim*(.08+k*.02)))));
        const r=shade(0),g=shade(1),b=shade(2);
        ctx.fillStyle="rgb("+r+","+g+","+b+")";
        ctx.beginPath();
        ctx.moveTo(vertices[i],vertices[i+2]*PITCH_SIN-vertices[i+1]*PITCH_COS);
        ctx.lineTo(vertices[i+10],vertices[i+12]*PITCH_SIN-vertices[i+11]*PITCH_COS);
        ctx.lineTo(vertices[i+20],vertices[i+22]*PITCH_SIN-vertices[i+21]*PITCH_COS);
        ctx.fill();
        ctx.strokeStyle=ctx.fillStyle;
        ctx.lineWidth=.36;
        ctx.stroke();
      }
    }
    function rasterize(object,density=1) {
      const sprite=document.createElement("canvas");
      const coords=object.vertices;
      let left=Infinity, top=Infinity, right=-Infinity, bottom=-Infinity;
      for (let i=0;i<coords.length;i+=10) {
        const x=coords[i], y=coords[i+2]*PITCH_SIN-coords[i+1]*PITCH_COS;
        left=Math.min(left,x); right=Math.max(right,x);
        top=Math.min(top,y); bottom=Math.max(bottom,y);
      }
      const sx=Math.floor(left)-2, sy=Math.floor(top)-2;
      const width=Math.ceil(right)-sx+2,height=Math.ceil(bottom)-sy+2;
      sprite.width=Math.ceil(width*density);
      sprite.height=Math.ceil(height*density);
      const painter=sprite.getContext("2d");
      painter.scale(density,density);
      painter.translate(-sx,-sy);
      paintMesh(painter,coords);
      return {x:object.x,z:object.z,sprite,sx,sy,width,height,floor:object.floor};
    }
    const sprites=new Map();
    function actorSprite(unit) {
      const hero=unit.kind==="hero",headings=hero?32:16;
      const face=((Math.round(unit.face/TAU*headings)%headings)+headings)%headings;
      const walk=((Math.round(unit.walk/TAU*8)%8)+8)%8;
      const strike=unit.windup?Math.max(1,Math.min(3,Math.round((.23-unit.windup.time)*14))):0;
      const key=[hero?unit.index:unit.ranged?"bow":"sword",unit.team,!!unit.player,!!unit.extra,face,walk,strike,
        unit.flash>0,unit.shield>0,unit.rapid>0].join("/");
      let sprite=sprites.get(key);
      if (!sprite) {
        const vertices=[];
        const pose={...unit,x:0,y:0,face:face/headings*TAU,walk:walk/8*TAU,windup:strike?{time:.22-strike*.058}:null};
        unitMesh(vertices,pose,pose.walk/3,teams[unit.team],darkTeams[unit.team]);
        sprite=rasterize({x:0,z:0,vertices},hero?1.5:1.2);
        if (sprites.size>=420) sprites.delete(sprites.keys().next().value);
        sprites.set(key,sprite);
      }
      const deck=Landscape.surfaceAt(unit.x,unit.y)==="bridge"?6:0;
      return {...sprite,x:unit.x,z:unit.y,sx:unit.x+sprite.sx,sy:unit.y*PITCH_SIN-deck*PITCH_COS+sprite.sy};
    }
    const masonry=new Map();
    const scenery=makeScenery(bases,teams).map(object=>rasterize(object));
    const floor=scenery.filter((object)=>object.floor);
    const obstacles=scenery.filter((object)=>!object.floor);
    return {
      render(scene,camera,surface,protectedCore,visible) {
        const {dpr,zoom,width,height}=surface;
        const scale=dpr*zoom;
        context.setTransform(1,0,0,1,0,0);
        context.fillStyle="#182820";
        context.fillRect(0,0,canvas.width,canvas.height);
        context.setTransform(scale,0,0,scale,
          dpr*width/2-camera.x*scale,dpr*height/2-camera.y*PITCH_SIN*scale);
        context.drawImage(terrain,0,0,WIDTH,HEIGHT*PITCH_SIN);
        const inView=(object)=>visible({x:object.x,y:object.z},155);
        for (const object of floor) if (inView(object)) context.drawImage(object.sprite,object.sx,object.sy,object.width,object.height);
        const objects=obstacles.filter(inView);
        const add=(x,z,build,depth=z)=>{
          const vertices=[];
          build(vertices);
          objects.push({x,z:depth,vertices});
        };
        for (const unit of scene.units) {
          if (!visible(unit,125)) continue;
          if (unit.hp>0 && (unit.kind==="tower" || unit.kind==="core")) {
            const key=unit.id ?? unit;
            if (!masonry.has(key)) {
              const vertices=[];
              towerMasonry(vertices,unit,teams[unit.team]);
              masonry.set(key,rasterize({x:unit.x,z:unit.y,vertices}));
            }
            objects.push(masonry.get(key));
            add(unit.x,unit.y,(out)=>tower(out,unit,scene.time,teams[unit.team],protectedCore(unit),true),unit.y+.01);
          } else if ((unit.kind==="hero" || unit.kind==="minion") && unit.hp>0) {
            objects.push(actorSprite(unit));
          } else add(unit.x,unit.y,(out)=>actorMesh(out,unit,scene.time,teams,darkTeams,protectedCore));
        }
        for (const ward of scene.wards) if (visible(ward,35)) add(ward.x,ward.y,(out)=>wardMesh(out,ward,scene.time));
        for (const bolt of scene.projectiles) if (visible(bolt,50)) add(bolt.x,bolt.y,(out)=>boltMesh(out,bolt),bolt.y+bolt.altitude*.6);
        for (const fx of scene.fx) if (visible(fx,240) && fx.type!=="text" && fx.type!=="coin") add(fx.x,fx.y,(out)=>fxMesh(out,fx),fx.y-2);
        if (scene.p.target?.hp>0 && visible(scene.p.target,40)) {
          const target=scene.p.target;
          add(target.x,target.y,(out)=>targetMesh(out,target),target.y-1);
        }
        objects.sort(objectDepth);
        for (const object of objects) {
          if (object.sprite) context.drawImage(object.sprite,object.sx,object.sy,object.width,object.height);
          else paintMesh(context,object.vertices);
        }
      }
    };
  }
  return {create, createSoftware, PITCH_SIN, PITCH_COS};
})();

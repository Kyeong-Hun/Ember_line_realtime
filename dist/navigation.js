"use strict";

function rockVertex(rock,index,level) {
  const angle=index*Math.PI*2/7;
  const jitter=.78+.22*Math.sin(index*2.4+rock.variant);
  const reach=rock.r*jitter*(level===0?.92:level===1?1:.46);
  return {x:rock.x+Math.cos(angle)*reach+level*3,y:rock.y+Math.sin(angle)*reach-level*2};
}

function makeLandscape() {
  // All distance tests live in world coordinates, shared by movement and the renderer.
  const cell=108, bins=new Map();
  const segment2=(x,y,a,b)=>{
    const vx=b.x-a.x,vy=b.y-a.y;
    const t=Math.max(0,Math.min(1,((x-a.x)*vx+(y-a.y)*vy)/(vx*vx+vy*vy)));
    return (x-a.x-t*vx)**2+(y-a.y-t*vy)**2;
  };
  const local=(crossing,x,y)=>{
    const dx=x-crossing.x,dy=y-crossing.y;
    return {across:dx*crossing.cos+dy*crossing.sin,along:-dx*crossing.sin+dy*crossing.cos};
  };
  const crossings=[...BRIDGE_DATA,...FORDS];
  for (const crossing of crossings) {
    crossing.cos=Math.cos(crossing.angle);
    crossing.sin=Math.sin(crossing.angle);
  }
  const within=(crossing,x,y,padding=0)=>{
    const p=local(crossing,x,y);
    return Math.abs(p.across)<=crossing.width/2-padding && Math.abs(p.along)<=crossing.depth/2-padding;
  };
  const world=(crossing,across,along)=>({
    x:crossing.x+across*crossing.cos-along*crossing.sin,
    y:crossing.y+across*crossing.sin+along*crossing.cos
  });
  const binKey=(x,y)=>Math.floor(y/cell)*64+Math.floor(x/cell);
  function add(type,shape,left,top,right,bottom) {
    for (let y=Math.floor(top/cell);y<=Math.floor(bottom/cell);y++) {
      for (let x=Math.floor(left/cell);x<=Math.floor(right/cell);x++) {
        const index=y*64+x;
        if (!bins.has(index)) bins.set(index,{water:[],walls:[],stones:[]});
        bins.get(index)[type].push(shape);
      }
    }
  }
  const margin=34;
  for (const channel of [RIVER,...(currentArena.channels||[])]) for (let i=1;i<channel.length;i++) {
    const a=channel[i-1],b=channel[i],reach=DEEP_WATER_RADIUS+margin+22;
    add("water",{a,b},Math.min(a.x,b.x)-reach,Math.min(a.y,b.y)-reach,Math.max(a.x,b.x)+reach,Math.max(a.y,b.y)+reach);
  }
  const wetDistance=(x,y)=>{
    const nearby=bins.get(binKey(x,y))?.water;
    let nearest=Infinity;
    if (nearby) for (const {a,b} of nearby) nearest=Math.min(nearest,segment2(x,y,a,b));
    return nearest;
  };
  const round=(x,y,r)=>{
    const reach=r+margin;
    add("walls",{x,y,r},x-reach,y-reach,x+reach,y+reach);
  };
  const stones=ROCKS.flatMap((rock,i)=>{
    const angle=i*1.62+.54;
    return [{...rock,r:rock.r*.95,variant:i+.2,main:i},
      {x:rock.x+Math.cos(angle)*rock.r*.78,y:rock.y+Math.sin(angle)*rock.r*.78,r:rock.r*.23,variant:i+2}];
  });
  const trees=[];
  let seed=156973;
  const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for (let i=0;i<187;i++) {
    const x=20+random()*(WIDTH-40);
    const edge=53+random()*175;
    const y=i%2===0?edge:HEIGHT-edge;
    const size=20+random()*41;
    if (wetDistance(x,y)<(94+size*.82)**2) continue;
    if (i%4===0) stones.push({x,y,r:size,variant:i+.8});
    else trees.push({x,y,size});
  }
  for (const [team,base] of BASES.entries()) {
    const mirror=team===0?1:-1;
    round(base.x,base.y,39);
    for (const side of [-1,1]) {
      round(base.x-74*mirror,base.y+side*111,11);
      round(base.x-157*mirror,base.y+side*78,22);
      for (let i=0;i<4;i++) trees.push({x:base.x-125+i*48,y:base.y+side*(177+i*16),size:37+i*3});
    }
    for (const lane of currentArena.bounds?[1]:LANES.keys()) {
      for (const node of TOWER_NODES[lane][team]) {
        const p=LANES[lane][node];
        round(p.x,p.y,30);
      }
    }
  }
  for (const tree of trees) round(tree.x,tree.y,tree.size*.115);
  for (const stone of stones) {
    const edge=[];
    for (let i=0;i<7;i++) edge.push(rockVertex(stone,i,1));
    const reach=stone.r+margin+4;
    add("stones",edge,stone.x-reach,stone.y-reach,stone.x+reach,stone.y+reach);
  }
  function stoneHit(x,y,edge,padding) {
    let inside=false;
    for (let i=0,j=edge.length-1;i<edge.length;j=i++) {
      const a=edge[j],b=edge[i];
      if (segment2(x,y,a,b)<padding*padding) return true;
      if ((a.y>y)!==(b.y>y) && x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x) inside=!inside;
    }
    return inside;
  }
  function blocked(x,y,padding) {
    const bounds=currentArena.bounds;
    if (bounds) {
      if (x<bounds.left+padding || x>bounds.right-padding || y<bounds.top+padding || y>bounds.bottom-padding) return true;
    } else if (x<48 || x>WIDTH-48 || y<72 || y>HEIGHT-72) return true;
    const nearby=bins.get(binKey(x,y));
    for (const wall of nearby?.walls??[]) {
      if ((wall.x-x)**2+(wall.y-y)**2<(wall.r+padding)**2) return true;
    }
    for (const edge of nearby?.stones??[]) if (stoneHit(x,y,edge,padding)) return true;
    const bridge=BRIDGE_DATA.find(b=>within(b,x,y,-padding-4));
    if (bridge) {
      const p=local(bridge,x,y);
      if (Math.abs(p.across)<bridge.width*.40+padding &&
          Math.abs(Math.abs(p.along)-(bridge.depth*.5-9))<4+padding) return true;
    }
    if (!nearby?.water.length) return false;
    if (!nearby.water.some(({a,b})=>segment2(x,y,a,b)<(DEEP_WATER_RADIUS+padding)**2)) return false;
    return !crossings.some(crossing=>within(crossing,x,y,padding*.70));
  }
  function surfaceAt(x,y) {
    if (BRIDGE_DATA.some(bridge=>within(bridge,x,y))) return "bridge";
    if (wetDistance(x,y)<DEEP_WATER_RADIUS**2) return FORDS.some(ford=>within(ford,x,y))?"ford":"deep";
    return "land";
  }
  function clear(a,b,padding) {
    const steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/13);
    for (let i=1;i<=steps;i++) {
      const t=i/steps;
      if (blocked(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,padding)) return false;
    }
    return true;
  }
  return {blocked, surfaceAt, clear, world, within, stones, trees, wetDistance};
}

function makeNavigation() {
  const step=32,cols=Math.floor(WIDTH/step)+1,rows=Math.floor(HEIGHT/step)+1;
  const points=Array.from({length:cols*rows},(_,i)=>({x:i%cols*step,y:Math.floor(i/cols)*step}));
  const grids=new Map(),adjacent=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function grid(padding) {
    if (grids.has(padding)) return grids.get(padding);
    const open=points.map(p=>!Landscape.blocked(p.x,p.y,padding));
    const links=points.map((p,i)=>{
      if (!open[i]) return [];
      return adjacent.flatMap(([dx,dy])=>{
        const x=i%cols+dx,y=Math.floor(i/cols)+dy;
        const j=y*cols+x;
        if (x<0||x>=cols||y<0||y>=rows||!open[j]||!Landscape.clear(p,points[j],padding)) return [];
        const water=Landscape.surfaceAt(points[j].x,points[j].y)==="ford";
        return [{j,cost:(dx&&dy?Math.SQRT2:1)*(water?1.32:1)}];
      });
    });
    grids.set(padding,{open,links});
    return grids.get(padding);
  }
  function nearest(p,open,padding,connect=false) {
    const cx=Math.round(p.x/step),cy=Math.round(p.y/step);
    let best=-1,limit=Infinity;
    for (let d=0;d<=4;d++) {
      for (let y=Math.max(0,cy-d);y<=Math.min(rows-1,cy+d);y++) {
        for (let x=Math.max(0,cx-d);x<=Math.min(cols-1,cx+d);x++) {
          if (Math.max(Math.abs(x-cx),Math.abs(y-cy))!==d) continue;
          const i=y*cols+x;
          if (!open[i]) continue;
          const distance=dist(p,points[i]);
          if (distance>=limit || (connect&&!Landscape.clear(p,points[i],padding))) continue;
          best=i;limit=distance;
        }
      }
      if (best>=0 && limit<(d+.45)*step) break;
    }
    return best;
  }
  function standingPoint(p,padding) {
    if (!Landscape.blocked(p.x,p.y,padding)) return p;
    const i=nearest(p,grid(padding).open,padding);
    return points[i]??p;
  }
  function route(from,to,padding) {
    if (Landscape.clear(from,to,padding)) return [to];
    const {open,links}=grid(padding);
    const start=nearest(from,open,padding,true),goal=nearest(to,open,padding);
    if (start<0 || goal<0) return [];
    const bestCosts=new Float32Array(points.length).fill(Infinity);
    const parent=new Int32Array(points.length).fill(-1);
    const visited=new Uint8Array(points.length),heap=[];
    function push(node) {
      let i=heap.length;
      while (i>0) {
        const parent=(i-1)>>1;
        if (heap[parent].f<=node.f) break;
        heap[i]=heap[parent];i=parent;
      }
      heap[i]=node;
    }
    function pop() {
      const first=heap[0],last=heap.pop();
      if (!heap.length) return first;
      let i=0;
      while (i*2+1<heap.length) {
        let child=i*2+1;
        if (child+1<heap.length && heap[child+1].f<heap[child].f) child++;
        if (heap[child].f>=last.f) break;
        heap[i]=heap[child];i=child;
      }
      heap[i]=last;
      return first;
    }
    bestCosts[start]=0;
    push({i:start,f:dist(points[start],points[goal])/step});
    while (heap.length) {
      const {i}=pop();
      if (visited[i]) continue;
      if (i===goal) break;
      visited[i]=1;
      for (const {j,cost} of links[i]) {
        const total=bestCosts[i]+cost;
        if (visited[j]||total>=bestCosts[j]-.0001) continue;
        bestCosts[j]=total;parent[j]=i;
        push({i:j,f:total+dist(points[j],points[goal])/step});
      }
    }
    if (!Number.isFinite(bestCosts[goal])) return [];
    const path=[];
    for (let i=goal;i>=0;i=parent[i]) path.push(points[i]);
    path.reverse();
    if (!Landscape.blocked(to.x,to.y,padding) && Landscape.clear(points[goal],to,padding)) path.push(to);
    const smoothed=[];
    let anchor=from;
    for (let i=0;i<path.length;i++) {
      let end=i;
      while (end+1<path.length && Landscape.clear(anchor,path[end+1],padding)) end++;
      smoothed.push(path[end]);anchor=path[end];i=end;
    }
    return smoothed;
  }
  function restrictPoint(from,to,padding) {
    if (!Landscape.blocked(to.x,to.y,padding)) return to;
    const {open}=grid(padding);
    const i=nearest(to,open,padding);
    if (i<0) return from;
    return points[i];
  }
  return {route,standingPoint,restrictPoint};
}

let Landscape,Navigation;
function resetNavigation() {
  Landscape=makeLandscape();
  Navigation=makeNavigation();
}
resetNavigation();

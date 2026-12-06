// Built from the browser's combat rules. These presentation hooks have no server side effects.
const silent=()=>{};
const $=()=>({classList:{add:silent,remove:silent}});
const sound=silent;
const Arena3D={PITCH_SIN:.78};
const input={stickX:0,stickY:0,attackId:null,attackMode:"free"};
const desktop={move:null,attackKey:null};
let state;
loadArena(DUEL_ARENA);
resetNavigation();

function createMatch(picks) {
  const fighters=picks.map((pick,team)=>Object.assign(hero(pick,team,true,1,0),{id:team+1,arrivalUntil:1.4}));
  const bases=fighters.map(({team})=>Object.assign(structure(team,1),{id:team+3,hp:2400,maxHp:2400}));
  const towers=fighters.flatMap(({team})=>[1,2].map(tier=>Object.assign(structure(team,1,tier),
    {id:5+team*2+tier,hp:tier===1?1200:1400,maxHp:tier===1?1200:1400})));
  return {authoritative:true,lanes:[1],p:fighters[0],heroes:fighters,bases,towers,camps:[],units:[...fighters,...bases,...towers],
    buffs:[{fury:0,siege:0},{fury:0,siege:0}],minions:[],projectiles:[],bursts:[],wards:[],fx:[],nextUnit:20,
    time:0,noTargetUntil:0,wave:0,nextWave:8,scores:[0,0],phase:"playing",difficulty:"normal",visionAt:0};
}
function shopForBot() {}
function endOnline(winner,reason) {
  if (state.phase==="ended") return;
  state.phase="ended";
  state.result={winner,reason};
}
function purchaseGear(unit,branch,selling) {
  if (!branch || (isAlive(unit)&&!home(unit))) return;
  if (selling) {
    const refund=sellValue(unit,branch);
    if (refund) {unit.gold+=refund;setGear(unit,branch,0);}
    return;
  }
  const cost=buyCost(unit,branch);
  if (cost===null || unit.gold<cost) return;
  unit.gold-=cost;
  setGear(unit,branch,(unit.gear[branch.key]||0)+1);
}

let commands;
function driveOnline(unit,dt) {
  state.p=unit;
  const player=commands[unit.team];
  const active=state.clock-player.seen<=750;
  const incoming=active?player.input:null;
  input.stickX=incoming?.x||0;input.stickY=incoming?.y||0;
  input.attackId=incoming?.hold?1:null;
  input.attackMode=incoming?.hold||"free";
  desktop.move=active?unit.goal:null;
  if (player.actions.length) {
    for (const action of player.actions.splice(0)) {
      if (action.kind==="buy" || action.kind==="sell") {
        purchaseGear(unit,GEAR_BY_KEY[action.key],action.kind==="sell");
        continue;
      }
      if (!isAlive(unit)) continue;
      const target=(action.id==null)?null:state.units.find(candidate=>candidate.id===action.id);
      const enemy=canTarget(target,unit.team)&&seen(target,unit.team);
      switch (action.kind) {
        case "move":
          unit.order=unit.target=null;
          desktop.move=Navigation.restrictPoint(unit,action.point,footClearance(unit));
          cancelRecall(unit);
          break;
        case "stop":
          desktop.move=unit.order=null;
          break;
        case "lock":
          unit.target=enemy?target:null;
          break;
        case "target":
          if (!enemy) break;
          desktop.move=null;unit.target=target;
          unit.order={target,until:state.time+780,mode:"free",persistent:true};
          cancelRecall(unit);
          break;
        case "attack":
          desktop.move=null;
          startAttack(action.mode);
          break;
        case "cast":
          cast(unit,action.key,action.point||playerAim(action.key));
          break;
        case "recall":
          desktop.move=null;
          recall();
          break;
        case "ward":
          placeWard();
          break;
      }
    }
  }
  if (active && isAlive(unit)) updatePlayer(unit,dt);
  else {
    unit.order=null;
    if (isAlive(unit) && unit.recall>0) updatePlayer(unit,dt);
  }
  unit.goal=desktop.move||null;
}
function tickMatch(match,players,now,seconds) {
  state=match;commands=players;state.clock=now;
  for (let left=seconds;left>1e-7 && state.phase==="playing";) {
    const dt=Math.min(.025,left);
    update(dt);left-=dt;
  }
  state.p=state.heroes[0];
  if (state.phase!=="playing") return;
  const absent=players.map(player=>now-player.seen>45000);
  if (state.time>22 && absent.some(Boolean)) endOnline(absent[0]===absent[1]?null:absent[0]?1:0,"disconnect");
  else if (state.time>=780) {
    const total=state.bases.map((core,team)=>core.hp/core.maxHp*100+
      state.towers.filter(tower=>tower.team===team).reduce((sum,tower)=>sum+tower.hp/tower.maxHp*15,0)+state.scores[team]*3);
    endOnline(total[0]===total[1]?null:total[0]>total[1]?0:1,"time");
  }
}

// Persist shared references (projectile targets, one-hit sets, etc.) across stateless requests.
function packMatch(root) {
  const objects=[], ids=new Map();
  function visit(value) {
    if (value===null || typeof value!=="object") return Number.isFinite(value)||typeof value!=="number"?value:null;
    if (ids.has(value)) return ["@",ids.get(value)];
    const id=objects.length;
    ids.set(value,id);objects.push(null);
    if (value instanceof Map) objects[id]=["M",[...value].map(([k,v])=>[visit(k),visit(v)])];
    else if (value instanceof Set) objects[id]=["S",[...value].map(visit)];
    else if (Array.isArray(value)) objects[id]=["A",value.map(visit)];
    else objects[id]=["O",Object.fromEntries(Object.entries(value).filter(([k])=>k!=="spec" && k!=="route").map(([k,v])=>[k,visit(v)]))];
    return ["@",id];
  }
  visit(root);
  return objects;
}
function unpackMatch(objects) {
  const items=objects.map(([kind])=>kind==="M"?new Map():kind==="S"?new Set():kind==="A"?[]:{});
  const read=value=>Array.isArray(value)&&value[0]==="@"?items[value[1]]:value;
  objects.forEach(([kind,data],i)=>{
    const item=items[i];
    if (kind==="M") for (const [k,v] of data) item.set(read(k),read(v));
    else if (kind==="S") for (const value of data) item.add(read(value));
    else if (kind==="A") item.push(...data.map(read));
    else {
      for (const [key,value] of Object.entries(data)) item[key]=read(value);
      if (item.kind==="hero") item.spec=HEROES[item.index];
      if (item.kind==="minion") item.route=item.team===0?LANES[1]:[...LANES[1]].reverse();
    }
  });
  return items[0];
}
const rounded=n=>Math.round(n*100)/100;
function viewOfMatch(match,seat,ended=false) {
  state=match;
  const units=match.units.filter(unit=>unit.team===seat||seen(unit,seat)||(ended&&unit.kind==="hero"));
  const own=match.heroes[seat];
  return {
    cover:brushCover(own,match.time),
    time:rounded(match.time),wave:match.wave,scores:match.scores,buffs:match.buffs,result:match.result??null,
    target:seen(own.target,seat)?own.target.id:null,heroes:match.heroes.map(({id,index,team,level,stats,nickname})=>({id,index,team,level,stats,nickname})),order:own.order?.mode??null,
    events:match.combatEvents?.filter(event=>match.time-event.at<4.5),
    units:units.map(u=>{
      const value={id:u.id,kind:u.kind,team:u.team,x:rounded(u.x),y:rounded(u.y),hp:rounded(u.hp),maxHp:u.maxHp,r:u.r,
        face:rounded(u.face||0),walk:rounded(u.walk||0),flash:u.flash,arrivalUntil:u.arrivalUntil,recall:u.recall,tier:u.tier,lane:u.lane,
        name:u.name,index:u.index,level:u.level,extra:u.extra,ranged:u.ranged,shield:u.shield,rapid:u.rapid,range:u.range,
        frost:u.frost?{until:u.frost.until}:null,seedMark:u.seedMark?{until:u.seedMark.until}:null,
        windup:u.windup?{time:u.windup.time}:null,lastTarget:u.lastTarget?.id??null};
      if (u===own) Object.assign(value,{cd:u.cd,stats:u.stats,damagedUntil:u.damagedUntil,xp:u.xp,gold:u.gold,wardAt:u.wardAt,respawn:u.respawn,bonuses:u.bonuses,gear:u.gear,
        heat:u.heat,heatUntil:u.heatUntil,focusHits:u.focusHits,focusUntil:u.focusUntil,protectAt:u.protectAt,slow:u.slow,root:u.root,haste:u.haste});
      return value;
    }),
    wards:match.wards.filter(ward=>ward.team===seat),
    projectiles:match.projectiles.filter(bolt=>seen(bolt.source,seat) || bolt.target?.team===seat)
      .map(bolt=>({x:bolt.x,y:bolt.y,altitude:bolt.altitude,r:bolt.r,color:bolt.color,dir:bolt.dir,target:bolt.target?.id??null,
        source:{index:bolt.source.index,face:bolt.source.face}})),
    bursts:match.bursts.filter(burst=>seen(burst.unit,seat)||distance(own,burst.center)<burst.radius+125)
      .map(burst=>({at:burst.at,center:burst.center,radius:burst.radius,color:burst.color,unit:{team:burst.unit.team,visible:true}})),
    fx:match.fx.filter(fx=>distance(own,fx)<755).slice(-35)
  };
}

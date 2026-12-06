"use strict";

const $ = (id) => document.getElementById(id);
const worldCanvas = $("arena");
const softwareCanvas = $("software-arena");
const overlay = $("world-labels");
const ctx = overlay.getContext("2d");
const mapCanvas = $("minimap");
const mapCtx = mapCanvas.getContext("2d");
const battle = $("battle");
const buttons = [...document.querySelectorAll("[data-skill]")];
const attackButtons = [...document.querySelectorAll("[data-attack]")];
const TAU=Math.PI*2;
const TEAM=["#70ded4","#ff8a78","#d8b579"];
const TEAM_DARK=["#226e68","#954331","#786144"];
const HEROES = [
  {name:"카엘",type:"근접 전사",color:"#ffae71",armor:"#833f29",hp:895,speed:172,range:94,damage:56,attack:1.08,
    trait:["잿불 3중첩","영웅·정글 몬스터에게 기본 공격을 3번 맞히면 다음 화염 베기가 강화되고 체력을 회복합니다.","짧은 사거리. 오래 붙어 싸울수록 유리합니다."],
    skills:{q:["화염 베기",6.0,"전방을 벱니다. 잿불이 최대일 때 영웅·몬스터에 추가 피해와 회복을 얻습니다."],w:["불씨 방벽",14,"짧게 보호막을 얻으며 자신의 둔화를 풉니다."],e:["잔불 돌진",12,"돌진하고 도착 지점의 적을 둔화시킵니다."],r:["잿불 폭발",48,"잠시 후 주변을 폭발시키고, 적 영웅을 맞히면 잿불이 가득 찹니다."]}},
  {name:"리엔",type:"제어 마법사",color:"#a3caff",armor:"#465b8f",hp:704,speed:157,range:203,damage:41,attack:1.20,
    trait:["서리 파쇄","얼음 송곳이 남긴 서리 표식을 빙결진으로 깨뜨리면 추가 피해를 주고 더 오래 속박합니다.","이동기가 없습니다. 빙결진이 빗나가면 접근에 취약합니다."],
    skills:{q:["얼음 송곳",7,"적을 관통하는 얼음이 이동을 늦추고 적 영웅과 몬스터에게 서리 표식을 남깁니다."],w:["서리 방벽",16,"얇은 보호막을 얻고 가까운 적의 이동 속도를 낮춥니다."],e:["빙결진",12,"예고 후 지정 위치를 얼립니다. 서리 표식이 있는 적을 오래 속박합니다."],r:["백야 폭풍",52,"예고 범위 안에 3번의 눈보라가 순서대로 몰아칩니다."]}},
  {name:"베른",type:"원거리 사수",color:"#b2e2a0",armor:"#477343",hp:672,speed:164,range:237,damage:46,attack:.96,
    trait:["빈틈 사격","같은 영웅·몬스터에게 기본 공격 3회 적중 시 최대 체력 4%의 추가 피해를 줍니다.","체력이 낮습니다. 거리를 유지하며 같은 대상을 오래 공격하세요."],
    skills:{q:["쐐기 화살",7,"부채꼴로 화살을 발사합니다. 한 대상에게 한 번 피해를 줍니다."],w:["매의 시야",15,"짧은 시간 공격 속도와 사거리가 늘어납니다."],e:["바람걸음",14,"짧게 도약합니다. 착지 후 다음 공격을 준비합니다."],r:["푸른 유성",50,"멀리 날아가는 관통 화살로 적을 둔화시킵니다."]}},
  {name:"모라",type:"전열 수호자",color:"#dbb9f4",armor:"#655077",hp:1015,speed:153,range:89,damage:43,attack:1.19,
    trait:["대신 막기","가까운 아군 영웅이 적 영웅에게 맞으면 그 일격을 일부 흡수합니다. 재사용 10초.","화력이 낮습니다. 아군 곁에서 싸우고 공격을 받아내세요."],
    skills:{q:["지층 파쇄",8,"전방 지면을 찍어 적을 둔화시킵니다."],w:["광맥 수호",14,"자신과 가장 위급한 가까운 아군에게 보호막을 씌웁니다."],e:["성벽 돌진",15,"방패를 들고 돌진해 도착 지점의 적을 잠시 속박합니다."],r:["황혼 성채",51,"주변 아군에게 강한 보호막을 주고, 가까운 적의 이동을 방해합니다."]}},
  {name:"오린",type:"회복 지원가",color:"#9ee8df",armor:"#34615f",hp:747,speed:168,range:174,damage:37,attack:1.20,
    trait:["정령의 씨앗","정령의 창을 맞은 적 영웅을 다른 아군 영웅이 때리면, 그 아군의 체력을 회복합니다.","혼자서는 화력이 낮습니다. 씨앗과 회복 구역을 아군과 함께 쓰세요."],
    skills:{q:["정령의 창",7.5,"원거리 정령창으로 적 영웅에게 회복 씨앗을 심습니다."],w:["깊은 숨",15,"자신과 가까운 아군을 회복합니다. 위급한 아군일수록 더 많이 회복합니다."],e:["이끼 고리",13,"지정 지점에 잠시 후 피어나는 덩굴이 적을 속박합니다."],r:["숲의 맥동",51,"일정 시간 지정 구역의 아군을 세 차례 회복하고, 적을 약하게 둔화시킵니다."]}}
];
const UNLOCK={q:1,w:2,e:3,r:ULT_LEVEL};
const SUGGESTED_LANES=[-1,1,2,0,2];
const AIMS=[
  {q:["cone",151],w:["self",0],e:["dash",141,82],r:["self",173]},
  {q:["line",436],w:["self",117],e:["zone",340,86],r:["zone",394,143]},
  {q:["fan",355],w:["self",0],e:["dash",148,19],r:["line",703]},
  {q:["impact",94,62],w:["self",270],e:["dash",125,80],r:["self",192]},
  {q:["line",397],w:["self",216],e:["zone",305,83],r:["zone",375,153]}
];
const input={stickId:null,stickOrigin:null,stickStart:null,stickRadius:0,stickMoved:false,stickX:0,stickY:0,attackId:null,attackMode:"free",aim:null};
const surface = { width:0, height:0, dpr:1, zoom:1 };
const camera = { x:0, y:0 };
let renderer;
let selection = 0;
let state = null;
let audioContext;
let muted = true;
let previous = performance.now();
let terrain;
let miniTerrain;
let lastArena=null;
const desktop={aim:null,pointer:null,move:null,attackKey:null};
const preferMouse=window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches;
function controls(mode) {battle.dataset.controls=mode;}
controls(preferMouse?"desktop":"touch");

const clamp = (value,min,max) => Math.max(min, Math.min(max,value));
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const angleTo = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
const fraction = (unit) => clamp(unit.hp / unit.maxHp,0,1);
const scale = (unit) => 1 + (unit.level-1)*.052;
const xpNeeded = (level) => 45 + (level-1)*14;
const isAlive = (unit) => unit && unit.hp > 0;
const point = (x,y) => ({x,y});
function percent(id,value) { $(id).style.width = (value*100).toFixed(1)+"%"; }

function hero(index,team,player,lane,slot) {
  const spec=HEROES[index];
  const unit={
    kind:"hero",spec,index,team,player,lane,front:lane<0?1:lane,slot,hp:spec.hp,maxHp:spec.hp,r:21,face:team===0?0:Math.PI,
    level:1,xp:0,gold:160,stats:{kills:0,deaths:0,assists:0,farm:0,damage:0,support:0},cd:{q:0,w:0,e:0,r:0},atk:0,windup:null,respawn:0,
    shield:0,shieldTime:0,slow:0,root:0,haste:0,rapid:0,flash:0,walk:0,target:null,order:null,recall:0,dealtBy:new Map(),
    heat:0,heatUntil:0,focusHits:0,focusUntil:0,protectAt:0,
    gear:{},bonuses:Object.fromEntries(Object.keys(GEAR_STATS).map(stat=>[stat,0])),retreat:false,decision:.4+slot*.17,aggroUntil:0,guardUntil:0,wardAt:0
  };
  placeHome(unit);
  return unit;
}
function structure(team,lane,tier=0) {
  const core=tier===0;
  const position=core?BASES[team]:LANES[lane][TOWER_NODES[lane][team][tier-1]];
  const hp=core?2900:tier===1?1670:1930;
  return {kind:core?"core":"tower",name:core?"코어":tier===1?"외곽 포탑":"내곽 포탑",
    team,lane,tier,x:position.x,y:position.y,r:core?53:34,hp,maxHp:hp,atk:0,flash:0,streak:0,lastTarget:null};
}
function loadBattleArena(arena) {
  if (arena!==currentArena) {
    renderer?.dispose?.();
    renderer=terrain=miniTerrain=null;
    loadArena(arena);
    resetNavigation();
  }
  return Boolean(renderer || prepareRenderer());
}
function startBattle(arena) {
  lastArena=arena;
  clearInput();
  const level=$("difficulty").value;
  const laneChoice=$("start-lane").value;
  const lane=laneChoice==="auto"?SUGGESTED_LANES[selection]:Number(laneChoice);
  const slots=[...SUGGESTED_LANES];
  if (slots[selection]!==lane) {
    const switchWith=slots.indexOf(lane);
    [slots[selection],slots[switchWith]]=[slots[switchWith],slots[selection]];
  }
  const p=hero(selection,0,true,lane,0);
  p.nickname=PlayerProfile.nickname();
  const allies=HEROES.map((_,index)=>index).filter((index)=>index!==selection)
    .map((index,slot)=>hero(index,0,false,slots[index],slot+1));
  const enemies=[0,1,2,3,4].map((index)=>hero(index,1,false,SUGGESTED_LANES[index],index));
  const bases=[structure(0,0),structure(1,0)];
  const towers=[];
  for (let team=0;team<2;team++) {
    for (let route=0;route<LANES.length;route++) {
      for (let tier=1;tier<=2;tier++) towers.push(structure(team,route,tier));
    }
  }
  const camps=CAMP_LAYOUT.map((camp)=>({...camp,kind:"monster",team:2,hp:0,maxHp:camp.hp,spawnAt:camp.wake,ax:camp.x,ay:camp.y,
    atk:0,walk:0,face:0,flash:0,slow:0,root:0,lastHit:-Infinity,target:null,visible:false}));
  state={p,heroes:[p,...allies,...enemies],towers,bases,camps,units:[p,...allies,...enemies,...towers,...bases,...camps],
    minions:[],wards:[],projectiles:[],fx:[],bursts:[],buffs:[{fury:0,siege:0},{fury:0,siege:0}],
    time:0,nextWave:FIRST_WAVE,wave:0,scores:[0,0],phase:"playing",difficulty:level,toasts:0,noTargetUntil:0,uiAt:0,visionAt:0};
  for (const ally of [p,...allies]) ally.arrivalUntil=2;
  showBattleUI(arena);
  updateVision();
  toast(lane<0?"첫 정글 몬스터는 00:24에 나타나요.":LANE_NAMES[lane]+" · 첫 미니언은 00:10에 출발합니다.",5);
}
function showBattleUI(arena) {
  const {p,camps}=state;
  $("end-dialog").close();
  $("pause-dialog").close();
  closeShop();
  $("respawn").hidden=true;
  $("lobby").hidden=true;
  battle.hidden=false;
  $("combat-feed").replaceChildren();
  MatchShow.reset();
  GameAudio.scene("battle");
  battle.classList.remove("battle-arrival");
  void battle.offsetWidth;
  battle.classList.add("battle-arrival");
  $("stick-hint").hidden=false;
  battle.setAttribute("aria-label",arena.name+" 전장");
  battle.dataset.arena=arena.id;
  const matchBanner=$("arena-banner");
  matchBanner.style.setProperty("--arena-ink",arena.ink);
  $("arena-name").textContent=arena.name;
  $("arena-rule").textContent=arena.objective;
  matchBanner.hidden=false;
  matchBanner.classList.remove("banner-in");
  // Restart the arrival animation even when restarting a match.
  void matchBanner.offsetWidth;
  matchBanner.classList.add("banner-in");
  $("map-title").textContent=arena.name;
  for (const camp of camps.filter(c=>c.buff)) $("map-"+camp.buff).textContent=(camp.buff==="fury"?"◆ ":"◈ ")+camp.name;
  $("ford-legend").hidden=FORDS.length===0;
  $("network-status").hidden=!state.network;
  $("pause").setAttribute("aria-label",state.network?"경기 메뉴":"일시정지");
  $("pause-title").textContent=state.network?"경기 메뉴":"일시정지";
  $("quit").textContent=state.network?"기권하고 로비로":"로비로 돌아가기";
  for (const extra of ["map-fury","map-siege","epic-fury","epic-siege"]) (extra.startsWith("map")?$(extra):$(extra).parentElement).classList.toggle("duel-hide",Boolean(state.network));
  $("map-wrap").classList.remove("expanded");
  $("map-toggle").setAttribute("aria-expanded","false");
  $("map-toggle").setAttribute("aria-label","전술 지도 확대");
  window.scrollTo(0,0);
  resize();
  centerCamera(1);
  $("player-name").textContent=unitName(p);
  $("player-name").title=p.spec.name;
  $("player-portrait").className="mini-portrait portrait-"+p.index;
  battle.dataset.hero=String(p.index);
  for (const button of buttons) {
    const [name,,desc]=p.spec.skills[button.dataset.skill];
    button.querySelector("small").textContent=name;
    button.title=name+" · "+desc;
    button.setAttribute("aria-label",name);
  }
  updateHud();
}
function spawnWave() {
  state.wave++;
  for (let team=0;team<2;team++) {
    for (const lane of state.lanes||[0,1,2]) {
      const route=team===0?LANES[lane]:[...LANES[lane]].reverse();
      const reinforced=state.buffs[team].siege>state.time;
      const count=state.wave%3===0||reinforced||state.time>=540?5:4;
      for (let i=0;i<count;i++) {
        const extra=i===4;
        const ranged=i>=2;
        const offset=(i%3-1)*26;
        const progress=.034+(count-i)*.035;
        const x=route[0].x+(route[1].x-route[0].x)*progress;
        const y=route[0].y+(route[1].y-route[0].y)*progress+offset;
        const hp=((extra?350:ranged?158:216)+Math.min(310,state.wave*10))*(reinforced?1.26:1);
        const minion={kind:"minion",name:extra?"공성 미니언":ranged?"원거리 미니언":"근접 미니언",team,lane,x,y,r:extra?16:11,
          hp,maxHp:hp,ranged,extra,offset,route,node:1,atk:i*.10,range:extra?189:ranged?138:40,
          damage:((extra?34:ranged?17:20)+Math.min(26,state.wave*1.65))*(reinforced?1.18:1)*.90,speed:extra?108:114,
          face:team===0?0:Math.PI,flash:0,slow:0,root:0,walk:0};
        if (state.authoritative) minion.id=state.nextUnit++;
        const spawn=Navigation.standingPoint(minion,footClearance(minion));
        minion.x=spawn.x; minion.y=spawn.y;
        state.minions.push(minion);
        state.units.push(minion);
      }
    }
  }
  state.nextWave=FIRST_WAVE+state.wave*WAVE_INTERVAL;
}
function toast(message,seconds=2.7) {
  if (state.authoritative) return;
  $("toast").textContent = message;
  $("toast").classList.add("visible");
  state.toasts = state.time+seconds;
}
function heal(unit,amount,source=null) {
  const restored=Math.max(0,Math.min(unit.maxHp-unit.hp,amount));
  unit.hp+=restored;
  if (source && source!==unit) source.stats.support+=restored;
}
function baseShield(unit) {
  if (unit.kind==="tower" && unit.tier===2) {
    return state.towers.some((tower)=>tower.team===unit.team && tower.lane===unit.lane && tower.tier===1 && isAlive(tower));
  }
  if (unit.kind!=="core") return false;
  return (state.lanes||[0,1,2]).every(lane=>state.towers.some((tower)=>tower.team===unit.team && tower.lane===lane && isAlive(tower)));
}
function hasSiegeWave(unit,team) {
  return state.minions.some((minion)=>minion.team===team && isAlive(minion) && distance(unit,minion)<325);
}
function gainXP(unit,amount) {
  if (unit.kind!=="hero" || unit.level>=12) return;
  unit.xp += amount;
  while (unit.level<12 && unit.xp>=xpNeeded(unit.level)) {
    unit.xp -= xpNeeded(unit.level);
    unit.level++;
    unit.maxHp += 45;
    if (isAlive(unit)) heal(unit,49);
    spark(unit.x,unit.y,unit.spec.color,"ring",55);
    if (unit.player) toast(unit.level===ULT_LEVEL ? "레벨 "+ULT_LEVEL+" · 궁극기가 열렸습니다!" : "레벨 "+unit.level+" 달성");
  }
}
function awardMinion(target,source) {
  const lastHit=source?.kind==="hero" && source.team!==target.team?source:null;
  if (lastHit) {
    const coins=target.extra?78:target.ranged?29:40;
    lastHit.gold+=coins;
    lastHit.stats.farm++;
    if (lastHit.player) {
      spark(target.x,target.y,"#ffd36e","coin",coins);
      const collected=$("shop-open");
      // Replay the pulse for each last hit without relying on a timeout.
      collected.getAnimations?.().forEach(animation=>animation.cancel());
      collected.animate?.([{boxShadow:"inset 0 0 0 1px #ffda76bb",backgroundColor:"#665122"},
        {boxShadow:"inset 0 0 0 1px #ffda7600",backgroundColor:"#66512200"}],{duration:430});
      if (state.time>=(state.nextCoinSound||0)) {
        sound(576,.10,"sine",.031,0,1.12);
        state.nextCoinSound=state.time+.11;
      }
    }
  }
  for (const h of state.heroes) {
    if (h.team===target.team || !isAlive(h) || distance(h,target)>475) continue;
    gainXP(h,target.extra?21:12);
    if (h!==lastHit) h.gold+=7;
  }
}
function unitName(unit) {return unit?.nickname||unit?.spec?.name||unit?.name||"전장";}
function matchMvp(heroes,team) {
  const score=({stats:s})=>s.kills*4+s.assists*2.4-s.deaths*1.5+s.farm*.14+s.damage/380+s.support/260;
  return heroes.filter(unit=>unit.team===team).reduce((best,unit)=>!best||score(unit)>score(best)?unit:best,null);
}
function sendCombatEvent(kind,team,source=null,target=null,lane=null) {
  const actor=unit=>unit?{name:unitName(unit),index:unit.kind==="hero"?unit.index:null}:null;
  const id=(state.combatEventId||0)+1;
  state.combatEventId=id;
  const event={id,at:state.time,kind,team,source:actor(source),target:actor(target),lane};
  if (state.authoritative) {
    (state.combatEvents??=[]).push(event);
    if (state.combatEvents.length>10) state.combatEvents.shift();
  } else MatchShow.event(event);
}
function warnLastTower(tower,hpBefore) {
  if (tower.tier!==2 || !isAlive(tower) || baseShield(tower)) return;
  const lastTeamTower=state.towers.every(other=>other===tower||other.team!==tower.team||!isAlive(other));
  const critical=tower.hp<=tower.maxHp*.30 && hpBefore>tower.maxHp*.30;
  if (critical && !tower.criticalAlert) {
    tower.criticalAlert=true;
    sendCombatEvent(lastTeamTower?"last-critical":"critical",tower.team,null,tower,tower.lane);
  } else if ((lastTeamTower||tower.hp<=tower.maxHp*.65) && !tower.dangerAlert) {
    tower.dangerAlert=true;
    sendCombatEvent(lastTeamTower?"last-danger":"danger",tower.team,null,tower,tower.lane);
  }
}
function awardHero(target,source) {
  const killer = source?.kind==="hero" ? source : [...target.dealtBy].filter(([,time])=>state.time-time<5).at(-1)?.[0];
  const team = 1-target.team;
  if (source?.team<2 || killer) {
    const first=state.scores[0]+state.scores[1]===0;
    state.scores[team]++;
    const multi=killer&&(killer.lastKillAt??-100)>state.time-9?(killer.multi||1)+1:1;
    if (killer) {killer.lastKillAt=state.time;killer.multi=multi;}
    sendCombatEvent(first?"first":multi>=3?"triple":multi===2?"double":"kill",team,killer||source,target);
  } else sendCombatEvent("fall",target.team,source,target);
  if (killer) {
    killer.stats.kills++;
    killer.gold += 90;
    gainXP(killer,35);
  }
  for (const [h,time] of target.dealtBy) {
    if (h===killer || state.time-time>8) continue;
    h.stats.assists++;
    h.gold += 40;
    gainXP(h,19);
  }
  target.dealtBy.clear();
  target.stats.deaths++;
  target.respawn = 7 + Math.min(18,target.level*.80+state.time/55);
  target.windup=null;
  target.revealUntil=0;
  target.order = null;
  target.target = null;
  target.recall = 0;
  target.shield = 0;
  target.rapid = 0;
  target.heat=0;target.focusHits=0;target.focusTarget=null;
  target.frost=null;target.seedMark=null;
  target.retreat = false;
  feedEvent(killer||source,target);
  if (target.player) toast("쓰러졌습니다. 잠시 후 기지에서 부활합니다.");
  else if (killer?.player) toast(target.spec.name+" 처치!  +90 코인");
}
function feedEvent(source,target,custom="") {
  if (state.authoritative) return;
  const panel=$("combat-feed");
  const entry=document.createElement("div");
  entry.className="combat-entry"+(target.team===0?" red":"");
  const addActor=(unit,fallback)=>{
    if (unit?.kind==="hero") {
      const art=document.createElement("i");art.className="mini-portrait portrait-"+unit.index;entry.append(art);
    }
    const label=document.createElement("span");label.textContent=unit?.spec?.name||unit?.name||fallback;entry.append(label);
  };
  if (custom) {
    const title=document.createElement("b");
    title.textContent=(target.team===0?"아군 ":"적 ")+custom;entry.append(title);
  } else {
    addActor(source,"전장");
    const link=document.createElement("b");link.textContent="›";entry.append(link);
    addActor(target,"영웅");
  }
  entry.dataset.until=String(state.time+5);
  panel.prepend(entry);
  if (panel.children.length>3) panel.lastElementChild.remove();
}
function damage(target,amount,source,slow=0,root=0) {
  if (!isAlive(target)) return;
  if (baseShield(target)) {
    if (source?.player && state.time>state.toasts) toast(target.kind==="core"?"한 전선의 적 포탑 두 개를 파괴하세요.":"이 전선의 외곽 포탑을 먼저 파괴하세요.");
    return;
  }
  if (source?.team<2 && (target.kind==="tower" || target.kind==="core")) {
    if (source.kind==="hero" && !hasSiegeWave(target,source.team)) amount*=.12;
    if (target.tier===1 && state.time<100) amount*=.66;
    if (source.kind==="minion") amount*=(source.extra?1.38:1.18)*(1+clamp((state.time-540)/440,0,.62));
  }
  if (target.kind==="monster" && source?.kind==="hero") {
    target.lastHit=state.time;
    target.target=source;
  }
  if (source?.kind==="hero" && target.kind==="hero") {
    if (source.team===1 && state.difficulty==="easy") amount*=.82;
    if (source.team===1 && state.difficulty==="hard") amount*=1.12;
    target.dealtBy.set(source,state.time);
    for (const tower of state.towers) {
      if (tower.team===target.team && isAlive(tower) && distance(tower,source)<315 && distance(tower,target)<340) {
        source.aggroUntil=state.time+2.1;
        source.aggroTower=tower;
      }
    }
  }
  if (target.kind==="hero") {
    if (source?.kind==="minion") amount*=.78;
    amount*=1-(target.bonuses?.guard||0)/100;
    if (arenaBuff(target,"gorge")) amount*=.92;
    if (source?.kind==="hero" && amount>0) {
      const guardian=state.heroes.find(ally=>ally.index===3 && ally!==target && ally.team===target.team &&
        isAlive(ally) && ally.protectAt<=state.time && distance(ally,target)<=178);
      if (guardian) {
        const blocked=Math.min(54,amount*.48);
        amount-=blocked;
        guardian.stats.support+=blocked;
        guardian.protectAt=state.time+10;
        spark(target.x,target.y,guardian.spec.color,"ring",38);
      }
      const seed=target.seedMark;
      if (seed && seed.until>state.time && seed.unit!==source && seed.unit.team===source.team && isAlive(source)) {
        heal(source,Math.min(92,seed.heal),seed.unit);
        if (seed.unit.player || source.player) spark(source.x,source.y,"#b6edb6","ring",36);
        target.seedMark=null;
      }
    }
    if (target.recall>0) cancelRecall(target,true);
  }
  if (target.shield>0) {
    const absorbed=Math.min(target.shield,amount);
    target.shield-=absorbed;
    amount-=absorbed;
    if (target.shieldFrom && target.shieldFrom!==target) target.shieldFrom.stats.support+=absorbed;
  }
  if (source?.kind==="hero" && target.kind==="hero" && source.team!==target.team) source.stats.damage+=Math.min(target.hp,amount);
  const hpBefore=target.hp;
  target.hp = Math.max(0,target.hp-amount);
  if (target.kind==="tower" && amount>0) warnLastTower(target,hpBefore);
  if (source && (source.player || target.player) && amount>0 && (target.kind==="hero" || target.kind==="tower" || target.kind==="monster")) {
    spark(target.x,target.y,source.spec?.color||TEAM[source.team],"impact",target.kind==="tower"?26:20,angleTo(source,target));
    if (target.player) {
      if (state.authoritative) target.damagedUntil=state.time+.29;
      else state.damageFlash=state.time+.29;
    }
  }
  target.flash=.15;
  target.slow = Math.max(target.slow||0,slow);
  target.root = Math.max(target.root||0,root);
  if (source?.player || target.player) {
    if (amount>0) spark(target.x,target.y-(target.kind==="hero"?33:20),target.player?"#ff9a85":"#ffe4ab","text",Math.round(amount));
  }
  if (target.hp>0) return;
  if (target.player && !state.authoritative) clearInput();
  const heavy=target.kind==="tower"||target.kind==="core"||target.buff;
  spark(target.x,target.y,target.color||TEAM[target.team],heavy?"shatter":"burst",target.r*1.9);
  if (target.kind==="minion") awardMinion(target,source);
  if (target.kind==="hero") awardHero(target,source);
  if (target.kind==="tower") {
    for (const h of state.heroes.filter((unit)=>unit.team!==target.team)) { h.gold+=65; gainXP(h,27); }
    toast((target.team===0?"아군":"적")+" 포탑이 파괴되었습니다!");
    feedEvent(source,target,"포탑 파괴");
    sendCombatEvent(target.tier===2?"gate":"tower",target.team,source,target,target.lane);
  }
  if (target.kind==="core") {
    sendCombatEvent("core",target.team,source,target);
    if (state.authoritative) endOnline(1-target.team,"core");
    else finish(target.team!==0);
  }
  if (target.kind==="monster") awardCamp(target,source);
}
function canTarget(unit,team) { return isAlive(unit) && unit.team!==team && !baseShield(unit); }
function arenaBuff(unit,arena) {
  return currentArena.id===arena && state.buffs[unit.team]?.fury>state.time;
}
function skillCooldown(unit,key) {
  return unit.spec.skills[key][1]*(1-unit.bonuses.haste/100);
}
function basicDamage(unit) {
  return (unit.spec.damage+unit.bonuses.damage)*scale(unit)*(arenaBuff(unit,"basin")?1.12:1);
}
function nearest(from,range,filter) {
  let best = null;
  let bestDist = range;
  for (const unit of state.units) {
    if (!filter(unit)) continue;
    const d = distance(from,unit)-unit.r;
    if (d<bestDist) { best=unit; bestDist=d; }
  }
  return best;
}
function attackRange(unit) { return unit.kind==="hero" ? unit.spec.range+(unit.rapid>0?39:0) : unit.range; }
function applyBasic(unit,target,hit) {
  const color=TEAM[unit.team];
  if (attackRange(unit)>110) fireHoming(unit,target,hit,color,unit.kind==="hero"?600:430,true);
  else {
    spark(target.x,target.y,unit.spec?.color||color,"slash",unit.kind==="hero"?42:19,unit.face);
    resolveBasic(unit,target,hit);
  }
  if (unit.player) sound(158,.07,"triangle");
}
function resolveBasic(unit,target,amount) {
  if (target.kind==="hero"||target.kind==="monster") {
    if (unit.index===0 && isAlive(unit)) {
      unit.heat=Math.min(3,(unit.heatUntil>state.time?unit.heat:0)+1);
      unit.heatUntil=state.time+5;
    } else if (unit.index===2 && isAlive(unit)) {
      if (unit.focusTarget!==target || unit.focusUntil<=state.time) unit.focusHits=0;
      unit.focusTarget=target;unit.focusUntil=state.time+4.5;
      if (++unit.focusHits===3) {
        unit.focusHits=0;
        amount+=Math.min(76,target.maxHp*.04);
        spark(target.x,target.y,unit.spec.color,"impact",28,unit.face);
      }
    }
  }
  damage(target,amount,unit);
}
function attack(unit,target) {
  if (!isAlive(unit) || unit.atk>0 || unit.windup || !canTarget(target,unit.team) ||
    distance(unit,target)>attackRange(unit)+target.r+4) return false;
  unit.face=angleTo(unit,target);
  unit.atk=unit.kind==="hero"?unit.spec.attack*(unit.rapid>0?.70:1)/(1+unit.bonuses.tempo/100):unit.ranged?1.32:1.19;
  if (unit.kind==="hero") {
    unit.revealUntil=state.time+1.35;
    unit.windup={target,time:unit.rapid>0?.13:.21,hit:basicDamage(unit)};
  } else applyBasic(unit,target,unit.damage);
  return true;
}
function advanceBasic(unit,dt) {
  if (!unit.windup) return;
  unit.windup.time-=dt;
  if (unit.windup.time>0) return;
  const {target,hit}=unit.windup;
  unit.windup=null;
  if (canTarget(target,unit.team) && distance(unit,target)<attackRange(unit)+target.r+38) applyBasic(unit,target,hit);
}
function fireHoming(unit,target,amount,color,speed,basic=false) {
  state.projectiles.push({ x:unit.x,y:unit.y,altitude:unit.kind==="core"?105:unit.kind==="tower"?70:unit.kind==="hero"?27:18,source:unit,target,amount,color,speed,basic,r:unit.kind==="tower"?6:3.5,life:1.8,hits:new Set() });
}
function fireSkill(unit,dir,speed,range,amount,r,color,slow=0,trait=null,hits=new Set()) {
  state.projectiles.push({x:unit.x+Math.cos(dir)*18,y:unit.y+Math.sin(dir)*18,altitude:26,source:unit,dir,speed,amount,color,r,slow,trait,life:range/speed,hits});
}
function spark(x,y,color,type,size,rotation=0) {
  const life = {text:.66,coin:.93,ring:.45,burst:.58,slash:.32,dash:.36,zone:.82,marker:.57,
    splash:.42,impact:.33,ultimate:1.05,shatter:1.4}[type];
  state.fx.push({x,y,color,type,size,rotation,ttl:life,life,seed:Math.random()*TAU});
}
function area(source,center,radius,amount,color,slow=0,root=0,fracture=false) {
  spark(center.x,center.y,color,"zone",radius);
  for (const unit of state.units) {
    if (canTarget(unit,source.team) && distance(center,unit)<radius+unit.r*.45) {
      const marked=fracture && unit.frost?.unit===source && unit.frost.until>state.time;
      if (marked) unit.frost=null;
      damage(unit,amount*(marked?1.55:1)*(unit.kind==="tower"||unit.kind==="core"?.66:1),source,slow,root+(marked?.6:0));
      if (marked) spark(unit.x,unit.y,color,"impact",30,angleTo(center,unit));
    }
  }
}
function skillPoint(unit,desired,maxRange,direction,minimum=0) {
  const d = clamp(distance(unit,desired),minimum,maxRange);
  return point(clamp(unit.x+Math.cos(direction)*d,47,WIDTH-47),clamp(unit.y+Math.sin(direction)*d,47,HEIGHT-47));
}
function nearbyAllies(unit,range) {
  return state.heroes.filter((ally)=>isAlive(ally) && ally.team===unit.team && distance(unit,ally)<=range);
}
function grantShield(unit,amount,color,source=unit) {
  if (amount>=unit.shield) {
    unit.shield=amount;
    unit.shieldFrom=source;
  }
  unit.shieldTime=3.4;
  spark(unit.x,unit.y,color,"ring",45);
}
function cast(unit,key,aim) {
  if (state.phase!=="playing" || !isAlive(unit) || unit.cd[key]>0 || unit.level<UNLOCK[key]) return false;
  if (key==="e" && unit.root>0 && AIMS[unit.index].e[0]==="dash") return false;
  cancelRecall(unit);
  unit.cd[key]=skillCooldown(unit,key);
  if (key!=="w") unit.revealUntil=state.time+1.35;
  const direction=distance(unit,aim)>7?angleTo(unit,aim):unit.face;
  if (key!=="w") unit.face=direction;
  const power=scale(unit)*(1+unit.bonuses.skill/100)*(arenaBuff(unit,"basin")?1.12:1);
  const color=unit.spec.color;
  const [kind,range,radius]=AIMS[unit.index][key];
  const center=kind==="zone"?skillPoint(unit,aim,range,direction,25):unit;
  if (unit.index===0) {
    if (key==="q") {
      const charged=unit.heat===3 && unit.heatUntil>state.time;
      let connected=false;
      spark(unit.x,unit.y,color,"slash",range,direction);
      for (const target of state.units) {
        if (!canTarget(target,unit.team) || distance(unit,target)>range+target.r) continue;
        if (Math.cos(angleTo(unit,target)-direction)<=.45) continue;
        const eligible=charged && (target.kind==="hero" || target.kind==="monster");
        damage(target,(eligible?127:86)*power,unit);
        connected ||= eligible;
      }
      if (connected) {
        unit.heat=0;heal(unit,Math.min(82,47*power));
        spark(unit.x,unit.y,color,"ring",51);
      }
    } else if (key==="w") {
      grantShield(unit,84*power,color);
      unit.shieldTime=2.25;
      unit.slow=0;
    } else if (key==="e") {
      dash(unit,direction,range);area(unit,unit,radius,55*power,color,.55);
    } else {
      const epicenter=point(unit.x,unit.y);
      queueZone(unit,epicenter,range,.30,152*power,{slow:1.15,ultimate:true,charge:true});
    }
  } else if (unit.index===1) {
    if (key==="q") fireSkill(unit,direction,673,range,74*power,12,color,.95,"frost");
    else if (key==="w") {
      grantShield(unit,69*power,color);unit.shieldTime=2.4;
      area(unit,unit,range,24*power,color,1.2);
    } else if (key==="e") queueZone(unit,center,radius,.30,64*power,{root:.45,fracture:true});
    else for (const delay of [.41,1.01,1.61]) queueZone(unit,center,radius,delay,63*power,{slow:.50,ultimate:delay===.41});
  } else if (unit.index===2) {
    if (key==="q") {
      const hits=new Set();
      for (const spread of [-.23,0,.23]) fireSkill(unit,direction+spread,754,range,63*power,8,color,0,null,hits);
    } else if (key==="w") {
      unit.rapid=3.5;
      spark(unit.x,unit.y,color,"ring",52);
    } else if (key==="e") {
      dash(unit,direction,range);
      unit.atk=Math.min(unit.atk,.29);
    } else {
      fireSkill(unit,direction,850,range,138*power,16,color,1.35);
      spark(unit.x,unit.y,color,"ring",52);
    }
  } else if (unit.index===3) {
    if (key==="q") area(unit,skillPoint(unit,aim,range,direction,79),radius,67*power,color,1.12);
    else if (key==="w") {
      const ally=nearbyAllies(unit,range).filter(other=>other!==unit).sort((a,b)=>fraction(a)-fraction(b))[0];
      grantShield(unit,76*power,color);
      if (ally) grantShield(ally,113*power,color,unit);
    } else if (key==="e") {
      dash(unit,direction,range);area(unit,unit,radius,47*power,color,.35,.70);
    } else {
      for (const ally of nearbyAllies(unit,range)) grantShield(ally,(ally===unit?122:161)*power,color,unit);
      area(unit,unit,range,59*power,color,1.55);
      spark(unit.x,unit.y,color,"ultimate",range);
    }
  } else {
    if (key==="q") fireSkill(unit,direction,630,range,61*power,12,color,0,"seed");
    else if (key==="w") {
      for (const ally of nearbyAllies(unit,range)) {
        heal(ally,(ally===unit?38:68)*power*(fraction(ally)<.40?1.22:1),unit);
        spark(ally.x,ally.y,color,"ring",38);
      }
    } else if (key==="e") queueZone(unit,center,radius,.25,48*power,{root:.88});
    else for (const delay of [.18,.78,1.38]) {
      queueZone(unit,center,radius,delay,21*power,{slow:.40,heal:52*power,ultimate:delay===.18});
    }
  }
  if (unit.player) {
    const tone=[164,548,306,116,392][unit.index];
    const ultimate=key==="r";
    sound(tone,ultimate?.31:.13,unit.index===1||unit.index===4?"sine":"triangle",.049,0,ultimate?.40:.82);
    sound(tone*(unit.index===1?1.88:1.50),ultimate?.30:.13,"sine",.032,ultimate?.085:.028,unit.index===4?1.29:.68);
  }
  return true;
}
function queueZone(unit,center,radius,delay,amount,options) {
  state.bursts.push({at:state.time+delay,unit,center,radius,amount,color:unit.spec.color,...options});
}
function updateProjectiles(dt) {
  for (const p of state.projectiles) {
    p.life-=dt;
    if (p.target) {
      if (!isAlive(p.target)) { p.life=0; continue; }
      const dx=p.target.x-p.x, dy=p.target.y-p.y;
      const dist=Math.hypot(dx,dy);
      if (dist<p.speed*dt+p.target.r*.55) {
        if (p.basic) resolveBasic(p.source,p.target,p.amount);
        else damage(p.target,p.amount,p.source);
        spark(p.target.x,p.target.y,p.color,"burst",13);
        p.life=0;
      } else {
        p.x+=dx/dist*p.speed*dt;
        p.y+=dy/dist*p.speed*dt;
        p.dir=Math.atan2(dy,dx);
        const altitude=p.target.kind==="core"?65:p.target.kind==="tower"?42:p.target.kind==="hero"?25:13;
        p.altitude+=(altitude-p.altitude)*Math.min(1,dt*7);
      }
      continue;
    }
    p.x+=Math.cos(p.dir)*p.speed*dt;
    p.y+=Math.sin(p.dir)*p.speed*dt;
    for (const target of state.units) {
      if (!canTarget(target,p.source.team) || p.hits.has(target) || distance(p,target)>p.r+target.r) continue;
      p.hits.add(target);
      if (p.trait==="frost" && (target.kind==="hero"||target.kind==="monster")) target.frost={unit:p.source,until:state.time+4.5};
      if (p.trait==="seed" && target.kind==="hero") target.seedMark={unit:p.source,until:state.time+4,heal:43*scale(p.source)};
      damage(target,p.amount*(target.kind==="hero"||target.kind==="minion"?1:.48),p.source,p.slow);
      spark(target.x,target.y,p.color,"burst",19);
    }
  }
  state.projectiles=state.projectiles.filter((p)=>p.life>0);
  for (const burst of state.bursts) {
    if (burst.at>state.time) continue;
    const {unit,center,radius,amount,color,slow,root,fracture}=burst;
    if (burst.charge && isAlive(unit) && state.heroes.some(h=>h.team!==unit.team && isAlive(h) && distance(h,center)<=radius+h.r*.45)) {
      unit.heat=3;unit.heatUntil=state.time+5;
    }
    area(unit,center,radius,amount,color,slow,root,fracture);
    if (burst.ultimate) spark(center.x,center.y,color,"ultimate",radius);
    if (burst.heal) for (const ally of nearbyAllies(unit,Infinity)) {
      if (distance(ally,center)>radius) continue;
      heal(ally,burst.heal*(ally===unit?.66:1),unit);spark(ally.x,ally.y,color,"ring",32);
    }
  }
  state.bursts=state.bursts.filter((burst)=>burst.at>state.time);
}

const footClearance=(unit)=>unit.r>45?30:unit.r>17?13:8;
function moveStep(unit,dx,dy) {
  const beforeX=unit.x,beforeY=unit.y;
  const padding=footClearance(unit);
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/6));
  const partX=dx/steps,partY=dy/steps;
  for (let i=0;i<steps;i++) {
    const x=clamp(unit.x+partX,48,WIDTH-48),y=clamp(unit.y+partY,72,HEIGHT-72);
    if (!Landscape.blocked(x,y,padding)) {unit.x=x;unit.y=y;continue;}
    // Keep the unblocked component when the player brushes a wall.
    if (Math.abs(partX)>=Math.abs(partY)) {
      if (!Landscape.blocked(x,unit.y,padding)) unit.x=x;
      else if (!Landscape.blocked(unit.x,y,padding)) unit.y=y;
    } else if (!Landscape.blocked(unit.x,y,padding)) unit.y=y;
    else if (!Landscape.blocked(x,unit.y,padding)) unit.x=x;
  }
  const moved=Math.hypot(unit.x-beforeX,unit.y-beforeY);
  unit.walk+=moved*.08;
  return moved;
}
function moveToward(unit,target,speed,dt) {
  const d=distance(unit,target);
  if (d<2 || unit.root>0) return 0;
  const direction=angleTo(unit,target);
  const wet=Landscape.surfaceAt(unit.x,unit.y)==="ford";
  const delta=Math.min(d,speed*(unit.slow>0?.62:1)*(wet?.74:1)*dt);
  unit.face=direction;
  const moved=moveStep(unit,Math.cos(direction)*delta,Math.sin(direction)*delta);
  if (wet && moved>.07 && unit.kind==="hero" && (unit.nextSplash||0)<state.time) {
    unit.nextSplash=state.time+.19;
    spark(unit.x,unit.y,"#a4e6d6","splash",23,direction);
  }
  return moved;
}
function navigate(unit,target,speed,dt) {
  if (unit.root>0) return;
  const clearance=footClearance(unit);
  let path=unit.travel;
  if (!path || distance(path.goal,target)>48 || path.until<state.time) {
    const waypoints=Navigation.route(unit,target,clearance);
    const direct=waypoints.length===1 && waypoints[0]===target;
    path=unit.travel={goal:point(target.x,target.y),waypoints:waypoints.map(p=>point(p.x,p.y)),next:0,
      direct,until:state.time+(direct?.46:waypoints.length>0?1.45:.62)+(unit.x%17)*.005};
  }
  if (path.direct) {
    if (moveToward(unit,target,speed,dt)<.04 && distance(unit,target)>5) path.until=Math.min(path.until,state.time+.08);
    return;
  }
  while (path.next<path.waypoints.length-1 && distance(unit,path.waypoints[path.next])<4) path.next++;
  const next=path.waypoints[path.next];
  if (next && moveToward(unit,next,speed,dt)<.025 && distance(unit,next)>5) {
    path.until=Math.min(path.until,state.time+.15);
  }
}
function dashDistance(unit,direction,length) {
  const dx=Math.cos(direction),dy=Math.sin(direction),clearance=footClearance(unit);
  const steps=Math.ceil(length/3.25);
  let reached=0;
  for (let i=1;i<=steps;i++) {
    const advance=length*i/steps;
    if (Landscape.blocked(unit.x+dx*advance,unit.y+dy*advance,clearance)) break;
    reached=advance;
  }
  return reached;
}
function dash(unit,direction,length) {
  const origin=point(unit.x,unit.y);
  const trail=dashDistance(unit,direction,length);
  unit.x+=Math.cos(direction)*trail;
  unit.y+=Math.sin(direction)*trail;
  unit.travel=null;
  if (trail>1) spark(origin.x,origin.y,unit.spec.color,"dash",trail,direction);
  if (trail<length-4) spark(unit.x,unit.y,"#efd4a1","impact",30,direction);
  spark(unit.x,unit.y,unit.spec.color,"ring",42);
  unit.order=null;
}
function home(unit) {return distance(unit,BASES[unit.team])<158;}
function cancelRecall(unit,notice=false) {
  if (!unit.recall) return;
  unit.recall=0;
  if (unit.player && notice) toast("피격으로 귀환이 취소되었습니다.",1.5);
}
function recall() {
  if (!state || state.phase!=="playing" || !isAlive(state.p)) return;
  if (state.network) {OnlineDuel.command("recall");return;}
  const p=state.p;
  if (home(p)) { toast("이미 기지에 있습니다.",1.6); return; }
  if (p.recall) { cancelRecall(p); toast("귀환을 취소했습니다.",1.5); return; }
  p.order=null;
  p.target=null;
  desktop.move=null;
  p.recall=RECALL_TIME;
  toast("귀환 중 · 움직이거나 피격되면 취소됩니다.",RECALL_TIME);
}
function placeHome(unit) {
  const base=BASES[unit.team];
  const direction=unit.team===0?1:-1;
  const offsets=[[74,0],[66,-60],[66,61],[38,99],[38,-98]];
  const [x,y]=offsets[unit.slot] || offsets[0];
  unit.travel=null;
  unit.x=base.x+x*direction;
  unit.y=base.y+y;
}
function playerAim(key) {
  const p=state.p;
  const [,range]=AIMS[p.index][key];
  const foe=(u)=>canTarget(u,p.team)&&seen(u);
  const target=foe(p.target)&&distance(p,p.target)<range+95 ? p.target
    : nearest(p,range+25,(u)=>foe(u)&&u.kind==="hero") || nearest(p,range+25,foe);
  const forward=Math.max(75,range*.66);
  return target || point(p.x+Math.cos(p.face)*forward,p.y+Math.sin(p.face)*forward);
}
function castPlayer(key,aim=null) {
  if (state?.phase!=="playing" || !isAlive(state.p)) return;
  if (state.p.level<UNLOCK[key]) { toast(UNLOCK[key]+"레벨부터 사용할 수 있는 스킬입니다.",1.4); return; }
  if (state.network) {OnlineDuel.command("cast",{key,point:aim});return;}
  cast(state.p,key,aim||playerAim(key));
  updateHud();
}
function inAttackRange(p,target) {
  return canTarget(target,p.team) && distance(p,target)<=attackRange(p)+target.r+4;
}
function attackTarget(p,allowChase,mode="free") {
  const range=attackRange(p)+4;
  const filter=(u)=>canTarget(u,p.team) && seen(u);
  const foe=(u)=>filter(u) && (mode==="free" || (mode==="farm"?u.kind==="minion"||u.kind==="monster":u.kind==="tower"||u.kind==="core"));
  const current=p.target;
  if (mode==="free" && foe(current) && (inAttackRange(p,current) || (allowChase && distance(p,current)<range+222))) return current;
  const near=state.units.filter((u)=>foe(u)&&distance(p,u)<range+u.r);
  if (mode==="farm" && near.length) return near.sort((a,b)=>a.hp-b.hp)[0];
  return nearest(p,range,(u)=>foe(u)&&u.kind==="hero") || nearest(p,range,foe)
    || (allowChase?nearest(p,range+140,foe):null);
}
function startAttack(mode="free") {
  if (state?.phase!=="playing" || !isAlive(state.p)) return;
  const p=state.p;
  if (state.network) {OnlineDuel.command("attack",{mode});return;}
  const walking=Math.hypot(input.stickX,input.stickY)>.06;
  const target=attackTarget(p,!walking,mode);
  if (!target) {
    if (state.time>=state.noTargetUntil) {
      toast(mode==="farm"?"근처에 미니언이나 정글 몬스터가 없습니다.":
        mode==="siege"?"근처에 공격할 수 있는 적 포탑이나 코어가 없습니다.":"공격할 적이 가까이 없습니다.",1.3);
      state.noTargetUntil=state.time+1.5;
    }
    return;
  }
  cancelRecall(p);
  if (attack(p,target)) {
    p.order=null;
    return;
  }
  p.order={target,until:state.time+2.6,mode};
  if (!walking && !inAttackRange(p,target)) spark(target.x,target.y,"#ffd68c","marker",27);
}
function updatePlayer(p,dt) {
  const {stickX:dx,stickY:dy}=input;
  const moving=Math.hypot(dx,dy)>.06;
  const speed=p.spec.speed+p.bonuses.speed+(p.haste>0?54:0)+(arenaBuff(p,"frost")?13:0);
  const holding=input.attackId!==null || desktop.attackKey!==null;
  if (moving || holding) cancelRecall(p);
  if (p.recall>0) {
    p.recall-=dt;
    if (p.recall<=0) { p.recall=0; placeHome(p); heal(p,140); toast("기지에 도착했습니다.",1.6); }
    return;
  }
  if (moving) {
    desktop.move=null;
    if (p.order?.persistent) p.order=null;
    const screenDirection=point(p.x+dx*100,p.y+dy*100/Arena3D.PITCH_SIN);
    moveToward(p,screenDirection,speed*Math.min(Math.hypot(dx,dy),1),dt);
  }
  if (!canTarget(p.target,p.team) || !seen(p.target)) p.target=null;
  if (p.order && (!canTarget(p.order.target,p.team) || !seen(p.order.target) || p.order.until<state.time)) p.order=null;
  if (holding && !p.order) {
    const mode=desktop.attackKey!==null?"free":input.attackMode;
    const target=attackTarget(p,!moving,mode);
    if (target) {desktop.move=null;p.order={target,until:state.time+2.6,mode};}
  }
  if (!p.order) {
    if (!moving && desktop.move && distance(p,desktop.move)>5) navigate(p,desktop.move,speed,dt);
    else desktop.move=null;
    return;
  }
  const target=p.order.target;
  if (inAttackRange(p,target)) {
    if (attack(p,target) && !holding && !p.order.persistent) p.order=null;
  } else if (!moving) navigate(p,target,speed,dt);
  else if (holding) {
    const nearby=attackTarget(p,false,desktop.attackKey!==null?"free":input.attackMode);
    if (nearby) attack(p,nearby);
  } else p.order=null;
}
function laneDestination(unit,lane,direction=unit.team===0?1:-1) {
  const route=LANES[lane];
  let index=direction===1?0:route.length-1;
  for (let i=0;i<route.length-1;i++) {
    if ((route[index].x-unit.x)*direction>54) break;
    index+=direction;
  }
  return route[index];
}
function botAbilities(unit,target,dt,allowCombat) {
  unit.decision-=dt;
  if (unit.decision>0 || !target) return;
  unit.decision=.53+Math.random()*.52;
  const dist=distance(unit,target);
  const isChampion=target.kind==="hero";
  const ranges=AIMS[unit.index];
  const [ultimateType,ultimateRange]=ranges.r;
  if (unit.index===4 && allowCombat && isChampion) {
    const injured=nearbyAllies(unit,ultimateRange).filter(ally=>ally!==unit && fraction(ally)<.60);
    if (injured.length && cast(unit,"r",injured.sort((a,b)=>fraction(a)-fraction(b))[0])) return;
  } else if (allowCombat && isChampion && fraction(target)<.72 &&
      dist<(ultimateType==="self"?ultimateRange*.85:ultimateRange*.78) && cast(unit,"r",target)) return;
  const savingAlly=(unit.index===3||unit.index===4) && nearbyAllies(unit,ranges.w[1]).some(ally=>ally!==unit&&fraction(ally)<.63);
  if ((savingAlly||fraction(unit)<.59||(unit.index===2&&allowCombat&&isChampion&&dist<290)) && cast(unit,"w",target)) return;
  if (target.kind==="hero" && !allowCombat) return;
  if (unit.index===1 && target.frost?.unit===unit && target.frost.until>state.time && dist<330 && cast(unit,"e",target)) return;
  if (dist<Math.max(85,ranges.q[1]*.84) && (isChampion||target.kind==="monster"||Math.random()<.54) && cast(unit,"q",target)) return;
  if (isChampion && dist<Math.max(103,ranges.e[1]*.80) && Math.random()<.32) cast(unit,"e",target);
}
function goBotHome(unit,speed,dt) {
  const base=BASES[unit.team];
  const sign=unit.team===0?1:-1;
  const near=(unit.x-base.x)*sign<205;
  const target=unit.lane<0||near?base:laneDestination(unit,unit.lane,-sign);
  navigate(unit,target,speed,dt);
}
function jungleBot(unit,speed,dt) {
  const teammate=unit.team;
  const competing=state.camps.filter((camp)=>isAlive(camp)&&camp.buff&&state.time>camp.wake+8&&
    state.heroes.some((ally)=>ally.team===teammate&&ally!==unit&&isAlive(ally)&&distance(ally,camp)<470));
  const camp=competing[0] || nearest(unit,1600,(u)=>u.kind==="monster"&&isAlive(u)&&u.teamSide===teammate);
  if (!camp) return false;
  const dist=distance(unit,camp);
  if (dist>attackRange(unit)+camp.r) navigate(unit,camp,speed,dt);
  else {
    attack(unit,camp);
    botAbilities(unit,camp,dt,true);
  }
  return true;
}
function updateBot(unit,dt) {
  const sign=unit.team===0?1:-1;
  const speed=(unit.spec.speed+unit.bonuses.speed)*.94+(unit.haste>0?39:0)+(arenaBuff(unit,"frost")?13:0);
  const ownTower=state.towers.find((tower)=>tower.team===unit.team&&tower.lane===unit.front&&isAlive(tower));
  const hostile=(u)=>canTarget(u,unit.team)&&u.team<2;
  const nearbyChampion=nearest(unit,262,(u)=>hostile(u)&&u.kind==="hero");
  unit.retreat=unit.retreat?fraction(unit)<.91:fraction(unit)<(nearbyChampion?.27:.39);
  if (unit.retreat) {
    if (nearbyChampion && unit.cd.w<=0) cast(unit,"w",nearbyChampion);
    if (!home(unit)) goBotHome(unit,speed,dt);
    return;
  }
  if (unit.lane<0 && state.time<CAMP_LAYOUT[0].wake) {
    const first=state.camps.find((camp)=>camp.teamSide===unit.team);
    if (distance(unit,first)>145) navigate(unit,first,speed,dt);
    return;
  }
  if (unit.lane<0 && jungleBot(unit,speed,dt)) return;

  const lane=unit.front;
  const ownWave=nearest(unit,495,(u)=>u.kind==="minion"&&isAlive(u)&&u.team===unit.team&&u.lane===lane);
  const allyNear=nearest(unit,338,(u)=>u.kind==="hero"&&u.team===unit.team&&u!==unit&&isAlive(u));
  const farm=(u)=>hostile(u)&&u.kind==="minion"&&u.lane===lane;
  const enemyTower=nearest(unit,350,(u)=>hostile(u)&&u.kind==="tower");
  const holds=ownTower&&(!ownWave||state.time<20)&&(unit.x-ownTower.x)*sign>42;
  if (holds && !nearbyChampion) {
    navigate(unit,ownTower,speed,dt);
    return;
  }
  if (enemyTower && !hasSiegeWave(enemyTower,unit.team) && (enemyTower.x-unit.x)*sign>0 && distance(unit,enemyTower)<340) {
    const out=laneDestination(unit,lane,-sign);
    navigate(unit,out,speed,dt);
    return;
  }
  const range=attackRange(unit);
  const champion=nearest(unit,range+(ownWave&&allyNear?85:24),(u)=>hostile(u)&&u.kind==="hero");
  const creeps=state.units.filter((u)=>farm(u)&&distance(unit,u)<range+u.r+5).sort((a,b)=>a.hp-b.hp);
  const lastHit=creeps.find((u)=>u.hp<=basicDamage(unit)*1.10);
  const safeFight=champion&&(state.time>=64 || fraction(champion)<.45 || !ownWave || (allyNear&&creeps.length===0));
  const objective=state.towers.find((tower)=>tower.team!==unit.team && tower.lane===lane && isAlive(tower) && !baseShield(tower))
    || state.bases[1-unit.team];
  const target=lastHit || (safeFight?champion:null) || creeps[0] ||
    nearest(unit,ownWave?245:150,farm) ||
    (hostile(objective)&&hasSiegeWave(objective,unit.team)&&distance(unit,objective)<460?objective:null);
  if (target) {
    botAbilities(unit,target,dt,state.difficulty!=="easy"||unit.team===0||Math.random()>.35);
    if (distance(unit,target)>range+target.r+3) navigate(unit,target,speed,dt);
    else if (!attack(unit,target) && target.kind==="hero" && unit.index===2 && distance(unit,target)<148) {
      const away=angleTo(target,unit);
      moveToward(unit,point(unit.x+Math.cos(away)*90,unit.y+Math.sin(away)*90),speed*.8,dt);
    }
    return;
  }
  let advance=laneDestination(unit,lane);
  if (ownTower && (!ownWave || state.time<24) && (advance.x-ownTower.x)*sign>10) advance=ownTower;
  else if (ownWave && (advance.x-ownWave.x)*sign>155 && !nearbyChampion) {
    advance=point(ownWave.x+sign*95,ownWave.y);
  } else if (!isAlive(objective) || baseShield(objective)) unit.front=(lane+1)%LANES.length;
  else if (distance(unit,advance)<25) advance=objective;
  navigate(unit,advance,speed,dt);
}
function updateHero(unit,dt) {
  if (!isAlive(unit)) {
    if (state.authoritative) driveOnline(unit,dt);
    else if (!unit.player) shopForBot(unit);
    unit.respawn-=dt;
    if (unit.respawn<=0) {
      unit.hp=unit.maxHp;
      unit.slow=0;
      unit.root=0;
      placeHome(unit);
      unit.arrivalUntil=state.time+1.35;
      if (unit.player) toast("부활했습니다. 다시 전선으로!",2);
    }
    return;
  }
  advanceBasic(unit,dt);
  unit.shieldTime-=dt;
  if (unit.shieldTime<=0) unit.shield=0;
  unit.rapid-=dt;
  unit.haste-=dt;
  for (const key of Object.keys(unit.cd)) unit.cd[key]=Math.max(0,unit.cd[key]-dt);
  if (home(unit)) {
    heal(unit,unit.maxHp*.14*dt);
    if (!unit.player) shopForBot(unit);
  } else heal(unit,1.25*dt);
  unit.gold+=dt*2.05;
  if (unit.player) (state.authoritative?driveOnline:updatePlayer)(unit,dt);
  else updateBot(unit,dt);
}
function updateMinion(unit,dt) {
  const range=unit.range;
  const enemy=(target)=>canTarget(target,unit.team)&&target.team<2;
  const near=nearest(unit,range+10,(target)=>enemy(target)&&target.kind==="minion")
    || nearest(unit,range+2,enemy);
  if (near) {
    if (!attack(unit,near) && distance(unit,near)>range+near.r) navigate(unit,near,unit.speed,dt);
    return;
  }
  const threat=nearest(unit,112,(target)=>enemy(target)&&target.kind==="minion");
  if (threat) { navigate(unit,threat,unit.speed,dt); return; }
  const waypoint=unit.route[unit.node];
  if (waypoint && unit.waypointNode!==unit.node) {
    unit.waypointNode=unit.node;
    unit.waypoint=Navigation.standingPoint(point(waypoint.x,waypoint.y+unit.offset),footClearance(unit));
  }
  const target=waypoint ? unit.waypoint : state.bases[1-unit.team];
  if (waypoint && distance(unit,target)<11) { unit.node++; return; }
  if (!waypoint && baseShield(target) && distance(unit,target)<115) {
    const others=state.towers.filter((tower)=>tower.team!==unit.team&&isAlive(tower)&&!baseShield(tower));
    if (others.length) navigate(unit,others[0],unit.speed,dt);
    return;
  }
  navigate(unit,target,unit.speed,dt);
}
function updateStructure(unit) {
  if (unit.atk>0) return;
  const range=unit.kind==="core"?246:301;
  const enemy=(target)=>isAlive(target)&&target.team<2&&target.team!==unit.team;
  const priority=nearest(unit,range,(u)=>enemy(u)&&u.kind==="hero"&&u.aggroTower===unit&&u.aggroUntil>state.time);
  const target=priority||nearest(unit,range,(u)=>enemy(u)&&u.kind==="minion")||nearest(unit,range,(u)=>enemy(u)&&u.kind==="hero");
  if (!target) {unit.lastTarget=null;unit.streak=0;return;}
  unit.atk=unit.kind==="core"?1.19:1.36;
  unit.streak=unit.lastTarget===target?Math.min(5,unit.streak+1):0;
  unit.lastTarget=target;
  const hit=target.kind==="minion"?86:(unit.team===1&&state.difficulty==="easy"?77:98)*(1+unit.streak*.21);
  fireHoming(unit,target,hit,TEAM[unit.team],570);
  spark(unit.x,unit.y,TEAM[unit.team],"ring",21);
}
function awardCamp(camp,source) {
  camp.spawnAt=state.time+camp.again;
  camp.target=null;
  if (source?.team>=2 || !source) return;
  source.gold+=camp.gold;
  gainXP(source,camp.buff?92:54);
  if (!camp.buff) {
    if (source.player) toast(camp.name+" 처치 · +"+camp.gold+" 코인",1.6);
    return;
  }
  state.buffs[source.team][camp.buff]=state.time+(camp.buff==="siege"?88:currentArena.duration);
  for (const ally of state.heroes) if (ally.team===source.team && ally!==source) {ally.gold+=camp.gold;gainXP(ally,40);}
  sendCombatEvent("objective",source.team,source,camp);
  toast((source.team===0?"청류":"적화")+" 팀이 "+camp.name+"을 확보했습니다!");
}
function updateCamp(unit,dt) {
  if (!isAlive(unit)) {
    if (state.time<unit.spawnAt) return;
    unit.hp=unit.maxHp;
    unit.x=unit.ax; unit.y=unit.ay; unit.flash=0; unit.lastHit=-Infinity;
    if (unit.buff) toast(unit.name+"이 전장에 나타났습니다.");
    return;
  }
  const anchor=point(unit.ax,unit.ay);
  const target=unit.target;
  if (!isAlive(target)||state.time-unit.lastHit>5||distance(anchor,target)>468) {
    unit.target=null;
    if (distance(unit,anchor)>7) navigate(unit,anchor,135,dt);
    else heal(unit,unit.maxHp*.36*dt);
    return;
  }
  const range=unit.buff?164:108;
  if (distance(unit,target)>range+target.r) navigate(unit,target,unit.buff?110:122,dt);
  else if (unit.atk<=0) {
    unit.face=angleTo(unit,target);
    unit.atk=unit.buff?1.7:1.48;
    const hit=(unit.buff?53:35)+Math.min(20,state.time/28);
    fireHoming(unit,target,hit,unit.color||TEAM[2],420);
  }
}
function inBrush(unit,brush) {return ((unit.x-brush.x)/brush.rx)**2+((unit.y-brush.y)/brush.ry)**2<1;}
function brushAt(unit) {return BRUSHES.find(zone=>inBrush(unit,zone));}
function brushCover(unit,time) {
  if (!isAlive(unit) || !brushAt(unit)) return 0;
  return unit.revealUntil>time ? 2 : 1;
}
function seen(unit,team=state.p.team) {
  return Boolean(unit && (unit.team===team || (state.authoritative?unit.sight?.[team]:unit.visible) ||
    unit.kind==="tower" || unit.kind==="core"));
}
function updateVision() {
  state.wards=state.wards.filter((ward)=>ward.until>state.time);
  for (const team of state.authoritative?[0,1]:[0]) {
    const allies=state.units.filter(unit=>unit.team===team && isAlive(unit));
    const sources=allies.concat(state.wards.filter(ward=>!state.authoritative||ward.team===team));
    for (const unit of state.units) {
      if (unit.team===team) continue;
      const brush=brushAt(unit);
      const visible=isAlive(unit) && sources.some(ally=>{
        const range=ally.kind==="ward"?400:ally.kind==="hero"?585:ally.kind==="minion"?300:425;
        const near=distance(ally,unit);
        return near<=range && (!brush || inBrush(ally,brush) || unit.revealUntil>state.time ||
          (ally.kind==="hero" && near <= ally.r+unit.r+14));
      });
      if (state.authoritative) (unit.sight??=[false,false])[team]=visible;
      else unit.visible=visible;
    }
  }
}
function placeWard() {
  if (state?.phase!=="playing" || !isAlive(state.p) || state.p.wardAt>state.time) return;
  const p=state.p;
  if (state.network) {OnlineDuel.command("ward");return;}
  const landing=dashDistance(p,p.face,121);
  const x=p.x+Math.cos(p.face)*landing, y=p.y+Math.sin(p.face)*landing;
  p.wardAt=state.time+58;
  state.wards=state.wards.filter(ward=>ward.team!==p.team);
  state.wards.push({kind:"ward",team:p.team,x,y,until:state.time+49});
  spark(x,y,"#a5e8c5","ring",34);
  updateVision();
  toast("시야 토템을 설치했습니다.",1.4);
}

function update(dt) {
  state.time+=dt;
  if (state.time>=state.nextWave) spawnWave();
  for (const unit of state.units) {
    unit.flash=Math.max(0,(unit.flash||0)-dt);
    unit.atk=Math.max(0,unit.atk-dt);
    unit.slow=Math.max(0,(unit.slow||0)-dt);
    unit.root=Math.max(0,(unit.root||0)-dt);
    if (unit.kind==="hero") updateHero(unit,dt);
    else if (unit.kind==="monster") updateCamp(unit,dt);
    else if (isAlive(unit)) {
      if (unit.kind==="minion") updateMinion(unit,dt);
      else updateStructure(unit);
    }
  }
  for (let i=0; i<state.minions.length; i++) {
    const a=state.minions[i];
    if (!isAlive(a)) continue;
    for (let j=i+1; j<state.minions.length; j++) {
      const b=state.minions[j];
      if (a.team!==b.team || a.lane!==b.lane || !isAlive(b)) continue;
      const x=b.x-a.x, y=b.y-a.y;
      if (Math.abs(x)>22 || Math.abs(y)>22) continue;
      const d=Math.hypot(x,y);
      if (d<20) {
        const n=clamp((20-d)*.10,0,1.5);
        moveStep(a,-n*(d>0?x/d:1),-n*(d>0?y/d:0));
        moveStep(b,n*(d>0?x/d:1),n*(d>0?y/d:0));
      }
    }
  }
  updateProjectiles(dt);
  state.minions=state.minions.filter(isAlive);
  state.units=state.units.filter((u)=>u.kind!=="minion" || isAlive(u));
  for (const fx of state.fx) fx.ttl-=dt;
  state.fx=state.fx.filter((fx)=>fx.ttl>0);
  if (state.time>=state.visionAt) { state.visionAt=state.time+(state.authoritative?.075:.11); updateVision(); }
  if (state.authoritative) return;
  if (state.time>=4.25 && !$("arena-banner").hidden) $("arena-banner").hidden=true;
  if (state.time>7 && !$("stick-hint").hidden) $("stick-hint").hidden=true;
  if (state.time>=state.toasts) $("toast").classList.remove("visible");
  if (state.time>=state.uiAt) { updateHud(); state.uiAt=state.time+.083; }
}

function path(context,points) {
  context.beginPath();
  context.moveTo(points[0].x,points[0].y);
  for (let i=1;i<points.length;i++) context.lineTo(points[i].x,points[i].y);
}
function line(context,points,width,color) {
  path(context,points);
  context.lineWidth=width;
  context.strokeStyle=color;
  context.lineJoin="round";
  context.lineCap="round";
  context.stroke();
}
function ellipse(context,x,y,rx,ry,color,stroke=false,width=1) {
  context.beginPath();
  context.ellipse(x,y,rx,ry,0,0,TAU);
  if (stroke) { context.strokeStyle=color; context.lineWidth=width; context.stroke(); }
  else { context.fillStyle=color; context.fill(); }
}
function polygon(context,points,color,stroke) {
  context.beginPath();
  context.moveTo(points[0][0],points[0][1]);
  for (let i=1;i<points.length;i++) context.lineTo(points[i][0],points[i][1]);
  context.closePath();
  context.fillStyle=color;
  context.fill();
  if (stroke) { context.strokeStyle=stroke; context.lineWidth=1.4; context.stroke(); }
}
function rune(context,x,y,r,color,count=12) {
  context.strokeStyle=color;
  context.lineWidth=2;
  for (let i=0;i<count;i++) {
    const angle=TAU*i/count;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    context.beginPath();
    context.moveTo(x+dx*r,y+dy*r);
    context.lineTo(x+dx*(r-9)-dy*4,y+dy*(r-9)+dx*4);
    context.lineTo(x+dx*(r-15),y+dy*(r-15));
    context.stroke();
  }
}
// A single local atlas keeps the forest, river, slate and paving in the same art style.
const terrainMaterials=(()=>{
  const materials={tiles:null,settled:false,ready:null};
  if (typeof Image==="undefined") {
    materials.settled=true;
    materials.ready=Promise.resolve();
    return materials;
  }
  const atlas=new Image();
  materials.ready=new Promise((resolve)=>{
    const complete=()=>{materials.settled=true;resolve();};
    atlas.onload=()=>{
      try {
        const side=Math.floor(Math.min(atlas.naturalWidth,atlas.naturalHeight)/2);
        if (side>0) {
          materials.tiles=["forest","water","stone","shale"].reduce((tiles,name,index)=>{
            const tile=document.createElement("canvas");
            tile.width=tile.height=side;
            tile.getContext("2d").drawImage(atlas,(index%2)*side,Math.floor(index/2)*side,side,side,0,0,side,side);
            tiles[name]=tile;
            return tiles;
          },{});
        }
      } catch {
        materials.tiles=null;
      } finally {complete();}
    };
    atlas.onerror=complete;
    atlas.src="assets/emberline-ground.webp";
  });
  return materials;
})();

function buildTerrain() {
  const layer=document.createElement("canvas");
  const resolution=.66;
  layer.width=Math.ceil(WIDTH*resolution);
  layer.height=Math.ceil(HEIGHT*resolution);
  const g=layer.getContext("2d");
  g.scale(layer.width/WIDTH,layer.height/HEIGHT);
  let seed=44417;
  const random=()=>{seed=(seed*16807)%2147483647; return seed/2147483647;};
  const textures={};
  for (const [name,period] of Object.entries({forest:370,water:390,stone:240,shale:292})) {
    const tile=terrainMaterials.tiles?.[name];
    if (!tile) continue;
    const pattern=g.createPattern(tile,"repeat");
    if (!pattern) continue;
    if (pattern.setTransform && typeof DOMMatrix!=="undefined") pattern.setTransform(new DOMMatrix().scale(period/tile.width));
    textures[name]=pattern;
  }
  const paint=(name,opacity,draw)=>{
    if (!textures[name]) return;
    g.save();
    g.globalAlpha=opacity;
    draw(textures[name]);
    g.restore();
  };
  const wash=(x,y,r,color)=>{
    const light=g.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);
    light.addColorStop(1,color.slice(0,7)+"00");
    g.fillStyle=light;
    g.fillRect(x-r,y-r,2*r,2*r);
  };
  const land=g.createLinearGradient(0,0,WIDTH,HEIGHT);
  currentArena.land.forEach((color,i)=>land.addColorStop(i*.5,color));
  g.fillStyle=land;
  g.fillRect(0,0,WIDTH,HEIGHT);
  const climate=currentArena.id;
  paint(climate==="gorge"?"shale":"forest",climate==="basin"?.9:.38,(tile)=>{
    g.fillStyle=tile;g.fillRect(0,0,WIDTH,HEIGHT);
  });
  if (textures.forest && climate==="basin") {
    const patch=document.createElement("canvas");
    patch.width=patch.height=256;
    const brush=patch.getContext("2d");
    brush.translate(128,128);
    brush.rotate(.73);
    brush.fillStyle=textures.forest;
    brush.fillRect(-180,-180,360,360);
    brush.setTransform(1,0,0,1,0,0);
    brush.globalCompositeOperation="destination-in";
    const mask=brush.createRadialGradient(128,128,24,128,128,128);
    mask.addColorStop(0,"#fff"); mask.addColorStop(1,"#fff0");
    brush.fillStyle=mask; brush.fillRect(0,0,256,256);
    for (let i=0;i<220;i++) {
      const x=random()*WIDTH,y=random()*HEIGHT,w=100+random()*270;
      g.drawImage(patch,x-w/2,y-w/2,w,w);
    }
  }
  // Tint shallow valleys and ridges gradually so the ground still reads through the light.
  for (let i=0;i<155;i++) {
    const x=random()*WIDTH,y=random()*HEIGHT,r=random()*124+24;
    const colors=climate==="frost"?["#d6eeff77","#293e6350","#e2f3fb54"]:
      climate==="gorge"?["#efad7761","#47273b69","#d474505a"]:["#b3ba6335","#0d343354","#7771513c"];
    wash(x,y,r*1.4,colors[i%3]);
  }
  for (const [x,y,r] of [[2000,1600,333],[2380,790,265],[2950,1150,345]]) {
    wash(x,y,r,"#735d8c42");
  }
  const waterways=[RIVER,...(currentArena.channels||[])];
  const paths=currentArena.trails||[];
  for (const points of paths) {
    line(g,points,78,"#294132ab");
    line(g,points,62,"#515447");
    line(g,points,42,"#6a635044");
    paint("shale",.30,(tile)=>line(g,points,55,tile));
  }
  for (const camp of CAMP_LAYOUT) {
    ellipse(g,camp.x,camp.y,camp.r+65,camp.r+47,"#344438");
    ellipse(g,camp.x,camp.y,camp.r+43,camp.r+34,"#594f41");
    ellipse(g,camp.x,camp.y,camp.r+26,camp.r+25,"#465548");
    paint("shale",camp.buff?.88:.6,(tile)=>ellipse(g,camp.x,camp.y,camp.r+43,camp.r+34,tile));
    if (camp.buff) {
      rune(g,camp.x,camp.y,camp.r+27,camp.color+"a0",14);
      wash(camp.x,camp.y,camp.r+58,camp.color+"37");
    }
  }
  for (const lane of (currentArena.id==="duel"?[LANES[1]]:LANES)) {
    line(g,lane,170,"#243d2b99");
    line(g,lane,159,"#4a5641");
    line(g,lane,148,"#68624d");
    line(g,lane,132,"#82775b");
    line(g,lane,113,"#898068");
    line(g,lane,87,"#93866a6b");
    paint("stone",.84,(tile)=>line(g,lane,132,tile));
    if (climate!=="basin") line(g,lane,131,currentArena.road+"63");
    for (let seg=0;seg<lane.length-1;seg++) {
      const from=lane[seg],to=lane[seg+1];
      const angle=angleTo(from,to);
      const len=distance(from,to);
      g.save();
      g.translate(from.x,from.y);
      g.rotate(angle);
      for (let x=15;x<len-12;x+=28+random()*26) {
        const y=(random()-.5)*99;
        const w=13+random()*32, h=7+random()*18;
        polygon(g,[[x-w/2,y-h*.35],[x-w*.14,y-h*.6],[x+w*.48,y-h*.39],[x+w*.53,y+h*.28],[x+w*.13,y+h*.57],[x-w*.48,y+h*.44]],random()>.56?"#b3a5833e":"#4b493b35");
        if (random()>.55) line(g,[point(x-w*.16,y-h*.5),point(x+w*.14,y-h*.64),point(x+w*.40,y-h*.52)],1,"#c4b99962");
      }
      for (const side of [-1,1]) {
        for (let x=15;x<len-9;x+=15+random()*13) {
          const y=side*(70+random()*6);
          g.fillStyle=random()>.38?"#a4997862":"#2d332a8b";
          g.fillRect(x,y,8+random()*12,2+random()*4);
          const moss=2+random()*5;
          polygon(g,[[x-2,y+side*8],[x+moss*.8,y-side*2],[x+moss*1.8,y+side*7]],
            random()>.5?"#626e40ad":"#394c36a0");
          if (random()>.55) line(g,[point(x+2,y+side*6),point(x+5,y+side*2)],1.1,"#9d9d7190");
        }
      }
      g.restore();
    }
  }
  // Put the river over the painted road. Bridges are drawn as raised meshes.
  const bank=DEEP_WATER_RADIUS*2+42;
  for (const river of waterways) {
    line(g,river,bank+20,"#122b2a80");
    line(g,river,bank+9,climate==="frost"?"#c3e0e4":climate==="gorge"?"#996586":"#3e776c");
    line(g,river,bank,currentArena.water);
    paint("water",.53,(tile)=>line(g,river,bank-5,tile));
    line(g,river,DEEP_WATER_RADIUS*2+3,currentArena.water+"ad");
    paint("water",.29,(tile)=>line(g,river,DEEP_WATER_RADIUS*2,tile));
    const ripple=climate==="gorge"?"#f6bcdf48":"#c3fff15e";
    for (let i=1;i<river.length;i++) {
      const a=river[i-1],b=river[i],len=distance(a,b);
      const dx=(b.x-a.x)/len,dy=(b.y-a.y)/len;
      for (let t=11;t<len-10;t+=12+random()*23) {
        const offset=(.20+random()*.78)*DEEP_WATER_RADIUS*(random()>.5?1:-1);
        const x=a.x+dx*t-dy*offset,y=a.y+dy*t+dx*offset,r=3+random()*12;
        line(g,[point(x-dy*r,y+dx*r),point(x+dx*4+dy*r,y+dy*4-dx*r)],1.25,ripple);
      }
    }
  }
  for (const ford of FORDS) {
    const center=ford.depth*.5;
    const range=ford.width*.5;
    const corners=[[-range,-center],[range,-center],[range,center],[-range,center]]
      .map(([x,y])=>Landscape.world(ford,x,y));
    g.save();
    path(g,corners);g.closePath();g.clip();
    const banks=g.createLinearGradient(corners[0].x,corners[0].y,corners[2].x,corners[2].y);
    banks.addColorStop(0,"#77bda100");banks.addColorStop(.28,"#6ebda881");
    banks.addColorStop(.52,"#a1d0ad91");banks.addColorStop(1,"#77bda100");
    g.fillStyle=banks;
    g.fillRect(ford.x-ford.width,ford.y-200,ford.width*2,400);
    for (let i=0;i<175;i++) {
      const p=Landscape.world(ford,(random()-.5)*ford.width,(random()-.5)*ford.depth);
      if (Landscape.wetDistance(p.x,p.y)>101**2) continue;
      const r=1+random()*9;
      ellipse(g,p.x,p.y,r,r*.44,i%4===0?"#d3ddab65":i%3===0?"#285a6881":"#c1d6ab4f");
    }
    for (const direction of [-1,1]) {
      const outer=Landscape.world(ford,direction*(range-16),0);
      const left=Landscape.world(ford,direction*(range-44),-16),right=Landscape.world(ford,direction*(range-44),16);
      line(g,[left,outer,right],3.5,"#b0e7c5aa");
    }
    g.restore();
  }
  for (const zone of BRUSHES) {
    g.save();
    g.translate(zone.x,zone.y);
    g.scale(1,zone.ry/zone.rx);
    wash(0,0,zone.rx*1.13,"#102d24");
    ellipse(g,0,0,zone.rx*.97,zone.rx*.97,"#294836ad");
    wash(0,0,zone.rx*.90,"#55734c91");
    g.restore();
    for (let i=0;i<78;i++) {
      const angle=random()*TAU, radius=Math.sqrt(random())*.93;
      const x=zone.x+Math.cos(angle)*zone.rx*radius,y=zone.y+Math.sin(angle)*zone.ry*radius;
      const size=2+random()*5;
      ellipse(g,x,y,size,size*.46,i%3===0?"#92a5694a":"#1b3d2d9c");
    }
  }
  for (let i=0;i<1210;i++) {
    const x=32+random()*(WIDTH-64),y=59+random()*(HEIGHT-118);
    const road=LANES.some((lane)=>lane.some((pt,j)=>j>0 && segmentDistance(x,y,lane[j-1],pt)<83));
    if (road || Landscape.wetDistance(x,y)<(DEEP_WATER_RADIUS+20)**2 || BASES.some((p)=>Math.hypot(x-p.x,y-p.y)<132)) continue;
    const s=2+random()*6;
    const palette=climate==="frost"?["#d5edfc67","#b8dce87c","#45708d7c"]:climate==="gorge"?["#e4a1796e","#91475190","#592d3e83"]:["#67805274","#87965f5c","#b5a56b66","#142c219c","#48694d87"];
    const color=palette[Math.floor(random()*palette.length)];
    for (let grass=0;grass<3;grass++) {
      const dx=(random()-.5)*12;
      polygon(g,[[x+dx-1,y],[x+dx,y-s*(.6+random())],[x+dx+2,y]],color);
    }
  }
  if (climate!=="basin") {
    const frost=climate==="frost";
    for (const stone of ROCKS) {
      const tone=frost?"#d0ecff93":"#e7a2718f";
      for (let i=0;i<12;i++) {
        const angle=TAU*random(),d=stone.r*(.71+random()*.48);
        const x=stone.x+Math.cos(angle)*d,y=stone.y+Math.sin(angle)*d;
        const dx=Math.cos(angle)*(8+random()*16),dy=Math.sin(angle)*(8+random()*16);
        line(g,[point(x,y),point(x+dx*.5+3,y+dy*.42-2),point(x+dx,y+dy)],frost?1.7:1.25,tone);
      }
    }
  }
  for (const rock of ROCKS) {
    wash(rock.x+rock.r*.19,rock.y+rock.r*.2,rock.r*1.35,"#102f28ab");
    ellipse(g,rock.x+7,rock.y+8,rock.r*.89,rock.r*.70,"#1d3027a0");
  }
  for (const [i,base] of BASES.entries()) {
    const {x,y}=base;
    // The three entry causeways meet at a recessed octagonal court around the floating core.
    const court=(radius)=>Array.from({length:8},(_,j)=>{
      const a=(j+.5)*TAU/8;
      return [x+Math.cos(a)*radius,y+Math.sin(a)*radius*.94];
    });
    polygon(g,court(191),"#304643","#172d28");
    polygon(g,court(184),"#a19877");
    polygon(g,court(179),"#475b57");
    paint("stone",.83,(tile)=>polygon(g,court(175),tile));
    polygon(g,court(164),i===0?"#47747560":"#7b4c5360");
    for (let j=0;j<16;j++) {
      const a=(j+.5)*TAU/16;
      const vertex=(r,offset)=>point(x+Math.cos(a+offset)*r,y+Math.sin(a+offset)*r*.94);
      line(g,[vertex(129,0),vertex(164,0)],2.2,"#364943");
      if (j%2===0) {
        line(g,[vertex(152,-.044),vertex(164,0),vertex(152,.044)],2,TEAM[i]+"ad");
        line(g,[vertex(165,-.055),vertex(171,0),vertex(165,.055)],1.4,"#f3dba3ad");
      }
    }
    wash(x,y,225,TEAM[i]+"1e");
    ellipse(g,x,y+11,144,115,"#16221bb0");
    ellipse(g,x,y,131,119,"#4a4d3c");
    ellipse(g,x,y,119,108,"#716d54");
    ellipse(g,x,y,101,91,"#515747");
    ellipse(g,x,y,91,80,TEAM_DARK[i]+"80");
    ellipse(g,x,y,106,95,TEAM[i]+"75",true,2);
    ellipse(g,x,y,83,72,TEAM[i]+"5c",true,2);
    rune(g,x,y,80,TEAM[i]+"6e");
  }
  if (currentArena.bounds) {
    const b=currentArena.bounds;
    g.fillStyle="#101a20cc";
    g.fillRect(0,0,WIDTH,b.top);g.fillRect(0,b.bottom,WIDTH,HEIGHT-b.bottom);
    g.fillRect(0,b.top,b.left,b.bottom-b.top);g.fillRect(b.right,b.top,WIDTH-b.right,b.bottom-b.top);
    g.strokeStyle="#d9b17daa";g.lineWidth=5;g.strokeRect(b.left,b.top,b.right-b.left,b.bottom-b.top);
  }
  const edge=g.createRadialGradient(WIDTH/2,HEIGHT/2,WIDTH*.18,WIDTH/2,HEIGHT/2,WIDTH*.62);
  edge.addColorStop(0,"#111d1700");
  edge.addColorStop(1,"#0c151367");
  g.fillStyle=edge;
  g.fillRect(0,0,WIDTH,HEIGHT);
  return layer;
}
function segmentDistance(x,y,a,b) {
  const dx=b.x-a.x,dy=b.y-a.y;
  const f=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy),0,1);
  return Math.hypot(x-(a.x+f*dx),y-(a.y+f*dy));
}
function buildMiniTerrain() {
  const layer=document.createElement("canvas");
  layer.width=mapCanvas.width;
  layer.height=mapCanvas.height;
  const g=layer.getContext("2d");
  g.drawImage(terrain,0,0,layer.width,layer.height);
  g.fillStyle="#1019128f";
  g.fillRect(0,0,layer.width,layer.height);
  const frame=mapFrame();
  const mapped=route=>route.map(pt=>point((pt.x-frame.left)*layer.width/frame.width,(pt.y-frame.top)*layer.height/frame.height));
  if (currentArena.bounds) {
    const sc=terrain.width/WIDTH,sy=terrain.height/HEIGHT;
    g.clearRect(0,0,layer.width,layer.height);
    g.drawImage(terrain,frame.left*sc,frame.top*sy,frame.width*sc,frame.height*sy,0,0,layer.width,layer.height);
    g.fillStyle="#1019125f";g.fillRect(0,0,layer.width,layer.height);
  }
  const waterways=[RIVER,...(currentArena.channels||[])];
  for (const zone of BRUSHES) {
    const [center]=mapped([zone]);
    ellipse(g,center.x,center.y,zone.rx*layer.width/frame.width,zone.ry*layer.height/frame.height,"#72a96dbd");
  }
  for (const lane of (currentArena.id==="duel"?[LANES[1]]:LANES)) {
    line(g,mapped(lane),12,"#171e15");
    line(g,mapped(lane),8,"#80775d");
    line(g,mapped(lane),3.5,"#ac9e76a3");
  }
  for (const river of waterways) line(g,mapped(river),DEEP_WATER_RADIUS*.135,currentArena.id==="gorge"?"#a270b3":"#4598ab");
  for (const deck of BRIDGE_DATA) {
    const ends=mapped([Landscape.world(deck,-87,0),Landscape.world(deck,87,0)]);
    line(g,ends,8,"#182c2c");line(g,ends,5.5,"#d2b88b");
  }
  for (const ford of FORDS) {
    const ends=mapped([Landscape.world(ford,-87,0),Landscape.world(ford,87,0)]);
    g.setLineDash([2.7,2.3]);line(g,ends,4,"#a1e6cd");g.setLineDash([]);
  }
  return layer;
}
function prepareRenderer(useGraphics=true) {
  try {
    terrain??=buildTerrain();
    miniTerrain??=buildMiniTerrain();
    if (useGraphics) renderer=Arena3D.create(worldCanvas,terrain,BASES,TEAM,TEAM_DARK);
  } catch (error) {
    console.warn("WebGL arena initialization failed",error);
    renderer=null;
  }
  if (!renderer && terrain) {
    try {
      renderer=Arena3D.createSoftware(softwareCanvas,terrain,BASES,TEAM,TEAM_DARK);
    } catch (error) {
      console.error("Software 3D arena initialization failed",error);
    }
    softwareCanvas.hidden=!renderer;
  } else softwareCanvas.hidden=true;
  return Boolean(renderer);
}
function resize() {
  if (battle.hidden) return;
  state.redraw=true;
  state.nextMapDraw=undefined;
  const rect=worldCanvas.getBoundingClientRect();
  surface.width=rect.width;
  surface.height=rect.height;
  const onlineSoftware=state.network && !softwareCanvas.hidden;
  const pixelBudget=softwareCanvas.hidden?2160:onlineSoftware?1280:1600;
  surface.dpr=Math.min(window.devicePixelRatio||1,onlineSoftware?1.25:1.75,pixelBudget/Math.max(rect.width,rect.height));
  surface.zoom=clamp(Math.min(rect.width/(rect.height>rect.width?520:625),rect.height/465),.50,1.38);
  for (const canvas of [worldCanvas,softwareCanvas,overlay]) {
    canvas.width=Math.max(1,Math.round(rect.width*surface.dpr));
    canvas.height=Math.max(1,Math.round(rect.height*surface.dpr));
  }
}
function centerCamera(factor) {
  const p=state.p;
  const viewWidth=surface.width/surface.zoom;
  const viewHeight=surface.height/(surface.zoom*Arena3D.PITCH_SIN);
  const left=Math.min(viewWidth*.5,WIDTH*.5), top=Math.min(viewHeight*.5,HEIGHT*.5);
  const wantX=clamp(p.x,left,WIDTH-left);
  const wantY=clamp(p.y-(surface.height>surface.width?55:34),top,HEIGHT-top);
  camera.x+=(wantX-camera.x)*factor;
  camera.y+=(wantY-camera.y)*factor;
}
function project(x,z,elevation=0) {
  const zoom=surface.zoom;
  return point(surface.width/2+(x-camera.x)*zoom,
    surface.height/2+((z-camera.y)*Arena3D.PITCH_SIN-elevation*Arena3D.PITCH_COS)*zoom);
}
function inView(unit,padding=110) {
  const w=surface.width*.5/surface.zoom,h=surface.height*.5/(surface.zoom*Arena3D.PITCH_SIN);
  return Math.abs(unit.x-camera.x)<w+padding && Math.abs(unit.y-camera.y)<h+padding+105;
}
function labelHeight(unit) {
  return unit.kind==="core"?153:unit.kind==="tower"?88:unit.kind==="hero"?67:unit.kind==="monster"?(unit.buff?98:63):31;
}
function drawHealth(unit) {
  const pos=project(unit.x,unit.y,labelHeight(unit));
  const w=unit.kind==="core"?59:unit.kind==="tower"?48:unit.kind==="hero"?46:unit.kind==="monster"?(unit.buff?68:42):23;
  const h=unit.kind==="minion"?3:4;
  const x=pos.x-w/2,y=pos.y;
  ctx.fillStyle="#0f1817f0";
  ctx.fillRect(x-1,y-1,w+2,h+2);
  ctx.fillStyle="#452e2a";
  ctx.fillRect(x,y,w,h);
  const lastHit=unit.kind==="minion"&&unit.team!==state.p.team&&unit.hp<=basicDamage(state.p);
  ctx.fillStyle=lastHit?"#ffedb6":(unit.color||TEAM[unit.team]);
  ctx.fillRect(x,y,w*fraction(unit),h);
  if (unit.kind!=="minion" && unit.kind!=="hero" && baseShield(unit)) {
    ctx.fillStyle="#c7d5c294";
    ctx.fillRect(x,y,w,2);
  }
  if (unit.shield>0) {
    ctx.fillStyle="#fff0ce";
    ctx.fillRect(x,y,Math.min(w,w*unit.shield/unit.maxHp),2);
  }
  if (unit.frost?.until>state.time || unit.seedMark?.until>state.time) {
    const color=unit.frost?.until>state.time?"#a9d8ff":"#b9efb5";
    polygon(ctx,[[x-12,y+2],[x-8,y-2],[x-4,y+2],[x-8,y+6]],color,"#233638");
  }
  if (unit.kind!=="hero") return;
  ctx.textAlign="center";
  ctx.textBaseline="alphabetic";
  ctx.font="750 11px system-ui";
  ctx.lineWidth=3;
  ctx.strokeStyle="#16211b";
  const name=Array.from(unitName(unit));
  const text=(name.length>12?name.slice(0,11).join("")+"…":name.join(""))+"  "+unit.level;
  ctx.strokeText(text,pos.x,y-4);
  ctx.fillStyle=unit.player?"#fff0c2":TEAM[unit.team];
  ctx.fillText(text,pos.x,y-4);
  if (unit.player) {
    polygon(ctx,[[pos.x-4,y-25],[pos.x+4,y-25],[pos.x,y-20]],"#ffe7a2");
    if (unit.recall>0) {
      ctx.fillStyle="#2c2149";
      ctx.fillRect(pos.x-30,y-39,60,4);
      ctx.fillStyle="#c4a1ff";
      ctx.fillRect(pos.x-30,y-39,60*unit.recall/RECALL_TIME,4);
    }
  }
}
function mapFrame() {
  const bounds=currentArena.bounds;
  if (!bounds) return {left:0,top:0,width:WIDTH,height:HEIGHT};
  return {left:bounds.left,top:bounds.top-220,width:bounds.right-bounds.left,height:bounds.bottom-bounds.top+440};
}
function drawMinimap() {
  const w=mapCanvas.width,h=mapCanvas.height;
  mapCtx.drawImage(miniTerrain,0,0,w,h);
  const f=mapFrame(),sx=w/f.width,sy=h/f.height;
  mapCtx.save();
  mapCtx.translate(-f.left*sx,-f.top*sy);
  for (const camp of state.camps) {
    if (!camp.buff && !isAlive(camp)) continue;
    const x=camp.ax*sx,y=camp.ay*sy,r=camp.buff?8:4;
    const fill=isAlive(camp)?camp.color||"#d0b47e":"#716b67";
    polygon(mapCtx,[[x,y-r],[x+r,y],[x,y+r],[x-r,y]],fill,"#151914");
  }
  for (const ward of state.wards) ellipse(mapCtx,ward.x*sx,ward.y*sy,3.9,3.9,"#b8f5be");
  for (const unit of state.units) {
    if (!isAlive(unit)||!seen(unit)||unit.kind==="monster") continue;
    mapCtx.fillStyle=unit.player?"#fff2ad":TEAM[unit.team];
    const x=unit.x*sx,y=unit.y*sy;
    if (unit.kind==="tower"||unit.kind==="core") {
      const size=unit.kind==="core"?11:unit.tier===2?7.5:6;
      mapCtx.fillRect(x-size/2,y-size/2,size,size);
      if (baseShield(unit)) {mapCtx.strokeStyle="#fff4ce8c";mapCtx.lineWidth=1;mapCtx.strokeRect(x-size/2-1,y-size/2-1,size+2,size+2);}
    } else {
      const r=unit.kind==="hero"?(unit.player?5.6:4.3):1.1;
      ellipse(mapCtx,x,y,r,r,mapCtx.fillStyle);
    }
  }
  if (isAlive(state.p)) {
    const p=state.p,x=p.x*sx,y=p.y*sy;
    const heading=Math.atan2(Math.sin(p.face)*sy,Math.cos(p.face)*sx);
    mapCtx.save();
    mapCtx.translate(x,y);
    mapCtx.rotate(heading);
    ellipse(mapCtx,0,0,8.2,8.2,"#131e20",false);
    ellipse(mapCtx,0,0,7.8,7.8,"#ffe09b",true,1.4);
    polygon(mapCtx,[[5.5,0],[-3.6,-3.9],[-1.9,0],[-3.6,3.9]],"#fff1b3");
    mapCtx.restore();
  }
  mapCtx.strokeStyle="#fbefce70";
  mapCtx.lineWidth=1;
  const viewWidth=surface.width/surface.zoom,viewHeight=surface.height/(surface.zoom*Arena3D.PITCH_SIN);
  mapCtx.strokeRect((camera.x-viewWidth*.5)*sx,(camera.y-viewHeight*.5)*sy,viewWidth*sx,viewHeight*sy);
  mapCtx.restore();
}
function groundRing(center,radius,color,fill) {
  const p=project(center.x,center.y,1);
  const width=radius*surface.zoom,height=width*Arena3D.PITCH_SIN;
  if (fill) ellipse(ctx,p.x,p.y,width,height,fill);
  ellipse(ctx,p.x,p.y,width,height,color,true,1.5);
}
function drawBrushEdge() {
  const zone=isAlive(state.p)?brushAt(state.p):null;
  if (!zone) return;
  const pos=project(zone.x,zone.y,2),z=surface.zoom;
  ctx.save();
  ctx.setLineDash([3*z,5*z]);
  ellipse(ctx,pos.x,pos.y,zone.rx*z,zone.ry*z*Arena3D.PITCH_SIN,"#bedfa0ac",true,1.4*z);
  ctx.restore();
}
function drawChampionRing(unit) {
  const z=surface.zoom, color=unit.player?"#ffe3a1":TEAM[unit.team];
  const center=project(unit.x,unit.y,2);
  const width=(unit.r+5)*z,height=width*Arena3D.PITCH_SIN;
  ellipse(ctx,center.x,center.y,width,height,"#0e18236a",true,4*z);
  ellipse(ctx,center.x,center.y,width,height,color+"d6",true,1.9*z);
}
function drawLaneGuide() {
  const p=state.p;
  if (p.lane<0 || !isAlive(p) || state.time>24 || distance(p,BASES[p.team])>800) return;
  const waypoint=laneDestination(p,p.lane);
  const direction=angleTo(p,waypoint);
  for (let i=1;i<=3;i++) {
    const center=point(p.x+Math.cos(direction)*(55+i*25),p.y+Math.sin(direction)*(55+i*25));
    const arrow=[[-5,-7],[4,0],[-5,7]].map(([x,y])=>project(center.x+x*Math.cos(direction)-y*Math.sin(direction),
      center.y+x*Math.sin(direction)+y*Math.cos(direction),2));
    line(ctx,arrow,2,"#f9da9e"+(i===1?"bd":i===2?"8d":"57"));
  }
}
function drawTelegraphs() {
  const drawn=new Set(),team=state.p.team;
  for (const burst of state.bursts) {
    if (drawn.has(burst.center) || !inView(burst.center,burst.radius)) continue;
    if (burst.unit.team!==team && !seen(burst.unit) &&
        !state.heroes.some(ally=>ally.team===team && isAlive(ally) && distance(ally,burst.center)<burst.radius+125)) continue;
    drawn.add(burst.center);
    const enemy=burst.unit.team!==team, c=enemy?"#f09580":burst.color;
    ctx.setLineDash(enemy?[5,4]:[3,5]);
    groundRing(burst.center,burst.radius,c+"bf",c+"20");
    ctx.setLineDash([]);
    const progress=clamp(1-(burst.at-state.time)/.48,.05,1);
    effectArc(burst.center,burst.radius-3,2,-Math.PI/2,-Math.PI/2+TAU*progress,c+"e6",2.5);
  }
}
function drawAim() {
  const p=state.p, aiming=input.aim||desktop.aim;
  for (const tower of state.towers) {
    if (tower.team===p.team || !isAlive(tower) || distance(tower,p)>425) continue;
    const danger=tower.lastTarget===p || (distance(tower,p)<301 && !hasSiegeWave(tower,p.team));
    ctx.setLineDash([5,6]);
    groundRing(tower,301,danger?"#ff826de5":"#e9c59a8a",danger?"#ff786115":null);
    ctx.setLineDash([]);
  }
  if (!isAlive(p)) return;
  if (input.attackId!==null || desktop.attackKey!==null || p.windup) groundRing(p,attackRange(p)+17,"#ffe4aeb4");
  if (!aiming) return;
  const [kind,range,radius]=AIMS[p.index][aiming.key];
  const aim=aiming.desktop?desktopAim(aiming.key):aimPoint(aiming);
  const color=aiming.cancel?"#ff9580":p.spec.color;
  if (range>0) groundRing(p,range,color+"80");
  if (kind==="self") {
    groundRing(p,range||48,color+"ca",color+"30");
    return;
  }
  if (kind==="zone" || kind==="impact") {
    const center=skillPoint(p,aim,range,distance(p,aim)>7?angleTo(p,aim):p.face,kind==="impact"?79:25);
    groundRing(center,radius,color+"e9",color+"36");
    return;
  }
  const direction=distance(p,aim)>7?angleTo(p,aim):p.face;
  if (kind==="dash") {
    const length=dashDistance(p,direction,range);
    const end=point(p.x+Math.cos(direction)*length,p.y+Math.sin(direction)*length);
    const landing=project(end.x,end.y,2), start=project(p.x,p.y,2);
    if (length<range-4) {
      ctx.setLineDash([4,5]);
      line(ctx,[landing,project(p.x+Math.cos(direction)*range,p.y+Math.sin(direction)*range,2)],2,"#f49083bb");
      ctx.setLineDash([]);
    }
    line(ctx,[start,landing],4,color+"ad");
    groundRing(end,radius||18,color+"d9",color+"24");
    return;
  }
  const spread=kind==="cone"?Math.acos(.45):kind==="fan"?.28:.053;
  const root=project(p.x,p.y,2);
  const points=[[root.x,root.y]];
  for (let i=0;i<=15;i++) {
    const angle=direction-spread+spread*2*i/15;
    const edge=project(p.x+Math.cos(angle)*range,p.y+Math.sin(angle)*range,2);
    points.push([edge.x,edge.y]);
  }
  polygon(ctx,points,color+"43",color+"e8");
}
// All light is drawn in projected world coordinates so both 3D renderers share the same effects.
const glowSprites=new Map();
function halo(anchor,radius,color,opacity) {
  if (!glowSprites.has(color)) {
    const tile=document.createElement("canvas");
    tile.width=tile.height=64;
    const painter=tile.getContext("2d");
    const light=painter.createRadialGradient(32,32,0,32,32,32);
    light.addColorStop(0,"#fff7e8d9"); light.addColorStop(.11,color+"c7");
    light.addColorStop(.36,color+"65"); light.addColorStop(1,color+"00");
    painter.fillStyle=light; painter.fillRect(0,0,64,64);
    glowSprites.set(color,tile);
  }
  ctx.globalAlpha=opacity;
  ctx.drawImage(glowSprites.get(color),anchor.x-radius,anchor.y-radius,radius*2,radius*2);
}
function effectArc(fx,r,elevation,start,end,color,width) {
  const points=[];
  const count=Math.max(6,Math.ceil((end-start)*5));
  for (let i=0;i<=count;i++) {
    const a=start+(end-start)*i/count;
    points.push(project(fx.x+Math.cos(a)*r,fx.y+Math.sin(a)*r,elevation));
  }
  line(ctx,points,width,color);
}
function riverLight(time,z) {
  for (let i=0;i<RIVER.length-1;i++) {
    const from=RIVER[i],to=RIVER[i+1],vx=to.x-from.x,vy=to.y-from.y;
    const length=Math.hypot(vx,vy);
    if (!inView(point((from.x+to.x)*.5,(from.y+to.y)*.5),240)) continue;
    for (let j=0;j<9;j++) {
      const t=(i*.315+j*.217+time*(.055+j*.003))%1;
      const off=j>=7?(j===7?-76:76):Math.sin(i*2+j*4.2)*65;
      const x=from.x+t*vx-off*vy/length,y=from.y+t*vy+off*vx/length;
      const surface=Landscape.surfaceAt(x,y);
      if (surface==="bridge") continue;
      const dx=vx/length,dy=vy/length,foamy=j>=7||surface==="ford";
      const streak=(foamy?20:12)*Math.sin(t*Math.PI);
      const start=project(x-dx*streak,y-dy*streak,1),end=project(x+dx*streak,y+dy*streak,1);
      const bend=project(x+dy*(foamy?4:7),y-dx*(foamy?4:7),1);
      ctx.globalAlpha=(foamy?.28:.16)*Math.sin(t*Math.PI);
      line(ctx,[start,bend,end],(foamy?1.8:1.05)*z,foamy?"#b1ecd4":"#78b2c5");
    }
  }
}
function paintUlt(fx,t,z) {
  const {size,color,seed}=fx;
  const cold=color===HEROES[1].color,stone=color===HEROES[3].color,spirit=color===HEROES[4].color;
  const fall=Math.pow(1-t,1.35);
  const r=size*(.34+.66*Math.sin(Math.PI*.5*Math.min(1,t*2.4)));
  ctx.globalAlpha=.15*fall;
  effectArc(fx,r,4,0,TAU,color,12*z);
  ctx.globalAlpha=.72*fall;
  effectArc(fx,r,5,0,TAU,color,2.6*z);
  for (let i=0;i<12;i++) {
    const phase=i*TAU/12+seed+t*(cold?1.2:spirit?-.41:.20);
    ctx.globalAlpha=.62*fall;
    effectArc(fx,r*.86,4,phase,phase+.31,i%2?color:"#fff0d3",2*z);
    const x=fx.x+Math.cos(phase)*r*.94,y=fx.y+Math.sin(phase)*r*.94;
    const rise=Math.sin(Math.PI*Math.min(1,t*1.2))*(16+i%3*10)*(stone?.7:1);
    const foot=project(x,y,3),tip=project(x+(spirit?Math.sin(phase)*8:0),y,rise+4);
    ctx.globalAlpha=.62*fall;
    if (cold||stone) polygon(ctx,[[foot.x-5*z,foot.y],[tip.x,tip.y],[foot.x+4*z,foot.y]],color);
    else line(ctx,[foot,tip],(spirit?1.7:3.0)*z,color);
  }
  halo(project(fx.x,fx.y,20+t*22),(25+size*.36)*z,color,.48*fall);
}
function paintImpact(fx,t,z) {
  const {size,color,rotation,seed,type}=fx,huge=type==="shatter";
  const brightness=Math.pow(1-t,1.6),radius=size*(.28+t*(huge?1.7:1.25));
  const center=project(fx.x,fx.y,huge?45:20);
  halo(center,size*(huge?1.10:.77)*z,color,Math.min(.96,brightness*1.5));
  if (huge) {
    ctx.globalAlpha=.66*brightness;
    effectArc(fx,radius,3,0,TAU,color,4*z);
    ctx.globalAlpha=.32*brightness;
    effectArc(fx,radius*.69,5,0,TAU,"#fff0cd",2*z);
  }
  for (let i=0;i<(huge?16:8);i++) {
    const phase=huge?seed+i*2.4:rotation+i*.44-1.55;
    const depth=radius*(.52+(i%4)*.24);
    const height=Math.sin(t*Math.PI)*(huge?23+(i%5)*10:11+(i%3)*8);
    const at=(d,h)=>project(fx.x+Math.cos(phase)*d,fx.y+Math.sin(phase)*d,h);
    const tail=at(depth*.75,height*.7+3),tip=at(depth,height+4);
    ctx.globalAlpha=Math.min(1,brightness*1.6);
    line(ctx,[tail,tip],(huge?2.5:1.6)*z,i%3?color:"#fff8df");
    if ((i%4)===0) halo(tip,(huge?9:5)*z,color,brightness*.75);
  }
}
function drawClimate() {
  const theme=currentArena.id;
  if (theme==="basin") return;
  const frost=theme==="frost", t=state.time, z=surface.zoom;
  ctx.save();
  ctx.fillStyle=frost?"#d4f4ff":"#ffbd78";
  for (let i=0;i<25;i++) {
    const x=(i*839.1+(frost?11:20)*t)%510-30;
    const y=(i*391.7+(frost?13:4)*t)%470-20;
    const alpha=.11+(Math.sin(i*32+t*1.15)+1)*.13;
    ctx.globalAlpha=alpha;
    const radius=(.5+(i%4)*.28)*Math.min(z,1.2);
    ellipse(ctx,x/480*surface.width,y/440*surface.height,radius,radius*(frost?1:.62),ctx.fillStyle);
  }
  ctx.restore();
}
const inGameReducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)");
function drawArrival(unit,time,z) {
  const remaining=clamp((unit.arrivalUntil-time)/1.3,0,1);
  const age=1-remaining, c=unit.player?"#ffd797":TEAM[unit.team];
  const base=project(unit.x,unit.y,4), top=project(unit.x,unit.y,128+age*40);
  const beam=ctx.createLinearGradient(base.x,base.y,top.x,top.y);
  beam.addColorStop(0,c+"ac");beam.addColorStop(.44,c+"35");beam.addColorStop(1,c+"00");
  ctx.globalAlpha=remaining*.63;
  const half=z*(15+age*20);
  polygon(ctx,[[base.x-half,base.y],[top.x-half*.41,top.y],[top.x+half*.41,top.y],[base.x+half,base.y]],beam);
  halo(base,41*z,c,.48*remaining);
  for (let i=0;i<3;i++) {
    const pathRadius=(24+age*22-i*5);
    ctx.globalAlpha=remaining*(.47-i*.1);
    effectArc(unit,pathRadius,3+i*2,time*.95+i*2.09,time*.95+i*2.09+(TAU*.73),c,2.1*z);
  }
  for (let i=0;i<10;i++) {
    const rise=(time*.82+i/10)%1, a=i*2.4+time;
    const p=project(unit.x+Math.cos(a)*22,unit.y+Math.sin(a)*22,5+rise*102);
    ctx.globalAlpha=remaining*.56*Math.sin(Math.PI*rise);
    ellipse(ctx,p.x,p.y,1.2*z,(2+rise*2)*z,c);
  }
}
function battleLight() {
  const time=state.time,z=surface.zoom;
  ctx.save();
  ctx.globalCompositeOperation="lighter";
  riverLight(time,z);
  for (const u of [...state.bases,...state.towers]) {
    if (!isAlive(u) || !inView(u,135)) continue;
    const core=u.kind==="core", scale=core?1.47:u.tier===2?1.1:1;
    const c=TEAM[u.team],baseY=core?15:0,hover=Math.sin(time*2.3)*2.7;
    halo(project(u.x,u.y,baseY+65*scale+hover),(core?41:25)*z,c,core?.62:.45);
    if (!core) continue;
    for (let i=0;i<9;i++) {
      const travel=(time*.24+i/9)%1,angle=i*2.4+time*.45;
      const r=24+11*(1-travel);
      const q=project(u.x+Math.cos(angle)*r,u.y+Math.sin(angle)*r,29+travel*100);
      ctx.globalAlpha=Math.sin(travel*Math.PI)*.70;
      ellipse(ctx,q.x,q.y,1.2*z,2*z,c);
    }
  }
  for (const hero of state.heroes) {
    if (!isAlive(hero) || !seen(hero) || !inView(hero,40)) continue;
    if (hero.arrivalUntil>time && !inGameReducedMotion?.matches) drawArrival(hero,time,z);
    if (hero.recall<=0 && hero.shield<=0) continue;
    const returning=hero.recall>0, c=returning?"#b79afa":hero.spec.color;
    const width=(returning?34:27)*z,center=project(hero.x,hero.y,returning?5:25);
    ctx.globalAlpha=.6;
    ctx.beginPath();
    ctx.ellipse(center.x,center.y,width,width*(returning?.72:.95),0,0,TAU);
    ctx.strokeStyle=c;ctx.lineWidth=1.8*z;ctx.stroke();
    if (!returning) {
      ctx.globalAlpha=.16;
      ellipse(ctx,center.x,center.y,width*.98,width*.90,c);
      ctx.globalAlpha=.44;
      ctx.beginPath();
      ctx.ellipse(center.x,center.y,width*.96,width*.91,0,-2.77,-.65);
      ctx.strokeStyle="#e9e5ee";ctx.lineWidth=1.5*z;ctx.stroke();
    }
    if (returning) {
      for (let i=0;i<7;i++) {
        const t=(time*.65+i/7)%1,a=i*2.4+time*2;
        halo(project(hero.x+Math.cos(a)*31,hero.y+Math.sin(a)*31,t*76),4.5*z,c,.75*Math.sin(t*Math.PI));
      }
    }
  }
  for (const bolt of state.projectiles) {
    if (!inView(bolt,55)) continue;
    const a=bolt.dir??(bolt.target?angleTo(bolt,bolt.target):0);
    const dx=Math.cos(a),dy=Math.sin(a),h=bolt.altitude;
    const length=bolt.target?20:Math.min(82,bolt.r*5);
    const head=project(bolt.x,bolt.y,h),tail=project(bolt.x-dx*length,bolt.y-dy*length,h);
    const middle=project(bolt.x-dx*length*.42,bolt.y-dy*length*.42,h);
    ctx.globalAlpha=.32;line(ctx,[tail,middle,head],Math.max(2,bolt.r*.76*z),bolt.color);
    ctx.globalAlpha=.82;line(ctx,[middle,head],Math.max(1.2,bolt.r*.26*z),"#fff1d5");
    halo(head,(bolt.target?10:bolt.r*1.65)*z,bolt.color,.68);
    if (!bolt.target && bolt.r>=11) {
      for (let i=1;i<=4;i++) {
        const phase=time*22+i*1.9;
        const spread=(3+i*2.6)*Math.sin(phase);
        const drift=length*i*.32;
        const pos=project(bolt.x-dx*drift-dy*spread,bolt.y-dy*drift+dx*spread,h+Math.cos(phase)*5);
        ctx.globalAlpha=.54-i*.07;
        ellipse(ctx,pos.x,pos.y,1.7*z,1.1*z,bolt.color);
      }
    }
  }
  for (const fx of state.fx) {
    if (fx.type==="text" || fx.type==="coin" || !inView(fx,255)) continue;
    const t=clamp(1-fx.ttl/fx.life,0,1), fade=Math.sin(Math.PI*t);
    const size=fx.size, color=fx.color;
    if (fx.type==="splash") {
      ctx.globalAlpha=.5*(1-t)**1.2;
      effectArc(fx,size*(.32+t*.85),1,fx.rotation+1.0,fx.rotation+5.25,color,1.6*z);
      ctx.globalAlpha=.33*(1-t);
      effectArc(fx,size*(.16+t*.59),1,fx.rotation+1.35,fx.rotation+4.90,"#e5fce2",1.1*z);
      continue;
    }
    if (fx.type==="ultimate") {paintUlt(fx,t,z);continue;}
    if (fx.type==="impact" || fx.type==="shatter") {paintImpact(fx,t,z);continue;}
    if (fx.type==="dash") {
      const dx=Math.cos(fx.rotation),dy=Math.sin(fx.rotation);
      for (let i=-1;i<=1;i++) {
        const from=size*(t*.83),to=size*(.76+t*.24);
        const path=[from,(from+to)/2,to].map((d,j)=>project(fx.x+dx*d-dy*i*(6+j),fx.y+dy*d+dx*i*(6+j),12+j*3));
        ctx.globalAlpha=(1-t)*.68;
        line(ctx,path,Math.max(1,(i===0?6:2)*z*(1-t)),color);
      }
      continue;
    }
    if (fx.type==="zone" || (fx.type==="ring" && size>=32)) {
      const zone=fx.type==="zone", count=zone?10:6;
      const radius=size*(zone?.73+t*.27:.35+t*.65);
      for (let i=0;i<count;i++) {
        const a=i*TAU/count+fx.seed+t*(zone?.22:.65);
        const xx=fx.x+Math.cos(a)*radius,yy=fx.y+Math.sin(a)*radius;
        const top=(zone?13+size*.15:15)*Math.sin(t*Math.PI)*(i%2?.68:1);
        const pos=project(xx,yy,top+3);
        const base=project(xx,yy,3);
        ctx.globalAlpha=.58*fade;
        if (color===HEROES[1].color || color===HEROES[3].color) {
          polygon(ctx,[[base.x-3*z,base.y],[pos.x,pos.y-5*z],[base.x+4*z,base.y-1],[base.x,base.y+2*z]],color);
        } else line(ctx,[base,pos],1.8*z,color);
        halo(pos,(zone?9:6)*z,color,.58*fade);
      }
    } else if (fx.type==="slash") {
      const r=size*(.46+.54*t);
      const points=[];
      for (let i=0;i<=9;i++) {
        const a=fx.rotation-1+i*.22;
        points.push(project(fx.x+Math.cos(a)*r,fx.y+Math.sin(a)*r,10+t*5));
      }
      ctx.globalAlpha=.23*fade;
      line(ctx,points,Math.min(21,3+size*.10)*z,color);
      ctx.globalAlpha=.76*fade;
      line(ctx,points,z*2,"#fff1d0");
      ctx.globalAlpha=.38*fade;
      effectArc(fx,r*.84,7+t*3,fx.rotation-1.01,fx.rotation+1.07,color,2.4*z);
      halo(points[Math.min(9,Math.floor(t*10))],Math.min(24,8+size*.10)*z,color,fade*.86);
    } else if (fx.type==="burst") {
      halo(project(fx.x,fx.y,16+t*9),Math.min(46,size*1.05)*z,color,.86*(1-t));
      for (let i=0;i<6;i++) {
        const a=i*TAU/6+fx.seed,d=size*(.3+t);
        const at=(r,h)=>project(fx.x+Math.cos(a)*r,fx.y+Math.sin(a)*r,h);
        ctx.globalAlpha=fade*.88;
        line(ctx,[at(d*.70,8+t*9),at(d,13+Math.sin(t*Math.PI)*14)],1.4*z,color);
      }
    }
  }
  ctx.restore();
}
function draw() {
  const visible=(unit,padding)=>inView(unit,padding)&&(unit.kind!=="hero"&&unit.kind!=="minion"&&unit.kind!=="monster"||seen(unit));
  renderer.render(state,camera,surface,baseShield,visible);
  ctx.setTransform(surface.dpr,0,0,surface.dpr,0,0);
  ctx.clearRect(0,0,surface.width,surface.height);
  battleLight();
  drawClimate();
  const flash=clamp((state.damageFlash-state.time)/.29||0,0,1);
  if (flash>0) {
    const r=Math.max(surface.width,surface.height)*.585;
    const light=ctx.createRadialGradient(surface.width/2,surface.height/2,r*.49,surface.width/2,surface.height/2,r);
    light.addColorStop(0,"#80221a00");light.addColorStop(1,"#a33323");
    ctx.save();ctx.globalAlpha=.33*flash*flash;ctx.fillStyle=light;ctx.fillRect(0,0,surface.width,surface.height);ctx.restore();
  }
  drawLaneGuide();
  drawBrushEdge();
  drawTelegraphs();
  drawAim();
  for (const unit of state.units) {
    if (!isAlive(unit) || !visible(unit)) continue;
    if (unit.kind==="hero") drawChampionRing(unit);
    if (unit.kind!=="minion" || fraction(unit)<.99) drawHealth(unit);
  }
  for (const fx of state.fx) {
    const coin=fx.type==="coin";
    if ((!coin && fx.type!=="text") || !inView(fx)) continue;
    const progress=1-fx.ttl/fx.life;
    const pos=project(fx.x,fx.y+23,coin?66+progress*44:41+progress*49);
    ctx.save();
    ctx.globalAlpha=Math.min(1,fx.ttl/fx.life*2);
    ctx.textAlign="center";
    ctx.font=coin?"900 16px system-ui":"800 15px system-ui";
    const value=coin?"◈ +"+fx.size:fx.size;
    ctx.lineWidth=3.5;
    ctx.strokeStyle="#211b13";
    ctx.strokeText(value,pos.x,pos.y);
    ctx.fillStyle=fx.color;
    ctx.fillText(value,pos.x,pos.y);
    ctx.restore();
  }
  if (state.nextMapDraw===undefined || state.time>=state.nextMapDraw) {
    drawMinimap();
    state.nextMapDraw=state.time+.095;
  }
}
function timeLabel(seconds) {
  const whole=Math.floor(seconds);
  return String(Math.floor(whole/60)).padStart(2,"0")+":"+String(whole%60).padStart(2,"0");
}
function updateHud() {
  const p=state.p;
  const cover=state.network?state.cover:brushCover(p,state.time);
  const coverBadge=$("brush-status");
  coverBadge.hidden=!cover;
  coverBadge.dataset.revealed=String(cover===2);
  coverBadge.textContent=cover===2?"부시 · 공격으로 노출":"부시 안";
  for (const button of attackButtons) {
    const mode=p.order?.mode||(input.attackId!==null?input.attackMode:desktop.attackKey!==null?"free":null);
    button.classList.toggle("commanded",mode===button.dataset.attack);
  }
  $("time").textContent=timeLabel(state.time);
  for (const entry of $("combat-feed").children) {
    if (Number(entry.dataset.until)<=state.time) entry.remove();
  }
  $("blue-score").textContent=state.scores[0];
  $("red-score").textContent=state.scores[1];
  $("gold").textContent=Math.floor(p.gold);
  $("level").textContent=p.level;
  const traitState=p.index===0?(p.heatUntil>state.time?p.heat:0)+"/3":
    p.index===2?(p.focusUntil>state.time?p.focusHits:0)+"/3":
    p.index===3?(p.protectAt>state.time?Math.ceil(p.protectAt-state.time)+"초":"준비"):"";
  const passive=$("passive-hud");
  passive.textContent=p.spec.trait[0]+(traitState?" · "+traitState:"");
  passive.classList.toggle("charged",traitState==="3/3" || traitState==="준비");
  passive.title=p.spec.trait[1];
  $("kda").textContent=[p.stats.kills,p.stats.deaths,p.stats.assists].join(" / ");
  $("hp-label").textContent=Math.ceil(p.hp)+" / "+Math.round(p.maxHp);
  percent("hp-fill",fraction(p));
  percent("xp-fill",p.level>=12?1:p.xp/xpNeeded(p.level));
  for (const [i,core] of state.bases.entries()) percent("core-"+i,fraction(core));
  for (const button of buttons) {
    const key=button.dataset.skill;
    const locked=p.level<UNLOCK[key];
    const result=locked?UNLOCK[key]+"레벨":p.cd[key]>.12?Math.ceil(p.cd[key]):"";
    button.classList.toggle("cooling",result!=="");
    button.classList.toggle("ranked",locked);
    button.style.setProperty("--cooldown",String(clamp(p.cd[key]/skillCooldown(p,key),0,1)));
    button.querySelector("b").textContent=result;
  }
  const left=Math.max(0,p.wardAt-state.time);
  $("ward").disabled=left>0||!isAlive(p);
  $("ward-time").textContent=left>0?Math.ceil(left)+"초":"시야";
  for (const camp of state.camps.filter((unit)=>unit.buff)) {
    const status=$("epic-"+camp.buff);
    const ready=isAlive(camp);
    status.textContent=ready?"활성":timeLabel(Math.ceil(Math.max(0,camp.spawnAt-state.time)));
    status.parentElement.classList.toggle("ready",ready);
    status.parentElement.title=camp.name;
  }
  const active=Object.entries(state.buffs[p.team]).filter(([,until])=>until>state.time);
  $("team-buffs").hidden=active.length===0;
  $("team-buffs").textContent=active.map(([kind,until])=>(kind==="fury"?currentArena.reward:"미니언 강화")+" "+Math.ceil(until-state.time)+"초").join("  ·  ");
  updateTargetHud();
  $("respawn").hidden=isAlive(p);
  if (!isAlive(p)) $("respawn").textContent="부활까지 "+Math.max(1,Math.ceil(p.respawn))+"초";
  if ($("shop").open) renderShop();
}
function updateTargetHud() {
  const target=state.p.target;
  const shown=canTarget(target,state.p.team)&&seen(target);
  $("target-panel").hidden=!shown;
  if (!shown) return;
  $("target-icon").className="mini-portrait "+(target.kind==="hero"?"portrait-"+target.index:"target-symbol");
  $("target-icon").textContent=target.kind==="hero"?"":target.team===2?"◆":"▥";
  $("target-name").textContent=unitName(target);
  $("target-hp-label").textContent=Math.ceil(target.hp)+" / "+target.maxHp;
  percent("target-hp",fraction(target));
}
const shop=$("shop");
const shopCards=new Map();
let shopBranch=null,shopSnapshot=null;

function shopAvailable(unit) {return !isAlive(unit)||home(unit);}
function purchase(unit,branch) {
  const cost=buyCost(unit,branch);
  if (!shopAvailable(unit) || cost===null || unit.gold<cost) return false;
  unit.gold-=cost;
  setGear(unit,branch,(unit.gear[branch.key]||0)+1);
  return true;
}
function shopForBot(unit) {
  if ((unit.shopAt||0)>state.time) return;
  unit.shopAt=state.time+1.25;
  const order=GEAR_RECOMMENDATIONS[unit.index].map(key=>GEAR_BY_KEY[key]);
  const first=order.slice(0,3).find(branch=>!unit.gear[branch.key]);
  const upgrade=order.slice(0,3).find(branch=>unit.gear[branch.key]===1);
  const next=first||upgrade||order.find(branch=>buyCost(unit,branch)!==null);
  if (next) purchase(unit,next);
}
function styleGearIcon(icon,branch) {
  icon.style.setProperty("--gear-x",branch.icon[0]*100/3+"%");
  icon.style.setProperty("--gear-y",branch.icon[1]*20+"%");
  icon.style.setProperty("--gear-ink",branch.color);
}
function buildShop() {
  if (shopCards.size) return;
  for (const branch of EQUIPMENT) {
    const card=document.createElement("button");
    card.type="button";
    card.className="gear-card";
    card.innerHTML='<i class="gear-icon" aria-hidden="true"></i><span><strong></strong><small></small></span><b></b>';
    styleGearIcon(card.firstElementChild,branch);
    card.addEventListener("click",()=>{
      shopBranch=branch;
      $("gear-notice").textContent="";
      renderShop();
    });
    $("gear-list").append(card);
    shopCards.set(branch.key,card);
  }
}
function renderShop() {
  const unit=state.p;
  const alive=isAlive(unit), available=shopAvailable(unit), coins=Math.floor(unit.gold);
  $("shop-gold").textContent=coins;
  const status=alive?(available?"기지에서 장비를 구매할 수 있어요.":"전장에서는 장비를 둘러볼 수 있어요."):
    "부활까지 "+Math.max(1,Math.ceil(unit.respawn))+"초 · 지금 장비 구매 가능";
  if ($("shop-status").textContent!==status) $("shop-status").textContent=status;
  const branch=shopBranch,rank=unit.gear[branch.key]||0;
  const price=buyCost(unit,branch),sell=sellValue(unit,branch);
  const buyButton=$("gear-buy"),sellButton=$("gear-sell");
  buyButton.disabled=!available||price===null||coins<price;
  buyButton.textContent=price===null?"최종 장비 장착 중":(rank?"업그레이드":"구매")+"  ◈ "+price;
  sellButton.hidden=!rank;
  sellButton.disabled=!available;
  sellButton.textContent="판매  +"+sell;
  const signature=JSON.stringify([branch.key,unit.index,unit.gear]);
  if (signature===shopSnapshot) return;
  shopSnapshot=signature;
  const recommended=GEAR_RECOMMENDATIONS[unit.index].slice(0,2);
  for (const item of EQUIPMENT) {
    const owned=unit.gear[item.key]||0;
    const card=shopCards.get(item.key);
    card.setAttribute("aria-pressed",String(item===branch));
    card.querySelector("strong").textContent=item.items[Math.min(owned,1)].name;
    card.querySelector("small").textContent=item.category+(recommended.includes(item.key)?" · 추천":"");
    const cost=buyCost(unit,item);
    card.querySelector("b").textContent=cost===null?"완료":"◈ "+cost;
  }
  const item=branch.items[Math.min(rank,1)];
  styleGearIcon($("gear-icon"),branch);
  $("gear-name").textContent=item.name;
  $("gear-tier").textContent=branch.category+" · "+(rank?"상위 장비":"기본 장비");
  const stats=Object.entries(item.stats).map(([key,value])=>{
    const li=document.createElement("li");li.textContent=gearText(key,value);return li;
  });
  $("gear-stats").replaceChildren(...stats);
  $("gear-next").textContent=rank===2?"장착 중 · 판매 시 구매가의 70%를 돌려받아요.":
    rank===1?"장착 중인 "+branch.items[0].name+"에서 차액만 내고 업그레이드해요.":"상위 장비 · "+branch.items[1].name;
  $("gear-count").textContent=Object.keys(unit.gear).length+" / "+EQUIPMENT.length;
  const slots=EQUIPMENT.map(entry=>{
    const worn=unit.gear[entry.key]||0;
    const slot=document.createElement("button");
    slot.type="button";
    slot.className="gear-slot"+(worn?" occupied":"");
    slot.title=worn?entry.items[worn-1].name:entry.category+" 슬롯";
    slot.setAttribute("aria-label",slot.title);
    styleGearIcon(slot,entry);
    slot.addEventListener("click",()=>shopCards.get(entry.key).click());
    if (worn) {
      const icon=document.createElement("i");icon.className="gear-icon";slot.append(icon);
      const level=document.createElement("small");level.textContent=worn===2?"II":"I";slot.append(level);
    } else slot.textContent="·";
    return slot;
  });
  $("gear-slots").replaceChildren(...slots);
}
function closeShop() {
  if (shop.open) shop.close();
}
function openShop() {
  if (state?.phase!=="playing"||shop.open) return;
  clearInput();
  state.p.order=null;
  shopBranch=GEAR_BY_KEY[GEAR_RECOMMENDATIONS[state.p.index][0]];
  $("gear-notice").textContent="";
  buildShop();
  renderShop();
  shop.showModal();
}
function buy() {
  if (state?.phase!=="playing"||!shop.open) return;
  if (state.network) {OnlineDuel.command("buy",{key:shopBranch.key});return;}
  if (!purchase(state.p,shopBranch)) return;
  const item=shopBranch.items[state.p.gear[shopBranch.key]-1];
  $("gear-notice").textContent=item.name+" 장착";
  sound(396,.17,"sine");
  renderShop();
  updateHud();
}
function sell() {
  if (state?.phase!=="playing"||!shop.open||!shopAvailable(state.p)) return;
  if (state.network) {OnlineDuel.command("sell",{key:shopBranch.key});return;}
  const refund=sellValue(state.p,shopBranch);
  if (!refund) return;
  setGear(state.p,shopBranch,0);
  state.p.gold+=refund;
  $("gear-notice").textContent="장비 판매 · +"+refund+" 코인";
  renderShop();
  updateHud();
}
function openScore() {
  if (state?.phase!=="playing") return;
  state.phase="paused";
  state.p.order=null;
  clearInput();
  const list=$("score-roster");
  list.replaceChildren();
  for (const [team,name] of ["청류","적화"].entries()) {
    const section=document.createElement("section");
    const header=document.createElement("h3");
    header.className=team===0?"ally":"enemy";
    const towers=state.towers.filter((tower)=>tower.team===team&&isAlive(tower)).length;
    header.textContent=name+"  ·  "+state.scores[team]+"킬  ·  포탑 "+towers+"/"+(state.network?2:6);
    section.append(header);
    for (const hero of state.heroes.filter((unit)=>unit.team===team)) {
      const row=document.createElement("div");
      const portrait=document.createElement("i");
      portrait.className="mini-portrait portrait-"+hero.index;
      const name=document.createElement("strong");
      name.textContent=unitName(hero)+(hero.player?" (나)":"");
      name.title=hero.spec.name;
      const stats=document.createElement("small");
      stats.textContent="Lv "+hero.level+"  ·  "+[hero.stats.kills,hero.stats.deaths,hero.stats.assists].join("/");
      const contribution=document.createElement("small");
      contribution.className="score-contribution";
      contribution.textContent="막타 "+hero.stats.farm+" · 피해 "+Math.round(hero.stats.damage)+" · 지원 "+Math.round(hero.stats.support);
      row.append(portrait,name,stats,contribution);
      section.append(row);
    }
    list.append(section);
  }
  $("score-dialog").showModal();
}
function closeScore() {
  $("score-dialog").close();
  if (state?.phase==="paused") state.phase="playing";
}
function finish(victory,reason="core") {
  if (state.phase!=="playing") return;
  state.phase="ended";
  clearInput();
  closeShop();
  $("end-title").textContent=victory===null?"무승부":victory?"승리":"패배";
  const {kills,deaths,assists,farm,damage,support}=state.p.stats;
  const duration=timeLabel(state.time);
  $("end-dialog").dataset.result=victory===null?"draw":victory?"victory":"defeat";
  $("end-summary").textContent=({left:victory?"상대가 기권했습니다.":"기권으로 경기가 종료되었습니다.",
    disconnect:"연결이 끊겨 경기가 종료되었습니다.",time:"제한 시간 종료 · 남은 코어와 포탑, 처치 수로 판정"})[reason] ??
    (victory?"적 코어를 파괴했습니다.":"아군 코어가 파괴되었습니다.");
  $("end-contribution").textContent=currentArena.name+" · "+duration;
  const values=[["K / D / A",kills+" / "+deaths+" / "+assists],["미니언 막타",farm],
    ["영웅 피해",Math.round(damage)],["아군 지원",Math.round(support)]];
  $("result-stats").replaceChildren(...values.map(([label,value])=>{
    const item=document.createElement("div");
    const number=document.createElement("strong");number.textContent=value;
    const name=document.createElement("small");name.textContent=label;
    item.append(number,name);
    return item;
  }));
  GameClient.recordMatch(victory,currentArena.name,duration);
  MatchShow.result(victory);
}
function goLobby(page="home") {
  if (state?.network) OnlineDuel.leave();
  clearInput();
  closeShop();
  $("audio-dialog").close();
  MatchShow.reset();
  GameAudio.scene("lobby");
  state=null;
  $("end-dialog").close();
  $("pause-dialog").close();
  battle.hidden=true;
  GameClient.returnTo(typeof page==="string"?page:"home");
}
function pause() {
  if (state?.phase!=="playing") return;
  state.phase="paused";
  state.p.order=null;
  clearInput();
  $("pause-dialog").showModal();
}
function resume() {
  if (state?.phase!=="paused") return;
  $("pause-dialog").close();
  state.phase="playing";
}
function sound(freq,length,wave,volume=.055,delay=0,pitchEnd=.63) {
  if (muted || !audioContext || audioContext.state!=="running") return;
  const osc=audioContext.createOscillator();
  const amp=audioContext.createGain();
  const now=audioContext.currentTime+delay;
  osc.type=wave;
  osc.frequency.setValueAtTime(freq,now);
  osc.frequency.exponentialRampToValueAtTime(freq*pitchEnd,now+length);
  amp.gain.setValueAtTime(.0001,now);
  amp.gain.exponentialRampToValueAtTime(volume*GameAudio.gain(),now+.007);
  amp.gain.exponentialRampToValueAtTime(.0001,now+length);
  osc.connect(amp);
  amp.connect(audioContext.destination);
  osc.start(now);
  osc.stop(now+length+.015);
}
function toggleSound() { GameAudio.toggle(); }
const stick=$("stick");
function showStickCenter() {
  stick.style.left=input.stickOrigin.x+"px";
  stick.style.top=input.stickOrigin.y+"px";
}
function worldDown(event) {
  if (state?.phase!=="playing" || !isAlive(state.p)) return;
  if (event.pointerType==="mouse") {
    controls("desktop");
    rememberCursor(event);
    if (event.button===2) desktopOrder(event);
    if (event.button===0) clickTarget(event,true);
    return;
  }
  controls("touch");
  desktop.move=null;
  resetDesktopAim();
  if (event.button!==0) return;
  const rect=worldCanvas.getBoundingClientRect();
  if (event.clientX-rect.left>=rect.width*.5) { clickTarget(event); return; }
  if (input.stickId!==null) return;
  event.preventDefault();
  input.stickId=event.pointerId;
  input.stickStart=point(event.clientX,event.clientY);
  input.stickOrigin=point(event.clientX,event.clientY);
  input.stickMoved=false;
  stick.hidden=false;
  $("stick-hint").hidden=true;
  input.stickRadius=Math.max(18,stick.getBoundingClientRect().width*.315);
  showStickCenter();
  worldCanvas.setPointerCapture(event.pointerId);
}
function stickPosition(event) {
  if (input.stickId!==event.pointerId) return;
  const radius=input.stickRadius;
  const dx=event.clientX-input.stickOrigin.x, dy=event.clientY-input.stickOrigin.y;
  const length=Math.hypot(dx,dy);
  const deadzone=Math.min(9,radius*.14);
  if (Math.hypot(event.clientX-input.stickStart.x,event.clientY-input.stickStart.y)>deadzone) input.stickMoved=true;
  const nx=length?dx/length:0,ny=length?dy/length:0;
  if (length>radius) {
    input.stickOrigin=point(event.clientX-nx*radius,event.clientY-ny*radius);
    showStickCenter();
  }
  const travel=Math.min(radius,length);
  stick.lastElementChild.style.transform="translate("+nx*travel+"px,"+ny*travel+"px)";
  stick.style.setProperty("--bearing",Math.atan2(dy,dx)+"rad");
  stick.classList.toggle("steering",travel>deadzone);
  const strength=clamp((travel-deadzone)/(radius-deadzone),0,1);
  input.stickX=nx*strength;
  input.stickY=ny*strength;
}
function releaseStick() {
  const pointerId=input.stickId;
  input.stickX=0;
  input.stickY=0;
  input.stickId=null;
  input.stickOrigin=null;
  input.stickStart=null;
  input.stickMoved=false;
  stick.hidden=true;
  stick.classList.remove("steering");
  stick.lastElementChild.style.transform="";
  if (pointerId!==null && worldCanvas.hasPointerCapture?.(pointerId)) worldCanvas.releasePointerCapture(pointerId);
}
function clearInput() {
  releaseStick();
  input.attackId=null;
  input.attackMode="free";
  resetAim();
  resetDesktopAim();
  desktop.move=null;
  desktop.attackKey=null;
  if (state?.network && state.phase!=="ended") OnlineDuel.command("stop");
}
function targetAt(event) {
  const rect=worldCanvas.getBoundingClientRect();
  const hit=point(event.clientX-rect.left,event.clientY-rect.top);
  const enemies=state.units.filter((unit)=>canTarget(unit,state.p.team) && seen(unit) && inView(unit,40));
  let chosen=null, best=1;
  for (const unit of enemies) {
    const anchor=project(unit.x,unit.y,labelHeight(unit)*.56);
    const reach=Math.max(unit.kind==="minion"?17:24,unit.r*surface.zoom+6);
    const score=Math.hypot(hit.x-anchor.x,(hit.y-anchor.y)*.85)/reach;
    if (score<best) { chosen=unit; best=score; }
  }
  return chosen;
}
function clickTarget(event,keepOnMiss=false) {
  if (state?.phase!=="playing" || !isAlive(state.p) || event.button!==0) return;
  const chosen=targetAt(event);
  if (!chosen && keepOnMiss) return;
  if (state.network) OnlineDuel.command("lock",{id:chosen?.id??null});
  state.p.target=chosen;
  state.p.order=null;
  if (event.pointerType==="mouse") desktop.move=null;
  if (chosen) spark(chosen.x,chosen.y,"#ffd68c","marker",chosen.r+12);
  updateTargetHud();
}
function rememberCursor(event) {
  desktop.pointer=point(event.clientX,event.clientY);
}
function cursorWorld() {
  if (!desktop.pointer) return null;
  const rect=worldCanvas.getBoundingClientRect();
  return point(camera.x+(desktop.pointer.x-rect.left-surface.width/2)/surface.zoom,
    camera.y+(desktop.pointer.y-rect.top-surface.height/2)/(surface.zoom*Arena3D.PITCH_SIN));
}
function desktopAim(key) {
  return cursorWorld()||playerAim(key);
}
function desktopOrder(event) {
  if (state?.phase!=="playing"||!isAlive(state.p)||shop.open) return;
  event.preventDefault();
  const p=state.p, target=targetAt(event);
  if (state.network) {
    if (target) OnlineDuel.command("target",{id:target.id});
    else if (cursorWorld()) OnlineDuel.command("move",{point:cursorWorld()});
    return;
  }
  cancelRecall(p);
  p.order=null;
  p.travel=null;
  desktop.move=null;
  if (target) {
    p.target=target;
    p.order={target,until:Infinity,persistent:true,mode:"free"};
    spark(target.x,target.y,"#ffd68c","marker",target.r+12);
  } else {
    p.target=null;
    const aim=cursorWorld();
    const destination=point(clamp(aim.x,48,WIDTH-48),clamp(aim.y,72,HEIGHT-72));
    desktop.move=Navigation.restrictPoint(p,destination,footClearance(p));
    spark(desktop.move.x,desktop.move.y,"#7debd2","marker",20);
  }
  updateTargetHud();
}
function resetDesktopAim() {
  desktop.aim?.button?.classList.remove("aiming");
  desktop.aim=null;
}
const desktopSkills={KeyQ:"q",KeyW:"w",KeyE:"e",KeyR:"r"};
function keyDown(event) {
  if (state?.phase!=="playing" || event.altKey || event.ctrlKey || event.metaKey ||
      $("help-dialog").open || event.target?.matches?.("input,select,textarea,[contenteditable]")) return;
  const code=event.code;
  if (shop.open) {
    if (code==="KeyP") {event.preventDefault();if (!event.repeat) closeShop();}
    return;
  }
  const handled=desktopSkills[code]||["KeyA","Digit1","Digit2","KeyB","KeyG","KeyP","Tab","Escape","KeyS"].includes(code);
  if (!handled) return;
  event.preventDefault();
  if (event.repeat) return;
  controls("desktop");
  releaseStick();
  if (code==="KeyP") {openShop();return;}
  if (code==="Tab") {openScore();return;}
  if (code==="Escape" || code==="KeyS") {
    if (desktop.aim) {resetDesktopAim();return;}
    desktop.move=null;desktop.attackKey=null;state.p.order=null;
    if (state.network) OnlineDuel.command("stop");
    if (code==="Escape") pause();
    return;
  }
  if (!isAlive(state.p)) return;
  if (code==="KeyA") {desktop.attackKey=code;desktop.move=null;state.p.order=null;startAttack();}
  else if (code==="Digit1" || code==="Digit2") {desktop.move=null;state.p.order=null;startAttack(code==="Digit1"?"farm":"siege");}
  else if (code==="KeyB") recall();
  else if (code==="KeyG") placeWard();
  else {
    const key=desktopSkills[code],unit=state.p;
    if (unit.level<UNLOCK[key]) {castPlayer(key);return;}
    if (unit.cd[key]>0 || desktop.aim || input.aim) return;
    const button=buttons.find(candidate=>candidate.dataset.skill===key);
    desktop.aim={key,code,desktop:true,button};
    button?.classList.add("aiming");
  }
}
function keyUp(event) {
  if (desktop.attackKey===event.code) desktop.attackKey=null;
  if (desktop.aim?.code!==event.code) return;
  const key=desktop.aim.key;
  resetDesktopAim();
  castPlayer(key,desktopAim(key));
}
function resetAim() {
  if (input.aim) input.aim.button.classList.remove("aiming");
  input.aim=null;
  $("cancel-aim").hidden=true;
  $("cancel-aim").classList.remove("active");
}
function aimPoint(gesture) {
  const p=state.p;
  if (!gesture.drag) return playerAim(gesture.key);
  const [kind,range]=AIMS[p.index][gesture.key];
  const dx=gesture.x-gesture.startX,dy=gesture.y-gesture.startY;
  const direction=Math.atan2(dy/Arena3D.PITCH_SIN,dx);
  const factor=kind==="zone"?clamp(Math.hypot(dx,dy)/100,.16,1):1;
  return skillPoint(p,point(p.x+Math.cos(direction)*range*factor,p.y+Math.sin(direction)*range*factor),range,direction);
}
function updateGesture(event) {
  const gesture=input.aim;
  if (!gesture || gesture.id!==event.pointerId) return;
  gesture.x=event.clientX;
  gesture.y=event.clientY;
  gesture.drag=Math.hypot(gesture.x-gesture.startX,gesture.y-gesture.startY)>12;
  const box=$("cancel-aim").getBoundingClientRect();
  gesture.cancel=gesture.drag && gesture.x>=box.left && gesture.x<=box.right && gesture.y>=box.top && gesture.y<=box.bottom;
  $("cancel-aim").classList.toggle("active",gesture.cancel);
}
function bindSkill(button) {
  const key=button.dataset.skill;
  button.addEventListener("pointerdown",(event)=>{
    if (event.button!==0 || input.aim || desktop.aim || state?.phase!=="playing" || !isAlive(state.p)) return;
    event.preventDefault();
    if (state.p.level<UNLOCK[key]) {castPlayer(key);return;}
    if (state.p.cd[key]>0) return;
    button.setPointerCapture(event.pointerId);
    input.aim={id:event.pointerId,key,button,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,drag:false,cancel:false};
    $("cancel-aim").hidden=false;
    button.classList.add("aiming");
  });
  button.addEventListener("pointermove",updateGesture);
  button.addEventListener("pointerup",(event)=>{
    if (input.aim?.id!==event.pointerId) return;
    updateGesture(event);
    const gesture=input.aim;
    const aim=aimPoint(gesture);
    resetAim();
    if (!gesture.cancel) castPlayer(key,aim);
  });
  for (const name of ["pointercancel","lostpointercapture"]) {
    button.addEventListener(name,(event)=>{if (input.aim?.id===event.pointerId) resetAim();});
  }
  button.addEventListener("click",(event)=>{if (event.detail===0) castPlayer(key);});
}
function bindAttack(button) {
  const mode=button.dataset.attack;
  button.addEventListener("pointerdown",(event)=>{
    if (event.button!==0 || state?.phase!=="playing" || input.attackId!==null) return;
    event.preventDefault();
    input.attackId=event.pointerId;
    input.attackMode=mode;
    button.setPointerCapture(event.pointerId);
    startAttack(mode);
  });
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) {
    button.addEventListener(name,(event)=>{
      if (input.attackId!==event.pointerId) return;
      input.attackId=null;
      if (event.type==="pointercancel" && state) state.p.order=null;
    });
  }
  button.addEventListener("click",(event)=>{if (event.detail===0) startAttack(mode);});
}
function showDossier() {
  const spec=HEROES[selection];
  const dossier=$("hero-dossier");
  dossier.style.setProperty("--sigil-y",selection*20+"%");
  dossier.style.setProperty("--hero-ink",spec.color);
  $("dossier-portrait").className="portrait portrait-"+selection;
  $("dossier-name").textContent=spec.name;
  $("dossier-role").textContent=spec.type;
  $("dossier-passive").textContent=spec.trait[0];
  $("dossier-passive-text").textContent=spec.trait[1];
  $("dossier-counter").textContent=spec.trait[2];
  $("dossier-action").textContent=spec.name+" 확정 · 출전";
  for (const slot of document.querySelectorAll("[data-dossier]")) {
    const [name,cooldown,description]=spec.skills[slot.dataset.dossier];
    slot.querySelector("strong").textContent=name;
    slot.querySelector("p").textContent=description;
    slot.querySelector("small").textContent=cooldown+"초";
  }
}
function showArenaCards() {
  const gallery=$("arena-cards");
  for (const arena of BATTLEGROUNDS) {
    const card=document.createElement("article");
    card.className="arena-card";card.dataset.arenaCard=arena.id;card.style.setProperty("--arena-ink",arena.ink);
    card.innerHTML="<canvas width='440' height='250' aria-hidden='true'></canvas><div><small class='arena-layout'></small><h3></h3><p></p><small class='arena-buff'></small><button class='arena-practice' type='button'>이 전장에서 연습</button></div>";
    card.querySelector(".arena-layout").textContent=arena.layout;
    card.querySelector(".arena-practice").addEventListener("click",()=>GameClient.practice(arena));
    card.querySelector("h3").textContent=arena.name;
    card.querySelector("p").textContent=arena.brief;
    card.querySelector(".arena-buff").textContent=arena.objective;
    gallery.append(card);
    const mini=card.firstElementChild.getContext("2d");
    if (!mini) continue;
    const map=(p)=>point(18+p.x/WIDTH*404,12+p.y/HEIGHT*226);
    const land=mini.createLinearGradient(0,0,440,250);
    arena.land.forEach((color,i)=>land.addColorStop(i*.5,color));
    mini.fillStyle=land;mini.fillRect(0,0,440,250);
    for (const rock of arena.rocks) {
      const p=map(rock);
      ellipse(mini,p.x,p.y,rock.r*.117,rock.r*.074,arena.land[2]+"b4");
    }
    for (const trail of arena.trails||[]) {
      mini.setLineDash([3,3]);line(mini,trail.map(map),1.8,"#ffe8bc72");mini.setLineDash([]);
    }
    for (const lane of arena.lanes) {
      const route=lane.map(map);
      line(mini,route,11,"#111d27a0");
      line(mini,route,6,arena.road);
      line(mini,route,1.15,"#f8efd4a0");
    }
    for (const channel of [arena.river,...(arena.channels||[])]) {
      line(mini,channel.map(map),arena.depth*.21+5,arena.ink+"88");
      line(mini,channel.map(map),arena.depth*.21,arena.water);
    }
    for (const bridge of [...arena.bridges,...arena.fords]) {
      const p=map(bridge);
      mini.setLineDash(arena.fords.includes(bridge)?[3,3]:[]);
      line(mini,[point(p.x-13,p.y-1),point(p.x+13,p.y+1)],3,"#e8dfba");
    }
    mini.setLineDash([]);
    for (const [i,base] of arena.bases.entries()) {
      const p=map(base);
      ellipse(mini,p.x,p.y,9,7,"#18222a");
      ellipse(mini,p.x,p.y,7,5.5,TEAM[i]);
    }
    for (const [index,lane] of arena.lanes.entries()) {
      for (const [team,nodes] of arena.towers[index].entries()) for (const node of nodes) {
        const p=map(lane[node]);mini.fillStyle=TEAM[team];mini.fillRect(p.x-2,p.y-2,4,4);
      }
    }
    for (const camp of arena.camps) {
      const p=map(camp);
      const r=camp.buff?5:2.4;
      polygon(mini,[[p.x-r,p.y],[p.x,p.y-r],[p.x+r,p.y],[p.x,p.y+r]],camp.color||"#e2c589","#1b2531");
    }
  }
}
showArenaCards();
showDossier();
for (const card of document.querySelectorAll("[data-hero]")) {
  card.addEventListener("click",()=>{
    selection=Number(card.dataset.hero);
    showDossier();
    for (const item of document.querySelectorAll("[data-hero]")) {
      const active=Number(item.dataset.hero)===selection;
      item.setAttribute("aria-pressed",String(active));
      item.classList.toggle("chosen",active);
      item.querySelector(".select-icon").textContent=active?"✓":"○";
    }
  });
}
for (const item of document.querySelectorAll("[data-help]")) item.addEventListener("click",()=>$("help-dialog").showModal());
for (const item of document.querySelectorAll("[data-close]")) item.addEventListener("click",()=>$("help-dialog").close());
$("pause").addEventListener("click",pause);
$("open-score").addEventListener("click",openScore);
$("score-close").addEventListener("click",closeScore);
$("score-dialog").addEventListener("cancel",(event)=>{event.preventDefault();closeScore();});
$("resume").addEventListener("click",resume);
$("quit").addEventListener("click",goLobby);
$("end-lobby").addEventListener("click",goLobby);
$("pause-dialog").addEventListener("cancel",(event)=>{event.preventDefault(); resume();});
$("end-dialog").addEventListener("cancel",(event)=>{event.preventDefault(); goLobby();});
$("recall").addEventListener("click",recall);
$("ward").addEventListener("click",placeWard);
$("map-toggle").addEventListener("click",()=>{
  const expanded=$("map-wrap").classList.toggle("expanded");
  $("map-toggle").setAttribute("aria-expanded",String(expanded));
  $("map-toggle").setAttribute("aria-label",expanded?"전술 지도 접기":"전술 지도 확대");
});
$("target-clear").addEventListener("click",()=>{
  if (state.network) OnlineDuel.command("lock",{id:null});
  state.p.target=null;
  state.p.order=null;
  updateTargetHud();
});
$("shop-open").addEventListener("click",openShop);
$("shop-close").addEventListener("click",closeShop);
$("gear-buy").addEventListener("click",buy);
$("gear-sell").addEventListener("click",sell);
for (const button of buttons) bindSkill(button);
for (const button of attackButtons) bindAttack(button);
$("sound").addEventListener("click",toggleSound);
worldCanvas.addEventListener("contextmenu",(event)=>event.preventDefault());
worldCanvas.addEventListener("pointerdown",worldDown);
worldCanvas.addEventListener("pointermove",event=>{
  if (event.pointerType==="mouse") rememberCursor(event);
  else stickPosition(event);
});
window.addEventListener("keydown",keyDown);
window.addEventListener("keyup",keyUp);
$("score-dialog").addEventListener("keydown",event=>{
  if (event.code==="Tab" && !event.repeat) {event.preventDefault();closeScore();}
});
worldCanvas.addEventListener("pointerup",(event)=>{
  if (event.pointerId!==input.stickId) return;
  stickPosition(event);
  const tap=!input.stickMoved;
  releaseStick();
  if (tap) clickTarget(event,true);
});
for (const name of ["pointercancel","lostpointercapture"]) {
  worldCanvas.addEventListener(name,(event)=>{if (event.pointerId===input.stickId) releaseStick();});
}
worldCanvas.addEventListener("webglcontextlost",(event)=>{
  event.preventDefault();
  renderer=null;
  if (!prepareRenderer(false)) {
    pause();
    $("resume").disabled=true;
    $("resume").textContent="3D 화면 복구 중";
  }
});
worldCanvas.addEventListener("webglcontextrestored",()=>{
  const fallback=renderer;
  renderer=null;
  const restored=prepareRenderer() || Boolean(fallback);
  renderer??=fallback;
  $("resume").disabled=!restored;
  $("resume").textContent=restored?"전투 계속 →":"3D 화면을 열 수 없습니다";
});
$("graphics-close").addEventListener("click",()=>$("graphics-dialog").close());
const scaleControl=$("control-scale");
function applyControlScale(raw) {
  const scale=clamp(Number(raw)||100,85,120);
  battle.style.setProperty("--control-scale",String(scale/100));
  scaleControl.value=String(scale);
  $("control-scale-value").textContent=scale+"%";
}
try { applyControlScale(localStorage.getItem("emberline.controlScale")); }
catch { applyControlScale(100); }
scaleControl.addEventListener("input",()=>{
  applyControlScale(scaleControl.value);
  try { localStorage.setItem("emberline.controlScale",scaleControl.value); } catch {}
});
window.addEventListener("resize",()=>{clearInput();resize();});
window.addEventListener("blur",clearInput);
document.addEventListener("visibilitychange",()=>{if (document.hidden && !state?.network) pause();});

let lastNetworkDraw=null;
function frame(now) {
  const frameGap=now-previous;
  const dt=Math.min(frameGap/1000,.12);
  previous=now;
  if (state && renderer && !battle.hidden) {
    const redraw=state.phase==="playing" || state.redraw;
    if (state.network && state.phase!=="ended") {
      if (!document.hidden && lastNetworkDraw!==null && frameGap>=120) OnlineDuel.noteScreenDelay(frameGap);
      const interval=1000/(softwareCanvas.hidden?60:30);
      const elapsed=lastNetworkDraw===null?interval:now-lastNetworkDraw;
      if (elapsed>=interval-1 || state.redraw) {
        lastNetworkDraw=now;
        OnlineDuel.interpolate(now);
        centerCamera(1-Math.exp(-Math.min(elapsed/1000,.12)*12));
        draw();
        state.redraw=false;
      }
    } else if (state.phase==="playing") {
      const steps=Math.max(1,Math.ceil(dt/.028));
      for (let step=0;step<steps && state.phase==="playing";step++) update(dt/steps);
      centerCamera(1-Math.exp(-dt*12));
    }
    if (redraw && !state.network) { draw(); state.redraw=false; }
  } else lastNetworkDraw=null;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

"use strict";

const GEAR_STATS={damage:"기본 공격 피해",skill:"스킬 위력",health:"최대 체력",guard:"피해 감소",
  speed:"이동 속도",tempo:"공격 속도",haste:"스킬 재사용 대기시간 감소"};
const EQUIPMENT=[
  {key:"blade",category:"공격",icon:[0,5],color:"#ffbb83",
    items:[{name:"화염석 검",price:260,stats:{damage:12}},
      {name:"잿불 대검",price:760,stats:{damage:31}}]},
  {key:"quiver",category:"연사",icon:[0,2],color:"#d0e39e",
    items:[{name:"바람깃",price:250,stats:{damage:4,tempo:10}},
      {name:"폭풍 화살통",price:740,stats:{damage:14,tempo:26}}]},
  {key:"rune",category:"마법",icon:[0,1],color:"#a4d7ff",
    items:[{name:"별빛 수정",price:280,stats:{skill:10}},
      {name:"극야의 홀",price:820,stats:{skill:27,haste:8}}]},
  {key:"armor",category:"방어",icon:[1,3],color:"#e0c1ed",
    items:[{name:"현무암 갑옷",price:270,stats:{health:130,guard:4}},
      {name:"철벽 판금",price:790,stats:{health:355,guard:12}}]},
  {key:"charm",category:"재사용",icon:[3,4],color:"#a2e5cb",
    items:[{name:"정령의 부적",price:250,stats:{health:60,haste:8}},
      {name:"순환의 등불",price:740,stats:{health:180,haste:19}}]},
  {key:"boots",category:"이동",icon:[2,2],color:"#ebd494",
    items:[{name:"질풍 장화",price:215,stats:{speed:12}},
      {name:"별바람 장화",price:590,stats:{speed:24,guard:3}}]}
];
const GEAR_RECOMMENDATIONS=[
  ["blade","armor","boots","quiver","charm","rune"],
  ["rune","charm","boots","armor","blade","quiver"],
  ["quiver","blade","boots","armor","charm","rune"],
  ["armor","charm","boots","blade","rune","quiver"],
  ["charm","rune","boots","armor","quiver","blade"]
];
const GEAR_BY_KEY=Object.fromEntries(EQUIPMENT.map(branch=>[branch.key,branch]));

function gearText(stat,value) {
  const suffix=["skill","guard","tempo","haste"].includes(stat)?"%":"";
  return GEAR_STATS[stat]+" +"+value+suffix;
}
function buyCost(unit,branch) {
  const rank=unit.gear[branch.key]||0;
  return rank>=branch.items.length?null:branch.items[rank].price-(branch.items[rank-1]?.price||0);
}
function sellValue(unit,branch) {
  return Math.floor((branch.items[(unit.gear[branch.key]||0)-1]?.price||0)*.70);
}
function setGear(unit,branch,rank) {
  const health=unit.hp/unit.maxHp;
  const oldBonus=unit.bonuses.health;
  if (rank===0) delete unit.gear[branch.key]; else unit.gear[branch.key]=rank;
  for (const stat of Object.keys(GEAR_STATS)) unit.bonuses[stat]=0;
  for (const [key,level] of Object.entries(unit.gear)) {
    for (const [stat,value] of Object.entries(GEAR_BY_KEY[key].items[level-1].stats)) unit.bonuses[stat]+=value;
  }
  unit.maxHp+=unit.bonuses.health-oldBonus;
  unit.hp=health>0?Math.max(1,Math.min(unit.maxHp,unit.maxHp*health)):0;
}

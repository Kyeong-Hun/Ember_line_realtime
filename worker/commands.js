const MODE_SET=new Set(["free","farm","siege"]);
const SKILL_SET=new Set(["q","w","e","r"]);
function readPoint(value) {
  if (!Number.isFinite(value?.x)||!Number.isFinite(value?.y)) return null;
  return {x:clamp(value.x,0,WIDTH),y:clamp(value.y,0,HEIGHT)};
}
function readActions(actions) {
  if (!Array.isArray(actions)) return [];
  const valid=[];
  for (const action of actions.slice(0,8)) {
    if (!action) continue;
    const {kind,key,id,mode}=action;
    const point=readPoint(action.point);
    if (kind==="cast" && SKILL_SET.has(key)) valid.push({kind,key,point});
    else if (kind==="move" && point) valid.push({kind,point});
    else if ((kind==="lock" || kind==="target") && (id===null || Number.isSafeInteger(id))) valid.push({kind,id});
    else if (kind==="attack" && MODE_SET.has(mode)) valid.push({kind,mode});
    else if ((kind==="buy" || kind==="sell") && Object.hasOwn(GEAR_BY_KEY,key)) valid.push({kind,key});
    else if (kind==="stop" || kind==="ward" || kind==="recall") valid.push({kind});
  }
  return valid;
}
function acceptInput(player,message) {
  if (!Number.isSafeInteger(message.seq)||message.seq!==player.seq+1) return;
  player.seq=message.seq;
  const input=message.input;
  const x=Number.isFinite(input?.x)?clamp(input.x,-1,1):0;
  const y=Number.isFinite(input?.y)?clamp(input.y,-1,1):0;
  const magnitude=Math.max(1,Math.hypot(x,y));
  player.input={x:x/magnitude,y:y/magnitude,hold:MODE_SET.has(input?.hold)?input.hold:null};
  player.actions.push(...readActions(message.actions).slice(0,Math.max(0,12-player.actions.length)));
}

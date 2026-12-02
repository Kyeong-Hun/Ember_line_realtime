const TICK_MS=125;
const WAITING_TTL=15*60*1000;
const LIVE_TTL=20*60*1000;
const FINAL_TTL=3*60*1000;
const MAX_ATTEMPTS=5;
const ROOM_CHARS="23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const JSON_HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
class ApiError extends Error {
  constructor(status,message) {super(message);this.status=status;}
}
const fail=(status,message)=>{throw new ApiError(status,message);};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:JSON_HEADERS});
const blankInput=()=>({x:0,y:0,hold:null});
const newPlayer=(proof,pick,seen)=>({proof,pick,seen,seq:0,input:blankInput(),actions:[]});
const validCode=code=>typeof code==="string"&&/^[2-9A-HJ-NP-Z]{6}$/.test(code);
const validPick=pick=>Number.isInteger(pick)&&pick>=0&&pick<HEROES.length;
const randomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>ROOM_CHARS[n&31]).join("");
function expiry(room,now) {
  return now+(room.status==="ended"?FINAL_TTL:room.status==="waiting"?WAITING_TTL:LIVE_TTL);
}
async function proofFor(account,token) {
  if (typeof token!=="string" || !/^[a-f0-9]{48}$/.test(token)) fail(400,"방 접속 정보가 올바르지 않습니다.");
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(account+"|"+token));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
function response(room,seat,now,match) {
  return {code:room.code,seat,status:room.status,ack:room.players[seat].seq,
    startsIn:Math.max(0,room.startsAt-now)||0,picks:room.players.map(p=>p.pick),
    frame:match?viewOfMatch(match,seat,room.status==="ended"):null,result:room.result??null};
}
async function createRoom(db,account,proof,pick,now) {
  if (!validPick(pick)) fail(400,"영웅을 먼저 선택해 주세요.");
  const old=await db.prepare("SELECT document FROM duel_rooms WHERE creator=? AND create_proof=? AND expires>?")
    .bind(account,proof,now).first();
  if (old) {
    const room=JSON.parse(old.document);
    return response(room,0,now,room.match?unpackMatch(room.match):null);
  }
  await db.prepare("DELETE FROM duel_rooms WHERE expires<=?").bind(now).run();
  for (let attempt=0;attempt<MAX_ATTEMPTS;attempt++) {
    const code=randomCode();
    const room={code,status:"waiting",players:[newPlayer(proof,pick,now)],startsAt:null,lastTick:null,match:null};
    const saved=await db.prepare(
      "INSERT OR IGNORE INTO duel_rooms (code, creator, create_proof, expires, document) "+
      "SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM duel_rooms WHERE creator=? AND expires>?) < 8")
      .bind(code,account,proof,expiry(room,now),JSON.stringify(room),account,now).run();
    if (saved.meta.changes===1) return response(room,0,now,null);
    const retry=await db.prepare("SELECT document FROM duel_rooms WHERE creator=? AND create_proof=? AND expires>?")
      .bind(account,proof,now).first();
    if (retry) return response(JSON.parse(retry.document),0,now,null);
  }
  fail(429,"열린 방이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
}
async function accessRoom(db,action,message,proof) {
  if (!validCode(message.code)) fail(400,"방 코드 6자리를 확인해 주세요.");
  for (let attempt=0;attempt<MAX_ATTEMPTS;attempt++) {
    const now=Date.now();
    const row=await db.prepare("SELECT revision,expires,document FROM duel_rooms WHERE code=?").bind(message.code).first();
    if (!row || row.expires<=now) {
      if (action==="leave") return {status:"closed"};
      fail(404,"방을 찾을 수 없습니다. 코드를 다시 확인해 주세요.");
    }
    const room=JSON.parse(row.document);
    let seat=room.players.findIndex(player=>player.proof===proof);
    let match=null;
    if (action==="join" && seat<0) {
      if (room.status!=="waiting") fail(409,"이미 시작했거나 닫힌 방입니다.");
      if (now-room.players[0].seen>20000) fail(409,"방을 만든 플레이어가 연결을 기다리고 있습니다.");
      if (!validPick(message.pick)) fail(400,"영웅을 먼저 선택해 주세요.");
      seat=1;
      room.players.push(newPlayer(proof,message.pick,now));
      room.status="live";
      room.startsAt=room.lastTick=now+3000;
      match=createMatch(room.players.map(player=>player.pick));
    }
    if (seat<0) fail(403,"이 방의 접속 정보가 만료되었습니다.");
    if (room.status==="ended" || room.status==="closed") {
      return response(room,seat,now,room.match?unpackMatch(room.match):null);
    }
    const player=room.players[seat];
    player.seen=Math.max(player.seen,now);
    if (!match && room.match) match=unpackMatch(room.match);
    if (action==="leave") {
      if (room.status==="waiting") room.status="closed";
      else {
        room.status="ended";
        room.result=match.result={winner:1-seat,reason:"left"};
        match.phase="ended";
      }
    } else if (room.status==="live") {
      // The clock, combat and ordering run only in the Worker. Either seat can poll.
      // A conditional write makes a tick commit at most once across concurrent requests.
      const elapsed=now-room.lastTick;
      if (!room.players.some(entry=>now-entry.seen<45000 && entry!==player) &&
          now-room.startsAt>45000) {
        room.status="ended";
        room.result=match.result={winner:seat,reason:"disconnect"};
        match.phase="ended";
      } else {
        if (elapsed>=TICK_MS) {
          const ticks=Math.min(3,Math.floor(elapsed/TICK_MS));
          tickMatch(match,room.players,now,ticks*TICK_MS/1000);
          room.lastTick=now-elapsed%TICK_MS;
          if (match.result) {room.status="ended";room.result=match.result;}
        }
        if (action==="sync" && room.status==="live") acceptInput(player,message);
      }
    }
    room.match=match?packMatch(match):null;
    const deadline=room.status==="closed"?now+15000:expiry(room,now);
    const saved=await db.prepare("UPDATE duel_rooms SET revision=revision+1,expires=?,document=? WHERE code=? AND revision=?")
      .bind(deadline,JSON.stringify(room),room.code,row.revision).run();
    if (saved.meta.changes===1) return response(room,seat,now,match);
  }
  fail(503,"경기를 동기화 중입니다. 잠시 후 다시 연결합니다.");
}
const MIME={css:"text/css; charset=utf-8",html:"text/html; charset=utf-8",js:"text/javascript; charset=utf-8",
  webp:"image/webp",png:"image/png",jpg:"image/jpeg",svg:"image/svg+xml"};
async function handle(request,env) {
  const url=new URL(request.url);
  const path=url.pathname;
  if (path.startsWith("/api/duel/")) {
    const account=request.headers.get("oai-authenticated-user-id");
    if (!account) fail(401,"로그인한 뒤 다시 시도해 주세요.");
    if (!env.DB) fail(503,"대전 서버를 준비 중입니다.");
    const action=path.split("/").pop();
    if (action==="health" && request.method==="GET") {
      await env.DB.prepare("SELECT code FROM duel_rooms LIMIT 1").first();
      return json({ready:true});
    }
    if (request.method!=="POST" || !["create","join","sync","leave"].includes(action)) fail(404,"주소를 찾을 수 없습니다.");
    const origin=request.headers.get("origin");
    if ((origin && origin!==url.origin) || request.headers.get("sec-fetch-site")==="cross-site") fail(403,"게임 화면에서 다시 접속해 주세요.");
    if (!request.headers.get("content-type")?.startsWith("application/json")) fail(415,"요청 형식이 올바르지 않습니다.");
    if (Number(request.headers.get("content-length"))>4096) fail(413,"요청이 너무 큽니다.");
    const raw=await request.text();
    if (raw.length>4096) fail(413,"요청이 너무 큽니다.");
    let message;
    try {message=JSON.parse(raw);} catch {fail(400,"요청 형식이 올바르지 않습니다.");}
    if (!message || typeof message!=="object" || Array.isArray(message)) fail(400,"요청 형식이 올바르지 않습니다.");
    const proof=await proofFor(account,message.token);
    const result=action==="create"?await createRoom(env.DB,account,proof,message.pick,Date.now()):
      await accessRoom(env.DB,action,message,proof);
    return json(result);
  }
  const asset=path==="/"?"/index.html":path;
  if (!Object.hasOwn(ASSETS,asset)) return new Response("Not found",{status:404});
  if (request.method!=="GET" && request.method!=="HEAD") return new Response(null,{status:405,headers:{allow:"GET, HEAD"}});
  const ext=asset.split(".").pop();
  const headers={"content-type":MIME[ext],"x-content-type-options":"nosniff",
    "cache-control":ext==="html"?"no-cache":"public, max-age=3600"};
  return new Response(request.method==="HEAD"?null:Uint8Array.from(atob(ASSETS[asset]),char=>char.charCodeAt(0)),{headers});
}
export default {async fetch(request,env) {
  try {return await handle(request,env);}
  catch (error) {
    if (error instanceof ApiError) return json({error:error.message},error.status);
    console.error(error);
    return json({error:"대전 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요."},503);
  }
}};

import { createHash, randomInt } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { sharedSimulation } from "../scripts/shared-simulation.mjs";
import duelFrame from "../dist/duel-frame.js";

const simulation = await sharedSimulation();
const {
  HEROES, createMatch, tickMatch, viewOfMatch, acceptInput
} = await import("data:text/javascript;base64," + Buffer.from(simulation +
  "\nexport {HEROES,createMatch,tickMatch,viewOfMatch,acceptInput};").toString("base64"));

const STEP = 25;
const ROOM_TTL = 15 * 60_000;
const FINISHED_TTL = 3 * 60_000;
const MAX_ROOMS = 80;
const MAX_PAYLOAD = 4096;
const MAX_BACKLOG = 64 * 1024;
const MAX_UNACKED_FRAMES = 8;
const PACKED_WINDOW = 6;
const INPUT_TIMEOUT = 1000;
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const publicOrigin = process.env.EMBERLINE_PUBLIC_ORIGIN;
const rooms = new Map();
const seats = new Map();
const queue = new Set();

const stopInput = player => { player.input = {x:0,y:0,hold:null}; player.actions.length = 0; };
const proof = token => typeof token === "string" && /^[a-f0-9]{48}$/.test(token)
  ? createHash("sha256").update(token).digest("hex") : null;

function allocate(player, automatic) {
  let code;
  do {
    code = Array.from({length:6}, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  } while (rooms.has(code));
  const room = {code, automatic, status:"waiting", players:[player], expires:Date.now()+ROOM_TTL, steps:0};
  rooms.set(code,room);
  place(player,room,0);
  if (automatic) queue.add(player);
  return room;
}

function place(player,room,seat) {
  player.room = room;
  player.seat = seat;
  seats.set(player.proof,player);
}

function begin(room, guest, now) {
  room.players.push(guest);
  place(guest,room,1);
  room.status = "live";
  room.startsAt = now+3000;
  room.lastStep = room.startsAt;
  room.match = createMatch(room.players.map(player=>player.pick));
  for (const [seat,player] of room.players.entries()) room.match.heroes[seat].nickname=player.nickname;
  queue.delete(room.players[0]);
  queue.delete(guest);
}

function stateFor(player,now) {
  const room = player.room;
  return {code:room.code,automatic:room.automatic,seat:player.seat,status:room.status,ack:player.seq,
    startsIn:room.startsAt ? Math.max(0,room.startsAt-now) : 0,
    picks:room.players.map(member=>member.pick),
    frame:room.match ? viewOfMatch(room.match,player.seat,room.status==="ended") : null,
    result:room.result ?? null};
}

function send(socket,value) {
  if (socket?.readyState===WebSocket.OPEN && socket.bufferedAmount<=MAX_BACKLOG) {
    socket.send(JSON.stringify(value));
  }
}

function broadcast(room,now) {
  for (const player of room.players) {
    const socket=player.socket;
    if (socket?.readyState!==WebSocket.OPEN || socket.bufferedAmount>MAX_BACKLOG) continue;
    const flow=socket.frameFlow;
    if (flow && room.status==="live") {
      const limit=flow.packed?PACKED_WINDOW:MAX_UNACKED_FRAMES;
      if (flow.sent-flow.ack>=limit) continue;
      if (flow.packed && now<flow.nextSend) continue;
    }
    const state={type:"state",...stateFor(player,now)};
    if (flow) {
      state.frameId=++flow.sent;
      if (flow.packed && state.frame) {
        state.frame=duelFrame.pack(state.frame);
        state.frameFormat=1;
        flow.sentAt[state.frameId%PACKED_WINDOW]=now;
        // Spread snapshots out for a slow connection while the simulation keeps ticking.
        flow.nextSend=now+Math.max(0,Math.min(250,flow.ackDelay/4)-10);
      }
    }
    send(socket,state);
  }
}

function finish(room,winner,reason) {
  if (room.status!=="live") return;
  room.status = "ended";
  room.result = room.match.result = {winner,reason};
  room.match.phase = "ended";
  room.expires = Date.now()+FINISHED_TTL;
  broadcast(room,Date.now());
}

function remove(room) {
  rooms.delete(room.code);
  for (const player of room.players) {
    queue.delete(player);
    if (player.room!==room) continue;
    seats.delete(player.proof);
    player.socket?.close(1000,"Room closed");
  }
}

function matchWaiting(now) {
  const ready = [...queue].filter(player=>player.socket?.readyState===WebSocket.OPEN);
  for (let index=1; index<ready.length; index+=2) {
    const first = ready[index-1], second = ready[index];
    rooms.delete(second.room.code);
    begin(first.room,second,now);
    broadcast(first.room,now);
  }
}

const loop = setInterval(()=>{
  const now=Date.now();
  matchWaiting(now);
  for (const room of rooms.values()) {
    if (room.status==="waiting" && room.automatic && !room.players[0].socket &&
        now-room.players[0].seen>20_000) { remove(room);continue; }
    if (room.status!=="live") {
      if (room.expires<=now) remove(room);
      continue;
    }
    const elapsed = now-room.lastStep;
    if (elapsed<STEP) continue;
    const steps = Math.min(4,Math.floor(elapsed/STEP));
    room.lastStep = now-elapsed%STEP;
    room.steps += steps;
    const present = room.players.map(player=>now-player.seen<45_000);
    if (!present.every(Boolean)) {
      finish(room,present[0]===present[1]?null:present[0]?0:1,"disconnect");
      continue;
    }
    for (const player of room.players) {
      const {x,y,hold}=player.input;
      if (now-player.seen>INPUT_TIMEOUT && (x || y || hold || player.actions.length)) stopInput(player);
    }
    tickMatch(room.match,room.players,now,steps*STEP/1000);
    if (room.match.phase==="ended") {
      finish(room,room.match.result.winner,room.match.result.reason);
    } else if (room.steps%2<steps) broadcast(room,now);
  }
},STEP);
loop.unref();

const MIME = {html:"text/html; charset=utf-8", css:"text/css; charset=utf-8", js:"text/javascript; charset=utf-8",
  webp:"image/webp",png:"image/png",jpg:"image/jpeg",svg:"image/svg+xml",mp3:"audio/mpeg"};
const assetRoot = new URL("../dist/",import.meta.url);
const version = process.env.EMBERLINE_BUILD_ID || "frontier-realtime10";
const html = (await readFile(new URL("index.html",assetRoot),"utf8"))
  .replace("<html ", '<html data-pvp-transport="websocket" ')
  .replaceAll("v=frontier10","v="+encodeURIComponent(version));
const json = (res,code,value) => {
  res.writeHead(code,{"content-type":"application/json; charset=utf-8","cache-control":"no-store"});
  res.end(JSON.stringify(value));
};
const problem = (res,code,error) => json(res,code,{error});
function sameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return false;
  try {
    return publicOrigin ? new URL(origin).origin===new URL(publicOrigin).origin :
      new URL(origin).host===request.headers.host;
  } catch { return false; }
}
async function readMessage(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size>MAX_PAYLOAD) return null;
    chunks.push(chunk);
  }
  try {return JSON.parse(Buffer.concat(chunks).toString("utf8"));} catch {return null;}
}

async function roomRequest(req,res,action) {
  if (!sameOrigin(req)) return problem(res,403,"게임 주소를 통해 접속해 주세요.");
  if (!req.headers["content-type"]?.startsWith("application/json")) return problem(res,415,"요청 형식이 올바르지 않습니다.");
  const message = await readMessage(req);
  const key = proof(message?.token);
  if (!key) return problem(res,400,"접속 정보가 올바르지 않습니다.");
  const now = Date.now();
  const previous = seats.get(key);
  if (action==="leave") {
    if (previous?.room.status==="live") finish(previous.room,1-previous.seat,"left");
    else if (previous?.room.status==="waiting") remove(previous.room);
    return json(res,200,{status:"closed"});
  }
  if (previous) return json(res,200,stateFor(previous,now));
  if (!HEROES[message.pick] || !Number.isInteger(message.pick)) return problem(res,400,"영웅을 먼저 선택해 주세요.");
  const name=typeof message.nickname==="string"?message.nickname.normalize("NFKC").trim():"";
  const nickname=/^[\p{L}\p{N}_]{2,16}$/u.test(name)?name:undefined;
  const player = {proof:key,pick:message.pick,nickname,seen:now,seq:0,input:{x:0,y:0,hold:null},actions:[],socket:null};
  if (action==="join") {
    const room = typeof message.code==="string" ? rooms.get(message.code) : null;
    if (!room || room.automatic) return problem(res,404,"방 코드가 올바르지 않습니다.");
    if (room.status!=="waiting") return problem(res,409,"이미 시작했거나 닫힌 방입니다.");
    if (now-room.players[0].seen>20_000 || room.players[0].socket?.readyState!==WebSocket.OPEN)
      return problem(res,409,"친구가 서버에 다시 연결하는 중입니다.");
    begin(room,player,now);
    broadcast(room,now);
  } else {
    if (rooms.size>=MAX_ROOMS) return problem(res,503,"열려 있는 경기가 많습니다. 잠시 후 다시 시도해 주세요.");
    allocate(player,action==="queue");
  }
  return json(res,200,stateFor(player,now));
}

const app = createServer(async(req,res)=>{
  const path = new URL(req.url,"http://localhost").pathname;
  try {
    if (path==="/healthz" && req.method==="GET") return json(res,200,{status:"ok", transport:"websocket", updateHz:40});
    const action = path.startsWith("/api/duel/") ? path.slice(10) : "";
    if (req.method==="POST" && ["create","join","queue","leave"].includes(action)) return await roomRequest(req,res,action);
    if (req.method!=="GET" && req.method!=="HEAD") return problem(res,404,"주소를 찾을 수 없습니다.");
    const asset = path==="/" ? "index.html" : path.slice(1);
    if (!/^(?:[a-z0-9-]+\.(?:html|css|js)|assets\/[a-z0-9-]+\.(?:webp|png|jpg|svg|mp3))$/.test(asset))
      return problem(res,404,"주소를 찾을 수 없습니다.");
    const content = asset==="index.html" ? html : await readFile(new URL(asset,assetRoot));
    const type=MIME[asset.split(".").pop()];
    const headers={"content-type":type,"x-content-type-options":"nosniff","cache-control":"no-cache"};
    if (type==="audio/mpeg") {
      headers["accept-ranges"]="bytes";
      const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range??"");
      if (range && (range[1] || range[2])) {
        const start=range[1]?Number(range[1]):Math.max(0,content.length-Number(range[2]));
        const end=range[1]&&range[2]?Math.min(content.length-1,Number(range[2])):content.length-1;
        if (start>end) {
          res.writeHead(416,{...headers,"content-range":`bytes */${content.length}`});
          return res.end();
        }
        res.writeHead(206,{...headers,"content-range":`bytes ${start}-${end}/${content.length}`,"content-length":end-start+1});
        return res.end(req.method==="HEAD"?undefined:content.subarray(start,end+1));
      }
      headers["content-length"]=content.length;
    }
    res.writeHead(200,headers);
    res.end(req.method==="HEAD"?undefined:content);
  } catch (error) {
    if (error.code==="ENOENT") return problem(res,404,"주소를 찾을 수 없습니다.");
    console.error(error);
    if (!res.headersSent) problem(res,500,"경기 서버 오류가 발생했습니다.");
    else res.destroy();
  }
});

const sockets = new WebSocketServer({noServer:true,maxPayload:MAX_PAYLOAD});
app.on("upgrade",(request,socket,head)=>{
  if (request.url!=="/realtime" || !sameOrigin(request) || sockets.clients.size>=MAX_ROOMS*3) {
    socket.destroy();
    return;
  }
  sockets.handleUpgrade(request,socket,head,connection=>sockets.emit("connection",connection));
});
sockets.on("connection",socket=>{
  let player;
  let windowAt=Date.now(), messages=0;
  const deadline=setTimeout(()=>socket.close(1008,"Join required"),4500);
  socket.on("error",()=>{});
  socket.on("close",()=>{
    clearTimeout(deadline);
    if (player?.socket===socket) {
      player.socket=null;
      stopInput(player);
    }
  });
  socket.on("message",bytes=>{
    const now=Date.now();
    if (now-windowAt>=1000) {windowAt=now;messages=0;}
    if (++messages>110) {socket.close(1008,"Too many messages");return;}
    let data;
    try {data=JSON.parse(bytes.toString());} catch {socket.close(1007,"Invalid message");return;}
    if (!player) {
      const seat=data?.type==="attach" && seats.get(proof(data.token));
      if (!seat) {
        send(socket,{type:"invalid",error:"경기 접속 정보가 만료됐습니다. 다시 입장해 주세요."});
        socket.close(1008,"Invalid seat");
        return;
      }
      clearTimeout(deadline);
      seat.socket?.close(4001,"Replaced");
      player=seat;
      player.socket=socket;
      if (data.frameFlow===true) {
        socket.frameFlow={sent:0,ack:0,packed:data.frameFormat===1,sentAt:[],ackDelay:0,nextSend:0};
      }
      player.seen=now;
      stopInput(player);
      send(socket,{type:"state",...stateFor(player,now)});
      return;
    }
    if (player.socket!==socket) return;
    if (data?.type==="ping" && typeof data.nonce==="number") {
      send(socket,{type:"pong",nonce:data.nonce});
      return;
    }
    if (data?.type==="input" || data?.type==="frameAck") {
      const flow=socket.frameFlow;
      if (flow && Number.isSafeInteger(data.frameAck) && data.frameAck>flow.ack && data.frameAck<=flow.sent) {
        if (flow.packed) {
          const delay=now-flow.sentAt[data.frameAck%PACKED_WINDOW];
          if (delay>=0) flow.ackDelay=flow.ackDelay*.7+delay*.3;
        }
        flow.ack=data.frameAck;
      }
      if (data.type==="frameAck") return;
      player.seen=now;
      const playing=player.room.status==="live" && now>=player.room.startsAt;
      acceptInput(player,playing?data:{seq:data.seq});
    }
    if (data?.type==="leave") {
      if (player.room.status==="live") finish(player.room,1-player.seat,"left");
      else if (player.room.status==="waiting") remove(player.room);
    }
  });
});
const heartbeat=setInterval(()=>{
  for (const socket of sockets.clients) {
    if (socket.awaitingPong) {socket.terminate();continue;}
    socket.awaitingPong=true;
    socket.ping();
    socket.once("pong",()=>{socket.awaitingPong=false;});
  }
},10_000);
heartbeat.unref();

const port=Number(process.env.PORT)||4173;
app.listen(port,process.env.HOST||"0.0.0.0",()=>console.log("EMBERLINE WebSocket server ready on port "+port));

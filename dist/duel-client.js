"use strict";

const OnlineDuel=(()=>{
  const realtime=document.documentElement.dataset.pvpTransport==="websocket";
  const storageKey=realtime?"emberline.realtime":"emberline.duel";
  const dialog=$("duel-dialog"), loader=$("match-loader");
  const pingInterval=750, pingTimeout=3500, connectionTimeout=4500;
  const queue=[];
  let session=restore(), running=false, busy=false, timer, generation=0;
  let pending=null, sequence=0, misses=0, loadingArena=false;
  let latest=null, firstTick=0, lastNetwork=null;
  let socket=null, socketReady=false, pushTimer, pingTimer, frameAck=0, hiddenAt=null;
  $("duel-find").hidden=!realtime;

  function restore() {
    try {
      const value=JSON.parse(sessionStorage.getItem(storageKey));
      return value?.code&&value?.token?value:null;
    } catch { return null; }
  }
  function remember(value) {
    session=value;
    try {
      if (value) sessionStorage.setItem(storageKey,JSON.stringify(value));
      else sessionStorage.removeItem(storageKey);
    } catch {}
    $("duel-resume").hidden=!value;
  }
  const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,"0")).join("");
  function message(text) { $("duel-message").textContent=text; }
  async function request(action,body) {
    const response=await fetch("/api/duel/"+action,{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify(body),signal:AbortSignal.timeout(4600),keepalive:action==="leave"});
    const data=await response.json().catch(()=>({}));
    if (!response.ok || !data.status) {
      const error=new Error(data.error||"대전 서버에서 응답을 받지 못했습니다.");
      error.status=response.ok?503:response.status;
      throw error;
    }
    return data;
  }
  function waiting() {
    $("duel-entry").hidden=true;
    const automatic=Boolean(session.automatic);
    $("duel-wait").hidden=automatic;
    $("duel-queue").hidden=!automatic;
    $("duel-room-code").textContent=automatic?"":session.code;
    $("duel-close").textContent=automatic?"매칭 취소":"방 닫기";
    message(automatic?"상대를 찾고 있습니다.":"친구가 참가할 때까지 기다리는 중");
  }
  function room() {
    if (session) {resumeRoom();return;}
    $("duel-hero").textContent=HEROES[selection].name+" · 결투의 다리";
    $("duel-entry").hidden=false;
    $("duel-wait").hidden=true;
    $("duel-queue").hidden=true;
    $("duel-close").textContent="닫기";
    message("");
    if (!dialog.open) dialog.showModal();
  }
  function resumeRoom() {
    if (!session || running) return;
    GameClient.selectMode("duel");
    waiting();
    $("duel-hero").textContent=HEROES[session.pick].name+" · 결투의 다리";
    message("경기에 다시 연결하는 중");
    if (!dialog.open) dialog.showModal();
    running=true;
    misses=0;
    connect(++generation);
  }
  let attempt=null;
  async function enter(action) {
    if (busy || running) return;
    const code=$("duel-code").value.toUpperCase().trim();
    if (action==="join" && !/^[2-9A-HJ-NP-Z]{6}$/.test(code)) {message("초대 코드 6자리를 입력해 주세요.");return;}
    busy=true;
    const id=++generation;
    const pick=selection;
    if (attempt?.action!==action || attempt.code!==code || attempt.pick!==pick) {
      attempt={action,code,pick,token:token()};
    }
    const seat=attempt;
    message(action==="queue"?"매칭 대기열에 참가하는 중":action==="create"?"대기실을 여는 중":"대기실에 참가하는 중");
    try {
      const data=await request(action,{token:seat.token,pick,code});
      if (generation!==id) {
        void request("leave",{token:seat.token,code:data.code}).catch(()=>{});
        return;
      }
      attempt=null;
      remember({code:data.code,token:seat.token,pick,automatic:data.automatic});
      sequence=data.ack;
      misses=0;
      running=true;
      render(data,id);
      if (realtime) connect(id);
      else schedule(id,data.status==="waiting"?750:200);
    } catch (error) {
      if (generation===id) message(error.message);
    } finally {busy=false;}
  }
  function schedule(id,delay) {
    clearTimeout(timer);
    if (running && generation===id) timer=setTimeout(()=>sync(id),delay);
  }
  function currentInput() {
    if (state?.phase!=="playing" || document.hidden || $("shop").open) return {x:0,y:0};
    return {x:input.stickX,y:input.stickY,hold:input.attackId!==null?input.attackMode:desktop.attackKey!==null?"free":null};
  }
  async function sync(id) {
    if (generation!==id || !running || !session) return;
    const started=performance.now();
    pending??={seq:sequence+1,input:currentInput(),actions:queue.splice(0,8)};
    try {
      const data=await request("sync",{...session,...pending});
      if (generation!==id) return;
      sequence=data.ack;
      if (data.ack>=pending.seq || data.status!=="live") pending=null;
      misses=0;
      lastNetwork=performance.now()-started;
      render(data,id);
      const interval=data.status==="waiting"?750:data.startsIn>0?260:125;
      schedule(id,Math.max(20,interval-lastNetwork));
    } catch (error) {
      if (generation!==id) return;
      if ([401,403,404].includes(error.status)) { lostRoom(error.message);return; }
      misses++;
      message("대전 서버에 다시 연결하는 중");
      if (!loader.hidden) $("loading-message").textContent="대전 서버에 다시 연결하는 중";
      if (state?.network) $("network-status").textContent="재연결 중";
      schedule(id,Math.min(1800,280*misses));
    }
  }
  function lostRoom(error) {
    stop();
    remember(null);
    if (state?.network || !loader.hidden) {
      loader.hidden=true;
      goLobby("modes");
    }
    room();
    message(error);
  }
  function transmit() {
    if (!socketReady || socket?.readyState!==WebSocket.OPEN || socket.bufferedAmount>8192) return;
    const playing=state?.phase==="playing" && !document.hidden;
    socket.send(JSON.stringify({type:"input",seq:++sequence,input:currentInput(),
      frameAck,actions:playing?queue.splice(0,8):[]}));
    if (!playing && state?.phase!=="paused") queue.length=0;
    if (state?.phase==="paused" && queue[0]?.kind==="stop") {
      queue.shift();
      socket.send(JSON.stringify({type:"input",seq:++sequence,input:{},actions:[{kind:"stop"}]}));
    }
  }
  function reconnect(link,id) {
    if (link!==socket || id!==generation) return;
    socket=null;
    socketReady=false;
    lastNetwork=null;
    clearInterval(pushTimer);
    clearInterval(pingTimer);
    link.close();
    if (state?.network) {
      clearInput();
      $("network-status").textContent="재연결 중";
    } else if (!loader.hidden) $("loading-message").textContent="대전 서버에 다시 연결하는 중";
    else message("대전 서버에 다시 연결하는 중");
    queue.length=0;
    clearTimeout(timer);
    timer=setTimeout(()=>connect(id),Math.min(1800,350*++misses));
  }
  function connect(id) {
    if (!realtime) {sync(id);return;}
    if (id!==generation || !running || !session) return;
    const scheme=location.protocol==="https:"?"wss:":"ws:";
    const link=new WebSocket(scheme+"//"+location.host+"/realtime");
    socket=link;
    let lastPacket=performance.now(), lastFrame=lastPacket, sentPingAt=null, nextPing=0;
    socketReady=false;
    frameAck=0;
    link.addEventListener("open",()=>{
      if (link!==socket || id!==generation) {link.close();return;}
      link.send(JSON.stringify({type:"attach",token:session.token,frameFlow:true}));
    });
    link.addEventListener("message",event=>{
      if (link!==socket || id!==generation) return;
      const data=JSON.parse(event.data);
      lastPacket=performance.now();
      if (data.type==="invalid") {lostRoom(data.error);return;}
      if (data.type==="pong") {
        if (sentPingAt===null || data.nonce!==sentPingAt) return;
        const elapsed=lastPacket-sentPingAt;
        sentPingAt=null;
        if (document.hidden) return;
        if (elapsed>=pingTimeout) {reconnect(link,id);return;}
        lastNetwork=Math.round(elapsed);
        return;
      }
      if (data.type!=="state") return;
      lastFrame=lastPacket;
      if (Number.isSafeInteger(data.frameId)) frameAck=data.frameId;
      if (!socketReady) {sequence=data.ack;socketReady=true;}
      if (data.status==="waiting" || lastNetwork!==null) misses=0;
      if (session.code!==data.code || session.automatic!==data.automatic)
        remember({...session,code:data.code,automatic:data.automatic});
      render(data,id);
    });
    link.addEventListener("close",()=>reconnect(link,id));
    pushTimer=setInterval(transmit,50);
    pingTimer=setInterval(()=>{
      if (document.hidden) {sentPingAt=null;return;}
      const now=performance.now();
      if (now-lastPacket>=connectionTimeout || (state?.network && now-lastFrame>=connectionTimeout) ||
          (sentPingAt!==null && now-sentPingAt>=pingTimeout)) {
        reconnect(link,id);
        return;
      }
      if (sentPingAt===null && now>=nextPing && socketReady && link.readyState===WebSocket.OPEN && link.bufferedAmount<8192) {
        sentPingAt=now;
        nextPing=now+pingInterval;
        link.send(JSON.stringify({type:"ping",nonce:now}));
      }
    },250);
  }
  function command(kind,fields={}) {
    if (!running || queue.length>=24) return;
    if (realtime && kind==="stop") queue.length=0;
    queue.push({kind,...fields});
    if (realtime) transmit();
  }
  function stop() {
    running=false;generation++;clearTimeout(timer);
    clearInterval(pushTimer);clearInterval(pingTimer);
    socket?.close();socket=null;socketReady=false;lastNetwork=null;
    queue.length=0;pending=null;sequence=0;latest=null;firstTick=0;loadingArena=false;
  }
  function leave() {
    const departing=session;
    if (socketReady && socket?.readyState===WebSocket.OPEN) socket.send(JSON.stringify({type:"leave"}));
    stop();
    remember(null);
    dialog.close();
    if (departing) void request("leave",departing).catch(()=>{});
  }
  function startLoading(data,id) {
    if (loadingArena || state?.network) return;
    loadingArena=true;
    dialog.close();
    $("lobby").inert=true;
    $("lobby").hidden=true;
    loader.hidden=false;
    loader.dataset.arena=DUEL_ARENA.id;
    loader.style.setProperty("--load-ink",DUEL_ARENA.ink);
    $("loading-mode").textContent="1대1 친구 대전";
    $("loading-map").textContent=DUEL_ARENA.name;
    $("loading-rule").textContent=DUEL_ARENA.objective;
    const preview=document.querySelector("[data-arena-card] canvas");
    const mapArt=$("loading-map-art");
    if (preview) mapArt.getContext("2d").drawImage(preview,0,0,mapArt.width,mapArt.height);
    GameClient.populateTeam("load-allies",[data.picks[0]],data.seat===0);
    GameClient.populateTeam("load-enemies",[data.picks[1]],data.seat===1);
    requestAnimationFrame(()=>{
      if (id!==generation) return;
      try {
        if (!loadBattleArena(DUEL_ARENA)) throw new Error("Renderer unavailable");
        loadingArena="ready";
        const duelMap=$("loading-map-art");
        duelMap.getContext("2d").drawImage(miniTerrain,0,0,duelMap.width,duelMap.height);
      } catch (error) {
        console.error(error);
        leave();
        loader.hidden=true;
        goLobby("modes");
        $("graphics-dialog").showModal();
      }
    });
  }
  function applyFrame(frame,seat) {
    const present=performance.now();
    const old=new Map(state.units.map(unit=>[unit.id,unit]));
    const units=frame.units.map(unit=>{
      const previous=old.get(unit.id);
      const distanceSince=previous?distance(previous,unit):Infinity;
      const slide=distanceSince<135 && previous.hp>0 && unit.hp>0;
      return {...unit,player:unit.id===seat+1,
        visible:true,spec:unit.kind==="hero"?HEROES[unit.index]:undefined,
        fromX:slide?previous.x:unit.x,fromY:slide?previous.y:unit.y,
        fromFace:slide?previous.face:unit.face,toX:unit.x,toY:unit.y,toFace:unit.face,
        x:slide?previous.x:unit.x,y:slide?previous.y:unit.y};
    });
    const byId=new Map(units.map(unit=>[unit.id,unit]));
    const p=byId.get(seat+1);
    p.target=byId.get(frame.target)||null;
    p.order=frame.order?{mode:frame.order}:null;
    for (const unit of units) unit.lastTarget=byId.get(unit.lastTarget)||null;
    state.p=p;
    state.units=units;
    state.heroes=frame.heroes.map(hero=>({...hero,spec:HEROES[hero.index],player:hero.id===p.id}));
    state.bases=units.filter(unit=>unit.kind==="core").sort((a,b)=>a.team-b.team);
    state.towers=units.filter(unit=>unit.kind==="tower");
    state.minions=units.filter(unit=>unit.kind==="minion");
    state.wards=frame.wards;state.fx=frame.fx;state.bursts=frame.bursts;
    state.projectiles=frame.projectiles.map(bolt=>({...bolt,target:byId.get(bolt.target)||null}));
    state.damageFlash=p.damagedUntil;
    state.time=frame.time;state.wave=frame.wave;state.scores=frame.scores;state.buffs=frame.buffs;
    latest=present;
    if (state.time>=4.25) $("arena-banner").hidden=true;
    if (state.time>7) $("stick-hint").hidden=true;
    if (state.time>=state.toasts) $("toast").classList.remove("visible");
    updateHud();
  }
  function interpolate(now) {
    const blend=clamp((now-latest)/(realtime?55:120),0,1);
    for (const unit of state.units) {
      unit.x=unit.fromX+(unit.toX-unit.fromX)*blend;
      unit.y=unit.fromY+(unit.toY-unit.fromY)*blend;
      const turn=Math.atan2(Math.sin(unit.toFace-unit.fromFace),Math.cos(unit.toFace-unit.fromFace));
      unit.face=unit.fromFace+turn*blend;
    }
  }
  function render(data,id) {
    if (data.status==="closed") {leave();room();message("닫힌 방입니다.");return;}
    if (data.status==="waiting") {waiting();return;}
    if (!data.frame) return;
    if (!state?.network) {
      startLoading(data,id);
      const seconds=Math.ceil(data.startsIn/1000);
      GameClient.progress(100-Math.min(85,seconds*26),seconds>0?"전장 입장까지 "+seconds+"초":"전장 입장");
      if (loadingArena!=="ready" || data.startsIn>0) return;
      state={network:true,phase:"playing",lanes:[1],units:[],camps:[],toasts:0};
      applyFrame(data.frame,data.seat);
      showBattleUI(DUEL_ARENA);
      loader.hidden=true;
      $("arena").focus({preventScroll:true});
      toast("결투의 다리 · 적 코어를 파괴하세요",3.4);
    } else if (firstTick!==data.frame.time || data.result) applyFrame(data.frame,data.seat);
    firstTick=data.frame.time;
    const indicator=$("network-status");
    const label=lastNetwork===null?"연결 확인 중":`${lastNetwork>=1000?"연결 불안정":"온라인"} · ${Math.round(lastNetwork)} ms`;
    if (indicator.textContent!==label) indicator.textContent=label;
    if (data.status==="ended" && data.result) {
      stop();remember(null);
      $("pause-dialog").close();
      $("score-dialog").close();
      $("help-dialog").close();
      state.phase="playing";
      const {winner,reason}=data.result;
      finish(winner===null?null:winner===data.seat,reason);
    }
  }
  if (realtime) document.addEventListener("visibilitychange",()=>{
    if (document.hidden) {
      hiddenAt=performance.now();
      return;
    }
    if (socket && hiddenAt!==null && performance.now()-hiddenAt>=pingTimeout) reconnect(socket,generation);
    hiddenAt=null;
  });
  $("duel-find").addEventListener("click",()=>enter("queue"));
  $("duel-create").addEventListener("click",()=>enter("create"));
  $("duel-join").addEventListener("submit",event=>{event.preventDefault();enter("join");});
  $("duel-resume").addEventListener("click",resumeRoom);
  $("duel-close").addEventListener("click",leave);
  dialog.addEventListener("cancel",event=>{event.preventDefault();leave();});
  $("duel-copy").addEventListener("click",async()=>{
    try {await navigator.clipboard.writeText(session.code);message("방 코드를 복사했습니다.");}
    catch {message("초대 코드 "+session.code+"을 친구에게 보내 주세요.");}
  });
  $("duel-resume").hidden=!session;
  return {room,command,interpolate,leave};
})();

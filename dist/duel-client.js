"use strict";

const OnlineDuel=(()=>{
  const realtime=document.documentElement.dataset.pvpTransport==="websocket";
  const storageKey=realtime?"emberline.realtime":"emberline.duel";
  const dialog=$("duel-dialog"), loader=$("match-loader");
  const queue=[];
  let session=null, running=false, busy=false, timer, generation=0;
  let pending=null, sequence=0, misses=0, loadingArena=false;
  let latest=null, firstTick=0, lastNetwork=null;
  let socket=null, socketReady=false, pushTimer, screenLag=0, screenLagUntil=0;
  $("duel-find").hidden=!realtime;

  function restore() {
    try {
      const value=JSON.parse(sessionStorage.getItem(storageKey));
      return value?.code && value?.token && (value.uid??null)===CloudAccount.uid() ? value : null;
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
    const auth=action!=="leave" && realtime ? await CloudAccount.headers() : {};
    const response=await fetch("/api/duel/"+action,{method:"POST",headers:{"content-type":"application/json",...auth},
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
    $("duel-account-resume").hidden=CloudAccount.mode()!=="cloud";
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
    const mode=CloudAccount.mode();
    if (mode!=="local" && !CloudAccount.uid()) {
      dialog.close();
      PlayerProfile.open();
      return;
    }
    const uid=CloudAccount.uid();
    const code=action==="join" ? $("duel-code").value.toUpperCase().trim() : "";
    if (action==="join" && !/^[2-9A-HJ-NP-Z]{6}$/.test(code)) {message("초대 코드 6자리를 입력해 주세요.");return;}
    busy=true;
    const id=++generation;
    const pick=selection;
    if (attempt?.action!==action || attempt.code!==code || attempt.pick!==pick || attempt.uid!==uid) {
      attempt={action,code,pick,uid,token:token()};
    }
    const seat=attempt;
    message(action==="resume"?"계정의 대전에 연결하는 중":action==="queue"?"매칭 대기열에 참가하는 중":action==="create"?"대기실을 여는 중":"대기실에 참가하는 중");
    try {
      const data=await request(action,{token:seat.token,pick,code,nickname:PlayerProfile.nickname()});
      if (generation!==id || uid!==CloudAccount.uid()) {
        if (action!=="resume") void request("leave",{token:seat.token,code:data.code}).catch(()=>{});
        return;
      }
      attempt=null;
      remember({code:data.code,token:seat.token,pick:data.picks[data.seat],uid,automatic:data.automatic});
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
    if (!socketReady) return;
    const playing=state?.phase==="playing" && !document.hidden;
    socket.input({type:"input",seq:++sequence,input:currentInput(),actions:playing?queue.splice(0,8):[]});
    if (!playing && state?.phase!=="paused") queue.length=0;
    if (state?.phase==="paused" && queue[0]?.kind==="stop") {
      queue.shift();
      socket.input({type:"input",seq:++sequence,input:{},actions:[{kind:"stop"}]});
    }
  }
  function reconnect(link,id) {
    if (link!==socket || id!==generation) return;
    socket=null;
    socketReady=false;
    lastNetwork=null;
    screenLagUntil=0;
    clearInterval(pushTimer);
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
    socketReady=false;
    const link=createDuelTransport({
      url:scheme+"//"+location.host+"/realtime",token:session.token,visible:!document.hidden
    },event=>{
      if (link!==socket || id!==generation) return;
      if (event.kind==="disconnect") {reconnect(link,id);return;}
      if (event.kind==="latency") {
        lastNetwork=event.latency;
        if (state?.network) updateNetworkStatus();
        return;
      }
      const {data}=event;
      if (data.type==="invalid") {lostRoom(data.error);return;}
      if (event.kind!=="state") return;
      if (!socketReady) {sequence=data.ack;socketReady=true;}
      if (data.status==="waiting" || lastNetwork!==null) misses=0;
      if (session.code!==data.code || session.automatic!==data.automatic)
        remember({...session,code:data.code,automatic:data.automatic});
      if (!document.hidden && state?.network) noteScreenDelay(performance.timeOrigin+performance.now()-event.receivedAt);
      try {render(data,id);}
      finally {link.consume();}
    });
    socket=link;
    pushTimer=setInterval(transmit,50);
  }
  function command(kind,fields={}) {
    if (!running || queue.length>=24) return;
    if (realtime && kind==="stop") queue.length=0;
    queue.push({kind,...fields});
    if (realtime) transmit();
  }
  function stop(leaving=false) {
    running=false;generation++;clearTimeout(timer);
    clearInterval(pushTimer);
    socket?.close(leaving);socket=null;socketReady=false;lastNetwork=null;
    screenLagUntil=0;
    queue.length=0;pending=null;sequence=0;latest=null;firstTick=0;loadingArena=false;
  }
  function leave() {
    const departing=session;
    stop(true);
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
    const heroes=frame.heroes.map(hero=>{
      const unit=byId.get(hero.id);
      if (unit) return Object.assign(unit,hero);
      return {...hero,spec:HEROES[hero.index],player:false};
    });
    const p=byId.get(seat+1);
    p.target=byId.get(frame.target)||null;
    p.order=frame.order?{mode:frame.order}:null;
    for (const unit of units) unit.lastTarget=byId.get(unit.lastTarget)||null;
    state.p=p;
    state.units=units;
    state.heroes=heroes;
    state.bases=units.filter(unit=>unit.kind==="core").sort((a,b)=>a.team-b.team);
    state.towers=units.filter(unit=>unit.kind==="tower");
    state.minions=units.filter(unit=>unit.kind==="minion");
    state.wards=frame.wards;state.fx=frame.fx;state.bursts=frame.bursts;
    state.projectiles=frame.projectiles.map(bolt=>({...bolt,target:byId.get(bolt.target)||null}));
    state.cover=frame.cover;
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
  function updateNetworkStatus() {
    const indicator=$("network-status");
    let label=lastNetwork===null?"연결 확인 중":(lastNetwork>=500?"연결 불안정":"온라인")+" · "+Math.round(lastNetwork)+" ms";
    if (screenLagUntil>performance.now()) label+=" · 화면 "+screenLag+" ms";
    if (indicator.textContent!==label) indicator.textContent=label;
  }
  function noteScreenDelay(delay) {
    if (!(delay>=120)) return;
    const now=performance.now();
    if (screenLagUntil<=now || delay>screenLag) {
      screenLag=Math.round(delay);
      screenLagUntil=now+2000;
      if (socketReady) updateNetworkStatus();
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
      if (loadingArena!=="ready") {
        if (data.status==="ended") requestAnimationFrame(()=>{
          if (id===generation && loadingArena==="ready") render(data,id);
        });
        return;
      }
      if (data.startsIn>0 && data.status!=="ended") return;
      state={network:true,phase:"playing",lanes:[1],units:[],camps:[],toasts:0};
      applyFrame(data.frame,data.seat);
      showBattleUI(DUEL_ARENA);
      loader.hidden=true;
      $("arena").focus({preventScroll:true});
      toast("결투의 다리 · 적 코어를 파괴하세요",3.4);
    } else if (firstTick!==data.frame.time || data.result) applyFrame(data.frame,data.seat);
    firstTick=data.frame.time;
    for (const event of data.frame.events??[]) MatchShow.event(event);
    updateNetworkStatus();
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
    screenLagUntil=0;
    socket?.visibility(!document.hidden);
  });
  $("duel-find").addEventListener("click",()=>enter("queue"));
  $("duel-create").addEventListener("click",()=>enter("create"));
  $("duel-join").addEventListener("submit",event=>{event.preventDefault();enter("join");});
  $("duel-resume").addEventListener("click",resumeRoom);
  $("duel-account-resume").addEventListener("click",()=>enter("resume"));
  $("duel-close").addEventListener("click",leave);
  dialog.addEventListener("cancel",event=>{event.preventDefault();leave();});
  $("duel-copy").addEventListener("click",async()=>{
    try {await navigator.clipboard.writeText(session.code);message("방 코드를 복사했습니다.");}
    catch {message("초대 코드 "+session.code+"을 친구에게 보내 주세요.");}
  });
  function updateAccount() {
    const mode=CloudAccount.mode(), uid=CloudAccount.uid();
    if (mode==="loading" || mode==="error") return;
    if (session && session.uid!==uid) {
      stop();
      remember(null);
      if (state?.network || !loader.hidden) {
        loader.hidden=true;
        goLobby("modes");
      }
    }
    if (mode==="local" || uid) session=restore();
    $("duel-resume").hidden=!session;
    $("duel-account-resume").hidden=mode!=="cloud";
  }
  CloudAccount.observe(updateAccount);
  updateAccount();
  return {room,command,interpolate,leave,noteScreenDelay};
})();

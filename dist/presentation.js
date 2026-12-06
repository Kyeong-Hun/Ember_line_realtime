"use strict";

const PlayerProfile=(()=>{
  const dialog=$("profile-dialog"), field=$("profile-nickname"), message=$("profile-message");
  const key="emberline.handle", historyKey="emberline.device-duels";
  let localName=read(key,null), history=read(historyKey,[]);
  let cloud=null, saving=false, signingIn=false, revision=0;
  function read(storageKey,fallback) {
    try {return JSON.parse(localStorage.getItem(storageKey))??fallback;} catch {return fallback;}
  }
  function write(storageKey,value) {
    try {localStorage.setItem(storageKey,JSON.stringify(value));} catch {}
  }
  function nickname() {return CloudAccount.mode()==="local"?localName:cloud?.nickname;}
  function render() {
    const mode=CloudAccount.mode(), local=mode==="local", signedIn=Boolean(CloudAccount.uid());
    $("profile-badge").textContent=nickname()||"내 프로필";
    $("profile-origin").textContent=local?"이 브라우저에 저장되는 프로필":
      signedIn?"Firebase 계정 · 기기 간 동기화":
      mode==="loading"?"계정 서버에 연결하는 중":
      mode==="error"?"계정 서버에 연결할 수 없습니다.":"Google로 로그인해 닉네임과 전적을 저장하세요.";
    $("profile-account").hidden=local;
    $("profile-login").hidden=signedIn || mode==="loading";
    $("profile-login").textContent=mode==="error"?"다시 연결":"Google로 로그인";
    $("profile-login").disabled=signingIn;
    $("profile-logout").hidden=!signedIn;
    $("profile-form").hidden=!local && !signedIn;
    $("profile-save").disabled=saving;
    $("profile-history").hidden=!local && !signedIn;
    const recent=local?history:cloud?.recent??[];
    const {matches,wins,mvps}=local?{
      matches:history.length,wins:history.filter(item=>item.outcome==="win").length,
      mvps:history.filter(item=>item.mvp).length
    }:cloud?.totals??{};
    const values=[["대전",matches],["승리",wins],["MVP",mvps]];
    $("profile-totals").replaceChildren(...values.map(([label,value])=>{
      const cell=document.createElement("div"), title=document.createElement("dt"), number=document.createElement("dd");
      title.textContent=label;number.textContent=value??"—";cell.append(title,number);return cell;
    }));
    $("profile-recent").replaceChildren(...recent.slice(0,6).map(item=>{
      const row=document.createElement("li"), badge=document.createElement("b"), score=document.createElement("span");
      badge.dataset.outcome=item.outcome;
      badge.textContent={win:"승리",loss:"패배",draw:"무승부"}[item.outcome];
      score.textContent=item.kda.join(" / ")+(item.mvp?" · MVP":"");
      row.append(badge,score);return row;
    }));
    $("profile-ai").hidden=!local && !signedIn;
    $("profile-ai").textContent=local?(recent.length?"이 기기의 최근 30경기 기준":"이 기기에 저장된 친구 대전 기록이 없어요."):
      !cloud?"전적을 확인하는 중":recent.length?"최근 온라인 대전":"저장된 온라인 대전 기록이 없어요.";
  }
  async function refresh() {
    const uid=CloudAccount.uid(), current=++revision;
    if (!uid) return;
    try {
      const next=await CloudAccount.profile();
      if (uid!==CloudAccount.uid() || current!==revision) return;
      cloud=next;
      if (field.value==="" && cloud.nickname) field.value=cloud.nickname;
      render();
    } catch (error) {
      if (current===revision) message.textContent=error.message;
    }
  }
  function open() {
    field.value=nickname()||"";
    message.textContent="";
    render();
    if (!dialog.open) dialog.showModal();
    if (!saving) void refresh();
  }
  function record(victory,player,mvp) {
    if (CloudAccount.mode()!=="local") return;
    const {kills,deaths,assists}=player.stats;
    const outcome=victory===null?"draw":victory?"win":"loss";
    history=[{outcome,kda:[kills,deaths,assists],mvp:mvp?.id===player.id},...history].slice(0,30);
    write(historyKey,history);
  }
  CloudAccount.observe(()=>{
    revision++;
    cloud=null;
    field.value=nickname()||"";
    message.textContent="";
    render();
    void refresh();
  });
  $("profile-open").addEventListener("click",open);
  $("profile-close").addEventListener("click",()=>dialog.close());
  $("profile-login").addEventListener("click",async()=>{
    if (CloudAccount.mode()==="error") {CloudAccount.retry();return;}
    signingIn=true;
    message.textContent="";
    render();
    try {await CloudAccount.signIn();}
    catch (error) {
      const messages={
        "auth/popup-blocked":"브라우저에서 이 사이트의 팝업을 허용하고 다시 눌러 주세요.",
        "auth/unauthorized-domain":"Firebase Authentication 승인 도메인에 게임 주소를 추가해 주세요.",
        "auth/popup-closed-by-user":"로그인 창이 닫혔습니다. 다시 시도할 수 있어요."
      };
      message.textContent=messages[error.code]||"Google 로그인에 실패했습니다. 다시 시도해 주세요.";
    } finally {signingIn=false;render();}
  });
  $("profile-logout").addEventListener("click",async()=>{
    try {await CloudAccount.signOut();}
    catch {message.textContent="로그아웃에 실패했습니다. 다시 시도해 주세요.";}
  });
  $("profile-form").addEventListener("submit",async event=>{
    event.preventDefault();
    if (saving) return;
    const next=field.value.normalize("NFKC").trim();
    if (!/^[\p{L}\p{N}_]{2,16}$/u.test(next)) {message.textContent="한글·문자·숫자·밑줄로 2~16자까지 입력하세요.";return;}
    if (CloudAccount.mode()==="local") {
      localName=next;
      write(key,localName);
    } else {
      const uid=CloudAccount.uid();
      const current=++revision;
      saving=true;
      render();
      try {
        const saved=await CloudAccount.profile(next);
        if (uid!==CloudAccount.uid() || current!==revision) return;
        cloud=saved;
      } catch (error) {
        if (current===revision) message.textContent=error.message;
        return;
      } finally {saving=false;render();}
    }
    field.value=next;
    message.textContent="닉네임을 저장했어요.";
    render();
  });
  render();
  return {nickname,record,open};
})();

const GameAudio=(()=>{
  const key="emberline.audio.v1";
  let prefs={music:true,effects:true,volume:60}, sceneName="lobby", mutedAll=false;
  let unlocked=false, track=null, fade=0, audio=null, mix=null;
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved) prefs={...prefs,...saved};
  } catch {}
  const effects={
    impact:[[105,.18,.095,"triangle",0],[190,.10,.075,"sine",.012]],
    swing:[[190,.11,.08,"triangle",0],[260,.09,.048,"sine",.025]],
    cast:[[330,.20,.088,"triangle",0],[520,.21,.07,"sine",.052]],
    click:[[660,.07,.065,"sine",0]],
    lock:[[440,.15,.10,"triangle",0],[660,.20,.075,"sine",.06]],
    first:[[392,.30,.12,"triangle",0],[523,.34,.12,"triangle",.08],[659,.43,.09,"sine",.17]],
    kill:[[440,.16,.10,"triangle",0],[660,.22,.078,"sine",.08]],
    multi:[[349,.19,.1,"triangle",0],[523,.18,.11,"triangle",.09],[698,.37,.10,"sine",.18]],
    danger:[[160,.28,.12,"triangle",0],[208,.18,.11,"triangle",.20],[150,.26,.13,"sine",.34]],
    tower:[[110,.31,.14,"triangle",0],[73,.28,.13,"sine",.05],[284,.28,.06,"sine",.13]],
    win:[[261.63,.72,.12,"triangle",0],[329.63,.8,.105,"triangle",.11],[392,.89,.108,"sine",.22],[523.25,1.05,.085,"sine",.38]],
    defeat:[[220,.62,.11,"triangle",0],[196,.67,.08,"triangle",.12],[146.83,1.0,.09,"sine",.27]],
    medal:[[440,.35,.095,"sine",0],[659,.37,.075,"triangle",.07],[880,.55,.07,"sine",.16]]
  };
  function playTrack() {
    if (!unlocked) return;
    const desired=sceneName==="battle"?"battle":"lobby";
    if (!prefs.music||mutedAll||sceneName==="result"||document.hidden) {
      track?.pause();
      return;
    }
    if (track?.dataset.kind!==desired) {
      track?.pause();
      track=new Audio("assets/emberline-"+desired+".mp3");
      track.dataset.kind=desired;track.loop=true;track.preload="auto";
    }
    const target=prefs.volume/100*.48;
    if (!track.paused) {track.volume=target;return;}
    const music=track;music.volume=0;
    music.play().then(()=>{
      cancelAnimationFrame(fade);
      const start=performance.now();
      const step=now=>{
        if (track!==music||music.paused) return;
        const progress=Math.min(1,(now-start)/410);
        music.volume=prefs.volume/100*.48*progress;
        if(progress<1) fade=requestAnimationFrame(step);
      };
      fade=requestAnimationFrame(step);
    }).catch(()=>{});
  }
  function unlock() {
    unlocked=true;
    const Context=window.AudioContext||window.webkitAudioContext;
    if (!audio && Context) {
      audio=new Context();
      mix=audio.createGain();
      const compressor=audio.createDynamicsCompressor();
      mix.connect(compressor);compressor.connect(audio.destination);
      audioContext=audio;
    }
    if(audio?.state!=="running") audio?.resume().catch(()=>{});
    syncMaster();
    playTrack();
  }
  function syncMaster() {
    muted=mutedAll||!prefs.effects||prefs.volume===0;
    const enable=!mutedAll && prefs.volume>0 && (prefs.music||prefs.effects);
    $("sound").setAttribute("aria-pressed",String(enable));
    $("sound").setAttribute("aria-label",enable?"전체 음향 끄기":"전체 음향 켜기");
    if (mix) mix.gain.value=prefs.volume/100*.85;
  }
  function cue(name) {
    if (muted||!audio||audio.state!=="running") return;
    for (const [freq,duration,gain,wave,delay] of effects[name]||[]) {
      const note=audio.createOscillator(),level=audio.createGain(),now=audio.currentTime+delay;
      note.type=wave;note.frequency.setValueAtTime(freq,now);
      level.gain.setValueAtTime(.001,now);level.gain.exponentialRampToValueAtTime(gain,now+.025);
      level.gain.exponentialRampToValueAtTime(.001,now+duration);
      note.connect(level).connect(mix);note.start(now);note.stop(now+duration+.02);
    }
  }
  function scene(name) {sceneName=name;playTrack();}
  function master(on) {mutedAll=!on;unlock();}
  function toggle() {master($("sound").getAttribute("aria-pressed")!=="true");}
  function save() {
    prefs={music:$("audio-music").checked,effects:$("audio-effects").checked,volume:Number($("audio-volume").value)};
    mutedAll=false;
    $("audio-level").textContent=prefs.volume+"%";
    try {localStorage.setItem(key,JSON.stringify(prefs));} catch {}
    syncMaster();playTrack();
  }
  for (const id of ["audio-music","audio-effects","audio-volume"]) $(id).addEventListener("input",save);
  for (const button of document.querySelectorAll("[data-audio]")) button.addEventListener("click",()=>{
    $("audio-music").checked=prefs.music;
    $("audio-effects").checked=prefs.effects;
    $("audio-volume").value=prefs.volume;
    $("audio-level").textContent=prefs.volume+"%";
    $("audio-dialog").showModal();
  });
  $("audio-close").addEventListener("click",()=>$("audio-dialog").close());
  document.addEventListener("pointerdown",unlock,{once:true,capture:true});
  document.addEventListener("keydown",unlock,{once:true,capture:true});
  document.addEventListener("visibilitychange",playTrack);
  document.addEventListener("click",event=>{
    if (event.target.closest("button") && battle.hidden) cue(event.target.closest("#start,#dossier-launch")?"lock":"click");
  });
  syncMaster();
  return {scene,cue,master,toggle,gain:()=>prefs.volume/100};
})();

const MatchShow=(()=>{
  const banner=$("combat-call");
  const dialog=$("end-dialog");
  let lastEvent=0, active=null, bannerTimer, revealTimers=[];
  const pending=[];
  const priority={kill:1,fall:1,tower:2,objective:2,first:3,double:3,triple:3,danger:4,critical:4,
    "last-danger":5,"last-critical":6,gate:5,core:6};
  function icon(id,actor) {
    const element=$(id);
    element.className="mini-portrait"+(Number.isInteger(actor?.index)?" portrait-"+actor.index:" call-emblem");
    element.textContent=Number.isInteger(actor?.index)?"":"◇";
  }
  function info(event) {
    const ours=state?.p?.team===event.team;
    const side=ours?"아군":"적군";
    const lane=LANE_NAMES[event.lane]||"";
    const duel=Boolean(state?.network);
    const label=event.kind.startsWith("last-")||duel?"마지막 포탑":"마지막 "+lane+" 포탑";
    const trace=[event.source?.name,event.target?.name].filter(Boolean).join("  ›  ");
    const messages={
      first:["선취점",trace,"first"],kill:[ours?"아군이 적을 처치했습니다":"아군이 쓰러졌습니다",trace,"kill"],
      fall:[side+" 영웅 전사",event.target?.name,"kill"],
      double:["더블 킬",trace,"multi"],triple:["연속 처치",trace,"multi"],
      tower:[side+" 포탑 파괴",lane,"tower"], gate:[side+" 코어 방어선 개방",lane+" 마지막 포탑 파괴","tower"],
      danger:[side+" "+label+" 피격","코어로 이어지는 방어선이 공격받고 있습니다.","danger"],
      critical:[side+" "+label+" 위기","포탑 체력 30% 이하","danger"],
      "last-danger":[side+" 마지막 포탑 피격","이 포탑이 무너지면 코어가 노출됩니다.","danger"],
      "last-critical":[side+" 마지막 포탑 위기","포탑 체력 30% 이하","danger"],
      core:[side+" 코어 파괴","","tower"],
      objective:[side+" 정글 목표 확보",event.target?.name,"first"]
    };
    return {line:messages[event.kind],ours};
  }
  function renderEvent(event) {
    active=event;
    const {line,ours}=info(event);
    if (!line) return;
    const defensive=["tower","gate","core","danger","critical","last-danger","last-critical","fall"].includes(event.kind);
    banner.dataset.side=(defensive?!ours:ours)?"ally":"enemy";
    banner.dataset.urgent=String(priority[event.kind]>=4);
    $("combat-call-title").textContent=line[0];
    $("combat-call-detail").textContent=line[1]||"";
    icon("combat-call-source",event.source);icon("combat-call-target",event.target);
    banner.hidden=false;
    banner.classList.remove("call-in");
    requestAnimationFrame(()=>{if (active===event) banner.classList.add("call-in");});
    GameAudio.cue(line[2]);
    clearTimeout(bannerTimer);
    bannerTimer=setTimeout(()=>{
      active=null;banner.hidden=true;
      const next=pending.shift();
      if (next) renderEvent(next);
    },priority[event.kind]>=4?2600:1900);
  }
  function event(next) {
    if (next.id<=lastEvent || !priority[next.kind]) return;
    lastEvent=next.id;
    if (state?.phase==="ended") return;
    if (!active || priority[next.kind]>priority[active.kind]) renderEvent(next);
    else if (pending.length<3) pending.push(next);
  }
  function reset() {
    clearTimeout(bannerTimer);pending.length=0;active=null;banner.hidden=true;lastEvent=0;
    revealTimers.forEach(clearTimeout);revealTimers=[];
  }
  function reveal(fast=false) {
    revealTimers.forEach(clearTimeout);revealTimers=[];
    const sections=[$("result-mvp"),$("result-personal"),$("result-actions")];
    sections.forEach((section,index)=>{
      if (section.id==="result-mvp" && !dialog.dataset.mvp) return;
      const show=()=>{
        section.hidden=false;
        section.classList.add("result-reveal");
        if (index===0&&!fast) GameAudio.cue("medal");
        if (index===2) $("result-skip").hidden=true;
      };
      if (fast) show();
      else revealTimers.push(setTimeout(show,[1150,2200,3000][index]));
    });
  }
  function result(victory) {
    reset();
    GameAudio.scene("result");
    const team=victory===null?null:victory?state.p.team:1-state.p.team;
    const best=team===null?null:matchMvp(state.heroes,team);
    if (state.network) PlayerProfile.record(victory,state.p,best);
    dialog.dataset.mvp=best?"yes":"";
    if (best) {
      icon("result-mvp-art",{index:best.index});
      $("result-mvp-name").textContent=unitName(best);
      const {kills,deaths,assists}=best.stats;
      $("result-mvp-line").textContent=best.spec.name+" · "+[kills,deaths,assists].join(" / ");
    }
    $("result-player-title").textContent=unitName(state.p)+" · 내 전적";
    for (const id of ["result-mvp","result-personal","result-actions"]) {
      const section=$(id);section.hidden=true;section.classList.remove("result-reveal");
    }
    $("result-skip").hidden=false;
    $("audio-dialog").close();
    dialog.showModal();
    GameAudio.cue(victory===true?"win":"defeat");
    reveal(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  }
  $("result-skip").addEventListener("click",()=>reveal(true));
  return {event,result,reset};
})();

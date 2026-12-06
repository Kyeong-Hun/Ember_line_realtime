"use strict";

// Safari still exposes its native pinch gesture on some iPadOS versions.
for (const type of ["gesturestart","gesturechange"]) {
  document.addEventListener(type,event=>event.preventDefault(),{passive:false});
}

const GameClient=(()=>{
  const pages=[...document.querySelectorAll("[data-client-page]")];
  const nav=[...document.querySelectorAll(".client-nav [data-page]")];
  const client=$("lobby");
  const boot=$("boot-screen");
  const loading=$("match-loader");
  const reducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const modesText={easy:"적 영웅의 피해가 낮아 라인과 조작을 익히기 좋아요.",
    normal:"기본 전투 밸런스로 플레이합니다.",hard:"적 영웅이 주는 피해가 높아져 교전 판단이 더 중요합니다."};
  let phase="home";
  let launching=false;
  let mode="ai";
  let practiceArena=null;
  const paint=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const wait=delay=>new Promise(resolve=>setTimeout(resolve,delay));
  const loadImage=source=>new Promise(resolve=>{
    const img=new Image();img.onload=img.onerror=resolve;img.src=source;
  });
  function screen(next) {
    phase=next;
    client.dataset.page=next;
    const page=next==="collection"?"heroes":next;
    for (const entry of pages) entry.hidden=entry.dataset.clientPage!==page;
    for (const item of nav) {
      if (item.dataset.page===next) item.setAttribute("aria-current","page");
      else item.removeAttribute("aria-current");
    }
    $("roster-title").textContent=next==="collection"?"영웅 도감":"영웅 선택";
    $("roster-back").textContent=next==="collection"?"← 로비":"← 모드 선택";
    $("dossier-launch").hidden=next==="collection";
    document.querySelector(".lane-picker").hidden=next==="collection" || mode==="duel";
    $("draft-lane").hidden=next==="collection";
    if (next==="heroes" || next==="collection") refreshSelection();
    if (next==="home") showRecord();
    if (next!=="heroes") practiceArena=null;
    window.scrollTo(0,0);
    const heading=pages.find(entry=>!entry.hidden)?.querySelector("h2");
    (heading??$("start")).focus({preventScroll:true});
  }
  function refreshSelection() {
    const lanes={0:"북쪽 전선",1:"중앙 전선",2:"남쪽 전선",[-1]:"정글"};
    const value=$("start-lane").value;
    const role=value==="auto"?SUGGESTED_LANES[selection]:Number(value);
    $("draft-lane").textContent=mode==="duel"?"1대1 친구 대전 · 중앙 전선":(practiceArena?practiceArena.name+" · ":"")+lanes[role];
    $("dossier-action").textContent=HEROES[selection].name+(mode==="duel"?" 확정 · 대기실":" 확정 · 출전");
    $("draft-hp").textContent=HEROES[selection].hp;
    $("draft-range").textContent=HEROES[selection].range;
    $("draft-damage").textContent=HEROES[selection].damage;
  }
  function recordKey() {
    return CloudAccount.mode()==="local"?"emberline.recent-match":"emberline.recent-practice";
  }
  function showRecord() {
    let record=null;
    try {record=JSON.parse(localStorage.getItem(recordKey()));} catch {}
    $("home-record").hidden=!record;
    if (record) $("home-record-value").textContent=(record.victory===null?"무승부":record.victory?"승리":"패배")+" · "+record.arena+" · "+record.duration;
  }
  function recordMatch(victory,arena,duration) {
    if (state?.network && CloudAccount.mode()!=="local") return;
    try {localStorage.setItem(recordKey(),JSON.stringify({victory,arena,duration}));} catch {}
  }
  function progress(value,message) {
    $("match-progress").value=value;
    $("loading-percent").textContent=value+"%";
    $("loading-message").textContent=message;
  }
  function populateTeam(id,indices,markPlayer=false) {
    const container=$(id);
    const roster=indices.map(index=>{
      const hero=HEROES[index];
      const card=document.createElement("div");
      card.className="load-hero";
      const portrait=document.createElement("i");portrait.className="mini-portrait portrait-"+index;
      const name=document.createElement("span");name.textContent=hero.name;
      if (markPlayer && index===selection) {
        card.classList.add("is-player");
        const badge=document.createElement("small");badge.textContent="나";name.append(badge);
      }
      card.append(portrait,name);
      return card;
    });
    container.replaceChildren(...roster);
  }
  function selectMode(next) {
    mode=next;
    $("mode-choice").setAttribute("aria-pressed",String(mode==="ai"));
    $("duel-choice").setAttribute("aria-pressed",String(mode==="duel"));
    for (const id of ["difficulty","difficulty-label","difficulty-note"]) $(id).hidden=mode==="duel";
    $("mode-arena").textContent=mode==="duel"?"결투의 다리":"3종 중 무작위";
  }
  async function launch() {
    if (mode==="duel") {OnlineDuel.room();return;}
    if (launching) return;
    if (state?.phase==="playing" || state?.phase==="paused") return;
    launching=true;
    const chosen=practiceArena||arenaForNextMatch(lastArena);
    $("end-dialog").close();
    client.inert=true;
    client.hidden=true;
    battle.hidden=true;
    loading.hidden=false;
    loading.style.setProperty("--load-ink",chosen.ink);
    loading.dataset.arena=chosen.id;
    $("loading-mode").textContent="5대5 AI 대전";
    $("loading-map").textContent=chosen.name;
    $("loading-rule").textContent=chosen.objective;
    const mapArt=$("loading-map-art");
    const preview=document.querySelector('[data-arena-card="'+chosen.id+'"] canvas');
    if (preview) mapArt.getContext("2d").drawImage(preview,0,0,mapArt.width,mapArt.height);
    populateTeam("load-allies",[selection,...HEROES.keys()].filter((value,index,all)=>all.indexOf(value)===index),true);
    populateTeam("load-enemies",[...HEROES.keys()]);
    progress(8,"출전 영웅 배치 중");
    const started=performance.now();
    try {
      await paint();
      await Promise.all([terrainMaterials.ready,loadImage("assets/emberline-sigils.webp")]);
      progress(46,"전장 지형과 목표물 준비 중");
      await paint();
      await paint();
      if (!loadBattleArena(chosen)) throw new Error("3D arena unavailable");
      progress(100,"전장 입장");
      await wait(reducedMotion?.matches?0:Math.max(0,1450-(performance.now()-started)));
      startBattle(chosen);
      loading.hidden=true;
      $("arena").focus({preventScroll:true});
    } catch (error) {
      console.error("Match initialization failed",error);
      loading.hidden=true;
      goLobby("heroes");
      $("graphics-dialog").showModal();
    } finally {
      launching=false;
    }
  }
  function returnTo(next="home") {
    client.inert=false;client.hidden=false;
    screen(next);
  }
  function settings() {
    $("difficulty-note").textContent=modesText[$("difficulty").value];
    refreshSelection();
  }
  for (const button of document.querySelectorAll("[data-page]")) {
    button.addEventListener("click",()=>screen(button.dataset.page));
  }
  $("start").addEventListener("click",()=>screen("modes"));
  $("mode-choice").addEventListener("click",()=>selectMode("ai"));
  $("duel-choice").addEventListener("click",()=>selectMode("duel"));
  $("mode-confirm").addEventListener("click",()=>screen("heroes"));
  $("roster-back").addEventListener("click",()=>screen(phase==="collection"?"home":"modes"));
  $("difficulty").addEventListener("change",settings);
  $("start-lane").addEventListener("change",refreshSelection);
  $("hero-cards").addEventListener("click",refreshSelection);
  $("dossier-launch").addEventListener("click",launch);
  $("again").addEventListener("click",()=>goLobby("heroes"));
  settings();
  showRecord();
  CloudAccount.observe(showRecord);
  async function connect() {
    $("boot-progress").value=28;
    const start=performance.now();
    await Promise.race([
      Promise.all([loadImage("assets/emberline-client.webp"),loadImage("assets/emberline-roster.webp"),loadImage("assets/emberline-guardians.webp")]),
      wait(2600)
    ]);
    $("boot-progress").value=100;
    $("boot-label").textContent="출전 준비 완료";
    await wait(reducedMotion?.matches?0:Math.max(180,940-(performance.now()-start)));
    boot.classList.add("leave");
    client.inert=false;
    await wait(reducedMotion?.matches?0:420);
    boot.hidden=true;
  }
  connect();
  function practice(arena) {selectMode("ai");practiceArena=arena;screen("heroes");}
  return {recordMatch,returnTo,selectMode,progress,populateTeam,practice};
})();

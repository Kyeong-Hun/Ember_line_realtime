"use strict";

const CloudAccount=(()=>{
  const realtime=document.documentElement.dataset.pvpTransport==="websocket";
  const sdk="https://www.gstatic.com/firebasejs/13.4.0/";
  const observers=new Set();
  let mode=realtime?"loading":"local", user=null, auth, actions, loading;

  function update(next,current=null) {
    mode=next;
    user=current;
    for (const observe of observers) observe();
  }
  function start() {
    if (!realtime || loading) return;
    update("loading");
    loading=(async()=>{
      const response=await fetch("/api/account/config",{signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error("Account configuration unavailable");
      const {config}=await response.json();
      if (!config) {update("local");return;}
      const [app,api]=await Promise.all([import(sdk+"firebase-app.js"),import(sdk+"firebase-auth.js")]);
      actions=api;
      auth=api.getAuth(app.initializeApp(config));
      auth.languageCode="ko";
      api.onAuthStateChanged(auth,current=>update("cloud",current),()=>update("error"));
    })().catch(()=>update("error")).finally(()=>{loading=null;});
  }
  async function headers() {
    const current=user;
    if (mode==="local") return {};
    if (!current) throw new Error("내 프로필에서 Google 계정으로 로그인해 주세요.");
    const idToken=await current.getIdToken();
    if (user!==current) throw new Error("계정이 변경되었습니다. 다시 시도해 주세요.");
    return {authorization:"Bearer "+idToken};
  }
  async function profile(nickname) {
    const options={headers:await headers(),signal:AbortSignal.timeout(12000)};
    if (nickname!==undefined) {
      options.method="POST";
      options.headers["content-type"]="application/json";
      options.body=JSON.stringify({nickname});
    }
    const response=await fetch("/api/account/profile",options);
    const data=await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(data.error||"프로필에 연결할 수 없습니다.");
    return data;
  }
  function signIn() {
    return actions.signInWithPopup(auth,new actions.GoogleAuthProvider());
  }

  start();
  return {
    mode:()=>mode, uid:()=>user?.uid ?? null,
    observe:callback=>observers.add(callback),
    retry:start, headers, profile, signIn, signOut:()=>actions.signOut(auth)
  };
})();

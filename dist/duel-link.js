"use strict";

function openDuelLink({url,token,visible,coalesce},emit) {
  const pingTimeout=3500, packetTimeout=4500;
  const socket=new WebSocket(url);
  let ready=false, closed=false, playing=false;
  let lastPacket=performance.now(), lastFrame=lastPacket, sentPing=null, nextPing=0;
  let inFlight=false, pendingFrame=null, frameAck=0;

  function send(data) { socket.send(JSON.stringify(data)); }
  function close() {
    if (closed) return;
    closed=true;
    clearInterval(probeTimer);
    socket.close();
  }
  function disconnect() {
    if (closed) return;
    close();
    emit({kind:"disconnect"});
  }
  function deliver(frame) {
    inFlight=coalesce;
    emit(frame);
  }
  socket.addEventListener("open",()=>send({type:"attach",token,frameFlow:true,frameFormat:1}));
  socket.addEventListener("close",disconnect);
  socket.addEventListener("message",event=>{
    if (closed) return;
    lastPacket=performance.now();
    const data=JSON.parse(event.data);
    if (data.type==="pong") {
      if (sentPing===null || data.nonce!==sentPing) return;
      const latency=Math.round(lastPacket-sentPing);
      sentPing=null;
      if (!visible) return;
      if (latency>=pingTimeout) {disconnect();return;}
      emit({kind:"latency",latency});
      return;
    }
    if (data.type!=="state") {emit({kind:"message",data});return;}
    if (data.frameFormat===1) data.frame=DuelFrameV1.unpack(data.frame);
    lastFrame=lastPacket;
    ready=true;
    playing=data.status==="live";
    if (Number.isSafeInteger(data.frameId)) {
      frameAck=data.frameId;
      // These full snapshots can be superseded as soon as the worker receives them.
      if (coalesce && data.frameId%2===0 && socket.bufferedAmount<8192) send({type:"frameAck",frameAck});
    }
    const frame={kind:"state",data,receivedAt:performance.timeOrigin+lastPacket};
    if (inFlight) pendingFrame=frame;
    else deliver(frame);
  });
  const probeTimer=setInterval(()=>{
    if (!visible) return;
    const now=performance.now();
    if (now-lastPacket>=packetTimeout || (playing && now-lastFrame>=packetTimeout) ||
        (sentPing!==null && now-sentPing>=pingTimeout)) {
      disconnect();
      return;
    }
    if (ready && sentPing===null && now>=nextPing && socket.readyState===WebSocket.OPEN && socket.bufferedAmount<8192) {
      sentPing=now;
      nextPing=now+750;
      send({type:"ping",nonce:now});
    }
  },250);

  return {
    input(data) {
      if (closed || !ready || socket.readyState!==WebSocket.OPEN) return;
      if (socket.bufferedAmount>8192) {disconnect();return;}
      send({...data,frameAck});
    },
    visibility(value) {
      visible=value;
      sentPing=null;
      nextPing=0;
    },
    consume() {
      inFlight=false;
      if (!pendingFrame || closed) return;
      const frame=pendingFrame;
      pendingFrame=null;
      deliver(frame);
    },
    close
  };
}

if (typeof document==="undefined") {
  const codecURL=new URL("duel-frame.js",self.location.href);
  codecURL.search=self.location.search;
  importScripts(codecURL.href);
  let link;
  self.addEventListener("message",({data})=>{
    if (data.kind==="start") link=openDuelLink({...data,coalesce:true},event=>self.postMessage(event));
    else if (data.kind==="input") link?.input(data.value);
    else if (data.kind==="visibility") link?.visibility(data.value);
    else if (data.kind==="consume") link?.consume();
    else if (data.kind==="leave") {
      link?.input({type:"leave"});
      link?.close();
    }
  });
}

const duelLinkScript=typeof document==="undefined"?null:document.currentScript?.src;
let duelWorkerAvailable=typeof Worker==="function";
function createDuelTransport(options,emit) {
  let worker, fallback, closed=false;
  function useFallback() {
    worker?.terminate();
    worker=null;
    duelWorkerAvailable=false;
    if (!closed) fallback=openDuelLink(options,emit);
  }
  if (duelWorkerAvailable && duelLinkScript) {
    try {
      worker=new Worker(duelLinkScript);
      worker.addEventListener("message",({data})=>{if (worker && !closed) emit(data);});
      worker.addEventListener("error",event=>{
        event.preventDefault();
        useFallback();
      },{once:true});
      worker.postMessage({kind:"start",...options});
    } catch {useFallback();}
  } else useFallback();

  return {
    input(value) {
      if (worker) worker.postMessage({kind:"input",value});
      else fallback?.input(value);
    },
    visibility(value) {
      options.visible=value;
      if (worker) worker.postMessage({kind:"visibility",value});
      else fallback?.visibility(value);
    },
    consume() {worker?.postMessage({kind:"consume"});},
    close(leaving=false) {
      closed=true;
      if (worker && leaving) {
        const departing=worker;
        departing.postMessage({kind:"leave"});
        setTimeout(()=>departing.terminate(),500);
      } else worker?.terminate();
      if (fallback) {
        if (leaving) fallback.input({type:"leave"});
        fallback.close();
      }
    }
  };
}

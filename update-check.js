/* Keep the installed app usable if an update cannot be completed. */
(()=>{
 const trigger=document.getElementById("refresh-app");
 if(!trigger)return;
 const build=document.currentScript?.src?new URL(document.currentScript.src).searchParams.get("v"):null;
 function askWorker(repair=false){
  const target=navigator.serviceWorker?.controller;
  if(!target||!build)return Promise.resolve(null);
  return new Promise(resolve=>{
   const channel=new MessageChannel();
   const finish=value=>{clearTimeout(timeout);channel.port1.close();resolve(value)};
   const timeout=setTimeout(()=>finish(null),repair?25000:4500);
   channel.port1.onmessage=e=>finish(e.data);
   try{target.postMessage({type:"delta-cache-check",revision:build,repair},[channel.port2])}
   catch{finish(null)}
  });
 }
 window.deltaOfflineStatus=async box=>{
  if(!box)return;
  function show(mode,copy){box.dataset.state=mode;box.textContent=copy}
  if(!navigator.serviceWorker){show("warn","Offline access unavailable in this browser.");return}
  let run=0;
  async function check(){
   const id=++run,info=await askWorker();
   if(id!==run||!box.isConnected)return;
   if(info?.ready)show("ready","Ready offline · Workout screens and nutrition photos saved");
   else if(info?.current)show("warn","Some files are missing. Check for updates while online.");
   else show("warn","Offline access unconfirmed. Check for updates while online.");
  }
  const changed=()=>{if(box.isConnected)check()};
  navigator.serviceWorker.addEventListener("controllerchange",changed);
  const cleanup=new MutationObserver(()=>{
   if(!box.isConnected){navigator.serviceWorker.removeEventListener("controllerchange",changed);cleanup.disconnect()}
  });
  cleanup.observe(document.getElementById("app"),{childList:true});
  if(navigator.serviceWorker.controller)await check();
  else{
   show("busy","Preparing offline access…");
   setTimeout(()=>{if(box.isConnected&&!run)check()},12000);
  }
 };
 const checkpointKey="delta-lab-pre-update-checkpoint";
 async function waitForActivation(worker){
  if(!worker||worker.state==="activated")return;
  return new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>finish(false),30000);
   function finish(ok){clearTimeout(timeout);worker.removeEventListener("statechange",onState);ok?resolve():reject(Error("Update not ready"))}
   function onState(){if(worker.state==="activated")finish(true);else if(worker.state==="redundant")finish(false)}
   worker.addEventListener("statechange",onState);onState();
  });
 }
 trigger.onclick=async()=>{
  const visible=document.getElementById("dl14-update")||trigger;
  if(trigger.disabled)return;
  const original=visible.textContent;
  visible.textContent="Checking…";visible.disabled=trigger.disabled=true;
  try{
   let backup;try{backup=window.deltaTrainingBackup()}catch{backup=window.deltaTrainingRecovery()}
   const checkpoint=JSON.stringify(backup);
   localStorage.setItem(checkpointKey,checkpoint);
   if(localStorage.getItem(checkpointKey)!==checkpoint)throw Error("Checkpoint failed");
  }catch{
   alert("Update stopped. Export a training backup and check available storage first.");
   visible.textContent=original;visible.disabled=trigger.disabled=false;return;
  }
  try{
   const res=await fetch("./index.html?check="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(15000)});
   if(!res.ok||!(await res.text()).includes('id="refresh-app"'))throw Error("Unable to check");
   if("serviceWorker" in navigator){
    const reg=await navigator.serviceWorker.getRegistration("./");
    if(reg){
     await reg.update();await waitForActivation(reg.installing||reg.waiting||reg.active);
     const info=await askWorker(true);
     if(info?.current&&!info.ready)throw Error("Offline files unavailable");
    }
   }
   location.replace("./index.html?fresh="+Date.now());
  }catch{
   visible.textContent=original;visible.disabled=trigger.disabled=false;
   alert("Update unavailable. Your current app and backup are still here. Try again when connected.");
  }
 };
})();

/* Offline and update regression tests. Run from the repository root with Node 20+. */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const scope='https://example.org/strength-lab./', location=new URL('sw.js',scope);
const stores=new Map([['strength-lab-v190fuel',new Map([['./index.html','19.0']])],['other-app',new Map()]]);
const events={};
let fail=true,skip=false,claimed=false,network=false;
const self={location,registration:{scope},skipWaiting:()=>{skip=true},clients:{claim:()=>{claimed=true}},addEventListener:(k,h)=>events[k]=h};
const caches={
 open:async name=>{
  if(!stores.has(name)) stores.set(name,new Map());
  const data=stores.get(name);
  return {
   async keys(){return Array.from(data.keys(),url=>({url}))},
   async addAll(requests){
    const batch=[];
    for(const r of requests){
     assert.equal(r.cache,'reload');
     assert(r.url.startsWith(scope));
     const path=decodeURIComponent(new URL(r.url).pathname.slice(new URL(scope).pathname.length));
     assert(fs.statSync(path).size>0,path);
     if(fail&&path==='guide-media/delta-training.webp')throw Error('connection lost');
     batch.push([r.url,path]);
    }
    batch.forEach(([k,v])=>data.set(k,v));
   },
   async match(r){return data.get(new URL(r.url||r,scope).href)}
  };
 },
 keys:async()=>Array.from(stores.keys()),delete:async key=>stores.delete(key)
};
const code=read('sw.js');
vm.runInNewContext(code,{self,caches,URL,Request,fetch:async()=>{if(network)return {ok:true};throw Error('offline')}});
function run(event){let pending;events[event]({waitUntil:p=>pending=p});return pending}
function load(path,mode='cors'){
 let result;
 events.fetch({request:{url:new URL(path,scope).href,method:'GET',mode},respondWith:p=>result=p});
 return result;
}
async function checkUpdate(online,quota=false,damaged=false){
 const trigger={textContent:'Check for updates'},backups=[],alerts=[],navigations=[];
 const context={
  document:{getElementById:id=>id==='refresh-app'?trigger:null},
  window:{deltaTrainingBackup:()=>{if(damaged)throw Error("Malformed");return {version:2,activeDraft:{day:1}}},deltaTrainingRecovery:()=>({format:"delta-lab-recovery",storage:{"strength-lab-data-v1":"{broken"}})},
  localStorage:{setItem:(key,v)=>{if(quota)throw Error('quota');backups.push(v)},getItem:()=>backups.at(-1)},
  fetch:async()=>({ok:online,text:async()=>read('index.html')}),
  alert:m=>alerts.push(m),location:{replace:u=>navigations.push(u)},
  navigator:{serviceWorker:{getRegistration:async()=>({update:async()=>{},active:{state:'activated'}})}},
  AbortSignal
 };
 vm.runInNewContext(read('update-check.js'),context);
 await trigger.onclick();
 if(!quota){const saved=JSON.parse(backups[0]);if(damaged)assert.equal(saved.storage["strength-lab-data-v1"],"{broken");else assert.equal(saved.activeDraft.day,1)}
 assert.equal(navigations.length,online&&!quota?1:0);
 assert.equal(alerts.length,online&&!quota?0:1);
 if(!online||quota)assert.equal(trigger.disabled,false);
}
(async()=>{
 await assert.rejects(run('install'),/connection lost/);
 assert.equal(skip,false);assert(stores.has('strength-lab-v190fuel'));
 fail=false;await run('install');assert(skip);assert(stores.has('strength-lab-v190fuel'));
 await run('activate');assert(claimed&&stores.has('other-app')&&!stores.has('strength-lab-v190fuel'));
 for(const path of ['./','./index.html?fresh=1'])assert.equal(await load(path,'navigate'),'index.html');
 const paths=JSON.parse(code.match(/ASSETS=(\[.*?\]);/)[1]);
 for(const path of paths)assert(await load(path),path);
 const photos=paths.filter(p=>p.startsWith("./nutrition-media/"));assert.equal(photos.length,11);
 for(const photo of photos){assert(read("nutrition-photos.css").includes(photo));assert.equal(await load(photo),photo.slice(2))}
 assert.equal(load('./index.html?check=1'),undefined);
 assert.equal(load('https://elsewhere.example/'),undefined);
 const revision=read('index.html').match(/update-check\.js\?v=(\d+)/)[1];
 async function inspect(rev,repair=false){
  let response,task;
  events.message({data:{type:"delta-cache-check",revision:rev,repair},
   ports:[{postMessage:msg=>response=msg}],waitUntil:work=>task=work});
  await task;return response;
 }
 assert.equal((await inspect('old')).current,false);
 assert.equal((await inspect(revision)).ready,true);
 const currentStore=stores.get('strength-lab-v20-studio-'+revision);
 const lost=new URL('guide-media/delta-training.webp',scope).href;
 assert(currentStore.delete(lost));assert.equal((await inspect(revision)).ready,false);
 assert.equal(currentStore.has(lost),false);
 fail=true;assert.equal((await inspect(revision,true)).ready,false);
 fail=false;assert.equal((await inspect(revision,true)).ready,true);
 assert(currentStore.has(lost));
 network=true;assert((await load('./','navigate')).ok);
 await checkUpdate(false);await checkUpdate(true,true);await checkUpdate(true);await checkUpdate(true,false,true);
 console.log('PASS: simulated interrupted install, old cache retention, activation, offline navigation and '+paths.length+' assets, missing file detection and repair, offline update, checkpoint failure and successful update.');
})().catch(e=>{console.error(e);process.exitCode=1});

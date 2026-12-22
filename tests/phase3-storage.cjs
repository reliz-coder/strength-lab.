/* Node-only integration checks for the real notes, export and restore handlers.
   A minimal document and memory storage stand in for an iPhone browser.
   Run with node tests/phase3-storage.cjs from the project root. */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const DATA='strength-lab-data-v1',DRAFT='strength-lab-active-draft-v1',SNAP='strength-lab-recovery-snapshot-v1';
const json=x=>JSON.parse(JSON.stringify(x));
const exercise={name:'Cable fly',sets:[{weight:15,reps:12,rir:2,done:true}]};
const active={version:1,day:0,program:'Day 1 · Push',exercises:[exercise],savedAt:12};
const legacy={sessions:[{id:1,date:'2026-10-01',program:'Day 1 · Push',exercises:[exercise]}],measurements:[{date:'2026-10-01',waist:31}]};
const newBackup={format:'delta-lab-backup',version:2,data:{...legacy,exerciseSetupNotes:{'Cable fly':{activeId:'first',profiles:[{id:'first',label:'Tower 1',notes:'Even handles',settings:{'Left pulley notch':'7','Right pulley notch':'7'}}]}}},activeDraft:active,recoverySnapshot:{...active,savedAt:3}};
function fixture(data){
 const store=new Map(),downloads=[],alerts=[],dom=new Map(),events={};
 if(data!==undefined)store.set(DATA,JSON.stringify(data));
 let blockedKey='',nextId=0,confirmResult=true,reloads=0;
 const storage={getItem:k=>store.get(k)??null,setItem(k,v){if(k===blockedKey){blockedKey='';throw Error('Quota exceeded')}store.set(k,v)},removeItem:k=>store.delete(k)};
 class El{
  constructor(tag){this.tagName=tag;this.children=[];this.value='';this.textContent='';this.listeners={};this.isConnected=true}
  append(...v){this.children.push(...v)}
  prepend(...v){this.children.unshift(...v)}
  replaceChildren(...v){this.children=v}
  addEventListener(event,f){this.listeners[event]=f}
  setAttribute(){}
  showModal(){this.open=true}
  close(){this.open=false;this.listeners.close?.()}
  remove(){this.isConnected=false}
  querySelector(q){return select(q)}
  click(){if(this.tagName==='a')downloads.push({file:this.download,blob:this.href});else this.onclick?.()}
 }
 const select=q=>{if(!dom.has(q))dom.set(q,new El(q));return dom.get(q)};
 const doc={body:new El('body'),documentElement:{dataset:{}},querySelector:select,createElement:tag=>new El(tag),addEventListener(event,cb){events[event]=cb},dispatchEvent(){}};
 const c={document:doc,window:null,localStorage:storage,sessionStorage:{removeItem(){}},location:{reload(){reloads++}},alert:s=>alerts.push(s),confirm:()=>confirmResult,PROGRAMS:[{name:'Day 1 · Push'}],page:'train',escapeHTML:String,KEY:DATA,state:json(data??{sessions:[],measurements:[]}),today:()=>'2026-10-01',backupView(){},showDetail(){},render(){},setTimeout(){},crypto:{randomUUID:()=>String(++nextId)},CustomEvent:class{},Blob,URL:{createObjectURL:blob=>blob,revokeObjectURL(){}},save:()=>storage.setItem(DATA,JSON.stringify(c.state))};
 c.window=c;
 c.state.progression??={};
 vm.createContext(c);
 for(const name of ['backup-safety.js','exercise-setup-data.js','delta-20.js'])vm.runInContext(read(name),c,{filename:name});
 c.backupView();
 function choose(data){const f=select('#sl82-file');f.files=[{size:500,text:async()=>JSON.stringify(data)}];return f.onchange()}
 function notes(){c.delta20OpenNotes('Cable fly');const dialog=doc.body.children.at(-1),flatten=el=>[el,...el.children.flatMap(flatten)],find=(tag,label)=>flatten(dialog).find(el=>el.tagName===tag&&(!label||el.textContent===label));return {field:label=>find('label',label).children[0],button:label=>find('button',label),submit:()=>find('form').onsubmit({preventDefault(){}}),status:()=>flatten(dialog).find(el=>el.className==='d20-save-status').textContent}}
 return {c,store,select,alerts,downloads,choose,notes,block:k=>blockedKey=k,confirm:r=>confirmResult=r,reloads:()=>reloads,restore:()=>select('#sl82-restore').click()};
}
(async()=>{
 const first=fixture();first.store.set(DRAFT,JSON.stringify(active));
 first.select('#sl82-export').click();
 const initialBackup=JSON.parse(await first.downloads[0].blob.text());
 assert.deepEqual(initialBackup.activeDraft,active);assert.deepEqual(initialBackup.data,{sessions:[],measurements:[]});
 const n=first.notes();n.field('Personal notes').value='Keep rib cage steady';n.submit();
 assert.match(n.status(),/Saved/);assert.equal(first.c.deltaTrainingBackup().data.exerciseSetupNotes['Cable fly'].profiles[0].notes,'Keep rib cage steady');
 for(let i=2;i<=3;i++){const picker=n.field('Saved equipment profiles');picker.value='';picker.onchange();n.field('Personal notes').value='Note '+i;n.submit()}
 const profiles=()=>first.c.deltaTrainingBackup().data.exerciseSetupNotes['Cable fly'];
 assert.deepEqual(json(profiles().profiles.map(x=>x.label)),['My setup','My setup 2','My setup 3']);
 const picker=n.field('Saved equipment profiles');picker.value='2';picker.onchange();n.button('Delete profile').click();
 assert.equal(profiles().activeId,'3');assert.equal(n.field('Personal notes').value,'Note 3');
 const saved=JSON.parse(first.store.get(DATA));saved.progression={test:{weight:123}};first.store.set(DATA,JSON.stringify(saved));
 n.field('Personal notes').value='A stale edit';n.submit();assert.match(n.status(),/Reload/);assert.deepEqual(JSON.parse(first.store.get(DATA)),saved);
 const current=fixture(legacy);
 current.store.set(DRAFT,JSON.stringify({...active,savedAt:7}));current.store.set(SNAP,JSON.stringify({...active,savedAt:5}));
 const before=new Map(current.store);
 for(const bad of [{...newBackup,data:{...legacy,exerciseSetupNotes:{'Cable fly':{profiles:[]}}}},{...newBackup,data:{...legacy,sessions:[{exercises:[{name:'Cable fly',sets:[null]}]}]}},{...newBackup,activeDraft:{day:0,exercises:[]}}]){
  await current.choose(bad);assert.equal(current.select('#sl82-restore').disabled,true);current.restore();assert.deepEqual(current.store,before)
 }
 const f=current.select('#sl82-file');let resolve;
 f.files=[{size:5,text:()=>new Promise(done=>{resolve=done})}];const slow=f.onchange();
 await current.choose({invalid:true});resolve(JSON.stringify(legacy));await slow;
 assert.equal(current.select('#sl82-restore').disabled,true);
 await current.choose(newBackup);assert.equal(current.select('#sl82-restore').disabled,false);
 current.confirm(false);current.restore();assert.deepEqual(current.store,before);
 current.confirm(true);current.block(SNAP);current.restore();assert.deepEqual(current.store,before);assert.equal(current.c.deltaRestoreInProgress,false);
 current.restore();assert.equal(current.reloads(),1);assert.equal(current.c.deltaRestoreInProgress,true);
 assert.deepEqual(JSON.parse(current.store.get(DATA)),newBackup.data);
 assert.deepEqual(JSON.parse(current.store.get(DRAFT)),active);assert.deepEqual(JSON.parse(current.store.get(SNAP)),newBackup.recoverySnapshot);
 const safety=JSON.parse(await current.downloads.at(-1).blob.text());assert.deepEqual(safety.data,legacy);assert.equal(safety.activeDraft.savedAt,7);
 const loaded=fixture(JSON.parse(current.store.get(DATA)));const restoredNotes=loaded.notes();
 assert.equal(restoredNotes.field('Left pulley notch').value,'7');assert.equal(restoredNotes.field('Personal notes').value,'Even handles');
 loaded.select('#sl82-export').click();const exported=JSON.parse(await loaded.downloads[0].blob.text());
 assert.deepEqual(exported.data,newBackup.data);
 await loaded.choose(legacy);loaded.restore();assert.deepEqual(JSON.parse(loaded.store.get(DATA)),legacy);
 assert.deepEqual(JSON.parse(await loaded.downloads.at(-1).blob.text()).data,newBackup.data);
 const draftOnly=fixture();draftOnly.store.set(DRAFT,JSON.stringify(active));await draftOnly.choose(legacy);draftOnly.restore();
 assert.deepEqual(JSON.parse(await draftOnly.downloads[0].blob.text()).activeDraft,active);
 console.log('PASS: draft-only export and safety copy, profile activation and deletion, stale notes, malformed inputs, selection races, cancellation, quota rollback, JSON restore, re-export and legacy compatibility.');
})().catch(err=>{console.error(err);process.exitCode=1});

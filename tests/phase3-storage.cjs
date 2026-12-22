/* Node-only integration checks for the real notes, export and restore handlers.
   A minimal document and memory storage stand in for an iPhone browser.
   Run with node tests/phase3-storage.cjs from the project root. */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const DATA='strength-lab-data-v1',DRAFT='strength-lab-active-draft-v1',SNAP='strength-lab-recovery-snapshot-v1';
const SAFETY='delta-lab-before-restore-v1';
const json=x=>JSON.parse(JSON.stringify(x));
const exercise={name:'Cable fly',sets:[{weight:15,reps:12,rir:2,done:true}]};
const active={version:1,day:0,program:'Day 1 · Push',exercises:[exercise],savedAt:12};
const legacy={sessions:[{id:1,date:'2026-10-01',program:'Day 1 · Push',exercises:[exercise]}],measurements:[{date:'2026-10-01',waist:31}]};
const newBackup={format:'delta-lab-backup',version:2,data:{...legacy,exerciseSetupNotes:{'Cable fly':{activeId:'first',profiles:[{id:'first',label:'Tower 1',notes:'Even handles',settings:{'Left pulley notch':'7','Right pulley notch':'7'}}]}}},activeDraft:active,recoverySnapshot:{...active,savedAt:3}};
function fixture(data){
 const store=new Map(),downloads=[],alerts=[],dom=new Map(),events={};
 if(data!==undefined)store.set(DATA,JSON.stringify(data));
 let blockedKey='',nextId=0,confirmResult=true,reloads=0;
 const storage={get length(){return store.size},key:i=>[...store.keys()][i]??null,getItem:k=>store.get(k)??null,setItem(k,v){if(k===blockedKey){blockedKey='';throw Error('Quota exceeded')}store.set(k,v)},removeItem:k=>store.delete(k)};
 class El{
  constructor(tag){this.tagName=tag;this.children=[];this.value='';this.textContent='';this.listeners={};this.isConnected=true;this.attrs={};this.classList={toggle(){}}}
  append(...v){this.children.push(...v)}
  prepend(...v){this.children.unshift(...v)}
  replaceChildren(...v){this.children=v}
  addEventListener(event,f){this.listeners[event]=f}
  setAttribute(name,value){this.attrs[name]=value}
  focus(){doc.activeElement=this}
  matches(){return false}
  showModal(){this.open=true}
  close(){this.open=false;this.listeners.close?.()}
  remove(){this.isConnected=false}
  querySelector(q){return select(q)}
  click(){if(this.tagName==='a')downloads.push({file:this.download,blob:this.href});else this.onclick?.()}
 }
 const select=q=>{if(!dom.has(q))dom.set(q,new El(q));return dom.get(q)};
 const doc={body:new El('body'),documentElement:{dataset:{}},querySelector:select,createElement:tag=>new El(tag),addEventListener(event,cb){events[event]=cb},dispatchEvent(event){events[event.type]?.(event)}};
 const c={document:doc,window:null,localStorage:storage,sessionStorage:{removeItem(){}},location:{reload(){reloads++}},alert:s=>alerts.push(s),confirm:()=>confirmResult,PROGRAMS:[{name:'Day 1 · Push'}],page:'train',escapeHTML:String,KEY:DATA,state:json(data??{sessions:[],measurements:[]}),today:()=>'2026-10-01',backupView(){},showDetail(){},render(){},setTimeout(){},crypto:{randomUUID:()=>String(++nextId)},CustomEvent:class{constructor(type,props){this.type=type;this.detail=props.detail}},Blob,URL:{createObjectURL:blob=>blob,revokeObjectURL(){}},save:()=>storage.setItem(DATA,JSON.stringify(c.state))};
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
 // More than one version of the iPhone browser can leave the body focused
 // after tapping a button. Pass the actual opener and keep it in the DOM.
 const focus=fixture();
 const shortcut=focus.c.delta20MountNotesShortcut(focus.select('root'),'Cable fly');
 const selectors=focus.c.document.querySelector;
 focus.c.document.querySelector=id=>id==='#dl11-screen .dl11-lift'?{textContent:'Cable fly'}:id==='#dl11-screen .d20-shortcut'?shortcut:selectors(id);
 focus.c.document.activeElement=focus.c.document.body;shortcut.click();
 const sheet=focus.c.document.body.children.at(-1),title=sheet.children[0];
 assert.equal(title.tabIndex,-1);assert.equal(title.attrs.autofocus,'');
 const form=sheet.children.find(el=>el.tagName==='form');
 form.children.find(el=>el.textContent==='Personal notes').children[0].value='Updated in place';
 form.onsubmit({preventDefault(){}});assert.equal(shortcut.isConnected,true);
 assert.match(shortcut.children.at(-1).textContent,/Updated in place/);
 sheet.close();assert.equal(focus.c.document.activeElement,shortcut);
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
 const invalid=[
  {...legacy,version:99,format:'delta-lab-backup'},
  {...legacy,format:'unrelated-app'},
  {sessions:[],measurements:[]},
  {...legacy,sessions:[{...legacy.sessions[0],date:'2026-02-30'}]},
  {...legacy,sessions:[{...legacy.sessions[0],id:null}]},
  {...legacy,sessions:[{...legacy.sessions[0],exercises:[]}]},
  {...legacy,sessions:[{...legacy.sessions[0],exercises:[{name:'Cable fly',sets:[{}]}]}]},
  {...legacy,sessions:[{...legacy.sessions[0],exercises:[{...exercise,sets:[{done:'false',weight:12,reps:3}]}]}]},
  {...legacy,measurements:[{}]},
  {...legacy,measurements:[{date:'2026-12-22',weight:'not a weight'}]},
  {...legacy,progression:{'Cable fly':{weight:10,reps:{}}}},
  {...newBackup,activeDraft:{...active,version:56}},
  {...newBackup,recoverySnapshot:{...active,exercises:[{...exercise,sets:[{done:true,reps:4,weight:[]}]}]}}
 ];
 for(const bad of invalid){
  await current.choose(bad);assert.equal(current.select('#sl82-restore').disabled,true);
  current.restore();assert.deepEqual(current.store,before);assert.equal(current.downloads.length,0)
 }
 const f=current.select('#sl82-file');let resolve;
 f.files=[{size:5,text:()=>new Promise(done=>{resolve=done})}];const slow=f.onchange();
 await current.choose({invalid:true});resolve(JSON.stringify(legacy));await slow;
 assert.equal(current.select('#sl82-restore').disabled,true);
 await current.choose(newBackup);assert.equal(current.select('#sl82-restore').disabled,false);
 current.confirm(false);current.restore();assert.deepEqual(current.store,before);
 current.confirm(true);current.block(SAFETY);current.restore();
 assert.equal(current.reloads(),0);assert.deepEqual(current.store,before);assert.equal(current.downloads.length,0);
 assert.match(current.alerts.at(-1),/safety copy/);
 current.block(SNAP);current.restore();assert.deepEqual(current.store,before);assert.equal(current.c.deltaRestoreInProgress,false);
 current.restore();assert.equal(current.reloads(),1);assert.equal(current.c.deltaRestoreInProgress,true);
 assert.deepEqual(JSON.parse(current.store.get(DATA)),newBackup.data);
 assert.deepEqual(JSON.parse(current.store.get(DRAFT)),active);assert.deepEqual(JSON.parse(current.store.get(SNAP)),newBackup.recoverySnapshot);
 const safety=JSON.parse(await current.downloads.at(-1).blob.text());assert.deepEqual(safety.data,legacy);assert.equal(safety.activeDraft.savedAt,7);
 assert.deepEqual(JSON.parse(current.store.get(SAFETY)),safety);
 current.c.backupView();current.select('button').click();
 assert.equal(current.downloads.at(-1).file,'delta-lab-before-restore.json');
 assert.deepEqual(JSON.parse(await current.downloads.at(-1).blob.text()),safety);
 const loaded=fixture(JSON.parse(current.store.get(DATA)));const restoredNotes=loaded.notes();
 assert.equal(restoredNotes.field('Left pulley notch').value,'7');assert.equal(restoredNotes.field('Personal notes').value,'Even handles');
 loaded.select('#sl82-export').click();const exported=JSON.parse(await loaded.downloads[0].blob.text());
 assert.deepEqual(exported.data,newBackup.data);
 await loaded.choose(legacy);loaded.restore();assert.deepEqual(JSON.parse(loaded.store.get(DATA)),legacy);
 assert.deepEqual(JSON.parse(await loaded.downloads.at(-1).blob.text()).data,newBackup.data);
 const draftOnly=fixture();draftOnly.store.set(DRAFT,JSON.stringify(active));await draftOnly.choose(legacy);draftOnly.restore();
 assert.deepEqual(JSON.parse(await draftOnly.downloads[0].blob.text()).activeDraft,active);
 // Real 19.0 envelope and draft shape, including partial sets, bodyweight, notes-free data and cardio.
 const cardio={activity:'Incline walking',duration:30,incline:12,speed:2.4,intensity:'Moderate',equipmentId:'1',recovery:'Good'};
 const partial={name:'Push-up',range:'8–12',sets:[{weight:0,reps:10,rir:1,done:true},{weight:0,reps:'',rir:2,done:false}]};
 const version19={format:'delta-lab-backup',version:2,exportedAt:'2026-12-01T18:30:00.000Z',
  data:{sessions:[{...legacy.sessions[0],cardio:true,cardioActivity:cardio,exercises:[partial,exercise]}],
   measurements:[{date:'2026-11-30',waist:null,chest:38,sleep:0}],cardioGoal:'Build muscle',
   progression:{'Cable fly':{weight:25,reps:13,updated:'2026-11-30'}}},
  activeDraft:{...active,cardio:true,cardioEntry:cardio,exercises:[partial]},recoverySnapshot:null};
 const older=fixture(newBackup.data);await older.choose(version19);older.restore();
 assert.equal(older.reloads(),1);assert.deepEqual(JSON.parse(older.store.get(DATA)),version19.data);
 assert.deepEqual(JSON.parse(older.store.get(DRAFT)),version19.activeDraft);assert.deepEqual(JSON.parse(older.store.get(SAFETY)).data,newBackup.data);
 const reexport=older.c.deltaTrainingBackup();assert.deepEqual(json(reexport.data),version19.data);assert.deepEqual(json(reexport.activeDraft),version19.activeDraft);
 const interrupted=fixture(legacy);await interrupted.choose(newBackup);
 interrupted.c.confirm=()=>{interrupted.store.set(DRAFT,JSON.stringify(active));return true};
 interrupted.restore();assert.equal(interrupted.reloads(),0);assert.deepEqual(JSON.parse(interrupted.store.get(DATA)),legacy);
 assert.equal(interrupted.store.get(SAFETY),undefined);assert.equal(interrupted.store.get(DRAFT),JSON.stringify(active));
 // Reproduce the reported 30 / 3 / 0 counts with legacy-compatible fields.
 const thirty={sessions:Array.from({length:30},(_,i)=>({...legacy.sessions[0],id:i+1,exercises:[{...exercise,sets:[{weight:" 15.0 ",reps:12,rir:2,done:true}]}]})),measurements:Array.from({length:3},(_,i)=>({date:"2026-10-0"+(i+1),waist:31+i})),progression:{"Cable fly":{weight:15,updated:"2026-10-01T15:00:00Z"}}};
 const reported=fixture(thirty);reported.store.set('delta-lab-nutrition-v1','{"unchanged":true}');reported.store.set('unrelated-key','do not include');
 const originalThirty=new Map(reported.store);
 reported.select('#sl82-export').click();
 const thirtyExport=JSON.parse(await reported.downloads.at(-1).blob.text());assert.deepEqual(thirtyExport.data,thirty);assert.equal(thirtyExport.compatibilityWarnings,undefined);
 assert.deepEqual(reported.store,originalThirty);
 await reported.choose(thirtyExport);assert.equal(reported.select('#sl82-restore').disabled,false);
 // An unusual but parseable legacy record must be exported, even if unsafe to auto-restore.
 const unusual={...thirty,progression:{"Cable fly":{custom:"legacy value"}}};
 reported.store.set(DATA,JSON.stringify(unusual));reported.select('#sl82-export').click();
 const unusualExport=JSON.parse(await reported.downloads.at(-1).blob.text());
 assert.deepEqual(unusualExport.data,unusual);assert(unusualExport.compatibilityWarnings.length);
 await reported.choose(unusualExport);assert.equal(reported.select('#sl82-restore').disabled,true);
 // Malformed JSON in any key must never stop a lossless recovery download.
 reported.store.set(DRAFT,' { "unfinished": ');reported.store.set(SNAP,'null ');
 reported.store.set('delta-lab-pre-update-checkpoint','old checkpoint');reported.store.set(SAFETY,'old restore');
 const damaged=new Map(reported.store);
 reported.select('#sl82-export').click();
 const raw=JSON.parse(await reported.downloads.at(-1).blob.text());assert.equal(raw.format,'delta-lab-recovery');
 for(const [key,value] of damaged)if(key!=='unrelated-key')assert.equal(raw.storage[key],value,key);
 assert.equal(raw.storage['unrelated-key'],undefined);assert.deepEqual(reported.store,damaged);
 await reported.choose(raw);assert.equal(reported.select('#sl82-restore').disabled,true);
 reported.store.set(DATA,'{broken');reported.select('#sl82-recovery').click();
 assert.equal(JSON.parse(await reported.downloads.at(-1).blob.text()).storage[DATA],'{broken');
 assert.equal(reported.c.deltaTrainingRecovery().storage[DATA],'{broken');
 console.log('PASS: 30-workout/3-measurement/0-profile regression, exact legacy export, safe restore rejection, raw recovery and read-only storage.');
 console.log('PASS: 19.0 import and re-export, verified restore checkpoint, blocked malformed records and unsupported versions, focus return, draft-only export and safety copy, profile activation and deletion, stale notes, malformed inputs, selection races, cancellation, quota rollback, JSON restore, re-export and legacy compatibility.');
})().catch(err=>{console.error(err);process.exitCode=1});

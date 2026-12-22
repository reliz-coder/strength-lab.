/* Run from repo root: node tests/phase2-check.cjs.
   Unit-level tests with a minimal DOM; independent real-browser QA is still required. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('app.js'),programs=JSON.parse(source.match(/^const PROGRAMS=(.*);$/m)[1]),records=JSON.parse(source.match(/^const PHOTO_RECORDS=(.*),PHOTO_STATUS="ready";$/m)[1]);
const additions=vm.runInNewContext(source.match(/const PROGRAM_ADDITIONS=(\[[\s\S]*?\]);/)[1]);for(const item of additions)programs[item.day].items.push(item.item);
const unique=[...new Set(programs.flatMap(p=>p.items.map(x=>x[0])))];
class El{
 constructor(tag){this.tagName=tag;this.children=[];this.listeners={};this.value='';this.textContent='';this.attrs={};this.isConnected=true;}
 append(...items){this.children.push(...items)}
 replaceChildren(...items){this.children=items}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,fn){this.listeners[k]=fn}
 showModal(){this.open=true}
 close(){this.open=false;this.listeners.close?.()}
 remove(){this.isConnected=false;doc.body.children=doc.body.children.filter(x=>x!==this)}
 matches(){return false}
}
const doc={body:new El('body'),createElement:t=>new El(t),addEventListener(){},dispatchEvent(){},querySelector(){return null}};
const state={sessions:[{id:1,date:'2026-12-01',exercises:[{name:'Flat dumbbell bench press',sets:[{weight:60,reps:8,rir:2,done:true}]}]}],measurements:[{date:'2026-12-01',weight:164}],progression:{'Flat dumbbell bench press':{weight:60}}};
const stable=JSON.stringify(state),key='strength-lab-data-v1',draftKey='strength-lab-active-draft-v1',activeDraft='{"day":0,"exercises":[]}';
const store=new Map([[key,stable],[draftKey,activeDraft]]);
let failSave=false;
const context={window:null,document:doc,PHOTO_RECORDS:records,PHOTO_ROOT:'./guide-media/',EXERCISES:[],showDetail(){},guideView(){},photoFor(){},visual(){},muscleData(){return [[],[]]},render(){},escapeHTML:s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])),state,KEY:key,localStorage:{getItem:k=>store.get(k)??null},save(){if(failSave)throw Error('Storage full');store.set(key,JSON.stringify(state))},setTimeout:()=>0,clearInterval(){},setInterval(){},confirm:()=>true,crypto:{randomUUID:()=>String(context.counter++)},counter:1,CustomEvent:class{},console};
context.window=context;vm.createContext(context);
for(const file of ['exercise-audit.js','exercise-setup-data.js','delta-20.js'])vm.runInContext(read(file),context,{filename:file});
assert.equal(unique.length,32);
for(const name of unique){const rec=context.photoFor(name);assert(rec,name+' missing photo');assert.equal(rec.images.length,2);for(const image of rec.images)assert(fs.existsSync(path.join(root,'guide-media',image)),image);assert(context.deltaSetupData[name]?.alignment,name+' missing setup');assert(context.visual(name).includes('data-d20-frame="1"'));assert(context.delta20Guidance(name).includes('Recommended alignment'));}
assert.equal(unique.filter(n=>context.photoFor(n).generated).length,9);
assert(context.visual('Cable fly').includes('AI illustration'));assert(context.visual('Cable hip abduction').includes('Related movement'));
const assets=JSON.parse(read('sw.js').match(/ASSETS=(\[.*?\]);/)[1]);for(const a of assets)assert(fs.existsSync(path.join(root,a.split('?')[0])),a+' missing');
for(const name of unique)for(const image of context.photoFor(name).images)assert(assets.includes('./guide-media/'+image));
assert(read('index.html').includes('V 20.0'));assert(read('backup-safety.js').includes('App version 20.0'));assert(read('review.js').includes('delta20Guidance'));assert(read('delta-v11.js').includes('delta20MountNotesShortcut'));
function all(el){return [el,...el.children.flatMap(all)]}
function field(d,label){return all(d).find(e=>e.tagName==='label'&&e.textContent===label).children[0]}
function button(d,text){return all(d).find(e=>e.tagName==='button'&&e.textContent===text)}
function submit(d){all(d).find(e=>e.tagName==='form').onsubmit({preventDefault(){}})}
function open(){context.delta20OpenNotes('Cable fly');return doc.body.children.at(-1)}
let d=open();field(d,'Gym / machine name').value='Home gym';field(d,'Left pulley notch').value='4';field(d,'Right pulley notch').value='4';field(d,'Personal notes').value='<safe as literal>';submit(d);
assert.equal(state.exerciseSetupNotes['Cable fly'].profiles[0].settings['Left pulley notch'],'4');
let {exerciseSetupNotes,...rest}=JSON.parse(store.get(key));assert.equal(JSON.stringify(rest),stable);assert.equal(store.get(draftKey),activeDraft);
d.close();d=open();assert.equal(field(d,'Personal notes').value,'<safe as literal>');assert.equal(field(d,'Right pulley notch').value,'4');
field(d,'Saved equipment profiles').value='';field(d,'Saved equipment profiles').onchange();field(d,'Gym / machine name').value='Hotel';field(d,'Personal notes').value='Another station';submit(d);
assert.equal(state.exerciseSetupNotes['Cable fly'].profiles.length,2);button(d,'Delete profile').onclick();assert.equal(state.exerciseSetupNotes['Cable fly'].profiles.length,1);
const before=JSON.stringify(state);field(d,'Left pulley notch').value='9';failSave=true;submit(d);assert.equal(JSON.stringify(state),before);assert.equal(store.get(key),before);failSave=false;
store.set(key,'unreadable');submit(d);assert.equal(JSON.stringify(state),before);assert.equal(store.get(key),'unreadable');
console.log('PASS: 32/32 exercises have paired assets and setup; 9 generated pairs; '+assets.length+' precache paths; notes add, persist, reopen, multiple profiles, delete, failed-save rollback; history, measurements, progression and active draft untouched.');

/* Simulate two windows with a shared storage area and different lifecycles. */
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const active='strength-lab-active-draft-v1',snapshot='strength-lab-recovery-snapshot-v1',store=new Map();
const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
function openWindow(){
 const hooks={},alerts=[];
 const ctx=vm.createContext({structuredClone,localStorage:storage,day:0,cardio:false,PROGRAMS:[{name:'Push'}],
  draft:[{name:'Bench',sets:[{weight:60,reps:'',done:false}]}],trainView(){},render(){},setInterval(){},
  window:{addEventListener:(k,h)=>hooks[k]=h},document:{addEventListener(){},querySelector:()=>null},alert:m=>alerts.push(m)});
 const source=fs.readFileSync('workout-recovery.js','utf8').replace('render();ensureFloat();tick();','');
 vm.runInContext(source,ctx);
 return {ctx,alerts,save:ctx.window.deltaSaveDraft,close:hooks.pagehide,set:ctx.draft[0].sets[0]};
}
const current=openWindow(),stale=openWindow();
Object.assign(current.set,{done:true,reps:8});assert(current.save());
current.set.reps=9;assert(current.save());
current.close();const good=store.get(active);
stale.close();assert.equal(store.get(active),good);assert.equal(store.get(snapshot),good);
stale.set.reps=5;assert.equal(stale.save(),false);assert.equal(stale.alerts.length,1);
assert.equal(openWindow().set.reps,9);
store.set(active,'{broken');assert.equal(openWindow().set.reps,9);
const restored=openWindow();restored.ctx.window.deltaRestoreInProgress=true;
restored.set.reps=11;restored.close();assert.equal(openWindow().set.reps,9);
console.log('PASS: stale window close and edit, saved correction, corrupt draft fallback, restore lifecycle.');

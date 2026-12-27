// Integration harness for the actual production approval and draft functions.
// Uses tiny form/storage doubles; does not require a browser or private workout data.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const P=require("../progression.js");
const app=fs.readFileSync(new URL("../app.js", "file://"+__filename),"utf8");
const swaps=fs.readFileSync(new URL("../exercise-swaps.js","file://"+__filename),"utf8");
function harness(data,programs,session){
 const KEY="strength-lab-data-v1";
 const store=new Map([[KEY,JSON.stringify(data)]]);
 const controls={"#app":{innerHTML:""},"#coaching-status":{textContent:""},"#save-coaching":{},"#skip-coaching":{}};
 const cards=new Map(),boxes=new Map(),inputs=[];
 const context={DeltaProgression:P,KEY,state:structuredClone(data),PROGRAMS:programs,day:0,draft:[],page:"review",cardio:false,window:{scrollTo(){},deltaSaveDraft(){context.persistedDraft=structuredClone(context.draft);return true}},today:()=>"2026-12-27",header:()=>"",escapeHTML:String,save(){store.set(KEY,JSON.stringify(context.state));},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},newDraft(){context.draft=programs[context.day].items.map(([name,n,range,w])=>({name,range,sets:Array.from({length:n},()=>({weight:w,reps:"",rir:2,done:false}))}));},render(){},nav(){},trainView(){},$:s=>controls[s], document:{
  querySelectorAll(sel){return sel==="[data-rec-field]"?inputs:[]},
  querySelector(sel){const m=sel.match(/data-(rec-accept|coach-card)="(\d+)"/);return m?(m[1]==="rec-accept"?boxes:cards).get(+m[2]):null;}
 }};
 vm.createContext(context);
 vm.runInContext(app.slice(app.indexOf("/* Strength Lab 3.6")),context);
 vm.runInContext("newDraft()",context);
 context.testSession=session;
 vm.runInContext("progressionReview(testSession)",context);
 const items=vm.runInContext("reviewItems",context);
 for(const [i,item] of Array.from(items).entries()){
  const w={value:String(item.targetWeight),checkValidity:()=>true,reportValidity(){}},r={value:String(item.targetReps),checkValidity:()=>true,reportValidity(){}};
  boxes.set(i,{checked:true});
  cards.set(i,{querySelector(sel){return sel.includes("targetWeight")?w:sel.includes("targetReps")?r:{open:false}}});
 }
 vm.runInContext("reviewView()",context);
 return {context,store,controls,cards,boxes,items,key:KEY,run:s=>vm.runInContext(s,context)};
}
const work=(name,weight,reps,range="6–10")=>({name,range,sets:reps.map(reps=>({weight,reps,rir:2,done:true}))});
const session={id:1,date:"2026-12-26",program:"Day 1 · Push",exercises:[work("Flat dumbbell bench press",65,[8,8,8]),work("Cable lateral raise",7.5,[20,20,20],"12–20")]};
const data={sessions:[session],measurements:[{date:"2026-12-26",weight:160}],progression:{"Cable lateral raise":{weight:10,reps:12,updated:"2026-12-25"}},exerciseSetupNotes:{extra:{profiles:[{id:"x",label:"Machine",notes:"Keep my notes",settings:{seat:"5"}}],activeId:"x"}},cardioGoal:"General fitness"};
const programs=[{name:session.program,items:[["Flat dumbbell bench press",3,"6–10",60],["Cable lateral raise",3,"12–20",7.5]]},{name:"Day 2 · Upper",items:[["Cable lateral raise",3,"12–20",7.5]]}];
test("approve review targets, customize weight and reps, preserve all existing records and seed every future set",()=>{
 const h=harness(data,programs,session);
 const customized=h.cards.get(1);customized.querySelector('[data-rec-field="targetWeight"]').value="8";customized.querySelector('[data-rec-field="targetReps"]').value="15";
 h.controls["#save-coaching"].onclick();
 const persisted=JSON.parse(h.store.get(h.key));
 assert.equal(h.context.page,"train");
 assert.deepEqual(persisted.sessions,data.sessions);assert.deepEqual(persisted.measurements,data.measurements);assert.deepEqual(persisted.exerciseSetupNotes,data.exerciseSetupNotes);assert.equal(persisted.cardioGoal,data.cardioGoal);
 assert.deepEqual([persisted.progression["Flat dumbbell bench press"].weight,persisted.progression["Flat dumbbell bench press"].reps],[65,9]);
 assert.deepEqual([persisted.progression["Cable lateral raise"].weight,persisted.progression["Cable lateral raise"].reps],[8,15]);
 assert.equal(persisted.progression["Cable lateral raise"].kind,"custom");
 assert.ok(h.context.persistedDraft[1].sets.every(t=>t.weight===8&&t.reps===15));
 // Rotation / new draft / same exercise on another day uses the same approved target.
 h.context.day=1;h.run("newDraft()");assert.ok(h.context.draft[0].sets.every(t=>t.weight===8&&t.reps===15));
 // New application state loaded from saved data still resolves to the approved target.
 const again=harness(persisted,programs,session);
 assert.ok(again.context.draft[1].sets.every(t=>t.weight===8&&t.reps===15));
});
test("unchecked or explicitly skipped recommendations keep the existing targets",()=>{
 const h=harness(data,programs,session);h.boxes.get(1).checked=false;h.controls["#save-coaching"].onclick();
 assert.deepEqual(JSON.parse(h.store.get(h.key)).progression["Cable lateral raise"],data.progression["Cable lateral raise"]);
 const k=harness(data,programs,session);k.controls["#skip-coaching"].onclick();
 assert.deepEqual(JSON.parse(k.store.get(k.key)).progression["Cable lateral raise"],data.progression["Cable lateral raise"]);
 assert.equal(JSON.parse(k.store.get(k.key)).progression["Flat dumbbell bench press"].reps,8);
});
test("manual and completed sets survive target approval and unrelated state cannot be overwritten",()=>{
 const h=harness(data,programs,session);
 h.context.draft[0].sets[0]={done:true,weight:60,reps:8,rir:2};
 h.context.draft[0].sets[1]={done:false,weight:62,reps:8,rir:2,deltaTargetInitialized:true,deltaCoachApplied:false};
 const before=structuredClone(h.context.draft[0].sets.slice(0,2));
 h.controls["#save-coaching"].onclick();assert.deepEqual(h.context.persistedDraft[0].sets.slice(0,2),before);
 const c=harness(data,programs,session);
 const newer={...data,measurements:[...data.measurements,{date:"2026-12-27",weight:161}]};
 c.store.set(c.key,JSON.stringify(newer));c.controls["#save-coaching"].onclick();
 assert.deepEqual(JSON.parse(c.store.get(c.key)),newer);assert.match(c.controls["#coaching-status"].textContent,/another window/);
});
test("a failed storage write leaves prior targets intact",()=>{
 const h=harness(data,programs,session);
 h.context.save=()=>{throw Error("Storage full")};
 h.controls["#save-coaching"].onclick();
 assert.deepEqual(JSON.parse(h.store.get(h.key)),data);
 assert.deepEqual(h.context.state.progression,data.progression);
 assert.match(h.controls["#coaching-status"].textContent,/Storage full/);
});
test("exercise swaps use the replacement target and keep the original exercise target intact",()=>{
 const d={...data,progression:{...data.progression,"Dumbbell bench press":{weight:55,reps:8}}};
 const h=harness(d,programs,session);
 // Execute the actual swap implementation and its newDraft wrapper.
 h.run(swaps);
 assert.ok(h.context.window.deltaApplySwap(0,"Dumbbell bench press"));
 assert.ok(h.context.draft[0].sets.every(t=>t.weight===55&&t.reps===8&&!t.done));
 assert.equal(h.context.state.progression["Dumbbell bench press"].weight,55);
 assert.ok(h.context.state.progression["Cable lateral raise"]);
 h.run("newDraft()");
 assert.equal(h.context.draft[0].name,"Dumbbell bench press");
 assert.ok(h.context.draft[0].sets.every(t=>t.weight===55&&t.reps===8));
});

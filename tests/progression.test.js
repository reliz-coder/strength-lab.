// Run: node --test tests/progression.test.js
const {test}=require("node:test");
const assert=require("node:assert/strict");
const P=require("../progression.js");
const ex=(name,weight,reps,rir=2,range="6–10",equipmentId)=>({name,range,equipmentId,sets:reps.map((r,i)=>({weight,reps:r,rir:Array.isArray(rir)?rir[i]:rir,done:true}))});
const sess=(id,date,...exercises)=>({id,date,exercises});
const value=t=>[t.weight,t.reps];
test("repetitions progress one at a time at a consistent load",()=>{
 const x=ex("Flat dumbbell bench press",65,[8,8,8]);
 const r=P.recommend(x);
 assert.deepEqual([r.targetWeight,r.targetReps,r.kind],[65,9,"reps"]);
 assert.deepEqual(value(P.resolve(x,[sess(1,"2026-12-12",x)])),[65,9]);
});
test("all prescribed sets must reach the ceiling before load increases",()=>{
 const x=ex("Machine press",100,[10,10,10]);
 assert.deepEqual([P.recommend(x).targetWeight,P.recommend(x).targetReps],[105,6]);
 const y=ex("Machine press",100,[10,10,9]);
 assert.deepEqual([P.recommend(y).targetWeight,P.recommend(y).targetReps],[100,10]);
});
test("5% ceiling applies to automatic weight increases; saved explicit approval wins",()=>{
 const x=ex("Cable lateral raise",7.5,[20,20,20],2,"12–20");
 const history=[sess(1,"2026-12-12",x)];
 assert.deepEqual(value(P.resolve(x,history)),[7.5,20]);
 assert.match(P.recommend(x).reason,/5%/);
 const progression={[x.name]:{weight:10,reps:12,updated:"2026-12-12"}};
 const t=P.resolve(x,history,progression);
 assert.deepEqual(value(t),[10,12]);assert.equal(t.source,"approved");
 const draft={...x,sets:x.sets.map(()=>({weight:7.5,reps:20,rir:2,done:false}))};
 P.seed(draft,t);assert.ok(draft.sets.every(s=>s.weight===10&&s.reps===12&&s.deltaCoachApplied));
});
test("approved targets persist through a later session, until explicitly changed",()=>{
 const x=ex("Bench",60,[10,10,10]);
 const history=[sess(1,"2026-12-10",x),sess(2,"2026-12-12",ex("Bench",65,[6,6,6]))];
 const progression={Bench:{weight:60,reps:9,updated:"2026-12-10"}};
 assert.deepEqual(value(P.resolve(x,history,progression)),[60,9]);
 const retained=P.retain(P.recommend(x),progression,"2026-12-13",3);assert.equal(retained,progression.Bench);
});
test("same-name exercises on other equipment cannot transfer load or targets",()=>{
 const x=ex("Cable row",100,[10,10,10],2,"8–12","Gym-A");
 const y=ex("Cable row",50,[9,9,9],2,"8–12","Gym-B");
 const history=[sess(2,"2026-12-12",x),sess(1,"2026-12-10",y)];
 const progression={[P.key(x)]:{weight:105,reps:8},[x.name]:{weight:200,reps:12}};
 assert.deepEqual(value(P.resolve(y,history,progression)),[50,10]);
 assert.deepEqual(value(P.resolve(x,history,progression)),[105,8]);
});
test("partial, mixed-load, missing effort and near-failure observations do not trigger load increase",()=>{
 const x=ex("Machine press",100,[10,10,10]);
 for(const alter of [
  a=>a.sets[2].done=false,
  a=>a.sets[2].weight=105,
  a=>a.sets[2].rir="",
  a=>a.sets[2].rir=0,
  a=>a.sets[2].rir=null,
  a=>a.sets[2].weight=null
 ]){
  const a=structuredClone(x);alter(a);const r=P.recommend(a);assert.notEqual(r.kind,"increase");
 }
 assert.equal(P.recommend(ex("Press",100,[10,10,10],[2,2,0])).kind,"hold");
});
test("current prescription set count matters; mixed and partial evidence is not a full session",()=>{
 const x=ex("Machine press",100,[10,10,10]);
 const prescribed={...x,sets:[...x.sets,{}]};
 assert.equal(P.recommend(x,[],prescribed).kind,"hold");
});
test("lower reps or substantial same-load decline appropriately hold or reduce",()=>{
 const x=ex("Cable overhead triceps extension",30,[8,9],2,"10–15");
 assert.deepEqual([P.recommend(x).targetWeight,P.recommend(x).targetReps],[27.5,10]);
 const y=ex("Machine press",100,[7,7,7],2,"6–12");
 assert.equal(P.recommend(y,[sess(1,"2026-12-11",ex(y.name,100,[10,10,10],2,"6–12"))]).kind,"hold");
 // An earlier lighter load must not be compared to a heavier current load.
 assert.equal(P.recommend(y,[sess(1,"2026-12-11",ex(y.name,90,[12,12,12],2,"6–12"))]).kind,"reps");
});
test("history ordered by dates and IDs; invalid-only sessions are ignored",()=>{
 const x=ex("Press",100,[8,8,8]);
 const y=ex("Press",105,[7,7,7]);
 const z=ex("Press",120,[8,8,8]);z.sets.forEach(t=>t.done=false);
 const h=[sess(10,"2026-12-12",y),sess(6,"2026-12-11",x),sess(20,"2026-12-13",z)];
 assert.deepEqual(value(P.resolve(x,h)),[105,8]);
});
test("new targets update auto-filled sets but preserve finished and manual/recovered sets",()=>{
 const d={name:"Press",sets:[
  {done:true,weight:100,reps:10,rir:1,deltaCoachApplied:true},
  {done:false,weight:95,reps:7,rir:3,deltaCoachApplied:false,deltaTargetInitialized:true},
  {done:false,weight:95,reps:7,rir:2},
  {done:false,weight:100,reps:9,rir:2,deltaTargetInitialized:true,deltaCoachApplied:true}
 ]};
 const before=structuredClone(d.sets.slice(0,3));
 P.refresh(d,{weight:105,reps:6,rir:2});
 assert.deepEqual(d.sets.slice(0,3),before);
 assert.deepEqual(value(d.sets[3]),[105,6]);
});
test("prescriptions and decisions are immutable; numeric legacy targets are accepted",()=>{
 const x=ex("Press",100,[8,8,8]);
 const history=[sess(1,"2026-12-10",x)],progression={Press:{weight:"105",reps:"6",updated:"2026-12-10"}};
 const before=JSON.stringify({history,progression});
 assert.deepEqual(value(P.resolve(x,history,progression)),[105,6]);
 assert.equal(JSON.stringify({history,progression}),before);
 const r=P.recommend(x);
 const saved=P.record(r,102.5,7,"2026-12-14",1,true);
 assert.deepEqual(value(saved),[102.5,7]);assert.equal(saved.kind,"custom");
 assert.throws(()=>P.record(r,"",7,"",1));assert.throws(()=>P.record(r,100,1.5,"",1));
});
test("bodyweight and assistance stay at same resistance until explicitly adjusted",()=>{
 const a=ex("Push-up",0,[8,8,8]);assert.deepEqual(value(P.resolve(a,[sess(1,"2026-12-12",a)])),[0,9]);
 const b=ex("Assisted pull-up",100,[10,10,10]);assert.equal(P.recommend(b).targetWeight,100);
});

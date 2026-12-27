const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={window:{},console};vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../review.js'),'utf8'),ctx);
const {analyze,workouts,decision}=ctx.window.deltaProgramReviewModel;
function session(i,reps,rir=2,equipmentId='',name='Cable fly',weight=20){
 return {id:i,date:'2026-12-'+String(i+1).padStart(2,'0'),program:'Push',exercises:[{name,equipmentId,sets:[{done:true,weight,reps,rir},{done:true,weight,reps,rir}]}]};
}
test('qualifies inclusive half complete and chronological order',()=>{
 const a=session(3,10),b=session(1,8),partial=session(2,8);partial.exercises[0].sets[1].done=false;
 assert.equal(workouts([a,partial,b]).map(s=>s.id).join(','),'1,2,3');
});
test('four similar-effort dates establish improving high rep trend',()=>{
 const m=analyze([session(0,16),session(1,16),session(2,19),session(3,20)]);
 assert.equal(m.groups.up.length,1);assert.equal(m.highlights[0].gain,8);assert.equal(m.lifts[0].method,'Matched-load total reps');
});
test('four dates establish stable and declining, but single dip does not',()=>{
 assert.equal(analyze([0,1,2,3].map(i=>session(i,10))).groups.steady.length,1);
 assert.equal(analyze([12,12,9,9].map((r,i)=>session(i,r))).groups.down.length,1);
 assert.equal(analyze([12,12,12,7].map((r,i)=>session(i,r))).groups.baseline.length,1);
});
test('two dates show early gain without established trend',()=>{
 const m=analyze([session(0,10),session(1,12)]);
 assert.equal(m.groups.baseline.length,1);assert.equal(m.highlights[0].gain,4);
});
test('effort changes, missing effort, partial sets and mixed equipment cannot produce misleading matched classification',()=>{
 const m=analyze([session(0,10,3),session(1,10,3),session(2,14,0),session(3,14,0)]);
 assert.equal(m.groups.baseline.length,1);assert.equal(m.highlights[0].matchEffort,false);
 const n=analyze([session(0,10,''),session(1,10,''),session(2,12,''),session(3,12,'')]);assert.equal(n.groups.baseline.length,1);
 const p=session(2,12);p.exercises[0].sets[1].done=false;assert.equal(analyze([session(0,10),p]).highlights.length,0);
 const e=analyze([session(0,10,2,'A'),session(1,12,2,'B')]);assert.equal(e.lifts.length,2);
});
test('same-date observations count once; analysis never mutates supplied workouts',()=>{
 const s=[session(0,10),session(1,10),session(2,14),session(2,14)];const before=JSON.stringify(s);const m=analyze(s);assert.equal(m.lifts[0].rows.length,3);assert.equal(m.groups.baseline.length,1);assert.equal(JSON.stringify(s),before);
});
test('recovery and repeated stagnation influence strategy without prescribing a new program automatically',()=>{
 const good=analyze([10,10,12,12].map((r,i)=>session(i,r)));
 assert.equal(decision(good,'Fresh').kind,'continue');assert.equal(decision(good,'Fatigued').kind,'recovery');assert.equal(decision(good,'').kind,'pending');
 const steady=analyze(Array.from({length:4},(_,i)=>{let s=session(i,10);s.exercises=['A','B','C'].map(name=>({...s.exercises[0],name}));return s;}));
 assert.equal(decision(steady,'Okay',steady).kind,'new');
});
test('duplicate records are excluded from the 16-workout cadence',()=>{
 const s=session(0,10);assert.equal(workouts([s,{...s,id:99}]).length,1);
});
test('confirmation is additive, idempotent, rejects concurrent record changes, and is included in backup',()=>{
 const initial={sessions:Array.from({length:16},(_,i)=>session(i,10)),measurements:[{date:'2026-12-01',weight:164}],exerciseSetupNotes:{},other:{retained:true}};
 const local=new Map([['strength-lab-data-v1',JSON.stringify(initial)]]);
 const env={window:{},console,KEY:'strength-lab-data-v1',state:JSON.parse(JSON.stringify(initial)),localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)},page:'train',backupView:null};
 vm.createContext(env);
 const source=fs.readFileSync(require('node:path').join(__dirname,'../review.js'),'utf8').replace('window.deltaProgramReviewModel={','window.deltaProgramReviewModel={store:prStore,');
 vm.runInContext(source,env);
 const model=env.window.deltaProgramReviewModel,report=model.analyze(initial.sessions),strategy=model.decision(report,'Okay');
 model.store(initial.sessions,'Okay',strategy,['Push','Pull'],report);
 model.store(initial.sessions,'Fresh',strategy,['Push','Pull'],report);
 const saved=JSON.parse(local.get('strength-lab-data-v1'));assert.equal(saved.programReviews.length,1);assert.equal(saved.programReviews[0].recovery,'Fresh');
 assert.deepEqual(saved.sessions,initial.sessions);assert.deepEqual(saved.measurements,initial.measurements);assert.deepEqual(saved.other,initial.other);
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../backup-safety.js'),'utf8'),env);
 const backup=env.window.deltaTrainingBackup();assert.equal(backup.data.programReviews[0].recovery,'Fresh');assert.equal(backup.data.sessions.length,16);
 const changed={...saved,sessions:saved.sessions.slice(1)};local.set('strength-lab-data-v1',JSON.stringify(changed));
 assert.throws(()=>model.store(initial.sessions,'Okay',strategy,['Push'],report),/Workout records changed/);
 assert.equal(JSON.parse(local.get('strength-lab-data-v1')).sessions.length,15);
});

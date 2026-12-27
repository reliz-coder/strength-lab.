// Regression: older completed sets can have blank reps, but are not coaching evidence.
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),P=require("../progression.js");
const source=fs.readFileSync(new URL("../backup-safety.js","file://"+__filename),"utf8");
function harness(b){
 const storage=new Map([["strength-lab-data-v1",JSON.stringify(b.data)],["strength-lab-active-draft-v1",JSON.stringify(b.activeDraft)],["strength-lab-recovery-snapshot-v1",JSON.stringify(b.recoverySnapshot)]]);
 const ctx={window:{},PROGRAMS:Array(5),localStorage:{getItem:k=>storage.get(k)??null},escapeHTML:String};
 vm.createContext(ctx);
 vm.runInContext(source.slice(0,source.indexOf("function tally("))+"window.testValidate=validate;window.testBuild=build;})();",ctx);
 return ctx.window;
}
test("older incomplete reps and new target metadata survive backup/recovery without conversion",()=>{
 const exercise={name:"Cable face pull",range:"12–15",sets:[{weight:25,reps:15,rir:2,done:true},{weight:25,reps:"",rir:2,done:true}]};
 const data={sessions:[{id:1,date:"2026-12-26",program:"Day 2 · Pull",exercises:[exercise]}],measurements:[],progression:{}};
 const rec=P.recommend(exercise);
 assert.equal(rec.kind,"hold");
 data.progression[exercise.name]=P.record(rec,rec.targetWeight,rec.targetReps,"2026-12-27",1);
 const b={format:"delta-lab-backup",version:2,data,activeDraft:null,recoverySnapshot:null};
 const h=harness(b),exported=h.testBuild();
 assert.ok(!exported.compatibilityWarnings);
 assert.equal(JSON.stringify(exported.data),JSON.stringify(data));
 assert.equal(JSON.stringify(h.testValidate(exported).data),JSON.stringify(data));
 const malformed=structuredClone(b);malformed.data.sessions[0].exercises[0].sets[1].reps=-1;
 assert.throws(()=>h.testValidate(malformed),/needs review/);
});

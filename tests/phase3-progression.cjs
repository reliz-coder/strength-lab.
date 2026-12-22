/* Pass a directory with the 19.0 app.js, delta-strength-v12.js and review.js
   to repeat the cross-release comparison. No customer data needed. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const history=Array.from({length:16},(_,i)=>({
 id:i+1,date:new Date(Date.UTC(2026,9,i*4+1)).toISOString().slice(0,10),program:'Push',
 exercises:[['Flat dumbbell bench press',55+2.5*Math.floor(i/4),'6–10',8],['Cable fly',20,'12–15',12+Math.floor(i/4)]].map(([name,weight,range,reps])=>({
  name,range,sets:Array.from({length:3},()=>({weight,reps,done:true,rir:2}))
 }))
}));
history.push(structuredClone(history.at(-1)));
function run(dir,notes){
 const read=p=>fs.readFileSync(path.join(dir,p),'utf8');
 const state={sessions:structuredClone(history),measurements:[]};
 if(notes)state.exerciseSetupNotes={'Cable fly':{activeId:'station',profiles:[{id:'station',settings:{notch:'6'},label:'Studio',notes:'D handles'}]}};
 const before=JSON.stringify(state);
 const ctx=vm.createContext({window:{},state,page:'train',progressView:null,escapeHTML:String,document:{createElement:()=>({append(){},insertAdjacentHTML(pos,s){this.innerHTML+=s}})}});
 const app=read('app.js');
 vm.runInContext(app.slice(app.indexOf('function repBounds('),app.indexOf('let reviewSession=')),ctx);
 for(const file of ['delta-strength-v12.js','review.js'])vm.runInContext(read(file),ctx);
 const api=ctx.window,unique=api.deltaUniqueSessions(state.sessions);
 const all=api.deltaStrengthAnalyze(state.sessions,0),recent=api.deltaStrengthAnalyze(state.sessions,Date.parse('2026-11-01'));
 assert.equal(unique.length,16);assert.equal(all.lifts.length,2);
 const overview=api.deltaProgramReview().innerHTML;
 assert(overview.includes('16 of 16')||overview.includes('value="16"'));
 const result={
  overview,all:all.lifts.map(l=>[l.name,l.change,l.status,l.p.length]),
  recent:recent.lifts.map(l=>[l.name,l.change,l.status,l.p.length]),
  coach:unique.at(-1).exercises.map(ex=>api.deltaCoachTarget(ex,unique)),
  review:unique.at(-1).exercises.map(ex=>ctx.progressionFor(ex,unique.slice(0,-1)))
 };
 assert(result.all.every(l=>l[3]===16));assert(result.recent.every(l=>l[3]===8));
 assert.equal(JSON.stringify(state),before);
 return JSON.parse(JSON.stringify(result));
}
const current=run('.',true);
assert.deepEqual(current,run('.',false));
if(process.argv[2])assert.deepEqual(current,run(process.argv[2],false));
console.log('PASS: 16 dated workouts and one duplicate, all-time and recent strength trends, coach targets, progression and review unchanged with equipment notes'+(process.argv[2]?' and matching 19.0.':'.'));

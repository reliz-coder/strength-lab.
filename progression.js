/* Delta Lab 21.2 — one progression engine, shared by review, training and strength insights.
   No storage writes: callers explicitly approve targets and persist the existing state. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.DeltaProgression=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const finite=v=>(typeof v==="number"||typeof v==="string"&&v.trim()!=="")&&Number.isFinite(Number(v));
 const number=v=>finite(v)?Number(v):null;
 const weightOK=v=>finite(v)&&Number(v)>=0&&Number(v)<=10000;
 const repsOK=v=>finite(v)&&Number.isInteger(Number(v))&&Number(v)>0&&Number(v)<=1000;
 const rir=v=>finite(v)&&Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<=10?Number(v):null;
 const bounds=range=>{
  const m=String(range??"").match(/(\d+)\s*[–—-]\s*(\d+)/);
  if(!m)return null;
  const low=+m[1],high=+m[2];
  return low>0&&low<=high&&high<=1000?{low,high}:null;
 };
 const equipment=e=>e?.equipmentId==null?"":String(e.equipmentId);
 const key=e=>equipment(e)?JSON.stringify([e.name,equipment(e)]):e.name;
 const sameExercise=(a,b)=>a?.name===b?.name&&equipment(a)===equipment(b);
 const validSet=t=>!!t?.done&&weightOK(t.weight)&&repsOK(t.reps);
 const order=(a,b)=>String(b.date??"").localeCompare(String(a.date??""))||(Number(b.id)-Number(a.id)||0);
 function comparable(ex,history){
  return [...(Array.isArray(history)?history:[])].sort(order).flatMap(session=>(session.exercises||[])
   .filter(e=>sameExercise(e,ex)&&Array.isArray(e.sets)&&e.sets.some(validSet))
   .map(exercise=>({session,exercise})));
 }
 function step(name){
  return /curl|lateral raise|fly|reverse pec|extension|pressdown|triceps|calf/i.test(name)?2.5:5;
 }
 function saved(ex,progression){
  const entry=progression&&Object.hasOwn(progression,key(ex))?progression[key(ex)]:null;
  return entry&&weightOK(entry.weight)&&repsOK(entry.reps)?entry:null;
 }
 const titles={increase:"Increase load",reps:"Build repetitions",hold:"Maintain your target",reduce:"Ease the load",bodyweight:"Build repetitions"};
 function recommend(performed,history=[],prescription=performed){
  const completed=(performed?.sets||[]).filter(validSet);
  if(!completed.length)return null;
  const range=prescription.range||performed.range;
  const {low,high}=bounds(range)||{low:8,high:12};
  // Mixed-load sets are not evidence for a heavier prescription. Use the most frequent
  // logged working load (lower load on ties) rather than extrapolating from a single top set.
  const loads=new Map();
  for(const t of completed){const w=+t.weight;loads.set(w,(loads.get(w)||0)+1);}
  const weight=[...loads].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0][0];
  const same=completed.filter(t=>+t.weight===weight);
  const min=Math.min(...same.map(t=>+t.reps)),avg=same.reduce((n,t)=>n+Number(t.reps),0)/same.length;
  const effort=same.map(t=>rir(t.rir)),known=effort.every(v=>v!==null);
  const expected=prescription.sets?.length||performed.sets.length;
  const complete=completed.length===performed.sets.length&&completed.length===expected&&same.length===completed.length;
  const prior=comparable(performed,history).find(x=>{
   const s=x.exercise.sets;
   return s.length===expected&&s.every(t=>validSet(t)&&+t.weight===weight);
  })?.exercise;
  const priorAvg=prior?prior.sets.reduce((n,t)=>n+Number(t.reps),0)/prior.sets.length:null;
  const clamp=n=>Math.max(low,Math.min(high,n));
  const assisted=/assisted/i.test(performed.name);
  let targetWeight=weight,targetReps=clamp(min),kind="hold",reason="";
  if(!complete){
   reason="Not all prescribed sets were completed at one comparable load. Hold the load and establish a full, consistent session before progressing.";
  }else if(min<low-1||avg<low){
   targetReps=low;
   if(weight>0&&!assisted&&weight>step(performed.name)){
    targetWeight=Number((weight-step(performed.name)).toFixed(3));kind="reduce";
    reason="Working reps fell below the prescribed range. Ease the load by one estimated increment to rebuild controlled reps; choose an available setting.";
   }else reason="Working reps fell below range. Recover, and adjust resistance or assistance if needed to restore quality reps.";
  }else if(!known){
   reason="RIR was missing or invalid on a working set. Log your actual reps left before increasing reps or load.";
  }else if(effort.some(v=>v===0)){
   reason="At least one working set reached your estimated limit. Hold the load and prioritize form and recovery.";
  }else if(priorAvg!==null&&avg<priorAvg-2){
   reason="Average reps fell by more than two at the same load versus your last comparable session. Hold while you recover.";
  }else if(min>=high){
   const increment=step(performed.name);
   if(weight>0&&!assisted&&completed.length>=2&&increment/weight<=0.05&&weight+increment<=10000){
    kind="increase";targetWeight=Number((weight+increment).toFixed(3));targetReps=low;
    reason="Every prescribed set reached the top of the range with reps left. Try the small increase only if your equipment supports it and form stays controlled.";
   }else if(weight===0||assisted){
    reason="All sets reached the upper range. Maintain controlled reps; change resistance or assistance only when an appropriate option is available.";
   }else{
    reason=completed.length<2?"Repeat a comparable working set before increasing load.":"The estimated next "+increment+" lb increment exceeds the 5% progression limit. Keep the load and upper rep target; improve control or use a smaller available increment, which you can approve manually.";
   }
  }else if(min<low){
   targetReps=low;
   reason="One working set was below range. Aim to restore the lower rep target without forcing it.";
  }else{
   kind=weight===0?"bodyweight":"reps";targetReps=clamp(min+1);
   reason="Aim for one more controlled rep on your lowest-rep working set before adding weight.";
  }
  return {name:performed.name,equipmentId:performed.equipmentId,range,kind,title:titles[kind],weight,avgReps:Math.round(avg*10)/10,minReps:min,completed:completed.length,expected,targetWeight,targetReps,rir:2,reason};
 }
 function resolve(ex,history=[],progression={},fallbackWeight){
  const entry=saved(ex,progression);
  const matches=comparable(ex,history),last=matches[0];
  if(entry){
   return {weight:+entry.weight,reps:+entry.reps,rir:2,source:"approved",title:entry.title||"Approved next-session target",
    reason:entry.reason||"This is your saved next-session target. It will not be recalculated or replaced until you approve a different target.",
    updated:entry.updated??null,kind:entry.kind||"hold",last:last?.exercise??null};
  }
  const rec=last&&recommend(last.exercise,matches.slice(1).filter(x=>x.session!==last.session).map(x=>x.session),ex);
  if(rec)return {weight:rec.targetWeight,reps:rec.targetReps,rir:rec.rir,source:"recommended",title:rec.title,reason:rec.reason,kind:rec.kind,last:last.exercise};
  const b=bounds(ex.range)||{low:8,high:12};
  return {weight:weightOK(fallbackWeight)?+fallbackWeight:0,reps:b.low,rir:2,source:"baseline",title:"Build your baseline",reason:"Start with a comfortable available load and record your actual repetitions and RIR. No comparable completed session is available yet.",kind:"hold",last:null};
 }
 function sameTarget(set,target){return weightOK(set.weight)&&repsOK(set.reps)&&+set.weight===target.weight&&+set.reps===target.reps;}
 function fill(set,target){
  set.weight=target.weight;set.reps=target.reps;set.rir=target.rir;set.deltaTargetInitialized=true;set.deltaCoachApplied=true;
 }
 function seed(ex,target){for(const t of ex.sets||[])if(!t.done)fill(t,target);}
 // Legacy recovery snapshots did not mark untouched prefilled sets. Only refresh
 // recognizable generated defaults; keep completed, explicitly edited and ambiguous sets.
 function refresh(ex,target){
  let changed=false;
  for(const set of ex.sets||[]){
   if(set.done||set.deltaCoachApplied===false)continue;
   if(set.deltaCoachApplied===true){
    if(!sameTarget(set,target)){fill(set,target);changed=true;}
    continue;
   }
   if(set.deltaTargetInitialized)continue;
   // An old unmarked draft might contain manual edits. Keep its values exactly
   // unless blank, or already identical to the resolved target.
   if((set.reps==null||set.reps==="")&&(set.weight==null||set.weight==="")||sameTarget(set,target)&&rir(set.rir)===2){
    fill(set,target);changed=true;
   }
  }
  return changed;
 }
 function record(rec,weight,reps,updated,sessionId,manual=false){
  if(!weightOK(weight)||!repsOK(reps))throw Error("Enter a valid load and whole-number rep target.");
  return {weight:+weight,reps:+reps,updated,sourceSessionId:sessionId,kind:manual?"custom":rec.kind,
   title:manual?"Your customized target":rec.title,reason:manual?"You approved this customized weight and rep target. It stays in place until you approve a change.":rec.reason};
 }
 function retain(rec,progression,updated,sessionId){
  const existing=saved(rec,progression);if(existing)return existing;
  const reps=Math.max(1,Math.round(rec.minReps||rec.avgReps||1));
  return record({...rec,kind:"hold",title:"Keep current target",reason:"You chose to keep your current load and repetitions rather than apply a progression."},rec.weight,reps,updated,sessionId);
 }
 return {bounds,key,sameExercise,validSet,comparable,weightOK,repsOK,saved,recommend,resolve,sameTarget,fill,seed,refresh,record,retain,step};
});

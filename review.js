(()=>{
"use strict";
const esc=value=>escapeHTML(String(value??""));
function sheet(title){
 const dialog=document.createElement("dialog");
 dialog.className="review-sheet";
 dialog.setAttribute("aria-label",title);
 dialog.innerHTML='<h2>'+esc(title)+'</h2>';
 document.body.append(dialog);
 dialog.addEventListener("close",()=>dialog.remove(),{once:true});
 return dialog;
}
function button(label,handler,primary=false){
 const b=document.createElement("button");
 b.type="button";b.textContent=label;b.onclick=handler;
 if(primary)b.className="primary";
 return b;
}
window.deltaQuickForm=(name,set)=>{
 const dialog=sheet("Form guide"),cues=window.deltaFormCues(name);
 dialog.classList.add("d20-sheet","d21-guide");
 dialog.insertAdjacentHTML("beforeend",'<h3>'+esc(name)+'</h3>'+visual(name)+(window.delta20Guidance?.(name)||'<p><strong>Setup</strong><br>'+esc(cues.setup)+'</p><p><strong>Movement</strong><br>'+esc(cues.path)+'</p>'));
 window.delta20MountNotesShortcut?.(dialog,name);
 const timer=document.createElement("p");
 function sync(){const source=document.querySelector("#sl62-time");timer.textContent=source?.closest(".sl62-active")?"Rest · "+source.textContent:""}
 sync();const id=setInterval(sync,500);
 dialog.addEventListener("close",()=>clearInterval(id),{once:true});
 const back=button("Back to set "+set,()=>dialog.close(),true);
 const header=document.createElement("header");header.className="d21-guide-head";header.append(dialog.querySelector("h2"),timer,back);
 dialog.prepend(header);dialog.showModal();
};
// Program Review 21.1. Read-only analysis; only explicit confirmation stores a review.
const PR_BLOCK=16,PR_LABELS={up:"Improving",steady:"Steady",down:"Declining",baseline:"More data needed"};
const prNum=x=>(typeof x==="number"||typeof x==="string"&&x.trim()!=="")&&Number.isFinite(Number(x));
const prValid=t=>t?.done&&prNum(t.weight)&&Number(t.weight)>=0&&prNum(t.reps)&&Number.isInteger(Number(t.reps))&&Number(t.reps)>0;
const prRir=t=>prNum(t.rir)&&Number(t.rir)>=0&&Number(t.rir)<=10?Number(t.rir):null;
const prAverage=a=>a.reduce((s,x)=>s+x,0)/a.length;
const prKey=e=>String(e.name)+(e.equipmentId?" · "+e.equipmentId:"");
const prDate=d=>{const dt=new Date(d+"T12:00:00");return Number.isFinite(+dt)?dt.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):"Date unavailable"};
const prRange=b=>b.length?prDate(b[0].date)+" – "+prDate(b.at(-1).date):"No qualifying workouts yet";
const prPct=n=>n==null?"—":(n>0?"+":"")+n.toFixed(1)+"%";
function prWorkouts(saved){
 const seen=new Set();
 const unique=window.deltaUniqueSessions?window.deltaUniqueSessions(saved):saved.filter(s=>{const key=JSON.stringify([s?.date,(s?.exercises||[]).map(e=>[e.name,e.equipmentId||"",...(e.sets||[]).filter(t=>t.done).map(t=>[Number(t.weight),Number(t.reps),t.rir??null])])]);if(seen.has(key))return false;seen.add(key);return true});
 return unique.filter(s=>{
  if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s.date)||!Number.isFinite(Date.parse(s.date+"T12:00:00")))return false;
  const sets=(s.exercises||[]).flatMap(e=>e.sets||[]);
  return sets.length>0&&sets.filter(t=>t?.done&&Number(t.reps)>0).length>=Math.ceil(sets.length/2);
 }).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));
}
function prAnalyze(block){
 const byName=new Map();
 for(const s of block)for(const e of s.exercises||[]){
  const done=(e.sets||[]).filter(t=>t?.done&&Number(t.reps)>0);
  if(!done.length)continue;
  const k=prKey(e);if(!byName.has(k))byName.set(k,{name:k,baseName:e.name,dates:new Map()});
  const good=done.filter(prValid).map(t=>({w:Number(t.weight),r:Number(t.reps),rir:prRir(t)}));
  const full=good.length>0&&good.length===e.sets.length;
  const rir=good.length&&good.every(t=>t.rir!==null)?prAverage(good.map(t=>t.rir)):null;
  const eligible=good.filter(t=>t.w>0&&t.r<=15).map(t=>({...t,score:t.w*(1+t.r/30)}));
  const best=eligible.length?eligible.reduce((a,b)=>a.score>=b.score?a:b):null;
  const row={date:s.date,sets:good,full,rir,total:good.reduce((n,t)=>n+t.r,0),loads:good.map(t=>t.w).join("/"),best};
  // One observation per exercise/equipment/date. Ambiguous duplicate entries remain in the log.
  byName.get(k).dates.set(s.date,row);
 }
 const lifts=[...byName.values()].map(x=>{
  const rows=[...x.dates.values()].sort((a,b)=>a.date.localeCompare(b.date));
  const last=rows.at(-1),matched=last.full?rows.filter(r=>r.full&&r.loads===last.loads):[];
  const firstMatch=matched[0],lastMatch=matched.at(-1);
  const gain=matched.length>=2?lastMatch.total-firstMatch.total:null;
  const matchEffort=matched.length>=2&&firstMatch.rir!==null&&lastMatch.rir!==null&&Math.abs(firstMatch.rir-lastMatch.rir)<=1;
  const weighted=rows.filter(r=>r.best).map(r=>({date:r.date,value:r.best.score,rir:r.best.rir,row:r}));
  const repeats=matched.map(r=>({date:r.date,value:r.total,rir:r.rir,row:r}));
  // Consistent load/set-count reps capture high-rep work; weighted estimates use only 1–15 rep sets.
  const compare=pts=>{
   if(pts.length<4)return null;
   const early=pts.slice(0,2),late=pts.slice(-2),endpoints=[...early,...late];
   if(endpoints.some(p=>p.rir===null)||Math.max(...endpoints.map(p=>p.rir))-Math.min(...endpoints.map(p=>p.rir))>1)return null;
   const base=prAverage(early.map(p=>p.value)),recent=prAverage(late.map(p=>p.value));
   if(base<=0)return null;
   const change=(recent/base-1)*100;
   // No established directional verdict from one unusually good or bad day.
   const trend=change>2&&late.every(p=>p.value>base*1.02)?"up":change< -2&&late.every(p=>p.value<base*.98)?"down":Math.abs(change)<=2&&late.every(p=>Math.abs(p.value/base-1)<=.02)?"steady":"baseline";
   return {change,trend,base,recent};
  };
  const m=compare(repeats),w=/lunge/i.test(x.baseName)?null:compare(weighted);
  const established=m&&m.trend!=="baseline"?{...m,method:"Matched-load total reps",points:repeats}:w&&w.trend!=="baseline"?{...w,method:"Estimated strength (lb)",points:weighted}:null;
  const points=established?.points||(repeats.length>=2?repeats:weighted);
  const method=established?.method||(repeats.length>=2?"Matched-load total reps":"Estimated strength (lb)");
  const status=established?.trend||"baseline";
  let reason;
  if(established)reason="First two vs. latest two training dates; both recent readings support the direction, with comparable reported RIR.";
  else if(rows.length<4)reason="Only "+rows.length+" training date"+(rows.length===1?"":"s")+"; four are needed to establish a trend.";
  else if(repeats.length<4&&(weighted.length<4||/lunge/i.test(x.baseName)))reason="Not enough matching full sets or eligible weighted observations."+(/lunge/i.test(x.baseName)?" Lunges use matched reps only.":"");
  else reason="Recent readings vary or reported effort is missing/different. Keep logging comparable sets.";
  return {name:x.name,baseName:x.baseName,rows,matched,gain,matchEffort,status,reason,method,points,change:established?.change??null};
 }).sort((a,b)=>a.name.localeCompare(b.name));
 const groups=Object.fromEntries(Object.keys(PR_LABELS).map(k=>[k,lifts.filter(l=>l.status===k)]));
 const highlights=lifts.filter(x=>x.gain>0).sort((a,b)=>b.gain-a.gain||a.name.localeCompare(b.name));
 return {lifts,groups,highlights,assessed:lifts.length-groups.baseline.length};
}
function prIdentity(block){return JSON.stringify(block.map(s=>[s.date,String(s.id)]))}
function prSaved(block){const archive=state.programReviews;if(!Array.isArray(archive))return null;return archive.find(x=>x&&x.id===prIdentity(block)&&["Fresh","Okay","Fatigued"].includes(x.recovery)&&typeof x.decision==="string"&&Array.isArray(x.rotation)&&x.rotation.every(n=>typeof n==="string"))||null}
function prDecision(model,recovery,previous){
 const {groups:g,assessed}=model;
 const widespread=assessed>=3&&g.down.length>=Math.ceil(assessed/2);
 const stagnant=assessed>=3&&g.up.length===0&&g.steady.length+g.down.length===assessed;
 const priorStagnant=previous&&previous.assessed>=3&&previous.groups.up.length===0;
 if(!recovery)return {title:"Check your recovery",description:"Select how recovered you feel before choosing your next-block strategy.",kind:"pending"};
 if(recovery==="Fatigued"||widespread)return {title:"Prioritize recovery",description:"Review fatigue, sleep, rest and technique before increasing training demands. Keep your rotation adjustable rather than forcing progression.",kind:"recovery"};
 if(stagnant&&priorStagnant)return {title:"Consider a new training block",description:"Two completed reviews show no established improving lifts. Check recovery and comparable effort first; consider targeted exercise or volume changes rather than replacing everything.",kind:"new"};
 if(g.down.length)return {title:"Refine your program",description:"Keep the current rotation, review the declining lifts and hold loads where performance is not consistent.",kind:"refine"};
 if(g.up.length)return {title:"Continue your program",description:"Your established improvements support keeping the rotation. Progress individual lifts only when the prescribed sets, form and target RIR support it.",kind:"continue"};
 return {title:"Continue building your baseline",description:"Keep the current rotation and log comparable working sets and RIR. There is not enough evidence to prescribe a new program.",kind:"continue"};
}
function prStore(block,recovery,decision,rotation,model){
 if(block.length!==PR_BLOCK||!recovery)throw Error("Complete the recovery check first.");
 if(state.programReviews!==undefined&&!Array.isArray(state.programReviews))throw Error("Review history could not be read. Your workout data was not changed.");
 const raw=localStorage.getItem(KEY),original=JSON.parse(raw||"null");
 if(!original||!Array.isArray(original.sessions)||JSON.stringify(original.sessions)!==JSON.stringify(state.sessions))throw Error("Workout records changed. Reopen the review to save it safely.");
 if(original.programReviews!==undefined&&!Array.isArray(original.programReviews))throw Error("Review history could not be read. Your workout data was not changed.");
 const record={id:prIdentity(block),first:block[0].date,last:block.at(-1).date,confirmedAt:new Date().toISOString(),recovery,decision:decision.title,rotation:rotation.slice(),counts:Object.fromEntries(Object.keys(PR_LABELS).map(k=>[k,model.groups[k].length]))};
 const archive=[...(original.programReviews||[]).filter(r=>r?.id!==record.id),record];
 const next=JSON.stringify({...original,programReviews:archive});
 // Write the original envelope with only this additive field changed.
 if(localStorage.getItem(KEY)!==raw)throw Error("Training data changed. Reopen the review.");
 localStorage.setItem(KEY,next);
 state.programReviews=archive;
 return record;
}
function prRing(n){return '<div class="pr-ring" style="--pr-fill:'+Math.round(n/PR_BLOCK*100)+'%"><span>'+Math.round(n/PR_BLOCK*100)+'<small>%</small></span></div>'}
function prMetric(k,n){return '<div class="pr-metric pr-'+k+'"><span aria-hidden="true">'+({up:"↗",steady:"—",down:"↘"})[k]+'</span><strong>'+n+'</strong><small>'+PR_LABELS[k]+'</small></div>'}
function prCoverage(m){const total=m.lifts.length;return '<section class="pr-card"><div class="pr-line"><h3>Trend coverage</h3><strong>'+m.assessed+' / '+total+'</strong></div><div class="pr-coverage" role="img" aria-label="'+m.assessed+' of '+total+' exercises have established trends">'+Object.keys(PR_LABELS).map(k=>'<i class="pr-'+k+'" style="width:'+(total?100*m.groups[k].length/total:0)+'%"></i>').join("")+'</div><p>'+m.groups.baseline.length+' exercise'+(m.groups.baseline.length===1?"":"s")+' still building a reliable trend. Early rep gains are shown separately.</p></section>'}
function prRowText(r){return r?esc(r.date)+" · "+r.sets.map(t=>esc(t.w)+" lb × "+t.r+" (RIR "+(t.rir??"—")+")").join(" · "):"No comparable sets"}
function prChart(l){
 const p=l.points;if(!p.length)return "<p>No eligible chart points yet.</p>";
 const max=Math.max(1,...p.map(x=>x.value));
 return '<div class="pr-chart" aria-label="'+esc(l.method)+' over training dates">'+p.map(x=>'<div class="pr-chart-row"><span>'+esc(x.date.slice(5))+'</span><div><i style="width:'+Math.max(1,x.value/max*100)+'%"></i></div><b>'+Number(x.value.toFixed(1))+'</b></div>').join("")+'</div>';
}
function prExercise(l,highlight=false){
 const samples=l.matched.length>=2?l.matched:l.rows,first=samples[0],last=samples.at(-1);
 return '<details class="pr-exercise"><summary><span><b>'+esc(l.name)+'</b><small>'+esc(PR_LABELS[l.status])+' · '+l.rows.length+' dated observation'+(l.rows.length===1?"":"s")+'</small></span><strong class="pr-'+l.status+'">'+(highlight?"+"+l.gain+" reps":l.change==null?"—":prPct(l.change))+'</strong></summary><div class="pr-evidence"><p>'+esc(l.reason)+'</p>'+(l.gain!=null?'<p><b>Matched-load reps:</b> '+l.matched[0].total+' → '+l.matched.at(-1).total+' across '+l.matched.length+' dates. '+(l.matchEffort?"First and latest reported RIR are similar.":"Effort may differ or was not logged.")+'</p>':'<p>No repeated full-set load pattern yet.</p>')+'<h4>First logged comparison</h4><p>'+prRowText(first)+'</p><h4>Latest logged comparison</h4><p>'+prRowText(last)+'</p><h4>'+esc(l.method)+'</h4>'+prChart(l)+'<p>Estimated strength uses best completed sets of 1–15 reps, not measured maximums. Repetition totals use identical loads and full sets; use consistent form and rep conventions.</p></div></details>';
}
function prCoachCard(label,kind,l,copy){return '<article class="pr-card pr-coach"><small class="pr-'+kind+'">'+esc(label)+'</small><h3>'+esc(l?.name||"Keep logging consistent sets")+'</h3><p>'+esc(copy)+'</p>'+(l?'<p class="pr-note">'+esc(l.reason)+'</p>':"")+'</article>'}
function prOpen(block,blocks,{preview=false,index=0,workouts=[],initialScreen="overview"}={}){
 const model=prAnalyze(block),saved=prSaved(block),historical=!preview&&index<blocks.length-1;
 const previous=index>0?prAnalyze(blocks[index-1]):null;
 let recovery=saved?.recovery||"",screen=initialScreen,showAll=false,filter="all",confirmation=saved||null;
 const rotation=Array.isArray(saved?.rotation)&&saved.rotation.length?saved.rotation:PROGRAMS.map((_,i)=>PROGRAMS[(day+i)%PROGRAMS.length].short);
 const d=document.createElement("dialog");d.className="pr-sheet";d.setAttribute("aria-label","Program review");
 d.innerHTML='<div class="pr-frame"><header class="pr-head"><div><span class="pr-brand">DELTA <em>LAB</em></span><h2>Program review</h2></div><button type="button" data-pr-close class="pr-close" aria-label="Close program review">×</button></header><div class="pr-tabs" role="group" aria-label="Review sections"></div><div class="pr-content"></div><footer class="pr-footer"><p class="pr-message" role="status" aria-live="polite"></p><button type="button" class="pr-primary" data-pr-next></button></footer></div>';
 document.body.append(d);
 const content=d.querySelector(".pr-content"),tabs=d.querySelector(".pr-tabs"),next=d.querySelector("[data-pr-next]"),message=d.querySelector(".pr-message");
 const steps=[["overview","Summary"],["highlights","Highlights"],["coach","Coach"],["next","Next block"],["history","History"]];
 const close=()=>d.close();
 d.querySelector("[data-pr-close]").onclick=close;
 d.addEventListener("close",()=>d.remove(),{once:true});
 function renderScreen(reset=true){
  const active=steps.findIndex(x=>x[0]===screen),g=model.groups,decision=prDecision(model,recovery,previous);
  tabs.innerHTML=steps.map(([id,label])=>'<button type="button" data-pr-tab="'+id+'" aria-pressed="'+(screen===id)+'">'+label+'</button>').join("");
  tabs.querySelectorAll("button").forEach(b=>b.onclick=()=>{screen=b.dataset.prTab;renderScreen()});
  message.textContent="";
  if(screen==="overview"){
   content.innerHTML='<p class="pr-date">'+esc(prRange(block))+'</p><section class="pr-hero"><div><small>'+(preview?"Training block in progress":"Training block complete")+'</small><div class="pr-big">'+block.length+'<span> / '+PR_BLOCK+'</span></div><p>Qualifying workouts</p></div>'+prRing(block.length)+'</section><h3 class="pr-heading">Your performance</h3><div class="pr-metrics">'+["up","steady","down"].map(k=>prMetric(k,g[k].length)).join("")+'</div>'+prCoverage(model)+'<section class="pr-verdict"><small>Delta Coach</small><h3>'+esc(recovery?decision.title:g.up.length?"Progressing, with recovery to assess.":model.assessed?"Review the evidence and recovery.":"Build a reliable baseline.")+'</h3><p>'+esc(recovery?decision.description:"Review your highlights and recovery before deciding how to approach the next block.")+'</p></section>'+(confirmation?'<p class="pr-confirmed">✓ Reviewed · '+esc(confirmation.recovery)+' · '+esc(confirmation.decision)+'</p>':'');
  }else if(screen==="highlights"){
   content.innerHTML='<h3 class="pr-heading">Performance highlights</h3><p>Repetition gains at matching loads and full working sets. These are performance signals, not necessarily established strength trends.</p>'+(model.highlights.length?'<div class="pr-card pr-list">'+(showAll?model.highlights:model.highlights.slice(0,5)).map(l=>prExercise(l,true)).join("")+'</div>':'<section class="pr-card"><p>No positive like-for-like repetition gains yet.</p></section>')+(model.highlights.length>5?'<button type="button" class="pr-secondary" data-pr-all>'+ (showAll?"Show fewer":"View all "+model.highlights.length+" repetition gains")+'</button>':'')+'<h3 class="pr-heading">Exercise evidence</h3><p>Tap any exercise to compare sets, RIR and dated observations.</p><div class="pr-filters" aria-label="Filter exercise evidence">'+[["all","All"],...Object.entries(PR_LABELS)].map(([key,label])=>'<button type="button" data-pr-filter="'+key+'" aria-pressed="'+(filter===key)+'">'+label+' '+(key==="all"?model.lifts.length:g[key].length)+'</button>').join("")+'</div><div class="pr-card pr-list">'+(filter==="all"?model.lifts:g[filter]).map(l=>prExercise(l)).join("")+(!(filter==="all"?model.lifts:g[filter]).length?'<p>No exercises in this group.</p>':'')+'</div><details class="pr-method"><summary>How trends are calculated</summary><p>We require four distinct dates with similar reported RIR (within one rep), compare the first two and latest two observations, and require both recent values to support the direction. A ±2% band is steady. Full sets at identical recorded loads use total reps, including high-rep work; otherwise eligible 1–15 rep weighted sets use an estimated-strength formula. Equipment IDs are kept separate. Lunges use matched reps only. This conservative review may differ from the general Strength dashboard.</p><p>Qualifying workouts are unique saved strength sessions with at least half their planned sets logged. A workout can qualify without every exercise qualifying for a trend.</p></details>';
   const all=content.querySelector("[data-pr-all]");if(all)all.onclick=()=>{showAll=!showAll;renderScreen(false)};
   content.querySelectorAll("[data-pr-filter]").forEach(b=>b.onclick=()=>{filter=b.dataset.prFilter;renderScreen(false)});
  }else if(screen==="coach"){
   const strongest=g.up.slice().sort((a,b)=>b.change-a.change)[0],focus=g.steady[0],monitor=g.down.slice().sort((a,b)=>a.change-b.change)[0];
   content.innerHTML='<h3 class="pr-heading">Delta Coach</h3><p>Evidence-led priorities for your next training block.</p>'+prCoachCard("Continue","up",strongest,strongest?"Keep your current progression approach. Add reps within the target range before considering more load.":"Repeat comparable working sets to establish consistent improvements.")+prCoachCard("Refine","steady",focus,focus?"Build controlled reps and keep technique and rest consistent before adding resistance.":"Keep technique and rest intervals consistent.")+prCoachCard("Monitor","down",monitor,monitor?"Review rest, form and recent comparable sessions. Avoid forcing a load increase.":"Monitor how recovered you feel and flag any persistent fatigue.")+'<section class="pr-verdict"><small>Program strategy</small><h3>'+esc(decision.title)+'</h3><p>'+esc(decision.description)+'</p></section>';
  }else if(screen==="next"){
   content.innerHTML='<h3 class="pr-heading">Prepare for your next block</h3><section class="pr-card"><h3>How recovered do you feel?</h3><p>Choose the option that best reflects your current readiness.</p><div class="pr-recovery" role="group" aria-label="Recovery">'+[["Fresh","Energized and ready to train"],["Okay","Normal training fatigue"],["Fatigued","Not feeling fully recovered"]].map(([label,copy])=>'<button type="button" data-pr-recovery="'+label+'" aria-pressed="'+(recovery===label)+'" '+(historical?"disabled":"")+'><span><b>'+label+'</b><small>'+copy+'</small></span><i aria-hidden="true"></i></button>').join("")+'</div></section><section class="pr-verdict"><small>Coach recommendation</small><h3>'+esc(decision.title)+'</h3><p>'+esc(decision.description)+'</p></section><h3 class="pr-heading">'+(historical?(saved?"Recorded rotation":"Current rotation · reference only"):"Your next rotation")+'</h3><section class="pr-card pr-rotation">'+rotation.map((name,i)=>'<div><span>'+String(i+1).padStart(2,"0")+'</span><b>'+esc(name)+'</b></div>').join("")+'</section><div class="pr-line"><p>Next assessment</p><strong>'+PR_BLOCK+' qualifying workouts</strong></div><p>Confirming saves this review and your recovery choice. It never changes exercise loads, the training sequence or workout history.</p>'+(confirmation?'<p class="pr-confirmed">✓ Review confirmed · '+esc(confirmation.recovery)+'</p>':'');
   content.querySelectorAll("[data-pr-recovery]").forEach(b=>b.onclick=()=>{recovery=b.dataset.prRecovery;renderScreen(false);content.querySelector('[data-pr-recovery="'+recovery+'"]')?.focus({preventScroll:true})});
  }else{
   content.innerHTML='<h3 class="pr-heading">Review history</h3><p>Revisit completed blocks. Historical reports are calculated from your saved sessions; confirmed decisions and recovery selections are retained.</p>'+(!blocks.length?'<div class="pr-card"><p>Your first completed review will appear here after 16 qualifying workouts.</p></div>':blocks.map((b,i)=>{const a=prAnalyze(b),r=prSaved(b);return '<button type="button" class="pr-history" data-pr-history="'+i+'"><span><b>Block '+(i+1)+'</b><small>'+esc(prRange(b))+'</small><small>'+a.groups.up.length+' improving · '+a.groups.steady.length+' steady · '+a.groups.down.length+' declining</small><small>'+esc(r?r.recovery+" · "+r.decision:"Not previously confirmed")+'</small></span><span aria-hidden="true">›</span></button>'}).reverse().join(""));
   content.querySelectorAll("[data-pr-history]").forEach(b=>b.onclick=()=>{const i=Number(b.dataset.prHistory);close();prOpen(blocks[i],blocks,{index:i,workouts})});
  }
  next.disabled=screen==="next"&&(preview||historical||!recovery);
  next.textContent=screen==="overview"?"Explore performance":screen==="highlights"?"Review coaching":screen==="coach"?"Assess recovery":screen==="next"?(historical?"Historical review":preview?"Complete this training block":confirmation?"Update saved review":"Confirm next training block"):"Back to summary";
  next.onclick=()=>{
   if(screen==="next"){
    try{confirmation=prStore(block,recovery,decision,rotation,model);renderScreen(false);message.textContent="Review saved. Workout history and rotation are unchanged.";next.textContent="Review saved";next.disabled=true;}
    catch(e){message.textContent="Could not save the review. "+e.message;}
   }else{screen=steps[active===4?0:active+1][0];renderScreen()}
  };
  if(reset)content.scrollTop=0;
 }
 renderScreen();d.showModal();
}
window.deltaProgramReview=()=>{
 const saved=Array.isArray(state.sessions)?state.sessions:[],workouts=prWorkouts(saved),blocks=[];
 for(let i=0;i+PR_BLOCK<=workouts.length;i+=PR_BLOCK)blocks.push(workouts.slice(i,i+PR_BLOCK));
 const remainder=workouts.slice(blocks.length*PR_BLOCK),latest=blocks.at(-1),n=remainder.length||latest?.length||0;
 const panel=document.createElement("section");panel.className="review-card pr-entry";
 panel.innerHTML='<div class="pr-line"><div><small class="pr-brand">PROGRAM REVIEW</small><h2>'+(latest&&!remainder.length?"Training block complete":"Your next review")+'</h2></div>'+prRing(n)+'</div><p><strong>'+n+' / '+PR_BLOCK+'</strong> qualifying workouts'+(remainder.length||!latest?" · "+(PR_BLOCK-n)+" to go":" · Ready for analysis")+'</p><p class="pr-entry-note">See your progress and decide what comes next.</p>';
 const primary=button(latest?"View latest review":"Preview review",()=>prOpen(latest||remainder,blocks,{preview:!latest,index:blocks.length-1,workouts}),true);
 panel.append(primary);
 if(latest&&remainder.length)panel.append(button("Preview current block",()=>prOpen(remainder,blocks,{preview:true,index:blocks.length,workouts})));
 if(latest)panel.append(button("Review history · "+blocks.length+" block"+(blocks.length===1?"":"s"),()=>prOpen(latest,blocks,{index:blocks.length-1,workouts,initialScreen:"history"})));
 return panel;
};
window.deltaProgramReviewModel={workouts:prWorkouts,analyze:prAnalyze,decision:prDecision};
const legacyKey="delta-signature-photos-v1";
function openAlbum(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open("delta-progress-photos",1);
  req.onupgradeneeded=()=>req.result.createObjectStore("photos",{keyPath:"id"});
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
}
async function albumAction(mode,action){
 const db=await openAlbum();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction("photos",mode),request=action(tx.objectStore("photos"));
  tx.oncomplete=()=>resolve(request.result);
  tx.onabort=()=>reject(tx.error);
 })}finally{db.close()}
}
async function thumbnail(file){
 const image=new Image(),url=URL.createObjectURL(file);
 try{
  image.src=url;await image.decode();
  const scale=Math.min(1,1000/Math.max(image.width,image.height)),canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL("image/jpeg",.78);
 }finally{URL.revokeObjectURL(url)}
}
window.deltaSignaturePhotos=async root=>{
 const panel=document.createElement("section");
 panel.className="review-card";root.querySelector(".dl11-body-head").after(panel);
 let photos=[],selected=[],readError=false;
 async function load(){
  let legacy={};try{legacy=JSON.parse(localStorage.getItem(legacyKey)||"{}")||{}}catch{readError=true}
  let saved=[];try{saved=await albumAction("readonly",s=>s.getAll())}catch{readError=true}
  photos=[...Object.entries(legacy).filter(([,p])=>p?.url).map(([key,p])=>({...p,id:"legacy-"+key,legacy:key})),...saved].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  selected=[photos[0]?.id,photos.at(-1)?.id];draw();
 }
 function draw(){
  panel.innerHTML='<h3>Photo journal</h3><p>Photos stay on this device and are separate from workout backups.</p>';
  if(readError)panel.insertAdjacentHTML("beforeend","<p>Some photos could not be loaded.</p>");
  if(photos.length){
   const grid=document.createElement("div");grid.className="review-photos";panel.append(grid);
   const pair=selected.map(id=>photos.find(p=>p.id===id));
   pair.forEach((photo,i)=>{
    const box=document.createElement("div"),img=new Image(),picker=document.createElement("select");
    img.alt=(i?"Second":"First")+" progress photo, "+photo.date;img.src=photo.url;
    picker.setAttribute("aria-label",i?"Second comparison photo":"First comparison photo");
    photos.forEach((p,j)=>picker.add(new Option(p.date+" · "+(j+1),p.id,false,p.id===photo.id)));
    picker.onchange=()=>{selected[i]=picker.value;draw()};
    box.append(img,picker);grid.append(box);
   });
   function reading(date,field){
    const row=[...state.measurements].reverse().find(m=>m.date===date&&m[field]!=null&&m[field]!=="");
    return row?esc(row[field])+(field==="weight"?" lb":" in"):"—";
   }
   panel.insertAdjacentHTML("beforeend",'<table><thead><tr><th>Measurement</th>'+pair.map(p=>'<th>'+esc(p.date)+'</th>').join("")+'</tr></thead><tbody>'+["weight","waist"].map(f=>'<tr><th>'+ (f==="weight"?"Weight":"Waist")+'</th>'+pair.map(p=>'<td>'+reading(p.date,f)+'</td>').join("")+'</tr>').join("")+'</tbody></table>');
  }else panel.insertAdjacentHTML("beforeend","<p>Add a dated photo to begin your comparison.</p>");
  panel.append(button("Add photo",()=>{
   const d=sheet("Add progress photo");
   d.insertAdjacentHTML("beforeend",'<form><label>Photo date<input type="date" required></label><label>Photo<input type="file" accept="image/*" required></label><p role="alert"></p><button class="primary">Save photo</button></form>');
   const form=d.querySelector("form"),date=form.querySelector('[type="date"]');date.value=today();
   form.onsubmit=async e=>{
    e.preventDefault();const save=form.querySelector("button");save.disabled=true;
    try{
     const entry={id:crypto.randomUUID(),date:date.value,url:await thumbnail(form.querySelector('[type="file"]').files[0])};
     await albumAction("readwrite",s=>s.add(entry));d.close();await load();
     selected[1]=entry.id;draw();
    }catch{form.querySelector('[role="alert"]').textContent="Could not save this photo. Try a smaller image or check device storage.";save.disabled=false}
   };
   d.append(button("Cancel",()=>d.close()));d.showModal();
  },true));
  if(photos.length)panel.append(button("Manage photos",()=>{
   const d=sheet("Manage photos");
   for(const p of photos){
    const row=document.createElement("p");row.append(p.date+" ",button("Remove",async()=>{
     if(!confirm("Remove this photo from this device?"))return;
     try{if(p.legacy){const old=JSON.parse(localStorage.getItem(legacyKey)||"{}");delete old[p.legacy];localStorage.setItem(legacyKey,JSON.stringify(old))}
     else await albumAction("readwrite",s=>s.delete(p.id));
     d.close();await load()}catch{alert("Could not remove this photo.")}
    }));d.append(row);
   }d.append(button("Done",()=>d.close()));d.showModal();
  }));
 }
 await load();
};
})();

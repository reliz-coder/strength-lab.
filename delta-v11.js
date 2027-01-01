/* Delta Lab 11 — unified mobile presentation; existing storage schema retained. */
(()=>{
"use strict";
const esc=v=>escapeHTML(String(v??"")), app=()=>document.getElementById("app"), num=v=>Number(v)||0;
const captions=["Chest · Shoulders · Triceps","Back · Biceps","Quads · Glutes · Core","Chest · Back · Arms","Hamstrings · Glutes · Core"];
let active=false, index=0, selectedDay=day, period=90, lift="", bodyOpen=false;
const dk="strength-lab-active-draft-v1",sk="strength-lab-recovery-snapshot-v1";

let cardioEntry=null,cardioOpen=false;
const activities=["Incline walking","Walking","Running","Cycling","Elliptical","Rowing","Swimming","Other"];
function cardioPrefs(){try{return JSON.parse(localStorage.getItem("delta-cardio-preferences")||"null")||{}}catch{return {}}}

const goals=["Build muscle and lose fat","Build muscle","Lose body fat","Improve endurance","General fitness"];
const fields={ "Incline walking":[["incline","Incline (%)",0,40,.1],["speed","Speed (mph)",.1,20,.1]],Walking:[["distance","Distance (mi)",.01,100,.01]],Running:[["distance","Distance (mi)",.01,100,.01]],Cycling:[["resistance","Resistance (machine level)",0,100,1],["cadence","Cadence (rpm)",1,250,1],["distance","Distance (mi)",.01,300,.01]],Elliptical:[["resistance","Resistance (machine level)",0,100,1],["cadence","Cadence (rpm)",1,250,1]],Rowing:[["distance","Distance (m)",1,100000,1],["strokeRate","Stroke rate (spm)",1,80,1]],Swimming:[["distance","Distance (m)",1,50000,1]],Other:[]};
function goal(){return goals.includes(state.cardioGoal)?state.cardioGoal:""}
function metricFields(activity,v){return [...(fields[activity]||[]),["heartRate","Average heart rate (optional bpm)",30,230,1],["effort","Perceived effort (1–10, optional)",1,10,1]].map(([k,l,min,max,step])=>'<label>'+l+'<input data-cardio-metric="'+k+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(v[k]??"")+'"></label>').join("")}

const knownMetric=x=>x!=null&&x!==""&&Number.isFinite(Number(x));
function bodyTrend(key){const byDate=new Map();for(const m of state.measurements||[]){const t=Date.parse(m.date+"T12:00:00");if(knownMetric(m[key])&&Number(m[key])>0&&t<=Date.now()+86400000&&t>=Date.now()-56*86400000)byDate.set(m.date,Number(m[key]))}const a=[...byDate].sort((x,y)=>x[0].localeCompare(y[0]));if(a.length<4||Date.parse(a.at(-1)[0])-Date.parse(a[0][0])<21*86400000||Date.now()-Date.parse(a.at(-1)[0])>14*86400000)return null;const first=(a[0][1]+a[1][1])/2,last=(a.at(-1)[1]+a.at(-2)[1])/2;return {change:last-first,n:a.length}}
function fitnessSummary(strength){const assessed=strength.filter(x=>x.status!=="baseline"&&Number.isFinite(x.change)),v=assessed.map(x=>x.change).sort((a,b)=>a-b),median=v.length>=3?(v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2:null,waist=bodyTrend("waist"),weight=bodyTrend("weight"),g=goal(),down=median!=null&&median< -2,up=median!=null&&median>2,waistDown=waist&&waist.change<=-.5,waistUp=waist&&waist.change>=.5;let title=median!==null?"Establish your body measurement trend":"Build your fitness baseline",reason=median!==null?"Strength data is available. Log at least four dated body readings over three weeks to assess physical changes.":"Log comparable strength sessions and at least four dated body readings over three weeks.",kind="steady";
if(down){title="Review recovery";reason="Recent strength estimates are lower. Review sleep, nutrition and training fatigue before increasing cardio.";kind="down"}
else if((g==="Build muscle and lose fat"||g==="Lose body fat")&&waistDown&&median!=null){title="Maintain your training strategy";reason="Waist is trending down while strength is stable or improving. This is consistent with your goal, but does not directly measure fat or muscle.";kind="up"}
else if((g==="Build muscle and lose fat"||g==="Lose body fat")&&waistUp){title="Review your overall routine";reason="Waist readings have increased. Check measurement consistency, nutrition and activity before adding cardio."}
else if(g==="Build muscle"&&up){title="Strength is improving";reason="Keep recovery and nutrition a priority; strength gains do not directly measure muscle growth.";kind="up"}
else if(waist&&median!=null){title="Maintain and reassess";reason="Review trends over several weeks rather than reacting to a single measurement."}
return {median,waist,weight,title,reason,kind,down,waistDown}}
function recentStrength(){return window.deltaStrengthAnalyze?.(state.sessions,Date.now()-56*86400000)?.lifts||[]}
function fitnessHTML(){const x=fitnessSummary(recentStrength()),latest=[...state.sessions].filter(s=>s.cardioActivity).sort((a,b)=>String(a.date).localeCompare(String(b.date))||Number(a.id)-Number(b.id)).at(-1)?.cardioActivity,fmt=(v,u)=>v==null?"Not enough data":(v>0?"+":"")+v.toFixed(1)+" "+u;return '<section class="dl11-card dl127-fitness"><p class="dl11-kicker">YOUR FITNESS INSIGHT · 8 WEEKS</p><h2 style="color:'+({up:"#64d29b",steady:"#eac46b",down:"#f38c83"}[x.kind])+'">'+esc(x.title)+'</h2><label>Fitness goal<select data-dl127-goal><option value="">Choose your goal</option>'+goals.map(g=>'<option '+(g===goal()?"selected":"")+'>'+esc(g)+'</option>').join("")+'</select></label>'+[["Strength",fmt(x.median,"%")],["Waist",fmt(x.waist?.change,"in")],["Body weight",fmt(x.weight?.change,"lb")],["Latest cardio",latest?latest.activity+" · "+latest.duration+" min":"Not logged"],["Recovery",latest?.recovery||"Not recorded"]].map(([l,v])=>'<div class="dl127-row"><span>'+esc(l)+'</span><b>'+esc(v)+'</b></div>').join("")+'<p>'+esc(x.reason)+'</p><small>Body readings are proxies, not direct body composition measurements.</small></section>'}
window.deltaFitnessHTML=fitnessHTML;
window.deltaFitnessBind=root=>{root.querySelectorAll("[data-dl127-goal]").forEach(el=>el.onchange=()=>{const old=state.cardioGoal;state.cardioGoal=el.value;try{save()}catch{state.cardioGoal=old;alert("Could not save goal.")}render()})};
function adjustCardio(last,direction){const t={...last},a=last.activity,up=direction>0;let key="duration",label="duration",value;
const valid=k=>knownMetric(last[k])&&Number(last[k])>0;
if(a==="Incline walking"&&!up&&valid("incline")){key="incline";label="incline";value=Math.max(0,last.incline-1)}
else if(a==="Incline walking"&&valid("speed")&&(!up||last.speed+.1<=20)){key="speed";label="speed";value=Math.max(.1,Math.round((last.speed+direction*.1)*10)/10)}
else if((a==="Cycling"||a==="Elliptical")&&valid("resistance")&&(!up||last.resistance<100)){key="resistance";label="resistance";value=Math.max(0,Number(last.resistance)+direction)}
else if(["Walking","Running","Rowing","Swimming"].includes(a)&&valid("distance")){key="distance";label="pace";const step=["Rowing","Swimming"].includes(a)?1:.01;value=Math.max(step,Math.round(last.distance*(1+direction*.03)/step)*step);if(value===last.distance||value/last.distance>1.05)key="duration"}
if(key==="duration"){label="duration";value=Math.max(1,Math.min(600,Math.floor(last.duration*(up?1.05:.85))));}
t[key]=value;return {target:t,key,label}}

function cardioCoach(activity,history,strength=[]){
 const h=history.filter(s=>s.cardioActivity?.activity===activity&&Date.parse(s.date+"T12:00:00")>=Date.now()-28*86400000).sort((a,b)=>String(a.date).localeCompare(String(b.date))||Number(a.id)-Number(b.id)).map(s=>s.cardioActivity),last=h.at(-1),g=goal();
 if(!last)return {kind:"steady",title:"Build your baseline",reason:"Log a few comparable cardio sessions and how they feel.",target:null};
 let target={...last};const summary=fitnessSummary(strength),recent=h.slice(-3),known=x=>x!==null&&x!==undefined&&x!==""&&Number.isFinite(Number(x)),down=strength.filter(x=>x.status==="down").length,assessed=strength.filter(x=>x.status!=="baseline").length;
 const fatigue=recent.filter(x=>x.recovery==="Fatigued"||x.recovery==="Poor"||Number(x.effort)>=8).length;
 if(last.recovery==="Poor"||fatigue>=2||(assessed>=3&&down>=2&&last.recovery==="Fatigued")){const adj=adjustCardio(last,-1);return {kind:"down",title:"Prioritize recovery",reason:"Recent effort or recovery suggests easing "+adj.label+". Strength changes alone do not establish the cause.",target:adj.target,last}}
 const comparable=recent.length===3&&(!["Cycling","Elliptical"].includes(activity)||recent.every(x=>x.equipmentId&&x.equipmentId===last.equipmentId))&&recent.every(x=>x.duration===last.duration&&x.intensity===last.intensity&&(fields[activity]||[]).every(([k])=>x[k]===last[k]));
 const easy=comparable&&recent.every(x=>known(x.effort)&&Number(x.effort)<=4&&x.recovery==="Good"&&x.intensity!=="Vigorous");
 const hr=comparable&&recent.every(x=>known(x.heartRate))?{first:recent[0].heartRate,last:last.heartRate}:null;
 if((g==="Improve endurance"||g==="General fitness")&&easy&&!summary.down&&!(assessed>=3&&down>=2)){const adj=adjustCardio(last,1);if(adj.target[adj.key]!==last[adj.key]&&Number(adj.target[adj.key])<=Number(last[adj.key])*1.05)return {kind:"up",title:"Try a small "+adj.label+" increase",reason:"Three comparable sessions felt manageable and recovery was good. Change only this workload target, if comfortable. Use the same equipment.",target:adj.target,last,hr}}
 return {kind:"steady",title:!g?"Choose your fitness goal":h.length<3?"Build your baseline":"Maintain your routine",reason:!g?"Select a goal to personalize your coaching.":h.length<3?"More comparable sessions are needed before increasing workload.":assessed>=3&&down>=2?"Some strength trends are declining. Review recovery before adding cardio.":summary.waistDown?"Waist is trending down. Maintain the routine if recovery is good.":"There is no clear need to increase workload. Review nutrition, recovery and body trends before changing your routine.",target,last,hr};
}
function coachHTML(activity,history,strength){const c=cardioCoach(activity,history,strength),color={up:"#64d29b",steady:"#eac46b",down:"#f38c83"}[c.kind];return '<div class="dl123-insight"><p class="dl11-kicker">YOUR CARDIO INSIGHT</p><h2 style="color:'+color+'">'+esc(c.title)+'</h2><p>'+esc(c.reason)+'</p>'+(c.hr?'<div class="dl123-compare"><div><small>Earlier average HR</small><strong>'+esc(c.hr.first)+' bpm</strong></div><div><small>Latest average HR</small><strong>'+esc(c.hr.last)+' bpm</strong></div></div><p class="dl11-muted">Same logged workload; heart rate varies with conditions.</p>':'')+'</div>'+(c.target?'<div class="dl123-next"><p class="dl11-kicker">YOUR NEXT CARDIO SESSION</p><strong>'+esc(c.target.duration)+' min · '+esc(c.target.activity)+'</strong><p>'+esc(c.last.duration===c.target.duration?"Keep duration unchanged.":c.last.duration+" → "+c.target.duration+" min")+'</p>'+ (fields[activity]||[]).filter(([k])=>c.target[k]!=null).map(([k,l])=>'<p>'+esc(l)+': '+esc(c.last[k]===c.target[k]?c.target[k]:c.last[k]+' → '+c.target[k])+'</p>').join("")+'<p class="dl11-muted">Suggestion only. Adjust to comfort; no automatic changes.</p></div>':'')}
window.deltaCardioCoach=cardioCoach;window.deltaCardioHTML=coachHTML;window.deltaCardioGoals=goals;window.deltaCardioGoal=goal;
window.deltaCardioDraft=()=>cardioEntry;

function cardioPanel(){const v=cardioEntry||{...cardioPrefs(),heartRate:"",effort:"",recovery:"Not recorded"};return '<details id="dl125-cardio" '+(cardioOpen?'open':'')+'><summary>♡ Log cardio <small>Optional · Add cardiovascular activity</small></summary><div class="dl125-fields"><label>Activity<select id="dl125-activity">'+activities.map(a=>'<option '+(a===(v.activity||"Walking")?"selected":"")+'>'+a+'</option>').join("")+'</select></label><label>Duration (minutes)<input id="dl125-duration" type="number" min="1" max="600" value="'+esc(v.duration??30)+'"></label><label>Intensity<select id="dl125-intensity">'+["Light","Moderate","Vigorous"].map(a=>'<option '+(a===(v.intensity||"Moderate")?"selected":"")+'>'+a+'</option>').join("")+'</select></label><label>Fitness goal<select id="dl126-goal"><option value="">Choose your goal</option>'+goals.map(g=>'<option '+(g===goal()?"selected":"")+'>'+esc(g)+'</option>').join("")+'</select></label><div id="dl126-metrics">'+metricFields(v.activity||"Walking",v)+'</div><label>Equipment or route (optional)<input id="dl130-equipment" value="'+esc(v.equipmentId||"")+'"></label><label>Recovery<select id="dl126-recovery">'+["Not recorded","Good","Fatigued","Poor"].map(x=>'<option '+(x===(v.recovery||"Not recorded")?"selected":"")+'>'+x+'</option>').join("")+'</select></label><div id="dl126-coach">'+coachHTML(v.activity||"Walking",state.sessions,recentStrength())+'</div><button id="dl125-add" class="dl11-secondary">Add cardio to workout</button><button id="dl125-remove" class="dl11-secondary">Remove cardio</button><p id="dl125-status" role="status">'+(cardioEntry?esc(cardioEntry.activity+" · "+cardioEntry.duration+" min · "+cardioEntry.intensity):cardio?"Previous walk marked complete":"No cardio added")+'</p></div></details>'}
function bindCardio(screen){const q=id=>screen.querySelector("#dl125-"+id);q("cardio").ontoggle=()=>cardioOpen=q("cardio").open;const refresh=()=>{screen.querySelector("#dl126-coach").innerHTML=coachHTML(q("activity").value,state.sessions,recentStrength())};q("activity").onchange=()=>{const v=cardioPrefs();screen.querySelector("#dl126-metrics").innerHTML=metricFields(q("activity").value,v.activity===q("activity").value?v:{});refresh()};screen.querySelector("#dl126-goal").onchange=e=>{const old=state.cardioGoal;state.cardioGoal=e.target.value;try{save()}catch{state.cardioGoal=old;e.target.value=old||"";alert("Could not save goal.")}refresh()};q("add").onclick=()=>{const duration=Number(q("duration").value),activity=q("activity").value,intensity=q("intensity").value;if(!q("duration").checkValidity()||!Number.isInteger(duration)||duration<1){alert("Enter a valid duration.");return}const v={activity,duration,intensity};v.equipmentId=screen.querySelector("#dl130-equipment").value.trim();v.recovery=screen.querySelector("#dl126-recovery").value;for(const el of screen.querySelectorAll("[data-cardio-metric]")){if(el.value!==""){if(!el.checkValidity()){alert("Check your cardio measurements.");return}v[el.dataset.cardioMetric]=Number(el.value)}}const previous=cardioEntry,old=cardio;cardioEntry=v;cardio=true;if(!persist()){cardioEntry=previous;cardio=old;return}try{localStorage.setItem("delta-cardio-preferences",JSON.stringify({...v,heartRate:undefined,effort:undefined,recovery:undefined}))}catch{}q("status").textContent="✓ Added: "+activity+" · "+duration+" min · "+intensity};q("remove").onclick=()=>{const previous=cardioEntry,old=cardio;cardioEntry=null;cardio=false;if(!persist()){cardioEntry=previous;cardio=old;return}q("status").textContent="No cardio added"}}
try{const saved=JSON.parse(localStorage.getItem(dk)||"null");if(saved?.day===day&&cardio&&saved.cardioEntry)cardioEntry=saved.cardioEntry}catch{}
delete window.deltaRestoredCardio;

const counts=()=>{const a=draft.flatMap(e=>e.sets);return [a.filter(s=>s.done).length,a.length]};
function persist(){return window.deltaSaveDraft()}
function prior(ex){return DeltaProgression.comparable(ex,state.sessions)[0]?.exercise}
function remember(){try{sessionStorage.setItem("delta11-position",JSON.stringify({day,index,active}))}catch{}}
try{const p=JSON.parse(sessionStorage.getItem("delta11-position")||"null");if(p?.day===day){index=p.index||0;active=!!p.active}}catch{}
if(counts()[0])active=true;
const icons={train:"M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12",progress:"M3 19V5m0 14h18M6 15l5-5 4 3 6-7",body:"M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-2a8 8 0 0 1 16 0v2",guide:"M3 5h7l2 2 2-2h7v15h-7l-2 1-2-1H3z"};
nav=function(){const n=document.getElementById("nav");n.innerHTML=[["train","Train"],["progress","Progress"],["body","Body"],["guide","Library"]].map(([k,l])=>'<button class="tab '+(page===k?"active":"")+'" data-page="'+k+'" '+(page===k?'aria-current="page"':'')+'><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg><span>'+l+'</span></button>').join("");n.querySelectorAll("button").forEach(b=>b.onclick=()=>{remember();const main=document.querySelector("main");scrollPositions[page]=main?.scrollTop||0;page=b.dataset.page;render();if(main)main.scrollTop=page==="guide"?0:scrollPositions[page]||0})};
const header=document.querySelector(".app-brand");if(header){const b=document.createElement("button");b.id="dl11-settings";b.type="button";b.setAttribute("aria-label","Settings and backups");b.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3"/><path d="M10 2h4l.7 3 2 .9 2.7-1.5 2.1 3.6-2.1 2.2v2.6l2.1 2.2-2.1 3.6-2.7-1.5-2 .9-.7 3h-4l-.7-3-2-.9-2.7 1.5-2.1-3.6 2.1-2.2v-2.6L2.5 8l2.1-3.6 2.7 1.5 2-.9z"/></svg>';header.append(b);b.onclick=()=>{remember();page="backup";render();document.querySelector("main").scrollTop=0}}
const oldTrain=trainView;
let lastCompleted=null;
function editCompleted(exercise,k,onSave){
 const set=exercise.sets[k],dialog=document.createElement("dialog");
 dialog.className="dl-edit-set";
 dialog.setAttribute("aria-labelledby","dl-edit-title");
 dialog.innerHTML='<form><h2 id="dl-edit-title" tabindex="-1" autofocus>Edit set '+(k+1)+'</h2><p>'+esc(exercise.name)+'</p><div class="dl11-fields"></div><div class="dl11-actions"><button type="button">Cancel</button><button class="dl11-primary" type="submit">Save changes</button></div></form>';
 const fields=dialog.querySelector(".dl11-fields");
 for(const [key,title,min,max,step] of [["weight","Weight (lb)",0,10000,"any"],["reps","Reps",1,1000,1],["rir","Reps left",0,10,1]]){
  const label=document.createElement("label"),input=document.createElement("input");
  label.textContent=title;
  Object.assign(input,{name:key,type:"number",inputMode:step==="any"?"decimal":"numeric",min,max,step,required:true,value:set[key]??""});
  label.append(input);fields.append(label);
 }
 const remaining=exercise.sets.slice(k+1).filter(s=>!s.done);
 const apply=document.createElement("input");
 apply.type="checkbox";
 if(remaining.length){
  const label=document.createElement("label");
  label.className="review-apply";
  label.append(apply," Apply weight to remaining sets");
  fields.after(label);
 }
 document.querySelector("#app").append(dialog);
 dialog.onclose=()=>dialog.remove();
 dialog.querySelector('[type="button"]').onclick=()=>dialog.close();
 dialog.querySelector("form").onsubmit=event=>{
  event.preventDefault();
  const before={...set};
  for(const input of fields.querySelectorAll("input"))set[input.name]=input.valueAsNumber;
  const previousSets=remaining.map(s=>({...s}));
  if(apply.checked)remaining.forEach(s=>{s.weight=set.weight;s.deltaTargetInitialized=true;s.deltaCoachApplied=false;});
  if(!persist()){
   Object.assign(set,before);
   remaining.forEach((s,i)=>{for(const k of Object.keys(s))if(!Object.hasOwn(previousSets[i],k))delete s[k];Object.assign(s,previousSets[i])});
   return;
  }
  dialog.close();onSave();
 };
 dialog.showModal();
}
function dl18Thumb(e,i){const rec=photoFor(e.name);const key=rec?.images?.[0];return key?'<span class="dl11-number dl18-thumb"><img alt="" src="./guide-media/'+escapeHTML(key)+'" loading="lazy"></span>':'<span class="dl11-number">'+String(i+1).padStart(2,"0")+'</span>'}
function train(){deltaRefreshDraft();if(selectedDay!==day){selectedDay=day;index=0;active=counts()[0]>0}index=Math.max(0,Math.min(index,draft.length-1));remember();
 // Render legacy controls once to preserve the proven substitution handlers and exercise metadata.
 oldTrain();const a=app(),swaps=[...a.querySelectorAll(".lift-card")].map(c=>c.querySelector(".swap-row"));const [done,total]=counts(),p=PROGRAMS[day];
 a.innerHTML='<section class="dl11-train"><div id="dl11-screen"></div></section>';const screen=a.querySelector("#dl11-screen");
 if(!active){
 const last=state.sessions.at(-1),lastDay=PROGRAMS.findIndex(x=>x.name===last?.program),next=lastDay<0?day:(lastDay+1)%PROGRAMS.length;
 const daySelect=PROGRAMS.map((x,i)=>'<option value="'+i+'" '+(i===day?"selected":"")+'>'+esc(x.name)+(i===next?" · Suggested":"")+'</option>').join("");
 const summary=draft.map((e,i)=>{
  const logged=e.sets.filter(s=>s.done).length;
  return '<button data-start-ex="'+i+'">'+dl18Thumb(e,i)+'<span><b>'+esc(e.name)+'</b><small>'+(logged?logged+' of '+e.sets.length+' sets':e.sets.length+' × '+esc(e.range||""))+'</small></span><span class="row-end" aria-hidden="true">'+(logged===e.sets.length?"✓":"")+'</span></button>';
 }).join("");
 screen.innerHTML=`<section class="d21-hero">
   <div class="d21-image">
    <div class="d21-day"><span>Day ${day+1} of ${PROGRAMS.length}</span><span class="d21-dayline" aria-hidden="true">${PROGRAMS.map((_,i)=>'<i class="'+(i===day?'current':'')+'"></i>').join("")}</span></div>
    <h1>${esc(p.short)}</h1><p>${esc(captions[day])}</p>
   </div>
   <div class="d21-meta"><span><b>${draft.length}</b> exercises</span><span><b>${done?done+' / '+total:total}</b> sets</span><span><b>~75</b> min</span></div>
   <button class="dl11-primary" id="dl11-start">${done?"Resume workout":"Start workout"}</button>
  </section>
  <div class="d21-section"><h2>Session plan</h2><label class="d21-change">Change workout<select id="dl11-day" aria-label="Change workout">${daySelect}</select></label></div>
  <section class="d21-session">${summary}</section>
  ${last?'<p class="dl11-muted d21-last">Last workout · '+esc(last.program)+' · '+esc(last.date)+'</p>':''}`;
 window.Edition?.home(screen,p);screen.insertAdjacentHTML("beforeend",fitnessHTML());window.deltaFitnessBind(screen);screen.querySelector("#dl11-start").onclick=()=>{window.Edition?.start();active=true;index=Math.max(0,draft.findIndex(e=>e.sets.some(s=>!s.done)));train();document.querySelector("main").scrollTop=0};
 screen.querySelectorAll("[data-start-ex]").forEach(b=>b.onclick=()=>{window.Edition?.start();active=true;index=Number(b.dataset.startEx);train();document.querySelector("main").scrollTop=0});
 screen.querySelector("#dl11-day").onchange=e=>{if((done||cardio||draft.some(e=>e.sets.some(s=>Number(s.reps)>0&&!s.deltaCoachApplied)))&&!confirm("Replace the unfinished workout? Export a backup first if needed.")){e.target.value=day;return}if(!persist()){e.target.value=day;return}document.querySelector("#sl62-quickskip")?.click();day=Number(e.target.value);newDraft();cardioEntry=null;cardioOpen=false;selectedDay=day;index=0;persist();train()};return;
 }
 const ex=draft[index],old=prior(ex),coach=deltaResolvedTarget(ex),j=Math.max(0,ex.sets.findIndex(s=>!s.done)),allDone=ex.sets.every(s=>s.done);
 const muscle=typeof muscleData==="function"?muscleData(ex.name)[0].join(" · "):"";
 screen.innerHTML='<div class="dl11-workhead"><button id="dl11-back" aria-label="Workout overview"><span aria-hidden="true"></span></button><div><b>'+esc(p.short)+'</b><small>Exercise '+(index+1)+' of '+draft.length+'</small></div><button id="dl11-menu" aria-label="Choose exercise"><span aria-hidden="true"></span></button></div><div class="dl11-track"><span style="width:'+(total?done/total*100:0)+'%"></span></div><div id="dl11-picker" hidden class="dl11-card dl11-list">'+draft.map((e,i)=>'<button data-jump="'+i+'"><span>'+ (e.sets.every(s=>s.done)?"✓":String(i+1).padStart(2,"0"))+'</span><span>'+esc(e.name)+'</span><span>›</span></button>').join("")+'</div><div class="d21-heading"><div><h1 class="dl11-lift">'+esc(ex.name)+'</h1><p class="dl11-muted">'+esc(muscle)+'</p></div></div><div class="dl11-actions d21-actions"><button id="dl11-guide">Form guide</button><button id="dl11-swap">Swap exercise</button></div><div id="dl11-swap-slot" hidden></div><section class="dl11-card dl14-target"><p class="dl11-kicker">TODAY’S TARGET</p><h2>'+esc(coach?.weight??ex.sets[0]?.weight??"—")+' lb × '+esc(coach.reps)+' reps</h2><details><summary>Why this target?</summary><p class="dl11-muted">'+esc(coach.title+". "+coach.reason)+'</p></details></section><div class="dl11-table"><div class="dl11-table-head"><span>Set</span><span>Previous</span><span>Weight</span><span>Reps</span><span>Done</span></div>'+ex.sets.map((s,k)=>{const prev=old?.sets?.[k];return '<div class="dl11-table-row '+(s.done?"done":"")+'"><span>'+(k+1)+'</span><span>'+ (prev?.done?esc(prev.weight)+"×"+esc(prev.reps):"—")+'</span><span>'+esc(s.weight)+'</span><span>'+esc(s.reps||"—")+'</span><button data-set="'+k+'" aria-label="'+(s.done?"Edit completed set ":"Complete set ")+(k+1)+'">'+(s.done?"Edit":"○")+'</button></div>'}).join("")+'</div><section class="dl11-card" id="dl11-editor"></section><div class="dl11-actions"><button id="dl11-prev" '+(!index?"disabled":"")+'>Previous</button><button id="dl11-next" '+(index===draft.length-1?"disabled":"")+'>Next exercise</button></div><section class="dl11-card dl125-completion">'+(done===total&&total?'<div class="dl14-completion-ring" aria-hidden="true">✓</div><h2>Workout complete</h2><p class="dl11-muted">Small inputs. Measurable change.</p><div class="dl11-metrics"><div><strong>'+draft.length+'</strong><small>Exercises</small></div><div><strong>'+done+'</strong><small>Sets</small></div></div>':'<p class="dl11-muted">'+done+' of '+total+' sets complete</p>')+'<button id="dl11-finish" class="dl11-primary">'+(done===total?"Save Workout":"Finish & save workout")+'</button>'+cardioPanel()+'</section>';
 screen.classList.add("signature-workout");const editorCard=screen.querySelector("#dl11-editor"),setTable=screen.querySelector(".dl11-table");if(editorCard&&setTable){screen.querySelector(".dl14-target").after(editorCard);const d=document.createElement("details");d.className="dl11-card dl16-set-history";d.innerHTML="<summary>Sets &amp; previous performance</summary>";d.open=ex.sets.some(s=>s.done);setTable.before(d);d.append(setTable)}try{const rec=photoFor(ex.name);if(rec?.images?.[0]){const img=document.createElement("img");img.className="dl16-demo";img.src=PHOTO_ROOT+encodeURI(rec.images[0]);img.alt=ex.name+" demonstration";img.onerror=()=>img.remove();const open=document.createElement("button");open.className="d21-photo";open.type="button";open.setAttribute("aria-label","View "+ex.name+" form");open.append(img);open.onclick=()=>screen.querySelector("#dl11-guide").click();screen.querySelector(".d21-heading").append(open)}}catch{}function move(k){index=k;train();document.querySelector("main")?.scrollTo(0,0);window.scrollTo(0,0)}
 screen.querySelector("#dl11-back").onclick=()=>{active=false;train();document.querySelector("main").scrollTop=0};
 screen.querySelector("#dl11-menu").onclick=()=>{const q=screen.querySelector("#dl11-picker");q.hidden=!q.hidden;screen.querySelector("#dl11-menu").setAttribute("aria-expanded",String(!q.hidden))};
 screen.querySelectorAll("[data-jump]").forEach(b=>b.onclick=()=>move(Number(b.dataset.jump)));
 screen.querySelector("#dl11-prev").onclick=()=>move(index-1);screen.querySelector("#dl11-next").onclick=()=>move(index+1);
 screen.querySelector("#dl11-guide").onclick=()=>{window.deltaQuickForm(ex.name,Number(screen.querySelector("#dl11-editor input[data-j]").dataset.j)+1)};
 window.delta20MountNotesShortcut?.(screen,ex.name);
 const slot=screen.querySelector("#dl11-swap-slot"),opts=window.deltaSwapOptions?.(ex.name)||[];
 if(opts.length>1){slot.innerHTML='<section class="dl11-card"><label for="dl11-alt">Alternative exercise</label><select id="dl11-alt">'+opts.map(n=>'<option '+(n===ex.name?"selected":"")+'>'+esc(n)+'</option>').join("")+'</select><p class="dl11-muted">Loads do not transfer between equipment.</p></section>';slot.querySelector("select").onchange=e=>{if(ex.sets.some(s=>s.done)&&!confirm("Replace this exercise and its logged sets?")){e.target.value=ex.name;return}try{if(window.deltaApplySwap(index,e.target.value)){persist();train()}}catch{alert("Could not save substitution.")}}}else screen.querySelector("#dl11-swap").disabled=true;
 screen.querySelector("#dl11-swap").onclick=()=>slot.hidden=!slot.hidden;
 function editor(k){screen.querySelector(".dl172-sethead")?.remove();screen.querySelectorAll(".dl11-table-row").forEach((row,i)=>row.classList.toggle("current",i===k));const s=ex.sets[k],ed=screen.querySelector("#dl11-editor");
 ed.innerHTML='<div class="dl172-sethead"><div class="dl172-setline"><strong>'+(s.done?"EDIT SET":"SET")+' '+(k+1)+' OF '+ex.sets.length+'</strong><span>'+ex.sets.filter(t=>t.done).length+' of '+ex.sets.length+' completed</span></div><div class="dl172-segments" aria-label="Set progress">'+ex.sets.map((t,i)=>'<div class="'+(t.done?'complete':i===k?'active':'upcoming')+'"><i></i><span>'+(t.done?'✓ Complete':i===k?'Active':'Upcoming')+'</span></div>').join("")+'</div></div><div class="dl11-fields">'+[["weight","Weight (lb)",0,10000,"any"],["reps","Reps",1,1000,1],["rir","Reps left",0,10,1]].map(([f,l,min,max,step])=>'<label>'+l+'<input type="number" inputmode="decimal" min="'+min+'" max="'+max+'" step="'+step+'" data-field="'+f+'" data-i="'+index+'" data-j="'+k+'" value="'+esc(s[f])+'"></label>').join("")+'</div><button class="dl11-primary" id="dl11-complete">'+("Save set")+'</button>'+(s.done?'<button id="dl11-undo" class="dl11-secondary">Mark incomplete</button>':'')+'<input type="checkbox" hidden data-field="done" data-i="'+index+'" data-j="'+k+'" '+(s.done?"checked":"")+'><p class="dl11-muted">Reps left = how many more good reps you could do.'+(/dumbbell|hammer curl/i.test(ex.name)?' Enter weight per hand.':'')+'</p>';
 screen.querySelector(".dl14-target").before(ed.querySelector(".dl172-sethead"));
 function renderSetNote(){
  ed.querySelector(".dl212-set-note")?.remove();if(s.done)return;
  const note=document.createElement("div");note.className="dl212-set-note";
  if(DeltaProgression.sameTarget(s,coach)){
   note.textContent="✓ "+(s.deltaCoachApplied?(coach.source==="approved"?"Approved target applied":"Coach target applied"):"Set matches planned weight and reps")+" · adjust to actual performance";
  }else{
   note.textContent="Your set values are preserved; the planned target is unchanged.";
   const btn=document.createElement("button");btn.type="button";btn.className="dl212-use-target";
   btn.textContent="Use "+(coach.source==="approved"?"approved":"coach")+" target";
   btn.onclick=()=>{const before={...s};DeltaProgression.fill(s,coach);if(!persist()){for(const k of Object.keys(s))if(!Object.hasOwn(before,k))delete s[k];Object.assign(s,before);return}
    const row=screen.querySelectorAll(".dl11-table-row")[k];if(row){row.children[2].textContent=s.weight;row.children[3].textContent=s.reps;}editor(k)};
   note.append(btn);
  }
  ed.querySelector("#dl11-complete").after(note);
 }
 renderSetNote();
 ed.querySelectorAll(".dl11-fields input").forEach(input=>input.addEventListener("input",()=>{if(input.value!==""&&input.checkValidity()){s[input.dataset.field]=Number(input.value);s.deltaTargetInitialized=true;s.deltaCoachApplied=false;persist();const row=screen.querySelectorAll(".dl11-table-row")[k];if(row){row.children[2].textContent=s.weight;row.children[3].textContent=s.reps;}renderSetNote();}}));
 const comparable=DeltaProgression.comparable(ex,state.sessions).find(x=>DeltaProgression.validSet(x.exercise.sets?.[k]));
 const previous=comparable?.exercise.sets[k],targetCard=screen.querySelector(".dl14-target");
 const source=coach.source==="approved"?"APPROVED TARGET":coach.source==="baseline"?"STARTING TARGET":"COACH RECOMMENDATION";
 const change=previous?(coach.weight!==Number(previous.weight)?(coach.weight>Number(previous.weight)?"+":"")+(Math.round((coach.weight-Number(previous.weight))*100)/100)+" lb · "+(coach.weight>Number(previous.weight)?"Load progression":"Load adjustment"):coach.reps!==Number(previous.reps)?(coach.reps>Number(previous.reps)?"+":"")+(coach.reps-Number(previous.reps))+" reps · Same load":"Same load and reps"):"Establish your baseline";
 targetCard.innerHTML='<div class="review-pair"><div><small>Previous set</small><strong>'+ (previous?esc(previous.weight)+" lb × "+esc(previous.reps):"—")+'</strong></div><div><small>Today’s target</small><strong>'+esc(coach.weight)+' lb × '+esc(coach.reps)+' reps</strong></div></div><div class="dl212-target-meta"><span class="dl212-source '+esc(coach.source)+'">'+source+'</span><span>'+esc(change)+'</span></div><details><summary>Why this target?</summary><p>'+esc(coach.reason)+'</p>'+(coach.source==="approved"?'<p class="dl212-approved-date">Saved'+(coach.updated?' · '+esc(String(coach.updated).slice(0,10)):'')+'. Your target stays in place until you approve a new one.</p>':'')+'</details>';
 ed.querySelectorAll(".dl11-fields input").forEach(input=>{const controls=document.createElement("div");controls.className="dl14-stepper";for(const sign of [-1,1]){const b=document.createElement("button");b.type="button";b.textContent=sign<0?"−":"+";b.setAttribute("aria-label",(sign<0?"Decrease ":"Increase ")+input.dataset.field);b.onclick=()=>{const step=input.dataset.field==="weight"?2.5:1;input.value=Math.max(Number(input.min),Math.min(Number(input.max),(Number(input.value)||0)+sign*step));input.dispatchEvent(new Event("input",{bubbles:true}));};controls.append(b)}input.after(controls);input.setAttribute("aria-label",({weight:"Weight (lb)",reps:"Reps",rir:"Reps left"})[input.dataset.field]);if(input.dataset.field==="reps")input.placeholder="–"});ed.querySelector("#dl11-complete").onclick=()=>{const inputs=[...ed.querySelectorAll('input[type="number"]')];if(inputs.some(x=>!x.value||!x.checkValidity())){alert("Enter valid weight, reps and RIR.");return}inputs.forEach(x=>{s[x.dataset.field]=Number(x.value)});const was=s.done;s.done=true;if(!persist()){s.done=was;return}const progress=screen.querySelector(".dl172-sethead");
try{window.DeltaMuscle?.refresh(screen)}catch(error){console.warn("Muscle coverage refresh unavailable",error)}
if(progress){
 const segment=progress.querySelectorAll(".dl172-segments div")[k];
 segment.className="complete";segment.querySelector("span").textContent="✓ Complete";
 progress.querySelector(".dl172-setline span").textContent=ex.sets.filter(t=>t.done).length+" of "+ex.sets.length+" completed";
}
const awards=!was?window.deltaRecordFor?.(ex,s,state.sessions,ex.sets.filter((_,i)=>i!==k))||[]:[];const finished=ex.sets.every(t=>t.done),next=draft.findIndex((e,i)=>i>index&&e.sets.some(t=>!t.done)),fallback=draft.findIndex(e=>e.sets.some(t=>!t.done)),destination=next>=0?next:fallback,origin=index,button=ed.querySelector("#dl11-complete");if(!was){lastCompleted={exercise:ex,k};window.deltaStartRest?.(index,k);try{navigator.vibrate?.(20)}catch{}}button.textContent="✓ Set Saved";button.classList.add("dl124-saved");if(!matchMedia("(prefers-reduced-motion: reduce)").matches)button.animate?.([{transform:"scale(.98)"},{transform:"scale(1)"}],{duration:180});button.disabled=true;screen.querySelectorAll("[data-set],#dl11-guide,.d21-photo,.d20-shortcut,#dl11-swap").forEach(b=>b.disabled=true);ed.querySelectorAll("input, #dl11-undo, .dl14-stepper button").forEach(b=>b.disabled=true);const row=screen.querySelectorAll(".dl11-table-row")[k];row.classList.add("done");row.querySelector("button").textContent="✓";const notice=document.createElement("div");notice.className="dl124-confirm";notice.setAttribute("role","status");notice.innerHTML='<b>✓ '+(finished&&!was?"Exercise complete":"Set saved")+'</b><small>'+esc(finished&&!was?ex.name+" · "+ex.sets.length+" of "+ex.sets.length+" sets saved": "Set "+(k+1)+" saved on this device")+'</small>'+(finished&&!was?'<small>'+esc(destination>=0?"Up next: "+draft[destination].name:"All exercises complete — review and save your workout")+'</small>':"")+(awards.length?'<small>★ '+esc(awards.join(" · "))+'</small>':"");ed.prepend(notice);setTimeout(()=>{if(page!=="train"||index!==origin||!screen.isConnected||draft[origin]!==ex)return;if(!was&&finished&&destination>=0){move(destination)}else{train();if(!was&&finished&&destination<0){const finish=document.querySelector("#dl11-finish");if(finish){finish.textContent="✓ All sets complete · Save workout";finish.classList.add("dl124-finish");finish.scrollIntoView({block:"center",behavior:"smooth"})}}}const current=document.querySelector("#dl11-editor");if(current){const n=notice.cloneNode(true);current.prepend(n);setTimeout(()=>n.remove(),4000)}},finished&&!was?1100:750)};
 ed.querySelector("#dl11-undo")?.addEventListener("click",()=>{s.done=false;s.deltaTargetInitialized=true;s.deltaCoachApplied=false;persist();train()});
 }
 function correct(exercise,k){
  editCompleted(exercise,k,()=>{
   if(exercise===ex){
    screen.querySelectorAll(".dl11-table-row").forEach((row,i)=>row.children[2].textContent=ex.sets[i].weight);
    const selected=screen.querySelector("#dl11-editor input[data-j]");
    if(selected)editor(Number(selected.dataset.j));
    const row=screen.querySelectorAll(".dl11-table-row")[k],set=ex.sets[k];
    row.children[2].textContent=set.weight;row.children[3].textContent=set.reps;
    if(Number(screen.querySelector("#dl11-editor input[data-j]")?.dataset.j)===k)editor(k);
   }
   const message=document.createElement("p");message.setAttribute("role","status");
   message.textContent="Set "+(k+1)+" updated";screen.querySelector("#dl11-editor").prepend(message);
   setTimeout(()=>message.remove(),2500);
  });
 }
 screen.querySelectorAll("[data-set]").forEach(button=>{
  const k=Number(button.dataset.set);
  if(ex.sets[k].done){
   button.onclick=()=>correct(ex,k);
   button.parentElement.onclick=e=>{if(!button.contains(e.target)&&!button.disabled)button.click()};
  }else button.onclick=()=>{
   if(Number(screen.querySelector("#dl11-editor input[data-j]")?.dataset.j)!==k)editor(k);
   screen.querySelector("#dl11-complete").click();
  };
 });
 editor(j);window.Edition?.work(screen,ex);
 if(lastCompleted&&draft.includes(lastCompleted.exercise)&&lastCompleted.exercise!==ex&&lastCompleted.exercise.sets[lastCompleted.k]?.done){
  const last=lastCompleted,button=document.createElement("button");
  button.className="dl11-secondary";button.textContent="Edit last set · "+last.exercise.name+" · Set "+(last.k+1);
  button.onclick=()=>correct(last.exercise,last.k);screen.querySelector("#dl11-editor").after(button);
 }
 bindCardio(screen);
 screen.querySelector("#dl11-finish").onclick=()=>{const [d,t]=counts();if(!d){alert("Log at least one completed set first.");return}if(d<t&&!confirm("Save this partial workout ("+d+"/"+t+" sets)?"))return;if(!persist())return;const session={id:Date.now(),date:today(),program:p.name,cardio,...(cardioEntry?{cardioActivity:structuredClone(cardioEntry)}:{}),exercises:structuredClone(draft)};window.Edition?.time(session);state.sessions.push(session);try{save()}catch{state.sessions.pop();alert("Could not save. Your draft is still available.");return}window.Edition?.stop();day=(day+1)%PROGRAMS.length;newDraft();cardioEntry=null;cardioOpen=false;selectedDay=day;index=0;active=false;persist();try{localStorage.removeItem(sk)}catch{}document.querySelector("#sl62-quickskip")?.click();remember();progressionReview(session)};
}
trainView=train;
const oldRender=render;render=function(){app().classList.remove("d21-detail-view");oldRender();document.body.dataset.dl11Page=page;document.querySelector("#sl71-dock")?.classList.remove("sl71-visible");if(page!=="train")document.body.classList.remove("sl71-workout-visible")};
const oldReview=reviewView;reviewView=function(){oldReview();const a=app(),s=reviewSession;if(!s)return;const completed=s.exercises.flatMap(e=>e.sets).filter(t=>t.done),records=s.exercises.filter(e=>{const best=Math.max(0,...e.sets.filter(t=>t.done).map(t=>num(t.weight)));const old=state.sessions.filter(x=>x.id!==s.id).flatMap(x=>x.exercises.filter(z=>z.name===e.name)).flatMap(z=>z.sets.filter(t=>t.done));return old.length&&best>Math.max(...old.map(t=>num(t.weight)))});const box=document.createElement("section");box.className="dl11-card dl14-saved-summary";box.innerHTML='<div class="dl14-completion-ring" aria-hidden="true">✓</div><p class="dl11-kicker">WORKOUT SAVED</p><h1>Session complete</h1><div class="dl11-metrics"><div><strong>'+completed.length+'</strong><small>Sets logged</small></div><div><strong>'+records.length+'</strong><small>Load records</small></div><div><strong>'+s.exercises.filter(e=>e.sets.some(t=>t.done)).length+'</strong><small>Exercises</small></div></div>';a.prepend(box);window.Edition?.recap(a,s)};
const oldProgress=progressView;
function points(){const m=new Map();for(const s of state.sessions)for(const e of s.exercises||[]){const vals=e.sets.filter(t=>t.done&&num(t.weight)>0&&num(t.reps)>0&&num(t.reps)<=15).map(t=>num(t.weight)*(1+num(t.reps)/30));if(!vals.length)continue;if(!m.has(e.name))m.set(e.name,[]);m.get(e.name).push({date:s.date,value:Math.max(...vals)})}return m}
function shortDate(d){const t=new Date(d+"T12:00:00");return Number.isNaN(+t)?d:t.toLocaleDateString("en-US",{month:"short",day:"numeric"})}
function chart(p){if(p.length<2)return '<p class="dl11-muted">Log another comparable session to see a trend.</p>';const v=p.map(x=>x.value),lo=Math.min(...v),hi=Math.max(...v),pad=Math.max(2,(hi-lo)*.15),bottom=lo-pad,top=hi+pad,ts=p.map(x=>Date.parse(x.date+"T12:00:00")),span=ts.at(-1)-ts[0],xy=p.map((x,i)=>[44+(span?(ts[i]-ts[0])/span:i/(p.length-1))*266,18+(top-x.value)/(top-bottom)*112]);return '<svg viewBox="0 0 320 158" role="img" aria-label="Estimated strength trend">'+[0,1,2,3].map(i=>'<path d="M44 '+(18+i*112/3)+'H310" stroke="#36414e" stroke-dasharray="3 5"/><text x="0" y="'+(22+i*112/3)+'" fill="#a6b3c2" font-size="10">'+Math.round(top-i*(top-bottom)/3)+'</text>').join("")+'<polyline points="'+xy.map(x=>x.join(",")).join(" ")+'" fill="none" stroke="#ff7a00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+xy.map(x=>'<circle cx="'+x[0]+'" cy="'+x[1]+'" r="3" fill="#ff7a00"/>').join("")+'<text x="44" y="150" fill="#a6b3c2" font-size="10">'+esc(shortDate(p[0].date))+'</text><text x="310" y="150" text-anchor="end" fill="#a6b3c2" font-size="10">'+esc(shortDate(p.at(-1).date))+'</text></svg>'}
progressView=function(){oldProgress();const a=app(),legacy=document.createElement("details");legacy.className="dl11-card";legacy.innerHTML="<summary>All exercise trends & workout history</summary>";while(a.firstChild)legacy.append(a.firstChild);const m=points(),cut=period?Date.now()-period*86400000:0,filtered=[...m].map(([n,p])=>[n,p.filter(x=>Date.parse(x.date+"T12:00:00")>=cut).sort((a,b)=>a.date.localeCompare(b.date))]).filter(x=>x[1].length);if(!filtered.some(x=>x[0]===lift))lift=filtered[0]?.[0]||"";const p=filtered.find(x=>x[0]===lift)?.[1]||[],latest=p.at(-1),change=p.length>1?(latest.value/p[0].value-1)*100:null,ss=state.sessions.filter(s=>Date.parse(s.date+"T12:00:00")>=cut),sets=ss.flatMap(s=>s.exercises).flatMap(e=>e.sets).filter(t=>t.done),vol=sets.reduce((n,t)=>n+num(t.weight)*num(t.reps),0),weeks=period?period/7:Math.max(1,(Date.now()-Date.parse(ss[0]?.date||today()))/604800000),rank=filtered.filter(x=>x[1].length>1).map(([n,p])=>[n,(p.at(-1).value/p[0].value-1)*100]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,3);
 a.innerHTML='<h1>Your progress</h1><div class="dl11-segments">'+[[30,"30 days"],[90,"90 days"],[0,"All time"]].map(([n,l])=>'<button data-period="'+n+'" class="'+(period===n?"selected":"")+'">'+l+'</button>').join("")+'</div><section class="dl11-card"><p class="dl11-kicker">STRENGTH TREND</p><select id="dl11-lift">'+filtered.map(([n])=>'<option '+(n===lift?"selected":"")+'>'+esc(n)+'</option>').join("")+'</select><div class="dl11-value">'+(latest?latest.value.toFixed(1)+" lb":"—")+' '+(change===null?"":'<small class="'+(change>0?"gain":"")+'">'+(change>0?"+":"")+change.toFixed(1)+'%</small>')+'</div><p class="dl11-muted">Estimated 1RM · not a tested maximum</p>'+chart(p)+'<p class="dl11-muted">Same exercise and equipment only · Epley, 1–15 reps.</p></section><h2 class="dl11-section">Performance summary</h2><div class="dl11-statgrid">'+[["Workouts",ss.length],["Completed sets",sets.length],["Logged volume",Math.round(vol).toLocaleString()+" lb"],["Sessions / wk ("+(period?period+"d":"all")+")",(ss.length/weeks).toFixed(1)]].map(([l,v])=>'<section class="dl11-card"><small>'+l+'</small><strong>'+v+'</strong></section>').join("")+'</div><section class="dl11-card"><h2>Top improvements</h2>'+(rank.length?rank.map(([n,v])=>'<p class="dl11-rank"><span>'+esc(n)+'</span><b>+'+v.toFixed(1)+'%</b></p>').join(""):'<p class="dl11-muted">More comparable sessions needed.</p>')+'</section>';a.append(legacy);a.querySelectorAll("[data-period]").forEach(b=>b.onclick=()=>{period=Number(b.dataset.period);progressView()});a.querySelector("#dl11-lift").onchange=e=>{lift=e.target.value;progressView()}};
const scrollPositions={};
const inProgram=new Set(PROGRAMS.flatMap(p=>p.items.map(x=>x[0])));
let libraryScope="all";
function groupFor(name){
 const key=muscleData(name)[0].join(" ").toLowerCase();
 if(/deltoid/.test(key))return "Shoulders";
 if(/brachial|brachiorad|biceps|triceps/.test(key))return "Arms";
 if(/abdom|oblique/.test(key))return "Core";
 return category(name);
}
showLibrary=function(){
 const list=app().querySelector("#libraryList"),detail=app().querySelector("#exerciseDetail");if(!list||!detail)return;
 const q=libraryQuery.trim().toLowerCase().replace(/[-–]/g," ");
 const found=EXERCISES.filter(n=>(libraryScope==="all"||inProgram.has(n))&&n.toLowerCase().replace(/[-–]/g," ").includes(q)&&(libraryFilter==="All"||groupFor(n)===libraryFilter));
 list.className="d21-library";
 const cards=found.map(n=>{
  const exact=photoFor(n),rec=exact||window.deltaRelatedPhoto?.(n),src=rec?.images?.[0],categoryName=groupFor(n);
  const image=src?'<span class="d21-still"><img loading="lazy" alt="" src="'+PHOTO_ROOT+encodeURI(src)+'">'+(!exact?'<em>Related example</em>':'')+'</span>':'<span class="d21-no-photo">Written guide</span>';
  return '<button type="button" class="d21-move" data-ex="'+esc(n)+'">'+image+'<span class="d21-copy"><b>'+esc(n)+'</b><small>'+esc(categoryName)+(inProgram.has(n)?' · In program':'')+'</small></span></button>';
 }).join("");
 list.innerHTML='<p class="d21-count" role="status">'+found.length+' '+(found.length===1?'exercise':'exercises')+'</p>'+(cards||'<p class="d21-empty">Try another name or muscle group.</p>');
 detail.hidden=true;detail.replaceChildren();window.Edition?.library(list,found,q);
 list.querySelectorAll("[data-ex]").forEach(b=>b.onclick=()=>{
  const scroller=document.querySelector("main"),top=scroller.scrollTop;
  selectedExercise=b.dataset.ex;showDetail();detail.hidden=false;
  app().classList.add("d21-detail-view");list.hidden=true;scroller.scrollTop=0;
  const back=detail.querySelector(".sl-detail-back");
  if(back){back.textContent="All results";back.onclick=()=>{
   app().classList.remove("d21-detail-view");list.hidden=false;detail.hidden=true;detail.replaceChildren();window.Edition?.library(list,found,q);b.focus({preventScroll:true});scroller.scrollTop=top;
  };back.focus({preventScroll:true})}
 });
};
const oldGuide=guideView;
guideView=function(){
 oldGuide();const a=app(),search=a.querySelector("#search")?.closest(".card"),list=a.querySelector("#libraryList"),detail=a.querySelector("#exerciseDetail"),lead=a.querySelector(".sl59-guide-lead");
 if(search&&list&&detail){
  if(lead)lead.innerHTML="<h1>Exercise library</h1>";
  search.classList.add("d21-find");search.after(list);list.after(detail);a.querySelector(".sl59-picker-title")?.remove();
  search.querySelector("label").textContent="Search exercises";search.querySelector("#search").placeholder="Search exercises";
  const filters=search.querySelector(".filters");filters.innerHTML='<button type="button" aria-pressed="'+(libraryScope==="program")+'" class="d21-program">My program</button><select aria-label="Muscle group">'+CATEGORIES.map(c=>'<option value="'+c+'" '+(libraryFilter===c?'selected':'')+'>'+(c==="All"?"All muscle groups":c)+'</option>').join("")+'</select>';
  filters.querySelector("button").onclick=e=>{libraryScope=libraryScope==="program"?"all":"program";e.currentTarget.setAttribute("aria-pressed",String(libraryScope==="program"));showLibrary()};
  filters.querySelector("select").onchange=e=>{libraryFilter=e.target.value;showLibrary()};
  showLibrary();
  const history=document.createElement("details");history.className="card";history.innerHTML="<summary>Your exercise history</summary>";const select=document.createElement("select");const names=[...new Set(state.sessions.flatMap(s=>s.exercises||[]).map(e=>e.name))].sort();for(const name of names){const option=document.createElement("option");option.textContent=name;select.append(option)}const output=document.createElement("div");history.append(select,output);const update=()=>{output.replaceChildren();for(const session of [...state.sessions].reverse()){for(const e of session.exercises||[]){if(e.name!==select.value)continue;const line=document.createElement("p");line.textContent=session.date+" · "+e.sets.filter(t=>t.done).map(t=>t.weight+" lb × "+t.reps).join(" / ");output.append(line)}}if(!output.children.length)output.textContent="No completed history yet."};select.onchange=update;update();a.append(history)}};
render();
})();

// Preserve the previous release's training envelope before any app startup code runs.
(()=>{
 const k="delta-lab-before-213";
 try{
  const data=localStorage.getItem("strength-lab-data-v1"),draft=localStorage.getItem("strength-lab-active-draft-v1"),snapshot=localStorage.getItem("strength-lab-recovery-snapshot-v1");
  if((!data&&!draft&&!snapshot)||localStorage.getItem(k)!==null)return;
  const saved=JSON.stringify({format:"delta-lab-backup",version:2,exportedAt:new Date().toISOString(),data:JSON.parse(data)||{sessions:[],measurements:[]},activeDraft:JSON.parse(draft),recoverySnapshot:JSON.parse(snapshot)});
  if(saved.length>750000)throw Error("Large backup");
  localStorage.setItem(k,saved);
  if(localStorage.getItem(k)!==saved)throw Error("Checkpoint not verified");
 }catch{
  document.addEventListener("DOMContentLoaded",()=>{
   const b=document.createElement("button");b.className="ed-clear";b.textContent="Local checkpoint unavailable. Open Settings to export a backup.";
   b.onclick=()=>document.querySelector("#dl11-settings")?.click();
   document.querySelector("main header")?.after(b)
  })
 }
})();
// Delta Lab 21. Read-only projections of the existing log. No data migration.
(()=>{
"use strict";
const esc=x=>escapeHTML(String(x??"")), sum=a=>a.reduce((s,x)=>s+x,0), mean=a=>a.length?sum(a)/a.length:null;
const delta=n=>(n>0?"+":"")+Number(n.toFixed(1)), date=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const short=d=>new Date(d+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
const read=(k,f="")=>{try{return localStorage.getItem("dl21-"+k)||f}catch{return f}};
function write(k,v){try{localStorage.setItem("dl21-"+k,v)}catch{alert("This preference couldn't be saved.")}}
const goal=()=>Number(read("goal","4"))||4;
function node(html){const t=document.createElement("template");t.innerHTML=html.trim();return t.content.firstElementChild}
const muscleFeature=fn=>{try{return fn()}catch(error){console.warn("Muscle Intelligence unavailable",error)}};
const row=(a,b)=>'<div class="ed-row"><span>'+a+'</span><b>'+b+'</b></div>';
const log=()=>[...(window.deltaUniqueSessions?.(state.sessions)||state.sessions)].sort((a,b)=>String(a.date).localeCompare(String(b.date))||Number(a.id)-Number(b.id));
const key=e=>e.name+(e.equipmentId?" · "+e.equipmentId:"");
const valid=t=>t?.done&&Number.isInteger(+t.reps)&&+t.reps>0&&Number.isFinite(+t.weight)&&+t.weight>=0;
function series(ss){
 const groups=new Map();
 for(const s of ss)for(const e of s.exercises||[]){
  const sets=(e.sets||[]).filter(valid);if(!sets.length)continue;
  const k=key(e);if(!groups.has(k))groups.set(k,[]);
  const rir=sets.every(t=>t.rir!=null&&t.rir!==""&&Number.isFinite(+t.rir))?mean(sets.map(t=>+t.rir)):null;
  groups.get(k).push({date:s.date,id:s.id,sets,rir,total:sum(sets.map(t=>+t.reps)),loads:sets.map(t=>+t.weight).join("/"),full:sets.length===e.sets.length})
 }
 return groups
}
function comparable(rows){
 const last=rows.at(-1);if(!last)return [];
 const byDay=new Map();for(const r of rows)if(r.loads===last.loads&&r.full===last.full)byDay.set(r.date,r);
 return [...byDay.values()]
}
function wins(ss){
 const out=[];
 for(const [name,rows] of series(ss)){
  const seen=new Map();
  for(const r of rows){if(!r.full)continue;const prev=seen.get(r.loads);
   if(prev&&prev.date!==r.date&&r.total>prev.total)out.push({name,gain:r.total-prev.total,...r});
   if(!prev||r.total>prev.total)seen.set(r.loads,r)
  }
 }
 return out.sort((a,b)=>b.gain-a.gain)
}
function home(screen,p){
 if(!draft.some(e=>e.sets.some(t=>t.done))) mountPrepare(screen,p,day);
 const h=new Date().getHours(),name=read("name");
 screen.prepend(node('<h1 class="ed-hello">Good '+(h<12?"morning":h<18?"afternoon":"evening")+(name?", "+esc(name):"")+'.</h1>'));
 const durations=log().filter(s=>s.program===p.name&&s.durationMin>0&&s.exercises?.every(e=>e.sets?.every(valid))).slice(-5).map(s=>+s.durationMin);
 const estimate=durations.length?Math.round(mean(durations)):null;
 const label=screen.querySelector(".d21-meta span:last-child");
 if(estimate)label.innerHTML="<b>~"+estimate+"</b> min";
 else label.textContent="~75 min";
}
const clockKey="dl21-session-start";
function start(){try{if(draft.some(e=>e.sets.some(t=>t.done)))return;sessionStorage.setItem(clockKey,JSON.stringify({day,t:Date.now()}))}catch{}}
function time(s){try{const x=JSON.parse(sessionStorage.getItem(clockKey));const n=Math.round((Date.now()-x.t)/60000);if(x.day===day&&n>=1&&n<=240)s.durationMin=n}catch{}}
function stop(){try{sessionStorage.removeItem(clockKey)}catch{}}
function work(screen,ex){
 const q=s=>screen.querySelector(s),head=q(".dl172-sethead"),target=q(".dl14-target"),notes=q(".d20-shortcut");
 if(notes){q(".d21-actions").append(notes);notes.querySelector("strong").textContent="Setup";notes.setAttribute("aria-label","Setup and notes")}
 q("#dl11-guide").textContent="Form";q("#dl11-swap").textContent="Swap";
 if(head)target.before(head);
 const prev=series(log()).get(key(ex))?.filter(r=>r.full&&r.sets.length===ex.sets.length).at(-1);
 const label=q(".dl11-workhead>div");label.title=label.textContent;label.classList.add("ed-mark");
 label.querySelector("b").textContent="DELTA LAB";
 const prompt=target.querySelector(".review-pair>div:last-child strong");
 if(prompt&&!prompt.textContent.endsWith("reps"))prompt.append(" reps");
 if(prev){
  target.querySelector("details").before(node('<p class="ed-note">Last comparable workout · '+prev.total+' total reps.</p>'))
 }
 else if(!prev)target.querySelector("details").before(node('<p class="ed-note">Build a baseline with '+ex.sets.length+' controlled sets.</p>'));
 const done=ex.sets.flatMap((t,i)=>t.done?[i]:[]);
 if(done.length){
  const history=node('<section class="ed ed-history"><h3>Previous sets</h3></section>');
  for(const i of done){
   const b=node('<button type="button" class="ed-row"><span>Set '+(i+1)+'</span><b></b><span>Edit ›</span></button>');
   const value=()=>b.querySelector("b").textContent=ex.sets[i].weight+" × "+ex.sets[i].reps;
   value();b.onclick=()=>{q('[data-set="'+i+'"]').click();document.querySelector("dialog[open]")?.addEventListener("close",value,{once:true})};history.append(b)
  }
  q("#dl11-editor").after(history)
 }
 muscleFeature(()=>window.DeltaMuscle?.train(screen,ex,()=>draft,PROGRAMS[day].short));
}
function recap(app,s){
 const records=wins(log()).filter(r=>r.id===s.id),r=records[0],done=s.exercises.filter(e=>e.sets.every(valid)).length;
 const panel=node(`<section class="ed"><p class="mi-recap-kicker">✓ ${done===s.exercises.length?"Workout complete":"Workout saved"}</p><h1>${esc(s.program)} ${done===s.exercises.length?"complete":"saved"}</h1><h2 class="ed-orange">${r?"A stronger finish.":"Session logged."}</h2><p>${r?esc(r.name)+" · "+r.total+" reps. "+r.gain+" more than your previous best at the same loads.":"Review your next targets below."}</p><div class="ed-metrics"><div>${done}/${s.exercises.length}<small>Exercises</small></div><div>${s.exercises.flatMap(e=>e.sets).filter(valid).length}<small>Sets</small></div><div>${s.durationMin||"—"}<small>Minutes</small></div></div><p class="ed-note">${records.length} rep ${records.length===1?"record":"records"}</p>${row("Next up",esc(PROGRAMS[day].short))}<button class="ed-action">Apply selected targets</button><button class="ed-clear">Review or customize targets ↓</button></section>`);
 app.querySelector(".dl14-saved-summary")?.replaceWith(panel);
 muscleFeature(()=>window.DeltaMuscle?.summary(panel,s));
 panel.querySelector(".ed-action").onclick=()=>app.querySelector("#save-coaching").click();
 panel.querySelector(".ed-clear").onclick=()=>app.querySelector(".dl212-coach, .dl212-approval")?.scrollIntoView({block:"start"});
 document.querySelector("main").scrollTop=0
}
function chart(points,unit="",color="var(--accent)"){
 if(points.length<2)return '<p class="ed-note">Two dated readings needed for a chart.</p>';
 const v=points.map(p=>p.value),lo=Math.min(...v),hi=Math.max(...v),pad=Math.max(.1,(hi-lo)*.12),low=lo-pad,high=hi+pad;
 const dates=points.map(p=>Date.parse(p.date+"T12:00:00")),span=dates.at(-1)-dates[0];
 if(!span)return "";
 const xy=points.map((p,i)=>[43+268*(dates[i]-dates[0])/span,10+99*(high-v[i])/(high-low)]);
 return `<svg class="ed-chart" viewBox="0 0 320 138" role="img" aria-label="${esc(short(points[0].date))} to ${esc(short(points.at(-1).date))}, ${v[0].toFixed(1)} to ${v.at(-1).toFixed(1)}${unit}">${[0,1,2,3].map(i=>'<path d="M43 '+(10+33*i)+'h270" stroke="currentColor" opacity=".2"/><text x="0" y="'+(14+33*i)+'">'+(high-(high-low)*i/3).toFixed(1)+unit+'</text>').join("")}<polyline points="${xy.join(" ")}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>${xy.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.7" fill="'+color+'"/>').join("")}<text x="42" y="132">${short(points[0].date)}</text><text x="312" text-anchor="end" y="132">${short(points.at(-1).date)}</text></svg>`
}
function liftPanel(ss,lifts){
 const data=series(ss),names=[...data.keys()];if(!names.length)return null;
 const panel=node('<section class="ed ed-card"><h2>Working sets</h2><select aria-label="Working set exercise">'+names.map((n,i)=>'<option value="'+i+'">'+esc(n)+'</option>').join("")+'</select><div class="ed-lift"></div></section>');
 const select=panel.querySelector("select");
 function draw(){
  const n=names[+select.value],list=comparable(data.get(n)),first=list[0],last=list.at(-1),diff=last.total-first.total;
  const effort=first.rir!=null&&last.rir!=null&&list.length>1&&first.sets.every((s,i)=>+s.reps===+last.sets[i].reps)?delta(last.rir-first.rir)+" RIR at equal reps":null;
  const lift=lifts.find(x=>x.name===n),max=Math.max(...list.map(r=>r.total));
  const table=(label,values)=>'<tr><th>'+label+'</th>'+values.map(x=>'<td>'+x+'</td>').join("")+'</tr>';
  const single=last.sets.every(t=>+t.weight===+last.sets[0].weight);
  panel.querySelector(".ed-lift").innerHTML=`<div class="ed-metrics"><div>${single?+last.sets[0].weight:"Mixed"}<small>lb</small></div><div>${last.total}<small>Total reps</small></div><div>${list.length>1?delta(diff):"—"}<small>Rep change</small></div></div><div class="ed-bars">${list.slice(-5).map(r=>'<div><b>'+r.total+'</b><i style="height:'+Math.round(80*r.total/max)+'px"></i><small>'+short(r.date)+'</small></div>').join("")}</div>
  <div style="overflow:auto"><table>${table("Set",last.sets.map((_,i)=>i+1))+table("lb",last.sets.map(t=>+t.weight))+(list.length>1?table("Before",first.sets.map(t=>+t.reps)):"")+table("Latest",last.sets.map(t=>+t.reps))}</table></div>
  ${row("Estimated strength",({steady:"Steady",down:"Declining",up:"Improving"})[lift?.status]||"Building baseline")}${row("Effort",effort||(last.rir==null?"Unrecorded":last.rir.toFixed(1)+" RIR"))}
  <p class="ed-cue">${list.length<2?"Repeat this set and load pattern to compare reps.":diff>0?"You added "+diff+" reps at the same loads.":diff<0?"Fewer reps this time. Check effort and rest before adjusting.":last.rir!=null&&first.rir!=null&&last.rir>first.rir?"Same total reps with more in reserve.":"Same total reps at matching loads."}</p>
  <small>${list.length} comparable dates · ${last.full?"completed":"partial"} sessions. Rep change compares first and latest. Sets over 15 reps count here, outside the strength estimate.</small>`;
 }
 select.onchange=draw;draw();return panel
}
function weekly(review){
 const all=log(),days=Array.from({length:7},(_,i)=>date(i-6)),ss=all.filter(s=>days.includes(s.date)&&s.exercises?.some(e=>e.sets?.some(valid)));
 const records=wins(all).filter(r=>days.includes(r.date)),lifts=window.deltaStrengthAnalyze(all,Date.parse(date(-55))).lifts;
 const focus=lifts.find(x=>x.status==="down")||lifts.find(x=>x.status==="steady");
 const block=node(`<details class="ed ed-card"><summary>Weekly briefing</summary><small>${short(days[0])} – ${short(days.at(-1))} · Last seven days</small><h2 class="ed-orange">${ss.length} sessions · ${records.length} rep records</h2><div class="ed-week">${days.map(d=>'<div>'+new Date(d+"T12:00:00").toLocaleDateString("en-US",{weekday:"short"})+'<b class="'+(ss.some(s=>s.date===d)?"ed-yes":"")+'">'+(ss.some(s=>s.date===d)?"✓":"")+'</b></div>').join("")}</div><h2>${ss.length} of ${goal()} workouts</h2>${records.slice(0,3).map(r=>row(esc(r.name),"+"+r.gain+" reps")).join("")}<h3>Coach’s focus</h3><p>${focus?esc(focus.name)+(focus.status==="down"?" is trending lower. Check recovery and rest between sets.":" is steady. Try one more clean rep within your target effort."):"Keep logging reps and effort to see your next comparison."}</p><button class="ed-clear">View program review</button></details>`);
 block.querySelector("button").onclick=()=>review.querySelector("button").click();return block
}
function atlas(ss,names,gs){
 const paths=[
 [0,257,"M0 250 Q-76 222 -113 303 Q-92 380 -5 340Z"],
 [2,257,"M-76 242 Q-183 245 -165 351 Q-149 294 -76 242Z"],
 [2,740,"M-65 246 Q-178 231 -174 334Z"],
 [3,257,"M-119 322 Q-178 344 -155 443 Q-115 398 -119 322Z"],
 [4,740,"M-137 311 Q-195 374 -155 419 Q-104 381 -137 311Z"],
 [1,740,"M-117 320 Q-71 345 -13 347 L-20 466 Q-100 431 -117 320Z"],
 [5,257,"M-118 684 L-10 697 L-40 806 Q-115 846 -118 684Z"],
 [6,740,"M-96 688 L-8 697 L-36 852 L-79 844Z"],
 [7,740,"M-81 536 L-4 536 L-4 637 L-98 636Z"],
 [8,740,"M-82 873 L-34 869 Q-12 937 -79 1017Z"],
 [9,257,"M-56 367 L-2 355 L-2 521 L-46 510Z"]];
 const patterns=[/pectoral|chest/i,/latissimus|rhomboid|trapezius|back|erector/i,/deltoid/i,/biceps|brachialis/i,/triceps/i,/quadri/i,/hamstring/i,/glute/i,/gastrocnemius|soleus|calf/i,/abdom|oblique|core/i];
 const stats=patterns.map((re,i)=>{
  const entries=new Map();
  for(const s of ss)for(const e of s.exercises||[]){
   if(!re.test((muscleData(e.name)?.[0]||[]).join(" ")))continue;
   const n=e.sets.filter(t=>t.done&&+t.reps>0).length;if(n)entries.set(key(e),(entries.get(key(e))||0)+n)
  }
  return {entries,count:sum([...entries.values()]),g:gs.find(g=>g.name===names[i])}
 });
 const panel=node(`<details class="ed ed-card"><summary>Muscle balance</summary><div class="ed-switch"><button>Performance</button><button>Volume</button><button>Balance</button></div><svg viewBox="0 0 1000 1000" class="ed-atlas"><image href="./atlas.webp" width="1000" height="1000"/>${paths.map(([i,x,d])=>[1,-1].map(dir=>`<path tabindex="0" role="button" aria-label="${names[i]}" data-area="${i}" transform="scale(.7974) translate(${x===257?322:928} 0) scale(${dir} 1)" d="${d}"/>`).join("")).join("")}</svg><select aria-label="Muscle group">${names.map((n,i)=>'<option value="'+i+'">'+esc(n)+'</option>').join("")}</select><div class="ed-facts"></div></details>`);
 const select=panel.querySelector("select"),buttons=panel.querySelectorAll("button");let mode=2;
 function draw(){
  const i=+select.value,{g,count,entries}=stats[i],total=sum(stats.map(s=>s.count));
  buttons.forEach((b,j)=>b.setAttribute("aria-pressed",j===mode));
  for(const p of panel.querySelectorAll("path")){
   const j=+p.dataset.area,s=stats[j];
   p.style.fillOpacity=i===j?".76":mode===1&&s.count?String(.48*s.count/Math.max(...stats.map(t=>t.count))):"0"
  }
  panel.querySelector(".ed-facts").innerHTML=row(["Strength trend","Direct sets","Share of direct sets"][mode],[g?.value!=null?delta(g.value)+"% · "+g.confidence:"More data needed",count,total?Math.round(100*count/total)+"%":"—"][mode])+
  [...entries].map(([n,c])=>row(esc(n),c+" sets")).join("")+'<small>Selected period · Primary muscles only. A set may count toward multiple groups. Training exposure does not measure muscle growth.</small>'
 }
 select.value="1";select.onchange=draw;
 buttons.forEach((b,j)=>b.onclick=()=>{mode=j;draw()});
 panel.querySelectorAll("path").forEach(p=>{p.onclick=()=>{select.value=p.dataset.area;draw()};p.onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();p.onclick()}}});
 draw();return panel
}
function overview(d,{ss,median,assessed,range,waistChange,names,gs,cut}){
 const review=d.querySelector(".review-card"),dates=[...new Set(assessed.flatMap(x=>x.p.map(p=>p.date)))].sort();
 const trend=[];
 // Compare a fixed cohort with its own initial two-session mean. Never insert zero for missing lifts.
 for(const date of dates){
  const changes=assessed.map(x=>{const p=x.p.filter(t=>t.date<=date);return p.length>=2?(mean(p.slice(-2).map(t=>t.score))/x.base-1)*100:null});
  if(changes.includes(null))continue;
  changes.sort((a,b)=>a-b);trend.push({date,value:mean([changes[Math.floor((changes.length-1)/2)],changes[Math.floor(changes.length/2)]])})
 }
 const up=median>2,down=median!=null&&median< -2,waist=waistChange!=null,headline=median==null?"Build your baseline":down?"Strength trending lower":(up?"Stronger":"Strength holding steady")+(waist&&waistChange<=-.5?", waist trending down.":".");
 const n=ss.filter(s=>s.exercises?.some(e=>e.sets?.some(valid))).length;
 const panel=node(`<section class="ed"><h2>${headline}</h2><div class="ed-card"><strong class="ed-score">${median==null?"—":delta(median)+"%"}</strong><p>Estimated strength</p>${median==null?"<p>Log the same lift on four dates to see an estimate.</p>":chart(trend,"%")}<small>Median across ${assessed.length} assessed lifts · First two vs. latest two dates per lift</small>${row("Waist",waist?delta(waistChange)+" in":"More readings needed")}${row("Sessions",n+(range?" / "+range/7*goal()+" planned":""))}</div><div class="ed-card"><small class="ed-orange">DELTA COACH</small><h3>${down?"Review rest and recovery.":median==null?"Repeat comparable sessions.":"Stay with this rotation."}</h3></div></section>`);
 const score=panel.querySelector(".ed-score"),sub=score.nextElementSibling;
 const picker=node('<select class="ed-measure" aria-label="Progress metric"><option>Estimated strength</option><option>Body weight</option><option>Waist</option><option>Training volume</option><option>Consistency</option></select>');
 const picture=node('<div></div>'),caption=panel.querySelector("small"),original=caption.textContent,originalScore=score.textContent;
 sub.replaceWith(picker);picker.after(picture);
 while(picture.nextElementSibling&&picture.nextElementSibling!==caption)picture.append(picture.nextElementSibling);
 const originalChart=picture.innerHTML;
 picker.onchange=()=>{
  const k=picker.selectedIndex;
  if(!k){score.textContent=originalScore;picture.innerHTML=originalChart;caption.textContent=original;return}
  const values=new Map(),field=k===1?"weight":"waist";
  if(k<3){
   for(const m of state.measurements||[])if(Number(m[field])>0&&Date.parse(m.date+"T12:00:00")>=cut)values.set(m.date,+m[field]);
  }else{
   for(const s of ss){
    const count=s.exercises.flatMap(e=>e.sets||[]).filter(t=>t.done&&Number(t.reps)>0).length;
    if(count)values.set(s.date,(values.get(s.date)||0)+(k===3?count:1))
   }
  }
  const pts=[...values].sort(([a],[b])=>a.localeCompare(b)).map(([date,value])=>({date,value}));
  if(k===4){let total=0;for(const pt of pts)pt.value=total+=pt.value}
  const suffix=[""," lb"," in"," sets"," workouts"][k];
  score.textContent=pts.length?(k===3?sum(pts.map(p=>p.value)):pts.at(-1).value)+suffix:"—";
  caption.textContent=k===3?"Total working sets · Chart shows sets per training day":k===4?"Cumulative strength sessions · Weekly goal "+goal():"Latest reading in this period";
  picture.innerHTML=chart(pts)
 };
 const more=node('<details class="ed ed-card"><summary>Detailed trends and history</summary></details>');
 const shortcuts=d.querySelector("[data-destination=Strength]")?.parentElement;
 review.remove();while(d.firstChild)more.append(d.firstChild);
 d.append(panel,weekly(review));const lp=liftPanel(ss,assessed);if(lp)d.append(lp);
 const previousMap=atlas(ss,names,gs);
 const map=muscleFeature(()=>window.DeltaMuscle?.progress(ss,gs,range))||previousMap;
 if(map!==previousMap){previousMap.querySelector("summary").textContent="Performance & balance details";map.append(previousMap)}
 d.append(map,review,more);if(shortcuts){
  d.append(shortcuts);shortcuts.querySelector('[data-destination=Muscles]')?.addEventListener('click',e=>{e.stopImmediatePropagation();map.open=true;map.scrollIntoView({block:'start'})})
 }
 const old=more.querySelector("#fo-anatomy-file");
 if(old){old.closest(".fo-card")?.querySelector(".fo-toggle")?.remove();old.parentElement.parentElement.remove()}
}
function body(root,history){
 const head=root.querySelector(".dl11-body-head");head.querySelector("h2").textContent="Body trends";
 const box=node('<section class="ed"><select aria-label="Body time range"><option value="28">4 weeks</option><option selected value="56">8 weeks</option><option value="84">12 weeks</option><option value="0">All time</option></select><div></div></section>');
 const sel=box.querySelector("select");
 function draw(){
  box.querySelector("div").innerHTML=["weight","waist"].map((k,i)=>{
   const values=history(k).filter(r=>r.value>0&&(!+sel.value||r.date>=date(1-Number(sel.value))));
   const a=[...new Map(values.map(r=>[r.date,r])).values()],unit=i?" in":" lb";
   return row(i?"Waist":"Weight",a.length?a.at(-1).value+unit+(a.length>1?' <span class="ed-orange">'+delta(a.at(-1).value-a[0].value)+unit+'</span>':""):"—")+chart(a,"",i?"var(--accent)":"currentColor")
  }).join("")
 }
 head.after(box);sel.onchange=draw;draw();
 root.querySelectorAll(".dl101-panel").forEach(p=>{if(/^(Weight|Waist) trend$/.test(p.querySelector("h3")?.textContent))p.hidden=true})
}
function settings(settings){
 const app=document.querySelector("#app"),backup=app.querySelector(".sl82-backup"),profiles=Object.keys(state.exerciseSetupNotes||{});
 const panel=node(`<section class="ed"><h1>Settings</h1><div class="ed-card"><label>Display name<input id="ed-name" placeholder="Your name" maxlength="32" value="${esc(read("name"))}"></label><small>${esc(state.cardioGoal||"Choose a goal in Preferences")}</small></div><h2>Training</h2><label class="ed-row">Weekly goal<select id="ed-goal">${Array.from({length:7},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' sessions</option>').join("")}</select></label><details><summary>Equipment profiles</summary>${profiles.map((n,i)=>'<button class="ed-clear" data-profile="'+i+'">'+esc(n)+'</button>').join("")||"<p>Save your first setup from an exercise.</p>"}</details>${row("Units","lb / in")}<h2>Data &amp; privacy</h2>${row("Storage","This device")}${row("Last export started",'<span id="ed-export">'+esc(read("export","No recent export"))+'</span>')}${row("Workouts",state.sessions.length)}${row("Measurements",state.measurements.length)}<div class="ed-switch"><button>Export backup</button><button>Restore backup</button></div><small>Verify the file in Files. Photos stay on this device. Export Fuel separately.</small></section>`);
 settings.before(panel);settings.querySelector("h2").textContent="Preferences";
 panel.querySelector("#ed-name").onchange=e=>write("name",e.target.value.trim());
 const sel=panel.querySelector("#ed-goal");sel.value=goal();sel.onchange=()=>write("goal",sel.value);
 panel.querySelectorAll("[data-profile]").forEach(b=>b.onclick=()=>window.delta20OpenNotes(profiles[+b.dataset.profile],()=>{if(page==="backup")render()}));
 const [save,restore]=panel.querySelectorAll(".ed-switch button");
 save.onclick=()=>{backup.querySelector("#sl82-export").click();backup.querySelector("#sl82-status").scrollIntoView({block:"center"})};
 restore.onclick=()=>{const f=backup.querySelector("#sl82-file"),d=f.closest("details");if(d)d.open=true;f.scrollIntoView({block:"center"});f.click()}
}
function exported(){const d=new Date().toLocaleString();write("export",d);const el=document.querySelector("#ed-export");if(el)el.textContent=d}
function library(list,found,q){
 const name="Cable lateral raise";if(q||!found.includes(name))return;
 const info=window.deltaSetupData?.[name];if(!info)return;
 const entry=state.exerciseSetupNotes?.[name],profile=entry?.profiles?.find(p=>p.id===entry.activeId)||entry?.profiles?.[0];
 const panel=node(`<section class="ed"><button type="button" aria-label="Open cable lateral raise guide" class="ed-cable"><span>›</span></button><h2>Cable lateral raise</h2><button class="ed-row"><b>Your setup</b><span>Edit ›</span></button><p>${esc(info.alignment)} · ${esc(info.equipment)}</p>${Object.entries(profile?.settings||{}).filter(([,v])=>v).map(([k,v])=>row(esc(k),esc(v))).join("")}${profile?.notes?"<h3>Your note</h3><p>"+esc(profile.notes)+"</p>":""}<h3>Form cue</h3><p>${esc(info.move)}</p></section>`);
 list.prepend(panel);panel.querySelector(".ed-cable").onclick=()=>list.querySelector('[data-ex="Cable lateral raise"]').click();
 panel.querySelector(".ed-row").onclick=()=>window.delta20OpenNotes(name,()=>{if(list.isConnected)showLibrary()})
}
function fuel(el,x,c,p){
 const summary=el.querySelector(".nf-summary");if(!summary)return;
 const title=el.querySelector(".nf-date-heading h2");if(title)title.textContent="Fuel";
 // Approximate carbohydrate and fat per standard recipe portion. Logged substitutions take priority.
 const recipes=[[64,12],[43,23],[54,20],[78,18],[70,23],[71,21],[80,18],[71,21],[70,21],[24,3],[30,8]];
 const entries=[...(x.extras||[])];let estimated=false;
 x.ids.forEach((id,i)=>{if(!x.done[i])return;
  if(x.actual?.[i])entries.push(x.actual[i]);
  else if(recipes[id]){const [carbs,fat]=recipes[id],scale=x.portions?.[i]||1;entries.push({carbs:carbs*scale,fat:fat*scale});estimated=true}
 });
 const nums=k=>entries.some(e=>e[k]==null)?null:Math.round(sum(entries.map(e=>Number(e[k]))));
 const bar=(name,v,t)=>'<div class="ed-macro"><span>'+name+'</span><progress max="'+t+'" value="'+(v??0)+'"></progress><span>'+(v??"—")+' / '+t+' g</span></div>';
 const panel=node(`<section class="ed"><strong class="ed-score">${Math.round(Math.abs(2200-c)).toLocaleString()}</strong> kcal ${c>2200?"over":"left"}${bar("Protein",Math.round(p),160)+bar("Carbs",nums("carbs"),237)+bar("Fat",nums("fat"),68)}<small>${estimated?"Recipe macros estimated. ":""}${entries.some(e=>e.fat==null||e.carbs==null)?"— indicates missing meal data. ":""}Daily plan · 2,200 kcal</small></section>`);
 const feature=el.querySelector(".nf-feature");summary.before(panel);
 if(feature){panel.after(feature);feature.before(node('<h2 class="ed-next">Next meal</h2>'));const swap=feature.querySelector('[data-act^="swap:"]');if(swap){swap.textContent="Swap meal";swap.parentElement.prepend(swap)}}
 const more=node('<details class="ed"><summary>Daily totals</summary></details>');summary.before(more);more.append(summary)
}
function review(dialog,block,groups,choices,result){
 const improved=[];
 for(const [n,entries] of series(block)){
  const list=comparable(entries),gain=list.at(-1).total-list[0].total;
  if(list.length>=2&&gain>0)improved.push(esc(n)+" +"+gain+" reps");
 }
 const up=groups.get("up"),steady=groups.get("steady"),down=groups.get("down");
 const card=node(`<section class="ed"><p>${block.length} / 16 workouts</p><progress max="16" value="${block.length}"></progress><h2>${block.length<16?"Review in progress":down.length>=2?"Check recovery":"Keep your rotation"}</h2><p>${up.length} improving · ${steady.length} steady · ${down.length} declining</p></section>`);
 dialog.querySelector("h2").after(card);
 if(improved.length)card.append(node('<p>Rep gains at matching loads · '+improved.join(" · ")+'</p>'));
 const details=node('<details class="ed"><summary>Review evidence</summary></details>');
 while(card.nextElementSibling&&card.nextElementSibling!==dialog.lastElementChild)details.append(card.nextElementSibling);
 card.after(details);
 const coach=node(`<section class="ed"><h3>Delta Coach</h3>${row("Continue",up.length?esc(up[0])+" is improving.":"Log comparable sets.")}${row("Focus",steady.length?"Build clean reps on "+esc(steady[0])+".":"Keep your effort consistent.")}${row("Monitor",down.length?"Review rest and form on "+esc(down[0])+".":"Track how recovered you feel.")}</section>`);
 choices.classList.add("ed-switch");
 choices.addEventListener("click",e=>{if(e.target.textContent==="Fresh"&&steady.length&&!down.length)result.textContent="Continue the rotation. Add a rep where form and effort allow. Increase weight only after reaching the top of the range on every set.";if(e.target.textContent==="Fatigued"&&down.length<2)result.textContent="Allow extra recovery before your next hard session. Reassess effort before adding load."});
 requestAnimationFrame(()=>{if(dialog.open){result.after(coach);if(block.length===16){
 const b=node('<button class="ed-action">View next block</button>');coach.append(b);
 b.onclick=()=>{b.replaceWith(node('<section><h3>Next rotation</h3>'+PROGRAMS.map((_,i)=>row("Day "+(i+1),esc(PROGRAMS[(day+i)%PROGRAMS.length].short))).join("")+"<p>Repeat this sequence through 16 qualifying sessions. Reassess recovery before increasing loads.</p></section>"))}
 }}})
}
const api={home,start,time,stop,work,recap,overview,body,settings,exported,library,fuel,review};
window.Edition=Object.fromEntries(Object.entries(api).map(([k,fn])=>[k,(...args)=>{try{return fn(...args)}catch(err){console.error("Delta Lab "+k,err)}}]));
})();

// Preparation stays in memory, outside the session clock and training draft.
function mountPrepare(screen,program,dayIndex){
 const start=screen.querySelector('#dl11-start');
 const moves={
 march:['Easy march','Stand tall. Alternate knees and swing your arms at a conversational pace.'],
 arms:['Arm circles','Start small. Gradually widen the circles and reverse halfway.'],
 reach:['Standing reaches','Reach one arm overhead with a gentle side bend. Alternate sides.'],
 halo:['Light kettlebell halo','Hold the horns with both hands. Slowly circle your head, ribs down. Reverse after each rep. Use empty hands if preferred.'],
 cat:['Cat–cow','On hands and knees, gently round and release your back with each breath.'],
 book:['Open book','Lie on your side, knees stacked. Rotate the top arm open. Switch sides halfway.'],
 blade:['Scapular push-up','On all fours, keep elbows straight. Let your shoulder blades draw together, then press the floor away.'],
 push:['Kneeling push-up','Keep a straight line from knees to shoulders. Do 3–5 easy reps, then rest.'],
 bird:['Bird dog','From hands and knees, extend opposite arm and leg. Keep hips level. Alternate slowly.'],
 prone:['Prone Y–T–W','Lie face down, neck relaxed. Lift your arms slightly in a Y, then T, then bend elbows into a W.'],
 row:['Standing elbow pulls','Reach forward at chest height. Draw elbows to your sides and slowly release.'],
 ankle:['Ankle rocks','In a staggered stance, gently move the front knee over the toes. Heel stays down. Switch halfway.'],
 squat:['Bodyweight squat','Sit down between your hips. Keep heels grounded and stand smoothly.'],
 lunge:['Reverse step','Step back into a shallow lunge. Press through the front foot to return. Alternate sides.'],
 goblet:['Light goblet squat','Hold a light kettlebell at your chest or clasp your hands. Do 4–6 comfortable squats, then rest.'],
 hinge:['Hip hinge','Soften knees and send hips back with a long spine. Squeeze glutes to stand.'],
 bridge:['Glute bridge','Lie on your back with knees bent. Press through feet to lift hips without arching your back.'],
 dead:['Kettlebell deadlift','Hinge and bend knees to reach a light bell between your feet. Stand tall, then lower slowly. Use an unloaded hinge if needed.'],
 ball:['Medicine ball reach','Hold a light ball near your chest. Reach forward and draw it back slowly. Empty hands work too.']
 };
 const routines=['arms halo cat book blade push','reach row cat book bird prone','ankle squat lunge hinge squat goblet','arms ball cat book blade prone','cat bird bridge hinge lunge dead'];
 const keys=routines[dayIndex].split(' ');
 const gear=['Light kettlebell','','Light kettlebell','Light medicine ball','Light kettlebell'][dayIndex];
 const card=document.createElement('section');
 card.className='prep';
 card.innerHTML='<header><strong>Prepare</strong><small>Optional</small></header><p>Mat'+(gear?' · '+gear+' optional':' · Bodyweight')+'</p><div class="dur"></div><button class="begin">Begin warm-up</button>';
 start.before(card);
 let minutes=12;
 const dur=card.querySelector('.dur');
 for(const n of [10,12,15]){
  const b=document.createElement('button');b.textContent=n+' min';
  b.onclick=()=>{minutes=n;for(const el of dur.children)el.setAttribute('aria-pressed',String(el===b))};
  dur.append(b);if(n===minutes)b.click();
 }
 card.querySelector('.begin').onclick=()=>{
  const sequence=['march',...keys], lengths=[minutes===15?3:2,...keys.map((_,i)=>minutes===15||i<(minutes-8)?2:1)];
  const modal=document.createElement('dialog');modal.className='prep';
  document.body.append(modal);
  let index=0,remaining=0,end=0,timer;
  function show(){
   clearInterval(timer);
   const finished=index===sequence.length;
   const move=moves[sequence[index]];
   modal.innerHTML='<header><strong>'+program.short+' · Prepare</strong><button class="exit">Close</button></header><div class="steps">'+sequence.map((_,i)=>'<i class="'+(i<index?'done':i===index?'now':'')+'"></i>').join('')+'</div>'+
   (finished?'<h2 tabindex="-1">Ready to lift?</h2><p>Ease into heavier lifts with lighter practice sets as needed.</p>':
   '<small>Step '+(index+1)+' of 7 · '+lengths[index]+' min</small><h2 tabindex="-1">'+move[0]+'</h2><p>'+move[1]+'</p><div class="clock"><strong></strong><button class="pause">Pause</button></div><small>Keep it easy. Rest as needed during each interval.</small>')+
   '<button class="begin">'+(finished?'Start workout':'Next step')+'</button>'+
   (index?'<button class="prev">Previous step</button>':'')+
   (!finished?'<button class="skip">Skip to workout</button>':'');
   const q=s=>modal.querySelector(s);
   if(!finished){
    const photo=document.createElement('img');
    photo.alt=move[0]+' · example position';
    photo.src='./prepare/'+sequence[index]+'.webp';
    photo.onerror=()=>photo.remove();
    q('h2').before(photo);
   }
   q('h2').focus({preventScroll:true});modal.scrollTop=0;
   const train=()=>{modal.close();start.click()};
   q('.exit').onclick=()=>modal.close();
   q('.begin').onclick=finished?train:()=>{index++;show()};
   if(index)q('.prev').onclick=()=>{index--;show()};
   if(finished)return;
   q('.skip').onclick=train;
   const pause=q('.pause'),clock=q('.clock strong');
   remaining=lengths[index]*60000;
   function tick(){
    remaining=Math.max(0,end-Date.now());
    const s=Math.ceil(remaining/1000);
    clock.textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
    if(!s){clearInterval(timer);pause.disabled=true;pause.textContent='Done';q('.begin').textContent='Continue'}
   }
   function run(){end=Date.now()+remaining;timer=setInterval(tick,200);tick();pause.textContent='Pause'}
   pause.onclick=()=>{if(pause.textContent==='Pause'){clearInterval(timer);tick();if(remaining)pause.textContent='Resume'}else run()};
   run();
  }
  modal.onclose=()=>{clearInterval(timer);modal.remove()};
  modal.showModal();show();
 };
 try{window.DeltaMuscle?.prepare(card,()=>draft,program.short,()=>({minutes,steps:["march",...keys].map(k=>moves[k][0])}))}catch(error){console.warn("Muscle Intelligence unavailable",error)}
}


/* Delta Lab — training data backup and verified restore. */
(()=>{
"use strict";
const DATA_KEY="strength-lab-data-v1";
const DRAFT_KEY="strength-lab-active-draft-v1";
const SNAP_KEY="strength-lab-recovery-snapshot-v1";
const PREFIX="delta-lab-backup";
const BEFORE_RESTORE="delta-lab-before-restore-v1";
const safe=x=>escapeHTML(String(x??""));
function getJSON(k){const v=localStorage.getItem(k);if(v===null)return null;return JSON.parse(v)}
const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
function validNotes(notes){
 if(notes===undefined)return true; // Backups from before 20.0
 if(!record(notes))return false;
 return Object.values(notes).every(entry=>{
  if(!record(entry)||!Array.isArray(entry.profiles)||entry.profiles.length===0)return false;
  const ids=new Set();
  for(const p of entry.profiles){
   if(!record(p)||typeof p.id!=="string"||!p.id.trim()||ids.has(p.id)||
    typeof p.label!=="string"||typeof p.notes!=="string"||!record(p.settings)||
    Object.values(p.settings).some(value=>typeof value!=="string"))return false;
   ids.add(p.id);
  }
  return ids.has(entry.activeId);
 });
}
window.deltaValidSetupNotes=validNotes;
function counts(s){
 const profiles=Object.values(s.exerciseSetupNotes||{}).reduce((count,entry)=>count+(Array.isArray(entry?.profiles)?entry.profiles.length:0),0);
 return {sessions:s.sessions.length,measurements:s.measurements.length,profiles};
}
// Accept numeric strings and blank fields from older releases, including a legacy
// set marked done before its rep count was entered. Preserve the record exactly;
// DeltaProgression.validSet excludes it from progression evidence.
// Require calendar dates and meaningful records before any replacement write.
const nonempty=x=>typeof x==="string"&&x.trim().length>0;
const numeric=x=>(typeof x==="number"||typeof x==="string"&&x.trim()!==""&&/^\+?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x.trim()))&&Number.isFinite(Number(x))&&Number(x)>=0;
const blank=x=>x==null||x==="";
function validDate(date){
 if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const d=new Date(date+"T00:00:00Z");
 return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===date;
}
function validSet(t){
 if(!record(t)||typeof t.done!=="boolean"||!Object.hasOwn(t,"weight")||!Object.hasOwn(t,"reps"))return false;
 return (numeric(t.weight)||blank(t.weight))&&
  (numeric(t.reps)||blank(t.reps))&&(blank(t.rir)||numeric(t.rir));
}
function validExercise(e){
 return record(e)&&nonempty(e.name)&&Array.isArray(e.sets)&&e.sets.length>0&&e.sets.every(validSet)&&
  (e.range==null||typeof e.range==="string"&&!/[<>]/.test(e.range))&&
  (e.equipmentId==null||typeof e.equipmentId==="string"||numeric(e.equipmentId));
}
function validCardio(x){
 return x==null||record(x)&&nonempty(x.activity)&&numeric(x.duration)&&
  Object.values(x).every(value=>value==null||typeof value==="string"||typeof value==="boolean"||Number.isFinite(value));
}
function validSession(x){
 return record(x)&&validDate(x.date)&&nonempty(x.program)&&
  (Number.isSafeInteger(x.id)||typeof x.id==="string"&&/^[\w.-]+$/.test(x.id))&&
  (x.cardio==null||typeof x.cardio==="boolean")&&validCardio(x.cardioActivity)&&
  Array.isArray(x.exercises)&&x.exercises.length>0&&x.exercises.every(validExercise);
}
function validMeasurement(m){
 if(!record(m)||!validDate(m.date))return false;
 const values=["weight","waist","sleep","chest","hips","arm","thigh"].map(field=>m[field]).filter(v=>!blank(v));
 return values.length>0&&values.every(numeric);
}
function validState(s){
 return record(s)&&Array.isArray(s.sessions)&&s.sessions.every(validSession)&&
  Array.isArray(s.measurements)&&s.measurements.every(validMeasurement)&&validNotes(s.exerciseSetupNotes)&&
  (s.cardioGoal==null||typeof s.cardioGoal==="string")&&
  (s.progression===undefined||record(s.progression)&&Object.values(s.progression).every(x=>
   record(x)&&(numeric(x.weight)||blank(x.weight))&&(numeric(x.reps)||blank(x.reps))&&(numeric(x.weight)||numeric(x.reps))&&(x.updated==null||validDate(x.updated)||typeof x.updated==="string"&&/^\d{4}-\d{2}-\d{2}T/.test(x.updated)&&Number.isFinite(Date.parse(x.updated)))));
}
function validDraft(x){
 return x===null||record(x)&&(x.version===undefined||x.version===1)&&Number.isInteger(x.day)&&
  x.day>=0&&x.day<PROGRAMS.length&&Array.isArray(x.exercises)&&x.exercises.length>0&&
  x.exercises.every(validExercise)&&(x.cardio==null||typeof x.cardio==="boolean")&&validCardio(x.cardioEntry);
}
// Export must never use restore validation as a gate. Read storage, not the
// in-memory state (which older releases can normalize on startup).
const trainingKeys=[DATA_KEY,DRAFT_KEY,SNAP_KEY];
function recovery(includeAll=true){
 const keys=new Set(trainingKeys);
 if(includeAll){
  keys.add(BEFORE_RESTORE);keys.add("delta-lab-pre-update-checkpoint");
  for(let i=0;i<localStorage.length;i++){
   const k=localStorage.key(i);
   if(k&&/^(strength-lab-|delta-)/.test(k))keys.add(k);
  }
 }
 const storage=Object.fromEntries([...keys].map(k=>[k,localStorage.getItem(k)]));
 return {format:"delta-lab-recovery",version:1,exportedAt:new Date().toISOString(),storage};
}
function diagnostics(saved,draft,snapshot){
 const fields=[];
 if(!record(saved))return ["training data"];
 if(!Array.isArray(saved.sessions))fields.push("workouts");
 else saved.sessions.forEach((x,i)=>{if(!validSession(x))fields.push("workout "+(i+1))});
 if(!Array.isArray(saved.measurements))fields.push("measurements");
 else saved.measurements.forEach((x,i)=>{if(!validMeasurement(x))fields.push("measurement "+(i+1))});
 if(!validNotes(saved.exerciseSetupNotes))fields.push("equipment profiles");
 if(!validState(saved)&&!fields.length)fields.push("training preferences or progression");
 if(!validDraft(draft))fields.push("active draft");
 if(!validDraft(snapshot))fields.push("recovery snapshot");
 return fields;
}
function build(){
 const raw=localStorage.getItem(DATA_KEY);
 const saved=raw===null?{sessions:[],measurements:[]}:JSON.parse(raw);
 if(!record(saved)||!Array.isArray(saved.sessions)||!Array.isArray(saved.measurements))throw Error("Training storage has an unexpected format.");
 const draft=getJSON(DRAFT_KEY),snapshot=getJSON(SNAP_KEY);
 const warnings=diagnostics(saved,draft,snapshot);
 // Even unusual legacy records are exported unchanged. Warnings only guide restore.
 return {format:"delta-lab-backup",version:2,exportedAt:new Date().toISOString(),data:saved,activeDraft:draft,recoverySnapshot:snapshot,...(warnings.length?{compatibilityWarnings:warnings}:{})};
}
window.deltaTrainingRecovery=()=>recovery(false);
window.deltaTrainingBackup=build;
function downloadFile(obj,name){const blob=new Blob([JSON.stringify(obj,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
function validate(x){
 let data,draft=null,snapshot=null,kind;
 if(!record(x))throw Error("Choose a Delta Lab training backup.");
 if(x.format==="delta-lab-recovery")throw Error("This is a raw recovery export. Keep it safe; it is not an automatic restore file.");
 if(x.format===PREFIX&&x.version===2){
  data=x.data;draft=x.activeDraft??null;snapshot=x.recoverySnapshot??null;kind="Delta Lab full backup";
 }else{
  // A broken or future envelope must never fall back to the legacy path.
  if(["format","version","data","activeDraft","recoverySnapshot"].some(k=>Object.hasOwn(x,k)))throw Error("This backup format or version is unsupported.");
  data=x;kind="Legacy Strength Lab backup";
 }
 const issues=diagnostics(data,draft,snapshot);
 if(issues.length)throw Error("This backup needs review before restoring ("+issues.slice(0,5).join(", ")+(issues.length>5?", and "+(issues.length-5)+" more":"")+"). Nothing was changed. Keep your backup.");
 const n=counts(data);
 if(!n.sessions&&!n.measurements&&!n.profiles&&!draft&&!snapshot&&!Object.keys(data.progression||{}).length&&!data.cardioGoal)throw Error("The selected backup contains no training data.");
 return {data,draft,snapshot,kind};
}
function tally(n,unit){return n+" "+unit+(n===1?"":"s")}
function summary(n){
 return [tally(n.sessions,"workout"),tally(n.measurements,"measurement"),tally(n.profiles,"equipment profile")].join(" · ");
}
function draftInfo(d){
 if(!d)return "No unfinished workout";
 const logged=d.exercises.flatMap(e=>e.sets).filter(s=>s.done).length;
 return logged||d.cardio?"Workout in progress · "+tally(logged,"set")+" logged":"No sets logged in the current draft";
}
function copyTime(iso){
 const d=new Date(iso);
 return Number.isFinite(+d)?d.toLocaleString(undefined,{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}):"Time unavailable";
}
function backupViewEnhanced(){
 const current=counts(state);
 document.querySelector("#app").innerHTML='<section class="card sl82-backup"><div class="eyebrow">DATA PROTECTION</div><h2>Back up your training</h2><p>Save a copy in Files before removing the app, clearing Safari data or changing phones.</p><div class="sl82-count"><strong>'+current.sessions+'</strong><span>Workouts</span><strong>'+current.measurements+'</strong><span>Measurements</span><strong>'+current.profiles+'</strong><span>Profiles</span></div><button type="button" class="primary full" id="sl82-export">Download full backup (.json)</button><p class="note" id="sl82-status" role="status">Includes training, measurements, targets, notes, equipment profiles, confirmed program reviews and workout drafts. Export nutrition separately. Progress photos stay on this device.</p><details><summary>Emergency recovery export</summary><p class="note">Saves original local storage values, including legacy records, nutrition logs and checkpoints, even when a record cannot be parsed. Keep this private. It is not an automatic restore file and does not include IndexedDB photos.</p><button type="button" id="sl82-recovery">Download raw recovery (.json)</button></details><details><summary>Restore from a backup</summary><p class="note">Restoring replaces workouts, measurements, saved profiles and unfinished sets. We save a local copy before replacing data and request a safety download. Nutrition logs and photos are unaffected.</p><label for="sl82-file">Choose JSON backup</label><input type="file" id="sl82-file" accept=".json,application/json"><div id="sl82-preview" role="status"></div><button type="button" class="primary full" id="sl82-restore" disabled>Restore selected backup</button></details><details><summary>Export workouts as CSV</summary><p class="note">CSV is for spreadsheets only. Use the full JSON backup to restore your app.</p><button type="button" id="sl82-csv">Download CSV</button></details></section>';
 const status=document.querySelector("#sl82-status"),restoreButton=document.querySelector("#sl82-restore"),preview=document.querySelector("#sl82-preview"),file=document.querySelector("#sl82-file");
 let pending=null;const settings=document.createElement("section");settings.className="card dl14-settings";settings.innerHTML='<h2>Settings</h2><p class="dl11-kicker">PREFERENCES</p><p class="dl4-version">App version 21.3.1</p><div class="dl4-status" role="status" id="dl4-offline">Checking offline access…</div><label for="dl14-theme">Appearance</label><select id="dl14-theme"><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select><p>Motion follows your device accessibility settings.</p><p class="dl11-kicker">TRAINING</p><label for="dl15-goal">Fitness goal</label><select id="dl15-goal"></select><p class="dl11-kicker">ABOUT</p><button type="button" id="dl14-update">Check for updates</button>';document.querySelector("#app").prepend(settings);const goal=settings.querySelector("#dl15-goal");for(const g of ["","Build muscle and lose fat","Build muscle","Lose body fat","Improve endurance","General fitness"]){const o=document.createElement("option");o.value=g;o.textContent=g||"Choose goal";goal.append(o)}goal.value=state.cardioGoal||"";goal.onchange=()=>{const old=state.cardioGoal;state.cardioGoal=goal.value;try{save()}catch{state.cardioGoal=old;goal.value=old||"";alert("Could not save goal")}};const theme=settings.querySelector("#dl14-theme");theme.value=localStorage.getItem("delta-precision-theme")||"dark";theme.onchange=()=>{try{localStorage.setItem("delta-precision-theme",theme.value);document.documentElement.dataset.precisionTheme=theme.value}catch{alert("Could not save appearance.")}};settings.querySelector("#dl14-update").onclick=()=>document.querySelector("#refresh-app")?.click();
 window.Edition?.settings(settings);window.deltaOfflineStatus?.(settings.querySelector("#dl4-offline"));
 for(const [key,title,filename] of [
  [BEFORE_RESTORE,"Before your last restore","delta-lab-before-restore.json"],
  ["delta-lab-before-21","Before Delta Lab 21","delta-lab-before-21.json"],
  ["delta-lab-pre-update-checkpoint","Local update checkpoint","delta-lab-update-checkpoint.json"]
 ]){
  try{
   const cp=getJSON(key);if(!cp)continue;
   const box=document.createElement("details");
   let info="Original checkpoint · recovery copy";
   try{const v=validate(cp);info=summary(counts(v.data))+" · "+draftInfo(v.draft||v.snapshot)}catch{}
   box.innerHTML="<summary>"+title+"</summary><p>"+safe(copyTime(cp.exportedAt))+"</p><p>"+safe(info)+"</p><button type=button>Download checkpoint</button>";
   box.querySelector("button").onclick=()=>downloadFile(cp,filename);
   document.querySelector(".sl82-backup").append(box);
  }catch(e){status.textContent=title+" could not be verified. Your regular backup remains available."}
 }
 function downloadRecovery(){
  try{downloadFile(recovery(),"delta-lab-recovery-"+today()+".json");status.textContent="Raw recovery download started. All original local storage values are included. Save the file privately in Files; no records were changed."}
  catch(e){status.textContent="Recovery download failed: "+e.message+". Do not clear or reinstall the app."}
 }
 document.querySelector("#sl82-recovery").onclick=downloadRecovery;
 document.querySelector("#sl82-export").onclick=()=>{
  let b;try{b=build()}catch{downloadRecovery();return}
  try{
   downloadFile(b,PREFIX+"-"+today()+".json");window.Edition?.exported();
   status.textContent="Backup download started. "+(b.compatibilityWarnings?.length?"All records were exported unchanged. Some legacy fields need review before restore; also save an emergency recovery copy. ":"")+"Open Files and verify the JSON is saved before removing or reinstalling anything.";
  }catch(e){status.textContent="Backup download failed: "+e.message+". Try emergency recovery export."}
 };
 document.querySelector("#sl82-csv").onclick=()=>{const rows=[["date","program","exercise","set","weight_lb","reps","rir","done"]];state.sessions.forEach(s=>(s.exercises||[]).forEach(x=>(x.sets||[]).forEach((t,i)=>rows.push([s.date,s.program,x.name,i+1,t.weight,t.reps,t.rir,t.done]))));const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"})),a=document.createElement("a");a.href=url;a.download="delta-lab-workouts-"+today()+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)};
 let fileVersion=0;
 file.onchange=async()=>{
  const version=++fileVersion;
  pending=null;restoreButton.disabled=true;preview.textContent="";
  const f=file.files?.[0];if(!f)return;
  if(f.size>30*1024*1024){preview.textContent="File is too large to inspect safely.";return}
  try{
   const text=await f.text();
   if(version!==fileVersion)return;
   pending=validate(JSON.parse(text));const n=counts(pending.data);
   preview.innerHTML='<p><strong>'+safe(pending.kind)+'</strong></p><p>'+summary(n)+'</p><p>'+draftInfo(pending.draft||pending.snapshot)+'</p><p class="note">This replaces your current records.</p><p>'+summary(current)+'</p>';
   restoreButton.disabled=false;
  }catch(e){if(version===fileVersion)preview.textContent=e.message}
 };
 restoreButton.onclick=()=>{
  if(!pending||window.deltaRestoreInProgress)return;
  try{
   // Take a verified safety copy even if this is the user's first workout.
   const keys=[DATA_KEY,DRAFT_KEY,SNAP_KEY];
   const original=keys.map(k=>[k,localStorage.getItem(k)]);
   const before=build(),oldCounts=counts(before.data),n=counts(pending.data);
   const question="Replace your current training data?\n\nOn this device\n"+summary(oldCounts)+"\n"+draftInfo(before.activeDraft||before.recoverySnapshot)+"\n\nFrom the file\n"+summary(n)+"\n"+draftInfo(pending.draft||pending.snapshot)+"\n\nThis replaces your targets and unfinished workout too.";
   if(!confirm(question))return;
   if(original.some(([k,v])=>localStorage.getItem(k)!==v))throw Error("Data changed during confirmation. Check your latest records and try again.");
   const keepCopy=original.some(([,value])=>value!==null);
   const changes=[[DATA_KEY,JSON.stringify(pending.data)],[DRAFT_KEY,pending.draft?JSON.stringify(pending.draft):null],[SNAP_KEY,pending.snapshot?JSON.stringify(pending.snapshot):null]];
   const old=keepCopy?[[BEFORE_RESTORE,localStorage.getItem(BEFORE_RESTORE)],...original]:original;
   const write=([k,v])=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v);
   window.deltaRestoreInProgress=true;
   try{
    if(keepCopy){
     // iOS can interrupt a download during reload. Keep a separately verified copy.
     const copy=JSON.stringify(before);
     try{
      localStorage.setItem(BEFORE_RESTORE,copy);
      if(localStorage.getItem(BEFORE_RESTORE)!==copy)throw Error("Safety copy verification failed.");
     }catch{throw Error("Could not save a safety copy. Check available device storage before restoring.")}
     downloadFile(before,"delta-lab-before-restore-"+today()+".json");
    }
    for(const change of changes)write(change);
    for(const [k,v] of changes)if(localStorage.getItem(k)!==v)throw Error("Restore verification failed");
   }catch(e){
    // Revert in reverse order to free space used by completed writes first.
    for(const prior of old.reverse()){try{write(prior)}catch{}}
    const restored=old.every(([k,v])=>localStorage.getItem(k)===v);
    if(restored)window.deltaRestoreInProgress=false;
    throw restored?e:Error("Could not recover every previous record. Keep your safety download and reopen the app.");
   }
   state=pending.data;
   try{sessionStorage.removeItem("delta11-position")}catch{}
   alert(keepCopy?"Backup restored. Your previous training data is available in Settings under “Before your last restore”.":"Backup restored. Delta Lab will reload to apply it.");
   location.reload();
  }catch(e){alert("Restore did not complete: "+e.message)}
 };

}
backupView=backupViewEnhanced;
if(page==="backup")render();
})();

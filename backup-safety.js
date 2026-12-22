/* Delta Lab 8.4 — verified full local backup and cautious restore. */
(()=>{
"use strict";
const DATA_KEY="strength-lab-data-v1";
const DRAFT_KEY="strength-lab-active-draft-v1";
const SNAP_KEY="strength-lab-recovery-snapshot-v1";
const PREFIX="delta-lab-backup";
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
function validExercise(e){return record(e)&&typeof e.name==="string"&&Array.isArray(e.sets)&&e.sets.every(record)}
function validState(s){return record(s)&&Array.isArray(s.sessions)&&Array.isArray(s.measurements)&&s.measurements.every(record)&&validNotes(s.exerciseSetupNotes)&&s.sessions.every(x=>record(x)&&Array.isArray(x.exercises)&&x.exercises.every(validExercise))}
function validDraft(x){return x===null||(record(x)&&Number.isInteger(x.day)&&x.day>=0&&x.day<PROGRAMS.length&&Array.isArray(x.exercises)&&x.exercises.length>0&&x.exercises.every(e=>validExercise(e)&&e.sets.length>0))}
function build(){
 const raw=localStorage.getItem(DATA_KEY);
 const saved=raw===null?{sessions:[],measurements:[]}:JSON.parse(raw);
 if(!validState(saved))throw Error("Stored training data or equipment profiles are unreadable. Nothing was exported.");
 const draft=getJSON(DRAFT_KEY),snapshot=getJSON(SNAP_KEY);
 if(!validDraft(draft)||!validDraft(snapshot))throw Error("Unfinished workout data could not be verified.");
 return {format:"delta-lab-backup",version:2,exportedAt:new Date().toISOString(),data:saved,activeDraft:draft,recoverySnapshot:snapshot};
}
window.deltaTrainingBackup=build;
function downloadFile(obj,name){const blob=new Blob([JSON.stringify(obj,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
function validate(x){let data,draft=null,snapshot=null,kind;if(x&&x.format==="delta-lab-backup"&&x.version===2){data=x.data;draft=x.activeDraft??null;snapshot=x.recoverySnapshot??null;kind="Delta Lab full backup"}else{data=x;kind="Legacy Strength Lab backup"}if(!validState(data)||!validDraft(draft)||!validDraft(snapshot))throw Error("This file is not a valid Delta Lab / Strength Lab backup.");return {data,draft,snapshot,kind}}
function backupViewEnhanced(){
 const current=counts(state);
 document.querySelector("#app").innerHTML='<section class="card sl82-backup"><div class="eyebrow">DATA PROTECTION</div><h2>Back up your training</h2><p>Your workouts stay on this iPhone. Export a backup before removing the Home Screen app, clearing Safari data, or changing phones.</p><div class="sl82-count"><strong>'+current.sessions+'</strong><span>saved workouts</span><strong>'+current.measurements+'</strong><span>measurements</span></div><button type="button" class="primary full" id="sl82-export">Download full backup (.json)</button><p class="note" id="sl82-status" role="status">Includes workouts, measurements, progression, exercise notes, equipment profiles and recoverable drafts. Export nutrition separately. Progress photos stay on this device. Verify your backup in Files before reinstalling.</p><details><summary>Restore from a backup</summary><p class="note">Restoring replaces workouts, measurements, saved profiles and unfinished sets. We request a safety download first. Nutrition logs and photos are unaffected.</p><label for="sl82-file">Choose JSON backup</label><input type="file" id="sl82-file" accept=".json,application/json"><div id="sl82-preview" role="status"></div><button type="button" class="primary full" id="sl82-restore" disabled>Restore selected backup</button></details><details><summary>Export workouts as CSV</summary><p class="note">CSV is for spreadsheets only. Use the full JSON backup to restore your app.</p><button type="button" id="sl82-csv">Download CSV</button></details></section>';
 const status=document.querySelector("#sl82-status"),restoreButton=document.querySelector("#sl82-restore"),preview=document.querySelector("#sl82-preview"),file=document.querySelector("#sl82-file");
 let pending=null;const settings=document.createElement("section");settings.className="card dl14-settings";settings.innerHTML='<h2>Settings</h2><p class="dl11-kicker">PREFERENCES</p><p>App version 20.0</p><label for="dl14-theme">Appearance</label><select id="dl14-theme"><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select><p>Motion follows your device accessibility settings.</p><p class="dl11-kicker">TRAINING</p><label for="dl15-goal">Fitness goal</label><select id="dl15-goal"></select><p class="dl11-kicker">ABOUT</p><button type="button" id="dl14-update">Check for updates</button>';document.querySelector("#app").prepend(settings);const goal=settings.querySelector("#dl15-goal");for(const g of ["","Build muscle and lose fat","Build muscle","Lose body fat","Improve endurance","General fitness"]){const o=document.createElement("option");o.value=g;o.textContent=g||"Choose goal";goal.append(o)}goal.value=state.cardioGoal||"";goal.onchange=()=>{const old=state.cardioGoal;state.cardioGoal=goal.value;try{save()}catch{state.cardioGoal=old;goal.value=old||"";alert("Could not save goal")}};const theme=settings.querySelector("#dl14-theme");theme.value=localStorage.getItem("delta-precision-theme")||"dark";theme.onchange=()=>{try{localStorage.setItem("delta-precision-theme",theme.value);document.documentElement.dataset.precisionTheme=theme.value}catch{alert("Could not save appearance.")}};settings.querySelector("#dl14-update").onclick=()=>document.querySelector("#refresh-app")?.click();
 try{const cp=getJSON("delta-lab-pre-update-checkpoint");if(cp){const v=validate(cp),n=counts(v.data),box=document.createElement("details");box.innerHTML="<summary>Local update checkpoint</summary><p>"+n.sessions+" workouts · "+n.measurements+" measurements · "+n.profiles+" equipment profiles · "+safe(cp.exportedAt)+"</p><button type=\"button\">Download checkpoint</button>";box.querySelector("button").onclick=()=>downloadFile(cp,"delta-lab-update-checkpoint.json");document.querySelector(".sl82-backup").append(box)}}catch(e){status.textContent="Local checkpoint could not be verified. Your regular backup remains available."}
 document.querySelector("#sl82-export").onclick=()=>{try{const b=build();downloadFile(b,PREFIX+"-"+today()+".json");status.textContent="Backup download started. Open Files and verify the JSON file is saved before removing or reinstalling anything."}catch(e){status.textContent="Backup failed: "+e.message}};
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
   preview.innerHTML='<p><strong>'+safe(pending.kind)+'</strong></p><p>'+n.sessions+' workouts · '+n.measurements+' measurements · '+n.profiles+' equipment profiles'+(pending.draft||pending.snapshot?" · unfinished workout included":"")+'</p><p class="note">On this device, '+current.sessions+' workouts, '+current.measurements+' measurements and '+current.profiles+' equipment profiles will be replaced.</p>';
   restoreButton.disabled=false;
  }catch(e){if(version===fileVersion)preview.textContent=e.message}
 };
 restoreButton.onclick=()=>{
  if(!pending||window.deltaRestoreInProgress)return;
  try{
   // Take a verified safety copy even if this is the user's first workout.
   const before=build(),oldCounts=counts(before.data),n=counts(pending.data);
   const question="Replace "+oldCounts.sessions+" workouts and "+oldCounts.profiles+" equipment profiles with "+n.sessions+" workouts and "+n.profiles+" profiles? This also replaces measurements and any unfinished workout.";
   if(!confirm(question))return;
   if(localStorage.getItem(DATA_KEY)!==null||before.activeDraft||before.recoverySnapshot)downloadFile(before,"delta-lab-before-restore-"+today()+".json");
   const changes=[[DATA_KEY,JSON.stringify(pending.data)],[DRAFT_KEY,pending.draft?JSON.stringify(pending.draft):null],[SNAP_KEY,pending.snapshot?JSON.stringify(pending.snapshot):null]];
   const old=changes.map(([k])=>[k,localStorage.getItem(k)]);
   const write=([k,v])=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v);
   window.deltaRestoreInProgress=true;
   try{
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
   alert("Backup restored. Delta Lab will reload to apply it. Keep your original backup.");
   location.reload();
  }catch(e){alert("Restore did not complete: "+e.message)}
 };

}
backupView=backupViewEnhanced;
if(page==="backup")render();
})();

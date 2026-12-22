/* Delta Lab 20 — exercise setup & notes. Additive to existing workout state. */
(()=>{
"use strict";
const esc=escapeHTML, key="exerciseSetupNotes";
const getData=name=>window.deltaSetupData?.[name];
const fields=name=>window.deltaSetupFields?.(name)||["Equipment setting","Attachment / grip","Position"];
const profiles=name=>{
 const data=state[key];const rec=data&&Object.hasOwn(data,name)?data[name]:null;
 return Array.isArray(rec?.profiles)?rec.profiles.filter(p=>p&&typeof p.id==="string"&&typeof p.label==="string"): [];
};
const selected=name=>{const list=profiles(name),rec=state[key]?.[name];return list.find(p=>p.id===rec?.activeId)||list[0]||null};
const format=p=>p?Object.entries(p.settings||{}).filter(([,v])=>typeof v==="string"&&v.trim()).map(([k,v])=>k+": "+v).join(" · "):"";
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
const btn=(label,cls,fn)=>{const el=make("button",cls,label);el.type="button";el.onclick=fn;return el};
function commit(name,next,activeId){
 // Do not overwrite malformed existing data. Existing set/draft/recovery keys stay unchanged.
 if(window.deltaRestoreInProgress)throw Error("Wait for the restored workout to reload.");
 const raw=localStorage.getItem(KEY),saved=raw===null?{sessions:[],measurements:[]}:JSON.parse(raw);
 if(!saved||!Array.isArray(saved.sessions)||!Array.isArray(saved.measurements))throw Error("Workout storage could not be verified. Export a backup before continuing.");
 // The app adds an empty progression object to old data on startup.
 // Compare all persisted fields so a note cannot undo a goal or progression edit in another tab.
 const fields=new Set([...Object.keys(saved),...Object.keys(state)]);
 const value=(obj,k)=>k==="progression"&&obj[k]===undefined?{}:obj[k];
 for(const k of fields)if(JSON.stringify(value(saved,k))!==JSON.stringify(value(state,k)))throw Error("Data changed in another app window. Reload before saving this setup.");
 const old=state[key], had=Object.hasOwn(state,key);
 if((old!=null&&(typeof old!=="object"||Array.isArray(old)))||window.deltaValidSetupNotes?.(old)===false)throw Error("Existing profiles could not be read. Export a backup before editing them.");
 const updated={...old};
 if(next.length)updated[name]={profiles:next,activeId};else delete updated[name];
 state[key]=updated;
 try{save();const written=JSON.parse(localStorage.getItem(KEY));if(JSON.stringify(written[key])!==JSON.stringify(updated))throw Error("Save verification failed.");}
 catch(e){if(had)state[key]=old;else delete state[key];throw e}
 document.dispatchEvent(new CustomEvent("delta20notes",{detail:{name}}));
}
function guidance(name){
 const d=getData(name);
 if(!d){const c=window.deltaFormCues?.(name);return c?'<section class="d20-guidance"><h3>Technique</h3><p>'+esc(c.setup)+'</p><p>'+esc(c.path)+'</p><small>General movement-family cues; check the actual equipment and variation.</small></section>':""}
 return '<section class="d20-guidance"><h3>Equipment & setup</h3><p class="d20-equipment">'+esc(d.equipment)+'</p><div class="d20-alignment"><span>Recommended alignment</span><strong>'+esc(d.alignment)+'</strong><small>Adjust for your reach and the equipment.</small></div><div class="d20-cue"><span>Set up</span><p>'+esc(d.setup)+'</p></div><div class="d20-cue"><span>Movement</span><p>'+esc(d.move)+'</p></div><div class="d20-cue"><span>Form check</span><p>'+esc(d.check)+'</p></div></section>';
}
window.delta20Guidance=guidance;
function openNotes(name,onClose,opener=document.activeElement){
 const dialog=make("dialog","d20-sheet d20-notes");
 dialog.setAttribute("aria-label","My setup and notes: "+name);
 const title=make("h2",null,"My setup & notes"),sub=make("p","d20-sub",name),form=make("form","d20-notes-form"),status=make("p","d20-save-status");status.setAttribute("role","status");
 // Avoid opening the iPhone keyboard until a field is intentionally tapped.
 title.tabIndex=-1;title.setAttribute("autofocus","");
 const profileLabel=make("label",null,"Saved equipment profiles"),picker=make("select");profileLabel.append(picker);
 const label=make("label",null,"Gym / machine name"),labelInput=make("input");labelInput.type="text";labelInput.maxLength=100;labelInput.placeholder="e.g. Home gym · cable station 2";label.append(labelInput);
 const settingsBox=make("div","d20-fields"),inputMap=new Map();
 for(const field of fields(name)){const l=make("label",null,field),input=make("input");input.type="text";input.maxLength=120;input.placeholder=/notch|height|pad|setting|angle|stop|seat/i.test(field)?"e.g. notch 4":"Optional";l.append(input);settingsBox.append(l);inputMap.set(field,input);}
 const memo=make("label",null,"Personal notes"),area=make("textarea");area.rows=4;area.maxLength=2000;area.placeholder="What worked? Setup reminders, comfort, technique cues…";memo.append(area);
 const guidanceText=getData(name)?.alignment||"Settings depend on the equipment and variation.";
 const actions=make("div","d20-note-actions"),saveBtn=make("button","d20-primary","Save setup");saveBtn.type="submit";
 let id=null,baseline="",feedbackRevision=0;
 function resetFeedback(){feedbackRevision++;saveBtn.textContent="Save setup";status.textContent=""}
 form.addEventListener("input",resetFeedback);
 function snapshot(){return JSON.stringify([labelInput.value,...[...inputMap.values()].map(x=>x.value),area.value])}
 function dirty(){return snapshot()!==baseline}
 function safeLeave(){return !dirty()||confirm("Discard unsaved setup changes?")}
 function populate(target){const list=profiles(name);picker.replaceChildren();const blank=make("option",null,"+ New equipment profile");blank.value="";picker.append(blank);for(const p of list){const o=make("option",null,p.label||"My setup");o.value=p.id;picker.append(o)}
 const profile=list.find(p=>p.id===target);id=profile?.id||null;picker.value=id||"";labelInput.value=profile?.label||"";for(const [k,input] of inputMap)input.value=String(profile?.settings?.[k]||"");area.value=String(profile?.notes||"");baseline=snapshot();remove.disabled=!id;remove.hidden=!id;profileLabel.hidden=!list.length;resetFeedback();}
 function quit(){if(safeLeave())dialog.close();}
 const remove=btn("Delete profile","d20-danger",()=>{if(!id||!confirm("Delete this saved equipment profile?"))return;try{const next=profiles(name).filter(p=>p.id!==id),active=selected(name)?.id;const remaining=next.some(p=>p.id===active)?active:next.at(-1)?.id||null;commit(name,next,remaining);populate(remaining);status.textContent="Profile deleted."}catch(e){status.textContent=e.message}});
 const cancel=btn("Close","d20-secondary",quit);
 picker.onchange=()=>{const v=picker.value;if(safeLeave())populate(v);else picker.value=id||""};
 form.onsubmit=e=>{e.preventDefault();resetFeedback();
 const list=profiles(name),existing=list.find(p=>p.id===id);
 const notes=area.value.trim(),settings={...existing?.settings,...Object.fromEntries([...inputMap].map(([k,input])=>[k,input.value.trim()]))};
 let label=labelInput.value.trim()||"My setup";
 if(!labelInput.value.trim())for(let n=2;list.some(p=>p.id!==id&&p.label===label);n++)label="My setup "+n;
 if(!labelInput.value.trim()&&!notes&&!Object.values(settings).some(Boolean)){status.textContent="Enter a setting or note before saving.";return}
 const profile={id:id||crypto.randomUUID?.()||String(Date.now())+"-"+Math.random().toString(36).slice(2),label,settings,notes,updatedAt:new Date().toISOString()};
 const next=existing?list.map(p=>p.id===profile.id?profile:p):[...list,profile];
 try{commit(name,next,profile.id);populate(profile.id);status.textContent="Saved on this device. Included in full backups.";saveBtn.textContent="✓ Saved";const revision=feedbackRevision;setTimeout(()=>{if(saveBtn.isConnected&&revision===feedbackRevision)saveBtn.textContent="Save setup"},1600);}
 catch(e){status.textContent="Could not save. "+e.message;}
 };
 actions.append(cancel,saveBtn);
 form.append(profileLabel,label,make("p","d20-note-hint",guidanceText),settingsBox,memo,make("p","d21-profile-tip","Save to use this setup next time. Profiles share the same exercise history and targets."),actions,status,remove);
 dialog.append(title,sub,form);document.body.append(dialog);
 populate(selected(name)?.id||null);
 dialog.addEventListener("cancel",e=>{if(!safeLeave())e.preventDefault()});
 dialog.addEventListener("close",()=>{
  dialog.remove();onClose?.();
  if(opener?.isConnected&&opener!==document.body)opener.focus?.({preventScroll:true});
 },{once:true});
 dialog.showModal();
}
window.delta20OpenNotes=openNotes;
const shortcutRefresh=new WeakMap();
function shortcut(root,name){
 const card=make("button","d20-shortcut");card.type="button";
 const head=make("span","d20-short-head"),heading=make("strong",null,"My setup & notes"),action=make("span","d20-short-action"),summary=make("span","d20-short-summary");
 head.append(heading,action);card.append(head,summary);
 const update=()=>{const p=selected(name);action.textContent=p?"Edit":"Add";card.classList.toggle("has-profile",!!p);summary.textContent=p?[p.label,format(p),p.notes].filter(Boolean).join(" · "):(getData(name)?.alignment||"Save your equipment settings")};
 shortcutRefresh.set(card,update);update();card.onclick=()=>openNotes(name,update,card);
 if(root.id==="dl11-screen"){const row=root.querySelector("#dl11-guide")?.parentElement;row?.after(card);}
 else if(root.matches("dialog")){const guidance=root.querySelector(".d20-guidance");if(guidance)guidance.after(card);else root.append(card);}
 else root.append(card);
 return card;
}
window.delta20MountNotesShortcut=shortcut;
// Refresh any other open view of the same movement (e.g. workout behind form sheet).
document.addEventListener("delta20notes",e=>{const name=e.detail?.name;
 const title=document.querySelector("#dl11-screen .dl11-lift")?.textContent;
 if(title===name)shortcutRefresh.get(document.querySelector("#dl11-screen .d20-shortcut"))?.();
});
const original=showDetail;
showDetail=function(){original();const root=document.querySelector("#exerciseDetail .detail");if(!root)return;
 const name=selectedExercise,d=getData(name),media=root.querySelector(".media-card");
 const desc=root.querySelector(".detail-head .subtle");if(d&&desc)desc.textContent=d.equipment;
 const badge=root.querySelector(".detail-head .eyebrow");if(badge)badge.remove();
 if(!d)for(const line of root.querySelectorAll(".subtle"))if(line.textContent==="Included in your plan")line.textContent="Alternative exercise";
 if(d){for(const card of root.querySelectorAll(":scope > .card")){const h=card.querySelector("h3")?.textContent?.trim();if(["Technique cues","Common mistakes","What good reps look like"].includes(h))card.remove();}
 const section=document.createElement("div");section.innerHTML=guidance(name);const guide=section.firstElementChild;if(media)media.after(guide);else root.prepend(guide);const notes=make("div","d20-library-notes");guide.after(notes);shortcut(notes,name);}
 else {const notes=make("div","d20-library-notes");if(media)media.after(notes);else root.append(notes);shortcut(notes,name);}
};
})();

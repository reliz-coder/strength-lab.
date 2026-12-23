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
window.deltaProgramReview=()=>{
 const saved=state.sessions||[],unique=window.deltaUniqueSessions?window.deltaUniqueSessions(saved):saved;
 const workouts=unique.filter(s=>{const sets=(s.exercises||[]).flatMap(e=>e.sets||[]);return sets.length>0&&sets.filter(t=>t.done&&Number(t.reps)>0).length>=Math.ceil(sets.length/2)}).slice()
 .sort((a,b)=>String(a.date).localeCompare(String(b.date))||Number(a.id)-Number(b.id));
 const length=16,count=workouts.length,lastBlock=count-count%length;
 const complete=lastBlock>0;
 const block=complete?workouts.slice(lastBlock-length,lastBlock):workouts;
 const panel=document.createElement("section");panel.className="review-card";
 const remaining=length-count%length;
 panel.innerHTML='<h2>Program review</h2><progress aria-label="Progress to next review" max="16" value="'+(count&&count%length===0?length:count%length)+'"></progress><p>'+ (count&&count%length===0?"16 of 16 workouts complete · Review ready":count%length+" of 16 workouts complete · Review in "+remaining+" workouts")+'</p>';
 panel.insertAdjacentHTML("beforeend",'<p>Latest qualifying workout: '+esc(workouts.at(-1)?.date||"None")+' · '+(saved.length-count)+' records excluded. Review counts unique workouts with at least half their planned sets logged; history is unchanged.</p>');
 panel.append(button(complete?"View latest review":"Preview review",()=>{
  const dialog=sheet(complete?"Program review":"Review in progress");
  const lifts=window.deltaStrengthAnalyze(block,0).lifts;
  const groups=new Map([["up",[]],["steady",[]],["down",[]],["baseline",[]]]);
  const names=new Set(block.flatMap(s=>s.exercises.filter(e=>e.sets?.some(t=>t.done)).map(e=>e.name+(e.equipmentId?" · "+e.equipmentId:""))));
  for(const lift of lifts){groups.get(lift.status).push(lift.name);names.delete(lift.name)}
  groups.get("baseline").push(...names);
  dialog.insertAdjacentHTML("beforeend",'<p>'+block.length+' saved strength workouts'+(block.length?" · "+esc(block[0].date)+" to "+esc(block.at(-1).date):"")+'</p>');
  for(const [key,title] of [["up","Improving"],["steady","Holding steady"],["down","Declining"],["baseline","More data needed"]]){
   const items=groups.get(key);
   if(items.length)dialog.insertAdjacentHTML("beforeend",'<h3>'+title+'</h3><p>'+items.map(esc).join(" · ")+'</p>');
  }
  dialog.insertAdjacentHTML("beforeend","<h3>How recovered do you feel?</h3>");
  const choices=document.createElement("div"),result=document.createElement("p");
  result.setAttribute("role","status");
  for(const label of ["Fresh","Okay","Fatigued"]){
   const b=button(label,()=>{
    for(const other of choices.children)other.setAttribute("aria-pressed",String(other===b));
    const down=groups.get("down");
    result.textContent=label==="Fatigued"&&down.length>=2?"Consider a lighter rotation. Several lifts declined and you reported fatigue.":down.length?"Review "+down[0]+". Check load, rest and technique before adjusting this exercise.":groups.get("up").length?"Continue this rotation. "+groups.get("up").join(" and ")+" improved.":label==="Fatigued"?"Allow more recovery before your next hard session.":"Continue logging comparable sessions and review your next block.";
   });b.setAttribute("aria-pressed","false");choices.append(b);
  }
  window.Edition?.review(dialog,block,groups,choices,result);dialog.append(choices,result,button("Done",()=>dialog.close()));dialog.showModal();
 },true));
 return panel;
};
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

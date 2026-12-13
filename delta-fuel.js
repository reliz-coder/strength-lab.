/* Delta Fuel 19: pure adaptive calculation, no network or private keys. */
(function(root){
"use strict";
const TARGET={calories:2200,protein:160};
const isnum=v=>typeof v==="number"&&Number.isFinite(v);
const valid=e=>!!e&&typeof e.name==="string"&&e.name.trim().length>0&&e.name.length<=120&&isnum(e.calories)&&e.calories>=0&&e.calories<=10000&&isnum(e.protein)&&e.protein>=0&&e.protein<=1000&&e.protein*4<=e.calories+20&&["manual","chatgpt","ai"].includes(e.source)&&["carbs","fat","low","high"].every(k=>e[k]==null||(isnum(e[k])&&e[k]>=0&&e[k]<=10000))&&(e.low==null||e.low<=e.calories)&&(e.high==null||e.high>=e.calories)&&(!e.notes||(typeof e.notes==="string"&&e.notes.length<=1000));
const portion=(d,i)=>d.portions?.[i]||1;
const planned=(d,R,i)=>({calories:R[d.ids[i]][2]*portion(d,i),protein:R[d.ids[i]][3]*portion(d,i)});
function actual(d,R){let c=0,p=0;d.ids.forEach((id,i)=>{if(!d.done[i])return;let e=d.actual?.[i];let v=valid(e)?e:planned(d,R,i);c+=v.calories;p+=v.protein});for(let e of d.extras||[]){if(valid(e)){c+=e.calories;p+=e.protein}}return {calories:c,protein:p}}
function projected(d,R){const a=actual(d,R);d.ids.forEach((id,i)=>{if(!d.done[i]){let v=planned(d,R,i);a.calories+=v.calories;a.protein+=v.protein}});return a}
function recommend(d,R,eligible=[0,1,2,3,4]){let a=actual(d,R),before=projected(d,R),after={...before},changes=[];let slots=eligible.filter(i=>!d.done[i]&&Number.isInteger(i)&&i>=0&&i<5);let note="Keep your remaining meals balanced. Daily targets are estimates, not hard limits.";
if(!slots.length)return {a,before,after,changes,note:"No eligible remaining meals. Resume your usual plan tomorrow."};
if(a.calories>=TARGET.calories||before.calories>TARGET.calories+500)return {a,before,after,changes,note:"A higher-calorie day is fine. Eat your remaining meals according to hunger and activity; do not skip meals or compensate tomorrow."};
let excess=before.calories-TARGET.calories;
if(excess>100&&before.protein>=TARGET.protein){let cap=Math.min(150,excess);for(let i of slots.slice().reverse()){let old=portion(d,i);if(old!==1)continue;let q=planned(d,R,i);let dc=q.calories*.25,dp=q.protein*.25; if(dc<=cap&&after.protein-dp>=TARGET.protein&&after.calories-dc>=TARGET.calories-100&&(R[d.ids[i]][0]==="s"||q.protein*.75>=30)){changes.push({i,id:d.ids[i],from:1,to:.75,calories:-dc,protein:-dp});after.calories-=dc;after.protein-=dp;cap-=dc}}if(changes.length)note="Optional modest portion adjustment. Keep your meals and eat more if hungry."}
if(!changes.length&&before.protein<TARGET.protein){let best=null;for(let i of slots){let orig=R[d.ids[i]],f=portion(d,i);R.forEach((r,id)=>{if(id===d.ids[i]||r[0]!==orig[0])return;let dc=(r[2]-orig[2])*f,dp=(r[3]-orig[3])*f;if(dp>0&&dc<=75&&(!best||dp>best.protein))best={i,id,from:f,to:f,calories:dc,protein:dp}})}if(best){changes.push(best);after.calories+=best.calories;after.protein+=best.protein;note="Optional higher-protein recipe swap. Keep your usual meal schedule."}else note="Keep the planned meals. If hungry, consider an extra protein-rich food such as Greek yogurt or whey; log it separately."}
return {a,before,after,changes,note}}
function apply(d,rec){let n=JSON.parse(JSON.stringify(d));n.portions=n.portions||[1,1,1,1,1];for(let c of rec.changes){if(n.done[c.i])throw Error("Already logged");n.ids[c.i]=c.id;n.portions[c.i]=c.to}return n}
function validDay(d,R){return d&&Array.isArray(d.ids)&&d.ids.length===5&&d.ids.every(i=>Number.isInteger(i)&&R[i])&&Array.isArray(d.done)&&d.done.length===5&&d.done.every(v=>typeof v==="boolean")&&(!d.portions||(Array.isArray(d.portions)&&d.portions.length===5&&d.portions.every(v=>[.5,.75,1,1.25,1.5,2].includes(v))))&&(!d.actual||(typeof d.actual==="object"&&!Array.isArray(d.actual)&&Object.entries(d.actual).every(([k,v])=>/^[0-4]$/.test(k)&&d.done[+k]&&valid(v))))&&(!d.extras||(Array.isArray(d.extras)&&d.extras.length<=100&&d.extras.every(valid)))}
root.DeltaFuel={TARGET,valid,validDay,actual,projected,recommend,apply};
})(globalThis);
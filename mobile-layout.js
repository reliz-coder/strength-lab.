/* Geometry shared by the set editor, note sheet and the two rest timer sizes. */
(()=>{
 "use strict";
 const root=document.documentElement, viewport=window.visualViewport;
 const nav=document.getElementById("nav"),main=document.querySelector("main");
 const timer=document.getElementById("sl62-float");
 let queued=false;
 function px(key,value){
  const v=Math.max(0,Math.ceil(value))+"px";
  if(root.style.getPropertyValue(key)!==v)root.style.setProperty(key,v);
 }
 function sync(){
  queued=false;
  const height=root.clientHeight, field=document.activeElement;
  const editing=field?.matches?.('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=file])');
  const seen=viewport?.height||height,top=viewport?.offsetTop||0;
  const keyboard=!!editing&&(!viewport||Math.abs(viewport.scale-1)<.03)&&height-seen>80;
  root.classList.toggle("dl-keyboard",keyboard);
  const navHeight=nav.getBoundingClientRect().height;
  const restHeight=timer?.getBoundingClientRect().height||0;
  px("--dl-nav-height",navHeight);
  px("--dl-dock-height",keyboard?0:navHeight+restHeight);
  px("--dl-kb-height",keyboard?height-seen:0);
  px("--dl-kb-bottom",keyboard?height-top-seen:0);
  px("--dl-viewport",keyboard?seen:height);
  if(!keyboard)return;
  const modal=field.closest("dialog"),scroller=modal||field.closest("#dl-nutrition")||main;
  const bounds=scroller.getBoundingClientRect(),rect=field.getBoundingClientRect();
  const footer=modal?.querySelector(".d20-note-actions");
  const limit=Math.min(top+seen,bounds.bottom,footer?.getBoundingClientRect().top??Infinity)-10;
  const start=Math.max(top,bounds.top)+10;
  if(rect.bottom>limit)scroller.scrollTop+=Math.min(rect.top-start,rect.bottom-limit);
  else if(rect.top<start)scroller.scrollTop+=rect.top-start;
 }
 function schedule(){
  if(!queued){queued=true;requestAnimationFrame(sync)}
 }
 if(window.ResizeObserver){
  const observer=new ResizeObserver(schedule);
  for(const node of [nav,timer,root])if(node)observer.observe(node);
 }
 for(const name of ['resize','scroll'])viewport?.addEventListener(name,schedule,{passive:true});
 for(const name of ['resize','pageshow','focusin','focusout'])window.addEventListener(name,schedule,{passive:true});
 sync();
})();

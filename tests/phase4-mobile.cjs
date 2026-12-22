/* Run with node tests/phase4-mobile.cjs. Deterministic viewport events, no real phone. */
const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
const props=new Map(),scheduled=new Set(),events={},viewEvents={};
let resize,keyboard=false,navHeight=97.1875,barHeight=0;
const root={clientHeight:844,style:{getPropertyValue:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)},
 classList:{toggle:(k,v)=>{if(k==="dl-keyboard")keyboard=v}}};
const viewport={height:844,offsetTop:0,scale:1,addEventListener:(k,v)=>viewEvents[k]=v};
const nav={getBoundingClientRect:()=>({height:navHeight})},timer={getBoundingClientRect:()=>({height:barHeight})};
const main={scrollTop:0,getBoundingClientRect:()=>({top:0,bottom:844})};
const window={visualViewport:viewport,addEventListener:(k,v)=>events[k]=v,ResizeObserver:class{
 constructor(fn){resize=fn}
 observe(node){assert([root,nav,timer].includes(node))}
}};
const document={documentElement:root,querySelector:q=>q==="main"?main:null,getElementById:id=>id==="nav"?nav:timer,activeElement:null};
vm.runInNewContext(fs.readFileSync("mobile-layout.js","utf8"),{
 window,document,ResizeObserver:window.ResizeObserver,requestAnimationFrame:fn=>scheduled.add(fn)
});
function step(){for(const fn of scheduled)fn();scheduled.clear()}
assert.equal(props.get("--dl-dock-height"),"98px");
barHeight=124.14;resize();step();assert.equal(props.get("--dl-dock-height"),"222px");
barHeight=65;navHeight=84;root.clientHeight=390;viewport.height=390;resize();step();
assert.equal(props.get("--dl-dock-height"),"149px");
barHeight=0;resize();step();assert.equal(props.get("--dl-dock-height"),"84px");
const dialog={scrollTop:0,querySelector:()=>({getBoundingClientRect:()=>({top:400})}),getBoundingClientRect:()=>({top:95,bottom:466})};
let modal=dialog;
document.activeElement={matches:()=>true,closest:name=>name==="dialog"?modal:null,getBoundingClientRect:()=>({top:404,bottom:508})};
root.clientHeight=844;viewport.height=426;viewport.offsetTop=40;events.focusin();viewEvents.resize();step();
assert(keyboard);assert.equal(dialog.scrollTop,118);assert.equal(props.get("--dl-dock-height"),"0px");
assert.equal(props.get("--dl-kb-bottom"),"378px");assert.equal(props.get("--dl-viewport"),"426px");
modal=null;viewEvents.scroll();step();assert.equal(main.scrollTop,52);
viewport.scale=1.5;viewEvents.resize();step();assert(!keyboard);
viewport.scale=1;viewport.height=844;viewport.offsetTop=0;document.activeElement=null;events.focusout();step();
assert(!keyboard);assert.equal(props.get("--dl-kb-height"),"0px");assert.equal(props.get("--dl-dock-height"),"84px");
console.log("PASS: timer expansion, rotation and dismissal, keyboard and dialog bounds, scroll recovery, pinch zoom.");

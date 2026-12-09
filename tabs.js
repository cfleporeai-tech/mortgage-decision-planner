(function(){
"use strict";
/* Hash-based tabs: #buy (default) and #loan; #should jumps to the planner section of #buy.  Charts size themselves on resize, so fire one after a switch. */
const TABS=["buy","loan"];
const ALIAS={should:"buy"};   // #should opens the buy tab at its "Should you?" section
function show(){
  const want=(location.hash||"#buy").slice(1), cur=TABS.includes(want)?want:ALIAS[want]||"buy";
  TABS.forEach(t=>{
    const p=document.getElementById("tab-"+t), a=document.getElementById("tab-"+t+"-link");
    p.hidden=t!==cur; a.setAttribute("aria-selected",t===cur?"true":"false");
  });
  window.dispatchEvent(new Event("resize"));
  if(want==="should"){const el=document.getElementById("should-sec"); if(el)setTimeout(()=>el.scrollIntoView(),0);}
}
window.addEventListener("hashchange",show);
show();
})();

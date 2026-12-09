(function(){
"use strict";
/* Hash-based tabs: #buy (default), #should and #loan.  Charts size themselves on resize, so fire one after a switch. */
const TABS=["buy","should","loan"];
function show(){
  const want=(location.hash||"#buy").slice(1), cur=TABS.includes(want)?want:"buy";
  TABS.forEach(t=>{
    const p=document.getElementById("tab-"+t), a=document.getElementById("tab-"+t+"-link");
    p.hidden=t!==cur; a.setAttribute("aria-selected",t===cur?"true":"false");
  });
  window.dispatchEvent(new Event("resize"));
}
window.addEventListener("hashchange",show);
show();
})();

(function(){
"use strict";
/* Shared helpers for every tab: market-rate snapshot, formatting, loan math, inputs, charts. */
const RD=window.RATE_DATA||null;
const r2=v=>Math.round(v*100)/1e4; // percent -> decimal, rounded to 0.01%
const MKT30=RD?r2(RD.daily30.rate):.07, MKT15=RD?r2(RD.daily15.rate):.0625;
function money(v){if(v==null||!isFinite(v))return"—";const a=Math.abs(v),s=v<0?"−":"";
  if(a>=1e6)return s+"$"+(a/1e6).toFixed(2)+"M"; if(a>=1e4)return s+"$"+Math.round(a/1e3)+"k"; if(a>=1e3)return s+"$"+(a/1e3).toFixed(1)+"k"; return s+"$"+Math.round(a);}
const usd=v=>v==null||!isFinite(v)?"—":(v<0?"−":"")+"$"+Math.round(Math.abs(v)).toLocaleString("en-US");
const sgnUsd=v=>!isFinite(v)?"—":(v>0?"+":v<0?"−":"")+"$"+Math.round(Math.abs(v)).toLocaleString("en-US");
const pct=(v,d=2)=>v==null||!isFinite(v)?"—":(v*100).toFixed(d)+"%";
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function pmt(P,r,n){ if(n<=0||P<=0)return 0; if(r===0)return P/n; const i=r/12; return P*i/(1-Math.pow(1+i,-n)); }
function bisect(f,lo,hi,it=60){ let flo=f(lo),fhi=f(hi); if(flo*fhi>0)return null; for(let k=0;k<it;k++){const mid=(lo+hi)/2,fm=f(mid); if(flo*fm<=0){hi=mid;fhi=fm;}else{lo=mid;flo=fm;}} return (lo+hi)/2; }
function fmtIn(v,kind){ if(v==null||v==="")return""; if(kind==="pct")return +(v*100).toFixed(3); return v; }
function parseIn(s,kind){ const n=parseFloat(String(s).replace(/[$,%\s]/g,"")); if(!isFinite(n))return null; return kind==="pct"?n/100:n; }
function kpi(label,val,note,lead){return `<div class="kpi${lead?" lead":""}"><span class="lab">${label}</span><span class="val">${val}</span><span class="note">${note}</span></div>`;}
function niceStep(range,n){const raw=range/n,p=Math.pow(10,Math.floor(Math.log10(raw))),m=raw/p;return (m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p;}
function lineChart(box,series,o){
  const W=Math.max(320,box.clientWidth||700), Ht=o.h||Math.round(Math.min(340,Math.max(220,W*0.36)));
  const m={l:62,r:16,t:12,b:26}, iw=W-m.l-m.r, ih=Ht-m.t-m.b;
  const xs=series[0].pts.map(p=>p[0]), x0=xs[0], x1=xs[xs.length-1];
  let lo=Infinity,hi=-Infinity; series.forEach(s=>s.pts.forEach(p=>{if(p[1]<lo)lo=p[1];if(p[1]>hi)hi=p[1];}));
  (o.hlines||[]).forEach(h=>{lo=Math.min(lo,h.y);hi=Math.max(hi,h.y);});
  if(o.zero){lo=Math.min(lo,0);hi=Math.max(hi,0);} if(hi-lo<1e-9){hi+=1;lo-=1;}
  const st=niceStep(hi-lo,5); lo=Math.floor(lo/st)*st; hi=Math.ceil(hi/st)*st;
  const X=x=>m.l+(x-x0)/((x1-x0)||1)*iw, Y=v=>m.t+ih-(v-lo)/(hi-lo)*ih;
  let svg=`<svg viewBox="0 0 ${W} ${Ht}" width="100%" role="img" aria-label="${esc(o.label)}">`;
  for(let v=lo;v<=hi+st/2;v+=st){const y=Y(v);svg+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="${css("--line")}"/><text x="${m.l-8}" y="${y+4}" text-anchor="end">${o.yfmt(v)}</text>`;}
  if(o.zero){svg+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="${css("--muted")}" stroke-width="1.2"/>`;}
  o.xticks(x0,x1).forEach(t=>{svg+=`<text x="${X(t.x)}" y="${Ht-6}" text-anchor="middle">${t.l}</text>`;});
  (o.hlines||[]).forEach(h=>{const y=Y(h.y);svg+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="${css(h.c)}" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W-m.r-4}" y="${y-5}" text-anchor="end" style="fill:${css(h.c)}">${esc(h.l)}</text>`;});
  (o.vlines||[]).forEach(v=>{const x=X(v.x);svg+=`<line x1="${x}" x2="${x}" y1="${m.t}" y2="${m.t+ih}" stroke="${css(v.c)}" stroke-width="1.5" stroke-dasharray="4 3"/><text x="${Math.min(x+6,W-m.r-90)}" y="${m.t+12}" style="fill:${css(v.c)}">${esc(v.l)}</text>`;});
  series.forEach(s=>{svg+=`<path d="M${s.pts.map(p=>X(p[0]).toFixed(1)+","+Y(p[1]).toFixed(1)).join("L")}" fill="none" stroke="${css(s.c)}" stroke-width="${s.w||2}"${s.dash?` stroke-dasharray="${s.dash}"`:""}/>`;});
  svg+=`<line class="hov" x1="0" x2="0" y1="${m.t}" y2="${m.t+ih}" stroke="${css("--muted")}" visibility="hidden"/><rect class="ov" x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent"/></svg><div class="tip" hidden></div>`;
  box.innerHTML=svg;
  const svgEl=box.querySelector("svg"),ov=box.querySelector(".ov"),tip=box.querySelector(".tip"),hov=box.querySelector(".hov");
  function move(ev){
    const rect=svgEl.getBoundingClientRect(), sx=(ev.clientX-rect.left)*(W/rect.width);
    const xv=x0+(sx-m.l)/iw*(x1-x0); let i=0,bd=Infinity; xs.forEach((x,j)=>{const d=Math.abs(x-xv);if(d<bd){bd=d;i=j;}});
    const px=X(xs[i]); hov.setAttribute("x1",px);hov.setAttribute("x2",px);hov.setAttribute("visibility","visible");
    tip.innerHTML=`<h4>${o.tipTitle(xs[i])}</h4>`+series.filter(s=>!s.noTip).map(s=>`<div class="r"><span><i class="dot" style="background:var(${s.c});width:8px;height:8px"></i>${esc(s.n)}</span><span>${o.tfmt(s.pts[i][1])}</span></div>`).join("");
    tip.hidden=false; const bw=box.clientWidth,tw=tip.offsetWidth,left=px*(rect.width/W);
    tip.style.left=Math.max(0,Math.min(bw-tw,left+12>bw-tw?left-tw-12:left+12))+"px"; tip.style.top="8px";
  }
  ov.addEventListener("mousemove",move); ov.addEventListener("touchstart",e=>move(e.touches[0]),{passive:true});
  ov.addEventListener("mouseleave",()=>{tip.hidden=true;hov.setAttribute("visibility","hidden");});
}
window.MDP={RD,r2,MKT30,MKT15,money,usd,sgnUsd,pct,css,esc,pmt,bisect,fmtIn,parseIn,kpi,niceStep,lineChart};
})();

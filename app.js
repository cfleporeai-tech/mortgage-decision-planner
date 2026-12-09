(function(){
"use strict";

/* Mortgage Decision Planner.  Plain JavaScript, no libraries.
   Sample loans below are FICTIONAL.  Market rates come from data/rates.js (scripts/update_rates.py). */

const KEY="mortgage-decision-planner-v1";
const RD=window.RATE_DATA||null;
const r2=v=>Math.round(v*100)/1e4; // percent -> decimal, rounded to 0.01%
const MKT30=RD?r2(RD.daily30.rate):.07, MKT15=RD?r2(RD.daily15.rate):.0625;

const BASE={
  lump:60000, saveRet:.045, saveTax:.24, itemize:false, margTax:.24,
  quote30:MKT30, quote15:MKT15, ccPct:.02, ccFixed:1500, recastFee:250, recastMin:10000, years:10
};
const PRESETS={
  low: Object.assign({},BASE,{preset:"low", bal:355000, rate:.03, monthsLeft:294}),
  high:Object.assign({},BASE,{preset:"high",bal:412000, rate:.0775, monthsLeft:340, lump:25000})
};
const clone=o=>JSON.parse(JSON.stringify(o));
let S=clone(PRESETS.low);
try{const raw=localStorage.getItem(KEY); if(raw){const p=JSON.parse(raw); if(p&&isFinite(p.bal)) S=Object.assign(clone(PRESETS.low),p);}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}

const OPTS=[
  {k:"keep",  n:"Keep the loan, save the cash", s:"Keep", c:"--c-keep"},
  {k:"recast",n:"Recast with the cash", s:"Recast", c:"--c-recast"},
  {k:"prepay",n:"Prepay with the cash, same payment", s:"Prepay", c:"--c-prepay"},
  {k:"refi30",n:"Refinance, new 30-year", s:"Refi 30-yr", c:"--c-refi30"},
  {k:"refi15",n:"Refinance, new 15-year", s:"Refi 15-yr", c:"--c-refi15"}
];

/* ---------- formatting ---------- */
function money(v){if(v==null||!isFinite(v))return"—";const a=Math.abs(v),s=v<0?"−":"";
  if(a>=1e6)return s+"$"+(a/1e6).toFixed(2)+"M"; if(a>=1e4)return s+"$"+Math.round(a/1e3)+"k"; if(a>=1e3)return s+"$"+(a/1e3).toFixed(1)+"k"; return s+"$"+Math.round(a);}
const usd=v=>v==null||!isFinite(v)?"—":(v<0?"−":"")+"$"+Math.round(Math.abs(v)).toLocaleString("en-US");
const sgnUsd=v=>!isFinite(v)?"—":(v>0?"+":v<0?"−":"")+"$"+Math.round(Math.abs(v)).toLocaleString("en-US");
const pct=(v,d=2)=>v==null||!isFinite(v)?"—":(v*100).toFixed(d)+"%";
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* ---------- loan math ---------- */
function pmt(P,r,n){ if(n<=0||P<=0)return 0; if(r===0)return P/n; const i=r/12; return P*i/(1-Math.pow(1+i,-n)); }
function pv(pay,r,n){ if(n<=0)return 0; if(r===0)return pay*n; const i=r/12; return pay*(1-Math.pow(1+i,-n))/i; }
// Interest paid on a level-payment loan during its first m months.
function interestOver(P,r,n,m){ const pay=pmt(P,r,n), i=r/12; let b=P,t=0; for(let k=0;k<Math.min(m,n);k++){const it=b*i;t+=it;b-=pay-it;} return t; }
function afterTaxMonthly(S){ return Math.pow(1+S.saveRet*(1-S.saveTax),1/12)-1; }

/* Every option gets the same monthly budget (today's payment) and the same cash.
   Whatever an option doesn't spend on the loan goes into savings; if it needs more, savings fall.
   Net worth = savings - loan balance. */
function simulate(o,S,months){
  const B=pmt(S.bal,S.rate,S.monthsLeft), ra=afterTaxMonthly(S), i=o.rate/12;
  let bal=o.bal, side=o.side0, totInt=0, payoff=null;
  const nw=[side-bal], balA=[bal], sideA=[side], intA=[0];
  for(let m=1;m<=months;m++){
    let pay=0, it=0;
    if(bal>0.005){ it=bal*i; pay=Math.min(o.pay,bal+it); bal=bal+it-pay; if(bal<=0.005){bal=0; payoff=m;} }
    totInt+=it;
    side=side*(1+ra)+(B-pay)+(S.itemize?it*S.margTax:0);
    nw.push(side-bal); balA.push(bal); sideA.push(side); intA.push(totInt);
  }
  return {nw,bal:balA,side:sideA,int:intA,pay:o.pay,payoff,upfront:o.upfront||0,eligible:o.eligible!==false,note:o.note||""};
}
function options(S){
  const P0=pmt(S.bal,S.rate,S.monthsLeft), L=Math.max(0,+S.lump||0);
  const cc=S.ccPct*S.bal+(+S.ccFixed||0);
  const toRecast=Math.max(0,Math.min(S.bal,L-(+S.recastFee||0)));
  const recastOk=L-(+S.recastFee||0)>=(+S.recastMin||0);
  const pre=Math.min(S.bal,L);
  return {
    keep:  {bal:S.bal,rate:S.rate,pay:P0,side0:L,upfront:0},
    recast:recastOk?{bal:S.bal-toRecast,rate:S.rate,pay:pmt(S.bal-toRecast,S.rate,S.monthsLeft),side0:0,upfront:L,eligible:true}
                   :{bal:S.bal,rate:S.rate,pay:P0,side0:L,upfront:0,eligible:false,note:`Needs at least ${usd(S.recastMin)} after the ${usd(S.recastFee)} fee.`},
    prepay:{bal:S.bal-pre,rate:S.rate,pay:P0,side0:L-pre,upfront:pre},
    refi30:{bal:S.bal,rate:S.quote30,pay:pmt(S.bal,S.quote30,360),side0:L-cc,upfront:cc},
    refi15:{bal:S.bal,rate:S.quote15,pay:pmt(S.bal,S.quote15,180),side0:L-cc,upfront:cc}
  };
}
function runAll(S,months){
  const o=options(S), out={};
  OPTS.forEach(x=>{out[x.k]=simulate(o[x.k],S,months);});
  return out;
}
function diffAt(S,k,months){ const R=runAll(S,months); return R[k].nw[months]-R.keep.nw[months]; }
function bisect(f,lo,hi,it=60){ let flo=f(lo),fhi=f(hi); if(flo*fhi>0)return null; for(let k=0;k<it;k++){const mid=(lo+hi)/2,fm=f(mid); if(flo*fm<=0){hi=mid;fhi=fm;}else{lo=mid;flo=fm;}} return (lo+hi)/2; }

/* ---------- rail ---------- */
const GROUPS=[
 {t:"Your loan",open:true,f:[["bal","Current balance","usd"],["rate","Interest rate","pct"],["monthsLeft","Months remaining","int","From your statement, e.g. 294 = 24.5 years"],["_pay","Principal & interest","ro"]]},
 {t:"Cash & savings",open:true,f:[["lump","Cash you could put toward the loan","usd","Used for a recast, prepayment or closing costs; otherwise saved"],["saveRet","Return on savings","pct","High-yield savings, Treasuries or investments, before tax"],["saveTax","Tax on savings returns","pct"],["itemize","I itemize mortgage interest","chk","Most households take the standard deduction"],["margTax","Marginal income-tax rate","pct","Only used if you itemize"]]},
 {t:"Today's rates & offers",open:true,f:[["quote30","30-year refinance rate","pct","_m30"],["quote15","15-year refinance rate","pct","_m15"],["_mkt","","btn"],["ccPct","Closing costs, % of loan","pct","Lender, title, appraisal and prepaid items"],["ccFixed","Other fixed fees","usd"],["recastFee","Recast fee","usd","Typically $150 to $500"],["recastMin","Minimum recast payment","usd","Many servicers require $5,000 to $10,000"]]}
];
function fmtIn(v,kind){ if(v==null||v==="")return""; if(kind==="pct")return +(v*100).toFixed(3); return v; }
function parseIn(s,kind){ const n=parseFloat(String(s).replace(/[$,%\s]/g,"")); if(!isFinite(n))return null; return kind==="pct"?n/100:n; }
function mktHint(r,d){return RD?`National daily average ${pct(r,2)} on ${d}`:"Enter your quote";}
function buildRail(){
  const rail=document.getElementById("rail");
  rail.querySelectorAll("details").forEach(d=>d.remove());
  GROUPS.forEach(g=>{
    const d=document.createElement("details"); d.className="grp"; d.open=g.open;
    const s=document.createElement("summary"); s.textContent=g.t; d.appendChild(s);
    const box=document.createElement("div"); box.className="fields";
    g.f.forEach(([key,label,kind,hint])=>{
      const id="in-"+key;
      const row=document.createElement("div"); row.className="field";
      if(kind==="btn"){const b=document.createElement("button");b.type="button";b.className="btn";b.textContent="Use today's national averages";b.style.gridColumn="1/-1";
        b.addEventListener("click",()=>{S.quote30=MKT30;S.quote15=MKT15;buildRail();update();}); row.appendChild(b); box.appendChild(row); return;}
      const lab=document.createElement("label"); lab.htmlFor=id; lab.textContent=label;
      if(hint){const h=document.createElement("span");h.className="hint";
        h.textContent=hint==="_m30"?mktHint(MKT30,RD&&RD.daily30.date):hint==="_m15"?mktHint(MKT15,RD&&RD.daily15.date):hint;lab.appendChild(h);}
      if(kind==="ro"){const v=document.createElement("div");v.className="ro";v.id="ro-pay";row.append(lab,v);box.appendChild(row);return;}
      if(kind==="chk"){const c=document.createElement("input");c.type="checkbox";c.id=id;c.checked=!!S[key];c.style.justifySelf="end";c.style.accentColor="var(--accent)";
        c.addEventListener("change",()=>{S[key]=c.checked;update();}); row.append(lab,c); box.appendChild(row); return;}
      const wrap=document.createElement("div"); wrap.className="inp"+(kind==="usd"?" pre":kind==="pct"?" post":"");
      const inp=document.createElement("input"); inp.id=id; inp.type="text"; inp.inputMode="decimal"; inp.value=fmtIn(S[key],kind);
      inp.addEventListener("input",()=>{let v=parseIn(inp.value,kind); if(v==null)return; if(key==="monthsLeft")v=Math.max(1,Math.min(480,Math.round(v))); if(key==="bal")v=Math.max(1,v); S[key]=v; update();});
      wrap.appendChild(inp);
      if(kind==="usd"||kind==="pct"){const u=document.createElement("span");u.className="u";u.textContent=kind==="usd"?"$":"%";wrap.appendChild(u);}
      row.append(lab,wrap); box.appendChild(row);
    });
    d.appendChild(box); rail.appendChild(d);
  });
}

/* ---------- render ---------- */
function update(){ save(); render(); }
function render(){
  const H=Math.max(1,Math.min(30,Math.round(S.years))), M=H*12;
  document.getElementById("hz").value=H; document.getElementById("hz-lab").textContent=H+(H===1?" year":" years");
  document.getElementById("hz-yr").textContent="through "+(new Date().getFullYear()+H);
  const P0=pmt(S.bal,S.rate,S.monthsLeft);
  const ro=document.getElementById("ro-pay"); if(ro)ro.textContent=usd(P0)+"/mo";
  const R=runAll(S,360);
  renderKpis(P0,R,M); renderMatrix(P0,R,M); renderNwChart(R,H); renderGap(P0); renderBreakeven(M); renderRates(); renderYears(R,H);
}
function best(R,M){ let b="keep",bv=R.keep.nw[M]; OPTS.forEach(o=>{const r=R[o.k]; if(r.eligible&&r.nw[M]>bv+0.5){b=o.k;bv=r.nw[M];}}); return b; }
function kpi(label,val,note,lead){return `<div class="kpi${lead?" lead":""}"><span class="lab">${label}</span><span class="val">${val}</span><span class="note">${note}</span></div>`;}
function renderKpis(P0,R,M){
  const newPay=pmt(S.bal,S.quote30,360), value=S.bal-pv(P0,S.quote30,S.monthsLeft);
  const b=best(R,M), bo=OPTS.find(o=>o.k===b), gain=R[b].nw[M]-R.keep.nw[M];
  document.getElementById("kpis").innerHTML=[
    kpi("Your rate vs. today",pct(S.rate)+" <span style='font-size:16px;color:var(--muted)'>vs "+pct(S.quote30)+"</span>",`${S.quote30>=S.rate?"Today's rate is "+((S.quote30-S.rate)*100).toFixed(2)+" points higher":"Today's rate is "+((S.rate-S.quote30)*100).toFixed(2)+" points lower"}`),
    kpi("Your payment",usd(P0),`Principal & interest, ${S.monthsLeft} months left`),
    kpi("Same balance at today's rate",usd(newPay),`New 30-year · ${sgnUsd(newPay-P0)}/mo vs. now`),
    kpi(value>=0?"What your rate is worth":"Cost of your rate",usd(Math.abs(value)),value>=0?"Lender's value of your below-market payments, at today's rate":"Extra you pay vs. today's rate, in today's dollars",value>=0),
    kpi("Best move over "+S.years+" yrs",bo.s,b==="keep"?"Nothing beats keeping the loan and saving the cash":sgnUsd(gain)+" net worth vs. keeping",b!=="keep")
  ].join("");
}
function verdict(k,d,r,S){
  if(k==="keep")return `<span class="pill na">Baseline</span>`;
  if(!r.eligible)return `<span class="pill na">Not eligible</span>`;
  const band=Math.max(1500,.005*S.bal);
  if(Math.abs(d)<band)return `<span class="pill warn">Close call</span>`;
  return d>0?`<span class="pill ok">Do</span>`:`<span class="pill bad">Don't</span>`;
}
function crossMonth(R,k){ const a=R[k].nw,b=R.keep.nw; if(a[0]>=b[0])return 0; for(let m=1;m<a.length;m++)if(a[m]>=b[m])return m; return null; }
function why(k,r,P0,R,M){
  const at=pct(S.saveRet*(1-S.saveTax)), d=r.pay-P0;
  if(k==="keep")return `Pay ${usd(P0)}/mo and keep ${usd(S.lump)} in savings earning ${at} after tax.`;
  if(k==="recast"){ if(!r.eligible)return r.note;
    return `Payment drops ${usd(-d)}/mo. Moves ${usd(S.lump-S.recastFee)} from savings earning ${at} after tax into a ${pct(S.rate)} loan.`;}
  if(k==="prepay"){ const left=r.payoff?Math.max(0,S.monthsLeft-r.payoff):0;
    return `Same payment, loan ends ${left} months sooner. Same trade as a recast: ${at} savings vs. a ${pct(S.rate)} loan, but no fee or minimum.`;}
  const cm=crossMonth(R,k), rate=k==="refi30"?S.quote30:S.quote15;
  const be=cm==null?"Never catches up within 30 years":cm===0?"Ahead from day one":"Catches up after "+(cm/12).toFixed(1)+" years";
  return `${pct(rate)} vs. your ${pct(S.rate)}; ${usd(r.upfront)} closing costs. Payment ${d>=0?"rises":"falls"} ${usd(Math.abs(d))}/mo. ${be}.`;
}
function renderMatrix(P0,R,M){
  const H=M/12;
  document.getElementById("dm-cap").textContent=`Each move uses the same ${usd(S.lump)} of cash and the same ${usd(P0)} monthly budget. Whatever a move doesn't spend on the loan is saved; whatever extra it needs comes out of money you would otherwise save. Compared at ${H} ${H===1?"year":"years"}.`;
  let h=`<thead><tr><th>Option</th><th>Cash used</th><th>Payment</th><th>Change / mo</th><th>Interest, ${H} yrs</th><th>Balance, yr ${H}</th><th>Net worth vs. keep</th><th>Verdict</th></tr></thead><tbody>`;
  OPTS.forEach(o=>{const r=R[o.k], d=r.nw[M]-R.keep.nw[M];
    h+=`<tr${best(R,M)===o.k&&o.k!=="keep"?' class="hl"':""}><td class="opt"><div class="on"><span class="dot" style="background:var(${o.c})"></span>${o.n}</div><div class="why">${why(o.k,r,P0,R,M)}</div></td><td class="num">${usd(r.upfront)}</td><td class="num">${usd(r.pay)}</td><td class="num ${r.pay-P0>0?"neg":r.pay-P0<0?"pos":""}">${sgnUsd(r.pay-P0)}</td><td class="num">${usd(r.int[M])}</td><td class="num">${usd(r.bal[M])}</td><td class="num ${d>0.5?"pos":d<-0.5?"neg":""}">${o.k==="keep"?"—":sgnUsd(d)}</td><td>${verdict(o.k,d,r,S)}</td></tr>`;});
  document.getElementById("t-dm").innerHTML=h+"</tbody>";
  const b=best(R,M), at=S.saveRet*(1-S.saveTax);
  let msg;
  if(b==="keep") msg=`<b>Keep the loan.</b> Your ${pct(S.rate)} rate is cheaper than both today's ${pct(S.quote30)} refinance rate and the ${pct(at)} your savings earn after tax, so every alternative leaves you poorer by year ${H}.`;
  else { const o=OPTS.find(x=>x.k===b); msg=`<b>${o.n}</b> comes out ahead by ${usd(R[b].nw[M]-R.keep.nw[M])} by year ${H}.`+
    (b.startsWith("refi")?` Today's rate is low enough to beat your ${pct(S.rate)} loan after ${usd(R[b].upfront)} of closing costs.`:` Your ${pct(S.rate)} loan costs more than the ${pct(at)} your savings earn after tax, so paying it down wins.`); }
  if(S.itemize) msg+=` Mortgage interest is treated as deductible at ${pct(S.margTax,0)}.`;
  document.getElementById("dm-call").innerHTML=msg;
}

/* ---------- charts ---------- */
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
let SHOW_REFI=true;
function renderNwChart(R,H){
  const yr0=new Date().getFullYear();
  const series=OPTS.filter(o=>R[o.k].eligible&&(SHOW_REFI||!o.k.startsWith("refi"))).map(o=>({n:o.n,c:o.c,w:o.k==="keep"?1.5:2.2,dash:o.k==="keep"?"4 3":null,
    pts:Array.from({length:H+1},(_,y)=>[y,R[o.k].nw[y*12]-R.keep.nw[y*12]])}));
  lineChart(document.getElementById("ch-nw"),series,{label:"Net worth versus keeping the loan",zero:true,
    yfmt:v=>money(v).replace(".0k","k"),tfmt:sgnUsd,tipTitle:y=>`Year ${y} (${yr0+y})`,
    xticks:(a,b)=>{const s=b<=10?1:b<=20?2:5,t=[];for(let x=0;x<=b;x+=s)t.push({x,l:"Yr "+x});return t;}});
  document.getElementById("lg-nw").innerHTML=series.map(s=>`<span><i style="background:var(${s.c})"></i>${esc(s.n)}</span>`).join("");
}
function renderRates(){
  const box=document.getElementById("ch-rates");
  if(!RD){box.textContent="Rate history not loaded. Run scripts/update_rates.py.";return;}
  const pts=RD.history30.map(([d,v])=>[Date.parse(d)/864e5,v/100]);
  const t0=pts[0][0];
  const series=[{n:"30-year average",c:"--accent",pts}];
  lineChart(box,series,{label:"30-year mortgage rate history",h:240,
    hlines:[{y:S.rate,l:"Your rate "+pct(S.rate),c:"--c-you"},{y:S.quote30,l:"Your quote "+pct(S.quote30),c:"--c-refi30"}],
    yfmt:v=>(v*100).toFixed(1)+"%",tfmt:v=>pct(v),tipTitle:x=>new Date(x*864e5).toISOString().slice(0,10),
    xticks:(a,b)=>{const t=[];const y0=new Date(a*864e5).getUTCFullYear()+1,y1=new Date(b*864e5).getUTCFullYear();for(let y=y0;y<=y1;y++)t.push({x:Date.UTC(y,0,1)/864e5,l:String(y)});return t;}});
  document.getElementById("lg-rates").innerHTML=`<span><i style="background:var(--accent)"></i>30-year weekly average</span><span><i style="background:var(--c-you)"></i>Your rate</span><span><i style="background:var(--c-refi30)"></i>Your 30-year quote</span>`;
  document.getElementById("src").textContent=`Sources: ${RD.sources.weekly}; latest daily rates from ${RD.sources.daily}. Snapshot updated ${RD.updated}.`;
}

/* ---------- cost of giving up the rate ---------- */
function renderGap(P0){
  const r0=S.rate, P=100000, base=pmt(P,r0,360);
  const set=new Set(); for(let r=3;r<=8.51;r+=.5)set.add(Math.round(r*100)/100);
  set.add(Math.round(S.quote30*1e4)/100);
  const rates=[...set].filter(r=>Math.abs(r/100-r0)>1e-6).sort((a,b)=>a-b);
  document.getElementById("gap-cap").textContent=`Per $100,000 borrowed: a new 30-year loan at your ${pct(r0)} compared with a new 30-year loan at each rate. Year-one interest is roughly the rate gap times the balance.`;
  let h=`<thead><tr class="grp"><th colspan="3"></th><th colspan="2">Extra payment</th><th colspan="3">Extra interest</th></tr><tr><th>New rate</th><th>Gap</th><th>Payment / $100k</th><th>Per month</th><th>Per year</th><th>Year 1</th><th>First 10 yrs</th><th>Full 30 yrs</th></tr></thead><tbody>`;
  rates.forEach(r100=>{const r=r100/100,p=pmt(P,r,360),d=p-base;
    const i1=interestOver(P,r,360,12)-interestOver(P,r0,360,12), i10=interestOver(P,r,360,120)-interestOver(P,r0,360,120), i30=(p-base)*360;
    const mk=Math.abs(r-S.quote30)<1e-6;
    h+=`<tr${mk?' class="hl"':""}><td>${pct(r)}${mk?" · your quote":""}</td><td class="num">${(r-r0>=0?"+":"−")+Math.abs((r-r0)*100).toFixed(2)} pts</td><td class="num">${usd(p)}</td><td class="num ${sgn(d)}">${sgnUsd(d)}</td><td class="num ${sgn(d)}">${sgnUsd(d*12)}</td><td class="num ${sgn(i1)}">${sgnUsd(i1)}</td><td class="num ${sgn(i10)}">${sgnUsd(i10)}</td><td class="num ${sgn(i30)}">${sgnUsd(i30)}</td></tr>`;});
  document.getElementById("t-gap").innerHTML=h+"</tbody>";
  const q=S.quote30, n=S.monthsLeft;
  const same=pmt(S.bal,q,n), fresh=pmt(S.bal,q,360);
  const i1=interestOver(S.bal,q,360,12)-interestOver(S.bal,S.rate,n,12);
  const per100=(interestOver(P,q,360,12)-interestOver(P,r0,360,12));
  document.getElementById("gap-call").innerHTML=
    `<b>On your ${usd(S.bal)} balance:</b> replacing it at ${pct(q)} means ${usd(Math.abs(i1))} ${i1>=0?"more":"less"} interest in the first year. `+
    `Keeping your ${n}-month payoff date, the payment changes by ${sgnUsd(same-P0)}/mo; stretching to a new 30-year changes it by ${sgnUsd(fresh-P0)}/mo. `+
    `Per $100k, year-one interest changes ${sgnUsd(per100)} and the payment ${sgnUsd(pmt(P,q,360)-base)}/mo`+(q>r0?`. The payment gap is smaller than the interest gap because the higher-rate loan pays down less principal in the early years.`:`.`);
}
function sgn(v){return v>0.5?"neg":v<-0.5?"pos":"";}

/* ---------- break-even ---------- */
function renderBreakeven(M){
  const rows=[];
  const fRefi=q=>diffAt(Object.assign({},S,{quote30:q}),"refi30",M);
  const q30=bisect(fRefi,0,.2);
  rows.push(["30-year refinance wins below",q30==null?"—":pct(q30),q30==null?"No rate between 0% and 20% breaks even within the horizon.":`Your quote is ${pct(S.quote30)}. Includes ${usd(S.ccPct*S.bal+S.ccFixed)} of closing costs over ${M/12} years.`]);
  const fR15=q=>diffAt(Object.assign({},S,{quote15:q}),"refi15",M);
  const q15=bisect(fR15,0,.2);
  rows.push(["15-year refinance wins below",q15==null?"—":pct(q15),q15==null?"No rate between 0% and 20% breaks even within the horizon.":`Your quote is ${pct(S.quote15)}.`]);
  const k=options(S).recast.eligible?"recast":"prepay";
  const fS=r=>diffAt(Object.assign({},S,{saveRet:r}),k,M);
  const sr=bisect(fS,0,.4);
  rows.push([(k==="recast"?"Recasting":"Prepaying")+" wins if savings earn under",sr==null?"—":pct(sr),sr==null?"Paying down the loan never breaks even in this range.":`Before tax (${pct(sr*(1-S.saveTax))} after ${pct(S.saveTax,0)} tax). You assumed ${pct(S.saveRet)}.`]);
  const P0=pmt(S.bal,S.rate,S.monthsLeft);
  rows.push(["Value of your rate at today's quote",usd(S.bal-pv(P0,S.quote30,S.monthsLeft)),`Your balance minus what your remaining payments are worth at ${pct(S.quote30)}. Positive means your loan is cheaper than the market.`]);
  document.getElementById("be").innerHTML=rows.map(([k,v,w])=>`<div class="row"><span class="k">${k}</span><span class="v">${v}</span><span class="w">${w}</span></div>`).join("");
}

/* ---------- year table ---------- */
function renderYears(R,H){
  const yr0=new Date().getFullYear(), show=OPTS.filter(o=>R[o.k].eligible);
  let h=`<thead><tr class="grp"><th></th>${show.map(o=>`<th colspan="2">${esc(o.n)}</th>`).join("")}</tr><tr><th>Year</th>${show.map(()=>`<th>Loan balance</th><th>Net worth</th>`).join("")}</tr></thead><tbody>`;
  for(let y=0;y<=H;y++){h+=`<tr><td>${yr0+y}</td>${show.map(o=>`<td class="num">${money(R[o.k].bal[y*12])}</td><td class="num">${money(R[o.k].nw[y*12])}</td>`).join("")}</tr>`;}
  document.getElementById("t-year").innerHTML=h+"</tbody>";
}

/* ---------- wiring ---------- */
document.getElementById("hz").addEventListener("input",e=>{S.years=+e.target.value;update();});
document.getElementById("b-refi").addEventListener("change",e=>{SHOW_REFI=e.target.checked;render();});
function loadPreset(k){S=clone(PRESETS[k]);try{localStorage.removeItem(KEY);}catch(e){} buildRail();render();}
document.getElementById("p-low").addEventListener("click",()=>loadPreset("low"));
document.getElementById("p-high").addEventListener("click",()=>loadPreset("high"));
let rz; window.addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(render,120);});
if(window.matchMedia){try{window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",render);}catch(e){}}
buildRail(); render();
})();

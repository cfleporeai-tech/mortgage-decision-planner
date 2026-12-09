(function(){
"use strict";

/* Mortgage Decision Planner: "Can I buy? Should I?" tab, planner side ("Should you?") and the verdict strip.
   Plain JavaScript, no libraries.  Reads the home and loan from buy.js and judges the purchase the way a financial planner would:
   on take-home pay, with utilities, upkeep, savings goals, an emergency fund and the rent-vs-buy trade-off.
   Sample budget figures are FICTIONAL.  Targets are common planning rules of thumb and are editable. */

const {money,usd,sgnUsd,css,esc,fmtIn,parseIn,kpi,lineChart}=window.MDP;
const pct=(v,d)=>window.MDP.pct(v,d).replace(/^-/,"−");
const BUY=window.MDP.buy;
const KEY="mortgage-decision-planner-should-v1";
const DEFAULTS={
  takeHome:9000, retPct:.10, match:.04, goals:400,
  living:3200, rentUtil:220, utilOwn:450, maintPct:.01, moveIn:7500,
  efMonths:6, oneIncome:4000,
  appr:.03, rentGrowth:.03, sellCost:.07, invRet:.05, years:7,
  tHouse:.35, tStretch:.45, tMargin:.05
};
// Budget samples that match each "Can I buy?" sample household (the vacation and rental samples earn $210k gross).
const BUDGETS={first:{}, vac:{takeHome:11100,living:3900,goals:600,oneIncome:5000,rentUtil:380,utilOwn:300,moveIn:6000}, inv:{takeHome:11100,living:3900,goals:600,oneIncome:5000,rentUtil:380,moveIn:2000}};
const clone=o=>JSON.parse(JSON.stringify(o));
let S=clone(DEFAULTS);
try{const raw=localStorage.getItem(KEY); if(raw){const p=JSON.parse(raw); if(p&&isFinite(p.takeHome)) S=Object.assign(clone(DEFAULTS),p);}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
const VACANCY=.10;   // share of rent lost to vacancy and turnover on a rental

/* ---------- model ---------- */
function model(over){
  const c=BUY.calc(over), X=c.X, T=+S.takeHome||0, t=c.type;
  const maint=c.price*S.maintPct/12;
  const utilNew=t==="invest"?0:+S.utilOwn||0;            // tenants usually pay utilities on a rental
  const rentIn=t==="invest"?(+X.rent||0)*(1-VACANCY):0;
  const today={housing:+X.housingNow||0, util:+S.rentUtil||0, maint:0, rentIn:0};
  const after={housing:(t==="primary"?0:+X.housingNow||0)+c.pitia, util:(t==="primary"?0:+S.rentUtil||0)+utilNew, maint, rentIn};
  const fixed=(+X.debts||0)+(+S.living||0)+(+S.goals||0);
  const out=b=>b.housing+b.util+b.maint-b.rentIn+fixed;
  const houseAll=after.housing+after.util+after.maint-after.rentIn;
  const marginToday=T-out(today), margin=T-out(after);
  const essentials=houseAll+(+X.debts||0)+(+S.living||0);
  const cashAfter=(+X.cash||0)-c.cashToClose-(+S.moveIn||0);
  const efM=essentials>0?cashAfter/essentials:Infinity;
  const gap=essentials-(+S.oneIncome||0);
  const runway=cashAfter<0?0:gap<=0?Infinity:cashAfter/gap;
  const shock=.02*c.price, efShock=essentials>0?(cashAfter-shock)/essentials:Infinity;
  const retRate=(+S.retPct||0)+(+S.match||0);
  return {c,X,T,t,maint,utilNew,rentIn,today,after,fixed,houseAll,share:T>0?houseAll/T:Infinity,
    marginToday,margin,essentials,cashAfter,efM,gap,runway,shock,efShock,retRate};
}
// Rent vs. buy: both paths start with the same cash and the same monthly budget; the cheaper path invests the difference.
function rentVsBuy(m,years){
  const c=m.c, X=m.X, i=X.rate/12, rm=Math.pow(1+S.invRet,1/12)-1;
  let bal=c.loan, sideOwn=0, sideRent=c.cashToClose+(+S.moveIn||0);
  const own=[sideOwn+c.price*(1-S.sellCost)-bal], rent=[sideRent];
  for(let k=1;k<=years*12;k++){
    const yr=Math.floor((k-1)/12), g=Math.pow(1+S.rentGrowth,yr);
    const it=bal*i, pay=bal>0.005?Math.min(c.pi,bal+it):0; bal=Math.max(0,bal+it-pay);
    const mi=c.mi>0&&bal>.78*c.price?c.mi:0;
    const ownCost=pay+(c.tax+c.ins+c.hoa)*g+mi+c.price*Math.pow(1+S.appr,yr)*S.maintPct/12+(+S.utilOwn||0)*g;
    const rentCost=((+X.housingNow||0)+(+S.rentUtil||0))*g;
    const d=ownCost-rentCost;
    sideOwn=sideOwn*(1+rm)+(d<0?-d:0); sideRent=sideRent*(1+rm)+(d>0?d:0);
    if(k%12===0){ const value=c.price*Math.pow(1+S.appr,k/12); own.push(sideOwn+value*(1-S.sellCost)-bal); rent.push(sideRent); }
  }
  let be=null; for(let y=1;y<own.length;y++)if(own[y]>=rent[y]){be=y;break;}
  return {own,rent,be};
}

/* ---------- checklist ---------- */
function grade(v,ok,warn,higherIsBetter){ return higherIsBetter?(v>=ok?"ok":v>=warn?"warn":"bad"):(v<=ok?"ok":v<=warn?"warn":"bad"); }
function checks(m,rvb){
  const T=m.T, mo=v=>!isFinite(v)?"Covered":v.toFixed(1)+" months";
  const items=[
    {k:"house",t:"All-in housing cost",v:`${usd(m.houseAll)}/mo, ${pct(m.share,0)} of take-home · target ${pct(S.tHouse,0)}`,g:grade(m.share,S.tHouse,S.tStretch,false),
     w:"Mortgage, tax, insurance, HOA, PMI, utilities and upkeep against what actually lands in your account. Lenders look at gross pay and skip utilities and repairs."},
    {k:"margin",t:"Money left each month",v:`${sgnUsd(m.margin)}/mo, ${pct(T>0?m.margin/T:0,0)} of take-home · target ${pct(S.tMargin,0)}+`,g:grade(T>0?m.margin/T:-1,S.tMargin,0,true),
     w:"After every bill and your saving goals. A thin or negative margin is the definition of house-poor."},
    {k:"ret",t:"Retirement saving",v:`${pct(m.retRate,0)} of gross including the match · target 15%`,g:grade(m.retRate,.15,.10,true),
     w:"Keep saving for retirement through the purchase. Pausing it to afford a house is the most expensive way to pay for one."},
    {k:"ef",t:"Emergency fund after closing",v:`${usd(m.cashAfter)}, ${mo(m.efM)} of essentials · target ${S.efMonths}`,g:grade(m.efM,S.efMonths,3,true),
     w:"After down payment, closing and move-in costs. Owners need a bigger cushion than renters: the landlord no longer pays for the roof."},
    {k:"job",t:+S.oneIncome>0?"If one income stops":"If your income stops",v:`Runway ${mo(m.runway)} · target 6`,g:grade(m.runway,6,3,true),
     w:+S.oneIncome>0?`Essentials of ${usd(m.essentials)}/mo against ${usd(S.oneIncome)} of remaining take-home.`:"A single income has no backup paycheck, so the emergency fund is the only cushion."},
    {k:"repair",t:"A major repair",v:`A ${usd(m.shock)} repair leaves ${mo(m.efShock)} of essentials`,g:grade(m.efShock,3,1,true),
     w:"Roofs, HVAC systems and water heaters fail on their own schedule. This assumes a repair of 2% of the price in year one."},
    {k:"dti",t:"Total debt vs. gross income",v:`${pct(m.c.back,1)} · comfortable at 36% or less`,g:grade(m.c.back,.36,.43,false),
     w:"The lender view, held to the conservative standard instead of the maximum."}
  ];
  if(m.t==="primary"&&rvb) items.push({k:"rvb",t:"Time in the home",v:rvb.be==null?`Renting stays ahead for 30 years · you plan ${S.years}`:`Buying pulls ahead after ${rvb.be} years · you plan ${S.years}`,
     g:rvb.be==null?"bad":rvb.be<=S.years?"ok":rvb.be<=S.years+2?"warn":"bad",
     w:"Buying and selling cost 8–10% of the price round trip. If you may move before the break-even, renting usually wins."});
  return items;
}
function verdictOf(items){
  const bad=items.filter(i=>i.g==="bad").length, warn=items.filter(i=>i.g==="warn").length;
  if(!bad&&warn<=1) return {cls:"ok",txt:"Yes, comfortably",bad,warn};
  if(!bad) return {cls:"warn",txt:"Yes, with trade-offs",bad,warn};
  return {cls:"bad",txt:"Not at this price",bad,warn};
}
// Largest price (same down payment %) that meets the housing target, keeps a margin and leaves the emergency fund intact.
function planPrice(houseTarget){
  const ok=p=>{const m=model({price:p}); return m.share<=houseTarget&&(m.T>0?m.margin/m.T:-1)>=S.tMargin&&m.efM>=S.efMonths&&m.c.back<=.43&&m.cashAfter>=0;};
  if(!ok(20000))return 0;
  let lo=20000,hi=5e6; if(ok(hi))return hi;
  for(let k=0;k<50;k++){const mid=(lo+hi)/2; if(ok(mid))lo=mid; else hi=mid;}
  return Math.floor(lo/1000)*1000;
}

/* ---------- rail ---------- */
const GROUPS=[
 {t:"Take-home & saving",open:true,f:[["takeHome","Monthly take-home pay","usd","All paychecks combined, after taxes, retirement and benefit deductions"],["retPct","Retirement saving from pay","pct","% of gross, already out of take-home"],["match","Employer match","pct"],["goals","Other monthly saving goals","usd","College, brokerage, car or travel funds"]]},
 {t:"Living costs",open:true,f:[["living","Living expenses (monthly)","usd","Food, transport, childcare, insurance, phones, fun. Not housing, utilities or debt payments"],["rentUtil","Utilities today","usd","At your current home"],["utilOwn","Utilities in the new home","usd","Electric, gas, water, sewer, trash, internet. Tenants usually pay them on a rental"],["maintPct","Maintenance & repairs, % of price a year","pct","About 1% for newer homes, 2% or more for older ones"],["moveIn","One-time move-in costs","usd","Movers, furniture, window coverings, first fixes"]]},
 {t:"Safety net",open:false,f:[["efMonths","Emergency fund target (months)","int","Months of essential spending. Six is a common target for homeowners"],["oneIncome","Take-home if one income stops","usd","Use 0 for a single-income household"]]},
 {t:"Rent vs. buy",open:false,f:[["years","Years you expect to stay","int"],["appr","Home price growth a year","pct"],["rentGrowth","Rent and cost growth a year","pct"],["sellCost","Cost to sell","pct","Agent commission, transfer taxes, repairs and concessions"],["invRet","Return on money not in the house","pct","After tax, on the down payment and monthly savings a renter would invest"]]},
 {t:"Planner targets",open:false,f:[["tHouse","Comfortable all-in housing","pct","% of take-home"],["tStretch","Stretch all-in housing","pct","% of take-home"],["tMargin","Minimum left over each month","pct","% of take-home"]]}
];
function buildRail(){
  const rail=document.getElementById("sh-rail"); rail.textContent="";
  GROUPS.forEach(g=>{
    const d=document.createElement("details"); d.className="grp"; d.open=g.open;
    const s=document.createElement("summary"); s.textContent=g.t; d.appendChild(s);
    const box=document.createElement("div"); box.className="fields";
    g.f.forEach(([key,label,kind,hint])=>{
      const id="sh-in-"+key, row=document.createElement("div"); row.className="field";
      const lab=document.createElement("label"); lab.htmlFor=id; lab.textContent=label;
      if(hint){const h=document.createElement("span");h.className="hint";h.textContent=hint;lab.appendChild(h);}
      const wrap=document.createElement("div"); wrap.className="inp"+(kind==="usd"?" pre":kind==="pct"?" post":"");
      const inp=document.createElement("input"); inp.id=id; inp.type="text"; inp.inputMode="decimal"; inp.value=fmtIn(S[key],kind);
      inp.addEventListener("input",()=>{const v=parseIn(inp.value,kind); if(v==null)return; S[key]=Math.max(0,v); if(key==="years")S.years=Math.max(1,Math.min(30,Math.round(S.years))); update();});
      wrap.appendChild(inp);
      if(kind==="usd"||kind==="pct"){const u=document.createElement("span");u.className="u";u.textContent=kind==="usd"?"$":"%";wrap.appendChild(u);}
      row.append(lab,wrap); box.appendChild(row);
    });
    d.appendChild(box); rail.appendChild(d);
  });
  const r=document.createElement("div"); r.className="fields"; r.style.paddingTop="12px";
  const b=document.createElement("button"); b.type="button"; b.className="btn"; b.textContent="Reset budget to sample";
  b.addEventListener("click",()=>{S=clone(DEFAULTS);try{localStorage.removeItem(KEY);}catch(e){} buildRail();render();});
  r.appendChild(b); rail.appendChild(r);
}

/* ---------- render ---------- */
function update(){ save(); render(); }
function pill(cls,txt){return `<span class="pill ${cls}">${txt}</span>`;}
function render(){
  const m=model(), rvb=m.t==="primary"?rentVsBuy(m,30):null, items=checks(m,rvb), v=verdictOf(items);
  const comf=planPrice(S.tHouse), stretch=planPrice(S.tStretch);
  renderHero(m,v,comf); renderKpis(m,v,comf,rvb); renderBudget(m,v,comf); renderScore(items); renderCmp(m,comf,stretch); renderRvb(m,rvb);
}
function renderHero(m,v,comf){
  const c=m.c, ls=BUY.status(c), std=BUY.maxPrice("std").price, mx=BUY.maxPrice("max").price;
  const row=(k,val)=>`<div class="hr"><span>${k}</span><b>${val}</b></div>`;
  const gap=std-comf;
  document.getElementById("hero").innerHTML=
    `<div class="vcard"><div class="vq">Can you?</div><div class="vs">The lender's answer</div>${pill(ls.cls,ls.txt).replace("pill ","pill big ")}`+
      row("Total debt vs. gross income",`${pct(c.back,1)} <span class="mini">limit ${pct(c.L.stdBack,0)}</span>`)+
      row("Approved up to",`${money(std)} <span class="mini">standard · ${money(mx)} max</span>`)+
      row("Cash to close",usd(c.cashToClose))+`</div>`+
    `<div class="vcard"><div class="vq">Should you?</div><div class="vs">A financial planner's answer</div>${pill(v.cls,v.txt).replace("pill ","pill big ")}`+
      row("All-in housing vs. take-home",`${pct(m.share,0)} <span class="mini">target ${pct(S.tHouse,0)}</span>`)+
      row("Left each month after buying",`<span class="${m.margin>=0?"pos":"neg"}">${sgnUsd(m.margin)}</span>`)+
      row("Comfortable price",comf?money(comf):"None yet")+`</div>`+
    `<p class="hgap">${comf&&gap>0?`The lender's standard limit is <b>${money(gap)}</b> above what the budget comfortably supports. Approval is a ceiling, not a target.`
      :comf&&gap<=0?`Here the budget supports at least as much as the lender will approve, so the lender's limit is the binding one.`
      :`The budget doesn't support a purchase yet, whatever the lender says.`}</p>`;
}
function renderKpis(m,v,comf,rvb){
  document.getElementById("sh-kpis").innerHTML=[
    kpi("All-in housing",pct(m.share,0),`${usd(m.houseAll)}/mo of ${usd(m.T)} take-home`),
    kpi("Left each month",`<span class="${m.margin>=0?"pos":"neg"}">${sgnUsd(m.margin)}</span>`,`After all bills and saving goals · today ${sgnUsd(m.marginToday)}`),
    kpi("Emergency fund after",isFinite(m.efM)?m.efM.toFixed(1)+" mo":"—",`${usd(m.cashAfter)} left after closing and move-in`),
    kpi("Comfortable price",comf?money(comf):"—",comf?`At ${pct(S.tHouse,0)} of take-home, same down payment`:"Budget doesn't fit a purchase yet"),
    m.t==="primary"?kpi("Rent-vs-buy break-even",rvb.be==null?"30+ yrs":rvb.be+" yrs",`You plan to stay ${S.years} years`):kpi("Rent-vs-buy","n/a","Applies to a primary home")
  ].join("");
}
function renderBudget(m,v,comf){
  const t=m.t, T=m.T, X=m.X;
  document.getElementById("sh-bud-cap").textContent=t==="primary"
    ?`Today's column uses your current housing payment of ${usd(X.housingNow)} from Your household.  Retirement saving of ${usd(X.income*S.retPct/12)}/mo is already out of take-home.`
    :`Your current housing stays; the ${BUY.typeName(t).toLowerCase()} is added on top.${t==="invest"?` Rent counted after a ${pct(VACANCY,0)} vacancy allowance; tenant pays utilities.`:""}`;
  const rows=[
    ["Take-home pay",T,T,""],
    t==="invest"?["Rent collected",0,m.rentIn,"in"]:null,
    [t==="primary"?"Rent / mortgage payment":"Housing payments",m.today.housing,m.after.housing,"out"],
    ["Utilities",m.today.util,m.after.util,"out"],
    ["Maintenance & repairs",0,m.after.maint,"out"],
    ["Other debt payments",+X.debts||0,+X.debts||0,"out"],
    ["Living expenses",+S.living||0,+S.living||0,"out"],
    ["Saving goals",+S.goals||0,+S.goals||0,"out"]
  ].filter(Boolean);
  let h=`<thead><tr><th>Per month</th><th>Today</th><th>After buying</th><th>Change</th></tr></thead><tbody>`;
  rows.forEach(([l,a,b,k])=>{const sign=k==="out"?-1:1, d=(b-a);
    h+=`<tr><td>${l}</td><td class="num">${k==="out"&&a?"−":""}${usd(a)}</td><td class="num">${k==="out"&&b?"−":""}${usd(b)}</td><td class="num ${d===0?"":(d*sign>0?"pos":"neg")}">${d===0?"—":sgnUsd(d*sign)}</td></tr>`;});
  h+=`<tr class="hl"><td><b>Left over</b></td><td class="num ${m.marginToday>=0?"pos":"neg"}"><b>${sgnUsd(m.marginToday)}</b></td><td class="num ${m.margin>=0?"pos":"neg"}"><b>${sgnUsd(m.margin)}</b></td><td class="num">${sgnUsd(m.margin-m.marginToday)}</td></tr>`;
  h+=`<tr><td>Left over, % of take-home</td><td class="num">${pct(T?m.marginToday/T:0,0)}</td><td class="num">${pct(T?m.margin/T:0,0)}</td><td></td></tr>`;
  document.getElementById("sh-bud").innerHTML=h+"</tbody>";
  const lenderOk=m.c.back<=m.c.L.stdBack;
  let msg=`<b>${v.txt}.</b> `;
  if(v.cls==="bad") msg+=lenderOk?`A lender would likely approve this (${pct(m.c.back,1)} total debt), but the budget says otherwise. `:"";
  const stretch=planPrice(S.tStretch);
  if(v.cls==="bad"&&m.t==="second") msg+=`A second home's costs stack on top of the home you already pay for, so it has to fit in what's left of the budget. `;
  msg+=comf&&comf<.4*m.c.price?`This is well beyond the budget: the comfortable target allows about <b>${usd(comf)}</b> and the stretch target about <b>${usd(stretch)}</b>. Lowering the price, raising the down payment, or waiting for higher income or lower rates would change that.`
      :comf?`A price around <b>${usd(comf)}</b> keeps all-in housing near ${pct(S.tHouse,0)} of take-home with ${S.efMonths} months of emergency savings left.`
           :`Even a small purchase doesn't fit yet: raise take-home pay, trim living costs or build savings first.`;
  document.getElementById("sh-bud-call").innerHTML=msg;
}
function renderScore(items){
  const lab={ok:"Good",warn:"Tight",bad:"Red flag"};
  document.getElementById("sh-score").innerHTML=items.map(i=>`<div class="srow"><div><div class="t">${i.t}</div><div class="v">${i.v}</div></div>${pill(i.g,lab[i.g])}<div class="w">${i.w}</div></div>`).join("");
}
function renderCmp(m,comf,stretch){
  document.getElementById("sh-cmp-cap").textContent=`The same down payment (${pct(m.c.down,0)}), rate and household at different prices. Lender figures come from the section above; planner figures add utilities, upkeep, saving goals and the emergency fund.`;
  const rows=[["Lender maximum",BUY.maxPrice("max").price],["Lender standard",BUY.maxPrice("std").price],["Planner stretch ("+pct(S.tStretch,0)+" of take-home)",stretch],["Planner comfortable ("+pct(S.tHouse,0)+" of take-home)",comf],["Your price",m.c.price]];
  let h=`<thead><tr><th>Price point</th><th>Price</th><th>All-in housing</th><th>% of take-home</th><th>Left each month</th><th>Emergency fund after</th><th>Planner view</th></tr></thead><tbody>`;
  rows.forEach(([n,p])=>{
    if(!p){h+=`<tr><td>${n}</td><td class="num">—</td><td colspan="5" class="mini">Not reachable with this budget</td></tr>`;return;}
    const x=model({price:p}), v=verdictOf(checks(x,x.t==="primary"?rentVsBuy(x,30):null));
    h+=`<tr${n==="Your price"?' class="hl"':""}><td>${n}</td><td class="num">${usd(p)}</td><td class="num">${usd(x.houseAll)}</td><td class="num">${pct(x.share,0)}</td><td class="num ${x.margin>=0?"pos":"neg"}">${sgnUsd(x.margin)}</td><td class="num">${isFinite(x.efM)?x.efM.toFixed(1)+" mo":"—"}</td><td>${pill(v.cls,v.txt)}</td></tr>`;});
  document.getElementById("sh-cmp").innerHTML=h+"</tbody>";
}
function renderRvb(m,rvb){
  const card=document.getElementById("sh-rvb-card");
  if(!rvb){card.hidden=true;return;} card.hidden=false;
  const Y=Math.min(30,Math.max(15,S.years+5)), yr0=new Date().getFullYear();
  document.getElementById("sh-rvb-cap").textContent=`Net worth if you buy (home equity after a ${pct(S.sellCost,0)} cost to sell, plus savings) vs. if you keep renting at ${usd(m.X.housingNow)}/mo and invest the down payment and any monthly difference at ${pct(S.invRet,1)} after tax. Home prices grow ${pct(S.appr,1)} a year; rent and costs ${pct(S.rentGrowth,1)}.`;
  const series=[{n:"Buy",c:"--accent",pts:rvb.own.slice(0,Y+1).map((v,y)=>[y,v])},{n:"Keep renting",c:"--c-refi30",pts:rvb.rent.slice(0,Y+1).map((v,y)=>[y,v])}];
  const vl=[{x:S.years,l:"You move: yr "+S.years,c:"--ink"}];
  lineChart(document.getElementById("sh-chart"),series,{label:"Net worth, buying vs renting",h:260,vlines:vl,
    yfmt:v=>money(v).replace(".0k","k"),tfmt:usd,tipTitle:y=>`Year ${y} (${yr0+y})`,
    xticks:(a,b)=>{const s=b<=15?1:b<=20?2:5,t=[];for(let x=0;x<=b;x+=s)t.push({x,l:"Yr "+x});return t;}});
  document.getElementById("sh-lg").innerHTML=series.map(s=>`<span><i style="background:var(${s.c})"></i>${s.n}</span>`).join("");
  const d=rvb.own[S.years]-rvb.rent[S.years];
  document.getElementById("sh-rvb-call").innerHTML=(rvb.be==null?`<b>Renting stays ahead for 30 years</b> at these assumptions.`:`<b>Buying pulls ahead after ${rvb.be} years.</b>`)+
    ` If you move after ${S.years} years, buying leaves you ${d>=0?"ahead":"behind"} by ${usd(Math.abs(d))}. Mortgage-interest deductions are left out because most households take the standard deduction.`;
}

/* ---------- wiring ---------- */
BUY.onChange(render);
BUY.onPreset(k=>{S=Object.assign(clone(DEFAULTS),BUDGETS[k]||{});try{localStorage.removeItem(KEY);}catch(e){} buildRail();});
let rz; window.addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(render,120);});
buildRail(); render();
})();

(function(){
"use strict";

/* Mortgage Decision Planner: "Can I buy?" tab.  Plain JavaScript, no libraries.
   Sample households below are FICTIONAL.  Guideline limits are 2026 agency rules, simplified:
   - Conforming loan limit $832,750 (most counties), up to $1,249,125 in high-cost areas (FHFA).
   - FHA limit $541,287 to $1,249,125 by county; upfront MIP 1.75%; annual MIP 0.50%-0.75% (HUD).
   - VA funding fee 2.15% / 1.5% / 1.25% first use, 3.3% / 1.5% / 1.25% after (VA).
   - Fannie Mae DU allows total DTI up to 50%; second homes need 10% down and 2 months reserves;
     one-unit investment purchases need 15% down and 6 months reserves; 75% of rent counts as income. */

const {RD,MKT30,MKT15,money,usd,sgnUsd,pct,css,esc,pmt,fmtIn,parseIn,kpi,lineChart}=window.MDP;
const KEY="mortgage-decision-planner-buy-v1";
const PREM={primary:0, second:.00375, invest:.0075};   // typical rate premium over a primary-home quote
const mkt=(term,type)=>Math.round(((term===15?MKT15:MKT30)+PREM[type])*1e4)/1e4;

const LIMITS={conf:832750, confHigh:1249125, fhaFloor:541287, fhaCeil:1249125};
const BASE={income:165000, debts:650, housingNow:2600, cash:120000, score:"740",
  type:"primary", price:525000, downPct:.10, taxPct:.010, ins:2100, hoa:0, rent:0,
  program:"conv", term:30, rate:mkt(30,"primary"), ccPct:.03, points:0, vaFirst:true, pmiOverride:null,
  confLimit:LIMITS.conf, fhaLimit:LIMITS.fhaFloor};
const PRESETS={
  first:Object.assign({},BASE,{preset:"first"}),
  vac:  Object.assign({},BASE,{preset:"vac", income:210000, debts:450, housingNow:2450, cash:190000, type:"second", price:420000, downPct:.20, taxPct:.009, ins:2400, hoa:150, rate:mkt(30,"second")}),
  inv:  Object.assign({},BASE,{preset:"inv", income:210000, debts:450, housingNow:2450, cash:160000, type:"invest", price:340000, downPct:.25, taxPct:.011, ins:1800, rent:2700, rate:mkt(30,"invest")})
};
const clone=o=>JSON.parse(JSON.stringify(o));
let B=clone(PRESETS.first);
try{const raw=localStorage.getItem(KEY); if(raw){const p=JSON.parse(raw); if(p&&isFinite(p.price)) B=Object.assign(clone(PRESETS.first),p);}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(B));}catch(e){}}

const SCORES=[["760","760+"],["740","740–759"],["720","720–739"],["700","700–719"],["680","680–699"],["660","660–679"],["640","640–659"],["620","620–639"],["580","580–619"]];
const TYPES=[["primary","Primary home"],["second","Second / vacation home"],["invest","Investment / rental"]];
const PROGS=[["conv","Conventional"],["fha","FHA"],["va","VA"]];
const TYPE_NAME=Object.fromEntries(TYPES), SCORE_NAME=Object.fromEntries(SCORES);

/* ---------- rules ---------- */
// Approximate borrower-paid PMI, % of loan per year, by LTV band and credit score (public rate cards, rounded).
const PMI={97:[.58,.70,.87,1.01,1.24,1.64,1.87,1.97,1.97],95:[.38,.48,.60,.73,.87,1.24,1.40,1.50,1.50],
           90:[.28,.34,.42,.51,.62,.90,1.02,1.09,1.09],85:[.19,.20,.23,.25,.28,.38,.40,.44,.44]};
function pmiEst(score,ltv){ if(ltv<=.80)return 0; const i=SCORES.findIndex(s=>s[0]===score);
  const band=ltv>.95?97:ltv>.90?95:ltv>.85?90:85; return PMI[band][Math.max(0,i)]/100; }
function fhaMip(base,ltv,term){
  const big=base>726200;
  if(term>15) return big?(ltv>.95?.0075:.0070):(ltv>.95?.0055:.0050);
  return big?(ltv>.90?.0065:ltv>.78?.0040:.0015):(ltv>.90?.0040:.0015);
}
function vaFee(first,down){ return down>=.10?.0125:down>=.05?.015:first?.0215:.033; }
function minDown(prog,type,jumbo,score){
  if(prog==="va")return 0;
  if(prog==="fha")return +score>=580?.035:.10;
  if(jumbo)return type==="primary"?.10:type==="second"?.15:.20;
  return type==="primary"?.03:type==="second"?.10:.15;
}
function reservesMonths(prog,type,jumbo){ if(jumbo)return type==="primary"?6:12; return type==="invest"?6:type==="second"?2:0; }
function limitsFor(prog,jumbo){
  if(prog==="fha")return {name:"FHA",stdFront:.31,stdBack:.43,maxFront:.469,maxBack:.569,maxNote:"with automated underwriting approval"};
  if(prog==="va") return {name:"VA",stdFront:null,stdBack:.41,maxFront:null,maxBack:.50,maxNote:"above 41% only with strong residual income; many lenders stop near 50%"};
  if(jumbo)       return {name:"Jumbo",stdFront:null,stdBack:.43,maxFront:null,maxBack:.45,maxNote:"typical lender limits; jumbo rules vary by lender"};
  return {name:"Conventional",stdFront:null,stdBack:.45,maxFront:null,maxBack:.50,maxNote:"Fannie Mae's automated underwriting maximum, with strong credit and reserves"};
}
const COMF={front:.28,back:.36};
const pl=v=>pct(v,Math.round(v*1000)%10?1:0);   // 45% or 46.9%

/* ---------- model ---------- */
function calc(over){
  const X=Object.assign({},B,over||{});
  const type=X.type, prog=type==="primary"?X.program:"conv";
  const price=Math.max(0,+X.price||0), down=Math.max(0,Math.min(1,+X.downPct||0));
  const base=price*(1-down), ltv=price>0?Math.round(base/price*1e6)/1e6:0;   // rounded so 90.0% doesn't land in the 90.01% PMI band
  const jumbo=prog==="conv"&&base>X.confLimit;
  const upRate=prog==="fha"?.0175:prog==="va"?vaFee(X.vaFirst,down):0;
  const loan=base*(1+upRate), n=X.term*12;
  const pi=pmt(loan,X.rate,n), tax=price*X.taxPct/12, ins=(+X.ins||0)/12, hoa=+X.hoa||0;
  let mi=0, miRate=0;
  if(prog==="conv"&&ltv>.80){ miRate=X.pmiOverride!=null?X.pmiOverride:pmiEst(X.score,ltv); mi=miRate*base/12; }
  if(prog==="fha"){ miRate=fhaMip(base,ltv,X.term); mi=miRate*base/12; }
  const pitia=pi+tax+ins+hoa+mi, incMo=(+X.income||0)/12;
  let qualInc=incMo, housingDebt, netRent=null;
  if(type==="primary") housingDebt=pitia;
  else if(type==="second") housingDebt=(+X.housingNow||0)+pitia;
  else { netRent=.75*(+X.rent||0)-pitia; if(netRent>=0){qualInc+=netRent; housingDebt=+X.housingNow||0;} else housingDebt=(+X.housingNow||0)-netRent; }
  const front=type==="primary"&&incMo>0?pitia/incMo:null;
  const back=qualInc>0?(housingDebt+(+X.debts||0))/qualInc:Infinity;
  const pts=loan*(+X.points||0), cc=price*X.ccPct, dp=price*down;
  const cashToClose=dp+cc+pts, resM=reservesMonths(prog,type,jumbo), resReq=resM*pitia;
  const cashLeft=(+X.cash||0)-cashToClose;
  const L=limitsFor(prog,jumbo), minD=minDown(prog,type,jumbo,X.score);
  const overFha=prog==="fha"&&base>X.fhaLimit, overJumboCeil=prog==="conv"&&base>LIMITS.confHigh&&X.confLimit<=LIMITS.confHigh;
  const monthlyOut=housingDebt+(+X.debts||0);
  return {X,type,prog,price,down,base,ltv,jumbo,upRate,loan,pi,tax,ins,hoa,mi,miRate,pitia,incMo,qualInc,housingDebt,netRent,front,back,
    pts,cc,dp,cashToClose,resM,resReq,cashLeft,L,minD,overFha,overJumboCeil,monthlyOut,
    lowScore:(prog==="conv"&&+X.score<620)||(jumbo&&+X.score<700)};
}
function status(c){
  if(c.down+1e-9<c.minD) return {cls:"bad",txt:"Down payment too low",why:`${c.L.name} ${TYPE_NAME[c.type].toLowerCase()} loans need at least ${pct(c.minD,1)} down.`};
  if(c.overFha) return {cls:"bad",txt:"Over FHA limit",why:`The loan is above your county's FHA limit of ${usd(c.X.fhaLimit)}.`};
  if(c.lowScore) return {cls:"bad",txt:"Credit score too low",why:c.jumbo?"Jumbo lenders usually want 700 or higher.":"Conventional loans need at least 620."};
  if(c.cashLeft<0) return {cls:"bad",txt:"Not enough cash",why:`Closing needs ${usd(c.cashToClose)}; you have ${usd(c.X.cash)}.`};
  if(c.cashLeft<c.resReq) return {cls:"bad",txt:"Short on reserves",why:`Lenders want ${c.resM} months of payments (${usd(c.resReq)}) left after closing.`};
  const f=c.front, L=c.L;
  if(c.back<=COMF.back&&(f==null||f<=COMF.front)) return {cls:"ok",txt:"Comfortable",why:"Within the classic 28% housing / 36% total-debt guideline."};
  if(c.back<=L.stdBack&&(f==null||L.stdFront==null||f<=L.stdFront)) return {cls:"ok",txt:"Approvable",why:`Within the ${L.name} standard of ${pct(L.stdBack,0)} total debt${L.stdFront?" and "+pct(L.stdFront,0)+" housing":""}.`};
  if(c.back<=L.maxBack&&(f==null||L.maxFront==null||f<=L.maxFront)) return {cls:"warn",txt:"Stretch",why:`Possible up to ${pl(L.maxBack)}, ${L.maxNote}.`};
  return {cls:"bad",txt:"Over the limit",why:`Total debt is ${pct(c.back,1)} of income; the ${L.name} maximum is about ${pl(L.maxBack)}.`};
}
// Largest price that passes the chosen target with the current down payment %.
function feasible(c,target){
  if(c.down+1e-9<c.minD||c.overFha||c.overJumboCeil||c.lowScore) return "limit";
  if(c.cashLeft<c.resReq) return "cash";
  const fl=target==="comf"?COMF.front:target==="std"?c.L.stdFront:c.L.maxFront;
  const bl=target==="comf"?COMF.back:target==="std"?c.L.stdBack:c.L.maxBack;
  if(c.back>bl+1e-12||(c.front!=null&&fl!=null&&c.front>fl+1e-12)) return "dti";
  return "";
}
function maxPrice(target){
  let lo=0,hi=5e6;
  if(feasible(calc({price:hi}),target)==="")return {price:hi,why:"over $5M"};
  for(let k=0;k<50;k++){const mid=(lo+hi)/2; if(feasible(calc({price:mid}),target)==="")lo=mid; else hi=mid;}
  const why=feasible(calc({price:lo*1.003+100}),target);
  return {price:Math.floor(lo/1000)*1000, why};
}

/* ---------- rail ---------- */
const GROUPS=[
 {t:"Your household",open:true,f:[["income","Gross annual income","usd","Before tax, all borrowers combined"],["debts","Other monthly debt payments","usd","Car, student loans, card minimums, child support. Not utilities or insurance"],["housingNow","Current housing payment","usd","Rent or mortgage. Counts only if you keep it, as when buying a vacation home or rental"],["cash","Cash available","usd","For down payment, closing costs and reserves"],["score","Credit score","sel",null,SCORES]]},
 {t:"The home",open:true,f:[["type","Property type","sel",null,TYPES],["price","Purchase price","usd"],["downPct","Down payment","pct"],["taxPct","Property tax rate","pct","Effective rate on the price; varies widely by county"],["ins","Homeowners insurance (annual)","usd"],["hoa","HOA or condo dues (monthly)","usd"],["rent","Expected rent (monthly)","usd","Counts only for a rental, at 75%. Vacation-home rent can't be used to qualify"]]},
 {t:"The loan",open:true,f:[["program","Loan program","sel",null,PROGS],["term","Term","sel",null,[["30","30 years"],["15","15 years"]]],["rate","Interest rate","pct","_rate"],["_mkt","","btn"],["ccPct","Closing costs, % of price","pct","Lender, title, escrow and prepaid items; typically 2–5%"],["points","Discount points","pct","Each point is 1% of the loan, paid to lower the rate"],["vaFirst","First use of VA benefit","chk","Only affects the VA funding fee"],["pmiOverride","Mortgage insurance rate","pctOpt","Blank uses an estimate for your credit score"]]},
 {t:"County loan limits (2026)",open:false,f:[["confLimit","Conforming limit","usd","$832,750 in most counties; up to $1,249,125 in high-cost areas"],["fhaLimit","FHA limit","usd","$541,287 to $1,249,125 depending on county"]]}
];
function rateHint(){
  if(!RD)return "Enter your quote";
  const base=B.term===15?MKT15:MKT30, d=B.term===15?RD.daily15.date:RD.daily30.date;
  return `National ${B.term}-year average ${pct(base)} on ${d} for a primary home. Second homes typically price about 0.25–0.5 points higher, rentals 0.5–1 point higher`;
}
function buildRail(){
  const rail=document.getElementById("buy-rail"); rail.textContent="";
  GROUPS.forEach(g=>{
    const d=document.createElement("details"); d.className="grp"; d.open=g.open;
    const s=document.createElement("summary"); s.textContent=g.t; d.appendChild(s);
    const box=document.createElement("div"); box.className="fields";
    g.f.forEach(([key,label,kind,hint,opts])=>{
      const id="buy-in-"+key, row=document.createElement("div"); row.className="field"+(kind==="sel"?" wide":"");
      if(kind==="btn"){const b=document.createElement("button");b.type="button";b.className="btn";b.textContent="Use today's national average";b.style.gridColumn="1/-1";
        b.addEventListener("click",()=>{B.rate=mkt(B.term,B.type);buildRail();update();}); row.appendChild(b); box.appendChild(row); return;}
      const lab=document.createElement("label"); lab.htmlFor=id; lab.textContent=label;
      if(hint){const h=document.createElement("span");h.className="hint";h.textContent=hint==="_rate"?rateHint():hint;lab.appendChild(h);}
      if(kind==="chk"){const c=document.createElement("input");c.type="checkbox";c.id=id;c.checked=!!B[key];c.style.justifySelf="end";c.style.accentColor="var(--accent)";
        c.addEventListener("change",()=>{B[key]=c.checked;update();}); row.append(lab,c); box.appendChild(row); return;}
      if(kind==="sel"){const sel=document.createElement("select");sel.id=id;
        opts.forEach(([v,t])=>{const o=document.createElement("option");o.value=v;o.textContent=t;sel.appendChild(o);});
        sel.value=String(B[key]);
        if(key==="program"&&B.type!=="primary"){sel.value="conv";sel.disabled=true;}
        sel.addEventListener("change",()=>{
          if(key==="term"){B.term=+sel.value; B.rate=mkt(B.term,B.type); buildRail();}
          else if(key==="type"){B.type=sel.value; if(B.type!=="primary")B.program="conv"; B.rate=mkt(B.term,B.type); if(B.downPct<minDown(B.program,B.type,false,B.score))B.downPct=minDown(B.program,B.type,false,B.score); buildRail();}
          else if(key==="program"){B.program=sel.value; const md=minDown(B.program,B.type,false,B.score); if(B.program==="va")B.downPct=0; else if(B.downPct<md)B.downPct=md; buildRail();}
          else B[key]=sel.value;
          update();});
        row.append(lab,sel); box.appendChild(row); return;}
      const pctK=kind==="pct"||kind==="pctOpt";
      const wrap=document.createElement("div"); wrap.className="inp"+(kind==="usd"?" pre":pctK?" post":"");
      const inp=document.createElement("input"); inp.id=id; inp.type="text"; inp.inputMode="decimal"; inp.value=fmtIn(B[key],pctK?"pct":kind);
      if(kind==="pctOpt")inp.placeholder="auto";
      inp.addEventListener("input",()=>{
        if(kind==="pctOpt"&&inp.value.trim()===""){B[key]=null;update();return;}
        const v=parseIn(inp.value,pctK?"pct":kind); if(v==null)return; B[key]=Math.max(0,v); update();});
      wrap.appendChild(inp);
      if(kind==="usd"||pctK){const u=document.createElement("span");u.className="u";u.textContent=kind==="usd"?"$":"%";wrap.appendChild(u);}
      row.append(lab,wrap); box.appendChild(row);
    });
    d.appendChild(box); rail.appendChild(d);
  });
}

/* ---------- render ---------- */
const LISTENERS=[];
function update(){ save(); render(); LISTENERS.forEach(f=>f()); }
// Let the "Should I buy?" tab read this tab's home and loan, and re-render when they change.
const PRESET_LISTENERS=[];
window.MDP.buy={state:()=>B, calc:o=>calc(o), maxPrice:t=>maxPrice(t), onChange:f=>LISTENERS.push(f), onPreset:f=>PRESET_LISTENERS.push(f), typeName:t=>TYPE_NAME[t]};
function pill(cls,txt){return `<span class="pill ${cls}">${txt}</span>`;}
function render(){
  const c=calc(), st=status(c);
  renderKpis(c,st); renderPay(c); renderDti(c,st); renderMax(c); renderCash(c); renderRules(c); renderDown(c);
}
function renderKpis(c,st){
  const mp=maxPrice("std");
  document.getElementById("buy-kpis").innerHTML=[
    kpi("Monthly housing payment",usd(c.pitia),`Principal, interest, tax, insurance${c.hoa?", HOA":""}${c.mi?", mortgage insurance":""}`),
    kpi(c.type==="primary"?"Housing ratio":"Housing ratio",c.front==null?"n/a":pct(c.front,1),c.front==null?"Lenders use total debt for second homes and rentals":"Housing payment ÷ gross income · guideline 28%"),
    kpi("Total debt ratio",pct(c.back,1),`All debts ÷ gross income · ${c.L.name} standard ${pct(c.L.stdBack,0)}`),
    kpi("Cash to close",usd(c.cashToClose),c.cashLeft>=0?`${usd(c.cashLeft)} left after closing`:`${usd(-c.cashLeft)} short`),
    kpi("Verdict",pill(st.cls,st.txt).replace("pill ","pill big "),esc(st.why),st.cls==="ok"),
    kpi("Max price at standard limits",mp.price>=5e6?"$5M+":money(mp.price),mp.why==="cash"?"Limited by cash":mp.why==="limit"?"Limited by loan rules":"Limited by debt-to-income",false)
  ].join("");
}
function renderPay(c){
  const rows=[["Principal & interest",c.pi,"--c-refi15"],["Property tax",c.tax,"--c-real"],["Homeowners insurance",c.ins,"--c-tax"]];
  if(c.hoa)rows.push(["HOA / condo dues",c.hoa,"--c-cash"]);
  if(c.mi)rows.push([c.prog==="fha"?"FHA mortgage insurance":"Private mortgage insurance (PMI)",c.mi,"--c-hsa"]);
  const max=c.pitia||1;
  let h=rows.map(([l,v,col])=>`<div class="wr"><span class="l">${l}</span><span class="a">${usd(v)}</span><span class="bar"><i style="width:${(v/max*100).toFixed(1)}%;background:var(${col})"></i></span></div>`).join("");
  h+=`<div class="wr sub total"><span class="l">Total housing payment</span><span class="a">${usd(c.pitia)}</span></div>`;
  if(c.type!=="primary")h+=`<div class="wr"><span class="l">Plus your current housing payment</span><span class="a">${usd(c.X.housingNow)}</span></div>`;
  if(c.netRent!=null)h+=`<div class="wr"><span class="l">75% of rent minus this payment (net rental ${c.netRent>=0?"income":"loss"})</span><span class="a ${c.netRent>=0?"pos":"neg"}">${sgnUsd(c.netRent)}</span></div>`;
  h+=`<div class="wr"><span class="l">Other monthly debts</span><span class="a">${usd(c.X.debts)}</span></div>`;
  document.getElementById("buy-pay").innerHTML=h;
  const loanTxt=c.upRate?` (${usd(c.base)} plus a ${pct(c.upRate,2)} ${c.prog==="fha"?"upfront MIP":"funding fee"} financed into the loan)`:"";
  document.getElementById("buy-pay-cap").textContent=`${usd(c.loan)} loan${loanTxt} at ${pct(c.X.rate)} for ${c.X.term} years, ${pct(c.ltv,1)} loan-to-value.`;
}
function renderDti(c,st){
  document.getElementById("buy-dti-cap").textContent=`Gross income ${usd(c.qualInc)}/mo${c.netRent>0?" including net rent":""}. Each program checked with the same price; down payment raised to the program minimum if needed.`;
  const progs=c.type==="primary"?["conv","fha","va"]:["conv"];
  let h=`<thead><tr><th>Program</th><th>Down</th><th>Payment</th><th>Housing ratio</th><th>Total debt ratio</th><th>Standard / max</th><th>Result</th></tr></thead><tbody>`;
  progs.forEach(p=>{
    const md=minDown(p,c.type,false,c.X.score);
    const over={program:p}; if(p==="va")over.downPct=c.X.program==="va"?c.X.downPct:0; else if(c.X.downPct<md)over.downPct=md;
    const x=calc(over), s=status(x);
    h+=`<tr${p===c.prog?' class="hl"':""}><td>${x.L.name}${p==="va"?" <span class='mini'>(if eligible)</span>":""}</td><td class="num">${pct(x.down,1)}</td><td class="num">${usd(x.pitia)}</td><td class="num">${x.front==null?"—":pct(x.front,1)}</td><td class="num">${pct(x.back,1)}</td><td class="num">${pct(x.L.stdBack,0)} / ${pl(x.L.maxBack)}</td><td>${pill(s.cls,s.txt)}</td></tr>`;
  });
  document.getElementById("buy-dti").innerHTML=h+"</tbody>";
  document.getElementById("buy-dti-note").innerHTML=`<b>${esc(st.txt)}:</b> ${esc(st.why)} `+
    (c.type==="second"?"A vacation home's payment is added on top of the one you already pay, and expected rental income can't be used to qualify. ":"")+
    (c.type==="invest"?"For a rental, lenders count 75% of the expected rent against the new payment; a shortfall is added to your debts. ":"")+
    "Comfortable means 28% of gross income or less for housing and 36% or less for all debts.";
}
function renderMax(c){
  const T=[["comf","Comfortable","28% housing / 36% total debt"],["std","Standard",`${c.L.name} standard, ${pct(c.L.stdBack,0)} total debt${c.L.stdFront?" / "+pct(c.L.stdFront,0)+" housing":""}`],["max","Maximum",`${c.L.name} maximum, ${pl(c.L.maxBack)} total debt`]];
  document.getElementById("buy-max-cap").textContent=`Solved backward from your income, debts, cash, rate and ${pct(c.down,1)} down payment. Tax, insurance and mortgage insurance scale with the price.`;
  const why={dti:"Debt-to-income",cash:"Cash for down payment, closing and reserves",limit:"Loan limit or down-payment rules","over $5M":"—"};
  let h=`<thead><tr><th>Target</th><th>Max price</th><th>Loan</th><th>Payment</th><th>Cash to close</th><th>Limited by</th></tr></thead><tbody>`;
  const res={};
  T.forEach(([k,n,d])=>{const m=maxPrice(k); res[k]=m.price; const x=calc({price:m.price});
    h+=`<tr${k==="std"?' class="hl"':""}><td><b>${n}</b><div class="mini">${esc(d)}</div></td><td class="num">${usd(m.price)}</td><td class="num">${usd(x.loan)}</td><td class="num">${usd(x.pitia)}</td><td class="num">${usd(x.cashToClose)}</td><td>${why[m.why]||"—"}</td></tr>`;});
  document.getElementById("buy-max").innerHTML=h+"</tbody>";
  // chart: total debt ratio as the price rises
  const hiX=Math.max(c.price*1.6,(res.max||0)*1.15,200000), loX=Math.max(50000,c.price*.4), N=60, pts=[];
  for(let i=0;i<=N;i++){const p=loX+(hiX-loX)*i/N; pts.push([p,Math.min(1,calc({price:p}).back)]);}
  lineChart(document.getElementById("buy-chart"),[{n:"Total debt ratio",c:"--accent",pts}],{label:"Total debt ratio by purchase price",h:230,
    hlines:[{y:COMF.back,l:"Comfortable 36%",c:"--ok"},{y:c.L.stdBack,l:"Standard "+pct(c.L.stdBack,0),c:"--warn"},{y:c.L.maxBack,l:"Max "+pl(c.L.maxBack),c:"--bad"}],
    vlines:[{x:c.price,l:"Your price "+money(c.price),c:"--ink"}],
    yfmt:v=>(v*100).toFixed(0)+"%",tfmt:v=>pct(v,1),tipTitle:x=>"Price "+usd(x),
    xticks:(a,b)=>{const st=(b-a)>1.2e6?250000:(b-a)>500000?100000:50000,t=[];for(let x=Math.ceil(a/st)*st;x<=b;x+=st)t.push({x,l:money(x)});return t;}});
  document.getElementById("buy-lg").innerHTML=`<span><i style="background:var(--accent)"></i>Your total debt ratio at each price</span>`;
}
function renderCash(c){
  const rows=[["Down payment ("+pct(c.down,1)+")",c.dp],["Closing costs ("+pct(c.X.ccPct,1)+" of price)",c.cc]];
  if(c.pts)rows.push(["Discount points ("+pct(c.X.points,2)+")",c.pts]);
  const max=Math.max(c.X.cash,c.cashToClose,1);
  let h=rows.map(([l,v])=>`<div class="wr"><span class="l">${l}</span><span class="a">${usd(v)}</span><span class="bar"><i style="width:${(v/max*100).toFixed(1)}%;background:var(--accent)"></i></span></div>`).join("");
  h+=`<div class="wr sub"><span class="l">Cash to close</span><span class="a">${usd(c.cashToClose)}</span></div>`;
  h+=`<div class="wr"><span class="l">Cash available</span><span class="a">${usd(c.X.cash)}</span></div>`;
  if(c.resM)h+=`<div class="wr"><span class="l">Reserves lenders require (${c.resM} months of payments)</span><span class="a">${usd(c.resReq)}</span></div>`;
  const left=c.cashLeft, mo=c.monthlyOut>0?left/c.monthlyOut:0;
  h+=`<div class="wr sub total"><span class="l">Left after closing</span><span class="a ${left>=c.resReq?"pos":"neg"}">${usd(left)}</span></div>`;
  document.getElementById("buy-cash").innerHTML=h;
  document.getElementById("buy-cash-note").innerHTML=(left>0?`That covers about <b>${mo.toFixed(1)} months</b> of all housing and debt payments. Three to six months is a sensible cushion after a purchase.`:`<b>Not enough cash.</b> Lower the price or down payment, or add savings.`)+
    (c.upRate?` The ${c.prog==="fha"?"FHA upfront premium":"VA funding fee"} (${usd(c.loan-c.base)}) is financed into the loan, so it isn't in cash to close.`:"");
}
function renderRules(c){
  const t=c.type, X=c.X;
  document.getElementById("buy-rules-cap").textContent=`${TYPE_NAME[t]} with a ${c.L.name} loan, credit score ${SCORE_NAME[X.score]}.`;
  const miEnd=c.prog==="fha"?(c.down>=.10?"FHA premiums end after 11 years with 10%+ down":"FHA premiums last for the life of the loan with under 10% down; refinancing later is the usual way out")
    :c.prog==="va"?"VA loans have no monthly mortgage insurance":c.mi?"PMI can be dropped at 80% loan-to-value and ends automatically at 78%":"No mortgage insurance at 20% or more down";
  const items=[
    ["Minimum down payment",`${pct(c.minD,1)} required · you have ${pct(c.down,1)}`,c.down+1e-9>=c.minD?pill("ok","Meets it"):pill("bad","Too low"),
      t==="primary"&&c.prog==="conv"?"3% down needs a first-time-buyer program such as HomeReady or Home Possible; 5% otherwise.":t==="second"?"Second homes need 10% down on conventional loans.":t==="invest"?"One-unit rentals need 15% down; 20–25% gets better pricing.":c.prog==="fha"?"3.5% with a 580+ score; 10% with 500–579.":"VA loans need no down payment with full entitlement."],
    ["Loan limit",c.prog==="fha"?`${usd(c.base)} vs FHA limit ${usd(X.fhaLimit)}`:c.prog==="va"?"No VA limit with full entitlement":`${usd(c.base)} vs conforming limit ${usd(X.confLimit)}`,
      c.overFha?pill("bad","Over limit"):c.jumbo?pill("warn","Jumbo"):pill("ok","Within limit"),
      c.jumbo?"Above the conforming limit the loan is a jumbo: stricter debt ratios, bigger down payment and more reserves.":"Check your county's limit; high-cost areas allow up to $1,249,125."],
    ["Occupancy",TYPE_NAME[t],t==="primary"?pill("ok","Any program"):pill("na","Conventional only"),
      t==="primary"?"You must move in within 60 days and live there at least a year.":t==="second"?"Must be a one-unit home a reasonable distance from your main home, for your own use, not a full-time rental.":"FHA and VA can't be used for rentals; 75% of documented or appraised rent counts toward income."],
    ["Credit score",SCORE_NAME[X.score],c.lowScore?pill("bad","Below minimum"):pill("ok","Meets minimum"),
      c.jumbo?"Jumbo lenders usually want 700+.":c.prog==="fha"?"FHA allows 580 with 3.5% down.":c.prog==="va"?"VA sets no minimum; most lenders want 620.":"Conventional loans need 620; 740+ gets the best pricing and PMI."],
    ["Reserves after closing",c.resM?`${c.resM} months of payments, ${usd(c.resReq)}`:"None required by the program",c.cashLeft>=c.resReq?pill("ok","Covered"):pill("bad","Short"),
      t==="invest"?"Rentals need 6 months; more if you own other financed properties.":t==="second"?"Second homes need 2 months; owning other financed homes can add more.":"Not required here, but a cushion matters more than the rule."],
    ["Mortgage insurance",c.mi?`${usd(c.mi)}/mo (${pct(c.miRate,2)} a year${c.prog==="conv"&&X.pmiOverride==null?", estimate":""})`:"None",c.mi?pill("warn","Paying it"):pill("ok","None"),miEnd]
  ];
  if(t!=="primary")items.push(["Rate premium",`${pct(c.X.rate)} entered`,pill("na","Check quote"),t==="second"?"Second-home loans usually price about 0.25–0.5 points above primary-home rates.":"Investment loans usually price about 0.5–1 point above primary-home rates."]);
  document.getElementById("buy-rules").innerHTML=items.map(([t,v,p,w])=>`<div class="srow"><div><div class="t">${t}</div><div class="v">${v}</div></div>${p}<div class="w">${w}</div></div>`).join("");
}
function renderDown(c){
  const set=new Set([0,.03,.035,.05,.10,.15,.20,.25,+c.down.toFixed(4)]);
  const downs=[...set].filter(d=>d+1e-9>=c.minD&&d<1).sort((a,b)=>a-b);
  let h=`<thead><tr><th>Down</th><th>Down payment</th><th>Loan</th><th>Mortgage insurance</th><th>Monthly payment</th><th>Total debt ratio</th><th>Cash to close</th><th>Left after</th><th>Result</th></tr></thead><tbody>`;
  downs.forEach(d=>{const x=calc({downPct:d}), s=status(x), me=Math.abs(d-c.down)<1e-6;
    h+=`<tr${me?' class="hl"':""}><td>${pct(d,1)}${me?" · yours":""}</td><td class="num">${usd(x.dp)}</td><td class="num">${usd(x.loan)}</td><td class="num">${x.mi?usd(x.mi)+"/mo":"—"}</td><td class="num">${usd(x.pitia)}</td><td class="num">${pct(x.back,1)}</td><td class="num">${usd(x.cashToClose)}</td><td class="num ${x.cashLeft<x.resReq?"neg":""}">${usd(x.cashLeft)}</td><td>${pill(s.cls,s.txt)}</td></tr>`;});
  document.getElementById("buy-down").innerHTML=h+"</tbody>";
}

/* ---------- wiring ---------- */
function loadPreset(k){B=clone(PRESETS[k]);try{localStorage.removeItem(KEY);}catch(e){} buildRail();render();PRESET_LISTENERS.forEach(f=>f(k));LISTENERS.forEach(f=>f());}
document.getElementById("bp-first").addEventListener("click",()=>loadPreset("first"));
document.getElementById("bp-vac").addEventListener("click",()=>loadPreset("vac"));
document.getElementById("bp-inv").addEventListener("click",()=>loadPreset("inv"));
let rz; window.addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(render,120);});
if(window.matchMedia){try{window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",render);}catch(e){}}
buildRail(); render();
})();

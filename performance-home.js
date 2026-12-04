(()=>{
const dayFormat=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"});
function exchangeTime(raw){
 const value=String(raw??"").trim().replace(" ","T");
 if(!value)return NaN;
 return Date.parse(value+(/Z$|[+-]\d{2}:?\d{2}$/i.test(value)?"":"+08:00"));
}
function tradingDay(raw){
 const time=exchangeTime(raw);
 return Number.isFinite(time)?dayFormat.format(time):"";
}
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const get=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}};
const n=x=>{const v=Number(x);return Number.isFinite(v)?v:0};
const fmt=(x,d=2)=>new Intl.NumberFormat('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}).format(x);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function line(values,unit){
  if(!values.length)return '<p class="muted">Importiere deine BingX-Transaktionshistorie, um den Gewinn-/Verlustverlauf zu sehen.</p>';
  const all=[{date:values[0].date,value:0},...values];
  const W=820,H=330,left=94,right=18,top=22,bottom=59;
  let min=Math.min(0,...all.map(x=>x.value)),max=Math.max(0,...all.map(x=>x.value));
  if(min===max){min-=5;max+=5;}
  const magnitude=(max-min)/4;
  const power=Math.pow(10,Math.floor(Math.log10(Math.max(0.01,magnitude))));
  const candidate=[1,2,2.5,5,10].find(m=>m*power>=magnitude)||10;
  const tick=candidate*power;
  min=Math.floor(min/tick)*tick;max=Math.ceil(max/tick)*tick;
  if(max<=min)max=min+tick;
  const x=i=>left+i*(W-left-right)/Math.max(all.length-1,1);
  const y=v=>top+(max-v)*(H-top-bottom)/(max-min);
  const date=d=>{const parts=String(d||"").split("-");return parts.length===3?parts[2]+"."+parts[1]+"."+parts[0].slice(2):String(d||"")};
  const legend=(n)=>fmt(n,2)+" "+unit;
  let out='<div class="pChartFrame"><svg class="pEquitySvg" viewBox="0 0 '+W+' '+H+'" aria-label="Kumuliertes Ergebnis nach Datum" role="img">';
  const steps=Math.round((max-min)/tick);
  for(let i=0;i<=steps;i++){
    const v=min+i*tick,py=y(v);
    out+='<line x1="'+left+'" y1="'+py+'" x2="'+(W-right)+'" y2="'+py+'" stroke="'+(Math.abs(v)<tick/100?'#73829a':'#27344c')+'" stroke-dasharray="'+(Math.abs(v)<tick/100?'5 5':'2 4')+'"/>';
    out+='<text x="'+(left-11)+'" y="'+(py+4)+'" text-anchor="end" fill="#afbdd0" font-size="12">'+esc(legend(v))+'</text>';
  }
  const last=all.length-1,middle=Math.floor(last/2);
  for(const idx of [...new Set([0,middle,last])]){
    out+='<text x="'+x(idx)+'" y="'+(H-25)+'" text-anchor="'+(idx===0?'start':idx===last?'end':'middle')+'" fill="#afbdd0" font-size="13">'+esc(date(all[idx].date))+'</text>';
  }
  const linePath=all.map((p,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(p.value).toFixed(2)).join(' ');
  const fill=linePath+' L'+x(last).toFixed(2)+' '+y(0).toFixed(2)+' L'+x(0).toFixed(2)+' '+y(0).toFixed(2)+' Z';
  out+='<path d="'+fill+'" fill="#70a5ff" fill-opacity="0.09"/><path d="'+linePath+'" stroke="#79aaff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
  // Accessible tappable points; a tap or keyboard focus displays exact day and balance.
  all.forEach((p,i)=>{
    const xx=x(i).toFixed(2),yy=y(p.value).toFixed(2);
    out+='<circle class="pChartPoint" tabindex="0" role="button" aria-label="'+esc(date(p.date)+": "+legend(p.value))+'" data-date="'+esc(date(p.date))+'" data-value="'+esc(legend(p.value))+'" cx="'+xx+'" cy="'+yy+'" r="7" stroke="#101a30" stroke-width="2" fill="#79aaff" opacity="'+(i===0||i===last?'1':'0.68')+'"/>';
  });
  out+='</svg></div><div class="pPointReadout" role="status">Tippe einen Punkt an: Datum und exakter Zwischenstand erscheinen hier.</div>';
  return out;
}
function donut(good,bad,title,goodLabel,badLabel,unit){
  const count=good+bad;
  if(!count)return '<div class="pDonutEmpty">'+esc(title)+': noch keine Daten.</div>';
  const ratio=good/count,percentage=(ratio*100).toLocaleString('de-DE',{maximumFractionDigits:1})+" %";
  const safeGood=Math.max(0,good),safeBad=Math.max(0,bad);
  return '<div class="pDonutCard"><div class="pDonutTitle">'+esc(title)+'</div><div class="pDonutBody"><div class="pDonutRing" style="--donut-pct:'+(ratio*100).toFixed(4)+'%"><div class="pDonutCenter"><strong>'+percentage+'</strong><span>'+esc(goodLabel)+'</span></div></div><div class="pDonutLegend"><div><i class="pSwatch" style="background:#51d5a5"></i>'+esc(goodLabel)+': <b>'+esc(fmt(safeGood,unit?2:0))+(unit?" "+unit:"")+'</b></div><div><i class="pSwatch" style="background:#f07883"></i>'+esc(badLabel)+': <b>'+esc(fmt(safeBad,unit?2:0))+(unit?" "+unit:"")+'</b></div></div></div></div>';
}
function marketLabel(raw){
 const s=String(raw||"").toUpperCase();
 if(s.includes("MSFT"))return "Microsoft (MSFT)";
 if(s.includes("NVDA"))return "Nvidia (NVDA)";
 if(s.includes("NASDAQ100"))return "Nasdaq 100";
 if(s.includes("SP500"))return "S&P 500";
 if(s.includes("OILBRENT"))return "Brent-Öl";
 if(s==="BTC-USDT"||s==="BTC-USDC")return "Bitcoin";
 if(s==="HYPE-USDT")return "Hyperliquid (HYPE)";
 if(s==="SOL-USDT")return "Solana (SOL)";
 if(s==="XAUT-USDT")return "Gold (XAUT)";
 return s.replace("-USDT","").replace("-USDC","");
}
function bars(values){
 if(!values.length)return '<p class="muted">Noch keine Orderdaten.</p>';
 const max=Math.max(0.01,...values.map(x=>Math.abs(x.value)));
 return values.map(x=>'<div class="pBarRow"><span title="'+esc(x.label)+'">'+esc(marketLabel(x.label))+'</span><div class="pBarTrack"><div style="width:'+Math.max(1,100*Math.abs(x.value)/max)+'%;background:'+(x.value>=0?'#51d5a5':'#f07883')+'"></div></div><b style="color:'+(x.value>=0?'#51d5a5':'#f07883')+'">'+esc(fmt(x.value))+'</b></div>').join('');
}
function metric(id,s){$(id).textContent=s;}
function sum(a,fn){return a.reduce((v,x)=>v+fn(x),0)}
function showVolume(){
 const el=document.getElementById('pVolumeTotal'),meta=document.getElementById('pVolumeContext');
 if(!el||!meta)return;
 let record={};try{record=JSON.parse(localStorage.getItem('trading-lab-shared-volume-v1')||'{}')}catch{}
 const ref=record?.volumeReference||{};
 const amount=Number(ref.amount);
 if(Number.isFinite(amount)&&amount>0){
   el.textContent=fmt(amount)+' '+(ref.currency||'USDT');
   meta.textContent='BingX-Referenz · '+String(ref.period||'angegebener Zeitraum')+' · manuell hinterlegt, nicht live oder automatisch berechnet';
 }else{
   el.textContent='Nicht verfügbar';
   meta.textContent='Bitte erst im Reiter Cloud den BingX-Volumenwert hinterlegen. Die bisherigen CSV-Orders enthalten kein Handelsvolumen.';
 }
}
function render(){
 showVolume();
 const range=document.getElementById('pRange')?.value||'90';
 const cutoff=range==='all'?-Infinity:Date.now()-Number(range)*86400000;
 const inRange=raw=>range==='all'||(exchangeTime(raw)>=cutoff&&exchangeTime(raw)<=Date.now());
 const orders=get('trading-lab-exchange-orders-v1').filter(o=>o.quote==='USDT'&&inRange(o.date));
 const allLedger=get('trading-lab-futures-ledger-v1');
 const ledger=allLedger.filter(e=>inRange(e.time));
 const base=get('trading-research-lab-v1'); const journal=Array.isArray(base?.trades)?base.trades:[];
 const closes=orders.filter(o=>String(o.type).startsWith('Close'));
 const wins=closes.filter(o=>n(o.pnl)+n(o.fee)>0),losses=closes.filter(o=>n(o.pnl)+n(o.fee)<0);
 const profit=sum(wins,o=>n(o.pnl)+n(o.fee)), loss=-sum(losses,o=>n(o.pnl)+n(o.fee));
 metric('pCloseCount',String(closes.length));
 metric('pWinrate',closes.length?fmt(wins.length/closes.length*100,1)+' %':'–');
 metric('pPF',loss>0?fmt(profit/loss):profit>0?'∞':'–');
 metric('pAvgWin',wins.length?fmt(profit/wins.length):'–');
 metric('pAvgLoss',losses.length?fmt(-loss/losses.length):'–');
 const periodJournal=journal.filter(t=>range==="all"||t.date>=dayFormat.format(cutoff)&&t.date<=dayFormat.format(Date.now()));
 const jw=periodJournal.filter(t=>n(t.r)>0),jl=periodJournal.filter(t=>n(t.r)<0);
 metric('pCRV',jw.length&&jl.length?fmt((sum(jw,t=>n(t.r))/jw.length)/(-sum(jl,t=>n(t.r))/jl.length)):'Nicht verfügbar');
 const byCurrency={};for(const e of ledger){if(e.type==='Transfer')continue;const c=e.asset;if(c!=='USDT')continue;(byCurrency[c]??=[]).push(e)}
 let net=[],monthly=[];
 for(const [currency,entries] of Object.entries(byCurrency)){
   const total=sum(entries,e=>n(e.amount));net.push(currency+': '+fmt(total));
   const days={};for(const e of entries){const d=tradingDay(e.time);days[d]=(days[d]||0)+n(e.amount)}
   let running=0;let points=Object.entries(days).sort((a,b)=>a[0].localeCompare(b[0])).map(([date,val])=>({date,value:running+=val}));
   monthly.push({currency,points});
 }
 metric('pNet',net.length?net.join(' · '):'–');
 const used=ledger.filter(e=>e.asset==='USDT'&&e.type!=='Transfer');
 const total=sum(used,e=>n(e.amount));
 const hero=document.getElementById('pHeroNet');
 if(hero){
  hero.textContent=used.length?fmt(total)+' USDT':'–';
  hero.className=used.length?(total<0?'negative':'positive'):'';
 }
 const days={};
 const weekday=[0,0,0,0,0,0,0];
 for(const e of used){
  const day=tradingDay(e.time);
  if(day)days[day]=(days[day]||0)+n(e.amount);
  const ts=exchangeTime(e.time);
  if(!Number.isFinite(ts))continue;
  const wi=(new Date(day+'T00:00:00Z').getUTCDay()+6)%7;weekday[wi]+=n(e.amount);
 }
 const dayValues=Object.entries(days).sort((a,b)=>a[0].localeCompare(b[0]));
 let cumulative=0,peak=0,drawdown=0;
 for(const [,value] of dayValues){cumulative+=value;peak=Math.max(peak,cumulative);drawdown=Math.max(drawdown,peak-cumulative);}
 const worstDay=dayValues.length?dayValues.reduce((m,x)=>x[1]<m[1]?x:m):null;
 metric('pWorstDay',worstDay?fmt(Math.min(0,worstDay[1]))+' USDT':'–');
 metric('pDD',dayValues.length?fmt(drawdown)+' USDT':'–');
 metric('pFeesTotal',fmt(sum(used.filter(e=>e.type==='Trading fee'),e=>n(e.amount)))+' USDT');
 metric('pFundingTotal',fmt(sum(used.filter(e=>e.type==='Funding Fee'),e=>n(e.amount)))+' USDT');
 const wroot=document.getElementById('pWeekdays');
 if(wroot){
  const maxDay=Math.max(1,...weekday.map(v=>Math.abs(v)));
  wroot.innerHTML=['Mo','Di','Mi','Do','Fr','Sa','So'].map((day,i)=>'<div class="pWeekdayRow"><strong>'+day+'</strong><div class="pWeekdayTrack"><div class="pWeekdayFill" style="background:'+(weekday[i]>=0?'#51d5a5':'#f07883')+';width:'+Math.max(1,Math.abs(weekday[i])/maxDay*100)+'%"></div></div><span style="color:'+(weekday[i]>=0?'#51d5a5':'#f07883')+'">'+fmt(weekday[i])+' USDT</span></div>').join('');
 }

 $('pLines').innerHTML=monthly.map(x=>line(x.points,x.currency)).join('')||'<p class="muted">Noch keine Transaktionshistorie importiert.</p>';
 const pwin=closes.filter(o=>n(o.pnl)+n(o.fee)>0).length,pLoss=closes.filter(o=>n(o.pnl)+n(o.fee)<0).length;
 const winMoney=sum(wins,o=>n(o.pnl)+n(o.fee)), lossMoney=-sum(losses,o=>n(o.pnl)+n(o.fee));
 const donuts=$('pDonuts');
 if(donuts)donuts.innerHTML=donut(pwin,pLoss,'Schließungsorders: Gewinner vs. Verlierer','Gewinner','Verlierer','')+donut(winMoney,lossMoney,'Anteile am P&L der Schließungsorders (nicht Netto-Rendite)','Gewinnsumme','Verlustsumme','USDT');
 const readout=$('pLines');
 if(!readout.dataset.listenerAttached){
   readout.addEventListener('click',e=>showPoint(e.target.closest('.pChartPoint')));
   readout.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.pChartPoint')){e.preventDefault();showPoint(e.target)}});
   readout.dataset.listenerAttached='1';
 }
 function showPoint(point){if(!point)return;const box=point.closest('#pLines')?.querySelector('.pPointReadout');if(box)box.textContent=point.dataset.date+' · '+point.dataset.value;readout.querySelectorAll('.pChartPoint').forEach(p=>p.classList.toggle('selected',p===point));}
 const pairs={};for(const o of orders){const k=o.pair+'|'+o.quote; pairs[k]=(pairs[k]||0)+n(o.pnl)+n(o.fee)}
 const top=Object.entries(pairs).map(([k,value])=>({label:k.split('|')[0],currency:k.split('|')[1],value})).sort((a,b)=>b.value-a.value);
 $('pBest').innerHTML=bars(top.slice(0,6));
 $('pWorst').innerHTML=bars(top.slice(-6).reverse());
 const yr=Number($('pTaxYear').value);
 const filtered=allLedger.filter(e=>tradingDay(e.time).startsWith(String(yr))&&e.type!=='Transfer');
 const taxes={};for(const e of filtered){if(e.asset==='USDT'||e.asset==='USDC')taxes[e.asset]=(taxes[e.asset]||0)+n(e.amount)}
 const label=Object.keys(taxes).length?'Importierte Futures-Buchungen erfasst (einschließlich kleiner Nebenpositionen).':'Keine Buchungen';
 $('pTaxSource').textContent=label||'Noch keine Buchungen für '+yr;
 const fx=n($('pFx').value);
 // Tax uses all imported assets internally, including hidden minor balances.
 if(!Object.keys(taxes).length||fx<=0){metric('pTaxPreview','Nicht berechenbar');}
 else {const gross=Object.values(taxes).reduce((a,b)=>a+b,0);metric('pTaxPreview',gross<0?'0 € Rücklage (Verlust im Export)':'Ca. '+fmt(gross*fx)+' € steuerliche Bemessungsgrundlage (nur Näherung)');}
 $('pTaxApply').disabled=!Object.keys(taxes).length||fx<=0;
 $('pTaxApply').onclick=()=>{
  const gross=Object.values(taxes).reduce((a,b)=>a+b,0);
  const val=Math.max(0,gross*fx).toFixed(2);
  if(!confirm('Nur unverbindliche Schätzung übertragen? Kurs ist manuell und nicht historisch taggenau.'))return;
  const field=$('taxCapital');if(!field)return alert('Steuerformular nicht gefunden');
  const yearField=$('taxYear');if(yearField.value!==String(yr)){yearField.value=String(yr);yearField.dispatchEvent(new Event('change'));}
  field.dataset.source="manual";field.value=val;field.dispatchEvent(new Event('input',{bubbles:true}));
  document.getElementById('taxModule')?.scrollIntoView({behavior:'smooth'});
 };
 $('pUpdated').textContent='USDT-Auswertung · '+orders.length+' Orders · '+ledger.filter(e=>e.asset==='USDT').length+' Buchungen';
}
$('pRange')?.addEventListener('change',render);
window.addEventListener('lab-volume-updated',showVolume);
$('pRefresh').addEventListener('click',render);
$('pTaxYear').addEventListener('change',render);
$('pFx').addEventListener('input',render);
render();
})();
/* Verified BingX futures research: show data coverage and context, not a setup ranking. */
(()=>{
"use strict";
const endpoint="https://frankspindler1985-droid.github.io/trading-research-lab-web/";
const liveUrl="https://pgtolcxkbzbbhvhfzehb.supabase.co/functions/v1/live-market";
const names={"BTC-USDT":"Bitcoin","ETH-USDT":"Ethereum","SOL-USDT":"Solana","HYPE-USDT":"Hyperliquid","XRP-USDT":"XRP","ADA-USDT":"Cardano","ZEC-USDT":"Zcash"};
const watch=["BTC-USDT","SOL-USDT","HYPE-USDT","ETH-USDT","XRP-USDT","ADA-USDT","ZEC-USDT"];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nf=(value,d=2)=>Number(value).toLocaleString("de-DE",{minimumFractionDigits:d,maximumFractionDigits:d});
const formatPrice=value=>nf(value,value<1?5:value<100?3:2);
const when=date=>new Date(date).toLocaleString("de-DE",{timeZone:"Europe/Berlin",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
const isFresh=(date,ms)=>Number.isFinite(Date.parse(date))&&Date.now()-Date.parse(date)>-120000&&Date.now()-Date.parse(date)<ms;
async function json(url,timeout=14000){
 const response=await fetch(url+(url.includes("?")?"&":"?")+"v="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(timeout)});
 if(!response.ok)throw Error("HTTP "+response.status);
 return response.json();
}
function describeTrend(m){
 const h=m.h4,o=m.h1;
 const validBars=isFresh(m.closed_h1_at,110*60000)&&isFresh(m.closed_h4_at,350*60000);
 const complete=validBars&&h&&o&&[h.ema20,h.ema50,h.rsi14,o.ema20,o.ema50,o.rsi14,m.price].every(Number.isFinite);
 if(!complete)return {tone:"none",label:"Trenddaten fehlen"};
 const bull=h.ema20>h.ema50&&o.ema20>o.ema50&&m.price>h.ema20&&h.rsi14>51&&o.rsi14>50;
 const bear=h.ema20<h.ema50&&o.ema20<o.ema50&&m.price<h.ema20&&h.rsi14<49&&o.rsi14<50;
 return bull?{tone:"long",label:"Aufwärtstrend"}:bear?{tone:"short",label:"Abwärtstrend"}:{tone:"none",label:"Richtung nicht bestätigt"};
}
const pct24=value=>Number.isFinite(value)?(value>0?"+":"")+nf(value)+" %":"–";
function ready(){
 const host=document.getElementById("labView-setups");
 if(!host||document.getElementById("marketScanner"))return;
 const style=document.createElement("style");style.id="researchScannerV2";
 style.textContent=`
 #marketScanner{margin:0 0 16px;border:0;background:transparent;padding:0;min-width:0}
 #marketScanner .scan-header{display:flex;align-items:center;justify-content:space-between;gap:12px}
 #marketScanner .scan-header>div{min-width:0}
 #marketScanner #scanRefresh{width:auto;flex:0 0 auto;min-height:44px;padding-inline:12px;white-space:nowrap;font-size:12px}
 #marketScanner .scan-eyebrow{display:block;color:#a6bad3;font:700 11px/1.3 system-ui;text-transform:uppercase;letter-spacing:.11em}
 #marketScanner .researchTitle{font-size:clamp(23px,5vw,32px);line-height:1.13;margin:3px 0 0}
 #marketScanner .scan-hero{padding:16px;border:1px solid #405876;border-radius:16px;background:linear-gradient(125deg,#17263e,#10203a);margin:0 0 12px}
 #marketScanner .scan-status{margin:10px 0 0;color:#d2e0f3;font-size:12px}
 #marketScanner .scan-prep{margin:7px 0 0;color:#bacbe0;font-size:12px;line-height:1.5}
 #marketScanner #scanOpenPlan{margin-top:8px;min-height:44px;font-size:12px}
 #marketScanner .scan-risk{padding:10px 12px;margin:0 0 12px;border:1px solid #4d5670;border-left:3px solid #8da7cf;border-radius:9px;background:#1a2539;color:#e2ecfe;font-size:13px;line-height:1.45}
 #marketScanner .scan-risk.alert{border-left-color:#f6bf66;background:#342b20}
 #marketScanner .scanGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 #marketScanner .scanCard{border-radius:12px;padding:12px;background:#141e31;border:1px solid #344763;min-width:0;scroll-margin-top:125px}
 #marketScanner .scanCard:focus{outline:2px solid #70a5ff;outline-offset:1px}
 #marketScanner .scanCard h3{margin:0;font-size:15px;line-height:1.3}
 #marketScanner .scan-amount{text-align:right;font-size:18px;font-weight:720;line-height:1.2;font-variant-numeric:tabular-nums;white-space:nowrap}
 #marketScanner .scan-split{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
 #marketScanner .scanBias{display:inline-flex;font-size:11px;font-weight:700;padding:4px 7px;line-height:1.2;border:1px solid #4a6080;border-radius:20px;color:#c6d6ee}
 #marketScanner .scanBias.long{color:#7eeac7;border-color:#2b7e67}
 #marketScanner .scanBias.short{color:#ff9daf;border-color:#8b4552}
 #marketScanner .scan-chart,#marketScanner .scan-fold summary{display:inline-flex;align-items:center;min-height:44px}
 #marketScanner .scan-chart{padding:0 5px;color:#a9cbff;font-size:12px;white-space:nowrap}
 #marketScanner .scan-fold{margin:8px 0;border-radius:11px;border:1px solid #344763;background:#131e32;padding:0 12px}
 #marketScanner .scan-fold summary{display:list-item;padding:12px 0;cursor:pointer;font-size:13px;color:#deebff}
 #marketScanner .scannerHeat{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:0 0 10px}
 #marketScanner .heatCell{color:#eef5ff;text-align:left;cursor:pointer;border:1px solid #3b5273;border-radius:8px;padding:8px;background:#233551;min-width:0;min-height:44px}
 #marketScanner .heatCell.up{background:#164b42}#marketScanner .heatCell.down{background:#522536}
 #marketScanner .heatCell b,#marketScanner .heatCell span{display:block}
 #marketScanner .heatCell span{font-size:12px;margin-top:3px}
 #marketScanner .scanMicro{font-size:12px;color:#bacce3}
 #marketScanner .scan-detail-line{margin:0 0 10px;line-height:1.45}
 #marketScanner .scan-sources{font-size:11px;color:#a8bcd5}
 @media(max-width:660px){#marketScanner .scanGrid{grid-template-columns:1fr}#marketScanner .scannerHeat{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @media(max-width:360px){#marketScanner .scan-hero{padding:12px}#marketScanner .scan-hero .btn{font-size:11px;padding-inline:7px}}
 `;
 document.head.append(style);
 const section=document.createElement("section");section.id="marketScanner";
 section.innerHTML='<header class="scan-hero"><div class="scan-header"><div><span class="scan-eyebrow">BingX Perpetuals</span><h2 class="researchTitle">Markt-Scanner</h2></div><button class="btn primary" id="scanRefresh" type="button">↻ Live prüfen</button></div>'+
 '<p class="scan-status" id="scanStatus" role="status">Marktdaten werden überprüft …</p>'+
 '<p class="scan-prep">Keine belastbare Intraday-Zone aus dem Feed. Nutze deine vorbereiteten Chart-Zonen und prüfe beim Alarm deine Bestätigung.</p><button class="btn" id="scanOpenPlan" type="button">Meine Zonen öffnen</button></header>'+
 '<p class="scan-risk" id="scanEvents">US-Termine werden geladen …</p>'+
 '<div id="scanGrid" class="scanGrid"></div>'+
 '<details class="scan-fold" id="scanMarketDetails"><summary>24-Stunden-Bewegung · Heatmap</summary><div class="scannerHeat" id="scannerHeat"><span class="scanMicro">Lade Kurse …</span></div></details>'+
 '<details class="scan-fold"><summary>Makro &amp; Fed · Details</summary><div id="scannerMacro"><p class="scanMicro">Quellen werden geladen …</p></div></details>'+
 '<p class="scan-sources">Trendhinweis aus H1/H4. Kein Handelssignal und keine Aussage zu Markt-Balance.</p>';
 const plan=host.querySelector(".marketZoneDetails");
 host.insertBefore(section,plan||host.firstChild.nextSibling);
 const planButton=section.querySelector("#scanOpenPlan");
 if(plan)planButton.addEventListener("click",()=>{
  plan.open=true;
  const summary=plan.querySelector("summary");
  summary?.focus({preventScroll:true});
  summary?.scrollIntoView({block:"start"});
 });
 else planButton.hidden=true;
 let refreshing=false,previousMarkets=[];
 function renderMacro(macro,validMacro){
  const box=document.getElementById("scannerMacro");
  const parts=[];
  let fredShown=false;
  if(validMacro){
   for(const key of ["DFEDTARU","DGS2","DGS10","DTWEXBGS"]){
    const row=macro.series?.[key];
    if(!row||!Number.isFinite(row.value)||!row.date)continue;
    fredShown=true;
    parts.push('<p class="scanMicro scan-detail-line">'+esc(row.label)+': <b>'+nf(row.value,key==="DTWEXBGS"?2:3)+'</b> · Stand '+esc(row.date)+'</p>');
   }
  }
  if(!fredShown)parts.push('<p class="scanMicro scan-detail-line">FRED-Zeitreihen nicht verfügbar.</p>');
  const release=validMacro?macro.fed_releases?.[0]:null;
  if(release?.title&&/^https:\/\/www\.federalreserve\.gov\//.test(release.url)){
   parts.push('<p class="scanMicro scan-detail-line">Letzte Fed-Mitteilung: <a href="'+esc(release.url)+'" target="_blank" rel="noopener noreferrer">'+esc(release.title)+'</a></p>');
  }else parts.push('<p class="scanMicro scan-detail-line">Keine geprüfte Fed-Mitteilung im Feed.</p>');
  box.innerHTML=parts.join('');
 }
 function renderEvents(upcoming,validEvents){
  const box=document.getElementById("scanEvents"), e=upcoming[0];
  const near=!!e&&Date.parse(e.date)-Date.now()<75*60000;
  box.classList.toggle("alert",near);
  box.textContent=e
   ? (near?"Bald: ":"Nächster US-Termin im Feed: ")+e.title+" · "+when(e.date)+" Uhr. Kalender kann unvollständig sein."
   : validEvents?"Keine wichtigen US-Termine im Feed. Kalender kann unvollständig sein.":"US-Termine nicht verifiziert.";
 }
 function heat(markets){
  const box=document.getElementById("scannerHeat");
  box.innerHTML=markets.map(m=>{
   const c=m.change24h,cl=Number.isFinite(c)?c>0?"up":c<0?"down":"flat":"flat";
   return '<button class="heatCell '+cl+'" type="button" data-heat-symbol="'+esc(m.symbol)+'"><b>'+esc(m.symbol.split("-")[0])+'</b><span>'+esc(pct24(c))+'</span></button>';
  }).join('')||'<span class="scanMicro">Keine verifizierten Kurse.</span>';
 }
 function renderContext(macro,events){
  const validMacro=!!macro&&macro.status==="ok"&&isFresh(macro.generated_at,8*3600000);
  const eventList=Array.isArray(events?.upcoming)?events.upcoming:Array.isArray(events?.events)?events.events:null;
  const validEvents=!!eventList&&events.status==="ok"&&isFresh(events.generated_at,3*3600000)&&events.weekly_status!=="unavailable"&&!events.error;
  const upcoming=(validEvents?eventList:[]).filter(e=>e?.currency==="USD"&&e.impact==="High"&&typeof e.title==="string"&&Date.parse(e.date)>Date.now()).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
  renderMacro(macro,validMacro);
  renderEvents(upcoming,validEvents);
 }
 function render(markets,live){
  const time=new Date(markets.generated_at);
  const matched=watch.map(symbol=>markets.markets.find(m=>m?.symbol===symbol)).filter(m=>m&&Number.isFinite(m.price)&&m.price>0);
  previousMarkets=matched;
  document.getElementById("scanStatus").textContent=(live?"BingX Live-Abfrage · ":"BingX-Momentaufnahme · ")+when(time)+" Uhr · "+matched.length+"/"+watch.length+" Kurse";
  heat(matched);
  document.getElementById("scanGrid").innerHTML=matched.map(m=>{
   const trend=describeTrend(m), rvol=m.h4?.rvol;
   const volText=Number.isFinite(rvol)&&rvol>0?' · RVOL '+nf(rvol,2)+'×':'';
   return '<article class="scanCard" data-symbol="'+esc(m.symbol)+'" tabindex="-1"><div class="scan-header"><div><h3>'+esc(names[m.symbol]||m.symbol)+'</h3><span class="scanMicro">'+esc(m.symbol)+'</span></div><div class="scan-amount">'+formatPrice(m.price)+' <span class="scanMicro">USDT</span></div></div>'+
    '<div class="scan-split"><div><span class="scanBias '+trend.tone+'">'+esc(trend.label)+'</span><div class="scanMicro">24 h '+esc(pct24(m.change24h))+esc(volText)+'</div></div>'+
    '<a class="scan-chart" target="_blank" rel="noopener noreferrer" href="https://bingx.com/en/perpetual/'+encodeURIComponent(m.symbol)+'">Chart öffnen ↗</a></div></article>';
  }).join('')||'<div class="scanCard">Keine aktuell verifizierten Futures-Kurse.</div>';
 }
 async function refresh(){
  if(refreshing)return;
  refreshing=true;
  const button=document.getElementById("scanRefresh");
  button.disabled=true;button.textContent="⏳ Prüfe BingX …";
  const status=document.getElementById("scanStatus");
  status.textContent="Vorbereitete Marktanalyse und Live-Daten werden geprüft …";
  let cached=false;
  try{
   // Publish a clearly labelled, fresh-enough CI snapshot first. It is never
   // called live and cannot silently replace a later verified live request.
   const livePending=json(liveUrl,48000).then(data=>({data})).catch(error=>({error}));
   const [macro,events,prepared]=await Promise.all([
    json(endpoint+"macro_research.json").catch(()=>null),
    json(endpoint+"us_events.json").catch(()=>null),
    json(endpoint+"market_snapshot.json").catch(()=>null)
   ]);
   renderContext(macro,events);
   if(prepared?.status==="ok"&&prepared.analysis_mode==="closed_candles_only"&&isFresh(prepared.generated_at,35*60000)&&Array.isArray(prepared.markets)){
    render(prepared,false);cached=true;
   }
   const liveResult=await livePending;
   if(liveResult.error)throw liveResult.error;
   const snap=liveResult.data;
   if(!Array.isArray(snap?.markets)||snap.status!=="ok"||snap.analysis_mode!=="closed_candles_only"||snap.fetch_mode!=="live_request"||!isFresh(snap.generated_at,5*60000))
    throw Error("Keine aktuelle, vollständig validierte Live-Antwort");
   render(snap,true);
  }catch(e){
   status.textContent="⚠ Live-Prüfung nicht bestätigt: "+String(e.message||"Netzwerkfehler")+(cached?". Die angezeigte Momentaufnahme ist nicht live.":". Keine alten Ergebnisse als live ausgegeben.");
   if(!cached){
    document.getElementById("scanGrid").innerHTML='<div class="scanCard">Aktuell keine verifizierte Marktanalyse. Später erneut prüfen.</div>';
    previousMarkets=[];
    document.getElementById("scannerHeat").innerHTML='<span class="scanMicro">Live-Kurse nicht bestätigt.</span>';
   }
  }finally{refreshing=false;button.disabled=false;button.textContent="↻ Live prüfen";}
 }
 document.getElementById("scanRefresh").addEventListener("click",refresh);
 document.getElementById("scannerHeat").addEventListener("click",event=>{
  const sym=event.target.closest("[data-heat-symbol]")?.dataset.heatSymbol;
  if(!sym)return;
  const card=[...document.querySelectorAll("#scanGrid .scanCard")].find(el=>el.dataset.symbol===sym);
  card?.focus({preventScroll:true});
  card?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
 });
 document.getElementById("labTab-setups")?.addEventListener("click",()=>{
  if(!previousMarkets.length)refresh();
 });
 setInterval(()=>{if(!document.hidden&&!host.hidden)refresh()},15*60000);
 refresh();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",ready);else ready();
})();

/* Automatic *provisional* annual tax inputs from local ledger + historical FX reference feed. */
(()=>{
"use strict";
const SOURCE="https://frankspindler1985-droid.github.io/trading-research-lab-web/fx_rates.json";
const key="trading-lab-futures-ledger-v1";
const num=v=>{const x=Number(v);return Number.isFinite(x)?x:0};
const fmt=v=>new Intl.NumberFormat("de-DE",{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
const getRows=()=>{try{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v:[]}catch{return []}};
let fx=null;
function setup(){
 const section=document.getElementById("taxModule"),panel=section?.querySelector(".panel");
 if(!panel||document.getElementById("autoTaxBasis"))return;
 const box=document.createElement("div");box.className="subtlebox";box.id="autoTaxBasis";box.style.marginBottom="14px";
 box.innerHTML='<strong>Automatische BingX-Jahresauswertung</strong><p id="autoTaxText" class="taxMuted">Importierte Buchungen werden geprüft …</p><p class="taxMuted">Nur eine Steuerschätzung. Stablecoins sind nicht immer exakt USD wert; Referenzkurse sind keine tatsächlichen Börsenumrechnungskurse. Andere Konten und steuerliche Verluste können fehlen.</p>';
 const apply=document.createElement("button");apply.type="button";apply.id="autoTaxApply";apply.className="btn";apply.textContent="Jahresschätzung in Steuerfeld übernehmen";apply.hidden=true;
 apply.addEventListener("click",()=>compute(true));box.appendChild(apply);
 panel.insertBefore(box,panel.children[1]||null);
 const year=document.getElementById("taxYear");
 year.addEventListener("change",()=>{const p=document.getElementById("pTaxYear");if(p){p.value=year.value;p.dispatchEvent(new Event("change"));}compute();});
 window.addEventListener("lab-data-imported",()=>{
  document.getElementById("pRefresh")?.click();
  compute();
 });
 document.getElementById("pFx")?.addEventListener("change",compute);
 compute();
 refreshFx();
}
async function refreshFx(){
 try{
  const res=await fetch(SOURCE+"?v="+Date.now(),{cache:"no-store"});
  if(!res.ok)throw Error("HTTP "+res.status);
  const data=await res.json();
  const stamp=new Date(data.generated_at);
  if(data.status!=="ok"||!Number.isFinite(stamp.getTime())||stamp.getTime()-Date.now()>120000||Date.now()-stamp.getTime()>7*86400000)throw Error("Referenzkurse nicht aktuell");
  fx=data.rates;compute();
 }catch(e){fx=null;compute();}
}
function compute(overwrite=false){
 const year=document.getElementById("taxYear")?.value;
 const out=document.getElementById("autoTaxText"),field=document.getElementById("taxCapital");
 if(!year||!out||!field)return;
 const apply=document.getElementById("autoTaxApply");
 apply.hidden=true;
 function clearEstimate(){
  if(field.dataset.source!=="auto")return;
  field.dataset.source="";field.value="0";field.dispatchEvent(new Event("input",{bubbles:true}));
 }
 const rows=getRows().filter(x=>tradingDay(x.time).startsWith(year)&&x.type!=="Transfer"&&["USDT","USDC"].includes(x.asset));
 if(!rows.length){clearEstimate();out.textContent="Für "+year+" sind keine Futures-Kontobuchungen importiert. Bitte Transaction History importieren.";return;}
 const source=rows.length+" importierte Buchungen, zusammengefasst ohne zusätzliche Nebenwährungsanzeige";
 if(!fx){clearEstimate();out.textContent=rows.length+" importierte Buchungen in "+year+": "+source+". Historische USD/EUR-Referenzkurse nicht verfügbar – Automatische Schätzung nicht verfügbar.";return;}
 const dayRates=Object.keys(fx).sort();
 let euro=0,unmatched=0;
 for(const x of rows){
  const date=tradingDay(x.time);
  let lo=0,hi=dayRates.length-1,idx=-1;
  while(lo<=hi){const mid=(lo+hi)>>1;if(dayRates[mid]<=date){idx=mid;lo=mid+1}else hi=mid-1}
  if(idx<0||!Number.isFinite(fx[dayRates[idx]])||fx[dayRates[idx]]<=0||(Date.parse(date)-Date.parse(dayRates[idx]))>5*86400000){unmatched++;continue;}
  euro+=num(x.amount)*num(fx[dayRates[idx]]);
 }
 if(unmatched){clearEstimate();out.textContent=source+" · "+unmatched+" Buchungen ohne passenden EUR-Referenzkurs. Keine vollständige EUR-Schätzung möglich.";return;}
 const manual=field.dataset.source==="manual" && overwrite!==true;
 if(manual){apply.hidden=false;}
 else{
  field.dataset.source="auto";field.value=Math.max(0,euro).toFixed(2);
  field.dispatchEvent(new Event("input",{bubbles:true}));
 }
 const sign=euro<0?"Verlust (keine automatische Erstattung)":"positives vorläufiges Ergebnis";
 const dates=rows.map(x=>tradingDay(x.time)).sort();
 out.textContent=fmt(euro)+' € indikatives Netto-Jahresergebnis ('+sign+'). '+source+' · '+rows.length+' Buchungen · Zeitraum '+dates[0]+' bis '+dates[dates.length-1]+'. Taggenahe USD/EUR-Referenzkurse (vorheriger Werktag falls nötig); kein steuerlich geprüftes Ergebnis. '+(manual?'Deine manuelle Eingabe bleibt erhalten.':'Der positive Betrag steht im Steuerfeld.');
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup);else setup();
})();

})();

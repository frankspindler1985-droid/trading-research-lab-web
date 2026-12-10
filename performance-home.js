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
const names={"BTC-USDT":"Bitcoin","ETH-USDT":"Ethereum","SOL-USDT":"Solana","HYPE-USDT":"Hyperliquid","XRP-USDT":"XRP","ADA-USDT":"Cardano","ZEC-USDT":"Zcash","BNB-USDT":"BNB"};
const watch=["BTC-USDT","SOL-USDT","HYPE-USDT","ETH-USDT","XRP-USDT","ADA-USDT","ZEC-USDT","BNB-USDT"];
const tradFi=[
 ["NCSISP5002USD-USDT","S&P 500","SP500-USDT"],
 ["NCSINASDAQ1002USD-USDT","Nasdaq 100","NASDAQ100-USDT"],
 ["NCSKNVDA2USD-USDT","Nvidia","NVDA-USDT"],
 ["NCSKMSFT2USD-USDT","Microsoft","MSFT-USDT"],
 ["NCCO1OILBRENT2USD-USDT","Brent-Öl","Oil-Brent-USDT"],
];
const watchlist=[...watch.map(symbol=>[symbol,names[symbol],""]),...tradFi];
const marketBySymbol=new Map(watchlist.map(m=>[m[0],m]));
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nf=(value,d=2)=>Number(value).toLocaleString("de-DE",{minimumFractionDigits:d,maximumFractionDigits:d});
const formatPrice=value=>nf(value,value<1?5:value<100?3:2);
const when=date=>new Date(date).toLocaleString("de-DE",{timeZone:"Europe/Berlin",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
const blockOpening=new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",
 day:"2-digit",hour:"2-digit",minute:"2-digit"});
const isFresh=(date,ms)=>Number.isFinite(Date.parse(date))&&Date.now()-Date.parse(date)>-120000&&Date.now()-Date.parse(date)<ms;
async function json(url,timeout=14000){
 const response=await fetch(url+(url.includes("?")?"&":"?")+"v="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(timeout)});
 if(!response.ok)throw Error("HTTP "+response.status);
 return response.json();
}
function frameStructure(bars){
 if(!bars)return "missing";
 const seq=bars.slice(-30),highs=[],lows=[];
 for(let i=1;i<seq.length-1;i++){
  const a=seq[i-1],b=seq[i],c=seq[i+1];
  if(b.high>a.high&&b.high>c.high)highs.push({p:b.high,i});
  if(b.low<a.low&&b.low<c.low)lows.push({p:b.low,i});
 }
 if(highs.length<2||lows.length<2)return "unclear";
 const [h0,h1]=highs.slice(-2),[l0,l1]=lows.slice(-2),last=seq.at(-1).close;
 // Disregard tiny changes and wicks through a level without a closing break.
 const typical=seq.slice(-20).map(b=>b.high-b.low).sort((a,b)=>a-b)[10];
 if(!(typical>0))return "unclear";
 const tolerance=typical*.15;
 if(h1.p>h0.p+tolerance&&l1.p>l0.p+tolerance&&last>=l1.p)return "long";
 if(h1.p<h0.p-tolerance&&l1.p<l0.p-tolerance&&last<=h1.p)return "short";
 const top=Math.max(h0.p,h1.p),bottom=Math.min(l0.p,l1.p);
 const first=Math.min(h0.i,l0.i),recent=Math.min(h1.i,l1.i);
 if(Math.abs(h1.p-h0.p)<=typical*.5&&Math.abs(l1.p-l0.p)<=typical*.5&&
  top-bottom>typical&&recent>=seq.length-12&&seq.slice(first).every(b=>b.close>=bottom&&b.close<=top))return "range";
 return "unclear";
}
function marketBias(frames){
 const h4=frameStructure(frames.h4),h1=frameStructure(frames.h1);
 const labels={long:"↑ Long-Bias",short:"↓ Short-Bias",range:"↔ Konsolidierung",unclear:"Keine klare Richtung",missing:"Strukturdaten fehlen"};
 const both=h4!=="missing"&&h1!=="missing",frame=both?"H4/H1":h4!=="missing"?"H4":h1!=="missing"?"H1":"";
 const tone=both?(h4===h1?h4:"unclear"):frame==="H4"?h4:frame==="H1"?h1:"missing";
 return {tone,label:labels[tone]};
}
const pct24=value=>Number.isFinite(value)?(value>0?"+":"")+nf(value)+" %":"–";
const m5Step=300000;
const maxConfirmationDelay=60*60000, freshConfirmationAge=15*60000, recentConfirmationHistory=120*60000;
function evaluateM5(bars,plan){
 const {low,high,start,side}=plan;
 const long=side==="long", sign=long?1:-1;
 if(!Array.isArray(bars)||bars.length<12||bars[0].time>start-5*m5Step)return {state:"missing"};
 if(start>bars.at(-1).time)return {state:"pending"};
 const points=bars.map(x=>({...x,hi:long?x.high:-x.low,lo:long?x.low:-x.high,cl:sign*x.close}));
 let touched=false,sweep=null,pivotLow=null,pivotHigh=null;
 for(let i=2;i<points.length;i++){
  const a=points[i-2],p=points[i-1],b=points[i];
  if(i>=3){
   // A pivot is known only after the right-hand bar closes, before the bar under review.
   const before=points[i-3];
   if(pivotLow===null||p.time>pivotLow.time){
    if(a.lo<before.lo&&a.lo<p.lo)pivotLow={time:a.time,price:a.lo};
   }
   if(a.hi>before.hi&&a.hi>p.hi)pivotHigh={time:a.time,price:a.hi};
  }
  if(b.time<start)continue;
  const overlap=b.low<=high&&b.high>=low;
  if(overlap)touched=true;
  if(sweep){
   if(b.cl<sweep.invalidation)return {state:"invalid",stop:sign*sweep.invalidation,at:b.time+m5Step};
   if(b.cl>sweep.trigger&&sweep.confirmed===null)sweep.confirmed=b.time+m5Step;
   continue;
  }
  if(!overlap||!pivotLow||!pivotHigh||b.lo>=pivotLow.price||b.cl<=pivotLow.price||pivotHigh.price<=b.cl)continue;
  sweep={trigger:pivotHigh.price,invalidation:b.lo,confirmed:null};
 }
 if(sweep)return {state:sweep.confirmed===null?"waiting":"confirmed",trigger:sign*sweep.trigger,stop:sign*sweep.invalidation,at:sweep.confirmed};
 return {state:touched?"touched":"outside"};
}
function evaluateM5Structure(bars,{low,high,start,side}){
 const long=side==="long", sign=long?1:-1,from=long?low:-high,to=long?high:-low;
 const end=bars.at(-1)?.time+m5Step;
 if(bars.length<12||!Number.isFinite(end))return null;
 const since=Math.max(start,end-4*3600000);
 const points=bars.map(b=>({...b,l:long?b.low:-b.high,h:long?b.high:-b.low,c:b.close*sign}));
 let first=null,second=null,reaction=null,touched=false;
 for(let i=2;i<points.length;i++){
  const b=points[i],p=points[i-1],prev=points[i-2];
  if(b.time<since)continue;
  if(b.c<from){first=second=reaction=null;touched=false;continue;}
  // A pivot is only known once its next 5-minute candle has closed.
  // Both swing lows (or highs on the short side) must be from the block reaction.
  if(touched&&p.time>=since&&p.l>=from&&p.l<=to&&p.l<=prev.l&&p.l<b.l){
   if(!first||p.l<=first.price){
    first={i:i-1,price:p.l};second=null;
   }else if(!reaction&&(!second||p.l<second.price)&&i-1-first.i>=3){
    const level=Math.max(...points.slice(first.i+1,i-1).map(x=>x.h));
    if(Number.isFinite(level)&&level>p.l)second={price:p.l,level,first:first.price};
   }
  }
  if(b.l<=to&&b.h>=from)touched=true;
  if(reaction&&b.c<reaction.stop*sign)reaction=null;
  if(second){
   if(b.c<second.price)second=null;
   else if(b.c>Math.max(second.level,to)){
    reaction={trigger:sign*second.level,stop:sign*second.price,anchor:sign*second.first,at:b.time+m5Step};
    second=null;
   }
  }
 }
 return reaction&&end-reaction.at<=2*3600000?reaction:null;
}

function validatedM5(data,symbol,now=Date.now()){
 const bars=data?.bars,expected=Math.floor((now-10000)/m5Step)*m5Step,age=now-Date.parse(data?.generated_at);
 if(data?.status!=="ok"||data.symbol!==symbol||data.analysis_mode!=="closed_candles_only"||data.timeframe!=="5m"||
   !(age>=-120000&&age<60000)||!Array.isArray(bars)||bars.length<12||bars.length>105||
   bars.at(-1)?.time+m5Step!==expected||bars.some((b,i)=>!Number.isSafeInteger(b?.time)||b.time%m5Step!==0||
    ![b.open,b.high,b.low,b.close].every(v=>Number.isFinite(v)&&v>0)||b.low>Math.min(b.open,b.close)||
    b.high<Math.max(b.open,b.close)||(i>0&&b.time-bars[i-1].time!==m5Step)))throw Error("M5");
 return {bars,expected};
}
const zoneFrames=[[240,"h4"],[60,"h1"]];
function validatedZoneBars(bars,min,now=Date.now()){
 const step=min*60000,end=Math.floor((now-10000)/step)*step;
 if(!Array.isArray(bars)||bars.length<55||bars.length>(min===60?190:105)||
   bars.some((b,i)=>b?.time!==end-(bars.length-i)*step||
    ![b.open,b.high,b.low,b.close].every(v=>Number.isFinite(v)&&v>0)||
    b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close)))return null;
 return bars;
}
function impulseVolume(grouped,i){
 const preceding=grouped.slice(Math.max(0,i-20),i).map(x=>x.volume);
 const volume=grouped[i]?.volume;
 if(preceding.length!==20||!Number.isFinite(volume)||volume<=0||
    preceding.some(x=>!Number.isFinite(x)||x<=0))return null;
 preceding.sort((a,b)=>a-b);
 const rvol=volume/((preceding[9]+preceding[10])/2);
 return Number.isFinite(rvol)&&rvol>0?rvol:null;
}
// Only a strict wick-to-wick gap with its middle bar in this impulse qualifies.
function impulseFvg(seq,blockIndex,impulseIndex,size,long){
 for(let j=blockIndex+1;j<=impulseIndex;j++){
  const left=seq[j-1],right=seq[j+1];
  if(!left||!right||right.time-left.time!==2*size||!(right.l>left.h))continue;
  return {low:long?left.h:-right.l,high:long?right.l:-left.h,confirmedAt:right.time+size};
 }
 return null;
}
// Shared H1/H4 and M5 definition: last counter candle, convincing close above a local
// swing in impulse direction, and a wick-to-wick gap from that same impulse.
function shapedBlock(seq,i,size,long){
 const p=seq[i],left=seq.slice(i-4,i),width=p.h-p.l;
 if(!(p.c<p.o&&width>0))return null;
 const typical=left.reduce((n,x)=>n+x.h-x.l,0)/left.length;
 if(!(typical>0&&width<=3*typical))return null;
 let swing=null;
 for(let j=i-1;j>=Math.max(1,i-12);j--){
  if(seq[j].h>seq[j-1].h&&seq[j].h>seq[j+1].h){swing=seq[j].h;break;}
 }
 if(swing===null)return null;
 const level=Math.max(swing,p.h);
 const reach=size===3600000?6:3;
 for(let j=i+1;j<=Math.min(i+reach,seq.length-1);j++){
  const x=seq[j];
  // A wick through the anchor is not invalidation before the block forms.
  // A close through it, or a new opposite candle, ends this attempt.
  if(x.c<p.l||x.c<=x.o)break;
  if(x.c<=level||x.c-x.o<.4*typical)continue;
  const fvg=impulseFvg(seq,i,j,size,long);
  if(!fvg)continue;
  return {low:long?p.l:-p.h,high:long?p.h:-p.l,origin:p.time,
   start:Math.max(x.time+size,fvg.confirmedAt),fvg,impulseIndex:j};
 }
 return null;
}
function directionalBars(grouped,long){
 const sign=long?1:-1;
 return grouped.map(x=>({...x,o:x.open*sign,c:x.close*sign,h:long?x.high:-x.low,l:long?x.low:-x.high}));
}
function confirmNewM5(bars,side,after,end){
 if(!Number.isSafeInteger(after)||bars.length<12||end<after||end-after>maxConfirmationDelay+recentConfirmationHistory||bars[0].time>after-4*m5Step)return null;
 const long=side==="long",seq=directionalBars(bars,long);
 for(let i=4;i<seq.length-1;i++){
  // The HTF touch is only known at the close of its M5 candle. Do not use
  // a preexisting/same-candle block as the user's 'new' confirmation.
  if(seq[i].time<after)continue;
  const x=shapedBlock(seq,i,m5Step,long);
  if(!x||x.start>end||x.start-after>maxConfirmationDelay||end-x.start>recentConfirmationHistory)continue;
  if(bars.some(b=>b.time>=x.start&&b.time+m5Step<=end&&(long?b.close<x.low:b.close>x.high)))continue;
  return {...x,side,phase:end-x.start<=freshConfirmationAge?"confirmed":"past"};
 }
 return null;
}
// Retest is a return after departing on the impulse side, not a candle that
// happens to be inside the band while it is still forming.
function returnRangeTouches(x,zone,long,edgeOnly){
 const edge=long?zone.high:zone.low;
 return edgeOnly?x.low<=edge&&x.high>=edge:x.low<=zone.high&&x.high>=zone.low;
}
function firstZoneReturn(grouped,bars,zone,activeAt,size,long,edgeOnly=false){
 const pre=grouped.findLast(x=>x.time+size<=activeAt);
 const isOutside=price=>Number.isFinite(price)&&(long?price>zone.high:price<zone.low);
 let outside=isOutside(pre?.close),prevClose=pre?pre.time+size:null;
 const cutoff=bars[0]?.time??Infinity;
 // Coarse candles may contribute only before M5 coverage. Their wick cannot
 // assign a touch at a later time than the overlapping M5 sequence.
 const phases=[[grouped.filter(x=>x.time+size<=cutoff),size],[bars,m5Step]];
 for(const [items,step] of phases){
  for(const x of items){
   if(x.time<activeAt)continue;
   if(prevClose!==x.time)outside=isOutside(x.open);
   if(outside&&returnRangeTouches(x,zone,long,edgeOnly))return x.time+step;
   outside=isOutside(x.close);prevClose=x.time+step;
  }
 }
 return null;
}
function unlocatedReturn(grouped,bars,zone,activeAt,size,long,edgeOnly,knownContact){
 const cutoff=bars[0]?.time;
 if(!Number.isFinite(cutoff))return false;
 const border=grouped.find(x=>x.time>=activeAt&&x.time<cutoff&&x.time+size>cutoff);
 if(!border||knownContact!==null&&knownContact<=border.time+size)return false;
 return returnRangeTouches(border,zone,long,edgeOnly);
}
function retestStage(grouped,bars,zone,fvg,start,size,long,near,end){
 const gapStart=Math.max(fvg.confirmedAt,start);
 const firstGap=firstZoneReturn(grouped,bars,fvg,gapStart,size,long,true);
 const firstBlock=firstZoneReturn(grouped,bars,zone,start,size,long);
 const recent=timestamp=>timestamp!==null&&timestamp<=end&&end-timestamp<=15*60000;
 const eligible=firstBlock!==null&&end-firstBlock<=60*60000;
 if(bars.length<12)return {phase:"unknown",firstGap,firstBlock,eligible:false};
 if(unlocatedReturn(grouped,bars,zone,start,size,long,false,firstBlock)){
  return {phase:"historyPartial",firstGap,firstBlock:null,eligible:false};
 }
 const gapUnavailable=unlocatedReturn(grouped,bars,fvg,gapStart,size,long,true,firstGap);
 const watchGap=firstGap===null&&!gapUnavailable;

 if(recent(firstBlock))return {phase:firstGap===firstBlock?"bothReached":"blockReached",firstGap,firstBlock,eligible};
 if(!gapUnavailable&&recent(firstGap))return {phase:"fvgReached",firstGap,firstBlock,eligible};
 if(firstBlock!==null)return {phase:"used",firstGap,firstBlock,eligible};
 const target=watchGap?fvg:zone;
 const [prev,last]=bars.slice(-2);
 const dist=x=>long?x.close-target.high:target.low-x.close;
 const ahead=dist(last);
 if(ahead>0&&ahead<=near&&dist(prev)>ahead){
  return {phase:watchGap?"fvgApproach":"blockApproach",firstGap,firstBlock,eligible};
 }
 return {phase:watchGap?"watchFvg":"watchBlock",firstGap,firstBlock,eligible};
}
// Only a directly observed new return in closed, continuous M5 data can arm an entry.
function observedReturns(bars,zone,activeAt,long,end){
 const returns=[];
 for(let i=1;i<bars.length;i++){
  const prev=bars[i-1], x=bars[i], close=x.time+m5Step;
  if(x.time<activeAt||close>end||end-close>maxConfirmationDelay+recentConfirmationHistory||x.time-prev.time!==m5Step)continue;
  const outside=long?prev.close>zone.high:prev.close<zone.low;
  if(outside&&returnRangeTouches(x,zone,long,false))returns.push(close);
 }
 return returns.reverse();
}
function chooseOrderBlock(checks,near){
 const priority={confirmed:0,structure:1,waiting:2,inside:3,near:4,structurePast:5,touched:6,away:7,historical:8};
 const retests={bothReached:0,blockReached:0,fvgReached:1,blockApproach:2,fvgApproach:2,watchFvg:3,watchBlock:3,unknown:4,historyPartial:4,used:5};
 const rank=x=>x.confirmation?.phase==="confirmed"?-3:
  Number.isSafeInteger(x.retest?.recentBlock)&&x.at-x.retest.recentBlock<=freshConfirmationAge?-2:
  x.confirmation?.phase==="past"?-1:(retests[x.retest?.phase]??retests.unknown);
 checks.sort((a,b)=>rank(a)-rank(b)||priority[a.state]-priority[b.state]||a.distance-b.distance||b.min-a.min||b.start-a.start);
 const first=checks[0];
 if(!first||!Number.isFinite(first.rvol)||!(near>0))return first;
 // Only break a close tie when both volume comparisons are supported.
 const better=checks.filter(x=>rank(x)===rank(first)&&x.state===first.state&&x.distance<=first.distance+near/2&&
  Number.isFinite(x.rvol)&&x.rvol>=1.2&&x.rvol>=first.rvol+.15);
 better.sort((a,b)=>b.rvol-a.rvol||a.distance-b.distance||b.min-a.min);
 return better[0]??first;
}
function autoOrderBlock(bars,frames={}){
 const missing=zoneFrames.filter(([,key])=>!frames[key]).map(([min])=>"H"+min/60);
 if(missing.length===2)return {state:"missing",missing};
 const hasM5=bars.length>=12;
 const fallback=frames.h1||frames.h4,last=hasM5?bars.at(-1):fallback.at(-1);
 const price=last.close,end=last.time+(hasM5?m5Step:frames.h1?3600000:14400000);
 const recentRanges=bars.slice(-12).map(b=>b.high-b.low).sort((a,b)=>a-b);
 const near=hasM5?Math.min(price*.003,recentRanges[5]+recentRanges[6]):0;
 const checks=[];
 for(const [min,key] of zoneFrames){
  const grouped=frames[key];
  if(!grouped)continue;
  const size=min*60000;
  for(const side of ["long","short"]){
   const long=side==="long",seq=directionalBars(grouped,long);
   for(let i=4;i<seq.length-1;i++){
    const candidate=shapedBlock(seq,i,size,long);
    if(!candidate)continue;
    const {low,high,start,fvg,origin,impulseIndex}=candidate;
    if(start>end)continue;
    const losesZone=x=>long?x.close<low:x.close>high;
    if(grouped.some(x=>x.time>=start&&losesZone(x)))continue;
    const subsequent=bars.filter(x=>x.time>=start);
    if(subsequent.some(losesZone))continue;
    const touches=subsequent.filter(x=>x.low<=high&&x.high>=low);
    const latestTouch=touches.at(-1);
    // M5 is used only for the recent reaction, never to construct the H1/H4 band.
    const m5Start=Math.max(start,end-60*60000,bars[5]?.time??0);
    const m5=hasM5?evaluateM5(bars,{low,high,start:m5Start,side}):{};
    const distance=Math.max(low-price,price-high,0);
    const inside=price>=low&&price<=high;
    const structure=hasM5?evaluateM5Structure(bars,{low,high,start,side}):null;
    const state=!hasM5?"historical":m5.state==="confirmed"&&end-m5.at<=15*60000?"confirmed":
     structure&&end-structure.at<=15*60000?"structure":
     m5.state==="waiting"?"waiting":inside?"inside":structure?"structurePast":latestTouch&&latestTouch.time>=m5Start?"touched":near>0&&distance<=near?"near":"away";
    const retest=retestStage(grouped,bars,{low,high},fvg,start,size,long,near,end);
    const contacts=hasM5?observedReturns(bars,{low,high},start,long,end):[];
    retest.recentBlock=contacts.find(at=>end-at<=maxConfirmationDelay)??null;
    let confirmation=null;
    for(const contact of contacts){
     const reaction=confirmNewM5(bars,side,contact,end);
     if(reaction&&(!confirmation||reaction.start>confirmation.start))confirmation={...reaction,contact};
    }
    checks.push({state,side,low,high,min,start,origin,distance,price,at:end,trigger:m5.trigger,stop:m5.stop,confirmedAt:m5.at,structure,missing,fvg,retest,confirmation,rvol:impulseVolume(grouped,impulseIndex)});
   }
  }
 }
 return chooseOrderBlock(checks,near)??{state:missing.length?"partial":"none",price,at:end,missing};
}
const zoneHasTrigger=r=>(r.state==="waiting"||r.state==="confirmed")&&Number.isFinite(r.trigger);
const zoneStructureShown=r=>r.state==="structure"||r.state==="structurePast";
function zonePreview(bars,r,min){
 const structural=zoneStructureShown(r);
 const newM5=min===5&&r.confirmation;
 const showTrigger=Boolean(newM5);
 const line=newM5?(r.side==="long"?newM5.fvg.high:newM5.fvg.low):structural?r.structure.trigger:r.trigger;
 const markAt=newM5?newM5.start:structural?r.structure.at:r.confirmedAt;
 const el=document.createElementNS("http://www.w3.org/2000/svg","svg");
 el.setAttribute("viewBox","0 0 300 94");el.setAttribute("class","zonePreview");el.dataset.minutes=String(min);
 el.setAttribute("role","img");
 el.setAttribute("aria-label","BingX: abgeschlossene Kerzen. Bernsteinfarbenes Band: Orderblock. Blaues Band: Fair Value Gap."+(showTrigger?" Gestrichelte Linie: Kursmarke der Reaktion.":""));
 const points=bars.slice(-30);
 const levels=[r.low,r.high,r.fvg.low,r.fvg.high,...(showTrigger?[line]:[])];
 const floor=Math.min(...levels,...points.map(b=>b.low)),ceil=Math.max(...levels,...points.map(b=>b.high));
 const y=n=>88-82*(n-floor)/(ceil-floor);
 const svg=(tag,attrs)=>{
  const node=document.createElementNS(el.namespaceURI,tag);
  Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,v));el.append(node);return node;
 };
 const born=points.findIndex(b=>b.time===r.origin);
 const from=born>0?born*10:0;
 svg("rect",{x:from,y:y(r.high),width:300-from,height:y(r.low)-y(r.high),fill:"#f6bf66","fill-opacity":".23"});
 for(const price of [r.low,r.high]){
  const yy=y(price);
  svg("path",{d:"M"+from+" "+yy+" H300",stroke:"#f6bf66","stroke-opacity":".75"});
 }
 const firstVisibleGap=points.findIndex(b=>b.time+min*60000>=r.fvg.confirmedAt);
 const gapX=firstVisibleGap>=0?firstVisibleGap*10:300;
 svg("rect",{x:gapX,y:y(r.fvg.high),width:300-gapX,height:y(r.fvg.low)-y(r.fvg.high),fill:"#79a8ff","fill-opacity":".15","data-band":"fvg"});
 for(const price of [r.fvg.low,r.fvg.high]){
   const yy=y(price),proximal=price===(r.side==="long"?r.fvg.high:r.fvg.low);
  svg("path",{d:"M"+gapX+" "+yy+" H300",stroke:"#79a8ff","stroke-opacity":proximal?".95":".50","stroke-dasharray":proximal?"4 3":"2 3",
   "data-fvg-edge":proximal?"proximal":"distal"});
 }
 points.forEach((b,i)=>{
  const x=5+i*10,color=b.close>=b.open?"#79d9be":"#f2a2a3";
  svg("path",{d:"M"+x+" "+y(b.low)+" V"+y(b.high),stroke:color});
  svg("rect",{x:x-2.5,y:y(Math.max(b.open,b.close)),width:5,height:Math.max(1,y(Math.min(b.open,b.close))-y(Math.max(b.open,b.close))),fill:color});
 });
 if(showTrigger){
  const yy=y(line);
  svg("path",{d:"M0 "+yy+" H300",stroke:"#92bbff","stroke-dasharray":"4 3"});
  const at=points.findIndex(b=>b.time+m5Step===markAt);
  if((newM5||r.state==="confirmed"||structural)&&at>=0)svg("circle",{cx:5+at*10,cy:y(points[at].close),r:3.5,fill:"#92bbff",stroke:"#101a2a"});
 }
 return el;
}
function mountAutoTriggerZones(section,host){
 const labels={near:"Orderblock in Reichweite",inside:"Im Orderblock · Bestätigung fehlt",
  touched:"Orderblock erreicht · Trigger fehlt",waiting:"Bestätigung fehlt",
  confirmed:"Trigger bestätigt",structure:"Strukturbruch bestätigt",structurePast:"Strukturbruch schon erfolgt",
  away:"Orderblock noch entfernt",none:"Kein klarer Orderblock",partial:"Prüfung unvollständig",
  missing:"Aktuelle Kerzendaten fehlen",historical:"Orderblock erkannt · Reaktionsdaten fehlen"};
 const retestLabels={bothReached:"FVG und Orderblock erreicht",blockReached:"Orderblock erreicht",
  fvgReached:"FVG-Kante erreicht",blockApproach:"Rücklauf zum Orderblock",fvgApproach:"Rücklauf zur FVG-Kante",
  watchBlock:"Warten auf Orderblock-Rücklauf",watchFvg:"Warten auf FVG-Rücklauf",historyPartial:"Älterer Rücklauf zeitlich offen",used:"Orderblock bereits angelaufen"};
 const rows=new Map(watchlist.map(([id])=>{
  const box=document.createElement("div");box.className="scanZone";
  box.setAttribute("aria-label","Automatischer Orderblock");
  box.textContent="Orderblock wird geprüft …";
  return [id,box];
 }));
 const badges=new Map(watchlist.map(([symbol])=>{
  const badge=document.createElement("span");
  badge.className="scanBias";badge.textContent="Marktstruktur wird geprüft …";
  return [symbol,badge];
 }));
 function render(symbol,r,bars=[],frames={}){
  const badge=badges.get(symbol),bias=marketBias(frames);
  badge.className="scanBias "+bias.tone;badge.textContent=bias.label;
  const box=rows.get(symbol);box.dataset.state=r.retest?.phase??r.state;
  const status=document.createElement("strong");
  status.textContent=retestLabels[r.retest?.phase]??labels[r.state];
  box.replaceChildren(status);
  if(!r.low)return;
  if(r.confirmation||Number.isSafeInteger(r.retest.recentBlock)){
   const phase=document.createElement("small");phase.className="zoneTriggerMark";
   phase.dataset.m5Confirmation=r.confirmation?.phase??"waiting";
   const direction=r.side==="short"?"Short":"Long";
   const past=r.confirmation?.phase==="past";
   phase.textContent=r.confirmation?.phase==="confirmed"?"Einstiegssignal "+direction+" · M5 bestätigt · neuer Orderblock mit FVG":
    past?direction+" um ":"Warten auf neuen M5-Orderblock mit FVG";
   if(r.confirmation){
    const t=document.createElement("time");
    t.dateTime=new Date(r.confirmation.start).toISOString();
    t.textContent=when(r.confirmation.start)+" Uhr";
    if(past)phase.append(t," bestätigt · nicht mehr frisch");
    else phase.append(" · ",t);
   }
   box.append(phase);
  }
  const frame="H"+r.min/60,htf=frames[frame.toLowerCase()];
  const origin=document.createElement("small");origin.className="zoneOrigin";
  const opening=document.createElement("time");
  opening.dateTime=new Date(r.origin).toISOString();
  opening.textContent=blockOpening.format(r.origin)+" Uhr";
  origin.append((r.side==="long"?"Long":"Short")+"-Orderblock · Kerzenöffnung ",opening);
  const frameBadge=document.createElement("span");frameBadge.className="zoneFrame";
  frameBadge.textContent=frame;
  frameBadge.title=(r.min/60)+"-Stunden-Orderblock";
  frameBadge.setAttribute("aria-label",frameBadge.title);
  origin.append(" ",frameBadge);
  const header=document.createElement("div");header.className="zoneChartHeader";
  const switcher=document.createElement("button");
  switcher.type="button";switcher.className="zoneSwitch";
  const chart=document.createElement("div"),axis=document.createElement("small");
  axis.className="zoneAxis";
  const left=document.createElement("span"),right=document.createElement("span");axis.append(left,right);
  const mark=document.createElement("small");mark.className="zoneTriggerMark";
  function show(m5){
   box.dataset.view=m5?"m5":"htf";
   const min=m5?5:r.min,src=m5?bars:htf;
   switcher.textContent=m5?"Orderblock ansehen":"Reaktion ansehen";
   chart.replaceChildren(zonePreview(src,r,min));
   left.textContent=when(src.slice(-30)[0].time);
   right.textContent=when(src.at(-1).time+min*60000);
   mark.hidden=!(m5&&r.confirmation);
   mark.textContent=r.confirmation?.phase==="past"?"┄ M5-FVG der früheren Bestätigung":r.confirmation?"┄ Neues M5-FVG":zoneStructureShown(r)?"┄ M5-Strukturbruch":"┄ M5-Kursmarke";
  }
  switcher.addEventListener("click",()=>show(box.dataset.view!=="m5"));
  header.append(origin,switcher);box.append(header,chart,axis,mark);
  switcher.hidden=bars.length<12;show(!switcher.hidden&&box.dataset.view==="m5");
 }
 function place(){
  for(const node of section.querySelectorAll(".scanCard[data-symbol]")){
   const box=rows.get(node.dataset.symbol);
   if(box&&box.parentElement!==node)node.append(box);
   const badge=badges.get(node.dataset.symbol),slot=node.querySelector(".scan-market-bias");
   if(slot&&badge&&badge.parentElement!==slot)slot.append(badge);
  }
 }
 let busy=false,lastRun=0;
 async function refreshAuto(force=false){
  if(busy||document.hidden||host.hidden||(!force&&Date.now()-lastRun<60000))return;
  busy=true;lastRun=Date.now();
  const ids=[...rows.keys()];
  const pulls=new Map();
  async function load(symbol){
   try{
    const p=await json(liveUrl+"?m5="+encodeURIComponent(symbol)+"&htf=1&history=extended",11000);
    if(p?.status==="ok"&&p.symbol===symbol&&p.analysis_mode==="closed_candles_only"&&
     p.timeframe==="5m"&&isFresh(p.generated_at,60000))return p;
   }catch{}
   return null;
  }
  function show(symbol,items){
   let bars=[];
   const frames={};
   for(const p of items){
    if(!p)continue;
    try{bars=validatedM5(p,symbol).bars}catch{}
    for(const [min,key] of zoneFrames){
     const valid=validatedZoneBars(p.htf?.[key],min);
     if(valid)frames[key]=valid;
    }
   }
   render(symbol,autoOrderBlock(bars,frames),bars,frames);
   return bars.length>0&&!!frames.h1&&!!frames.h4;
  }
  async function run(list,again=false){
   let index=0;
   const missing=new Set();
   async function lane(){
    while(index<list.length&&!document.hidden&&!host.hidden){
     const symbol=list[index++],p=await load(symbol);
     const items=again?[pulls.get(symbol),p]:[p];
     if(!again)pulls.set(symbol,p);
     if(!show(symbol,items))missing.add(symbol);
    }
   }
   await Promise.all([lane(),lane()]);
   return [...missing];
  }
  try{
   const missing=await run(ids);
   if(missing.length&&!document.hidden&&!host.hidden){
    await new Promise(resolve=>setTimeout(resolve,1500));
    // Retry only affected markets. Each timeframe must still be fresh at render time.
    await run(missing,true);
   }
  }finally{busy=false}
 }
 setInterval(()=>refreshAuto(),60000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshAuto()});
 return {place,refreshAuto};
}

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
 #labView-briefing>.labSectionHead{display:none}
 #scanBriefing{padding:14px 12px;margin:0 0 12px;border:1px solid #405876;border-radius:16px;background:linear-gradient(145deg,#192b43,#142238);min-width:0}
 #scanBriefing .brief-hero{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap}
 #scanBriefing h2{margin:0 0 4px;font-size:clamp(20px,5vw,26px);letter-spacing:-.02em}
 #scanBriefing #briefingRefresh{font-size:12px;min-height:44px;white-space:nowrap}
 #scanBriefing .brief-status{margin:0 0 12px;color:#bacce3;font-size:12px}
 #scanBriefing .brief-list{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
 #scanBriefing .brief-item{--brief-accent:#a8c9ff;--brief-media:#233957;padding:clamp(13px,3vw,20px);border:1px solid #405470;border-radius:12px;background:#172439;font-size:14px;line-height:1.6;min-width:0;overflow-wrap:anywhere}
 #scanBriefing .brief-item[data-category="outlook"]{border-color:#5689a3;background:radial-gradient(ellipse at 0% 0%,#285169 0%,#1a344b 41%,#172439 80%)}
 #scanBriefing .brief-item[data-category="outlook"] .brief-head h4{font-size:clamp(18px,4vw,25px);max-width:35ch}
 #scanBriefing .brief-item[data-category="crypto"]{--brief-accent:#ffd78c;--brief-media:#4b352d}
 #scanBriefing .brief-item[data-category="equities"]{--brief-accent:#9dd6ff;--brief-media:#203d60}
 #scanBriefing .brief-item[data-category="oil"]{--brief-accent:#a8ebd1;--brief-media:#20413f}
 #scanBriefing .brief-item[data-category="macro"]{--brief-accent:#dac0ff;--brief-media:#3c335c}
 #scanBriefing .brief-item[data-category="outlook"]{--brief-accent:#8ce4ef;--brief-media:#213d55}
 #scanBriefing .brief-head{display:grid;grid-template-columns:56px minmax(0,1fr);align-items:center;gap:10px;margin-bottom:8px}
 #scanBriefing .brief-thumb{width:56px;height:53px;display:grid;place-items:center;border:1px solid #586782;border-radius:10px;background:linear-gradient(140deg,var(--brief-media),#18263d);color:var(--brief-accent)}
 #scanBriefing .brief-thumb svg{width:34px;height:34px}
 #scanBriefing .brief-meta{color:var(--brief-accent);font-size:10px;font-weight:750;letter-spacing:.075em;text-transform:uppercase;display:block}
 #scanBriefing .brief-head h4{margin:2px 0;color:#f2f7ff;font-size:15px;line-height:1.27}
 #scanBriefing .brief-stance{display:inline-flex;align-items:center;margin-top:3px;padding:1px 8px;border:1px solid currentColor;border-radius:20px;color:var(--brief-accent);font-size:11px;line-height:1.65;font-weight:700}
 #scanBriefing .brief-head h4{font-size:clamp(16px,3.8vw,20px);line-height:1.27}
 #scanBriefing .brief-watch{border:1px solid #415d7c;border-radius:8px;padding:8px 10px;background:#192e45}
 #scanBriefing .brief-watch b{display:block;color:#a8ccff;font-size:11px;margin-bottom:2px;letter-spacing:.045em}
 #scanBriefing .brief-item .brief-copy{margin:11px 0 9px}
 #scanBriefing .brief-item .brief-sources{margin-top:7px}
 #scanBriefing .brief-item p{margin:0 0 8px;color:#dfebff}
 #scanBriefing .brief-impact{border-left:2px solid var(--brief-accent);padding:6px 8px;background:#22334b;border-radius:0 7px 7px 0}
 #scanBriefing .brief-impact b{display:block;color:var(--brief-accent);font-size:11px;margin-bottom:2px}
 #scanBriefing .brief-sources{display:flex;gap:3px 12px;flex-wrap:wrap}
 #scanBriefing .brief-item a{display:inline-flex;align-items:center;min-height:32px;color:#bedbff;text-decoration:underline;font-size:11px}
 #marketScanner .zoneOrigin{font-size:11px;line-height:1.4;padding-right:3px}
 #marketScanner .zoneFrame{display:inline-block;margin-left:3px;padding:1px 5px;border:1px solid #536a8d;border-radius:6px;color:#dbe9ff;background:#21334c;font-weight:700;white-space:nowrap;line-height:1.2}
 #marketScanner .zoneSwitch{flex:0 0 auto;min-height:40px}
 #marketScanner .scan-risk{padding:10px 12px;margin:0 0 12px;border:1px solid #4d5670;border-left:3px solid #8da7cf;border-radius:9px;background:#1a2539;color:#e2ecfe;font-size:13px;line-height:1.45}
 #marketScanner .scan-risk.alert{border-left-color:#f6bf66;background:#342b20}
 #marketScanner .scanGrid{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
 #marketScanner .scanCard{border-radius:12px;padding:12px;background:#141e31;border:1px solid #344763;min-width:0;scroll-margin-top:125px}
 #marketScanner .scanCard:focus{outline:2px solid #70a5ff;outline-offset:1px}
 #marketScanner .scanCard h3{margin:0;font-size:15px;line-height:1.3}
 #marketScanner .scanIdentity{display:flex;align-items:center;gap:8px;min-width:0}
 #marketScanner .scanIdentity>div{min-width:0;overflow-wrap:anywhere}
 #marketScanner .scanCoinIcon{display:block;width:24px;height:24px;flex:none;object-fit:contain}
 #marketScanner .scan-amount{text-align:right;font-size:18px;font-weight:720;line-height:1.2;font-variant-numeric:tabular-nums;white-space:nowrap}
 #marketScanner .scan-split{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
 #marketScanner .scanBias{display:inline-flex;font-size:11px;font-weight:700;padding:4px 7px;line-height:1.2;border:1px solid #4a6080;border-radius:20px;color:#c6d6ee}
 #marketScanner .scanBias.long{color:#7eeac7;border-color:#2b7e67}
 #marketScanner .scanBias.range{color:#f4c878;border-color:#795c35}
 #marketScanner .scanBias.short{color:#ff9daf;border-color:#8b4552}
 #marketScanner .scan-chart{display:inline-flex;align-items:center;min-height:44px}
 #marketScanner .scan-chart{padding:0 5px;color:#a9cbff;font-size:12px;white-space:nowrap}
 #marketScanner .scanMicro{font-size:12px;color:#bacce3}
 #marketScanner .marketBulletin{margin-top:5px;font-size:12px;color:#c5dafa}
 #marketScanner .marketBulletin summary{min-height:32px;display:list-item;cursor:pointer;width:max-content;max-width:100%;padding:5px 0}
 #marketScanner .marketBulletin span{border:1px solid #536a8d;border-radius:20px;padding:2px 6px}
 #marketScanner .marketBulletin p{margin:4px 0;line-height:1.45}
 #marketScanner .marketBulletin a{color:#c6ddff;text-decoration:underline}
 #marketScanner .scanZone{display:grid;gap:4px;padding-top:8px;margin-top:8px;border-top:1px solid #344763;font-size:13px;color:#c6d6ee;overflow-wrap:anywhere}
 #marketScanner .scanZone[data-state="blockApproach"] strong,#marketScanner .scanZone[data-state="fvgApproach"] strong{color:#f6bf66}
 #marketScanner [data-m5-confirmation="confirmed"]{color:#7eeac7}
 #marketScanner .zonePreview{display:block;width:100%;height:auto;max-height:140px;background:#101a2a;border-radius:6px}
 #marketScanner .zoneChartHeader,#marketScanner .zoneAxis{display:flex;justify-content:space-between;align-items:center;gap:6px;color:#aabed9;font-size:11px}
 #marketScanner .zoneSwitch{background:#1e3555;color:#d4e5ff;border:1px solid #3b5273;border-radius:7px;min-height:36px;font:inherit;padding:3px 8px;cursor:pointer}
 #marketScanner .zoneTriggerMark{color:#92bbff;font-size:12px}
 @media(max-width:360px){#marketScanner .scan-hero{padding:12px}#marketScanner .scan-hero .btn{font-size:11px;padding-inline:7px}}
 `;
 document.head.append(style);
 const section=document.createElement("section");section.id="marketScanner";
 section.innerHTML='<header class="scan-hero"><div class="scan-header"><div><span class="scan-eyebrow">BingX Perpetuals</span><h2 class="researchTitle">Markt-Scanner</h2></div><button class="btn primary" id="scanRefresh" type="button">↻ Live prüfen</button></div>'+
 '<p class="scan-status" id="scanStatus" role="status">Marktdaten werden überprüft …</p>'+
 '</header><p class="scan-risk" id="scanEvents">US-Termine werden geladen …</p>'+
 '<div id="scanGrid" class="scanGrid"></div>';
 host.insertBefore(section,host.querySelector("#legacyManualSetup")||null);
 const briefingHost=document.getElementById("labView-briefing");
 let briefingBox=null;
 if(briefingHost){
  briefingBox=document.createElement("section");briefingBox.className="scanBriefing";briefingBox.id="scanBriefing";
  briefingBox.setAttribute("aria-labelledby","scanBriefTitle");
  briefingBox.innerHTML='<header class="brief-hero"><div><h2 id="scanBriefTitle">Marktbriefing</h2>'+
   '<p class="brief-status" role="status">Marktbriefing wird geladen …</p></div>'+
   '<button class="btn" id="briefingRefresh" type="button">↻ Aktualisieren</button></header>'+
   '<ul class="brief-list"></ul>';
  briefingHost.append(briefingBox);
 }
 const {place:placeZones,refreshAuto}=mountAutoTriggerZones(section,host);
 let refreshing=false,previousMarkets=[],pendingFocus=null;
 let bulletin=null,lastRequest=0,lastBriefingDay=null,lastBriefingRequest=0,briefingPending=null;
 const berlinDate=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"});
 const bulletinCodes=new Map([
  ...watch.map(s=>[s,s.split("-")[0]]),
  ...tradFi.map(([s,,alias])=>[s,s==="NCCO1OILBRENT2USD-USDT"?"BRENT":alias.split("-")[0]])
 ]);
 function briefingToday(){return berlinDate.format(new Date());}
 function briefingItems(){
  return bulletin?.date===briefingToday()&&Array.isArray(bulletin.items)?
   [...bulletin.items.slice(0,4),...(Array.isArray(bulletin.extra_items)?bulletin.extra_items.slice(0,2):[])]:[];
 }
 function sourceLink(item){
  if(typeof item?.source_name!=="string"||!item.source_name.trim()||item.source_name.length>80)return null;
  let url;try{url=new URL(item.source_url)}catch{return null}
  if(url.protocol!=="https:"||url.username||url.password)return null;
  const a=document.createElement("a");a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";return a;
 }
 // Small original topic illustrations; no images, tracking or remote media.
 const briefArt={
  crypto:["Krypto","M16 5v22M11 7h8a3.5 3.5 0 0 1 0 7H11m1-7v17m-1-10h9a4 4 0 0 1 0 8h-9M20 5v3m0 14v4"],
  equities:["US-Aktien","M5 26h23M7 22v-6h4v6m4 0V12h4v10m4 0V8h4v14M6 13l6-3 5 1 8-6"],
  oil:["Öl","M16 4c3 6 8 10 8 15a8 8 0 0 1-16 0c0-5 5-9 8-15zm-4 16c0 2 2 4 4 4"],
  macro:["Makro","M4 13l12-7 12 7H4Zm2 13h20M8 15v8m5-8v8m6-8v8m5-8v8"],
  outlook:["Ausblick","M6 16h10m0 0 5-6h6m-11 6 5 6h6m-3-15 3 3-3 3m0 6 3 3-3 3"],
  market:["Markt","M5 26V6m0 20h22M8 22l6-8 4 3 7-10"]
 };
 function briefCategory(item){
  if(typeof item.category==="string"&&Object.hasOwn(briefArt,item.category))return item.category;
  const title=item.label.toLowerCase();
  if(/kursausblick|szenari/.test(title))return "outlook";
  if(/brent|erdöl|ölmarkt|ölpreis/.test(title))return "oil";
  if(/us-aktien|nasdaq|s&p|nvidia|microsoft/.test(title))return "equities";
  if(/\bfed\b|inflation|zins|arbeitsmarkt/.test(title))return "macro";
  if(/krypto|bitcoin|solana|ethereum|\bxrp\b/.test(title))return "crypto";
  return "market";
 }
 function briefThumb(category){
  const wrapper=document.createElement("span");wrapper.className="brief-thumb";wrapper.setAttribute("aria-hidden","true");
  const ns="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 32 32");svg.setAttribute("focusable","false");
  const path=document.createElementNS(ns,"path");path.setAttribute("d",briefArt[category][1]);path.setAttribute("fill","none");
  path.setAttribute("stroke","currentColor");path.setAttribute("stroke-width","1.65");path.setAttribute("stroke-linecap","round");path.setAttribute("stroke-linejoin","round");
  svg.append(path);wrapper.append(svg);return wrapper;
 }
 const briefStances=Object.freeze({
  vorsichtig:"Vorsichtiger Grundton",fragil:"Erholung fragil",offen:"Richtung offen",
  termine:"Termine im Fokus",stabilisiert:"Leichte Stabilisierung"
 });
 function renderBriefing(available=true){
  const today=briefingToday();lastBriefingDay=today;
  if(!briefingBox)return;
  const box=briefingBox,status=box.querySelector("[role=status]");
  const list=box.querySelector(".brief-list");
  const rows=[];
  for(const item of briefingItems()){
   const source=sourceLink(item);
   if(!source||typeof item.label!=="string"||!item.label.trim()||item.label.length>90||typeof item.text!=="string"||!item.text.trim()||item.text.length>400)continue;
   const li=document.createElement("li"),label=document.createElement("h4"),body=document.createElement("p");
   const head=document.createElement("div"),title=document.createElement("div"),meta=document.createElement("span");
   const category=briefCategory(item);
   li.className="brief-item";li.dataset.category=category;
   head.className="brief-head"; meta.className="brief-meta";
   meta.textContent=briefArt[category][0]+(item.story_type==="fact_check"?" · Faktencheck":"");
   label.textContent=item.label;title.append(meta,label);
   if(typeof item.stance==="string"&&Object.hasOwn(briefStances,item.stance)){
    const stance=document.createElement("span");stance.className="brief-stance";stance.textContent=briefStances[item.stance];title.append(stance);
   }
   head.append(briefThumb(category),title);
   body.className="brief-copy";body.textContent=item.text;li.append(head,body);
   if(typeof item.impact==="string"&&item.impact.trim()&&item.impact.length<=260){
    const impact=document.createElement("p"),lead=document.createElement("b");
    impact.className="brief-impact";lead.textContent="So ordne ich das ein";
    impact.append(lead,document.createTextNode(item.impact));li.append(impact);
   }
   if(typeof item.watch==="string"&&item.watch.trim()&&item.watch.length<=420){
    const watchToday=document.createElement("p"),lead=document.createElement("b");
    watchToday.className="brief-watch";lead.textContent="Worauf ich heute achte";
    watchToday.append(lead,document.createTextNode(item.watch));li.append(watchToday);
   }
   const sources=document.createElement("div");sources.className="brief-sources";
   source.textContent=item.source_name+" ↗";sources.append(source);
   const seen=new Set([source.href]);
   for(const related of (Array.isArray(item.related_sources)?item.related_sources.slice(0,2):[])){
    const link=sourceLink(related);
    if(!link||seen.has(link.href))continue;
    seen.add(link.href);link.textContent=related.source_name+" ↗";sources.append(link);
   }
   li.append(sources);rows.push(li);
  }
  list.replaceChildren(...rows);
  if(!rows.length){status.textContent="Für heute liegt noch kein Marktbriefing vor.";return;}
  const updated=Date.parse(bulletin.updated_at),human=today.split("-").reverse().join(".");
  const clock=Number.isFinite(updated)&&updated<=Date.now()&&berlinDate.format(new Date(updated))===today?
   " · "+new Date(updated).toLocaleTimeString("de-DE",{timeZone:"Europe/Berlin",hour:"2-digit",minute:"2-digit"})+" Uhr":"";
  status.textContent=human+clock+(available?"":" · Letzter Abruf fehlgeschlagen");
 }
 function renderBulletins(){
  const today=briefingToday();
  const entries=briefingItems();
  for(const node of section.querySelectorAll(".scanCard[data-symbol]")){
   node.querySelector(".marketBulletin")?.remove();
   const code=bulletinCodes.get(node.dataset.symbol);
   const item=entries.find(x=>{
    if(x?.kind!=="news"||!Array.isArray(x.markets)||!x.markets.includes(code)||typeof x.text!=="string"||!x.text.trim()||x.text.length>400)return false;
    const t=Date.parse(x.published_at);return Number.isFinite(t)&&t<=Date.now()&&berlinDate.format(new Date(t))===today;
   });
   if(!item)continue;
   const source=sourceLink(item);if(!source)continue;
   const box=document.createElement("details");box.className="marketBulletin";
   const summary=document.createElement("summary");summary.setAttribute("aria-label","Marktnachricht zu "+code);
   const mark=document.createElement("span");mark.textContent="ⓘ Meldung";summary.append(mark);
   const text=document.createElement("p");text.textContent=item.text;
   source.textContent=item.source_name+" · "+new Date(item.published_at).toLocaleTimeString("de-DE",{timeZone:"Europe/Berlin",hour:"2-digit",minute:"2-digit"})+" Uhr ↗";
   box.append(summary,text,source);node.append(box);
  }
 }

 function renderEvents(upcoming,validEvents){
  const box=document.getElementById("scanEvents"), e=upcoming[0];
  const near=!!e&&Date.parse(e.date)-Date.now()<75*60000;
  box.classList.toggle("alert",near);
  box.textContent=e
   ? (near?"Bald: ":"Nächster US-Termin im Feed: ")+e.title+" · "+when(e.date)+" Uhr. Kalender kann unvollständig sein."
   : validEvents?"Keine wichtigen US-Termine im Feed. Kalender kann unvollständig sein.":"US-Termine nicht verifiziert.";
 }
 function renderContext(events){
  const eventList=Array.isArray(events?.upcoming)?events.upcoming:Array.isArray(events?.events)?events.events:null;
  const validEvents=!!eventList&&events.status==="ok"&&isFresh(events.generated_at,3*3600000)&&events.weekly_status!=="unavailable"&&!events.error;
  const upcoming=(validEvents?eventList:[]).filter(e=>e?.currency==="USD"&&e.impact==="High"&&typeof e.title==="string"&&Date.parse(e.date)>Date.now()).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
  renderEvents(upcoming,validEvents);
 }
 function renderCards(markets){
  const input=[...(markets?.markets||[]),...(Array.isArray(markets?.additional_markets)?markets.additional_markets:[]),
   ...(Array.isArray(markets?.watchlist)?markets.watchlist:[])];
  const matched=new Map();
  for(const m of input){
   if(m&&marketBySymbol.has(m.symbol)&&Number.isFinite(m.price)&&m.price>0)matched.set(m.symbol,m);
  }
  document.getElementById("scanGrid").innerHTML=watchlist.map(([symbol,name,slug])=>{
   const m=matched.get(symbol), rvol=m?.h4?.rvol;
   const volText=Number.isFinite(rvol)&&rvol>0?' · RVOL '+nf(rvol,2)+'×':'';
   const quote=m?formatPrice(m.price)+' <span class="scanMicro">USDT</span>':'<span class="scanMicro">Kein bestätigter Kurs</span>';
   const logo=window.TradingLabLive?.coinLogoSrc?.(symbol);
   const icon=logo?'<img class="scanCoinIcon" alt="" width="24" height="24" src="'+esc(logo)+'">':"";
   return '<article class="scanCard" data-symbol="'+esc(symbol)+'" tabindex="-1"><div class="scan-header"><div class="scanIdentity">'+icon+'<div><h3>'+esc(name)+'</h3><span class="scanMicro">'+esc(slug||symbol)+'</span></div></div><div class="scan-amount">'+quote+'</div></div>'+
    '<div class="scan-split"><div><div class="scan-market-bias"></div>'+
    (m?'<div class="scanMicro">24 h '+esc(pct24(m.change24h))+esc(volText)+'</div>':'')+'</div>'+
    '<a class="scan-chart" target="_blank" rel="noopener noreferrer" href="https://bingx.com/en/perpetual/'+encodeURIComponent(slug||symbol)+'">Chart öffnen ↗</a></div></article>';
  }).join('');
  placeZones();renderBulletins();
  return [...matched.values()];
 }
 renderCards(null);
 function render(markets,live){
  const time=new Date(markets.generated_at),matched=renderCards(markets);
  previousMarkets=matched;
  document.getElementById("scanStatus").textContent=(live?"BingX Live-Abfrage · ":"BingX-Momentaufnahme · ")+when(time)+" Uhr · "+matched.length+"/"+watchlist.length+" Kurse";
 }
 async function refresh(){
  if(refreshing)return;
  refreshing=true;lastRequest=Date.now();
  const button=document.getElementById("scanRefresh");
  button.disabled=true;button.textContent="⏳ Prüfe BingX …";
  const status=document.getElementById("scanStatus");
  status.textContent="Vorbereitete Marktanalyse und Live-Daten werden geprüft …";
  let cached=false;
  try{
   // Publish a clearly labelled, fresh-enough CI snapshot first. It is never
   // called live and cannot silently replace a later verified live request.
   const livePending=json(liveUrl,48000).then(data=>({data})).catch(error=>({error}));
   const [events,prepared]=await Promise.all([
    json(endpoint+"us_events.json").catch(()=>null),
    json(endpoint+"market_snapshot.json").catch(()=>null),
    refreshBriefing()
   ]);
   renderContext(events);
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
    previousMarkets=[];renderCards(null);
   }
  }finally{
   refreshing=false;button.disabled=false;button.textContent="↻ Live prüfen";
   if(pendingFocus){const symbol=pendingFocus;pendingFocus=null;focusMarketCard(symbol);}
  }
 }
 function refreshBriefing(){
  if(briefingPending)return briefingPending;
  lastBriefingRequest=Date.now();
  const button=briefingBox?.querySelector("#briefingRefresh");
  if(button)button.disabled=true;
  briefingPending=json(endpoint+"market_briefing.json").catch(()=>null).then(brief=>{
   const freshBrief=brief?.date===briefingToday()&&Array.isArray(brief.items)&&brief.items.length>0;
   if(freshBrief)bulletin=brief;
   renderBriefing(freshBrief);renderBulletins();
  }).finally(()=>{
   if(button)button.disabled=false;
   briefingPending=null;
  });
  return briefingPending;
 }
 briefingBox?.querySelector("#briefingRefresh")?.addEventListener("click",refreshBriefing);
 document.getElementById("labTab-briefing")?.addEventListener("click",()=>refreshVisible());
 document.getElementById("scanRefresh").addEventListener("click",()=>{refresh();refreshAuto(true)});
 function refreshVisible(retry=false){
  if(document.hidden||(host.hidden&&(!briefingHost||briefingHost.hidden)))return;
  const newDay=lastBriefingDay!==null&&lastBriefingDay!==briefingToday();
  if(newDay){renderBriefing(false);renderBulletins();}
  if(host.hidden){
   if(newDay||Date.now()-lastBriefingRequest>=15*60000)refreshBriefing();
   return;
  }
  if(newDay||(retry&&!previousMarkets.length)||Date.now()-lastRequest>=15*60000)refresh();
 }
 function focusMarketCard(symbol){
  const card=[...section.querySelectorAll(".scanCard[data-symbol]")].find(node=>node.dataset.symbol===symbol);
  if(!card||host.hidden||document.hidden||!card.getClientRects().length)return false;
  card.focus({preventScroll:true});
  card.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
  return true;
 }
 // Native notification navigation accepts canonical contracts only; no URL or selector input.
 window.openOrderblockMarket=symbol=>{
  if(typeof symbol!=="string"||!marketBySymbol.has(symbol)||document.hidden)return false;
  const tab=document.getElementById("labTab-setups");
  if(!tab)return false;
  if(host.hidden)tab.click();
  const shown=focusMarketCard(symbol);
  if(shown&&refreshing)pendingFocus=symbol;
  return shown;
 };
 document.getElementById("labTab-setups")?.addEventListener("click",()=>{
  refreshVisible(true);refreshAuto();
 });
 document.addEventListener("visibilitychange",()=>{refreshVisible()});
 setInterval(refreshVisible,60000);
 refresh();
 refreshAuto();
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

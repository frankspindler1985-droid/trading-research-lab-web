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
 const note=both&&h4!==h1?"H4/H1 nicht einig":frame;
 return {tone,label:labels[tone]+(note?" · "+note:"")};
}
const pct24=value=>Number.isFinite(value)?(value>0?"+":"")+nf(value)+" %":"–";
const m5Step=300000;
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
 if(!Array.isArray(bars)||bars.length<55||bars.length>105||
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
function chooseOrderBlock(checks,near){
 const priority={confirmed:0,structure:1,waiting:2,inside:3,near:4,structurePast:5,touched:6,away:7,historical:8};
 checks.sort((a,b)=>priority[a.state]-priority[b.state]||a.distance-b.distance||b.min-a.min||b.start-a.start);
 const first=checks[0];
 if(!first||!Number.isFinite(first.rvol)||!(near>0))return first;
 // Only break a close tie when both volume comparisons are supported.
 const better=checks.filter(x=>x.state===first.state&&x.distance<=first.distance+near/2&&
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
   const long=side==="long", sign=long?1:-1;
   const seq=grouped.map(x=>({...x,o:x.open*sign,c:x.close*sign,h:long?x.high:-x.low,l:long?x.low:-x.high}));
   for(let i=4;i<seq.length-1;i++){
    const p=seq[i],left=seq.slice(i-4,i),width=p.h-p.l;
    // The block is the last opposite candle before a contiguous impulse.
    if(!(p.c<p.o&&width>0))continue;
    const typical=left.reduce((n,x)=>n+x.h-x.l,0)/left.length;
    if(!(typical>0&&width<=2*typical))continue;
    let swing=null;
    for(let j=i-1;j>=Math.max(1,i-12);j--){
     if(seq[j].h>seq[j-1].h&&seq[j].h>seq[j+1].h){swing=seq[j].h;break;}
    }
    if(swing===null)continue;
    let impulse=null,impulseIndex=-1;
    const level=Math.max(swing,p.h);
    for(let j=i+1;j<=Math.min(i+3,seq.length-1);j++){
     const x=seq[j];
     if(x.c<=x.o||x.l<p.l)break;
     if(x.c>level){
      if(x.c-p.c>=typical&&x.c-x.o>=.6*typical){impulse=x;impulseIndex=j;}
      break;
     }
    }
    if(!impulse)continue;
    const start=impulse.time+size;
    if(start>end||end-start>30*size)continue;
    const low=long?p.l:-p.h,high=long?p.h:-p.l;
    const losesZone=x=>long?x.close<low:x.close>high;
    if(grouped.some(x=>x.time>=start&&losesZone(x)))continue;
    const subsequent=bars.filter(x=>x.time>=start);
    if(subsequent.some(losesZone))continue;
    const touches=subsequent.filter(x=>x.low<=high&&x.high>=low);
    const latestTouch=touches.at(-1);
    // M5 is used only for the recent reaction, never to construct the H1/H4 band.
    const m5Start=Math.max(start,end-60*60000,bars[5]?.time??0);
    const m5=hasM5?evaluateM5(bars,{low,high,start:m5Start,side}):{};
    if(m5.state==="invalid"||m5.state==="missing")continue;
    const distance=Math.max(low-price,price-high,0);
    const inside=price>=low&&price<=high;
    const structure=hasM5?evaluateM5Structure(bars,{low,high,start,side}):null;
    const state=!hasM5?"historical":m5.state==="confirmed"&&end-m5.at<=15*60000?"confirmed":
     structure&&end-structure.at<=15*60000?"structure":
     m5.state==="waiting"?"waiting":inside?"inside":structure?"structurePast":latestTouch&&latestTouch.time>=m5Start?"touched":near>0&&distance<=near?"near":"away";
    checks.push({state,side,low,high,min,start,origin:p.time,distance,price,at:end,trigger:m5.trigger,stop:m5.stop,confirmedAt:m5.at,structure,missing,rvol:impulseVolume(grouped,impulseIndex)});
   }
  }
 }
 return chooseOrderBlock(checks,near)??{state:missing.length?"partial":"none",price,at:end,missing};
}
const zoneHasTrigger=r=>(r.state==="waiting"||r.state==="confirmed")&&Number.isFinite(r.trigger);
const zoneStructureShown=r=>r.state==="structure"||r.state==="structurePast";
function zonePreview(bars,r,min){
 const structural=zoneStructureShown(r);
 const showTrigger=min===5&&(zoneHasTrigger(r)||structural);
 const line=structural?r.structure.trigger:r.trigger;
 const markAt=structural?r.structure.at:r.confirmedAt;
 const el=document.createElementNS("http://www.w3.org/2000/svg","svg");
 el.setAttribute("viewBox","0 0 300 94");el.setAttribute("class","zonePreview");el.dataset.minutes=String(min);
 el.setAttribute("role","img");
 el.setAttribute("aria-label","BingX: abgeschlossene "+min+"-Minuten-Kerzen. Bernsteinfarbenes Band: Orderblock."+(showTrigger?" Gestrichelte Linie: M5-Kursmarke.":""));
 const points=bars.slice(-30);
 const levels=showTrigger?[r.low,r.high,line]:[r.low,r.high];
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
 points.forEach((b,i)=>{
  const x=5+i*10,color=b.close>=b.open?"#79d9be":"#f2a2a3";
  svg("path",{d:"M"+x+" "+y(b.low)+" V"+y(b.high),stroke:color});
  svg("rect",{x:x-2.5,y:y(Math.max(b.open,b.close)),width:5,height:Math.max(1,y(Math.min(b.open,b.close))-y(Math.max(b.open,b.close))),fill:color});
 });
 if(showTrigger){
  const yy=y(line);
  svg("path",{d:"M0 "+yy+" H300",stroke:"#92bbff","stroke-dasharray":"4 3"});
  const at=points.findIndex(b=>b.time+m5Step===markAt);
  if((r.state==="confirmed"||structural)&&at>=0)svg("circle",{cx:5+at*10,cy:y(points[at].close),r:3.5,fill:"#92bbff",stroke:"#101a2a"});
 }
 return el;
}
function mountAutoTriggerZones(section,host){
 const labels={near:"Orderblock in Reichweite",inside:"Im Orderblock · Bestätigung fehlt",
  touched:"Orderblock erreicht · kein aktueller Trigger",waiting:"Am Orderblock · M5-Bestätigung fehlt",
  confirmed:"M5-Trigger bestätigt",structure:"M5-Strukturbruch bestätigt",structurePast:"M5-Strukturbruch schon erfolgt",away:"Orderblock noch entfernt",none:"Kein klarer H1-/H4-Orderblock",partial:"Orderblock-Prüfung unvollständig",missing:"Aktuelle Kerzendaten fehlen",historical:"Orderblock erkannt · M5-Daten fehlen"};
 const fmt=x=>Number(x).toLocaleString("de-DE",{maximumFractionDigits:8});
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
  const box=rows.get(symbol),expanded=box.querySelector("details")?.open;box.dataset.state=r.state;
  const status=document.createElement("strong");status.textContent=labels[r.state];
  box.replaceChildren(status);
  if(zoneStructureShown(r)){
   const brief=document.createElement("small");brief.className="scanMicro";
   brief.textContent=when(r.structure.at)+" Uhr · Schluss "+(r.side==="long"?"über ":"unter ")+fmt(r.structure.trigger)+" USDT";
   box.append(brief);
  }
  if(r.missing?.length){
   const hint=document.createElement("small");hint.className="scanMicro";hint.textContent=r.missing.join(" / ")+"-Daten fehlen";
   box.append(hint);
  }
  if(!r.low)return;
  const side=r.side==="long",range=fmt(r.low)+" bis "+fmt(r.high)+" USDT";
  const frame="H"+r.min/60,htf=frames[frame.toLowerCase()];
  const legend=document.createElement("small");legend.className="zoneLegend";
  legend.textContent="▰ "+frame+"-Orderblock: "+range;
  const header=document.createElement("div");header.className="zoneChartHeader";
  const label=document.createElement("b"),switcher=document.createElement("button");
  switcher.type="button";switcher.className="zoneSwitch";
  const chart=document.createElement("div"),axis=document.createElement("small");
  axis.className="zoneAxis";
  const left=document.createElement("span"),right=document.createElement("span");axis.append(left,right);
  const mark=document.createElement("small");mark.className="zoneTriggerMark";mark.textContent=zoneStructureShown(r)?"┄ M5-Strukturmarke":"┄ M5-Kursmarke";
  function show(m5){
   box.dataset.view=m5?"m5":"htf";
   const min=m5?5:r.min,src=m5?bars:htf;
   label.textContent=(m5?"M5":frame)+" · geschlossene Kerzen";
   switcher.textContent=m5?frame+" zeigen":"M5 ansehen";
   chart.replaceChildren(zonePreview(src,r,min));
   left.textContent=when(src.slice(-30)[0].time);
   right.textContent=when(src.at(-1).time+min*60000);
   mark.hidden=!(m5&&(zoneHasTrigger(r)||zoneStructureShown(r)));
  }
  switcher.addEventListener("click",()=>show(box.dataset.view!=="m5"));
  header.append(label,switcher);box.append(header,chart,axis,legend,mark);
  switcher.hidden=bars.length<12;show(!switcher.hidden&&box.dataset.view==="m5");
  const details=document.createElement("details"), summary=document.createElement("summary"), info=document.createElement("p");
  details.open=!!expanded;summary.textContent="Details zum Orderblock";info.className="scanMicro";
  const more=r.state==="waiting"||r.state==="confirmed"?
    " M5-Schluss "+(side?"über ":"unter ")+fmt(r.trigger)+" USDT"+(r.confirmedAt?" um "+when(r.confirmedAt)+" Uhr":"")+"."+
    " Hinfällig bei M5-Schluss "+(side?"unter ":"über ")+fmt(r.stop)+" USDT.":"";
  info.textContent=(side?"Long":"Short")+"-Orderblock aus geschlossenen "+(r.min/60)+"-Stunden-Kerzen. Das Band reicht vom Tief bis zum Hoch der letzten Gegenkerze vor einem deutlichen Impuls. Der Impuls muss über dem vorherigen Zwischenhoch bzw. unter dem Zwischentief schließen."+
   (bars.length>=12?" Letzter M5-Schluss bei BingX: "+when(r.at)+" Uhr ("+fmt(r.price)+" USDT).":" Kein aktueller M5-Einstiegscheck.")+
   (Number.isFinite(r.rvol)?" Volumen beim Bruch: "+nf(r.rvol,1)+"× gegenüber dem Median der 20 vorherigen "+frame+"-Kerzen.":"")+
   (zoneStructureShown(r)?" M5: "+(side?"höheres Tief bei ":"tieferes Hoch bei ")+fmt(r.structure.stop)+
    " USDT. Danach Schluss "+(side?"über dem Zwischenhoch bei ":"unter dem Zwischentief bei ")+fmt(r.structure.trigger)+" USDT.":
    more)+" Kein automatischer Einstieg.";
  details.append(summary,info);box.append(details);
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
    const p=await json(liveUrl+"?m5="+encodeURIComponent(symbol)+"&htf=1",11000);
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

function mountM5(section){
 const el=document.createElement("details");el.className="scan-fold";el.id="scanM5";
 el.innerHTML='<summary>Eigene Zone prüfen (optional)</summary><p class="scanMicro">Wähle einen BingX-Markt und trage deine Zone ein. Die Zeiteinheit der Zone ist frei. Geprüft werden nur abgeschlossene 5-Minuten-Kerzen, ab der nächsten vollen Kerze nach dem Speichern.</p>'+
 '<form class="scanM5Form"><label>Markt <select name="symbol" aria-label="M5-Markt"></select></label>'+
 '<label>Richtung <select name="side"><option value="long">Long</option><option value="short">Short</option></select></label>'+
 '<label>Zone von (USDT) <input name="low" inputmode="decimal" required maxlength="20" placeholder="z. B. 124,50"></label>'+
 '<label>Zone bis (USDT) <input name="high" inputmode="decimal" required maxlength="20" placeholder="z. B. 125,00"></label>'+
 '<div class="scanM5Buttons"><button class="btn" type="submit">Zone aktivieren</button> <button class="btn" type="button" id="scanM5Check">Jetzt prüfen</button></div></form>'+
 '<p class="scanMicro" id="scanM5Result" role="status"></p><p class="scanMicro">Nur Prüfung auf Abruf, kein Push-Alarm und keine Order. Jede aktive Prüfung ist auf acht Stunden begrenzt.</p>';
 section.querySelector("#scanGrid").after(el);
 const form=el.querySelector("form"), controls=form.elements, out=el.querySelector("#scanM5Result"), check=el.querySelector("#scanM5Check");
 const market=controls.namedItem("symbol"), direction=controls.namedItem("side"), min=controls.namedItem("low"), max=controls.namedItem("high");
 for(const [id,title] of watchlist){const o=document.createElement("option");o.value=id;o.textContent=title;market.append(o)}
 const storeKey="trl-m5-zones-v1";
 let plans={};try{plans=JSON.parse(localStorage.getItem(storeKey)||"{}")||{}}catch{}
 let nonce=0;
 const num=x=>/^\d+(?:[.,]\d+)?$/.test(x.trim())?Number(x.trim().replace(",",".")):NaN;
 const price=x=>Number(x).toLocaleString("de-DE",{maximumFractionDigits:10})+" USDT";
 function planFor(){
  const p=plans[market.value];
  return p&&["long","short"].includes(p.side)&&[p.low,p.high,p.start].every(Number.isFinite)&&p.low>0&&p.high>p.low&&p.start%m5Step===0&&p.start<=Date.now()+m5Step?p:null;
 }
 function showPlan(){
  nonce++;check.disabled=false;
  const p=planFor();
  min.value=p?.low??"";max.value=p?.high??"";direction.value=p?.side??"long";
  out.textContent=p?"Zone gespeichert. Prüfen ab "+when(p.start)+" Uhr.":"Noch keine aktive Zone für diesen Markt.";
 }
 market.addEventListener("change",showPlan);
 form.addEventListener("input",e=>{
  if(e.target===market)return;
  nonce++;check.disabled=false;
  out.textContent="Änderungen erst mit „Zone aktivieren“ übernehmen.";
 });
 async function refresh(){
  const p=planFor(),symbol=market.value, requestId=++nonce;
  if(!p){out.textContent="Zuerst eine Zone aktivieren.";return}
  if(num(min.value)!==p.low||num(max.value)!==p.high||direction.value!==p.side){
   out.textContent="Änderungen erst mit „Zone aktivieren“ übernehmen.";return
  }
  if(Date.now()>p.start+8*3600000){out.textContent="Prüfzeit abgelaufen. Wenn die Zone noch gilt, bitte neu aktivieren.";return}
  check.disabled=true;out.textContent="Abgeschlossene M5-Kerzen werden geprüft …";
  try{
   const data=await json(liveUrl+"?m5="+encodeURIComponent(symbol)+"&htf=1",11000);
   if(requestId!==nonce)return;
   const {bars,expected}=validatedM5(data,symbol);
   const result=evaluateM5(bars,p),cmp=p.side==="long"?"über ":"unter ";
   const invalidCmp=p.side==="long"?"unter ":"über ";
   const labels={
    missing:"Daten fehlen. Die Kerzen reichen nicht bis zum Start der Prüfung zurück.",
    pending:"Warte auf die erste abgeschlossene M5-Kerze nach Aktivierung.",
    outside:"Zone seit Aktivierung noch nicht erreicht.",
    touched:"Zone erreicht. Noch kein bestätigter Sweep in der Zone.",
    waiting:"Sweep erkannt. Bestätigung fehlt: M5-Schluss "+cmp+price(result.trigger)+". Hinfällig bei M5-Schluss "+invalidCmp+price(result.stop)+".",
    confirmed:"M5-Trigger um "+when(result.at)+" Uhr bestätigt: Schluss "+cmp+price(result.trigger)+". Hinfällig bei M5-Schluss "+invalidCmp+price(result.stop)+".",
    invalid:"Trigger um "+when(result.at)+" Uhr hinfällig: M5-Schluss "+invalidCmp+price(result.stop)+"."
   };
   out.textContent=labels[result.state]+" Letzte M5-Kerze: "+when(expected)+" Uhr.";
  }catch{if(requestId===nonce)out.textContent="Daten fehlen. BingX liefert gerade keine lückenlosen, aktuellen M5-Kerzen. Kein Trigger angezeigt."}
  finally{if(requestId===nonce)check.disabled=false}
 }
 form.addEventListener("submit",e=>{
  e.preventDefault();
  const low=num(min.value),high=num(max.value);
  if(![low,high].every(Number.isFinite)||low<=0||high<=low){out.textContent="Bitte zwei gültige Kurse eingeben. „Bis“ muss größer sein als „von“.";return}
  plans[market.value]={low,high,side:direction.value,start:Math.ceil(Date.now()/m5Step)*m5Step};
  try{localStorage.setItem(storeKey,JSON.stringify(plans))}catch{}
  showPlan();refresh();
 });
 check.addEventListener("click",refresh);
 showPlan();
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
 #marketScanner .scan-prep{margin:7px 0 0;color:#bacbe0;font-size:12px;line-height:1.5}
 #marketScanner .scan-risk{padding:10px 12px;margin:0 0 12px;border:1px solid #4d5670;border-left:3px solid #8da7cf;border-radius:9px;background:#1a2539;color:#e2ecfe;font-size:13px;line-height:1.45}
 #marketScanner .scan-risk.alert{border-left-color:#f6bf66;background:#342b20}
 #marketScanner .scanGrid{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
 #marketScanner .scanCard{border-radius:12px;padding:12px;background:#141e31;border:1px solid #344763;min-width:0;scroll-margin-top:125px}
 #marketScanner .scanCard:focus{outline:2px solid #70a5ff;outline-offset:1px}
 #marketScanner .scanCard h3{margin:0;font-size:15px;line-height:1.3}
 #marketScanner .scan-amount{text-align:right;font-size:18px;font-weight:720;line-height:1.2;font-variant-numeric:tabular-nums;white-space:nowrap}
 #marketScanner .scan-split{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
 #marketScanner .scanBias{display:inline-flex;font-size:11px;font-weight:700;padding:4px 7px;line-height:1.2;border:1px solid #4a6080;border-radius:20px;color:#c6d6ee}
 #marketScanner .scanBias.long{color:#7eeac7;border-color:#2b7e67}
 #marketScanner .scanBias.range{color:#f4c878;border-color:#795c35}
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
 #marketScanner .marketBulletin{margin-top:5px;font-size:12px;color:#c5dafa}
 #marketScanner .marketBulletin summary{min-height:32px;display:list-item;cursor:pointer;width:max-content;max-width:100%;padding:5px 0}
 #marketScanner .marketBulletin span{border:1px solid #536a8d;border-radius:20px;padding:2px 6px}
 #marketScanner .marketBulletin p{margin:4px 0;line-height:1.45}
 #marketScanner .marketBulletin a{color:#c6ddff;text-decoration:underline}
 #marketScanner .scan-detail-line{margin:0 0 10px;line-height:1.45}
 #marketScanner .macro-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 #marketScanner .macro-card,#marketScanner .macro-fed,#marketScanner .macro-btc{min-width:0;padding:12px;border:1px solid #3b5273;border-radius:10px;background:#1a2940;overflow-wrap:anywhere}
 #marketScanner .macro-fed,#marketScanner .macro-btc{margin-top:8px}
 #marketScanner .macro-card h3,#marketScanner .macro-fed h3,#marketScanner .macro-btc h3{margin:0 0 6px;font-size:13px;color:#cbd9ee}
 #marketScanner .macro-card p,#marketScanner .macro-fed p,#marketScanner .macro-btc p{margin:5px 0;font-size:12px;line-height:1.45;color:#c1d0e4}
 #marketScanner .macro-card a,#marketScanner .macro-fed a{font-size:12px;color:#bfdaff;text-decoration:underline}
 #marketScanner .macro-value,#marketScanner .macro-btc strong{font-size:18px;color:#f4f8ff;font-variant-numeric:tabular-nums}
 #marketScanner .macro-btc{border-left:4px solid #d5aa62;background:#222933}
 #marketScanner .macro-btc.tailwind{border-left-color:#58d4af}
 #marketScanner .macro-btc.headwind{border-left-color:#fc91a3}
 #marketScanner .macro-btc.unknown{border-left-color:#91a5bd}
 #marketScanner .macro-btc summary{min-height:0;padding:5px 0;font-size:12px}
 #marketScanner .macro-stamp{margin:8px 0 12px}
 @media(max-width:350px){#marketScanner .macro-grid{grid-template-columns:1fr}}
 #marketScanner .scanM5Form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 #marketScanner .scanM5Form label{font-size:12px;min-width:0}
 #marketScanner .scanM5Form select,#marketScanner .scanM5Form input{display:block;width:100%;min-width:0;box-sizing:border-box;font:inherit;min-height:44px}
 #marketScanner .scanM5Buttons{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px}
 #marketScanner .scanM5Buttons button{min-height:44px}
 #marketScanner .scanZone{display:grid;gap:4px;padding-top:8px;margin-top:8px;border-top:1px solid #344763;font-size:13px;color:#c6d6ee;overflow-wrap:anywhere}
 #marketScanner .scanZone[data-state="near"] strong,#marketScanner .scanZone[data-state="waiting"] strong{color:#f6bf66}
 #marketScanner .scanZone[data-state="confirmed"] strong,#marketScanner .scanZone[data-state="structure"] strong{color:#7eeac7}
 #marketScanner .zonePreview{display:block;width:100%;height:auto;max-height:140px;background:#101a2a;border-radius:6px}
 #marketScanner .zoneLegend{color:#f6bf66;font-size:12px}
 #marketScanner .zoneChartHeader,#marketScanner .zoneAxis{display:flex;justify-content:space-between;align-items:center;gap:6px;color:#aabed9;font-size:11px}
 #marketScanner .zoneSwitch{background:#1e3555;color:#d4e5ff;border:1px solid #3b5273;border-radius:7px;min-height:36px;font:inherit;padding:3px 8px;cursor:pointer}
 #marketScanner .zoneTriggerMark{color:#92bbff;font-size:12px}
 #marketScanner .scanZone summary{min-height:32px;cursor:pointer;color:#bfdaff}
 #marketScanner .scanZone p{margin:4px 0}
 #marketScanner .scan-sources{font-size:11px;color:#a8bcd5}
 @media(max-width:660px){#marketScanner .scanGrid{grid-template-columns:1fr}#marketScanner .scannerHeat{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @media(max-width:360px){#marketScanner .scan-hero{padding:12px}#marketScanner .scan-hero .btn{font-size:11px;padding-inline:7px}}
 `;
 document.head.append(style);
 const section=document.createElement("section");section.id="marketScanner";
 section.innerHTML='<header class="scan-hero"><div class="scan-header"><div><span class="scan-eyebrow">BingX Perpetuals</span><h2 class="researchTitle">Markt-Scanner</h2></div><button class="btn primary" id="scanRefresh" type="button">↻ Live prüfen</button></div>'+
 '<p class="scan-status" id="scanStatus" role="status">Marktdaten werden überprüft …</p>'+
 '<p class="scan-prep">H1- und H4-Orderblöcke für alle Märkte. M5 prüft die Reaktion. Alle Kurse sind BingX-Perpetuals.</p></header>'+
 '<p class="scan-risk" id="scanEvents">US-Termine werden geladen …</p>'+
 '<div id="scanGrid" class="scanGrid"></div>'+
 '<details class="scan-fold" id="scanMarketDetails"><summary>24-Stunden-Bewegung · Heatmap</summary><div class="scannerHeat" id="scannerHeat"><span class="scanMicro">Lade Kurse …</span></div></details>'+
 '<details class="scan-fold"><summary>Makro &amp; Fed · Bitcoin-Kontext</summary><div id="scannerMacro"><p class="scanMicro">Quellen werden geladen …</p></div></details>'+
 '<p class="scan-sources">Marktrichtung aus geschlossenen H4-/H1-Kerzen. Konsolidierung nur bei erkennbarer Handelsspanne. M5 prüft die Reaktion, nicht die Marktrichtung.</p>';
 host.insertBefore(section,host.querySelector("#legacyManualSetup")||null);
 const {place:placeZones,refreshAuto}=mountAutoTriggerZones(section,host);
 mountM5(section);
 let refreshing=false,previousMarkets=[];
 let bulletin=null;
 const berlinDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"});
 const bulletinCodes=new Map([
  ...watch.map(s=>[s,s.split("-")[0]]),
  ...tradFi.map(([s,,alias])=>[s,s==="NCCO1OILBRENT2USD-USDT"?"BRENT":alias.split("-")[0]])
 ]);
 function renderBulletins(){
  const today=berlinDate.format(new Date());
  const entries=bulletin?.date===today&&Array.isArray(bulletin?.items)?[...bulletin.items.slice(0,4),...(Array.isArray(bulletin.extra_items)?bulletin.extra_items.slice(0,2):[])]:[];
  for(const node of section.querySelectorAll(".scanCard[data-symbol]")){
   node.querySelector(".marketBulletin")?.remove();
   const code=bulletinCodes.get(node.dataset.symbol);
   const item=entries.find(x=>{
    if(x?.kind!=="news"||!Array.isArray(x.markets)||!x.markets.includes(code)||typeof x.text!=="string"||!x.text.trim()||x.text.length>400)return false;
    const t=Date.parse(x.published_at);return Number.isFinite(t)&&t<=Date.now()&&berlinDate.format(new Date(t))===today;
   });
   if(!item)continue;
   let url;try{url=new URL(item.source_url)}catch{continue}
   if(url.protocol!=="https:"||url.username||url.password)continue;
   const box=document.createElement("details");box.className="marketBulletin";
   const summary=document.createElement("summary");summary.setAttribute("aria-label","Marktnachricht zu "+code);
   const mark=document.createElement("span");mark.textContent="ⓘ Meldung";summary.append(mark);
   const text=document.createElement("p");text.textContent=item.text;
   const source=document.createElement("a");source.href=url.href;source.target="_blank";source.rel="noopener noreferrer";
   source.textContent=(typeof item.source_name==="string"?item.source_name.slice(0,80):"Quelle")+" · "+new Date(item.published_at).toLocaleTimeString("de-DE",{timeZone:"Europe/Berlin",hour:"2-digit",minute:"2-digit"})+" Uhr ↗";
   box.append(summary,text,source);node.append(box);
  }
 }

 function renderMacro(macro,validMacro){
  const box=document.getElementById("scannerMacro");
  const series=validMacro?macro.series:null;
  const day=(date)=>/^\d{4}-\d{2}-\d{2}$/.test(date||"")?Date.parse(date+"T00:00:00Z"):NaN;
  const today=Math.floor(Date.now()/86400000)*86400000;
  const row=(key,maxAge=14)=>{
   const r=series?.[key], t=day(r?.date);
   return Number.isFinite(r?.value)&&t<=today&&today-t<=maxAge*86400000?r:null;
  };
  const lower=row("DFEDTARL"),upper=row("DFEDTARU"), cpi=row("CPI_YOY",75), pce=row("PCE_YOY",75), inflation=cpi||pce;
  const two=row("DGS2"), ten=row("DGS10"), dollar=row("DTWEXBGS");
  const dateText=r=>r?new Date(day(r.date)).toLocaleDateString("de-DE",{timeZone:"UTC",day:"2-digit",month:"2-digit",year:"numeric"}):"";
  const monthText=r=>r?new Date(day(r.date)).toLocaleDateString("de-DE",{timeZone:"UTC",month:"long",year:"numeric"}):"";
  const fmt=(r,suffix=" %")=>r?nf(r.value,2)+suffix:"Nicht verfügbar";
  const rate=upper&&lower&&upper.date===lower.date&&lower.value<=upper.value?
   nf(lower.value,2)+"–"+nf(upper.value,2)+" %":upper?fmt(upper):"Nicht verfügbar";
  const rangeLabel=upper&&lower&&upper.date===lower.date&&lower.value<=upper.value?"Fed-Zielspanne":"Nur Obergrenze im Feed";
  const delta=(r)=>{
   const interval=(day(r?.date)-day(r?.previous_date))/86400000;
   return interval>=5&&interval<=12&&Number.isFinite(r?.change_5_observations)?r.change_5_observations:null;
  };
  const yieldMove=delta(two), dollarMove=delta(dollar);
  const dollarBase=dollar?.value-dollarMove;
  const dollarPct=dollarMove!==null&&dollarBase>0?100*dollarMove/dollarBase:null;
  const sign=(v,d=2)=>Number.isFinite(v)?(v>0?"+":"")+nf(v,d):"";
  const aligned=two&&dollar&&Math.abs(day(two.date)-day(dollar.date))<=3*86400000&&today-Math.min(day(two.date),day(dollar.date))<=7*86400000;
  let tone="mixed",headline="Gemischtes Umfeld",reason="Dollar und US-Zweijahresrendite zeigen keine gemeinsame klare Richtung.";
  if(!aligned||yieldMove===null||dollarPct===null){
   tone="unknown";headline="Nicht beurteilbar";reason="Für Dollar und Zweijahresrendite fehlen ausreichend zeitnahe, vergleichbare Verlaufsdaten.";
  }else if(yieldMove>=0.05&&dollarPct>=0.25){
   tone="headwind";headline="Eher Gegenwind";reason="Dollar und US-Zweijahresrendite sind im kurzen Vergleich gestiegen.";
  }else if(yieldMove<=-0.05&&dollarPct<=-0.25){
   tone="tailwind";headline="Eher Rückenwind";reason="Dollar und US-Zweijahresrendite sind im kurzen Vergleich gefallen.";
  }
  const link=(url,label)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
  const fred=key=>"https://fred.stlouisfed.org/series/"+key;
  const card=(title,value,detail,source)=>'<div class="macro-card"><h3>'+esc(title)+'</h3><div class="macro-value">'+esc(value)+'</div><p>'+esc(detail)+'</p>'+source+'</div>';
  const release=validMacro?(macro.fomc_statement||macro.fed_releases?.find(x=>/\bissues FOMC statement\b/i.test(x?.title||""))):null;
  const fedOK=release&&/^https:\/\/www\.federalreserve\.gov\/newsevents\/pressreleases\/monetary\d{8}[a-z]\.htm$/.test(release.url||"")&&/\bissues FOMC statement\b/i.test(release.title||"")&&Date.parse(release.published)<=Date.now();
  const fedCalendar=link("https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm","Offizieller Fed-Kalender ↗");
  const stamp=validMacro?"Quellen geprüft: "+new Date(macro.generated_at).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"})+" Uhr":"Makro-Feed fehlt oder ist veraltet. Keine alten Werte als aktuell angezeigt.";
  box.innerHTML='<div class="macro-grid">'+
   card("Fed-Leitzins",rate,upper?rangeLabel+" · Stand "+dateText(upper):"Keine geprüfte Zinsangabe.",link(fred("DFEDTARU"),"FRED ↗"))+
   card("US-Inflation",fmt(inflation),inflation?(cpi?"CPI":"PCE (CPI-Vergleich fehlt)")+" zum Vorjahr · "+monthText(inflation):"Kein aktueller Vorjahresvergleich im Feed.",link(fred(!cpi&&pce?"PCEPI":"CPIAUCNS"),"FRED ↗"))+
   card("US-Renditen",fmt(two),two?"2 Jahre · "+dateText(two)+(yieldMove!==null?" · "+sign(yieldMove*100,0)+" bp":""):"2 Jahre · kein geprüfter Wert",ten?link(fred("DGS10"),"10 Jahre: "+fmt(ten)+" · "+dateText(ten)+" ↗"):link(fred("DGS2"),"FRED ↗"))+
   card("US-Dollar",fmt(dollar,""),dollar?"Breiter Dollarindex · "+dateText(dollar)+(dollarPct!==null?" · "+sign(dollarPct)+" %":""):"Kein geprüfter Dollarindexwert.",link(fred("DTWEXBGS"),"FRED ↗"))+
   '</div><div class="macro-fed"><h3>Fed-Kommunikation</h3><p>'+(fedOK?link(release.url,"Letztes geprüftes FOMC-Statement ↗")+" · "+esc(new Date(release.published).toLocaleDateString("de-DE",{timeZone:"America/New_York"})):"Kein geprüftes FOMC-Statement im Feed.")+'</p>'+fedCalendar+'</div>'+
   '<div class="macro-btc '+tone+'"><h3>₿ Bitcoin · Makrobild</h3><strong>'+headline+'</strong><p>'+reason+'</p><p>Nur Umfeld. Für deinen Bias zählt die H4/H1-Preisstruktur, nicht diese Karte.</p><details><summary>Wie entsteht das Makrobild?</summary><p>Vergleich über fünf Beobachtungen je Reihe. Ab 5 Basispunkten bei der Zweijahresrendite und 0,25 % beim Dollar in derselben Richtung wird das Umfeld eingeordnet. Inflation und Fed bleiben separat sichtbar. Keine Kursprognose.</p></details></div>'+
   '<p class="scanMicro macro-stamp">'+esc(stamp)+'</p>';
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
   return '<article class="scanCard" data-symbol="'+esc(symbol)+'" tabindex="-1"><div class="scan-header"><div><h3>'+esc(name)+'</h3><span class="scanMicro">'+esc(slug||symbol)+'</span></div><div class="scan-amount">'+quote+'</div></div>'+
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
  heat(matched);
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
   const [macro,events,prepared,brief]=await Promise.all([
    json(endpoint+"macro_research.json").catch(()=>null),
    json(endpoint+"us_events.json").catch(()=>null),
    json(endpoint+"market_snapshot.json").catch(()=>null),
    json(endpoint+"market_briefing.json").catch(()=>null)
   ]);
   bulletin=brief;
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
    previousMarkets=[];renderCards(null);
    document.getElementById("scannerHeat").innerHTML='<span class="scanMicro">Live-Kurse nicht bestätigt.</span>';
   }
  }finally{refreshing=false;button.disabled=false;button.textContent="↻ Live prüfen";}
 }
 document.getElementById("scanRefresh").addEventListener("click",()=>{refresh();refreshAuto(true)});
 document.getElementById("scannerHeat").addEventListener("click",event=>{
  const sym=event.target.closest("[data-heat-symbol]")?.dataset.heatSymbol;
  if(!sym)return;
  const card=[...document.querySelectorAll("#scanGrid .scanCard")].find(el=>el.dataset.symbol===sym);
  card?.focus({preventScroll:true});
  card?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
 });
 document.getElementById("labTab-setups")?.addEventListener("click",()=>{
  if(!previousMarkets.length)refresh();
  refreshAuto();
 });
 setInterval(()=>{if(!document.hidden&&!host.hidden)refresh()},15*60000);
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

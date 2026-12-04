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
/* Verified BingX futures research: show facts, rank setups, never invent a probability. */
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
function assess(m,eventsKnown,nearEvent){
 const h=m.h4,o=m.h1;
 const validBars=isFresh(m.closed_h1_at,110*60000)&&isFresh(m.closed_h4_at,350*60000);
 const complete=validBars&&h&&o&&[h.ema20,h.ema50,h.rsi14,o.ema20,o.ema50,o.rsi14,m.price].every(Number.isFinite);
 if(!complete)return {bias:"neutral",label:"Daten unvollständig",points:0,tier:3,reason:"Trendbestätigung auf H1/H4 nicht ausreichend verifiziert."};
 const bull=h.ema20>h.ema50&&o.ema20>o.ema50&&m.price>h.ema20&&h.rsi14>51&&o.rsi14>50;
 const bear=h.ema20<h.ema50&&o.ema20<o.ema50&&m.price<h.ema20&&h.rsi14<49&&o.rsi14<50;
 const bias=bull?"long":bear?"short":"neutral";
 const rvol=Number(h.rvol);
 const validRvol=Number.isFinite(rvol)&&rvol>0;
 const depth=m.liquidity&&isFresh(m.liquidity.collected_at,180000);
 const relevantAreas=depth?(bias==="long"?m.liquidity.bids:bias==="short"?m.liquidity.asks:[])||[]:[];
 const near=Array.isArray(relevantAreas)&&relevantAreas.some(z=>Number.isFinite(z.distance_pct)&&z.distance_pct<=1.5);
 const points=(bias==="neutral"?0:50)+(validRvol&&rvol>=1.3?20:validRvol&&rvol>=1?10:0)
    +(near?10:0)+(Number.isFinite(m.change24h)&&((bull&&m.change24h>0)||(bear&&m.change24h<0))?10:0)
    +(Number.isFinite(m.funding_rate)?5:0);
 let label=bull?"Aufwärtstrend":bear?"Abwärtstrend":"Seitwärts / uneinheitlich";
 let reason=bull?"H1 und H4 zeigen eine übereinstimmende Aufwärtsstruktur.":bear?"H1 und H4 zeigen eine übereinstimmende Abwärtsstruktur.":"H1 und H4 liefern derzeit keine übereinstimmende Trendbestätigung.";
 reason+=" "+(validRvol?(rvol>=1.3?"Erhöhte Handelsaktivität (RVOL "+nf(rvol,2)+"×).":rvol<0.8?"Unterdurchschnittliches Volumen (RVOL "+nf(rvol,2)+"×).":"Volumen im üblichen Bereich (RVOL "+nf(rvol,2)+"×)."):"Relatives Handelsvolumen derzeit nicht bestätigt.");
 if(near)reason+=" In Trendrichtung liegt eine nahe Orderbuch-Liquiditätszone.";
 if(nearEvent)reason+=" Wichtiges US-Ereignis steht unmittelbar bevor; eine Reaktion sollte abgewartet werden.";
 if(!eventsKnown)reason+=" US-Ereignisrisiko nicht vollständig geprüft.";
 return {bias:nearEvent?"neutral":bias,label:nearEvent?"Eventrisiko":label,points,tier:(nearEvent||!eventsKnown)?2:(bias==="neutral"?1:0),reason};
}
function ready(){
 const host=document.getElementById("labView-setups");
 if(!host||document.getElementById("marketScanner"))return;
 const style=document.createElement("style");style.id="researchScannerV2";
 style.textContent=`
 #marketScanner{margin:0 0 12px;border:0;background:transparent;padding:0}
 #marketScanner .scanHeader{align-items:center}
 #marketScanner .researchTitle{font-size:clamp(20px,4vw,27px);margin:0}
 #marketScanner .researchPanel{background:#131e32;border:1px solid #344763;border-radius:13px;padding:13px;margin:9px 0}
 #marketScanner .scanGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 #marketScanner .scanCard{border-radius:14px;padding:14px}
 #marketScanner .scanCard h3{font-size:17px}
 #marketScanner .scanCard p{line-height:1.55;margin:9px 0}
 #marketScanner .scanPrice{margin:8px 0 4px;font-size:clamp(21px,3vw,26px)}
 #marketScanner .scanReason{font-size:13px;color:#dae4f6;line-height:1.55}
 #marketScanner .scanZone{margin:7px 0;padding:9px;background:#1a2841;border-left:3px solid #77a5ff;border-radius:5px;font-size:12px}
 #marketScanner .scanZone.bid{border-left-color:#51d5a5}#marketScanner .scanZone.ask{border-left-color:#f07883}
 #marketScanner .scannerHeat{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin-top:8px}
 #marketScanner .heatCell{color:#eef5ff;text-decoration:none;text-align:left;cursor:pointer;border:1px solid #3b5273;border-radius:9px;padding:10px;background:#233551;min-width:0}
 #marketScanner .heatCell.up{background:#164b42}#marketScanner .heatCell.down{background:#522536}
 #marketScanner .heatCell b,#marketScanner .heatCell span{display:block}
 #marketScanner .heatCell span{font-size:12px;margin-top:4px}
 #marketScanner .scanMicro{font-size:11px;color:#a6bad3}
 #marketScanner .scanScore{font-size:12px;color:#aec4e4;font-weight:650}
 #marketScanner .scannerMetaRow{display:flex;gap:12px;flex-wrap:wrap;justify-content:space-between}
 #marketScanner .scannerSources{font-size:11px;color:#a8bcd5}
 @media(max-width:750px){#marketScanner .scanGrid{grid-template-columns:1fr}#marketScanner .scannerHeat{grid-template-columns:repeat(3,minmax(0,1fr))}}
 `;
 document.head.append(style);
 const section=document.createElement("section");section.id="marketScanner";
 section.innerHTML='<header class="scanHeader"><h2 class="researchTitle">BingX Futures · Markt-Scanner</h2><button class="btn primary" id="scanRefresh" type="button">↻ Live prüfen</button></header>'+
 '<p class="scanMicro" id="scanStatus" role="status">Marktdaten werden überprüft …</p>'+
 '<div class="researchPanel"><div class="scannerMetaRow"><strong>Markt-Heatmap · 24 h</strong><span class="scanMicro">BingX Perpetuals</span></div><div class="scannerHeat" id="scannerHeat"><span class="scanMicro">Lade Kurse …</span></div></div>'+
 '<div class="researchPanel" id="scannerMacro"><strong>Makro & Fed</strong><p class="scanMicro">Offizielle Daten werden geprüft …</p></div>'+
 '<div class="scannerMetaRow"><strong>Markt-Ranking</strong><span class="scanMicro">Setup-Prüfpriorität, keine Trefferwahrscheinlichkeit</span></div>'+
 '<div id="scanGrid" class="scanGrid"></div>'+
 '<p class="scannerSources">Quellen: BingX Perpetuals · FRED · Federal Reserve · US-Wirtschaftskalender. Orderbuchzonen sind Momentaufnahmen, keine Bookmap-Liquiditätshistorie und keine bestätigten Einstiege.</p>';
 host.insertBefore(section,host.querySelector(".marketZoneDetails")||host.firstChild.nextSibling);
 let refreshing=false,previousMarkets=[];
 function renderMacro(macro,calendar,upcoming,validMacro,validEvents){
  const box=document.getElementById("scannerMacro");
  const parts=['<strong>Makro & Fed</strong>'];
  if(validMacro){
   const series=macro.series||{};
   for(const key of ["DFEDTARU","DGS2","DGS10","DTWEXBGS"]){
    const row=series[key];
    if(!row||!Number.isFinite(row.value)||!row.date)continue;
    const diff=Number(row.change_5_observations),sign=Number.isFinite(diff)?(diff>0?"+":"")+nf(diff,Math.abs(diff)<1?3:2):"–";
    parts.push('<div class="scanMicro">'+esc(row.label)+': <b>'+nf(row.value,key==="DTWEXBGS"?2:3)+'</b> · Änderung über 5 Beobachtungen: '+esc(sign)+' · Stand '+esc(row.date)+'</div>');
   }
   const release=macro.fed_releases?.[0];
   if(release?.title&&/^https:\/\/www\.federalreserve\.gov\//.test(release.url)){
    parts.push('<p class="scanMicro">Letzte Fed-Mitteilung: <a href="'+esc(release.url)+'" target="_blank" rel="noopener noreferrer">'+esc(release.title)+'</a></p>');
   }
   parts.push('<p class="scanMicro">Fed-Tonfall: Nicht bewertet – ohne validierten Originaltext und Erwartungsvergleich keine hawkish/dovish-Aussage.</p>');
  }else{
   parts.push('<p class="scanMicro">Aktuelle Primärquellenlage nicht vollständig verfügbar – keine abgeleitete Makro-Richtung.</p>');
  }
  if(validEvents&&upcoming.length){
   const e=upcoming[0];
   parts.push('<div class="scanZone ask">Nächstes relevantes US-Ereignis: '+esc(e.title)+' · '+esc(when(e.date))+' Uhr</div>');
  }else if(!validEvents){
   parts.push('<div class="scanMicro">Wirtschaftskalender derzeit nicht validiert.</div>');
  }
  box.innerHTML=parts.join('');
 }
 function shortMacroContext(macro,valid){
  if(!valid)return "Makrodaten aktuell nicht unabhängig bestätigt.";
  const two=macro.series?.DGS2,usd=macro.series?.DTWEXBGS;
  if(!two||!usd||![two.value,two.change_5_observations,usd.value,usd.change_5_observations].every(Number.isFinite))
   return "Makroquellen teilweise geprüft; für eine Richtungsinterpretation fehlen aktuelle Vergleichswerte.";
  const dy=two.change_5_observations,du=usd.change_5_observations;
  let context="Makro: US-2J-Rendite "+(dy>=0?"+":"")+nf(dy,3)+" Prozentpunkte, USD-Index "+(du>=0?"+":"")+nf(du,2)+" Punkte (je 5 Beobachtungen).";
  if(dy>0&&du>0)context+=" Beides kann Risikoanlagen belasten; eine Coin-Reaktion ist nicht bewiesen.";
  else if(dy<0&&du<0)context+=" Beides kann Risikoanlagen unterstützen; eine Coin-Reaktion ist nicht bewiesen.";
  else context+=" Uneinheitlicher Makrokontext, keine klare Richtungsbestätigung.";
  return context;
 }
 function zones(m){
  if(!m.liquidity||!isFresh(m.liquidity.collected_at,180000))return "";
  return [["bids","bid","Kauflimit-Bereich"],["asks","ask","Verkaufslimit-Bereich"]].map(([key,cls,label])=>{
   const top=m.liquidity[key]?.[0];
   if(!top||![top.low,top.high,top.notional_quote].every(Number.isFinite))return "";
   const bounds=Math.abs(top.high-top.low)<Number.EPSILON?formatPrice(top.low):formatPrice(top.low)+"–"+formatPrice(top.high);
   return '<div class="scanZone '+cls+'"><b>'+label+': '+esc(bounds)+' USDT</b><div class="scanMicro">Sichtbare Orders ca. '+nf(top.notional_quote,0)+' USDT · Entfernung '+nf(top.distance_pct,2)+' % · keine garantierte Reaktion</div></div>';
  }).join('');
 }
 function heat(markets){
  const box=document.getElementById("scannerHeat");
  box.innerHTML=markets.filter(m=>Number.isFinite(m.price)&&m.price>0).map(m=>{
   const c=Number(m.change24h),cl=Number.isFinite(c)?c>0?"up":c<0?"down":"flat":"flat";
   const pct=Number.isFinite(c)?(c>=0?"+":"")+nf(c)+" %":"–";
   return '<button class="heatCell '+cl+'" type="button" data-heat-symbol="'+esc(m.symbol)+'"><b>'+esc(m.symbol.split("-")[0])+'</b><span>'+esc(pct)+'</span></button>';
  }).join('')||'<span class="scanMicro">Keine verifizierten Kurse.</span>';
 }
 function render(markets,macro,events,live){
  const time=new Date(markets.generated_at),validMacro=!!macro&&macro.status==="ok"&&isFresh(macro.generated_at,8*3600000);
  const validEvents=!!events&&events.status==="ok"&&isFresh(events.generated_at,3*3600000)&&events.weekly_status!=="unavailable"&&!events.error;
  const upcoming=(validEvents&&Array.isArray(events.upcoming)?events.upcoming:validEvents&&Array.isArray(events.events)?events.events:[]).filter(e=>e.currency==="USD"&&e.impact==="High"&&Date.parse(e.date)>Date.now()).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
  const near=upcoming.some(e=>Date.parse(e.date)-Date.now()<75*60000);
  const matched=watch.map(symbol=>markets.markets.find(m=>m.symbol===symbol)).filter(m=>m&&Number.isFinite(m.price)&&m.price>0);
  const macroContext=shortMacroContext(macro,validMacro);
  const ranked=matched.map(m=>({...m,...assess(m,validEvents,near)})).sort((a,b)=>a.tier-b.tier||b.points-a.points||a.symbol.localeCompare(b.symbol));
  previousMarkets=ranked;
  document.getElementById("scanStatus").textContent=(live?"✓ Live bei BingX geprüft: ":"BingX-Daten: ")+when(time)+" Uhr · "+ranked.length+" Futures-Märkte · "+(validMacro?"FRED/Fed geprüft":"Makrodaten eingeschränkt")+' · '+(validEvents?"US-Termine geprüft":"Termine unvollständig");
  renderMacro(macro,events,upcoming,validMacro,validEvents);
  heat(ranked);
  document.getElementById("scanGrid").innerHTML=ranked.map((m,i)=>{
   const pct=Number.isFinite(m.change24h)?(m.change24h>=0?"+":"")+nf(m.change24h)+" %":"–";
   const rvol=m.h4?.rvol;
   const dir=m.bias==="long"?"long":m.bias==="short"?"short":"none";
   const volText=Number.isFinite(rvol)&&rvol>0?'H4-RVOL '+nf(rvol,2)+'×':'H4-RVOL nicht verfügbar';
   const funding=Number.isFinite(m.funding_rate)?'Funding '+nf(m.funding_rate*100,4)+' %':'Funding –';
   const strength=m.tier===0?'Trend konsistent':m.tier===2?'Vorsicht':'Beobachten';
   return '<article class="scanCard" data-symbol="'+esc(m.symbol)+'"><div class="scanHeader"><div><h3>'+esc(names[m.symbol]||m.symbol)+'</h3><span class="scanMicro">'+esc(m.symbol)+' · Rang '+(i+1)+'</span></div><span class="scanBias '+dir+'">'+esc(strength)+'</span></div>'+
    '<div class="scanPrice">'+formatPrice(m.price)+' USDT</div><div class="scanMicro">'+esc(pct)+' (24 h) · '+esc(volText)+' · '+esc(funding)+'</div>'+
    '<p class="scanReason">'+esc(m.reason)+'</p><p class="scanMicro">'+esc(macroContext)+'</p>'+zones(m)+
    '<div class="scanScore">Prüfpriorität '+m.points+' Punkte · '+esc(m.label)+'</div>'+
    '<div class="scanActions"><a class="btn" target="_blank" rel="noopener noreferrer" href="https://bingx.com/en/perpetual/'+encodeURIComponent(m.symbol)+'">BingX-Chart</a></div></article>';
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
   if(prepared?.status==="ok"&&prepared.analysis_mode==="closed_candles_only"&&isFresh(prepared.generated_at,35*60000)&&Array.isArray(prepared.markets)){
    render(prepared,macro,events,false);cached=true;
   }
   const liveResult=await livePending;
   if(liveResult.error)throw liveResult.error;
   const snap=liveResult.data;
   if(snap.status!=="ok"||snap.analysis_mode!=="closed_candles_only"||snap.fetch_mode!=="live_request"||!isFresh(snap.generated_at,5*60000))
    throw Error("Keine aktuelle, vollständig validierte Live-Antwort");
   render(snap,macro,events,true);
  }catch(e){
   status.textContent="⚠ Live-Prüfung nicht bestätigt: "+String(e.message||"Netzwerkfehler")+(cached?". Die angezeigte Momentaufnahme ist nicht live.":". Keine alten Ergebnisse als live ausgegeben.");
   if(!cached){
    document.getElementById("scanGrid").innerHTML='<div class="scanCard">Aktuell keine verifizierte Marktanalyse. Später erneut prüfen.</div>';
    document.getElementById("scannerHeat").innerHTML='<span class="scanMicro">Live-Kurse nicht bestätigt.</span>';
   }
  }finally{refreshing=false;button.disabled=false;button.textContent="↻ Live prüfen";}
 }
 document.getElementById("scanRefresh").addEventListener("click",refresh);
 document.getElementById("scannerHeat").addEventListener("click",event=>{
  const sym=event.target.closest("[data-heat-symbol]")?.dataset.heatSymbol;
  if(!sym)return;
  const card=[...document.querySelectorAll("#scanGrid .scanCard")].find(el=>el.dataset.symbol===sym);
  card?.scrollIntoView({behavior:"smooth",block:"center"});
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
 if(!rows.length){clearEstimate();out.textContent="Für "+year+" sind keine Futures-Kontobuchungen importiert. Bitte Transaction History importieren. Spot-Krypto wird nicht automatisch erfasst.";return;}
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

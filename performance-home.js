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
/* Read-only market research. No invented signals, orders or private keys. */
(()=>{
"use strict";
const endpoint="https://frankspindler1985-droid.github.io/trading-research-lab-web/";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nf=(n,d=2)=>Number(n).toLocaleString("de-DE",{minimumFractionDigits:d,maximumFractionDigits:d});
const marketNames={"BTC-USDT":"Bitcoin (BTC)","SOL-USDT":"Solana (SOL)","ETH-USDT":"Ethereum (ETH)","HYPE-USDT":"Hyperliquid (HYPE)","XRP-USDT":"XRP","ADA-USDT":"Cardano (ADA)","ZEC-USDT":"Zcash (ZEC)","MSFT":"Microsoft (MSFT)","ES/MES":"S&P 500 Futures"};
function evaluate(m,blocked){
 const h=m.h4,one=m.h1;
 const now=Date.now();
 for(const [key,hours] of [["closed_h1_at",1],["closed_h4_at",4]]){
  const age=now-Date.parse(m[key]);
  if(!Number.isFinite(age)||age<0||age>(hours*60+45)*60000)
   return {kind:"none",label:"Keine Empfehlung",reason:"Kerzenschluss fehlt oder ist veraltet."};
 }
 if(!h||!one||![h.ema20,h.ema50,h.rsi14,one.ema20,one.ema50,one.rsi14,m.price].every(Number.isFinite))
  return {kind:"none",label:"Keine Empfehlung",reason:"Kurs-/Indikatordaten unvollständig."};
 if(blocked)return {kind:"none",label:"Keine Empfehlung",reason:"Hochrelevante US-Daten innerhalb der nächsten Stunde. Erst Marktreaktion abwarten."};
 const bull=h.ema20>h.ema50&&m.price>h.ema20&&h.rsi14>=52&&h.rsi14<=70&&one.ema20>=one.ema50&&one.rsi14>=50;
 const bear=h.ema20<h.ema50&&m.price<h.ema20&&h.rsi14<=48&&h.rsi14>=30&&one.ema20<=one.ema50&&one.rsi14<=50;
 if(bull)return {kind:"long",label:"Long prüfen",reason:"EMA 20 über EMA 50 auf H4 und H1, RSI bestätigt den bullischen Bias."};
 if(bear)return {kind:"short",label:"Short prüfen",reason:"EMA 20 unter EMA 50 auf H4 und H1, RSI bestätigt den bärischen Bias."};
 return {kind:"none",label:"Keine Empfehlung",reason:"Zeitrahmen oder Momentum bestätigen keine klare Richtung."};
}
function ready(){
 const host=document.getElementById("labView-setups");
 if(!host||document.getElementById("marketScanner"))return;
 const section=document.createElement("section");section.id="marketScanner";
 const head=document.createElement("div");head.className="scanHeader";
 head.innerHTML='<div><div class="eyebrow">MARKT-RESEARCH · DATENBASIERT</div><h2 style="margin:3px 0">BingX-Markt-Scanner</h2><p class="scanMeta">Kurse, Kursveränderung, H1/H4-Indikatoren und mögliche Beobachtungsrichtungen. Kein automatischer Trade.</p></div><button id="scanRefresh" class="btn" type="button">↻ Live bei BingX prüfen</button>';
 const state=document.createElement("p");state.id="scanStatus";state.className="scanMeta";state.textContent="Daten werden geprüft …";
 const grid=document.createElement("div");grid.className="scanGrid";grid.id="scanGrid";
 const note=document.createElement("p");note.className="scanMeta";
 note.innerHTML="Quellen: BingX öffentliche Kursdaten; Wirtschaftsdaten: öffentlicher Forex-Factory-Wochenfeed. Keine Orderbuch-/Orderblock-/AMT-Value-Profile-Auswertung, keine verifizierten Unternehmens-Quartalszahlen. „Long/Short prüfen“ heißt <strong>nicht</strong> „jetzt einsteigen“. Nicht unterstützte Kontrakte werden nicht durch fremde Märkte ersetzt.";
 section.append(head,state,grid,note);
 host.insertBefore(section,host.querySelector(".marketZoneDetails")||host.firstChild.nextSibling);
 let refreshing=false;
 async function refresh(mode="snapshot"){
  if(refreshing)return;refreshing=true;
  const live=mode==="live",button=document.getElementById("scanRefresh");
  if(button){button.disabled=true;button.textContent=live?"⏳ BingX wird live abgefragt …":"⏳ Daten werden geprüft …";}
  try{
  state.textContent=live?"Live-Abfrage bei BingX läuft: Ticker und abgeschlossene H1/H4-Kerzen …":"BingX-Momentaufnahme und US-Termine werden geladen …";
  let snapshot,events;
  try{
   const url=(live?"https://pgtolcxkbzbbhvhfzehb.supabase.co/functions/v1/live-market":endpoint+"market_snapshot.json")+"?ts="+Date.now();
   const res=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(live?35000:12000)});
   if(!res.ok)throw Error("HTTP "+res.status);
   snapshot=await res.json();
   if(live&&snapshot.fetch_mode!=="live_request")throw Error("BingX-Liveantwort nicht verifiziert");
  }catch(e){
   const reason=e?.name==="TimeoutError"?"Zeitüberschreitung":String(e?.message||"Verbindung nicht verfügbar");
   state.textContent=live?"⚠ Live-Abfrage fehlgeschlagen ("+reason+"). Es wurden keine neuen Kurse bestätigt.":"⚠ Markt-Momentaufnahme nicht erreichbar.";
   grid.innerHTML='<div class="scanCard"><strong>Keine neuen Handelssignale</strong><p class="scanMeta">'+(live?"BingX konnte nicht erneut live geprüft werden. Der bisherige Datenstand wird nicht als frisch ausgegeben.":"Kursdaten sind nicht verifiziert. Bitte BingX direkt öffnen.")+'</p></div>';
   return;
  }
  try{const res=await fetch(endpoint+"us_events.json?ts="+Date.now(),{cache:"no-store"});if(res.ok)events=await res.json();}catch(e){}
  const timestamp=new Date(snapshot.generated_at);
  const age=Date.now()-timestamp.getTime();
  const valid=Number.isFinite(age)&&age>=-120000&&age<=35*60*1000&&snapshot.status==="ok"&&snapshot.analysis_mode==="closed_candles_only";
  if(!valid){state.textContent="⚠ "+(live?"BingX-Liveantwort":"Momentaufnahme")+" hat keinen aktuellen, überprüfbaren Zeitstempel – keine Empfehlung.";grid.innerHTML='<div class="scanCard">Kein bestätigter aktueller Datenstand. Bitte BingX direkt öffnen.</div>';return;}
  const now=new Date();
  const eventFresh=events&&Date.now()-Date.parse(events.generated_at)>=-120000&&Date.now()-Date.parse(events.generated_at)<3*60*60*1000;
  const upcoming=eventFresh&&Array.isArray(events.events)?events.events.filter(e=>e.currency==="USD"&&e.impact==="High"&&new Date(e.date).getTime()>=now.getTime()&&new Date(e.date).getTime()-now.getTime()<60*60*1000):[];
  // Missing calendar coverage is treated as unknown, not as confirmation of no risk.
  const macroKnown=!!eventFresh&&events.status==="ok"&&events.weekly_status!=="unavailable"&&!events.error&&Array.isArray(events.events);
  const tradables=Array.isArray(snapshot.markets)?snapshot.markets:[];
  const watch=["BTC-USDT","SOL-USDT","HYPE-USDT","ETH-USDT","XRP-USDT","ADA-USDT","ZEC-USDT"];
  const result=watch.map(sym=>{
   const market=tradables.find(x=>x.symbol===sym);
   if(!market)return {symbol:sym,kind:"none",reason:"Keine verifizierten Kursdaten.",price:null};
   const decision=macroKnown?evaluate(market,upcoming.length>0):{kind:"none",label:"Keine Empfehlung",reason:"Wirtschaftskalender nicht verifiziert. Marktrisiko unklar."};
   return {...market,...decision};
  });
  const prio={long:0,short:0,none:1};result.sort((a,b)=>prio[a.kind]-prio[b.kind]||a.symbol.localeCompare(b.symbol));
  const nonCrypto=[{symbol:"MSFT",reason:"BingX-TradFi-Kontrakt: keine geprüfte Kursanbindung."},{symbol:"ES/MES",reason:"Keine börsenlizenzierte ES/MES-Kursversorgung verbunden."}];
  const fullAnalyses=tradables.filter(m=>m.analysis_status==="ok").length;
  state.textContent=(live?"✓ Direkt bei BingX geprüft: ":"BingX-Momentaufnahme: ")+timestamp.toLocaleString("de-DE",{timeZone:"Europe/Berlin",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"})+" Uhr · "+fullAnalyses+"/7 H1/H4-Analysen · "+(macroKnown?"US-Kalender geprüft":"US-Kalender nicht verfügbar");
  grid.innerHTML=[...result,...nonCrypto].map(m=>{
   const label=marketNames[m.symbol]||m.symbol;
   const pct=Number.isFinite(m.change24h)?'<span class="'+(m.change24h>=0?"scanPositive":"scanNegative")+'">'+(m.change24h>=0?"+":"")+nf(m.change24h)+" % (24 h)</span>":"Veränderung unbekannt";
   const price=Number.isFinite(m.price)?nf(m.price,m.price<1?5:2)+" USDT":"Kein geprüfter Live-Kurs";
   const dir=m.label||"Keine Empfehlung";
   const meta=["h1","h4"].map(key=>{
    const bar=m[key],closed=Date.parse(m["closed_"+key+"_at"]);
    if(!bar||![bar.rsi14,bar.ema20,bar.ema50,closed].every(Number.isFinite))return key.toUpperCase()+" nicht verfügbar";
    return key.toUpperCase()+" EMA20/50 "+nf(bar.ema20,m.price<1?5:2)+" / "+nf(bar.ema50,m.price<1?5:2)+" · RSI "+nf(bar.rsi14,1)+" · Schluss "+new Date(closed).toLocaleString("de-DE",{timeZone:"Europe/Berlin"});
   }).join(" · ");
   return '<article class="scanCard"><div class="scanHeader"><div><h3>'+esc(label)+'</h3><span class="scanMeta">'+esc(m.symbol)+'</span></div><span class="scanBias '+esc(m.kind||"none")+'">'+esc(dir)+'</span></div><div class="scanPrice">'+esc(price)+'</div><div class="scanMeta">'+pct+'</div><p class="scanMeta">'+esc(m.reason||"")+'</p><div class="scanMeta">'+esc(meta)+'</div>'+(m.price?'<div class="scanActions"><button type="button" class="btn" data-scan-chart="'+esc(m.symbol)+'">BingX-Chart öffnen</button></div>':'')+'</article>';
  }).join("");
  }finally{
   refreshing=false;
   if(button){button.disabled=false;button.textContent="↻ Live bei BingX prüfen";}
  }
 }
 grid.addEventListener("click",event=>{
 const button=event.target.closest("[data-scan-chart]");
 if(!button)return;
 const picker=document.getElementById("bingxPair"),symbol=button.dataset.scanChart;
 if(picker && [...picker.options].some(o=>o.value===symbol)){
  picker.value=symbol;picker.dispatchEvent(new Event("change",{bubbles:true}));
  document.getElementById("labTab-markets")?.click();
 }
});
document.getElementById("scanRefresh").addEventListener("click",()=>refresh("live"));
 document.getElementById("labTab-setups")?.addEventListener("click",refresh);
 setInterval(()=>{if(!document.hidden&&!host.hidden)refresh()},300000);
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

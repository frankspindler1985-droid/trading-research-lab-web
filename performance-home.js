(()=>{
'use strict';
const $=id=>document.getElementById(id);
const get=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}};
const n=x=>{const v=Number(x);return Number.isFinite(v)?v:0};
const fmt=(x,d=2)=>new Intl.NumberFormat('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}).format(x);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function line(values,unit){
  if(!values.length)return '<p class="muted">Importiere die Transaction History, um die Ergebnis-Kurve zu sehen.</p>';
  const all=[0,...values.map(x=>x.value)],lo=Math.min(...all),hi=Math.max(...all);
  const W=720,H=230,px=32,py=22,span=hi-lo||1;
  const X=i=>px+i*(W-2*px)/Math.max(1,values.length);
  const Y=v=>H-py-(v-lo)/span*(H-2*py);
  const path=all.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' ');
  return '<svg viewBox="0 0 720 230" role="img" aria-label="Kumuliertes Ergebnis"><line x1="32" x2="688" y1="'+Y(0)+'" y2="'+Y(0)+'" stroke="#64748b" stroke-dasharray="5 5"/><path d="'+path+'" stroke="#70a5ff" fill="none" stroke-width="3"/><text x="12" y="16" fill="#cbd5e1" font-size="12">'+esc(fmt(hi)+' '+unit)+'</text><text x="12" y="222" fill="#cbd5e1" font-size="12">'+esc(fmt(lo)+' '+unit)+'</text></svg>';
}
function marketLabel(raw){
 const s=String(raw||"").toUpperCase();
 if(s.includes("MSFT"))return "Microsoft (MSFT)";
 if(s.includes("NVDA"))return "Nvidia (NVDA)";
 if(s.includes("NASDAQ100"))return "Nasdaq 100";
 if(s.includes("SP500"))return "S&P 500";
 if(s.includes("OILBRENT"))return "Brent-Öl";
 if(s==="BTC-USDT"||s==="BTC-USDC")return "Bitcoin ("+s.slice(-4)+")";
 if(s==="HYPE-USDT")return "Hyperliquid (HYPE)";
 if(s==="SOL-USDT")return "Solana (SOL)";
 if(s==="XAUT-USDT")return "Gold (XAUT)";
 return s.replace("-USDT","").replace("-USDC","")+" ("+(s.endsWith("-USDC")?"USDC":"USDT")+")";
}
function bars(values){
 if(!values.length)return '<p class="muted">Noch keine Orderdaten.</p>';
 const max=Math.max(0.01,...values.map(x=>Math.abs(x.value)));
 return values.map(x=>'<div class="pBarRow"><span title="'+esc(x.label)+'">'+esc(marketLabel(x.label))+'</span><div class="pBarTrack"><div style="width:'+Math.max(1,100*Math.abs(x.value)/max)+'%;background:'+(x.value>=0?'#51d5a5':'#f07883')+'"></div></div><b style="color:'+(x.value>=0?'#51d5a5':'#f07883')+'">'+esc(fmt(x.value))+'</b></div>').join('');
}
function metric(id,s){$(id).textContent=s;}
function sum(a,fn){return a.reduce((v,x)=>v+fn(x),0)}
function render(){
 const orders=get('trading-lab-exchange-orders-v1');
 const ledger=get('trading-lab-futures-ledger-v1');
 const base=get('trading-research-lab-v1'); const journal=Array.isArray(base?.trades)?base.trades:[];
 const closes=orders.filter(o=>String(o.type).startsWith('Close'));
 const wins=closes.filter(o=>n(o.pnl)+n(o.fee)>0),losses=closes.filter(o=>n(o.pnl)+n(o.fee)<0);
 const profit=sum(wins,o=>n(o.pnl)+n(o.fee)), loss=-sum(losses,o=>n(o.pnl)+n(o.fee));
 metric('pCloseCount',String(closes.length));
 metric('pWinrate',closes.length?fmt(wins.length/closes.length*100,1)+' %':'–');
 metric('pPF',loss>0?fmt(profit/loss):'–');
 metric('pAvgWin',wins.length?fmt(profit/wins.length):'–');
 metric('pAvgLoss',losses.length?fmt(-loss/losses.length):'–');
 const jw=journal.filter(t=>n(t.r)>0),jl=journal.filter(t=>n(t.r)<0);
 metric('pCRV',jw.length&&jl.length?fmt((sum(jw,t=>n(t.r))/jw.length)/(-sum(jl,t=>n(t.r))/jl.length)):'Nicht verfügbar');
 const byCurrency={};for(const e of ledger){if(e.type==='Transfer')continue;const c=e.asset;if(c!=='USDT'&&c!=='USDC')continue;(byCurrency[c]??=[]).push(e)}
 let net=[],monthly=[];
 for(const [currency,entries] of Object.entries(byCurrency)){
   const total=sum(entries,e=>n(e.amount));net.push(currency+': '+fmt(total));
   const days={};for(const e of entries){const d=String(e.time).slice(0,10);days[d]=(days[d]||0)+n(e.amount)}
   let running=0;let points=Object.entries(days).sort((a,b)=>a[0].localeCompare(b[0])).map(([date,val])=>({date,value:running+=val}));
   monthly.push({currency,points});
 }
 metric('pNet',net.length?net.join(' · '):'–');
 $('pLines').innerHTML=monthly.map(x=>'<h4>'+esc(x.currency)+'</h4>'+line(x.points,x.currency)).join('')||'<p class="muted">Noch keine Transaction History importiert.</p>';
 const pairs={};for(const o of orders){const k=o.pair+'|'+o.quote; pairs[k]=(pairs[k]||0)+n(o.pnl)+n(o.fee)}
 const top=Object.entries(pairs).map(([k,value])=>({label:k.split('|')[0],currency:k.split('|')[1],value})).sort((a,b)=>b.value-a.value);
 $('pBest').innerHTML=bars(top.slice(0,6));
 $('pWorst').innerHTML=bars(top.slice(-6).reverse());
 const yr=Number($('pTaxYear').value);
 const filtered=ledger.filter(e=>String(e.time).startsWith(String(yr))&&e.type!=='Transfer');
 const taxes={};for(const e of filtered){if(e.asset==='USDT'||e.asset==='USDC')taxes[e.asset]=(taxes[e.asset]||0)+n(e.amount)}
 const label=Object.entries(taxes).map(([k,v])=>k+': '+fmt(v)).join(' · ');
 $('pTaxSource').textContent=label||'Noch keine Buchungen für '+yr;
 const fx=n($('pFx').value);
 const positive=Object.values(taxes).some(x=>x>0);
 if(!Object.keys(taxes).length){metric('pTaxPreview','Nicht berechenbar');}
 else {const gross=Object.values(taxes).reduce((a,b)=>a+b,0);metric('pTaxPreview',gross<0?'0 € Rücklage (Verlust im Export)':'Ca. '+fmt(gross*fx)+' € steuerliche Bemessungsgrundlage (nur Näherung)');}
 $('pTaxApply').disabled=!Object.keys(taxes).length;
 $('pTaxApply').onclick=()=>{
  const gross=Object.values(taxes).reduce((a,b)=>a+b,0);
  const val=Math.max(0,gross*fx).toFixed(2);
  if(!confirm('Nur unverbindliche Schätzung übertragen? Kurs ist manuell und nicht historisch taggenau.'))return;
  const field=$('taxCapital');if(!field)return alert('Steuerformular nicht gefunden');
  field.value=val;field.dispatchEvent(new Event('input',{bubbles:true}));
  document.getElementById('taxModule')?.scrollIntoView({behavior:'smooth'});
 };
 $('pUpdated').textContent='Lokale Daten · '+orders.length+' Orders · '+ledger.length+' Buchungen';
}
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
 if(!h||!one||![h.ema20,h.ema50,h.rsi14,one.ema20,one.ema50,one.rsi14,m.price].every(Number.isFinite))
  return {kind:"none",label:"Keine Empfehlung",reason:"Kurs-/Indikatordaten unvollständig."};
 if(blocked)return {kind:"none",label:"Keine Empfehlung",reason:"Hochrelevante US-Daten innerhalb der nächsten Stunde. Erst Marktreaktion abwarten."};
 const bull=h.ema20>h.ema50&&m.price>h.ema20&&h.rsi14>=52&&h.rsi14<=70&&one.ema20>=one.ema50&&one.rsi14>=50;
 const bear=h.ema20<h.ema50&&m.price<h.ema20&&h.rsi14<=48&&h.rsi14>=30&&one.ema20<=one.ema50&&one.rsi14<=50;
 if(bull)return {kind:"long",label:"Long prüfen",reason:"EMA 20 über EMA 50 auf H4 und H1, RSI bestätigt den bullischen Bias."};
 if(bear)return {kind:"short",label:"Short prüfen",reason:"EMA 20 unter EMA 50 auf H4 und H1, RSI bestätigt den bärischen Bias."};
 return {kind:"none",label:"Keine Empfehlung",reason:"Zeitrahmen oder Momentum bestätigen keine klare Richtung."};
}
const berlinDate=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
function ready(){
 const host=document.getElementById("labView-setups");
 if(!host||document.getElementById("marketScanner"))return;
 const section=document.createElement("section");section.id="marketScanner";
 const head=document.createElement("div");head.className="scanHeader";
 head.innerHTML='<div><div class="eyebrow">MARKT-RESEARCH · DATENBASIERT</div><h2 style="margin:3px 0">BingX-Markt-Scanner</h2><p class="scanMeta">Kurse, Kursveränderung, H1/H4-Indikatoren und mögliche Beobachtungsrichtungen. Kein automatischer Trade.</p></div><button id="scanRefresh" class="btn" type="button">↻ Kurse prüfen</button>';
 const state=document.createElement("p");state.id="scanStatus";state.className="scanMeta";state.textContent="Daten werden geprüft …";
 const grid=document.createElement("div");grid.className="scanGrid";grid.id="scanGrid";
 const note=document.createElement("p");note.className="scanMeta";
 note.innerHTML="Quellen: BingX öffentliche Kursdaten; Wirtschaftsdaten: öffentlicher Forex-Factory-Wochenfeed. Keine Orderbuch-/Orderblock-/AMT-Value-Profile-Auswertung, keine verifizierten Unternehmens-Quartalszahlen. „Long/Short prüfen“ heißt <strong>nicht</strong> „jetzt einsteigen“. Nicht unterstützte Kontrakte werden nicht durch fremde Märkte ersetzt.";
 section.append(head,state,grid,note);
 host.insertBefore(section,host.querySelector(".marketZoneDetails")||host.firstChild.nextSibling);
 let previous=null;
 async function refresh(){
  state.textContent="Kurse und Veröffentlichungstermine werden geladen …";
  let snapshot,events;
  try{
   const url=endpoint+"market_snapshot.json?ts="+Date.now();
   const res=await fetch(url,{cache:"no-store"});
   if(!res.ok)throw Error("HTTP "+res.status);
   snapshot=await res.json();
  }catch(e){state.textContent="Kursfeed nicht erreichbar. Kein Bias ohne aktuelle Daten.";grid.innerHTML='<div class="scanCard"><strong>Keine Empfehlung</strong><p class="scanMeta">Marktdaten sind derzeit nicht verifiziert. Bitte den BingX-Chart direkt öffnen.</p></div>';return;}
  try{const res=await fetch(endpoint+"us_events.json?ts="+Date.now(),{cache:"no-store"});if(res.ok)events=await res.json();}catch(e){}
  const timestamp=new Date(snapshot.generated_at);
  const age=Date.now()-timestamp.getTime();
  const valid=Number.isFinite(age)&&age>=-120000&&age<=90*60*1000;
  if(!valid){state.textContent="Kursdaten veraltet oder ohne gültigen Zeitstempel – keine Empfehlung.";grid.innerHTML='<div class="scanCard">Marktdaten nicht aktuell. Bitte BingX direkt prüfen.</div>';return;}
  const now=new Date(),date=berlinDate(now);
  const eventFresh=events&&Math.abs(Date.now()-new Date(events.generated_at).getTime())<3*60*60*1000;
  const upcoming=eventFresh&&Array.isArray(events.events)?events.events.filter(e=>e.currency==="USD"&&e.impact==="High"&&berlinDate(new Date(e.date))===date&&new Date(e.date).getTime()>=now.getTime()&&new Date(e.date).getTime()-now.getTime()<60*60*1000):[];
  // Missing calendar coverage is treated as unknown, not as confirmation of no risk.
  const macroKnown=!!eventFresh&&events.status==="ok";
  const tradables=Array.isArray(snapshot.markets)?snapshot.markets:[];
  const watch=["BTC-USDT","SOL-USDT","HYPE-USDT","ETH-USDT","XRP-USDT","ADA-USDT","ZEC-USDT"];
  const result=watch.map(sym=>{
   const market=tradables.find(x=>x.symbol===sym);
   if(!market||!Number.isFinite(market.price))return {symbol:sym,kind:"none",reason:"Keine verifizierten Kursdaten.",price:null};
   const decision=macroKnown?evaluate(market,upcoming.length>0):{kind:"none",label:"Keine Empfehlung",reason:"Wirtschaftskalender nicht verifiziert. Marktrisiko unklar."};
   return {...market,...decision};
  });
  const prio={long:0,short:0,none:1};result.sort((a,b)=>prio[a.kind]-prio[b.kind]||a.symbol.localeCompare(b.symbol));
  const nonCrypto=[{symbol:"MSFT",reason:"BingX-TradFi-Kontrakt: keine geprüfte Kursanbindung."},{symbol:"ES/MES",reason:"Keine börsenlizenzierte ES/MES-Kursversorgung verbunden."}];
  state.textContent="BingX-Datenstand: "+timestamp.toLocaleString("de-DE",{timeZone:"Europe/Berlin",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})+" Uhr · "+(macroKnown?"US-Kalender geprüft":"US-Kalender nicht verfügbar");
  grid.innerHTML=[...result,...nonCrypto].map(m=>{
   const label=marketNames[m.symbol]||m.symbol;
   const pct=Number.isFinite(m.change24h)?'<span class="'+(m.change24h>=0?"scanPositive":"scanNegative")+'">'+(m.change24h>=0?"+":"")+nf(m.change24h)+" % (24 h)</span>":"Veränderung unbekannt";
   const price=Number.isFinite(m.price)?nf(m.price,m.price<1?5:2)+" USDT":"Kein geprüfter Live-Kurs";
   const dir=m.label||"Keine Empfehlung";
   const meta=Number.isFinite(m.h4?.rsi14)?"H4 RSI "+nf(m.h4.rsi14,1)+" · H4 EMA20 "+nf(m.h4.ema20):"Kein Indikatorsignal";
   return '<article class="scanCard"><div class="scanHeader"><div><h3>'+esc(label)+'</h3><span class="scanMeta">'+esc(m.symbol)+'</span></div><span class="scanBias '+esc(m.kind||"none")+'">'+esc(dir)+'</span></div><div class="scanPrice">'+esc(price)+'</div><div class="scanMeta">'+pct+'</div><p class="scanMeta">'+esc(m.reason||"")+'</p><div class="scanMeta">'+esc(meta)+'</div>'+(m.price?'<div class="scanActions"><button type="button" class="btn" data-scan-chart="'+esc(m.symbol)+'">BingX-Chart öffnen</button></div>':'')+'</article>';
  }).join("");
  previous=snapshot;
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
document.getElementById("scanRefresh").addEventListener("click",refresh);
 document.getElementById("labTab-setups")?.addEventListener("click",refresh);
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
 box.innerHTML='<strong>Automatische BingX-Jahresauswertung</strong><p id="autoTaxText" class="taxMuted">Importierte Buchungen werden geprüft …</p><p class="taxMuted">Nur eine Steuerschätzung. USDT/USDC sind nicht immer exakt USD wert; Referenzkurse sind keine tatsächlichen Börsenumrechnungskurse. Andere Konten und steuerliche Verluste können fehlen.</p>';
 panel.insertBefore(box,panel.children[1]||null);
 const year=document.getElementById("taxYear");
 year.addEventListener("change",()=>{const p=document.getElementById("pTaxYear");if(p)p.value=year.value;compute();});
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
  if(data.status!=="ok"||!Number.isFinite(stamp.getTime())||Date.now()-stamp.getTime()>7*86400000)throw Error("Referenzkurse nicht aktuell");
  fx=data.rates;compute();
 }catch(e){fx=null;compute();}
}
function compute(){
 const year=document.getElementById("taxYear")?.value;
 const out=document.getElementById("autoTaxText"),field=document.getElementById("taxCapital");
 if(!year||!out||!field)return;
 const rows=getRows().filter(x=>String(x.time||"").startsWith(year)&&x.type!=="Transfer"&&["USDT","USDC"].includes(x.asset));
 if(!rows.length){out.textContent="Für "+year+" sind keine Futures-Kontobuchungen importiert. Bitte Transaction History importieren. Spot-Krypto wird nicht automatisch erfasst.";return;}
 const currencies={};
 for(const x of rows)currencies[x.asset]=(currencies[x.asset]||0)+num(x.amount);
 const source=Object.entries(currencies).map(([k,v])=>fmt(v)+" "+k).join(" · ");
 if(!fx){out.textContent=rows.length+" importierte Buchungen in "+year+": "+source+". Historische USD/EUR-Referenzkurse nicht verfügbar – EUR-Steuerfeld bleibt unverändert.";return;}
 const dayRates=Object.keys(fx).sort();
 let euro=0,unmatched=0;
 for(const x of rows){
  const date=String(x.time).slice(0,10);
  let lo=0,hi=dayRates.length-1,idx=-1;
  while(lo<=hi){const mid=(lo+hi)>>1;if(dayRates[mid]<=date){idx=mid;lo=mid+1}else hi=mid-1}
  if(idx<0||(Date.parse(date)-Date.parse(dayRates[idx]))>5*86400000){unmatched++;continue;}
  euro+=num(x.amount)*num(fx[dayRates[idx]]);
 }
 if(unmatched){out.textContent=source+" · "+unmatched+" Buchungen ohne passenden EUR-Referenzkurs. EUR-Steuerfeld wird aus Sicherheitsgründen nicht automatisch überschrieben.";return;}
 field.value=Math.max(0,euro).toFixed(2);
 field.dispatchEvent(new Event("input",{bubbles:true}));
 const sign=euro<0?"Verlust (keine automatische Erstattung)":"positives vorläufiges Ergebnis";
 const dates=rows.map(x=>String(x.time).slice(0,10)).sort();
 out.innerHTML='<strong>'+fmt(euro)+' €</strong> indikatives Netto-Jahresergebnis ('+sign+').<br>'+source+' · '+rows.length+' Buchungen · Zeitraum '+dates[0]+' bis '+dates[dates.length-1]+'.<br>Taggenahe USD/EUR-Referenzkurse (vorheriger Werktag falls nötig); kein steuerlich geprüftes Ergebnis. Für geschätzte Kapitalertragsteuer wurde nur der positive Betrag übernommen.';
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup);else setup();
})();

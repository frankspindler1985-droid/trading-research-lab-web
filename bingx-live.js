(()=>{
"use strict";
const $=id=>document.getElementById(id);
const quoteMap={
 "BTC-USDT":"BTCUSDT.P","SOL-USDT":"SOLUSDT.P","ETH-USDT":"ETHUSDT.P","XRP-USDT":"XRPUSDT.P","HYPE-USDT":"HYPEUSDT.P","ADA-USDT":"ADAUSDT.P","ZEC-USDT":"ZECUSDT.P" ,"XAUT-USDT":"XAUTUSDT.P"
};
const validIntervals=new Set(["5","15","60","240","D","W"]);
let savedInterval="15";
try{const v=localStorage.getItem("labChartInterval");if(validIntervals.has(v))savedInterval=v;}catch(e){}
const state={pair:"BTC-USDT",interval:savedInterval};
let fullscreen=false;
function safePair(x){return /^[A-Z0-9]+-(USDT|USDC)$/.test(x);}
function chartSymbol(pair){const t=quoteMap[pair];return t?"BINGX:"+t:null;}
function url(pair){return "https://bingx.com/en/perpetual/"+encodeURIComponent(pair);}
function setStatus(msg){$("bingxChartStatus").textContent=msg;}
function render(){
 $("bingxPair").value=state.pair;
 $("bingxTimeframe").value=state.interval;
 const sym=chartSymbol(state.pair);
 $("bingxChartTitle").textContent=state.pair+" · BingX";
 $("bingxOpen").href=url(state.pair);
 $("bingxOpen").style.display=safePair(state.pair)?"inline-flex":"none";
 $("bingxTvOpen").style.display=sym?"inline-flex":"none";
 if(sym)$("bingxTvOpen").href="https://www.tradingview.com/chart/?symbol="+encodeURIComponent(sym);
 const container=$("bingxChart");
 container.innerHTML="";
 if(!sym){
  setStatus("Für diesen Kontrakt ist die TradingView-Symbolzuordnung noch nicht verifiziert. Bitte den Originalchart auf BingX öffnen.");
  container.innerHTML='<div class="chartFallback">Keine sichere BingX-TradingView-Zuordnung für diesen Markt. Wir zeigen hier bewusst keinen fremden Chart.</div>';
  return;
 }
 setStatus("BingX Perpetual · "+sym+" · Internetverbindung erforderlich. Die Daten stammen aus einem eingebetteten TradingView-Widget.");
 const host=document.createElement("div");
 host.className="tradingview-widget-container";
 host.style.cssText="height:100%;width:100%";
 const chart=document.createElement("div");
 chart.className="tradingview-widget-container__widget";
 chart.style.cssText="height:100%;width:100%";
 host.appendChild(chart);
 const script=document.createElement("script");
 script.type="text/javascript";
 script.async=true;
 script.src="https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
 script.textContent=JSON.stringify({
  autosize:true,symbol:sym,interval:state.interval,timezone:"Europe/Berlin",theme:"dark",style:"1",locale:"de",
  backgroundColor:"rgba(11, 16, 32, 1)",gridColor:"rgba(42, 52, 74, 0.3)",allow_symbol_change:false,
  hide_side_toolbar:false,hide_top_toolbar:false,save_image:false,calendar:false,support_host:"https://www.tradingview.com"
 });
 host.appendChild(script);
 container.appendChild(host);
}
const picker=$("bingxPair");
Object.keys(quoteMap).forEach(p=>{const o=document.createElement("option");o.value=p;o.textContent=p;picker.append(o)});
picker.addEventListener("change",()=>{state.pair=picker.value;render()});
$("bingxTimeframe").addEventListener("change",()=>{state.interval=$("bingxTimeframe").value;try{localStorage.setItem("labChartInterval",state.interval)}catch(e){}render()});
const chartPanel=$("bingxChart").closest(".livePanel");
const fullButton=$("bingxFullscreen");
function toggleFullscreen(force){
 fullscreen=(typeof force==="boolean")?force:!fullscreen;
 chartPanel.classList.toggle("bingxFullscreenPanel",fullscreen);
 document.body.classList.toggle("bingxFullscreenMode",fullscreen);
 fullButton.textContent=fullscreen?"✕ Vollbild beenden":"⛶ Vollbild";
 fullButton.setAttribute("aria-pressed",String(fullscreen));
 // Reinitialize TradingView after the container has its new dimensions.
 requestAnimationFrame(()=>requestAnimationFrame(render));
}
fullButton.addEventListener("click",()=>toggleFullscreen());
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&fullscreen)toggleFullscreen(false)});
$("bingxReload").addEventListener("click",render);
// Order History row click: use the actual pair from the row, no proxy symbols.
document.addEventListener("click",e=>{
 const tr=e.target.closest("#exchangePairs tr");
 if(!tr)return;
 const pair=(tr.dataset.pair||tr.querySelector("td")?.textContent||"").trim().toUpperCase();
 if(!safePair(pair)||pair.endsWith("-USDC"))return;
 if(![...picker.options].some(o=>o.value===pair)){const opt=document.createElement("option");opt.value=pair;opt.textContent=pair;picker.appendChild(opt)}
 state.pair=pair;render();
 const marketTab=document.getElementById("labTab-markets");
 if(marketTab)marketTab.click();
 else document.getElementById("bingxChart")?.scrollIntoView({behavior:"smooth",block:"start"});
});
// Watchlist shortcut: clicking a known crypto instrument selects its BingX contract.
document.addEventListener("click",e=>{
 const item=e.target.closest("#assetList button.asset");
 if(!item)return;
 setTimeout(()=>{
  const display=(document.getElementById("activeName")?.textContent||"").toUpperCase();
  const mapped=display.includes("BITCOIN")?"BTC-USDT":display.includes("SOLANA")?"SOL-USDT":null;
  if(mapped){state.pair=mapped;render();}
 },0);
});
function embedCalendar(){
 const host=$("econCalendar");
 if(!host)return;
 const endpoint="https://frankspindler1985-droid.github.io/trading-research-lab-web/us_events.json";
 host.innerHTML='<div class="econErr">Wichtige US-Termine werden geladen …</div>';
 const formatDate=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
 const time=d=>new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",hour:"2-digit",minute:"2-digit",hour12:false}).format(d)+" Uhr";
 const dayLabel=d=>new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"}).format(d);
 const shortDay=d=>new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",weekday:"short",day:"2-digit",month:"2-digit"}).format(d);

 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let expanded=false;
 let lastUpcoming=[];
 function drawUpcoming(){
  const target=document.getElementById("econUpcoming"),toggle=document.getElementById("econShowAll");
  if(!target||!toggle)return;
  toggle.hidden=lastUpcoming.length<=5;
  toggle.textContent=expanded?"Weniger anzeigen":"Alle Termine";
  toggle.setAttribute("aria-expanded",String(expanded));
  if(!lastUpcoming.length){
    target.innerHTML='<p class="scanMeta">Derzeit keine weiteren bestätigten US-Termine im Datenfeed.</p>';
    return;
  }
  let previousDay="";
  target.innerHTML=(expanded?lastUpcoming:lastUpcoming.slice(0,5)).map(e=>{
   const d=new Date(e.date),localDay=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
   const heading=localDay===previousDay?"":'<div class="econUpcomingDay">'+esc(dayLabel(d))+'</div>';
   previousDay=localDay;
   const source=e.source==="U.S. Bureau of Labor Statistics"?" · BLS":"";
   const url=e.source_url&&/^https:\/\/www\.bls\.gov\//.test(e.source_url)?e.source_url:null;
   const title=url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(e.title)+'</a>':esc(e.title);
   return heading+'<div class="econUpcomingRow"><time>'+esc(time(d))+'</time><div><strong>'+title+'</strong><small>🇺🇸 ★★★'+esc(source)+'</small></div></div>';
  }).join("");
 }
 const allBtn=document.getElementById("econShowAll");
 if(allBtn&&!allBtn.dataset.bound){
   allBtn.dataset.bound="1";
   allBtn.addEventListener("click",()=>{expanded=!expanded;drawUpcoming()});
 }

 function headline(msg){
  const summary=document.getElementById("labCalendarSummary");
  if(summary)summary.innerHTML='<strong>Wichtige US-Wirtschaftstermine heute</strong><div class="labSmallDisclaimer">'+esc(msg)+'</div>';
 }
 fetch(endpoint+"?ts="+Date.now(),{cache:"no-store"}).then(async response=>{
  if(!response.ok)throw Error("HTTP "+response.status);
  const data=await response.json();
  if(data.status!=="ok")throw Error("Kalenderdaten nicht verfügbar");
  const stamp=new Date(data.generated_at);
  if(!Number.isFinite(stamp.getTime())||Date.now()-stamp.getTime()>3*60*60*1000||stamp.getTime()-Date.now()>2*60*1000)throw Error("Kalenderdaten sind veraltet");
  const now=new Date(),date=formatDate(now);
  const futureEntries=(Array.isArray(data.upcoming)?data.upcoming:data.events||[])
    .filter(e=>e.currency==="USD"&&e.impact==="High"&&Number.isFinite(new Date(e.date).getTime())&&new Date(e.date).getTime()>now.getTime())
    .sort((a,b)=>new Date(a.date)-new Date(b.date));
  lastUpcoming=futureEntries;
  drawUpcoming();

  const events=(data.events||[]).filter(e=>{
   const d=new Date(e.date);
   return e.currency==="USD"&&e.impact==="High"&&Number.isFinite(d.getTime())&&formatDate(d)===date;
  }).sort((a,b)=>new Date(a.date)-new Date(b.date));
  if(!events.length){
   host.innerHTML='<div class="econEvent"><div><strong>✓</strong></div><div><strong>Heute keine wichtigen US-Wirtschaftsdaten</strong><small>Nur US-Ereignisse mit hoher Marktrelevanz (★★★). Quellenstand: '+esc(time(stamp))+'</small></div></div>';
   headline("Heute keine hochrelevanten US-Termine im geprüften Kalenderfeed.");
   return;
  }
  host.innerHTML=events.map(e=>{
   const d=new Date(e.date),past=d.getTime()<now.getTime();
   const hasActual=e.actual!==null&&e.actual!==undefined&&String(e.actual).trim()!=="";
   const value=(label,n,extra="")=>'<div class="econValue '+extra+'"><span class="econLabel">'+label+'</span><b>'+esc(String(n??"–"))+'</b></div>';
   return '<div class="econEvent"><time>'+esc(time(d))+'</time><div><span class="econDate">'+esc(shortDay(d))+'</span><strong>'+esc(e.title)+'</strong><small>🇺🇸 ★★★'+(!past?' · geplant':hasActual?' · veröffentlicht':' · Ist-Wert fehlt')+'</small>'+
      '<div class="econValues">'+value("Tatsächlich",hasActual?e.actual:"–",hasActual?"actual":"missing")+value("Erwartet",e.forecast)+value("Vorher",e.previous)+'</div></div></div>';
  }).join("");
  const future=events.find(e=>new Date(e.date)>=now);
  headline(future?"Nächster Termin: "+time(new Date(future.date))+" – "+future.title:events.length+" hochrelevante US-Veröffentlichungen heute; alle planmäßigen Uhrzeiten liegen bereits zurück.");
 }).catch(err=>{
  host.innerHTML='<div class="econErr"><strong>US-Kalender aktuell nicht verfügbar.</strong><a href="https://www.forexfactory.com/calendar" target="_blank" rel="noopener noreferrer">Kalenderquelle öffnen ↗</a></div>';
  lastUpcoming=[];drawUpcoming();
  headline("Kalenderdaten nicht erreichbar.");
 });
}

function initFreeMarketScanner(){
 const host=document.getElementById("labView-setups");
 if(!host||document.getElementById("marketScanner"))return;
 const panel=document.createElement("section");
 panel.id="marketScanner";
 panel.innerHTML='<div class="scanHeader"><div><h2 style="margin:0 0 4px">BingX-Marktübersicht</h2></div><button id="scanRefresh" class="btn" type="button">Daten prüfen</button></div><p id="scanFreshness" class="scanMeta" role="status">Marktdaten werden geladen …</p><div id="scanGrid" class="scanGrid"></div>';
 host.prepend(panel);
 const button=panel.querySelector("#scanRefresh"),output=panel.querySelector("#scanGrid"),fresh=panel.querySelector("#scanFreshness");
 const escape=x=>String(x??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const ageFormat=ms=>ms<60000?"unter 1 Minute":ms<3600000?Math.floor(ms/60000)+" Minuten":(ms/3600000).toFixed(1).replace(".",",")+" Stunden";
 const dateFormat=v=>{const d=new Date(v);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}).format(d):"unbekannt"};
 const priceFormat=v=>Number(v).toLocaleString("de-DE",{maximumFractionDigits:Number(v)<1?5:2});
 let busy=false,lastFetch=0;
 async function check(force=false){
  if(busy||!force&&Date.now()-lastFetch<240000)return;
  busy=true;button.disabled=true;fresh.textContent="Aktuellen Datenstand prüfen …";
  try{
   const url="https://frankspindler1985-droid.github.io/trading-research-lab-web/market_snapshot.json?t="+Date.now();
   const res=await fetch(url,{cache:"no-store"});
   if(!res.ok)throw Error("Feed HTTP "+res.status);
   const data=await res.json(),stamp=new Date(data.generated_at),age=Date.now()-stamp.getTime();
   if(!Number.isFinite(age)||age < -120000)throw Error("Ungültiger Zeitstempel im Marktdatenfeed.");
   if(data.status!=="ok"||!Array.isArray(data.markets)||!data.markets.length)throw Error("Der BingX-Feed enthält keine gültigen Marktwerte.");
   if(data.analysis_mode!=="closed_candles_only")throw Error("Der Feed wurde noch nicht auf abgeschlossene Kerzen umgestellt.");
   const stale=age>35*60000;
   fresh.textContent=(stale?"⚠ Veraltete Daten – nicht als aktuelles Marktsignal verwenden. ":"✅ Datenfeed verfügbar. ")+"Erstellt: "+dateFormat(stamp)+" · Datenalter: "+ageFormat(age)+" · Aktualisierung ca. alle 15 Min.";
   output.innerHTML=data.markets.map(m=>{
     const h1=m.h1||{},h4=m.h4||{};
     const valid=[h1.ema20,h1.ema50,h1.rsi14,h4.ema20,h4.ema50,h4.rsi14].every(Number.isFinite);
     const bias=x=>Number(x.ema20)>Number(x.ema50)?"Aufwärts":Number(x.ema20)<Number(x.ema50)?"Abwärts":"Neutral";
     const b1=valid?bias(h1):"Unbekannt",b4=valid?bias(h4):"Unbekannt";
     const aligned=valid&&b1===b4;
     const state=stale?"Daten veraltet":!valid?"Nicht verfügbar":aligned?"H1/H4 gleichgerichtet":"H1/H4 uneinheitlich";
     const tone=stale||!valid?"none":aligned?(b1==="Aufwärts"?"long":b1==="Abwärts"?"short":"none"):"none";
     return '<article class="scanCard"><h3>'+escape(m.symbol)+'</h3><div class="scanPrice">'+(Number.isFinite(Number(m.price))?escape(priceFormat(m.price)):"–")+' <span class="scanMeta">USDT</span></div><span class="scanBias '+tone+'">'+escape(state)+'</span>'+
     '<div class="scanMeta" style="margin-top:12px">H1 EMA20/50: '+(valid?escape(priceFormat(h1.ema20))+' / '+escape(priceFormat(h1.ema50)):"–")+' · RSI '+(valid?escape(h1.rsi14):"–")+
     '<div>H4 EMA20/50: '+(valid?escape(priceFormat(h4.ema20))+' / '+escape(priceFormat(h4.ema50)):"–")+' · RSI '+(valid?escape(h4.rsi14):"–")+'</div>'+
     '<div>H1 geschlossen: '+escape(dateFormat(m.closed_h1_at))+' Uhr · H4: '+escape(dateFormat(m.closed_h4_at))+' Uhr</div></div>'+
     '<div class="scanMeta">Bewertung: '+(valid?"EMA-Lage H1 "+escape(b1)+", H4 "+escape(b4)+".":"Indikatoren unvollständig.")+'</div></article>';
   }).join("");
   if(data.errors?.length)fresh.textContent+=" · "+data.errors.length+" Märkte nicht abrufbar.";
   lastFetch=Date.now();
  }catch(err){
   fresh.textContent="⚠ Marktübersicht nicht aktuell verfügbar: "+err.message+" Keine Daten geschätzt.";
   output.innerHTML="";
  }finally{busy=false;button.disabled=false}
 }
 button.addEventListener("click",()=>check(true));
 document.getElementById("labTab-setups")?.addEventListener("click",()=>check());
 check(true);
 // Refresh only while visible in the foreground. This does not claim background or push alerts.
 setInterval(()=>{if(!document.hidden&&!host.hidden)check(true)},300000);
}
setTimeout(initFreeMarketScanner,0);

function initCryptoTicker(){
 const nav=document.getElementById("labTabNavigation");
 if(!nav||document.getElementById("labCryptoTicker"))return;
 const wrapper=document.createElement("section");wrapper.id="labCryptoTicker";
 wrapper.setAttribute("aria-label","Laufendes Krypto-Kursband");
 wrapper.innerHTML='<div class="tickerMeta"><span>◉ Krypto-Kurse · BingX</span><span id="tickerDataAge">Daten werden geladen …</span></div><div class="tickerWindow"><div id="tickerTrack" class="tickerTrack"><span class="tickerPlaceholder">BTC · ETH · SOL · XRP · ADA · HYPE · ZEC – Marktdaten werden geladen …</span></div></div>';
 nav.insertAdjacentElement("afterend",wrapper);
 const track=wrapper.querySelector("#tickerTrack"),meta=wrapper.querySelector("#tickerDataAge");

 const symbols=["BTC-USDT","SOL-USDT","HYPE-USDT","ETH-USDT","XRP-USDT","ADA-USDT","ZEC-USDT"];
 const placeholder=symbols.map(symbol=>'<span class="tickerCoin" data-symbol="'+symbol+'"><b>'+symbol.split("-")[0]+'</b><strong class="tickerPrice">–</strong><em class="unknown">–</em></span>').join("");
 track.innerHTML='<div class="tickerGroup">'+placeholder+'</div><div class="tickerGroup" aria-hidden="true">'+placeholder+'</div>';

 let busy=false;
 const esc=x=>String(x??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 function formatPrice(n){return Number(n).toLocaleString("de-DE",{minimumFractionDigits:2,maximumFractionDigits:Number(n)<1?5:2})}
 function formatAge(ms){return ms<60000?"unter 1 Min.":Math.floor(ms/60000)+" Min."}
 async function refreshTicker(){
  if(busy)return;busy=true;
  try{
   const url="https://frankspindler1985-droid.github.io/trading-research-lab-web/market_snapshot.json?t="+Date.now();
   const res=await fetch(url,{cache:"no-store"});
   if(!res.ok)throw Error("Feed "+res.status);
   const payload=await res.json(),age=Date.now()-new Date(payload.generated_at).getTime();
   if(payload.status!=="ok"||!Array.isArray(payload.markets)||!Number.isFinite(age)||age < -120000)throw Error("Kursdaten nicht verifiziert");
   const markets=payload.markets.filter(m=>Number.isFinite(Number(m.price))&&Number(m.price)>0);
   if(!markets.length)throw Error("Keine Kurse verfügbar");
   const stale=age>35*60000;
   if(Date.now()-liveReceivedAt>20000)meta.textContent=(stale?"⚠ Veraltet · ":"Momentaufnahme · ")+formatAge(Math.max(0,age))+" alt";
   const parts=markets.map(m=>{
    const change=Number(m.change24h),isChange=Number.isFinite(change);
    return '<span class="tickerCoin" data-symbol="'+esc(m.symbol)+'"><b>'+esc(m.symbol.replace("-USDT",""))+'</b><strong class="tickerPrice">'+esc(formatPrice(m.price))+' USDT</strong><em class="'+(isChange?(change>=0?"up":"down"):"unknown")+'">'+(isChange?(change>=0?"+":"")+change.toLocaleString("de-DE",{maximumFractionDigits:2})+" %":"–")+'</em></span>';
   }).join("");
   track.innerHTML='<div class="tickerGroup">'+parts+'</div><div class="tickerGroup" aria-hidden="true">'+parts+'</div>';
   track.classList.toggle("tickerStale",stale);
  }catch(err){
   if(Date.now()-liveReceivedAt>20000)meta.textContent="⚠ BingX-Kursfeed derzeit nicht verfügbar";
   // Do not wipe verified live quotes or placeholders on snapshot failure.
  }finally{busy=false}
 }


 let socket=null,retry=null,liveReceivedAt=0,retries=0;
 async function decodeFrame(payload){
  if(typeof payload==="string")return payload;
  if(!("DecompressionStream" in window))throw Error("GZIP support unavailable");
  const input=payload instanceof Blob?payload:new Blob([payload]);
  return await new Response(input.stream().pipeThrough(new DecompressionStream("gzip"))).text();
 }
 function displayLive(symbol,quote,percentage){
  if(!symbols.includes(symbol)||!Number.isFinite(quote)||quote<=0)return;
  let updated=0;
  for(const node of track.querySelectorAll(".tickerCoin")){
   if(node.dataset.symbol!==symbol)continue;
   const price=node.querySelector(".tickerPrice");
   if(price){price.textContent=formatPrice(quote)+" USDT";updated++;}
   if(Number.isFinite(percentage)){
    const change=node.querySelector("em");
    if(change){change.className=percentage>=0?"up":"down";change.textContent=(percentage>=0?"+":"")+percentage.toLocaleString("de-DE",{maximumFractionDigits:2})+" %";}
   }
  }
  if(!updated)return;
  liveReceivedAt=Date.now();
  track.classList.remove("tickerStale");
  meta.textContent="● LIVE · BingX Perpetual";
 }
 function stopSocket(){
  clearTimeout(retry);retry=null;
  if(socket){const previous=socket;socket=null;previous.onclose=null;previous.onerror=null;previous.close();}
 }
 function scheduleRetry(){
  if(document.hidden)return;
  clearTimeout(retry);
  retries++;
  retry=setTimeout(connectSocket,Math.min(30000,2000*Math.pow(2,Math.min(retries,4))));
 }
 function connectSocket(){
  if(document.hidden||socket||!window.WebSocket||!("DecompressionStream" in window))return;
  try{
   const ws=new WebSocket("wss://open-api-swap.bingx.com/swap-market");
   socket=ws;ws.binaryType="arraybuffer";
   ws.onopen=()=>{
    retries=0;
    for(const symbol of symbols)ws.send(JSON.stringify({id:"trlt-"+symbol,reqType:"sub",dataType:symbol+"@ticker"}));
   };
   ws.onmessage=async event=>{
    try{
     const message=await decodeFrame(event.data);
     if(message==="Ping"||message.toLowerCase()==="ping"){if(ws.readyState===1)ws.send("Pong");return;}
     const data=JSON.parse(message),type=String(data.dataType||"");
     if(!type.endsWith("@ticker"))return;
     const item=Array.isArray(data.data)?data.data[0]:data.data;
     if(!item||typeof item!=="object")return;
     const symbol=type.slice(0,-7),price=Number(item.c);
     const percent=Number.parseFloat(String(item.P??""));
     displayLive(symbol,price,percent);
    }catch{ /* Snapshot feed remains the fallback. */ }
   };
   ws.onerror=()=>{if(ws.readyState<2)ws.close()};
   ws.onclose=()=>{
    if(socket!==ws)return;
    socket=null;
    if(Date.now()-liveReceivedAt>20000)meta.textContent="Live-Verbindung unterbrochen · Snapshot-Ersatz";
    scheduleRetry();
   };
  }catch{socket=null;scheduleRetry()}
 }
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden)stopSocket();
  else{refreshTicker();connectSocket();}
 });
 setInterval(()=>{
  if(!document.hidden&&liveReceivedAt&&Date.now()-liveReceivedAt>30000&&socket?.readyState===1){
   meta.textContent="⚠ Keine aktuellen Live-Kursmeldungen · Verbindung wird neu aufgebaut";
   stopSocket();scheduleRetry();
  }
 },10000);
 connectSocket();

 wrapper.addEventListener("click",()=>document.getElementById("labTab-markets")?.click());
 wrapper.title="BingX-Märkte öffnen. Kurse sind 15-Minuten-Momentaufnahmen, keine Realtime-Ticks.";
 refreshTicker();
 setInterval(()=>{if(!document.hidden)refreshTicker()},300000);

}
setTimeout(initCryptoTicker,0);


window.TradingLabLive={refreshChart:render,refreshCalendar:embedCalendar};
render();embedCalendar();
})();
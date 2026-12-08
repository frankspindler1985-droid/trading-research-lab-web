(()=>{
"use strict";
const $=id=>document.getElementById(id);
const quoteMap={
 "BTC-USDT":"BTCUSDT.P","SOL-USDT":"SOLUSDT.P","ETH-USDT":"ETHUSDT.P","XRP-USDT":"XRPUSDT.P","HYPE-USDT":"HYPEUSDT.P","ADA-USDT":"ADAUSDT.P","ZEC-USDT":"ZECUSDT.P","BNB-USDT":"BNBUSDT.P" ,"XAUT-USDT":"XAUTUSDT.P"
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
 const frame=document.createElement("iframe");
 frame.title="BingX-Chart "+state.pair;
 frame.style.cssText="height:100%;width:100%;border:0";
 frame.referrerPolicy="no-referrer";
 frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-popups");
 const options={
  autosize:true,symbol:sym,interval:state.interval,timezone:"Europe/Berlin",theme:"dark",style:"1",locale:"de",
  backgroundColor:"rgba(11, 16, 32, 1)",gridColor:"rgba(42, 52, 74, 0.3)",allow_symbol_change:false,
  hide_side_toolbar:false,hide_top_toolbar:false,save_image:false,calendar:false,support_host:"https://www.tradingview.com"
 };
 frame.src="https://www.tradingview-widget.com/embed-widget/advanced-chart/?locale=de#"+encodeURIComponent(JSON.stringify(options));
 container.replaceChildren(frame);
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
 const scannerTab=document.getElementById("labTab-setups");
 scannerTab?.click();
 window.open(url(pair),"_blank","noopener,noreferrer");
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
let calendarRequest=0,expanded=false,lastVerifiedCalendar=null;
const CALENDAR_FRESH_MS=3*60*60*1000;
const CALENDAR_FALLBACK_MS=24*60*60*1000;
function embedCalendar(){
 const request=++calendarRequest;
 const host=$("econCalendar");
 if(!host)return;
 const endpoint="https://frankspindler1985-droid.github.io/trading-research-lab-web/us_events.json";
 host.innerHTML='<div class="econErr">Wichtige US-Termine werden geladen …</div>';
 const formatDate=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
 const time=d=>new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",hour:"2-digit",minute:"2-digit",hour12:false}).format(d)+" Uhr";
 const dayLabel=d=>new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"}).format(d);
 const shortDay=d=>new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",weekday:"short",day:"2-digit",month:"2-digit"}).format(d);

 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

 let lastUpcoming=[],upcomingUnavailable=false;
 function drawUpcoming(){
  const target=document.getElementById("econUpcoming"),toggle=document.getElementById("econShowAll");
  if(!target||!toggle)return;
  toggle.hidden=lastUpcoming.length<=5;
  toggle.textContent=expanded?"Weniger anzeigen":"Alle Termine";
  toggle.setAttribute("aria-expanded",String(expanded));
  if(!lastUpcoming.length){
    target.innerHTML='<p class="scanMeta">'+(upcomingUnavailable?"Ob weitere US-Termine anstehen, ist derzeit nicht verlässlich prüfbar.":"Derzeit keine weiteren bestätigten US-Termine im Datenfeed.")+'</p>';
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
 if(allBtn)allBtn.onclick=()=>{expanded=!expanded;drawUpcoming()};

 function headline(msg){
  const summary=document.getElementById("labCalendarSummary");
  if(summary)summary.innerHTML='<strong>Wichtige US-Wirtschaftstermine heute</strong><div class="labSmallDisclaimer">'+esc(msg)+'</div>';
 }
 function usable(data){
  if(data?.status!=="ok"||!Array.isArray(data.events)||!Number.isFinite(Date.parse(data.generated_at)))return false;
  const age=Date.now()-Date.parse(data.generated_at);
  return age>=-120000&&age<=CALENDAR_FALLBACK_MS;
 }
 function draw(data,fromBackup=false){
  const stamp=new Date(data.generated_at);
  const stale=fromBackup||Date.now()-stamp.getTime()>CALENDAR_FRESH_MS;
  const partial=data.weekly_status==="unavailable"||Boolean(data.error);
  upcomingUnavailable=stale||partial;
  const now=new Date(),date=formatDate(now);
  const futureEntries=(Array.isArray(data.upcoming)?data.upcoming:data.events||[])
    .filter(e=>e?.currency==="USD"&&e.impact==="High"&&Number.isFinite(new Date(e.date).getTime())&&new Date(e.date).getTime()>now.getTime())
    .sort((a,b)=>new Date(a.date)-new Date(b.date));
  lastUpcoming=futureEntries;
  drawUpcoming();
  if(stale){
   const msg="US-Kalender nicht aktuell. Geplante Termine aus dem letzten verfügbaren Stand: "+dayLabel(stamp)+", "+time(stamp)+".";
   host.innerHTML='<div class="econErr"><strong>'+esc(msg)+'</strong> <a href="https://www.forexfactory.com/calendar" target="_blank" rel="noopener noreferrer">Kalenderquelle öffnen ↗</a></div>';
   headline(msg);
   return;
  }

  const events=(data.events||[]).filter(e=>{
   const d=new Date(e.date);
   return e?.currency==="USD"&&e.impact==="High"&&Number.isFinite(d.getTime())&&formatDate(d)===date;
  }).sort((a,b)=>new Date(a.date)-new Date(b.date));
  if(!events.length && partial){
   host.textContent="Heutige US-Termine sind nur teilweise geprüft.";
   headline(host.textContent);return;
  }
  if(!events.length){
   host.innerHTML='<div class="econEvent"><div><strong>✓</strong></div><div><strong>Heute keine wichtigen US-Wirtschaftsdaten</strong><small>Nur US-Ereignisse mit hoher Marktrelevanz (★★★). Quellenstand: '+esc(time(stamp))+'</small></div></div>';
   headline("Heute keine hochrelevanten US-Termine im geprüften Kalenderfeed.");
   return;
  }
  host.innerHTML=events.map(e=>{
   const d=new Date(e.date),past=d.getTime()<now.getTime();
   const hasActual=past&&e.actual!==null&&e.actual!==undefined&&String(e.actual).trim()!=="";
   const value=(label,n,extra="")=>'<div class="econValue '+extra+'"><span class="econLabel">'+label+'</span><b>'+esc(String(n??"–"))+'</b></div>';
   return '<div class="econEvent"><time>'+esc(time(d))+'</time><div><span class="econDate">'+esc(shortDay(d))+'</span><strong>'+esc(e.title)+'</strong><small>🇺🇸 ★★★'+(!past?' · geplant':hasActual?' · veröffentlicht':' · Ist-Wert fehlt')+'</small>'+
      '<div class="econValues">'+value("Tatsächlich",hasActual?e.actual:"–",hasActual?"actual":"missing")+value("Erwartet",e.forecast)+value("Vorher",e.previous)+'</div></div></div>';
  }).join("");
  const future=events.find(e=>new Date(e.date)>=now);
  headline(future?"Nächster Termin: "+time(new Date(future.date))+" – "+future.title:events.length+" hochrelevante US-Veröffentlichungen heute; alle planmäßigen Uhrzeiten liegen bereits zurück.");
 }
 fetch(endpoint+"?ts="+Date.now(),{cache:"no-store"}).then(async response=>{
  if(!response.ok)throw Error("HTTP "+response.status);
  const data=await response.json();
  if(request!==calendarRequest)return;
  if(!usable(data))throw Error("Kalenderdaten nicht nutzbar");
  if(!lastVerifiedCalendar||Date.parse(data.generated_at)>=Date.parse(lastVerifiedCalendar.generated_at)){
   lastVerifiedCalendar=data;
   draw(data);
  }else{
   if(!usable(lastVerifiedCalendar))throw Error("Kalenderdaten nicht nutzbar");
   draw(lastVerifiedCalendar,true);
  }
 }).catch(()=>{
  if(request!==calendarRequest)return;
  if(usable(lastVerifiedCalendar)){draw(lastVerifiedCalendar,true);return;}
  host.innerHTML='<div class="econErr"><strong>US-Kalender aktuell nicht verfügbar.</strong> <a href="https://www.forexfactory.com/calendar" target="_blank" rel="noopener noreferrer">Kalenderquelle öffnen ↗</a></div>';
  lastUpcoming=[];upcomingUnavailable=true;drawUpcoming();
  headline("Kalenderdaten nicht erreichbar.");
 });
}

setInterval(()=>{if(!document.hidden)embedCalendar()},300000);

// Self-contained images; provenance in THIRD_PARTY_NOTICES.md.
 const coinLogos={
  "BNB":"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",
  "BTC": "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",
  "SOL": "iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAAAXNSR0IArs4c6QAABUBJREFUaIHNmltsFFUYx//fmcu2FQQUpLWtVGMEoybgg8FLJEhiIRpsE+RBENrSQtVEEykEHoj4pFFKjCFKCqWlWBJ4EBRvfVAukQR9qEq8RIzBQisFKuUm3c7Mzt+HUtja7e6Z7Wzb39vOfN+e37c7s/Ods0cQAmVsyLI8Y474fJzgNCHyIVIAIL8vgu0gOijoEEgblRx1zdjhRimPDndsSTexnDsKzV7jeQGLKXhSIFlB8glGQTksYIuKyN6tsrwjHY/ABazk7slwnQ2kVAtgpzNoAnoIvO/ZsdoGqTgfJFG7gJe5d5zrXFsjkNcBjEtLMwUErwhks2d7tTtkxRWdHK0CKqK7ppsS2w/IjGFbasFffVs9u12WnUwVmbKAVW7jPPryMYBbQ/PTgeiKGSypt8qOJgtTyU6udHau8n1pGXF5ABBMVr58U+U0vZgsbMgCqpymahBbBTAyIqiBALaQTVVOU3WSmMFUubseEz92CBAro4ba0I0pzE10OQ0qoJIfFUiv1yoiU0bMTwOS5xkxH94uS9vjjw+4hCpYP14c78BYkwcAEZminNinZWwY8MAcUIDpmKsFMnPE7fSZZTtqXfyBG5dQJXdPVY7zOyATRkVNE4IXxc4pqpPFlwDA7D8hrrs+iHw2LDxh3Iesm28RGsf9drTxn4TnBDKRTs96AOvQ/w1UcvdUcZy/dBuyLFhYbRXjLrktXHMA1+DgHfdLnOGlZGE9ju3f0yjlnQoAxPVKg8jXjK48AGRbrlGCGzexzxKdAXJgo8YqRuHoyvdx3VkqWD/ecMyuVK1xDmyssebjTpkYjnEcgeUBEHDEjo4zDUc9o9PXz1B5uIpenODZ4foOwAexx/s+kDz62wzPnmcKlFaL3Oq3odVvS9czI9BXsxWAotEWGQZFJoki0ZjWPKQK8LTxQOgGUbrYF2vF37wYOJdEkSmCXJ3gP/yzeM6YGf4vkAD3qjsC38QAIIJcBVCrgChcbHJbcJoX0lUdkhzYWGstQF7gLoa5SWdk/2csFqEA6QySEIWLWrcFpzJUxBprPnK1i5BOk0SnCKYHGagHLja7LXjKuB8q/bWxIcmC3kSQRKcpgkDfQD89cPF57Hg6qaEhgk7FNAsYC1DQaYL+MUC9FjQ5Xyah1JiFSAbm/V95P+MXaiyV0j9mXrOtL3KcmBNknTNPJqDGKkZOaEujNznNC/iT51LGEXAs+5bPVLMsvQzioO4AeTIBa60FGZPf5LYgCjd1MHHwA1l8te85oGS/zgAFMmlsyOOmc9+MzJJPCDBZfL5MxOoMXTaneAG1AeQJkJa5D/GrEit7d24E8MZQSXfLZDyo8sMxjsMH8XXsN/1Pvo836yLLNyJ+VeJf29ic0+tVi8jURBkn2YWTsa4QlIcJcc6LeLX9L2/0Qs2y9LJAvT1qYtrIW/F/fgxo5k5ECreAODIqXjoQ356IFG6JPzSggEMy13MjsUUgTo24XCrI04hYpYdkrhd/eFA73SAV52MKJQAD3VUZpoeKC+vkhUE3YcL5QL29/AeKenVE1DQgWLbNLv8x0bkhJzTb7GVbIagm4GTULgkEHF9YuS1StneoGI0/+XY+Sh8HANweumEyiDNQUlpnL/suWZjWbGQFm6cZjrcPwKzQBJPzk2P78xulPGWrrzUnrpclbd129myQNQC6Q1FMTDeItd129iM68khnq8FLbJ7kue4GUF4Jd6sB3zNt690PZUmgD2hYmz2sXrWIkGII56Sz2UOII4S0GBHsGbHNHolIvN0G+YAUXA/pANmeie02/wEMdxd0XIRrMAAAAABJRU5ErkJggg==",
  "HYPE": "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",
  "ETH": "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",
  "XRP": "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",
  "ADA": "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",
  "ZEC": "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"
};
function coinLogoSrc(symbol){
 if(typeof symbol!=="string"||!/^([A-Z]+)-USDT$/.test(symbol))return null;
 const coin=symbol.split("-")[0];
 return Object.hasOwn(coinLogos,coin)?"data:image/png;base64,"+coinLogos[coin]:null;
}

function initCryptoTicker(){
 const nav=document.getElementById("labTabNavigation");
 if(!nav||document.getElementById("labCryptoTicker"))return;
 const wrapper=document.createElement("section");wrapper.id="labCryptoTicker";
 wrapper.setAttribute("aria-label","Laufendes Krypto-Kursband");
 wrapper.innerHTML='<div class="tickerMeta"><span>◉ Krypto-Kurse · BingX</span><span id="tickerDataAge">Daten werden geladen …</span></div><div class="tickerWindow"><div id="tickerTrack" class="tickerTrack"><span class="tickerPlaceholder">BTC · ETH · SOL · XRP · ADA · HYPE · ZEC · BNB – Marktdaten werden geladen …</span></div></div>';
 nav.insertAdjacentElement("afterend",wrapper);
 const track=wrapper.querySelector("#tickerTrack"),meta=wrapper.querySelector("#tickerDataAge");

 const symbols=["BTC-USDT","SOL-USDT","HYPE-USDT","ETH-USDT","XRP-USDT","ADA-USDT","ZEC-USDT","BNB-USDT"];
 const placeholder=symbols.map(symbol=>{
  const coin=symbol.split("-")[0],logo=coinLogoSrc(symbol);
  const icon=logo?'<img class="tickerCoinIcon" alt="" width="18" height="18" src="'+logo+'">':"";
  return '<span class="tickerCoin" data-symbol="'+symbol+'">'+icon+'<b>'+coin+'</b><strong class="tickerPrice">–</strong><em class="unknown">–</em></span>';
 }).join("");
 track.innerHTML='<div class="tickerGroup">'+placeholder+'</div><div class="tickerGroup" aria-hidden="true">'+placeholder+'</div>';

 let busy=false;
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
   const markets=payload.markets.concat(Array.isArray(payload.additional_markets)?payload.additional_markets:[]).filter(m=>Number.isFinite(Number(m.price))&&Number(m.price)>0);
   if(!markets.length)throw Error("Keine Kurse verfügbar");
   const stale=age>35*60000;
   if(Date.now()-liveReceivedAt>20000)meta.textContent=(stale?"⚠ Veraltet · ":"Momentaufnahme · ")+formatAge(Math.max(0,age))+" alt";
   for(const node of track.querySelectorAll(".tickerCoin")){
    const symbol=node.dataset.symbol;
    if(Date.now()-(liveTimes.get(symbol)||0)<30000)continue;
    const m=markets.find(row=>row.symbol===symbol);
    node.querySelector(".tickerPrice").textContent=m?formatPrice(m.price)+" USDT":"–";
    showChange(node,m?.change24h);
    node.title=m?(stale?"Veraltete Momentaufnahme":"Momentaufnahme"):"Kein Preis verfügbar";
   }
   track.classList.toggle("tickerStale",stale && Date.now()-liveReceivedAt>30000);
  }catch(err){
   if(Date.now()-liveReceivedAt>20000)meta.textContent="⚠ BingX-Kursfeed derzeit nicht verfügbar";
   // Do not wipe verified live quotes or placeholders on snapshot failure.
  }finally{busy=false}
 }


 const liveTimes=new Map();
 let socket=null,retry=null,liveReceivedAt=0,connectedAt=0,lastMessageAt=0,retries=0;
 function showChange(node,value){
  const change=node.querySelector("em"),known=Number.isFinite(value);
  change.className=known?(value>=0?"up":"down"):"unknown";
  change.textContent=known?(value>=0?"+":"")+value.toLocaleString("de-DE",{maximumFractionDigits:2})+" %":"–";
 }
 async function decodeFrame(payload){
  if(typeof payload==="string")return payload;
  if(!("DecompressionStream" in window))throw Error("GZIP support unavailable");
  const input=payload instanceof Blob?payload:new Blob([payload]);
  return await new Response(input.stream().pipeThrough(new DecompressionStream("gzip"))).text();
 }
 const exchangeTimes=new Map();
 function displayLive(symbol,quote,percentage,timestamp){
  if(!Number.isFinite(timestamp)||timestamp<Date.now()-30000||timestamp>Date.now()+120000||timestamp<(exchangeTimes.get(symbol)||0))return;
  if(!symbols.includes(symbol)||!Number.isFinite(quote)||quote<=0)return;
  let updated=0;
  for(const node of track.querySelectorAll(".tickerCoin")){
   if(node.dataset.symbol!==symbol)continue;
   const price=node.querySelector(".tickerPrice");
   if(price){price.textContent=formatPrice(quote)+" USDT";updated++;}
   showChange(node,percentage);node.title="Live-Kurs";
  }
  if(!updated)return;
  exchangeTimes.set(symbol,timestamp);liveReceivedAt=Date.now();lastMessageAt=liveReceivedAt;liveTimes.set(symbol,liveReceivedAt);
  track.classList.remove("tickerStale");
  meta.textContent="● Live-Kurse empfangen · BingX Perpetual";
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
    connectedAt=Date.now();lastMessageAt=0;retries=0;
    for(const symbol of symbols)ws.send(JSON.stringify({id:"trlt-"+symbol,reqType:"sub",dataType:symbol+"@ticker"}));
   };
   ws.onmessage=async event=>{
    try{
     const message=await decodeFrame(event.data);
     if(socket!==ws)return;
     if(message==="Ping"||message.toLowerCase()==="ping"){if(ws.readyState===1)ws.send("Pong");return;}
     const data=JSON.parse(message),type=String(data.dataType||"");
     if(!type.endsWith("@ticker"))return;
     const item=Array.isArray(data.data)?data.data[0]:data.data;
     if(!item||typeof item!=="object")return;
     const symbol=type.slice(0,-7),price=Number(item.c);
     const percent=Number.parseFloat(String(item.P??""));
     displayLive(symbol,price,percent,Number(item.E??item.C));
    }catch{ /* Snapshot feed remains the fallback. */ }
   };
   ws.onerror=()=>{if(ws.readyState<2)ws.close()};
   ws.onclose=()=>{
    if(socket!==ws)return;
    socket=null;
    meta.textContent="Live-Verbindung unterbrochen · letzte Kurse";
    scheduleRetry();
   };
  }catch{socket=null;scheduleRetry()}
 }
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden)stopSocket();
  else{refreshTicker();connectSocket();}
 });
 setInterval(()=>{
  if(!document.hidden&&Date.now()-(lastMessageAt||connectedAt)>30000&&socket?.readyState===1){
   meta.textContent="⚠ Keine aktuellen Live-Kursmeldungen · Verbindung wird neu aufgebaut";
   stopSocket();scheduleRetry();
  }
 },10000);
 connectSocket();

 wrapper.addEventListener("click",()=>document.getElementById("labTab-setups")?.click());
 wrapper.title="BingX-Markt-Scanner öffnen.";
 refreshTicker();
 setInterval(()=>{if(!document.hidden)refreshTicker()},300000);

}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initCryptoTicker);else initCryptoTicker();


window.TradingLabLive={refreshChart:render,refreshCalendar:embedCalendar,coinLogoSrc};
render();embedCalendar();
})();
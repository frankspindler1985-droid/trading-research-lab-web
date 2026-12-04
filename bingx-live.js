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
 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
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
   return '<div class="econEvent"><time>'+esc(time(d))+'</time><div><strong>'+esc(e.title)+'</strong><small>🇺🇸 USA · ★★★'+(past?' · bereits veröffentlicht':' · geplant')+'</small><small>Erwartet: '+esc(e.forecast||"–")+' · Vorher: '+esc(e.previous||"–")+(e.actual?' · Ist: '+esc(e.actual):'')+'</small></div></div>';
  }).join("");
  const future=events.find(e=>new Date(e.date)>=now);
  headline(future?"Nächster Termin: "+time(new Date(future.date))+" – "+future.title:events.length+" hochrelevante US-Veröffentlichungen heute; alle planmäßigen Uhrzeiten liegen bereits zurück.");
 }).catch(err=>{
  host.innerHTML='<div class="econErr"><strong>US-Kalender aktuell nicht verfügbar.</strong><p class="scanMeta">Es werden keine Termine geraten. Prüfe Veröffentlichungen vor dem Handel in einer verlässlichen Quelle.</p><a href="https://www.forexfactory.com/calendar" target="_blank" rel="noopener noreferrer">Kalenderquelle öffnen ↗</a></div>';
  headline("Kalenderdaten nicht erreichbar – vor dem Trading direkt prüfen.");
 });
}
window.TradingLabLive={refreshChart:render,refreshCalendar:embedCalendar};
render();embedCalendar();
})();
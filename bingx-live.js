(()=>{
"use strict";
const $=id=>document.getElementById(id);
const quoteMap={
 "BTC-USDT":"BTCUSDT.P","SOL-USDT":"SOLUSDT.P","ETH-USDT":"ETHUSDT.P","XRP-USDT":"XRPUSDT.P","HYPE-USDT":"HYPEUSDT.P","ADA-USDT":"ADAUSDT.P","ZEC-USDT":"ZECUSDT.P","XAUT-USDT":"XAUTUSDT.P",
 "BTC-USDC":"BTCUSDC.P"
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
 const pair=(tr.querySelector("td")?.textContent||"").trim().toUpperCase();
 if(!safePair(pair))return;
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
 const widget=document.createElement("div");widget.className="tradingview-widget-container";widget.style.cssText="height:100%;width:100%";
 const inner=document.createElement("div");inner.className="tradingview-widget-container__widget";inner.style.cssText="height:100%;width:100%";widget.appendChild(inner);
 const script=document.createElement("script");script.async=true;script.type="text/javascript";
 script.src="https://s3.tradingview.com/external-embedding/embed-widget-events.js";
 script.textContent=JSON.stringify({colorTheme:"dark",isTransparent:true,width:"100%",height:"580",locale:"de",importanceFilter:"0,1",countryFilter:"us",currencyFilter:"USD"});
 widget.appendChild(script);host.replaceChildren(widget);
}
window.TradingLabLive={refreshChart:render,refreshCalendar:embedCalendar};
render();embedCalendar();
})();
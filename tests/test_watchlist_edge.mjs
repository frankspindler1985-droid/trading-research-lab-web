import assert from "node:assert/strict";
let serve;
globalThis.Deno={serve:(callback)=>serve=callback};
const crypto=["BTC","SOL","HYPE","ETH","XRP","ADA","ZEC","BNB"].map(x=>x+"-USDT");
const trad=["NCSISP5002USD-USDT","NCSINASDAQ1002USD-USDT","NCSKNVDA2USD-USDT","NCSKMSFT2USD-USDT","NCCO1OILBRENT2USD-USDT"];
const candles=[];
globalThis.fetch=async (input)=>{
 const u=new URL(input), now=Date.now();
 let data;
 if(u.pathname.endsWith("/ticker")){
  data=[...crypto,...trad,"SPX-USDT"].map((symbol,i)=>({symbol,lastPrice:100+i,openPrice:98+i,closeTime:now-(symbol===trad[4]?240000:0),quoteVolume:1000}));
 }else if(u.pathname.endsWith("/klines")){
  const symbol=u.searchParams.get("symbol");
  candles.push(symbol);
  const dur=u.searchParams.get("interval")==="1h"?3600000:14400000, t=Math.floor(now/dur)*dur;
  data=Array.from({length:110},(_,i)=>({openTime:t-(i+1)*dur,close:100+i,quoteAssetVolume:1000}));
 }else if(u.pathname.endsWith("/depth")){
  data={T:now,bids:[],asks:[]};
 }else data=[];
 return Response.json({code:0,data});
};
await import("../supabase/functions/live-market/index.ts");
const origin="https://appassets.androidplatform.net";
const r=await serve(new Request("https://example.test/live-market",{headers:{origin}}));
assert.equal(r.status,200);
assert.equal(r.headers.get("access-control-allow-origin"),origin);
const payload=await r.json();
assert.deepEqual(payload.markets.map(x=>x.symbol),crypto.slice(0,7));
assert.equal(payload.additional_markets.length,1);
assert.equal(payload.additional_markets[0].symbol,"BNB-USDT");
assert.equal(payload.additional_markets[0].analysis_status,"ok");
assert.equal(payload.additional_markets[0].liquidity,null);
assert.deepEqual(payload.watchlist.map(x=>x.symbol),trad);
assert.ok(payload.watchlist.slice(0,4).every(x=>x.price>0));
assert.equal(payload.watchlist[4].price,null);
assert.equal(candles.length,16);
assert.ok(candles.every(symbol=>crypto.includes(symbol)));
assert.equal((await serve(new Request("https://example.test/live-market",{method:"POST"}))).status,405);
assert.equal((await serve(new Request("https://example.test/live-market",{headers:{origin:"https://other.invalid"}}))).status,403);
console.log("7 compatible markets, BNB analysis, five TradFi quotes, stale quote rejected, CORS unchanged.");

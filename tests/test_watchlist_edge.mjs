import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
let serve;
globalThis.Deno={serve:(callback)=>serve=callback};
const crypto=["BTC","SOL","HYPE","ETH","XRP","ADA","ZEC","BNB"].map(x=>x+"-USDT");
const trad=["NCSISP5002USD-USDT","NCSINASDAQ1002USD-USDT","NCSKNVDA2USD-USDT","NCSKMSFT2USD-USDT","NCCO1OILBRENT2USD-USDT"];
const candles=[];
let m5Broken=false;
globalThis.fetch=async (input)=>{
 const u=new URL(input), now=Date.now();
 let data;
 if(u.pathname.endsWith("/ticker")){
  data=[...crypto,...trad,"SPX-USDT"].map((symbol,i)=>({symbol,lastPrice:100+i,openPrice:98+i,closeTime:now-(symbol===trad[4]?240000:0),quoteVolume:1000}));
 }else if(u.pathname.endsWith("/klines")){
  const symbol=u.searchParams.get("symbol");
  candles.push(symbol);
  if(u.searchParams.get("interval")==="5m"){
   const t=Math.floor((now-10000)/300000)*300000;
   const data=Array.from({length:110},(_,i)=>({time:t-i*300000,open:100,high:101,low:99,close:100,volume:22}));
   return Response.json({code:0,data:m5Broken?data.filter((_,i)=>i!==2):data});
  }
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

async function m5(symbol){
 return serve(new Request("https://example.test/live-market?m5="+symbol,{headers:{origin}}));
}
for(const symbol of [crypto[0],crypto[1],crypto[2],crypto[3],trad[0]]){
 const res=await m5(symbol);
 assert.equal(res.headers.get("access-control-allow-origin"),origin);
 assert.equal(res.status,200);
 const p=await res.json();
 assert.equal(p.symbol,symbol);
 assert.equal(p.timeframe,"5m");
 assert.equal(p.bars.length,105);
 assert.ok(p.bars.at(-1).time+300000<=Date.now()-10000);
 assert.equal(p.bars[1].time-p.bars[0].time,300000);
}
assert.equal((await m5("SP500-USDT")).status,400);
m5Broken=true;
assert.equal((await m5(crypto[4])).status,400);
const missing=await serve(new Request("https://example.test/live-market?m5="+crypto[0],{headers:{origin:"https://other.invalid"}}));
assert.equal(missing.status,403);
// An uncached symbol with a gap cannot return the last valid run.
const originalNow=Date.now;
Date.now=()=>originalNow()+20000;
assert.equal((await m5(trad[0])).status,503);
Date.now=originalNow;
const client=readFileSync(new URL("../performance-home.js",import.meta.url),"utf8");
const vmContext=vm.createContext({});
vm.runInContext(client.slice(client.indexOf("const m5Markets="),client.indexOf("function mountM5(")),vmContext);
const step=300000,t=1800000000000;
const fixture=[
 [103,104,101,103],[103,104,101,103],[103,104,101,103],[103,104,101,103],
 [103,104,101,103],[103,106,102,104],[104,105,100,103],[103,104,102,103],
 [103,104,102,103],[103,104,98,101],[101,108,100,105],[105,108,104,107],[107,107,96,97],
].map(([open,high,low,close],i)=>({time:t+i*step,open,high,low,close}));
const plan={low:99,high:100,start:t+8*step,side:"long"};
const run=(bars,p=plan)=>vmContext.evaluateM5(bars,p);
assert.equal(run(fixture.slice(0,12)).state,"confirmed");
assert.equal(run(fixture.slice(0,12)).at,t+12*step);  // prior wick above 106 was not enough
assert.equal(run(fixture).state,"invalid");
assert.equal(run(fixture,{...plan,low:80,high:85}).state,"outside");
assert.equal(run(fixture,{...plan,start:t+13*step}).state,"pending");
const mirror=fixture.map(b=>({...b,open:210-b.open,high:210-b.low,low:210-b.high,close:210-b.close}));
assert.equal(run(mirror.slice(0,12),{low:110,high:111,start:plan.start,side:"short"}).state,"confirmed");
assert.equal(run(mirror,{low:110,high:111,start:plan.start,side:"short"}).state,"invalid");
console.log("M5 five exact contracts, closed contiguous bars, allowlist, gap failure, wick/close, long/short and invalidation passed.");

import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
let serve;
globalThis.Deno={serve:(callback)=>serve=callback};
const crypto=["BTC","SOL","HYPE","ETH","XRP","ADA","ZEC","BNB"].map(x=>x+"-USDT");
const trad=["NCSISP5002USD-USDT","NCSINASDAQ1002USD-USDT","NCSKNVDA2USD-USDT","NCSKMSFT2USD-USDT","NCCO1OILBRENT2USD-USDT"];
const candles=[];
let m5Broken=false, h4Broken=false;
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
  const dur=u.searchParams.get("interval")==="1h"?3600000:14400000, t=Math.floor((now-10000)/dur)*dur;
  data=Array.from({length:Number(u.searchParams.get("limit"))},(_,i)=>({openTime:t-(i+1)*dur,open:100+i,high:101+i,low:99+i,close:100+i,volume:22,quoteAssetVolume:1000}));
  if(h4Broken&&dur===14400000)data=data.filter((_,i)=>i!==2);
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

async function m5(symbol,withHTF=false){
 return serve(new Request("https://example.test/live-market?m5="+symbol+(withHTF?"&htf=1":""),{headers:{origin}}));
}
for(const symbol of [...crypto,...trad]){
 const res=await m5(symbol);
 assert.equal(res.headers.get("access-control-allow-origin"),origin);
 assert.equal(res.status,200);
 const p=await res.json();
 assert.equal(p.htf,undefined);
 assert.equal(p.symbol,symbol);
 assert.equal(p.timeframe,"5m");
 assert.equal(p.bars.length,105);
 assert.ok(p.bars.at(-1).time+300000<=Date.now()-10000);
 assert.equal(p.bars[1].time-p.bars[0].time,300000);
}
assert.equal((await m5("SP500-USDT")).status,400);
const ht=await (await m5(crypto[0],true)).json();
assert.equal(ht.htf.h1.length,105);
assert.equal(ht.htf.h1.at(-1).volume,22);
assert.equal(ht.htf.h4.length,105);
assert.equal(ht.htf.h4[1].time-ht.htf.h4[0].time,14400000);
const extended=await (await serve(new Request("https://example.test/live-market?m5="+crypto[0]+"&htf=1&history=extended",{headers:{origin}}))).json();
assert.equal(extended.htf.h1.length,190);
assert.equal(extended.htf.h4.length,105);
assert.equal(extended.bars.length,105);
assert.equal((await (await m5(crypto[0],true)).json()).htf.h1.length,105);
h4Broken=true;
const partial=await (await m5(trad[0],true)).json();
assert.equal(partial.htf.h4,null);
assert.equal(partial.htf.h1.length,105);
m5Broken=true;
assert.equal((await m5("BTC-USD")).status,400);
const missing=await serve(new Request("https://example.test/live-market?m5="+crypto[0],{headers:{origin:"https://other.invalid"}}));
assert.equal(missing.status,403);
// An uncached symbol with a gap cannot return the last valid run.
const originalNow=Date.now;
Date.now=()=>originalNow()+65000;
assert.equal((await m5(trad[0])).status,503);
assert.equal((await (await m5(trad[0],true)).json()).bars.length,0);
Date.now=originalNow;
const client=readFileSync(new URL("../performance-home.js",import.meta.url),"utf8");
const vmContext=vm.createContext({});
vm.runInContext(client.slice(client.indexOf("const m5Step="),client.indexOf("function mountAutoTriggerZones(")),vmContext);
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
const planBars=Array.from({length:72},(_,i)=>({time:t+i*step,open:100.2,high:100.3,low:100.11,close:100.2}));
const end=t+72*step,framesFor=dur=>{
 const until=Math.floor(end/dur)*dur;
 return Array.from({length:60},(_,i)=>{
  let v=[100.3,100.8,100.1,100.4];
  if(i===55)v=[100.3,100.9,100.1,100.4];
  if(i===57)v=[100.05,100.05,99.7,100];
  if(i===58)v=[100.4,101.4,100.25,101.15];
  if(i===59)v=[101.15,101.25,100.12,100.2];
  const [open,high,low,close]=v;
  return {time:until-(60-i)*dur,open,high,low,close};
 });
};
const h1=framesFor(3600000),h4=framesFor(14400000);
const auto=(bars,frames={h1,h4})=>vmContext.autoOrderBlock(bars,frames);
const next=auto(planBars);
assert.equal(next.state,"near");
assert.equal(next.low,99.7);
assert.equal(next.high,100.05);
assert.equal(next.side,"long");
assert.equal(next.min,240);
assert.equal(auto(planBars,{h1}).min,60);
const noOpposite=h1.map(b=>({...b}));noOpposite[57].close=100.05;
assert.notEqual(auto(planBars,{h1:noOpposite}).low,99.7);
const wickOnly=h1.map(b=>({...b}));wickOnly[58].close=100.88;
assert.notEqual(auto(planBars,{h1:wickOnly}).low,99.7);

assert.ok(Math.abs(next.distance-.15)<1e-8);
const invert=xs=>xs.map(b=>({...b,open:201-b.open,high:201-b.low,low:201-b.high,close:201-b.close}));
assert.equal(auto(invert(planBars),{h1:invert(h1)}).side,"short");
assert.equal(auto([]).state,"historical");
assert.equal(auto(planBars,{}).state,"missing");
const flat=planBars.map(b=>({...b,open:100,high:100.1,low:99.9,close:100}));
const flatHtf=h4.map(b=>({...b,open:100,high:100.1,low:99.9,close:100}));
assert.equal(auto(planBars,{h4:flatHtf}).state,"partial");
assert.equal(vmContext.validatedZoneBars(h1,60,end+20000).length,60);
assert.equal(vmContext.validatedZoneBars(h1.slice(0,-1),60,end+20000),null);
const invalid=h1.map(b=>({...b}));Object.assign(invalid.at(-1),{low:99.5,close:99.6});
assert.notEqual(auto(planBars,{h1:invalid}).low,99.7);
const choose=(first,other)=>vmContext.chooseOrderBlock([first,other],4);
const first={distance:1,state:"near",min:240,rvol:1};
const nearby={distance:2,state:"near",min:60,rvol:2};
assert.equal(choose(first,nearby),nearby);
assert.equal(choose(first,{...nearby,distance:4}),first);
assert.equal(choose(first,{...nearby,rvol:null}),first);
const unavailable={...first,rvol:null};
assert.equal(choose(unavailable,nearby),unavailable);
assert.equal(choose(first,{...nearby,state:"away"}),first);
const volumes=Array.from({length:21},(_,i)=>({volume:i===20?30:10}));
assert.equal(vmContext.impulseVolume(volumes,20),3);
volumes[0].volume=null;
assert.equal(vmContext.impulseVolume(volumes,20),null);
const use=bars=>vmContext.validatedM5({status:"ok",symbol:"BTC-USDT",analysis_mode:"closed_candles_only",timeframe:"5m",generated_at:new Date(t+72*step+20000).toISOString(),bars},"BTC-USDT",t+72*step+20000);
assert.equal(use(flat).bars.length,72);
assert.throws(()=>use(flat.filter((_,i)=>i!==30)));
assert.throws(()=>use(flat.slice(0,-1)));
console.log("Automatic order block: only closed H1/H4 bars, near distance, mirror short, flat/no candidate, invalidated and incomplete/gapped/stale rejection.");
console.log("M5 thirteen exact contracts, closed contiguous bars, allowlist, gap failure, wick/close, long/short and invalidation passed.");

const brent=JSON.parse(readFileSync(new URL("./fixtures/brent_m5_structure.json",import.meta.url),"utf8"));
const brentEnd=Date.parse("2026-12-07T13:30:00Z");
const beforeBrent=brent.bars.filter(x=>x.time+step<brentEnd),atBrent=brent.bars.filter(x=>x.time+step<=brentEnd);
const brentPlan={low:91.2,high:91.79,start:Date.parse("2026-12-07T11:00:00Z"),side:"long"};
const brentReplay=vmContext.autoOrderBlock(atBrent,brent.htf);
// A gap can form later in the same uninterrupted H1 impulse; the later
// M5 structure break alone must still not be sold as a confirmed entry.
assert.equal(brentReplay.origin,Date.parse("2026-12-06T23:00:00Z"));
assert.deepEqual([brentReplay.fvg.low,brentReplay.fvg.high],[91.89,92.54]);
assert.notEqual(brentReplay.confirmation?.phase,"confirmed");
const brentReaction=vmContext.evaluateM5Structure(atBrent,brentPlan);
assert.equal(brentReaction.trigger,91.90);
assert.equal(brentReaction.stop,91.52);
assert.equal(brentReaction.anchor,91.42);
assert.equal(brentReaction.at,brentEnd);
assert.equal(vmContext.evaluateM5Structure(beforeBrent,brentPlan),null);
assert.equal(vmContext.evaluateM5Structure(atBrent.map((b,i)=>i===atBrent.length-1?{...b,close:91.90}:b),brentPlan),null);
const invertBrent=xs=>xs.map(b=>({...b,open:200-b.open,high:200-b.low,low:200-b.high,close:200-b.close}));
const reversePlan={...brentPlan,low:200-brentPlan.high,high:200-brentPlan.low,side:"short"};
const mirrorBreak=vmContext.evaluateM5Structure(invertBrent(atBrent),reversePlan);
assert.ok(Math.abs(mirrorBreak.trigger-108.10)<1e-8);
assert.equal(mirrorBreak.at,brentEnd);
const later=Array.from({length:5},(_,i)=>({time:brentEnd+i*step,open:92.1,high:92.2,low:92.05,close:92.1}));
const pastReaction=vmContext.evaluateM5Structure([...atBrent,...later],brentPlan);
assert.equal(pastReaction.at,brentEnd);
// The synthetic follow-up candles close a real FVG at brentEnd + one
// candle. At the end of the fixture it is historical, not a new entry.
const laterReplay=vmContext.autoOrderBlock([...atBrent,...later],brent.htf);
assert.equal(laterReplay.confirmation?.phase,"past");
assert.equal(laterReplay.confirmation?.start,brentEnd+step);
const broken=vmContext.evaluateM5Structure([...atBrent,{time:brentEnd,open:92.06,high:92.1,low:91.45,close:91.48}],brentPlan);
assert.equal(broken,null);
console.log("Recorded Brent: structure break 91.90 at 14:30 Berlin; no early, equal-close, invalidated, or mirrored false positive.");

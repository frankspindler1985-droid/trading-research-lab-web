// On-demand, read-only BingX perpetual quotes and H1/H4 indicators. No API credentials.
const symbols=["BTC-USDT","SOL-USDT","HYPE-USDT","ETH-USDT","XRP-USDT","ADA-USDT","ZEC-USDT"];
const watchlistSymbols=["NCSISP5002USD-USDT", "NCSINASDAQ1002USD-USDT", "NCSKNVDA2USD-USDT", "NCSKMSFT2USD-USDT", "NCCO1OILBRENT2USD-USDT"];
const quoteSymbols=new Set([...symbols,"BNB-USDT",...watchlistSymbols]);
const allowed=new Set(["https://frankspindler1985-droid.github.io","https://appassets.androidplatform.net"]);
const base="https://open-api.bingx.com";
const durations={"1h":3600000,"4h":14400000} as const;
const cors=(origin:string|null)=>({
 "Access-Control-Allow-Origin":origin&&allowed.has(origin)?origin:"null",
 "Access-Control-Allow-Methods":"GET, OPTIONS",
 "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
 "Cache-Control":"no-store, max-age=0",
 "Vary":"Origin"
});
function response(data:unknown,status:number,origin:string|null){
 return new Response(JSON.stringify(data),{status,headers:{...cors(origin),"Content-Type":"application/json; charset=utf-8","X-Content-Type-Options":"nosniff"}});
}
async function request(path:string){
 const res=await fetch(base+path,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(8000),cache:"no-store"});
 if(!res.ok)throw Error("BingX HTTP "+res.status);
 const payload=await res.json();
 if(![0,200].includes(Number(payload?.code??0)))throw Error("BingX response rejected");
 return payload.data;
}
function ema(values:number[],period:number){
 let result=values.slice(0,period).reduce((a,b)=>a+b,0)/period;
 const k=2/(period+1);
 for(const value of values.slice(period))result=value*k+result*(1-k);
 return result;
}
function rsi(values:number[],period=14){
 const changes=values.slice(1).map((v,i)=>v-values[i]);
 const gains=changes.map(v=>Math.max(0,v)),losses=changes.map(v=>Math.max(0,-v));
 let up=gains.slice(0,period).reduce((a,b)=>a+b,0)/period;
 let down=losses.slice(0,period).reduce((a,b)=>a+b,0)/period;
 for(let i=period;i<gains.length;i++){
  up=(up*(period-1)+gains[i])/period;
  down=(down*(period-1)+losses[i])/period;
 }
 if(up===0&&down===0)return 50;
 return down===0?100:100-100/(1+up/down);
}
const round=(v:number,n=8)=>Number(v.toFixed(n));
async function candles(symbol:string,interval:"1h"|"4h"){
 const duration=durations[interval],now=Date.now();
 const q=new URLSearchParams({symbol,interval,limit:"110"});
 const data=await request("/openApi/swap/v3/quote/klines?"+q);
 if(!Array.isArray(data)||data.length<55)throw Error("Insufficient candles");
 const finished=new Map<number,{close:number,quote:number}>();
 for(const row of data){
  const t=Number(Array.isArray(row)?row[0]:row?.openTime??row?.time??row?.timestamp);
  const c=Number(Array.isArray(row)?row[4]:row?.close);
  const q=Number(Array.isArray(row)?row[7]??Number(row[5])*c:row?.quoteAssetVolume??Number(row?.volume)*c);
  if(!Number.isSafeInteger(t)||t<=0||t%duration!==0||t>now||!Number.isFinite(c)||c<=0||t+duration>now-5000)continue;
  if(finished.has(t)&&finished.get(t)?.close!==c)throw Error("Conflicting close");
  finished.set(t,{close:c,quote:Number.isFinite(q)&&q>=0?q:NaN});
 }
 let bars=[...finished].sort((a,b)=>a[0]-b[0]);
 for(let i=bars.length-1;i>0;i--)if(bars[i][0]-bars[i-1][0]!==duration){bars=bars.slice(i);break;}
 if(bars.length<55)throw Error("Gaps in closed candles");
 const closed=bars[bars.length-1][0]+duration;
 if(closed>now||now-closed>duration+45*60000)throw Error("Last closed candle stale");
 const closes=bars.map(x=>x[1].close);
 const volume=bars.map(x=>x[1].quote);
 const current=volume.at(-1),history=volume.slice(-21,-1);
 const avg=history.length===20&&history.every(v=>Number.isFinite(v)&&v>0)?history.reduce((a,b)=>a+b,0)/20:NaN;
 const rvol=Number.isFinite(current)&&Number.isFinite(avg)&&avg>0?round(current/avg,2):null;
 return {indicators:{ema20:round(ema(closes,20)),ema50:round(ema(closes,50)),rsi14:round(rsi(closes),2),
    rvol,volume_quote:Number.isFinite(current)&&current>=0?round(current,2):null,
    volume_source:"BingX abgeschlossene "+interval+"-Kerze / 20 Vorperioden"},
   closed_at:new Date(closed).toISOString()};

}
async function tickers(){
 const data=await request("/openApi/swap/v2/quote/ticker");
 const result=new Map<string,{price:number;change24h:number|null;volume24hQuote:number|null}>();
 for(const x of (Array.isArray(data)?data:[data])){
  if(!x||!quoteSymbols.has(x.symbol))continue;
  const price=Number(x.lastPrice),at=Number(x.closeTime),opened=Number(x.openPrice);
  if(!Number.isFinite(price)||price<=0||!Number.isFinite(at)||Math.abs(Date.now()-at)>120000)continue;
  const q=Number(x.quoteVolume);
  result.set(x.symbol,{price,change24h:Number.isFinite(opened)&&opened>0?round((price/opened-1)*100,3):null,volume24hQuote:Number.isFinite(q)&&q>=0?round(q,2):null});
 }
 return result;
}

// A single order-book snapshot provides *candidate* liquidity areas, not
// a Bookmap historical heatmap, confirmed limit orders, or backtested odds.
function depthZones(book:any,price:number){
 const at=Number(book?.T);
 if(!Number.isFinite(at)||Math.abs(Date.now()-at)>120000)throw Error("Order-book timestamp stale");
 const step=price*0.0015;
 function side(raw:any,bid:boolean){
  if(!Array.isArray(raw))return [];
  const bands=new Map<number,{low:number;high:number;notional:number;levels:number}>();
  for(const entry of raw){
   const px=Number(entry?.[0]),qty=Number(entry?.[1]);
   if(!Number.isFinite(px)||!Number.isFinite(qty)||px<=0||qty<=0||Math.abs(px-price)/price>0.04)continue;
   if(bid&&px>=price||!bid&&px<=price)continue;
   const band=Math.floor(px/step);
   const old=bands.get(band)||{low:px,high:px,notional:0,levels:0};
   old.low=Math.min(old.low,px);old.high=Math.max(old.high,px);
   old.notional+=px*qty;old.levels++;
   bands.set(band,old);
  }
  const arr=[...bands.values()].sort((a,b)=>b.notional-a.notional);
  return arr.slice(0,2).map(v=>({low:round(v.low),high:round(v.high),
       notional_quote:round(v.notional,2),levels:v.levels,
       distance_pct:round((Math.abs((v.low+v.high)/2-price)/price)*100,2)}));
 }
 return {collected_at:new Date(at).toISOString(),quality:"one_snapshot_only",
         bids:side(book.bids,true),asks:side(book.asks,false)};
}
async function live(){
 const errors:{symbol:string;interval?:string;error:string}[]=[];
 let quotes=new Map<string,{price:number;change24h:number|null;volume24hQuote:number|null}>();
 try{quotes=await tickers()}catch(e){errors.push({symbol:"ALL_TICKERS",error:String(e).slice(0,140)})}
 const markets:any[]=new Array(symbols.length);
 let premium=new Map<string,number>();
 try{
  const data=await request("/openApi/swap/v2/quote/premiumIndex");
  for(const row of (Array.isArray(data)?data:[data])){
   const funding=Number(row?.lastFundingRate),timestamp=Number(row?.time);
   if(symbols.includes(row?.symbol)&&Number.isFinite(funding)&&Number.isFinite(timestamp)&&Math.abs(Date.now()-timestamp)<180000)
    premium.set(row.symbol,funding);
  }
 }catch(e){errors.push({symbol:"FUNDING",error:String(e).slice(0,140)})}
 // Respect the exchange's per-IP depth endpoint throttle (approximately 1/s).
 let depthTurn=Promise.resolve();
 function getDepth(symbol:string,price:number){
  const task=depthTurn.then(async()=>{
   try{return depthZones(await request("/openApi/swap/v2/quote/depth?"+new URLSearchParams({symbol,limit:"100"})),price)}
   finally{await new Promise(r=>setTimeout(r,1100))}
  });
  depthTurn=task.then(()=>{},()=>{});
  return task;
 }
 async function market(symbol:string, withDepth:boolean){
  const quote=quotes.get(symbol);
   const item:any={
    symbol,price:quote?.price??null,change24h:quote?.change24h??null,
    volume24hQuote:quote?.volume24hQuote??null,funding_rate:premium.get(symbol)??null,liquidity:null,
    price_source:"BingX public swap 24h ticker",
    h1:null,h4:null,closed_h1_at:null,closed_h4_at:null,analysis_status:"unavailable",
    analysis_mode:"closed_candles_only",source:"BingX public perpetual market API"
   };
   await Promise.all((["1h","4h"] as const).map(async interval=>{
    try{
     const data=await candles(symbol,interval);
     const key=interval==="1h"?"h1":"h4";
     item[key]=data.indicators;
     item["closed_"+key+"_at"]=data.closed_at;
    }catch(e){errors.push({symbol,interval,error:String(e).slice(0,140)})}
   }));
  if(withDepth&&item.price!==null){
   try{item.liquidity=await getDepth(symbol,item.price)}
   catch(e){errors.push({symbol,interval:"depth",error:String(e).slice(0,140)})}
  }
  if(item.price!==null&&item.h1&&item.h4)item.analysis_status="ok";
  return item;
 }
 let pos=0;
 async function worker(){
  while(pos<symbols.length){const i=pos++;markets[i]=await market(symbols[i],true)}
 }
 // Keep the 7-market API stable for installed dashboards. Supplementary rows are additive.
 const [bnb]=await Promise.all([market("BNB-USDT",false),worker(),worker(),worker()]);
 const watchlist=watchlistSymbols.map(symbol=>({
  symbol,price:quotes.get(symbol)?.price??null,change24h:quotes.get(symbol)?.change24h??null,
  price_source:"BingX public TradFi perpetual 24h ticker"
 }));
 return {generated_at:new Date().toISOString(),markets,additional_markets:[bnb],watchlist,errors,
  status:markets.some(x=>x.price!==null)?"ok":"unavailable",
  source:"BingX public perpetual API · on-demand",analysis_mode:"closed_candles_only",fetch_mode:"live_request"};
}
const stepM5=300000;
type M5Bar={time:number;open:number;high:number;low:number;close:number;volume?:number};
const m5Cache=new Map<string,{until:number;pending:Promise<M5Bar[]>}>();
function normalizeBars(data:unknown,now:number,step:number,min:number,max=105):M5Bar[]{
 if(!Array.isArray(data))throw Error("Invalid candle data");
 const end=Math.floor((now-10000)/step)*step;
 const map=new Map<number,M5Bar>();
 for(const x of data){
  const values=Array.isArray(x)?x.slice(0,5):[x?.openTime??x?.time??x?.timestamp,x?.open,x?.high,x?.low,x?.close];
  const [time,open,high,low,close]=values.map(Number);
  if(!Number.isSafeInteger(time)||time<=0||time%step!==0||time+step>end)continue;
  if(![open,high,low,close].every(v=>Number.isFinite(v)&&v>0)||low>Math.min(open,close)||high<Math.max(open,close))continue;
  const row:M5Bar={time,open,high,low,close},old=map.get(time);
  // Same-contract base volume only: do not infer volume from price or substitute quote volume.
  const vol=Number(Array.isArray(x)?x[5]:x?.volume);
  if(step!==stepM5&&Number.isFinite(vol)&&vol>0)row.volume=vol;
  if(old&&JSON.stringify(old)!==JSON.stringify(row))throw Error("Conflicting candles");
  map.set(time,row);
 }
 const bars:M5Bar[]=[];
 for(let at=end-step;map.has(at)&&bars.length<max;at-=step)bars.push(map.get(at)!);
 if(bars.length<min)throw Error("Missing or stale candles");
 return bars.reverse();
}
function getM5(symbol:string):Promise<M5Bar[]>{
 const now=Date.now(),expected=Math.floor((now-10000)/stepM5)*stepM5;
 const cache=m5Cache.get(symbol);
 if(cache&&cache.until>now)return cache.pending;
 const q=new URLSearchParams({symbol,interval:"5m",limit:"110"});
 const pending=request("/openApi/swap/v3/quote/klines?"+q).then(data=>normalizeBars(data,Date.now(),stepM5,12));
 m5Cache.set(symbol,{until:Math.min(now+60000,expected+stepM5+10000),pending});
 pending.catch(()=>{if(m5Cache.get(symbol)?.pending===pending)m5Cache.delete(symbol)});
 return pending;
}
const htfCache=new Map<string,{until:number;pending:Promise<M5Bar[]>}>();
function getHTF(symbol:string,interval:"1h"|"4h",extended=false):Promise<M5Bar[]>{
 const count=extended&&interval==="1h"?190:105;
 const key=symbol+"|"+interval+"|"+count,step=durations[interval],now=Date.now();
 const expected=Math.floor((now-10000)/step)*step;
 const cache=htfCache.get(key);
 if(cache&&cache.until>now)return cache.pending;
 const q=new URLSearchParams({symbol,interval,limit:String(count+5)});
 const pending=request("/openApi/swap/v3/quote/klines?"+q).then(data=>normalizeBars(data,Date.now(),step,55,count));
 htfCache.set(key,{until:Math.min(now+15*60000,expected+step+10000),pending});
 pending.catch(()=>{if(htfCache.get(key)?.pending===pending)htfCache.delete(key)});
 return pending;
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=="GET")return response({error:"Method not allowed"},405,origin);
 if(origin&&!allowed.has(origin))return response({error:"Origin not allowed"},403,origin);
 const params=new URL(req.url).searchParams,m5=params.get("m5");
 if(m5!==null){
  if(!quoteSymbols.has(m5))return response({error:"Unknown M5 symbol"},400,origin);
  try{
   const zones=params.get("htf")==="1";
   const minuteBars=getM5(m5);
   const [bars,h1,h4]=await Promise.all([zones?minuteBars.catch(()=>[]):minuteBars,
    zones?getHTF(m5,"1h",params.get("history")==="extended").catch(()=>null):null,zones?getHTF(m5,"4h").catch(()=>null):null]);
   return response({status:"ok",symbol:m5,timeframe:"5m",analysis_mode:"closed_candles_only",
    generated_at:new Date().toISOString(),bars,...(zones?{htf:{h1,h4}}:{})},200,origin);
  }catch{return response({status:"unavailable",symbol:m5,error:"M5 data unavailable"},503,origin)}
 }
 try{
  const result=await live();
  return response(result,result.status==="ok"?200:503,origin);
 }catch(e){return response({error:"Live market request unavailable",detail:String(e).slice(0,140)},503,origin)}
});

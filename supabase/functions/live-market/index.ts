// On-demand, read-only BingX perpetual quotes and H1/H4 indicators. No API credentials.
const symbols=["BTC-USDT","SOL-USDT","HYPE-USDT","ETH-USDT","XRP-USDT","ADA-USDT","ZEC-USDT"];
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
 const finished=new Map<number,number>();
 for(const row of data){
  const t=Number(Array.isArray(row)?row[0]:row?.openTime??row?.time??row?.timestamp);
  const c=Number(Array.isArray(row)?row[4]:row?.close);
  if(!Number.isSafeInteger(t)||t<=0||t%duration!==0||t>now||!Number.isFinite(c)||c<=0||t+duration>now-5000)continue;
  if(finished.has(t)&&finished.get(t)!==c)throw Error("Conflicting close");
  finished.set(t,c);
 }
 let bars=[...finished].sort((a,b)=>a[0]-b[0]);
 for(let i=bars.length-1;i>0;i--)if(bars[i][0]-bars[i-1][0]!==duration){bars=bars.slice(i);break;}
 if(bars.length<55)throw Error("Gaps in closed candles");
 const closed=bars[bars.length-1][0]+duration;
 if(closed>now||now-closed>duration+45*60000)throw Error("Last closed candle stale");
 const closes=bars.map(x=>x[1]);
 return {indicators:{ema20:round(ema(closes,20)),ema50:round(ema(closes,50)),rsi14:round(rsi(closes),2)},closed_at:new Date(closed).toISOString()};
}
async function tickers(){
 const data=await request("/openApi/swap/v2/quote/ticker");
 const result=new Map<string,{price:number;change24h:number|null}>();
 for(const x of (Array.isArray(data)?data:[data])){
  if(!x||!symbols.includes(x.symbol))continue;
  const price=Number(x.lastPrice),at=Number(x.closeTime),opened=Number(x.openPrice);
  if(!Number.isFinite(price)||price<=0||!Number.isFinite(at)||Math.abs(Date.now()-at)>120000)continue;
  result.set(x.symbol,{price,change24h:Number.isFinite(opened)&&opened>0?round((price/opened-1)*100,3):null});
 }
 return result;
}
async function live(){
 const errors:{symbol:string;interval?:string;error:string}[]=[];
 let quotes=new Map<string,{price:number;change24h:number|null}>();
 try{quotes=await tickers()}catch(e){errors.push({symbol:"ALL_TICKERS",error:String(e).slice(0,140)})}
 const markets:any[]=new Array(symbols.length);
 let pos=0;
 async function worker(){
  while(pos<symbols.length){
   const i=pos++,symbol=symbols[i],quote=quotes.get(symbol);
   const item:any={
    symbol,price:quote?.price??null,change24h:quote?.change24h??null,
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
   if(item.price!==null&&item.h1&&item.h4)item.analysis_status="ok";
   markets[i]=item;
  }
 }
 await Promise.all([worker(),worker(),worker()]);
 return {generated_at:new Date().toISOString(),markets,errors,
  status:markets.some(x=>x.price!==null)?"ok":"unavailable",
  source:"BingX public perpetual API · on-demand",analysis_mode:"closed_candles_only",fetch_mode:"live_request"};
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=="GET")return response({error:"Method not allowed"},405,origin);
 if(origin&&!allowed.has(origin))return response({error:"Origin not allowed"},403,origin);
 try{
  const result=await live();
  return response(result,result.status==="ok"?200:503,origin);
 }catch(e){return response({error:"Live market request unavailable",detail:String(e).slice(0,140)},503,origin)}
});

// Pure alert decision. The caller supplies verified closed BingX candles and a
// previously saved H1/H4 block from the scanner. No networking or notifications.
const STEP=300000;
const finite=x=>Number.isFinite(x)&&x>0;
export function checkOrderBlockAlert({symbol,block,bars,now,previous,armedAt}){
 const quiet=(state=previous)=>({state,event:null});
 if(!symbol||!block||![60,240].includes(block.min)||!['long','short'].includes(block.side)||
  !finite(block.low)||!finite(block.high)||block.high<=block.low||
  !Number.isSafeInteger(block.start)||!Number.isSafeInteger(block.origin)||block.origin>=block.start||
  typeof now!=="number"||!Number.isFinite(now)||!Number.isSafeInteger(armedAt)||
  !Array.isArray(bars)||bars.length<12||bars.length>105)return quiet();
 const expected=Math.floor((now-10000)/STEP)*STEP;
 if(bars.some((b,i)=>!b||b.time!==expected-(bars.length-i)*STEP||
  ![b.open,b.high,b.low,b.close].every(finite)||b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close)))return quiet();
 const bar=bars.at(-1),key=[symbol,block.min,block.side,block.origin,block.start,block.low,block.high].join("|");
 if(bar.time<Math.max(block.start,armedAt)||previous?.key===key&&previous.lastChecked>=bar.time)return quiet();
 const prior=previous?.key===key?previous:{key,approached:false,reached:false,invalid:false,lastChecked:0};
 const state={...prior,lastChecked:bar.time};
 const long=block.side==="long",closingPastBlock=long?bar.close<block.low:bar.close>block.high;
 if(prior.invalid||closingPastBlock){state.invalid=true;return quiet(state);}
 if(prior.reached)return quiet(state);
 const old=bars.at(-2);
 const overlap=bar.low<=block.high&&bar.high>=block.low;
 const approachSide=long?old.close>=block.low:old.close<=block.high;
 const create=kind=>({
  state,event:{eventId:key+"|"+kind,kind,symbol,timeframe:block.min===60?"H1":"H4",low:block.low,high:block.high,confirmedCloseAt:expected}
 });
 if(overlap&&approachSide){state.reached=true;return create("reached");}
 const distance=long?bar.close-block.high:block.low-bar.close;
 // Compute proximity using candles that had already closed before this candle.
 const ranges=bars.slice(-13,-1).map(b=>b.high-b.low).sort((a,b)=>a-b);
 const middle=ranges[Math.floor(ranges.length/2)]+ranges[Math.floor((ranges.length-1)/2)];
 const threshold=Math.min(bar.close*.003,middle);
 if(!overlap&&!prior.approached&&approachSide&&distance>0&&distance<=threshold){
  state.approached=true;return create("approached");
 }
 return quiet(state);
}

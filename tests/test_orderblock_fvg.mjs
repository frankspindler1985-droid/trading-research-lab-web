import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../performance-home.js',import.meta.url),'utf8');
const core=src.slice(src.indexOf('const m5Step=300000;'),src.indexOf('const zoneHasTrigger='));
const api=await import('data:text/javascript;base64,'+Buffer.from(core+'\nexport {impulseFvg,retestStage,evaluateM5Structure,confirmNewM5,autoOrderBlock,shapedBlock,directionalBars};').toString('base64'));
const H=3600000, M=300000, t=Date.parse('2026-12-07T12:00:00Z');
const bar=(time,low,high,close)=>({time,open:close,close,low,high});
test('FVG needs both verified wicks and the middle candle must belong to that same impulse',()=>{
 const input=[{time:t,h:101,l:99},{time:t+H,h:105,l:100},{time:t+2*H,h:106,l:102}];
 assert.deepEqual(api.impulseFvg(input,0,1,H,true),{low:101,high:102,confirmedAt:t+3*H});
 assert.deepEqual(api.impulseFvg(input,0,1,H,false),{low:-102,high:-101,confirmedAt:t+3*H});
 assert.equal(api.impulseFvg(input.slice(0,2),0,1,H,true),null);
 assert.equal(api.impulseFvg([input[0],input[1],{...input[2],l:101}],0,1,H,true),null);
 assert.equal(api.impulseFvg([input[0],input[1],{...input[2],time:t+3*H}],0,1,H,true),null);
 const unrelated=[input[0],input[1],{time:t+2*H,l:100,h:107},{time:t+3*H,l:106,h:110}];
 assert.equal(api.impulseFvg(unrelated,0,1,H,true),null);
});
const zone={low:99,high:100},gap={low:100.5,high:101,confirmedAt:t};
const prepared=[bar(t-H,99,102,101.9)];
const base=Array.from({length:12},(_,i)=>bar(t+i*M,101.4,102,101.6));
const stage=(bars=base,other={})=>api.retestStage(other.htf??prepared,bars,other.zone??zone,other.gap??gap,t,H,other.long??true,.4,bars.at(-1).time+M);
const replace=(arr,offset,data)=>arr.map((x,i)=>i===arr.length+offset?{...x,...data}:x);
test('approach requires a closed candle moving toward the first FVG edge',()=>{
 assert.equal(stage().phase,'watchFvg');
 const near=replace(base,-1,{low:101.15,close:101.2});
 assert.equal(stage(near).phase,'fvgApproach');
 assert.equal(stage(replace(near,-2,{low:101.11,close:101.15})).phase,'watchFvg');
});
test('exact upper-edge contact is a retest even without a close in FVG or M5 confirmation',()=>{
 const hit=replace(base,-1,{low:101,close:101.52});
 const x=stage(hit);
 assert.equal(x.phase,'fvgReached');assert.equal(x.firstGap,t+12*M);assert.equal(x.firstBlock,null);
 const both=replace(base,-1,{low:99.95,close:101.52});
 assert.equal(stage(both).phase,'bothReached');
 // The first bar after a discontinuity traded entirely below the upper edge.
 const jumped=replace(base,-1,{open:100.8,low:100.5,high:100.9,close:100.7});
 assert.equal(stage(jumped).firstGap,null);
});
test('deeper block is a second stage; a historically used block does not announce a new first retest',()=>{
 let arr=replace(base,-6,{low:100.9,close:101.4});
 arr=replace(arr,-1,{low:100.10,close:100.2});
 assert.equal(stage(arr).phase,'blockApproach');
 assert.equal(stage(replace(arr,-1,{low:100,close:100.2})).phase,'blockReached');
 arr=replace(arr,-5,{low:99.95,close:101.4});
 assert.equal(stage(arr).phase,'used');
});
test('short touches the lower FVG edge; initial formation inside a band is not a retest',()=>{
 const flip=x=>x.map(b=>bar(b.time,202-b.high,202-b.low,202-b.close));
 const hit=replace(base,-1,{low:101,close:101.52});
 assert.equal(stage(flip(hit),{long:false,htf:flip(prepared),zone:{low:102,high:103},gap:{low:101,high:101.5,confirmedAt:t}}).phase,'fvgReached');
 const inside=base.map(x=>bar(x.time,100.6,100.95,100.7));
 const initial=stage(inside,{htf:[bar(t-H,99,102,100.9)]});
 assert.equal(initial.firstGap,null);
});
test('archived Brent M5 structure still detects a reaction independent of HTF qualification',()=>{
 const source=JSON.parse(readFileSync(new URL('./fixtures/brent_m5_structure.json',import.meta.url),'utf8'));
 const close=Date.parse('2026-12-07T13:30:00Z');
 const bars=source.bars.filter(x=>x.time+M<=close);
 const r=api.evaluateM5Structure(bars,{low:91.2,high:91.79,start:Date.parse('2026-12-07T01:00:00Z'),side:'long'});
 assert.equal(r.at,close);assert.equal(r.trigger,91.9);
});

test('new same-direction M5 block confirms after H1 contact without a second retest',()=>{
 const rows=Array.from({length:20},(_,i)=>({time:t+i*M,open:100.3,high:100.8,low:100.1,close:100.4}));
 rows.at(-5).high=100.9;
 const values=[[100.05,100.05,99.7,100],[100.4,101.4,100.25,101.15],[101.15,101.25,100.12,100.2]];
 values.forEach(([open,high,low,close],i)=>Object.assign(rows.at(-3+i),{open,high,low,close}));
 const after=rows.at(-3).time,end=rows.at(-1).time+M;
 const c=api.confirmNewM5(rows,'long',after,end);
 assert.equal(c.phase,'confirmed');
 assert.equal(c.start,end);
 assert.equal(c.origin,after);
 assert.equal(api.confirmNewM5(rows,'long',after+M,end),null);
 assert.equal(api.confirmNewM5(rows,'short',after,end),null);
 assert.equal(api.confirmNewM5(rows.slice(0,-1),'long',after,end-M),null);
 assert.equal(api.confirmNewM5(replace(rows,-1,{low:100.05}),'long',after,end),null);
});
test('a straddling H1 candle must not move an observed M5 contact later',()=>{
 const rows=Array.from({length:12},(_,i)=>({time:t+(i+1)*M,open:100.30,high:100.80,low:100.10,close:100.40}));
 rows[5].low=99.95; rows[7].high=100.90;
 const shape=[[100.05,100.05,99.70,100.00],[100.40,101.40,100.25,101.15],[101.15,101.25,100.12,100.20]];
 shape.forEach(([open,high,low,close],i)=>Object.assign(rows[9+i],{open,high,low,close}));
 const htf=[bar(t-H,100.10,100.80,100.40),bar(t,99.70,101.40,101.15)];
 const end=t+65*60000;
 const found=api.retestStage(htf,rows,zone,gap,t,H,true,.4,end);
 assert.equal(found.firstBlock,t+35*60000);
 assert.equal(api.confirmNewM5(rows,'long',found.firstBlock,end)?.start,end);
});
test('a coarse overlap in uncovered history cannot masquerade as a precisely timed return',()=>{
 const rows=Array.from({length:12},(_,i)=>bar(t+(i+1)*M,100.10,100.80,100.40));
 const htf=[bar(t-H,100.10,100.80,100.40),bar(t,99.70,101.40,101.15)];
 const found=api.retestStage(htf,rows,zone,gap,t,H,true,.4,t+65*60000);
 assert.equal(found.phase,'historyPartial');
 assert.equal(found.firstBlock,null);
 assert.equal(found.eligible,false);
});

test('BTC after the 4 Dec H4 block: no lookahead, then one short entry on the 20:10 confirmed FVG',()=>{
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/btc_h1_h4_dec09.json',import.meta.url),'utf8'));
 const dec4=Date.parse('2026-12-04T13:00:00+01:00');
 const end=Date.parse('2026-12-09T20:10:00+01:00');
 const frame=(rows,size,at)=>rows.filter(x=>x.time+size<=at);
 const scan=(at,frames={})=>api.autoOrderBlock(frame(fixture.m5,M,at),{h1:frame(fixture.h1,H,at),h4:frame(fixture.h4,4*H,at),...frames});
 const h1=fixture.h1,i=h1.findIndex(x=>x.time===dec4);
 assert.equal(api.shapedBlock(api.directionalBars(h1,false),i,H,false)?.origin,dec4);
 assert.notEqual(scan(end-M).confirmation?.phase,'confirmed');
 const r=scan(end);
 assert.equal(r.min,240);assert.equal(r.origin,dec4);
 assert.equal(r.side,'short');assert.equal(r.confirmation?.phase,'confirmed');
 assert.equal(r.confirmation?.origin,Date.parse('2026-12-09T19:50:00+01:00'));
 assert.equal(r.confirmation?.start,end);
 assert.ok(r.retest.recentBlock<=r.confirmation.origin);
 assert.notEqual(scan(end+20*60000).confirmation?.phase,'confirmed');
});

test('the historical BTC entry is not minted without a new closed FVG or after HTF close invalidation',()=>{
 const f=JSON.parse(readFileSync(new URL('./fixtures/btc_h1_h4_dec09.json',import.meta.url),'utf8'));
 const dec4=Date.parse('2026-12-04T13:00:00+01:00');
 const end=Date.parse('2026-12-09T20:10:00+01:00');
 const frame=(rows,size)=>rows.filter(x=>x.time+size<=end);
 const h4=frame(f.h4,4*H),bars=frame(f.m5,M);
 const noGap=bars.map(x=>x.time===end-M?{...x,high:50810}:x);
 assert.notEqual(api.autoOrderBlock(noGap,{h4}).confirmation?.phase,'confirmed');
 const invalid=h4.map((x,i)=>i===h4.length-2?{...x,high:53000,close:52900}:x);
 const result=api.autoOrderBlock(bars,{h4:invalid});
 assert.ok(result.origin!==dec4||result.confirmation?.phase!=='confirmed');
});

test('after contact the M5 block may form entirely above a Long zone or below a Short zone',()=>{
 const end=Date.parse('2026-12-07T11:50:00Z');
 const mk=(time,open,high,low,close)=>({time,open,high,low,close});
 const h=Array.from({length:60},(_,i)=>mk(end-end%H-(60-i)*H,100.3,100.8,100.1,100.4));
 const bars=Array.from({length:72},(_,i)=>mk(end-(72-i)*M,100.3,100.8,100.16,100.4));
 h.at(-5).high=100.9;bars.at(-7).low=100.025;bars.at(-5).high=100.9;
 const shape=[[100.05,100.05,99.7,100],[100.4,101.4,100.25,101.15],[101.15,101.25,100.12,100.2]];
 for(let i=0;i<3;i++){h[h.length-3+i]=mk(h.at(-3+i).time,...shape[i]);bars[bars.length-3+i]=mk(bars.at(-3+i).time,...shape[i]);}
 for(const b of bars.slice(-6))for(const k of ['open','high','low','close'])b[k]+=5;
 const long=api.autoOrderBlock(bars,{h1:h});
 assert.equal(long.confirmation?.phase,'confirmed');
 assert.ok(long.confirmation.low>long.high);
 const flip=xs=>xs.map(b=>mk(b.time,205-b.open,205-b.low,205-b.high,205-b.close));
 const short=api.autoOrderBlock(flip(bars),{h1:flip(h)});
 assert.equal(short.confirmation?.phase,'confirmed');
 assert.ok(short.confirmation.high<short.low);
 const noTouch=bars.map((b,i)=>i===bars.length-7?{...b,low:100.10}:b);
 assert.notEqual(api.autoOrderBlock(noTouch,{h1:h}).confirmation?.phase,'confirmed');
});

test('BTC confirmation within 60 minutes remains current through its own window, then historical',()=>{
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/btc_long_dec10.json',import.meta.url),'utf8'));
 const time=s=>Date.parse('2026-12-10T'+s+':00+01:00');
 const scan=(s,adjust=x=>x)=>{
  const at=time(s), frame=(rows,size)=>rows.filter(x=>x.time+size<=at);
  const bars=adjust(frame(fixture.m5,M));
  return api.autoOrderBlock(bars,{h1:frame(fixture.h1,H),h4:frame(fixture.h4,4*H)});
 };
 assert.notEqual(scan('10:40').confirmation?.phase,'confirmed');
 assert.equal(scan('10:45').confirmation?.start,time('10:45'));
 assert.equal(scan('10:55').confirmation?.phase,'confirmed');
 const past=scan('11:10').confirmation;
 assert.equal(past?.phase,'past');
 assert.equal(past?.start,time('10:45'));
 assert.equal(past?.contact,time('09:50'));
 // A subsequent close through the M5 anchor must not leave the entry active.
 const invalid=scan('10:55',bars=>bars.map(x=>x.time===time('10:50')?{...x,low:47520,close:47530}:x));
 assert.notEqual(invalid.confirmation?.phase,'confirmed');
});

test('confirmation deadline measures the confirmation candle, not when the app is opened',()=>{
 const rows=Array.from({length:28},(_,i)=>({time:t+i*M,open:100.3,high:100.8,low:100.1,close:100.4}));
 const end=t+25*M;
 rows[20].high=100.9;
 const values=[[100.05,100.05,99.7,100],[100.4,101.4,100.25,101.15],[101.15,101.25,100.12,100.2]];
 values.forEach(([open,high,low,close],i)=>Object.assign(rows[22+i],{open,high,low,close}));
 assert.equal(api.confirmNewM5(rows,'long',end-60*60000,end+M)?.phase,'confirmed');
 assert.equal(api.confirmNewM5(rows,'long',end-60*60000-M,end+M),null);
});

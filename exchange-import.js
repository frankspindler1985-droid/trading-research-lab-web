(function(){
"use strict";
const KEY="trading-lab-exchange-orders-v1";
const $=id=>document.getElementById(id);
function readStored(){
 const value=JSON.parse(localStorage.getItem(KEY)||"[]");
 validateDocument("orders",value);
 return value;
}
let rows=[];
try{rows=readStored();}catch{ /* Keep damaged storage untouched; report the error on import. */ }


const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function labelMarket(raw){
 const s=String(raw).toUpperCase();
 for(const [text,label] of [["MSFT","Microsoft (MSFT)"],["NVDA","Nvidia (NVDA)"],["NASDAQ100","Nasdaq 100"],["SP500","S&P 500"],["OILBRENT","Brent-Öl"]])if(s.includes(text))return label;
 return s.replace("-USDT","").replace("-USDC","");
}
const fixed=n=>new Intl.NumberFormat("de-DE",{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
function parseCSV(input){
 const out=[];let record=[],field="",quoted=false;
 for(let i=0;i<input.length;i++){const c=input[i];
  if(c==='"'){if(quoted && input[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
  else if(c===','&&!quoted){record.push(field);field="";}
  else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&input[i+1]==='\n')i++;record.push(field);if(record.some(x=>x!==""))out.push(record);record=[];field="";}
  else field+=c;
 }
 if(quoted)throw Error("CSV enthält ein offenes Anführungszeichen");
 record.push(field);if(record.some(x=>x!==""))out.push(record);
 return out;
}
function convert(text){
 const raw=parseCSV(text.replace(/^\uFEFF/,""));
 if(raw.length<2)throw Error("CSV enthält keine Aufträge");
 const headers=raw.shift().map(x=>x.trim());
 for(const key of ["Order No.","Time(Asia/Shanghai)","Pair","Type","Fee","Fee Coin","Realized PNL","Quote Asset"])if(!headers.includes(key))throw Error("Fehlende Spalte: "+key);
 const get=(a,k)=>a[headers.indexOf(k)]||"";
 const orders=[];
 for(const a of raw){
  const id=get(a,"Order No.").trim(),type=get(a,"Type").trim();
  if(!id||!/^\d+$/.test(id)||!["Open Short","Close Short","Open Long","Close Long"].includes(type))continue;
  const quote=get(a,"Quote Asset").trim(),feeCoin=get(a,"Fee Coin").trim();
  if(!["USDT","USDC"].includes(quote)||feeCoin!==quote)continue;
  const fee=Number(get(a,"Fee")),pnl=Number(get(a,"Realized PNL"));
  if(!get(a,"Fee").trim()||!get(a,"Realized PNL").trim()||!Number.isFinite(fee)||!Number.isFinite(pnl))
   throw Error("Gebühr oder Realized PNL fehlt oder ist ungültig");
  orders.push({id,date:get(a,"Time(Asia/Shanghai)").trim(),pair:get(a,"Pair").trim(),type,quote,fee,pnl});
 }
 if(!orders.length)throw Error("Keine unterstützten USDT-/USDC-Orders gefunden");
 return orders;
}
function calculate(list){
 const totals={};for(const o of list){const t=totals[o.quote]??(totals[o.quote]={orders:0,closes:0,wins:0,losses:0,pnl:0,fees:0,byPair:Object.create(null)});
  t.orders++;t.pnl+=o.pnl;t.fees+=o.fee;if(o.type.startsWith("Close")){t.closes++;if(o.pnl+o.fee>0)t.wins++;if(o.pnl+o.fee<0)t.losses++;}
  const p=t.byPair[o.pair]??(t.byPair[o.pair]={n:0,closes:0,wins:0,pnl:0,fees:0});p.n++;p.pnl+=o.pnl;p.fees+=o.fee;
  if(o.type.startsWith("Close")){p.closes++;if(o.pnl+o.fee>0)p.wins++;}
 }
 return totals;
}
function render(){
 $("exchangeCount").textContent=rows.filter(o=>o.quote==="USDT").length+" USDT-Orders lokal gespeichert";
 if(!rows.length){$("exchangeOverview").innerHTML='<p class="taxMuted">Noch keine Börsenorders importiert. Hier kannst du die Original-CSV importieren.</p>';$("exchangePairs").innerHTML="";return;}
 const totals=calculate(rows.filter(o=>o.quote==='USDT'));
 $("exchangeOverview").innerHTML=Object.entries(totals).map(([quote,t])=>'<div class="subtlebox"><div class="taxMuted">'+esc(quote)+' · '+t.orders+' Orders · '+t.closes+' Schließungsorders</div><div style="font-size:23px;font-weight:800;color:'+(t.pnl+t.fees>=0?'#51d5a5':'#f07883')+'">'+fixed(t.pnl+t.fees)+' '+quote+'</div><div class="taxMuted">Realisierter P&L '+fixed(t.pnl)+' · Gebühren '+fixed(t.fees)+' · positive Schließungsorders '+(t.closes?(100*t.wins/t.closes).toFixed(1):'–')+' %</div></div>').join("");
 $("exchangePairs").innerHTML=Object.entries(totals).flatMap(([quote,t])=>Object.entries(t.byPair).map(([pair,p])=>({quote,pair,...p}))).sort((a,b)=>(a.pnl+a.fees)-(b.pnl+b.fees)).map(p=>'<tr data-pair="'+esc(p.pair)+'"><td>'+esc(labelMarket(p.pair))+'</td><td>'+p.closes+'</td><td>'+(p.closes?(100*p.wins/p.closes).toFixed(1)+' %':'–')+'</td><td>'+fixed(p.pnl+p.fees)+' '+esc(p.quote)+'</td></tr>').join("");
}
async function load(file){
 if(!file)return;
 if(file.size>15*1024*1024)throw Error("CSV größer als 15 MB");
 const parsed=convert(await file.text());
 rows=readStored();
 const existing=new Set(rows.map(x=>x.id)),fresh=[];
 for(const order of parsed){
  if(existing.has(order.id))continue;
  existing.add(order.id);
  fresh.push(order);
 }
 if(!fresh.length){alert("Alle "+parsed.length+" Orders sind bereits importiert. Keine Duplikate hinzugefügt.");return}
 const next=rows.concat(fresh).sort((a,b)=>a.date.localeCompare(b.date));
 localStorage.setItem(KEY,JSON.stringify(next));rows=next;render();window.dispatchEvent(new Event("lab-data-imported"));alert(fresh.length+" neue Orders hinzugefügt. "+(parsed.length-fresh.length)+" Duplikate übersprungen.");
}
$("exchangeCSV").addEventListener("change",async e=>{try{const file=e.target.files?.[0];if(navigator.locks)await navigator.locks.request(KEY,()=>load(file));else await load(file);}catch(err){alert("CSV-Import fehlgeschlagen: "+err.message);}e.target.value="";});
$("exchangeErase").addEventListener("click",()=>{if(confirm("Alle lokal importierten Börsenorders löschen? Deine Journal-Trades bleiben erhalten.")){localStorage.removeItem(KEY);rows=[];render();window.dispatchEvent(new Event("lab-data-imported"));}});
render();
})();
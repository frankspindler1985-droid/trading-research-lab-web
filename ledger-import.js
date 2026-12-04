(()=>{
"use strict";
const KEY="trading-lab-futures-ledger-v1", $=id=>document.getElementById(id);
function readStored(){
 const value=JSON.parse(localStorage.getItem(KEY)||"[]");
 validateDocument("ledger",value);
 return value;
}
let ledger=[];
try{ledger=readStored();}catch{ /* Keep damaged storage untouched; report the error on import. */ }

function parseCsv(s){const rows=[];let cur=[],field="",quoted=false;for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){cur.push(field);field="";}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&s[i+1]==='\n')i++;cur.push(field);if(cur.some(x=>x!==""))rows.push(cur);field="";cur=[];}else field+=c;}if(quoted)throw Error("CSV enthält ein offenes Anführungszeichen");cur.push(field);if(cur.some(x=>x!==""))rows.push(cur);return rows;}
const h=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=x=>new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(x);
const kindOrder=["Realized PnL","Forced liquidation","Trading fee","Funding Fee","Transfer"];
const sum=(a)=>a.reduce((s,x)=>s+x.amount,0);
function parse(text){
 const raw=parseCsv(text.replace(/^\uFEFF/,""));
 if(raw.length<2)throw Error("CSV-Datei ist leer");
 const headers=raw.shift().map(x=>x.trim());
 for(const key of ["Time(Asia/Shanghai)","type","Details","Amount","Assets","Futures"])if(!headers.includes(key))throw Error("Spalte fehlt: "+key);
 const get=(r,n)=>(r[headers.indexOf(n)]||"").trim();
 const entries=[];
 for(const a of raw){
  const time=get(a,"Time(Asia/Shanghai)"),type=get(a,"type"),detail=get(a,"Details"),asset=get(a,"Assets"),future=get(a,"Futures"),amount=Number(get(a,"Amount"));
  if(!time||!asset||!type||!get(a,"Amount")||!Number.isFinite(amount))throw Error("Unvollständige oder ungültige Buchung");
  if(!kindOrder.includes(type))throw Error("Unbekannter Buchungstyp: "+type+" – Import abgebrochen, damit nichts falsch gerechnet wird.");
  // Keine Konto-UID und kein Kontostand werden gespeichert.
  entries.push({time,type,detail,asset,future,amount});
 }
 if(!entries.length)throw Error("Keine Buchungen erkannt");
 return entries;
}
const uniqueKey=x=>JSON.stringify([x.time,x.type,x.detail,x.asset,x.future,x.amount]);
function render(){
 $("ledgerCount").textContent=ledger.filter(x=>x.asset==="USDT").length+" USDT-Buchungen lokal gespeichert";
 if(!ledger.filter(x=>x.asset==="USDT").length){$("ledgerTotals").innerHTML='<p style="color:#91a0b7">Noch keine Transaction History importiert.</p>';$("ledgerTypes").innerHTML="";return;}
 const currencies=["USDT"].filter(cur=>ledger.some(x=>x.asset===cur));
 $("ledgerTotals").innerHTML=currencies.map(currency=>{
  const list=ledger.filter(x=>x.asset===currency);
  const transfers=sum(list.filter(x=>x.type==="Transfer"));
  const pnl=sum(list.filter(x=>x.type!=="Transfer"));
  const col=pnl>=0?"#51d5a5":"#f07883";
  return '<div class="subtlebox"><div style="font-size:12px;color:#91a0b7">'+h(currency)+' · '+list.length+' Buchungen</div><div style="font-size:26px;font-weight:800;color:'+col+'">'+money(pnl)+' '+h(currency)+'</div><div style="font-size:12px;color:#91a0b7">Summe aller erfassten Nicht-Transfer-Buchungen, inkl. Liquidationen/Funding/Gebühren. Transfers separat: '+money(transfers)+' '+h(currency)+'</div></div>';
 }).join("");
 $("ledgerTypes").innerHTML=currencies.flatMap(currency=>kindOrder.map(type=>{
  const list=ledger.filter(x=>x.asset===currency&&x.type===type);return list.length?'<tr><td>'+h(type)+'</td><td>'+list.length+'</td><td>'+money(sum(list))+' '+h(currency)+'</td></tr>':'';
 })).join("");
}
async function ingest(file){
 if(!file)return;
 if(file.size>15*1024*1024)throw Error("Datei ist größer als 15 MB");
 const parsed=parse(await file.text());
 ledger=readStored();
 // A multiset avoids losing legitimate identical rows within one export.
 const prior=new Map();
 for(const row of ledger){const k=uniqueKey(row);prior.set(k,(prior.get(k)||0)+1);}
 const incoming=[];
 for(const row of parsed){
  const k=uniqueKey(row),count=prior.get(k)||0;
  if(count>0)prior.set(k,count-1);
  else incoming.push(row);
 }
 if(!incoming.length){alert("Keine neuen Buchungen gefunden. Hinweis: Dieser Export enthält keine eindeutige Transaktions-ID.");return;}
 const next=ledger.concat(incoming).sort((a,b)=>a.time.localeCompare(b.time));
 try{localStorage.setItem(KEY,JSON.stringify(next));}catch(e){throw Error("Buchungen konnten nicht gespeichert werden");}
 ledger=next;
 render();window.dispatchEvent(new Event("lab-data-imported"));alert(incoming.length+" Buchungen importiert. Für exakte Deduplizierung bei überlappenden Exporten sind eindeutige Transaktions-IDs notwendig.");
}
$("ledgerCSV").addEventListener("change",async e=>{try{const file=e.target.files?.[0];if(navigator.locks)await navigator.locks.request(KEY,()=>ingest(file));else await ingest(file);}catch(err){alert("Transaction-Import fehlgeschlagen: "+err.message);}e.target.value="";});
$("ledgerClear").onclick=()=>{if(confirm("Alle importierten Transaction-Buchungen löschen?")){localStorage.removeItem(KEY);ledger=[];render();window.dispatchEvent(new Event("lab-data-imported"));}};
render();
})();
// server/Code.gs ची बनावट Google सेवांवर चाचणी. सर्व माहिती नमुना आहे (खरी नाही).
const fs=require('fs'),crypto=require('crypto'),zlib=require('zlib');
const R=require('path').join(__dirname,'../../');
const books={},props={SHEET_ID:'main'},cache={};
class Sh{constructor(n){this.n=n;this.d=[]}
 getName(){return this.n} setName(n){if(this.b){delete this.b.s[this.n];this.b.s[n]=this}this.n=n;return this} getLastRow(){return this.d.length} getLastColumn(){return Math.max(0,...this.d.map(r=>r.length))} getMaxRows(){return 5000} getMaxColumns(){return 60}
 setFrozenRows(){return this} setColumnWidth(){return this} insertColumnsAfter(){return this} insertRowsAfter(){return this} hideSheet(){return this}
 appendRow(r){this.d.push(r.slice());return this} deleteRow(i){this.d.splice(i-1,1)} deleteRows(i,n){this.d.splice(i-1,n)} clearContents(){this.d=[];return this} clear(){this.d=[];return this}
 getDataRange(){return this.getRange(1,1,Math.max(1,this.d.length),Math.max(1,this.getLastColumn()))}
 getRange(r,c,n=1,m=1){const s=this;const get=()=>Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>{const v=(s.d[r-1+i]||[])[c-1+j];return v===undefined?'':v}));
  const o=new Proxy({},{get(_,k){if(k==='getValues')return get;if(k==='getDisplayValues')return()=>get().map(x=>x.map(String));if(k==='getValue')return()=>get()[0][0];
   if(k==='setValues')return v=>{v.forEach((row,i)=>{while(s.d.length<r+i)s.d.push([]);row.forEach((x,j)=>s.d[r-1+i][c-1+j]=x)});return o};if(k==='setValue')return v=>{while(s.d.length<r)s.d.push([]);s.d[r-1][c-1]=v;return o};
   if(k==='clearContent')return()=>{for(let i=0;i<n;i++)if(s.d[r-1+i])for(let j=0;j<m;j++)s.d[r-1+i][c-1+j]='';return o};return()=>o}});return o}}
const book=id=>books[id]=books[id]||{id,s:{},getId:()=>id,getUrl:()=>'x',getName:()=>id,getSpreadsheetTimeZone:()=>'Asia/Kolkata',getSheetByName(n){return this.s[n]||null},insertSheet(n){return this.s[n]=new Sh(n)},getSheets(){return Object.values(this.s)},deleteSheet(){},setSpreadsheetTimeZone(){}};
const fmt=(d,tz,f)=>{const p={};new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).formatToParts(d).forEach(x=>p[x.type]=x.value);return f.replace('yyyy',p.year).replace('MM',p.month).replace('dd',p.day).replace('HH',p.hour).replace('mm',p.minute).replace('ss',p.second).replace(/^H$/,String(+p.hour))};
const buf=x=>typeof x==='string'?Buffer.from(x):Buffer.from(x.map?x.map(b=>b&255):x);const sb=b=>[...b].map(x=>x>127?x-256:x);
const blob=b=>({getDataAsString:()=>buf(b).toString('utf8'),getBytes:()=>sb(buf(b))});
const any=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k==='hasNext'?()=>false:any(),apply:()=>any()});
const P={getProperty:k=>k in props?props[k]:null,setProperty:(k,v)=>{props[k]=String(v)},deleteProperty:k=>{delete props[k]},getProperties:()=>({...props}),setProperties:o=>Object.assign(props,o)};
const C={get:k=>cache[k]??null,put:(k,v)=>{cache[k]=v},remove:k=>{delete cache[k]},getAll:a=>Object.fromEntries(a.filter(k=>k in cache).map(k=>[k,cache[k]])),putAll:o=>Object.assign(cache,o),removeAll:a=>a.forEach(k=>delete cache[k])};
const g={PropertiesService:{getScriptProperties:()=>P},CacheService:{getScriptCache:()=>C},SpreadsheetApp:{openById:book,getActiveSpreadsheet:()=>book('main'),create:n=>{const b=book('b'+n);if(!Object.keys(b.s).length){b.insertSheet('Sheet1').b=b}return b},flush(){}},
 Utilities:{Charset:{UTF_8:1},DigestAlgorithm:{SHA_256:1,MD5:2},formatDate:fmt,getUuid:()=>crypto.randomUUID(),newBlob:blob,base64Encode:b=>buf(b).toString('base64'),base64Decode:s=>sb(Buffer.from(s,'base64')),
  base64EncodeWebSafe:b=>buf(b).toString('base64').replace(/\+/g,'-').replace(/\//g,'_'),base64DecodeWebSafe:s=>sb(Buffer.from(s,'base64url')),computeDigest:(a,s)=>sb(crypto.createHash('sha256').update(buf(s)).digest()),computeHmacSha256Signature:(s,k)=>sb(crypto.createHmac('sha256',k).update(s).digest()),gzip:b=>blob(zlib.gzipSync(buf(b.getBytes()))),sleep(){}},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){},tryLock:()=>true})},DriveApp:any(),ScriptApp:any(),UrlFetchApp:any(),LanguageApp:{translate:s=>s},HtmlService:any(),MailApp:any(),Session:any(),Logger:{log(){}},
 ContentService:{MimeType:{JSON:1},createTextOutput:t=>({t,setMimeType(){return this}})},MimeType:{}};
const code=fs.readFileSync(R+'server/Code.gs','utf8');
const api=new Function(...Object.keys(g),code+';return {doPost,COLS,HEADS_DEF,makeToken_,users_,saveUsers_,casesSheet_,cDel_,setPw_,VERSION,OPEN_REASON:OPEN_REASON,reasons_};')(...Object.values(g));
function seed(N){let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)];
 const sh=api.casesSheet_();sh.d.length=1;const H=api.HEADS_DEF,cnt={};
 const IO=['PSI A. PATIL','API B. SHINDE','HC/101 C. MORE','PI D. JADHAV','ASI E. KALE','HC/205 F. RAUT'],KAL={'IPC-BNS':['303(2) BNS','118(1), 352 BNS','281, 125(A) BNS','331(4), 305 BNS'],SLL:['3, 25 ARMS ACT','20(B) NDPS'],'दारूबंदी':['65(E) MPA','85(1) MPA'],AD:['194 BNSS']};
 const day=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
 const heads=t=>{const x=H.filter(h=>(h.t||h[0])===t).map(h=>h.h||h.n||h[1]);return x.length?x:['Theft']};
 for(let i=0;i<N;i++){const ps=pick(['BELA','BORI','MIDC']),t=pick(['IPC-BNS','IPC-BNS','IPC-BNS','SLL','दारूबंदी','AD']),age=Math.floor(Math.pow(rnd(),1.7)*700)+1,d=day(age),k=ps+t+d.slice(0,4);cnt[k]=(cnt[k]||0)+1;
  const closed=rnd()<.6,cc=!closed&&rnd()<.15;const o={id:'T'+i,ps,type:t,year:d.slice(0,4),crno:cnt[k],kalam:pick(KAL[t]),date:d,place:pick(['बाजार चौक','बस स्टँड','औद्योगिक क्षेत्र','गावठाण']),io:pick(IO),acc:'नमुना व्यक्ती '+(i%40),head:t==='AD'?'':pick(heads(t)),reason:closed?'':cc?'सी.सी. क्र. मिळणे बाकी':pick(['तपास सुरू','CA अहवाल बाकी','आरोपी अटक बाकी','PM अहवाल बाकी']),status:closed?'CLOSED':cc?'CC':'IO',csDate:cc||closed?day(Math.max(0,age-60)):'',closeDate:closed?day(Math.floor(rnd()*age)):'',closeType:closed?(t==='AD'?'मर्ग समरी':'कोर्ट केस (CC)'):'',closeCode:closed&&t!=='AD'?'CC':'',closeNo:closed?String(i):'',created:d+' 10:00:00',updated:day(Math.floor(rnd()*Math.min(age,60)))+' 12:00:00',updatedBy:'नमुना',accCount:'1'};
  sh.d.push(api.COLS.map(c=>o[c]??''));}
 api.cDel_('rows');}
const U=api.users_();U.SDPO={name:'नमुना SDPO',post:'',role:'SDPO',ps:'',on:1,v:1};U.SDPOV={name:'नमुना वाचक',post:'',role:'SDPOV',ps:'',on:1,v:1};U.BORI={name:'नमुना रायटर',post:'',role:'PS',ps:'BORI',on:1,v:1};const tok={};for(const id of Object.keys(U)){U[id].on=1;U[id].init='';}api.saveUsers_(U);const U2=api.users_();for(const id of Object.keys(U2))tok[id]=api.makeToken_(id,U2[id],90,true);
module.exports={api,seed,tok,users:Object.fromEntries(Object.entries(U2).map(([k,v])=>[k,v.role])),call:b=>api.doPost({postData:{contents:b}}).t};

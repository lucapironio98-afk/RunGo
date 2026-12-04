/* RunGo sito: fa le veci dell'app Android per la pagina. Nessuna registrazione di attività, il backup si legge soltanto. */
(function(){
const LS='rg_';
const mem={};
function lget(k){try{const v=localStorage.getItem(LS+k);if(v!==null)return v}catch(e){}return mem[k]||''}
function lset(k,v){mem[k]=v;try{v===''?localStorage.removeItem(LS+k):localStorage.setItem(LS+k,v)}catch(e){}}
/* le uscite con i punti GPS sono grandi: stanno in IndexedDB */
function db(){return new Promise((ok,no)=>{const r=indexedDB.open('rungo',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function store(mode,f){return db().then(d=>new Promise((ok,no)=>{const t=d.transaction('data',mode),q=f(t.objectStore('data'));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)}))}
let data={history:[],date:0},historyText='[]';
function useData(d){data=d||{history:[],date:0};historyText=JSON.stringify(data.history)}
/* impostazioni che sul sito restano quelle del browser */
const LOCAL=['pending','tour','props','route','mapstyle','gkey','gtype','type','saved','cvoice','home','gym_live'];
function list(t){try{const a=JSON.parse(t);return Array.isArray(a)?a:[]}catch(e){return[]}}
/* percorsi salvati: unione tra telefono e sito, rispettando quello che è stato tolto da una parte o dall'altra */
function mergeSaved(phone,here,before){
  const ids=l=>new Set(l.map(x=>x.id)),p=ids(phone),h=ids(here),b=new Set(before);
  return phone.filter(x=>!(b.has(x.id)&&!h.has(x.id))).concat(here.filter(x=>!p.has(x.id)&&!b.has(x.id)));
}
function importBackup(text){
  const o=JSON.parse(text);
  if(o.app!=='RunGo'||o.format!==1||!Array.isArray(o.history)||typeof o.prefs!=='object'||o.history.some(r=>typeof r.date!=='number'||!Array.isArray(r.points)))throw new Error('non è un backup');
  const value=k=>o.prefs[k]?String(o.prefs[k].v):'';
  list(lget('imported')).forEach(k=>lset('ui_'+k,''));
  const done=[];
  Object.keys(o.prefs).forEach(k=>{if(k.indexOf('ui_'))return;const n=k.slice(3);if(LOCAL.includes(n))return;lset('ui_'+n,value(k));done.push(n)});
  lset('imported',JSON.stringify(done));
  const phone=list(value('ui_saved'));
  lset('ui_saved',JSON.stringify(mergeSaved(phone,list(lget('ui_saved')),list(lget('savedbase')))));
  lset('savedbase',JSON.stringify(phone.map(x=>x.id)));
  if(value('key')&&!lget('ownkey'))lset('key',value('key'));
  useData({history:o.history.slice().sort((a,b)=>a.date-b.date),date:o.date||0});
  return store('readwrite',s=>s.put(data,'backup')).catch(()=>{});
}
function forget(){
  list(lget('imported')).forEach(k=>lset('ui_'+k,''));
  ['imported','savedbase','ui_saved','ui_props','ui_route','ui_home'].forEach(k=>lset(k,''));
  if(!lget('ownkey'))lset('key','');
  useData(null);return store('readwrite',s=>s.delete('backup')).catch(()=>{});
}
/* accesso Google: serve solo per scaricare il file di backup dalla cartella riservata a RunGo */
const clientId=()=>(window.RUNGO_CLIENT_ID||lget('client')).trim();
let gsi=null;
function loadGsi(){
  if(window.google&&google.accounts&&google.accounts.oauth2)return Promise.resolve();
  if(!gsi)gsi=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{gsi=null;s.remove();no()};document.head.appendChild(s)});
  return gsi;
}
function token(){return new Promise((ok,no)=>{
  const c=google.accounts.oauth2.initTokenClient({client_id:clientId(),scope:'https://www.googleapis.com/auth/drive.appdata',
    callback:r=>r.access_token&&google.accounts.oauth2.hasGrantedAllScopes(r,'https://www.googleapis.com/auth/drive.appdata')?ok(r.access_token):no('Google non ha dato il permesso di leggere il backup.'),
    error_callback:()=>no('Accesso annullato o finestra bloccata dal browser.')});
  c.requestAccessToken();
})}
async function drive(t,path){
  let r;try{r=await fetch('https://www.googleapis.com/drive/v3/files'+path,{headers:{Authorization:'Bearer '+t}})}catch(e){throw'Google Drive non raggiungibile, controlla la connessione.'}
  if(!r.ok){const m=await r.text();throw /accessNotConfigured|has not been used/.test(m)?'Nel progetto Google manca l\'attivazione di Google Drive API.':'Google Drive ha risposto con l\'errore '+r.status+'.'}
  return r.text();
}
async function sync(){
  if(!window.google){await loadGsi().catch(()=>{throw'Non riesco a caricare l\'accesso Google.'})}
  const t=await token();
  const f=JSON.parse(await drive(t,'?spaces=appDataFolder&orderBy=modifiedTime%20desc&fields=files(id)&q='+encodeURIComponent("name='rungo-backup.json'"))).files;
  if(!f.length)throw'Non trovo nessun backup: nell\'app, in Altro, accedi con Google.';
  const body=await drive(t,'/'+encodeURIComponent(f[0].id)+'?alt=media');
  try{await importBackup(body)}catch(e){throw'Il backup trovato non si può leggere.'}
}
/* posizione del browser */
let seq=0;
function locate(){
  const n=++seq,fail=()=>{if(n===seq)locationError('Posizione non disponibile: cerca la partenza o tieni premuto sulla mappa')};
  if(!navigator.geolocation){setTimeout(fail,0);return}
  navigator.geolocation.getCurrentPosition(p=>{if(n===seq)located(p.coords.latitude,p.coords.longitude,Math.round(p.coords.accuracy))},fail,{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
}
async function directions(reply,id,req){
  req.instructions=true;req.elevation=true;req.extra_info=['surface'];
  let status=0,body='';const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),30000);
  try{const r=await fetch('https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson',{method:'POST',signal:stop.signal,
    headers:{Authorization:lget('key'),'Content-Type':'application/json',Accept:'application/geo+json'},body:JSON.stringify(req)});status=r.status;body=await r.text()}catch(e){}
  clearTimeout(timer);window[reply](id,status,body);
}
/* ricerca di paesi e vie, con la stessa chiave dei percorsi */
async function geocode(text,near){
  const q='?size=6&text='+encodeURIComponent(text)+(near?'&focus.point.lat='+near[0].toFixed(3)+'&focus.point.lon='+near[1].toFixed(3):'');
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),15000);
  const ask=path=>fetch('https://api.heigit.org/pelias/v1/'+path+q,{signal:stop.signal,headers:{Authorization:lget('key')}});
  try{let r=await ask('autocomplete');if(r.status===404)r=await ask('search');
    return{status:r.status,features:r.ok?(await r.json()).features||[]:[]}}
  catch(e){return{status:0,features:[]}}finally{clearTimeout(timer)}
}
let route='',wake=null;
const nothing=()=>{};
window.Android={
  getPref:k=>{if(k==='tour')return'1';if(k==='pending'||k==='gkey')return'';return lget('ui_'+k)||(k==='mapstyle'?'light':'')},
  setPref:(k,v)=>lset('ui_'+k,String(v)),
  history:()=>historyText,delete:nothing,
  state:()=>'{"type":"run","active":false,"paused":false,"voice":false,"ms":0,"meters":0,"points":[],"count":0}',
  start:nothing,pause:nothing,resume:nothing,stop:()=>false,setVoice:nothing,
  getAuto:()=>false,setAuto:nothing,notificationsOn:()=>true,appSettings:nothing,
  route:()=>route,setRoute:j=>{route=j},clearRoute:()=>{route=''},
  locate,stopLocate:()=>{seq++},
  builtInKey:()=>false,getKey:()=>lget('key'),setKey:k=>{k=k.trim();lset('key',k);lset('ownkey',k?'1':'')},
  unlock:()=>setTimeout(()=>unlocked(true,true),0),
  requestRoute:(id,lat,lon,length,seed)=>directions('routeResult',id,{coordinates:[[lon,lat]],options:{round_trip:{length,points:3+seed%3,seed}}}),
  drawRoute:(id,points)=>{const c=JSON.parse(points);directions('drawResult',id,{coordinates:c,radiuses:c.map(()=>350)})},
  pickGpx:()=>{const f=document.createElement('input');f.type='file';f.accept='.gpx,application/gpx+xml,text/xml';
    f.onchange=()=>{const x=f.files[0];if(!x)return;if(x.size>5e6){gpxFail('Il file è troppo grande.');return}x.text().then(gpxLoaded,()=>gpxFail('Non riesco a leggere il file.'))};f.click()},
  say:t=>{const s=window.speechSynthesis;if(!s)return;s.cancel();if(t){const u=new SpeechSynthesisUtterance(t);u.lang='it-IT';s.speak(u)}},
  voiceSettings:()=>'{"voices":[],"name":"","pitch":1,"rate":1}',testVoice:nothing,
  circuit:nothing,
  buzz:nothing,restDone:nothing,
  keepOn:on=>{try{if(on&&navigator.wakeLock)navigator.wakeLock.request('screen').then(w=>wake=w,nothing);else if(!on&&wake){wake.release();wake=null}}catch(e){}},
  cloudInfo:()=>'{"account":"","state":"","last":0}',googleLogin:nothing,googleLogout:nothing,googleSwitch:nothing,syncNow:nothing,replaceBackup:nothing
};
window.Web={geocode,sync,forget,importBackup,mergeSaved,clientId,loadGsi,date:()=>data.date,count:()=>data.history.length,setClient:v=>lset('client',v.trim())};
store('readonly',s=>s.get('backup')).then(useData,()=>{}).then(()=>{
  const s=document.createElement('script');s.src='app.js';document.body.appendChild(s);
  if(clientId())loadGsi().catch(nothing);
});
})();

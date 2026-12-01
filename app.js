
const $=id=>document.getElementById(id);
const map=L.map('map',{zoomControl:false,maxZoom:19}).setView([46.0,13.0],11);
map.attributionControl.setPrefix(false);map.attributionControl.addAttribution('openrouteservice');
/* mappa di base: i nostri stili Notte e Chiara (dati OpenFreeMap) o Google con la propria chiave; OpenStreetMap di riserva */
let gState='off',gKey='',vecFail=false;
function mapChoice(){const s=Android.getPref('mapstyle')||'night';return s==='google'&&!Android.getPref('gkey')?'night':s}
const hasVector=()=>!vecFail&&!!(window.maplibregl&&L.maplibreGL);
const darkMap=()=>mapChoice()==='night'&&hasVector();
const routeColor=()=>darkMap()?'#c6f432':'#7b2ff7',trackColor=()=>darkMap()?'#ff7a1a':'#00a86b';
const MAPS={
  night:{bg:'#10161d',field:'#131b20',town:'#161e26',park:'#17301f',wood:'#1b3a25',water:'#143a5c',bank:'#1d4d78',case:'#0b0f14',road:'#323e4c',main:'#4d5a69',house:'#1f2832',path:'#8aa17c',rail:'#4a5461',text:'#a3aebb',big:'#d5dce3',halo:'#0d1218',wtext:'#74add9',ptext:'#7cc48a'},
  light:{bg:'#f2efe6',field:'#ebead9',town:'#ece6da',park:'#cde8b8',wood:'#b5dca0',water:'#9fd0f2',bank:'#79b6e0',case:'#cfc8b8',road:'#ffffff',main:'#ffe08a',house:'#ddd5c5',path:'#8a6a3f',rail:'#a79f94',text:'#454d57',big:'#20272f',halo:'#ffffff',wtext:'#276590',ptext:'#34702d'}};
function mapStyle(name){
  const c=MAPS[name],layers=[{id:'bg',type:'background',paint:{'background-color':c.bg}}];
  const add=(id,type,src,o)=>layers.push(Object.assign({id,type,source:'ofm','source-layer':src},o));
  const is=(k,...v)=>['match',['get',k],v,true,false],line=['==',['geometry-type'],'LineString'];
  const area=(id,src,color,filter)=>add(id,'fill',src,Object.assign({paint:{'fill-color':color}},filter?{filter}:{}));
  area('field','landcover',c.field,is('class','farmland'));
  area('town','landuse',c.town,is('class','residential','suburb','neighbourhood','industrial','commercial','retail'));
  area('park','park',c.park);
  area('green','landcover',c.park,is('class','grass','wetland'));
  area('sport','landuse',c.park,is('class','cemetery','pitch','playground','stadium'));
  area('wood','landcover',c.wood,is('class','wood'));
  add('bank','line','water',{paint:{'line-color':c.bank,'line-width':1.5}});
  area('water','water',c.water);
  const w=(a,b,d)=>['interpolate',['exponential',1.5],['zoom'],11,a,15,b,18,d];
  add('stream','line','waterway',{layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c.water,'line-width':['interpolate',['linear'],['zoom'],11,['match',['get','class'],'river',2,.5],18,['match',['get','class'],'river',16,['stream','canal'],8,3]]}});
  add('house','fill','building',{minzoom:14,paint:{'fill-color':c.house}});
  add('rail','line','transportation',{filter:['all',line,is('class','rail','transit')],paint:{'line-color':c.rail,'line-width':w(.6,1.5,3),'line-dasharray':[4,2]}});
  const kinds=[['service',is('class','service'),c.road,w(.3,2.5,9)],['minor',is('class','minor','busway'),c.road,w(.8,5,18)],['tertiary',is('class','tertiary','secondary'),c.road,w(1.4,7,22)],['main',is('class','primary','trunk','motorway'),c.main,w(2.2,9,26)]];
  const road=(id,filter,color,width)=>add(id,'line','transportation',{filter:['all',line,filter],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':width}});
  const wider={service:w(1,4,12),minor:w(1.6,7.5,22),tertiary:w(2.4,10,26),main:w(3.4,12.5,31)};
  kinds.forEach(k=>road(k[0]+'-case',k[1],c.case,wider[k[0]]));
  kinds.forEach(k=>road(k[0],k[1],k[2],k[3]));
  /* sentieri e strade bianche in evidenza: sono quelli che interessano a chi corre o cammina */
  add('track','line','transportation',{filter:['all',line,is('class','track')],minzoom:12,paint:{'line-color':c.path,'line-width':w(.8,2,5),'line-dasharray':[5,1.5]}});
  add('path','line','transportation',{filter:['all',line,is('class','path')],minzoom:13,paint:{'line-color':c.path,'line-width':w(.6,1.7,4),'line-dasharray':[2.5,2]}});
  const label=(id,src,color,size,o,font)=>add(id,'symbol',src,Object.assign({layout:Object.assign({'text-field':['get','name'],'text-font':['Noto Sans '+(font||'Regular')],'text-size':size},o.layout),paint:{'text-color':color,'text-halo-color':c.halo,'text-halo-width':1.5}},o.rest));
  const along={'symbol-placement':'line','text-max-angle':30};
  label('wname','waterway',c.wtext,11,{layout:along,rest:{minzoom:13}},'Italic');
  label('rname','transportation_name',c.text,['interpolate',['linear'],['zoom'],13,10,17,13],{layout:along,rest:{minzoom:13}});
  label('lake','water_name',c.wtext,12,{layout:{},rest:{}},'Italic');
  label('pname','park',c.ptext,12,{layout:{'text-max-width':7},rest:{minzoom:13,filter:['==',['geometry-type'],'Point']}},'Bold');
  label('hamlet','place',c.text,12,{layout:{},rest:{minzoom:12,filter:is('class','hamlet','suburb','neighbourhood','quarter','isolated_dwelling')}});
  label('city','place',c.big,['interpolate',['linear'],['zoom'],8,11,15,17],{layout:{'text-max-width':8},rest:{filter:is('class','city','town','village')}},'Bold');
  return{version:8,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',sources:{ofm:{type:'vector',url:'https://tiles.openfreemap.org/planet'}},layers};
}
const CREDITS='<a href="https://openmaptiles.org">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>';
function osm(){return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'})}
/* se il servizio o la grafica 3D non vanno si passa a OpenStreetMap, e si riprova quando torna la rete */
function vector(name){
  const layer=L.maplibreGL({style:mapStyle(name),fadeDuration:0,attribution:CREDITS});
  const add=layer.onAdd;
  layer.onAdd=function(m){
    try{add.call(this,m)}catch(e){setTimeout(noVector,0);return}
    let ready=false;const gl=this.getMaplibreMap();
    gl.once('load',()=>ready=true);gl.on('error',e=>{if(!ready&&!e.tile)setTimeout(noVector,0)});
  };
  const remove=layer.onRemove;layer.onRemove=function(m){if(this.getMaplibreMap())remove.call(this,m)};
  return layer;
}
function noVector(){if(vecFail)return;vecFail=true;redraw()}
window.addEventListener('online',()=>{if(vecFail){vecFail=false;redraw()}});
function base(m){
  if(m._base)m._base.remove();
  const s=mapChoice();
  m._base=s==='google'?(gState==='ok'?L.gridLayer.googleMutant({type:Android.getPref('gtype')||'roadmap',maxZoom:20}):osm())
    :hasVector()?vector(s):osm();
  m._base.addTo(m);if(m!==map)m.attributionControl.setPrefix(false);darkCredits();
}
function redraw(){base(map);if(dmap)base(dmap);paint()}
function darkCredits(){document.body.classList.toggle('night',darkMap())}
/* i colori di percorso e traccia seguono lo stile della mappa */
function paint(){
  if(typeof routeLine!=='undefined'&&routeLine)routeLine.setStyle({color:routeColor()});
  if(typeof trackLayer!=='undefined')trackLayer.eachLayer(l=>l.setStyle({color:trackColor()}));
  if(typeof pen!=='undefined'&&pen&&page==='routes')drawShow();
}
function saveMapStyle(){Android.setPref('mapstyle',$('mstyle').value);redraw();loadGoogle();mapCard()}
function mapCard(){$('mgoogle').disabled=!Android.getPref('gkey');$('mstyle').value=mapChoice()}
function gFail(t){gState='fail';redraw();msg(t);$('gstatus').textContent=t}
function loadGoogle(){
  const k=Android.getPref('gkey');
  if(!k||gState!=='off'||mapChoice()!=='google')return;
  gState='loading';gKey=k;
  window.gReady=()=>{if(gState!=='loading')return;gState='ok';redraw();$('gstatus').textContent='Mappa Google caricata.'};
  window.gm_authFailure=()=>gFail('Google ha rifiutato la chiave, uso OpenStreetMap');
  const s=document.createElement('script');
  s.src='https://maps.googleapis.com/maps/api/js?language=it&region=IT&callback=gReady&key='+encodeURIComponent(k);
  s.onerror=()=>{s.remove();gFail('Mappa Google non raggiungibile, uso OpenStreetMap');gState='off'};
  document.head.appendChild(s);
}
function saveGoogle(){
  if(!keysOpen)return;
  const k=$('gkey').value.trim(),changed=gState!=='off'&&k!==gKey;
  Android.setPref('gkey',k);if(k)Android.setPref('mapstyle','google');mapCard();redraw();
  $('gstatus').textContent=changed?'Salvata. Chiudi e riapri RunGo per applicare la modifica.':k?'Carico la mappa Google…':'Uso OpenStreetMap.';
  loadGoogle();
}
function saveType(){Android.setPref('gtype',$('gtype').value);redraw()}
let me=null,here=null,routeLine=null,trackLayer=L.layerGroup().addTo(map),segment=null,seen=0,was=false,lastPos=null,zoomFix=false,full=false,voiceOn=true,req=null,reqId=0,afterFix=false,stopArmed=0;
function dot(ll){here=ll;if(!me)me=L.circleMarker(ll,{radius:8,color:'#fff',weight:3,fillColor:'#2f80ed',fillOpacity:1}).addTo(map);else me.setLatLng(ll)}
function msg(t){$('msg').textContent=t;$('rmsg').textContent=t}
function locate(){msg('Cerco la posizione…');Android.locate()}
function located(a,b,acc){
  if(manual&&!was)return;
  dot([a,b]);if(pen){map.setView([a,b],Math.max(15,map.getZoom()));msg('');return}if(!routeLine)map.setView([a,b],acc>500?13:15);
  msg(acc>60?'Posizione approssimativa (circa '+(acc>=1000?(acc/1000).toFixed(1).replace('.',',')+' km':acc+' m')+'). Se è sbagliata, tieni premuto sulla mappa.':'');
  if(afterFix){afterFix=false;ask()}
}
/* partenza scelta a mano tenendo premuto sulla mappa */
let manual=null;
function clearManual(){if(manual){manual.remove();manual=null}}
map.on('contextmenu',e=>{
  if(was||pen)return;
  Android.stopLocate();afterFix=false;req=null;busy(false);
  if(routeLine)removeRoute();clearManual();
  here=[e.latlng.lat,e.latlng.lng];
  manual=L.circleMarker(here,{radius:11,color:'#10140a',weight:4,fillColor:'#c6f432',fillOpacity:1}).addTo(map);
  msg('Partenza scelta: tocca Genera in Percorsi');
});
function locationError(t){msg(t);afterFix=false;req=null;busy(false)}
function generate(){
  if(!Android.getKey()){tab('set');$('saved').textContent='Sblocca e inserisci prima la chiave.';return}
  req={target:parseFloat($('km').value)*1000,tries:0,found:[],spare:[],ratio:[],neterr:0};showingSaved=false;
  busy(true);msg('Cerco la posizione…');if(manual){ask()}else{afterFix=true;locate()}
}
function busy(b){$('gen').disabled=b}
function ask(){
  if(!req)return;msg(req.found.length?'Cerco altre proposte ('+req.found.length+' di 3)…':'Calcolo i percorsi…');req.tries++;req.id=++reqId;
  /* il servizio tende a sbagliare la lunghezza sempre nello stesso verso: correggo la richiesta */
  const r=req.ratio.slice().sort((a,b)=>a-b),k=r.length&&req.tries>2?Math.min(1.35,Math.max(.7,1/r[Math.floor(r.length/2)])):1;
  req.sent=Math.round(req.target*k);
  Android.requestRoute(req.id,here[0],here[1],req.sent,Math.floor(Math.random()*100000));
}
function routeResult(id,status,body){
  if(!req||id!==req.id)return;
  let p=null;try{if(status===200)p=parseRoute(JSON.parse(body).features[0])}catch(e){}
  if(p){
    req.ratio.push(p.meters/req.sent);
    const err=Math.abs(p.meters-req.target)/req.target;
    if(err<=.1&&!req.found.some(q=>similar(p,q,.7)))addProposal(p);else req.spare.push({p,err});
  }
  if(status===0)req.neterr++;
  const fatal=status===401||status===403||status===429||req.neterr>2;
  if(!fatal&&req.found.length<3&&req.tries<14){ask();return}
  /* un solo tocco deve dare 3 proposte: completo con le migliori scartate */
  req.spare.sort((a,b)=>a.err-b.err);
  [[.3,.7],[.3,.9],[.5,.97]].forEach(l=>req.spare.forEach(c=>{if(req.found.length<3&&c.err<=l[0]&&!req.found.some(q=>similar(c.p,q,l[1])))addProposal(c.p)}));
  if(!req.found.length&&req.spare.length)addProposal(req.spare[0].p);
  const n=req.found.length;req=null;busy(false);
  const why=status===401||status===403?'Chiave non valida, controlla in Impostazioni':status===429?'Limite di richieste raggiunto, riprova tra un minuto':status===0?'Servizio non raggiungibile, controlla la connessione':status!==200?'Percorso non disponibile (errore '+status+')':'';
  msg(n>=3?'':n?'Trovat'+(n>1?'i '+n+' percorsi':'o 1 percorso')+'. '+(why||'Prova a cambiare distanza o partenza.'):why||'Percorso non disponibile, riprova');
}
function metres(a,b){const x=(b[1]-a[1])*Math.cos(a[0]*Math.PI/180),y=b[0]-a[0];return Math.hypot(x,y)*111195}
function parseRoute(f){
  const raw=f.geometry.coordinates,coords=raw.map(c=>[c[1],c[0]]),steps=[],pr=f.properties;
  pr.segments.forEach(s=>s.steps.forEach(x=>steps.push({type:x.type,name:x.name||'',index:x.way_points[0]})));
  /* dislivello: somma delle salite, ignorando le oscillazioni sotto i 2 metri */
  let up=pr.ascent;
  if(up===undefined&&raw[0].length>2){let ref=raw[0][2];up=0;raw.forEach(c=>{if(c[2]>ref+2){up+=c[2]-ref;ref=c[2]}else if(c[2]<ref-2)ref=c[2]})}
  /* fondo: quota di strada pavimentata, esclusi i tratti senza informazione */
  let paved=null;const sv=pr.extras&&pr.extras.surface&&pr.extras.surface.values;
  if(sv){let all=0,ok=0,hard=0;sv.forEach(v=>{let d=0;for(let i=v[0];i<v[1];i++)d+=metres(coords[i],coords[i+1]);all+=d;if(v[2]){ok+=d;if([1,3,4,14,18].includes(v[2]))hard+=d}});
    if(all&&ok/all>=.5)paved=Math.round(hard/ok*100)}
  return {id:Date.now()+'-'+Math.floor(Math.random()*1e6),coords,steps,meters:pr.summary.distance,up:up===undefined?null:Math.round(up),paved,name:ringName(coords)};
}
function ringName(c){
  let a=0,b=0;c.forEach(p=>{a+=p[0];b+=p[1]});const dy=a/c.length-c[0][0],dx=(b/c.length-c[0][1])*Math.cos(c[0][0]*Math.PI/180);
  return 'Anello '+['est','nord-est','nord','nord-ovest','ovest','sud-ovest','sud','sud-est'][(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];
}
/* due proposte sono "uguali" se quasi tutti i punti di una stanno vicino all'altra */
function similar(a,b,limit){
  const pick=a.coords.filter((_,i)=>i%Math.max(1,Math.floor(a.coords.length/40))===0);
  const dense=[];b.coords.forEach((p,i)=>{if(!i){dense.push(p);return}const q=b.coords[i-1],n=Math.ceil(metres(q,p)/30)||1;for(let k=1;k<=n;k++)dense.push([q[0]+(p[0]-q[0])*k/n,q[1]+(p[1]-q[1])*k/n])});
  return pick.filter(p=>dense.some(q=>metres(p,q)<45)).length>pick.length*limit;
}
let props=[],sel=0,showingSaved=false,altLines=L.layerGroup().addTo(map);
function addProposal(p){
  const base=p.name;let n=2;while(req.found.some(q=>q.name===p.name))p.name=base+' '+n++;
  if(!req.found.length){props=req.found;req.found.push(p);choose(0)}else{req.found.push(p);keep();drawProps(false)}
}
function keep(){Android.setPref('props',JSON.stringify({list:props,sel}))}
/* la proposta selezionata diventa il percorso da seguire */
function choose(i){
  if(!props.length)return;sel=(i+props.length)%props.length;const p=props[sel];
  const data=JSON.stringify({coords:p.coords,steps:p.steps});Android.setRoute(data);Android.setPref('route',data);keep();
  if(routeLine)routeLine.remove();routeLine=L.polyline(p.coords,{color:routeColor(),weight:6,opacity:.85}).addTo(map);
  trackLayer.clearLayers();drawProps(true);
}
function drawProps(fit){
  altLines.clearLayers();
  props.forEach((p,i)=>{if(i!==sel&&!was)L.polyline(p.coords,{color:'#7d8894',weight:4,opacity:.7}).on('click',()=>choose(i)).addTo(altLines)});
  if(routeLine)routeLine.bringToFront();routeCard();if(fit)fitRoute();
}
function fitRoute(){
  if(!routeLine||$('run').hidden)return;const r=$('run').classList.contains('routes');
  map.fitBounds(routeLine.getBounds(),{paddingTopLeft:[24,r?$('rtop').offsetHeight+24:24],paddingBottomRight:[24,r&&!$('rcard').hidden?$('rcard').offsetHeight+30:24],animate:false});
}
function eta(p){
  const r=runs().filter(x=>x.type===sport&&x.meters>500),m=r.reduce((a,x)=>a+x.meters,0),t=r.reduce((a,x)=>a+x.ms,0);
  const perKm=m?t/m:(sport==='walk'?720:390);/* secondi per km */
  return Math.round((p.meters/1000*perKm+(p.up||0)*(sport==='walk'?.6:.4))/60);
}
function level(p){const k=p.meters/1000,s=(p.up||0)/k;return s<12&&k<=8?'Facile':s<25&&k<=15?'Medio':'Impegnativo'}
function saved_(){try{return JSON.parse(Android.getPref('saved'))||[]}catch(e){return[]}}
function routeCard(){
  const p=props[sel],n=saved_().length;$('rsn').textContent='Salvati'+(n?' ('+n+')':'');$('rsaved').className=showingSaved?'on':'';
  $('rcard').hidden=!p;$('run').classList.toggle('has',!!p);if(!p){placeLoc();return}
  $('rname').textContent=p.name;$('rsub').textContent=(showingSaved?'salvato ':'')+(sel+1)+'/'+props.length;
  $('rchips').innerHTML=['<em>'+level(p)+'</em>',km(p.meters)+' km'].concat(p.up===null?[]:['↗ '+p.up+' m'],['≈ '+eta(p)+' min']).join(' · ');
  $('rmore').textContent=p.paved===null?'Fondo non noto':p.paved+'% pavimentato';
  setTimeout(placeLoc,0);
  $('rstar').className=saved_().some(x=>x.id===p.id)?'on':'';
}
/* toccando il nome del percorso si vede anche il fondo */
function routeMore(){$('rmore').hidden=!$('rmore').hidden;placeLoc()}
function star(){
  const p=props[sel];if(!p)return;let s=saved_();const had=s.some(x=>x.id===p.id);
  s=had?s.filter(x=>x.id!==p.id):s.concat([p]).slice(-20);Android.setPref('saved',JSON.stringify(s));msg(had?'Tolto dai salvati':'Percorso salvato');routeCard();
}
function showSaved(){
  const s=saved_();if(!s.length){msg('Tocca il segnalibro su un percorso per salvarlo');return}
  req=null;afterFix=false;busy(false);Android.stopLocate();showingSaved=true;props=s.slice().reverse();msg('');choose(0);
}
function startRoute(){if(!props[sel])return;tab('run');begin(sport)}
function removeRoute(){Android.clearRoute();Android.setPref('route','');Android.setPref('props','');if(routeLine)routeLine.remove();routeLine=null;props=[];sel=0;showingSaved=false;altLines.clearLayers();routeCard();if(page==='run'&&!was)startPage();msg('')}
let swipeX=null;
function swipeStart(e){swipeX=e.touches[0].clientX}
function swipeEnd(e){if(swipeX===null)return;const d=e.changedTouches[0].clientX-swipeX;swipeX=null;if(Math.abs(d)>50&&props.length>1)choose(sel+(d<0?1:-1))}
/* percorso disegnato a mano: ogni tocco aggiunge un punto, openrouteservice li unisce lungo le strade */
let pen=null,drawLayer=L.layerGroup().addTo(map),drawId=0,drawArmed=false;
const MAXPTS=40;
function drawStart(){
  if(was)return;
  req=null;afterFix=false;busy(false);Android.stopLocate();msg('');
  pen={pts:[],legs:[],busy:0,done:null,note:''};drawArmed=false;
  if(routeLine)routeLine.remove();altLines.clearLayers();
  $('run').classList.add('drawing');if(here&&map.getZoom()<15)map.setView(here,15,{animate:false});drawShow();
}
function drawEnd(){pen=null;drawLayer.clearLayers();$('run').classList.remove('drawing')}
/* esce senza salvare e rimette sulla mappa quello che c'era */
function drawCancel(){drawEnd();if(routeLine)routeLine.addTo(map);drawProps(!!routeLine)}
function drawBack(){
  if(!pen)return;
  if(pen.done){const gpx=pen.done.gpx;pen.done=null;if(gpx)pen.pts=[],pen.legs=[];drawShow();return}
  if(pen.pts.length>1&&!drawArmed){drawArmed=true;$('dexit').textContent='Tocca ancora per uscire';return}
  drawCancel();
}
function drawn(){return pen.legs[pen.pts.length-1]||null}
function drawShow(){
  const d=pen,n=d.pts.length,p=d.done||drawn();drawArmed=false;
  drawLayer.clearLayers();
  if(p&&n!==1)L.polyline(p.coords,{color:routeColor(),weight:6,opacity:.9,interactive:false}).addTo(drawLayer);
  if(!(d.done&&d.done.gpx))d.pts.forEach((q,i)=>{if(i&&q===d.pts[0])return;L.marker(q,{interactive:false,keyboard:false,icon:L.divIcon({className:'',html:'<div class="pt'+(i?'':' first')+'">'+(i+1)+'</div>',iconSize:[28,28]})}).addTo(drawLayer)});
  $('dkm').textContent=p&&(d.done||n>1)?km(p.meters)+' km':'0 km';
  $('dinfo').textContent=d.done?(d.done.gpx?'da file GPX':isLoop()?'anello chiuso':'solo andata'):n?n+(n>1?' punti · segue le strade':' punto'):'disegna il percorso';
  $('dexit').textContent=d.done?(d.done.gpx?'‹ Indietro':'‹ Modifica punti'):'Esci';$('dundo').hidden=!!d.done||!n;
  $('dpoints').hidden=!!d.done;$('dsave').hidden=!d.done;
  $('dsub').textContent=d.busy?'Calcolo il percorso…':d.note||(isLoop()?'Anello chiuso, premi Fine':n?'Ogni tocco aggiunge un punto':'Il primo tocco è la partenza');
  $('dgpx').hidden=!!n;$('dloop').hidden=n<2||isLoop();$('dok').hidden=n<2;
  $('dloop').disabled=$('dok').disabled=$('dundo').disabled=!!d.busy;
  if(d.done){const x=d.done,chip=(t,c)=>'<span'+(c?' class="lime"':'')+'>'+t+'</span>';
    $('dchips').innerHTML=chip(km(x.meters)+' km',1)+chip('≈ '+eta(x)+' min')+(x.up===null?'':chip('↗ '+x.up+' m'))+(x.gpx?chip('senza svolte vocali'):'')}
  placeLoc();
}
function isLoop(){const p=pen.pts;return p.length>2&&p[p.length-1]===p[0]}
function drawAdd(q){
  if(!pen||pen.done||pen.busy||isLoop())return;
  pen.note='';
  if(pen.pts.length&&!Android.getKey()){pen.note='Serve la chiave openrouteservice: inseriscila in Altro.';drawShow();return}
  if(pen.pts.length>=MAXPTS){pen.note='Hai raggiunto il massimo di '+MAXPTS+' punti.';drawShow();return}
  pen.pts.push(q);
  if(pen.pts.length>1){pen.busy=++drawId;Android.drawRoute(pen.busy,JSON.stringify(pen.pts.map(x=>[x[1],x[0]])))}
  drawShow();
}
function drawResult(id,status,body){
  if(!pen||pen.busy!==id)return;pen.busy=0;
  let p=null;try{if(status===200)p=parseRoute(JSON.parse(body).features[0])}catch(e){}
  const closing=pen.closing;pen.closing=false;
  if(p){pen.legs[pen.pts.length-1]=p;if(closing){drawFinish();return}}
  else{pen.pts.pop();pen.note=status===401||status===403?'Chiave non valida, controlla in Altro.':status===429?'Troppe richieste, aspetta un minuto.':status===0?'Controlla la connessione e ritocca.':status===404?'Lì non trovo strade, tocca più vicino a una strada.':'Punto non aggiunto (errore '+status+'), riprova.'}
  drawShow();
}
function drawUndo(){if(!pen||pen.busy||!pen.pts.length)return;pen.legs.length=pen.pts.length-1;pen.pts.pop();pen.note='';drawShow()}
function drawLoop(){if(!pen||pen.busy||pen.pts.length<2||isLoop())return;const n=pen.pts.length;pen.closing=true;
  if(n>=MAXPTS){pen.note='Troppi punti per chiudere l\'anello, annullane uno.';drawShow();return}drawAdd(pen.pts[0])}
function drawName(){const used=saved_().map(x=>x.name);let n=1;while(used.indexOf('Il mio percorso '+n)>=0)n++;return'Il mio percorso '+n}
function drawFinish(){
  if(!pen||pen.busy)return;const p=drawn();if(!p||pen.pts.length<2)return;
  pen.done=p;$('dname').value=drawName();drawShow();fitDrawn();
}
function fitDrawn(){map.fitBounds(pen.done.coords,{paddingTopLeft:[24,$('dtop').offsetHeight+24],paddingBottomRight:[24,$('dcard').offsetHeight+30],animate:false})}
/* salva il percorso e lo mette tra quelli da seguire, con "Inizia" parte subito */
function drawUse(go){
  if(!pen||!pen.done)return;
  const p=Object.assign({},pen.done,{id:Date.now()+'-d',name:$('dname').value.trim()||drawName()});delete p.gpx;
  if(!go)Android.setPref('saved',JSON.stringify(saved_().concat([p]).slice(-20)));
  drawEnd();clearManual();showingSaved=!go;props=[p];sel=0;choose(0);msg(go?'':'Percorso salvato');
  if(go)startRoute();
}
function importGpx(){if(pen)Android.pickGpx()}
function gpxFail(t){if(pen){pen.note=t;drawShow()}}
function gpxLoaded(text){
  if(!pen)return;
  const x=new DOMParser().parseFromString(text,'application/xml');
  let list=x.getElementsByTagName('trkpt');if(!list.length)list=x.getElementsByTagName('rtept');
  let c=[];for(let i=0;i<list.length;i++){const a=parseFloat(list[i].getAttribute('lat')),b=parseFloat(list[i].getAttribute('lon')),e=list[i].getElementsByTagName('ele')[0];
    if(Math.abs(a)<=90&&Math.abs(b)<=180)c.push([a,b,e?parseFloat(e.textContent):NaN])}
  if(c.length<2){gpxFail('In questo file non trovo un percorso GPX.');return}
  let up=null,ref=null,meters=0;c.forEach(q=>{if(isNaN(q[2]))return;if(ref===null){ref=q[2];up=0}else if(q[2]>ref+2){up+=q[2]-ref;ref=q[2]}else if(q[2]<ref-2)ref=q[2]});
  if(c.length>3000){const k=Math.ceil(c.length/3000),last=c[c.length-1];c=c.filter((_,i)=>i%k===0);if(c[c.length-1]!==last)c.push(last)}
  const coords=c.map(q=>[q[0],q[1]]);for(let i=1;i<coords.length;i++)meters+=metres(coords[i-1],coords[i]);
  const tag=x.getElementsByTagName('name')[0],name=tag&&tag.textContent.trim().slice(0,40);
  pen.done={coords,steps:[],meters,up:up===null?null:Math.round(up),paved:null,gpx:true};pen.pts=[];pen.legs=[];pen.note='';
  $('dname').value=name||drawName();drawShow();fitDrawn();
}
map.on('click',e=>{if(pen&&page==='routes'&&!was)drawAdd([e.latlng.lat,e.latlng.lng])});

function km(m){return (m/1000).toFixed(2).replace('.',',')}
function clock(ms){const s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=String(s%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+x:m+':'+x}
function pace(sec){if(!sec||sec>1800)return'--';const s=Math.round(sec);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function draw(points){points.forEach(p=>{const ll=[p[0],p[1]];if(p[2]||!segment)segment=L.polyline([ll],{color:trackColor(),weight:5}).addTo(trackLayer);else segment.addLatLng(ll)})}
function poll(){
  const s=JSON.parse(Android.state(seen));
  voiceOn=s.voice;$('voice').innerHTML=voiceOn?'<svg class="i" viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14"/></svg>Voce sì':'<svg class="i" viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M23 9l-6 6M17 9l6 6"/></svg>Voce no';$('voice').className=voiceOn?'':'mute';
  if(s.active&&!was){if(tourAt>=0){tourClear();tourAt=-1}$('after').hidden=true;if(pen){drawEnd();if(routeLine)routeLine.addTo(map)}seen=0;trackLayer.clearLayers();segment=null;req=null;busy(false);altLines.clearLayers();msg('');$('offer').hidden=true;was=true;clearManual();lastPos=null;full=false;show('run');map.invalidateSize();restoreRoute();if(here&&!s.recovered){map.setView(here,16);zoomFix=false;setTimeout(()=>map.invalidateSize(),50)}else setTimeout(recenter,60);return poll()}
  if(!s.active&&was){was=false;seen=0;if(page==='run'){show('run');startPage()}else if(page==='home')home_()}
  $('live').hidden=!s.active;
  if(s.active&&$('run').classList.contains('routes'))tab('run');
  $('next').hidden=!s.active;viewButton();
  if(s.active){
    draw(s.points);seen=s.count;
    if(s.pos){lastPos=s.pos;dot(s.pos);if(full){}else if(zoomFix){zoomFix=false;map.setView(s.pos,16,{animate:false})}else map.panTo(s.pos,{animate:false})}
    $('d').textContent=km(s.meters);$('t').textContent=clock(s.ms);
    $('p').textContent=pace(s.pace||(s.meters>50?s.ms/s.meters:0));
    $('pz').textContent=s.paused?'Riprendi':'Pausa';$('pz').className=s.paused?'go':'';
    $('next').className=s.off||s.recovered||s.auto?'off':'';
    $('next').textContent=s.recovered?'Attività recuperata: Riprendi o Stop':s.paused?'In pausa':s.auto?'Pausa automatica':s.off?'Fuori percorso':!s.pos?'Attendo il segnale GPS…':s.next||(routeLine?'Segui il percorso':s.type==='walk'?'Camminata libera':'Corsa libera');
  }
}
/* ridisegna il percorso scelto: quello dell'attività in corso o l'ultimo generato */
function restoreRoute(){
  if(routeLine)return;
  let j=Android.route();
  if(!j&&!was){j=Android.getPref('route');if(j)Android.setRoute(j)}
  if(!j)return;
  routeLine=L.polyline(JSON.parse(j).coords,{color:routeColor(),weight:6,opacity:.75}).addTo(map);
  try{const k=JSON.parse(Android.getPref('props')),p=k.list[k.sel];if(p&&JSON.stringify({coords:p.coords,steps:p.steps})===j){props=k.list;sel=k.sel;drawProps(false)}}catch(e){}
}
/* durante l'attività: l'omino torna a seguirti, la mappa mostra tutto il circuito */
const MAPI='<svg class="i" viewBox="0 0 24 24"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/></svg>';
function viewButton(){
  const b=$('view'),show=was&&!!routeLine;b.hidden=!show;
  if(!show||b.dataset.full===String(full))return;
  b.dataset.full=String(full);b.innerHTML=full?WALK:MAPI;b.setAttribute('aria-label',full?'Seguimi':'Tutto il percorso');
}
function setFull(v){
  full=v&&!!routeLine;viewButton();
  if(full){zoomFix=false;map.fitBounds(routeLine.getBounds(),{padding:[30,30],animate:false})}
  else if(lastPos){zoomFix=false;map.setView(lastPos,16,{animate:false})}
  else recenter();
}
/* riporta la mappa dove serve: posizione durante l'attività, altrimenti il percorso */
function recenter(){
  if($('run').hidden)return;
  map.invalidateSize();
  if(was&&lastPos&&!(full&&routeLine)){map.setView(lastPos,Math.max(map.getZoom(),16),{animate:false});return}
  zoomFix=was;
  if(routeLine)fitRoute();
  else if(here)map.setView(here,16,{animate:false});
  else if(was)Android.locate();
}
function resumed(){full=false;poll();if(page==='home')home_();diaryAsk();setTimeout(recenter,150)}
function pauseResume(){const s=JSON.parse(Android.state(1e9));s.paused?Android.resume():Android.pause();poll()}
function stopRun(){
  if(Date.now()-stopArmed>3000){stopArmed=Date.now();$('st').textContent='Tocca ancora';setTimeout(()=>$('st').textContent='Stop',3000);return}
  stopArmed=0;$('st').textContent='Stop';const ok=Android.stop();poll();
  msg(ok?'Salvata nello storico':'Attività troppo breve, non salvata');$('offer').hidden=!ok;if(page==='run')$('start').scrollTop=0;
  if(ok){Android.setPref('pending',String(newest()[0].date));diaryAsk()}
}
function toggleVoice(){Android.setVoice(!voiceOn);poll()}
function saveKey(){if(!keysOpen)return;Android.setKey($('key').value);$('saved').textContent='Chiave salvata.'}
/* le chiavi si modificano solo dopo aver sbloccato con il blocco schermo del telefono */
let keysOpen=false;
const LOCK='<svg class="i" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>';
function mask(k){return k?'••••••••••••'+(k.length>8?k.slice(-4):''):''}
function renderKeys(){
  [['key',Android.getKey()],['gkey',Android.getPref('gkey')]].forEach(([id,k])=>{$(id).disabled=!keysOpen;$(id).value=keysOpen?k:mask(k)});
  $('ksave').disabled=$('gsave').disabled=!keysOpen;
  $('unlock').innerHTML=LOCK+(keysOpen?'Blocca di nuovo le chiavi':'Chiavi bloccate · tocca per sbloccare');
}
function toggleKeys(){if(keysOpen)lockKeys();else Android.unlock()}
function lockKeys(){if(!keysOpen)return;keysOpen=false;renderKeys()}
function unlocked(ok,secure){
  if(page!=='set')return;keysOpen=ok;renderKeys();
  $('saved').textContent=!ok?'Sblocco annullato.':secure?'':'Il telefono non ha un blocco schermo: impostalo per proteggere le chiavi.';
}
/* scarpe: elenco, scelte nel tempo (log) e correzioni sulle singole uscite (fix); i km si ricavano dallo storico */
const SHOE='<svg class="i" viewBox="0 0 24 24"><path d="M3 8l4-1 3 4 5 2 5 1c1.5.3 1.5 3 0 3H4c-1 0-1-1-1-2zM3 14h18M11 11l2-2M13.5 12.5l2-2"/></svg>';
const COLORS=['#c6f432','#5fd0ff','#ff7a45','#b68cff','#ffffff'],USES={run:['run'],walk:['walk'],both:['run','walk']};
function shoes(){let d={};try{d=JSON.parse(Android.getPref('shoes'))||{}}catch(e){}return{list:d.list||[],log:d.log||[],fix:d.fix||{}}}
function putShoes(d){Android.setPref('shoes',JSON.stringify(d))}
function esc(t){return String(t).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')}
function activeAt(d,type,time){let v='';d.log.forEach(e=>{if(e.t<=time)v=e[type]||''});return d.list.some(x=>x.id===v&&USES[x.use].indexOf(type)>=0)?v:''}
function active(d,type){return activeAt(d,type,Infinity)}
/* la data di un'uscita è quella di fine: vale la scelta in corso quando è partita */
function shoeOf(d,r){const f=d.fix[r.date];if(f!==undefined)return d.list.some(x=>x.id===f)?f:'';return activeAt(d,r.type||'run',r.date-r.ms)}
function shoeKm(d,x,all){return x.start+all.reduce((a,r)=>a+(shoeOf(d,r)===x.id?r.meters:0),0)/1000}
function wear(x,k){return k>=x.max?'full':k>=x.max*.85?'warn':''}
function wearText(x,k){return k>=x.max?'Da cambiare: hai superato i '+x.max+' km':k>=x.max*.85?'Quasi da cambiare: restano '+Math.ceil(x.max-k)+' km':''}
function setActive(d,types,id){const e={t:Date.now(),run:active(d,'run'),walk:active(d,'walk')};types.forEach(t=>e[t]=id);d.log.push(e)}
let ptab='data',profileFrom='set',shoeId='',shoeColor=COLORS[0],shoeFor='run',armedShoe=false;
function openProfile(t,from){ptab=t;profileFrom=from;tab('profile')}
function setPtab(t){ptab=t;profile_()}
function profileBack(){if(!$('sform').hidden){profile_();return}tab(profileFrom)}
function profileView(form){
  $('ptabs').hidden=form;$('pdata').hidden=form||ptab!=='data';$('pshoes').hidden=form||ptab!=='shoes';$('sform').hidden=!form;
  ['data','shoes'].forEach(k=>$('pt-'+k).className=k===ptab?'on':'');
  $('pback').textContent='‹ '+(form?'Profilo':{set:'Altro',run:'Avvia',home:'Home'}[profileFrom]);
  $('title').textContent=form?(shoeId?'Modifica scarpe':'Nuove scarpe'):'Profilo';$('profile').scrollTop=0;
}
function shoeList(){
  const d=shoes(),all=runs(),box=$('slist');
  box.innerHTML=d.list.length?'':'<div class="empty" style="margin:30px 0"><h3>Nessuna scarpa</h3><p>Aggiungi le tue: i chilometri di ogni uscita si sommano da soli.</p></div>';
  d.list.forEach(x=>{
    const k=shoeKm(d,x,all),types=USES[x.use],on=types.filter(t=>active(d,t)===x.id),w=wear(x,k),e=document.createElement('div');
    e.className='shoe'+(on.length?' use':'');
    e.innerHTML='<div class="head"><span class="badge sh" style="background:'+x.color+'">'+SHOE+'</span><div><b>'+esc(x.name)+'</b><p>'+{run:'Corsa',walk:'Camminata',both:'Corsa e camminata'}[x.use]+' · da '+new Date(x.since).toLocaleDateString('it-IT',{month:'long',year:'numeric'})+'</p></div>'
      +(on.length?'<span class="tag">In uso'+(on.length<types.length?': '+(on[0]==='run'?'corsa':'camminata'):'')+'</span>':'')+'</div><div class="kmn"><strong>'+Math.floor(k)+' km</strong><span>su '+x.max+' km</span></div><div class="bar"><i class="'+w+'" style="width:'+Math.min(100,k/x.max*100)+'%"></i></div>'
      +(w?'<p class="warnt">'+wearText(x,k)+'</p>':'')+'<div class="row">'+(on.length<types.length?'<button class="suse">Usa queste</button>':'')+'<button class="sedit">Modifica</button></div>';
    const u=e.querySelector('.suse');if(u)u.onclick=()=>{const n=shoes();setActive(n,types,x.id);putShoes(n);shoeList()};
    e.querySelector('.sedit').onclick=()=>editShoe(x.id);box.appendChild(e);
  });
}
function editShoe(id){
  const x=shoes().list.find(y=>y.id===id);shoeId=x?x.id:'';shoeColor=x?x.color:COLORS[shoes().list.length%COLORS.length];armedShoe=false;
  $('sn').value=x?x.name:'';$('sk').value=x?x.start:0;$('smax').value=x?x.max:700;$('smv').textContent=$('smax').value+' km';$('serr').textContent='';
  $('sdel').hidden=!x;$('sdel').textContent='Elimina queste scarpe';shoeUse(x?x.use:'run');shoeColors();profileView(true);
}
function shoeColors(){
  const box=$('scol');box.innerHTML='';
  COLORS.forEach((c,i)=>{const b=document.createElement('button');b.style.background=c;b.className=c===shoeColor?'on':'';b.setAttribute('aria-label',['Lime','Azzurro','Arancione','Viola','Bianco'][i]);b.onclick=()=>{shoeColor=c;shoeColors()};box.appendChild(b)});
}
function shoeUse(u){shoeFor=u;Object.keys(USES).forEach(k=>$('su-'+k).className=k===u?'on':'')}
function saveShoe(){
  const name=$('sn').value.trim(),start=parseFloat(String($('sk').value||0).replace(',','.'));
  if(!name||!(start>=0&&start<100000)){$('serr').textContent=name?'Controlla i km già fatti.':'Scrivi il modello delle scarpe.';$('serr').scrollIntoView();return}
  const d=shoes(),old=d.list.find(y=>y.id===shoeId),before={run:active(d,'run'),walk:active(d,'walk')};
  const x={id:old?old.id:'s'+Date.now(),name,color:shoeColor,start,max:+$('smax').value,use:shoeFor,since:old?old.since:Date.now()};
  if(old)d.list[d.list.indexOf(old)]=x;else d.list.push(x);
  /* se per un'attività non c'è ancora un paio scelto, usa questo */
  const free=USES[x.use].filter(t=>!before[t]);if(free.length)setActive(d,free,x.id);
  putShoes(d);shoeId='';profile_();
}
function deleteShoe(){
  if(!armedShoe){armedShoe=true;$('sdel').textContent='Tocca ancora per eliminare';return}
  const d=shoes();d.list=d.list.filter(y=>y.id!==shoeId);putShoes(d);shoeId='';profile_();
}
/* in Avvia e in Home compaiono le scarpe scelte */
function shoeBar(d,x,sub,from){
  const b=document.createElement('button');b.className='item sbar';
  b.innerHTML='<span class="badge sh" style="background:'+x.color+'">'+SHOE+'</span><span class="t"><b>'+esc(x.name)+'</b><p'+(sub.warn?' class="warnt"':'')+'>'+sub.text+'</p></span><span>'+(from==='run'?'Cambia':'›')+'</span>';
  b.onclick=()=>openProfile('shoes',from);return b;
}
function startShoes(){
  const d=shoes(),all=runs(),box=$('sshoes'),r=active(d,'run'),w=active(d,'walk');box.innerHTML='';
  d.list.filter(x=>x.id===r||x.id===w).sort(a=>a.id===r?-1:1).forEach(x=>{
    const k=shoeKm(d,x,all),type=r===w?'':x.id===r?'Corsa · ':'Camminata · ';
    box.appendChild(shoeBar(d,x,{warn:!!wear(x,k),text:type+Math.floor(k)+' km su '+x.max},'run'));
  });
}
function homeShoes(box,all){
  const d=shoes(),on=[active(d,'run'),active(d,'walk')];
  d.list.filter(x=>on.indexOf(x.id)>=0).forEach(x=>{const k=shoeKm(d,x,all);if(wear(x,k))box.insertBefore(shoeBar(d,x,{warn:true,text:wearText(x,k)},'home'),$('hgo'))});
}
/* nel dettaglio di un'uscita si può correggere il paio usato */
function detailShoe(r){
  const d=shoes(),type=r.type||'run',cur=shoeOf(d,r),list=d.list.filter(x=>x.id===cur||USES[x.use].indexOf(type)>=0);if(!list.length)return;
  const l=document.createElement('label');l.className='f';l.id='dshoe';l.textContent='Scarpe';const s=document.createElement('select');
  s.add(new Option('Nessuna',''));list.forEach(x=>s.add(new Option(x.name,x.id)));s.value=cur;
  s.onchange=()=>{const n=shoes();n.fix[r.date]=s.value;putShoes(n)};l.appendChild(s);$('dmap').before(l);
}

/* backup nella cartella riservata a RunGo su Google Drive */
function day(ms){return new Date(ms).toLocaleString('it-IT',{dateStyle:'long',timeStyle:'short'})}
function uscite(n){return n+(n===1?' uscita':' uscite')}
function cloud(){return JSON.parse(Android.cloudInfo())}
/* salvataggio automatico: qui si mostra solo a che punto è */
let gask=null,bnote='',outAnyway=false;
function summary(){
  const n=runs().length,s=shoes().list.length,l=[uscite(n)];
  if(fullName()||num('weight')||num('height')||num('pyear'))l.push('profilo');
  if(s)l.push(s===1?'1 scarpa':s+' scarpe');
  return l.join(', ');
}
function ago(ms){return Date.now()-ms<90000?'adesso':day(ms)}
function backupState(){
  const c=cloud(),on=!!c.account;let t='',s='',color='var(--lime)';
  if(!on){outAnyway=false;
    if(gask){t='Questo telefono ha dati di '+gask[0]+' non ancora salvati.';s='Passando a '+gask[1]+' andranno persi.';color='inherit'}
    else{t=bnote;s='Accedi: uscite, profilo, scarpe e percorsi si salvano e si ricaricano da soli.';color='inherit'}}
  else if(outAnyway){t='Non riesco a salvare gli ultimi dati.';s='Restano su questo telefono: se poi entri con un altro account vanno persi.';color='inherit'}
  else if(c.switching&&c.state==='waiting'){t='Carico i dati appena torna la rete';s='Finché non arrivano vedi ancora quelli dell\'account di prima.';color='inherit'}
  else if(c.state==='waiting'){t='Salvo appena torna la rete';s='I dati restano al sicuro sul telefono.';color='inherit'}
  else if(c.state==='error'){t=c.text;s='I dati restano sul telefono.';color='inherit'}
  else if(c.state==='broken'){t='Il backup su Google Drive è rovinato e non si legge.';s='Non lo sovrascrivo senza il tuo ok.';color='inherit'}
  else if(c.state==='busy')t='Sincronizzo…';
  else if(c.state==='loaded'){t='✓ Dati caricati: '+summary();s='Non devi fare altro.'}
  else if(c.last){t='✓ Tutto salvato · '+ago(c.last);s='Uscite, profilo, scarpe e percorsi si salvano da soli.'}
  else{t='Salvataggio non ancora fatto';color='inherit'}
  $('bmail').textContent=c.account;$('bmail').parentNode.hidden=!on;
  $('bstate').textContent=t;$('bstate').hidden=!t;$('bstate').style.color=color;$('bstate').style.fontWeight=700;
  $('bsub').textContent=s;$('bsub').hidden=!s;
  $('gout').hidden=on||!!gask;$('bask').hidden=on||!gask;if(gask)$('byes').textContent='Continua con il nuovo';
  $('bretry').hidden=!(on&&(c.state==='error'||c.state==='waiting'||(!c.state&&!c.last)));
  $('bkeep').hidden=!(on&&c.state==='broken'&&!c.switching);
  if(on&&c.state==='broken'&&c.switching){$('bsub').textContent='Vedi ancora i dati dell\'account di prima, non li copio in questo.';}
  $('glogout').hidden=!on;$('glogout').textContent=outAnyway?'Esci lo stesso':'Esci dall\'account';
}
function logOut(){bnote='';const a=outAnyway;outAnyway=false;Android.googleLogout(a)}
function logoutBlocked(){outAnyway=true;backupState()}
function askSwitch(from,to){gask=[from,to];backupState()}
function cloudDone(t){bnote=t;backupState()}
/* sono arrivati dati dall'account: si ridisegna quello che si vede */
function synced(switched){
  if(switched){removeRoute();Android.setPref('pending','');$('after').hidden=true;$('after').innerHTML=''}
  if(switched){Android.setPref('gym_live','');gv='days'}
  setType(Android.getPref('type')||'run');
  redraw();
  if(page==='gym'&&(switched||(document.activeElement||{}).tagName!=='INPUT'))gymRender();
  if(page==='det')tab('prog');
  else if(page==='home')home_();
  else if(page==='prog')progress_();
  else if(page==='profile')profile_();
  else if(page==='run'&&!was)startPage();
  else if(page==='routes'){if(!pen)routeCard()}
  else if(page==='set'){profileCard();mapCard();voices();renderKeys();$('auto').checked=Android.getAuto();$('gtype').value=Android.getPref('gtype')||'roadmap'}
  backupState();
}
/* profilo e calorie */
const FIELDS=['pname','psurname','pyear','height','weight'];
function num(k){const v=parseFloat(String(Android.getPref(k)||'').replace(',','.'));return v>0?v:0}
function person(){
  const y=num('pyear'),now=new Date().getFullYear(),age=y>1900&&y<now?now-y:0,w=num('weight'),h=num('height'),sex=Android.getPref('psex');
  /* metabolismo a riposo, formula di Mifflin-St Jeor */
  const rest=w&&h&&age?10*w+6.25*h-5*age+(sex==='m'?5:sex==='f'?-161:-78):0;
  return {w,h,age,sex,rest};
}
/* dispendio: equazioni ACSM per corsa e camminata, salita compresa, più il consumo a riposo */
function calories(r){
  const p=person();if(!p.w)return null;
  const walk=r.type==='walk',al=altitude(r),min=r.ms/60000;
  const active=((walk?.1:.2)*r.meters+(walk?1.8:.9)*(al?al.gain:0))*p.w*.005;
  return Math.round(active+(p.rest?p.rest/1440:3.5*p.w*.005)*min);
}
function kcal(l){return num('weight')?Math.round(l.reduce((a,r)=>a+calories(r),0))+'':'--'}
function fullName(){return [Android.getPref('pname'),Android.getPref('psurname')].filter(x=>x).join(' ')}
function profileCard(){
  const n=fullName(),p=person();
  $('pfull').textContent=n||'Il tuo profilo';
  $('pav').textContent=n?n.split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase():'?';
  $('psum').textContent=[p.age?p.age+' anni':'',p.w?String(p.w).replace('.',',')+' kg':'',p.h?p.h+' cm':''].filter(x=>x).join(', ')||'Inserisci i tuoi dati';
}
function profileValues(){
  const p=person();['m','f'].forEach(k=>$('sx-'+k).className=p.sex===k?'on':'');
  $('pvals').innerHTML=card(p.age?p.age:'--','anni')+card(p.rest?Math.round(p.rest):'--','kcal al giorno a riposo')+card(p.age?Math.round(208-.7*p.age):'--','battiti massimi stimati');
}
function profile_(){FIELDS.forEach(k=>$(k).value=Android.getPref(k));profileValues();profileView(false);if(ptab==='shoes')shoeList()}
function saveProfile(){FIELDS.forEach(k=>Android.setPref(k,$(k).value.trim()));profileValues()}
function setSex(k){Android.setPref('psex',Android.getPref('psex')===k?'':k);profileValues()}
function voices(){
  const v=JSON.parse(Android.voiceSettings()),s=$('vname');
  s.innerHTML='<option value="">Predefinita</option>';
  (v.voices||[]).forEach((x,i)=>s.add(new Option('Voce '+(i+1)+(x.online?' (online)':' (offline)'),x.name)));
  s.value=v.name||'';if(s.selectedIndex<0)s.selectedIndex=0;
  $('vpitch').value=v.pitch;$('vrate').value=v.rate;
}
function tryVoice(){Android.testVoice($('vname').value,parseFloat($('vpitch').value),parseFloat($('vrate').value))}
let page='home',detFrom='prog';
/* quali parti sono visibili: la mappa serve in Percorsi e durante l'attività */
function show(n){
  page=n;const live=n==='run'&&was;
  $('run').hidden=!(live||n==='routes');$('start').hidden=!(n==='run'&&!was);
  if(n!=='set')lockKeys();
  ['home','prog','det','set','profile','gym'].forEach(x=>$(x).hidden=x!==n);
  const cur=n==='det'?detFrom:n==='profile'?profileFrom:n==='gym'?'run':n;['home','routes','run','prog','set'].forEach(x=>$('n-'+x).className=x===cur?'on':'');
  $('run').classList.toggle('routes',n==='routes');document.querySelector('header').hidden=n==='routes';
  $('title').innerHTML={run:live?'Run<span>Go</span>':'Avvia',prog:'Progressi',det:'Attività',set:'Altro',profile:'Profilo',gym:'Palestra'}[n]||'Run<span>Go</span>';
  $('voice').hidden=n!=='run';gymAwake();placeLoc();
}
function tab(n){
  if(n==='hist'){sub='hist';n='prog'}
  if(n==='routes'&&was)n='run';
  show(n);
  if(n!=='routes')altLines.clearLayers();
  if(n==='home')home_();
  if(n==='run'&&!was)startPage();
  if(n==='routes'){if(pen)setTimeout(()=>{map.invalidateSize();drawShow()},50);else{drawProps(false);setTimeout(()=>{map.invalidateSize();placeLoc();if(routeLine)fitRoute();else if(here)map.setView(here,15,{animate:false});else locate()},50)}}
  if(n==='prog')progress_();if(n==='set'){$('nstate').textContent=Android.notificationsOn()?'Attive. Durante un\'attività vedi chilometri e tempo anche a schermo bloccato.':'Disattivate: attivale per vedere l\'attività nella barra in alto e nel blocco schermo.';$('auto').checked=Android.getAuto();profileCard();mapCard();$('gtype').value=Android.getPref('gtype')||'roadmap'}
  if(n==='set'){voices();renderKeys();$('saved').textContent='';outAnyway=false;backupState()}
  if(n==='profile')profile_();
  if(n==='run'&&was)setTimeout(recenter,50);
  if(n!=='det')$(n==='routes'?'run':n==='run'?(was?'run':'start'):n).scrollTop=0;
}
function kind(r){return r.type==='walk'?'Camminata':'Corsa'}
function when(r){return new Date(r.date).toLocaleString('it-IT',{dateStyle:'medium',timeStyle:'short'})}
function runs(){return JSON.parse(Android.history())}
const BOLT='<svg class="i" viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>';
const WALK='<svg class="i" viewBox="0 0 24 24"><circle cx="13" cy="4" r="2"/><path d="M12 8l-2 6 4 3 1 5M10 14l-3 7M12 9l3 3 3 1M11 9l-4 2v3"/></svg>';
/* tutorial: benvenuto e poi un passo per schermata, con la parte spiegata illuminata */
const builtIn=()=>!!(Android.builtInKey&&Android.builtInKey());
const TOUR=[
  ['home','#n-home,#n-set','Il menu','Qui in basso trovi tutto: Home, Percorsi, Avvia, Progressi e Altro.'],
  ['routes','#rtop','Percorsi su misura','Scegli la distanza e genera 3 giri che partono e tornano dove sei.'],
  ['routes','#mdraw','Disegna il tuo','Con la matita tocchi la mappa punto per punto, oppure importi un file GPX.'],
  ['run','#start .card.act','Avvia l\'uscita','Premi Inizio e metti il telefono in tasca. In alto attivi o spegni la voce.'],
  ['prog','#subs','I tuoi progressi','Andamento, storico con il diario e record personali.'],
  ['set','#pcard','Il tuo profilo','Inserisci peso e dati per le calorie, e aggiungi le scarpe per contarne i km.']];
let tourAt=-1,tourTimer=0;
function tourClear(){clearInterval(tourTimer);['tw','ts','tb','tshield'].forEach(i=>{const e=$(i);if(e)e.remove()})}
function tourEnd(){tourClear();tourAt=-1;Android.setPref('tour','1');tab('home')}
function tourStart(){if(was)return;if(pen)drawEnd();tourShow(0)}
/* 0 è il benvenuto, poi i passi da 1 */
function tourShow(n){
  tourClear();if(n>TOUR.length){tourEnd();return}tourAt=n;
  if(!n){
    tab('home');
    const li=(i,t)=>'<li><i>'+i+'</i>'+t+'</li>',icon=k=>$('n-'+k).querySelector('svg').outerHTML;
    document.body.insertAdjacentHTML('beforeend','<div id="tw" role="dialog" aria-modal="true"><div class="logo">Run<span>Go</span></div><p>Corsa e camminata, con percorsi creati per te.</p><ul>'+li(icon('routes'),'Giri ad anello della distanza che vuoi')+li(BOLT,'Registri l\'uscita, con voce e blocco schermo')+li(icon('prog'),'Progressi, diario e scarpe')+'</ul><button class="go" onclick="tourShow(1)">Fai il giro dell\'app</button><button class="sk" onclick="tourEnd()">Salta</button></div>');
    return;
  }
  const s=TOUR[n-1];tab(s[0]);
  const text=s[3]+(n===2&&!builtIn()?' Serve una chiave gratuita, si inserisce in Altro.':'');
  document.body.insertAdjacentHTML('beforeend','<div id="tshield"></div><div id="ts"></div><div id="tb" role="dialog" aria-modal="true"><h3>'+s[2]+'</h3><p>'+text+'</p><div class="f"><div class="dots">'+TOUR.map((x,i)=>'<i'+(i===n-1?' class="on"':'')+'></i>').join('')+'</div><button class="sk" onclick="tourEnd()">Salta</button><button class="go" onclick="tourShow('+(n+1)+')">'+(n===TOUR.length?'Inizia':'Avanti')+'</button></div></div>');
  tourPlace();tourTimer=setInterval(tourPlace,150);
}
/* la schermata sotto può ancora muoversi (mappa, posizione): l'illuminazione la segue */
function tourPlace(){
  const q=$('tb'),ring=$('ts');if(!q||!ring)return;
  const rs=TOUR[tourAt-1][1].split(',').map(x=>document.querySelector(x).getBoundingClientRect());
  const l=Math.max(3,Math.min(...rs.map(r=>r.left))-6),t=Math.max(3,Math.min(...rs.map(r=>r.top))-6),r=Math.min(innerWidth-3,Math.max(...rs.map(r=>r.right))+6),b=Math.min(innerHeight-3,Math.max(...rs.map(r=>r.bottom))+6);
  Object.assign(ring.style,{left:l+'px',top:t+'px',width:(r-l-6)+'px',height:(b-t-6)+'px'});
  const h=q.offsetHeight;q.style.top=(innerHeight-b>h+16?b+12:t>h+16?t-h-12:innerHeight-h-12)+'px';
}
/* solo a chi apre l'app per la prima volta, chi la usa già la ritrova in Altro */
function tourFirst(){
  if(was||Android.getPref('tour'))return;
  if(runs().length||Android.getPref('weight')||Android.getPref('saved')||(!builtIn()&&Android.getKey())){Android.setPref('tour','1');return}
  tourStart();
}
/* diario: nome, sensazione (obbligatoria dopo lo Stop) e nota, indicizzati con la data dell'uscita */
const FEEL=[['Facile','#5fd0ff'],['Bene','#c6f432'],['Dura','#ffb224'],['Durissima','#ff4d57']];
function diary(){try{return JSON.parse(Android.getPref('diary'))||{}}catch(e){return{}}}
function putDiary(date,x){const d=diary();if(x)d[date]=x;else delete d[date];Android.setPref('diary',JSON.stringify(d))}
function defName(r){const h=new Date(r.date-r.ms).getHours();return kind(r)+(h<5||h>=18?' serale':h<12?' del mattino':' del pomeriggio')}
/* campi del diario dentro box; changed() a ogni modifica di x */
function diaryFields(box,x,r,changed){
  box.insertAdjacentHTML('beforeend','<label class="f">Nome<input type="text" class="dyname" maxlength="40" autocomplete="off"></label><label class="f" style="margin:0">Come ti sei sentito?</label><div class="feel">'+FEEL.map(f=>'<button><i style="background:'+f[1]+'"></i>'+f[0]+'</button>').join('')+'</div><label class="f">Nota (facoltativa)<textarea rows="3" maxlength="600" placeholder="Meteo, fastidi, sensazioni.."></textarea></label>');
  const n=box.querySelector('.dyname'),t=box.querySelector('textarea'),b=box.querySelectorAll('.feel button');
  n.value=x.name||'';n.placeholder=defName(r);t.value=x.note||'';
  const mark=()=>b.forEach((e,i)=>{e.className=x.feel===i?'on':'';e.setAttribute('aria-pressed',x.feel===i)});mark();
  b.forEach((e,i)=>e.onclick=()=>{x.feel=i;mark();changed()});
  n.oninput=()=>{x.name=n.value.trim();changed()};t.oninput=()=>{x.note=t.value.trim();changed()};
}
/* dopo lo Stop la scheda resta finché non si sceglie come è andata, anche riaprendo l'app */
function diaryAsk(){
  const date=Android.getPref('pending'),box=$('after');if(!date||was){box.hidden=true;return}
  const r=runs().find(x=>String(x.date)===date);if(!r){Android.setPref('pending','');box.hidden=true;return}
  if(!box.hidden)return;
  const x=Object.assign({name:defName(r)},diary()[date]);
  box.innerHTML='<div class="card"><h2>Com\'è andata?</h2><p class="mini" style="margin-bottom:12px">'+kind(r)+' salvata: '+km(r.meters)+' km in '+clock(r.ms)+'</p></div>';
  const c=box.firstChild;
  diaryFields(c,x,r,()=>{$('dysave').disabled=x.feel===undefined});
  c.insertAdjacentHTML('beforeend','<button class="go big" id="dysave">Salva nel diario</button><p class="mini" id="dyhint" style="text-align:center;margin-top:8px">Scegli come ti sei sentito per salvare.</p>');
  const ok=$('dysave'),hint=()=>{ok.disabled=x.feel===undefined;$('dyhint').hidden=!ok.disabled};
  c.querySelectorAll('.feel button').forEach(e=>e.addEventListener('click',hint));hint();
  ok.onclick=()=>{if(x.feel===undefined)return;x.name=x.name||defName(r);putDiary(date,x);Android.setPref('pending','');box.hidden=true;box.innerHTML='';if(page==='home')home_();if(page==='run'&&!was)startPage();if(page==='prog')progress_()};
  box.hidden=false;box.scrollTop=0;
}
function detailDiary(r){
  const c=document.createElement('div');c.className='card';c.id='ddiary';c.style.marginTop='12px';c.innerHTML='<h3 style="margin:0 0 12px">Diario</h3>';
  const x=Object.assign({},diary()[r.date]);diaryFields(c,x,r,()=>putDiary(r.date,x.name||x.note||x.feel!==undefined?x:null));$('dmap').before(c);
}
function item(r){
  const e=document.createElement('div');e.className='item';
  const x=diary()[r.date]||{},f=FEEL[x.feel],mood=f?'<span class="mood" style="background:'+f[1]+'"></span>'+f[0]+' · ':'';
  const title=x.name?'<b class="named">'+esc(x.name)+'</b><p>'+mood+km(r.meters)+' km, '+when(r)+'</p>':'<b>'+km(r.meters)+' km</b><p>'+mood+kind(r)+', '+when(r)+'</p>';
  e.innerHTML='<span class="badge '+(r.type||'run')+'">'+(r.type==='walk'?WALK:BOLT)+'</span><div class="t">'+title+'<p>'+clock(r.ms)+', passo '+pace(r.ms/r.meters)+' /km</p>'+(x.note?'<p class="note">'+esc(x.note)+'</p>':'')+'</div><span>›</span>';
  e.onclick=()=>detail(r);return e;
}
function newest(){return runs().sort((a,b)=>b.date-a.date)}
function history_(){
  const box=$('hist'),list=newest().concat(gym().log).sort((a,b)=>b.date-a.date);box.innerHTML=list.length?'':'<div class="empty"><h3>Nessuna attività</h3><p>La tua prima uscita comparirà qui.</p></div>';
  list.forEach(r=>box.appendChild(r.day?gymItem(r):item(r)));
}
/* [metri, millisecondi] di ogni punto; vuoto per le uscite salvate con le versioni precedenti */
function series(r){const p=r.points.filter(x=>x.length>4).map(x=>[x[4],x[3]]);return p.length>1?[[0,0]].concat(p):[]}
function timeAt(s,m){for(let i=1;i<s.length;i++)if(s[i][0]>=m){const a=s[i-1],b=s[i];return b[0]===a[0]?b[1]:a[1]+(b[1]-a[1])*(m-a[0])/(b[0]-a[0])}return s[s.length-1][1]}
function splits(r){
  const s=series(r),out=[];if(!s.length)return out;const total=s[s.length-1][0];let prev=0;
  for(let m=1000;m<total+999;m+=1000){const end=Math.min(m,total),len=end-(m-1000);if(len<50)break;const t=timeAt(s,end);out.push({label:len>=999?String(m/1000):km(len)+' km',ms:t-prev,pace:(t-prev)/len});prev=t}
  return out;
}
function bestTime(r,d){
  const s=series(r);if(!s.length||s[s.length-1][0]<d)return null;let best=Infinity,j=1;
  for(let i=0;i<s.length;i++){const goal=s[i][0]+d;while(j<s.length&&s[j][0]<goal)j++;if(j>=s.length)break;
    const a=s[j-1],b=s[j],t=b[0]===a[0]?b[1]:a[1]+(b[1]-a[1])*(goal-a[0])/(b[0]-a[0]);best=Math.min(best,t-s[i][1])}
  return isFinite(best)?best:null;
}
function altitude(r){
  const raw=r.points.filter(x=>x.length>5&&x[5]!==null).map(x=>[x[4],x[5]]);if(raw.length<10)return null;
  const smooth=raw.map((x,i)=>{const w=raw.slice(Math.max(0,i-7),i+8);return[x[0],w.reduce((a,b)=>a+b[1],0)/w.length]});
  let gain=0,ref=smooth[0][1];smooth.forEach(x=>{if(x[1]-ref>=3){gain+=x[1]-ref;ref=x[1]}else if(ref-x[1]>=3)ref=x[1]});
  return{gain,data:smooth};
}
let charts=[];
function chart(data,fmt,invert){
  const W=340,H=140,xs=data.map(d=>d[0]),ys=data.map(d=>d[1]),x0=Math.min(...xs),x1=Math.max(...xs);let y0=Math.min(...ys),y1=Math.max(...ys);
  if(y1-y0<10){const c=(y0+y1)/2;y0=c-5;y1=c+5}
  const px=d=>10+(d[0]-x0)/(x1-x0||1)*(W-20),py=d=>{const f=(d[1]-y0)/(y1-y0);return 24+(invert?f:1-f)*(H-48)};
  const pts=data.map(d=>px(d).toFixed(1)+','+py(d).toFixed(1)).join(' '),n=charts.push({data,fmt,px,py,x0,x1,W})-1;
  return'<div class="tip">Tocca il grafico per i valori</div><svg class="chart" data-c="'+n+'" viewBox="0 0 '+W+' '+H+'"><polygon points="10,'+(H-24)+' '+pts+' '+(W-10)+','+(H-24)+'" fill="#c6f432" opacity=".14"/><polyline points="'+pts+'" fill="none" stroke="#c6f432" stroke-width="2.5" stroke-linejoin="round"/><line y1="20" y2="'+(H-22)+'" stroke="#fff" opacity="0"/><circle r="4.5" fill="#fff" opacity="0"/><text x="10" y="15">'+fmt(invert?y0:y1)+'</text><text x="10" y="'+(H-7)+'">'+fmt(invert?y1:y0)+'</text></svg>';
}
function bindCharts(box){
  box.querySelectorAll('svg[data-c]').forEach(svg=>{
    const c=charts[svg.dataset.c],line=svg.querySelector('line'),dotc=svg.querySelector('circle');
    const show=e=>{const b=svg.getBoundingClientRect(),m=c.x0+Math.max(0,Math.min(1,((e.clientX-b.left)/b.width*c.W-10)/(c.W-20)))*(c.x1-c.x0);
      let best=c.data[0];c.data.forEach(d=>{if(Math.abs(d[0]-m)<Math.abs(best[0]-m))best=d});
      const x=c.px(best);line.setAttribute('x1',x);line.setAttribute('x2',x);dotc.setAttribute('cx',x);dotc.setAttribute('cy',c.py(best));
      line.setAttribute('opacity',.35);dotc.setAttribute('opacity',1);svg.previousElementSibling.textContent='Km '+km(best[0])+': '+c.fmt(best[1])};
    svg.addEventListener('pointerdown',show);svg.addEventListener('pointermove',show);
  });
}
function card(v,l){return'<div><b>'+v+'</b><small>'+l+'</small></div>'}
let dmap=null;
function detail(r){
  detFrom=page==='home'?'home':page==='det'?detFrom:'prog';tab('det');charts=[];const box=$('det'),sp=splits(r),al=altitude(r);
  const cal=calories(r);
  let h='<div class="row"><button id="back">‹ Indietro</button><button id="del">Elimina</button></div><h3>'+kind(r)+'</h3><p>'+when(r)+'</p><div id="dmap"></div><div class="grid">'
   +card(km(r.meters)+' km','distanza')+card(clock(r.ms),'tempo, pause escluse')+card(pace(r.ms/r.meters),'passo medio /km')+card((r.meters/r.ms*3600).toFixed(1).replace('.',','),'km/h medi')
   +card(al?Math.round(al.gain)+' m':'--','dislivello positivo, stima GPS')+card(cal===null?'--':cal+' kcal',cal===null?'completa il profilo':'calorie stimate')+'</div>';
  if(sp.length){
    h+='<h3>Parziali</h3><table><tr><th>Km</th><th>Tempo</th><th>Passo /km</th></tr>'+sp.map(x=>'<tr><td>'+x.label+'</td><td>'+clock(x.ms)+'</td><td>'+pace(x.pace)+'</td></tr>').join('')+'</table>';
    const s=series(r),pc=[],total=s[s.length-1][0],win=Math.min(200,total/3);
    for(let m=win;m<=total;m+=Math.max(25,total/150))pc.push([m,(timeAt(s,m)-timeAt(s,m-win))/win]);
    if(pc.length>2)h+='<h3>Passo</h3><p><small>Più in alto significa più veloce</small></p>'+chart(pc,v=>pace(v)+' /km',true);
  }else h+='<p>Parziali e grafici sono disponibili per le uscite registrate da questa versione.</p>';
  if(al)h+='<h3>Altitudine</h3>'+chart(al.data,v=>Math.round(v)+' m',false);
  box.innerHTML=h;box.scrollTop=0;bindCharts(box);detailShoe(r);detailDiary(r);
  if(dmap)dmap.remove();dmap=L.map('dmap',{zoomControl:false,maxZoom:19});
  base(dmap);
  let seg=null;r.points.forEach(p=>{if(p[2]||!seg)seg=L.polyline([[p[0],p[1]]],{color:trackColor(),weight:5}).addTo(dmap);else seg.addLatLng([p[0],p[1]])});
  dmap.fitBounds(r.points.map(p=>[p[0],p[1]]),{padding:[16,16]});
  $('back').onclick=()=>tab(detFrom);
  let armed=false;$('del').onclick=()=>{if(!armed){armed=true;$('del').textContent='Tocca ancora per eliminare';return}Android.delete(String(r.date));putDiary(r.date,null);if(Android.getPref('pending')===String(r.date))Android.setPref('pending','');tab(detFrom)};
}
function monday(d){const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-(x.getDay()+6)%7);return x}
function sum(l){return l.reduce((a,r)=>({m:a.m+r.meters,t:a.t+r.ms,n:a.n+1}),{m:0,t:0,n:0})}
const FIRE='<svg class="i" viewBox="0 0 24 24"><path d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 3 3 5 2-2 2-6 1-10z"/></svg>';
function it(n,d){return n.toFixed(d===undefined?1:d).replace('.',',')}
function plus(d,n){const x=new Date(d);x.setDate(x.getDate()+n);return x}
function between(l,a,b){return l.filter(r=>r.date>=a.getTime()&&r.date<b.getTime())}
/* settimane consecutive con almeno un'uscita; quella in corso non interrompe la serie finché non è finita */
function streak(l,now){
  const w=new Set(l.map(r=>monday(r.date).getTime())),wk=monday(now),done=w.has(wk.getTime());
  let n=0,d=done?wk:plus(wk,-7);while(w.has(d.getTime())){n++;d=plus(d,-7)}
  return {n,done};
}
function avg(x){return x.m>50?pace(x.t/x.m):'--'}
function stat3(v){return '<div class="stat3">'+v.map(x=>'<div><small>'+x[0]+'</small><b>'+x[1]+'</b></div>').join('')+'</div>'}
function goalBar(meters,goal,label){
  const pct=Math.min(100,meters/10/goal);
  return '<div class="goalrow"><div class="bar"><i style="width:'+pct+'%"></i></div><p class="mini">'+(label?label+': ':'')+km(meters)+' di '+String(goal).replace('.',',')+' km di obiettivo'+(pct>=100?', raggiunto':'')+'</p></div>';
}
function home_(){
  const box=$('home'),all=newest(),now=new Date(),wk=monday(now),st=streak(all,now),week=between(all,wk,plus(wk,7)),w=sum(week);
  const hint=!st.n?'Esci questa settimana per iniziare la serie.':st.done?'Questa settimana è fatta, continua così.':'Esci questa settimana e arrivi a '+(st.n+1)+'.';
  let h='<div class="card streak"><div class="flame'+(st.n?'':' zero')+'">'+FIRE+'<b id="streak">'+st.n+'</b></div><div><h3>'+(st.n===1?'settimana':'settimane')+' di fila</h3><p>'+hint+'</p></div></div>';
  h+='<div class="days">'+['L','M','M','G','V','S','D'].map((l,i)=>{const d=plus(wk,i),c=[between(week,d,plus(d,1)).length?'x':'',d.toDateString()===now.toDateString()?'today':''].join(' ').trim();return '<span'+(c?' class="'+c+'"':'')+'><small>'+l+'</small><i>'+d.getDate()+'</i></span>'}).join('')+'</div>';
  h+='<div class="card four"><h3>Questa settimana</h3>'+stat3([['Distanza',km(w.m)+' km'],['Tempo',clock(w.t)],['Calorie',kcal(week)],['Uscite',w.n]]);
  let paces='';[['run','Corsa'],['walk','Camminata']].forEach(([k,l])=>{const rec=between(all.filter(r=>(r.type||'run')===k),plus(wk,-21),plus(wk,7));if(rec.length)paces+='<div><small>'+l+'</small><b>'+avg(sum(rec))+' <em>/km</em></b></div>'});
  let goals='';[['run','Corsa'],['walk','Camminata']].forEach(([k,l])=>{const g=parseFloat(Android.getPref('goal_'+k))||0;if(g)goals+=goalBar(sum(week.filter(r=>(r.type||'run')===k)).m,g,l)});
  h+=(goals||'<p class="mini">Puoi impostare un obiettivo settimanale in Progressi.</p>')+(num('weight')?'':'<p class="mini">Per le calorie inserisci il peso in Altro, Profilo.</p>')+'</div>'+(paces?'<div class="card"><h3>Passo medio</h3><p class="mini">Ultime 4 settimane</p><div class="stat3">'+paces+'</div></div>':'')+'<h3>Ultima uscita</h3><div id="hlast">'+(all.length?'':'<p>La tua prima uscita comparirà qui.</p>')+'</div>';
  box.innerHTML=h+'<button class="go big" id="hgo" onclick="tab(\'run\')">'+(was?'Torna all\'attività':'Avvia un\'attività')+'</button>';
  if(all.length)$('hlast').appendChild(item(all[0]));
  homeShoes(box,all);
}
/* pagina Avvia: ultima uscita per tipo e percorso scelto */
function startPage(){
  startShoes();gymCard();
  const all=newest();
  ['run','walk'].forEach(k=>{const r=all.find(x=>(x.type||'run')===k);$('last-'+k).textContent=r?'Ultima: '+km(r.meters)+' km, '+new Date(r.date).toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'short'}):'Nessuna uscita registrata'});
  $('sroute').hidden=!routeLine;if(!routeLine)return;
  const p=props[sel];$('sname').textContent=p?p.name:'Percorso scelto';
  $('sinfo').textContent=(p?km(p.meters)+' km, ':'')+'ti guida quando premi Inizio';
}
function begin(t){setType(t);req=null;afterFix=false;busy(false);Android.start(t);poll();setTimeout(poll,150);setTimeout(poll,400)}
let filter='run',sub='trend';
function setSub(k){sub=k;progress_()}
function setFilter(k){filter=k;progress_()}
/* grafico a linea delle ultime 12 settimane */
function weekChart(list,wk){
  const weeks=[];for(let i=11;i>=0;i--){const a=plus(wk,-7*i);weeks.push({a,km:sum(between(list,a,plus(a,7))).m/1000})}
  const max=Math.max(...weeks.map(x=>x.km)),step=[1,2,5,10,20,25,50,100,200,500].find(s=>s*2>=max)||1000,top=step*2;
  const X=i=>14+i*27.5,Y=v=>140-v/top*120,pts=weeks.map((x,i)=>X(i)+','+Y(x.km).toFixed(1)).join(' ');
  let h='<p class="tip" id="wtip">Tocca il grafico per i valori</p><svg class="line12" viewBox="0 0 352 170">'+[0,step,top].map(v=>'<path d="M10 '+Y(v)+'H322" stroke="#262e38"/><text x="350" y="'+(Y(v)+4)+'" text-anchor="end">'+v+'</text>').join('')
   +'<polygon points="14,140 '+pts+' '+X(11)+',140" fill="#c6f432" opacity=".13"/><polyline points="'+pts+'" fill="none" stroke="#c6f432" stroke-width="3" stroke-linejoin="round"/>'
   +weeks.map((x,i)=>'<circle cx="'+X(i)+'" cy="'+Y(x.km).toFixed(1)+'" r="'+(i===11?6:4)+'" fill="'+(i===11?'#c6f432':'#151a21')+'" stroke="#c6f432" stroke-width="2"/>').join('');
  let last=-9;weeks.forEach((x,i)=>{const m=x.a.getMonth();if(i&&m!==weeks[i-1].a.getMonth()&&i-last>1){last=i;h+='<text x="'+X(i)+'" y="162" text-anchor="middle">'+x.a.toLocaleDateString('it-IT',{month:'short'}).replace('.','').toUpperCase()+'</text>'}});
  return {weeks,html:h+'</svg>'};
}
function progress_(){
  ['trend','hist','rec'].forEach(k=>$('sub-'+k).className=k===sub?'on':'');
  ['run','walk'].forEach(k=>$('f-'+k).className=k===filter?'on':'');
  $('ptypes').hidden=sub==='hist';$('hist').hidden=sub!=='hist';$('pbody').hidden=sub==='hist';
  if(sub==='hist'){history_();return}
  const box=$('pbody'),list=runs().filter(r=>(r.type||'run')===filter),now=new Date(),wk=monday(now);
  if(sub==='rec'){
    const rec=(label,val)=>'<tr><td>'+label+'</td><td>'+val+'</td></tr>';
    let h='<h3>Record personali</h3><table>'+rec('Distanza più lunga',list.length?km(Math.max(...list.map(r=>r.meters)))+' km':'--')+rec('Durata più lunga',list.length?clock(Math.max(...list.map(r=>r.ms))):'--');
    [[1000,'1 km'],[5000,'5 km'],[10000,'10 km'],[21097,'tempo sulla mezza']].forEach(([d,l])=>{const t=list.map(r=>bestTime(r,d)).filter(x=>x!==null);h+=rec('Miglior '+l,t.length?clock(Math.min(...t)):'--')});
    box.innerHTML=h+'</table>';return;
  }
  const wl=between(list,wk,plus(wk,7)),week=sum(wl),mfirst=new Date(now.getFullYear(),now.getMonth(),1),month=sum(list.filter(r=>r.date>=mfirst.getTime()));
  const ups=wl.map(altitude).filter(a=>a),up=ups.length?Math.round(ups.reduce((a,x)=>a+x.gain,0))+' m':wl.length?'--':'0 m';
  const goal=parseFloat(Android.getPref('goal_'+filter))||0,chart12=weekChart(list,wk),mname=now.toLocaleDateString('it-IT',{month:'long'});
  let h='<div class="card four"><h3>Questa settimana</h3>'+stat3([['Distanza',km(week.m)+' km'],['Tempo',clock(week.t)],['Passo /km',avg(week)],['Dislivello',up],['Calorie',kcal(wl)],['Uscite',week.n]])+(goal?goalBar(week.m,goal):'')
   +'<p class="mini" style="margin-top:14px">Ultime 12 settimane (km)</p>'+chart12.html+'</div>'
   +'<div class="grid">'+card(km(month.m)+' km',mname.charAt(0).toUpperCase()+mname.slice(1))+card(month.n,month.n===1?'uscita nel mese':'uscite nel mese')+card(avg(month),'passo medio del mese /km')+card(avg(sum(list)),'passo medio di sempre /km')+card(clock(month.t),'tempo nel mese')+card(kcal(list.filter(r=>r.date>=mfirst.getTime())),'calorie nel mese')+'</div>'
   +'<p>Obiettivo settimanale (km)</p><input type="number" id="goal" min="0" inputmode="decimal" value="'+(goal||'')+'">';
  const days=new Set(list.map(r=>new Date(r.date)).filter(d=>d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()).map(d=>d.getDate()));
  const first=(mfirst.getDay()+6)%7,n=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
  h+='<h3>Calendario, '+now.toLocaleDateString('it-IT',{month:'long',year:'numeric'})+'</h3><div class="cal">'+['L','M','M','G','V','S','D'].map(x=>'<span class="e">'+x+'</span>').join('')+'<span class="e"></span>'.repeat(first);
  for(let d=1;d<=n;d++)h+='<span'+(days.has(d)?' class="x"':'')+'>'+d+'</span>';
  box.innerHTML=h+'</div>';
  const svg=box.querySelector('.line12');
  const tip=e=>{const b=svg.getBoundingClientRect(),i=Math.max(0,Math.min(11,Math.round(((e.clientX-b.left)/b.width*352-14)/27.5))),x=chart12.weeks[i];$('wtip').textContent='Settimana del '+x.a.getDate()+'/'+(x.a.getMonth()+1)+': '+it(x.km)+' km'};
  svg.addEventListener('pointerdown',tip);svg.addEventListener('pointermove',tip);
  $('goal').onchange=e=>{Android.setPref('goal_'+filter,e.target.value);progress_()};
}
/* tasto indietro di Android: true se l'ho gestito io */
function back(){
  if(tourAt>=0){if(!tourAt)return false;tourShow(tourAt-1);return true}
  if(!$('after').hidden)return false;
  if(pen&&page==='routes'){drawBack();return true}
  if(page==='gym'){gymBack();return true}
  if(page==='det'){tab(detFrom);return true}
  if(page==='profile'){profileBack();return true}
  const root=was?'run':'home';if(page!==root){tab(root);return true}
  return false;
}
/* il tasto della posizione resta sopra la scheda del percorso */
function placeLoc(){const c=pen?$('dcard'):$('rcard'),h=page==='routes'&&!c.hidden&&c.offsetHeight?c.offsetHeight+34:0;$('loc').style.bottom=h?h+'px':'';$('mdraw').style.bottom=h?(h+56)+'px':''}
function myPlace(){if(was)setFull(false);clearManual();if(page==='routes'&&here)map.setView(here,16);locate()}
let sport='run';
function setType(t){sport=t;Android.setPref('type',t);['run','walk'].forEach(k=>$('ry-'+k).className=k===t?'on':'');if(typeof props!=='undefined')routeCard()}
setType(Android.getPref('type')||'run');
/* circuiti facoltativi: riscaldamento prima, stretching dopo (5 minuti ciascuno) */
const FR={marcia:[24,1200],anche:[24,2600],caviglia:[20,1600],slanci:[24,1900],affondi:[40,4600],skip:[16,720],calciata:[16,760],
  polpaccio:[12,4000],quadricipite:[12,4000],femorali:[12,4000],anca:[12,4000],glutei:[12,4000]};
const st=(g,name,img,sec,tip,mirror)=>({g,name,img,sec,tip,mirror:!!mirror});
const sides=(g,name,img,tip)=>[st(g,name,img,30,'Lato destro. '+tip),st(g,name,img,30,'Lato sinistro. '+tip,true)];
const CIRC={
 warm:{title:'Riscaldamento',list:[['Marcia sul posto','1 min · attiva il fiato'],['Cerchi con anche e caviglie','1 min · prima anche, poi caviglie'],['Slanci delle gambe','1 min · 30 s per gamba'],['Affondi alternati','1 min'],['Skip e calciata','1 min · 30 s ciascuno']],
  steps:[st(0,'Marcia sul posto','marcia',60,'Alza le ginocchia con calma e muovi le braccia.'),
   st(1,'Cerchi con le anche','anche',30,'Mani sui fianchi, disegna cerchi ampi e lenti.'),
   st(1,'Caviglia destra','caviglia',15,'Solleva il piede destro e ruota la caviglia.'),st(1,'Caviglia sinistra','caviglia',15,'Solleva il piede sinistro e ruota la caviglia.',true),
   st(2,'Slanci: gamba destra','slanci',30,'Avanti e indietro, busto dritto. Appoggiati se serve.'),st(2,'Slanci: gamba sinistra','slanci',30,'Avanti e indietro, busto dritto. Appoggiati se serve.',true),
   st(3,'Affondi alternati','affondi',60,'Passo lungo, scendi senza toccare terra col ginocchio, torna e cambia.'),
   st(4,'Skip','skip',30,'Ginocchia alte, passi rapidi e leggeri.'),st(4,'Calciata','calciata',30,'Porta i talloni verso i glutei, ritmo leggero.')]},
 stretch:{title:'Stretching',list:[['Polpaccio al muro','1 min · 30 s per lato'],['Coscia davanti','1 min · 30 s per lato'],['Coscia dietro','1 min · 30 s per lato'],['Flessori dell\'anca','1 min · 30 s per lato'],['Glutei','1 min · 30 s per lato']],
  steps:[].concat(sides(0,'Polpaccio al muro','polpaccio','Gamba dietro tesa, tallone a terra.'),
   sides(1,'Coscia davanti','quadricipite','Afferra il piede, ginocchia vicine. Appoggiati se serve.'),
   sides(2,'Coscia dietro','femorali','Tallone avanti, gamba tesa, porta indietro il bacino.'),
   sides(3,'Flessori dell\'anca','anca','Ginocchio a terra, spingi piano il bacino in avanti.'),
   sides(4,'Glutei','glutei','Caviglia sul ginocchio, siediti indietro. Appoggiati se serve.'))}};
let cx=null,cxTimer=0;
const SPK='<svg class="i" viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4z"/>';
function say(t){if(Android.getPref('cvoice')!=='0')Android.say(t)}
function voiceIcon(){const on=Android.getPref('cvoice')!=='0';$('cxvoice').innerHTML=SPK+(on?'<path d="M15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14"/>':'<path d="M23 9l-6 6M17 9l6 6"/>')+'</svg>'}
function circuitVoice(){const on=Android.getPref('cvoice')!=='0';Android.setPref('cvoice',on?'0':'1');if(on)Android.say('');voiceIcon()}
function openCircuit(k){
  const c=CIRC[k];cx={c,i:0,left:0,running:false};
  $('cxtitle').textContent=c.title+' · 5 min';
  $('cxrows').innerHTML=c.list.map((x,i)=>'<div class="item"><span class="num">'+(i+1)+'</span><div class="t"><b>'+x[0]+'</b><p>'+x[1]+'</p></div></div>').join('');
  $('cx').hidden=false;$('cxlist').hidden=false;$('cxplay').hidden=true;Android.circuit(true);$('cx').scrollTop=0;
}
function frameUrl(n,i){return 'ex/'+n+i+'.webp'}
function preload(s){if(s&&s.img)for(let i=0;i<FR[s.img][0];i++)new Image().src=frameUrl(s.img,i)}
function beginCircuit(){$('cxlist').hidden=true;$('cxplay').hidden=false;Android.keepOn(true);voiceIcon();loadStep(0)}
function loadStep(i){
  const s=cx.c.steps[i];Object.assign(cx,{i,left:s.sec*1000,anim:0,frame:-1,running:true,done:false,last:Date.now(),half:false});
  preload(s);preload(cx.c.steps[i+1]);
  $('cxstep').textContent=cx.c.title+' · '+(s.g+1)+' di 5';
  $('cxplay').classList.toggle('notext',!s.img);$('cxsegs').innerHTML=[0,1,2,3,4].map(g=>'<i'+(g<=s.g?' class="on"':'')+'></i>').join('');
  $('cximg').style.transform=s.mirror?'scaleX(-1)':'';
  $('cxname').textContent=s.name;$('cxtip').textContent=s.tip;
  const n=cx.c.steps[i+1];$('cxnext').innerHTML=n?'Poi: <b>'+n.name+(n.name===s.name?', lato sinistro':'')+'</b>':'Ultimo esercizio';
  $('cxpause').textContent='Pausa';say(s.name+'. '+s.tip);
  clearInterval(cxTimer);cxTimer=setInterval(tick,40);tick();
}
function tick(){
  if(!cx||cx.done)return;const now=Date.now(),s=cx.c.steps[cx.i],f=FR[s.img];
  if(cx.running){const d=Math.min(now-cx.last,500);cx.left-=d;cx.anim+=d}
  cx.last=now;
  if(cx.left<=0){nextStep();return}
  if(f){const k=Math.floor(cx.anim/(f[1]/f[0]))%f[0];if(k!==cx.frame){cx.frame=k;$('cximg').src=frameUrl(s.img,k)}}
  $('cxtime').textContent=clock(Math.ceil(cx.left/1000)*1000);$('cxbar').style.width=(100-cx.left/s.sec/10)+'%';
}
function nextStep(){
  if(!cx)return;
  if(cx.i+1<cx.c.steps.length){loadStep(cx.i+1);return}
  cx.done=true;clearInterval(cxTimer);Android.keepOn(false);say('Circuito completato. Ben fatto.');
  $('cxname').textContent='Circuito completato';$('cxtip').textContent='Ben fatto.';$('cxtime').textContent='0:00';$('cxbar').style.width='100%';$('cxnext').textContent='';$('cxpause').textContent='Chiudi';
}
function circuitToggle(){
  if(!cx)return;if(cx.done){closeCircuit();return}
  cx.running=!cx.running;cx.last=Date.now();$('cxpause').textContent=cx.running?'Pausa':'Riprendi';Android.keepOn(cx.running);if(!cx.running)Android.say('');
}
function circuitPause(){if(cx&&cx.running&&!cx.done&&!$('cxplay').hidden)circuitToggle()}
function closeCircuit(){clearInterval(cxTimer);cx=null;$('cx').hidden=true;$('offer').hidden=true;Android.say('');Android.keepOn(false);Android.circuit(false)}
/* palestra: la scheda, un giorno alla volta; kg e ripetizioni restano per la volta dopo */
const DUMB='<svg class="i" viewBox="0 0 24 24"><path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/></svg>';
const reps=(n,r)=>Array(n).fill(r),ex=(n,plan,r)=>({n,plan,r});
const E=(n,s,r)=>ex(n,s+' × '+r,reps(s,r)),ABS=()=>ex('Addome','a piacere',null);
const SHOULDERS=[E('Distensioni dietro',4,10),E('Aperture 1 cavo',3,10),E('Alzate frontali 1 cavo',3,10),E('Tirate al mento 2 manubri',3,10),E('Croci 90°',3,15)];
const GYM={
 g1:{name:'Gambe',area:'gambe',ex:[E('Leg extension',3,15),E('Hack squat',3,10),ex('Pressa','3 × 10 + 2 × 6/8',[10,10,10,8,8]),E('Leg curl',4,10),E('Calf in piedi',3,15),E('Calf seduto',3,15),E('Abductor',3,15),E('Adductor',3,15),ABS()]},
 g2:{name:'Bicipiti e tricipiti',area:'braccia',ex:[E('Curl bilanciere Blaster',4,10),E('Curl manubri Blaster',4,10),E('Curl 1 cavo',3,10),E('Cavo inverso',3,15),E('Spinte ai cavi',4,10),E('French press 2 manubri',4,10),E('Cavo basso',3,15),ABS()]},
 g3a:{name:'Petto e spalle',area:'petto e spalle',ex:[E('Distensioni 2 manubri panca inclinata',4,10),E('Croci panca orizzontale',4,10),E('Croci ai cavi',4,10),...SHOULDERS,ABS()]},
 g3b:{name:'Spalle e schiena',area:'spalle e schiena',ex:[...SHOULDERS,E('Lat convergente con maniglie',4,10),E('Rowing con maniglie',4,10),E('Rematore 1 braccio',4,10),ABS()]}};
/* riscaldamento e stretching di ogni giorno: 5 movimenti da un minuto */
const FIG={'Cerchi con anche e caviglie':g=>[st(g,'Cerchi con le anche','anche',30,'Mani sui fianchi, disegna cerchi ampi e lenti.'),st(g,'Caviglia destra','caviglia',15,'Solleva il piede destro e ruota la caviglia.'),st(g,'Caviglia sinistra','caviglia',15,'Solleva il piede sinistro e ruota la caviglia.',true)],
 'Slanci delle gambe':g=>[st(g,'Slanci: gamba destra','slanci',30,'Avanti e indietro, busto dritto. Appoggiati se serve.'),st(g,'Slanci: gamba sinistra','slanci',30,'Avanti e indietro, busto dritto. Appoggiati se serve.',true)],
 'Affondi alternati':g=>[st(g,'Affondi alternati','affondi',60,'Passo lungo, scendi senza toccare terra col ginocchio, torna e cambia.')],
 'Coscia davanti':g=>sides(g,'Coscia davanti','quadricipite','Afferra il piede, ginocchia vicine. Appoggiati se serve.'),
 'Coscia dietro':g=>sides(g,'Coscia dietro','femorali','Tallone avanti, gamba tesa, porta indietro il bacino.'),
 'Glutei':g=>sides(g,'Glutei','glutei','Caviglia sul ginocchio, siediti indietro. Appoggiati se serve.'),
 'Polpaccio al muro':g=>sides(g,'Polpaccio al muro','polpaccio','Gamba dietro tesa, tallone a terra.')};
/* senza omino: [testo, 1 se si fa un lato alla volta] */
const TXT={'Cyclette leggera':['Pedala piano, il fiato deve restare tranquillo.'],
 'Cyclette o vogatore leggero':['Ritmo facile, solo per scaldarti.'],
 'Vogatore leggero':['Ritmo facile, schiena dritta, spingi prima con le gambe.'],
 'Squat a corpo libero':['Piedi larghi come le spalle, scendi quanto riesci con la schiena dritta.'],
 'Cerchi con le braccia':['Braccia aperte, cerchi piccoli e poi ampi. A metà cambia verso.'],
 'Gomiti e polsi':['Piega e stendi i gomiti, poi ruota i polsi nei due versi.'],
 'Curl leggero ai cavi':['Peso molto leggero, movimento lento e completo.'],
 'Spinte leggere ai cavi':['Peso molto leggero, gomiti fermi vicino ai fianchi.'],
 'Rotazioni spalle con elastico':['Gomiti ai fianchi, apri e chiudi gli avambracci senza strappi.'],
 'Piegamenti al muro':['Mani al muro, corpo dritto, scendi e risali con calma.'],
 'Panca inclinata leggera':['Manubri molto leggeri, movimento lento e controllato.'],
 'Scapole alla lat machine':['Braccia tese, abbassa e rialza solo le scapole.'],
 'Rowing leggero':['Peso leggero, avvicina le scapole a ogni tirata.'],
 'Interno coscia a farfalla':['Seduto, piante dei piedi unite, lascia scendere le ginocchia.'],
 'Bicipite al muro':['Mano al muro dietro di te, braccio teso, ruota piano il busto in fuori.',1],
 'Tricipite dietro la testa':['Mano tra le scapole, con l\'altra spingi piano il gomito.',1],
 'Avambraccio, palmo su':['Braccio teso, palmo in su, tira piano le dita verso il basso.',1],
 'Avambraccio, palmo giù':['Braccio teso, palmo in giù, tira piano le dita verso di te.',1],
 'Spalla a braccio incrociato':['Braccio teso davanti al petto, avvicinalo con l\'altro.',1],
 'Petto allo stipite':['Avambracci sugli stipiti, fai un piccolo passo avanti.'],
 'Petto a mani dietro la schiena':['Intreccia le mani dietro, apri il petto e allontanale piano.'],
 'Dorsali al sostegno':['Afferra un sostegno, porta indietro il bacino e allunga la schiena.'],
 'Posizione del bambino':['In ginocchio, siediti sui talloni e allunga le braccia avanti.'],
 'Gatto e mucca':['A quattro zampe, inarca e curva la schiena seguendo il respiro.'],
 'Collo laterale':['Inclina la testa verso la spalla, senza tirare forte.',1]};
const PLAN={
 g1:[['Cyclette leggera','Cerchi con anche e caviglie','Slanci delle gambe','Squat a corpo libero','Affondi alternati'],['Coscia davanti','Coscia dietro','Glutei','Interno coscia a farfalla','Polpaccio al muro']],
 g2:[['Cyclette o vogatore leggero','Cerchi con le braccia','Gomiti e polsi','Curl leggero ai cavi','Spinte leggere ai cavi'],['Bicipite al muro','Tricipite dietro la testa','Avambraccio, palmo su','Avambraccio, palmo giù','Spalla a braccio incrociato']],
 g3a:[['Cyclette o vogatore leggero','Cerchi con le braccia','Rotazioni spalle con elastico','Piegamenti al muro','Panca inclinata leggera'],['Petto allo stipite','Petto a mani dietro la schiena','Spalla a braccio incrociato','Tricipite dietro la testa','Collo laterale']],
 g3b:[['Vogatore leggero','Cerchi con le braccia','Rotazioni spalle con elastico','Scapole alla lat machine','Rowing leggero'],['Dorsali al sostegno','Posizione del bambino','Gatto e mucca','Spalla a braccio incrociato','Collo laterale']]};
const move=(name,g)=>{if(FIG[name])return FIG[name](g);const t=TXT[name];return t[1]?sides(g,name,'',t[0]):[st(g,name,'',60,t[0])]};
Object.keys(PLAN).forEach(d=>['w','s'].forEach((k,j)=>{const l=PLAN[d][j];
  CIRC[d+k]={title:(j?'Stretching ':'Riscaldamento ')+GYM[d].area,list:l.map(n=>[n,'1 min'+(FIG[n]?(/Cerchi con/.test(n)?' · prima anche, poi caviglie':''):'')+(move(n,0).length>1&&!/Cerchi con/.test(n)?' · 30 s per lato':'')]),steps:[].concat(...l.map(move))}}));

function gym(){let d={};try{d=JSON.parse(Android.getPref('gym'))||{}}catch(e){}if(!Array.isArray(d.log))d.log=[];if(!d.rest)d.rest={};return d}
function putGym(d){Android.setPref('gym',JSON.stringify(d))}
function gymLive(){try{const l=JSON.parse(Android.getPref('gym_live'));return l&&GYM[l.day]&&l.ex.length===GYM[l.day].ex.length?l:null}catch(e){return null}}
let gv='days',gd='g1',g3=null,glive=null,gsum=null,gtimer=0,gconf='';
function putLive(){Android.setPref('gym_live',glive?JSON.stringify(glive):'')}
const lastDay=d=>gym().log.filter(x=>d.includes(x.day)).sort((a,b)=>b.date-a.date)[0];
/* il terzo giorno propone quello fatto meno di recente */
function third(){if(g3)return g3;const l=lastDay(['g3a','g3b']);return l&&l.day==='g3a'?'g3b':'g3a'}
const shortDate=t=>new Date(t).toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'short'});
function gymCard(){const live=gymLive(),l=lastDay(Object.keys(GYM));
  $('last-gym').textContent=live?'In corso: '+GYM[live.day].name:l?'Ultimo: '+GYM[l.day].name+', '+shortDate(l.date):'La tua scheda in 3 giorni';
  $('go-gym').textContent=live?'Riprendi':'Inizio';
}
function gymOpen(){glive=gymLive();gv=glive?'live':'days';if(glive)gd=glive.day;gconf='';tab('gym');gymRender()}
/* se Android ha chiuso l'app mentre ti allenavi, si riapre dov'eri */
function gymResume(){const l=gymLive();if(l&&Date.now()-l.touched<4*3600000)gymOpen()}
function gymAwake(){const on=page==='gym'&&gv==='live';if(on!==!!gymAwake.on){gymAwake.on=on;Android.keepOn(on)}}
function gymGo(v,d){gv=v;if(d)gd=d;gconf='';gymRender();$('gym').scrollTop=0}
function gymBack(){if(gv==='day')gymGo('days');else if(gv==='live')gymGo('day',glive.day);else if(gv==='end')gymGo('live');else tab('run')}
function gymRender(){
  if(page!=='gym')return;
  glive=gymLive();if((gv==='live'||gv==='end')&&!glive)gv='days';
  $('title').textContent=gv==='days'?'Palestra':gv==='end'?'Fatto':GYM[gd].name;
  const box=$('gym');
  if(gv==='days')daysView(box);else if(gv==='day')dayView(box);else if(gv==='live')liveView(box);else endView(box);
  gymAwake();clearInterval(gtimer);if(glive){gtimer=setInterval(gymTick,500);gymTick()}
}
function daysView(box){
  const t=third(),n=d=>GYM[d].ex.length-1+' esercizi + addome',when_=d=>{const l=lastDay([d]);return l?' · '+shortDate(l.date):''};
  const day=(num,d,sub,extra,on)=>'<div class="dy'+(on?' on':'')+'"><button class="gdh" id="gd'+num+'" onclick="gymGo(\'day\',\''+d+'\')"><span class="badge gym">'+num+'</span><div><b>'+GYM[d].name+'</b><small>'+sub+'</small></div><span>›</span></button>'+(extra||'')+'</div>';
  const prev=lastDay(['g3a','g3b']),live=glive;
  box.innerHTML=(live?'<button class="go big" id="gres" onclick="gymOpen()" style="margin:0 0 12px">Riprendi: '+GYM[live.day].name+'</button>':'')
    +day(1,'g1',n('g1')+when_('g1'),'',live&&live.day==='g1')+day(2,'g2',n('g2')+when_('g2'),'',live&&live.day==='g2')
    +day(3,t,n(t)+(prev?' · ultima: '+GYM[prev.day].name.toLowerCase():''),'<div class="seg"><button id="g3a" class="'+(t==='g3a'?'on':'')+'" onclick="g3=\'g3a\';gymRender()">Petto + spalle</button><button id="g3b" class="'+(t==='g3b'?'on':'')+'" onclick="g3=\'g3b\';gymRender()">Spalle + schiena</button></div>')
    +'<p class="mini gnote">Il giorno 3 propone quello che tocca, con il pulsante lo cambi.</p>';
}
function dayView(box){
  const d=GYM[gd],cb=(k,sub)=>'<button class="cxb" id="gc'+k+'" onclick="openCircuit(\''+gd+k+'\')"><i>▶</i><div><b>'+CIRC[gd+k].title+'</b><small>'+sub+' · 5 min · facoltativo</small></div></button>';
  const other=glive&&glive.day!==gd&&anyDone(glive);
  box.innerHTML=cb('w','Prima')+d.ex.map(e=>'<div class="rv"><span>'+e.n+'</span><b>'+e.plan+'</b></div>').join('')+'<div style="height:4px"></div>'+cb('s','Dopo')
   +(other?'<p class="mini gnote">Hai un allenamento in corso: '+GYM[glive.day].name+'. Chiudilo prima di iniziarne un altro.</p><button class="go big" id="gstart" onclick="gymOpen()">Riprendi '+GYM[glive.day].name+'</button>'
   :'<button class="go big" id="gstart" onclick="gymStart()">'+(glive&&glive.day===gd?'Riprendi':'Inizia')+'</button>');
}
/* l'ultima volta di un esercizio, anche se fatto in un altro giorno */
function lastSets(name){const l=gym().log.slice().sort((a,b)=>b.date-a.date);for(const w of l){const e=w.ex.find(x=>x.n===name);if(e&&e.s.length)return e.s}return null}
const anyDone=l=>l.ex.some(e=>e.s.some(s=>s.ok));
function gymStart(){
  glive=gymLive();
  if(!glive||glive.day!==gd){
    glive={day:gd,start:Date.now(),touched:Date.now(),at:0,rest:null,ex:GYM[gd].ex.map(e=>{
      if(!e.r)return{s:[{kg:'',rep:'',ok:false}]};
      const p=lastSets(e.n);return{s:e.r.map((r,i)=>{const x=p&&p[Math.min(i,p.length-1)];return{kg:x&&x[0]?kgText(x[0]):'',rep:String(x&&x[1]||r),ok:false}})}})};
    putLive();
  }
  gymGo('live');
}
const kgText=v=>String(v).replace('.',',');
const kgNum=t=>{const v=parseFloat(String(t).replace(',','.'));return v>0&&v<1000?v:0};
const repNum=t=>{const v=parseInt(t,10);return v>0&&v<1000?v:0};
const restFor=name=>gym().rest[name]||90;
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const exDone=e=>e.s.every(s=>s.ok);
function liveView(box){
  const d=GYM[glive.day],i=glive.at,e=d.ex[i],l=glive.ex[i],prev=e.r&&lastSets(e.n),next=d.ex[i+1],on=Android.getPref('cvoice')!=='0';
  gd=glive.day;
  let h='<div class="gh"><div><b id="gclock"></b><p class="mini">Esercizio '+(i+1)+' di '+d.ex.length+'</p></div><button id="gvoice" class="'+(on?'':'mute')+'" onclick="gymVoice()" aria-label="Voce a fine recupero">'+SPK+(on?'<path d="M15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14"/>':'<path d="M23 9l-6 6M17 9l6 6"/>')+'</svg></button><button id="gend" onclick="gymEnd()">'+(gconf==='end'?'Esci senza salvare':'Termina')+'</button></div>';
  h+='<div class="gx">'+d.ex.map((x,k)=>'<button class="'+(exDone(glive.ex[k])?'done':'')+(k===i?' cur':'')+'" aria-label="'+x.n+'" onclick="gymAt('+k+')">'+(k+1)+'</button>').join('')+'</div>';
  h+='<div class="card"><h3 id="gname" style="margin-bottom:2px">'+e.n+'</h3>';
  if(e.r){
    h+='<p class="mini">'+e.plan+' · recupero '+mmss(restFor(e.n))+'</p><div class="gt"><small>Serie</small><small>Volta scorsa</small><small>kg</small><small>Rip.</small><small></small>';
    l.s.forEach((s,k)=>{const p=prev&&prev[k];h+='<b>'+(k+1)+'</b><span class="p">'+(p?(p[0]?kgText(p[0])+' × ':'× ')+p[1]:'–')+'</span><input class="gkg" inputmode="decimal" maxlength="6" aria-label="kg serie '+(k+1)+'" value="'+esc(s.kg)+'" oninput="gymSet('+k+',\'kg\',this.value)"><input class="grep" inputmode="numeric" maxlength="3" aria-label="ripetizioni serie '+(k+1)+'" value="'+esc(s.rep)+'" oninput="gymSet('+k+',\'rep\',this.value)"><button class="gok'+(s.ok?' on':'')+'" aria-pressed="'+s.ok+'" aria-label="Serie '+(k+1)+' fatta" onclick="gymTickSet('+k+')">✓</button>'});
    h+='</div><button class="link" id="gadd" onclick="gymAdd()">+ Aggiungi serie</button></div>';
  }else h+='<p class="mini">A piacere</p><button class="gfree'+(l.s[0].ok?' on':'')+'" onclick="gymTickSet(0)">'+(l.s[0].ok?'✓ Fatto':'Segna come fatto')+'</button></div>';
  h+='<div class="card" id="grest" hidden><p class="mini">Recupero</p><div class="n" id="grn"></div><div class="row"><button onclick="gymRest(-15)">−15 s</button><button onclick="gymRest(15)">+15 s</button><button class="go" id="gskip" onclick="gymSkip()">Salta</button></div></div>';
  h+='<div class="gnav"><div class="row">'+(i?'<button id="gprev" onclick="gymAt('+(i-1)+')">‹ Prima</button>':'')+(next?'<button id="gnext" onclick="gymAt('+(i+1)+')">Dopo: '+next.n+' ›</button>':'<button class="go" id="gfin" onclick="gymEnd()">Termina allenamento</button>')+'</div></div>';
  box.innerHTML=h;
}
function gymTouch(){glive.touched=Date.now();putLive()}
function gymAt(k){glive.at=k;gymTouch();gconf='';gymRender();$('gym').scrollTop=0}
function gymSet(k,f,v){glive.ex[glive.at].s[k][f]=v;gconf='';gymTouch()}
function gymAdd(){const s=glive.ex[glive.at].s,x=s[s.length-1];s.push({kg:x.kg,rep:x.rep,ok:false});gymTouch();gymRender()}
function gymTickSet(k){
  const i=glive.at,e=GYM[glive.day].ex[i],l=glive.ex[i],s=l.s[k];s.ok=!s.ok;gconf='';
  if(s.ok){
    const n=l.s[k+1];if(n&&!n.ok&&!n.kg)n.kg=s.kg; /* il peso passa alla serie dopo */
    const rest=e.r&&!glive.ex.every(exDone),sec=restFor(e.n);
    glive.rest=rest?{end:Date.now()+sec*1000,name:e.n}:null;
    if(exDone(l)){const all=glive.ex.map((x,j)=>j),k2=all.slice(i+1).concat(all.slice(0,i)).find(j=>!exDone(glive.ex[j]));if(k2!==undefined){glive.at=k2;gymTouch();gymRender();$('gym').scrollTop=0;return}}
  }else glive.rest=null;
  gymTouch();gymRender();
}
/* ±15 s vale subito e resta per quell'esercizio */
function gymRest(d){
  const r=glive.rest;if(!r)return;const g=gym();g.rest[r.name]=Math.max(15,Math.min(600,restFor(r.name)+d));putGym(g);
  r.end=Math.max(Date.now()+1000,r.end+d*1000);gymTouch();gymRender();
}
function gymSkip(){glive.rest=null;gymTouch();gymRender()}
function gymVoice(){const on=Android.getPref('cvoice')!=='0';Android.setPref('cvoice',on?'0':'1');if(on)Android.say('');gymRender()}
function gymTick(){
  const l=glive;if(!l){clearInterval(gtimer);return}
  const c=$('gclock'),box=$('grest'),r=l.rest,now=Date.now();
  if(c&&gv==='live')c.textContent=clock(now-l.start);
  const left=r?Math.ceil((r.end-now)/1000):0;
  if(r&&left<=0){l.rest=null;putLive();if(now-r.end<15000){say('Recupero finito.');Android.buzz()}}
  if(box&&gv==='live'){box.hidden=!(r&&left>0);if(r&&left>0)$('grn').textContent=mmss(left)}
}
function gymKcal(ms){const w=person().w;return w?Math.round(5*3.5*w/200*ms/60000):null}
function gymEnd(){
  if(!anyDone(glive)){if(gconf==='end'){glive=null;putLive();gconf='';gymGo('days')}else{gconf='end';gymRender()}return}
  /* se resta aperto per ore, il tempo si ferma all'ultima serie */
  const now=Date.now(),end=now-glive.touched>20*60000?glive.touched:now,d=GYM[glive.day];
  const done=d.ex.map((e,i)=>({n:e.n,s:glive.ex[i].s.filter(s=>s.ok).map(s=>e.r?[kgNum(s.kg),repNum(s.rep)]:[0,0])})).filter(e=>e.s.length);
  gsum={date:end,day:glive.day,ms:Math.max(60000,end-glive.start),ex:done};
  gsum.sets=done.reduce((a,e)=>a+e.s.length,0);gsum.kg=Math.round(done.reduce((a,e)=>a+e.s.reduce((b,s)=>b+s[0]*s[1],0),0));gsum.kcal=gymKcal(gsum.ms);
  glive.rest=null;putLive();gymGo('end');
}
const thousands=n=>n.toLocaleString('it-IT');
function better(w){
  const old=lastDay([w.day]);if(!old)return'';
  const top=s=>Math.max(0,...s.map(x=>x[0]));
  const up=w.ex.filter(e=>{const p=lastSets(e.n);return p&&top(e.s)>top(p)}).length,d=w.kg-old.kg;
  const t=[];if(up)t.push('Più peso in '+up+(up===1?' esercizio':' esercizi'));if(d>0)t.push('+'+thousands(d)+' kg in totale rispetto all\'ultima volta');
  return t.join(' · ');
}
const gymStats=w=>'<div class="card four">'+stat3([['Tempo',clock(w.ms)],['Serie',w.sets],['Kg totali',thousands(w.kg)],['Calorie',w.kcal===null||w.kcal===undefined?'--':w.kcal]])+'</div>';
function endView(box){
  if(!gsum){gv='live';liveView(box);return}
  const up=better(gsum);
  box.innerHTML='<h2>Com\'è andata?</h2><p class="mini" style="margin-bottom:12px">'+GYM[gsum.day].name+'</p>'+gymStats(gsum)+(up?'<p id="gup" style="color:var(--lime);font-weight:700;margin-bottom:12px">'+up+'</p>':'')
   +'<div class="feel">'+FEEL.map((f,i)=>'<button class="'+(gsum.feel===i?'on':'')+'" aria-pressed="'+(gsum.feel===i)+'" onclick="gsum.feel='+i+';gymRender()"><i style="background:'+f[1]+'"></i>'+f[0]+'</button>').join('')+'</div>'
   +'<button class="go big" id="gsv" onclick="gymSave()"'+(gsum.feel===undefined?' disabled':'')+'>Salva nel diario</button>'+(gsum.feel===undefined?'<p class="mini gnote">Scegli come ti sei sentito per salvare.</p>':'')
   +'<div class="row"><button id="gagain" onclick="gymGo(\'live\')">Continua ad allenarti</button><button id="gdrop" onclick="gymDrop()">'+(gconf==='drop'?'Sicuro? Elimina':'Elimina')+'</button></div>';
}
function gymDrop(){if(gconf!=='drop'){gconf='drop';gymRender();return}glive=null;putLive();gsum=null;gymGo('days')}
function gymSave(){
  if(!gsum||gsum.feel===undefined)return;
  const g=gym();g.log=g.log.filter(x=>x.date!==gsum.date).concat(gsum);putGym(g);
  glive=null;putLive();gsum=null;g3=null;sub='hist';tab('prog');
}
function gymItem(w){
  const e=document.createElement('div');e.className='item gymrun';const f=FEEL[w.feel],mood=f?'<span class="mood" style="background:'+f[1]+'"></span>'+f[0]+' · ':'';
  e.innerHTML='<span class="badge gym">'+DUMB+'</span><div class="t"><b class="named">'+esc(w.name||GYM[w.day]&&GYM[w.day].name||'Palestra')+'</b><p>'+mood+'Palestra, '+when(w)+'</p><p>'+clock(w.ms)+', '+w.sets+' serie, '+thousands(w.kg)+' kg</p>'+(w.note?'<p class="note">'+esc(w.note)+'</p>':'')+'</div><span>›</span>';
  e.onclick=()=>gymDetail(w);return e;
}
function gymDetail(w){
  detFrom='prog';tab('det');charts=[];const box=$('det'),name=GYM[w.day]?GYM[w.day].name:'Palestra';
  box.innerHTML='<h2>'+name+'</h2><p class="mini" style="margin-bottom:12px">'+when(w)+'</p>'+gymStats(w)
   +w.ex.map(e=>'<div class="rv"><span>'+esc(e.n)+'</span><b>'+(e.s.every(s=>!s[1])?'fatto':e.s.map(s=>(s[0]?kgText(s[0])+'×':'')+s[1]).join(' · '))+'</b></div>').join('')
   +'<div class="card" id="gdiary" style="margin-top:12px"><h3 style="margin:0 0 12px">Diario</h3></div><button class="stop big" id="gdel">Elimina allenamento</button>';
  const c=$('gdiary'),x={name:w.name,feel:w.feel,note:w.note};
  diaryFields(c,x,{type:'run',date:w.date,ms:w.ms,meters:0,points:[]},()=>{const g=gym(),o=g.log.find(y=>y.date===w.date);if(!o)return;['name','feel','note'].forEach(k=>{if(x[k]===undefined||x[k]==='')delete o[k];else o[k]=x[k];w[k]=o[k]});putGym(g)});
  c.querySelector('.dyname').placeholder=name;
  let sure=false;$('gdel').onclick=()=>{if(!sure){sure=true;$('gdel').textContent='Tocca di nuovo per eliminare';return}const g=gym();g.log=g.log.filter(y=>y.date!==w.date);putGym(g);tab('prog')};
  box.scrollTop=0;
}
base(map);loadGoogle();
poll();setInterval(poll,1000);
$('orscard').hidden=builtIn();$('gcard').hidden=builtIn();
if(!was){restoreRoute();tab('home');locate();diaryAsk();tourFirst();gymResume()}

/* ---- adattamenti del sito ---- */
const wide=window.matchMedia('(min-width:900px)');
const show0=show;show=function(n){show0(n);if(n==='run')$('title').textContent='Circuiti'};
/* col mouse "tieni premuto" è il tasto destro */
const msg0=msg;msg=function(t){msg0(window.matchMedia('(pointer:fine)').matches?t.replace(/tieni premuto/g,'clicca col tasto destro').replace(/Tieni premuto/g,'Clicca col tasto destro'):t)};
/* il percorso passa al telefono come file GPX */
function gpxText(p){
  const x=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="RunGo" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>'+x(p.name)+'</name><trkseg>\n'
    +p.coords.map(c=>'<trkpt lat="'+(+c[0]).toFixed(6)+'" lon="'+(+c[1]).toFixed(6)+'"/>').join('\n')+'\n</trkseg></trk>\n</gpx>\n';
}
function download(p){
  if(!p)return;
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([gpxText(p)],{type:'application/gpx+xml'}));
  a.href=u;a.download=(p.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'')||'percorso')+'.gpx';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);
  msg('File GPX scaricato. Sul telefono: Percorsi, Disegna percorso, Importa un file GPX.');
}
startRoute=function(){download(props[sel])};
const drawUse0=drawUse;drawUse=function(go){if(!pen||!pen.done)return;drawUse0(false);if(go)download(props[sel]);fixBar()};
/* Home su due colonne quando c'è spazio, e invito ad accedere se non ci sono ancora dati */
const home0=home_;home_=function(){
  home0();const H=$('home');
  if(!Web.date()){const b=document.createElement('button');b.className='item';b.id='webhi';b.innerHTML='<span class="t"><b>Qui compaiono le tue uscite</b><p>Accedi con Google in Altro per leggere il backup del telefono.</p></span><span>›</span>';b.onclick=()=>tab('set');H.prepend(b)}
  if(!wide.matches)return;
  const four=H.querySelector('.four'),last=$('hlast'),title=last&&last.previousElementSibling,l=document.createElement('div'),r=document.createElement('div');l.className=r.className='col';
  const right=[four,title,last].filter(x=>x),hi=$('webhi'),left=[...H.children].filter(x=>!right.includes(x)&&x!==hi);
  l.append(...left);r.append(...right);H.append(l,r);
};
wide.addEventListener('change',()=>{if(page==='home')home_();setTimeout(()=>map.invalidateSize(),100)});
/* partenza: ricerca di paese o via, punto sulla mappa e partenza fissa salvata in questo browser */
const MAG='<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/></svg>';
$('rtop').insertAdjacentHTML('afterbegin','<div id="find">'+MAG+'<input type="search" id="q" placeholder="Cerca paese o via" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="Cerca paese o via"><button id="qx" aria-label="Annulla" hidden>✕</button></div><div id="hits" hidden></div>'
  +'<div id="fix" hidden><button id="fixgo"></button><button id="fixedit">Modifica</button><button id="fixdel" aria-label="Togli la partenza fissa">✕</button></div>');
$('rmsg').insertAdjacentHTML('beforebegin','<div id="ask" hidden><p>Partenza scelta</p><div class="row"><button id="aonce">Solo stavolta</button><button class="go" id="asave">🏠 Salva come fissa</button></div></div>');
let fixed=null,gps=false,picked=null,found=[],qn=0,qt=0;
function readFixed(){try{const f=JSON.parse(Android.getPref('home'));return f&&isFinite(f.lat)&&isFinite(f.lon)?f:null}catch(e){return null}}
function atHome(){return !!(manual&&manual.home)}
function fixBar(){$('fix').hidden=!fixed;if(!fixed)return;
  $('fixgo').textContent=atHome()?'🏠 Partenza fissa: Casa':'🏠 Torna alla partenza fissa';$('fixdel').hidden=$('fixedit').hidden=!atHome()}
function endSearch(){clearTimeout(qt);qn++;found=[];$('hits').hidden=true;$('hits').textContent='';$('rtop').classList.remove('searching');setTimeout(placeLoc,0)}
function endAsk(){picked=null;$('ask').hidden=true}
function field(t){$('q').value=t;$('qx').hidden=!t}
const clearManual0=clearManual;clearManual=function(){clearManual0();endAsk();endSearch();field('');fixBar()};
function stopAll(){Android.stopLocate();afterFix=false;req=null;busy(false)}
function goHome(){
  if(!fixed||was||pen)return;stopAll();clearManual();gps=false;
  here=[fixed.lat,fixed.lon];
  manual=L.marker(here,{interactive:false,keyboard:false,icon:L.divIcon({className:'',html:'<div class="pin">🏠</div>',iconSize:[30,30]})}).addTo(map);manual.home=true;
  map.setView(here,15,{animate:false});msg('');fixBar();
}
function choosePlace(ll,label){
  stopAll();if(routeLine)removeRoute();clearManual();gps=false;here=ll;
  manual=L.circleMarker(here,{radius:11,color:'#10140a',weight:4,fillColor:'#c6f432',fillOpacity:1}).addTo(map);
  map.setView(here,15,{animate:false});offer(label);
}
function offer(label){picked=here;field(label);$('qx').hidden=false;$('ask').hidden=false;msg('');fixBar();setTimeout(()=>{placeLoc();reveal()},0)}
/* sul telefono la scheda in alto non deve coprire il segnaposto */
function reveal(){if(wide.matches||$('run').hidden||!manual)return;const edge=$('rtop').getBoundingClientRect().bottom-$('map').getBoundingClientRect().top+34,y=map.latLngToContainerPoint(here).y;
  if(y<edge)map.panBy([0,y-edge],{animate:false})}
/* tasto destro o pressione lunga: la mappa ha già messo il segnaposto */
map.on('contextmenu',()=>{if(was||pen||!manual)return;gps=false;offer('Punto sulla mappa')});
$('aonce').onclick=()=>{endAsk();setTimeout(placeLoc,0)};
$('asave').onclick=()=>{if(!picked)return;fixed={lat:picked[0],lon:picked[1],name:$('q').value};Android.setPref('home',JSON.stringify(fixed));goHome();msg('Partenza fissa salvata in questo browser')};
$('fixgo').onclick=()=>{if(!atHome()){removeRoute();goHome()}else map.setView(here,16)};
$('fixedit').onclick=()=>{$('q').focus();msg('Cerca la nuova partenza, oppure tieni premuto sulla mappa')};
$('fixdel').onclick=()=>{fixed=null;Android.setPref('home','');clearManual();here=null;gps=true;locate();msg('Partenza fissa tolta')};
/* ✕: annulla la scelta e torna alla partenza di prima */
$('qx').onclick=()=>{const chosen=manual&&!manual.home;if(routeLine&&chosen)removeRoute();endSearch();field('');if(!chosen){endAsk();return}clearManual();if(fixed&&!gps)goHome();else{here=null;locate()}};
const KINDS={venue:'Luogo',address:'Indirizzo',street:'Via',neighbourhood:'Zona',borough:'Zona',locality:'Paese',localadmin:'Comune',county:'Provincia',region:'Regione',country:'Stato'};
function describe(f){
  const p=f.properties||{},name=p.name||p.label||'Senza nome',town=p.localadmin||p.locality;
  const sub=[KINDS[p.layer],town,p.county||p.region,p.country_a&&p.country_a!=='ITA'?p.country:''].filter((x,i,a)=>x&&x!==name&&a.indexOf(x)===i);
  return{name,sub:sub.join(', '),label:town&&town!==name?name+', '+town:name,ll:[f.geometry.coordinates[1],f.geometry.coordinates[0]]};
}
function note(t){const p=document.createElement('p');p.textContent=t;$('hits').replaceChildren(p)}
function search(){
  const t=$('q').value.trim(),n=++qn;clearTimeout(qt);found=[];if(t.length<3){note('Scrivi almeno 3 lettere');return}
  if(!Android.getKey()){note('Per cercare serve la chiave openrouteservice: accedi con Google in Altro.');return}
  note('Cerco…');
  Web.geocode(t,here||(fixed?[fixed.lat,fixed.lon]:null)).then(r=>{
    if(n!==qn)return;const s=r.status;
    if(s!==200){note(s===401||s===403?'Chiave non valida, controlla in Altro.':s===429?'Troppe ricerche, aspetta un minuto.':s===0?'Ricerca non raggiungibile, controlla la connessione.':'Ricerca non riuscita (errore '+s+').');return}
    found=r.features.filter(f=>f.geometry&&Array.isArray(f.geometry.coordinates)).map(describe);
    if(!found.length){note('Nessun risultato');return}
    $('hits').replaceChildren(...found.map(h=>{const b=document.createElement('button'),a=document.createElement('b'),c=document.createElement('small');a.textContent=h.name;c.textContent=h.sub;b.append(a,c);b.onclick=()=>pickHit(h);return b}));
  });
}
function pickHit(h){endSearch();$('q').blur();choosePlace(h.ll,h.label)}
$('q').oninput=()=>{const t=$('q').value;$('qx').hidden=!t;if(!t){endSearch();return}$('rtop').classList.add('searching');$('hits').hidden=false;qn++;clearTimeout(qt);qt=setTimeout(search,450);placeLoc()};
$('q').onfocus=()=>{if(!$('rtop').classList.contains('searching'))$('q').select()};
$('q').onkeydown=e=>{if(e.key==='Escape'){$('qx').onclick();$('q').blur()}if(e.key==='Enter'){e.preventDefault();if(found.length)pickHit(found[0]);else search()}};
/* il mirino usa la posizione del browser, finché non si torna alla partenza fissa */
const myPlace0=myPlace;myPlace=function(){gps=true;if(manual&&routeLine)removeRoute();myPlace0();fixBar()};
const generate0=generate;generate=function(){if(fixed&&!gps&&!manual)goHome();endAsk();endSearch();generate0()};
function loadFixed(){fixed=readFixed();if(fixed)goHome();else{if(atHome())clearManual();fixBar()}}
/* account Google: lettura del backup */
$('gcard').innerHTML='<h3>I dati del telefono</h3><p id="wstate"></p>'
  +'<div id="wclient"><label class="f">Client ID Google (si inserisce una volta)<input type="text" id="wid" autocomplete="off" spellcheck="false" placeholder="….apps.googleusercontent.com"></label></div>'
  +'<div class="row"><button class="go" id="wsync"></button></div><p id="wmsg"></p><button class="link" id="wout">Esci e cancella i dati da questo browser</button>';
function webState(){
  const d=Web.date();
  $('wstate').textContent=d?'Backup del '+day(d)+', '+uscite(Web.count())+'. Il sito lo legge soltanto, non lo modifica.':'Accedi per vedere uscite, profilo, scarpe e percorsi salvati. Il sito legge il backup, non lo modifica.';
  $('wsync').textContent=d?'Aggiorna dal telefono':'Accedi con Google';$('wout').hidden=!d;$('wclient').hidden=!!window.RUNGO_CLIENT_ID.trim();$('wid').value=Web.clientId();
}
backupState=webState;
$('wid').onchange=()=>{Web.setClient($('wid').value);if(Web.clientId())Web.loadGsi().catch(()=>{})};
$('wsync').onclick=()=>{
  if(!Web.clientId()){$('wmsg').textContent='Prima incolla il Client ID.';return}
  $('wsync').disabled=true;$('wmsg').textContent='Leggo il backup…';
  Web.sync().then(()=>{$('wmsg').textContent='Dati aggiornati.';removeRoute();renderKeys();profileCard()},e=>$('wmsg').textContent=String(e)).then(()=>{$('wsync').disabled=false;webState()});
};
let outArmed=false;
$('wout').onclick=()=>{if(!outArmed){outArmed=true;$('wout').textContent='Tocca ancora per confermare';return}outArmed=false;$('wout').textContent='Esci e cancella i dati da questo browser';
  Web.forget().then(()=>{removeRoute();loadFixed();renderKeys();profileCard();webState();$('wmsg').textContent='Dati cancellati da questo browser.'})};
/* profilo, scarpe e diario si modificano dal telefono */
new MutationObserver(()=>document.querySelectorAll('#pdata input,#pdata .seg button,#goal,#dshoe select,#ddiary input,#ddiary textarea,#ddiary button').forEach(e=>{if(!e.disabled)e.disabled=true}))
  .observe(document.body,{childList:true,subtree:true});
$('pdata').querySelector('.mini').textContent='Si modifica dal telefono.';
loadFixed();webState();tab('home');

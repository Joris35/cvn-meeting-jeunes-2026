import {EVENTS,ranking,timeText,parseEvent} from './core.mjs';
import {API_URL} from './config.mjs';
let distance=25,cat='U10',sex='F',mode='all',source='live',rows=[],snapshot=null,busy=false,imported=[];
const $=id=>document.getElementById(id);
const START=Date.parse('2026-12-12T06:00:00Z');
let nextPoll=0;
const isScheduled=()=>Date.now()<START;
const overview=new URLSearchParams(location.search).get('view')==='direct';
const params=new URLSearchParams(location.search);
if([25,50,100].includes(Number(params.get('distance'))))distance=Number(params.get('distance'));
if(['U10','U11','U12','U13'].includes(params.get('cat')))cat=params.get('cat');
if(['F','M'].includes(params.get('sex')))sex=params.get('sex');
document.body.classList.toggle('overview',overview);
$('overviewBoard').hidden=!overview;
$('detailBoard').hidden=overview;
$(overview?'overviewLink':'detailLink').setAttribute('aria-current','page');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const labels={pap:'Papillon',dos:'Dos',brasse:'Brasse',nl:'Crawl','4n':'4 nages'};
const years={U10:'2016–2020',U11:'2015',U12:'2014',U13:'2013'};
function controls(id,options,selected,set){$(id).replaceChildren(...options.map(([value,label])=>{let b=document.createElement('button');b.textContent=label;b.className=value===selected?'active':'';b.setAttribute('aria-pressed',String(value===selected));b.onclick=()=>{set(value);render();};return b;}));}
function demoRows(){let result=[];for(let y of [2017,2015,2014,2013])for(let s of ['F','M'])for(let i=0;i<7;i++)for(let d of [25,50,100])EVENTS[d].forEach((stroke,j)=>{if(i===5&&j===EVENTS[d].length-1)return;result.push({id:'demo-'+y+s+i,year:y,name:'Nageur test '+String.fromCharCode(65+i),club:'Club fictif '+(i%3+1),sex:s,distance:d,stroke,time:d*59+i*37+j*115+(y-2013)*45,points:Math.max(0,875-i*41-j*29-(y-2013)*35),status:i===6&&j===1?'DSQ':'OK'});});return result;}
function data(){return source==='demo'?demoRows():source==='import'?imported:rows;}
function renderOverview(dataRows){
 const query=$('overviewSearch').value.toLowerCase().trim();
 $('overviewContent').innerHTML=Object.entries(years).map(([category,year])=>'<section class="overview-category"><div class="category-heading"><h3>'+category+'</h3><span class="muted">Naissance '+year+'</span></div><div class="overview-grid">'+[25,50,100].map(d=>'<div class="challenge-col"><div class="challenge-heading">Challenge '+d+' m <span>'+(d===25?'Chronos cumulés':'Points FFN cumulés')+'</span></div>'+['F','M'].map(s=>{
 const group=ranking(dataRows,d,category,s), ranked=group.rankable.filter(a=>(a.name+' '+a.club+' '+a.year).toLowerCase().includes(query));
 return '<article class="mini-board"><div class="mini-head"><h4>'+(s==='F'?'Filles':'Garçons')+'</h4><a href="./?distance='+d+'&amp;cat='+category+'&amp;sex='+s+'">Voir le détail</a></div><div class="mini-meta">'+group.rankable.length+' classé(s) · '+group.pending.length+' en cours · '+group.excluded.length+' non classé(s)</div>'+(ranked.length?'<table class="mini-table"><thead><tr><th>Rang</th><th>Nageur</th><th>Total</th></tr></thead><tbody>'+ranked.map(a=>'<tr class="'+(a.rank===1?'top1':'')+'"><td class="rank">'+a.rank+'</td><td><div class="name">'+esc(a.name)+'</div><div class="small">'+esc(a.club)+' · '+a.year+'</div></td><td>'+(d===25?timeText(a.total):a.total.toLocaleString('fr-FR')+' pts')+'</td></tr>').join('')+'</tbody></table>':'<div class="mini-empty">'+(query?'Aucun nageur classé correspondant.':group.pending.length?'En attente des courses restantes.':'Aucun nageur classé pour le moment.')+'</div>')+'</article>';
 }).join('')+'</div>').join('')+'</div></section>').join('');
}
function render(){const dataRows=data(),group=ranking(dataRows,distance,cat,sex),length=EVENTS[distance].length,query=$('search').value.toLowerCase().trim();
controls('dist',[[25,'25 m'],[50,'50 m'],[100,'100 m']],distance,x=>distance=x);
controls('cat',Object.keys(years).map(x=>[x,x]),cat,x=>cat=x);
controls('sex',[['F','Filles'],['M','Garçons']],sex,x=>sex=x);
controls('mode',[['all','Tous'],['complete','Classés']],mode,x=>mode=x);
$('boardTitle').textContent='Challenge '+distance+' m · '+cat+' '+(sex==='F'?'Filles':'Garçons');$('rule').textContent=distance===25?'Cumul des chronos':'Cumul des points FFN';$('subtitle').textContent='Naissance '+years[cat]+' · '+length+' courses obligatoires · '+group.rankable.length+' classé(s)';
$('swimmerCount').textContent=new Set(dataRows.map(r=>r.id)).size;
$('eventCount').textContent=source==='live'?(snapshot?.events??'—'):new Set(dataRows.map(r=>r.sex+r.distance+r.stroke)).size;
let rowsOut=0;
function table(items,ranked){let filtered=items.filter(a=>(a.name+' '+a.club+' '+a.year).toLowerCase().includes(query));rowsOut+=filtered.length;if(!filtered.length)return '';return '<div class="tablewrap"><table><thead><tr><th>Rang</th><th>Nageur</th><th>Club</th>'+EVENTS[distance].map(x=>'<th>'+labels[x]+'</th>').join('')+'<th>Total</th></tr></thead><tbody>'+filtered.map(a=>'<tr class="'+(a.rank===1?'top1':'')+'"><td class="rank">'+(ranked?({1:'🥇',2:'🥈',3:'🥉'}[a.rank]||a.rank):'—')+'</td><td><div class="name">'+esc(a.name)+'</div><div class="small">'+a.year+' · '+a.done+'/'+length+' courses</div></td><td>'+esc(a.club)+'</td>'+EVENTS[distance].map(k=>{let r=a.races[k];return '<td>'+(r?(r.status!=='OK'?'<span class="status">'+esc(r.status)+'</span>':distance===25?timeText(r.time):(r.points??'—')+'<div class="small">'+timeText(r.time)+'</div>'):'—')+'</td>';}).join('')+'<td>'+(a.bad?'NC':a.done===0?'—':(distance===25?timeText(a.total):a.total.toLocaleString('fr-FR')+' pts'))+(a.complete?'':'<div class="small">'+(a.bad?'Non classé':'Partiel')+'</div>')+'</td></tr>').join('')+'</tbody></table></div>';}
let content=table(group.rankable,true);if(mode==='all'){let pending=table(group.pending,false),excluded=table(group.excluded,false);if(pending)content+='<div class="section-title">Courses incomplètes · non classés</div>'+pending;if(excluded)content+='<div class="section-title">Non classés · forfait, abandon ou disqualification</div>'+excluded;}
if(!rowsOut)content='<div class="empty"><strong>'+ (query?'Aucun nageur trouvé':source==='live'?'Aucune performance à afficher':'Aucun nageur dans ce classement')+'</strong><p>'+(query?'Essaie un autre nom ou club.':source==='live'?'Les résultats apparaîtront ici au fil de leur publication sur LiveFFN.':'Sélectionne un autre challenge ou une autre catégorie.')+'</p></div>';$('table').innerHTML=content;
if(overview)renderOverview(dataRows);
let badge=$('badge'),msg=$('message');badge.classList.toggle('warn',source!=='live'||snapshot?.state!=='live');if(source==='demo'){badge.textContent='DÉMONSTRATION';msg.textContent='Données entièrement fictives — aucun résultat officiel.';}else if(source==='import'){badge.textContent='IMPORT MANUEL';msg.textContent='Résultats issus de fichiers HTML, sans actualisation automatique.';}else{badge.textContent=snapshot?.state==='backup'?'SECOURS':snapshot?.state==='live'?'DIRECT':snapshot?.state==='error'?'CONNEXION INDISPONIBLE':snapshot?.state==='waiting'?'EN ATTENTE':'CONNEXION…';msg.textContent=snapshot?.state==='backup'?'Derniers résultats officiels importés par l’organisation (mise à jour manuelle).':snapshot?.state==='live'?'Résultats provisoires LiveFFN.':snapshot?.state==='error'?('Erreur de récupération. '+(snapshot.updated?'Dernière copie conservée. ':'')+(snapshot.error||'')+' — réessai automatique temporisé.'):snapshot?.state==='waiting'?(isScheduled()?'Meeting samedi 12 décembre : collecte programmée à 7 h. Aucun résultat publié pour le moment.':'Aucun résultat publié pour le moment.'):'Recherche des résultats LiveFFN.';}
$('last').textContent=source==='live'?(snapshot?.updated?'Dernière récupération : '+new Date(snapshot.updated).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris'})+' · actualisation 30 s':'Actualisation automatique toutes les 30 s'):source==='import'?'Import local · pas de synchronisation':'Mode test · données fictives';
$('demo').textContent=source==='live'?'Démonstration':'Retour au direct';
$('backupExport').hidden=source!=='import'||!imported.length;
}
async function refresh(){
 if(busy||source!=='live')return;
 if(isScheduled()){snapshot={state:'waiting',rows:[],events:0,updated:null};rows=[];render();return;}
 if(Date.now()<nextPoll)return;
 busy=true;$('refresh').disabled=true;
 let result;
 try{
  if(!API_URL)throw Error('Adresse du Worker à configurer');
  let r=await fetch(API_URL,{cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('HTTP '+r.status);
  result=await r.json();if(!Array.isArray(result.rows))throw Error('Réponse inattendue');
 }catch(e){result={...(snapshot||{}),rows,state:'error',error:e.message};}
 if(result.state==='error'){
  nextPoll=Date.now()+120000;
  try{
   const r=await fetch('./resultats-secours.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(r.ok){const b=await r.json();if(b.competition===95363&&Array.isArray(b.rows)&&b.rows.length&&Date.parse(b.updated)>=Date.parse(result.updated||'1970-01-01'))result={...b,state:'backup'};}
  }catch{}
 }
 if(snapshot?.state==='backup'&&(!result.rows?.length||Date.parse(snapshot.updated)>Date.parse(result.updated||'1970-01-01')))result={...snapshot,state:'backup'};
 snapshot=result;rows=Array.isArray(result.rows)?result.rows:rows;
 busy=false;$('refresh').disabled=false;render();
}
$('search').addEventListener('input',render);$('overviewSearch').addEventListener('input',render);$('demo').onclick=()=>{source=source==='live'?'demo':'live';render();if(source==='live')refresh();};$('refresh').onclick=()=>{source='live';render();refresh();};$('projection').onclick=()=>{let on=document.body.classList.toggle('project');$('projection').textContent=on?'Quitter la projection':'Mode projection';if(on){document.documentElement.requestFullscreen?.().catch(()=>{});}else if(document.fullscreenElement)document.exitFullscreen?.();};document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement){document.body.classList.remove('project');$('projection').textContent='Mode projection';}});
$('import').onchange=async e=>{let files=[...e.target.files];try{let parsed=(await Promise.all(files.map(async f=>{let html=await f.text();if(!/competition=95363(?:&|&amp;|")/.test(html))throw Error("Fichier ne correspondant pas au Meeting Jeunes 95363.");return parseEvent(html);}))).flat();if(!parsed.length)throw Error('Aucun résultat de séries reconnu dans ces fichiers.');let map=new Map(imported.map(r=>[r.sex+r.distance+r.stroke+r.id,r]));for(let r of parsed)map.set(r.sex+r.distance+r.stroke+r.id,r);imported=[...map.values()];source='import';render();}catch(err){alert(err.message);}finally{e.target.value='';}};
$('export').onclick=()=>{let {rankable}=ranking(data(),distance,cat,sex);if(!rankable.length){alert('Aucun nageur classé dans ce challenge.');return;}const f=v=>'"'+String(v??'').replace(/"/g,'""')+'"';let csv=[['Source','Rang','Nageur','Naissance','Club',...EVENTS[distance].map(k=>labels[k]),'Total'].map(f).join(';'),...rankable.map(a=>[source==='demo'?'DÉMO':source==='import'?'IMPORT':'LIVEFFN PROVISOIRE',a.rank,a.name,a.year,a.club,...EVENTS[distance].map(k=>distance===25?timeText(a.races[k].time):a.races[k].points),distance===25?timeText(a.total):a.total].map(f).join(';'))].join('\r\n');let u=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));let link=document.createElement('a');link.href=u;link.download='CVN-'+source+'-'+distance+'m-'+cat+'-'+sex+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$('backupExport').onclick=()=>{
 if(source!=='import'||!imported.length)return;
 const payload={competition:95363,rows:imported,events:new Set(imported.map(r=>r.sex+r.distance+r.stroke)).size,updated:new Date().toISOString()};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='resultats-secours.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
render();refresh();setInterval(refresh,30000);

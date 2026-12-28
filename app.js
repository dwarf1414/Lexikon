'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').toLocaleLowerCase('de');
let db=null,alliance='Alle',faction='',limit=40;
const alliances=['Alle','Ordnung','Chaos','Tod','Zerstörung'];
const isText=x=>typeof x==='string'&&x.length<=400;
function validate(d){
 if(!d||d.schemaVersion!==1||!isText(d.version)||!isText(d.sourceDate)||!Array.isArray(d.factions)||!Array.isArray(d.units)||d.factions.length>100||d.units.length>10000||!d.units.length)throw Error('Unbekanntes Lexikon-Dateiformat.');
 const fs=new Set();for(const f of d.factions){if(!f||!['id','name','en','alliance'].every(k=>isText(f[k]))||!alliances.slice(1).includes(f.alliance)||fs.has(f.id))throw Error('Ungültige Fraktion.');fs.add(f.id)}
 const seen=new Set();for(const u of d.units){if(!u||!['id','f','en','de','m','role','variant'].every(k=>isText(u[k]))||!fs.has(u.f)||seen.has(u.id)||!Number.isInteger(u.p)||u.p<0||typeof u.terrain!=='boolean'||(u.officialP!==undefined&&(!Number.isInteger(u.officialP)||u.officialP<0))||!Array.isArray(u.v)||u.v.length!==5||!u.v.every(isText)||!Array.isArray(u.w)||u.w.length>100||!u.w.every(w=>Array.isArray(w)&&w.length===8&&w.every(isText)))throw Error('Ungültiges Einheitenprofil.');seen.add(u.id)}
 return d
}
function storage(mode,fn){return new Promise((resolve,reject)=>{if(!window.indexedDB){reject(Error('Lokaler Speicher nicht verfügbar.'));return}let q=indexedDB.open('aos-schlachtenlexikon-private',1);q.onupgradeneeded=()=>q.result.createObjectStore('db');q.onerror=()=>reject(q.error);q.onsuccess=()=>{let conn=q.result;let t=conn.transaction('db',mode),r=fn(t.objectStore('db'));t.oncomplete=()=>{conn.close();resolve(r.result)};t.onerror=()=>{conn.close();reject(t.error)};t.onabort=()=>{conn.close();reject(t.error||Error('Abgebrochen'))}}})}
function name(u){return u.de||u.en}
function pts(u){return u.officialP??u.p}
function stat(label,value){return '<div class="stat"><small>'+label+'</small><b>'+esc(value)+'</b></div>'}
function profile(u){let h=u.v[1],m=u.m,c=u.v[3],total=/^\d+$/.test(h)&&/^\d+$/.test(m)?+h*+m:null,control=/^\d+$/.test(c)&&/^\d+$/.test(m)?+c*+m:null;
 return '<div class="profile"><div class="stats">'+['Bew.','Leben','Schutz','Kontr.','Rettung'].map((l,i)=>stat(l,u.v[i])).join('')+'</div><p class="meta"><strong>'+pts(u)+' P</strong> · '+esc(u.m)+' Modell(e)'+(total!==null?' · '+total+' Leben gesamt':'')+(control!==null?' · '+control+' Basiskontrolle':'')+'</p>'+
 (u.officialP!==undefined&&u.officialP!==u.p?'<p class="note warn">Punkte: bisheriger offizieller Dezember-Katalog '+u.officialP+'; CSV '+u.p+'.</p>':'<p class="note">Punkte: '+(u.officialP!==undefined?'bisheriger offizieller Dezember-Katalog':'Wahapedia CSV (nicht einzeln offiziell abgeglichen)')+'.</p>')+
 (u.w.length?'<div class="weapons">'+u.w.map(w=>'<div class="weapon"><div class="weapon-name"><small>'+esc(w[0])+'</small>'+esc(w[1])+'</div><div class="weapon-grid">'+['RW','A','T','V','W','S'].map((h,i)=>'<div><small>'+h+'</small><b>'+esc(w[2+i])+'</b></div>').join('')+'</div></div>').join('')+'</div><p class="note">RW Reichweite · A Attacken · T Treffen · V Verwunden · W Wucht · S Schaden</p>':'<p class="note">Keine Waffenwerte im Export.</p>')+
 '<p class="note">Grundwerte je Modell; Waffenoptionen, Sonderfähigkeiten, Boni und Mali sind nicht enthalten. – = keine Angabe bzw. nicht anwendbar.</p></div>'
}
function options(){const fs=db?.factions||[];$('alliances').innerHTML=alliances.map(a=>'<button data-alliance="'+a+'" class="'+(alliance===a?'active':'')+'">'+a+'</button>').join('');
 let chosen=fs.find(f=>f.id===faction);
 $('factions').innerHTML=!db?'':chosen?'<button id="allFactions">← '+esc(chosen.alliance)+' · alle Armeen</button><h2>'+esc(chosen.name)+'</h2>':'<h2>Armee wählen</h2><div class="faction-list">'+fs.filter(f=>alliance==='Alle'||f.alliance===alliance).map(f=>'<button data-faction="'+esc(f.id)+'">'+esc(f.name)+'<small>'+esc(f.en)+' · '+db.units.filter(u=>u.f===f.id&&!u.terrain).length+' Einheiten</small></button>').join('')+'</div>';
}
function results(){if(!db){$('results').innerHTML='<p class="note">Bitte zuerst deine private Lexikon-Datenbank auswählen.</p>';return}let q=normalize($('search').value.trim());let ids=new Set(db.factions.filter(f=>alliance==='Alle'||f.alliance===alliance).map(f=>f.id));let list=db.units.filter(u=>ids.has(u.f)&&(!faction||u.f===faction)&&(!q||normalize(name(u)+' '+u.en).includes(q))).sort((a,b)=>name(a).localeCompare(name(b),'de'));
 if(!q&&!faction){$('results').innerHTML='<p class="note">Armee auswählen oder oben direkt nach einer Einheit suchen.</p>';return}
 $('results').innerHTML='<div class="resulthead"><span>'+list.length+' Profile · '+list.filter(u=>!u.terrain).length+' Einheiten</span>'+(q?'<button id="clearSearch">Suche löschen</button>':'')+'</div>'+list.slice(0,limit).map(u=>{const f=db.factions.find(f=>f.id===u.f);return '<details class="unit"><summary><div><strong>'+esc(name(u))+'</strong><small>'+esc((u.de&&u.de!==u.en?u.en+' · ':'')+f.name+' · '+u.variant)+' · '+pts(u)+' P</small></div></summary>'+profile(u)+'</details>'}).join('')+(list.length>limit?'<button id="more">Weitere '+Math.min(40,list.length-limit)+' Profile</button>':'')+(list.length?'':'<p>Keine passenden Einheiten.</p>');
}
function render(){options();results();$('export').disabled=!db;$('remove').disabled=!db;$('dbstatus').textContent=db?db.units.filter(u=>!u.terrain).length+' Einheiten · '+db.units.filter(u=>u.terrain).length+' Geländeprofile · '+db.factions.length+' Armeen · Stand '+db.sourceDate:'Keine Datenbank geladen.'}
$('alliances').addEventListener('click',e=>{let b=e.target.closest('[data-alliance]');if(!b)return;alliance=b.dataset.alliance;faction='';limit=40;render()});
$('factions').addEventListener('click',e=>{let b=e.target.closest('[data-faction]');if(b){faction=b.dataset.faction;alliance=db.factions.find(f=>f.id===faction).alliance;limit=40;render()}else if(e.target.id==='allFactions'){faction='';limit=40;render()}});
$('results').addEventListener('click',e=>{if(e.target.id==='more'){limit+=40;results()}if(e.target.id==='clearSearch'){$('search').value='';limit=40;results()}});
$('search').addEventListener('input',()=>{limit=40;results()});
$('settingsBtn').addEventListener('click',()=>{$('settings').hidden=!$('settings').hidden});
$('file').addEventListener('change',async()=>{let file=$('file').files[0];if(!file)return;try{if(file.size>15*1024*1024)throw Error('Datei zu groß.');let next=validate(JSON.parse(await file.text()));await storage('readwrite',o=>o.put(next,'active'));db=next;alliance='Alle';faction='';limit=40;render();$('settings').hidden=true;if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{})}catch(e){$('dbstatus').textContent='Import nicht gespeichert: '+e.message+' Bisherige Daten bleiben erhalten.'}finally{$('file').value=''}});
$('remove').addEventListener('click',async()=>{if(!confirm('Lokale Lexikon-Daten entfernen? Die Originaldatei bleibt in Dateien.'))return;try{await storage('readwrite',o=>o.delete('active'));db=null;faction='';alliance='Alle';render()}catch(e){$('dbstatus').textContent='Entfernen fehlgeschlagen: '+e.message}});
$('export').addEventListener('click',()=>{if(!db)return;const url=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='AoS_Lexikon_Sicherung_PRIVAT.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)});
(async()=>{try{let stored=await storage('readonly',o=>o.get('active'));if(stored)db=validate(stored)}catch(e){$('dbstatus').textContent=e.message}render();$('settings').hidden=!!db;if('serviceWorker'in navigator){try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;$('offline').textContent='Offline-App bereit.'}catch(e){$('offline').textContent='Offline-Installation nicht bestätigt.'}}})();

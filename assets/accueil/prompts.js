'use strict';
let session='';
const billet=location.hash.slice(1);
history.replaceState(null,'',location.pathname);
window.addEventListener('pagehide',()=>{session='';document.body.replaceChildren()});
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const btn=(a,t,c='line')=>'<button type="button" class="'+c+'" data-op="'+esc(a)+'">'+esc(t)+'</button>';
const labels=['Mes prompts','À traiter','Favoris','Transmissions','Bibliothèque','Mémoire','Archives'];
const etats={idee:'Idée',a_preciser:'À préciser',brouillon:'Brouillon',pret:'Prêt à valider',bloque:'Bloqué',expertise:'Expertise',valide:'Validé',en_attente:'En attente du reçu',divergence:'À vérifier',confirme:'Réception confirmée'};
let page=0,tab=0,id,x,items=[],b,filtre='',busy=false;
async function api(op,e={}){
  const res=await fetch('/api/prompts',{method:'POST',headers:{'Content-Type':'application/json','X-Jeton':session},body:JSON.stringify({op,e})});
  if(!res.ok)throw Error(res.status===403?'Session indisponible. Rouvrir depuis ACCUEIL.':'Opération refusée. Relis le sujet avant de réessayer.');
  const data=await res.json();$('#profil').textContent=data.profil;return data.resultat;
}
async function run(fn){
  if(busy)return;
  busy=true;$('#app').inert=true;$('#alerte').textContent='';
  try{await fn()}catch(err){$('#alerte').textContent=err.message}finally{busy=false;$('#app').inert=false}
}
function liste(){
  $('#items').innerHTML=items.filter(y=>y.titre.toLowerCase().includes(filtre.toLowerCase())).map(y=>'<button data-op="id:'+y.id+'" aria-current="'+(y.id===id)+'">'+(y.favori?'★ ':'')+esc(y.titre)+'<small>V'+y.v+' · '+(y.pause?'En pause':etats[y.etat])+'</small></button>').join('')||'<p class="card">Aucun sujet</p>';
}
async function render(){
  $('#rail').innerHTML='<div class="brand">🪄 PROMPTEUR</div><section>'+labels.map((v,i)=>btn('page:'+i,v,page===i?'on':'')).join('')+'</section><div class="spacer"></div>'+btn('retour','← Tableau','');
  let h='<div class="between"><h1>'+labels[page]+'</h1>'+btn('nouveau','+ Nouveau prompt','primary')+'</div>';
  if([4,5].includes(page)){
    b=await api(page===4?'bibliotheque':'memoire');
    const arr=b.modeles||b.prefs;
    $('#app').innerHTML=h+(arr.map((y,i)=>'<article class="card paper"><h2>'+esc(y.titre||y.cle)+'</h2><p>'+esc(y.but||y.valeur)+'</p>'+(y.but?btn('use:'+i,'Utiliser'):esc(y.etat)+' · '+esc(y.sources.join(', '))+' '+btn('pref:'+i,y.active?'Désactiver':'Valider'))+'</article>').join('')||'<p>Aucune préférence enregistrée.</p>');return;
  }
  items=(await api('point',{archives:page===6})).filter(y=>[!y.archive,y.attente,y.favori,['valide','en_attente','divergence','confirme'].includes(y.etat),false,false,y.archive][page]);
  if(!items.some(y=>y.id===id))id=items[0]?.id;
  x=id?await api('lire',{id}):null;
  h+='<div class="split"><section class="listing paper"><div class="listhead"><div class="search"><input aria-label="Recherche" id="query" placeholder="Rechercher…" value="'+esc(filtre)+'"></div></div><div id="items"></div></section><article class="detail paper">';
  if(x){
    const ro=!!(x.envoi||x.archive||x.pause);
    h+='<div class="head"><div class="label">'+x.id.slice(0,8)+' · V'+x.v+' · '+(x.pause?'En pause':etats[x.etat])+'</div><h2>'+esc(x.titre)+'</h2><div class="meta">'+esc(x.role)+' · '+esc(x.hote)+'</div><div class="tabs">'+['Synthèse','Master prompt','Contrôle','Historique'].map((l,i)=>btn('tab:'+i,l,i===tab?'active':'')).join('')+'</div></div><div class="content">';
    if(tab===0){
      h+='<h3>Intention</h3><p>'+esc(x.but)+'</p>';
      for(const d of x.decisions)h+='<div class="fact">'+esc(d.demande)+' · '+esc(d.reponse)+'</div>';
      const q=x.question;
      if(q)h+='<h3>Décision '+q.repere+' · '+esc(q.demande)+'</h3>'+q.choix.map((c,i)=>ro?esc(c):btn('choix:'+i,c+(i===q.conseil?' · Conseillé':''),'choice')).join('')+'<p>'+esc(q.motif)+'</p>';
      if(x.envoi)h+='<div class="info">'+esc(x.envoi.reformulation||etats[x.etat])+'<br>Requête '+esc(x.envoi.requete)+'</div>';
      else if(!ro)h+='<div class="info">Reprendre avec le PROMPTEUR<br><code>$dev p reprendre '+id+'</code></div>';
    }else if(tab===1){
      h+='<pre id="texte" class="prompt">'+esc(x.texte)+'</pre>'+btn('copier','Copier')+btn('sauver','Garder l’intention');
    }else if(tab===2){
      h+=x.controle?'<p>'+esc(x.controle.erreurs.join(', ')||'Critères vérifiés')+'</p><p>'+(x.controle.simulation?'Simulation de compréhension':'Relecture simple')+'</p>':'Contrôle à effectuer avec le PROMPTEUR.';
      if(!ro&&x.etat==='pret'){const offre=await api('transmettre',{id});h+='<div class="info">'+esc(offre.modele)+' · '+esc(offre.mandat)+'<p>Validation dans la conversation uniquement.</p></div>'}
    }else{
      const history=await api('historique',{id});
      const vus=new Set();
      for(const y of history){if(vus.has(y.v))continue;vus.add(y.v);h+='<div class="entry"><p>V'+y.v+' · '+esc(y.but)+'</p>'+(!ro&&y.v!==x.v?btn('restore:'+y.rev,'Reprendre cette version'):'')+'</div>'}
    }
    h+='</div><div class="foot"><div class="actions">'+btn('favori',x.favori?'Retirer des favoris':'Favori')+btn('dupliquer','Dupliquer');
    if(!ro)h+=btn('modifier','Modifier')+btn('pause','Pause');
    if(x.pause&&!x.archive)h+=btn('reprendre','Reprendre');
    if(!x.envoi||x.etat==='confirme')h+=x.archive?btn('desarchiver','Restaurer'):btn('archiver','Archiver');
    h+='</div></div>';
  }else h+='<div class="card">Sélectionne un sujet ou prépare une nouvelle intention.</div>';
  $('#app').innerHTML=h+'</article></div>';liste();
  $('#query').oninput=e=>{filtre=e.target.value;liste()};
}
function formulaire(op,y={}){
  const m=$('#modal');
  m.innerHTML='<form><h2>Intention</h2><label>Titre<input name="titre" maxlength="140" required></label><label>Objectif<textarea name="but" maxlength="12000" required></textarea></label><div class="actions">'+btn('annuler','Annuler')+'<button class="primary" type="submit">Enregistrer</button></div></form>';
  const f=m.querySelector('form');for(const k of ['titre','but'])f.elements[k].value=y[k]||'';
  f.onsubmit=e=>{e.preventDefault();run(async()=>{let a=await api(op,{id:y.id,rev:y.rev,...Object.fromEntries(new FormData(f))});id=a.id;page=tab=0;filtre='';m.close();await render()})};
  m.showModal();
}
$('#menu').onclick=()=>$('#rail').classList.toggle('visible');
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#rail').classList.remove('visible')});
document.addEventListener('click',ev=>{
  const a=ev.target.closest('[data-op]');if(!a)return;
  $('#rail').classList.remove('visible');
  run(async()=>{
    const [op,n]=a.dataset.op.split(':');
    if(op==='retour')return history.back();
    if(op==='annuler')return $('#modal').close();
    if(op==='nouveau'||op==='modifier')return formulaire(op,op==='modifier'?x:{});
    if(op==='copier')return navigator.clipboard.writeText(x.texte);
    if(op==='page'){page=Number(n);tab=0;filtre='';id=null}
    else if(op==='tab')tab=Number(n);
    else if(op==='id'){id=n;tab=0}
    else if(op==='pref'){const f=b.prefs[n];await api(f.active?'oublier':'reactiver',{rev:b.rev,cle:f.cle})}
    else if(op==='use'){
      const y=b.modeles[n],champs=[...new Set(Array.from(y.but.matchAll(/{{([a-z0-9_]+)}}/gi),m=>m[1]))];
      if(!champs.length)return formulaire('nouveau',{titre:y.titre,but:y.but});
      const m=$('#modal');
      m.innerHTML='<form><h2>'+esc(y.titre)+'</h2>'+champs.map(k=>'<label>'+esc(k)+'<input required name="'+esc(k)+'"></label>').join('')+'<button class="primary" type="submit">Créer le brouillon</button></form>';
      m.querySelector('form').onsubmit=event=>{event.preventDefault();const variables=Object.fromEntries(new FormData(event.target));run(async()=>{
        const z=await api('utiliser',{id:y.id,variables});id=z.id;page=tab=0;filtre='';m.close();await render();
      })};m.showModal();return;
    }
    else if(op==='sauver'){const lib=await api('bibliotheque');await api('sauver',{rev:lib.rev,sujet:id});page=4}
    else{
      const y=await api(op==='choix'?'choisir':op==='restore'?'restaurer':op,{id,rev:x.rev,...(n?{index:Number(n),avant:Number(n)}:{})});
      id=y.id;tab=0;if(['dupliquer','desarchiver'].includes(op))page=0;
    }
    await render();
  });
});
run(async()=>{
  const r=await fetch('/api/prompts/ouvrir',{method:'POST',headers:{'X-Jeton':billet},cache:'no-store'});
  if(!r.ok)throw Error('Rouvre les prompts depuis le tableau pour obtenir une nouvelle session.');
  session=(await r.json()).cle;await render();
});

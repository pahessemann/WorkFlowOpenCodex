// Vue en lecture seule. La collecte ne transporte ni mémoire brute ni historique de chat.
const jour = 86400000;
const texte = x => String(x ?? '').replace(/\s+/g,' ').trim();
const date = x => Number.isFinite(Date.parse(x)) ? new Date(x).toISOString() : null;
const quand = x => x ? new Date(x).toLocaleString('fr-FR',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : 'date inconnue';
const recent = (le,now) => !!le && now >= Date.parse(le) && now-Date.parse(le)<jour;
const fil = id => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) ? 'codex://threads/'+id : null;
const valeurs = o => Object.values(o || {});
const nom = x => x.prive ? 'Mission privée' : texte(x.objet || x.titre || x.issue || x.role);
const joindre = (...m) => m.filter(Boolean).join(' · ');
const voila = a => a && !a.prive ? [a.id+' — '+a.question,...a.options.map(o=>o.code+' — '+o.libelle+' → '+o.consequences),
  'Conseil '+a.conseil+' — '+a.motif,'Portée du GO — '+a.go,'Réponse — '+a.reponse].map(texte) : [];

export function collecter({cfg,reg,campagnes,dossiers,issues,lireLigneEtat,now,alertes}) {
  const taches=[], groupes=[], hote=cfg.hote;
  const ajouter=t=>taches.push({hote,...t});
  const ouverts=valeurs(reg).filter(x=>['CADRE','DEV'].includes(x.role) && !x.remplace_par &&
    !['perso','personnel'].includes(x.profil) && !x.personnel && !x.archive_le && x.statut!=='archive');
  const responsable=id=>{
    const vus=new Set();
    while(reg[id]?.remplace_par){
      if(vus.has(id)){alertes.push('Relais circulaire à vérifier');return;}
      vus.add(id);id=reg[id].remplace_par;
    }
    const x=reg[id];
    if(x && !x.clos && !['archive','clos','a_creer'].includes(x.statut))return x;
  };
  for(const c of campagnes){
    const liste=issues(c), fin=c.statut==='close';
    const projet=texte(c.projet||c.id), ferme=recent(c.close_le,now);
    if(!fin || ferme) groupes.push({id:c.id,projet,etat:c.statut,le:date(c.close_le||c.maj),total:liste.length,
      closes:liste.filter(i=>i.statut==='close').length,lien:fil(responsable(c.chat)?.chat_id),go:!fin && !!c.attente_go});
    for(const i of liste){
      const clos=i.statut==='close', le=date(clos?i.close_le:i.arret?.le||i.maj||i.admise_le||c.maj);
      if(clos?!recent(le,now):fin)continue;
      const agent=responsable(i.chat || i.dev?.chat) || ouverts.find(x=>x.campagne===c.id && x.issue===i.linear_id && !x.clos);
      const a=i.arret;
      const deps=(i.blocked_by||[]).filter(id=>!liste.some(j=>j.linear_id===id && j.statut==='close'));
      ajouter({type:'issue',cle:'issue/'+c.id+'/'+i.linear_id,projet,campagne:c.id,phase:c.statut,issue:i.linear_id,
        nom:joindre(i.linear_id,texte(i.titre||i.title)),role:agent?.role || (c.mode==='supervise'?'SUP':'AUTO'),
        lien:fil(agent?.chat_id || responsable(c.chat)?.chat_id),le,etat:i.statut,termine:clos,
        rappel:!clos && c.statut!=='en_cours' && a?.rappel ? a.rappel.split(/\r?\n/) : [],
        action:!clos && c.statut==='en_pause' && a?.attend==='paul'?texte(a.quoi):null,
        dependances:deps,attend:a?.attend,suite:clos?'':a?joindre(a.attend,texte(a.quoi)):deps.length?'Dépend de '+deps.join(', '):'',bloque:!clos && !!(a || i.statut==='bloquee')});
    }
  }
  // Une mission est une unité de travail. Un même responsable peut en porter plusieurs.
  const porteurs=new Set(), arbitres=new Set();
  for(const d of dossiers){
    const m=d.m, p=m.projet;
    if(d.clos || !p || ['perso','personnel'].includes(p.profil))continue;
    const a=m.arbitrages?.[m.arbitrage];
    for(const [type,liste] of [['sujet',m.sujets],['mission',m.missions]]){
      for(const s of valeurs(liste)){
        if(['resolu','terminee'].includes(s.etat))continue;
        const x=responsable(d.roles[s.responsable||'cadre']);
        const prive=!!(p.prive||s.prive||x?.prive);
        const decision=type==='sujet' && a?.sujet===s.id && a.etat==='actif';
        const le=date(s.maj||x?.derniere_ligne_le);
        const messages=valeurs(d.messages).filter(v=>type==='mission' && v.mission===s.id && v.etat!=='cloturee');
        const alerte=messages.some(v=>v.alerte || v.etat==='resultat');
        const role=x?.role || (type==='sujet'?'CADRE':'DEV');
        const rappel=decision && !prive ? voila(a) : [];
        if(x)porteurs.add(x.chat_id);
        if(x && decision)arbitres.add(x.chat_id);
        ajouter({type,cle:prive?null:type+'/'+d.id+'/'+s.id,role,projet:prive?'Privé':p.id,campagne:prive?null:s.campagne||p.campagne,
          nom:prive?'Mission privée':texte(s.titre||s.action||s.id),etat:s.etat,le,lien:prive?null:fil(x?.chat_id),
          suite:prive?'':joindre(texte(s.derniere),texte(s.motif),texte(s.prochaine)),rappel,bloque:s.etat==='bloquee',
          controle:alerte?'Accusé ou intégration à vérifier':!x?'Responsable à vérifier':s.etat==='a_revoir'?'Révision nécessaire':'',
          action:decision && !prive && !a.prive && !p.campagne?texte(a.question):null});
      }
    }
  }
  for(const x of ouverts){
    const ferme=x.clos||x.statut==='clos', prive=!!x.prive;
    const le=date(ferme?x.clos_le||x.derniere_ligne_le:x.derniere_ligne_le);
    if(ferme && !recent(le,now))continue;
    const ligne=!prive && lireLigneEtat(x.derniere_ligne||x.ligne_etat);
    const etat=ligne?.etat||x.etat_ligne||x.statut;
    const attente=x.statut==='attente_go';
    const action=attente && ligne?.etat==='À TOI' && !/^rien[.!]?$/i.test(ligne.toi)?texte(ligne.toi):null;
    const controle=x.statut==='a_creer'?'Ouverture à confirmer':ferme?'':prive?'État privé à vérifier dans le fil':
      !ligne||x.ligne_absente?'État absent ou illisible':ligne.statut!==x.statut || (attente&&!action)?'État contradictoire':'';
    const id=x.chat_id;
    const issue=x.issue || (x.lien?.type==='issue'?x.lien.id:null);
    const campagne=x.campagne || (x.lien?.type==='campagne'?x.lien.id:null);
    ajouter({type:'fil',cle:prive?null:'fil/'+id,role:x.role,nom:nom(x),hote:x.hote||hote,
      projet:prive?'Privé':texte(x.projet)||'Sans projet identifié',etat,le,termine:!!ferme,controle,action,
      porteur:porteurs.has(id),arbitre:arbitres.has(id),campagne:prive?null:campagne,issue:prive?null:issue,
      lien:prive||x.statut==='a_creer'?null:fil(id),suite:texte(ligne?.quoi),bloque:etat==='BLOQUÉ'});
  }
  return {hote,taches,groupes,alertes};
}

export function consolider(p,sources,now,formatLigne){
  const alertes=[...new Set(sources.flatMap(s=>s.alertes))];
  const groupes=sources.flatMap(s=>s.groupes);
  const taches=[], uniques=new Map(), actions=p.actions_paul;
  const toutes=sources.flatMap(s=>s.taches);
  const issues=toutes.filter(t=>t.type==='issue');
  const decisions=new Set(toutes.filter(t=>t.type==='sujet'&&t.action&&t.lien).map(t=>t.lien));
  for(const t of toutes){
    if(t.type==='fil' && t.issue && !t.campagne && !t.termine && t.role==='DEV' && !issues.some(i=>i.issue===t.issue)){
      const autre=taches.find(x=>x.type==='fil' && x.role==='DEV' && !x.termine && x.issue===t.issue && !x.campagne && x.cle!==t.cle);
      if(autre){autre.controle='Plusieurs fils pour la même issue · vérifier le responsable';continue;}
    }
    if(t.cle && uniques.has(t.cle)){
      const autre=uniques.get(t.cle);
      if(t.etat!==autre.etat || t.le!==autre.le)autre.controle='Relevés divergents';
      continue;
    }
    if(t.cle)uniques.set(t.cle,t);
    if(t.type==='fil'){
      const cibles=t.issue?issues.filter(i=>i.issue===t.issue && (!t.campagne||i.campagne===t.campagne)):[];
      if(cibles.length===1 && t.role==='DEV'){
        const cible=cibles[0];
        if(!t.termine && !cible.termine){
          cible.lien=t.lien||cible.lien;
          cible.role=t.role;
          cible.suite=joindre(cible.suite,t.suite);
          if(t.action&&!cible.bloque)cible.controle='Attente du DEV à rapprocher de la campagne';
          continue;
        }
        if(t.termine)continue;
      }
      if(t.campagne && !groupes.some(g=>g.id===t.campagne))t.controle='Rattachement à vérifier';
      if(cibles.length)t.controle='Lien avec la campagne à vérifier';
      if(t.porteur && (!t.action || t.arbitre || decisions.has(t.lien)) && !t.controle)continue;
    }
    if(!t.termine && t.type!=='issue' && !t.controle && !recent(t.le,now))t.controle=t.le?'État ancien ou horloge à vérifier':'État non daté';
    if(t.type==='issue'){
      const arret=p.campagnes.find(c=>c.campagne===t.campagne)?.arrets.find(a=>a.issue===t.issue);
      if(arret){t.bloque=true;t.attend=arret.attend;t.suite=joindre(arret.qui,texte(arret.quoi));}
    }
    taches.push(t);
  }
  for(const a of actions){
    const cible=issues.filter(t=>a.issues.includes(t.issue)&&a.campagnes.includes(t.campagne));
    a.rappels=p.campagnes.filter(c=>a.campagnes.includes(c.campagne)).flatMap(c=>c.arrets)
      .filter(x=>a.issues.includes(x.issue)&&x.rappel).map(x=>x.rappel);
    a.le=cible.map(t=>t.le).filter(Boolean).sort()[0];
    a.liens=[...new Set(cible.map(t=>t.lien).filter(Boolean))];
  }
  for(const t of taches)if(t.action&&!t.controle&&!t.termine){
    actions.push({action:joindre(t.nom,t.action),rappels:t.rappel?.filter((r,i)=>i!==0||!r.endsWith(t.action)),le:t.le,liens:t.lien?[t.lien]:[],issues:[],campagnes:t.campagne?[t.campagne]:[],debloque:1,travail:true});
  }
  for(const g of groupes)if(g.go)actions.push({action:'Valider la livraison de '+g.id,le:g.le,liens:g.lien?[g.lien]:[],issues:[],campagnes:[g.id],debloque:1,travail:true});
  actions.sort((a,b)=>b.debloque-a.debloque || (a.le||'~').localeCompare(b.le||'~'));
  const ouverts=taches.filter(t=>!t.termine);
  const statut=new Map(groupes.map(g=>[g.id,g.etat]));
  for(const t of taches){
    const phase=t.phase || statut.get(t.campagne);
    const actif=!t.termine && (!phase || phase==='en_cours');
    t.dependance_hors_activite=!t.termine && !actif && !!t.dependances?.length;
    t.bloque=!!(actif && t.bloque && (!t.controle || t.type==='issue'));
    if(t.controle){
      // Une ancienne demande ne doit redevenir ni un ordre ni une décision par un autre rendu.
      t.action=null;
      t.rappel=[];
      if(t.etat==='À TOI'||t.etat==='attente_go')t.etat='à reconfirmer';
    }
    t.famille=t.termine?'termine':t.etat==='a_creer'?'ouverture':t.type==='issue'?'issue':
      t.role==='CADRE'?'cadre':t.role==='DEV'&&!t.campagne?'dev':'lie';
    t.libelle=libelle(t);
    t.situation=situation(t);
  }
  const blocages=ouverts.filter(t=>t.bloque);
  const bilan={
    decisions:actions.length,cadrages:ouverts.filter(t=>t.famille==='cadre').length,
    ouvertures:ouverts.filter(t=>t.famille==='ouverture').length,
    dev_independants:ouverts.filter(t=>t.famille==='dev').length,
    campagnes:groupes.filter(g=>g.etat!=='close').length,
    en_cours:ouverts.filter(t=>!t.controle&&!t.bloque&&(!t.campagne||statut.get(t.campagne)==='en_cours')&&['EN COURS','en_cours','investigation','preflight','revue','recette'].includes(t.etat)).length,
    blocages:blocages.length,dependances_hors_activite:ouverts.filter(t=>t.dependance_hors_activite).length,
    verifications:ouverts.filter(t=>t.controle).length,termines:taches.length-ouverts.length
  };
  const perimetre=[...new Set(sources.map(s=>s.hote==='local'?'poste':s.hote).filter(Boolean))];
  const services=[];
  const sauvegarde=p.ressources?.volume?.sauvegarde;
  if(sauvegarde?.resultat && !['success','inconnu'].includes(sauvegarde.resultat)){
    const systeme=texte(sauvegarde.le).match(/^(?:[A-Za-z]+ )?(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) (CEST|CET)$/);
    const le=systeme?date(systeme[1]+'T'+systeme[2]+(systeme[3]==='CEST'?'+02:00':'+01:00')):date(sauvegarde.le);
    services.push('Échec de la sauvegarde sur '+p.ressources.hote+(le?' le '+quand(le):'')+'. Cause à vérifier.');
  }
  p.suivi={bilan,taches,groupes,alertes,perimetre,services};
  const attente=actions[0];
  const court=joindre(alertes.length?'Point partiel':'Point global',
    nombre(actions.length,'action'),bilan.verifications && nombre(bilan.verifications,'état')+' à vérifier',
    bilan.blocages && nombre(bilan.blocages,'blocage actif','blocages actifs'),services.length?'alerte de sauvegarde':'');
  p.ligne_etat=formatLigne(attente?'⏸':alertes.length?'⛔':'✅',court,
    attente?courtTexte(attente.action,115)+(actions.length>1?' (+'+(actions.length-1)+')':''):'rien');
  return p;
}

const nombre=(n,un,plus=un+'s')=>n+' '+(n>1?plus:un);
const etats={en_pause:'En pause',en_attente:'En attente',en_cours:'En cours',fusionnee:'Fusionnée',bloquee:'Bloquée',
  brouillon:'Brouillon',close:'Clôturée',clos:'Terminé',actif:'Inscrit',a_creer:'Ouverture à confirmer',
  'EN COURS':'En cours','EN ATTENTE':'En attente','À TOI':'Décision demandée','BLOQUÉ':'Bloqué','TERMINÉ':'Terminé'};
const etat=x=>etats[x] || texte(x).replaceAll('_',' ');
function courtTexte(s,max=90){
  const v=texte(s).replace(/\b[\da-f]{20,}\b/gi,m=>m.slice(0,8)+'…')
    .replace(/\bop_[\w-]{15,}/g,'opération référencée').replace(/https?:\/\/\S+|(?:[A-Z]:\\|\/(?:home|mnt|var|etc)\/)\S+/gi,'référence du fil');
  if(v.length<=max)return v;
  const debut=v.slice(0,max-1);
  return debut.slice(0,debut.lastIndexOf(' ')>max/2?debut.lastIndexOf(' '):max-1)+'…';
}
function libelle(t){
  const sujet=t.nom.replace(/^nouveau-cadrage-/i,'').replace(/\s+[-·]\s+/g,' · ');
  return courtTexte(joindre(t.projet && !['general','Privé','Sans projet identifié'].includes(t.projet)
    && !sujet.toLowerCase().includes(t.projet.toLowerCase()) && t.type!=='issue'?t.projet.replaceAll('-',' '):'',sujet),58);
}
function situation(t){
  if(t.termine)return courtTexte(t.suite)||'Terminé';
  if(t.controle){
    if(t.controle==='État ancien ou horloge à vérifier'){
      // Ne pas citer une ancienne consigne exécutable. Le lien garde le contexte.
      const fait=texte(t.suite).split(/[,;]|\s·\s/)[0];
      const descriptif=/\b(prêt[e]?|faites?|fait|terminé[e]?|fini[e]?|livré[e]?|fusionné[e]?|redémarré[e]?|posé[e]?|clôturé[e]?|attend|attente)\b/i.test(fait)
        && !/\$dev|\bGO\b|\b(?:lancer|déployer|envoyer|publier|exécuter|valider|refaire|ouvrir)\b/i.test(fait);
      if(/archivage|prêt à archiver/i.test(fait))return 'Archivage évoqué · à vérifier';
      if(/attends? (ton choix|le sujet)/i.test(fait))return 'Choix ou sujet à reconfirmer';
      return descriptif?'À reconfirmer · '+courtTexte(fait,80):'Ancien état à reconfirmer';
    }
    return courtTexte(t.controle);
  }
  if(t.action)return 'Décision demandée';
  if(t.type==='issue'&&t.attend==='paul')return 'Décision demandée';
  return joindre(etat(t.etat),courtTexte(t.suite,72));
}
const cellule=x=>texte(x).replaceAll('|','¦').replace(/[<>`*\[\]\\]/g,'');
const sujet=(label,url)=>url?'['+cellule(label)+']('+url+')':cellule(label);
function tableau(L,titres,lignes,vide){
  if(!lignes.length){L.push(vide);return;}
  const ligne=cells=>'| '+cells.join(' | ')+' |';
  L.push(ligne(titres),ligne(titres.map(()=>'---')),...lignes.map(ligne));
}
const jourCourt=le=>le?quand(le).slice(0,5):'—';
function progression(g){
  const n=g.total?Math.min(g.closes===g.total?5:4,Math.round(5*g.closes/g.total)):0;
  return '🟩'.repeat(n)+'⬜'.repeat(5-n)+' '+g.closes+'/'+g.total;
}

export function synthese(p,tempsRestant,h){
  const {bilan:b,groupes,taches,alertes,services,perimetre}=p.suivi;
  const L=['## 📊 Point du '+quand(p.genere_le)+' · '+perimetre.join(' et '),'','**Ce que tu dois faire**',''];
  if(!p.actions_paul.length)L.push('Aucune décision confirmée dans les données disponibles.');
  for(const [i,a] of p.actions_paul.entries()){
    const cible=a.issues.length?' — débloque '+nombre(a.debloque,'issue')+' ('+a.issues.join(', ')+')':'';
    const liens=a.liens.map((url,k)=>sujet(a.liens.length===1?'Ouvrir le fil':'Fil '+(k+1),url));
    L.push((i+1)+'. '+joindre(a.action+cible,...liens));
    for(const rappel of new Set(a.rappels||[]))L.push('   - '+rappel.replaceAll('\n','\n     '));
  }
  for(const alerte of alertes)L.push('','⚠ **Point partiel** — '+alerte);
  for(const msg of services)L.push('','🔴 **Alerte infrastructure** — '+msg);
  const par=f=>taches.filter(t=>t.famille===f);
  const ordre={en_cours:0,en_pause:1,brouillon:2};
  const campagnes=groupes.filter(g=>g.etat!=='close').sort((a,b)=>ordre[a.etat]-ordre[b.etat]);
  const nombreEtat=s=>campagnes.filter(g=>g.etat===s).length;
  L.push('');
  tableau(L,['Activité','Nombre','Situation'],[
    ['🟣 Cadrages',b.cadrages,nombre(par('cadre').filter(t=>t.controle).length,'état')+' à vérifier'],
    ['🟢 Campagnes',b.campagnes,joindre(nombreEtat('en_cours')+' en cours',nombreEtat('en_pause')+' en pause',nombre(nombreEtat('brouillon'),'brouillon'))],
    ['🔵 DEV indépendants',b.dev_independants,nombre(par('dev').filter(t=>t.controle).length,'état')+' à vérifier'],
    ['🟠 États à vérifier',b.verifications,b.ouvertures?'Dont '+nombre(b.ouvertures,'ouverture')+' à confirmer':'Tous travaux confondus'],
    ['✅ Terminés en 24 h',b.termines,b.en_cours?nombre(b.en_cours,'travail en cours','travaux en cours'):'Aucun travail actif confirmé']
  ]);
  L.push('','### 🟢 **Campagnes**','');
  tableau(L,['Campagne','Avancement','État'],campagnes.map(g=>[sujet(g.id,g.lien),progression(g),etat(g.etat)]),'Aucune campagne ouverte signalée.');
  const cloture=p.campagnes.filter(c=>c.total && !c.reste && c.statut==='en_cours');
  if(cloture.length)L.push('','**Campagnes à clôturer**','',...cloture.map(c=>'- '+c.campagne+' : toutes les issues sont closes. Vérifier le bilan.'));
  L.push('','**Blocages**','');
  if(!b.blocages)L.push('Aucun blocage actif confirmé.');
  else L.push(nombre(b.blocages,'blocage actif','blocages actifs')+' dans les travaux suivis.');
  if(b.dependances_hors_activite)L.push('',
    nombre(b.dependances_hors_activite,'issue dépend','issues dépendent')+' d’autres travaux dans des campagnes en pause ou en préparation.');
  L.push('','**État par campagne**','');
  if(!campagnes.length)L.push('Aucun délai à estimer.');
  for(const g of campagnes){
    const c=p.campagnes.find(x=>x.campagne===g.id);
    const items=par('issue').filter(t=>t.campagne===g.id);
    const micro=items.map(t=>sujet(t.issue,t.lien!==g.lien?t.lien:null)+' · '+cellule(t.situation));
    if(micro.length>1){
      L.push('- **'+cellule(g.id)+'**',...micro.map(v=>'  - '+v));
    }else L.push('- **'+cellule(g.id)+'** — '+(micro[0]||'Aucune issue restante.'));
    if(c){
      const e=c.estimation;
      L.push('  - '+nombre(c.closes_24h,'clôture')+' en 24 h · '+c.reste+' à traiter · '+tempsRestant(e)
        +(e.plafond_sans_toi<c.total?' · sans décision, '+h(e.sinon)+' pour atteindre '+e.plafond_sans_toi+'/'+c.total:''));
    }
  }
  const sections=[['cadre','🟣 Cadrages'],['dev','🔵 DEV indépendants'],['lie','🔗 Travaux liés'],['termine','✅ Terminés en 24 h']];
  for(const [type,titre] of sections){
    const items=par(type).sort((a,b)=>(b.le||'').localeCompare(a.le||''));
    if(!items.length)continue;
    L.push('','### '+titre,'');
    tableau(L,['Sujet','Dernière situation connue','Date'],items.map(t=>[sujet(t.libelle,t.lien),cellule(t.situation),jourCourt(t.le)]));
  }
  const ouvertures=par('ouverture');
  if(ouvertures.length)L.push('','**Ouvertures à confirmer** — '+ouvertures.map(t=>cellule(t.libelle)).join(', '));
  const fins=groupes.filter(g=>g.etat==='close');
  if(fins.length)L.push('','Campagnes clôturées en 24 h — '+fins.map(g=>sujet(g.id,g.lien)).join(', '));
  return L;
}

// Vue en lecture seule. La collecte ne transporte ni mémoire brute ni historique de chat.
const jour = 86400000;
const texte = x => String(x ?? '').replace(/\s+/g,' ').trim();
const date = x => Number.isFinite(Date.parse(x)) ? new Date(x).toISOString() : null;
const quand = x => x ? new Date(x).toLocaleString('fr-FR',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : 'date inconnue';
const recent = (le,now) => !!le && now >= Date.parse(le) && now-Date.parse(le)<jour;
const fil = id => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) ? 'codex://threads/'+id : null;
const valeurs = o => Object.values(o || {});
const nom = x => x.prive ? 'Mission privée' : texte(x.objet || x.titre || x.issue || x.role);
const lien = t => t.lien ? '[ouvrir le fil]('+t.lien+')' : '';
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
        suite:clos?'':a?joindre(a.attend,texte(a.quoi)):deps.length?'Dépend de '+deps.join(', '):'',bloque:!clos && !!(a || deps.length || i.statut==='bloquee')});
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
  return {taches,groupes,alertes};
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
      if(arret){t.bloque=true;t.suite=joindre(arret.qui,texte(arret.quoi));}
    }
    taches.push(t);
  }
  for(const a of actions){
    const cible=issues.filter(t=>a.issues.includes(t.issue)&&a.campagnes.includes(t.campagne));
    a.le=cible.map(t=>t.le).filter(Boolean).sort()[0];
    a.liens=[...new Set(cible.map(t=>t.lien).filter(Boolean))];
  }
  for(const t of taches)if(t.action&&!t.controle&&!t.termine){
    actions.push({action:joindre(t.nom,t.action),le:t.le,liens:t.lien?[t.lien]:[],issues:[],campagnes:t.campagne?[t.campagne]:[],debloque:1,travail:true});
  }
  for(const g of groupes)if(g.go)actions.push({action:'Valider la livraison de '+g.id,le:g.le,liens:g.lien?[g.lien]:[],issues:[],campagnes:[g.id],debloque:1,travail:true});
  actions.sort((a,b)=>b.debloque-a.debloque || (a.le||'~').localeCompare(b.le||'~'));
  const ouverts=taches.filter(t=>!t.termine);
  const aCreer=ouverts.filter(t=>t.etat==='a_creer');
  const bilan={decisions:actions.length,cadrages:ouverts.filter(t=>t.role==='CADRE'&&t.etat!=='a_creer').length,
    ouvertures:aCreer.length,dev_independants:ouverts.filter(t=>t.role==='DEV'&&!t.campagne&&t.etat!=='a_creer').length,
    campagnes:groupes.filter(g=>g.etat!=='close').length,
    en_cours:ouverts.filter(t=>!t.controle&&!t.bloque&&(!t.phase||t.phase==='en_cours')&&['EN COURS','en_cours','investigation','preflight','revue','recette'].includes(t.etat)).length,
    blocages:ouverts.filter(t=>t.bloque).length,verifications:ouverts.filter(t=>t.controle).length,
    termines:taches.length-ouverts.length};
  p.suivi={bilan,taches,groupes,alertes};
  if(alertes.length||bilan.verifications||actions.some(a=>a.travail)){
    const attente=actions[0];
    const court=joindre(alertes.length?'Point partiel':'Point global',actions.length+' action(s)',bilan.verifications+' état(s) à vérifier');
    p.ligne_etat=formatLigne(attente?'⏸':alertes.length?'⛔':'✅',court,attente?attente.action+(actions.length>1?' (+'+(actions.length-1)+')':''):'rien');
  }else if(!actions.length&&(groupes.length!==p.campagnes.length || taches.some(t=>t.type!=='issue'))){
    p.ligne_etat=formatLigne('✅','Point global · '+bilan.campagnes+' campagne(s) · '+bilan.cadrages+' cadrage(s) · '+bilan.dev_independants+' DEV indépendant(s) · aucune décision signalée');
  }
  return p;
}

export function synthese(p){
  if(!p.suivi)return [];
  const {bilan:b,groupes,taches,alertes}=p.suivi;
  const L=['**Pilotage global**', '',
    joindre(b.decisions+' décision(s)',b.en_cours+' en cours',b.blocages+' blocage(s)',b.verifications+' à vérifier',b.termines+' terminé(s) en 24 h'),
    joindre(b.cadrages+' cadrage(s)',b.dev_independants+' DEV indépendant(s)',b.campagnes+' campagne(s) ouvertes',b.ouvertures?b.ouvertures+' ouverture(s) à confirmer':''),
    ...alertes.map(a=>'⚠️ **Point partiel** — '+a),'','**À toi maintenant**',''];
  if(!p.actions_paul.length)L.push('Aucune action confirmée dans les données disponibles.');
  p.actions_paul.forEach((a,i)=>L.push((i+1)+'. '+joindre(a.action, a.debloque>1?a.debloque+' tâches concernées':'',
    a.le&&quand(a.le),a.liens.map((url,k)=>'[fil '+(k+1)+']('+url+')').join(' '))));
  const etats={en_pause:'En pause',a_creer:'À créer',en_attente:'En attente',en_cours:'En cours',fusionnee:'Fusionnée',bloquee:'Bloquée',close:'Close',clos:'Terminé',actif:'Inscrit',attente_go:'GO signalé'};
  const ligne=t=>'- '+joindre('**'+t.role+'**',t.nom,t.campagne,etats[t.etat]||t.etat,quand(t.le),t.hote,t.suite,
    t.controle?'⚠ '+t.controle:'',t.controle&&t.action?'Dernière demande — '+t.action:'',lien(t));
  const incertains=taches.filter(t=>t.controle && !t.termine);
  if(incertains.length){
    const raisons=new Map();
    for(const t of incertains)raisons.set(t.controle,1+(raisons.get(t.controle)||0));
    L.push('','**À vérifier**','',...[...raisons].map(([cause,n])=>'- '+cause+' ('+n+')'));
  }
  const projets=new Set([...groupes,...taches.filter(t=>!t.termine)].map(t=>t.projet));
  for(const projet of [...projets].sort()){
    L.push('','**'+projet+'**','');
    for(const g of groupes.filter(g=>g.projet===projet)){
      L.push('- '+joindre(g.id,({en_pause:'En pause',brouillon:'Brouillon',en_cours:'En cours',close:'Clôturée'})[g.etat]||g.etat,g.closes+'/'+g.total,quand(g.le),lien(g)));
    }
    for(const t of taches.filter(t=>t.projet===projet&&!t.termine)){
      L.push(ligne(t),...(t.rappel||[]).map(r=>'  - '+r));
    }
  }
  const fins=taches.filter(t=>t.termine);
  if(fins.length)L.push('','**Terminés en 24 h**','',...fins.map(t=>ligne(t)+' · '+t.projet));
  return [...L,''];
}

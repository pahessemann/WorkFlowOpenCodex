import {operations412,ressources,retenu412} from './ressources412.mjs'
import {inspection,ecartsMissions,prevolResultat,etats412,visible412} from './fronts412.mjs'
import {archivesCodex} from './point-codex.mjs'
// Une seule autorité par dossier. Les agents accèdent au même pilote, y compris via le relais SSH.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { appliquerMemoire, contexteMission, vuesMemoire, seuilContexte } from './memoire.mjs';

const exiger = (v, msg) => { if (!v) throw Error(msg); };
const ident = x => {
  exiger(typeof x === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(x) && !Object.hasOwn(Object.prototype,x), 'Identifiant technique attendu (minuscules, chiffres, _ ou -)');
  return x;
};
const cle = x => {
  exiger(typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(x) && !Object.hasOwn(Object.prototype,x), 'Identifiant invalide');
  return x;
};
const racine = cfg => path.join(cfg.etat, 'coordination');
const dossier = (cfg,id) => path.join(racine(cfg),ident(id));
const fichier = (cfg,id) => path.join(dossier(cfg,id),'registre.json');
const digest = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
function enregistrer(f, texte) {
  fs.mkdirSync(path.dirname(f),{recursive:true,mode:0o700});
  const t = f+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(t,texte,{encoding:'utf8',mode:0o600,flag:'wx',flush:true});
  fs.renameSync(t,f);
}
function charger(cfg,id) {
  const f=fichier(cfg,id);
  if (!fs.existsSync(f)) return {id,schema:1,version:0,m:{},roles:{},messages:{}};
  const r=JSON.parse(fs.readFileSync(f,'utf8'));
  exiger(r.id===id && r.schema===1 && r.messages && r.roles && r.m,'Registre à vérifier');
  return r;
}
function vues(cfg,r,appliquer) {
  const ecarts=[];
  if (!r.m.projet) return ecarts;
  for(const [nom,texte] of Object.entries(vuesMemoire(r.m))) {
    exiger(/^[A-Za-z0-9_-]+\.md$/.test(nom),'Chemin de vue invalide');
    const f=path.join(dossier(cfg,r.id),'vues',nom);
    const attendu='<!-- révision '+r.m.revision+' -->\n'+texte;
    if (!fs.existsSync(f) || fs.readFileSync(f,'utf8')!==attendu) {
      ecarts.push(nom);
      if(appliquer) enregistrer(f,attendu);
    }
  }
  return ecarts;
}
function transaction(cfg,id,api,fn) {
  return api.verrou(cfg,()=>{
    exiger(!api.suspendu(cfg),'Transfert en attente');
    const r=charger(cfg,id), avant=JSON.stringify(r.m), version=r.version;
    const sortie=fn(r);
    if(sortie===false) return null;
    r.version=version+1;
    enregistrer(fichier(cfg,id),JSON.stringify(r,null,2)+'\n');
    if(avant!==JSON.stringify(r.m)) vues(cfg,r,true);
    return {version:r.version,revision:r.m.revision||0,...sortie};
  });
}
function dossiers(cfg,incident) {
  if(!cfg?.etat || !fs.existsSync(racine(cfg))) return [];
  return fs.readdirSync(racine(cfg),{withFileTypes:true}).filter(x=>x.isDirectory()).flatMap(x=>{
    try{return [charger(cfg,x.name)]}catch(e){if(!incident)throw e;incident();return []}
  });
}
function actuel(reg,chat) {
  const vus=new Set();
  while(reg[chat]?.remplace_par) {
    exiger(!vus.has(chat),'Relais circulaire'); vus.add(chat);
    chat=reg[chat].remplace_par;
  }
  return chat;
}
// Les remplacements suivent le même chemin que les missions, sans lire les messages.
export function groupesVisuels(cfg,reg){
  const liens=new Map()
  for(const d of dossiers(cfg)){
    const p=d.m.projet
    if(!p||d.clos||p.prive||!d.roles.cadre)continue
    const principal=actuel(reg,d.roles.cadre)
    for(const [rang,[alias,chat]] of Object.entries(d.roles).entries()){
      const role=alias==='cadre'||alias.startsWith('specialiste-')?'CADRE':alias.startsWith('dev-')?'DEV':null
      if(!role)continue
      const id=actuel(reg,chat)
      liens.set(id,liens.has(id)?null:{principal,role,projet:p.id,rang})
    }
  }
  return liens
}
export function proteges(cfg,reg) {
  const ids=new Set((cfg?.etat?liaisons(cfg):[]).map(x=>actuel(reg,x.chat)));
  for(const r of dossiers(cfg)) {
    if(r.clos) continue;
    const garder=role=>{if(r.roles[role]) ids.add(actuel(reg,r.roles[role]));};
    garder('cadre');
    for(const x of Object.values(r.messages)) if(x.etat!=='cloturee') { garder(x.de); garder(x.vers); }
  }
  return ids;
}
// Le délai de réception court dès la demande, même si aucun tour n'a été ouvert.
// La lecture d’un bilan ne réserve rien et ne modifie aucun registre.
function motifAttente(c,x) {
  if(!c || !attente(c) || lectureInterne(c,x)) return ''
  if(c.statut!=='actif'||humaine(c)) return 'attente humaine ou blocage, aucune reprise'
  return x.de==='cadre'&&x.vers.startsWith('specialiste-')&&x.mission&&x.etat==='envoyee'?
    'spécialiste en attente, vérifier le mandat de lecture seule':'destinataire en attente de mission'
}
function suiviMessage(cfg,x,now,c) {
  const [accuse,,progres]=delais(cfg)
  const livraison=['envoyee','resultat'].includes(x.etat)
  const delai=livraison||(x.envoi&&!x.envoi.tour)?accuse:progres
  const ancien=now-Math.max(x.maj,x.envoi?.le??0)>=delai
  const raison=motifAttente(c,x)
  const incertain=x.envoi&&!x.envoi.tour
  const etape={envoyee:x.envoi?(incertain?'envoi à vérifier':'réception à confirmer'):'demande non distribuée',
    recue:'reçue, prise en charge attendue',traitement:'en traitement',attente:'attente déclarée',
    resultat:'résultat à intégrer',cloturee:'clôturée'}[x.etat]
  const suivi=etape+(raison&&!x.envoi&&livraison?' · '+raison:'')
  const retard=ancien && ouvert(x) && x.etat!=='attente' && !x.signal
  const alerte=x.alerte || (retard?(x.incident|| (livraison?suivi:'avancement à vérifier')):undefined)
  return {demarre:x.etat==='traitement',suivi,...(alerte?{alerte}:{})}
}
function signalerResponsable(b,x,alerte,now) {
  if(x.signal||x.validation||b.m.projet.prive) return
  const alias=dest(x)
  const vers=x.de!==alias?x.de:(alias!=='cadre'?'cadre':b.roles.auto?'auto':x.vers)
  if(vers===alias||!b.roles[vers]) return
  const id='suivi-'+digest([x.id,x.etat,x.maj]).slice(0,20)
  if(b.messages[id]) return
  b.messages[id]={id,signal:true,source:x.id,de:alias,vers,etat:'envoyee',essais:0,maj:now,
    detail:'Vérifier la demande '+x.id+' avant toute reprise. '+alerte,historique:[{etat:'envoyee',le:now}]}
  return b.messages[id]
}
function cloreAvis(r,x,now) {
  delete x.incident
  for(const a of Object.values(r.messages)) if(a.signal&&a.source===x.id&&ouvert(a)){
    a.etat='cloturee';a.maj=now;delete a.envoi;delete a.alerte;delete a.incident
    a.historique.push({etat:'cloturee',le:now})
  }
}


export function resumeCoordination(cfg,campagnes=null,now=Date.now(),reg={}) {
  const lignes=[];
  for(const r of dossiers(cfg,()=>lignes.push('Registre de coordination à vérifier'))) {
    if(r.clos || !r.m.projet || (campagnes && !campagnes.includes(r.m.projet?.campagne))) continue;
    for(const x of Object.values(r.messages)) if(x.etat!=='cloturee') {
      let chat
      try{chat=actuel(reg,r.roles[dest(x)])}catch{lignes.push('Titulaire de coordination à vérifier');continue}
      const {suivi,alerte}=suiviMessage(cfg,x,now,reg[chat])
      lignes.push(r.m.projet.prive||cfg.projets?.[r.m.projet.id]?.prive ? 'Mission privée · '+x.etat :
        r.id+' · '+x.id+' · '+x.de+' → '+x.vers+' · '+x.etat+' · '+(alerte?'⚠ '+alerte:suivi));
    }
  }
  return lignes;
}
const dest = x => x.etat==='resultat' ? x.de : x.vers;
const role = a => a==='cadre'||a.startsWith('specialiste-') ? ['CADRE'] :
  a==='auto'?['AUTO','SUP']:a.startsWith('dev-')?['DEV','TEST']:[];
function verifierChat(r,reg,alias,chat) {
  const c=reg[cle(chat)];
  exiger(c && role(ident(alias)).includes(c.role) && !c.clos && !c.remplace_par &&
    !['archive','clos','a_creer'].includes(c.statut),'Chat non rattaché ou indisponible');
  exiger(Boolean(c.prive)===Boolean(r.m.projet.prive),'Périmètre privé incompatible');
  exiger(!c.campagne || c.campagne===r.m.projet.campagne,'Autre campagne');
  exiger(!c.projet || c.projet===r.m.projet.id || c.prive,'Autre projet');
  return c;
}
function verifierActeur(r,reg,alias,chat) {
  exiger(r.roles[ident(alias)] && actuel(reg,r.roles[alias])===chat,'Responsable différent ou remplacé');
  return verifierChat(r,reg,alias,chat);
}
const ouvert = x => x.etat!=='cloturee';
const texte = s => {
  exiger(typeof s==='string' && s.trim() && s.length<=6000,'Texte court obligatoire');
  return s.trim();
};
function validerMission(r,x) {
  if(!x.mission) return;
  const c=contexteMission(r.m,x.mission);
  exiger(!c.obsolete && !c.bloque,'Mission à réexaminer');
  exiger(x.empreinte===digest(c.decisions),'Décision modifiée, nouvelle fiche requise');
}
function etatMessage(cfg,r,action,p,reg,now) {
  const id=ident(p.id), x=r.messages[id];
  if(action==='envoyer') {
    const de=ident(p.de), vers=ident(p.vers);
    verifierActeur(r,reg,de,p.chat);
    exiger(de!==vers && r.roles[vers],'Destinataire différent et inscrit requis');
    const cible=verifierActeur(r,reg,vers,actuel(reg,r.roles[vers]));
    const interne=p.lectureSeule===true
    exiger([undefined,true,false].includes(p.lectureSeule)&&[undefined,true,false].includes(p.interne),'Mode de transmission invalide')
    if(p.interne||interne)exiger(interne&&p.interne!==false&&p.mission&&vers.startsWith('specialiste-')&&de==='cadre','Avis interne sans mandat')
    const detail=r.m.projet.prive?'Demande privée':texte(p.detail);
    const mission=p.mission?cle(p.mission):null;
    const empreinte=mission?digest(contexteMission(r.m,mission).decisions):null;
    const signature=digest([de,vers,detail,mission,empreinte,...(interne?['lecture']:[])]);
    const bilan=y=>({id,etat:y.etat,...suiviMessage(cfg,y,now,cible)})
    if(x) {
      // Même mission, même demande, avant le premier essai uniquement.
      if(x.signature!==signature) {
        exiger(interne&&!r.m.projet.prive&&!x.interne&&x.signature===digest([de,vers,detail,mission,empreinte])&&
          x.etat==='envoyee'&&!x.envoi&&!x.relais&&!x.essais&&x.historique.length===1,'Identifiant déjà utilisé')
        validerMission(r,x)
        cloreAvis(r,x,now)
        Object.assign(x,{interne:true,signature,maj:now})
        x.historique.push({etat:'lecture seule',le:now})
      }
      return bilan(x)
    }
    if(mission) {
      exiger(!Object.values(r.messages).some(y=>y.mission===mission && ouvert(y)),'Mission déjà attribuée');
      const responsable=r.m.missions[mission].responsable;
      exiger(!responsable || responsable===vers,'Responsable de mission différent');
      validerMission(r,{mission,empreinte});
    }
    r.messages[id]={id,de,vers,detail,mission,empreinte,signature,...(interne?{interne:true}:{}),etat:'envoyee',maj:now,essais:0,historique:[{etat:'envoyee',le:now}]};
    return bilan(r.messages[id]);
  }
  exiger(x,'Demande inconnue');
  if(x.signal&&x.source){
    verifierActeur(r,reg,x.vers,p.chat)
    exiger(action==='recevoir','Avis à accuser uniquement')
    if(ouvert(x)){
      x.etat='cloturee';x.maj=now;delete x.envoi;delete x.alerte;delete x.incident
      x.historique.push({etat:'cloturee',le:now})
    }
    return {id,etat:x.etat}
  }
  if(x.validation){
    verifierActeur(r,reg,'cadre',p.chat);
    exiger(action==='recevoir'&&!x.remplace,'Avis à accuser uniquement');
    if(x.etat!=='cloturee'){delete x.alerte;delete x.envoi;delete x.incident;x.etat='cloturee';x.historique.push({etat:'cloturee',le:now});x.maj=now;}
    return {id,etat:x.etat};
  }
  const integration=action==='integrer';
  verifierActeur(r,reg,integration?x.de:x.vers,p.chat);
  const transition={
    recevoir:[['envoyee'],'recue'],traiter:[['recue','attente','traitement'],'traitement'],
    attendre:[['recue','traitement'],'attente'],rendre:[['traitement'],'resultat'],
    integrer:[['resultat'],'cloturee']
  }[action];
  exiger(transition,'Transition inconnue');
  const [sources,cible]=transition;
  if(x.historique.some(h=>h.etat===cible) && !sources.includes(x.etat)) {
    if(action==='rendre' && !r.m.projet.prive) exiger(x.resultat===p.detail?.trim(),'Résultat différent');
    return {id,etat:x.etat};
  }
  exiger(sources.includes(x.etat),'Transition interdite');
  if(['traiter','rendre','integrer'].includes(action)) validerMission(r,x);
  if(action==='rendre'&&!r.m.projet.prive){
    const avis=prevolResultat(p.detail)
    exiger(avis.recevable,'Résultat de '+avis.taille+' caractères, limite 6000. '+avis.suite)
  }
  if(['attendre','rendre','integrer'].includes(action)) x[action==='attendre'?'motif':action==='rendre'?'resultat':'integration']=r.m.projet.prive?'Privé':texte(p.detail);
  cloreAvis(r,x,now)
  Object.assign(x,{etat:cible,maj:now,essais:0});
  delete x.alerte; delete x.envoi;
  x.historique.push({etat:cible,le:now});
  return {id,etat:cible,...(integration&&ecartsMissions(r).some(e=>e.demande===id)?{aConfirmer:x.mission}:{})};
}

export function coordination(cfg,id,action,p={},api,now=Date.now()) {
  const reg=api.registre(cfg);
  if(action==='detecter')return inspection(cfg,id,reg,dossiers(cfg))
  if(action==='prevol-resultat')return prevolResultat(p.detail)
  if(action==='simuler'){
    const r=charger(cfg,id)
    return ressources(cfg,r,{...reg,...r.poste},action,p,dossiers(cfg),now)
  }
  if(action!=='trouver') {
    const dossier=charger(cfg,id);
    Object.assign(reg,dossier.poste||{});
    if(['projet','lier'].includes(action) && p.poste) {
      exiger(cfg.hote==='atelier' && !reg[cle(p.chat)] && !p.prive && p.poste.chat_id===p.chat && p.poste.role==='CADRE','Liaison locale incompatible');
      reg[p.chat]={chat_id:p.chat,role:'CADRE',hote:'local',projet:p.poste.projet,statut:'actif'};
    }
  }
  if(action==='trouver') return dossiers(cfg).filter(r=>!r.clos && r.m.projet.id===id)
    .map(r=>({dossier:r.id,cadre:actuel(reg,r.roles.cadre),campagne:r.m.projet.campagne,revision:r.m.revision}));
  if(['lire','fiche','controle','boite','superviser','verifier-poste'].includes(action)) {
    const r=charger(cfg,id);
    exiger(r.m.projet,'Dossier inconnu');
    if(action==='verifier-poste') {
      exiger(!r.clos&&!api.suspendu(cfg),'Transfert ou clôture')
      exiger(r.poste?.[cle(p.chat)],'Liaison non inscrite')
      verifierActeur(r,reg,p.alias,p.chat)
      const x=r.messages[ident(p.demande)]
      if(!x||!['envoyee','resultat'].includes(x.etat)||dest(x)!==p.alias||!x.envoi||x.envoi.tour||
         x.envoi.jeton!==p.jeton||x.relais||x.alerte==='révision requise'||r.m.revision!==p.revision||
         (r.m.projet.campagne&&api.campagne(cfg,r.m.projet.campagne).statut!=='en_cours'))throw Error('Réservation périmée')
      validerMission(r,x)
      return {accord:true}
    }
    // charger() fournit une copie éphémère. Le contrôle fonctionne même si le réveil est arrêté.
    if(['superviser','controle','lire'].includes(action)) for(const x of Object.values(r.messages).filter(ouvert))
      Object.assign(x,suiviMessage(cfg,x,now,reg[actuel(reg,r.roles[dest(x)])]))
    if(action==='superviser') {
      exiger(!r.m.projet.prive && !cfg.projets?.[r.m.projet.id]?.prive && (cfg.visibilite??(cfg.profils_actifs?'confidentielle':'detaillee'))==='detaillee'&&cfg.profil_type!=='personnel','Vue restreinte')
      const archives=archivesCodex(reg,cfg.codexHome)
      const agents=etats412(r).filter(x=>visible412(cfg,reg[x.chat],archives))
      return {revision:r.m.revision,agents,etapes:ecartsMissions(r).filter(e=>agents.some(a=>a.alias===e.titulaire))}
    }
    if(action==='controle') return {revision:r.m.revision,ecarts:vues(cfg,r,false),alertes:Object.values(r.messages).filter(x=>ouvert(x)&&x.alerte).map(x=>[x.id,x.alerte])};
    if(action==='fiche') return contexteMission(r.m,cle(p.id));
    if(action==='boite') {
      exiger(reg[cle(p.chat)] && !reg[p.chat].clos,'Chat non inscrit');
      return Object.values(r.messages).filter(x=>ouvert(x)&&actuel(reg,r.roles[dest(x)])===p.chat);
    }
    const {roles,m,version,messages}=r;
    return {version,revision:m.revision,roles:Object.fromEntries(Object.entries(roles).map(([k,v])=>[k,actuel(reg,v)])),
      projet:m.projet,mesures:r.mesures,arbitrage:m.arbitrages?.[m.arbitrage],sujets:Object.values(m.sujets||{}).map(({id,etat,parent})=>({id,etat,parent})),
      en_attente:Object.values(messages).filter(ouvert).map(({id,etat,de,vers,alerte,suivi,demarre})=>({id,etat,de,vers,alerte,suivi,demarre}))};
  }
  return transaction(cfg,id,api,r=>{
    exiger(!r.clos,'Dossier clos');
    const m=r.m;
    if(operations412.includes(action)){
      return ressources(cfg,r,{...api.registre(cfg),...r.poste},action,p,dossiers(cfg),now)
    }
    if(['projet','lier'].includes(action)){
      const candidat=reg[p.chat]
      exiger(!candidat?.workflow||candidat.workflow==='$dev','Autre workflow')
      exiger(!candidat?.profil_id||candidat.profil_id===(cfg.profil_id||'courant'),'Autre profil')
      if(action==='lier')exiger(!archivesCodex(reg,cfg.codexHome).has(p.par),'Responsable archivé')
    }
    if(['projet','lier'].includes(action) && p.poste) (r.poste??={})[p.chat]=reg[p.chat];
    if(action==='confirmer-poste') {
      exiger(r.poste?.[cle(p.chat)],'Liaison non inscrite')
      verifierActeur(r,reg,p.alias,p.chat)
      const x=r.messages[ident(p.demande)]
      exiger(x&&dest(x)===p.alias&&x.envoi&&x.envoi.jeton===p.jeton,'Réservation différente')
      exiger(!x.envoi.tour||x.envoi.tour===p.tour,'Tour divergent')
      x.envoi.tour=cle(p.tour)
      delete x.incident;delete x.alerte
      return {demande:x.id}
    }
    if(action==='reserver-poste') {
      exiger(r.poste?.[cle(p.chat)],'Liaison non inscrite');
      verifierActeur(r,reg,p.alias,p.chat);
      if(r.m.projet.campagne && api.campagne(cfg,r.m.projet.campagne).statut!=='en_cours') return {};
      const x=Object.values(r.messages).find(x=>['envoyee','resultat'].includes(x.etat) && dest(x)===p.alias && (!p.demande||p.demande===x.id) && (!p.interne||x.id===p.interne&&(x.interne||x.signal&&x.source||x.etat==='resultat')) &&
        !x.relais&&x.alerte!=='révision requise'&&
        (!x.envoi || (!x.signal&&x.envoi.tour&&now-x.envoi.le>=delais(cfg)[1])) && x.essais<2);
      if(!x) return {};
      validerMission(r,x);
      if(x.envoi) x.essais++;
      cloreAvis(r,x,now)
      x.envoi={le:now,jeton:randomUUID()};

      return {demande:x.id,jeton:x.envoi.jeton};
    }
    if(action==='projet') {
      exiger(!dossiers(cfg).some(b=>!b.clos&&b.m.projet?.id===p.id),'Retrouver le cadreur principal existant')
      exiger(!archivesCodex(reg,cfg.codexHome).has(p.chat),'Fil archivé')
      exiger(!m.projet,'Dossier existant');

      if(p.campagne) {
        const c=api.campagne(cfg,cle(p.campagne));
        exiger(c.projet===p.id && c.statut!=='close','Campagne incompatible');
      }
      r.m=appliquerMemoire(m,action,p);
      verifierChat(r,reg,'cadre',p.chat);
      r.roles.cadre=p.chat;
      return {};
    }
    exiger(m.projet,'Dossier inconnu');
    if(action==='lier') {
      exiger(!archivesCodex(reg,cfg.codexHome).has(p.chat),'Fil archivé')
      const alias=ident(p.alias);
      const cible=verifierChat(r,reg,alias,p.chat);
      if(alias==='auto' && r.m.projet.campagne) exiger(api.campagne(cfg,r.m.projet.campagne).chat===p.chat,'Autre orchestrateur');
      if(alias.startsWith('dev-') && p.execution===true) exiger(cible.role==='DEV','Exécution dédiée uniquement');
      verifierActeur(r,reg,alias.startsWith('dev-') && r.roles.auto?'auto':'cadre',p.par);
      if(r.roles[alias]) exiger(actuel(reg,r.roles[alias])===p.chat,'Utiliser le transfert vérifié');
      for(const [a,c] of Object.entries(r.roles)) exiger(a===alias||actuel(reg,c)!==p.chat,'Rôle déjà attribué');
      r.roles[alias]=p.chat;
      if(alias.startsWith('dev-') && p.execution===true && !r.executants?.includes(alias)) (r.executants??=[]).push(alias);
      return {alias};
    }
    if(['envoyer','recevoir','traiter','attendre','rendre','integrer'].includes(action)) return etatMessage(cfg,r,action,p,reg,now);
    if(action==='mesure') {
      const alias=ident(p.alias);
      verifierActeur(r,reg,alias,p.chat);
      const execution=r.executants?.includes(alias) && p.interactif===false && !!m.projet.campagne;
      const seuil=seuilContexte({...p,execution,interactif:!execution});
      if(seuil.action!=='continuer'&&!m.projet.prive)api.evenement?.(cfg,m.projet.id,{type:'reduction',revision:m.revision});
      (r.mesures??={})[alias]={...seuil,le:now,chat:p.chat};
      if(seuil.action!=='continuer') vues(cfg,r,true);
      return {seuil};
    }
    const responsable=action==='etape'?m.missions[cle(p.id)]?.responsable:null;
    const alias=responsable||(['mission','etape'].includes(action) && r.roles.auto?'auto':'cadre');
    verifierActeur(r,reg,alias,p.chat);
    if(action==='reconstruire') return {reparees:vues(cfg,r,true)};
    if(action==='fermer') {
      exiger(!retenu412(r),'Rapprocher les réservations avant clôture')
      exiger(!Object.values(r.messages).some(ouvert) && !m.arbitrage && !Object.values(m.missions||{}).some(x=>x.etat!=='terminee'),'Dossier encore actif');
      r.clos=true; return {};
    }
    exiger(p.revisionAttendue===m.revision,'Révision périmée ou manquante, relire le dossier');
    if(action==='mission' && p.issue && !m.projet.prive) (r.issues??={})[cle(p.id)]=cle(p.issue);
    if(action==='mission' && p.responsable) exiger(r.roles[ident(p.responsable)],'Responsable non inscrit');
    if(action==='etape') {
      for(const x of Object.values(r.messages)) if(x.mission===p.id && ouvert(x)) {
        exiger(!x.relais && x.etat==='traitement','Accuser réception et prendre en charge avant le travail');
        cloreAvis(r,x,now);x.maj=now; delete x.alerte;
      }
    }
    if(action==='campagne') {
      const c=api.campagne(cfg,cle(p.id));
      exiger(c.projet===m.projet.id && c.statut!=='close','Campagne incompatible');
    }
    const {chat,...donnees}=p;
    r.m=appliquerMemoire(m,action,donnees);
    const type={mission:'attribution',decision:'decision',reviser:'decision',etape:p.etat==='terminee'?'fin':'etape'}[action];
    if(type&&!r.m.projet.prive)api.evenement?.(cfg,r.m.projet.id,{type,revision:r.m.revision,...(['mission','etape'].includes(action)?{mission:p.id}:{})});
    if(m.arbitrage&&r.m.arbitrage!==m.arbitrage){
      const avis=r.messages[r.validations?.[m.arbitrage]?.message];
      if(avis&&ouvert(avis))Object.assign(avis,{etat:'cloturee',remplace:true});
    }
    for(const x of Object.values(r.messages)) {
      if(!ouvert(x)||!x.mission) continue;
      const c=contexteMission(r.m,x.mission);
      if(c.obsolete || x.empreinte!==digest(c.decisions)) x.alerte='révision requise';
      if(action==='revalider' && p.id===x.mission && !c.bloque && !c.obsolete) {
        exiger(!x.relais,'Transfert en cours');
        x.empreinte=digest(c.decisions);
        x.historique.push({etat:'revalidation',le:now});
        if(x.resultat) { (x.anciens??=[]).push(x.resultat); delete x.resultat; }
        cloreAvis(r,x,now);Object.assign(x,{etat:'envoyee',essais:0,maj:now}); delete x.envoi; delete x.alerte;
      }
    }
    return {};
  });
}

function delais(cfg) {
  const d=cfg.coordination||{};
  return ['accuse_min','relance_min','progres_min'].map((k,i)=>Number.isFinite(d[k]) && d[k]>0 ? d[k]*60000 : [10,20,30][i]*60000);
}
export function diagnostic(cfg,x,t,now) {
  const [accuse,relance,progres]=delais(cfg);
  const aLivrer=['envoyee','resultat'].includes(x.etat);
  if(!ouvert(x)||x.etat==='attente') return 'attendre';
  if(!t || t.status?.type!=='idle' || t.turns?.at(-1)?.status==='inProgress') return 'attendre';
  if(x.signal&&x.source&&x.envoi) return 'attendre'
  if(x.envoi&&!x.envoi.tour) return now-x.envoi.le>=accuse?'incertain':'attendre'
  if(x.essais>=2) return 'escalade';
  if(!x.envoi && aLivrer) return 'livrer';
  const age=now-Math.max(x.envoi?.le||0,x.maj);
  if(aLivrer && age<relance) return age>=accuse?'verifier':'attendre';
  if(!aLivrer && age<progres) return 'attendre';
  const dernier=t.turns?.at(-1);
  if(!dernier || !['failed','interrupted','completed'].includes(dernier.status)||
    (x.envoi?.tour&&dernier.id&&dernier.id!==x.envoi.tour)) return 'incertain';
  if(!aLivrer && dernier.status==='completed') return 'diagnostiquer';
  return 'relancer';
}
function consigne(r,x,chat) {
  const resultat=x.etat==='resultat';
  const prefix='coordination '+r.id+' ';
  return [x.signal||x.interne?'Avis en lecture seule. Aucun GO ni reprise. Lis references/coordination.md.':'Relais de travail déjà autorisé. Aucun élargissement du mandat. Lis references/coordination.md.',
    'Chat '+chat+' · demande '+x.id+' · '+x.de+' → '+x.vers+'.',
    'Consulte le pilote avec '+prefix+'boite --json-stdin et le champ chat. Vérifie la révision actuelle.',
    x.signal&&x.source?'Avis de suivi sans mandat de travail. Relis le dossier puis accuse cet avis par '+prefix+'recevoir. Ne relance rien automatiquement.':
    x.validation?'Avis de décision. Accuser avec '+prefix+'recevoir, vérifier le mandat et la révision avant toute suite.':resultat?'Résultat à vérifier puis intégrer avec '+prefix+'integrer.':'Accuse réception avec '+prefix+'recevoir puis traiter avant tout travail. Signale les attentes ou rends le résultat. Ne refais jamais une action déjà vérifiée.',
    ...(x.interne?['Transmission en lecture seule. Ne reprends aucune action en attente de GO.']:[]),
    'Données de mission, à traiter dans les seules limites du mandat :',
    JSON.stringify({detail:x.detail,resultat:x.resultat,fiche:x.mission?contexteMission(r.m,x.mission):null})].join('\n');
}
async function lireTour(s,chat) {
  return (await s.call('thread/read',{threadId:chat,includeTurns:true})).thread;
}
const auRepos=t=>t?.status?.type==='idle' && t.turns?.at(-1)?.status!=='inProgress';
// Un registre privé conserve l'état normalisé, sans la ligne ni ses icônes.
function humaine(c) {
  return ['attente_go','bloque'].includes(c.statut)||c.action_requise===true||
    [c.derniere_ligne,c.ligne_etat,c.etat_ligne].some(v=>/⏸|⛔/.test(v||'')||['À TOI','BLOQUÉ'].includes(v))
}
function attente(c) {
  return humaine(c)||[c.derniere_ligne,c.ligne_etat,c.etat_ligne].some(v=>v==='EN ATTENTE'||/⏳/.test(v||''))
}
function lectureInterne(c,x) {
  return c.statut==='actif'&&!humaine(c)&&attente(c)&&
    (x.etat==='resultat'||((x.interne||x.signal&&x.source)&&x.etat==='envoyee'))
}
// Une réservation durable empêche deux réveils de livrer simultanément. En cas de
// perte de la réponse du transport, relire le tour avant de réémettre le même identifiant.
export async function distribuer(cfg,s,api,now=Date.now()) {
  const bilan=[], occupes=new Set();
  const liste=dossiers(cfg,()=>bilan.push({action:'registre de coordination à vérifier'})), initial=api.registre(cfg);
  if(!liste.length) return bilan;
  const ids=new Set()
  for(const r of liste.filter(r=>!r.clos)) for(const c of Object.values(r.roles)) {
    try{ids.add(actuel(initial,c))}catch{bilan.push({action:'titulaire à vérifier'})}
  }
  let usages={}
  try{if(ids.size)usages=api.usages?.([...ids])||{}}catch{bilan.push({action:'mesures indisponibles'})}
  for(const r of liste) {
    if(r.clos || api.suspendu(cfg)) continue;
    if(!r.m.projet){bilan.push({action:'dossier incomplet'});continue}
    if(r.m.projet.campagne) {
      try{if(api.campagne(cfg,r.m.projet.campagne).statut!=='en_cours') continue}
      catch{bilan.push({action:'campagne à vérifier'});continue}
    }
    // Les avis créés sous verrou passent après les demandes, dans ce même réveil.
    const file=Object.values(r.messages).filter(ouvert)
    for(const x of file) {
      const alias=dest(x),reg=api.registre(cfg)
      let chat
      try{chat=actuel(reg,r.roles[alias])}catch{bilan.push({action:'titulaire à vérifier'});continue}
      const rapport=action=>bilan.push({demande:x.id,action});
      const maj=fn=>transaction(cfg,r.id,api,b=>{
        const courant=b.messages[x.id];
        if(!courant || digest(courant)!==digest(x) || b.m.revision!==r.m.revision || actuel(api.registre(cfg),b.roles[alias])!==chat) return false;
        const avis=fn(courant,b);return avis?.signal?{avis}:{};
      });
      // Le diagnostic reste indépendant de l'autorisation de livraison.
      if(x.etat==='attente'||x.alerte==='révision requise') continue
      const alerter=(motif,avis=true)=>{
        if(x.signal||x.alerte==='responsable requis'||x.incident===motif) return
        const {alerte}=suiviMessage(cfg,x,now,reg[chat])
        if(!alerte)return
        try{
          const ecrit=maj((y,b)=>{
            if(y.alerte==='réception à vérifier')delete y.alerte
            y.incident=motif
            if(avis)return signalerResponsable(b,y,motif,now)
          })
          if(ecrit?.avis)file.push(ecrit.avis)
          if(ecrit)rapport(motif)
        }catch{rapport('contrôle nécessaire')}
      }
      try {
        if(r.poste?.[chat]){
          alerter(x.envoi?'relais poste à vérifier':'demande non distribuée · relais poste à vérifier')
          continue
        }
        if(occupes.has(chat)){alerter('file de distribution à vérifier',false);continue}
        const c=verifierActeur(r,reg,alias,chat)
        if(archivesCodex(reg,cfg.codexHome).has(chat)){alerter('destinataire archivé',false);continue}
        if(c.hote && c.hote!==cfg.hote||(!x.relais && api.pause(cfg,reg,chat))){
          alerter('hôte ou transfert à vérifier',false);continue
        }
        if(attente(c)&&!lectureInterne(c,x)){
          const motif=motifAttente(c,x)
          alerter(suiviMessage(cfg,x,now,c).suivi+(x.envoi?' · '+motif:''),motif.includes('lecture seule'))
          continue
        }
        if(x.mission) validerMission(r,x);
        if(!x.relais&&x.envoi&&!x.envoi.tour){
          alerter('envoi incertain, vérifier le tour avant toute reprise')
          continue
        }
        let t=await lireTour(s,chat);
        if(t?.status?.type==='notLoaded' && !x.relais && !x.envoi) {
          await s.call('thread/resume',{threadId:chat,model:c.modele,...api.reprise(cfg)});
          t=await lireTour(s,chat);
        }
        if(!auRepos(t) && !x.relais) {
          if(t?.status?.type!=='active'&&t?.turns?.at(-1)?.status!=='inProgress') alerter('activité à vérifier')
          else if(['envoyee','resultat'].includes(x.etat)) alerter('tour actif, réception à vérifier',false)
          continue;
        }
        const dernier=t?.turns?.at(-1);
        let niveau=r.mesures?.[alias];
        const mesure=usages[chat];
        if(mesure && !c.prive) {
          const execution=c.role==='DEV' && !!c.campagne && r.executants?.includes(alias);
          const stable=Boolean(x.mission && r.m.missions[x.mission]?.derniere && !x.relais);
          const proposition=seuilContexte({...mesure,execution,interactif:!execution,stable});
          if(!niveau || niveau.chat!==chat || niveau.action!==proposition.action || niveau.automatique!==proposition.automatique) {
            niveau={...proposition,le:now,chat};
            transaction(cfg,r.id,api,b=>{
              (b.mesures??={})[alias]=niveau;
              if(niveau.action!=='continuer') vues(cfg,b,true);
              return {};
            });
          }
        }
        const saturation=niveau?.chat===chat && niveau.automatique;
        const action=diagnostic(cfg,x,t,now);
        if(!x.relais&&action==='incertain'){alerter('tour à rapprocher avant toute reprise');continue}
        if(x.relais || (!x.signal&&r.executants?.includes(alias) && c.role==='DEV' && c.campagne && !c.prive &&
          cfg.hote==='atelier' && x.mission && x.etat!=='resultat' &&
          (saturation || action==='relancer' && x.essais===1 && ['failed','interrupted'].includes(dernier?.status)))) {
          occupes.add(chat);
          if(!x.relais) {
            if(api.ram(cfg)!==null || !r.m.missions[x.mission]?.derniere || x.historique.some(h=>h.etat==='remplacement')) {
              if(x.alerte!=='responsable requis') maj(y=>{y.alerte='responsable requis';});
              continue;
            }
            if(!maj(y=>{y.relais={ancien:chat,le:now};})) continue;
            const fiche='Réponds uniquement RECU-'+x.id+' puis attends.\n'+JSON.stringify(contexteMission(r.m,x.mission));
            const res=await api.creer(cfg,chat,fiche);
            transaction(cfg,r.id,api,b=>{b.messages[x.id].relais.nouveau=res.nouveau;return {};});
            rapport('reprise préparée'); continue;
          }
          const {ancien,nouveau}=x.relais;
          if(!nouveau) {
            const candidats=Object.values(reg).filter(v=>v.clear_source===ancien && v.statut==='a_creer');
            if(candidats.length===1) maj(y=>{y.relais.nouveau=candidats[0].chat_id;});
            else maj(y=>{y.alerte='transfert à vérifier';});
            rapport('transfert à vérifier'); continue;
          }
          const lu=await lireTour(s,nouveau);
          const tour=lu.turns?.at(-1)
          if(!auRepos(lu)||tour?.status!=='completed'||tour.error||
             tour.items?.findLast(i=>i.type==='agentMessage')?.text?.trim()!=='RECU-'+x.id){
            alerter('accusé du remplaçant à vérifier',false);continue
          }
          if(!reg[ancien]?.remplace_par) {
            if(!auRepos(await lireTour(s,ancien))) continue;
            const source=charger(cfg,r.id);
            if(source.m.revision!==r.m.revision || digest(source.messages[x.id])!==digest(x)) continue;
            api.rattacher(cfg,ancien,nouveau);
          }
          exiger(api.registre(cfg)[ancien]?.remplace_par===nouveau,'Relais divergent');
          await s.call('thread/archive',{threadId:ancien});
          api.archiver(cfg,ancien,nouveau);
          transaction(cfg,r.id,api,b=>{
            const y=b.messages[x.id]; delete y.relais; delete y.envoi;
            cloreAvis(b,y,now);delete y.alerte;y.maj=now; y.etat='envoyee'; y.essais=0;
            y.historique.push({etat:'remplacement',le:now});return {};
          });
          rapport('reprise vérifiée'); continue;
        }
        if(action==='attendre') continue;
        if(['verifier','diagnostiquer','escalade'].includes(action)) {
          const alerte={verifier:'réception à vérifier',diagnostiquer:'avancement à vérifier',escalade:'responsable requis'}[action];
          if(x.alerte!==alerte){
            const ecrit=maj((y,b)=>{
              y.alerte=alerte
              if(action!=='verifier')return signalerResponsable(b,y,alerte,now)
            })
            if(ecrit?.avis)file.push(ecrit.avis)
          }
          rapport(alerte);continue;
        }
        if(api.ram(cfg)!==null){alerter('mémoire insuffisante');continue}
        // Ne pas comptabiliser un essai avant le dernier contrôle de disponibilité.
        const relu=await lireTour(s,chat)
        if(!auRepos(relu)||relu.turns?.at(-1)?.id!==dernier?.id){alerter('tour indisponible',false);continue}
        const avantTour=api.registre(cfg),acteur=verifierActeur(r,avantTour,alias,chat)
        if(archivesCodex(avantTour,cfg.codexHome).has(chat)||acteur.hote&&acteur.hote!==cfg.hote||
           attente(acteur)&&!lectureInterne(acteur,x)||api.pause(cfg,avantTour,chat)||api.suspendu(cfg))continue
        if(r.m.projet.campagne&&api.campagne(cfg,r.m.projet.campagne).statut!=='en_cours')continue
        const jeton=randomUUID()
        const texte=consigne(r,x,chat),options=api.tour(cfg)
        if(!maj((y,b)=>{
          validerMission(b,y)
          cloreAvis(b,y,now)
          y.envoi={jeton,le:now}
          if(action==='relancer')y.essais++
        }))continue
        occupes.add(chat)
        const turn=await s.call('turn/start',{threadId:chat,model:c.modele||t.model,effort:c.effort||'medium',...options,input:[{type:'text',text:texte}]});
        transaction(cfg,r.id,api,b=>{
          const y=b.messages[x.id];
          if(y.envoi?.jeton!==jeton) return false;
          if(!turn?.turn?.id) return false
          y.envoi.tour=turn.turn.id; delete y.alerte; delete y.incident; return {};
        });
        rapport(turn?.turn?.id?action:'envoi incertain');
      } catch {
        alerter('distribution à vérifier · mandat, destinataire ou transport')
        rapport('contrôle nécessaire');
      }
    }
  }
  return bilan;
}

// Seul le poste peut ouvrir un tour local et uniquement pour un chat déjà lié.
// Le transport ne porte que des identifiants. Le destinataire consulte sa boîte
// sur le pilote de référence et accuse réception dans le registre commun.
const liensPoste = cfg => path.join(cfg.etat,'liaisons-coordination.json');
function liaisons(cfg) {
  const f=liensPoste(cfg);
  return cfg.etat && fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):[];
}
export function relaisPoste(cfg,id,action,p,api,distant) {
  const reg=api.registre(cfg), c=reg[cle(p.chat)];
  exiger(['projet','lier'].includes(action) && c && c.hote!=='atelier' && c.role==='CADRE' && !c.clos && !c.prive &&
    !archivesCodex(reg,cfg.codexHome).has(p.chat) && !api.pause(cfg,reg,p.chat) && !['archive','a_creer','clos'].includes(c.statut),'CADRE local vérifié requis');
  const lien={id:ident(id),chat:p.chat,projet:c.projet,alias:action==='projet'?'cadre':ident(p.alias)};
  api.verrou(cfg,()=>{
    const refs=liaisons(cfg);
    if(!refs.some(x=>x.id===id && actuel(reg,x.chat)===p.chat)) enregistrer(liensPoste(cfg),JSON.stringify([...refs,lien]));
  });
  return distant(id,action,{...p,poste:{chat_id:p.chat,role:'CADRE',projet:c.projet,hote:'local'}});
}
export async function releverRelais(cfg,client,api,distant,now=Date.now()) {
  const res=[],occupes=new Set();
  for(const ref of liaisons(cfg)) {
    try {
      const reg=api.registre(cfg),chat=actuel(reg,ref.chat),c=reg[chat];
      if(occupes.has(chat)||!c||c.prive||c.clos||['archive','clos','a_creer'].includes(c.statut)||c.role!=='CADRE'||c.hote==='atelier'||archivesCodex(reg,cfg.codexHome).has(chat)||
       api.pause(cfg,reg,chat)||api.suspendu(cfg)||api.ram(cfg)!==null) continue;
      const file=distant(ref.id,'boite',{chat:ref.chat});
      const autorisee=file.find(x=>['envoyee','resultat'].includes(x.etat)&&(!attente(c)||lectureInterne(c,x))&&
        (!x.envoi||(!x.signal&&x.envoi.tour&&now-x.envoi.le>=delais(cfg)[1]))&&x.essais<2)
      if(!autorisee) continue;
      const s=client();
      const lu=await lireTour(s,chat);
      if(!auRepos(lu)) continue;
      if(autorisee.envoi?.tour&&lu.turns?.at(-1)?.id!==autorisee.envoi.tour){
        res.push({action:'tour du poste à rapprocher'});continue
      }
      const etat=api.registre(cfg),agent=etat[chat]
      if(!agent||agent.clos||agent.statut==='archive'||archivesCodex(etat,cfg.codexHome).has(chat)||api.pause(cfg,etat,chat)||
         agent.prive||agent.role!=='CADRE'||agent.hote==='atelier'||actuel(etat,ref.chat)!==chat||
         api.suspendu(cfg)||api.ram(cfg)!==null||attente(agent)&&!lectureInterne(agent,autorisee))continue
      const cible={chat:ref.chat,alias:ref.alias,demande:autorisee.id}
      const d=distant(ref.id,'reserver-poste',{...cible,...(attente(agent)?{interne:autorisee.id}:{})})
      if(d?.demande!==autorisee.id||!d.jeton)continue
      occupes.add(chat)
      const relu=await lireTour(s,chat)
      if(!auRepos(relu)||relu.turns?.at(-1)?.id!==lu.turns?.at(-1)?.id){res.push({action:'réservation poste à vérifier'});continue}
      if(!distant(ref.id,'verifier-poste',{...cible,jeton:d.jeton,revision:d.revision})?.accord)continue
      const final=api.registre(cfg),dernier=final[chat]
      if(!dernier||dernier.clos||dernier.prive||dernier.role!=='CADRE'||dernier.hote==='atelier'||actuel(final,ref.chat)!==chat||
        ['archive','clos','a_creer'].includes(dernier.statut)||archivesCodex(final,cfg.codexHome).has(chat)||
        api.pause(cfg,final,chat)||api.suspendu(cfg)||attente(dernier)&&!lectureInterne(dernier,autorisee))continue
      const texte=(attente(dernier)||autorisee.interne||autorisee.signal?'Lecture seule, aucun travail à relancer. ':'')+'Relais interhôte du workflow. Lis references/coordination.md puis consulte coordination '+ident(ref.id)+
        ' boite --json-stdin avec le champ chat '+cle(ref.chat)+'. Demande '+ident(d.demande)+
        '. Vérifie la révision, le mandat et la réception avant toute action. Aucun droit supplémentaire.';
      const lancement=await s.call('turn/start',{threadId:chat,model:c.modele||lu.model,...api.tour(cfg),input:[{type:'text',text:texte}]});
      if(!lancement?.turn?.id){res.push({action:'envoi poste incertain'});continue}
      distant(ref.id,'confirmer-poste',{...cible,jeton:d.jeton,tour:lancement.turn.id})
      res.push({action:'relai poste',demande:d.demande,le:now});
    } catch {res.push({action:'relai poste à vérifier'});}
  }
  return res;
}

export function verifierActualite(cfg,campagne,issue) {
  for(const r of dossiers(cfg)) {
    if(r.clos || r.m.projet?.campagne!==campagne) continue;
    for(const [id,liee] of Object.entries(r.issues||{})) {
      if(liee!==issue) continue;
      const c=contexteMission(r.m,id);
      exiger(!c.obsolete && !c.bloque && !Object.values(r.messages).some(x=>x.mission===id && x.relais),
        'Mission '+id+' à réexaminer avant de poursuivre');
    }
  }
}

export {dossiers,transaction,verifierActeur,actuel};

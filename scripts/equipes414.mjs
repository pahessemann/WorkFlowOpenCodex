// État local d'un profil. Les mutations passent toutes par le verrou du pilote.
// Une réservation n'est ni une création de fil, ni une preuve d'exécution.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {verifierFil} from './observations414.mjs'
import {randomUUID} from 'node:crypto'
import {archivesCodex} from './point-codex.mjs'
import {profil412} from './fronts412.mjs'
import {limites,choisirModele,capaciteHote} from './routage414.mjs'
import {ficheMission,traiterEchange,boite,surveillerSaturation} from './contexte414.mjs'
import {bilanQualite,ajouterPreuve} from './qualite414.mjs'

const verifier=(condition,raison)=>{if(!condition)throw Error(raison)}
const fil=x=>typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x)
const texte=x=>typeof x==='string'&&x.trim().length>0&&x.length<=4096
const chemin=c=>path.join(c.etat,'equipes414.json')
const reserve=a=>!['termine','veille'].includes(a.etat)
const nominal={haiku:'claude-haiku-5-5',sonnet:'claude-sonnet-5-6',opus:'claude-opus-5-6',
  fable:'claude-fable-5-1',luna:'gpt-6-luna',terra:'gpt-6.1-terra',sol:'gpt-6.2-sol',astra:'gpt-6.3-astra'}
const controles={tests:'testeur',revue:'relecteur','contre-expertise':'contre-expert'}
const lectureSeule=new Set([...Object.keys(controles),'analyse','execution-tests','diagnostic'])
const version=x=>texte(x)&&/^[A-Za-z0-9._-]{1,128}$/.test(x)
const racine=x=>texte(x)&&x.split('/').every(k=>k&&!/[. ]$|[\\:*?"<>|\x00-\x1f]/.test(k)&&!/^\.git$/i.test(k))
const contient=(p,x)=>x===p||x.startsWith(p+'/')
const couvre=(ps,xs)=>xs.every(x=>racine(x)&&ps.some(p=>contient(p,x)))
const normal=x=>x.normalize('NFC').toLowerCase()
const chevauche=(a,b)=>a.map(normal).some(x=>b.map(normal).some(y=>contient(x,y)||contient(y,x)))
const lire=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
function charger(c){
  verifier(!c.personnel&&c.profil_type!=='personnel'&&c.etat,'Profil non admis')
  const j=fs.existsSync(chemin(c))?lire(chemin(c)):{schema:1,hote:c.hote,profil:profil412(c),equipes:[]}
  verifier(j.schema===1&&j.hote===c.hote&&j.profil===profil412(c)&&Array.isArray(j.equipes),'Registre équipes hors profil ou illisible')
  return j
}
function sauver(c,j){
  const f=chemin(c),tmp=f+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify(j)+'\n',{mode:0o600,flag:'wx',flush:true})
  fs.renameSync(tmp,f)
}
function inscrit(c,reg,archives,id,role,projet){
  const r=reg[id]
  return fil(id)&&r?.chat_id===id&&r.role===role&&r.workflow==='$dev'&&r.hote===c.hote&&
    (!projet||r.projet===projet)&&!r.prive&&!r.personnel&&!r.ferme&&!r.clos&&!r.termine&&!r.remplace_par&&
    !r.archive_le&&!archives.has(id)&&!['perso','personnel'].includes(r.profil)&&
    (r.profil_id===profil412(c)||!c.profils_actifs&&!r.profil_id)&&!c.projets?.[r.projet]?.prive
}
function archives(c,reg,j){
  const ids=j.equipes.flatMap(e=>e.agents.map(a=>[a.id,{}]))
  return archivesCodex({...reg,...Object.fromEntries(ids)},c.codexHome)
}
function creer(c,j,reg,arch,id,p,acteur){
  verifier(inscrit(c,reg,arch,acteur,'CADRE')&&texte(reg[acteur].projet)&&
    inscrit(c,reg,arch,p.dev,'DEV',reg[acteur].projet),'CADRE et DEV rattachés au même projet requis')
  const dev=reg[p.dev]
  if(c.equipes414?.adoptions){
    const m=Object.hasOwn(c.equipes414.adoptions,id)&&c.equipes414.adoptions[id]
    verifier(m&&m.dev===p.dev&&m.cadre===acteur&&m.revision===p.revision&&m.projet===dev.projet&&
      m.stable===true&&!m.suspendu&&Array.isArray(p.perimetre)&&couvre(m.perimetre,p.perimetre),'Adoption hors mandat')
  }
  verifier(!dev.issue||dev.issue===id,'Issue différente du fil DEV')
  verifier(!j.equipes.some(e=>e.dev===p.dev&&e.etat!=='termine'),'DEV déjà engagé')
  verifier(texte(p.objectif)&&version(p.revision)&&Array.isArray(p.criteres)&&p.criteres.length&&
    p.criteres.every(texte)&&new Set(p.criteres).size===p.criteres.length,'Mandat incomplet')
  verifier(Array.isArray(p.perimetre)&&p.perimetre.length&&p.perimetre.every(racine),'Périmètre requis')
  const risque=p.sensible||p.irreversible?'critique':p.risque
  limites(risque)
  const e={id,profil:j.profil,hote:j.hote,projet:dev.projet,campagne:dev.campagne||null,dev:p.dev,cadre:acteur,
    risque,objectif:p.objectif,revision:p.revision,criteres:p.criteres,perimetre:p.perimetre,contraintes:p.contraintes||[],
    references:p.references||[],budgetOctets:{trivial:6000,standard:16000,complexe:40000,critique:80000}[risque],
    prive:false,etat:'actif',agents:[],messages:[],preuves:[],executions:[],incidents:[],historique:[],generation:1}
  j.equipes.push(e)
  return e
}
function route(c,j,e,p,parent,api){
  const opt=c.equipes414||{},charge=opt.charge??Math.min(1,os.loadavg()[0]/Math.max(1,os.availableParallelism()))
  const places=opt.places??Math.min(10,os.availableParallelism())
  const plafond=capaciteHote({places,charge,quota:opt.quota??places,memoireLibreMo:opt.memoireLibreMo??os.freemem()/1048576})
  const actifs=j.equipes.flatMap(t=>t.agents.filter(reserve))
  const max=limites(e.risque),profondeur=(parent?.profondeur||0)+1
  verifier(!parent||parent.etat==='actif'&&parent.recu&&parent.generation===e.generation&&!ficheMission(e,parent.id).bloque&&parent.autonomie===3,'Délégation réservée au DEV ou S3 actif')
  verifier(profondeur<=max.profondeur&&e.agents.filter(reserve).length<max.places&&actifs.length<plafond,'Capacité ou profondeur atteinte')
  const offre=api.modeles(c)
  if(parent)verifier(parent.attribution===p.attribution,'Attribution périmée')
  verifier(Array.isArray(p.disponibles)&&p.disponibles.length,'Vérifier le catalogue au lancement')
  const disponibles=Object.keys(nominal).filter(k=>offre.ids.includes(nominal[k])&&p.disponibles.includes(nominal[k]))
  const choix=choisirModele({specialite:p.specialite,risque:e.risque,disponibles,charge,urgence:p.urgence,
    volume:p.volume,echecs:e.echecs||0,fournisseur:offre.mode,historique:{...opt.historique?.[p.specialite]?.[e.risque],fable_standby:c.modeles?.fable_standby!==false}})
  return {...choix,modele:nominal[choix.modele],profondeur,plafond}
}
function verifierPlace(j,e,a){
  if(!a.ecriture)return
  for(const autre of j.equipes.filter(t=>t.projet===e.projet)){
    verifier(!autre.agents.some(b=>a!==b&&reserve(b)&&b.ecriture&&chevauche(a.perimetre,b.perimetre)),
      'Écriture concurrente, coordonner les périmètres')
  }
}
function attribuer(c,j,e,p,parent,api,reg,arch){
  const id=p.agent
  verifier(fil(id)&&!Object.hasOwn(reg,id)&&!arch.has(id)&&!j.equipes.some(t=>t.agents.some(a=>a.id===id)),'Fil absent ou déjà attribué')
  verifier(Number.isInteger(p.autonomie)&&p.autonomie>=0&&p.autonomie<=(parent?.autonomie??3),'Autonomie hors mandat')
  verifier(texte(p.objectif)&&Array.isArray(p.perimetre)&&couvre(parent?.perimetre||e.perimetre,p.perimetre),'Périmètre hors mandat')
  const ecriture=p.ecriture===true
  verifier(!ecriture||p.autonomie>0&&p.perimetre.length&&(!parent||parent.droitDeleguer)&&!lectureSeule.has(p.specialite),'Écriture non autorisée')
  verifier((p.volume??0)<=15000,'Prélecture puis fiche ciblée requises')
  const a={id,attribution:randomUUID(),parent:parent?.id||e.dev,specialite:p.specialite,autonomie:p.autonomie,objectif:p.objectif,
    perimetre:p.perimetre,ecriture,droitDeleguer:p.autonomie===3&&!lectureSeule.has(p.specialite)&&(!parent||parent.droitDeleguer),
    etat:'planifie',recu:false,activite:new Date().toISOString(),...route(c,j,e,p,parent,api)}
  verifierPlace(j,e,a)
  e.agents.push(a)
  return {...ficheMission(e,id),attribution:a.attribution,generation:e.generation}
}
export function verifierGeste(e,acteur,p){
  const a=e.agents.find(x=>x.id===acteur)
  verifier(e.etat==='actif'&&a?.etat==='actif'&&a.recu&&a.ecriture&&a.confirme===a.modele&&a.generation===e.generation,'Écriture réservée au spécialiste actif confirmé')
  verifier(!ficheMission(e,acteur).bloque,'Fiche bloquée')
  verifier(p.revision===e.revision&&p.effet==='modifier'&&!p.incertain&&Array.isArray(p.chemins)&&p.chemins.length&&
    couvre(a.perimetre,p.chemins)&&Array.isArray(p.indirects)&&p.indirects.every(x=>x.effet==='modifier'&&racine(x.chemin)&&couvre(a.perimetre,[x.chemin])),
    'Effet ou chemin hors mandat')
  return {autorise:true,agent:acteur,revision:e.revision,generation:e.generation}
}
function reinitialiserControles(e,revision){
  e.historique.push({revision:e.revision,generation:e.generation,preuves:e.preuves,executions:e.executions})
  e.revision=revision;e.preuves=[];e.executions=[];e.generation++
}
// Le producteur des reçus est celui du banc de contrôle, jamais le contenu de stdin.
function actualiserControles(c,e){
  const dir=c.equipes414?.recus
  if(!dir)return
  const f=path.join(dir,e.id+'.'+e.generation+'.json')
  if(!fs.existsSync(f)){verifier(!e.executions.length,'Reçus disparus');return}
  verifier(path.isAbsolute(dir)&&!fs.lstatSync(f).isSymbolicLink()&&fs.realpathSync(f)===path.join(fs.realpathSync(dir),path.basename(f)),'Source de reçu refusée')
  const journal=lire(f)
  verifier(Array.isArray(journal)&&e.executions.every((x,i)=>x.id===journal[i]?.id),'Historique de contrôle divergent')
  e.executions=journal
  for(const r of journal){
    const t=JSON.parse(r.contenu)
    if(!['dev','cadre'].includes(t.role)){
      const a=e.agents.find(x=>x.id===t.acteur)
      verifier(a?.recu&&a.confirme===a.modele&&Object.hasOwn(controles,a.specialite)&&controles[a.specialite]===t.role,'Spécialité non attestée')
    }
  }
}
function bilan(e){
  const r=bilanQualite(e)
  if(!e.agents.some(a=>a.ecriture&&a.recu&&a.livre===e.revision))r.manques.push('Livraison de l’auteur absente')
  if(e.agents.some(reserve))r.manques.push('Travaux encore réservés')
  if(e.etat==='bloque'||e.transfert)r.manques.push('Reprise en attente')
  return {...r,valide:r.valide&&!r.manques.length}
}
export function controleCloture(c,campagne,id,revision){
  if(!c.etat||c.profil_type==='personnel'||c.personnel)return
  const e=charger(c).equipes.find(t=>t.id===id&&t.campagne===campagne)
  if(!e){verifier(!c.equipes414?.obligatoire&&!c.equipes414?.adoptions?.[id],'Mandat DEV absent');return}
  actualiserControles(c,e)
  verifier(e.etat==='termine'&&revision===e.revision&&bilan(e).valide,'Délégation ou recette incomplète pour cette révision')
}


function changer(e,a,p){
  verifier((a.recu||a.observateur)&&a.etat!=='termine'&&['actif','attente','veille','termine'].includes(p.etat),'Transition refusée')
  verifier(a.etat!=='veille','Réactiver via le DEV')
  if(['veille','termine'].includes(p.etat)){
    verifier(p.stable===true&&!e.agents.some(x=>x.parent===a.id&&reserve(x)),'Point stable et descendants requis')
    if(a.ecriture&&p.etat==='termine')verifier(a.livre===e.revision,'Livraison requise')
    if(p.etat==='veille'){
      const minutes={trivial:0,standard:10,complexe:30,critique:null}[e.risque]
      verifier(minutes!==0,'Clore après vérification')
      a.revoirApres=minutes?new Date(Date.now()+minutes*60000).toISOString():null
    }
  }
  a.etat=p.etat
  return {etat:a.etat}
}
function recuperer(e,p,acteur,c,reg,arch){
  verifier(acteur===e.cadre&&e.etat==='bloque'&&!e.transfert,'Arbitrage CADRE requis')
  verifier(p.arretVerifie===true&&p.effetsVerifies===true&&p.autorisation===true&&p.revision===e.revision&&
    p.ancien===e.dev&&p.nouveau!==e.dev&&texte(p.constat)&&inscrit(c,reg,arch,p.nouveau,'DEV',e.projet),'Reprise incertaine')
  verifier(!reg[p.nouveau].issue||reg[p.nouveau].issue===e.id,'Issue du successeur différente')
  e.transfert={ancien:e.dev,nouveau:p.nouveau,constat:p.constat,jeton:randomUUID()}
  return e.transfert
}
function traiter(c,j,api,op,p,acteur){
  const reg=api.registre(c),arch=archives(c,reg,j)
  const id=p.mission
  verifier(fil(acteur)&&!arch.has(acteur)&&version(id)&&id!=='.'&&id!=='..','Fil actif ou mission requis')
  verifier(!p.acteur||p.acteur===acteur,'Substitution de fil')
  verifier((!p.hote||p.hote===j.hote)&&(!p.profil||p.profil===j.profil),'Profil ou hôte différent')
  let e=j.equipes.find(t=>t.id===id)
  if(op==='ouvrir'){
    verifier(!e,'Mission déjà attribuée')
    e=creer(c,j,reg,arch,id,p,acteur)
    return {mission:id,dev:e.dev,risque:e.risque}
  }
  verifier(e,'Mission inconnue')
  const adoption=c.equipes414?.adoptions?.[id]
  if(c.equipes414?.adoptions&&!['etat','incident','transfert','reprendre'].includes(op))
    verifier(adoption&&!adoption.suspendu&&adoption.dev===e.dev&&adoption.cadre===e.cadre&&adoption.projet===e.projet&&
      couvre(adoption.perimetre,e.perimetre),'Mandat suspendu ou hors périmètre')
  const dev=acteur===e.dev,cadre=acteur===e.cadre,a=e.agents.find(x=>x.id===acteur)
  const successeur=e.transfert?.nouveau===acteur
  verifier((dev||cadre||a||successeur)&&inscrit(c,reg,arch,e.cadre,'CADRE',e.projet),'Fil hors mandat')
  const dossier=()=>({mission:id,dev:e.dev,cadre:e.cadre,risque:e.risque,revision:e.revision,generation:e.generation,
    etat:e.etat,objectif:e.objectif,criteres:e.criteres,perimetre:e.perimetre,agents:e.agents,qualite:bilan(e),transfert:e.transfert})
  if(op==='etat'){verifier(dev||cadre||successeur,'État réservé aux responsables');actualiserControles(c,e);return dossier()}
  verifier(e.etat!=='termine','Mission close')
  if(op==='boite'||op==='fiche'){
    verifier(dev||a&&a.etat!=='termine','Destinataire inactif')
    return op==='boite'?boite(e,acteur):ficheMission(e,a?.id)
  }
  verifier(p.revision===e.revision,'Révision périmée')
  if(op==='incident'){
    verifier((dev||cadre||a?.recu&&reserve(a))&&!e.transfert,'Signalement hors mandat')
    verifier(['metier','transport','arret','silence','attente','calcul'].includes(p.genre)&&version(p.id),'Incident invalide')
    if(e.incidents.some(x=>x.id===p.id)||e.historique.some(h=>h.incidents?.some(x=>x.id===p.id)))return {etat:e.etat,doublon:true}
    e.incidents.push({id:p.id,genre:p.genre,acteur,le:new Date().toISOString()})
    if(p.genre==='metier')e.echecs=(e.echecs||0)+1
    if(p.genre==='transport')e.coupures=(e.coupures||0)+1
    if(p.genre==='arret'||e.echecs>=3||e.coupures>=2)e.etat='bloque'
    return {etat:e.etat,suite:e.etat==='bloque'?'CADRE · rapprocher les effets':'Observer sans relancer'}
  }
  if(op==='reconcilier'){
    verifier(cadre&&e.etat==='bloque'&&!e.transfert&&p.autorisation===true&&p.effetsVerifies===true&&
      p.titulaireVerifie===e.dev&&texte(p.constat)&&(!(e.echecs>=3)||texte(p.nouvelleMethode)),'Rapprochement incomplet')
    actualiserControles(c,e)
    e.historique.push({incidents:e.incidents,constat:p.constat,methode:p.nouvelleMethode})
    e.echecs=0;e.coupures=0;e.incidents=[];e.etat='actif'
    return dossier()
  }
  if(op==='transfert'){
    verifier(!j.equipes.some(t=>t.dev===p.nouveau&&t.etat!=='termine'),'Successeur déjà engagé')
    return recuperer(e,p,acteur,c,reg,arch)
  }
  if(op==='reprendre'){
    verifier(successeur&&p.jeton===e.transfert.jeton&&inscrit(c,reg,arch,acteur,'DEV',e.projet)&&p.compris===true,'Reçu de relève absent')
    verifier(!j.equipes.some(t=>t.dev===acteur&&t.etat!=='termine'),'Dev déjà actif')
    if(e.echecs>=3)verifier(texte(p.nouvelleMethode),'Nouvelle méthode requise')
    actualiserControles(c,e)
    e.historique.push({...e.transfert,incidents:e.incidents})
    for(const x of e.agents){
      if(x.parent===e.dev)x.parent=acteur
      if(reserve(x)){x.recu=false;x.attribution=randomUUID();delete x.confirme;delete x.observateur}
    }
    e.dev=acteur;e.etat='actif';delete e.transfert
    e.echecs=0;e.coupures=0;e.incidents=[]
    reinitialiserControles(e,e.revision)
    return dossier()
  }
  verifier(e.etat==='actif'&&inscrit(c,reg,arch,e.dev,'DEV',e.projet)&&!api.suspendu?.(c)&&!api.pause?.(c,reg,e.dev),'Travail suspendu ou titulaire absent')
  if(e.campagne&&e.campagne!=='hors-campagne'){
    const campagne=api.campagne(c,e.campagne),i=api.issues(campagne).find(x=>x.linear_id===e.id)
    verifier(campagne.statut==='en_cours'&&i&&!['close','annulee','bloquee','en_attente'].includes(i.statut)&&(!i.dev?.chat||i.dev.chat===e.dev),'Campagne ou titulaire à vérifier')
  }
  if(op==='preparer'||op==='attribuer'){
    verifier(dev||a,'DEV requis')
    return op==='preparer'?route(c,j,e,p,a,api):attribuer(c,j,e,p,a,api,reg,arch)
  }
  if(op==='presence'){
    verifier(a&&a.etat==='planifie'&&!a.ecriture&&a.autonomie===0&&p.generation===e.generation,'Observateur S0 attendu')
    a.etat='actif';a.generation=e.generation;a.observateur=true
    return ficheMission(e,acteur)
  }
  if(op==='recevoir'){
    verifier(a&&reserve(a)&&a.generation!==e.generation&&p.generation===e.generation&&p.modele===a.modele&&fil(p.tour),'Modèle, génération ou tour non confirmé')
    verifier(verifierFil(c,e,a,p),'Reçu absent')
    a.recu=true;a.tour=p.tour;a.confirme=p.modele;a.etat='actif';a.generation=e.generation
    return ficheMission(e,acteur)
  }
  if(a){
    verifier((a.recu||a.observateur&&['message','accuse','statut'].includes(op))&&a.generation===e.generation&&reserve(a),'Accusé actuel requis')
    a.activite=new Date().toISOString()
    if(op==='geste')return verifierGeste(e,acteur,p)
    if(op==='saturation')return a.saturation=surveillerSaturation(p)
    if(op==='statut')return changer(e,a,p)
    if(op==='livrer'){
      verifier(a.ecriture&&a.etat==='actif'&&texte(p.reference)&&p.generation===e.generation,'Livraison non autorisée')
      verifier(!ficheMission(e,acteur).bloque,'Fiche bloquée')
      a.livre=e.revision;a.reference=p.reference
      return {livre:a.livre}
    }
  }
  if(['message','memoire','accuse','invalider'].includes(op))
    return traiterEchange(e,{...p,type:op,acteur,hote:j.hote,profil:j.profil})
  if(op==='reference'){
    verifier(dev&&version(p.id)&&version(p.version)&&texte(p.texte),'Référence attendue')
    const ref=e.references.find(x=>x.id===p.id)
    verifier(ref&&ref.revision!==p.version,'Référence absente ou identique')
    ref.texte=p.texte;ref.revision=p.version;ref.obsolete=!!p.obsolete
    return {id:ref.id,revision:ref.revision}
  }
  if(op==='liberer'){
    const x=e.agents.find(x=>x.id===p.agent)
    verifier(dev&&x&&x.etat!=='termine'&&p.attribution===x.attribution&&p.arretVerifie===true&&
      p.effetsVerifies===true&&texte(p.constat)&&!e.agents.some(y=>y.parent===x.id&&reserve(y)),
      'Arrêt, effets et descendants à vérifier')
    actualiserControles(c,e)
    x.retrait={par:acteur,le:new Date().toISOString(),constat:p.constat}
    x.etat='termine'
    return {libere:x.id}
  }
  if(op==='reactiver'){
    const x=e.agents.find(x=>x.id===p.agent)
    verifier(dev&&x?.etat==='veille'&&!arch.has(x.id)&&x.specialite!=='revue','Réutilisation incompatible')
    const parent=x.parent===e.dev?null:e.agents.find(y=>y.id===x.parent)
    verifier(x.parent===e.dev||parent?.etat==='actif','Parent indisponible')
    const choix=route(c,j,e,{...p,specialite:x.specialite,attribution:parent?.attribution},parent,api)
    verifier(choix.modele===x.modele,'Modèle à réévaluer')
    verifierPlace(j,e,x)
    x.etat='planifie';x.recu=false;x.attribution=randomUUID();delete x.confirme;delete x.livre;delete x.generation;delete x.revoirApres
    return {...ficheMission(e,x.id),attribution:x.attribution,generation:e.generation}
  }
  if(op==='integrer'){
    verifier(dev&&version(p.nouvelle)&&p.nouvelle!==e.revision&&p.stable&&e.agents.every(x=>!reserve(x)),'Intégration au point stable uniquement')
    actualiserControles(c,e)
    verifier(e.agents.some(x=>x.livre===e.revision),'Aucune livraison')
    for(const x of e.agents)if(x.livre===e.revision)x.livre=p.nouvelle
    reinitialiserControles(e,p.nouvelle)
    return dossier()
  }
  if(op==='preuve'){
    actualiserControles(c,e)
    return ajouterPreuve(e,{type:'preuve',acteur,critere:p.critere,role:p.role,revision:p.revision,execution:p.execution})
  }
  if(op==='clore'){
    verifier(dev,'Clôture DEV requise')
    actualiserControles(c,e)
    verifier(bilan(e).valide,'Critères ou délégation non vérifiés')
    for(const x of e.agents)if(x.etat==='veille')x.etat='termine'
    e.etat='termine';return dossier()
  }
  throw Error('Opération équipe inconnue')
}
export function equipe(c,api,op,p,acteur=process.env.CODEX_THREAD_ID){
  const lecture=['etat','boite','fiche','preparer'].includes(op)
  function action(){
    const j=charger(c),r=traiter(c,j,api,op,p,acteur)
    if(!lecture&&op!=='geste')sauver(c,j)
    return r
  }
  return lecture?action():api.verrou(c,action)
}
export function apercu(c,reg,maintenant){
  if(!c.etat||c.personnel||c.profil_type==='personnel'||c.visibilite==='masquee'||!fs.existsSync(chemin(c)))return []
  const j=charger(c),arch=archives(c,reg,j)
  return j.equipes.filter(e=>inscrit(c,reg,arch,e.dev,'DEV',e.projet)&&inscrit(c,reg,arch,e.cadre,'CADRE',e.projet)).map(e=>{
    const alertes=[]
    if(e.etat==='bloque')alertes.push('Incident à rapprocher par le CADRE')
    if(e.transfert)alertes.push('Attente de l’accusé du successeur')
    const agents=e.agents.filter(a=>!arch.has(a.id)).map(a=>{
      const {id,parent,specialite,modele,confirme,autonomie,etat,objectif,motif,activite,recu}=a
      if(confirme&&confirme!==modele)alertes.push('Modèle différent')
      if(a.saturation?.action==='reprendre')alertes.push('Relève au prochain point stable')
      if(a.etat==='veille'&&a.revoirApres&&Date.parse(a.revoirApres)<=maintenant)alertes.push('Vérifier la fin de veille')
      if(reserve(a)&&maintenant-Date.parse(activite)>1800000)alertes.push('Activité à vérifier')
      const dependances=e.messages.filter(m=>m.acteur===id&&m.genre==='dependance'&&m.revision===e.revision&&!m.resolution&&!arch.has(m.destinataire)).map(m=>m.destinataire)
      return {id,parent:arch.has(parent)?e.dev:parent,specialite,modele,confirme,autonomie,etat,objectif,motif,activite,recu,dependances}
    })
    let qualite
    try{actualiserControles(c,e);qualite=bilan(e)}catch{alertes.push('Contrôles indisponibles')}
    return {id:e.id,risque:e.risque,revision:e.revision,cadre:e.cadre,profil:j.profil,hote:j.hote,dev:e.dev,etat:e.etat,agents,qualite,alertes}
  })
}

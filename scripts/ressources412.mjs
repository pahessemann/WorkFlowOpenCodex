// Appelé uniquement dans la transaction du pilote d'autorité.
// Une fin de processus ou l'expiration du mandat ne libère jamais une opération.
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {randomUUID,createHash} from 'node:crypto'
import {autoriser} from './cadrage411.mjs'
import {contexteMission} from './memoire.mjs'
import {integrer} from './plan411.mjs'
import {profil412,projet412,visible412} from './fronts412.mjs'
import {archivesCodex} from './point-codex.mjs'
const exige=(v,m)=>{if(!v)throw Error(m)}
const champ=(o,k)=>Object.hasOwn(o||{},k)?o[k]:undefined
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const nom=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(x)&&!Object.hasOwn(Object.prototype,x)
const actifs=r=>Object.values(r.droits412||{}).filter(x=>x.etat!=='libere')
const normal=x=>x.normalize('NFC').toLowerCase()
export const operations412=['simuler','reserver','verifier','engager','liberer','transferer','signaler-incertitude']
function fichier(root,valeur,creation){
  exige(typeof valeur==='string'&&valeur.length>0&&valeur.length<=1024,'Chemin non résolu')
  const parties=valeur.replaceAll('\\','/').split('/')
  let courant=root
  for(const [i,s] of parties.entries()){
    exige(s&&!/[:\0*?<>"|~\x01-\x1f]|[. ]$/.test(s)&&normal(s)!=='.git'&&!/^(aux|con|prn|nul|com\d|lpt\d)(\.|$)/i.test(s),'Chemin non résolu')
    courant=path.join(courant,s)
    const stat=fs.lstatSync(courant,{throwIfNoEntry:false})
    if(!stat&&creation&&i===parties.length-1)break
    exige(stat&&!stat.isSymbolicLink()&&fs.realpathSync.native(courant)===courant&&
      (stat.isDirectory()||stat.isFile()&&stat.nlink===1),'Lien ou chemin non résolu')
  }
  return normal(parties.join('/'))
}
function plan(cfg,r,p,reg,now){
  const mission=champ(r.m.missions,p.mission)
  exige(mission&&mission.responsable&&!mission.prive&&!r.m.projet.prive,'Mission absente ou privée')
  const alias=mission.responsable
  exige(r.roles[alias]===p.chat&&visible412(cfg,reg[p.chat],archivesCodex(reg,cfg.codexHome)),'Titulaire indisponible')
  const f=contexteMission(r.m,p.mission)
  exige(!f.bloque&&!f.obsolete&&['prete','en_cours'].includes(f.etat),'Mission à revoir')
  const demande=Object.values(r.messages).find(x=>x.mission===p.mission&&x.vers===alias&&x.etat==='traitement')
  exige(demande,'Prise en charge requise')
  exige(!demande.interne||p.action==='lire','Avis interne en lecture seule')
  exige(reg[p.chat].projet===r.m.projet.id&&reg[p.chat].statut==='actif','Projet ou statut incompatible')
  const projet=projet412(cfg,r.m.projet.id)
  const m=champ(cfg.conduite411?.mandats,p.mandat)
  exige(projet&&m&&m.id===p.mandat&&m.mission===p.mission&&m.projet===projet.id&&m.dossier===r.id&&
    m.responsable===p.chat&&m.operation===p.id&&m.action===p.action&&m.revision===p.revision,'Mandat hors périmètre')
  exige((p.version===undefined||p.version===m.version)&&(p.projet===undefined||p.projet===m.projet),'Portée incompatible')
  exige(Number.isSafeInteger(m.revision)&&m.revision>0&&typeof m.version==='string'&&m.version.length>0,'Version de mandat requise')
  exige(!Object.values(r.droits412||{}).some(x=>x.successeur===p.chat&&x.mission===p.mission&&m.revision<=x.revision),'Réviser le mandat du relais')
  const autorisation=autoriser(m,{profil:profil412(cfg),mandat:m.id,agent:p.chat,cible:m.cible,
    revision:m.revision,version:m.version,action:m.action,indirects:m.indirects},now)
  exige(autorisation.autorise,autorisation.motif)
  const root=projet.chemin
  const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',timeout:4000,windowsHide:true,stdio:['ignore','pipe','pipe']}).trim()
  exige(fs.realpathSync(git('rev-parse','--show-toplevel'))===root&&git('rev-parse','HEAD')===m.base,'Base Git périmée')
  exige(Array.isArray(m.lit)&&Array.isArray(m.ecrit)&&Array.isArray(m.exclusifs),'Périmètre incomplet')
  const lit=m.lit.map(x=>fichier(root,x,false)),ecrit=m.ecrit.map(x=>fichier(root,x,true))
  const exclusifs=m.exclusifs.map(x=>{exige(nom(x),'Ressource invalide');return normal(x)})
  exige(lit.length+ecrit.length+exclusifs.length>0,'Périmètre vide')
  exige(m.action==='lire'||ecrit.length||exclusifs.length,'Écriture non déclarée')
  if(m.action==='lire')exige(!ecrit.length,'Lecture seule')
  if(ecrit.length)exige(m.isole===true&&git('status','--porcelain','--untracked-files=normal')==='','Copie à isoler ou modifications locales')
  let livraison=null
  if(['livrer','fusionner'].includes(m.action)){
    exige(m.go?.includes(m.action)&&m.version&&nom(m.cible),'GO ciblé requis')
    const lot=m.composition
    exige(lot?.stable&&lot.candidats?.length&&lot.stable.base===m.base,'Composition absente')
    const v=integrer(lot.stable,lot.candidats)
    exige(!v.rejetes.length&&v.composition.version===m.version,'Composition non vérifiée')
    exclusifs.push('cible-'+normal(m.cible))
    if(m.action==='livrer')livraison=empreinte([normal(m.cible),m.version])
  }
  return {id:p.id,chat:p.chat,alias,mission:p.mission,profil:profil412(cfg),projet:projet.id,
    depot:normal(projet.identite),lit,ecrit,exclusifs,action:m.action,base:m.base,livraison,
    mandat:m.id,revision:m.revision,empreinte:empreinte([m,projet.identite,root,demande.id,f.decisions,f.dependances,f.revisionMission])}
}
function incompatible(a,b){
  if(a.exclusifs.some(x=>b.exclusifs.includes(x)))return true
  if(a.depot!==b.depot)return false
  const touche=(u,v)=>u.some(x=>v.some(y=>x===y||x.startsWith(y+'/')||y.startsWith(x+'/')))
  return touche(a.ecrit,[...b.lit,...b.ecrit])||touche(a.lit,b.ecrit)
}
export function ressources(cfg,r,reg,action,p,tous,now){
  const c=cfg.coordination412
  exige(c&&c.autorite===cfg.hote&&!(cfg.hote==='local'&&cfg.registre_distant),'Autorité de coordination indisponible')
  exige(nom(p.id)&&nom(p.chat),'Identité absente')
  const droits=r.droits412??={},attentes=r.attentes412??={}
  const x=champ(droits,p.id)
  const recu=y=>({id:y.id,jeton:y.jeton,ordre:y.ordre,etat:y.etat,dernier:y.dernier})
  if(action==='signaler-incertitude'){
    exige(x&&x.jeton===p.jeton&&x.chat===p.chat&&x.etat!=='libere','Reçu invalide')
    x.etat='incertain';x.dernier=now;return recu(x)
  }
  if(action==='liberer'||action==='transferer'){
    const preuve=champ(c.rapprochements,p.id)
    exige(x&&x.jeton===p.jeton&&p.chat===r.roles.cadre&&visible412(cfg,reg[p.chat],archivesCodex(reg,cfg.codexHome))&&
      preuve?.jeton===x.jeton&&preuve.arret===true&&preuve.effetsVerifies===true&&preuve.reference&&
      preuve.action===action,'Arrêt et rapprochement vérifiés requis')
    if(x.etat==='libere')return recu(x)
    if(action==='transferer'){
      exige(preuve.successeur===p.successeur&&nom(p.successeur)&&p.successeur!==x.chat&&
        reg[x.chat]?.remplace_par===p.successeur&&visible412(cfg,reg[p.successeur],archivesCodex(reg,cfg.codexHome)),'Transfert non vérifié')
      const successeur=reg[p.successeur]
      exige(successeur.projet===x.projet&&successeur.role===reg[x.chat].role&&
        [p.successeur,x.chat].includes(r.roles[x.alias]),'Relais incompatible')
      r.roles[x.alias]=p.successeur
      x.successeur=p.successeur
    }
    x.etat='libere';x.dernier=now;x.preuve=preuve.reference
    for(const [k,v] of Object.entries(attentes))if(v.bloquant===x.jeton)delete attentes[k]
    return recu(x)
  }
  exige(action==='simuler'||c.mode==='actif','Admission suspendue')
  const d=plan(cfg,r,p,reg,now)
  if(x){
    exige(x.empreinte===d.empreinte&&x.chat===d.chat&&x.etat!=='libere','Opération périmée ou déjà terminée')
    if(action==='reserver'||action==='simuler')return recu(x)
    exige(p.jeton===x.jeton&&x.etat==='reserve','Droit périmé, engagé ou incertain')
    if(action==='engager'){x.etat='engage';x.engageLe=now}
    x.dernier=now;return recu(x)
  }
  exige(action==='reserver'||action==='simuler','Réservation obligatoire')
  const autres=tous.flatMap(b=>Object.values(b.droits412||{}))
  exige(!autres.some(b=>b.projet===d.projet&&b.etat!=='libere'&&b.depot!==d.depot),'Identité de dépôt modifiée')
  exige(!d.livraison||!autres.some(b=>b.livraison===d.livraison&&b.engageLe!=null),'Livraison déjà engagée')
  const obstacle=autres.find(b=>b.etat!=='libere'&&incompatible(b,d))
  if(obstacle){
    if(action==='reserver'&&c.mode==='actif')attentes[d.id]={chat:d.chat,titulaire:obstacle.alias,bloquant:obstacle.jeton,depuis:attentes[d.id]?.depuis??now}
    return {etat:'conflit',titulaire:obstacle.alias,action:'arbitrage du principal'}
  }
  if(action==='simuler')return {etat:'simulation',admissible:true}
  delete attentes[p.id]
  const ordre=r.sequence412=(r.sequence412||0)+1
  const droit=droits[p.id]={...d,jeton:randomUUID(),ordre,etat:'reserve',cree:now,dernier:now}
  return recu(droit)
}
export function retenu412(r){return actifs(r).length>0}

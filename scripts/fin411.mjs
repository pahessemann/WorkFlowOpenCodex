import {autoriser} from './cadrage411.mjs'
import {empreinte,lire,stockage} from './preuves411.mjs'

// Les données de surveillance utilisent l'âge calculé chez l'observateur.
export function diagnostic(x,precedent){
  const repere=empreinte(JSON.stringify([x.profil,x.cause||x.mission,x.revision]))
  const etat=(action,responsable='AUTO',incident=true)=>{
    const cle=empreinte(JSON.stringify([repere,action,responsable]))
    return {action,responsable,incident,repere,cle,signaler:incident&&cle!==precedent?.cle,observeLe:x.observeLe}
  }
  if(x.archive||x.pause||x.revoque)return etat('suspendre','responsable',false)
  if(x.reveilsManques>=2||x.collecteInterrompue)return etat('suivi périmé','RELAIS')
  if(x.attenteHumaine)return etat('attendre la décision','CADRE',false)
  if(x.effet==='confirme')return etat('rattacher le reçu','AUTO',false)
  if(['inconnu','partiel'].includes(x.effet)||x.retourIncomplet)return etat('relire la cible')
  if(x.essais>=3||x.decisionManquante)return etat('diagnostic','CADRE')
  if(x.reprises>=2)return etat('examiner la liaison','responsable')
  if(x.actif)return etat('observer','AUTO',false)
  if(x.verrouIndisponible||x.sature)return etat('attendre une capacité')
  if(x.causeCommune)return etat('isoler la dépendance')
  if(x.retabli&&!x.resultatVerifie)return etat('contrôler le résultat')
  if(x.resultatVerifie)return etat('résolu','DEV',false)
  if(x.local&&x.reversible&&x.effet==='absent')return etat('corriger sur place','DEV',false)
  if(x.ageMinutes>=30)return etat('examiner la progression')
  if(!x.accuse&&x.ageMinutes>=20)return etat('examiner le renvoi')
  if(!x.accuse&&x.ageMinutes>=10)return etat('rechercher le reçu')
  return etat('observer','AUTO',false)
}
export function regrouper(observations){
  const groupes=new Map()
  for(const x of observations){
    const d=diagnostic(x)
    if(!d.incident)continue
    if(!groupes.has(d.cle))groupes.set(d.cle,{...d,nombre:0})
    groupes.get(d.cle).nombre++
  }
  return [...groupes.values()]
}
// À appeler sous le verrou du pilote, après réconciliation de la cible.
export function reprendre(etat,x,mandat){
  if(etat.revision!==x.revision||etat.proprietaire!==x.ancien||!x.ancienArrete||!x.exclusif||
    !x.successeur||x.ancien===x.successeur||x.effet!=='absent'||etat.pause||etat.archive||
    !autoriser(mandat,{...x,agent:x.successeur,action:'reprendre'}).autorise)throw Error('Reprise non sûre')
  etat.responsable=x.successeur
  etat.proprietaire=x.successeur
  etat.revision++
  return etat.revision
}
export function finaliser(x){
  const raisons=[]
  if(x.pause||x.revoque||x.annule)raisons.push('suspendue')
  if(!x.disponible)raisons.push('résultat indisponible')
  if(!x.verifie)raisons.push('vérification requise')
  if(x.incident||x.incertain)raisons.push('incident')
  if(x.revision!==x.attendue)raisons.push('révision modifiée')
  if(x.manquant||x.transversal===false)raisons.push('obligation en attente')
  if(x.copieExigee&&!x.copieConfirmee&&!x.differeeAutorisee)raisons.push('copie requise')
  const prete=!raisons.length
  const destination=x.cibles||[]
  const attente=destination.filter(c=>c.version!==x.version||!c.verifie)
  const rappel=empreinte(JSON.stringify([x.mission,x.revision,x.version,destination.map(c=>c.id).sort()]))
  const accord=prete&&x.miseEnService&&attente.length&&!x.accord&&!x.installationCommencee
  if(x.miseEnService&&(!destination.length||attente.length))raisons.push(accord?'accord de mise en service':'contrôle des cibles')
  if(x.formaliteObligatoire&&!x.recu)raisons.push('confirmation attendue')
  return {disponible:!!x.disponible,verifie:!!x.verifie&&(!x.miseEnService||!!destination.length&&!attente.length),
    attente:attente.map(c=>c.id),raisons,cloturable:!raisons.length,rappel:accord&&rappel!==x.dernierRappel?rappel:null,
    proteger:!!(x.partage||x.unique||x.modificationsLocales||x.copieExigee&&!x.copieConfirmee),
    archivable:!raisons.length&&!!x.remis&&!x.actif&&!x.permanent&&!x.partage&&!x.archive}
}
export function conditionsCampagne(cfg,c,items){
  const contrat=c.fin411||{}
  const politique=cfg.conduite411?.missions?.[c.id]
  const m=cfg.conduite411?.mandats?.[c.id]
  const invalide=contrat.mandat&&(!autoriser(m,{mandat:contrat.mandat,agent:contrat.responsable,action:'clore',
    cible:c.id,revision:contrat.revision,version:contrat.version,profil:cfg.profil_id||'courant'}).autorise||
    contrat.proprietaire!==contrat.responsable)
  const cible=politique?.fin?.cibles
  const observation=politique?.constat
  const actuel=observation&&observation.version===contrat.version&&observation.revision===contrat.revision
  const suivi=actuel?{
    transversal:observation.transversal??contrat.transversal,
    copieConfirmee:observation.copieConfirmee??contrat.copieConfirmee,
    recu:observation.recu??contrat.recu,
    cibles:cible?.map(t=>observation.cibles?.find(x=>x.id===t.id)||t)??contrat.cibles
  }:{}
  const incompletes=items.filter(i=>i.statut!=='close'&&!(i.reportAutorise&&i.reportMotif&&i.reportDecision))
  const manquantes=[]
  for(const i of items){
    if(i.statut!=='close')continue
    if(i.preuve411){
      const r=i.preuve411
      try{
        if(r.mission!==i.linear_id||i.qualite411?.accepte===false||r.profil!==(cfg.profil_id||'courant')||r.version!==(i.sha_valide||i.sha_reprise||r.version)||r.cible!==c.id)throw Error()
        lire(stockage(cfg),r)
      }catch{manquantes.push(i.linear_id)}
    }else if(c.fin411)manquantes.push(i.linear_id)
  }
  const r=finaliser({...contrat,...suivi,mission:c.id,revoque:invalide||contrat.revoque,pause:c.statut==='en_pause'||contrat.pause,
    disponible:!incompletes.length&&contrat.disponible!==false,
    verifie:!manquantes.length&&contrat.verifie!==false,manquant:contrat.manquant||!!c.arret||
      items.some(i=>i.arret||i.incident411||i.copieEnAttente&&!i.copieDiffereeAutorisee)})
  return {...r,incompletes:incompletes.map(i=>i.linear_id),manquantes}
}
export function clore(cfg,c,items,auto=false){
  if(c.statut==='close')return {deja:true}
  const r=conditionsCampagne(cfg,c,items)
  if(!r.cloturable)throw Error('Clôture suspendue · '+r.raisons.join(', '))
  if(auto){
    const m=cfg.conduite411?.mandats?.[c.id]
    if(!c.fin411?.automatique||!m||c.statut!=='en_cours'||!items.length||
      !autoriser(m,{mandat:m.id,profil:cfg.profil_id||'courant',revision:c.fin411.revision,
        agent:c.fin411.responsable,cible:c.id,action:'clore',version:c.fin411.version}).autorise)throw Error('Clôture automatique non autorisée')
  }
  c.statut='close';c.cloture_le=new Date().toISOString()
  return {deja:false}
}
export function anomalieTardive(historique,fait){
  if(!fait.version||!historique.some(x=>x.version===fait.version))throw Error('Version inconnue')
  return [...historique,{version:fait.version,le:fait.le,motif:fait.preuveIllisible?'conservation':fait.initial?'rectification':'régression',reouvrir:false}]
}

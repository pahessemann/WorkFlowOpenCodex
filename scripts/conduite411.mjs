import fs from 'node:fs'
import {join} from 'node:path'
import {cadrer,autoriser,transmettre,accuser} from './cadrage411.mjs'
import {planifier,integrer} from './plan411.mjs'
import {verifier,conserver,empreinte,audit,stockage} from './preuves411.mjs'
import {journal,synthese,mesurer} from './mesures411.mjs'
import {diagnostic,regrouper,finaliser,conditionsCampagne,clore,reprendre} from './fin411.mjs'

const profil=c=>c.profil_id||'courant'
const hote=c=>c.conduite411?.source||c.hote||'local'
function avecJournal(cfg,fn){
  const j=journal({racine:stockage(cfg),hote:hote(cfg),profil:profil(cfg)})
  try{return fn(j)}finally{j.fermer()}
}
export function stats(cfg){
  if(!fs.existsSync(join(stockage(cfg),'mesures',profil(cfg),'evenements.sqlite')))return {silencieux:true,groupes:[]}
  return avecJournal(cfg,j=>synthese(j.lire(),j.debut))
}
export function noterTransition(cfg,nom,res){
  if(cfg.conduite411?.mesures!==true||res.avant===res.statut)return
  try{
    const type=({close:'verifie',bloquee:'incident',fusionnee:'disponible',preflight:'demande'})[res.statut]
    if(type)avecJournal(cfg,j=>j.noter({mission:empreinte(JSON.stringify([nom,res.issue])),type}))
  }catch{res.mesures='indisponibles'}
}
export function garder(cfg,c,i,fichier,matrice){
  if(!cfg.conduite411?.preuves&&!c.fin411)return
  if(fs.lstatSync(fichier).isSymbolicLink()||fs.statSync(fichier).size>16*1048576)throw Error('Source de preuve à revoir')
  const b=fs.readFileSync(fichier)
  if(empreinte(b)!==matrice)throw Error('Preuve modifiée pendant la vérification')
  if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|Bearer\s+\S+|(?:password|token|secret)\s*["']?\s*[:=]\s*["']?[^\s",]{6,}/i.test(b.toString()))throw Error('Expurger la preuve')
  i.preuve411=conserver(stockage(cfg),b,{mission:i.linear_id,cible:c.id,version:i.sha_valide||i.sha_reprise||c.fin411?.version||matrice,
    critere:'recette',profil:profil(cfg),suivi:true})
}
export function bilan(cfg,c,items){
  const r=conditionsCampagne(cfg,c,items)
  if(r.rappel)c.fin411.dernierRappel=r.rappel
  if(c.fin411?.automatique&&r.cloturable&&c.statut==='en_cours'){
    try{clore(cfg,c,items,true);r.cloturee=true}catch{r.automatique='mandat à vérifier'}
  }
  return r
}
export function controlerArchives(cfg,c,items,maintenant=Date.now()){
  const liens=items.map(i=>i.preuve411).filter(Boolean)
  const r=audit(stockage(cfg),liens,profil(cfg),maintenant)
  for(const v of r.resultats){
    const ref=liens.find(l=>l.mission===v.mission&&l.id===v.id)
    if(v.ok)ref.controleLe=v.controleLe
    ref.alerte=!v.ok
  }
  return r
}
export function conduire(cfg,op,x,api){
  const p=profil(cfg),m=cfg.conduite411?.mandats?.[x.mission]
  switch(op){
  case 'cadrer':return cadrer({...x,profil:p})
  case 'transmettre':if(x.fiche.profil===p)return transmettre(x.fiche,x.agent,x.depuis);break
  case 'accuse':return accuser(x.envoi,x.retour)
  case 'plan':return planifier({...x,taches:x.taches.map(t=>({...t,profil:p}))})
  case 'integration':return integrer(x.stable,x.candidats)
  case 'mandat':return autoriser(m,{...x,profil:p})
  case 'qualite':return verifier(x.demande,x.observations)
  case 'incident':return diagnostic({...x,profil:p},x.precedent)
  case 'incidents':return regrouper(x.observations.map(o=>({...o,profil:p})))
  case 'fin':return finaliser(x)
  case 'etat':return api.lire(x.mission,(c,l)=>conditionsCampagne(cfg,c,l))
  case 'reprise':return api.modifier(x.mission,(c)=>{
    const preuve=cfg.conduite411?.transferts?.[x.mission]
    if(!preuve||c.statut!=='en_cours'||preuve.decision!==x.decision||preuve.cible!==x.mission||!preuve.decision)
      throw Error('Décision de reprise requise')
    return reprendre(c.fin411,{...preuve,profil:p},m)
  })
  case 'preuves':return api.modifier(x.mission,(c,l)=>{
    const r=controlerArchives(cfg,c,l)
    return r
  })
  case 'reconcilier':return api.modifier(x.mission,(c,l)=>bilan(cfg,c,l))
  case 'debut':if(cfg.conduite411?.mesures)return avecJournal(cfg,j=>j.ouvrir(x));break
  case 'fin-intervalle':if(cfg.conduite411?.mesures)return avecJournal(cfg,j=>j.terminer(x.id));break
  case 'mesure':if(cfg.conduite411?.mesures)return avecJournal(cfg,j=>j.noter(x));break
  case 'chronologie':return avecJournal(cfg,j=>mesurer(j.lire().filter(e=>e.mission===x.mission)))
  case 'export':case 'import':{
    const pair=cfg.conduite411?.pairs?.[x.pair]
    if(!pair?.variable||!cfg.conduite411.mesures)break
    const cle=process.env[pair.variable]
    return avecJournal(cfg,j=>op==='import'?j.importer(x.paquet,x.pair,cle):j.exporter(x.apres??0,cle))
  }
  }
  throw Error('Opération ou profil non autorisé')
}

// Une seule proposition persistante par projet du profil. Le titre n'est jamais une clé.
import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {archivesCodex} from './point-codex.mjs'
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const propre=(o,k)=>Object.hasOwn(o||{},k)?o[k]:undefined
export const profil412=c=>c.profil_id||'courant'
export function visible412(cfg,c,archives){
  return c && c.workflow==='$dev' && !c.prive && !c.personnel && !c.clos && !c.archive_le &&
    !c.remplace_par && !c.clear_source && !['perso','personnel'].includes(c.profil) &&
    (!c.profil_id||c.profil_id===profil412(cfg)) && !archives.has(c.chat_id) &&
    ['actif','attente_go','bloque'].includes(c.statut||'actif')
}
export function projet412(cfg,id){
  if(!id||id==='general'||cfg.profil_type==='personnel')return null
  const p=propre(cfg.projets,id)
  if(!p?.chemin||p.prive)return null
  const chemin=fs.realpathSync(p.chemin)
  if(!fs.statSync(chemin).isDirectory())throw Error('Dépôt à vérifier')
  const correspondances=Object.entries(cfg.projets).filter(([,v])=>{
    try{return v.chemin&&fs.realpathSync(v.chemin)===chemin}catch{return false}
  })
  if(correspondances.length!==1)throw Error('Plusieurs projets pour cette racine')
  return {id,chemin,identite:p.depot412||id}
}
export function inspection(cfg,id,reg,ds,archives=archivesCodex(reg,cfg.codexHome)){
  const projet=projet412(cfg,id)
  if(!projet)return {action:'hors-perimetre'}
  const actifs=Object.values(reg).filter(c=>c.role==='CADRE'&&c.projet===id&&visible412(cfg,c,archives)&&
    (!c.cwd||path.resolve(c.cwd)===projet.chemin)&&c.verifie412!==false)
  const dossiers=ds.filter(d=>!d.clos&&!d.m.projet?.prive&&d.m.projet?.id===id)
  const d=dossiers[0]
  if(dossiers.length>1||d&&!actifs.some(c=>c.chat_id===d.roles.cadre))return {action:'verifier-titulaire'}
  const ids=actifs.map(c=>c.chat_id).sort()
  if(d)return {action:'principal',dossier:d.id,principal:d.roles.cadre,ids}
  if(ids.length<2)return {action:'simple'}
  return {action:'proposer',projet:id,ids,cle:hash([profil412(cfg),id,projet.identite]).slice(0,32)}
}
export function detecter(cfg,id,chat,api,dossiers){
  if(!id||id==='general'||cfg.profil_type==='personnel'||!propre(cfg.projets,id)?.chemin)return null
  return api.verrou(cfg,()=>{
    if(api.suspendu(cfg))throw Error('Transfert en cours')
    const r=inspection(cfg,id,api.registre(cfg),dossiers(cfg))
    if(r.ids&&!r.ids.includes(chat))return null
    if(cfg.coordination412?.mode==='observation')return {action:'observation',constat:r.action}
    if(r.action!=='proposer')return r
    const dir=path.join(cfg.etat,'propositions412'),f=path.join(dir,r.cle+'.json')
    fs.mkdirSync(dir,{recursive:true,mode:0o700})
    const ancien=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):null
    if(ancien?.ids.some(x=>r.ids.includes(x)))return {...r,action:'deja-proposee'}
    const tmp=f+'.'+randomUUID()
    fs.writeFileSync(tmp,JSON.stringify({...r,le:Date.now()}),{mode:0o600,flag:'wx',flush:true})
    fs.renameSync(tmp,f)
    return r
  })
}
export function consigne412(r){
  if(!r||['observation','simple','hors-perimetre'].includes(r.action))return ''
  const suite=r.action==='principal'?'CADRE principal '+r.principal+', dossier '+r.dossier+'. Vérifie ton rattachement et lis la fiche avant tout travail commun.':
    r.action==='proposer'?'Plusieurs cadrages sur le même projet. Propose une seule fois de créer un CADRE principal avec le GO de la personne responsable.':
    'Vérifie la coordination existante sans recréer de principal.'
  return '\n'+suite+' Les lectures indépendantes autorisées restent possibles. Diffère les effets partagés jusqu’à l’arbitrage.\n'
}
export function prevolResultat(detail){
  if(typeof detail!=='string'||!detail.trim())throw Error('Texte requis')
  const taille=detail.length
  return {taille,limite:6000,recevable:taille<=6000,suite:taille<=6000?'rendre':'Résumer et citer les preuves autorisées, conserver le même identifiant'}
}
export function ecartsMissions(r){
  return Object.values(r.messages).filter(x=>x.mission&&x.etat==='cloturee'&&x.resultat&&
    r.m.missions[x.mission]?.etat!=='terminee'&&!r.m.missions[x.mission]?.prive)
    .map(x=>({demande:x.id,mission:x.mission,titulaire:x.vers,action:'étape à confirmer'}))
}
export function etats412(r){
  const ecarts=ecartsMissions(r)
  return Object.entries(r.roles).flatMap(([alias,chat])=>{
    const messages=Object.values(r.messages).filter(x=>x.vers===alias&&x.etat!=='cloturee'&&!r.m.missions[x.mission]?.prive)
    const droits=Object.values(r.droits412||{}).filter(x=>x.etat!=='libere'&&x.chat===chat)
    const conflits=Object.values(r.attentes412||{}).filter(x=>x.chat===chat)
    const etape=ecarts.some(e=>e.titulaire===alias)
    const libelle={envoyee:'réception à confirmer',recue:'prise en charge attendue',traitement:'en cours',
      attente:'en attente',resultat:'résultat à intégrer',reserve:'ressource réservée',engage:'opération engagée',incertain:'effets à vérifier'}
    const etat=[...messages.map(x=>x.alerte||x.suivi||libelle[x.etat]||x.etat),...droits.map(x=>libelle[x.etat]||x.etat),
      ...conflits.map(x=>'conflit avec '+x.titulaire+' · arbitrage du principal'),
      ...(etape?['étape à confirmer']:[])].join(' · ')
    const sujets=Object.values(r.m.missions||{}).filter(x=>x.responsable===alias&&!x.prive&&x.etat!=='terminee')
      .map(x=>r.m.sujets?.[x.sujet]).filter(s=>s&&!s.prive).map(s=>s.titre).filter(Boolean)
    const sujet=[...new Set(sujets)].join(', ').slice(0,100)
    return [{alias,chat,sujet,etat:etat||(alias==='cadre'?'principal':'disponible'),projet:r.m.projet.id}]
  })
}

import fs from 'node:fs'
import {join,dirname,resolve,relative,isAbsolute} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash,randomUUID} from 'node:crypto'
// La destination est fournie par la configuration de confiance de cet hôte.
export function stockage(cfg){
  const cible=cfg.conduite411?.stockage
  if(cible===undefined)return cfg.etat
  const p=cfg.profil_id||'courant'
  if(cible.profil!==p||!isAbsolute(cible.racine)||!fs.lstatSync(cible.racine).isDirectory()||
     fs.realpathSync.native(cible.racine)!==resolve(cible.racine))throw Error('Destination de stockage non vérifiée')
  const racine=resolve(cible.racine,empreinte(p))
  if(fs.existsSync(racine)&&(!fs.lstatSync(racine).isDirectory()||fs.realpathSync.native(racine)!==racine))
    throw Error('Répertoire de profil non vérifié')
  return racine
}
const jour=86400000, Mio=1048576
export const empreinte=b=>createHash('sha256').update(b).digest('hex')

export function profondeur(d){
  return Math.max(d.minimum||0,d.critique||d.multiSysteme?5:d.desaccord||d.hautRisque?4:d.independant||d.partageSensible?3:
    d.metier||d.dependance?2:d.comportement?1:0)
}
export function verifier(d,observations){
  const q=profondeur(d)
  if(!Number.isInteger(q)||q<0||q>5||!d.criteres?.length||!d.version||!d.cible||!d.auteur)throw Error('Périmètre incomplet')
  const resultats=d.criteres.map(c=>{
    const obs=observations.filter(o=>o.id===c.id&&o.version===d.version&&o.cible===d.cible&&o.agent&&o.controle&&
      (!d.composition||o.composition===d.composition)&&(!c.revision||o.revision===c.revision))
    const resultat=verdict=>({id:c.id,verdict,obligatoire:c.obligatoire!==false})
    if(obs.some(o=>o.resultat==='echec'&&!o.resolu))return resultat('Échec')
    if(c.inapplicable&&c.motif&&c.source&&!c.interdiction)return resultat('Sans objet')
    const ok=obs.filter(o=>o.resultat==='ok'&&!o.instable&&(!d.suivi||o.preuve))
    if(!ok.length||obs.some(o=>o.incertitude||o.instable&&!o.resolu))return resultat('Non vérifié')
    const autres=new Set(ok.filter(o=>o.agent!==d.auteur&&o.independant===true).map(o=>o.agent))
    if(q>=3&&autres.size<(q>=4?2:1)||q>=5&&(!d.composition||!d.repliTeste)||
       q>=2&&!c.scenario||c.regression&&!ok.some(o=>o.avant&&o.apres))return resultat('Non vérifié')
    return resultat('Vérifié')
  })
  return {niveau:'Q'+q,resultats,accepte:resultats.every(x=>!x.obligatoire||['Vérifié','Sans objet'].includes(x.verdict))}
}
export function capacite(taux,taille,facultatif=false){
  if(!Number.isFinite(taux)||taux<0||taux>=95||taille<0||!Number.isSafeInteger(taille))return false
  return taille<=Mio||(taux<85&&(!facultatif||taux<70))
}
function espace(dir){
  const {bavail,blocks}=fs.statfsSync(dir)
  return 100*(1-bavail/blocks)
}
function repertoire(racine){
  const dir=resolve(racine,'preuves411')
  if(!fs.existsSync(dir))fs.mkdirSync(dir,{recursive:true,mode:0o700})
  if(fs.lstatSync(dir).isSymbolicLink()||!fs.statSync(dir).isDirectory())throw Error('Support non sûr')
  return dir
}
function nom(racine,id){
  if(!/^[a-f0-9]{64}$/.test(id))throw Error('Référence invalide')
  return join(resolve(racine,'preuves411'),id+'.gz')
}
export function lire(racine,ref){
  const f=nom(racine,ref.id)
  if(fs.lstatSync(dirname(f)).isSymbolicLink()||fs.lstatSync(f).isSymbolicLink()||!fs.statSync(f).isFile())throw Error('Lien de preuve refusé')
  const b=gunzipSync(fs.readFileSync(f),{maxOutputLength:16*Mio})
  if(empreinte(b)!==ref.id||ref.taille!==b.length)throw Error('Intégrité de la preuve')
  return b
}
export function conserver(racine,contenu,lien,{maintenant=Date.now(),facultatif=false}={}){
  if(!lien.suivi)return null
  if(!lien.mission||!lien.version||!lien.cible||!lien.critere||!lien.profil||lien.sensibleNonTraite)throw Error('Rattachement incomplet ou contenu sensible')
  const b=Buffer.from(contenu)
  if(!b.length||b.length>16*Mio)throw Error('Réduire la preuve')
  const id=empreinte(b),f=nom(racine,id),ref={id,taille:b.length,mission:lien.mission,version:lien.version,cible:lien.cible,
    critere:lien.critere,profil:lien.profil,le:maintenant,echeance:maintenant+7*jour}
  if(!fs.existsSync(f)){
    const dir=repertoire(racine),taux=espace(dir)
    const zip=gzipSync(b,{level:taux>=70?9:6})
    if(!capacite(taux,zip.length,facultatif))throw Error('Support saturé, original à préserver')
    const tmp=join(dir,randomUUID()+'.part')
    fs.writeFileSync(tmp,zip,{flag:'wx',mode:0o600,flush:true})
    // Publication exclusive. Le fichier temporaire jetable est le seul lien retiré.
    try{fs.linkSync(tmp,f)}catch(e){if(e.code!=='EEXIST')throw e}finally{fs.unlinkSync(tmp)}
  }
  lire(racine,ref)
  return ref
}
export function copier(source,destination,ref,profil){
  if(ref.profil!==profil||fs.statSync(source).dev===fs.statSync(destination).dev)throw Error('Support indépendant autorisé requis')
  const copie=conserver(destination,lire(source,ref),{...ref,suivi:true},{maintenant:ref.le})
  return {id:copie.id,verifie:true}
}
export function audit(racine,liens,profil,maintenant=Date.now()){
  const cache=new Map(),resultats=[]
  for(const r of liens){
    if(r.profil!==profil||r.controleLe>=r.echeance||r.echeance>maintenant)continue
    if(!cache.has(r.id)){
      try{cache.set(r.id,lire(racine,r).length)}catch{cache.set(r.id,null)}
    }
    const ok=cache.get(r.id)===r.taille&&!!r.mission&&!!r.cible&&!!r.version&&!!r.critere
    resultats.push({id:r.id,mission:r.mission,critere:r.critere,ok,controleLe:ok?maintenant:null})
  }
  return {lectures:cache.size,resultats}
}
export function retrouver(racine,ref,candidats){
  const base=fs.realpathSync(racine)
  return candidats.filter(f=>{
    try{
      const rel=relative(base,fs.realpathSync(f))
      return rel&&!isAbsolute(rel)&&!rel.startsWith('..')&&!fs.lstatSync(f).isSymbolicLink()&&fs.statSync(f).size===ref.taille&&empreinte(fs.readFileSync(f))===ref.id
    }catch{return false}
  })
}
export function retention(points,maintenant=Date.now()){
  const vus=new Set(),courants=[],archives=[]
  for(const p of [...points].sort((a,b)=>b.le-a.le)){
    const age=(maintenant-p.le)/jour,periode=age<1?0:age<7?jour/24:age<30?jour:7*jour
    const cle=JSON.stringify([p.mission,periode,Math.floor(p.le/(periode||1))])
    if(p.protege||p.unique||p.enAttente||!periode||age<183&&!vus.has(cle)){courants.push(p);vus.add(cle)}
    else archives.push(p)
  }
  return {courants,archives}
}

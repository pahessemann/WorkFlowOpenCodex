// Compteurs sans texte libre. Les durées sont locales à la source.
import { createRequire } from 'node:module'
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto'
import { mkdirSync, existsSync, lstatSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { uptime } from 'node:os'

const jour=86400000
const types=['demande','actif','humain','technique','dependance','coordination','reprise','disponible','verifie','clos','incident','refus']
export const poids={qualite:25,pertinence:15,rapidite:15,productivite:10,autonomie:10,efficacite:10,coordination:10,maintenabilite:5}
const ident=x=>typeof x==='string' && /^[a-z0-9._-]{1,96}$/i.test(x) && !['.','..'].includes(x)
const valider=(ok)=>{if(!ok)throw Error('Événement ou signature non valide')}
export function chrono(debut=performance.now()){
  return ()=>Math.max(0,Math.round(performance.now()-debut))
}
export function evenement(x){
  const {id=randomUUID(),mission,profil,hote,type,temps=Date.now(),duree=0,parents=[],taille='S',role='DEV',modele='inconnu',domaine='general'}=x
  valider([id,mission,profil,hote,role,modele,domaine].every(ident)&&types.includes(type)&&['S','M','L','XL','XXL'].includes(taille))
  valider([temps,duree].every(n=>Number.isSafeInteger(n)&&n>=0)&&Array.isArray(parents)&&parents.length<=128&&parents.every(ident)&&!parents.includes(id))
  return {id,mission,profil,hote,type,temps,duree,parents,taille,role,modele,domaine}
}
function signature(corps,cle){
  valider(typeof cle==='string'&&Buffer.byteLength(cle)>=32)
  return createHmac('sha256',cle).update(JSON.stringify(corps)).digest()
}
export function journal({racine,profil,hote},maintenant=Date.now()){
  valider([profil,hote].every(ident))
  const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite')
  const dir=join(racine,'mesures',profil)
  for(const dossier of [join(racine,'mesures'),dir]){
    if(existsSync(dossier)&&!lstatSync(dossier).isDirectory())throw Error('Dossier des mesures non valide')
    mkdirSync(dossier,{recursive:true,mode:0o700})
    if(realpathSync.native(dossier)!==resolve(dossier))throw Error('Dossier des mesures redirigé')
  }
  for(const suffixe of ['','-wal','-shm','-journal']){
    const cible=join(dir,'evenements.sqlite'+suffixe)
    const stat=lstatSync(cible,{throwIfNoEntry:false})
    if(stat&&(!stat.isFile()||stat.nlink!==1))throw Error('Lien de journal refusé')
  }
  const db=new DatabaseSync(join(dir,'evenements.sqlite'))
  db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS suivi (debut INTEGER); CREATE TABLE IF NOT EXISTS faits (seq INTEGER PRIMARY KEY, id TEXT UNIQUE, source TEXT, corps TEXT);')
  db.prepare('INSERT INTO suivi SELECT ? WHERE NOT EXISTS(SELECT 1 FROM suivi)').run(maintenant)
  db.exec('CREATE TABLE IF NOT EXISTS intervalles (id TEXT PRIMARY KEY, source TEXT, instant INTEGER, depart INTEGER, evenement TEXT)')
  const debut=db.prepare('SELECT debut FROM suivi LIMIT 1').get().debut
  function ajouter(e){
    const s=JSON.stringify(e)
    const r=db.prepare('INSERT OR IGNORE INTO faits(id,source,corps) VALUES(?,?,?)').run(e.id,e.hote,s)
    if(!r.changes)valider(db.prepare('SELECT corps FROM faits WHERE id=?').get(e.id).corps===s)
    return Number(r.changes)
  }
  return {
    debut, fermer:()=>db.close(),
    ouvrir(x){
      const e=evenement({...x,hote,profil,temps:Date.now(),duree:0})
      valider(['actif','humain','technique','dependance','coordination','reprise'].includes(e.type))
      const ligne=db.prepare('SELECT evenement FROM intervalles WHERE id=?').get(e.id)
      if(ligne){
        const initial=JSON.parse(ligne.evenement)
        valider(JSON.stringify({...e,temps:initial.temps})===ligne.evenement)
        return {id:e.id,deja:true}
      }
      valider(!db.prepare('SELECT id FROM faits WHERE id=?').get(e.id))
      db.prepare('INSERT INTO intervalles VALUES(?,?,?,?,?)').run(e.id,hote,e.temps,Math.floor(uptime()*1000),JSON.stringify(e))
      return {id:e.id,deja:false}
    },
    terminer(id){
      valider(ident(id))
      db.exec('BEGIN IMMEDIATE')
      try{
        const r=db.prepare('SELECT * FROM intervalles WHERE id=? AND source=?').get(id,hote)
        if(!r){
          valider(db.prepare('SELECT id FROM faits WHERE id=? AND source=?').get(id,hote))
          db.exec('COMMIT')
          return {id,deja:true}
        }
        const duree=Math.floor(uptime()*1000)-r.depart
        valider(duree>=0&&Math.abs(Date.now()-r.instant-duree)<5000)
        const e=evenement({...JSON.parse(r.evenement),duree})
        ajouter(e)
        db.prepare('DELETE FROM intervalles WHERE id=?').run(id)
        db.exec('COMMIT')
        return {id,deja:false,duree}
      }catch(e){db.exec('ROLLBACK');throw e}
    },
    noter:x=>ajouter(evenement({...x,hote,profil})),
    lire:()=>db.prepare('SELECT corps FROM faits ORDER BY seq').all().map(r=>JSON.parse(r.corps)),
    exporter(apres,cle){
      valider(Number.isSafeInteger(apres)&&apres>=0)
      const lignes=db.prepare('SELECT seq,corps FROM faits WHERE seq>? AND source=? ORDER BY seq LIMIT 500').all(apres,hote)
      const corps={profil,hote,apres,suite:lignes.at(-1)?.seq??apres,faits:lignes.map(r=>JSON.parse(r.corps))}
      return {corps,signature:signature(corps,cle).toString('hex')}
    },
    importer(paquet,source,cle){
      const c=paquet.corps
      valider(c.profil===profil&&source===c.hote&&source!==hote&&Array.isArray(c.faits)&&c.faits.length<=500&&/^[a-f0-9]{64}$/.test(paquet.signature))
      valider(timingSafeEqual(signature(c,cle),Buffer.from(paquet.signature,'hex')))
      db.exec('BEGIN IMMEDIATE')
      try{
        let nouveaux=0
        for(const x of c.faits){
          valider(x.profil===profil&&x.hote===source)
          nouveaux+=ajouter(evenement(x))
        }
        db.exec('COMMIT')
        return {nouveaux,suite:c.suite}
      }catch(e){db.exec('ROLLBACK');throw e}
    }
  }
}

export function mesurer(faits){
  const index=new Map(),fin=new Map(),pile=new Set(),durees={}
  let incomplet=false
  for(const x of faits){
    const e=evenement(x),ancien=index.get(e.id)
    if(ancien)valider(JSON.stringify(e)===JSON.stringify(ancien))
    index.set(e.id,e)
  }
  valider(new Set([...index.values()].map(e=>JSON.stringify([e.mission,e.profil]))).size<=1)
  function visite(id){
    if(fin.has(id))return fin.get(id)
    if(pile.has(id))throw Error('Cycle de causalité')
    const e=index.get(id)
    if(!e){incomplet=true;return 0}
    pile.add(id)
    const t=e.duree+Math.max(0,...e.parents.map(visite))
    pile.delete(id);fin.set(id,t)
    durees[e.type]=(durees[e.type]||0)+e.duree
    return t
  }
  let critique=0
  for(const id of index.keys())critique=Math.max(critique,visite(id))
  const es=[...index.values()]
  const ecart=(a,b)=>{
    const x=es.filter(e=>e.type===a),y=es.filter(e=>e.type===b)
    if(x.length!==1||y.length!==1||x[0].hote!==y[0].hote||y[0].temps<x[0].temps)return null
    return y[0].temps-x[0].temps
  }
  return {nombre:index.size,durees,critique:incomplet?null:critique,calendaire:ecart('demande','verifie'),
    verification:ecart('disponible','verifie'),cloture:ecart('verifie','clos'),incomplet}
}
export function notation(notes,imperatifs,jours){
  if(!Array.isArray(imperatifs)||!imperatifs.length||!imperatifs.every(x=>x===true))return {note:null,motif:'critère impératif'}
  if(!Object.keys(poids).every(k=>Number.isFinite(notes[k])&&notes[k]>=0&&notes[k]<=100))return {note:null,motif:'incomplet'}
  return {note:Object.entries(poids).reduce((s,[k,p])=>s+p*notes[k],0)/100,silencieux:jours<30}
}
export function comparer(avant,apres){
  if([avant,apres].some(l=>l.length<3||l.some(n=>!Number.isFinite(n)||n<0)))return null
  const centre=l=>[...l].sort((a,b)=>a-b)[Math.floor(l.length/2)]
  return centre(avant)?Math.round(100*(1-centre(apres)/centre(avant))):null
}
export function synthese(faits,debut,maintenant=Date.now()){
  const groupes=new Map(),silencieux=maintenant-debut<30*jour
  for(const e of faits){
    const k=JSON.stringify([e.profil,e.taille,e.role,e.modele,e.domaine,e.hote])
    if(!groupes.has(k))groupes.set(k,[])
    groupes.get(k).push(e)
  }
  return {silencieux,groupes:[...groupes].map(([k,l])=>{
    const tot=type=>l.filter(e=>e.type===type).reduce((s,e)=>s+e.duree,0)
    const n=new Set(l.map(e=>e.mission)).size,attentes=['humain','technique','dependance'].map(t=>[t,tot(t)]).sort((a,b)=>b[1]-a[1])
    const actif=tot('actif'),dominante=attentes[0]
    return {contexte:JSON.parse(k),n,actif,attentes,reprises:tot('reprise'),confiance:n<3?'insuffisante':n<10?'faible':'observée',
      recommandation:!silencieux&&n>=3&&dominante[1]>actif?'Vérifier la cause des attentes de type '+dominante[0]+' sur un échantillon comparable avant de simuler un changement.':null}
  })}
}

// Prévisions en unités homogènes. Aucune réservation ne démarre un agent.
const intersection=(a,b)=>a.some(x=>b.includes(x))
function conflit(a,b){
  if(intersection(a.exclusifs||[],b.exclusifs||[]))return true
  const chemins=l=>l.map(p=>p.replaceAll('\\','/').replace(/\/+$/,'').toLowerCase())
  const recouvre=(l,r)=>chemins(l).some(p=>chemins(r).some(q=>p===q||p.startsWith(q+'/')||q.startsWith(p+'/')))
  return recouvre(a.ecrit,[...b.ecrit,...(b.lit||[])])||recouvre(b.ecrit,a.lit||[])
}
export function parallelisme(a,b){
  if(!a.ecrit||!b.ecrit)return 'PAR-?'
  if(a.apres?.includes(b.id)||b.apres?.includes(a.id))return 'PAR-5'
  if(conflit(a,b))return 'PAR-4'
  if(intersection(a.apres||[],b.apres||[]))return 'PAR-2'
  return a.partiel||b.partiel?'PAR-3':'PAR-1'
}
export function graphe(taches){
  const g=new Map(),ordre=[],pile=new Set(),vus=new Set()
  for(const x of taches){
    if(!x.id||g.has(x.id)||!Number.isFinite(x.duree)||x.duree<0)throw Error('Tâche invalide')
    if(x.ecrit?.some(p=>!p||p.replaceAll('\\','/').split('/').includes('..')))throw Error('Chemin non normalisé')
    g.set(x.id,{...x,duree:x.fini?0:x.duree,apres:x.apres||[],priorite:x.priorite??3})
  }
  function visiter(id){
    if(pile.has(id))throw Error('Cycle de dépendances')
    if(vus.has(id))return
    const t=g.get(id)
    if(!t)throw Error('Dépendance absente')
    pile.add(id);t.apres.forEach(visiter);pile.delete(id);vus.add(id)
    t.debut=Math.max(0,...t.apres.map(x=>g.get(x).fin))
    t.fin=t.debut+t.duree
    ordre.push(t)
  }
  for(const id of g.keys())visiter(id)
  const critique=Math.max(0,...ordre.map(t=>t.fin))
  for(const t of ordre)t.limite=critique
  for(const t of [...ordre].reverse()){
    t.marge=t.limite-t.fin
    for(const id of t.apres){
      const p=g.get(id)
      p.limite=Math.min(p.limite,t.limite-t.duree)
      p.priorite=Math.min(p.priorite,t.priorite)
    }
  }
  return {ordre,critique,sequentiel:ordre.reduce((s,t)=>s+t.duree,0)}
}
export function choisir(t,h,mode='equilibre'){
  const eligibles=(h.modeles||[]).filter(m=>m.disponible&&m.roles.includes(t.role)&&(!t.verrou||m.id===t.verrou)&&
    (!t.expertise||m.expertises?.includes(t.expertise))&&(!t.effort||m.efforts?.includes(t.effort)))
  const score=m=>mode==='economique'?-m.charge:mode==='accelere'?-m.latence:
    (m.verifies>=3?m.qualite:0)-(mode==='excellence'?0:m.charge)
  return eligibles.sort((a,b)=>score(b)-score(a))[0]?.id
}
export function planifier({taches,hotes,controle=1,cout=0,mode,actives=[],limite=Infinity}){
  const {ordre,critique,sequentiel}=graphe(taches),places=new Map(),liste=[],attentes=[]
  const occupees=[...actives]
  for(const h of hotes)places.set(h.id,h.enLigne&&h.qualifie?Math.max(0,h.capacite-(h.reserve??(h.poste?1:0))-h.charge):0)
  const rang=t=>t.priorite===0?0:Math.max(1,t.priorite-Math.floor((t.attente||0)/60))
  const file=ordre.filter(t=>!t.fini&&!actives.some(a=>a.id===t.id)).sort((a,b)=>rang(a)-rang(b)||a.marge-b.marge||b.duree-a.duree)
  const termines=new Set(ordre.filter(t=>t.fini).map(t=>t.id))
  for(const t of file){
    let motif=t.pause?'pause':!t.autorise?'mandat':t.apres.some(id=>!termines.has(id))?'dépendance':
      !t.ecrit||t.propriete!==true?'propriété':t.ecrit.length&&(!t.isole||t.modificationsLocales||!t.base)?'isolation':
      occupees.some(a=>!a.ecrit||conflit(a,t))?'conflit':
      occupees.length>=Math.min(controle,limite)?'capacité':
      occupees.length&&t.duree<=cout?'gain insuffisant':null
    const h=!motif&&hotes.filter(x=>places.get(x.id)>0&&x.profils.includes(t.profil)&&(!t.hotes||t.hotes.includes(x.id))&&choisir(t,x,mode))
      .sort((a,b)=>Number(b.id===t.localite)-Number(a.id===t.localite)||a.charge-b.charge)[0]
    if(!h){attentes.push({id:t.id,motif:motif||'hôte ou modèle indisponible'});continue}
    places.set(h.id,places.get(h.id)-1);occupees.push(t)
    liste.push({id:t.id,hote:h.id,demande:choisir(t,h,mode),observe:null,affiche:null,priorite:t.priorite,base:t.base})
  }
  const capacite=liste.length
  const estimation=capacite?Math.max(critique,sequentiel/capacite)+cout*(capacite-1):null
  return {liste,attentes,critique,sequentiel,estimation,prudente:estimation===null?null:estimation+cout*capacite,
    hypothese:'capacité constante, hors attentes et changements de base',gainObserve:null}
}
export function integrer(stable,candidats){
  let base={...stable}
  const rejetes=[],acceptes=[]
  for(const c of candidats){
    const attendu={...base,...c.modifications}
    if(!c.autorise||!c.simulation||!c.controles?.length||!c.controles.every(x=>x===true)||
      Object.keys(base).some(k=>base[k]!==c.base?.[k])||Object.keys(c.base||{}).length!==Object.keys(base).length||
      Object.keys(attendu).some(k=>attendu[k]!==c.verifie?.[k])||Object.keys(c.verifie||{}).length!==Object.keys(attendu).length){
      rejetes.push(c.id);continue
    }
    base=attendu;acceptes.push(c.id)
  }
  return {stable,composition:base,rejetes,acceptes}
}

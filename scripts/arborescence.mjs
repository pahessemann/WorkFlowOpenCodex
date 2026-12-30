// Titres d'affichage uniquement. Les identifiants du registre déterminent les liens.
import {visible412} from './fronts412.mjs'
import {archivesCodex} from './point-codex.mjs'
import {groupesVisuels} from './coordination.mjs'

const fin=/ · (?:⏸ GO|⛔ BLOQUÉ|✅)$/u
export const enArbre=t=>/^(?:👑 PRINCIPAL · |[├└]─ 🟣 |[├└]─ 🔵 )/u.test(t||'')
// Codex tronque à 60 unités UTF-16. Réserver la place du groupe et de l’état.
function court(s,limite){
  if(s.length<=limite)return s
  const prefixe=s.slice(0,limite-1).replace(/[\uD800-\uDBFF]$/,'').trimEnd()
  const coupure=prefixe.lastIndexOf(' ')
  return (coupure>limite*0.68?prefixe.slice(0,coupure):prefixe)+'…'
}
function libelle(s,suffixe,groupe=''){
  const fin=(groupe?' · '+court(groupe,18):'')+suffixe
  return court(s,60-fin.length)+fin
}
export function actualiserSuffixe(nom,standard,suffixe){
  if(!enArbre(nom))return standard
  return libelle(nom.replace(fin,''),suffixe?' · '+suffixe:'')
}
export function inventaire(cfg,reg,ids){
  if(!Array.isArray(ids)||ids.length>1000||ids.some(id=>!/^[a-f0-9-]{36}$/i.test(id)))throw Error('Inventaire invalide')
  if(cfg.profil_type==='personnel'||cfg.personnel)return []
  const archives=archivesCodex(reg,cfg.codexHome)
  const liens=groupesVisuels(cfg,reg)
  return ids.flatMap(id=>{
    const c=reg[id]
    if(!c||c.chat_id!==id||!['CADRE','DEV'].includes(c.role)||!c.objet||
      !visible412(cfg,c.statut==='clos'?{...c,statut:'actif'}:c,archives))return []
    const {role,projet,objet,issue,campagne}=c
    const l=liens.get(id)
    if(l===null||l&&(l.role!==role||l.projet!==projet))return []
    return [{id,role,projet:projet||'general',objet,issue,campagne,lien:l,clos:c.statut==='clos'}]
  })
}

// Les titres modifiés à la main ne servent jamais à deviner une appartenance.
export function planArbre(fils,vue){
  const parId=new Map()
  for(const x of fils){
    if(parId.has(x.id))throw Error('Identifiant présent sur deux hôtes')
    parId.set(x.id,x)
  }
  const visibles=new Set(), lignes=[], groupes=new Map()
  for(const v of vue){
    const c=parId.get(v.id)
    if(!c||c.role!==v.role)continue
    if(visibles.has(v.id))throw Error('Classement ambigu')
    visibles.add(v.id)
    const base=[c.role==='CADRE'?'🟣 CADRE':c.campagne?'🤖 DEV':'🔵 DEV',c.projet,c.objet].join(' · ')
    const suffixe=v.nom.match(fin)?.[0]||''
    if(!enArbre(v.nom)&&v.nom!==base+suffixe)continue
    lignes.push({...c,base,suffixe,avant:v.nom,nom:enArbre(v.nom)?libelle(base,suffixe):v.nom})
  }
  const chefs=new Set(lignes.filter(c=>c.lien?.principal===c.id&&!c.clos).map(c=>c.id))
  for(const c of lignes){
    const p=c.lien?.principal
    const campagne=c.role==='DEV'&&c.campagne
    if(!campagne&&(!p||!chefs.has(p)))continue
    const cle=c.role+':'+(campagne?'campagne:'+campagne:p)
    if(!groupes.has(cle))groupes.set(cle,[])
    groupes.get(cle).push(c)
  }
  const ordre={CADRE:[],DEV:[]}
  for(const g of groupes.values()){
    const chef=g.find(x=>x.id===x.lien?.principal)
    const enfants=g.filter(x=>x!==chef).sort((a,b)=>(a.lien?.rang??Infinity)-(b.lien?.rang??Infinity)||a.id.localeCompare(b.id))
    if(chef){
      chef.nom=libelle('👑 PRINCIPAL · '+chef.projet,chef.suffixe)
      ordre.CADRE.push(chef.id)
    }
    enfants.forEach((c,i)=>{
      const trait=i===enfants.length-1?'└─ ':'├─ '
      if(c.role==='CADRE')c.nom=libelle(trait+'🟣 '+c.objet,c.suffixe)
      else{
        const issue=c.issue&&!c.objet.startsWith(c.issue)?c.issue+' · ':''
        c.nom=libelle(trait+'🔵 '+issue+c.objet,c.suffixe,c.campagne||c.projet)
      }
      ordre[c.role].push(c.id)
    })
  }
  return {ordre,titres:lignes.filter(x=>x.nom!==x.avant).map(({id,nom,avant})=>({id,nom,avant}))}
}

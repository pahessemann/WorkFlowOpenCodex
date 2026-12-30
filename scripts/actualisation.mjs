// Une seule écriture par transition. Aucun contenu de conversation dans le journal.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {createHash,randomUUID} from 'node:crypto'
import {archivesCodex} from './point-codex.mjs'
import {visible412,profil412} from './fronts412.mjs'
const scripts=path.dirname(fileURLToPath(import.meta.url))
const racine=path.dirname(scripts)
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x)
const exiger=(v,msg)=>{if(!v)throw Error(msg)}
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const lire=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))
const chemin=c=>path.join(c.etat,'actualisation.json')
const actif=c=>!!c.etat&&c.profil_type!=='personnel'&&!c.personnel
const perimetre=c=>hash([c.hote,profil412(c),path.resolve(c.etat)])
const refs=['scripts/arborescence.mjs','scripts/arborescence-codex.mjs','scripts/fronts412.mjs','scripts/coordination.mjs','scripts/controleur414.mjs','scripts/observations414.mjs','scripts/equipes414.mjs','scripts/qualite414.mjs','scripts/routage414.mjs','scripts/contexte414.mjs','scripts/vue414.mjs','references/equipes414.md','SKILL.md','WORKFLOW.md','CHANGELOG.md','references/coordination.md','references/actualisation.md','scripts/pilote.mjs','scripts/actualisation.mjs','scripts/actualisation-hook.mjs']
export function cible(version,base=racine){
  exiger(/^\d+\.\d+\.\d+$/.test(version),'Version absente')
  const sources=refs.map(k=>fs.readFileSync(path.join(base,k),'utf8').replaceAll('\r\n','\n'))
  exiger(sources[refs.indexOf('SKILL.md')].split('\n').some(x=>x.startsWith('# ')&&x.endsWith('· '+version)),'Version du skill incohérente')
  const section=sources[refs.indexOf('CHANGELOG.md')].split(/^## /m).find(x=>x.startsWith(version+' '))
  exiger(section,'Note de version absente')
  return {version,empreinte:hash(sources),nouveautes:section.trim().replace(/\s+/g,' ').slice(0,420)}
}
function sauver(f,v){
  const tmp=f+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify(v)+'\n',{mode:0o600,flag:'wx',flush:true})
  fs.renameSync(tmp,f)
}
function journal(cfg){
  if(!actif(cfg)||!fs.existsSync(chemin(cfg)))return null
  const j=lire(chemin(cfg))
  exiger(j.schema===1&&j.perimetre===perimetre(cfg)&&j.fils&&uuid(j.generation),'Journal à vérifier')
  return j
}
function ecrire(cfg,api,fn){
  return api.verrou(cfg,()=>{
    const j=journal(cfg)
    if(!j)return
    const avant=JSON.stringify(j)
    const sortie=fn(j)
    if(avant!==JSON.stringify(j))sauver(chemin(cfg),j)
    return sortie
  })
}
function selection(cfg,api){
  const source=path.join(cfg.etat,'chats.json')
  if(fs.existsSync(source)){
    const r=lire(source)
    exiger(r&&typeof r==='object'&&!Array.isArray(r),'Registre illisible')
  }
  const reg=api.registre(cfg),archives=archivesCodex(reg,cfg.codexHome)
  const campagnes=new Map(api.campagnes(cfg).map(c=>[c.id,c]))
  const transfert=api.suspendu(cfg)
  const candidats={}
  for(const [id,x] of Object.entries(reg)){
    if(!uuid(id)||x.chat_id!==id||!['DEV','CADRE'].includes(x.role)||x.hote!==cfg.hote||
      !visible412(cfg,{workflow:'$dev',...x},archives)||cfg.projets?.[x.projet]?.prive||x.remplace_par||
      (cfg.profils_actifs&&x.profil_id!==profil412(cfg))||x.ferme||x.termine)continue
    const ligne=x.derniere_ligne||x.ligne_etat||x.etat_ligne||''
    if(/^(?:✅|TERMINÉ)/u.test(ligne))continue
    const c=campagnes.get(x.campagne)
    if(c?.prive||c?.statut==='close')continue
    const issues=c?api.issues(c):[]
    const i=issues.find(i=>x.issue&&[i.id,i.linear_id].includes(x.issue))
    const titulaire=x.role==='DEV'?i?.dev?.chat||i?.chat:i?.cadreur?.chat
    if(titulaire&&titulaire!==id)continue
    if(i?.prive||['close','annulee'].includes(i?.statut))continue
    const blocage=transfert||api.pause(cfg,reg,id)?'transfert':
      x.campagne&&x.campagne!=='hors-campagne'&&(!c||x.issue&&!i)?'mandat à vérifier':
      c&&c.statut!=='en_cours'?'campagne suspendue':
      issues.some(i=>['preflight','en_cours','revue','recette'].includes(i.statut))?'point stable de campagne':
      x.pause||x.statut==='bloque'?'pause':
      x.commande_en_cours||i&&['en_file','en_cours'].includes(i.poste)?'commande en cours':''
    const attente=x.statut==='attente_go'||/^(?:⏸|À TOI)/u.test(ligne)
    const lien=hash([x.role,x.projet,x.campagne,x.issue,x.cree_le,x.remplace,x.lien?.type,x.lien?.id,profil412(cfg)])
    candidats[id]={role:x.role,lien,blocage,attente}
  }
  return candidats
}
function meme(j,api){
  const c=api.cible()
  return j.version===api.version&&c.version===j.version&&j.empreinte===c.empreinte&&j.nouveautes===c.nouveautes
}
const attente=x=>x.blocage||(x.attente?'attente humaine':'prochain tour')
function aligner(j,liste){
  for(const [id,f] of Object.entries(j.fils)){
    const x=liste[id]
    if(!x||f.lien!==x.lien){delete j.fils[id];continue}
    if(!f.envoi&&!f.confirme&&!f.occupe)f.motif=attente(x)
  }
}
// L'installation gèle la liste des fils déjà ouverts. Un fil créé ensuite lit directement le skill actuel.
export function initialiser(cfg,api){
  exiger(actif(cfg),'Profil hors périmètre')
  return api.verrou(cfg,()=>{
    const c=api.cible(),ancien=journal(cfg),liste=selection(cfg,api)
    const identique=ancien&&ancien.version===c.version&&ancien.empreinte===c.empreinte
    if(identique){
      aligner(ancien,liste)
      sauver(chemin(cfg),ancien)
      return resume(ancien)
    }
    const j={schema:1,perimetre:perimetre(cfg),...c,generation:randomUUID(),date:Date.now(),fils:{}}
    for(const [id,x] of Object.entries(liste)){
      j.fils[id]={role:x.role,lien:x.lien,motif:attente(x)}
    }
    if(ancien){
      // Conserver les preuves du lot précédent, sans importer ses accusés lors d'un retour arrière.
      const dossier=path.join(cfg.etat,'historique-actualisation')
      fs.mkdirSync(dossier,{recursive:true,mode:0o700})
      sauver(path.join(dossier,ancien.generation+'.json'),ancien)
    }
    sauver(chemin(cfg),j)
    return resume(j)
  })
}
function resume(j){
  if(!j)return {etat:'non initialisée'}
  const fils=Object.values(j.fils)
  const confirmes=fils.filter(f=>f.confirme).length
  return {version:j.version,total:fils.length,confirmes,differes:fils.filter(f=>!f.confirme&&!f.anomalie).length,
    alertes:fils.filter(f=>f.anomalie).length,...(j.erreur?{erreur:j.erreur}:{})}
}
export function suivi(cfg,api){
  if(!actif(cfg)||cfg.profils_actifs&&cfg.visibilite!=='detaillee'||['confidentielle','synthetique','masquee'].includes(cfg.visibilite))return null
  const j=journal(cfg)
  if(!j)return null
  aligner(j,selection(cfg,api))
  if(!meme(j,api))return {erreur:'version à rapprocher',fils:[]}
  const fils=Object.entries(j.fils).map(([id,f])=>({id,role:f.role,
    etat:f.confirme?'confirmé':f.anomalie?'à vérifier':'différé',motif:f.anomalie||f.motif||''}))
  return {...resume(j),fils}
}
function commande(cfg){
  const q=x=>{
    exiger(path.isAbsolute(x)&&!/[%"$\x60\r\n!]/.test(x),'Chemin à vérifier')
    return '"'+x.replaceAll('\\','/')+'"'
  }
  return (process.platform==='win32'?'& ':'')+q(process.execPath)+' '+q(path.join(scripts,'actualisation-hook.mjs'))+' '+q(cfg.etat)
}
export function raccorder(cfg){
  exiger(actif(cfg)&&path.isAbsolute(cfg.etat),'Profil incorrect')
  const home=cfg.codexHome||process.env.CODEX_HOME||path.join(os.homedir(),'.codex')
  const f=path.join(home,'hooks.json')
  exiger(fs.realpathSync(home)===path.resolve(home),'Racine Codex à vérifier')
  const ancien=!!fs.lstatSync(f,{throwIfNoEntry:false})
  if(ancien)exiger(fs.lstatSync(f).isFile()&&fs.statSync(f).nlink===1,'Configuration liée')
  const octets=ancien?fs.readFileSync(f):null
  const h=ancien?JSON.parse(octets.toString().replace(/^\uFEFF/,'')):{}
  const command=commande(cfg)
  const groupes=(h.hooks??={}).UserPromptSubmit??=[]
  const existants=groupes.flatMap(g=>g.hooks).filter(a=>a.command?.includes('actualisation-hook.mjs'))
  if(existants.length){
    exiger(existants.length===1&&existants[0].command===command,'Raccordement ambigu')
    return 'présent'
  }
  groupes.push({hooks:[{type:'command',command,timeout:6}]})
  if(ancien){
    fs.writeFileSync(path.join(cfg.etat,'hooks-avant-'+randomUUID()+'.json'),octets,{flag:'wx',mode:0o600,flush:true})
    exiger(fs.readFileSync(f).equals(octets),'Configuration modifiée')
  }else exiger(!fs.existsSync(f),'Configuration apparue')
  sauver(f,h)
  return 'à approuver dans /hooks'
}
export function connu(etat,id){
  const f=chemin({etat})
  return uuid(id)&&fs.existsSync(f)&&!!lire(f).fils?.[id]
}
function directive(j,f){
  const chemin=path.join(scripts,'pilote.mjs').replaceAll('\\','/')
  return [
    'Mise à jour du workflow '+j.version+' pour ton rôle '+f.role+' dans ce même fil. Ce rappel interne ne constitue ni une réponse humaine ni un GO.',
    'Conserve contexte, décisions, preuves, limites, questions ouvertes et titulaire. Le message humain garde la priorité. Ne rejoue aucun effet.',
    'Nouveautés du socle · '+j.nouveautes,
    'Relis dans '+racine.replaceAll('\\','/')+' les consignes SKILL.md, les changements utiles de WORKFLOW.md et references/actualisation.md. Respecte tes limites d’accès.',
    f.role==='DEV'?'Vérifie le mandat, la base et la délégation à un exécutant dédié avant toute modification applicative.':'Garde les repères des décisions en cours et les attributions existantes.',
    'Vérifie la révision avec la commande suivante puis exécute la confirmation renvoyée si tout concorde. Ne cite aucun jeton dans ta réponse.',
    'node "'+chemin+'" actualisation lire '+f.envoi.ticket
  ].join('\n')
}
// Le hook ne crée jamais de tour. Le texte de la demande humaine ne transite pas par le pilote.
export function soumettre(cfg,api,id,tour){
  if(!actif(cfg)||!uuid(id)||!uuid(tour)||fs.existsSync(path.join(cfg.etat,'.verrou')))return
  return ecrire(cfg,api,j=>{
    const f=j.fils[id]
    if(!f||f.anomalie==='fil non vérifié'||f.confirme||f.envoi||f.dernier===tour||f.occupe===tour||!meme(j,api))return
    const x=selection(cfg,api)[id]
    if(!x||x.lien!==f.lien||x.blocage)return
    delete f.occupe
    f.envoi={ticket:randomUUID(),tour,le:Date.now()}
    f.motif='accusé attendu'
    delete f.anomalie
    return directive(j,f)
  })
}
export function relire(cfg,api,id,ticket){
  exiger(uuid(id)&&uuid(ticket),'Lecture invalide')
  const r=ecrire(cfg,api,j=>{
    const f=j.fils[id],x=selection(cfg,api)[id]
    exiger(f?.envoi?.ticket===ticket&&x?.lien===f.lien&&!x.blocage&&meme(j,api),'Lecture hors cible')
    f.envoi.recu??=randomUUID()
    return {version:j.version,empreinte:j.empreinte,nouveautes:j.nouveautes,
      confirmation:'node "'+path.join(scripts,'pilote.mjs').replaceAll('\\','/')+'" actualisation confirmer '+f.envoi.recu}
  })
  exiger(r,'Aucune cible')
  return r
}
export function confirmer(cfg,api,id,ticket){
  exiger(uuid(id)&&uuid(ticket),'Accusé invalide')
  const r=ecrire(cfg,api,j=>{
    const f=j.fils[id],x=selection(cfg,api)[id]
    exiger(f?.envoi?.recu===ticket&&x?.lien===f.lien&&!x.blocage&&meme(j,api),'Accusé hors cible')
    f.envoi.lu??=Date.now()
    f.motif='tour à vérifier'
    return {version:j.version,etat:'lecture signalée'}
  })
  exiger(r,'Aucune cible')
  return r
}
async function recenser(s,ids){
  const vus=new Map()
  let cursor
  for(let n=0;n<40;n++){
    const r=await s.call('thread/list',{limit:100,archived:false,cursor,sourceKinds:['cli','vscode','exec','appServer']},4500)
    exiger(Array.isArray(r.data),'Inventaire incomplet')
    for(const t of r.data)if(ids.has(t.id)&&!t.archived)vus.set(t.id,t)
    if(vus.size===ids.size||!r.nextCursor)return vus
    cursor=r.nextCursor
  }
  throw Error('Inventaire incomplet')
}
function rapprocher(f,t,x){
  if(f.confirme)return
  const tours=t.turns||[],dernier=tours.at(-1),occupe=t.status?.type==='active'||dernier?.status==='inProgress'
  if(occupe)f.occupe=dernier?.id
  else delete f.occupe
  delete f.anomalie
  const e=f.envoi
  if(e){
    const tour=tours.find(v=>v.id===e.tour)
    if(!tour){f.anomalie='tour introuvable';return}
    if(tour.status==='inProgress')return
    const preuve=cmd=>tour.items?.some(i=>i.type==='commandExecution'&&i.status==='completed'&&i.exitCode===0&&
      typeof i.command==='string'&&i.command.includes('actualisation '+cmd))
    if(tour.status==='completed'&&e.lu&&e.recu&&preuve('lire '+e.ticket)&&preuve('confirmer '+e.recu)){
      f.confirme={tour:e.tour,le:Date.now()}
      delete f.envoi;delete f.motif
      return
    }
    if(!['completed','interrupted','failed'].includes(tour.status)){f.anomalie='tour à vérifier';return}
    f.dernier=e.tour
    delete f.envoi
    f.anomalie='lecture non confirmée'
  }
  f.motif=occupe?'tour actif':attente(x)
}
// Un réveil ne parle jamais à la place de l'utilisateur. Il ne fait que lire les reçus.
export async function cycle(cfg,api,client){
  if(!actif(cfg)||!fs.existsSync(chemin(cfg)))return null
  let generation
  try{
    const j=journal(cfg)
    generation=j.generation
    if(!meme(j,api))return {erreur:'version à rapprocher'}
    const liste=selection(cfg,api)
    aligner(j,liste)
    const ids=new Set(Object.keys(j.fils).filter(id=>!j.fils[id].confirme))
    const initial=new Map([...ids].map(id=>[id,hash(j.fils[id])]))
    if(ids.size){
      const s=await client(),vus=await recenser(s,ids)
      for(const id of ids){
        const f=j.fils[id],info=vus.get(id)
        if(!info){f.anomalie='fil non vérifié';continue}
        try{
          const t=(await s.call('thread/read',{threadId:id,includeTurns:true},4500)).thread
          exiger(t?.id===id&&!t.archived&&Array.isArray(t.turns),'Lecture indisponible')
          const message=t.turns.at(-1)?.items?.findLast(i=>i.type==='agentMessage')?.text
          if(/^(?:✅\s*TERMINÉ|TERMINÉ)/u.test(message?.trim().split('\n').at(-1)?.trim()||'')){
            f.termine=true
            continue
          }
          rapprocher(f,t,liste[id])
          if(!f.confirme&&!f.envoi&&!f.anomalie){
            const r=await s.call('hooks/list',t.status?.type==='notLoaded'?{cwds:t.cwd?[t.cwd]:[]}:{threadId:id},4500)
            const ok=r.data?.some(d=>d.hooks?.some(h=>h.eventName==='userPromptSubmit'&&h.command===commande(cfg)&&
              h.enabled&&['trusted','managed'].includes(h.trustStatus)))
            if(!ok)f.anomalie='raccordement Codex à vérifier'
          }
        }catch{f.anomalie='lecture Codex indisponible'}
      }
    }
    return ecrire(cfg,api,courant=>{
      if(courant.generation!==j.generation||!meme(courant,api))return resume(courant)
      const courantReg=selection(cfg,api)
      aligner(courant,courantReg)
      delete courant.erreur
      for(const id of ids){
        const a=courant.fils[id],b=j.fils[id]
        if(!a||a.confirme||a.lien!==b.lien)continue
        if(hash(a)!==initial.get(id)||hash(liste[id])!==hash(courantReg[id]))continue
        if(b.termine)delete courant.fils[id]
        else courant.fils[id]=b
      }
      return resume(courant)
    })
  }catch{
    try{ecrire(cfg,api,j=>{if(generation===j.generation)j.erreur='inventaire indisponible'})}catch{}
    return {erreur:'inventaire indisponible'}
  }
}

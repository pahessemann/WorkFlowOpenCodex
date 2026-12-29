// Passerelle côté contrôleur. Transport de confiance uniquement, jamais de RPC
// ouvert aux agents. Les résultats d'outils ne confèrent aucune permission.
import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {constaterFil,constaterControle} from './observations414.mjs'
import {equipe} from './equipes414.mjs'
import {profil412} from './fronts412.mjs'

const exiger=(x,msg)=>{if(!x)throw Error(msg)}
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x)
export const empreinte414=bytes=>createHash('sha256').update(bytes).digest('hex')
const court=m=>m?.replace(/^anthropic\//,'')
const lecture=x=>['readOnly','read-only'].includes(x?.type)
export function verifierSession(r,cwd,modele){
  exiger(uuid(r?.thread?.id)&&r.approvalPolicy==='never'&&lecture(r.sandbox)&&
    path.resolve(r.cwd)===path.resolve(cwd)&&court(r.model)===court(modele),'Session non isolée ou mauvais modèle')
  return r.thread.id
}
function tourValide(t,acteur){
  exiger(t?.threadId===acteur&&uuid(t?.id)&&t.status==='completed'&&!t.error&&Array.isArray(t.items),'Tour non établi')
  const reponse=t.items.findLast(x=>x.type==='agentMessage')?.text?.trim()
  exiger(reponse&&reponse===t.texte,'Réponse finale absente ou divergente')
  return reponse
}
export function verifierCreation(t,dev,modele){
  tourValide(t,dev)
  const appels=t.items.filter(i=>i.type==='collabAgentToolCall'&&i.tool==='spawnAgent')
  const a=appels[0],id=a?.receiverThreadIds?.[0]
  exiger(appels.length===1&&a.status==='completed'&&a.senderThreadId===dev&&
    a.receiverThreadIds.length===1&&uuid(id)&&id!==dev&&court(a.model)===modele,'Création Codex non vérifiable')
  return id
}
export function verifierDescendant(x,dev,id,modele){
  const source=x?.source?.subAgent?.thread_spawn
  exiger(x?.id===id&&x.parentThreadId===dev&&source?.parent_thread_id===dev&&source.depth===1&&
    court(x.model)===modele&&!x.archived,'Modèle ou filiation Codex discordants')
}
// Persister exclusivement la référence d'un événement terminal. Un tour échoué,
// un texte ressemblant à un reçu et une activation en attente ne suffisent pas.
export function raccorderControleur(c,api,client,mission){
  const lire=()=>{
    const j=JSON.parse(fs.readFileSync(path.join(c.etat,'equipes414.json'),'utf8'))
    const e=j.equipes.find(t=>t.id===mission)
    exiger(e&&e.profil===profil412(c)&&e.hote===c.hote&&e.etat==='actif','Mission indisponible')
    return e
  }
  const action=(acteur,op,p)=>equipe(c,api,op,{...p,mission},acteur)
  async function confirmer(creation,fiche,tour){
    const {agent,parent,modele,revision,generation,attribution}=fiche
    exiger(verifierCreation(creation,parent,modele)===agent,'Création différente')
    const info=await client.appel('thread/read',{threadId:agent,includeTurns:false})
    verifierDescendant(info.thread,parent,agent,modele)
    exiger(tourValide(tour,agent)==='RECU-'+attribution,'Accusé de mission différent')
    api.verrou(c,()=>{
      const e=lire(),a=e.agents.find(x=>x.id===agent)
      exiger(e.dev===parent&&generation===e.generation&&e.revision===revision&&a?.etat==='planifie'&&!a.recu,'Mandat périmé')
      constaterFil(c,e,a,{fil:agent,parent,modele,tour:tour.id,attribution,etat:'termine',erreur:false})
    })
    return action(agent,'recevoir',{generation,modele,tour:tour.id,revision})
  }
  function controle(role,tour,critere,revision,observation){
    const generation=observation.generation
    const acteur=tour.threadId
    const reponse=tourValide(tour,acteur)
    const execution=api.verrou(c,()=>{
      const e=lire()
      exiger(e.generation===generation&&e.revision===revision,'Révision périmée')
      const ok=observation.verifie===true&&reponse==='VALIDE-'+revision
      return constaterControle(c,e,{revision,generation,critere,acteur,role,termine:true,simule:false,
        code:ok?0:1,controle:'Tour Codex '+tour.id,observation:observation.resume})
    })
    return action(acteur,'preuve',{revision,execution,critere,role})
  }
  function livrer(tour,fiche,appliquer){
    const texte=tourValide(tour,fiche.agent)
    const {revision,generation,agent}=fiche
    exiger(tour.id!==lire().agents.find(a=>a.id===agent)?.tour,'Tour de livraison distinct requis')
    const changement=JSON.parse(texte)
    exiger(typeof changement.chemin==='string'&&typeof changement.contenu==='string'&&
      Object.keys(changement).length===2,'Livraison structurée attendue')
    const geste={effet:'modifier',revision,chemins:[changement.chemin],indirects:[]}
    // Contrôler l'identité, le mandat et l'effet sous le même verrou que l'écriture.
    const reference=api.verrou(c,()=>{
      const e=lire()
      exiger(e.generation===generation&&e.agents.some(a=>a.id===agent&&a.attribution===fiche.attribution&&!a.livre),'Attribution absente ou déjà livrée')
      equipe(c,{...api,verrou:(_c,fn)=>fn()},'geste',{mission,...geste},agent)
      return appliquer(changement,tour.id)
    })
    action(agent,'livrer',{generation,revision,reference})
    action(agent,'statut',{revision,etat:'termine',stable:true})
    return reference
  }
  return {confirmer,livrer,controle}
}

// Opération bornée à un fichier texte existant d'une copie de travail exclusive.
// L'ancien contenu est conservé. Un effet incertain interdit de rejouer la demande.
export function modifierTexte414({racine,dossierRetour,chemin,contenu,avant,tour}){
  exiger(uuid(tour)&&typeof chemin==='string'&&typeof contenu==='string'&&Buffer.byteLength(contenu)<=1048576&&
    !contenu.includes('\0')&&path.isAbsolute(racine)&&path.isAbsolute(dossierRetour),'Entrée hors contrat')
  const base=fs.realpathSync(racine),retour=fs.realpathSync(dossierRetour)
  exiger(base===path.resolve(racine)&&retour===path.resolve(dossierRetour)&&
    !retour.startsWith(base+path.sep)&&base!==retour,'Racines non isolées')
  let f=base
  for(const segment of chemin.split('/')){
    exiger(segment&&segment!=='.'&&segment!=='..'&&!/^\.git$/i.test(segment)&&
      !/[\\:*?"<>|\x00-\x1f]|[ .]$/.test(segment),'Segment refusé')
    f=path.join(f,segment)
    const s=fs.lstatSync(f)
    exiger(!s.isSymbolicLink()&&fs.realpathSync(f)===f,'Lien ou jonction interdits')
  }
  const s=fs.lstatSync(f)
  exiger(s.isFile()&&s.nlink===1&&s.size<=1048576,'Support non autorisé')
  const bytes=fs.readFileSync(f)
  exiger(empreinte414(bytes)===avant&&!bytes.includes(0),'Base modifiée ou binaire')
  const apres=empreinte414(contenu)
  exiger(apres!==avant,'Aucune modification')
  fs.writeFileSync(path.join(retour,tour+'.avant'),bytes,{mode:0o600,flag:'wx',flush:true})
  const tmp=f+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,contenu,{mode:s.mode&0o777,flag:'wx',flush:true})
  exiger(fs.realpathSync(f)===f&&fs.lstatSync(f).nlink===1&&empreinte414(fs.readFileSync(f))===avant,'Changement concurrent')
  fs.renameSync(tmp,f)
  exiger(empreinte414(fs.readFileSync(f))===apres,'Vérifier la livraison')
  return apres
}

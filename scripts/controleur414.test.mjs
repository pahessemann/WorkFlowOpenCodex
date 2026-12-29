import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID as uid} from 'node:crypto'
import {verifierSession,verifierCreation,verifierDescendant,modifierTexte414,empreinte414} from './controleur414.mjs'
test('414 · refuser toute session de coordination inscriptible ou hors racine',()=>{
 const r={thread:{id:uid()},approvalPolicy:'never',sandbox:{type:'readOnly'},cwd:process.cwd(),model:'anthropic/claude-sonnet-5-6'}
 const verifier=x=>verifierSession({...r,...x},r.cwd,'claude-sonnet-5-6')
 assert.equal(verifier({}),r.thread.id)
 for(const x of [{sandbox:{type:'workspaceWrite'}},{cwd:'..'},{model:'inventé'},{approvalPolicy:'on-request'}])
   assert.throws(()=>verifier(x))
})
test('414 · corrélation des événements natifs Codex sans réutiliser un autre fil',()=>{
 const id=uid(),dev=uid(),modele='claude-haiku-5-5'
 const creation={type:'collabAgentToolCall',tool:'spawnAgent',status:'completed',senderThreadId:dev,receiverThreadIds:[id],model:'anthropic/'+modele}
 const t={threadId:dev,id:uid(),status:'completed',texte:'PRET',items:[creation,{type:'agentMessage',text:'PRET'}]}
 assert.equal(verifierCreation(t,dev,modele),id)
 for(const x of [{status:'in_progress'},{error:'erreur'},{items:[...t.items,creation]},{threadId:uid()},{texte:'NON'}])
   assert.throws(()=>verifierCreation({...t,...x},dev,modele))
 const x={id,model:'anthropic/'+modele,parentThreadId:dev,source:{subAgent:{thread_spawn:{depth:1,parent_thread_id:dev}}}}
 verifierDescendant(x,dev,id,modele)
 for(const p of [{id:uid()},{parentThreadId:uid()},{archived:true},{source:{}},{model:'autre'}])
   assert.throws(()=>verifierDescendant({...x,...p},dev,id,modele))
})
function banc(t){
 const b=fs.mkdtempSync(path.join(os.tmpdir(),'controle414-'))
 t.after(()=>fs.rmSync(b,{recursive:true,force:true}))
 const racine=path.join(b,'projet'),dossierRetour=path.join(b,'sauvegarde')
 fs.mkdirSync(racine);fs.mkdirSync(dossierRetour)
 const f=path.join(racine,'libelle.txt')
 fs.writeFileSync(f,'avant')
 const p={racine,dossierRetour,chemin:'libelle.txt',tour:uid(),contenu:'après',avant:empreinte414('avant')}
 return {f,p}
}
test('414 · écriture ciblée, récupération et refus de reprise sur base périmée',t=>{
 const {p,f}=banc(t)
 assert.equal(modifierTexte414(p),empreinte414('après'))
 assert.equal(fs.readFileSync(f,'utf8'),'après')
 assert.equal(fs.readFileSync(path.join(p.dossierRetour,p.tour+'.avant'),'utf8'),'avant')
 assert.throws(()=>modifierTexte414(p))
 assert.throws(()=>modifierTexte414({...p,avant:empreinte414('après'),contenu:'seconde écriture'}))
 assert.equal(fs.readFileSync(f,'utf8'),'après')
})
test('414 · sortie indirecte, jonction, doublon physique et fichier binaire refusés',t=>{
 const {p,f}=banc(t)
 const cible=path.join(p.dossierRetour,'hors.txt')
 fs.writeFileSync(cible,'avant')
 fs.linkSync(cible,path.join(p.racine,'double.txt'))
 fs.symlinkSync(p.dossierRetour,path.join(p.racine,'alias'),process.platform==='win32'?'junction':'dir')
 for(const chemin of ['../sauvegarde/hors.txt','alias/hors.txt','double.txt','.git/config','a:b','./libelle.txt'])
   assert.throws(()=>modifierTexte414({...p,chemin}))
 assert.throws(()=>modifierTexte414({...p,contenu:'A\0B'}))
 assert.equal(fs.readFileSync(cible,'utf8'),'avant')
 assert.equal(fs.readFileSync(f,'utf8'),'avant')
})

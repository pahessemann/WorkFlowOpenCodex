import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {randomUUID as uid} from 'node:crypto'
import {constaterFil,constaterControle} from './observations414.mjs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {equipe,apercu,controleCloture} from './equipes414.mjs'
import {apiActualisation,point,executer} from './pilote.mjs'
import {cadrer} from './cadrage411.mjs'
function banc(t,risque='standard'){
  const etat=fs.mkdtempSync(path.join(os.tmpdir(),'equipe-'))
  t.after(()=>fs.rmSync(etat,{recursive:true,force:true}))
  const dev=uid(),cadre=uid(),mission='DEV-414',revision='rev1'
  const ids=['claude-haiku-5-5','claude-sonnet-5-6','claude-opus-5-6','gpt-6.3-astra']
  const cfg={etat,hote:'atelier',codexHome:etat,modeles:{sous_agents:ids},projets:{demo:{}},
    equipes414:{memoireLibreMo:16000,charge:0,places:10,recus:etat}}
  const api={...apiActualisation(),modeles:()=>({mode:'claude',ids})}
  const fichier=f=>path.join(etat,f)
  const lire=()=>JSON.parse(fs.readFileSync(fichier('equipes414.json'))).equipes[0]
  const reg={}
  const inscrire=(chat_id,role='DEV')=>{
    reg[chat_id]={chat_id,role,workflow:'$dev',projet:'demo',statut:'actif',hote:'atelier',titre:role}
    fs.writeFileSync(fichier('chats.json'),JSON.stringify(reg))
  }
  inscrire(dev);inscrire(cadre,'CADRE')
  const go=(acteur,op,p={})=>equipe(cfg,api,op,{mission,revision,...p},acteur)
  const mandat={dev,risque,objectif:'Tester une modification',criteres:['fonctionne'],perimetre:['src']}
  go(cadre,'ouvrir',mandat)
  function observer(id,tour=uid()){
    const e=lire(),a=e.agents.find(x=>x.id===id)
    constaterFil(cfg,e,a,{fil:id,tour,modele:a.modele,attribution:a.attribution,parent:a.parent,etat:'actif',erreur:false})
    return tour
  }
  const ajouter=(opts={})=>{
    const agent=uid()
    const fiche=go(opts.parent||dev,'attribuer',{agent,attribution:lire().agents.find(x=>x.id===opts.parent)?.attribution,disponibles:ids,specialite:'correctif',ecriture:true,autonomie:1,
      objectif:'Corriger',perimetre:['src/x'],...opts})
    const tour=observer(agent)
    go(agent,'recevoir',{generation:1,tour,modele:fiche.modele})
    return agent
  }
  const terminer=a=>go(a,'statut',{stable:true,etat:'termine'})
  const geste={chemins:['src/x'],effet:'modifier',indirects:[]}

  function preuve(acteur,role,code=0){
    const id=constaterControle(cfg,lire(),{critere:'fonctionne',acteur,role,controle:'assertion',observation:'test local',
      revision,generation:1,termine:true,simule:false,code})
    go(acteur,'preuve',{role,execution:id,critere:'fonctionne'})
  }
  return {observer,cfg,api,dev,cadre,mission,mandat,lire,reg,inscrire,go,ajouter,terminer,geste,preuve,fichier,ids}
}
test('414 · une réponse reste directe, une écriture même indirecte part au DEV',()=>{
  assert.equal(cadrer({demande:'Expliquer',question:true}).parcours,'direct')
  for(const x of [{modificationApplicative:true},{indirects:['modifier']}]){
    const r=cadrer({demande:'Libellé',directAutorise:true,cible:'UI',...x})
    assert.equal(r.parcours,'dev-court');assert.equal(r.delegation,'DEV')
  }
})
test('414 · un seul exécutant, droits et clôture liés à la révision',t=>{
  const {dev,cadre,go,ajouter,geste,preuve,terminer,cfg,mission}=banc(t,'trivial')
  const a=ajouter()
  for(const f of [dev,cadre,uid()])assert.throws(()=>go(f,'geste',geste))
  assert.throws(()=>ajouter(),/Capacité/)
  assert.equal(go(a,'geste',geste).autorise,true)
  for(const p of [{revision:'old'},{incertain:true},{chemins:['src/x/../y']},{indirects:[{effet:'publier'}]}])
    assert.throws(()=>go(a,'geste',{...geste,...p}))
  go(a,'livrer',{generation:1,reference:'diff'})
  terminer(a)
  assert.throws(()=>go(a,'geste',geste))
  assert.throws(()=>go(dev,'clore'))
  preuve(dev,'dev');preuve(cadre,'cadre')
  assert.equal(go(dev,'clore').qualite.valide,true)
  controleCloture(cfg,null,mission,'rev1')
  assert.throws(()=>controleCloture(cfg,null,mission,'rev2'))
})
test('414 · test et revue indépendants, dernier contrôle en échec bloque la clôture',t=>{
  const {dev,cadre,go,ajouter,preuve,terminer}=banc(t)
  const a=ajouter(),b=ajouter({ecriture:false,specialite:'tests'}),c=ajouter({ecriture:false,specialite:'revue'})
  go(a,'livrer',{generation:1,reference:'diff'});terminer(a)
  preuve(b,'testeur');preuve(c,'relecteur')
  assert.throws(()=>go(dev,'preuve',{execution:'inconnu',critere:'fonctionne',role:'dev'}))
  preuve(dev,'dev');preuve(cadre,'cadre')
  assert.throws(()=>preuve(b,'testeur',1));terminer(b);terminer(c)
  assert.throws(()=>go(dev,'clore'))
})
test('414 · contrôle des chemins, des descendants et de la capacité totale',t=>{
  const {cfg,dev,cadre,go,ajouter,inscrire,mandat,ids}=banc(t,'complexe')
  assert.throws(()=>ajouter({perimetre:['../prive']}))
  const a=ajouter({ecriture:false,perimetre:['src'],autonomie:3,specialite:'integration'})
  const b=ajouter({parent:a,autonomie:3})
  assert.throws(()=>ajouter({parent:b,ecriture:false}),/profondeur/)
  assert.throws(()=>ajouter({perimetre:['src/X']}),/concurrente/)
  const d=uid();inscrire(d)
  go(cadre,'ouvrir',{...mandat,dev:d,mission:'DEV-2'})
  cfg.equipes414.places=2
  assert.throws(()=>go(d,'preparer',{mission:'DEV-2',specialite:'frontend',disponibles:ids}),/Capacité/)
  assert.throws(()=>go(dev,'preparer',{mission:'DEV-2',specialite:'frontend',disponibles:ids}))
})
test('414 · pas de relance au silence, reprise après accusé unique et ancien DEV exclu',t=>{
  const {dev,cadre,go,ajouter,geste,inscrire,lire,observer}=banc(t)
  const a=ajouter(),nouveau=uid();inscrire(nouveau)
  for(const genre of ['calcul','silence','attente'])assert.equal(go(a,'incident',{genre,id:uid()}).etat,'actif')
  for(const id of ['i','i','ii'])go(a,'incident',{genre:'transport',id})
  assert.equal(lire().etat,'bloque')
  assert.throws(()=>go(a,'geste',geste))
  const p={ancien:dev,nouveau,arretVerifie:true,effetsVerifies:true,autorisation:true,constat:'arrêt constaté'}
  assert.throws(()=>go(cadre,'transfert',{...p,arretVerifie:false}))
  const {jeton}=go(cadre,'transfert',p)
  assert.throws(()=>go(nouveau,'reprendre',{jeton:'faux',compris:true}))
  go(nouveau,'reprendre',{jeton,compris:true})
  assert.throws(()=>go(nouveau,'reprendre',{jeton,compris:true}))
  assert.throws(()=>go(dev,'etat'));assert.throws(()=>go(a,'geste',geste))
  go(a,'recevoir',{generation:2,tour:observer(a),modele:lire().agents[0].modele})
  assert.ok(go(a,'geste',geste).autorise)
})
test('414 · suspension après trois échecs de nature métier',t=>{
  const {dev,go}=banc(t)
  for(let n=1;n<=3;n++)assert.equal(go(dev,'incident',{id:'i'+n,genre:'metier'}).etat,n===3?'bloque':'actif')
})
test('414 · observation S0, dialogue versionné et exclusion des archives',t=>{
  const {cfg,go,dev,reg,ids,ajouter,fichier}=banc(t)
  const a=uid(),b=ajouter({ecriture:false})
  go(dev,'attribuer',{agent:a,autonomie:0,specialite:'analyse',disponibles:ids,objectif:'observer',perimetre:['src']})
  go(a,'presence',{generation:1})
  go(a,'message',{id:'Q',genre:'question',destinataire:b,texte:'Confirmer'})
  assert.equal(go(b,'boite')[0].texte,'Confirmer')
  go(b,'accuse',{id:'Q'})
  assert.throws(()=>go(b,'accuse',{id:'Q'}))
  assert.throws(()=>go(a,'preuve',{critere:'fonctionne'}))
  const s=apercu(cfg,reg,Date.now())
  assert.equal(s[0].agents.length,2)
  assert.ok(!JSON.stringify(s).includes('Confirmer'))
  fs.mkdirSync(fichier('archived_sessions'))
  fs.writeFileSync(fichier('archived_sessions/rollout-2026-'+b+'.jsonl'),'')
  assert.equal(apercu(cfg,reg,Date.now())[0].agents.length,1)
  fs.writeFileSync(fichier('archived_sessions/rollout-2026-'+dev+'.jsonl'),'')
  assert.deepEqual(apercu(cfg,reg,Date.now()),[])
})
test('414 · le pilote restitue une équipe sans écriture ni modification des actions',t=>{
  const {cfg,ajouter,fichier,dev}=banc(t)
  ajouter()
  const avant=fs.readFileSync(fichier('equipes414.json'))
  const sections=['01 Campagnes','02 Développement','03 Cadrage & prototypes'].map((name,i)=>({name,itemKeys:i===1?['codex:thread:atelier:'+dev]:[]}))
  const p=point(cfg,[],{sections:{sections,actifs:[dev]}})
  assert.equal(p.equipes.length,1);assert.match(p.rendu,/Équipes DEV/)
  assert.match(executer(['point','DEV-414','--detail','--texte'],cfg).__texte,/correctif/)
  assert.deepEqual(fs.readFileSync(fichier('equipes414.json')),avant)
})
test('414 · CLI, refus de se faire passer pour le cadreur et consentement au modèle',t=>{
  const {cfg,dev,cadre,fichier,go,ids}=banc(t)
  const agent=uid()
  go(dev,'attribuer',{agent,specialite:'analyse',disponibles:ids,autonomie:0,objectif:'x',perimetre:['src']})
  assert.throws(()=>go(agent,'recevoir',{modele:'inventé',tour:uid(),generation:1}))
  fs.writeFileSync(fichier('cfg.json'),JSON.stringify(cfg))
  const run=spawnSync(process.execPath,[fileURLToPath(new URL('pilote.mjs',import.meta.url)),'equipe','etat','--json-stdin'],{
    input:JSON.stringify({acteur:cadre,mission:'DEV-414'}),encoding:'utf8',env:{...process.env,PILOTE_CONFIG:fichier('cfg.json'),CODEX_THREAD_ID:dev}})
  assert.notEqual(run.status,0);assert.match(run.stderr+run.stdout,/Substitution/)
})

test('414 · une attente ne libère jamais une réservation avant rapprochement',t=>{
  const {dev,go,ajouter,lire}=banc(t)
  const a=ajouter()
  go(a,'statut',{etat:'attente'})
  assert.throws(()=>ajouter(),/concurrente/)
  const p={agent:a,attribution:lire().agents[0].attribution,constat:'tour arrêté et effets rapprochés',arretVerifie:true}
  assert.throws(()=>go(dev,'liberer',p))
  go(dev,'liberer',{...p,effetsVerifies:true})
  assert.ok(ajouter())
})
test('414 · une dépendance non résolue bloque les gestes et la livraison',t=>{
  const {dev,go,ajouter,geste}=banc(t)
  const a=ajouter()
  go(a,'message',{id:'debut',genre:'dependance',destinataire:dev,texte:'Contrat ?'})
  assert.throws(()=>go(a,'geste',geste),/bloquée/)
  assert.throws(()=>go(a,'livrer',{generation:1,reference:'x'}),/bloquée/)
  go(dev,'accuse',{id:'debut'})
  go(dev,'message',{id:'fin',genre:'reponse',destinataire:a,texte:'Stable',enReponseA:'debut'})
  assert.ok(go(a,'geste',geste).autorise)
})
test('414 · la relève rapproche les reçus en vol et bloque les anciennes délégations S3',t=>{
  const {dev,cadre,go,ajouter,inscrire,lire,cfg,ids}=banc(t,'complexe')
  const a=ajouter({autonomie:3,specialite:'integration',ecriture:false,perimetre:['src']})
  const b=ajouter({specialite:'tests',ecriture:false})
  const nouveau=uid();inscrire(nouveau)
  const e=lire()
  constaterControle(cfg,e,{acteur:b,role:'testeur',critere:'fonctionne',termine:true,simule:false,revision:e.revision,
    generation:1,observation:'preuve en vol',controle:'assertion',code:0})
  go(dev,'incident',{genre:'arret',id:'incident'})
  const {jeton}=go(cadre,'transfert',{ancien:dev,nouveau,arretVerifie:true,effetsVerifies:true,autorisation:true,constat:'OK'})
  go(nouveau,'reprendre',{jeton,compris:true})
  assert.equal(lire().historique.at(-1).executions.length,1)
  assert.throws(()=>go(a,'preparer',{attribution:e.agents[0].attribution,disponibles:ids,specialite:'analyse'}),/S3/)
})
test('414 · ni un identifiant de tour inventé ni un reçu simulé ne sont admis',t=>{
  const {dev,go,cfg,lire,ids}=banc(t)
  const agent=uid()
  const {modele}=go(dev,'attribuer',{agent,disponibles:ids,specialite:'correctif',ecriture:true,autonomie:1,objectif:'corriger',perimetre:['src']})
  assert.throws(()=>go(agent,'recevoir',{generation:1,modele,tour:uid()}))
  assert.throws(()=>constaterControle(cfg,lire(),{generation:1,revision:'rev1',termine:true,simule:true,acteur:dev,role:'dev',code:0,critere:'fonctionne',controle:'x',observation:'ok'}))
  assert.equal(lire().agents[0].recu,false)
})
test('414 · l’intégration invalide les preuves et préserve le travail livré',t=>{
  const {dev,go,ajouter,terminer,preuve,lire}=banc(t,'trivial')
  const a=ajouter()
  go(a,'livrer',{generation:1,reference:'diff'});terminer(a)
  preuve(dev,'dev')
  go(dev,'integrer',{nouvelle:'rev2',stable:true})
  assert.equal(lire().historique.at(-1).preuves.length,1)
  assert.equal(lire().preuves.length,0)
  assert.equal(lire().agents[0].livre,'rev2')
  assert.throws(()=>go(dev,'clore',{revision:'rev2'}))
})
test('414 · une place réutilisée exige un nouveau tour observé',t=>{
  const {dev,go,ajouter,lire,ids}=banc(t)
  const a=ajouter()
  const avant=lire().agents[0]
  go(a,'statut',{etat:'veille',stable:true})
  go(dev,'reactiver',{agent:a,disponibles:ids})
  assert.throws(()=>go(a,'recevoir',{generation:1,tour:avant.tour,modele:avant.modele}))
})
test('414 · une adoption limitée ne peut élargir le périmètre ni ignorer une pause',t=>{
  const {dev,cfg,go,cadre,mission,ajouter,geste}=banc(t)
  const a=ajouter()
  cfg.equipes414.adoptions={[mission]:{dev,cadre,projet:'demo',suspendu:true,perimetre:['src']}}
  assert.throws(()=>go(a,'geste',geste))
  cfg.equipes414.adoptions[mission].suspendu=false
  assert.ok(go(a,'geste',geste).autorise)
  cfg.equipes414.adoptions[mission].perimetre=['autre']
  assert.throws(()=>go(a,'geste',geste))
})

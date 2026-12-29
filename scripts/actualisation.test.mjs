import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID as uid} from 'node:crypto'
import {apiActualisation,point,executer,VERSION} from './pilote.mjs'
import {initialiser,cycle,relire,confirmer,suivi,soumettre,raccorder,connu,cible} from './actualisation.mjs'
import {renouvelerCodex} from './renouveler-codex.mjs'
function banc(t,x={},hote='atelier'){
  const etat=fs.mkdtempSync(path.join(os.tmpdir(),'adoption-'))
  t.after(()=>fs.rmSync(etat,{recursive:true,force:true}))
  const cfg={etat,hote,modeles:{},projets:{},codexHome:etat}
  const api=apiActualisation(),id=uid(),tour=uid()
  const reg={[id]:{role:'CADRE',chat_id:id,hote,projet:'demo',workflow:'$dev',statut:'actif',...x}}
  const file=k=>path.join(etat,k)
  const write=(k,o)=>fs.writeFileSync(file(k),JSON.stringify(o))
  const lire=k=>JSON.parse(fs.readFileSync(file(k),'utf8'))
  const journal=()=>lire('actualisation.json')
  const sync=()=>write('chats.json',reg)
  sync()
  const init=()=>initialiser(cfg,api)
  const rappel=(v=tour)=>soumettre(cfg,api,id,v)
  const infos=()=>suivi(cfg,api)
  const appels=[]
  const tours=[{status:'inProgress',id:tour,items:[]}]
  const serveur={async call(m,a){
    appels.push(m)
    if(m==='thread/list')return {data:[{id}]}
    if(m==='thread/read')return {thread:{id:a.threadId,turns:tours}}
    if(m==='hooks/list')return {data:[{hooks:[{eventName:'userPromptSubmit',enabled:true,trustStatus:'trusted',
      command:lire('hooks.json').hooks.UserPromptSubmit[0].hooks[0].command}]}]}
    throw Error('Écriture interdite')
  }}
  const reveil=(s=serveur)=>cycle(cfg,api,()=>s)
  function lecture(){
    const ticket=journal().fils[id].envoi.ticket
    const recu=relire(cfg,api,id,ticket).confirmation.split(' ').at(-1)
    confirmer(cfg,api,id,recu)
    const items=['lire '+ticket,'confirmer '+recu].map(cmd=>({type:'commandExecution',command:'node pilote.mjs actualisation '+cmd,status:'completed',exitCode:0}))
    return {recu,items}
  }
  return {cfg,id,tour,api,reg,sync,init,rappel,lecture,infos,journal,appels,tours,serveur,reveil,file,write,lire}
}
test('aucune ouverture ni écriture hors installation et profil cible',async t=>{
  const b=banc(t)
  assert.equal(await b.reveil(),null)
  assert.equal(b.infos(),null)
  assert.equal(b.rappel(),undefined)
  assert.deepEqual(b.appels,[])
  assert.throws(()=>cible('0.0.0'))
  assert.throws(()=>executer(['actualisation','recevoir',VERSION],b.cfg))
  b.cfg.profil_type='personnel'
  assert.throws(b.init)
  assert.throws(()=>raccorder(b.cfg))
  assert.deepEqual(fs.readdirSync(b.cfg.etat),['chats.json'])
})
test('registre historique, profils, archives, rôles, remplacements et fils tardifs',t=>{
  const b=banc(t,{workflow:undefined},'local')
  function add(x){const id=uid();b.reg[id]={...b.reg[b.id],chat_id:id,...x};return id}
  for(const x of [{workflow:null},{historique:[{action:'ménage : rattaché au registre'}]},{personnel:true},{prive:true},{profil_id:'autre'},
    {statut:'clos'},{statut:'a_creer'},{role:'AIDE'},{role:'AUTO'},{hote:'atelier'},{remplace_par:uid()},{derniere_ligne:'✅ TERMINÉ · fin'}])add(x)
  const dev=add({role:'DEV',campagne:'hors-campagne'}),archive=add({})
  fs.mkdirSync(b.file('archived_sessions'))
  b.write('archived_sessions/rollout-hier-'+archive+'.jsonl.zst',{})
  b.sync()
  assert.equal(b.init().total,2)
  assert.ok(connu(b.cfg.etat,dev))
  assert.match(soumettre(b.cfg,b.api,dev,uid()),/rôle DEV/)
  add({})
  b.sync()
  assert.equal(b.init().total,2)
  b.reg[b.id].projet='autre'
  b.sync()
  assert.equal(b.rappel(),undefined)
  assert.equal(b.infos().total,1)
})
test('attente humaine et point préservés, aucune relance même après redémarrage',async t=>{
  const b=banc(t,{statut:'attente_go',derniere_ligne:'⏸ À TOI · Q42 · Toi : choisir A ou B',derniere_ligne_le:new Date().toISOString()})
  b.init()
  const p=point(b.cfg,[],{tout:true})
  assert.match(p.rendu,/Actualisation/)
  assert.match(p.rendu,/attente humaine/)
  assert.match(p.rendu,/choisir A ou B/)
  assert.doesNotMatch(JSON.stringify(b.journal()),/Q42/)
  const avant=b.lire('chats.json')
  assert.match(b.rappel(),/ni un GO/)
  assert.equal(b.rappel(),undefined)
  assert.throws(()=>relire(b.cfg,b.api,uid(),b.journal().fils[b.id].envoi.ticket))
  const {items,recu}=b.lecture()
  assert.throws(()=>confirmer(b.cfg,b.api,uid(),recu))
  b.tours[0].items=items
  assert.equal((await b.reveil()).confirmes,0)
  assert.equal(b.rappel(uid()),undefined)
  b.tours[0].status='completed'
  assert.equal((await b.reveil()).confirmes,1)
  assert.equal(b.init().confirmes,1)
  assert.equal(b.rappel(uid()),undefined)
  assert.deepEqual(b.lire('chats.json'),avant)
  assert.deepEqual(b.appels,['thread/list','thread/read','thread/list','thread/read'])
})
test('pause, action en vol, transfert et changement de titulaire',t=>{
  const b=banc(t,{role:'DEV',campagne:'livraison',issue:'A-1'})
  const i={linear_id:'A-1',statut:'en_cours',dev:{chat:b.id}},c={id:'livraison',statut:'en_cours',items:[i]}
  b.api.campagnes=()=>[c]
  b.init()
  assert.equal(b.rappel(),undefined)
  i.statut='ouverte'
  c.statut='pause'
  assert.equal(b.rappel(),undefined)
  c.statut='en_cours'
  i.poste='en_file'
  assert.equal(b.rappel(),undefined)
  i.poste=null
  b.api.suspendu=()=>true
  assert.equal(b.rappel(),undefined)
  b.api.suspendu=()=>false
  assert.ok(b.rappel())
  i.dev.chat=uid()
  assert.throws(b.lecture)
  assert.equal(b.infos().total,0)
})
test('raccordement idempotent sans toucher aux autres hooks ou à leur confiance',t=>{
  const b=banc(t),avant={hooks:{Stop:[{hooks:[{type:'command',command:'autre'}]}]}}
  b.write('hooks.json',avant)
  assert.match(raccorder(b.cfg),/approuver/)
  assert.equal(raccorder(b.cfg),'présent')
  const h=b.lire('hooks.json')
  assert.deepEqual(h.hooks.Stop,avant.hooks.Stop)
  assert.equal(h.hooks.UserPromptSubmit.length,1)
  assert.deepEqual(b.lire(fs.readdirSync(b.cfg.etat).find(x=>x.startsWith('hooks-avant'))),avant)
  h.hooks.UserPromptSubmit[0].hooks[0].command+=' ?'
  b.write('hooks.json',h)
  assert.throws(()=>raccorder(b.cfg))
})
test('course entre réveil et message, aucun écrasement du ticket',async t=>{
  const b=banc(t)
  raccorder(b.cfg)
  b.init()
  const appel=b.serveur.call
  b.serveur.call=(m,a)=>{
    if(m==='thread/read')assert.ok(b.rappel())
    return appel(m,a)
  }
  await b.reveil()
  assert.ok(b.journal().fils[b.id].envoi)
  assert.equal(b.rappel(uid()),undefined)
})
test('deux mises à jour successives et retour arrière sans réutiliser les accusés',t=>{
  const b=banc(t)
  b.init()
  b.rappel()
  const {recu}=b.lecture(),original=b.api.cible
  for(const version of ['4.13.1','4.13.2',VERSION]){
    b.api.version=version
    b.api.cible=version===VERSION?original:()=>({version,empreinte:version})
    assert.equal(b.rappel(uid()),undefined)
    assert.equal(b.init().confirmes,0)
    assert.throws(()=>confirmer(b.cfg,b.api,b.id,recu))
  }
  assert.equal(fs.readdirSync(b.file('historique-actualisation')).length,3)
  assert.ok(b.rappel(uid()))
})
for(const defaut of ['interrupted','failed','autre tour','commande échouée','preuve manquante'])test('rapprochement après '+defaut,async t=>{
  const b=banc(t)
  b.init()
  b.rappel()
  const {items}=b.lecture()
  b.tours[0].status=['interrupted','failed'].includes(defaut)?defaut:'completed'
  if(defaut==='commande échouée')items[1].exitCode=1
  if(defaut==='autre tour')b.tours.push({id:uid(),items,status:'completed'})
  else b.tours[0].items=defaut==='preuve manquante'?items.slice(1):items
  assert.equal((await b.reveil()).confirmes,0)
  assert.equal(b.infos().alertes,1)
  assert.equal(b.rappel(),undefined)
  assert.ok(b.rappel(uid()))
})
test('hôte absent, tour introuvable puis reçu récupéré sans retransmission',async t=>{
  const b=banc(t)
  b.init()
  b.rappel()
  const {items}=b.lecture()
  b.tours.pop()
  assert.ok((await b.reveil({call(){throw Error()}})).erreur)
  assert.equal((await b.reveil()).alertes,1)
  assert.equal(b.rappel(uid()),undefined)
  b.tours.push({id:b.tour,status:'completed',items})
  assert.equal((await b.reveil()).confirmes,1)
})
test('raccordement non approuvé, inventaire incomplet, clôture Codex et archive manuelle',async t=>{
  const b=banc(t)
  b.init()
  raccorder(b.cfg)
  const appel=b.serveur.call
  b.serveur.call=(m,a)=>m==='hooks/list'?{data:[]}:appel(m,a)
  assert.equal((await b.reveil()).alertes,1)
  assert.match(b.infos().fils[0].motif,/raccordement/)
  await b.reveil({call:()=>({data:[]})})
  assert.equal(b.rappel(),undefined)
  b.tours[0]={id:b.tour,status:'completed',items:[{type:'agentMessage',text:'✅ TERMINÉ · fin'}]}
  assert.equal((await b.reveil()).total,0)
  const a=banc(t)
  a.init()
  fs.mkdirSync(a.file('archived_sessions'))
  a.write('archived_sessions/rollout-date-'+a.id+'.jsonl',{})
  assert.equal(a.rappel(),undefined)
  assert.equal((await a.reveil()).total,0)
})
test('renouvellement déjà terminé, contrôle des deux hôtes toujours demandé',async()=>{
  const ops=[]
  const tools={exec_command:async({cmd})=>{
    const op=cmd.match(/usages (\w+)/)[1]
    ops.push(op)
    return {exit_code:0,output:JSON.stringify(op==='actualiser'?{poste:{total:1},atelier:{total:3}}:{termine:true,fils:[]})}
  }}
  const r=await renouvelerCodex(tools)
  assert.equal(r.adoption.atelier.total,3)
  assert.equal(ops.filter(x=>x==='actualiser').length,1)
})

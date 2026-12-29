import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {randomUUID} from 'node:crypto'
import {execFileSync,spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {apiCoordination,effet412,point,rendrePoint,ouvrirChatTravail} from './pilote.mjs'
import {coordination,dossiers,distribuer} from './coordination.mjs'
import {detecter,inspection,consigne412} from './fronts412.mjs'
import {vueAccueil} from './accueil460.mjs'

const cli=fileURLToPath(new URL('pilote.mjs',import.meta.url))
function contexte(t){
  const etat=fs.mkdtempSync(path.join(os.tmpdir(),'coord412-'))
  t.after(()=>fs.rmSync(etat,{recursive:true,force:true,maxRetries:3}))
  const depot=path.join(etat,'depot')
  fs.mkdirSync(path.join(depot,'src'),{recursive:true})
  const git=(...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=t@example.invalid','-c','commit.gpgsign=false',...args],{cwd:depot,encoding:'utf8',windowsHide:true}).trim()
  git('init','-q')
  fs.writeFileSync(path.join(depot,'src','a'),'texte')
  git('add','src/a');git('commit','-qm','initial')
  const base=git('rev-parse','HEAD')
  const ctl={mode:'actif',autorite:'atelier',operations:{},rapprochements:{}}
  const cfg={etat,hote:'atelier',modeles:{},projets:{demo:{chemin:depot}},codexHome:path.join(etat,'codex'),
    appServerFactice:path.join(etat,'journal'),coordination412:ctl,conduite411:{mandats:{}}}
  const api={...apiCoordination(),usages:()=>({}),campagnes:()=>[],issues:()=>[]}
  const reg={},c=randomUUID(),s=randomUUID(),u=randomUUID()
  const ecrire=(f,v)=>fs.writeFileSync(path.join(etat,f),JSON.stringify(v))
  const sauver=()=>ecrire('chats.json',reg)
  const ajouter=chat_id=>{reg[chat_id]={chat_id,role:'CADRE',projet:'demo',modele:'test',hote:'atelier',
    workflow:'$dev',statut:'actif',titre:'même nom',cree_le:new Date().toISOString()};sauver()}
  ajouter(c)
  const go=(op,p={})=>coordination(cfg,'d',op,p,api)
  const creer=()=>go('projet',{chat:c,id:'demo',objectif:'Coordonner'})
  const mod=(op,p)=>go(op,{chat:c,revisionAttendue:go('lire').revision,...p})
  function donner(chat,id,opts={},interne=false){
    ajouter(chat)
    const vers='specialiste-'+id,mission='m'+id
    go('lier',{par:c,alias:vers,chat})
    mod('sujet',{id:'s'+id,titre:'Module '+id})
    mod('mission',{id:mission,sujet:'s'+id,responsable:vers,action:'Examiner'})
    const message={de:'cadre',chat:c,vers,mission,id:'q'+id,detail:'Examiner',interne,lectureSeule:interne}
    go('envoyer',message)
    for(const op of ['recevoir','traiter'])go(op,{id:message.id,chat})
    const action=opts.action||'ouvrir'
    const p={id:'op'+id,chat,mission,mandat:'droit'+id,revision:1,action}
    const m=cfg.conduite411.mandats[p.mandat]={id:p.mandat,mission,projet:'demo',dossier:'d',
      responsable:chat,operation:p.id,action,revision:1,profil:'courant',source:'go',cible:'service',
      version:'v',base,expire:Date.now()+3600000,permissions:[action],isole:true,lit:[],ecrit:['src/a'],exclusifs:[],...opts}
    return {p,m,message}
  }
  const lancer=p=>new Promise((resolve,reject)=>{
    const f=path.join(etat,'poste.local.json')
    const proc=spawn(process.execPath,[cli,'coordination','d','reserver','--json-stdin'],{cwd:etat,windowsHide:true,
      env:{...process.env,PILOTE_CONFIG:f,HOME:etat,USERPROFILE:etat,CODEX_HOME:cfg.codexHome}})
    let out='',err=''
    proc.stdout.on('data',v=>out+=v);proc.stderr.on('data',v=>err+=v)
    proc.on('error',reject);proc.on('close',code=>{
      try{assert.equal(code,0,err+out);resolve(JSON.parse(out))}catch(e){reject(e)}
    });proc.stdin.end(JSON.stringify(p))
  })
  return {cfg,ctl,api,reg,c,s,u,go,mod,creer,donner,ajouter,sauver,git,base,lancer,ecrire,depot}
}

test('412 · même titre, autre profil, archives et proposition unique au deuxième sujet',t=>{
  const {cfg,api,c,s,u,reg,ajouter,sauver,creer}=contexte(t)
  const voir=()=>detecter(cfg,'demo',c,api,dossiers)
  assert.equal(voir().action,'simple')
  assert.equal(fs.existsSync(path.join(cfg.etat,'propositions412')),false)
  ajouter(s)
  for(const exclu of [{prive:true},{workflow:'autre'},{role:'DEV'},{projet:'general'},{profil_id:'ailleurs'},{verifie412:false},{statut:'archive'}]){
    assert.equal(inspection(cfg,'demo',{...reg,[s]:{...reg[s],...exclu}},[]).action,'simple')
  }
  cfg.coordination412.mode='observation'
  assert.equal(consigne412(voir()),'')
  cfg.coordination412.mode='actif'
  assert.equal(voir().action,'proposer')
  ajouter(u);assert.equal(voir().action,'deja-proposee')
  const dir=path.join(cfg.codexHome,'archived_sessions')
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'rollout-date-'+s+'.jsonl'),'')
  assert.ok(!voir().ids.includes(s))
  creer()
  assert.equal(voir().principal,c)
  assert.throws(()=>coordination(cfg,'bis','projet',{chat:c,id:'demo',objectif:'second'},api))
  reg[c].clos=true;sauver();assert.equal(voir().action,'verifier-titulaire')
  cfg.projets.alias=cfg.projets.demo
  assert.throws(voir,/Plusieurs/)
})
test('412 · avis interne, bilan long, perte du reçu et étape restant à confirmer',t=>{
  const {go,creer,donner,c,s}=contexte(t)
  creer()
  const {p,message}=donner(s,'a',{},true)
  assert.throws(()=>go('reserver',p),/lecture seule/)
  assert.equal(go('envoyer',message).etat,'traitement')
  const detail='😀'.repeat(3001)
  assert.equal(go('prevol-resultat',{detail}).recevable,false)
  assert.throws(()=>go('rendre',{id:'qa',chat:s,detail}),/6000/)
  const retour={id:'qa',chat:s,detail:'Bilan court'}
  go('rendre',retour);go('rendre',retour)
  go('integrer',{...retour,chat:c})
  assert.equal(go('superviser').etapes[0].mission,p.mission)
  assert.equal(go('lire').en_attente.length,0)
})
test('412 · deux processus départagent réellement un dossier et son fichier',async t=>{
  const {cfg,creer,donner,s,u,lancer,ecrire,go}=contexte(t)
  creer()
  const a=donner(s,'a').p,b=donner(u,'b',{ecrit:['src']}).p
  ecrire('poste.local.json',cfg)
  const r=await Promise.all([lancer(a),lancer(b)])
  assert.deepEqual(r.map(x=>x.etat).sort(),['conflit','reserve'])
  const i=r.findIndex(x=>x.jeton)
  assert.equal(go('reserver',[a,b][i]).jeton,r[i].jeton)
  assert.ok(go('superviser').agents.some(x=>x.etat.includes('conflit')))
})
test('412 · lectures partagées, écritures indépendantes, contrat et cible exclusifs',t=>{
  const {creer,donner,s,u,go}=contexte(t)
  creer()
  const lecture={action:'lire',lit:['src/a'],ecrit:[]}
  for(const [id,chat] of [['a',s],['b',u]])assert.equal(go('reserver',donner(chat,id,lecture).p).etat,'reserve')
  const probe=(id,opts)=>go('reserver',donner(randomUUID(),id,opts).p).etat
  assert.equal(probe('c',{}),'conflit')
  assert.equal(probe('d',{ecrit:['src/x'],exclusifs:['cache']}),'reserve')
  assert.equal(probe('e',{ecrit:['src/y'],exclusifs:['CACHE']}),'conflit')
  assert.equal(probe('f',{ecrit:['src/y']}),'reserve')
  assert.equal(probe('g',{ecrit:['src/X']}),'conflit')
})
test('412 · échec fermé sur chemin, mandat, autorité, version et base Git',t=>{
  const {cfg,ctl,creer,donner,s,go,git}=contexte(t)
  creer()
  const {p,m}=donner(s,'a')
  for(const ecrit of [[],['../x'],['.git/config'],['absent/a'],['/x'],['a:flux']]){
    m.ecrit=ecrit;assert.throws(()=>go('simuler',p))
  }
  m.ecrit=['src/a']
  assert.throws(()=>go('reserver',{...p,version:'autre'}))
  assert.equal(go('simuler',p).etat,'simulation')
  const q={...p,jeton:go('reserver',p).jeton}
  const engager=()=>go('engager',q)
  for(const change of [{revoque:true},{pause:true},{expire:1},{ecrit:['src/b']},{revision:2}]){
    const avant={...m};Object.assign(m,change);assert.throws(engager);Object.assign(m,avant);delete m.pause;delete m.revoque
  }
  ctl.autorite='absente';assert.throws(engager);ctl.autorite=cfg.hote
  ctl.mode='observation';assert.throws(engager);ctl.mode='actif'
  git('commit','-qm','suivant','--allow-empty');assert.throws(engager,/Git/)
})
test('412 · effet engagé une fois, incertitude et transfert vérifié',t=>{
  const {cfg,ctl,creer,donner,c,s,u,go,reg,ajouter,sauver}=contexte(t)
  creer()
  const {p}=donner(s,'a')
  const effet=()=>effet412(cfg,'demo','lot/item','ouvrir')
  assert.throws(effet)
  ctl.operations['lot/item']={...p,dossier:'d',projet:'demo'}
  const {jeton}=effet()
  assert.throws(effet)
  go('signaler-incertitude',{...p,jeton})
  const transfert={chat:c,id:p.id,jeton,successeur:u}
  assert.throws(()=>go('transferer',transfert))
  ctl.rapprochements[p.id]={jeton,arret:true,effetsVerifies:true,reference:'controle',action:'transferer',successeur:u}
  ajouter(u);reg[s].remplace_par=u;sauver()
  assert.equal(go('transferer',transfert).etat,'libere')
  assert.throws(()=>go('engager',{...p,jeton}))
})
test('412 · composition exacte et livraison sans doublon même après rapprochement',t=>{
  const {ctl,go,c,s,u,creer,donner,base}=contexte(t)
  creer()
  const a=donner(s,'a',{action:'livrer'})
  assert.throws(()=>go('reserver',a.p))
  const composition={stable:{base},candidats:[{id:'one',autorise:true,simulation:true,controles:[true],base:{base},modifications:{version:'v'},verifie:{base,version:'autre'}}]}
  Object.assign(a.m,{go:['livrer'],composition})
  assert.throws(()=>go('reserver',a.p),/Composition/)
  composition.candidats[0].verifie.version='v'
  const {jeton}=go('reserver',a.p)
  go('engager',{...a.p,jeton})
  ctl.rapprochements[a.p.id]={jeton,arret:true,effetsVerifies:true,reference:'controle',action:'liberer'}
  go('liberer',{id:a.p.id,chat:c,jeton})
  const b=donner(u,'b',{action:'livrer',go:['livrer'],composition})
  assert.throws(()=>go('reserver',b.p),/déjà engagée/)
})
test('412 · point et accueil affichent les mêmes responsables, la vue privée les masque',t=>{
  const {cfg,api,creer,donner,s,u,go}=contexte(t)
  creer();donner(s,'a');donner(u,'b')
  assert.equal(vueAccueil(cfg,api).agents.filter(x=>x.coordination412).length,3)
  const v=point(cfg,[],{tout:true})
  assert.equal(v.suivi.fronts?.length,3)
  assert.match(rendrePoint(v),/Coordination par projet/)
  cfg.visibilite='confidentielle'
  assert.equal(vueAccueil(cfg,api).agents.length,0)
  assert.throws(()=>go('superviser'))
})
test('412 · ouverture simultanée et mandat de rattachement limité au principal',async t=>{
  const {cfg,ctl,go,creer,c}=contexte(t)
  const ouvrir=()=>ouvrirChatTravail(cfg,{role:'CADRE',projet:'demo',modele:'test',objet:'analyse'})
  const resultats=await Promise.all([ouvrir(),ouvrir()])
  assert.equal(resultats.filter(x=>x.coordination412?.action==='proposer').length,1)
  creer()
  ctl.rattachements={demo:{principal:c,dossier:'d',expire:Date.now()+60000,specialistes:true}}
  const lie=await ouvrir()
  assert.equal(go('lire').roles[lie.coordination412.alias],lie.chat)
  ctl.rattachements.demo.expire=1
  assert.equal((await ouvrir()).coordination412.alias,undefined)
  assert.equal(go('lire').roles.cadre,c)
})
test('412 · aucun réveil en attente humaine, en tour actif ou après archivage',async t=>{
  const {cfg,api,creer,donner,go,c,s,reg,sauver}=contexte(t)
  creer();donner(s,'a',{},true)
  go('rendre',{chat:s,id:'qa',detail:'Avis'})
  let statut='active',tours=0
  const client={call:async op=>{
    if(op==='thread/read')return {thread:{status:{type:statut},turns:[{status:'completed'}]}}
    assert.equal(op,'turn/start');tours++;return {turn:{id:'unique'}}
  }}
  const passer=()=>distribuer(cfg,client,{...api,ram:()=>null})
  reg[c].derniere_ligne='⏳ Message attendu';sauver();await passer()
  statut='idle';reg[c].statut='attente_go';sauver();await passer()
  reg[c].statut='actif';reg[c].derniere_ligne='⏸ À TOI';sauver();await passer()
  assert.equal(tours,0)
  reg[c].derniere_ligne='⏳ Message attendu';sauver();await passer();await passer()
  assert.equal(tours,1)
  go('integrer',{chat:c,id:'qa',detail:'Lu'})
  donner(randomUUID(),'b',{},true)
  const dir=path.join(cfg.codexHome,'archived_sessions')
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'rollout-date-'+c+'.jsonl'),'')
  const b=go('lire').roles['specialiste-b']
  go('rendre',{chat:b,id:'qb',detail:'Avis suivant'})
  await passer();assert.equal(tours,1)
})
test('412 · lien physique, lot sale et approbation retirée',t=>{
  const {cfg,creer,donner,s,go,depot}=contexte(t)
  creer()
  const {p}=donner(s,'a')
  const q={...p,jeton:go('reserver',p).jeton}
  fs.linkSync(path.join(depot,'src/a'),path.join(cfg.etat,'autre'))
  assert.throws(()=>go('engager',q),/Lien/)
  const b=donner(randomUUID(),'b',{ecrit:['src/b']})
  fs.writeFileSync(path.join(depot,'local'),'modification')
  assert.throws(()=>go('reserver',b.p),/modifications locales/)
  assert.throws(()=>go('fermer',{chat:go('lire').roles.cadre}),/réservations/)
})

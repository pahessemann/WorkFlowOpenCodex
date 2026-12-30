import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {apiCoordination,rendrePoint,point,lireRegistreChats,analyserMenage} from './pilote.mjs';
import {coordination,distribuer,resumeCoordination,proteges,diagnostic} from './coordination.mjs';

const cli=fileURLToPath(new URL('pilote.mjs',import.meta.url));
const minute=60000;
function scenario({campagne=false,prive=false}={}) {
  const etat=fs.mkdtempSync(path.join(os.tmpdir(),'coord-'));
  const cfg={etat,hote:'atelier',modeles:{},appServerFactice:path.join(etat,'journal')};
  const api={...apiCoordination(),usages:()=>({})};
  const ecrire=(f,v)=>fs.writeFileSync(path.join(etat,f),JSON.stringify(v));
  const reg={};
  for(const [chat_id,role] of [['c','CADRE'],['s','CADRE'],['t','CADRE'],['a','AUTO'],['d','DEV']]) {
    reg[chat_id]={chat_id,role,projet:'demo',modele:'test',hote:'atelier',workflow:'$dev',statut:'actif',prive,
      titre:'essai',cree_le:'2020-01-01',...(campagne&&['a','d'].includes(chat_id)?{campagne:'lot'}:{})};
  }
  reg.libre={role:'CADRE',workflow:'autre'};
  ecrire('chats.json',reg);
  if(campagne) {
    fs.mkdirSync(path.join(etat,'campagnes'));
    ecrire('campagnes/lot.json',{id:'lot',projet:'demo',statut:'en_cours',chat:'a',items:[]});
  }
  const go=(action,p={},now=0)=>coordination(cfg,'exemple',action,p,api,now);
  const modifier=(action,p,chat='c')=>go(action,{revisionAttendue:go('lire').revision,chat,...p});
  go('projet',{chat:'c',id:'demo',prive,objectif:'un seul livrable',...(campagne?{campagne:'lot'}:{})});
  for(const [alias,chat,par] of [['auto','a','c'],['specialiste-1','s','c'],['specialiste-2','t','c'],['dev-1','d','a']]) go('lier',{alias,chat,par,execution:true});
  modifier('sujet',{id:'s1',titre:'Module'});
  modifier('sujet',{id:'s2',parent:'s1',titre:'Dépendance'});
  if(!prive) {
    modifier('decision',{id:'d1',sujet:'s2',choix:'A',motif:'Simplicité'});
    modifier('mission',{id:'m1',sujet:'s2',responsable:'dev-1',action:'Vérifier le module',decisions:['d1']},'a');
  }
  const mission={id:'q',chat:'a',de:'auto',vers:'dev-1',mission:'m1',detail:'Vérifier'};
  const tours=[], statuts={};
  const s={call:async(method,p)=>{
    if(method==='thread/read') {
      const t=statuts[p.threadId]||'completed';
      return {thread:{status:{type:t==='active'?'active':'idle'},turns:[{status:t,items:[{type:'agentMessage',text:'RECU-q'}]}]}};
    }
    if(method==='turn/start') { tours.push(p);return {turn:{id:'tour'}}; }
    return {};
  }};
  const executer=temps=>distribuer(cfg,s,api,temps*minute);
  return {cfg,api,reg,go,modifier,mission,tours,statuts,executer,ecrire,etat};
}
test('Dossier hors campagne, révisions sérialisées et reconstruction des vues',()=>{
  const {go,etat,modifier,cfg}=scenario();
  const v=go('lire').revision;
  modifier('sujet',{id:'s3',titre:'Suite'});
  assert.throws(()=>go('sujet',{id:'s4',titre:'Conflit',revisionAttendue:v,chat:'c'}),/périmée/);
  const f=path.join(etat,'coordination/exemple/vues/synthese.md');
  fs.writeFileSync(f,'périmée');
  assert.deepEqual(go('controle').ecarts,['synthese.md']);
  assert.deepEqual(go('reconstruire',{chat:'c'}).reparees,['synthese.md']);
  assert.deepEqual(go('controle').ecarts,[]);
  assert.throws(()=>coordination(cfg,'../bad','lire',{},apiCoordination()));
  assert.throws(()=>go('lier',{alias:'specialiste-3',chat:'libre',par:'c'}));
  assert.ok(proteges(cfg,lireRegistreChats(cfg)).has('c'));
  assert.ok(analyserMenage(cfg,{chats:[{id:'c',name:'essai',maj:'2020-01-01'}]}).proteges_ids.includes('c'));
});
test('Deux investigations parallèles et un seul départ par demande malgré deux réveils',async()=>{
  const {go,executer,tours,cfg}=scenario();
  for(const n of [1,2]) go('envoyer',{id:'q'+n,chat:'c',de:'cadre',vers:'specialiste-'+n,detail:'Étudier'});
  await Promise.all([executer(0),executer(0)]);
  assert.deepEqual(tours.map(t=>t.threadId).sort(),['s','t']);
  assert.equal(resumeCoordination(cfg).length,2);
  assert.match(rendrePoint(point(cfg)),/Coordination des agents/);
  await executer(10);assert.equal(tours.length,2);
  await executer(20);assert.equal(tours.length,4);
  await executer(40);await executer(60);
  assert.equal(go('lire').en_attente[0].alerte,'responsable requis');
});
test('L’intégration appartient au demandeur, un résultat rejoué ne double rien',async()=>{
  const {go,mission,executer,tours}=scenario();
  go('envoyer',mission);go('envoyer',mission);
  assert.throws(()=>go('envoyer',{...mission,id:'autre'}),/attribuée/);
  await executer(0);
  assert.equal(tours.length,1);
  assert.equal(go('boite',{chat:'d'}).length,1);
  const p={id:'q',chat:'d'};
  assert.throws(()=>go('traiter',p));
  go('recevoir',p);go('traiter',p);go('attendre',{...p,detail:'dépendance'});
  await executer(100);assert.equal(tours.length,1);
  go('traiter',p);
  const retour={...p,detail:'preuve 1'};
  go('rendre',retour);go('rendre',retour);
  assert.throws(()=>go('rendre',{...p,detail:'autre preuve'}));
  await executer(102);assert.equal(tours.at(-1).threadId,'a');
  assert.throws(()=>go('integrer',retour));
  go('integrer',{...retour,chat:'a'});go('rendre',retour);
  assert.equal(go('lire').en_attente.length,0);
});
test('Révision en cours de travail, refus du résultat périmé, relecture puis nouvelle fiche',()=>{
  const {go,mission,modifier}=scenario();
  go('envoyer',mission);go('recevoir',{id:'q',chat:'d'});go('traiter',{id:'q',chat:'d'});
  modifier('etape',{id:'m1',derniere:'inspecté',prochaine:'essai'},'d');
  modifier('reviser',{id:'d1',choix:'B',motif:'Contrainte',revisionDecision:1,confirmer:true});
  assert.equal(go('fiche',{id:'m1'}).obsolete,true);
  assert.throws(()=>go('rendre',{id:'q',chat:'d',detail:'ancien'}));
  modifier('revalider',{id:'m1',motif:'nouvelle règle intégrée'});
  assert.equal(go('fiche',{id:'m1'}).decisions[0].choix,'B');
  assert.equal(go('boite',{chat:'d'})[0].etat,'envoyee');
});
test('Silence, attente humaine, calcul actif, transport indisponible',async()=>{
  const {go,mission,executer,tours,reg,ecrire,statuts}=scenario();
  go('envoyer',mission);statuts.d='active';await executer(45);
  statuts.d='completed';reg.d.statut='attente_go';ecrire('chats.json',reg);await executer(90);
  assert.equal(tours.length,0);
  assert.equal(diagnostic({}, {etat:'traitement',maj:0},null,99*minute),'attendre');
});
test('Relais interrompu, accusé du remplaçant, exclusion de l’ancien propriétaire',async()=>{
  const {cfg,go,mission,executer,statuts,modifier}=scenario({campagne:true});
  go('envoyer',mission);go('recevoir',{id:'q',chat:'d'});go('traiter',{id:'q',chat:'d'});
  modifier('etape',{id:'m1',derniere:'inspecté',prochaine:'contrôle'},'d');
  statuts.d='interrupted';
  await executer(31);await Promise.all([executer(62),executer(62)]);
  assert.equal(Object.values(lireRegistreChats(cfg)).filter(x=>x.clear_source==='d').length,1);
  await executer(63);
  const nouveau=go('lire').roles['dev-1'];
  assert.notEqual(nouveau,'d');
  assert.equal(lireRegistreChats(cfg).d.statut,'archive');
  assert.throws(()=>go('recevoir',{id:'q',chat:'d'}));
  assert.equal(go('recevoir',{id:'q',chat:nouveau}).etat,'recue');
});
test('Données privées absentes des registres, rapports et vues',()=>{
  const {go,cfg,etat}=scenario({prive:true});
  go('envoyer',{id:'q',de:'cadre',chat:'c',vers:'specialiste-1',detail:'exemple-confidentiel'});
  assert.doesNotMatch(JSON.stringify(resumeCoordination(cfg)),/confidentiel/);
  const d=path.join(etat,'coordination/exemple');
  for(const f of fs.readdirSync(d,{recursive:true})) {
    const nom=path.join(d,f);
    if(fs.statSync(nom).isFile()) assert.doesNotMatch(fs.readFileSync(nom,'utf8'),/confidentiel|seul livrable/);
  }
});
test('Relais du poste vers un pilote isolé, sans duplication de son registre',()=>{
  const {cfg,ecrire,etat,go}=scenario();
  ecrire('cible.json',cfg);
  ecrire('source.json',{hote:'local',modeles:{},etat:path.join(etat,'local'),atelier_simule:path.join(etat,'cible.json')});
  const r=spawnSync(process.execPath,[cli,'coordination','exemple','lire'],{env:{...process.env,PILOTE_CONFIG:path.join(etat,'source.json')},encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  assert.equal(JSON.parse(r.stdout).revision,go('lire').revision);
  assert.equal(fs.existsSync(path.join(etat,'local','coordination')),false);
});

test('Relais bidirectionnel, un seul avis sur le poste, résultat intégré sur le pilote',async()=>{
  const {relaisPoste,releverRelais}=await import('./coordination.mjs');
  const {cfg,api,go,etat}=scenario();
  const local={...cfg,hote:'local',etat:path.join(etat,'poste')};
  fs.mkdirSync(local.etat);
  fs.writeFileSync(path.join(local.etat,'chats.json'),JSON.stringify({l:{role:'CADRE',workflow:'$dev',hote:'local',projet:'demo'}}));
  const distant=(id,act,p)=>go(act,p);
  relaisPoste(local,'exemple','lier',{alias:'specialiste-local',chat:'l',par:'c'},api,distant);
  go('envoyer',{de:'cadre',vers:'specialiste-local',id:'q',chat:'c',detail:'Contrôler un résultat'});
  const tours=[];
  const client=()=>({call:async(method,p)=>method==='thread/read'?{thread:{status:{type:'idle'}}}:tours.push(p)});
  await Promise.all([releverRelais(local,client,api,distant),releverRelais(local,client,api,distant)]);
  assert.equal(tours.length,1);
  assert.doesNotMatch(tours[0].input[0].text,/Contrôler un résultat/);
  const p={id:'q',chat:'l'};
  go('recevoir',p);go('traiter',p);go('rendre',{...p,detail:'vérifié'});
  assert.equal(go('boite',{chat:'c'})[0].resultat,'vérifié');
  go('integrer',{chat:'c',id:'q',detail:'revu'});
  assert.equal(go('lire').en_attente.length,0);
});
test('Renouvellement sur mesure fiable seulement au point stable de la mission',async()=>{
  const {api,cfg,modifier,mission,go,executer}=scenario({campagne:true});
  api.usages=()=>({d:{utilise:89,capacite:100,fiable:true}});
  go('envoyer',mission);go('recevoir',{chat:'d',id:'q'});go('traiter',{chat:'d',id:'q'});
  await executer(1); assert.equal(go('lire').mesures['dev-1'].automatique,false);
  modifier('etape',{id:'m1',derniere:'source contrôlée',prochaine:'essai'},'d');
  await executer(2);
  assert.equal(Object.values(lireRegistreChats(cfg)).filter(x=>x.clear_source==='d').length,1);
  await executer(3);
  assert.notEqual(go('lire').roles['dev-1'],'d');
});
test('Un cadreur permanent, plusieurs dossiers et une transition vers la campagne',()=>{
  const {cfg,api,go,modifier,etat,ecrire}=scenario();
  assert.throws(()=>coordination(cfg,'bis','projet',{chat:'s',id:'demo',objectif:'même projet'},api),/principal/);
  assert.equal(coordination(cfg,'demo','trouver',{},api)[0].cadre,'c');
  assert.throws(()=>modifier('progression',{id:'s1',etat:'resolu'}),/Sous-sujet/);
  modifier('progression',{id:'s2',etat:'resolu'});
  modifier('progression',{id:'s1',etat:'resolu'});
  fs.mkdirSync(path.join(etat,'campagnes'));
  ecrire('campagnes/lot.json',{id:'lot',projet:'demo',statut:'en_cours',chat:'a',items:[]});
  modifier('campagne',{id:'lot'});
  assert.equal(go('lire').projet.campagne,'lot');
});

test('Le pilote suspend la revue de la seule issue périmée sans toucher aux autres',async()=>{
  const {verifierActualite}=await import('./coordination.mjs');
  const {statutIssue,marquerRevue}=await import('./pilote.mjs');
  const {cfg,modifier}=scenario({campagne:true});
  modifier('mission',{id:'m2',issue:'D-1',sujet:'s2',decisions:['d1'],action:'Valider'},'a');
  modifier('reviser',{id:'d1',choix:'B',motif:'changement',revisionDecision:1,confirmer:true});
  assert.throws(()=>statutIssue(cfg,'lot','D-1','recette'),/réexaminer/);
  assert.throws(()=>marquerRevue(cfg,'lot','D-1','favorable'),/réexaminer/);
  assert.doesNotThrow(()=>verifierActualite(cfg,'lot','D-2'));
  modifier('revalider',{id:'m2',motif:'adapté'});
  assert.doesNotThrow(()=>verifierActualite(cfg,'lot','D-1'));
});

// Cas de recette à horloge contrôlée. Aucun serveur ni fil réel.
function demandeSpecialiste(options={}) {
  const b=scenario(options)
  b.modifier('mission',{id:'m2',sujet:'s2',responsable:'specialiste-1',action:'Analyser'},'a')
  b.reg.s.derniere_ligne='⏳ EN ATTENTE · mission'
  b.ecrire('chats.json',b.reg)
  b.p={id:'analyse',chat:'c',de:'cadre',vers:'specialiste-1',mission:'m2',detail:'Comparer'}
  return b
}
test('4141 · attente du spécialiste, sept réveils, un seul avis au demandeur',async()=>{
  const b=demandeSpecialiste()
  const depart=b.go('envoyer',b.p)
  await b.executer(7);assert.equal(b.tours.length,0)
  await Promise.all([b.executer(17),b.executer(17)])
  assert.deepEqual(b.tours.map(t=>t.threadId),['c'])
  for(const min of [27,37,47,57,67]) await b.executer(min)
  assert.equal(b.tours.filter(t=>t.threadId==='s').length,0)
  assert.match(JSON.stringify(b.go('controle',{},68*minute).alertes),/lecture seule/)
  assert.match(depart.suivi,/non distribuée/)
  assert.equal(b.tours.filter(t=>t.threadId==='c').length,1)
  assert.equal(b.go('boite',{chat:'c'}).filter(x=>x.signal).length,1)
})
test('4141 · alerte à échéance sans réveil, contrôle et point sans écriture',()=>{
  const b=demandeSpecialiste()
  b.cfg.coordination={accuse_min:3}
  b.go('envoyer',b.p)
  const f=path.join(b.etat,'coordination/exemple/registre.json'),avant=fs.readFileSync(f)
  assert.deepEqual(b.go('controle',{},3*minute-1).alertes,[])
  assert.match(JSON.stringify(b.go('controle',{},3*minute).alertes),/non distribuée/)
  assert.match(rendrePoint(point(b.cfg,[],{maintenant:3*minute})),/non distribuée/)
  assert.equal(b.go('lire',{},3*minute).en_attente[0].demarre,false)
  assert.deepEqual(fs.readFileSync(f),avant)
})
test('4141 · lecture seule explicite, même identifiant corrigé et pris une seule fois',async()=>{
  const b=demandeSpecialiste()
  b.go('envoyer',b.p);await b.executer(12)
  assert.throws(()=>b.go('envoyer',{...b.p,lectureSeule:true,detail:'Autre'}))
  assert.throws(()=>b.go('envoyer',{...b.p,interne:true}))
  const p={...b.p,lectureSeule:true}
  b.go('envoyer',p,13*minute);b.go('envoyer',p,13*minute)
  await Promise.all([b.executer(14),b.executer(14)])
  assert.deepEqual(b.tours.map(t=>t.threadId),['c','s'])
  assert.match(b.tours[1].input[0].text,/lecture seule/)
  const lu=()=>b.go('lire',{},15*minute).en_attente
  assert.equal(lu().length,1);assert.equal(lu()[0].demarre,false)
  b.go('recevoir',{chat:'s',id:'analyse'},15*minute)
  assert.equal(lu()[0].demarre,false)
  b.go('traiter',{chat:'s',id:'analyse'},15*minute)
  assert.equal(lu()[0].demarre,true)
  assert.deepEqual(b.go('controle',{},15*minute).alertes,[])
})


test('4141 · GO, pause, dépendance et attente explicite restent protégés',async()=>{
  for(const statut of ['attente_go','bloque','actif']){
    const b=demandeSpecialiste()
    b.reg.s.statut=statut
    if(statut==='actif')b.reg.s.derniere_ligne='⏸ À TOI · ⏳'
    b.ecrire('chats.json',b.reg)
    b.go('envoyer',{...b.p,lectureSeule:true})
    await b.executer(15);await b.executer(70)
    assert.equal(b.tours.length,0)
    assert.match(JSON.stringify(b.go('controle',{},71*minute)),/attente humaine/)
  }
  const b=scenario()
  b.go('envoyer',b.mission)
  for(const op of ['recevoir','traiter','attendre'])b.go(op,{chat:'d',id:'q',detail:'Dépendance déclarée'})
  await b.executer(100)
  assert.deepEqual(b.go('controle',{},100*minute).alertes,[])
  assert.equal(b.tours.length,0)
})
test('4141 · réponse de transport perdue, aucun second envoi ni changement de mandat',async()=>{
  const b=demandeSpecialiste()
  b.reg.s.derniere_ligne='';b.ecrire('chats.json',b.reg)
  b.go('envoyer',b.p)
  let envois=0
  const client={call:async(op,p)=>{
    if(op==='thread/read')return {thread:{status:{type:'idle'},turns:[{status:'completed'}]}}
    if(p.threadId==='s'){envois++;throw Error('réponse indisponible')}
    return {turn:{id:'avis'}}
  }}
  for(const min of [0,11,22,45,87])await distribuer(b.cfg,client,b.api,min*minute)
  assert.equal(envois,1)
  assert.match(JSON.stringify(b.go('controle',{},90*minute)),/envoi incertain/)
  assert.throws(()=>b.go('envoyer',{...b.p,lectureSeule:true}))
  b.go('recevoir',{chat:'s',id:'analyse'},91*minute)
  assert.equal(b.go('boite',{chat:'c'}).length,0)
  assert.deepEqual(b.go('controle',{},91*minute).alertes,[])
})
test('4141 · tour devenu actif avant réservation, aucun essai consommé',async()=>{
  const b=scenario()
  b.go('envoyer',b.mission)
  let n=0
  await distribuer(b.cfg,{call:async op=>{
    assert.equal(op,'thread/read')
    return {thread:{status:{type:++n===1?'idle':'active'}}}
  }},b.api,0)
  assert.equal(n,2)
  assert.equal(b.go('boite',{chat:'d'})[0].envoi,undefined)
  await b.executer(1)
  assert.equal(b.tours.length,1)
})
test('4141 · panne de lecture et mémoire insuffisante visibles, avis sans récursion',async()=>{
  for(const panne of ['lecture','ram']){
    const b=scenario()
    b.go('envoyer',b.mission)
    if(panne==='ram')b.api.ram=()=>1
    const client={call:async()=>{if(panne==='lecture')throw Error('liaison');return {thread:{status:{type:'idle'}}}}}
    for(const n of [10,21,32,63])await distribuer(b.cfg,client,b.api,n*minute)
    assert.equal(b.go('lire').en_attente.length,2)
    assert.equal(b.go('boite',{chat:'c'}).length,0)
    const [avis]=b.go('boite',{chat:'a'})
    assert.equal(avis.source,'q')
    assert.match(avis.detail,panne==='ram'?/mémoire/:/transport/)
    assert.equal(b.go('recevoir',{chat:'a',id:avis.id}).etat,'cloturee')
    assert.throws(()=>b.go('traiter',{chat:'a',id:avis.id}))
    assert.equal(b.go('boite',{chat:'d'})[0].essais,0)
  }
})
test('4141 · un dossier illisible ne masque pas les autres et ne les empêche pas de livrer',async()=>{
  const b=scenario()
  b.go('envoyer',b.mission)
  const dir=path.join(b.etat,'coordination','absent')
  fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'registre.json'),'{')
  assert.match(JSON.stringify(await b.executer(1)),/registre de coordination/)
  assert.equal(b.tours.length,1)
  const vue=resumeCoordination(b.cfg,null,15*minute)
  assert.match(vue.join(' '),/Registre de coordination/)
  assert.match(vue.join(' '),/réception à confirmer/)
})
test('4141 · alerte privée neutre et aucun avis à un tiers',async()=>{
  const b=scenario({prive:true})
  b.reg.s.derniere_ligne='⏳ EN ATTENTE · mission confidentielle · Toi : rien';b.ecrire('chats.json',b.reg)
  b.go('envoyer',{id:'prive',chat:'c',de:'cadre',vers:'specialiste-1',detail:'information privée'})
  await b.executer(20);await b.executer(80)
  assert.equal(b.tours.length,0)
  assert.deepEqual(resumeCoordination(b.cfg),['Mission privée · envoyee'])
})
test('4141 · relais du poste bloqué, perte de réponse et réservation concurrente',async()=>{
  const {relaisPoste,releverRelais}=await import('./coordination.mjs')
  for(const cas of ['normal','perte','occupation','pause']){
    const b=scenario(),local={...b.cfg,hote:'local',etat:path.join(b.etat,'poste')}
    fs.mkdirSync(local.etat)
    const chat={role:'CADRE',workflow:'$dev',hote:'local',statut:'actif',projet:'demo'}
    const ecrire=()=>fs.writeFileSync(path.join(local.etat,'chats.json'),JSON.stringify({l:chat}))
    ecrire()
    let horloge=0,appels=0,lectures=0
    const distant=(id,act,p)=>b.go(act,p,horloge)
    relaisPoste(local,'exemple','lier',{alias:'specialiste-local',chat:'l',par:'c'},b.api,distant)
    b.go('envoyer',{de:'cadre',vers:'specialiste-local',id:'q',chat:'c',detail:'Lire'})
    const client=()=>({call:async op=>{
      if(op==='thread/read'){
        lectures++
        if(cas==='pause'&&lectures>=2){chat.statut='attente_go';ecrire()}
        return {thread:{status:{type:cas==='occupation'&&lectures===2?'active':'idle'}}}
      }
      appels++
      if(cas==='perte')throw Error('coupure')
      return {turn:{id:'tour-local'}}
    }})
    const relever=()=>releverRelais(local,client,b.api,distant,horloge)
    if(cas==='normal')await Promise.all([relever(),relever()])
    else await relever()
    horloge=11*minute
    await b.executer(11)
    assert.match(JSON.stringify(b.go('controle',{},horloge)),/relais poste/)
    if(cas==='normal'){
      assert.equal(b.go('boite',{chat:'l'})[0].envoi.tour,'tour-local')
      b.go('recevoir',{chat:'l',id:'q'},horloge)
      assert.deepEqual(b.go('controle',{},horloge).alertes,[])
    }else{
      horloge=75*minute
      await relever()
    }
    assert.equal(appels,['normal','perte'].includes(cas)?1:0)
  }
})
test('4141 · transfert refusé pour accusé partiel ou tour interrompu',async()=>{
  for(const [status,text] of [['completed','RECU-q2'],['interrupted','RECU-q']]){
    const b=scenario({campagne:true})
    b.go('envoyer',b.mission)
    for(const op of ['recevoir','traiter'])b.go(op,{id:'q',chat:'d'})
    b.modifier('etape',{id:'m1',derniere:'inspecté',prochaine:'contrôle'},'d')
    b.statuts.d='interrupted'
    await b.executer(31);await b.executer(62)
    const client={call:async()=>({thread:{status:{type:'idle'},turns:[{status,items:[{type:'agentMessage',text}]}]}})}
    await distribuer(b.cfg,client,b.api,95*minute)
    assert.equal(b.go('lire').roles['dev-1'],'d')
    assert.match(JSON.stringify(b.go('controle',{},95*minute)),/remplaçant/)
  }
})
test('4141 · un tour ultérieur ne prouve rien sur le tour envoyé',async()=>{
  const b=scenario()
  b.go('envoyer',b.mission)
  await b.executer(0)
  const client={call:async op=>{
    assert.equal(op,'thread/read')
    return {thread:{status:{type:'idle'},turns:[{id:'autre',status:'completed'}]}}
  }}
  await distribuer(b.cfg,client,b.api,25*minute)
  assert.match(JSON.stringify(b.go('controle',{},26*minute)),/rapprocher/)
  assert.equal(b.go('boite',{chat:'d'})[0].essais,0)
})
test('4141 · arrêt entre deux contrôles, aucun GO déduit du silence',async()=>{
  const b=demandeSpecialiste()
  b.go('envoyer',{...b.p,lectureSeule:true})
  let n=0
  const client={call:async op=>{
    assert.equal(op,'thread/read')
    if(++n===2){b.reg.s.statut='attente_go';b.ecrire('chats.json',b.reg)}
    return {thread:{status:{type:'idle'}}}
  }}
  await distribuer(b.cfg,client,b.api,0)
  assert.equal(n,2)
  assert.equal(b.go('boite',{chat:'s'})[0].envoi,undefined)
  await b.executer(31);assert.equal(b.tours.length,0)
})
test('4141 · avis différé si le responsable attend un GO, une seule transmission après sa reprise',async()=>{
  const b=demandeSpecialiste()
  b.reg.c.statut='attente_go';b.ecrire('chats.json',b.reg)
  b.go('envoyer',b.p)
  await b.executer(12);await b.executer(36)
  assert.equal(b.tours.length,0)
  assert.equal(b.go('boite',{chat:'c'}).length,1)
  b.reg.c.statut='actif';b.reg.c.derniere_ligne='⏳ EN ATTENTE · avis · Toi : rien';b.ecrire('chats.json',b.reg)
  await b.executer(45);await b.executer(95)
  assert.deepEqual(b.tours.map(t=>t.threadId),['c'])
  assert.match(b.tours[0].input[0].text,/Aucun GO ni reprise/)
})

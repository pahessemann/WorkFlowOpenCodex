import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID} from 'node:crypto';
import {executer,apiCoordination,lireRegistreChats,issues,listerCampagnes} from './pilote.mjs';
import {coordination} from './coordination.mjs';
import {actionAccueil,vueAccueil} from './accueil460.mjs';
import {servir} from './tableau.mjs';
const api={...apiCoordination(),registre:lireRegistreChats,issues,campagnes:listerCampagnes};
function scenario(){
 const etat=fs.mkdtempSync(path.join(os.tmpdir(),'boite460-'));
 const cfg={etat,hote:'atelier',profil_id:'exemple',modeles:{},projets:{demo:{}},
  accueil460:{visibilite:'detaillee',droits:['choix','go'],mandats:{suivi:{d3:{type:'travail',cible:'demo',revision:3,portee:'Tester le filtre'}}}}};
 const config=path.join(etat,'poste.local.json'),ecrire=()=>fs.writeFileSync(config,JSON.stringify(cfg));ecrire();
 fs.writeFileSync(path.join(etat,'chats.json'),JSON.stringify({cad:{chat_id:'cad',role:'CADRE',statut:'actif',workflow:'$dev',projet:'demo',titre:'MarqueurTest'},prv:{prive:true,role:'DEV',titre:'MasqueTest'}}));
 const co=(a,p={})=>coordination(cfg,'suivi',a,{chat:'cad',...p},api);
 co('projet',{id:'demo',objectif:'Exporter'});
 co('sujet',{id:'export',titre:'Périmètre',revisionAttendue:1});
 co('arbitrage',{id:'d3',sujet:'export',revisionAttendue:2,question:'MarqueurTest',conseil:'B',motif:'Plus précis',go:'Tester le filtre',reponse:'B',
 options:[{code:'A',libelle:'Tout',consequences:'Long'},{code:'B',libelle:'Filtre',consequences:'Court'}]});
 return {cfg,config,ecrire,co}
}
function commande(v,action='choix'){
 const d=v.decisions[0];
 return {action,profil_id:v.profil_id,revision:v.revision,requete:randomUUID(),id:d.id,decision_revision:d.revision,choix:'B'}
}
test('T31 global et decisions partagent une révision, sans insérer de chat libre',()=>{
 const {cfg}=scenario(),before=lireRegistreChats(cfg);
 const v=executer(['global'],cfg),d=executer(['decisions'],cfg);
 assert.equal(v.revision,d.revision);assert.deepEqual(v.decisions,d.decisions);
 assert.equal(v.agents.length,1);assert.deepEqual(lireRegistreChats(cfg),before);
 assert.doesNotMatch(JSON.stringify(v),/MasqueTest/);
});
test('T32 projection distante limitée à la visibilité autorisée',()=>{
 const {cfg}=scenario(),other=scenario().cfg;
 other.profil_id='second';other.accueil460.visibilite='synthetique';
 cfg.accueil460.sources=[{id:'second',maximum:'detaillee'}];
 const v=vueAccueil(cfg,{...api,source:()=>vueAccueil(other,api)});
 assert.equal(v.profils[1].compteurs.decisions,1);assert.equal(v.decisions.length,1);
 cfg.accueil460.visibilite='confidentielle';
 const minimal=vueAccueil(cfg,api,{local:true});
 assert.equal(minimal.profils[0].intervention,true);assert.doesNotMatch(JSON.stringify(minimal),/MarqueurTest|Filtre|demo|MasqueTest/);
});
test('T33 visibilité révoquée ou source indisponible, rien ne survit en cache',async()=>{
 const {cfg}=scenario(),v=vueAccueil(cfg,api);
 cfg.accueil460.visibilite='synthetique';
 await assert.rejects(actionAccueil(cfg,api,commande(v)));
 assert.doesNotMatch(JSON.stringify(vueAccueil(cfg,api)),/MarqueurTest/);
 cfg.accueil460.sources=[{id:'second',maximum:'detaillee'}];
 assert.throws(()=>vueAccueil(cfg,{...api,source:()=>({stale:true})}));
});
test('T34 choix et GO distincts, réception du responsable vérifiée',async()=>{
 const {cfg,co}=scenario();
 const choix=await actionAccueil(cfg,api,commande(vueAccueil(cfg,api)));
 assert.equal(co('lire').revision,3);assert.equal(choix.agent_confirme,false);
 const v=vueAccueil(cfg,api);assert.equal(v.decisions[0].choix,'B');
 const go=await actionAccueil(cfg,api,commande(v,'go'));
 assert.equal(co('lire').revision,4);assert.equal(vueAccueil(cfg,api).decisions.length,0);
 assert.equal(co('boite').length,1);assert.throws(()=>co('recevoir',{chat:'tiers',id:go.message}));
 assert.equal(co('recevoir',{id:go.message}).etat,'cloturee');
 assert.equal(vueAccueil(cfg,api).historique[0].etat,'Accusé reçu');
});
test('T35 révision périmée, double clic et refus de GO hors mandat',async()=>{
 const {cfg,co}=scenario(),c=commande(vueAccueil(cfg,api),'go');
 for(const p of [{choix:'X'},{profil_id:'autre'},{decision_revision:'ancien'}])await assert.rejects(actionAccueil(cfg,api,{...c,...p}));
 const resultat=await Promise.allSettled([actionAccueil(cfg,api,c),actionAccueil(cfg,api,c)]);
 assert.deepEqual(resultat.map(x=>x.status),['fulfilled','rejected']);assert.equal(co('boite').length,1);
 const x=scenario();x.cfg.accueil460.mandats.suivi.d3.type='livraison';
 await assert.rejects(actionAccueil(x.cfg,api,commande(vueAccueil(x.cfg,api),'go')));
});
test('T36 une même décision par HTTP et pilote, contrôle origine, jeton et révision',async t=>{
 const {cfg,config,ecrire}=scenario();
 const s=await servir(cfg,{port:0,fichierConfig:config});t.after(()=>s.fermer());
 const origin='http://127.0.0.1:'+s.port,u=origin+'/api/accueil';
 const headers={'X-Jeton':s.jeton,Origin:origin,'Content-Type':'application/json'};
 const post=(p,h={})=>fetch(u+'/action',{method:'POST',headers:{...headers,...h},body:JSON.stringify(p)});
 assert.equal((await fetch(u)).status,403);
 assert.equal((await fetch(origin+'/api/chats')).status,403);
 const v=await (await fetch(u,{headers})).json(),c=commande(v);
 assert.equal((await post(c,{Origin:'https://example.invalid'})).status,403);
 assert.equal((await post(c,{Origin:'http://localhost:'+s.port})).status,403);
 assert.equal((await post(c,{Origin:'null'})).status,403);
 assert.equal((await fetch(u,{headers:{...headers,Origin:'http://localhost:'+s.port}})).status,403);
 assert.equal((await fetch(u+'/action',{method:'POST',headers:{'X-Jeton':s.jeton,'Content-Type':'application/json'},body:JSON.stringify(c)})).status,403);
 assert.equal((await post(c,{'X-Jeton':'invalide'})).status,403);
 assert.equal((await post(c)).status,200);
 assert.equal((await post(c)).status,409);
 const v2=executer(['global'],cfg);assert.equal(v2.decisions[0].choix,'B');
 cfg.accueil460.visibilite='confidentielle';ecrire();
 assert.equal((await post(commande(v2,'go'))).status,409);
 assert.doesNotMatch(await (await fetch(u,{headers})).text(),/MarqueurTest/);
})

test('T32 le profil impose le plafond de lecture et les objets privés sont masqués',()=>{
 const {cfg}=scenario();
 cfg.visibilite='confidentielle';
 assert.doesNotMatch(JSON.stringify(executer(['global'],cfg)),/MarqueurTest|Filtre|demo/);
 cfg.visibilite='detaillee';cfg.projets.demo.prive=true;
 assert.doesNotMatch(JSON.stringify(executer(['global'],cfg)),/MarqueurTest|Filtre|demo/);
});
test('T36 les ouvertures exigent le service du profil et ne se rejouent pas',async()=>{
 const {cfg}=scenario();let appels=0;
 cfg.accueil460.droits=['libre','personnel','chat'];
 const vue=()=>executer(['global'],cfg);
 assert.deepEqual(vue().droits,[]);
 cfg.services460={ouvrir:async(action,sujet)=>{appels++;return {ok:true,chat_id:action==='chat'?sujet:'fil-'+appels}}};
 const ouvrir=(action,options)=>({action,profil_id:cfg.profil_id,revision:vue().revision,requete:randomUUID(),...options});
 const lancer=p=>actionAccueil(cfg,{...api,effectuer:async(c,x)=>c.services460.ouvrir(x.action,x.id||x.sujet)},p);
 for(const a of ['libre','personnel','chat']){
  const p=ouvrir(a,a==='chat'?{id:'cad'}:{sujet:'Exemple'});
  await assert.rejects(lancer({...p,id:'prv'}));
  assert.equal((await lancer(p)).ok,true);
  await assert.rejects(lancer(p));
 }
 assert.equal(appels,3);
 assert.deepEqual(Object.keys(lireRegistreChats(cfg)),['cad','prv']);
});

function bancOuverture(action='personnel'){
 const {cfg}=scenario(),droits=['personnel','cadreur','libre','chat'];
 cfg.accueil460.droits=droits;
 cfg.services460={ouvrir:()=>{}};
 const p={action,profil_id:cfg.profil_id,revision:vueAccueil(cfg,api).revision,requete:randomUUID(),
  ...(action==='chat'?{id:'cad'}:{sujet:'Sujet confidentiel'})};
 const cible={hote:cfg.hote,profil_id:p.profil_id,action,requete:p.requete};
 const preuve={...cible,ok:true,verifie:true,chat_id:p.id||'fil-1'};
 const appels={effets:0,lectures:0};
 const local={...api,effectuer:async()=>{appels.effets++;return {ok:true,chat_id:preuve.chat_id}}};
 cfg.services460.retrouverOuverture=async x=>{appels.lectures++;assert.deepEqual(x,cible);return preuve};
 const lancer=(options={})=>actionAccueil(cfg,local,{...p,...options});
 const relire=options=>lancer({relecture:true,...options});
 return {cfg,p,preuve,appels,local,lancer,relire,dir:path.join(cfg.etat,'actions-accueil')};
}
test('R7 quatre ouvertures, relecture exacte après changement de vue et contrôle des droits',async()=>{
 for(const a of ['personnel','cadreur','libre','chat']){
  const {cfg,p,lancer,relire,dir,appels}=bancOuverture(a);
  await assert.rejects(relire());
  const r=await lancer();
  assert.deepEqual(r,{ok:true,accuse:true,requete:p.requete,chat_id:p.id||'fil-1'});
  await assert.rejects(lancer());
  cfg.accueil460.libelle='Nouvelle vue';
  const revision=vueAccueil(cfg,api).revision;
  assert.notEqual(revision,p.revision);
  assert.deepEqual(await relire(),{...r,rejeu:true});
  for(const delta of [{revision},{profil_id:'autre'},{requete:randomUUID()},{action:'libre'===a?'personnel':'libre'},
    a==='chat'?{id:'prv'}:{sujet:p.sujet+' '}])await assert.rejects(relire(delta));
  cfg.hote='local';await assert.rejects(relire());cfg.hote='atelier';
  cfg.accueil460.droits=[];await assert.rejects(relire());
  assert.deepEqual(appels,{effets:1,lectures:0});
  assert.equal(fs.readdirSync(dir).length,2);
  for(const f of fs.readdirSync(dir))assert.doesNotMatch(fs.readFileSync(path.join(dir,f),'utf8'),/Sujet confidentiel/);
 }
});
test('R7 panne à la publication du reçu, preuves divergentes, réconciliation sans renvoi',async t=>{
 const {cfg,lancer,relire,dir,appels,preuve}=bancOuverture('chat');
 const lien=fs.linkSync;
 const panne=t.mock.method(fs,'linkSync',(src,dst)=>{
  if(dst.endsWith('.recu.json'))throw Error('panne du stockage');
  return lien(src,dst);
 });
 await assert.rejects(lancer(),/panne du stockage/);
 panne.mock.restore();
 assert.equal(fs.readdirSync(dir).length,1);
 await assert.rejects(lancer());
 const s=cfg.services460,retrouver=s.retrouverOuverture;
 delete s.retrouverOuverture;await assert.rejects(relire());
 for(const delta of [{ok:1},{verifie:1},{chat_id:''},{surplus:true},{hote:'local'},{profil_id:'autre'},{action:'libre'},{requete:randomUUID()},{chat_id:'autre'}]){
  s.retrouverOuverture=async()=>({...preuve,...delta});
  await assert.rejects(relire());
 }
 s.retrouverOuverture=retrouver;
 const r=await relire();
 assert.deepEqual(r,{ok:true,accuse:true,requete:preuve.requete,chat_id:'cad',rejeu:true});
 assert.deepEqual(await relire(),r);
 assert.deepEqual(appels,{effets:1,lectures:1});
});
test('R7 concurrence, réservation unique et aucun écrasement du reçu gagnant',async()=>{
 const {cfg,lancer,relire,local,appels,preuve}=bancOuverture();
 const attente=Promise.withResolvers();
 local.effectuer=async()=>{appels.effets++;return attente.promise};
 const premier=lancer();
 await assert.rejects(lancer());
 const [a,b]=await Promise.all([relire(),relire()]);
 assert.deepEqual(a,b);
 attente.resolve({...preuve,chat_id:'divergent'});
 await assert.rejects(premier);
 assert.deepEqual(await relire(),a);
 assert.equal(appels.effets,1);
 cfg.services460.ouvrir=undefined;await assert.rejects(relire());
});
test('R7 témoin historique, liens physiques et répertoire redirigé refusés',async()=>{
 const {lancer,relire,dir,p,appels}=bancOuverture();
 await lancer();
 const fichiers=fs.readdirSync(dir).map(f=>path.join(dir,f));
 for(const f of fichiers){
  const alias=f+'.alias';
  fs.linkSync(f,alias);
  await assert.rejects(relire());
  fs.unlinkSync(alias);
 }
 const initial=fichiers.find(f=>!f.endsWith('.recu.json'));
 fs.writeFileSync(initial,JSON.stringify({requete:p.requete,etat:'à vérifier'}));
 await assert.rejects(relire());await assert.rejects(lancer());
 assert.deepEqual(appels,{effets:1,lectures:0});
 const autre=bancOuverture();
 fs.symlinkSync(dir,autre.dir,process.platform==='win32'?'junction':'dir');
 await assert.rejects(autre.lancer());await assert.rejects(autre.relire());
 assert.deepEqual(autre.appels,{effets:0,lectures:0});
});
test('R7 effet interrompu, droits révoqués pendant la recherche et reçu altéré',async()=>{
 const {cfg,lancer,relire,dir,local,appels,preuve}=bancOuverture('cadreur');
 local.effectuer=async()=>{appels.effets++;throw Error('réponse perdue')};
 await assert.rejects(lancer(),/réponse perdue/);
 const s=cfg.services460,retrouver=s.retrouverOuverture;
 s.retrouverOuverture=async()=>{cfg.accueil460.droits=[];return preuve};
 await assert.rejects(relire());
 assert.equal(fs.readdirSync(dir).length,1);
 cfg.accueil460.droits=['cadreur'];s.retrouverOuverture=retrouver;
 assert.equal((await relire()).chat_id,preuve.chat_id);
 const f=path.join(dir,fs.readdirSync(dir).find(x=>x.endsWith('.recu.json')));
 const t=JSON.parse(fs.readFileSync(f,'utf8'));
 fs.writeFileSync(f,JSON.stringify({...t,chat_id:'autre'}));
 await assert.rejects(relire());
 assert.deepEqual(appels,{effets:1,lectures:1});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID} from 'node:crypto';
import {servicePrompts,lignePrompt} from './prompts.mjs';
import {exiger,profilPrompt,registre,empreinte} from './prompts-stockage.mjs';
import {crit,lecture,orienter} from './prompts-composition.mjs';
import {transmettre,marqueur,seuil} from './prompts-codex.mjs';
import {migration,repli,migrerSections} from './prompts-migration.mjs';
import {renouveler,canaux} from './usages.mjs';
import {point,titre,executer} from './pilote.mjs';
import {servir} from './tableau.mjs';
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'prompts-'));
const config=()=>({hote:'local',etat:tmp(),codexHome:tmp(),modeles:{},admission:{dev_max:4}});
const sujet={titre:'Diagnostic',but:'Comprendre un arrêt'};
const demande={demande:'Portée ?',choix:['Diagnostic','Options'],conseil:0,motif:'Isoler la cause'};
const notes=Object.fromEntries(crit.map(k=>[k,true]));
const lire=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const ok=assert.ok,eq=assert.deepEqual,refus=assert.throws;
function banc(opts={}){
 const cfg=config(),s=servicePrompts(cfg);let x=s('nouveau',{...sujet,...opts});
 const op=(a,e={})=>x=s(a,{id:x.id,rev:x.rev,...e});
 const pret=()=>op('verifier',{notes,lecture:lecture(x),relecteur:'second'});
 const go=()=>{pret();const cle=s('transmettre',x).validation;op('valider',{go:cle,explicite:true});return cle};
 return {s,op,cfg,pret,go,get x(){return x}};
}
function liaison(){
 const b=banc(),go=b.go(),d=[];
 const accueil={disponible:()=>true,creer:a=>d.push({...a,fil:randomUUID(),marqueur:marqueur(a),lecture:lecture(b.x),reformulation:'Étude uniquement'}),rechercher:()=>d};
 const envoyer=()=>transmettre(b.s,b.x.id,accueil,go);
 return {b,d,accueil,envoyer,go};
}
test('T1.01 citation inerte',()=>{let c=config();eq(executer(['p','point'],c),[]);eq(fs.readdirSync(c.etat),[]);ok(lire('SKILL.md').includes('citation ne déclenche'))});
test('T1.02 alias et principal',()=>{let c=config(),id=randomUUID();fs.writeFileSync(path.join(c.etat,'usages.json'),JSON.stringify({fils:[{id,canal:'prompt'}]}));for(let a of ['p','prompt'])eq(executer([a],c).id,id);refus(()=>executer(['pp'],c))});
test('T1.03 CADRE direct et libre',()=>{eq(titre('CADRE','demo','essai').dossier,'03 Cadrage & prototypes');eq(titre('PROMPT').dossier,'04 Prompts');ok(lire('references/lanceur.md').includes('chat libre'))});
test('T1.04 expertise limitée',()=>{let b=banc({mode:'structure'});let s=b.op('specialiste',{domaine:'analyse',fiche:'Analyses'}).specialistes[0];ok(!s.but&&!s.decisions);ok(lire('references/aide.md').includes('PROMPTEUR'))});
test('T1.05 perso avant profil',()=>{eq(executer(['p','perso'],{get etat(){throw Error()}}).profil,'perso');refus(()=>profilPrompt({...config(),profil_type:'personnel'}))});
test('T1.06 sujet homonyme',()=>{eq(lignePrompt(['nouveau','archiver'])[1].but,'archiver');eq(lignePrompt(['pointx'])[0],'nouveau')});
test('T2.01 homonymes',()=>{let b=banc();assert.notEqual(b.s('nouveau',sujet).id,b.x.id);eq(b.s('point').length,2)});
test('T2.02 coupure avant commit',()=>{let b=banc();refus(()=>registre(profilPrompt(b.cfg),()=>{throw Error()}).sauver({...b.x,but:'autre'},1));eq(b.s('lire',b.x),b.x)});
test('T2.03 conflit de révision',()=>{let b=banc(),old=b.x; b.op('modifier',{but:'premier'});refus(()=>b.s('modifier',{id:old.id,rev:1,but:'second'}));eq(b.s('lire',old).but,'premier')});
test('T2.04 reprise à froid',()=>{let b=banc();b.op('question',demande);b.s('nouveau',sujet);eq(servicePrompts(b.cfg)('lire',b.x).question.choix,demande.choix)});
test('T2.05 traversée et liens',()=>{let b=banc();refus(()=>b.s('lire',{id:'../'}));const rep=path.join(b.cfg.etat,'prompts',randomUUID());fs.symlinkSync(tmp(),rep,'junction');refus(()=>registre({...profilPrompt(b.cfg),base:rep}).tous())});
test('T2.06 versions réversibles',()=>{let b=banc();b.op('favori');b.op('archiver');eq(b.s('point'),[]);b.op('desarchiver');b.op('restaurer',{avant:1});eq(b.x.v,2);ok(b.x.favori);assert.notEqual(b.s('dupliquer',b.x).id,b.x.id)});
test('T3.01 ambiguïté unique',()=>{let b=banc({but:'analis le dep'});b.op('question',demande);refus(()=>b.op('question',demande));eq(b.op('choisir',{index:1}).decisions[0].reponse,'Options')});
test('T3.02 express',()=>{let b=banc();eq(b.x.mode,'express');eq(b.x.questions,0);eq(b.pret().etat,'pret')});
test('T3.03 trois questions',()=>{let b=banc();for(let i=0;i<3;i++){b.op('question',demande);b.op('choisir',{index:0})}ok(b.x.synthese);refus(()=>b.op('question',demande))});
test('T3.04 inconnu transmis',()=>{let b=banc({blocs:{inconnues:'Architecture à étudier'}});ok(b.x.texte.includes('Architecture à étudier'));ok(!b.x.blocs.acquis)});
test('T3.05 GO périmé',()=>{let b=banc(),go=b.go();b.op('modifier',{but:'autre'});refus(()=>b.op('reserver',{go,disponible:true}));eq(b.s('historique',b.x).at(-1).but,sujet.but)});
test('T3.06 arrêt',()=>{let b=banc();b.op('question',demande);ok(b.op('arreter').texte.includes('À étudier'));refus(b.pret)});
test('T4.01 variables',()=>{let {s}=banc();refus(()=>s('utiliser',{id:'idee'}));eq(s('utiliser',{id:'idee',variables:{idee:'une piste'}}).but,'Étudier une piste avec ses contraintes.');eq(s('bibliotheque').rev,0)});
test('T4.02 recherche isolée',()=>{let b=banc();b.s('sauver',{...sujet,rev:0,but:'confidentiel'});eq(servicePrompts({...b.cfg,profil_id:'autre'})('recherche',{q:'confidentiel'}).modeles,[])});
test('T4.03 apprentissage coupé',()=>{let {s}=banc();s('observer',{apprendre:false});eq(s('memoire'),{rev:0,prefs:[]})});
test('T4.04 contradiction',()=>{let {s}=banc();let p;for(let i=0;i<4;i++){p=s('observer',{rev:i,cle:'langue',source:'s'+i,valeur:i===3?'anglais':'français'}).prefs[0];if(i===2)ok(p.active)}eq(p.etat,'a_revoir');ok(!p.active)});
test('T4.05 permissions',()=>{let {s}=banc();refus(()=>s('observer',{rev:0,cle:'permission',valeur:'GO',source:'ab'}))});
test('T4.06 fusion et promotion',()=>{let {s}=banc(),a=s('sauver',{...sujet,rev:0}).modeles[0],c=s('sauver',{...sujet,but:'autre',rev:1}).modeles[1];refus(()=>s('promotion',{id:a.id,extrait:'autre'}));s('fusion',{id:a.id,source:c.id,rev:2,confirmer:true,but:'fusion'});eq(s('restaurer-modele',{rev:3,id:c.id,avant:2}).modeles[1].but,'autre')});
test('T5.01 plafond spécialistes',()=>{let b=banc();const a=domaine=>b.op('specialiste',{domaine,fiche:'Étudier'});refus(()=>a('ui'));b.op('modifier',{mode:'structure'});['ui','analyse','tests'].forEach(a);refus(()=>a('visuel'))});
test('T5.02 indisponibilité',()=>{refus(()=>orienter('ui',{sonnet:'fable'}));eq(orienter('ui',{relais:{sonnet:['sol']},sol:'secours'}),'secours')});
test('T5.03 analyse mal comprise',()=>{let b=banc({risque:true});eq(b.op('verifier',{notes,relecteur:'autre',lecture:{...lecture(b.x),autorisations:'modifier'}}).etat,'bloque');refus(()=>b.s('transmettre',b.x))});
test('T5.04 deux corrections',()=>{let b=banc();for(let i=0;i<3;i++){b.op('verifier',{notes:{}});if(i<2)b.op('corriger')}refus(()=>b.op('corriger'))});
test('T5.05 fournisseur externe',()=>{let b=banc({role:'EXTERNE'});refus(b.go);eq(b.s('transmettre',b.x).modele,'manuel')});
test('T5.06 expert repris',()=>{let b=banc({mode:'structure'});for(let i=0;i<2;i++)b.op('specialiste',{domaine:'ui',fiche:'Relire'});eq(b.x.specialistes.length,1);const e={mission:b.x.specialistes[0].id,resultat:'clair',verifie:true};b.op('resultat',e);refus(()=>b.op('resultat',e))});
test('T6.01 avant validation',()=>{let b=banc();b.pret();refus(()=>b.op('valider',{go:'oui'}));ok(!b.x.envoi)});
test('T6.02 double GO',async()=>{let l=liaison();let r=await l.envoyer();eq(r.etat,'confirme');eq((await l.envoyer()).etat,'confirme');eq(l.d.length,1);ok(l.d[0].neuf);ok(l.d[0].prompt.includes('Aucun code'))});
test('T6.03 perte après ouverture',async()=>{let l=liaison(),c=l.accueil.creer;l.accueil.creer=a=>{c(a);throw Error()};await assert.rejects(l.envoyer);eq((await l.envoyer()).etat,'confirme');eq(l.d.length,1)});
test('T6.04 mauvais reçu',async()=>{let l=liaison();l.accueil.rechercher=()=>[{...l.d[0],hote:'ailleurs'}];await assert.rejects(l.envoyer);eq(l.b.s('lire',l.b.x).etat,'en_attente')});
test('T6.05 divergence',async()=>{let l=liaison();l.accueil.rechercher=()=>[{...l.d[0],lecture:{}}];let x=await l.envoyer();eq(x.etat,'divergence');l.b.s('clarifier',{...x.envoi,rev:x.rev});l.accueil.rechercher=()=>l.d;eq((await l.envoyer()).etat,'confirme');eq(l.d.length,1)});
test('T6.06 seuils',()=>{eq([50,70,85].map(pct=>seuil({pct,stable:true,fiable:true})),['consolider','preparer','renouveler']);eq(seuil({pct:99,jalon:true}),'consolider');eq(seuil({pct:90,fiable:true}),'preparer')});
test('T6.07 reprise pendant envoi',async()=>{const l=liaison();l.accueil.rechercher=()=>[];const a=await l.envoyer();eq(servicePrompts(l.b.cfg)('synthese',l.b.x).requete,a.requete);eq(l.d.length,1)});
test('T6.08 indisponible',async()=>{let l=liaison();l.accueil.disponible=()=>false;await assert.rejects(l.envoyer);eq(l.d.length,0)});
test('T7.01 concordance du point',()=>{let b=banc();b.op('question',demande);const p=point(b.cfg);eq(p.prompts,b.s('point'));ok(p.rendu.includes('Diagnostic'));b.op('pause');ok(!point(b.cfg).prompts?.length)});
test('T7.02 archive manuelle',()=>{const b=banc();b.pret();const a=servicePrompts(b.cfg,false,new Set([b.x.auteur]));eq(a('point',{archives:true}),[]);eq(b.s('point').length,1)});
test('T7.03 espaces',()=>{const b=banc();b.op('favori');const a=servicePrompts({...b.cfg,profil_id:'second'});eq(a('point',{favoris:true}),[]);refus(()=>a('historique',b.x))});
test('T7.04 tableau local et session',async()=>{let c=config(),f=path.join(c.etat,'cfg.json');fs.writeFileSync(f,JSON.stringify(c));let srv=await servir(c,{port:0,fichierConfig:f});try{
 const origin=new URL(srv.url).origin;
 const res=await fetch(origin+'/accueil/prompts.html');eq(res.status,200);ok((await res.text()).includes('focus-visible'));
 const post=token=>fetch(origin+'/api/prompts',{method:'POST',headers:{origin,'content-type':'application/json','x-jeton':token},body:JSON.stringify({op:'point'})});
 eq((await post('invalide')).status,403);eq((await post(srv.jeton)).status,200);
 const entree=(url,cle)=>fetch(origin+'/api/prompts/'+url,{method:'POST',headers:{origin,'x-jeton':cle}});
 const {billet}=await (await entree('billet',srv.jeton)).json();
 const {cle}=await (await entree('ouvrir',billet)).json();eq((await entree('ouvrir',billet)).status,403);eq((await post(cle)).status,200)
}finally{await srv.fermer()}});
test('T7.05 atelier indisponible',()=>{const b=banc();b.pret();const p=point({...b.cfg,registre_distant:true,atelier_simule:path.join(b.cfg.etat,'inconnu')});ok(p.rendu.toLowerCase().includes('indisponible'));eq(p.prompts.length,1)});
test('T7.06 lecture sans écriture',()=>{let c=config();eq(servicePrompts(c)('point'),[]);eq(fs.readdirSync(c.etat),[])});
const sections=()=>['00 Accueil','04 Relais & maintenance','05 Perso','99 Archives'].map((name,i)=>({name,sectionId:String(i),itemKeys:['x'+i]}));
async function migrer(){
 let v=sections(),j;
 const app=async(op,a)=>{
   if(op==='list_threads')return {sections:v};
   if(op==='create_sidebar_section')v.push({sectionId:'p',name:a.name,itemKeys:[]});
   if(op==='rename_sidebar_section')v.find(x=>x.sectionId===a.sectionId).name=a.name;
   if(op==='reorder_sidebar_sections')v=a.sectionIds.map(i=>v.find(x=>x.sectionId===i));
 };
 const go=()=>migrerSections(app,()=>j,x=>{j=structuredClone(x)});
 await go();await go();return {v,j};
}
test('T8.01 ordre et identités',async()=>{let {v}=await migrer();eq(v.map(x=>x.sectionId),['0','p','1','2','3']);eq(v[3].name,'06 Perso');eq(v[2].name,'05 Relais & maintenance')});
test('T8.02 collisions et coupure',()=>{const v=sections();refus(()=>migration([...v,{sectionId:'z',name:'04 Prompts'}]));const p=migration(v);v[2].name=p.args.name;eq(migration(v,p.journal).args.sectionId,'1')});
function usage(){
 const fils=canaux.slice(0,4).map((canal,i)=>({id:randomUUID(),canal,hostId:i===3?'atelier':'local',model:'m',sectionId:'s',title:canal}));
 let r={fils,historique:[]};
 const api={version:'4.10.0',charger:()=>structuredClone(r),sauver:y=>r=structuredClone(y),consigne:x=>x.canal};
 const op=(a,e)=>renouveler(api,a,e);op('ajouter-prompt',{sectionId:'p',model:'m'});return {op,api};
}
test('T8.03 cinquième canal sans prédécesseur',()=>{let {op}=usage(),x=op().fils[4];eq(x.id,null);
 let e={...x,ancien:null,libre:true,termine:true,role:'PROMPT',version:'4.10.0',nouveau:randomUUID()};
 op('reserve',e);op('identifier',e);op('confirmer',e);eq(op().fils[4].action,'conforme');eq(op('ajouter-prompt',{}).fils.length,5)});
test('T8.04 canal occupé',()=>{let {op}=usage(),x=op().fils[1];refus(()=>op('reserve',{...x,ancien:x.id,libre:false}));eq(op().fils[1].action,'creer')});
test('T8.05 cohérence des versions',()=>{const {version}=executer(['version']);eq(JSON.parse(lire('evals/evals.json')).version,version);for(const n of ['SKILL.md','docs/fiche/fiche.html','CHANGELOG.md'])ok(lire(n).includes(version))});
test('T8.06 retour au classement et conservation',async()=>{const {v,j}=await migrer();const r=repli(j,v);eq(r.slice(0,4),sections());eq(r[4].sectionId,'p')});
test('T8.08 doublon et manquant',()=>{let {api}=usage(),r=api.charger();r.fils[4].id=r.fils[2].id;refus(()=>renouveler({...api,charger:()=>r}));r.fils.pop();ok(!renouveler({...api,charger:()=>r}).termine)});

import {liaisonAccueil} from './prompts-codex.mjs';
import {clearPreparer,clearRattacher} from './pilote.mjs';
test('ACCUEIL vérifie les deux reçus, même si les champs littéraux sont exacts',async()=>{
 const b=banc(),go=b.go();let appel,fil,demande;
 const adapter=liaisonAccueil(async(op,args)=>{eq(op,'create_thread');appel=args;return {id:'fictif'}},
 async offre=>({...offre,titre:'Diagnostic',autorise:true,target:{type:'projectless'},inscrire:(id,r)=>{fil=id;demande=r}}),
 async()=>[{...b.s('lire',b.x).envoi,fil,requete:demande,entree:appel.prompt,termine:true,lecture:lecture(b.x),reformulation:'Je vais développer.'}],async()=>false);
 eq((await transmettre(b.s,b.x.id,adapter,go)).etat,'divergence');eq(fil,'fictif');
});
test('Renouveler le principal pendant un envoi conserve la mission',async()=>{
 const l=liaison();l.accueil.rechercher=()=>[];const {requete}=await l.envoyer();
 const {cfg}=l.b,ancien=randomUUID(),nouveau=randomUUID(),f=n=>path.join(cfg.etat,n+'.json');
 fs.writeFileSync(f('usages'),JSON.stringify({fils:[{canal:'prompt',id:ancien}],historique:[]}));
 fs.writeFileSync(f('chats'),JSON.stringify({[ancien]:{chat_id:ancien,role:'PROMPT',hote:'local',statut:'actif',objet:'workflow'}}));
 clearPreparer(cfg,ancien,nouveau);clearRattacher(cfg,ancien,nouveau);
 const s=servicePrompts(cfg);eq(s('principal').id,nouveau);eq(s('synthese',l.b.x).requete,requete);
});
test('Sans visibilité détaillée le tableau ne révèle aucun sujet',async()=>{
 let c={...config(),profils_actifs:true,visibilite:'confidentielle'};
 const srv=await servir(c,{port:0});try{
   const origin=new URL(srv.url).origin;
   eq((await fetch(origin+'/api/prompts/billet',{method:'POST',headers:{origin,'x-jeton':srv.jeton}})).status,403);
 }finally{await srv.fermer()}
});

import {accueilCodex,analyserReponse} from './prompts-accueil.mjs';
function application(role='CADRE'){
 const b=banc({role,hote:'local'}),go=b.go(),d={crees:0,relances:0,tour:'tour1',sens:true,lu:lecture(b.x),valide:true};
 const route=a=>({...a,autorise:true,titre:'Essai',target:{type:'projectless'},hostId:'local',
   inscrire:id=>{d.inscrit=id},verifierFil:id=>id===d.inscrit&&d.valide});
 const app=async(op,a)=>{
   if(op==='create_thread'){d.crees++;d.appel=a;return {threadId:'fil1'}}
   eq(a.threadId,'fil1');eq(a.hostId,'local');
   if(op==='send_message_to_thread'){d.relances++;eq(a.model,d.appel.model);return {}}
   eq(op,'read_thread');if(d.perdu)throw Error('interruption');
   const {model,prompt,title}=d.appel;
   const thread={id:'fil1',model,preview:prompt,title,hostId:'local',status:{type:'idle'},...d.override};
   const tour={id:d.tour,status:'completed',startedAt:1,items:[{type:'agentMessage',text:'Analyse seule\n'+JSON.stringify(d.lu)}]};
   return {thread,turns:[tour,{...tour,id:'precedent',startedAt:999,items:[]}]};
 };
 d.b=b;d.lire=()=>b.s('lire',b.x);
 d.envoyer=()=>transmettre(servicePrompts(b.cfg),b.x.id,accueilCodex(app,route,()=>d.sens),go);
 return d;
}
test('ACCUEIL retrouve le fil après interruption et confirme un autre rôle sans trier les horloges',async()=>{
 const d=application('DEV');d.perdu=true;await assert.rejects(d.envoyer(),/interruption/);
 eq(d.lire().envoi.fil,'fil1');ok(d.appel.prompt.includes('exactement DEV'));d.perdu=false;
 eq((await d.envoyer()).etat,'confirme');eq(d.crees,1);eq(d.relances,0);
});
for(const cause of ['suffixe','marqueur'])test('ACCUEIL exige un nouveau tour pour '+cause,async()=>{
 const d=application();d.override={status:{type:'active'}};eq((await d.envoyer()).etat,'incertain');
 d.override={};if(cause==='suffixe')d.lu.destinataire+=' · local';else d.lu.prompt=marqueur(d.lire().envoi);
 eq((await d.envoyer()).etat,'en_attente');eq(d.relances,1);
 eq((await d.envoyer()).etat,'en_attente');eq(d.relances,1);
 d.tour='tour2';d.lu=lecture(d.b.x);eq((await d.envoyer()).etat,'confirme');
 eq((await d.envoyer()).etat,'confirme');eq(d.crees,1);eq(d.relances,1);
});
test('ACCUEIL ne corrige jamais le sens, le périmètre, un autre hôte ou un marqueur inconnu',async()=>{
 for(const delta of [{destinataire:'CADRE · atelier'},{destinataire:'DEV'},{prompt:'inconnu'},{destinataire:'CADRE · local',perimetre:'Autre'},null]){
  const d=application();Object.assign(d.lu,delta||{destinataire:'CADRE · local'});d.sens=!!delta;
  eq((await d.envoyer()).etat,'divergence');eq(d.relances,0);
 }
});
test('ACCUEIL refuse une seconde clarification, une substitution de fil et les réponses ambiguës',async()=>{
 const d=application();d.lu.destinataire+=' · local';await d.envoyer();d.tour='tour2';
 eq((await d.envoyer()).etat,'divergence');eq(d.relances,1);d.valide=false;await assert.rejects(d.envoyer());
 d.valide=true;d.override={hostId:'autre'};await assert.rejects(d.envoyer());eq(d.crees,1);
 eq(analyserReponse('Résumé\n{} {}'),{});eq(analyserReponse('Résumé\n{} suite'),{});eq(analyserReponse('{}'),{});
});

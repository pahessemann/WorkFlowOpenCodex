import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {diagnostic as diag,regrouper,reprendre,finaliser,anomalieTardive} from './fin411.mjs'
import {essai,modifierCampagne,changerStatutCampagne,lireCampagne,statutIssue,executer,admissibilite} from './pilote.mjs'
import {conduire,controlerArchives} from './conduite411.mjs'
import {autoriser} from './cadrage411.mjs'

const action=(x,a)=>assert.equal(diag(x).action,a)
const fin=x=>finaliser({mission:'demo',revision:1,attendue:1,version:'v',disponible:true,verifie:true,...x})
const m={id:'m',source:'cadre',profil:'courant',revision:1,cible:'demo',responsable:'auto',permissions:['reprendre','clore'],expire:Date.now()+600000,version:'v'}
const reprise={ancien:'old',successeur:'auto',ancienArrete:true,exclusif:true,revision:1,effet:'absent',mandat:'m',cible:'demo',profil:'courant',version:'v'}
const etat=()=>({revision:1,proprietaire:'old'})
const livraison={miseEnService:true,cibles:[{id:'a',version:'v',verifie:true},{id:'b'}]}
const historique=[{version:'v',le:1}]
function banc(auto=true){
  const etat=fs.mkdtempSync(join(tmpdir(),'fin-'))
  const c={id:'demo',statut:'en_cours',projet:'exemple',items:[{linear_id:'TEST-1',statut:'recette',nature:'livrable'}],
    fin411:{automatique:auto,revision:1,attendue:1,responsable:'auto',version:'v'}}
  fs.mkdirSync(join(etat,'campagnes'))
  fs.writeFileSync(join(etat,'campagnes','demo.json'),JSON.stringify(c))
  return {etat,hote:'local',conduite411:{mandats:{demo:m},mesures:true}}
}
function terminer(cfg){
 const f=join(cfg.etat,'preuve.json')
 fs.writeFileSync(f,JSON.stringify({issue:'TEST-1',criteres:[{critere:'texte',controle:'différence',resultat:'ok',preuve:'lecture'}]}))
 return statutIssue(cfg,'demo','TEST-1','close',f)
}
test("7 · T01 · Contrôle local visant un fichier renommé",()=>{
  action({local:true,reversible:true,effet:'absent'},'corriger sur place')
})
test("7 · T02 · Attente d'un choix explicite",()=>{
  assert.equal(diag({attenteHumaine:true}).incident,false)
})
test("7 · T03 · Deux réveils attendus sans nouvelle observation",()=>{
  action({reveilsManques:2},'suivi périmé')
})
test("7 · T04 · Tous les observateurs déconnectés puis retour d'un hôte",()=>{
  assert.equal(diag({collecteInterrompue:true,observeLe:42}).observeLe,42); action({retabli:true},'contrôler le résultat')
})
test("7 · T05 · Calcul actif sans message depuis plus de 30 minutes",()=>{
  action({actif:true,ageMinutes:40},'observer')
})
test("7 · T06 · Demande sans accusé aux seuils de 10 et 20 minutes",()=>{
  action({ageMinutes:10},'rechercher le reçu'); action({ageMinutes:20},'examiner le renvoi')
})
test("7 · T07 · Huit demandes dépendent du même service en panne",()=>{
  assert.equal(regrouper(Array(8).fill({cause:'panne',causeCommune:true}))[0].nombre,8)
})
test("7 · T08 · Deux profils signalent un symptôme similaire",()=>{
  assert.equal(regrouper(['a','b'].map(profil=>({profil,cause:'x',causeCommune:true}))).length,2)
})
test("7 · T09 · Écriture réussie et réponse perdue",()=>{
  action({effet:'confirme'},'rattacher le reçu')
})
test("7 · T10 · Cible illisible après écriture ou effet partiel",()=>{
  for(const effet of ['partiel','inconnu'])action({effet},'relire la cible')
})
test("7 · T11 · Troisième échec métier puis changement de modèle, dans les deux modes",()=>{
  for(const workflow_autonome of [true,false]){const c={...banc(),workflow_autonome}; for(const id of ['a','b','b','c','d'])essai(c,'demo','TEST-1','echec',id); const t=lireCampagne(c,'demo').items[0]; assert.equal(t.attempts,3); assert.equal(t.statut,'bloquee'); assert.equal(admissibilite(c,{},t,{}).ok,false)}
})
test("7 · T12 · Deux récupérations de transport échouent pendant une issue",()=>{
  action({reprises:2,essais:1},'examiner la liaison')
})
test("7 · T13 · Attente du demandeur expirée, opération toujours active",()=>{
  action({actif:true,ageMinutes:120},'observer')
})
test("7 · T14 · Modèle verrouillé indisponible et hôte saturé",()=>{
  action({sature:true,verrouIndisponible:true},'attendre une capacité')
})
test("7 · T15 · Deux réveils concurrents tentent de reprendre une mission",()=>{
  const e=etat(); assert.equal(reprendre(e,reprise,m),2); assert.throws(()=>reprendre(e,reprise,m))
})
test("7 · T16 · Successeur prêt mais processus de l'ancien agent encore actif",()=>{
  assert.throws(()=>reprendre(etat(),{...reprise,ancienArrete:false},m))
})
test("7 · T17 · Défaut technique local résolu par le DEV",()=>{
  assert.equal(diag({resultatVerifie:true}).incident,false)
})
test("7 · T18 · Décision métier absente à l'origine de trois attentes",()=>{
  assert.equal(diag({decisionManquante:true}).responsable,'CADRE')
})
test("7 · T19 · Même cause signalée sur cinq passages consécutifs",()=>{
  const x={causeCommune:true}; let d=diag(x); for(let i=0; i<5; i++){d=diag(x,d); assert.equal(d.signaler,false)}
})
test("7 · T20 · Dernier état vert mais collecte interrompue",()=>{
  action({resultatVerifie:true,collecteInterrompue:true},'suivi périmé')
})
test("7 · T21 · Retour de la connexion mais mission toujours sans résultat",()=>{
  action({retabli:true,resultatVerifie:false},'contrôler le résultat')
})
test("7 · T22 · Service rétabli avec une demande toujours en échec",()=>{
  action({retabli:true,effet:'inconnu'},'relire la cible')
})
test("7 · T23 · Tâche triviale corrigée dans le tour",()=>{
  assert.equal(diag({local:true,reversible:true,effet:'absent'}).signaler,false)
})
test("7 · T24 · Incident suivi avec texte sensible dans une sortie",()=>{
  assert.ok(!JSON.stringify(diag({cause:'privé',texte:'privé'})).includes('privé'))
})
test("7 · T25 · Pause humaine ou archivage manuel pendant une coupure",()=>{
  for(const x of [{pause:true},{archive:true}])action(x,'suspendre')
})
test("7 · T26 · Deux horloges décalées, réception des événements en désordre",()=>{
  action({ageMinutes:-200,actif:true},'observer')
})
test("7 · T27 · Révocation du mandat après diagnostic et avant nouvel essai",()=>{
  assert.throws(()=>reprendre(etat(),reprise,{...m,revoque:true}))
})
test("7 · T28 · Retour distant incomplet après interruption d'une session",()=>{
  action({retourIncomplet:true},'relire la cible')
})
test("8 · T01 · Faute corrigée dans un fichier hors suivi",()=>{
  assert.ok(fin({}).cloturable)
})
test("8 · T02 · Correction d'une ligne susceptible d'activer une livraison",()=>{
  assert.ok(!autoriser(m,{...reprise,agent:'auto',action:'clore',indirects:['installer']}).autorise)
})
test("8 · T03 · Dossier de préparation livré, installation hors périmètre",()=>{
  assert.ok(fin({miseEnService:false}).cloturable)
})
test("8 · T04 · Mission de livraison suspendue après préparation",()=>{
  assert.ok(!fin({...livraison,pause:true}).cloturable)
})
test("8 · T05 · Critère obligatoire non vérifié malgré tous les autres au vert",()=>{
  const c=banc(); assert.throws(()=>changerStatutCampagne(c,'demo','close')); assert.equal(lireCampagne(c,'demo').statut,'en_cours')
})
test("8 · T06 · Révision modifiée entre vérification et enregistrement",()=>{
  assert.ok(!fin({attendue:2}).cloturable)
})
test("8 · T07 · Fusion qui déploierait au-delà du mandat",()=>{
  assert.ok(!autoriser({...m,permissions:['fusion']},{...reprise,agent:'auto',action:'fusion',indirects:['installer']}).autorise)
})
test("8 · T08 · Modification voisine dans le même dépôt",()=>{
  assert.ok(fin({modificationsLocales:true}).proteger)
})
test("8 · T09 · Version prête et accord requis, trois passages du suivi puis changement de cible",()=>{
  const r=fin(livraison); assert.ok(r.rappel); assert.equal(fin({...livraison,dernierRappel:r.rappel}).rappel,null); assert.notEqual(fin({...livraison,cibles:[{id:'c'}]}).rappel,r.rappel)
})
test("8 · T10 · Installation confirmée mais version précédente toujours servie",()=>{
  assert.ok(!fin({...livraison,accord:true,cibles:[{id:'a',version:'ancienne',verifie:true}]}).verifie)
})
test("8 · T11 · Document disponible uniquement depuis un emplacement temporaire",()=>{
  assert.ok(!fin({disponible:false,unique:true}).cloturable)
})
test("8 · T12 · Sauvegarde différée permise et contrôle à J+7",()=>{
  const r=fin({copieExigee:true,differeeAutorisee:true}); assert.ok(r.cloturable&&r.proteger)
})
test("8 · T13 · Dernière tâche intégrée et test transversal obligatoire manquant",()=>{
  const c=banc(); modifierCampagne(c,'demo',x=>{x.fin411.transversal=false}); assert.equal(terminer(c).fin.cloturable,false); assert.throws(()=>changerStatutCampagne(c,'demo','close'))
})
test("8 · T14 · Dernière obligation satisfaite et autre tâche indépendante active",()=>{
  const c=banc(); assert.ok(terminer(c).fin.cloturee); assert.equal(lireCampagne(c,'demo').statut,'close'); assert.equal(executer(['stats'],c).groupes.length,1)
})
test("8 · T15 · Deux responsables reçoivent le même événement de fin",()=>{
  const c=banc(false); terminer(c); assert.equal(changerStatutCampagne(c,'demo','close').deja,false); assert.equal(changerStatutCampagne(c,'demo','close').deja,true)
})
test("8 · T16 · Coupure après confirmation distante avant enregistrement local",()=>{
  assert.ok(!fin({formaliteObligatoire:true}).cloturable); assert.ok(fin({formaliteObligatoire:true,recu:true}).cloturable)
})
test("8 · T17 · Livraison contrôlée sur une cible sur deux",()=>{
  assert.deepEqual(fin(livraison).attente,['b'])
})
test("8 · T18 · Utilisateur revenant sur une décision de mise en service",()=>{
  assert.equal(fin(livraison).rappel,fin(livraison).rappel)
})
test("8 · T19 · Agent encore occupé et preuve partagée",()=>{
  assert.equal(fin({remis:true,actif:true,partage:true}).archivable,false)
})
test("8 · T20 · Fil archivé manuellement avant la fin",()=>{
  assert.equal(fin({remis:true,archive:true}).archivable,false)
})
test("8 · T21 · Preuve manquante à J+7 après remise réussie",()=>{
  const c=banc(); terminer(c); const x=lireCampagne(c,'demo'); fs.writeFileSync(join(c.etat,'preuves411',x.items[0].preuve411.id+'.gz'),'altération'); assert.equal(controlerArchives(c,x,x.items,Date.now()+8*86400000).resultats[0].ok,false); assert.equal(x.statut,'close')
})
test("8 · T22 · Défaut initial avéré après clôture",()=>{
  const r=anomalieTardive(historique,{version:'v',initial:true,le:2}); assert.equal(r[1].motif,'rectification'); assert.equal(historique.length,1)
})
test("8 · T23 · Événements réordonnés sur deux hôtes aux horloges décalées",()=>{
  assert.ok(!fin({attendue:2,revision:1}).cloturable)
})
test("8 · T24 · Observation silencieuse sur corrections locales et livraisons suivies",()=>{
  assert.equal(executer(['stats'],banc()).silencieux,true)
})
test("8 · T25 · Pause reçue après la dernière recette et avant la clôture automatique",()=>{
  const c=banc(); modifierCampagne(c,'demo',x=>{x.statut='en_pause'}); assert.throws(()=>terminer(c)); assert.throws(()=>changerStatutCampagne(c,'demo','close'))
})
test("8 · T26 · Mandat accordé puis révoqué avant le premier effet externe",()=>{
  const c=banc(); c.conduite411.mandats.demo={...m,revoque:true}; assert.ok(!terminer(c).fin.cloturee); assert.equal(lireCampagne(c,'demo').statut,'en_cours')
})
test("8 · T27 · Échec sur la seconde cible avec retour arrière autorisé sur celle-ci",()=>{
  assert.ok(!fin({...livraison,accord:true,installationCommencee:true}).cloturable); assert.deepEqual(fin(livraison).attente,['b'])
})
test("8 · T28 · Reprise après arrêt entre remise et archivage avec un service externe inaccessible",()=>{
  const r=fin({remis:true,incertain:true}); assert.ok(!r.archivable&&!r.cloturable)
})

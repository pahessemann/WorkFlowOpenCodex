import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readdirSync,existsSync,symlinkSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {composer,validerContrat,lancer,statutIssue,changerStatutCampagne,essai,lireCampagne,ouvrir} from './pilote.mjs'
import {conduire} from './conduite411.mjs'
import {conditionsCampagne} from './fin411.mjs'
function banc(){
  const etat=mkdtempSync(join(tmpdir(),'parcours-'))
  const mandat={id:'go',source:'cadre',profil:'courant',revision:2,cible:'demo',responsable:'auto',permissions:['realiser','clore','reprendre'],expire:Date.now()+600000,version:'v'}
  const mission={fin:{automatique:true},qualite:{'DEV-1':{auteur:'dev',cible:'x',criteres:[{id:'critere'}]}}}
  const cfg={etat,hote:'local',conduite411:{mandats:{demo:mandat},missions:{demo:mission}}}
  composer(cfg,{nom:'demo',projet:'exemple',ids:['DEV-1']})
  writeFileSync(join(etat,'campagnes','demo.contrat.md'),'Exemple isolé')
  validerContrat(cfg,'demo')
  lancer(cfg,'demo')
  const f=join(etat,'matrice.json')
  const preuve={issue:'DEV-1',criteres:[{critere:'texte',controle:'lecture',resultat:'ok'}],observations:[
    {id:'critere',version:'v',cible:'x',controle:'diff',agent:'dev',resultat:'ok',preuve:'lecture'}]}
  const finir=(x=preuve)=>{writeFileSync(f,JSON.stringify(x));return statutIssue(cfg,'demo','DEV-1','close',f)}
  return {cfg,mission,mandat,preuve,finir,lire:()=>lireCampagne(cfg,'demo')}
}
test('Contrat de bout en bout, qualité obligatoire et clôture immédiate',()=>{
 const {finir,lire,preuve}=banc()
 assert.throws(()=>finir({...preuve,observations:[]}),/obligatoires/)
 assert.equal(lire().statut,'en_cours')
 assert.equal(finir().fin.cloturee,true)
 const c=lire()
 assert.equal(c.statut,'close');assert.equal(c.items[0].preuve411.version,'v')
})
test('Révocation entre contrôle et clôture, y compris par la voie manuelle',()=>{
 const {finir,lire,mandat,cfg}=banc()
 mandat.revoque=true
 assert.throws(()=>ouvrir(cfg,'demo','DEV-1',{aBlanc:true}),/mandat/)
 assert.ok(!finir().fin.cloturable)
 assert.throws(()=>changerStatutCampagne(cfg,'demo','close'))
 assert.equal(lire().statut,'en_cours')
})
test('Reprise documentée, historique des essais et décision à usage unique',()=>{
 const {cfg,lire}=banc()
 const echouer=()=>{for(let i=0;i<3;i++)essai(cfg,'demo','DEV-1','echec')}
 const reprendre=()=>essai(cfg,'demo','DEV-1','reprise')
 echouer()
 assert.throws(reprendre)
 cfg.conduite411.reprises={demo:{'DEV-1':{agent:'auto',version:'v',revision:2,mandat:'go',cause:'contrat',ancienne:'locale',methode:'isolée',decision:'D1'}}}
 assert.equal(reprendre().cycles,1)
 echouer();assert.throws(reprendre)
 assert.equal(lire().items[0].cycles411[0].essais,3)
})
test('Une observation de cible périmée ne débloque pas la remise',()=>{
 const {cfg,mission,lire}=banc(),c=lire()
 c.fin411.miseEnService=true
 c.fin411.cibles=mission.fin.cibles=[{id:'x'}]
 mission.constat={revision:1,version:'v',cibles:[{id:'x',version:'v',verifie:true}]}
 assert.ok(!conditionsCampagne(cfg,c,[]).cloturable)
 mission.constat.revision=2
 assert.ok(conditionsCampagne(cfg,c,[]).cloturable)
})
test('Un avis simple ne crée aucun fichier et ne lit aucun profil voisin',()=>{
 const etat=mkdtempSync(join(tmpdir(),'express-'))
 const r=conduire({etat},'cadrer',{demande:'corriger le texte',cible:'fichier',sources:[{profil:'autre',autorisee:true}]})
 assert.equal(r.parcours,'direct');assert.deepEqual(r.references,[]);assert.deepEqual(readdirSync(etat),[])
})

test('Destination distincte du registre et contrôle de la preuve à la clôture',()=>{
  const {cfg,finir,lire}=banc()
  const racine=mkdtempSync(join(tmpdir(),'stockage-'))
  cfg.conduite411.stockage={racine,profil:'courant'}
  cfg.conduite411.mesures=true
  assert.ok(finir().fin.cloturee)
  const c=lire()
  assert.ok(conditionsCampagne(cfg,c,c.items).cloturable)
  const dossiers=readdirSync(racine)
  assert.equal(dossiers.length,1)
  for(const cle of ['mesures','preuves411']){
    assert.ok(existsSync(join(racine,dossiers[0],cle)))
    assert.ok(!existsSync(join(cfg.etat,cle)))
  }
  cfg.conduite411.stockage.profil='autre'
  assert.ok(!conditionsCampagne(cfg,c,c.items).cloturable)
})
test('Destination absente, autre profil ou jonction, aucun repli sur le registre',()=>{
  const {cfg}=banc()
  cfg.conduite411.mesures=true
  const racine=mkdtempSync(join(tmpdir(),'stockage-'))
  const alias=join(cfg.etat,'alias')
  symlinkSync(racine,alias,process.platform==='win32'?'junction':'dir')
  for(const x of [{racine,profil:'autre'},{racine:alias,profil:'courant'},{racine:join(racine,'absent'),profil:'courant'}]){
    cfg.conduite411.stockage=x
    assert.throws(()=>conduire(cfg,'mesure',{mission:'demo',type:'actif'}))
    assert.ok(!existsSync(join(cfg.etat,'mesures')))
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const lire = nom => readFileSync(new URL('../assets/accueil/' + nom, import.meta.url), 'utf8')
// Les ressources du navigateur sont des .js ESM même sans package.json (Node 20).
const modele = await import('data:text/javascript;base64,' + Buffer.from(lire('modele.js')).toString('base64'))
const { pages, verifier, memoire, autorise, preparer, confirme, filtrer, places, figure, indice } = modele
const lignes = n => Array.from({length:n}, (_,i) => ({id:String(i)}))
function exemple(n = 8) {
  return {
    profil_id:'test', revision:2, date:'2026-01-01T10:00:00Z', stale:false,
    droits:['choix','go','libre','cadreur','personnel','chat','pause','reprendre','apercu'],
    profils:[{id:'test',visibilite:'detaillee'}],
    decisions:[{id:'d',revision:4,titre:'Quel format ?',portee:'Comparer les formats',chat_id:'fil',
      options:[{id:'A',titre:'Texte',effet:'Lecture directe'},{id:'B',titre:'Tableau',effet:'Tri possible'}]}],
    campagnes:[], agents:lignes(n), projets:[], sauvegardes:lignes(5), historique:[],
    ateliers:[{id:'g',pause:false,capacite:3,places:lignes(3)},{id:'h',capacite:9,places:lignes(9)}]
  }
}
const requete = '12345678-1234-4000-8000-123456789012'
const accusé = {ok:true,accuse:true,requete}

test('T37 Les neuf pages acceptent un relevé vérifié entièrement vide', () => {
  const v = exemple()
  assert.equal(Object.keys(pages).length,9)
  for (const nom of Object.keys(pages).slice(1)) {
    assert.ok(Array.isArray(v[nom]))
    v[nom] = []
  }
  assert.ok(verifier(v))
  assert.deepEqual(filtrer(v),v)
  delete v.campagnes
  assert.ok(!verifier(v))
})

test('T37 Les éléments chargés gardent leur identité et le rendu utilise le DOM', () => {
  const v = exemple(250)
  v.agents[249].titre = '<svg onload="erreur()">'
  assert.equal(filtrer(v).agents.at(-1),v.agents[249])
  assert.doesNotMatch(lire('app.js'),/innerHTML|outerHTML|insertAdjacentHTML|document\.write\(/)
  v.agents.push({...v.agents[249]})
  assert.equal(verifier(v),false)
})

test('T38 Le choix local ne dépend ni de la vue ni de la date, uniquement du contexte de décision', () => {
  const v = exemple(), d = v.decisions[0]
  const cle = memoire(v,d)
  const choix = new Map([[cle,'B']])
  assert.equal(choix.get(memoire({...v,date:'2026-01-01T10:01:00Z'},structuredClone(d))),'B')
  for (const changement of [{revision:3},{profil_id:'autre'}])
    assert.equal(choix.get(memoire({...v,...changement},d)),undefined)
  assert.notEqual(memoire(v,{...d,revision:5}),cle)
  assert.equal(d.choix,undefined)
})

test('T38 Choix et GO restent distincts et liés à leur portée et leur révision', () => {
  const v = exemple(), d = v.decisions[0]
  for (const action of ['choix','go']) {
    assert.deepEqual(preparer(v,structuredClone(v),'',action,d,'B',requete),
      {profil_id:'test',revision:2,action,requete,id:'d',decision_revision:4,choix:'B'})
    assert.equal(preparer(v,v,'',action,d,'C',requete),null)
  }
  delete d.portee
  assert.equal(autorise(v,'go',d),false)
  assert.equal(autorise(v,'choix',d),true)
  d.go = true
  assert.equal(autorise(v,'choix',d),false)
})

test('T39 Les cinq lectures Hairline désignent exactement leur élément', () => {
  const v = exemple()
  for (const [type,prefixe,n] of [['hub','tile ',8],['riffle','0',8],['cabinet','blade ',12],['stack','fr ',5]]) {
    const liste = figure(type,v)
    assert.equal(liste.length,n)
    for (let i=0;i<n;i++) assert.equal(indice(type,prefixe+(i+1)),i)
    for (const code of ['rest','',prefixe+'0',prefixe+(n+1),'x1']) assert.equal(indice(type,code),-1)
  }
  assert.equal(indice('rebuild','root'),0)
  assert.equal(indice('rebuild','pkg 1·2'),2)
  assert.equal(indice('rebuild','pkg 2·5'),7)
  assert.equal(indice('rebuild','pkg 2·6'),-1)
})

test('T39 Un moteur local sous licence, avec alternative sans animation', () => {
  const moteur = lire('hairline.js')
  assert.ok(lire('demo.html').includes(moteur.trim()))
  assert.match(moteur,/MIT License/)
  assert.match(lire('app.css'),/prefers-reduced-motion/)
  assert.match(lire('app.js'),/prefers-reduced-motion/)
})

test('T40 Aucun agent ni point de reprise fictif à 0, 1, 8 et 25 éléments', () => {
  for (const n of [0,1,8,25]) {
    const v = exemple(n)
    v.sauvegardes = lignes(n)
    assert.equal(filtrer(v).agents.length,n)
    for (const k of ['hub','riffle']) assert.deepEqual(figure(k,v),n===8?v.agents:[])
    assert.deepEqual(figure('stack',v),[])
  }
})

test('T40 Places explicites, capacités inégales et absence de correspondance', () => {
  const v = exemple()
  v.ateliers[1].places[0].agent_id = '7'
  const liste = figure('cabinet',v)
  assert.equal(liste[3].atelier.id,'h')
  assert.equal(liste[3].agent.id,'7')
  assert.equal(liste[4].agent,undefined)
  v.ateliers[0].capacite = 4
  assert.deepEqual(figure('cabinet',v),[])
  assert.equal(places(v).length,12)
})

test('T40 Repli sur la liste pour tout graphe différent, même à huit étapes', () => {
  const etapes = lignes(8)
  for (const [i,parent] of [-1,0,0,1,1,2,2,2].entries()) etapes[i].dependances = i ? [String(parent)] : []
  const v = exemple()
  assert.equal(figure('rebuild',v,{etapes}),etapes)
  etapes[7].dependances.push('1')
  assert.deepEqual(figure('rebuild',v,{etapes}),[])
  assert.deepEqual(etapes[7].dependances,['2','1'])
})

test('T40 Seules les données détaillées et autorisées participent aux figures', () => {
  const v = exemple()
  v.profils.push({id:'b',visibilite:'confidentielle',intervention:true})
  v.agents[0].profil_id = 'b'
  v.agents[1].profil_id = 'inconnu'
  assert.equal(filtrer(v).agents.length,6)
  assert.deepEqual(filtrer(v,'b').agents,[])
  assert.deepEqual(figure('hub',filtrer(v)),[])
  v.profils[0].visibilite = 'synthetique'
  assert.deepEqual(filtrer(v).decisions,[])
  assert.equal(autorise(v,'libre'),false)
})

test('T41 Refus avant envoi si source périmée, profil modifié ou droits perdus', () => {
  const v = exemple(), d = v.decisions[0]
  for (const changement of [{date:null},{stale:true},{stale:undefined},{ok:false},{revision:3},
    {droits:[]},{profil_id:'b'},{decisions:[]},{profils:[{id:'test',visibilite:'confidentielle'}]}])
    assert.equal(preparer(v,{...v,...changement},'','go',d,'B',requete),null)
  for (const changement of [{revision:5},{droits:['choix']},{portee:'Autre'},{go:true},{options:[]}]){
    const frais = {...v,decisions:[{...d,...changement}]}
    assert.equal(preparer(v,frais,'','go',d,'B',requete),null)
  }
  assert.equal(preparer(v,v,'b','go',d,'B',requete),null)
})

test('T41 Interdiction de persister les données et le jeton', () => {
  const source = lire('app.js')
  assert.doesNotMatch(source,/sessionStorage|localStorage|indexedDB|document\.cookie/)
  assert.match(source,/no-store/)
  assert.match(source,/X-Jeton/)
  assert.doesNotMatch(lire('prompts.js'),/sessionStorage|localStorage|indexedDB|document\.cookie/)
  assert.match(source,/pagehide/)
  assert.match(source,/offline/)
})

test('T42 Démonstration autonome et absente du tableau opérationnel', () => {
  const demo = lire('demo.html')
  assert.match(demo,/connect-src 'none'/)
  assert.doesNotMatch(demo,/<script[^>]+src=|\bfetch\(|XMLHttpRequest|WebSocket/)
  assert.match(demo,/Simuler la création/)
  assert.doesNotMatch(lire('index.html')+lire('app.js'),/demo\.html|Simuler la création/)
})

test('T42 Un fil neuf ne transmet que le sujet et les paramètres de contrôle', () => {
  const v = exemple()
  for (const action of ['libre','personnel','cadreur']) {
    const corps = preparer(v,v,'',action,undefined,'  Essai  ',requete)
    assert.deepEqual(corps,{action,profil_id:'test',revision:2,requete,sujet:'Essai'})
    assert.equal(confirme(corps,accusé),false)
    assert.equal(confirme(corps,{...accusé,chat_id:'neuf'}),true)
    for (const sujet of ['  ','x'.repeat(161)]) assert.equal(preparer(v,v,'',action,undefined,sujet,requete),null)
  }
  assert.equal(preparer(v,v,'','inconnue',undefined,'Essai',requete),null)
})

test('T42 Retour au chat exact, refus des accusés partiels ou étrangers', () => {
  const v = exemple(), d = v.decisions[0]
  const corps = preparer(v,v,'','chat',d,undefined,requete)
  assert.equal(corps.id,'fil')
  const reponse = {...accusé,chat_id:'fil'}
  assert.equal(confirme(corps,reponse),true)
  for (const erreur of [{chat_id:'autre'},{requete:'autre'},{ok:false},{accuse:false},{refus:'refus'}])
    assert.equal(confirme(corps,{...reponse,...erreur}),false)
  assert.equal(preparer(v,v,'','chat',{...d,chat_id:'autre'},undefined,requete),null)
})

test('T42 Pause bornée et aperçu sans restauration ni succès vide', () => {
  const v = exemple()
  assert.equal(autorise(v,'pause',v.ateliers[0]),true)
  assert.equal(autorise(v,'reprendre',v.ateliers[0]),false)
  const s = v.sauvegardes[0]
  assert.equal(autorise(v,'restaurer',s),false)
  const corps = preparer(v,v,'','apercu',s,undefined,requete)
  assert.equal(confirme(corps,accusé),false)
  assert.equal(confirme(corps,{...accusé,detail:'Écart'}),true)
})

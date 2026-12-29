import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {ajouterPreuve,bilanQualite} from './qualite414.mjs'

const titulaires = {testeur:'t',relecteur:'r','contre-expert':'x',dev:'d',cadre:'c'}
function equipe(risque='standard',criteres=['export']) {
  return {id:'m',profil:'p',hote:'atelier',dev:'d',cadre:'c',revision:'rev1',risque,criteres,
    agents:['a','t','r','x'].map(id=>({id,ecriture:id==='a'})),preuves:[],executions:[]}
}
// Doubles du journal de confiance, aucun fil ni processus réel lancé.
function journal(e,role,critere=e.criteres[0],patch={}) {
  const r = {mission:e.id,profil:e.profil,hote:e.hote,revision:e.revision,risque:e.risque,
    acteur:titulaires[role],role,critere,ordre:e.executions.length+1,mode:'reel',
    controle:'Exporter les deux lignes',observation:'2 lignes CSV lues',code:0,resultat:'ok',...patch}
  const contenu = JSON.stringify(r)
  const id = createHash('sha256').update(contenu).digest('hex')
  e.executions.push({id,contenu})
  return {type:'preuve',acteur:r.acteur,role:r.role,critere:r.critere,revision:r.revision,execution:id}
}
function passer(e,roles,critere) {
  for (const role of roles) ajouterPreuve(e,journal(e,role,critere))
}
function refus(e,evt,pattern) {
  const avant=structuredClone(e)
  assert.throws(()=>ajouterPreuve(e,evt),pattern)
  assert.deepEqual(e,avant)
}
const fin = ['dev','cadre']
const standard = ['testeur','relecteur',...fin]

for (const [risque,roles] of [
  ['trivial',fin],['standard',standard],['complexe',standard],
  ['critique',['testeur','relecteur','contre-expert',...fin]]
]) test(risque+' · chaque rôle est nécessaire, bilan pur et sérialisable',()=>{
  const e=equipe(risque)
  if (risque==='trivial') e.agents.length=1
  passer(e,roles)
  const copie=JSON.parse(JSON.stringify(e))
  assert.equal(bilanQualite(copie).valide,true)
  assert.deepEqual(copie,e)
  for (const role of roles) {
    const b=bilanQualite({...e,preuves:e.preuves.filter(p=>p.role!==role)})
    assert.equal(b.valide,false)
    assert.ok(b.manques.some(m=>m.includes(role)))
  }
})

test('déclaration, reçu inclus dans evt, substitution et rejeu refusés',()=>{
  const e=equipe()
  const evt=journal(e,'testeur')
  refus({...e,executions:[]},evt,/reçu/)
  for (const patch of [{acteur:'a'},{critere:'autre'},{role:'dev'},{type:'autre'},
    {revision:'rev'},{execution:'ok'},{simule:true},{recu:e.executions[0]},{resultat:'ok'}])
    refus(e,{...evt,...patch},/./)
  const retour=ajouterPreuve(e,evt)
  refus(e,evt,/déjà/)
  retour.role='cadre'
  evt.acteur='d'
  assert.equal(e.preuves[0].role,'testeur')
  assert.equal(e.preuves[0].acteur,'t')
})

test('simulation, absence de trace, hors mission et faux titulaires même avec empreinte correcte',()=>{
  for (const patch of [{mode:'simulation'},{simule:true},{observation:' '},{controle:''},
    {ordre:0},{code:'0'},{resultat:'inconnu'},{profil:'autre'},{hote:'poste'},
    {mission:'autre'},{revision:'rev2'},{risque:'trivial'},{critere:'hors liste'},
    {acteur:'a'},{acteur:'d'},{acteur:'c'},{acteur:'inconnu'},{role:'auteur'}]) {
    const e=equipe()
    refus(e,journal(e,'testeur','export',patch),/./)
    assert.equal(bilanQualite(e).valide,false)
  }
  for (const role of fin) {
    const e=equipe('trivial')
    refus(e,journal(e,role,'export',{acteur:'a'}),/Titulaire/)
  }
})

test('indépendance sur toute la révision, y compris entre critères',()=>{
  for (const role of ['relecteur','contre-expert']) {
    const e=equipe('critique',['export','tri'])
    passer(e,['testeur'])
    refus(e,journal(e,role,'tri',{acteur:'t'}),/distincts/)
  }
  for (const ecriture of [true,undefined,0,'false']) {
    const e=equipe()
    e.agents[1].ecriture=ecriture
    refus(e,journal(e,'testeur'),/auteur/)
  }
})

test('une validation anticipée ne devient pas valable par dépôt tardif',()=>{
  const e=equipe()
  const cadre=journal(e,'cadre')
  const dev=journal(e,'dev')
  refus(e,dev,/testeur/)
  refus(e,cadre,/dev/)
  passer(e,['relecteur','testeur'])
  refus(e,dev,/rejouer/)
  passer(e,['dev'])
  refus(e,cadre,/rejouer/)
  passer(e,['cadre'])
  assert.equal(bilanQualite(e).valide,true)
})

test('dernier échec non déclaré, ancien succès rejoué, reprise ciblée et contrôles finaux',()=>{
  for (const patch of [{code:1},{resultat:'echec'}]) {
    const e=equipe('standard',['export','tri'])
    for (const c of e.criteres) passer(e,standard,c)
    const ancien=e.preuves[0]
    const rate=journal(e,'testeur','export',patch)
    refus(e,rate,/échec/)
    refus(e,ancien,/reçu/)
    const b=bilanQualite(e)
    assert.deepEqual(b.criteres.map(c=>c.valide),[false,true])
    assert.match(b.manques.join(' '),/échec/)
    passer(e,['testeur'])
    assert.equal(bilanQualite(e).valide,false)
    passer(e,['dev'])
    assert.equal(bilanQualite(e).valide,false)
    passer(e,['cadre'])
    assert.equal(bilanQualite(e).valide,true)
  }
})

test('nouvelle révision, anciens liens conservés sans effet, couverture exacte des critères',()=>{
  const e=equipe('trivial',['__proto__','constructor'])
  for (const c of e.criteres) passer(e,fin,c)
  assert.equal(bilanQualite(e).valide,true)
  e.revision='rev10'
  assert.equal(bilanQualite(e).valide,false)
  e.executions=[]
  assert.equal(bilanQualite(e).valide,false)
  passer(e,fin)
  assert.deepEqual(bilanQualite(e).criteres.map(c=>c.valide),[true,false])
  passer(e,fin,'constructor')
  assert.equal(bilanQualite(e).valide,true)
})

test('relecture obligatoire, preuve ou reçu altéré, ordre ambigu et changement de droits',()=>{
  const e=equipe()
  passer(e,standard)
  for (const modifier of [
    x=>{x.executions[0].contenu+=' '},x=>x.executions.splice(0,1),x=>x.executions.reverse(),
    x=>x.executions.push(x.executions[0]),x=>{x.preuves[0].execution=x.preuves[1].execution},
    x=>{x.preuves[1].acteur='t'},x=>{x.agents[1].ecriture=true},x=>x.agents.push(x.agents[0]),
    x=>{x.agents[0].id=x.dev},x=>{x.cadre=x.dev},x=>{x.profil='autre'},x=>{x.risque='trivial'}
  ]) {
    const copie=structuredClone(e)
    modifier(copie)
    assert.equal(bilanQualite(copie).valide,false)
  }
})

test('aucune validation par défaut sur un contrat vide ou ambigu',()=>{
  for (const patch of [{criteres:[]},{criteres:['x','x']},{criteres:['  ']},{revision:''},
    {risque:'simple'},{preuves:null},{executions:null},{agents:null}]) {
    const e={...equipe(),...patch}
    assert.equal(bilanQualite(e).valide,false)
    refus(e,{},/./)
  }
})

test('contrôle local réel · lier le rejet observé à son reçu sans recopier la trace',()=>{
  const cible=equipe('trivial')
  passer(cible,fin)
  assert.equal(bilanQualite(cible).valide,true)
  cible.revision='rev2'
  const critere='Rejeter une validation périmée'
  const e=equipe('standard',[critere])
  // Le scénario est exécuté ici. Seuls le journal et les identités sont doublés.
  const controle='bilanQualite(cible) après passage de rev1 à rev2'
  const sortie=bilanQualite(cible)
  const evt=journal(e,'testeur',critere,{
    controle,observation:JSON.stringify(sortie),
    resultat:!sortie.valide && sortie.manques.some(m=>m.includes('révision périmée')) ? 'ok' : 'echec'
  })
  ajouterPreuve(e,evt)
  const recu=e.executions.find(x=>x.id===e.preuves[0].execution)
  assert.deepEqual(JSON.parse(JSON.parse(recu.contenu).observation),sortie)
  assert.equal(Object.hasOwn(e.preuves[0],'observation'),false)
  assert.deepEqual(bilanQualite(e).criteres[0].manques.map(m=>m.split(' · ')[0]),
    ['relecteur','dev','cadre'])
})

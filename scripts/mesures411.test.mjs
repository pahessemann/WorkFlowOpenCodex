import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {journal,mesurer,evenement,notation,synthese,poids,comparer,chrono} from './mesures411.mjs'
const e={mission:'x',profil:'p',hote:'a',type:'actif',temps:40,duree:10,id:'a'}
test('1.2 · deux branches, horloges inversées, rejeu, absence et cycle',()=>{
 const f=[{...e,id:'d',type:'demande',duree:0},e,{...e,id:'b',hote:'b',temps:1},{...e,id:'c',parents:['a','b'],duree:2,type:'verifie',temps:2},e]
 const r=mesurer(f)
 assert.equal(r.durees.actif,20);assert.equal(r.critique,12);assert.equal(r.calendaire,null)
 assert.equal(mesurer([{...e,parents:['absent']}]).critique,null)
 assert.throws(()=>mesurer([{...e,parents:['b']},{...e,id:'b',parents:['a']}]))
 assert.ok(chrono()()>=0)
})
test('1.5 · échange incrémental, conflit, intégrité, profil et confidentialité',()=>{
 const ouvrir=hote=>journal({racine:mkdtempSync(join(tmpdir(),'met-')),profil:'p',hote})
 const a=ouvrir('a'),b=ouvrir('b'),k='x'.repeat(32)
 try{
 a.noter({...e,conversation:'interdit'})
 const p=a.exporter(0,k)
 assert.ok(!JSON.stringify(p).includes('interdit'))
 assert.equal(b.importer(p,'a',k).nouveaux,1)
 assert.equal(b.importer(p,'a',k).nouveaux,0)
 assert.equal(a.exporter(p.corps.suite,k).corps.faits.length,0)
 assert.equal(b.exporter(0,k).corps.faits.length,0)
 assert.throws(()=>a.noter({...e,duree:8}))
 assert.throws(()=>b.importer(p,'tiers',k))
 p.corps.faits[0].duree=20
 assert.throws(()=>b.importer(p,'a',k))
 assert.equal(b.lire()[0].duree,10)
 }finally{a.fermer();b.fermer()}
})
test('1.3–1.7 · seuils impératifs, observation et comparaison',()=>{
 const notes=Object.fromEntries(Object.keys(poids).map(k=>[k,100]))
 assert.equal(notation(notes,[true,false],31).note,null)
 assert.equal(notation(notes,[true],29).note,100)
 const f=['a','b','c'].map(mission=>evenement({...e,id:mission,mission,type:'humain'}))
 assert.equal(synthese(f,0,29*86400000).groupes[0].recommandation,null)
 assert.ok(synthese(f,0,30*86400000).groupes[0].recommandation)
 assert.equal(comparer([1],[1]),null)
 assert.equal(comparer([10,10,10],[7,7,9]),30)
})

test('Durée mesurée entre processus, persistance, protection contre un double arrêt',()=>{
 const cfg={racine:mkdtempSync(join(tmpdir(),'met-')),profil:'p',hote:'a'}
 let j=journal(cfg)
 try{
   assert.equal(j.ouvrir(e).deja,false)
   assert.equal(j.ouvrir(e).deja,true)
   assert.throws(()=>j.ouvrir({...e,type:'humain'}))
 }finally{j.fermer()}
 j=journal(cfg)
 try{
   assert.ok(j.terminer(e.id).duree>=0)
   assert.equal(j.terminer(e.id).deja,true)
   assert.equal(j.lire().length,1)
   assert.throws(()=>j.terminer('autre'))
 }finally{j.fermer()}
})

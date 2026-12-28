import test from 'node:test'
import assert from 'node:assert/strict'
import {cadrer,transmettre,accuser,autoriser,deleguer} from './cadrage411.mjs'
const d={demande:'corrige ces trois libellés',cible:'menu',profil:'p'}
test('2 · objectif simple, négation, tâche unique complexe, niveau récursif',()=>{
 assert.equal(cadrer(d).niveau,'N1')
 assert.equal(cadrer({...d,directAutorise:true}).niveau,'N0')
 assert.equal(cadrer({...d,demande:'ne publie pas'}).question.id,'D-contrainte')
 assert.equal(cadrer({...d,demande:'migration',complexe:true}).parcours,'projet')
 assert.equal(cadrer({...d,demande:'migration'}).niveau,'N4')
 assert.equal(cadrer({...d,sujets:[d]}).niveau,'N6')
 assert.equal(cadrer({...d,inconnues:[{id:'a',verifiable:true},{id:'b'}]}).question.action,'vérifier')
})
test('2 · sources, révisions et reprise sélective',()=>{
 const s={profil:'p',origine:'docs',autorisee:true,confiance:5,revision:1,actuelle:1}
 assert.equal(cadrer({...d,sources:[s,{...s,revision:0},{...s,profil:'autre'}]}).references.length,1)
 const f={id:'m',profil:'p',destinataires:['dev'],revision:2,changements:[{revision:2,agents:['dev'],travaux:['a']},{revision:2,agents:['b'],travaux:['b']}]}
 const a={id:'dev',profil:'p',occupation:0.9}
 assert.deepEqual(transmettre(f,a,1).requalifier,['a'])
 assert.throws(()=>transmettre(f,{...a,profil:'q'}))
 const e={mission:'x',revision:2,agent:'dev',etape:'émis'}
 assert.throws(()=>accuser(e,{...e,etape:'appliqué'}))
 assert.equal(accuser(e,{...e,etape:'reçu'}).etape,'reçu')
})
const m={id:'x',profil:'p',source:'cadre',revision:3,cible:'a',responsable:'dev',expire:20,permissions:['lire','fusion','installer'],delegues:['b'],version:'1'}
const a={mandat:'x',profil:'p',revision:3,cible:'a',agent:'dev',action:'lire',version:'1'}
test('4 · portée du mandat et effet indirect',()=>{
 assert.ok(autoriser(m,a,10).autorise)
 for(const x of [{profil:'q'},{agent:'b'},{cible:'b'},{revision:4},{version:'2'},{incertain:true},{action:'fusion',indirects:['installer']}])
 assert.ok(!autoriser(m,{...a,...x},10).autorise)
 assert.ok(autoriser({...m,go:['installer']},{...a,action:'fusion',indirects:['installer']},10).autorise)
})
test('4 · révocation, pause, expiration et délégation restreinte',()=>{
 for(const x of [{revoque:true},{expire:9},{pause:true},{conditions:['test']},{exclusions:['lire']}])assert.ok(!autoriser({...m,...x},a,10).autorise)
 assert.throws(()=>deleguer(m,'b',['publier'],18))
 assert.throws(()=>deleguer(m,'b',['lire'],30))
 const s=deleguer(m,'b',['lire'],18)
 assert.ok(autoriser(s,{...a,agent:'b'},11).autorise)
 assert.throws(()=>deleguer(s,'dev',['lire'],15))
})

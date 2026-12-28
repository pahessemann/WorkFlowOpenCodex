import test from 'node:test'
import assert from 'node:assert/strict'
import {graphe,parallelisme,planifier,integrer} from './plan411.mjs'
const a={id:'a',duree:5,role:'DEV',profil:'p',ecrit:['src/a'],isole:true,base:'v',autorise:true,propriete:true}
const b={...a,id:'b',duree:6,ecrit:['src/b']}
const h={id:'h',enLigne:true,qualifie:true,profils:['p'],capacite:3,charge:0,poste:true,modeles:[{id:'m',roles:['DEV'],disponible:true,charge:1}]}
test('3 · cycle, dépendance absente, priorité héritée et marges',()=>{
 const g=graphe([a,b,{...b,id:'c',duree:1,apres:['a','b'],priorite:0}])
 assert.equal(g.critique,7);assert.equal(g.ordre[0].marge,1);assert.equal(g.ordre[0].priorite,0)
 assert.throws(()=>graphe([{...a,apres:['z']}]))
 assert.throws(()=>graphe([{...a,apres:['b']},{...b,apres:['a']}]))
})
test('3 · capacité interactive, conflit, pause et contrôle de charge',()=>{
 const p=(taches,options={})=>planifier({taches,hotes:[h],controle:3,...options})
 assert.equal(p([a,b,{...a,id:'c',ecrit:[]}]).liste.length,2)
 assert.equal(p([a,b],{controle:1}).liste.length,1)
 assert.equal(p([a,b],{cout:10}).liste.length,1)
 assert.equal(p([a,{...b,ecrit:['src']}]).liste.length,1)
 assert.equal(parallelisme(a,b),'PAR-1')
 assert.equal(parallelisme(a,{...b,lit:['src/a']}),'PAR-4')
 for(const x of [{pause:true},{modificationsLocales:true},{propriete:false},{verrou:'autre'},{profil:'q'},{isole:false}])
 assert.equal(p([{...a,...x}]).liste.length,0)
 assert.equal(p([a],{hotes:[{...h,enLigne:false}]}).liste.length,0)
})
test('3 · intégration, désaccord, base périmée et retour stable',()=>{
 const base={a:1,b:1}
 const c={id:'x',base,autorise:true,simulation:true,modifications:{a:2},verifie:{a:2,b:1},controles:[true]}
 const r=integrer(base,[{...c,id:'e',controles:[false]},c,{...c,id:'z'}])
 assert.deepEqual(r.acceptes,['x']);assert.deepEqual(r.rejetes,['e','z'])
 assert.deepEqual(r.composition,{a:2,b:1});assert.equal(r.stable.a,1)
})

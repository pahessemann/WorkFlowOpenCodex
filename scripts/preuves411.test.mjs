import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {verifier,capacite,conserver,lire,copier,audit,retention,retrouver} from './preuves411.mjs'
const d={criteres:[{id:'a',scenario:'lisible'}],version:'v',cible:'x',auteur:'dev'}
const e={id:'a',agent:'dev',version:'v',cible:'x',controle:'lecture',resultat:'ok'}
for(const [niveau,k] of ['texte','comportement','metier','independant','desaccord','critique'].entries()){
 test('5 · contrôle Q'+niveau,()=>{
 const x={...d,[k]:true},obs=[e]
 assert.equal(verifier(x,obs).niveau,'Q'+niveau)
 assert.equal(verifier(x,obs).accepte,niveau<3)
 assert.ok(!verifier(x,[{...e,version:'autre'}]).accepte)
 if(niveau>=3){
  const o=[...obs,{...e,agent:'test',independant:true},{...e,agent:'revue',independant:true}].map(s=>({...s,composition:'z'}))
  assert.ok(verifier({...x,composition:'z',repliTeste:true},o).accepte)
 }
 })
}
test('5 · instabilité, échec, preuve absente, dérogation et régression',()=>{
 for(const x of [{instable:true},{resultat:'echec'},{incertitude:true}])assert.ok(!verifier(d,[e,{...e,...x}]).accepte)
 assert.ok(!verifier({...d,suivi:true},[e]).accepte)
 assert.ok(!verifier({...d,criteres:[{id:'a',regression:true}]},[e]).accepte)
 assert.equal(verifier({...d,criteres:[{id:'a',inapplicable:true,source:'r',motif:'exception'}]},[]).resultats[0].verdict,'Sans objet')
})
const dir=()=>fs.mkdtempSync(join(tmpdir(),'preuve-'))
const lien={suivi:true,mission:'m',version:'v',cible:'x',critere:'c',profil:'p'}
test('6 · zéro pièce hors suivi, intégrité, déduplication et contrôle différé',()=>{
 const r=dir()
 assert.equal(conserver(r,'a',{}),null);assert.deepEqual(fs.readdirSync(r),[])
 const a=conserver(r,'relu',lien,{maintenant:0}),b=conserver(r,'relu',{...lien,critere:'b'},{maintenant:0})
 assert.equal(a.id,b.id);assert.equal(fs.readdirSync(join(r,'preuves411')).length,1)
 assert.equal(audit(r,[a,b],'p',1).lectures,0)
 const v=audit(r,[a,b],'p',7*86400000)
 assert.equal(v.lectures,1);assert.equal(v.resultats.length,2)
 assert.ok(v.resultats.every(x=>x.ok))
 assert.equal(audit(r,[a,b],'q').lectures,0)
 assert.throws(()=>copier(r,dir(),a,'p'))
 fs.writeFileSync(join(r,'preuves411',a.id+'.gz'),'altération')
 assert.throws(()=>lire(r,a));assert.ok(!audit(r,[a],'p').resultats[0].ok)
})
test('6 · contrôle du contenu historique et des chemins',()=>{
 const r=dir(),a=conserver(r,'relu',lien)
 const f=join(r,'f'),g=join(dir(),'f')
 fs.writeFileSync(f,'vide');fs.writeFileSync(g,'relu')
 assert.deepEqual(retrouver(r,a,[f,g]),[])
 fs.writeFileSync(f,'relu')
 assert.deepEqual(retrouver(r,a,[f,g]),[f])
 assert.throws(()=>lire(r,{id:'../test'}))
 assert.throws(()=>conserver(r,'x',{...lien,sensibleNonTraite:true}))
})
test('6 · seuils et rétention réversible',()=>{
 const m=1048576
 for(const [t,n,f,ok] of [[69,m+1,true,true],[70,m+1,true,false],[84,2*m,false,true],[85,m,false,true],[85,m+1,false,false],[95,1,false,false]])assert.equal(capacite(t,n,f),ok)
 const r=retention([{le:0,unique:true},{le:1},{le:1,enAttente:true},{le:2,protege:true}],200*86400000)
 assert.equal(r.courants.length,3);assert.equal(r.archives.length,1)
})

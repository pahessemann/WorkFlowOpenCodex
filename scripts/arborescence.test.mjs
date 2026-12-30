import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {inventaire,planArbre,actualiserSuffixe} from './arborescence.mjs'
import {classerCodex} from './arborescence-codex.mjs'
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0')
const fiches=[1,2,3,4,5,6].map(n=>({id:id(n),projet:'Demo',objet:'Cas '+n,role:n>=5?'DEV':'CADRE',
  lien:n===4?undefined:{principal:id(1),rang:n},issue:n===5?'DEV-5':null}))
const vue=fiches.map(c=>({id:c.id,role:c.role,nom:(c.role==='CADRE'?'🟣 CADRE':'🔵 DEV')+' · Demo · '+c.objet}))
const titre=(p,n)=>p.titres.find(x=>x.id===id(n))?.nom
test('Principal, ordre des mandats et dernier coude, quel que soit l’ordre initial',()=>{
  const p=planArbre(fiches,[...vue].reverse())
  assert.deepEqual(p.ordre.CADRE,[1,2,3].map(id))
  assert.equal(titre(p,1),'👑 PRINCIPAL · Demo')
  assert.equal(titre(p,2),'├─ 🟣 Cas 2')
  assert.equal(titre(p,3),'└─ 🟣 Cas 3')
  assert.equal(titre(p,4),undefined)
  assert.equal(titre(p,5),'├─ 🔵 DEV-5 · Cas 5 · Demo')
  assert.equal(titre(p,6),'└─ 🔵 Cas 6 · Demo')
})
test('Archivage, changement de principal et détachement sans branche orpheline',()=>{
  const v=vue.filter(x=>x.id!==id(3))
  assert.equal(titre(planArbre(fiches,v),2),'└─ 🟣 Cas 2')
  assert.deepEqual(planArbre(fiches,v.slice(1)).titres,[])
  const enfant={...vue[1],nom:'└─ 🟣 Cas 2 · ⏸ GO'}
  assert.equal(titre(planArbre(fiches,[enfant]),2),vue[1].nom+' · ⏸ GO')
})
test('Réveil, changement et retrait du suffixe sans écraser le titre',()=>{
  const t='├─ 🟣 Cas 2'
  assert.equal(actualiserSuffixe(t+' · ⏸ GO','autre','✅'),t+' · ✅')
  assert.equal(actualiserSuffixe(t+' · ✅','autre',null),t)
  assert.equal(actualiserSuffixe('ancien','nouveau',null),'nouveau')
})
test('Campagne, DEV indépendant, titre personnel et collision inter-hôtes',()=>{
  const f=[{...fiches[4],campagne:'lot-a',lien:null},{...fiches[5],lien:null}]
  const v=[{...vue[4],nom:'🤖 DEV · Demo · Cas 5'},vue[5]]
  assert.equal(titre(planArbre(f,v),5),'└─ 🔵 DEV-5 · Cas 5 · lot-a')
  assert.equal(titre(planArbre(f,v),6),undefined)
  assert.deepEqual(planArbre(f,[{...v[0],nom:'sur mesure'}]).titres,[])
  assert.throws(()=>planArbre([...f,...f],v),/deux hôtes/)
})
test('Seuls les rattachements professionnels vérifiés sont repris, y compris après transfert',t=>{
  const etat=fs.mkdtempSync(path.join(os.tmpdir(),'arbre-'))
  t.after(()=>fs.rmSync(etat,{recursive:true,force:true}))
  const cfg={etat,codexHome:etat}
  const dossier=path.join(etat,'coordination','demo')
  fs.mkdirSync(dossier,{recursive:true})
  const d={id:'demo',schema:1,m:{projet:{id:'Demo'}},messages:{},roles:{cadre:id(7),'specialiste-a':id(2)}}
  fs.writeFileSync(path.join(dossier,'registre.json'),JSON.stringify(d))
  const reg=Object.fromEntries(fiches.map(c=>[c.id,{...c,chat_id:c.id,workflow:'$dev'}]))
  reg[id(7)]={remplace_par:id(1)}
  reg[id(3)].prive=true;reg[id(4)].personnel=true;reg[id(5)].workflow='autre'
  fs.mkdirSync(path.join(etat,'archived_sessions'))
  fs.writeFileSync(path.join(etat,'archived_sessions','rollout-jour-'+id(6)+'.jsonl'),'')
  const ids=Object.keys(reg)
  const f=inventaire(cfg,reg,ids)
  assert.deepEqual(f.map(x=>x.id),[id(1),id(2)])
  assert.equal(f[1].lien.principal,id(1))
  assert.deepEqual(inventaire({...cfg,profil_type:'personnel'},reg,ids),[])
  assert.throws(()=>inventaire(cfg,reg,['../']),/invalide/)
})
function simulation(){
  const noms={'03 Cadrage & prototypes':'CADRE','02 Développement':'DEV'}
  const sections=Object.entries(noms).map(([name,sectionId])=>({name,sectionId,itemKeys:vue.filter(x=>x.role===sectionId).reverse().map(x=>'codex:thread:local:'+x.id)}))
  const threads=vue.map(x=>({id:x.id,title:x.nom,hostId:'atelier'}))
  const ok=x=>({content:[{text:JSON.stringify(x)}]})
  const tools={
    mcp__codex_app__list_threads:async()=>ok({sections,threads}),
    mcp__codex_app__move_thread_to_sidebar_section:async({sectionId,threadId,beforeThreadId,hostId})=>{
      assert.equal(hostId,'atelier')
      const a=sections.find(s=>s.sectionId===sectionId).itemKeys
      const [x]=a.splice(a.findIndex(k=>k.endsWith(threadId)),1)
      a.splice(a.findIndex(k=>k.endsWith(beforeThreadId)),0,x)
      return ok({})
    },
    mcp__codex_app__set_thread_title:async({threadId,title})=>{threads.find(t=>t.id===threadId).title=title;return ok({})},
    exec_command:async({cmd})=>({exit_code:0,output:JSON.stringify(planArbre(fiches,JSON.parse(cmd.split(";'").at(-1).split("' | node")[0])))})
  }
  return {tools,threads,sections}
}
test('Rubrique du poste, fils distants, vérification puis second passage sans écriture',async()=>{
  const {tools,threads}=simulation()
  const plan=await classerCodex(tools)
  assert.equal(plan.titres.length,5)
  assert.equal(threads[0].title,vue[0].nom)
  assert.equal((await classerCodex(tools,true)).titres,5)
  assert.deepEqual(await classerCodex(tools,true),{titres:0,deplacements:0})
})
test('Un renommage refusé est signalé, une rubrique absente bloque les écritures',async()=>{
  const {tools,sections}=simulation()
  tools.mcp__codex_app__set_thread_title=async()=>({isError:true,content:[{text:'indisponible'}]})
  await assert.rejects(classerCodex(tools,true),/refusé/)
  sections.pop()
  await assert.rejects(classerCodex(tools,true),/Rubrique/)
})

test('Codex limite les titres à 60 unités, le projet et le GO restent visibles au second passage',()=>{
  const objet='Contrôle des périodes et des opérations sur la démonstration '+ '🟣'.repeat(60)
  const f=fiches.map(c=>c.id===id(5)?{...c,objet}:c)
  const v=vue.map(x=>x.id===id(5)?{...x,nom:'🔵 DEV · Demo · '+objet+' · ⏸ GO'}:x)
  const plan=planArbre(f,v),nom=titre(plan,5)
  assert.ok(nom.length<=60&&nom.endsWith('… · Demo · ⏸ GO'))
  assert.match(nom,/^├─ 🔵 DEV-5 /u)
  const suite=v.map(x=>({...x,nom:plan.titres.find(t=>t.id===x.id)?.nom||x.nom}))
  assert.deepEqual(planArbre(f,suite).titres,[])
  const emoji=actualiserSuffixe('└─ 🟣 '+ '🟣'.repeat(50),'','⛔ BLOQUÉ')
  assert.ok(emoji.length<=60&&emoji.isWellFormed())
})

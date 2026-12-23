import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID} from 'node:crypto';
import {choisir,espace,transaction,personnel} from './perso.mjs';
import {ouvrirPersonnel} from './perso-codex.mjs';
function banc(t){
 const b=fs.mkdtempSync(path.join(os.tmpdir(),'p48-'));
 t.after(()=>fs.rmSync(b,{recursive:true,force:true})); // Uniquement les témoins temporaires de ce test.
 return b;
}
const repondre=x=>({hote:x.hote,requete:x.requete,pret:true,version:'4.8.0'});
test('V48 choix explicite, ambiguïté et refus sans repli',()=>{
 assert.equal(choisir(undefined,repondre).action,'choisir');
 assert.equal(choisir('local',repondre).hote,'local');
 assert.equal(choisir(null,x=>({...repondre(x),pret:x.hote==='atelier'})).hote,'atelier');
 const essais=[];
 assert.equal(choisir('atelier',x=>{essais.push(x.hote);throw Error();}).action,'indisponible');
 assert.deepEqual(essais,['atelier']);
 assert.equal(choisir('atelier',x=>({...repondre(x),hote:'local'})).action,'indisponible');
 assert.throws(()=>choisir('../pro',repondre));
 assert.throws(()=>personnel(['--hote','atelier','--hote','local','test']));
});
test('V48 création neutre et relecture sans modifier le contenu',t=>{
 const b=banc(t), id=randomUUID(), d=espace(b,id);
 assert.deepEqual(fs.readdirSync(d).sort(),['CONSIGNES.md','PROJET.md']);
 fs.writeFileSync(path.join(d,'PROJET.md'),'personnel');
 espace(b,id);assert.equal(fs.readFileSync(path.join(d,'PROJET.md'),'utf8'),'personnel');
 assert.throws(()=>espace(b,'../interdit'));
});
test('V48 héritage, jonction, liens physiques et fichiers interdits',t=>{
 const b=banc(t), q=randomUUID(), d=espace(b,q);
 const alias=randomUUID();fs.symlinkSync(d,path.join(b,alias),process.platform==='win32'?'junction':'dir');
 assert.throws(()=>espace(b,alias));
 fs.linkSync(path.join(d,'PROJET.md'),path.join(b,'double'));assert.throws(()=>espace(b,q));
 for(const nom of ['ORGANISATION.md','WORKFLOW.md','AGENTS.md','AGENTS.override.md']){
  const r=banc(t);fs.writeFileSync(path.join(r,nom),'interdit');assert.throws(()=>espace(r,randomUUID()));
 }
});
test('V48 refus d’un accès au même reçu avec un autre sujet, hôte ou chat',t=>{
 const b=banc(t), q=randomUUID(), chat_id=randomUUID();
 const ouvrir={requete:q,hote:'atelier',action:'ouvrir',sujet:'sujet privé test'};
 const appels=[];const tx=x=>transaction(b,{requete:q,...x},v=>{appels.push(v);return repondre(v);});
 const r=tx(ouvrir);assert.equal(r.action,'creer');
 assert.equal(tx(ouvrir).action,'retrouver');
 assert.throws(()=>tx({...ouvrir,hote:'local'}));assert.throws(()=>tx({...ouvrir,sujet:'nouveau'}));
 assert.equal(appels.filter(a=>a.action==='preparer').length,1);
 assert.ok(!JSON.stringify(appels).includes(ouvrir.sujet));
 const conf={action:'confirmer',chat_id,marqueur:r.marqueur,visible:true,sans_projet:true};
 assert.throws(()=>tx(conf));tx({action:'identifier',chat_id});
 assert.throws(()=>tx({...conf,visible:false}));assert.throws(()=>tx({...conf,chat_id:randomUUID()}));
 assert.equal(tx(conf).chat_id,chat_id);
 assert.equal(tx({action:'relire'}).chat_id,chat_id);
 assert.throws(()=>tx({action:'travail',commande:'pwd'}));
 assert.ok(!fs.readdirSync(b).some(n=>fs.readFileSync(path.join(b,n),'utf8').includes(ouvrir.sujet)));
});
test('V48 aucune ouverture sur un ancien identifiant sans reçu',t=>{
 const b=banc(t);
 assert.throws(()=>transaction(b,{action:'relire',requete:randomUUID()},repondre));
 assert.deepEqual(fs.readdirSync(b),[]);
});
test('V48 bureau simulé, perte de confirmation et reprise sur un unique fil visible',async t=>{
 const b=banc(t), requete=randomUUID(), chat_id=randomUUID(), sujet='exemple de projet',hote='atelier';
 let fil,visible=false,nb=0;
 const retour=r=>({content:[{text:JSON.stringify(r)}]});
 const tools={
  async exec_command({cmd}){
   const x=JSON.parse(decodeURIComponent(cmd.match(/UnescapeDataString\('([^']+)'\)/)[1]));
   return {output:JSON.stringify(transaction(b,x,repondre)),exit_code:0};
  },
  async mcp__codex_app__list_threads(){return retour({threads:visible?[fil]:[],pinnedThreads:[]});},
  async mcp__codex_app__create_thread({target,prompt,title}){
   assert.equal(target.type,'projectless');assert.ok(prompt.includes(sujet));nb++;
   fil={id:chat_id,hostId:'local',title,projectId:null,preview:prompt};return retour({threadId:chat_id});
  },
  async mcp__codex_app__read_thread(){return retour({thread:fil});}
 };
 const initial=await ouvrirPersonnel(tools,{requete,sujet,hote});
 assert.equal(initial.action,'a_verifier');visible=true;
 const reprise=await ouvrirPersonnel(tools,{requete,hote,relecture:true});
 assert.equal(reprise.lien,'codex://threads/'+chat_id);assert.equal(nb,1);
});
test('V48 un rappel ou une destination ambiguë ne crée pas de fil', async()=>{
 let n=0;
 const outils={mcp__codex_app__list_threads:async()=>({content:[{text:'{}'}]}),exec_command:async()=>({exit_code:0,output:'{"action":"choisir"}'}),mcp__codex_app__create_thread:()=>n++};
 assert.equal((await ouvrirPersonnel(outils,{requete:randomUUID()})).action,'preciser');
 assert.equal((await ouvrirPersonnel(outils,{requete:randomUUID(),sujet:'x'})).action,'choisir');
 assert.equal(n,0);
});

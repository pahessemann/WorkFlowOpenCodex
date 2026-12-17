import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {commandeSauvegardes,horlogeSauvegardes} from './sauvegardes.mjs';
import {recevoirSecours,envoyerSecours} from './secours460.mjs';

function banc(t){
 const racine=fs.mkdtempSync(path.join(os.tmpdir(),'secours460-'));
 t.after(()=>fs.rmSync(racine,{recursive:true,force:true})); // banc jetable
 const hote=id=>{
  const etat=path.join(racine,id);fs.mkdirSync(etat);
  const chemin=path.join(racine,'depot-'+id);
  return {etat,profil_id:'groupe',projets:{demo:{chemin}},ateliers_config:{id,profil_id:'groupe'},sauvegardes:{},services460:{}};
 };
 const a=hote('a'),b=hote('b'),chemin=a.projets.demo.chemin;
 fs.mkdirSync(chemin);
 const git=(...args)=>execFileSync('git',['-C',chemin,...args],{windowsHide:true,env:{...process.env,GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',HOME:racine}});
 git('init','--template=','-q');
 fs.writeFileSync(path.join(chemin,'exemple.txt'),'base');
 git('add','.');git('-c','user.name=Example','-c','user.email=e@example.invalid','commit','-qm','Initial');
 fs.writeFileSync(path.join(chemin,'exemple.txt'),'index');git('add','.');
 fs.writeFileSync(path.join(chemin,'exemple.txt'),'travail');
 fs.writeFileSync(path.join(chemin,'.env'),'temoin-exclu');
 a.sauvegardes.envoi={vers:'b',projets:['demo'],obligatoire:true};
 b.sauvegardes.reception={de:'a',projets:['demo']};
 a.services460.autoriserEnvoi=()=>true;b.services460.autoriserDepot=()=>true;
 const recus=[];
 a.services460.transporterSecours=(id,x)=>{
  assert.equal(id,'b');recus.push(structuredClone(x));return recevoirSecours(b,x)
 };
 return {a,b,recus,point:()=>commandeSauvegardes(a,['sauvegarder','maintenant'])};
}
test('T21 point automatique, relecture sur la destination, intégrité, exclusion et refus des substitutions',t=>{
 const {a,b,recus,point}=banc(t);
 const r=point(),id=r.point.id;
 assert.equal(r.copies.distante.verifie,true);assert.equal(r.point.independante,false);
 assert.equal(envoyerSecours(a,'demo',id,true).verifie,true);
 const x=recus[0];
 assert.ok(!JSON.stringify(x).includes('.env'));
 const copie=commandeSauvegardes(b,['restaurer','demo',id,'--essai']);
 assert.equal(fs.readFileSync(path.join(copie.dossier,'exemple.txt'),'utf8'),'travail');
 assert.equal(fs.existsSync(path.join(copie.dossier,'.env')),false);
 for(const change of [{profil:'autre'},{de:'autre'},{projet:'autre'},{blocs:[]},{id:'0'.repeat(64)},{vers:'a'},{point:{...x.point,nom:'faux'}}])
  assert.throws(()=>recevoirSecours(b,{...x,...change}));
 b.services460.autoriserDepot=()=>false;
 assert.throws(()=>envoyerSecours(a,'demo',id));
 a.services460.transporterSecours=()=>({ok:true,id});
 assert.throws(()=>envoyerSecours(a,'demo',id));
 a.profil_type='personnel';assert.throws(()=>envoyerSecours(a,'demo',id));
});
test('T21 panne de la destination obligatoire, point local préservé et reprise sans nouvelle photographie',t=>{
 const {a,b,point}=banc(t);
 b.services460.autoriserDepot=()=>false;
 assert.throws(point,/distante requise/);
 const liste=c=>commandeSauvegardes(c,['sauvegardes']).points;
 assert.equal(liste(a).length,1);assert.equal(liste(b).length,0);
 b.services460.autoriserDepot=()=>true;
 const r=horlogeSauvegardes(a,'demo',{maintenant:Date.now()+130000});
 assert.equal(r.ignore,true);assert.equal(r.distante.verifie,true);
 assert.equal(liste(a).length,1);assert.equal(liste(b)[0].id,liste(a)[0].id);
});

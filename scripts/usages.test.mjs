import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {renouveler} from './usages.mjs';
import {VERSION,premierMessageAccueil,premierMessageAide} from './pilote.mjs';
function banc(){
  let etat;
  const fils=['accueil','aide','relais-poste','relais-atelier','prompt'].map((canal,i)=>({canal,id:randomUUID(),title:i===4?'PROMPTEUR':i>1?'RELAIS':'a',sectionId:'s',model:'m',hostId:i===3?'atelier':'local',projectId:i===3?'p':null}));
  const index=Object.fromEntries(fils.map(x=>[x.canal,x.id]));
  const api={version:VERSION,charger:()=>structuredClone(etat),sauver:r=>etat=structuredClone(r),actuel:k=>index[k],remplacer:(x,id)=>index[x.canal]=id,consigne:x=>'v'+api.version+x.canal};
  const go=(op,e)=>renouveler(api,op,e);
  const a=go('initialiser',fils);
  return {go,api,a};
}
test('471 version et instructions personnelles des deux canaux',()=>{
  assert.equal(VERSION,readFileSync(new URL('../SKILL.md',import.meta.url),'utf8').match(/développement · (\d+\.\d+\.\d+)/)[1]);
  for(const f of [premierMessageAide,premierMessageAccueil]){
    const txt=f({etat:'x',modeles:{}},'m');
    assert.ok(txt.includes('$dev perso <sujet>') && txt.includes('rappel ne lance rien'));
  }
});
test('471 aucune création parallèle ni remplacement sur reçu incomplet',()=>{
  const {a,go}=banc(),x=a.fils[0], e={canal:x.canal,ancien:x.id,cle:x.cle,libre:true};
  assert.throws(()=>go('reserve',{...e,libre:false}));
  go('reserve',e); assert.throws(()=>go('reserve',e));
  assert.equal(go().fils[0].action,'retrouver');
  assert.throws(()=>go('identifier',{...e,nouveau:a.fils[1].id}));
  const nouveau=randomUUID();go('identifier',{...e,nouveau});
  assert.throws(()=>go('confirmer',{...e,nouveau}));
  assert.equal(go().fils[0].id,x.id);
});
test('471 cinq fils remplacés une seule fois puis nouvelle génération au changement de version',()=>{
  const {a,go,api}=banc();
  for(const x of a.fils){
    const e={...x,role:'PROMPT',ancien:x.id,nouveau:randomUUID(),termine:true,libre:true,version:VERSION};
    go('reserve',e);go('identifier',e);
    for(const k of ['version','model','sectionId','hostId','marqueur','title','projectId'])
      assert.throws(()=>go('confirmer',{...e,[k]:'intrus'}));
    go('confirmer',e);
    assert.throws(()=>go('archive',{...e,ancien:e.nouveau,archive:x.id}));
    go('archive',{...e,ancien:e.nouveau,archive:x.id,verifie:true});
  }
  assert.ok(go().termine);
  api.version='99.0.0';assert.deepEqual(go().fils.map(f=>f.action),Array(5).fill('creer'));
});

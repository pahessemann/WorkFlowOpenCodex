import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { point } from './pilote.mjs';
const date=new Date().toISOString();
const base=()=>({hote:'local',modeles:{},etat:fs.mkdtempSync(path.join(os.tmpdir(),'suivi-')),admission:{dev_max:4}});
function fichier(cfg,n,x){
  const f=path.join(cfg.etat,n);
  fs.mkdirSync(path.dirname(f),{recursive:true});
  fs.writeFileSync(f,JSON.stringify(x));
  return f;
}
const cadre={role:'CADRE',statut:'attente_go',objet:'Choix',derniere_ligne_le:date,derniere_ligne:'⏸ À TOI · solution prête · Toi : choisir A ou B'};
const dev={role:'DEV',statut:'actif',derniere_ligne_le:date,derniere_ligne:'▶ EN COURS · test sur copie · Toi : rien'};
const campagne=(id,statut='en_cours')=>({id,statut,projet:'exemple',mode:'auto',items:[{type:'issue_standalone',linear_id:'D-'+id,statut:'en_attente',blocked_by:[]}]});
test('Vue vide, aucun relevé écrit même avec quota actif',()=>{
  const cfg=base();
  cfg.opencodex_dir=path.join(cfg.etat,'ocx');
  fichier(cfg,'ocx/provider-account-quota-cache.json',{rows:{anthropic:{weeklyPercent:10}}});
  const avant=fs.readdirSync(cfg.etat,{recursive:true});
  assert.equal(point(cfg).suivi.taches.length,0);
  assert.deepEqual(fs.readdirSync(cfg.etat,{recursive:true}),avant);
});
test('Rapprocher poste et atelier, garder le propriétaire, ne jamais fusionner par titre',()=>{
  const at={...base(),hote:'atelier'}, cfg=base();
  fichier(at,'chats.json',{a:cadre,b:dev,ancien:{...cadre,remplace_par:'a'},termine:{...dev,statut:'clos',derniere_ligne:'✅ TERMINÉ · prêt · Toi : rien'}});
  fichier(cfg,'chats.json',{a:cadre,c:cadre});
  cfg.atelier_simule=fichier(cfg,'atelier.json',at);
  const p=point(cfg);
  assert.deepEqual(p.suivi.alertes,[]);
  assert.equal(p.suivi.bilan.decisions,2);
  assert.equal(p.suivi.bilan.termines,1);
  assert.equal(p.suivi.bilan.dev_independants,1);
  assert.match(p.ligne_etat,/^⏸ À TOI/);
  assert.match(p.rendu,/choisir A ou B/);
});
test('GO ancien, état absent, ouverture incertaine, panne et confidentialité',()=>{
  const cfg={...base(),registre_distant:true};
  fichier(cfg,'chats.json',{a:{...cadre,derniere_ligne_le:'2020-01-01'},b:{role:'DEV',statut:'a_creer'},
    c:{...cadre,prive:true,objet:'INTERDIT',derniere_ligne:'⏸ À TOI · INTERDIT · Toi : INTERDIT'},
    d:{...dev,workflow:'libre',titre:'INTERDIT'},e:{...dev,profil:'perso',titre:'INTERDIT'},f:{...dev,statut:'attente_go'}});
  const p=point(cfg);
  assert.equal(p.actions_paul.length,0);
  assert.equal(p.suivi.bilan.verifications,4);
  assert.match(p.ligne_etat,/partiel/);
  assert.doesNotMatch(JSON.stringify(p),/INTERDIT|rien ne t’attend/);
});
test('Détail en pause et brouillon, une seule issue avec son DEV, filtre ciblé',()=>{
  const cfg=base();
  for(const [id,st] of [['a','en_pause'],['b','brouillon'],['c','en_cours']])fichier(cfg,'campagnes/'+id+'.json',campagne(id,st));
  fichier(cfg,'chats.json',{a:{...dev,issue:'D-a'},b:cadre});
  const p=point(cfg);
  assert.equal(p.suivi.bilan.campagnes,3);
  assert.equal(p.suivi.taches.length,4);
  assert.equal(p.suivi.bilan.dev_independants,0);
  assert.match(p.rendu,/En pause/);
  assert.match(p.rendu,/Brouillon/);
  assert.doesNotMatch(point(cfg,['c']).rendu,/D-a|choisir A ou B/);
});
test('Deux sujets du même cadreur, rappel structuré et résultat sans accusé',()=>{
  const cfg=base();
  fichier(cfg,'chats.json',{a:cadre,b:dev});
  fichier(cfg,'coordination/d/registre.json',{schema:1,id:'d',roles:{cadre:'a',expert:'b'},
    messages:{m:{id:'m',etat:'resultat',de:'cadre',vers:'expert',mission:'test'}},
    m:{projet:{id:'alpha'},sujets:{un:{id:'un',titre:'Délai',etat:'ouvert'},deux:{id:'deux',titre:'Coût',etat:'ouvert'}},
      missions:{test:{id:'test',responsable:'expert',etat:'en_cours',action:'Essai'}},
      arbitrage:'d1',arbitrages:{d1:{id:'d1',sujet:'un',etat:'actif',question:'Quand ?',options:[{code:'1B',libelle:'Demain',consequences:'Attendre'}],conseil:'1B',motif:'Sûr',go:'Test',reponse:'1B GO'}}}});
  const p=point(cfg);
  assert.equal(p.suivi.bilan.verifications,1);
  assert.equal(p.suivi.bilan.cadrages,2);
  assert.equal(p.actions_paul.length,1);
  assert.match(p.rendu,/Demain → Attendre/);
  assert.match(p.rendu,/Portée du GO — Test/);
});

test('Ouvertures en attente hors du décompte, deux DEV sur une même issue',()=>{
  const cfg=base();
  fichier(cfg,'chats.json',{a:{...dev,issue:'X-1'},b:{...dev,issue:'X-1'},c:{role:'DEV',statut:'a_creer'}});
  const p=point(cfg);
  assert.equal(p.suivi.bilan.ouvertures,1);
  assert.equal(p.suivi.bilan.dev_independants,1);
  assert.equal(p.suivi.bilan.verifications,2);
});
test('Campagne en pause avec arrêt explicite conservé et rappel disponible',()=>{
  const cfg=base(), c=campagne('pause','en_pause');
  c.items[0].arret={attend:'paul',quoi:'Valider le format',rappel:'1A — CSV'};
  fichier(cfg,'campagnes/pause.json',c);
  const p=point(cfg);
  assert.equal(p.actions_paul.length,1);
  assert.match(p.rendu,/1A — CSV/);
});

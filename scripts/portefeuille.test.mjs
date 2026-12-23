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
  const p=point(cfg,[],{tout:true});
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
test('Cas ACCUEIL · six dépendances hors activité, aucune intervention et alerte visible',()=>{
  const cfg=base();
  for(const [id,n] of [['pause',1],['prep',5]]){
    const c=campagne(id,id==='pause'?'en_pause':'brouillon');
    c.items=Array.from({length:n},(_,i)=>({...c.items[0],linear_id:id+'-'+i,blocked_by:['X','Y']}));
    fichier(cfg,'campagnes/'+id+'.json',c);
  }
  fichier(cfg,'executant/btrfs.json',{sauvegarde:{resultat:'exit-code',le:'Mon 2026-12-21 02:30:16 CET'}});
  const p=point(cfg,[],{tout:true});
  assert.equal(p.suivi.bilan.blocages,0);
  assert.equal(p.suivi.bilan.dependances_hors_activite,6);
  assert.equal(p.suivi.taches.filter(t=>t.bloque).length,0);
  assert.match(p.rendu,/6 issues dépendent/);
  assert.match(p.rendu,/02:30/);
  assert.ok(p.rendu.indexOf('Alerte infrastructure')<p.rendu.indexOf('| Activité'));
  assert.doesNotMatch(p.rendu,/6 blocage|places :|\(s\)/);
});
test('Un arrêt avec dépendances compte une seule fois. La décision et les choix restent entiers',()=>{
  const cfg=base(), c=campagne('run');
  c.items[0].blocked_by=['Y'];
  c.items[0].arret={attend:'paul',quoi:'Choisir la couleur',rappel:'A bleu\nB vert\nConseil A · GO sur la maquette'};
  fichier(cfg,'campagnes/run.json',c);
  const p=point(cfg);
  assert.equal(p.suivi.bilan.blocages,1);
  assert.equal(p.suivi.bilan.dependances_hors_activite,0);
  assert.equal(p.rendu.split(p.ligne_etat)[0].split('Choisir la couleur').length,2);
  assert.match(p.rendu,/A bleu[\s\S]*B vert[\s\S]*Conseil A/);
  assert.equal(p.rendu.split('B vert').length,2);
});
test('Dernier ordre ancien, fil bloqué récent, titre contenant un séparateur et lien direct',()=>{
  const cfg=base(),id='aaaabbbb-cccc-dddd-eeee-123456789012';
  fichier(cfg,'chats.json',{[id]:{...cadre,objet:'Dossier|Test',derniere_ligne_le:'2020-01-01',derniere_ligne:'⏸ À TOI · Livrer en production · Toi : GO pour LIVRAISON_OBSOLETE'},
    b:{...dev,statut:'bloque',derniere_ligne:'⛔ BLOQUÉ · Service indisponible · Toi : rien'}});
  const p=point(cfg);
  assert.equal(p.suivi.bilan.decisions,0);
  assert.equal(p.suivi.bilan.verifications,1);
  assert.equal(p.suivi.bilan.blocages,1);
  assert.ok(p.rendu.includes('[Dossier¦Test](codex://threads/'+id+')'));
  assert.doesNotMatch(p.rendu,/À TOI|LIVRAISON_OBSOLETE|Livrer en production|Aucun blocage/);
  assert.equal(p.suivi.taches.find(t=>t.role==='CADRE').action,null);
});
test('Rapport vide ou partiel, jamais de tableau sans contenu',()=>{
  const cfg=base();
  for(const p of [point(cfg),point({...cfg,registre_distant:true})]){
    assert.doesNotMatch(p.rendu,/\| Campagne \||\| Sujet \||places :/);
    assert.ok(p.rendu.endsWith(p.ligne_etat));
  }
  assert.match(point({...cfg,registre_distant:true}).rendu,/Point partiel/);
});


// Les trois sections sont observées, y compris si l'une ne contient rien.
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const vue=(a=[],d=[],c=[],actifs=[])=>({actifs:actifs.map(id),sections:['01 Campagnes','02 Développement','03 Cadrage & prototypes'].map((name,k)=>({name,itemKeys:[a,d,c][k].map(n=>'codex:thread:local:'+id(n))}))});
test('Une seule campagne suivie, trois brouillons et une ancienne pause. Le fil prime sur le titre',()=>{
  const cfg=base();
  const reg={[id(1)]:{role:'AUTO',statut:'actif'},[id(2)]:{role:'AUTO',statut:'archive'}};
  for(let n=1;n<=5;n++){
    const c=campagne('lot'+n,n<3?'en_pause':'brouillon');
    if(n<3)c.chat=id(n);
    if(n!==1)c.items[0].blocked_by=['Y'];
    fichier(cfg,'campagnes/'+c.id+'.json',c);
  }
  fichier(cfg,'chats.json',reg);
  const p=point(cfg,[],{sections:vue([1,1,2])});
  assert.equal(p.suivi.bilan.campagnes,1);
  assert.equal(p.suivi.bilan.campagnes_en_execution,0);
  assert.equal(p.suivi.bilan.dependances_hors_activite,0);
  assert.deepEqual(p.suivi.groupes.map(x=>x.id),['lot1']);
  assert.doesNotMatch(p.rendu,/lot2|lot3|lot4|lot5/);
  const tout=point(cfg,[],{tout:true});
  assert.equal(tout.suivi.bilan.campagnes,5);
  assert.equal(tout.suivi.bilan.dependances_hors_activite,4);
  assert.match(point(cfg,['lot2']).rendu,/lot2/);
});
test('Deux CADRE dont un clos, un DEV, des homonymes, un ancien GO et un fil libre',()=>{
  const cfg=base();
  fichier(cfg,'chats.json',{[id(1)]:cadre,[id(2)]:{...cadre,statut:'clos',derniere_ligne_le:'2020-01-01',derniere_ligne:'✅ TERMINÉ · Revu · Toi : rien'},
    [id(3)]:dev,[id(4)]:{...dev,workflow:'libre',objet:'INTERDIT'},
    [id(5)]:{...cadre,objet:'PERIME',derniere_ligne_le:'2020-01-01'},
    [id(6)]:{...dev,statut:'a_creer',objet:'RESERVATION'}});
  const p=point(cfg,[],{sections:vue([],[3,4],[1,2])});
  const b=p.suivi.bilan;
  assert.deepEqual([b.cadres_suivis,b.cadrages,b.dev_suivis,b.termines,b.ouvertures],[2,1,1,0,0]);
  assert.match(p.rendu,/1 fil terminé/);
  assert.doesNotMatch(p.rendu,/INTERDIT|PERIME|RESERVATION/);
  assert.equal(p.actions_paul.length,1);
});
test('Exécution sans fil, décision déplacée et DEV actif non classé restent signalés',()=>{
  const cfg=base();
  fichier(cfg,'campagnes/live.json',campagne('live'));
  fichier(cfg,'chats.json',{[id(1)]:cadre,[id(2)]:dev});
  const p=point(cfg,[],{sections:vue([],[1])});
  assert.equal(p.suivi.bilan.campagnes,0);
  assert.equal(p.suivi.bilan.campagnes_en_execution,1);
  assert.equal(p.suivi.bilan.dev_suivis,0);
  assert.equal(p.suivi.scope.ecarts.length,3);
  assert.match(p.rendu,/Exécution signalée/);
  assert.match(p.rendu,/choisir A ou B/);
});
test('Un transfert vérifié conserve la campagne et ne double pas le cadreur',()=>{
  const cfg=base();
  fichier(cfg,'campagnes/test.json',{...campagne('test','en_pause'),chat:id(1)});
  fichier(cfg,'chats.json',{[id(1)]:{role:'AUTO',statut:'clos',remplace_par:id(2)},[id(2)]:{role:'AUTO',statut:'actif',remplace:id(1)},
    [id(3)]:{...cadre,remplace_par:id(4)},[id(4)]:cadre});
  const p=point(cfg,[],{sections:vue([2],[],[3,4])});
  assert.equal(p.suivi.bilan.cadres_suivis,1);
  assert.ok(p.suivi.groupes[0].lien.endsWith(id(2)));
});
test('Vue incomplète refusée, serveur indisponible signalé, pagination en lecture seule',async()=>{
  const cfg=base();
  assert.throws(()=>point(cfg,[],{sections:{sections:[]}}));
  cfg.appServerSocket=path.join(cfg.etat,'absent');
  assert.match(point(cfg).rendu,/liste Codex indisponible/);
  const {interroger}=await import('./point-codex.mjs');
  const r=await interroger({call:async(method,o)=>{
    assert.equal(method,'thread/list');assert.equal(o.archived,false);
    return o.cursor?{data:[{id:id(2),section:{name:'02 Développement'},status:{type:'active'}}]}:{data:[{id:id(1),name:'INTERDIT',section:{name:'01 Campagnes'}}],nextCursor:'suite'};
  }},[id(2)]);
  assert.deepEqual(r,[{id:id(2),type:'dev',actif:true}]);
});
test('Adaptateur Codex transmet les identifiants seuls sans titres ni autres sections',async()=>{
  const {pointDepuisCodex}=await import('./point-depuis-codex.mjs');
  const v=vue([1],[2],[3]);
  v.sections.push({name:'Privé',itemKeys:['INTERDIT']});
  const rendu=await pointDepuisCodex({mcp__codex_app__list_threads:async()=>({content:[{text:JSON.stringify({...v,threads:[{title:'INTERDIT',id:id(2),status:'active'}]})}]}),
    exec_command:async({cmd})=>{assert.ok(cmd.includes(id(2)));assert.doesNotMatch(cmd,/INTERDIT|Privé/);return {exit_code:0,output:'rapport'};}});
  assert.equal(rendu,'rapport');
});

const fichierArchive=(cfg,n,ext='')=>fichier(cfg,'codex/archived_sessions/rollout-2026-12-23T09-00-00-'+id(n)+'.jsonl'+ext,'contenu inutilisé');
function profilTest(){
  const cfg=base();
  cfg.codexHome=path.join(cfg.etat,'codex');
  return cfg;
}
test('4.9.5 · archive manuelle hors section et désarchivage sans réécriture du registre',()=>{
  const cfg=profilTest();
  const reg=fichier(cfg,'chats.json',{[id(1)]:cadre,[id(2)]:dev});
  const avant=fs.readFileSync(reg);
  const options={sections:vue()};
  assert.equal(point(cfg,[],options).actions_paul.length,1);
  const f=fichierArchive(cfg,1);
  fichierArchive(cfg,2,'.zst');
  for(const o of [options,{sections:vue([],[2],[1],[2])},{tout:true},{}]){
    const p=point(cfg,[],o);
    assert.deepEqual(p.actions_paul,[]);
    assert.deepEqual(p.suivi.scope.ecarts,[]);
    assert.equal(p.suivi.bilan.decisions,0);
    assert.equal(p.suivi.taches.length,0);
    assert.equal(p.suivi.bilan.cadres_suivis+p.suivi.bilan.dev_suivis,0);
    assert.doesNotMatch(p.rendu,/choisir A ou B/);
  }
  fs.renameSync(f,path.join(cfg.codexHome,'restaure.jsonl'));
  const retour=point(cfg,[],{sections:vue([],[],[1])});
  assert.equal(retour.suivi.bilan.cadres_suivis,1);
  assert.equal(retour.actions_paul.length,1);
  assert.deepEqual(fs.readFileSync(reg),avant);
});
test('4.9.5 · homonyme déplacé, faux fichier et lien de remplacement',()=>{
  const cfg=profilTest();
  fichier(cfg,'chats.json',{[id(1)]:{...cadre,remplace_par:id(2)},[id(2)]:cadre,[id(3)]:cadre});
  fichierArchive(cfg,1);
  fichierArchive(cfg,2,'.bak');
  fichierArchive(cfg,3);
  const p=point(cfg,[],{sections:vue()});
  assert.equal(p.suivi.scope.ecarts.length,1);
  assert.deepEqual(p.actions_paul.map(a=>a.liens),[['codex://threads/'+id(2)]]);
});
test('4.9.5 · archiver un AUTO ou un DEV ne clôt pas la campagne ni son arrêt',()=>{
  const cfg=profilTest(), c=campagne('live');
  c.chat=id(1);
  Object.assign(c.items[0],{chat:id(2),statut:'bloquee',arret:{attend:'paul',quoi:'valider le lot'}});
  fichier(cfg,'campagnes/live.json',c);
  fichier(cfg,'chats.json',{[id(1)]:{role:'AUTO',statut:'actif'},[id(2)]:dev});
  fichierArchive(cfg,1);fichierArchive(cfg,2);
  const p=point(cfg,[],{sections:vue([1],[2])});
  assert.equal(p.suivi.bilan.campagnes_en_execution,1);
  assert.equal(p.suivi.groupes[0].lien,null);
  assert.equal(p.suivi.taches[0].lien,null);
  assert.match(p.rendu,/valider le lot/);
  assert.doesNotMatch(p.rendu,/codex:\/\/threads/);
});
test('4.9.5 · lecture impossible signalée, aucune décision masquée par défaut',()=>{
  const cfg=profilTest();
  fichier(cfg,'chats.json',{[id(1)]:cadre});
  fichier(cfg,'codex/archived_sessions',{});
  const p=point(cfg,[],{sections:vue()});
  assert.equal(p.actions_paul.length,1);
  assert.match(p.rendu,/archives Codex/);
});
test('4.9.5 · la collecte atelier filtre à la source, y compris avec les sections du poste',()=>{
  const cfg=profilTest(), at={...profilTest(),hote:'atelier'};
  cfg.atelier_simule=fichier(cfg,'atelier.json',at);
  fichier(at,'chats.json',{[id(1)]:cadre});
  fichier(cfg,'chats.json',{[id(2)]:cadre});
  fichierArchive(at,1);
  const p=point(cfg,[],{sections:vue([],[],[1,2])});
  assert.equal(p.suivi.bilan.cadres_suivis,1);
  assert.deepEqual(p.actions_paul.map(a=>a.liens),[['codex://threads/'+id(2)]]);
});

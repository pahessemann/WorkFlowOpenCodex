import test from 'node:test';
import assert from 'node:assert/strict';
import { ficheMission, traiterEchange, boite, surveillerSaturation } from './contexte414.mjs';

function equipe() {
  return {id:'m',profil:'perso',hote:'local',revision:4,dev:'d',cadre:'k',prive:false,
    objectif:'livrer',etat:'actif',risque:'standard',messages:[],preuves:[],
    contraintes:['sans réseau'],preuvesAttendues:['tests locaux'],
    references:[{id:'doc',revision:2,texte:'règle'}, {id:'autre',revision:7,destinataires:['c'],texte:'secret'}],
    agents:['a','b','c'].map(id => ({id,parent:'d',specialite:'test',modele:'choix',confirme:false,
      autonomie:'S1',etat:'actif',perimetre:['src',id],objectif:'tester '+id,profondeur:1}))};
}
const evt = (id,acteur,destinataire,genre='info',plus={}) => ({
  type:'message',mission:'m',profil:'perso',hote:'local',revision:4,id,acteur,destinataire,genre,texte:'essai',...plus});
const action = (id,acteur,type) => ({type,id,acteur,mission:'m',profil:'perso',hote:'local',revision:4});
function rejet(e,x,motif) {
  const avant = structuredClone(e);
  assert.throws(() => traiterEchange(e,x),motif);
  assert.deepEqual(e,avant);
}
const note = (id,sources=[],destinataires=['b']) => ({...action(id,'a','memoire'),
  destinataires,sources,texte:'trace '+id});
const ref = {id:'doc',revision:2};

test('dialogue ciblé, reçu indépendant de la réponse, boîtes détachées', () => {
  const e = equipe();
  const question = evt('q','a','b','question',{perimetre:['src/ui'],versionAttendue:0});
  assert.equal(traiterEchange(e,question).version,1);
  question.perimetre[0] = 'fuite';
  assert.deepEqual(boite(e,'c'),[]);
  assert.deepEqual(boite(e,'d'),[]);
  const [m] = boite(e,'b');
  assert.equal(m.canal,'coordination');
  assert.deepEqual(m.perimetre,['src/ui']);
  m.texte = 'modifié';
  assert.equal(boite(e,'b')[0].texte,'essai');
  const reponse = evt('r','b','a','reponse',{enReponseA:'q'});
  rejet(e,reponse,/accusée/);
  rejet(e,action('q','c','accuse'),/Accusé/);
  traiterEchange(e,action('q','b','accuse'));
  rejet(e,action('q','b','accuse'),/doublon/);
  e.dialogueDirect = true;
  traiterEchange(e,reponse);
  assert.equal(boite(e,'a')[0].canal,'direct');
  assert.equal(boite(e,'b')[0].resolution,'r');
  assert.equal(e.revision,4);
  assert.equal(e.versionEchanges,3);
  rejet(e,{...reponse,id:'r2'},/close/);
});

test('rejeu même après relecture JSON, version, références et mandat périmés', () => {
  let e = equipe();
  const x = evt('x','a','b','info',{references:[ref]});
  traiterEchange(e,x);
  e = JSON.parse(JSON.stringify(e));
  rejet(e,x,/déjà/);
  rejet(e,note('x'),/déjà/);
  rejet(e,{...x,id:'y',versionAttendue:0},/Version/);
  e.references[0].revision++;
  assert.deepEqual(boite(e,'b'),[]);
  rejet(e,action('x','b','accuse'),/obsolète/);
  rejet(e,{...x,id:'y'},/périmée/);
  e.revision++;
  rejet(e,x,/révision/);
  rejet(e,{...x,revision:5},/déjà/);
});

test('aucune passerelle implicite entre profils, hôtes, missions et rôles', () => {
  const e = equipe();
  for (const plus of [{profil:'societe'},{hote:'atelier'},{mission:'autre'},{prive:true},
    {acteur:'k'},{destinataire:'absent'},{acteur:'b'}]) rejet(e,evt('x','a','b','info',plus),Error);
  assert.throws(() => boite(e,'k'),/autorisé/);
  e.agents[1].profil = 'societe';
  rejet(e,evt('x','a','b'),/profil/);
  assert.throws(() => ficheMission(e,'b'),/profil/);
  e.etat = 'transfert';
  rejet(e,evt('x','a','d'),/suspendue/);
});

test('privé sans texte ni échanges même pour un ancien contenu public', () => {
  const e = equipe();
  traiterEchange(e,evt('x','a','b'));
  e.prive = true;
  assert.deepEqual(boite(e,'b'),[]);
  assert.deepEqual(ficheMission(e,'b'),{mission:'m',agent:'b',revision:4,prive:true,bloque:true});
  rejet(e,note('n'),/privé/);
});

test('périmètre commun et destinataires des références', () => {
  const e = equipe();
  for (const chemin of ['src2/a','src/../b','src\\..\\b','C:/x','/src','a','b','src/.','src//x'])
    rejet(e,evt('x','a','b','info',{perimetre:[chemin]}),/rimètre/);
  rejet(e,evt('x','a','b','info',{references:[{id:'autre',revision:7}]}),/interdite/);
  rejet(e,{...note('n'),perimetre:['a']},/rimètre/);
});

test('cycle transitif interdit même après accusé, levé après réponse', () => {
  const e = equipe();
  traiterEchange(e,evt('x','a','b','dependance'));
  traiterEchange(e,evt('y','b','c','dependance'));
  traiterEchange(e,action('x','b','accuse'));
  rejet(e,evt('z','c','a','dependance'),/circulaire/);
  assert.equal(ficheMission(e,'a').bloque,true);
  traiterEchange(e,evt('r','b','a','reponse',{enReponseA:'x'}));
  assert.equal(ficheMission(e,'a').bloque,false);
  traiterEchange(e,evt('z','c','a','dependance'));
});

test('arbitrage exclusif DEV, décision ciblée et invalidation', () => {
  const e = equipe();
  rejet(e,evt('x','a','b','arbitrage'),/DEV/);
  traiterEchange(e,evt('x','a','d','arbitrage'));
  traiterEchange(e,action('x','d','accuse'));
  rejet(e,evt('r','b','a','decision',{enReponseA:'x'}),/DEV/);
  rejet(e,evt('r','d','b','decision',{enReponseA:'x'}),/incompatible/);
  traiterEchange(e,evt('r','d','a','decision',{enReponseA:'x'}));
  assert.equal(boite(e,'a')[0].genre,'decision');
  rejet(e,action('r','a','invalider'),/DEV/);
  traiterEchange(e,action('r','d','invalider'));
  assert.equal(ficheMission(e,'a').bloque,true);
  assert.deepEqual(boite(e,'a'),[]);
});

test('mémoire ciblée, diffusion limitée et invalidation transitive', () => {
  const e = equipe();
  traiterEchange(e,{...note('n'),references:[ref]});
  traiterEchange(e,note('n2',['n']));
  traiterEchange(e,note('n3',['n2']));
  rejet(e,note('f',['n'],['c']),/diffusion/);
  assert.equal(ficheMission(e,'b').memoire.length,3);
  assert.deepEqual(ficheMission(e,'c').memoire,[]);
  const copie = structuredClone(e);
  copie.references[0].revision++;
  assert.deepEqual(ficheMission(copie,'b').memoire,[]);
  traiterEchange(e,action('n','d','invalider'));
  rejet(e,action('n','d','invalider'),/obsolète/);
  assert.deepEqual(ficheMission(e,'b').memoire,[]);
});

test('budget réel UTF-8, obligations intactes, pas de fuite des autres agents', () => {
  const e = equipe();
  e.agents[0].contraintes = ['vérifier'];
  e.budgetOctets = 1100;
  traiterEchange(e,{...note('n',[],['a']),texte:'é'.repeat(650)});
  const f = ficheMission(e,'a');
  assert.equal(f.budget.octets,Buffer.byteLength(JSON.stringify(f)));
  assert.equal(f.budget.omissions,1);
  assert.ok(f.budget.octets <= e.budgetOctets);
  assert.deepEqual(f.contraintes,['sans réseau','vérifier']);
  assert.deepEqual(f.preuvesAttendues,['tests locaux']);
  assert.doesNotMatch(JSON.stringify(f),/secret|tester b/);
  e.budgetOctets = 10;
  e.references[0].obsolete = true;
  const g = ficheMission(e,'a');
  assert.ok(g.budget.depassement && g.bloque && g.obsolete);
  assert.deepEqual(g.contraintes,f.contraintes);
});

test('saturation fiable aux bornes, incertitude sans faux pourcentage', () => {
  for (const [utilise,action] of [[49,'continuer'],[50,'consolider'],[70,'preparer'],[85,'reprendre']])
    assert.equal(surveillerSaturation({utilise,capacite:100,fiable:true}).action,action);
  assert.deepEqual(surveillerSaturation({utilise:89,capacite:100,volume:'eleve'}),{action:'preparer',fiable:false});
  assert.deepEqual(surveillerSaturation({capacite:0,fiable:true,jalon:true}),{action:'consolider',fiable:false});
});

test('réponse périmée après révision de source, nouvelle réponse autorisée', () => {
  const e = equipe();
  traiterEchange(e,evt('q','a','b','dependance'));
  traiterEchange(e,action('q','b','accuse'));
  traiterEchange(e,evt('r','b','a','reponse',{enReponseA:'q',references:[ref]}));
  e.references[0].revision++;
  const avant = structuredClone(e);
  assert.equal(boite(e,'b')[0].resolution,null);
  assert.ok(ficheMission(e,'a').bloque);
  assert.deepEqual(e,avant);
  rejet(e,evt('z','b','a','dependance'),/circulaire/);
  traiterEchange(e,evt('r2','b','a','reponse',{enReponseA:'q'}));
  assert.equal(ficheMission(e,'a').bloque,false);
});

test('invalider une réponse ne peut pas rétablir un cycle', () => {
  const e = equipe();
  traiterEchange(e,evt('x','a','b','dependance'));
  traiterEchange(e,action('x','b','accuse'));
  traiterEchange(e,evt('r','b','a','reponse',{enReponseA:'x'}));
  traiterEchange(e,evt('y','b','a','dependance'));
  rejet(e,action('r','d','invalider'),/circulaire/);
  traiterEchange(e,action('y','d','invalider'));
  traiterEchange(e,action('r','d','invalider'));
  assert.ok(ficheMission(e,'a').bloque);
});

test('seules les preuves ciblées de la bonne révision sont citées', () => {
  const e = equipe();
  const p = {id:'p',revision:4,destinataires:['a'],texte:'secret'};
  e.preuves = [p,{...p,id:'vieux',revision:3},{...p,id:'b',destinataires:['b']},
    {...p,id:'tiers',profil:'societe'},{...p,id:'prive',prive:true},{...p,id:'nul',invalide:true}];
  assert.deepEqual(ficheMission(e,'a').preuves,[{id:'p',revision:4}]);
});

test('dépendance périmée bloquante jusqu’à intervention du DEV', () => {
  const e = equipe();
  traiterEchange(e,evt('x','a','b','dependance',{references:[ref]}));
  e.references[0].revision++;
  assert.equal(ficheMission(e,'a').obsolete,true);
  traiterEchange(e,action('x','d','invalider'));
  assert.equal(ficheMission(e,'a').bloque,false);
});

test('une décision ciblée reste obligatoire après accusé et dépassement du budget', () => {
  const e = equipe();
  traiterEchange(e,evt('arb','a','d','arbitrage'));
  traiterEchange(e,action('arb','d','accuse'));
  traiterEchange(e,evt('dec','d','a','decision',{enReponseA:'arb',texte:'rester hors ligne'}));
  traiterEchange(e,action('dec','a','accuse'));
  e.budgetOctets = 100;
  const f = ficheMission(e,'a');
  assert.equal(f.decisions[0].texte,'rester hors ligne');
  assert.equal(f.budget.depassement,true);
  assert.deepEqual(ficheMission(e,'b').decisions,[]);
  traiterEchange(e,action('dec','d','invalider'));
  assert.deepEqual(ficheMission(e,'a').decisions,[]);
});

test('mandat remplacé, anciens messages et notes inaccessibles', () => {
  const e = equipe();
  traiterEchange(e,evt('m1','a','b'));
  traiterEchange(e,note('n1'));
  e.revision = 5;
  assert.deepEqual(boite(e,'b'),[]);
  assert.deepEqual(ficheMission(e,'b').memoire,[]);
  rejet(e,{...action('m1','b','accuse'),revision:5},/obsolète/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { appliquerMemoire as appliquer, contexteMission, vuesMemoire, seuilContexte } from './memoire.mjs';

const relire = m => JSON.parse(JSON.stringify(m));
const projet = { id: 'demo', objectif: 'Exporter la sélection', limites: ['Lecture seule'],
  mandat: 'Préparer un exemple', references: ['plan.md'] };
const sujet = { id: 's', titre: 'Export', references: ['analyse.md'] };
const decision = { id: 'D', sujet: 's', choix: 'CSV', motif: 'Import direct',
  alternatives: ['JSON'], consequences: ['Table rectangulaire'], references: ['formats.md'] };
const mission = { id: 'M', sujet: 's', action: 'Tester le format', responsable: 'dev-a', decisions: ['D'] };
const arbitrage = { id: 'Q1', sujet: 's', question: 'Quel encodage ?',
  options: [{ code: 'A', libelle: 'Unicode', consequences: 'Conserve les symboles' },
    { code: 'B', libelle: 'ASCII', consequences: 'Remplace les accents' }],
  conseil: 'A', motif: 'Données multilingues', go: 'Créer le brouillon', reponse: 'Q1A' };
const changement = { id: 'D', choix: 'JSON', motif: 'Données imbriquées', confirmer: true, revisionDecision: 1 };

function base() {
  return appliquer(appliquer({}, 'projet', projet), 'sujet', sujet);
}

function exemple() {
  return appliquer(appliquer(base(), 'decision', decision), 'mission', mission);
}

test('T02 — sous-sujets récursifs, dépendances et identifiants stables après relecture', () => {
  let m = base();
  let parent = 's';
  for (let n = 20; n >= 1; n--) {
    const id = String(n);
    m = appliquer(m, 'sujet', { id, titre: 'Sous-problème ' + n, parent });
    parent = id;
  }
  m = appliquer(m, 'sujet', { id: 'aval', titre: 'Contrôle', dependances: ['1'] });
  const graphe = vuesMemoire(relire(m))['graphe.md'];
  assert.match(graphe, /S_2 -->\|contient\| S_1\b/);
  assert.match(graphe, /S_1 --> S_aval/);
  for (const p of [sujet, { id: 'a', parent: 'a' }, { id: 'b', dependances: ['absent'] }]) {
    assert.throws(() => appliquer(m, 'sujet', { titre: 'Invalide', ...p }));
  }
  m = appliquer(m, 'decision', decision);
  assert.equal(appliquer(m, 'reviser', changement).sujets.aval.etat, 'a_revoir');
});

test('T03 — un arbitrage actif, report et reprise avec les mêmes codes et la portée du GO', () => {
  let m = appliquer(base(), 'arbitrage', arbitrage);
  const autre = { ...arbitrage, id: 'Q2', question: 'Autre question' };
  assert.throws(() => appliquer(m, 'arbitrage', autre), /déjà actif/);
  m = appliquer(m, 'reporter', { id: 'Q1' });
  m = appliquer(m, 'arbitrage', autre);
  assert.doesNotMatch(vuesMemoire(m)['synthese.md'], /Quel encodage/);
  assert.throws(() => appliquer(m, 'reprendre', { id: 'Q1' }));
  m = appliquer(m, 'reporter', { id: 'Q2' });
  m = appliquer(relire(m), 'reprendre', { id: 'Q1' });
  const vue = vuesMemoire(m)['synthese.md'];
  for (const texte of [arbitrage.question, arbitrage.motif, arbitrage.go, arbitrage.reponse,
    ...arbitrage.options.flatMap(o => [o.libelle, o.consequences])]) assert.ok(vue.includes(texte));
  assert.doesNotMatch(vue, /Autre question/);
  const p = { id: 'D', sujet: 's', arbitrage: 'Q1', motif: 'Compatibilité', choix: 'A' };
  assert.throws(() => appliquer(m, 'decision', { ...p, choix: 'GO' }));
  assert.throws(() => appliquer(m, 'decision', { ...p, arbitrage: 'Q2' }));
  m = appliquer(m, 'decision', p);
  assert.equal(m.arbitrage, null);
  assert.equal(m.arbitrages.Q1.etat, 'resolu');
  assert.match(m.decisions.D.alternatives[0], /Remplace les accents/);
  assert.equal(m.projet.mandat, projet.mandat);
  assert.throws(() => appliquer(m, 'reprendre', { id: 'Q1' }));
});

test('T03 — aucune option inventée ou ambiguë', () => {
  for (const p of [{ conseil: 'C' }, { options: [] }, { go: '' }, { options: Array(2).fill(arbitrage.options[0]) }]) {
    assert.throws(() => appliquer(base(), 'arbitrage', { ...arbitrage, ...p }));
  }
});

test('T04 — prévisualisation sans écriture, propagation et relecture dans l’ordre des dépendances', () => {
  let m = exemple();
  m = appliquer(m, 'etape', { id: 'M', etat: 'terminee' });
  m = appliquer(m, 'sujet', { id: 'autre', titre: 'Calcul' });
  m = appliquer(m, 'sujet', { id: 'suite', titre: 'Suite', dependances: ['s'] });
  m = appliquer(m, 'mission', { ...mission, id: 'B', sujet: 'suite', decisions: [], dependances: ['M'] });
  m = appliquer(m, 'mission', { ...mission, id: 'C', decisions: [], dependances: ['B'] });
  m = appliquer(m, 'mission', { ...mission, id: 'libre', decisions: [] });
  const avant = relire(m);
  const impact = { sujets: ['s', 'suite'], missions: ['M', 'B', 'C'] };
  assert.throws(() => appliquer(m, 'decision', { ...changement, confirmer: false }), e => {
    assert.equal(e.code, 'CONTRADICTION');
    assert.deepEqual(e.impact, impact);
    return true;
  });
  assert.deepEqual(m, avant);
  m = appliquer(m, 'reviser', changement);
  assert.deepEqual(m.decisions.D.impact, impact);
  assert.deepEqual(m.sujets.autre, avant.sujets.autre);
  assert.deepEqual(m.missions.libre, avant.missions.libre);
  assert.equal(contexteMission(m, 'libre').bloque, false);
  for (const id of impact.missions) assert.equal(contexteMission(m, id).obsolete, true);
  const revoir = (id, type) => appliquer(m, 'revalider', { id, type, revisionAttendue: m.revision, motif: 'Relu' });
  assert.throws(() => revoir('B'), /obsolète/);
  m = revoir('M');
  m = revoir('B');
  m = revoir('C');
  m = revoir('suite', 'sujet');
  assert.equal(m.sujets.suite.etat, 'ouvert');
  assert.equal(contexteMission(m, 'M').bloque, false);
  assert.equal(contexteMission(m, 'B').bloque, true);
  assert.throws(() => appliquer(m, 'etape', { id: 'B' }), /Dépendance/);
  m = appliquer(m, 'etape', { id: 'M', etat: 'terminee' });
  assert.equal(contexteMission(m, 'B').bloque, false);
});

test('T04/T05 — révisions successives, conservation des alternatives et détection des écritures périmées', () => {
  const avant = exemple();
  const m = appliquer(avant, 'reviser', { ...changement, revisionAttendue: avant.revision });
  assert.throws(() => appliquer(m, 'reviser', changement), /périmée/);
  assert.throws(() => appliquer(m, 'revalider', { id: 'M', motif: 'Lu', revisionAttendue: avant.revision }), /périmée/);
  assert.throws(() => appliquer(m, 'revalider', { id: 'M', motif: 'Lu' }));
  const suite = appliquer(m, 'decision', { ...changement, choix: 'XML', motif: 'Schéma', revisionDecision: 2 });
  assert.deepEqual(suite.decisions.D.historique.map(v => v.choix), ['CSV', 'JSON']);
  assert.equal(suite.decisions.D.revision, 3);
  assert.equal(avant.decisions.D.choix, 'CSV');
  assert.equal(m.decisions.D.choix, 'JSON');
  const vue = vuesMemoire(suite)['decisions.md'];
  for (const terme of ['XML', 'JSON', 'CSV', 'Schéma', 'Import direct', 'Table rectangulaire', 'remplacée']) {
    assert.ok(vue.includes(terme));
  }
});

test('T05 — vues déterministes et régénérables, chemins fixes, aucune mutation des sources', () => {
  assert.deepEqual(vuesMemoire({}), {});
  const p = { ...projet, objectif: 'Vue <img>\n# Suite', references: ['../../analyse.md'] };
  const m = appliquer({}, 'projet', p);
  p.references.push('changement');
  const vues = vuesMemoire(m);
  assert.deepEqual(Object.keys(vues).sort(), ['decisions.md', 'graphe.md', 'missions.md', 'progression.md', 'synthese.md']);
  for (const contenu of Object.values(vues)) assert.match(contenu, /révision 1/);
  assert.doesNotMatch(vues['synthese.md'], /<img>|\n# Suite|changement/);
  assert.match(vues['synthese.md'], /analyse.md/);
  const copie = relire(m);
  vues['synthese.md'] = 'interruption';
  assert.deepEqual(vuesMemoire(copie), vuesMemoire(m));
  assert.deepEqual(m, copie);
});

test('T10 — quatre décisions sur 80, puis suspension avant validation', () => {
  let m = base();
  for (let i = 1; i <= 80; i++) {
    m = appliquer(m, 'decision', { ...decision, id: 'D' + i, choix: 'choix-' + i, references: ['source-' + i] });
  }
  const decisions = ['D2', 'D5', 'D40', 'D79'];
  m = appliquer(m, 'mission', { ...mission, decisions });
  m = appliquer(m, 'etape', { id: 'M', derniere: 'Exemple prêt' });
  m = appliquer(m, 'reviser', { ...changement, id: 'D80' });
  const c = contexteMission(m, 'M');
  assert.deepEqual(c.decisions.map(d => d.id), decisions);
  assert.equal(c.bloque, false);
  assert.doesNotMatch(JSON.stringify(c), /choix-80|source-80|historique|alternatives/);
  assert.equal(c.mandat, projet.mandat);
  assert.deepEqual(c.limites, projet.limites);
  m = appliquer(m, 'reviser', { ...changement, id: 'D5' });
  const dernier = contexteMission(relire(m), 'M');
  assert.equal(dernier.obsolete, true);
  assert.equal(dernier.bloque, true);
  assert.equal(dernier.decisions[1].revisionLue, 1);
  assert.equal(dernier.decisions[1].revision, 2);
  assert.throws(() => appliquer(m, 'etape', { id: 'M', etat: 'terminee' }), /obsolète/);
  m.missions.M.etat = 'en_cours';
  assert.equal(contexteMission(m, 'M').bloque, true);
  assert.throws(() => appliquer(m, 'etape', { id: 'M' }), /obsolète/);
});

test('T11 — seuils inclusifs, aucun relais automatique sans les trois conditions', () => {
  const agent = { fiable: true, capacite: 1000, execution: true, interactif: false, stable: true };
  for (const [utilise, action] of [[499, 'continuer'], [500, 'consolider'], [699, 'consolider'],
    [700, 'preparer'], [849, 'preparer'], [850, 'reprendre'], [1000, 'reprendre']]) {
    const s = seuilContexte({ ...agent, utilise });
    assert.deepEqual(s, { action, fiable: true, pourcentage: utilise / 10, automatique: utilise >= 850 });
  }
  for (const p of [{ interactif: true }, { interactif: undefined }, { execution: false }, { stable: false }]) {
    const s = seuilContexte({ ...agent, utilise: 900, ...p });
    assert.equal(s.action, 'reprendre');
    assert.equal(s.automatique, false);
  }
});

test('T11 — mesure absente ou invalide, repli sur le volume et les jalons sans pourcentage', () => {
  const mesure = { fiable: true, utilise: 99, capacite: 100 };
  for (const p of [{ fiable: false }, { capacite: 0 }, { capacite: Infinity }, { utilise: -1 }, { utilise: NaN }]) {
    assert.deepEqual(seuilContexte({ ...mesure, ...p, jalon: true }),
      { action: 'consolider', fiable: false, automatique: false });
  }
  assert.equal(seuilContexte().action, 'continuer');
  for (const [volume, action] of [['moyen', 'consolider'], ['eleve', 'preparer'], ['critique', 'reprendre']]) {
    assert.deepEqual(seuilContexte({ volume }), { action, fiable: false, automatique: false });
  }
});

test('T12 — reprise à froid hors campagne, étapes, blocage motivé, références et prochaines actions', () => {
  let m = appliquer(base(), 'decision', decision);
  m = appliquer(m, 'mission', { ...mission, position: 'Étape 2', limites: ['Sans réseau'],
    criteres: ['Exemple lisible'], references: ['test.md'] });
  assert.throws(() => appliquer(m, 'etape', { id: 'M', etat: 'bloquee' }));
  m = appliquer(m, 'etape', { id: 'M', etat: 'bloquee', motif: 'Fichier absent', essais: ['Test vide'] });
  assert.equal(contexteMission(m, 'M').bloque, true);
  m = appliquer(m, 'etape', { id: 'M', fichiers: ['test.csv'], preuves: ['résultat'], derniere: 'Écrit' });
  m = appliquer(m, 'etape', { id: 'M', fichiers: ['test.csv'], prochaine: 'Relire' });
  const c = contexteMission(relire(m), 'M');
  assert.equal(c.bloque, false);
  assert.equal(c.campagne, '');
  assert.equal(c.objectif, projet.objectif);
  assert.equal(c.position, 'Étape 2');
  assert.equal(c.action, mission.action);
  assert.deepEqual(c.references, ['plan.md', 'analyse.md', 'test.md', 'formats.md']);
  assert.deepEqual(c.limites, ['Lecture seule', 'Sans réseau']);
  assert.deepEqual(c.fichiers, ['test.csv']);
  assert.deepEqual(c.essais, ['Test vide']);
  assert.deepEqual(c.preuves, ['résultat']);
  assert.deepEqual(c.criteres, ['Exemple lisible']);
  assert.equal(c.derniere, 'Écrit');
  assert.equal(c.prochaine, 'Relire');
  assert.ok(m.historique.some(h => h.motif === 'Fichier absent'));
  const fiche = contexteMission(m, 'M');
  fiche.preuves.push('hors registre');
  assert.deepEqual(contexteMission(m, 'M'), c);
  assert.match(vuesMemoire(m)['missions.md'], /Relire/);
});

test('T13 — confidentialité dès la création, y compris les historiques et les dépendances indirectes', () => {
  const marque = 'TEMOIN-CONFIDENTIEL';
  const verifier = m => assert.ok(!JSON.stringify([m, vuesMemoire(m), contexteMission(m, 'M')]).includes(marque));
  let m = appliquer({}, 'projet', { id: 'p', prive: true, objectif: marque, campagne: marque });
  m = appliquer(m, 'sujet', { id: 's', titre: marque, references: [marque], prive: false });
  m = appliquer(m, 'arbitrage', { ...arbitrage, question: marque, motif: marque, reponse: marque });
  m = appliquer(m, 'decision', { ...decision, choix: marque, motif: marque, arbitrage: 'Q1' });
  m = appliquer(m, 'mission', { ...mission, action: marque, responsable: marque });
  m = appliquer(m, 'etape', { id: 'M', fichiers: [marque], derniere: marque, preuves: [marque], inconnu: marque });
  m = appliquer(m, 'reviser', { ...changement, motif: marque, choix: marque });
  m = appliquer(m, 'revalider', { id: 'M', motif: marque, revisionAttendue: m.revision });
  verifier(m);
  assert.equal(contexteMission(m, 'M').bloque, true);
  assert.equal(contexteMission(m, 'M').action, undefined);
  m = appliquer(base(), 'decision', { ...decision, prive: true, motif: marque });
  m = appliquer(m, 'mission', { ...mission, action: marque });
  m = appliquer(m, 'mission', { ...mission, id: 'B', dependances: ['M'], decisions: [], action: marque });
  verifier(m);
  assert.equal(contexteMission(m, 'B').prive, true);
  m = appliquer(base(), 'mission', { ...mission, prive: true, decisions: [], action: marque });
  verifier(m);
  assert.throws(() => appliquer(exemple(), 'etape', { id: 'M', prive: true, derniere: marque }));
});

test('T13 — pas de rattachement implicite, références inconnues et chemins refusés', () => {
  assert.throws(() => appliquer({}, 'sujet', sujet));
  assert.throws(() => appliquer(base(), 'mission', mission));
  assert.throws(() => appliquer(base(), 'projet', projet));
  assert.throws(() => appliquer(base(), 'inconnue', sujet));
  assert.throws(() => appliquer(base(), 'sujet', { ...sujet, id: 'x', prive: 'false' }));
  for (const id of ['../fichier', '__proto__', 'constructor', 'prototype', 'x:y', 'a/b', '', 3]) {
    assert.throws(() => appliquer({}, 'projet', { ...projet, id }));
  }
});

test('T03/T04 — la contradiction laisse la question active, la confirmation la clôt sans étendre le mandat', () => {
  let m = appliquer(exemple(), 'arbitrage', arbitrage);
  const proposition = { ...changement, arbitrage: 'Q1', choix: 'A', confirmer: false };
  assert.throws(() => appliquer(m, 'reviser', proposition), e => {
    assert.equal(e.avant, 'CSV');
    assert.equal(e.apres, 'Unicode');
    assert.equal(e.revisionDecision, 1);
    assert.deepEqual(e.impact.missions, ['M']);
    return true;
  });
  assert.equal(m.arbitrage, 'Q1');
  assert.equal(m.missions.M.etat, 'prete');
  m = appliquer(m, 'reviser', { ...proposition, confirmer: true, revisionAttendue: m.revision });
  assert.equal(m.arbitrage, null);
  assert.equal(m.missions.M.etat, 'a_revoir');
  assert.equal(m.projet.mandat, projet.mandat);
});

test('T13 — héritage privé du parent, des prérequis et des arbitrages, sans exfiltration par erreur', () => {
  const marque = 'TEMOIN-CONFIDENTIEL';
  let m = appliquer(base(), 'sujet', { id: 'secret', titre: marque, prive: true });
  m = appliquer(m, 'sujet', { id: 'enfant', parent: 'secret', titre: marque });
  m = appliquer(m, 'sujet', { id: 'aval', dependances: ['enfant'], titre: marque });
  m = appliquer(m, 'arbitrage', { ...arbitrage, sujet: 'aval', question: marque });
  m = appliquer(m, 'decision', { ...decision, sujet: 'aval', arbitrage: 'Q1', choix: marque });
  assert.throws(() => appliquer(m, 'reviser', { ...changement, choix: marque, confirmer: false }), e => {
    assert.equal(e.code, 'CONTRADICTION');
    assert.ok(!JSON.stringify(e).includes(marque));
    return true;
  });
  assert.ok(!JSON.stringify([m, vuesMemoire(m)]).includes(marque));
  assert.throws(() => appliquer(base(), 'arbitrage', { ...arbitrage, id: 'null' }));
  const ouvert = appliquer(base(), 'arbitrage', arbitrage);
  assert.throws(() => appliquer(ouvert, 'decision', { ...decision, arbitrage: 'Q1', prive: true }));
});

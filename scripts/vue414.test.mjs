import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { tableauEquipes, vueEquipes } from './vue414.mjs';

const agent = (id, parent, options) => ({
  id, parent, specialite: 'Recette', etat: 'actif', autonomie: 'S1', recu: true,
  modele: 'Alpha', confirme: 'Bravo', motif: 'quota', ...options
});
const equipe = (options = {}) => ({
  id: 'm1', nom: 'Rapport', dev: 'd1', cadre: 'c1', hote: 'atelier', profil: 'societe',
  prive: false, etat: 'actif', risque: 'complexe', revision: 'r2', objectif: 'Publier',
  agents: [agent('f2', 'f1', { etat: 'attente', dependances: ['f1', 'f1'] }),
    agent('f1', 'd1', { activite: '2026-12-29T11:00:00Z' })],
  qualite: { valide: true, manques: [] }, alertes: [], ...options
});
const modes = ['resume', 'equipes', 'detail', 'alertes', 'modeles', 'delegation', 'ressources'];

test('résumé sur une ligne, missions et descendants dédupliqués, relevé partiel même vide', () => {
  const e = equipe();
  e.agents.push(e.agents[0]);
  const s = vueEquipes([e, e, equipe({ id: 'm2' })], { partiel: true });
  assert.match(s, /2 équipes · 2 agents · 1 actif · 0 alerte · relevé partiel/);
  assert.doesNotMatch(s, /\n|Rapport|Bravo/);
  for (const mode of modes) {
    assert.match(vueEquipes([], { mode, id: 'd1', partiel: true }), /partiel/);
  }
});

test('détail par mission ou DEV, jamais par homonyme, archives écartées', () => {
  const lot = [equipe(), equipe({ id: 'm2', dev: 'd2', objectif: 'Autre', profil: 'perso' }),
    equipe({ id: 'm3', archive: true, objectif: 'Archive' })];
  const detail = id => vueEquipes(lot, { mode: 'detail', id });
  assert.equal(detail('m1'), detail('d1'));
  assert.match(detail('d1'), /Publier.*CADRE c1.*révision r2.*qualité validée/);
  assert.doesNotMatch(detail('d1'), /Autre|perso|Archive/);
  assert.match(detail('Rapport'), /Aucune équipe visible/);
  assert.match(detail('m3'), /Aucune équipe visible/);
  assert.throws(() => vueEquipes(lot, { mode: 'detail' }), /identifiant/);
  assert.throws(() => vueEquipes(lot, { mode: 'absurde' }), /Mode/);
});

test('arbre ordonné, parenté distincte des dépendances, activité inconnue', () => {
  const e = equipe();
  e.agents.push(agent('ancien', 'f1', { statut: 'archive' }));
  const s = vueEquipes([e], { mode: 'equipes' });
  assert.match(s, /Charge 1\/2/);
  assert.match(s, /Recette · f1.*activité 2026-12-29T11:00:00Z.*\n  - .*Recette · f2.*activité inconnue · dépend de f1 ·/);
  assert.doesNotMatch(s, /ancien|Invalid Date/);
  const a = agent('a', 'b', { activite: 'invalide' });
  const b = agent('b', 'a', { dependances: ['caché'] });
  const groupes = tableauEquipes([equipe({ agents: [a, b, agent('c', 'absent')] })]).groupes;
  assert.equal(groupes[0].lignes.length, 3);
  assert.doesNotMatch(JSON.stringify(groupes), /caché|absent|invalide/);
});

test('alertes et délégation ne déduisent aucune infraction des reçus manquants', () => {
  const e = equipe({ qualite: { valide: false, manques: ['revue'] } });
  e.agents[0].recu = false;
  const alertes = () => vueEquipes([e, equipe({ id: 'autre' })], { mode: 'alertes' });
  assert.match(alertes(), /Délégation non vérifiable/);
  assert.match(alertes(), /manque revue/);
  assert.doesNotMatch(alertes(), /infraction|autre|Bravo/i);
  e.alertes.push('Infraction confirmée par le DEV');
  const delegation = vueEquipes([e], { mode: 'delegation' });
  assert.match(delegation, /Infraction confirmée par le DEV/);
  assert.match(delegation, /parent f1 · S1 · délégation non vérifiable/);
  assert.doesNotMatch(delegation, /quota/);
});

test('modèles demandés et confirmés distincts, ressources par hôte sur fils uniques', () => {
  const e = equipe();
  delete e.agents[0].confirme;
  const s = vueEquipes([e], { mode: 'modeles' });
  assert.match(s, /demandé Alpha · confirmé Bravo · quota/);
  assert.match(s, /demandé Alpha · confirmé inconnu/);
  const r = vueEquipes([e, equipe({ id: 'm2' }), equipe({ id: 'm3', hote: 'poste', agents: [] })], { mode: 'ressources' });
  assert.match(r, /- atelier · Charge 1\/2/);
  assert.match(r, /- poste · Charge 0\/0/);
  assert.doesNotMatch(r, /Bravo/);
});

test('missions privées neutres dans les deux rendus et aucune mutation', () => {
  const e = equipe({ prive: true, nom: 'SECRET', alertes: ['SECRET'], messages: ['SECRET'], preuves: ['SECRET'] });
  const initial = structuredClone(e);
  for (const mode of modes) {
    const opts = { mode, id: 'm1' };
    const s = vueEquipes([e], opts) + JSON.stringify(tableauEquipes([e], opts));
    assert.doesNotMatch(s, /SECRET|Publier|m1|d1|f1|Alpha|Bravo|societe|atelier/);
    if (mode !== 'resume') assert.match(s, /Mission privée/);
  }
  assert.deepEqual(e, initial);
});

test('Markdown inerte, aucun message, chemin de mandat ou preuve dans le rendu', () => {
  const attaque = '<script>&\n## **titre** [ici](javascript:bad)|\u202e';
  const e = equipe({ nom: attaque, alertes: [attaque], messages: ['SECRET'], preuves: ['SECRET'] });
  Object.assign(e.agents[0], { motif: attaque, perimetre: ['SECRET'] });
  const s = vueEquipes([e], { mode: 'detail', id: 'd1' });
  assert.doesNotMatch(s, /<script>|\n## \*\*|\*\*titre|\[ici\]\(|\||\u202e|SECRET/);
  assert.match(s, /&lt;script&gt;&amp;/);
  assert.doesNotMatch(JSON.stringify(tableauEquipes([e])), /SECRET/);
});

test('anciens relevés et maquette conservés, rendu navigateur en texte seul', () => {
  const dossier = ['assets/tableau/', '../assets/tableau/'].map(p => new URL(p, import.meta.url))
    .find(url => existsSync(new URL('app.js', url)));
  const lire = nom => readFileSync(new URL(nom, dossier), 'utf8');
  const app = lire('app.js'), page = lire('index.html');
  const vue = app.slice(app.indexOf('async function afficherEquipes'), app.indexOf('function afficherPoint('));
  assert.match(page, /id="equipes-dev" hidden/);
  assert.match(vue, /!Array.isArray\(point\?\.equipes\)/);
  assert.ok(vue.indexOf('if (zone.hidden) return') < vue.indexOf("import('./vue414.mjs')"));
  assert.match(vue, /textContent/);
  assert.doesNotMatch(vue, /innerHTML|fetch\(|localStorage|sessionStorage/);
  assert.doesNotMatch(app, /\b(confirm|alert|prompt)\(/);
  const maquette = existsSync(new URL('maquette.html', dossier)) ? lire('maquette.html')
    : readFileSync(new URL('../base/assets/tableau/maquette.html', import.meta.url), 'utf8');
  for (const [, id] of app.matchAll(/\$\('#([a-z0-9-]+)/g)) {
    assert.ok(page.includes('id="' + id + '"') && maquette.includes('id="' + id + '"'), id);
  }
});

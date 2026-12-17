import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { commandeContinuite as commande } from './continuite.mjs';

const moduleURL = new URL('./continuite.mjs', import.meta.url).href;
const recus = f => ({ action: f.action, cible: f.cible, accuse: 'recu-' + f.action });
const appeler = (cfg, verbe, d) => commande(cfg, ['continuite', verbe], d);
const refuse = (fonction, motif) => assert.throws(fonction, { code: 2, motif });
const config = (cfg, ajouts) => ({ ...cfg, continuite: { ...cfg.continuite, ...ajouts } });
const partition = (cfg, ...joignables) => config(cfg, { joignables });
const fichier = cfg => path.join(cfg.etat, 'continuite', 'registre.json');
const somme = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const candidat = createHash('sha256').update(somme(new URL(moduleURL)))
  .update(somme(new URL('./continuite-repliques.mjs', import.meta.url))).digest('hex');

function banc(t, nombre) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'continuite-'));
  t.after(() => fs.rmSync(racine, { recursive: true, force: true, maxRetries: 3 }));
  const ids = ['a', 'b', 'c'].slice(0, nombre);
  t.diagnostic('Dossiers simulés · ' + process.platform + ' ' + process.arch + ' · Node ' +
    process.version + ' · votants ' + nombre + ' · modules ' + candidat);
  const votants = {}, effets = [], instances = {};
  for (const id of ids) {
    votants[id] = path.join(racine, id);
    fs.mkdirSync(votants[id]);
    instances[id] = { hote: 'atelier', profil_id: 'p1', etat: votants[id],
      continuite: { id, groupe: 'g1', votants, agent: id + '1',
        autoriser: () => true,
        executer(f) { effets.push(f.action); return recus(f); } } };
  }
  appeler(instances.a, 'initialiser');
  return { ...instances, racine, effets };
}

function contrat(mission, proprietaire = 'a', type = 'atelier', mandat = 1) {
  return { projet: 'p', mission, mandat, proprietaire, agent: proprietaire + '1',
    action: 'action-' + mission, cible: 'cible-' + mission, portee: 'compiler', type };
}

function preparer(cfg, mission = 'm', date = new Date().toISOString()) {
  const { fiche } = appeler(cfg, 'attribuer', contrat(mission));
  return appeler(cfg, 'point', { fiche,
    point: { id: 's1', date, tests: ['unitaire'], prochaine_action: 'compiler' } }).fiche;
}

const verifierPoint = f => ({ id: f.point.id, verifie: true, ecarts: [] });
function processus(cfg, source, sortie = 0) {
  const code = [
    "import fs from 'node:fs';",
    'import { commandeContinuite as commande } from ' + JSON.stringify(moduleURL) + ';',
    'const cfg = JSON.parse(process.argv[1]);',
    'cfg.continuite.autoriser = () => true;',
    source
  ].join('\n');
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code, JSON.stringify(cfg)],
    { windowsHide: true, timeout: 15000, encoding: 'utf8' });
  assert.equal(r.status, sortie, r.stderr || String(r.error));
  return r.stdout ? JSON.parse(r.stdout) : null;
}

test('T25 deux réveils sans poste, actes réservés suspendus, retour incrémental', t => {
  const { a, effets } = banc(t, 1);
  for (const type of ['windows', 'humain', 'atelier']) appeler(a, 'attribuer', contrat(type, 'a', type));
  const premier = appeler(a, 'reveil');
  assert.deepEqual(premier.missions.map(f => f.etat), ['attente', 'attente', 'confirmee']);
  appeler(a, 'attribuer', contrat('suite'));
  const second = appeler(a, 'reveil');
  assert.deepEqual(effets, ['action-atelier', 'action-suite']);
  const retour = appeler(a, 'synchroniser', JSON.stringify({ depuis: premier.revision }));
  assert.deepEqual(retour.journal.map(j => j.verbe), ['attribuer', 'intention', 'effet']);
  assert.deepEqual(appeler(a, 'synchroniser', { depuis: second.revision }).journal, []);
  assert.equal(appeler(a, 'attribuer', contrat('suite')).nouvelle, false);
  assert.equal(appeler(a, 'effet', retour.missions.at(-1)).doublon, true);
  assert.equal(effets.length, 2);
  refuse(() => appeler(a, 'effet', retour.missions[0]), 'suspendue');
  refuse(() => appeler(a, 'synchroniser', { depuis: second.revision + 1 }), 'revision');
});

test('T25 aucun démarrage implicite ni substitution du profil ou de l’identité', t => {
  const { a, b } = banc(t, 2);
  assert.deepEqual(appeler({}, 'etat'), { actif: false });
  refuse(() => appeler({}, 'reveil'), 'configuration');
  refuse(() => appeler(a, 'initialiser'), 'deja_initialise');
  for (const faux of [{ ...a, profil_id: 'p2' }, { ...a, hote: 'local' },
    config(a, { id: 'b' }), config(a, { votants: { a: a.etat } })])
    refuse(() => appeler(faux, 'etat'), 'identite');
  refuse(() => appeler(config(a, { votants: { a: a.etat, b: a.etat } }), 'etat'), 'dossiers');
  refuse(() => appeler(b, 'attribuer', contrat('m')), 'ancien_mandat');
  refuse(() => appeler(a, 'attribuer', { ...contrat('m'), profil_id: 'p2' }), 'identite');
  assert.equal(appeler(a, 'etat').missions.length, 0);
});

test('T26 partition à deux, ancien agent vivant et message tardif', t => {
  const { a, b, effets } = banc(t, 2);
  const { fiche } = appeler(a, 'attribuer', contrat('m'));
  const seul = partition(a, 'a', 'a');
  refuse(() => appeler(seul, 'effet', fiche), 'majorite_indisponible');
  refuse(() => appeler(partition(b, 'b'), 'elire', { mandat: 1 }), 'majorite_indisponible');
  refuse(() => appeler(seul, 'attribuer', contrat('autre')), 'majorite_indisponible');
  assert.deepEqual(effets, []);
  appeler(a, 'effet', fiche);
  refuse(() => appeler(a, 'effet', fiche), 'fiche_perimee');
  refuse(() => appeler(b, 'elire', { mandat: 0 }), 'ancien_mandat');
  assert.deepEqual(appeler(a, 'etat'), appeler(b, 'etat'));
  assert.equal(somme(fichier(a)) === somme(fichier(b)), false);
  assert.equal(appeler(b, 'etat').missions[0].accuse, 'recu-action-m');
  assert.equal(effets.length, 1);
});

test('T26 refus de collision, changement de portée, usurpation ou révision périmée', t => {
  const { a, b, effets } = banc(t, 2);
  const { fiche } = appeler(a, 'attribuer', contrat('m'));
  refuse(() => appeler(a, 'attribuer', { ...contrat('n'), cible: fiche.cible }), 'cible_occupee');
  refuse(() => appeler(a, 'attribuer', { ...contrat('n'), action: fiche.action }), 'action_connue');
  refuse(() => appeler(a, 'attribuer', { ...contrat('m'), portee: 'livrer' }), 'conflit_mission');
  refuse(() => appeler(a, 'effet', { ...fiche, portee: 'livrer' }), 'fiche_perimee');
  refuse(() => appeler(config(a, { agent: 'a2' }), 'effet', fiche), 'proprietaire');
  refuse(() => appeler(b, 'effet', fiche), 'proprietaire');
  refuse(() => appeler(a, 'effet', { ...fiche, revision: 0 }), 'fiche_perimee');
  assert.equal(effets.length, 0);
});

test('T27 perte du coordinateur, majorité, gel et exclusion effective à la ressource', t => {
  const { a, b, c } = banc(t, 3);
  const ancien = preparer(a);
  const majorite = partition(b, 'b', 'c');
  const election = appeler(majorite, 'elire', { mandat: 1 });
  assert.ok(election.mandat > ancien.mandat);
  const fiche = election.missions[0];
  assert.equal(fiche.etat, 'suspendue');
  const demande = { fiche, proprietaire: 'b', agent: 'b1' };
  const limite = config(majorite, { verifierPoint });
  refuse(() => appeler(limite, 'reprendre', demande), 'exclusion_non_prouvee');
  assert.equal(appeler(limite, 'reveil').resultats.length, 0);
  let seuil = ancien.mandat, ecritures = 0;
  function ressource(f) {
    if (f.mandat !== seuil) throw Error('mandat refusé');
    ecritures++;
    return recus(f);
  }
  const pret = config(limite, { exclure: (_, n) => { seuil = n.mandat; return true; }, executer: ressource });
  const transfert = appeler(pret, 'reprendre', demande);
  assert.ok(transfert.fiche.mandat > election.mandat);
  refuse(() => appeler(partition(a, 'a'), 'effet', ancien), 'majorite_indisponible');
  assert.throws(() => ressource(ancien), /mandat refusé/);
  refuse(() => appeler(a, 'effet', ancien), 'ancien_mandat');
  refuse(() => appeler(a, 'attribuer', contrat('tardif')), 'ancien_mandat');
  refuse(() => appeler(c, 'elire', { mandat: 1 }), 'ancien_mandat');
  assert.equal(appeler(pret, 'effet', transfert.fiche).fiche.etat, 'confirmee');
  assert.equal(ecritures, 1);
  assert.deepEqual(appeler(a, 'etat').missions, appeler(c, 'etat').missions);
});

test('T27 deux processus ne peuvent pas engager une relève pendant un effet', t => {
  const { a, b } = banc(t, 3);
  const { fiche } = appeler(a, 'attribuer', contrat('m'));
  let conflit;
  const cfg = config(a, { executer(f) {
    conflit = processus(partition(b, 'b', 'c'), [
      "try { commande(cfg,['elire'],{mandat:1}) }",
      "catch (e) { console.log(JSON.stringify(e.motif)) }"
    ].join(' '));
    return recus(f);
  } });
  assert.equal(appeler(cfg, 'effet', fiche).fiche.etat, 'confirmee');
  assert.equal(conflit, 'majorite_indisponible');
});

test('T28 agent neuf, projet et mémoire relus, fichier divergent préservé', t => {
  const { a, racine } = banc(t, 1);
  const travail = path.join(racine, 'travail');
  fs.writeFileSync(travail, 'version initiale');
  const copie = path.join(racine, 'copie');
  fs.copyFileSync(travail, copie);
  const reference = somme(travail);
  const date = new Date(Date.now() - 3000).toISOString();
  const original = preparer(a, 'm', date);
  fs.writeFileSync(travail, 'plus récent');
  const neuf = config(a, { agent: 'a2' });
  const lu = processus(neuf, "console.log(JSON.stringify(commande(cfg,['etat']).missions[0]))");
  assert.deepEqual(lu, original);
  assert.equal(lu.projet, 'p');
  assert.equal(lu.revision, 2);
  assert.deepEqual(lu.point.tests, ['unitaire']);
  assert.equal(lu.point.prochaine_action, 'compiler');
  assert.equal(appeler(neuf, 'reveil').resultats.length, 0);
  const [fiche] = appeler(neuf, 'elire', { mandat: 1 }).missions;
  let exclusions = 0;
  const controle = config(neuf, {
    verifierPoint: f => ({ ...verifierPoint(f), ecarts: somme(travail) !== reference ? ['travail'] : [] }),
    exclure() { exclusions++; return true; }
  });
  const demande = { fiche, proprietaire: 'a', agent: 'a2' };
  const ecart = appeler(controle, 'reprendre', demande);
  assert.equal(ecart.reprise, false);
  assert.equal(ecart.ecarts, 1);
  assert.ok(ecart.ecart_ms >= 3000);
  assert.equal(fs.readFileSync(travail, 'utf8'), 'plus récent');
  assert.equal(exclusions, 0);
  const espace = path.join(racine, 'reprise');
  fs.copyFileSync(copie, espace, fs.constants.COPYFILE_EXCL);
  const reprise = appeler(config(controle, {
    verifierPoint: f => ({ ...verifierPoint(f), verifie: somme(espace) === reference })
  }), 'reprendre', demande);
  assert.equal(reprise.reprise, true);
  t.diagnostic('Âge du point en ms ' + ecart.ecart_ms + ' · divergences ' + ecart.ecarts);
  assert.equal(exclusions, 1);
  assert.equal(fs.readFileSync(travail, 'utf8'), 'plus récent');
  refuse(() => appeler(a, 'effet', original), 'ancien_mandat');
});

test('T29 arrêt brutal après effet, relecture seule après perte de l’accusé', t => {
  const { a, b, racine } = banc(t, 3);
  const cible = path.join(racine, 'cible');
  const { fiche } = appeler(a, 'attribuer', contrat('m'));
  processus(a, [
    'cfg.continuite.executer = f => {',
    ' fs.appendFileSync(' + JSON.stringify(cible) + ', f.action + "\\n");',
    ' process.exit(27);',
    '};',
    "commande(cfg, ['reveil']);"
  ].join('\n'), 27);
  const [incertaine] = appeler(b, 'etat').missions;
  assert.equal(incertaine.etat, 'incertain');
  refuse(() => appeler(a, 'effet', fiche), 'fiche_perimee');
  refuse(() => appeler(a, 'effet', incertaine), 'relecture_requise');
  refuse(() => appeler(a, 'reprendre', { fiche: incertaine, proprietaire: 'b', agent: 'b1' }),
    'reprise_interdite');
  const elu = appeler(b, 'elire', { mandat: 1 });
  assert.equal(elu.missions[0].etat, 'incertain');
  refuse(() => appeler(config(a, { relire: recus }), 'relire', elu.missions[0]), 'proprietaire');
  const sansPreuve = config(b, { relire: () => { throw Error('indisponible'); } });
  assert.equal(appeler(sansPreuve, 'reveil').missions[0].etat, 'incertain');
  const mensonge = config(b, { relire: f => ({ ...recus(f), cible: 'autre' }) });
  assert.equal(appeler(mensonge, 'relire', elu.missions[0]).fiche.etat, 'incertain');
  let lectures = 0;
  const retour = config(b, { relire(f) {
    lectures++;
    if (fs.readFileSync(cible, 'utf8') === f.action + '\n') return recus(f);
  } });
  assert.equal(appeler(retour, 'reveil').missions[0].etat, 'confirmee');
  assert.equal(appeler(retour, 'reveil').resultats.length, 0);
  assert.equal(lectures, 1);
  assert.equal(fs.readFileSync(cible, 'utf8'), 'action-m\n');
  t.diagnostic('Cible sur disque · 1 effet · ' + lectures + ' relecture probante');
});

test('T29 perte de réponse, révocation et reprise sans renvoi aveugle', t => {
  const { a } = banc(t, 1);
  const { fiche } = appeler(a, 'attribuer', contrat('m'));
  let appels = 0;
  const cible = config(a, { executer() { appels++; throw Error('réponse perdue'); } });
  const incertaine = appeler(cible, 'effet', fiche).fiche;
  assert.equal(incertaine.etat, 'incertain');
  assert.equal(appeler(cible, 'reveil').missions[0].etat, 'incertain');
  const revoque = config(cible, { autoriser: () => false, relire: recus });
  refuse(() => appeler(revoque, 'relire', incertaine), 'droits_ou_adaptateur');
  assert.equal(appeler(revoque, 'reveil').missions[0].etat, 'incertain');
  assert.equal(appels, 1);
});

test('T30 coordinateur et copie perdus, retours désordonnés et droits réexaminés', t => {
  const { a, b, c, effets, racine } = banc(t, 3);
  const ancien = preparer(a);
  const stockage = path.join(racine, 's1');
  fs.writeFileSync(stockage, JSON.stringify(ancien.point));
  const reference = somme(stockage);
  const verifier = f => ({ id: f.point.id, verifie: somme(stockage) === reference, ecarts: [] });
  appeler(a, 'attribuer', contrat('independante', 'c'));
  fs.renameSync(stockage, stockage + '.hors-ligne');
  const isole = partition(c, 'c');
  refuse(() => appeler(isole, 'reveil'), 'majorite_indisponible');
  const relais = partition(b, 'b', 'c');
  const [fiche] = appeler(relais, 'elire', { mandat: 1 }).missions;
  const demande = { fiche, proprietaire: 'b', agent: 'b1' };
  const limite = config(relais, { verifierPoint: verifier, exclure: () => true });
  refuse(() => appeler(limite, 'reprendre', demande), 'copie_non_verifiee');
  const mauvais = config(limite, { verifierPoint: () => ({ id: 's0', verifie: true, ecarts: [] }) });
  refuse(() => appeler(mauvais, 'reprendre', demande), 'copie_non_verifiee');
  const sur = limite;
  const interdit = config(sur, { autoriser: () => false });
  refuse(() => appeler(interdit, 'reprendre', demande), 'droits');
  appeler(partition(c, 'b', 'c'), 'reveil');
  assert.deepEqual(effets, ['action-independante']);
  appeler(partition(a, 'c', 'a'), 'reveil');
  refuse(() => appeler(a, 'effet', ancien), 'fiche_perimee');
  fs.renameSync(stockage + '.hors-ligne', stockage);
  refuse(() => appeler(interdit, 'reprendre', demande), 'droits');
  assert.equal(appeler(sur, 'reprendre', demande).reprise, true);
  refuse(() => appeler(sur, 'reprendre', demande), 'ancien_mandat');
  appeler(interdit, 'reveil');
  assert.equal(effets.length, 1);
  for (const cfg of [c, a, sur, a, sur, c]) appeler(cfg, 'reveil');
  assert.deepEqual(effets, ['action-independante', 'action-m']);
  assert.deepEqual(appeler(a, 'etat'), appeler(c, 'etat'));
});

test('T30 écriture interrompue en minorité, compteur réservé et réconciliation', t => {
  const { a, b, c, effets } = banc(t, 3);
  // Interrompre la publication après les trois promesses et la première copie.
  processus(a, [
    'const renommer = fs.renameSync;',
    'let copies = 0;',
    'fs.renameSync = (...args) => { renommer(...args); if (++copies === 4) process.exit(31); };',
    "commande(cfg,['attribuer']," + JSON.stringify(contrat('incomplete')) + ');'
  ].join('\n'), 31);
  const isolee = JSON.parse(fs.readFileSync(fichier(a))).contenu.etat;
  assert.equal(isolee.missions[0].mission, 'incomplete');
  const majorite = partition(b, 'b', 'c');
  const nouvelle = appeler(majorite, 'elire', { mandat: 1 });
  assert.ok(nouvelle.mandat > isolee.revision);
  assert.deepEqual(nouvelle.missions, []);
  assert.deepEqual(appeler(a, 'reveil').missions, []);
  assert.equal(effets.length, 0);
  assert.equal(JSON.parse(fs.readFileSync(fichier(c))).contenu.etat.revision, nouvelle.revision);
});

test('T30 copie corrompue, stockage absent et refus sans majorité intacte', t => {
  const { a, b, c, effets } = banc(t, 3);
  appeler(a, 'attribuer', contrat('m'));
  const copie = JSON.parse(fs.readFileSync(fichier(c)));
  copie.contenu.etat.missions[0].agent = 'autre';
  fs.writeFileSync(fichier(c), JSON.stringify(copie));
  refuse(() => appeler(a, 'reveil'), 'integrite');
  fs.renameSync(fichier(b), fichier(b) + '.indisponible');
  refuse(() => appeler(partition(a, 'a', 'b'), 'reveil'), 'majorite_indisponible');
  assert.equal(effets.length, 0);
});

test('T30 changement pendant l’exclusion, aucun redémarrage sur contrôle périmé', t => {
  const { a, b, effets } = banc(t, 2);
  const fiche = preparer(a);
  let change = false;
  const cfg = config(a, {
    verifierPoint: f => ({ ...verifierPoint(f), ecarts: change ? ['travail'] : [] }),
    exclure() { change = true; return true; }
  });
  refuse(() => appeler(cfg, 'reprendre', { fiche, proprietaire: 'b', agent: 'b1' }), 'ecart_apres_exclusion');
  assert.equal(appeler(a, 'reveil').missions[0].etat, 'suspendue');
  assert.equal(appeler(b, 'reveil').missions[0].etat, 'suspendue');
  assert.equal(effets.length, 0);
});

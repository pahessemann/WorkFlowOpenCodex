import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { coordination, proteges } from './coordination.mjs';
import { migration460 } from './migration460.mjs';

const lire = p => JSON.parse(fs.readFileSync(p));
const json = (p, o) => fs.writeFileSync(p, JSON.stringify(o));
const hash = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');

function banc(t, hote = 'local', profil_id = 'demo', natif = false) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'banc-migration-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }));
  const racine = path.join(tmp, 'banc');
  fs.mkdirSync(racine);
  const p = (...args) => path.join(racine, ...args);
  const m = { jetable: true, hote, profil_id, version_pair: '4.6.0' };
  const id = { hote, profil_id, synthetique: true };
  const registre = { ...id, revision: 3, reveils: 0,
    campagnes: [{ id: 'a', statut: 'en_cours', issues: [{ id: 'i1', statut: 'close' }] }],
    missions: [{ id: 'm1', mandat: 7, revision: 3, proprietaire: hote, statut: 'terminee', campagne: 'a' }],
    rattachements: [{ chat: 'fil-1', mission: 'm1' }] };
  json(p('.banc-460.json'), m);
  for (const [source, version] of [['source', '4.5.1'], ['candidat', '4.6.0']]) {
    const code = p(source, 'code');
    fs.mkdirSync(path.join(code, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(code, 'SKILL.md'), '# ' + version);
    fs.writeFileSync(path.join(code, 'scripts', 'pilote.mjs'),
      "export const VERSION = '" + version + "';\nthrow Error('ne jamais exécuter');\n");
    fs.writeFileSync(path.join(code, 'binaire'), Buffer.from([255, 0, 3]));
  }
  fs.mkdirSync(p('source', 'etat'));
  const config = p('source', 'config.json'), etat = p('source', 'etat', 'registre.json');
  json(config, { ...id, modeles: { test: hote }, projets: {}, etat: 'etat' });
  if (!natif) json(etat, registre);
  const run = (action, options) => migration460(racine, action, options);
  return { tmp, p, run, registre, m, config, etat };
}

test('T43 deux hôtes isolés, simulation sans écriture et double rejeu à empreintes constantes', t => {
  const resultats = [];
  for (const hote of ['local', 'atelier']) {
    const { p, run, config, etat } = banc(t, hote);
    const simulation = run('simuler');
    assert.equal(simulation.ok, true);
    assert.equal(fs.existsSync(p('migration')), false);
    const sortie = run('migrer');
    assert.equal(sortie.version, '4.6.0');
    assert.equal(sortie.reveils, 0);
    assert.deepEqual(sortie.empreintes, simulation.empreintes);
    assert.deepEqual(run('migrer'), sortie);
    assert.deepEqual(run('migrer'), sortie);
    assert.deepEqual(run('verifier').empreintes, simulation.empreintes);
    assert.equal(hash(config), hash(sortie.config));
    assert.equal(hash(etat), simulation.empreintes.registre);
    const r = lire(path.join(sortie.etat, 'registre.json'));
    assert.equal(r.missions[0].proprietaire, hote);
    assert.equal(r.missions[0].mandat, 7);
    assert.equal(r.missions[0].revision, 3);
    assert.equal(r.missions[0].profil_id, 'demo');
    assert.equal(r.rattachements[0].mission, r.missions[0].id);
    assert.equal(r.rattachements[0].chat, 'fil-1');
    assert.equal(sortie.comptages.fichiers_candidat, 3);
    assert.equal(hash(path.join(sortie.code, 'binaire')), hash(p('candidat', 'code', 'binaire')));
    resultats.push(sortie);
  }
  for (const cle of ['config', 'registre', 'migre'])
    assert.notEqual(resultats[0].empreintes[cle], resultats[1].empreintes[cle]);
});

test('T43 marqueur, identité, unicité des rattachements et refus des données étrangères', t => {
  const { p, m, run, registre, etat, config } = banc(t);
  const marqueur = p('.banc-460.json');
  json(marqueur, { ...m, jetable: false });
  assert.throws(() => run('migrer'), /Marqueur/);
  json(marqueur, m);
  for (const patch of [
    { hote: 'atelier' }, { profil_id: 'autre' }, { synthetique: false },
    { rattachements: [{ chat: 'f', mission: 'absente' }] },
    { rattachements: [...registre.rattachements, ...registre.rattachements] },
    { missions: [...registre.missions, ...registre.missions] },
    { missions: [{ ...registre.missions[0], profil_id: 'autre' }] },
    { missions: [{ ...registre.missions[0], mandat: null }] }
  ]) {
    json(etat, { ...registre, ...patch });
    assert.throws(() => run('migrer'), { code: 2 });
  }
  json(etat, registre);
  json(config, { ...lire(config), etat: '../externe' });
  assert.throws(() => run('migrer'), { code: 2 });
  assert.equal(fs.existsSync(p('migration')), false);
});

test('T43 liens physiques, jonctions et fichiers locaux interdits dans les copies', t => {
  const a = banc(t), b = banc(t), c = banc(t);
  fs.linkSync(a.config, a.p('candidat', 'code', 'autre'));
  fs.symlinkSync(b.p('source'), b.p('candidat', 'code', 'lien'), process.platform === 'win32' ? 'junction' : 'dir');
  json(c.p('candidat', 'code', 'poste.local.json'), {});
  for (const { p, run } of [a, b, c]) {
    assert.throws(() => run('migrer'), /Lien|privée/);
    assert.equal(fs.existsSync(p('migration')), false);
  }
});

test('T44 différer pendant une issue, une mission ou un réveil actif, puis accepter le point stable', t => {
  const { run, registre, etat, p } = banc(t);
  for (const statut of ['preflight', 'en_cours', 'execution', 'revue', 'recette']) {
    registre.campagnes[0].issues[0].statut = statut;
    json(etat, registre);
    assert.equal(run('migrer').statut, 'differe');
  }
  registre.campagnes[0].issues[0].statut = 'en_attente';
  json(etat, { ...registre, reveils: 1 });
  assert.equal(run('migrer').statut, 'differe');
  json(etat, { ...registre, missions: [{ ...registre.missions[0], statut: 'en_cours' }] });
  assert.equal(run('migrer').statut, 'differe');
  assert.equal(fs.existsSync(p('migration')), false);
  json(etat, registre);
  assert.equal(run('migrer').statut, 'migre');
});

test('T44 refuser une paire incompatible ou une version de code imprévue', t => {
  const { p, run, m } = banc(t);
  json(p('.banc-460.json'), { ...m, version_pair: '4.5.1' });
  const r = run('migrer');
  assert.equal(r.statut, 'incompatible');
  assert.equal(r.suspendu, true);
  assert.equal(r.reveils, 0);
  json(p('.banc-460.json'), m);
  fs.writeFileSync(p('candidat', 'code', 'scripts', 'pilote.mjs'), "export const VERSION = '4.7.0';");
  assert.equal(run('migrer').statut, 'incompatible');
  assert.equal(fs.existsSync(p('migration')), false);
});

for (const etape of ['plan', 'sauvegarde', 'installation', 'retour']) {
  for (const suffixe of ['-copie', '']) {
    const interrompreApres = etape + suffixe;
    test('T45 interruption après ' + interrompreApres + ', reprise et retour sans perte', t => {
      const { p, run, config, etat, m } = banc(t);
      const simulation = run('simuler');
      if (etape !== 'retour') {
        assert.throws(() => run('migrer', { interrompreApres }), /Interruption/);
        if (etape !== 'installation' || suffixe) assert.throws(() => run('verifier'), /incomplète/);
      }
      const candidat = run('migrer');
      const journal = path.join(candidat.etat, 'evenements.json');
      json(journal, [{ id: 'e1', hote: m.hote, profil_id: m.profil_id, revision: 4 }]);
      if (etape === 'retour') assert.throws(() => run('rollback', { interrompreApres }), /Interruption/);
      const retour = run('rollback');
      assert.deepEqual(run('rollback'), retour);
      assert.deepEqual(run('verifier'), retour);
      assert.equal(retour.version, '4.5.1');
      assert.equal(retour.evenements, 1);
      assert.equal(hash(retour.reconciliation), hash(journal));
      assert.equal(hash(retour.config), hash(config));
      assert.equal(hash(path.join(retour.etat, 'registre.json')), hash(etat));
      assert.equal(hash(path.join(retour.code, 'SKILL.md')), hash(p('source', 'code', 'SKILL.md')));
      assert.equal(hash(path.join(candidat.code, 'SKILL.md')), hash(p('candidat', 'code', 'SKILL.md')));
      assert.deepEqual(retour.empreintes, simulation.empreintes);
      assert.deepEqual(retour.comptages, simulation.comptages);
      assert.throws(() => run('migrer'), /Retour/);
    });
  }
}

test('T45 toute divergence du code, du registre ou de la sauvegarde interdit le retour', t => {
  for (const cible of ['candidat/code/SKILL.md', 'migration/sauvegarde/code/binaire',
    'migration/installation/etat/registre.json', 'migration/installation/config.json']) {
    const { run, p } = banc(t);
    run('migrer');
    fs.appendFileSync(p(cible), 'x');
    assert.throws(() => run('rollback'), /mpreinte/);
    assert.equal(fs.existsSync(p('migration', 'retour')), false);
  }
});

test('T45 ne jamais remplacer un événement de réconciliation ni accepter un profil étranger', t => {
  const { run, p } = banc(t);
  const candidat = run('migrer'), journal = path.join(candidat.etat, 'evenements.json');
  const e = { id: 'e', hote: 'local', revision: 4, profil_id: 'demo' };
  json(journal, [{ ...e, profil_id: 'autre' }]);
  assert.throws(() => run('rollback'), /Profil/);
  assert.equal(fs.existsSync(p('migration', 'retour')), false);
  json(journal, [e]);
  const retour = run('rollback');
  json(journal, [e, { ...e, id: 'f', revision: 5 }]);
  assert.throws(() => run('rollback'), /divergente/);
  assert.deepEqual(lire(retour.reconciliation), [e]);
  assert.equal(lire(journal).length, 2);
});

const cleFil = id => createHash('sha256').update(id).digest('hex');
function natif(t, hote = 'atelier') {
  const b = banc(t, hote, 'demo', true);
  const { p, m } = b;
  Object.assign(m, { format_etat: 'natif-4.5.1', synthetique: true, reveils: 0 });
  json(p('.banc-460.json'), m);
  const etat = p('source', 'etat'), f = nom => path.join(etat, nom);
  const chat = (chat_id, role, x = {}) => ({ chat_id, role, hote, statut: 'actif', workflow: '$dev', ...x });
  const chats = {
    accueil: chat('accueil', 'AIDE', { canal: 'accueil' }), aide: chat('aide', 'AIDE', { canal: 'aide' }),
    archi: chat('archi', 'ARCHI'), cadre: chat('cadre', 'CADRE', { projet: 'demo' }),
    libre: { workflow: 'autre', role: 'CADRE', objet: 'temoin-hors-suivi' },
    historique: { role: 'CADRE', historique: [{ action: 'ménage : rattaché au registre' }] },
    ancien: { role: 'PROTO', statut: 'actif' }
  };
  json(f('aide.json'), { chat_id: 'accueil' });
  json(f('assistance.json'), { chat_id: 'aide' });
  if (hote === 'local') {
    json(f('liaisons-coordination.json'), [{ id: 'suivi', chat: 'cadre', alias: 'cadre', projet: 'demo' }]);
    json(f('chats.json'), chats);
    return { ...b, chats, f };
  }
  const lie = { projet: 'demo', campagne: 'lot' };
  const campagne = { id: 'lot', projet: 'demo', statut: 'en_cours', mode: 'auto', hote_execution: hote,
    chat: 'auto', mandat: 'construction seulement', voie_recette: { chat: 'test' }, contrat_valide: true,
    items: [{ type: 'issue_standalone', linear_id: 'X-1', statut: 'close' },
      { type: 'milestone', linear_id: 'MS-1', slug: 'ms-1',
        issues: [{ linear_id: 'X-2', statut: 'en_attente', cadreur: { chat: 'cadre' } }] }] };
  Object.assign(chats, { auto: chat('auto', 'AUTO', { ...lie, lien: { type: 'campagne', id: 'lot' } }),
    dev: chat('dev', 'DEV', { ...lie, issue: 'X-2', lien: { type: 'issue', id: 'X-2' } }),
    test: chat('test', 'TEST', lie) });
  fs.mkdirSync(f('campagnes'));
  json(f('campagnes/lot.json'), campagne);
  json(f('campagnes/matrice.json'), { issue: 'X-1', criteres: [{ resultat: 'ok' }] });
  fs.writeFileSync(f('campagnes/lot.decisions.md'), '- historique\n');
  fs.writeFileSync(f('tableau-actions.jsonl'), '{"le":"2026-01-02T00:00:00Z","action":"choix"}\n');
  json(f('chats.json'), chats);
  const api = { registre: () => structuredClone(chats), verrou: (_, fn) => fn(), suspendu: () => false,
    campagne: () => campagne };
  const go = (action, x, racine = etat) => coordination({ etat: racine, hote }, 'suivi', action, x, api, 1000);
  go('projet', { id: 'demo', chat: 'cadre', campagne: 'lot', objectif: 'vérifier', mandat: 'limité' });
  go('lier', { alias: 'auto', chat: 'auto', par: 'cadre' });
  go('lier', { alias: 'dev-1', chat: 'dev', par: 'auto', execution: true });
  go('sujet', { id: 's1', titre: 'vérifier', chat: 'cadre', revisionAttendue: 1 });
  go('decision', { id: 'd1', sujet: 's1', choix: 'A', motif: 'simple', chat: 'cadre', revisionAttendue: 2 });
  go('mission', { id: 'm1', issue: 'X-2', responsable: 'dev-1', sujet: 's1', decisions: ['d1'],
    action: 'vérifier', chat: 'auto', revisionAttendue: 3 });
  go('envoyer', { id: 'q1', chat: 'auto', de: 'auto', vers: 'dev-1', mission: 'm1', detail: 'témoin' });
  go('recevoir', { id: 'q1', chat: 'dev' });
  return { ...b, chats, f, go, campagne, dossier: f('coordination/suivi/registre.json') };
}

test('T43 natif, deux hôtes, index haché, liens, mandat, révisions et protections conservés', t => {
  for (const hote of ['local', 'atelier']) {
    const { run, chats, p, f, go, dossier } = natif(t, hote);
    const simulation = run('simuler');
    assert.equal(fs.existsSync(p('migration')), false);
    const r = run('migrer');
    assert.equal(r.ok, true);
    assert.deepEqual(run('migrer'), r);
    assert.deepEqual(run('migrer'), r);
    assert.deepEqual(r.empreintes, simulation.empreintes);
    const index = lire(r.index), protections = lire(r.protection).fils;
    assert.deepEqual(index.profils.demo, { actif: false, visibilite: 'confidentielle' });
    assert.equal(index.defaut, null);
    assert.equal(index.fils[cleFil('ancien')], 'demo');
    assert.equal(index.fils[cleFil('libre')], undefined);
    assert.equal(r.comptages.ecartes, 2);
    const suivis = lire(path.join(r.etat, 'chats.json'));
    assert.equal(suivis.historique, undefined);
    assert.doesNotMatch(JSON.stringify([r, index, suivis]), /temoin-hors-suivi/);
    const avant = [...proteges({ etat: f('') }, chats)].sort();
    assert.deepEqual([...proteges({ etat: r.etat }, suivis)].sort(), avant);
    for (const id of [...avant, 'aide', 'accueil', 'archi']) assert.ok(protections.includes(cleFil(id)));
    if (hote === 'atelier') {
      assert.equal(r.comptages.issues, 2);
      assert.equal(r.comptages.missions, 1);
      assert.ok(protections.includes(cleFil('test')));
      assert.equal(lire(path.join(r.etat, 'campagnes/lot.json')).mandat, 'construction seulement');
      assert.deepEqual(lire(path.join(r.etat, 'coordination/suivi/registre.json')), { ...lire(dossier), profil_id: 'demo' });
      assert.deepEqual(go('controle', {}, r.etat).ecarts, []);
      assert.deepEqual(go('fiche', { id: 'm1' }, r.etat), go('fiche', { id: 'm1' }));
      assert.equal(go('boite', { chat: 'dev' }, r.etat)[0].etat, 'recue');
    }
  }
});

test('T43 natif, relais terminé vers le bon cadreur et aucun héritage du fil libre', t => {
  const { run, f, chats } = natif(t, 'local');
  chats.suite = { ...chats.cadre, chat_id: 'suite', remplace: 'cadre' };
  Object.assign(chats.cadre, { statut: 'archive', clos: true, remplace_par: 'suite' });
  json(f('chats.json'), chats);
  fs.mkdirSync(f('clear'));
  json(f('clear/relais.json'), { ancien: 'cadre', nouveau: 'suite', statut: 'termine' });
  const r = run('migrer');
  assert.ok(lire(r.protection).fils.includes(cleFil('suite')));
  assert.equal(lire(r.index).fils[cleFil('cadre')], 'demo');
  assert.equal(lire(r.index).fils[cleFil('libre')], undefined);
});

test('T43 natif, ambiguïtés et liens étrangers bloqués avant copie', t => {
  const { run, f, chats, dossier, p } = natif(t);
  const original = lire(dossier);
  for (const change of [r => r.schema++, r => r.poste = { distant: {} }, r => r.roles.cadre = 'libre', r => r.roles.auto = 'dev',
    r => r.m.projet.prive = true, r => r.issues.m1 = 'absente', r => r.m.missions.m1.responsable = 'auto',
    r => r.messages.q1.mission = 'absente', r => r.m.missions.m1.revisions.d1++]) {
    const copie = structuredClone(original);
    change(copie);
    json(dossier, copie);
    assert.throws(() => run('migrer'), { code: 2 });
  }
  json(dossier, original);
  for (const change of [c => c.dev.profil_id = 'autre', c => c.auto.hote = 'local',
    c => c.test.role = 'DEV', c => c.dev.chat_id = 'autre', c => c.dev.issue = 'X-3',
    c => c.cadre.remplace_par = 'cadre']) {
    const copie = structuredClone(chats);
    change(copie);
    json(f('chats.json'), copie);
    assert.throws(() => run('migrer'), { code: 2 });
  }
  fs.writeFileSync(f('chats.json'), '{"dev":{},"\\u0064ev":{}}');
  assert.throws(() => run('migrer'), /dupliquée/);
  json(f('chats.json'), chats);
  json(f('assistance.json'), { chat_id: 'accueil' });
  assert.throws(() => run('migrer'), /Canal/);
  json(f('assistance.json'), { chat_id: 'aide' });
  fs.writeFileSync(f('.verrou'), '0');
  assert.throws(() => run('migrer'), /verrou/);
  fs.renameSync(f('.verrou'), p('verrou-temoin'));
  fs.writeFileSync(f('non-prevu.json'), '{}');
  assert.throws(() => run('migrer'), /non pris en charge/);
  fs.renameSync(f('non-prevu.json'), p('hors-etat.json'));
  fs.linkSync(f('aide.json'), f('campagnes/alias.json'));
  assert.throws(() => run('migrer'), /Lien/);
  assert.equal(fs.existsSync(p('migration')), false);
});

test('T44 natif, différer les étapes actives, le réveil et les transferts non terminés', t => {
  const { f, run, p, m, campagne, go } = natif(t);
  const marqueur = p('.banc-460.json');
  json(marqueur, { ...m, synthetique: false });
  assert.throws(() => run('migrer'), /synthétique/);
  json(marqueur, { ...m, version_pair: '4.5.1' });
  assert.equal(run('migrer').statut, 'incompatible');
  json(marqueur, { ...m, reveils: 1 });
  assert.equal(run('migrer').statut, 'differe');
  json(marqueur, m);
  for (const statut of ['preflight', 'en_cours', 'revue', 'recette', 'en_attente']) {
    campagne.items[1].issues[0].statut = statut;
    json(f('campagnes/lot.json'), campagne);
    assert.equal(run('simuler').ok, statut === 'en_attente');
  }
  go('traiter', { id: 'q1', chat: 'dev' });
  assert.equal(run('migrer').statut, 'differe');
  go('attendre', { id: 'q1', chat: 'dev', detail: 'attente' });
  assert.equal(run('simuler').ok, true);
  fs.mkdirSync(f('clear'));
  json(f('clear/relais.json'), { statut: 'en_cours' });
  assert.equal(run('migrer').statut, 'differe');
  assert.equal(fs.existsSync(p('migration')), false);
});

test('T45 natif, reprise interrompue, retour octet pour octet et ajouts conservés séparément', t => {
  const { run, p, f } = natif(t);
  assert.throws(() => run('migrer', { interrompreApres: 'installation-copie' }), /Interruption/);
  const r = run('migrer');
  const ajouts = { 'campagnes/lot.decisions.md': '- décision récente\r\n',
    'tableau-actions.jsonl': '{"le":"2026-02-01T10:00:00Z","action":"relecture"}\n' };
  for (const [nom, suite] of Object.entries(ajouts)) fs.appendFileSync(path.join(r.etat, nom), suite);
  json(path.join(r.etat, 'evenements.json'), [{ id: 'e1', hote: 'atelier', profil_id: 'demo', revision: 5 }]);
  assert.equal(run('verifier').evenements, 3);
  assert.throws(() => run('rollback', { interrompreApres: 'retour-copie' }), /Interruption/);
  const retour = run('rollback');
  assert.deepEqual(run('rollback'), retour);
  const journal = lire(retour.reconciliation);
  assert.equal(journal[0].id, 'e1');
  for (const [nom, suite] of Object.entries(ajouts)) {
    const e = journal.find(e => e.fichier === 'etat/' + nom);
    assert.equal(Buffer.from(e.contenu_base64, 'base64').toString(), suite);
    assert.equal(e.position, fs.statSync(f(nom)).size);
  }
  for (const nom of fs.readdirSync(f(''), { recursive: true })) {
    if (fs.statSync(f(nom)).isFile()) assert.equal(hash(path.join(retour.etat, nom)), hash(f(nom)));
  }
  assert.equal(fs.existsSync(p('migration', 'retour', 'profils.index.json')), false);
  assert.equal(fs.existsSync(r.index), true);
  assert.equal(lire(path.join(retour.etat, 'chats.json')).libre.workflow, 'autre');
});

test('T45 natif, refuser une troncature ou une altération au lieu d’écraser la copie', t => {
  const { run, p, f } = natif(t);
  const r = run('migrer');
  const journal = path.join(r.etat, 'tableau-actions.jsonl');
  fs.writeFileSync(journal, '');
  assert.throws(() => run('rollback'), /divergente/);
  fs.writeFileSync(journal, fs.readFileSync(f('tableau-actions.jsonl')));
  fs.appendFileSync(journal, '{"le":"2026-02-01","profil_id":"autre"}\n');
  assert.throws(() => run('rollback'), /Profil/);
  fs.writeFileSync(journal, fs.readFileSync(f('tableau-actions.jsonl')));
  json(r.index, {});
  assert.throws(() => run('rollback'), /divergente/);
  assert.equal(fs.existsSync(p('migration', 'retour')), false);
});

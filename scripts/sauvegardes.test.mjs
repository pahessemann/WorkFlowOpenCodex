import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { capturerEvenement, commandeSauvegardes, horlogeSauvegardes, politiqueDisque, retention } from './sauvegardes.mjs';

const depart = Date.parse('2026-04-20T08:00:00Z');
const jour = 86400000;
function git(cwd, args, input) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  env.GIT_CONFIG_GLOBAL = '/dev/null';
  env.GIT_CONFIG_NOSYSTEM = '1';
  return execFileSync('git', ['-c', 'core.autocrlf=false', ...args], { cwd, env, input, windowsHide: true }).toString().trim();
}

function labo(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reprise-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }));
  const [root, etat, secondaire] = ['depot', 'etat', 'copie'].map(n => path.join(tmp, n));
  for (const dir of [root, etat, secondaire]) fs.mkdirSync(dir);
  const cfg = { etat, profil_id: 'p1', hote: 'test', projets: { demo: { chemin: root } }, sauvegardes: {} };
  const fichier = nom => path.join(root, nom);
  const ecrire = (nom, data) => fs.writeFileSync(fichier(nom), data);
  const lire = nom => fs.readFileSync(fichier(nom), 'utf8');
  const g = (...args) => git(root, args);
  g('init', '-q', '--template=');
  for (const nom of ['texte', 'ancien', 'retire']) ecrire(nom, 'base');
  ecrire('.gitignore', 'ignore\n');
  g('add', '.');
  // Objet de base synthétique dans le seul dépôt jetable, sans commande de commit.
  const signature = 'test <test@example.invalid> 1700000000 +0000';
  const base = git(root, ['hash-object', '-w', '-t', 'commit', '--stdin'],
    'tree ' + g('write-tree') + '\nauthor ' + signature + '\ncommitter ' + signature + '\n\nbase\n');
  g('update-ref', 'HEAD', base);
  const commande = (args, options = {}) => commandeSauvegardes(cfg, args, { maintenant: depart, ...options });
  const point = (e = 'manuel', delta = 0) => capturerEvenement(cfg, 'demo', e, { maintenant: depart + delta });
  const stockage = dir => path.join(dir, 'sauvegardes', 'p1', 'demo');
  return { cfg, tmp, root, etat, secondaire, fichier, ecrire, lire, g, commande, point, stockage };
}

test('T19 horloge autonome à 120 s et 30 s, sans doublon au repos', t => {
  const { cfg, ecrire, commande } = labo(t);
  const tic = (s, sensible = false) => horlogeSauvegardes(cfg, 'demo', { maintenant: depart + s * 1000, sensible });
  assert.equal(tic(0).point.type, 'periodique');
  ecrire('texte', 'ordinaire');
  assert.equal(tic(119).ignore, true);
  assert.ok(tic(120).point);
  ecrire('texte', 'sensible');
  assert.equal(tic(149, true).ignore, true);
  assert.ok(tic(150, true).point);
  assert.equal(tic(300).ignore, true);
  assert.equal(tic(600).age_ms, 450000);
  assert.equal(commande(['sauvegardes']).points.length, 3);
  assert.throws(() => tic(149), /Horloge/);
});

test('T19 événements immédiats distincts avec mémoire autorisée et blocs partagés', t => {
  const { point, commande } = labo(t);
  const types = ['decision', 'go', 'attribution', 'etape', 'sensible', 'reduction', 'fin'];
  for (const type of types) {
    const p = point({ type, mission: 'm1', revision: 3, fiche: 'vérifier', decisions: 'A', tests: ['ok'],
      prochaine_action: 'relire', droits: 'interdit' });
    if (type !== 'decision') assert.equal(p.copies.local.nouveaux_blocs, 0);
    assert.equal(p.point.memoire.droits, undefined);
    assert.equal(p.point.memoire.prochaine_action, 'relire');
  }
  assert.deepEqual(commande(['sauvegardes', 'demo']).points.map(p => p.type), types.reverse());
  assert.throws(() => point({ type: 'sensible', fiche: 'token=FAUX' }), /admissible/);
});

test('T20 reconstruire base, index et travail, binaire et renommage sans données exclues', t => {
  const { g, fichier, ecrire, point, commande, stockage, etat } = labo(t);
  ecrire('texte', 'index');
  g('add', 'texte');
  ecrire('texte', 'travail');
  fs.renameSync(fichier('ancien'), fichier('renomme'));
  g('add', '-A');
  ecrire('texte', 'autre');
  fs.unlinkSync(fichier('retire'));
  const binaire = Buffer.from([255, 0, 1, 200]);
  ecrire('nouveau.bin', binaire);
  fs.mkdirSync(fichier('.cache'));
  for (const nom of ['.env', '.cache/contenu', 'ignore', 'config.txt', 'secrets.json']) ecrire(nom, 'token=EXCLU');
  g('add', '.env', 'config.txt');
  const p = point();
  const copie = commande(['restaurer', 'demo', p.point.id, '--essai']);
  const lire = n => fs.readFileSync(path.join(copie.dossier, n));
  assert.equal(git(copie.dossier, ['show', ':texte']), 'travail');
  assert.equal(git(copie.dossier, ['show', copie.arbre_base + ':texte']), 'base');
  assert.equal(lire('texte').toString(), 'autre');
  assert.equal(lire('renomme').toString(), 'base');
  assert.deepEqual(lire('nouveau.bin'), binaire);
  assert.equal(git(copie.dossier, ['show', ':retire']), 'base');
  for (const nom of ['ancien', 'retire', '.env', 'ignore', '.cache', 'config.txt', 'secrets.json'])
    assert.equal(fs.existsSync(path.join(copie.dossier, nom)), false);
  for (const nom of fs.readdirSync(stockage(etat))) {
    if (!nom.endsWith('.gz') && !nom.endsWith('.json')) continue;
    const data = fs.readFileSync(path.join(stockage(etat), nom));
    assert.doesNotMatch((nom.endsWith('.gz') ? gunzipSync(data) : data).toString(), /EXCLU|\.env|config\.txt|secrets\.json/);
  }
});

test('T20 refuser les liens, les collisions de profils et les chemins hors projet', t => {
  const { cfg, point, commande, etat, fichier, secondaire } = labo(t);
  assert.throws(() => commande(['sauvegardes', '..']), /Identifiant/);
  point();
  cfg.profil_id = 'p2';
  assert.equal(commande(['sauvegardes']).points.length, 0);
  cfg.profil_id = 'p1';
  cfg.sauvegardes.secondaire = path.join(etat, 'autre');
  assert.throws(() => point(), /séparés/);
  delete cfg.sauvegardes.secondaire;
  fs.writeFileSync(path.join(secondaire, 'prive'), 'hors du projet');
  fs.symlinkSync(secondaire, fichier('lien'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => point(), /Lien/);
});

test('T21 interruption juste avant publication et corruption locale, dernier point intact', t => {
  const { point, commande, etat, stockage, ecrire } = labo(t);
  const premier = point().point.id;
  ecrire('texte', 'nouveau');
  const renommer = fs.renameSync;
  const panne = t.mock.method(fs, 'renameSync', (a, b) => {
    if (b.endsWith('.json')) throw Error('interruption simulée');
    renommer(a, b);
  });
  assert.throws(() => point('sensible', 2000), /suspendue/);
  panne.mock.restore();
  assert.deepEqual(commande(['sauvegardes']).points.map(p => p.id), [premier]);
  const second = point('manuel', 3000).point.id;
  const dir = stockage(etat);
  const f = JSON.parse(fs.readFileSync(path.join(dir, second + '.json'))).etat.fichiers.find(f => f.nom === 'texte');
  fs.writeFileSync(path.join(dir, f.travail.hash + '.gz'), 'corruption');
  const resultat = commande(['restaurer', 'demo', new Date(depart + 5000).toISOString()]);
  assert.equal(resultat.point.id, premier);
  assert.equal(resultat.ecart_ms, 5000);
  assert.match(resultat.alertes.join(' '), /inutilisable.*perte potentielle/);
  assert.throws(() => commande(['restaurer', 'demo', second]), /Repère/);
});

test('T21 perdre le stockage et le dépôt, récupérer depuis la copie vérifiée ou annoncer la perte', t => {
  const { cfg, point, commande, etat, root, secondaire, tmp, ecrire } = labo(t);
  cfg.sauvegardes = { secondaire, independance_verifiee: true };
  ecrire('texte', 'version de secours');
  const p = point();
  assert.equal(p.point.independante, false);
  const lstat = fs.lstatSync;
  const autreVolume = t.mock.method(fs, 'lstatSync', (p, ...args) => {
    const s = lstat(p, ...args);
    if (s && p === secondaire) s.dev += 1;
    return s;
  });
  assert.equal(point('etape', 1000).point.independante, true);
  autreVolume.mock.restore();
  delete cfg.sauvegardes.secondaire;
  ecrire('texte', 'version perdue');
  point('etape', 2000);
  fs.renameSync(etat, path.join(tmp, 'perdu'));
  fs.renameSync(root, path.join(tmp, 'absent'));
  assert.throws(() => commande(['restaurer', 'demo', p.point.id, '--essai']), /perte potentielle/);
  cfg.sauvegardes.secondaire = secondaire;
  const copie = commande(['restaurer', 'demo', new Date(depart + 5000).toISOString(), '--essai']);
  assert.equal(copie.ecart_ms, 4000);
  assert.deepEqual(copie.point.sources, ['secondaire']);
  assert.equal(fs.readFileSync(path.join(copie.dossier, 'texte'), 'utf8'), 'version de secours');
});

test('T22 tranches de temps et exceptions à six mois calendaires', () => {
  const maintenant = Date.parse('2026-08-31T12:00:00Z');
  const points = [];
  function ajouter(age, props = {}) {
    points.push({ date: new Date(maintenant - age).toISOString(), ordre: points.length, type: 'manuel', ...props });
  }
  for (const age of [1, 2, 1 * jour, jour + 1, jour + 2, 7 * jour, 7 * jour + 1, 30 * jour, 30 * jour + 1,
    184 * jour, 184 * jour + 1]) ajouter(age);
  for (const type of ['decision', 'go', 'contrat', 'bilan', 'jalon', 'sensible']) ajouter(200 * jour, { type });
  ajouter(200 * jour, { nom: 'jalon nommé' });
  ajouter(201 * jour, { memoire: { mission: 'm1' } });
  ajouter(200 * jour, { memoire: { mission: 'm1' } });
  ajouter(201 * jour, { memoire: { mission: 'm2' } });
  ajouter(200 * jour, { type: 'fin', memoire: { mission: 'm2', terminee: true } });
  const liste = retention(points, maintenant);
  for (const [raison, n] of Object.entries({ récent: 2, heure: 2, jour: 1, semaine: 1, protégé: 8, mission: 1 }))
    assert.equal(liste.filter(p => p.raison === raison).length, n, raison);
  assert.equal(liste.filter(p => p.archive).length, points.length - 15);
  assert.equal(liste.find(p => p.raison === 'mission').memoire.mission, 'm1');
});

test('T22 un point archivé reste restaurable par son identifiant et partage les blocs', t => {
  const { commande, point, stockage, etat } = labo(t);
  const a = point();
  const b = commande(['sauvegarder', 'Avant refonte', '--projet', 'demo']);
  assert.equal(b.copies.local.nouveaux_blocs, 0);
  const options = { maintenant: depart + 210 * jour };
  const liste = commande(['sauvegardes'], options);
  assert.equal(liste.archives_total, 1);
  assert.equal(liste.points[0].nom, 'Avant refonte');
  assert.equal(commande(['sauvegardes', 'demo', '--archives'], options).points.length, 2);
  assert.equal(fs.readdirSync(stockage(etat)).filter(n => n.endsWith('.gz')).length, 2);
  const copie = commande(['restaurer', 'demo', a.point.id, '--essai'], options);
  assert.equal(fs.readFileSync(path.join(copie.dossier, 'texte'), 'utf8'), 'base');
});

test('T23 seuils 70, 85 et 95 %, seuil libre prioritaire et aucun gain fictif', () => {
  for (const [taux, niveau] of [[69.99, 'normal'], [70, 'compresser'], [85, 'limiter'], [95, 'suspendre']]) {
    const p = politiqueDisque({ taux, octets: 2 ** 21 });
    assert.equal(p.niveau, niveau);
    assert.equal(p.autorise, taux < 85);
    assert.equal(p.compression, taux >= 70);
    assert.equal(p.chercher_destination, taux >= 85);
    assert.equal(p.gain_meme_volume, 0);
  }
  assert.equal(politiqueDisque({ taux: 85, octets: 1024 }).autorise, true);
  assert.equal(politiqueDisque({ taux: 1, libreC: 2 ** 31 - 1 }).autorise, false);
  assert.equal(politiqueDisque({ taux: 1, libreC: 2 ** 31 }).autorise, true);
});

test('T23 saturation du quota, destination absente puis copie secondaire disponible', t => {
  const { cfg, tmp, point, commande, secondaire } = labo(t);
  cfg.sauvegardes.secondaire = path.join(tmp, 'indisponible');
  const p = point();
  assert.match(p.alertes.join(' '), /secondaire/);
  assert.equal(fs.existsSync(cfg.sauvegardes.secondaire), false);
  cfg.sauvegardes.quota_octets = 1;
  assert.throws(() => point('sensible'), /suspendue/);
  assert.equal(commande(['sauvegardes']).points.length, 1);
  cfg.sauvegardes.quota_octets = Math.ceil(p.copies.local.octets * 1.2);
  cfg.sauvegardes.secondaire = secondaire;
  assert.throws(() => point(), /suspendue/); // Même volume et même quota.
  const lstat = fs.lstatSync;
  t.mock.method(fs, 'lstatSync', (p, ...args) => {
    const s = lstat(p, ...args);
    if (s && p === secondaire) s.dev += 1;
    return s;
  });
  const secours = point();
  assert.deepEqual(secours.point.sources, ['secondaire']);
  assert.equal(secours.point.independante, false);
});

test('T24 aperçu entre deux points, essai annulable, GO ciblé puis restauration totale', t => {
  const { commande, point, ecrire, lire, g, fichier } = labo(t);
  const hier = new Date(2026, 3, 21, 14, 30);
  const maintenant = new Date(2026, 3, 22, 16, 0).getTime();
  const delta = hier.getTime() - depart - 60000;
  ecrire('texte', 'index');
  g('add', 'texte');
  ecrire('texte', 'travail');
  const a = point({ type: 'go', droits: true, autorisation: true, externe: 'interdit' }, delta);
  ecrire('texte', 'nouveau');
  ecrire('autre', 'présent');
  g('add', '-A');
  ecrire('texte', 'récent');
  ecrire('.env', 'conserver');
  point('manuel', delta + 120000);
  const cmd = (...suite) => ['restaurer', 'demo', 'hier', '14h30', ...suite];
  const options = { maintenant, verifierMandat: plan => plan.projet === 'demo' && plan.point === a.point.id };
  const apercu = commande(cmd(), options);
  assert.equal(apercu.ecart_ms, 60000);
  assert.equal(apercu.point.id, a.point.id);
  assert.deepEqual(apercu.point.memoire, {});
  assert.deepEqual(apercu.fichiers.map(f => f.nom), ['autre', 'texte']);
  assert.equal(commande(cmd('--essai'), options).mode, 'essai');
  assert.equal(lire('texte'), 'récent');
  assert.throws(() => commande(cmd('--go', apercu.empreinte), { maintenant }), /droits/);
  assert.throws(() => commande(cmd('--go', apercu.empreinte), { maintenant, verifierMandat: () => false }), /droits/);
  const partiel = cmd('--fichier', 'texte');
  assert.throws(() => commande([...partiel, '--go', apercu.empreinte], options), /périmé/);
  const choix = commande(partiel, options);
  const fait = commande([...partiel, '--go', choix.empreinte], options);
  assert.equal(fait.sauvegarde.type, 'avant-restauration');
  assert.equal(g('show', ':texte'), 'index');
  assert.equal(lire('texte'), 'travail');
  assert.equal(lire('autre'), 'présent');
  assert.throws(() => commande(cmd('--go', apercu.empreinte), options), /périmé/);
  const total = commande(cmd(), options);
  const fin = commande(cmd('--go', total.empreinte), options);
  assert.equal(fin.mode, 'restaure');
  assert.equal(fs.existsSync(fichier('autre')), false);
  assert.equal(g('ls-files', 'autre'), '');
  assert.equal(lire('.env'), 'conserver');
  const retour = commande(['restaurer', 'demo', fait.sauvegarde.id, '--essai'], options);
  assert.equal(fs.readFileSync(path.join(retour.dossier, 'texte'), 'utf8'), 'récent');
});

test('T24 refuser une cible modifiée, une date invalide et un chemin hors projet', t => {
  const { commande, ecrire } = labo(t);
  const p = commande(['sauvegarder', 'maintenant', '--projet', 'demo']);
  const cmd = ['restaurer', 'demo', p.point.id];
  ecrire('texte', 'A');
  const { empreinte } = commande(cmd);
  ecrire('texte', 'B');
  assert.throws(() => commande([...cmd, '--go', empreinte], { verifierMandat: () => true }), /périmé/);
  assert.throws(() => commande(['restaurer', 'demo', '2026-02-31']), /Date invalide/);
  assert.throws(() => commande([...cmd, '--fichier', '../hors']), /Sélection/);
});

test('T24 échec pendant la pose de l’index, retour aux originaux et conservation du point préalable', t => {
  const { commande, g, lire, ecrire, point, fichier } = labo(t);
  const a = point();
  ecrire('texte', 'préparé');
  g('add', 'texte');
  ecrire('texte', 'en cours');
  const cmd = ['restaurer', 'demo', a.point.id];
  const { empreinte } = commande(cmd);
  const renommer = fs.renameSync;
  let interruption = false;
  t.mock.method(fs, 'renameSync', (a, b) => {
    if (path.basename(a) === 'futur' && b === fichier('.git/index')) {
      interruption = true;
      throw Error('panne simulée');
    }
    renommer(a, b);
  });
  assert.throws(() => commande([...cmd, '--go', empreinte], { verifierMandat: () => true }));
  assert.equal(interruption, true);
  assert.equal(lire('texte'), 'en cours');
  assert.equal(g('show', ':texte'), 'préparé');
  assert.equal(commande(['sauvegardes']).points[0].type, 'avant-restauration');
  assert.equal(fs.existsSync(fichier('.git/index.lock')), false);
});

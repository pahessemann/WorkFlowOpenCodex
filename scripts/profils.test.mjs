import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { lireConfigProfil, identiteLocale, commandeProfils, rattacherFil, cheminProfil, ouvrirFilPersonnel } from './profils.mjs';

const ici = fileURLToPath(new URL('.', import.meta.url));
const ecrire = (nom, contenu) => fs.writeFileSync(nom, JSON.stringify(contenu));
const compte = identiteLocale();
const temoin = 'MARQUEUR-ETRANGER';
const systeme = process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot } : {};

function temporaire(t) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'profils-'));
  t.after(() => fs.rmSync(dossier, { recursive: true, force: true })); // Banc jetable uniquement.
  return dossier;
}

function banc(t, local = 'bleu') {
  const base = temporaire(t);
  const fichier = path.join(base, 'poste.local.json');
  fs.writeFileSync(fichier, temoin);
  fs.writeFileSync(path.join(base, 'ORGANISATION.md'), temoin);
  const manifeste = { version: 1, hote: 'atelier', gestionnaires: [compte], environnements: {} };
  const index = { version: 1, revision: 0, defaut: 'ocre', profils: {}, fils: {} };
  const prive = {};
  const racines = {};
  for (const [id, type] of [['ocre', 'professionnel'], ['bleu', 'personnel']]) {
    const racine = racines[id] = path.join(base, id);
    const etat = path.join(racine, 'etat');
    const chemin = path.join(racine, 'depot');
    fs.mkdirSync(etat, { recursive: true });
    fs.mkdirSync(chemin);
    manifeste.environnements[id] = {
      type, racine, compte: id === local ? compte : 'inaccessible', ouverture: [compte],
      autorise: true, isolation_verifiee: true, personnel_autorise: true, projets: ['projet-' + id]
    };
    index.profils[id] = { actif: true, visibilite: 'confidentielle' };
    prive[id] = {
      profil_id: id, hote: 'atelier', etat, modeles: { cerveau: 'modele-test', controle: ['test'], ouvrier: ['test'], lecteur: { fallback: 'test' } },
      projets: { ['projet-' + id]: { chemin, externe: temoin } },
      ssh: { atelier: temoin }, cache: temoin
    };
    fs.writeFileSync(path.join(racine, id === 'bleu' ? 'CONSIGNES.md':'ORGANISATION.md'), id === 'bleu' ? 'Règles bleues' :
      temoin + '\ncadreur_neuf_par_defaut: true\n');
  }
  function enregistrer() {
    ecrire(path.join(base, 'profils.local.json'), manifeste);
    ecrire(path.join(base, 'profils.index.json'), index);
    for (const id of Object.keys(prive)) ecrire(path.join(racines[id], 'poste.local.json'), prive[id]);
  }
  enregistrer();
  const lire = options => lireConfigProfil(fichier, options);
  const gerer = (argv, entree) => commandeProfils(lire({ gestion: true }), argv, entree);
  const cli = (...args) => spawnSync(process.execPath, [path.join(ici, 'organisation.mjs'), ...args], {
    cwd: base, env: { ...systeme, TEMP: base, TMP: base, TMPDIR: base, PILOTE_CONFIG: fichier },
    encoding: 'utf8', windowsHide: true
  });
  return { base, fichier, index, manifeste, racines, prive, lire, gerer, cli, enregistrer };
}

test('T01 deux demandes personnelles créent deux intentions neuves, seul le sujet explicite traverse', t => {
  const { gerer, lire } = banc(t, 'ocre');
  const simple = gerer(['perso', 'Dessiner', 'un plan'], { historique: temoin, parent: 'ocre' });
  const complexe = gerer(['perso', 'Dessiner un plan'], JSON.stringify({ complexe: true, fiche: temoin }));
  for (const demande of [simple, complexe]) {
    assert.equal(demande.action, 'nouveau_fil');
    assert.equal(demande.nouveau, true);
    assert.equal(demande.profil_id, 'bleu');
    assert.equal(demande.sujet, 'Dessiner un plan');
    assert.doesNotMatch(JSON.stringify(demande), /ETRANGER|ocre/);
  }
  assert.notEqual(simple.demande, complexe.demande);
  assert.deepEqual([simple.mode, complexe.mode], ['direct', 'cadrage_progressif']);
  assert.throws(() => lire({ perso: true, nouveau: true }), /indisponible/);
  assert.equal(gerer(['perso']).action, 'assistant');
});

test('T02 démarrage, délégation, rattachement, reprise et réveil sans tentative vers la source', t => {
  const { gerer, lire, fichier, base, racines } = banc(t);
  const acces = [];
  for (const methode of ['openSync', 'readFileSync', 'writeFileSync', 'lstatSync', 'statSync', 'existsSync', 'renameSync']) {
    const operation = fs[methode];
    t.mock.method(fs, methode, function (nom, ...args) {
      if (typeof nom === 'string') acces.push(path.resolve(nom));
      return operation.call(fs, nom, ...args);
    });
  }
  const demande = gerer(['perso', 'Objet']);
  assert.ok(!acces.some(p => p.startsWith(racines.bleu)));
  const cfg = lire({ profil: demande.profil_id, nouveau: true, perso: true });
  assert.equal(cfg.etat, path.join(racines.bleu, 'etat'));
  assert.doesNotMatch(JSON.stringify(cfg), /ETRANGER|ocre/);
  rattacherFil(cfg, 'fil-1');
  for (const o of [{ parent: 'bleu' }, { chat: 'fil-1' }, { profil: 'bleu', chat: 'fil-1', projet: 'projet-bleu' }]) {
    assert.deepEqual(lire(o), cfg);
  }
  assert.ok(!acces.some(p => /(?:ORGANISATION|WORKFLOW)\.md$/i.test(p)));
  assert.ok(!acces.some(p => p.startsWith(racines.ocre) || p === fichier || p === path.join(base, 'ORGANISATION.md')));
  t.mock.restoreAll();
});

test('T02 nouvelle instance du lecteur, politique sélectionnée et erreur sans contenu privé', t => {
  const { lire, cli, racines } = banc(t);
  rattacherFil(lire({ perso: true }), 'fil-2');
  const resultat = cli('lire', '--chat', 'fil-2', '--perso');
  assert.equal(resultat.status, 0, resultat.stderr);
  assert.equal(resultat.stdout,'CONSIGNES.md\nRègles bleues\n');
  fs.writeFileSync(path.join(racines.bleu, 'poste.local.json'), temoin);
  const refuse = cli('lire', '--profil', 'bleu');
  assert.notEqual(refuse.status, 0);
  assert.equal(refuse.stdout, '');
  assert.doesNotMatch(refuse.stderr, /ETRANGER|ocre/);
});

test('T02 installation gérée confinée et réinstallation sans écrasement', t => {
  const { cli, racines } = banc(t);
  const cible = path.join(racines.bleu, 'CONSIGNES.md');
  fs.renameSync(cible, path.join(racines.bleu, 'source.md'));
  assert.notEqual(cli('installer', path.join(racines.ocre, 'ORGANISATION.md'), '--perso').status, 0);
  assert.equal(fs.existsSync(cible), false);
  assert.equal(cli('installer', 'source.md', '--perso').status, 0);
  fs.writeFileSync(path.join(racines.bleu, 'source.md'), 'Autre');
  assert.equal(cli('installer', 'source.md', '--perso').status, 0);
  assert.equal(fs.readFileSync(cible, 'utf8'), 'Règles bleues');
  assert.equal(fs.existsSync(path.join(racines.bleu,'ORGANISATION.md')),false);
});

test('T02 seul un adaptateur local du profil sélectionné peut être transmis au pilote', t => {
  const b = banc(t);
  const fichier = path.join(b.racines.bleu, 'service.cjs');
  fs.writeFileSync(fichier, '// témoin inerte');
  const a = b.prive.bleu.adaptateur460 = { profil_id: 'bleu', fichier, sha256: 'a'.repeat(64) };
  b.enregistrer();
  assert.deepEqual(b.lire({ perso: true }).adaptateur460, a);
  a.fichier = path.join(b.racines.ocre, 'service.cjs');
  b.enregistrer();
  assert.throws(() => b.lire({ perso: true }), /hors profil/);
});

test('T03 refus avant ouverture hors racine, traversée, lien physique, jonction et cache étranger', t => {
  const { lire, racines, prive, enregistrer } = banc(t);
  const cfg = lire({ perso: true });
  assert.equal(cheminProfil(cfg, 'etat'), cfg.etat);
  const etranger = path.join(racines.ocre, 'ORGANISATION.md');
  const lien = path.join(cfg.etat, 'alias');
  fs.symlinkSync(racines.ocre, lien, process.platform === 'win32' ? 'junction' : 'dir');
  fs.linkSync(etranger, path.join(cfg.etat, 'double'));
  for (const cible of [etranger, '../ocre', 'etat/alias/cache', 'etat/double', 'etat/CON', 'cache:flux']) {
    assert.throws(() => cheminProfil(cfg, cible), e => e.code === 2 && !e.message.includes(temoin));
  }
  prive.bleu.etat = path.join(racines.ocre, 'etat');
  enregistrer();
  assert.throws(() => lire({ perso: true }), /hors profil/);
});

function verifierDroits(t, lienFichier) {
  const base = temporaire(t);
  const win = process.platform === 'win32';
  const externe = path.join(base, 'externe');
  fs.mkdirSync(externe);
  const fichiers = ['temoin', 'cache'].map(nom => path.join(externe, nom));
  const alias = path.join(base, 'alias');
  fs.symlinkSync(externe, alias, win ? 'junction' : 'dir');
  const cibles = [...fichiers, path.join(alias, 'temoin')];
  for (const fichier of fichiers) fs.writeFileSync(fichier, temoin);
  if (lienFichier) {
    const lien = path.join(base, 'lien');
    try { fs.symlinkSync(fichiers[0], lien, 'file'); }
    catch (e) {
      if (!win || e.code !== 'EPERM') throw e;
      return t.skip('Création de lien symbolique fichier interdite sur ce banc Windows.');
    }
    cibles.push(lien);
  }
  const acl = (nom, ...args) => execFileSync(path.join(systeme.SystemRoot, 'System32', 'icacls.exe'), [nom, ...args],
    { windowsHide: true, stdio: 'ignore' });
  const bloques = [];
  try {
    for (const fichier of fichiers) {
      if (win) acl(fichier, '/deny', '*' + compte + ':(RD,WD,AD)');
      else fs.chmodSync(fichier, 0);
      bloques.push(fichier);
    }
    for (const cible of cibles) {
      if (!win && process.geteuid() === 0) {
        fs.chmodSync(base, 0o755);
        const essai = spawnSync(process.execPath, ['-e',
          "const fs=require('node:fs');for(const mode of ['r','a']){try{fs.openSync(process.argv[1],mode);process.exit(1)}catch(e){if(e.code!=='EACCES') process.exit(2)}}",
          cible], { uid: 65534, gid: 65534, cwd: base, env: {} });
        assert.equal(essai.status, 0);
      } else {
        for (const mode of ['r', 'a']) assert.throws(() => fs.closeSync(fs.openSync(cible, mode)), { code: /EACCES|EPERM/ });
      }
    }
  } finally {
    for (const fichier of bloques) {
      if (win) acl(fichier, '/remove:d', '*' + compte);
      else fs.chmodSync(fichier, 0o600);
    }
  }
  for (const fichier of fichiers) assert.equal(fs.readFileSync(fichier, 'utf8'), temoin);
}

test('T03 le système refuse les accès directs au témoin, au cache et par jonction', t => verifierDroits(t, false));
test('T03 le système refuse les accès par lien symbolique fichier', t => verifierDroits(t, true));

test('T04 rattachement par le service de confiance sans chargement du contenu privé', t => {
  const b = banc(t);
  fs.writeFileSync(path.join(b.racines.bleu, 'poste.local.json'), temoin);
  const gestion = b.lire({ gestion: true });
  assert.equal(rattacherFil(gestion, 'fil-3', 'bleu').profil_id, 'bleu');
  assert.throws(() => rattacherFil(gestion, 'fil-3', 'ocre'), /déjà lié/);
  assert.throws(() => rattacherFil({ ...gestion }, 'fil-4', 'bleu'));
});

test('T04 création, visibilité, défaut, réouverture liée, retrait et conservation', t => {
  const b = banc(t);
  delete b.index.profils.bleu;
  b.enregistrer();
  const changer = (action, entree) => b.gerer(['profil', action, 'bleu'], entree);
  assert.equal(changer('creer').revision, 1);
  assert.throws(() => changer('modifier', { revision: 0, visibilite: 'detaillee' }), /périmée/);
  assert.equal(changer('modifier', { revision: 1, visibilite: 'synthetique' }).revision, 2);
  assert.equal(b.gerer(['profil', 'bleu']).nouveau, true);
  assert.equal(changer('defaut').defaut, true);
  const cfg = b.lire({ nouveau: true });
  assert.equal(cfg.profil_id, 'bleu');
  assert.equal(cfg.visibilite, 'synthetique');
  const lien = rattacherFil(cfg, 'stable-1');
  assert.deepEqual(rattacherFil(cfg, 'stable-1'), lien);
  b.gerer(['profil', 'defaut', 'ocre']);
  assert.throws(() => b.lire({ nouveau: true }), /indisponible/);
  assert.equal(b.lire({ chat: 'stable-1' }).profil_id, 'bleu');
  assert.throws(() => b.lire({ chat: 'stable-1', profil: 'ocre' }), /contradictoire/);
  assert.equal(changer('desactiver').actif, false);
  assert.throws(() => b.gerer(['profil', 'bleu']), /indisponible/);
  assert.throws(() => b.lire({ chat: 'stable-1' }), /indisponible/);
  assert.throws(() => rattacherFil(cfg, 'stable-2'), /indisponible/);
  assert.throws(() => changer('creer'), /conservé/);
  const fin = JSON.parse(fs.readFileSync(path.join(b.base, 'profils.index.json')));
  assert.deepEqual(Object.values(fin.fils), ['bleu']);
  assert.equal(fin.profils.bleu.actif, false);
  assert.ok(fs.existsSync(cfg.etat));
});

test('T04 aucun changement de droits, de compte ou de lien concurrent par une commande', t => {
  const b = banc(t);
  assert.throws(() => b.gerer(['profil', 'modifier', 'bleu'], { compte, visibilite: 'detaillee' }));
  b.manifeste.gestionnaires = [];
  b.manifeste.environnements.ocre.ouverture = [];
  b.enregistrer();
  assert.throws(() => b.gerer(['profil', 'defaut', 'bleu']), /non autorisée/);
  assert.deepEqual(b.gerer(['profils']).profils.map(p => p.id), ['bleu']);
  const cfg = b.lire({ perso: true });
  fs.writeFileSync(path.join(b.base, '.profils-verrou.tmp'), '');
  assert.throws(() => rattacherFil(cfg, 'occupe'));
  assert.throws(() => b.lire({ chat: 'occupe' }));
});

test('T05 demandes ambiguës, fil libre ou sans lien, machine non autorisée, aucune inscription', t => {
  const b = banc(t, 'ocre');
  b.manifeste.environnements.bleu.personnel_autorise = false;
  b.enregistrer();
  const suivi = path.join(b.base, 'profils.index.json');
  const avant = fs.readFileSync(suivi);
  for (const o of [{ libre: true }, { chat: 'inconnu' }, { profil: 'absent' }, { profil: 'ocre', perso: true },
    { projet: 'inconnu' }, { profil: 'ocre', projet: 'projet-bleu' }, { profil: 'ocre', parent: 'bleu' },
    { perso: true }, { chat: 'inconnu', nouveau: true }, { profil: '../ocre' }]) {
    assert.throws(() => b.lire(o), e => e.code === 2 && !e.message.includes(temoin));
  }
  assert.equal(b.gerer(['perso', 'Objet']).action, 'assistant');
  assert.deepEqual(fs.readFileSync(suivi), avant);
  assert.equal(b.lire({ projet: 'projet-ocre' }).profil_id, 'ocre');
});

test('T05 refus du partage de racine, de compte, du routage incomplet et des liens préexistants étrangers', t => {
  const b = banc(t);
  const { bleu, ocre } = b.manifeste.environnements;
  ocre.racine = path.join(bleu.racine, 'sous-dossier');
  b.enregistrer();
  assert.throws(() => b.lire({ perso: true }), /distinctes/);
  ocre.racine = b.racines.ocre;
  ocre.compte = compte;
  b.enregistrer();
  assert.throws(() => b.lire({ perso: true }));
  ocre.compte = 'autre';
  b.enregistrer();
  const cfg = b.lire({ perso: true });
  rattacherFil(cfg, 'immuable');
  const manifeste = path.join(b.base, 'profils.local.json');
  ocre.compte = compte;
  bleu.compte = 'autre';
  ecrire(manifeste, b.manifeste);
  assert.throws(() => rattacherFil(b.lire({ profil: 'ocre' }), 'immuable'), /déjà lié/);
  fs.renameSync(manifeste, path.join(b.base, 'indisponible'));
  assert.throws(() => b.lire(), /indisponible/);
});

test('T05 sans activation, compatibilité historique et refus explicite personnel avant lecture', t => {
  const base = temporaire(t);
  const fichier = path.join(base, 'poste.local.json');
  const config = { hote: 'local', modeles: {}, etat: base };
  ecrire(fichier, config);
  assert.deepEqual(lireConfigProfil(fichier), { ...config, cadreur_neuf_par_defaut: false });
  fs.writeFileSync(path.join(base, 'ORGANISATION.md'), '\uFEFFcadreur_neuf_par_defaut: true\r\n');
  assert.equal(lireConfigProfil(fichier).cadreur_neuf_par_defaut, true);
  fs.writeFileSync(fichier, temoin);
  assert.throws(() => lireConfigProfil(fichier, { perso: true }), /environnement/);
  const gestion = lireConfigProfil(fichier, { gestion: true });
  assert.equal(commandeProfils(gestion, ['perso', 'Objet']).action, 'assistant');
});

test('T05 aucun accès privé en cas de configuration de routage endommagée ou de sélection mal orthographiée', t => {
  const b = banc(t, 'ocre');
  assert.throws(() => b.lire({ personnel: true }), /inconnue/);
  fs.writeFileSync(path.join(b.base, 'profils.local.json'), temoin);
  assert.throws(() => b.lire(), e => e.code === 2 && !e.message.includes(temoin));
  const cli = b.cli('lire');
  assert.notEqual(cli.status, 0);
  assert.equal(cli.stdout, '');
  assert.doesNotMatch(cli.stderr, /ETRANGER/);
});

test('T06 deux cadreurs neufs, réouverture exacte, aucune relance ni transfert de responsabilité', async t => {
  const b = banc(t, 'ocre');
  const cfg = b.lire({ profil: 'ocre' });
  assert.equal(cfg.cadreur_neuf_par_defaut, true);
  delete cfg.ssh;
  cfg.appServerFactice = path.join(cfg.etat, 'appels');
  const { lancerCommande, apiCoordination } = await import('./pilote.mjs');
  const { coordination } = await import('./coordination.mjs');
  const lancer = options => lancerCommande(cfg, {
    commande: 'cadrage', projet: 'projet-ocre', args: ['Objet'], depuisRole: 'ARCHI', ...options
  });
  const dossier = (action, donnees = {}) => coordination(cfg, 'essai', action, donnees, apiCoordination());
  const a = await lancer();
  rattacherFil(cfg, a.chat);
  dossier('projet', { id: 'projet-ocre', chat: a.chat, objectif: 'Objet' });
  const avant = dossier('lire');
  const autre = await lancer();
  assert.notEqual(autre.chat, a.chat);
  rattacherFil(cfg, autre.chat);
  assert.equal(b.lire({ chat: a.chat }).profil_id, 'ocre');
  assert.equal((await lancer({ garder: a.chat })).chat, a.chat);
  await assert.rejects(lancer({ garder: a.chat, nouveau: true }), /garder/);
  assert.deepEqual(dossier('lire'), avant);
  const appels = fs.readFileSync(cfg.appServerFactice, 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(appels.filter(x => x.method === 'turn/start').map(x => x.params.threadId), [a.chat, autre.chat]);
});

// Adaptateur chargé par la même vérification d’empreinte que le pilote candidat.
// Seul ce module jetable simule l’application, sans réseau ni session réelle.
async function destinationSimulee(t) {
  const b = banc(t);
  const fichier = path.join(b.racines.bleu, 'hote.cjs');
  fs.writeFileSync(fichier, `
    const fils = new Map(), appels = [];
    exports.ouvrir = () => ({
      appels, fils, isole: true,
      verifierDestination() { return this.isole; },
      async ouvrirFilPersonnel(m) {
        appels.push(m);
        const accuse = { profil_id: m.profil_id, hote: m.hote, demande: m.demande,
          nouveau: true, chat_id: 'simule-' + appels.length };
        fils.set(m.demande, accuse);
        if (this.perdre) throw Error(m.sujet);
        return accuse;
      },
      retrouverFilPersonnel({ demande }) { return fils.get(demande); }
    });
  `);
  b.prive.bleu.adaptateur460 = {
    profil_id: 'bleu', fichier, sha256: createHash('sha256').update(fs.readFileSync(fichier)).digest('hex')
  };
  b.enregistrer();
  const { brancher } = await import('./integration460.mjs');
  const charger = () => brancher(b.lire({ profil: 'bleu', nouveau: true, perso: true }));
  const cfg = charger();
  const plan = b.gerer(['perso', 'Sujet confidentiel'], { complexe: true });
  return { ...b, cfg, charger, hote: cfg.services460, plan, fichierAdaptateur: fichier };
}

test('T01 destination simulée, création effective, rattachement durable et déduplication après rechargement', async t => {
  const b = await destinationSimulee(t);
  const a = await ouvrirFilPersonnel(b.cfg, b.plan);
  assert.equal(a.chat, 'simule-1');
  assert.equal(a.rejeu, false);
  assert.equal(b.lire({ chat: a.chat }).profil_id, 'bleu');
  assert.deepEqual(b.hote.appels, [{ profil_id: 'bleu', hote: 'atelier', demande: b.plan.demande,
    nouveau: true, mode: 'cadrage_progressif', sujet: b.plan.sujet }]);
  const autre = b.charger();
  autre.services460.retrouverFilPersonnel = undefined;
  assert.deepEqual(await ouvrirFilPersonnel(autre, b.plan), { ...a, rejeu: true });
  await assert.rejects(ouvrirFilPersonnel(autre, { ...b.plan, sujet: 'Autre contenu' }), { code: 2 });
  const second = await ouvrirFilPersonnel(autre, b.gerer(['perso', b.plan.sujet]));
  assert.notEqual(a.chat, second.chat);
  assert.equal(b.hote.appels.length, 2);
  assert.equal(b.hote.appels[1].mode, 'direct');
  const index = fs.readFileSync(path.join(b.base, 'profils.index.json'), 'utf8');
  assert.doesNotMatch(index, /Sujet confidentiel|simule-1/);
  assert.ok(!index.includes(b.plan.demande));
});

test('T02 après perte de réponse, seule la lecture de la cible peut confirmer le fil', async t => {
  const b = await destinationSimulee(t);
  b.hote.perdre = true;
  await assert.rejects(ouvrirFilPersonnel(b.cfg, b.plan), e => e.code === 2 && !e.message.includes(b.plan.sujet));
  const reprise = b.charger();
  const lire = reprise.services460.retrouverFilPersonnel;
  reprise.services460.retrouverFilPersonnel = undefined;
  await assert.rejects(ouvrirFilPersonnel(reprise, b.plan), { code: 2 });
  reprise.services460.retrouverFilPersonnel = lire;
  const r = await ouvrirFilPersonnel(reprise, b.plan);
  assert.equal(r.chat, 'simule-1');
  assert.equal(r.rejeu, true);
  assert.equal(b.lire({ chat: r.chat }).profil_id, 'bleu');
  assert.equal(b.hote.appels.length, 1);
});

test('T02 ouverture concurrente et révocation en cours d’appel, aucun renvoi ni faux succès', async t => {
  const b = await destinationSimulee(t);
  let liberer, signaler;
  const debut = new Promise(resolve => { signaler = resolve; });
  const attente = new Promise(resolve => { liberer = resolve; });
  b.hote.ouvrirFilPersonnel = async m => {
    b.hote.appels.push(m);
    signaler();
    await attente;
    return { ...m, chat_id: 'tardif' };
  };
  const enCours = ouvrirFilPersonnel(b.cfg, b.plan);
  await debut;
  await assert.rejects(ouvrirFilPersonnel(b.cfg, b.plan), { code: 2 });
  b.gerer(['profil', 'desactiver', 'bleu']);
  liberer();
  await assert.rejects(enCours, { code: 2 });
  assert.equal(b.hote.appels.length, 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(b.base, 'profils.index.json'))).fils, {});
});

test('T05 destination non isolée, contexte hérité, empreinte modifiée ou adaptateur absent, aucun appel de création', async t => {
  const b = await destinationSimulee(t);
  const sansService = b.lire({ profil: 'bleu', nouveau: true, perso: true });
  await assert.rejects(ouvrirFilPersonnel(sansService, b.plan), { code: 2 });
  for (const ajout of [{ profil_id: 'ocre' }, { historique: temoin }, { nouveau: false }, { demande: '../x' }]) {
    await assert.rejects(ouvrirFilPersonnel(b.cfg, { ...b.plan, ...ajout }), { code: 2 });
  }
  b.hote.isole = false;
  await assert.rejects(ouvrirFilPersonnel(b.cfg, b.plan), { code: 2 });
  b.hote.isole = true;
  fs.appendFileSync(b.fichierAdaptateur, '\n// version différente');
  await assert.rejects(ouvrirFilPersonnel(b.cfg, b.plan), { code: 2 });
  assert.equal(b.hote.appels.length, 0);
});

test('T05 un accusé étranger ou un fil préexistant ne peut valider une création', async t => {
  const b = await destinationSimulee(t);
  rattacherFil(b.cfg, 'ancien');
  for (const ajout of [{ profil_id: 'ocre' }, { hote: 'autre' }, { demande: 'autre' }, { chat_id: 'ancien' }]) {
    b.hote.ouvrirFilPersonnel = m => ({ ...m, chat_id: 'invalide', ...ajout });
    await assert.rejects(ouvrirFilPersonnel(b.cfg, b.gerer(['perso', 'Objet'])), { code: 2 });
  }
  assert.throws(() => b.lire({ chat: 'invalide' }));
  assert.equal(b.lire({ chat: 'ancien' }).profil_id, 'bleu');
});

test('T02 le pilote candidat retrouve le même fil dans un second processus isolé', async t => {
  const b = await destinationSimulee(t);
  const executer = plan => spawnSync(process.execPath, [path.join(ici, 'pilote.mjs'), 'fil-destination', '--json-stdin'], {
    env: { ...systeme, TEMP: b.base, TMP: b.base, TMPDIR: b.base, PILOTE_CONFIG: b.fichier, PILOTE_PROFILS: '1' },
    input: JSON.stringify(plan), cwd: b.base, encoding: 'utf8', windowsHide: true
  });
  const a = executer(b.plan);
  assert.equal(a.status, 0, a.stderr);
  const fil = JSON.parse(a.stdout);
  assert.equal(fil.rejeu, false);
  assert.equal(b.lire({ chat: fil.chat_id }).profil_id, 'bleu');
  const second = executer(b.plan);
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(JSON.parse(second.stdout), { ...fil, rejeu: true });
  const refus = executer({ ...b.plan, sujet: 'Autre contenu' });
  assert.equal(refus.status, 2);
  assert.doesNotMatch(refus.stdout + refus.stderr, /Autre contenu|Sujet confidentiel/);
});

test('V47 une seconde organisation même désactivée bloque le routage et la modification',t=>{
  const b=banc(t);
  b.manifeste.environnements.seconde={...b.manifeste.environnements.ocre,compte:'uid:65439',racine:path.join(b.base,'seconde'),autorise:false};
  b.enregistrer();
  assert.throws(()=>b.lire({gestion:true}),/seule organisation/);
  assert.throws(()=>b.gerer(['creer','seconde']),/seule organisation/);
});

test('4.11.1 ACCUEIL ouvre en professionnel sans indication et respecte un rattachement existant', t => {
  const b = banc(t, 'ocre');
  for (const defaut of ['ocre', null, 'bleu']) {
    b.index.defaut = defaut;
    b.enregistrer();
    const c=b.lire({ accueil:true, nouveau:true });
    assert.equal(c.profil_type, 'professionnel');
    assert.equal(c.cadreur_neuf_par_defaut, true);
    assert.equal(b.lire({ accueil:true, projet:'projet-ocre' }).profil_id, 'ocre');
  }
  assert.throws(() => b.lire({ accueil:true, projet:'projet-bleu', parent:'ocre' }), /contradictoire/);
  assert.throws(() => b.lire({ accueil:true, libre:true }), /hors du pilote/);
  assert.throws(() => b.lire({ accueil:true, projet:'absent' }), /absent ou ambigu/);
  assert.throws(() => b.lire({ accueil:true, perso:true }), /indisponible/);
  b.index.profils.ocre.actif=false;
  b.enregistrer();
  assert.throws(() => b.lire({ accueil:true }), /indisponible/);
});
test('4.11.1 personnel explicite ou fil personnel lié, aucun repli sur le professionnel', t => {
  const b=banc(t);
  const c=b.lire({ accueil:true, perso:true });
  assert.equal(c.profil_type, 'personnel');
  rattacherFil(c,'prive-1');
  assert.equal(b.lire({ accueil:true, chat:'prive-1' }).profil_type,'personnel');
  assert.throws(() => b.lire({ accueil:true }), /indisponible/);
});

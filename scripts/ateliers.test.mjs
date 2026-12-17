import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import childProcess from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { createHash, generateKeyPairSync, sign, randomBytes } from 'node:crypto';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { commandeAteliers, listeAteliers, reserverAtelier, libererAtelier, destinationAtelier } from './ateliers.mjs';
import { demander, envoyerSSH, recevoirAtelier } from './transport-ateliers.mjs';

const actions = ['init-atelier', 'ajout-atelier', 'pause', 'maintenance', 'maj', 'tester', 'reprendre',
  'retirer', 'reserver', 'liberer'];
const profil_id = 'essai';
const mission = (mission, atelier) => ({ projet: 'demo', mission, atelier, droits: ['compiler'] });
const admission = (cfg, id = 'alpha', action = 'init-atelier') => commandeAteliers(cfg, [action, id], { go: true });
const ajouter = cfg => admission(cfg, 'beta', 'ajout-atelier');
const admin = (cfg, action, id = 'alpha', entree) => commandeAteliers(cfg, ['atelier', action, id], entree);

function labo(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ateliers-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true })); // laboratoire jetable
  return configurationFictive(temp);
}

function configurationFictive(temp) {
  const ids = ['centre', 'alpha', 'beta', 'gamma'];
  const inventaire = {}, noeuds = {}, mesures = {}, trafic = [], cles = {};
  for (const id of ids) {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    cles[id] = privateKey;
    inventaire[id] = {
      profil_id, publique: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
      machine: 'machine-' + id, liens: ids, type: id === 'centre' ? 'poste' : 'existante',
      alias: ['alias-' + id], autorise: true, capacite: 1, projets: ['demo'], droits: ['compiler'],
      maintenance: true, version_cible: '4.6.1', ssh: id + '.invalid', utilisateur: 'service',
      pilote: '/app/pilote.mjs', identite: path.join(temp, 'fictif-' + id),
      cle_hote: Buffer.concat([Buffer.from('0000000b7373682d6564323535313900000020', 'hex'), randomBytes(32)]).toString('base64'),
    };
    mesures[id] = { profil_id, machine: inventaire[id].machine, lisible: true, isole: true,
      version: '4.6.0', charge: 0, capacite: 1, prerequis: ['node'] };
    noeuds[id] = { profil_id, etat: path.join(temp, id), hote: 'atelier', ateliers_config: {
      profil_id, autorite: 'centre', id, actions, inventaire,
      signer: b => sign(null, b, privateKey),
      envoyer(vers, paquet) {
        trafic.push(paquet);
        return recevoirAtelier(noeuds[vers], paquet);
      },
      relever: () => ({ date: Date.now(), ...mesures[id] }),
      maintenance(action, d) {
        if (action === 'preparer') return { version: mesures[id].version, id: d.id, verifiee: true };
        mesures[id].version = d.version;
        return { version: d.version, stable: true };
      },
    } };
  }
  return { cfg: noeuds.centre, noeuds, mesures, trafic, inventaire, cles, temp };
}

// Les tests du client n'ouvrent ni fichier, ni session SSH.
function clientFictif(t) {
  const { cfg, inventaire, cles } = configurationFictive(path.resolve('simulation'));
  cfg.ateliers_config.envoyer = 'ssh-pilote';
  const fichiers = new Map();
  t.mock.method(fs, 'mkdirSync', () => {});
  t.mock.method(fs, 'lstatSync', f => {
    if (f === cfg.etat) return { isSymbolicLink: () => false };
    if (!fichiers.has(f)) throw Object.assign(Error(), { code: 'ENOENT' });
    return { isFile: () => true, nlink: 1 };
  });
  t.mock.method(fs, 'writeFileSync', (f, ligne, options) => {
    assert.equal(options.flag, 'wx');
    if (fichiers.has(f)) throw Object.assign(Error(), { code: 'EEXIST' });
    fichiers.set(f, ligne);
  });
  t.mock.method(fs, 'readFileSync', f => fichiers.get(f));
  const ssh = t.mock.method(childProcess, 'spawnSync', (_, args, { input }) => {
    const requete = JSON.parse(input);
    const message = {
      protocole: 'ateliers-1', profil_id, de: 'alpha', vers: 'centre', date: Date.now(),
      reponse: createHash('sha256').update(JSON.stringify(requete.message)).digest('hex'),
      resultat: { controle: true },
    };
    const signature = sign(null, Buffer.from(JSON.stringify(message)), cles.alpha).toString('base64');
    return { status: 0, stdout: JSON.stringify({ message, signature }) + '\n' };
  });
  return { cfg, inventaire, fichiers, ssh };
}

if (!isMainThread) {
  const { cfg, cle, mesure, id, barriere } = workerData;
  cfg.ateliers_config.signer = b => sign(null, b, cle);
  cfg.ateliers_config.relever = () => ({ ...mesure, date: Date.now() });
  const compteur = new Int32Array(barriere);
  Atomics.add(compteur, 0, 1);
  Atomics.notify(compteur, 0);
  Atomics.wait(compteur, 0, 1, 3000);
  parentPort.postMessage(reserverAtelier(cfg, mission(id)));
} else {

test('T10 client SSH du pilote, commande exacte, épinglage et JSON signé sur stdin', t => {
  const { cfg, inventaire, fichiers, ssh } = clientFictif(t);
  inventaire.alpha.port = 2222;
  const donnees = { defi: 'defi-unique' };
  assert.deepEqual(demander(cfg, 'alpha', 'temoin', donnees), { controle: true });
  assert.equal(ssh.mock.callCount(), 1);
  const [exe, args, opts] = ssh.mock.calls[0].arguments;
  assert.equal(exe, 'ssh');
  assert.deepEqual(args.slice(0, 3), ['-F', 'none', '-T']);
  assert.deepEqual(args.slice(-6), ['-p', '2222', '-l', 'service', 'alpha.invalid',
    'node /app/pilote.mjs reception-atelier --json-stdin']);
  assert.equal(args.includes('-s'), false);
  assert.equal(args.join(' ').includes(donnees.defi), false);
  assert.equal(opts.shell, false);
  assert.ok(opts.timeout > 0 && opts.maxBuffer === 65536 && opts.windowsHide);
  const paquet = JSON.parse(opts.input);
  assert.deepEqual(paquet.message.donnees, donnees);
  assert.equal(paquet.message.vers, 'alpha');
  const [[f, ligne]] = fichiers;
  const alias = args.find(v => v.startsWith('HostKeyAlias=')).split('=')[1];
  assert.equal(ligne, alias + ' ssh-ed25519 ' + inventaire.alpha.cle_hote + '\n');
  for (const option of ['StrictHostKeyChecking=yes', 'IdentitiesOnly=yes', 'IdentityAgent=none',
    'GlobalKnownHostsFile=none', 'HostKeyAlgorithms=ssh-ed25519', 'UpdateHostKeys=no',
    'UserKnownHostsFile="' + f.replaceAll('\\', '/') + '"',
    'IdentityFile="' + inventaire.alpha.identite.replaceAll('\\', '/') + '"']) {
    assert.ok(args.includes(option));
  }
  assert.deepEqual(envoyerSSH(cfg, 'alpha', paquet, ssh).message.resultat, { controle: true });
  paquet.message.vers = 'beta';
  assert.throws(() => envoyerSSH(cfg, 'beta', paquet, ssh), /Liaison/);
  assert.equal(ssh.mock.callCount(), 2);
});

test('T10 client SSH conserve le sous-système historique et refuse un sélecteur inconnu', t => {
  const { cfg, ssh } = clientFictif(t);
  delete cfg.ateliers_config.envoyer;
  demander(cfg, 'alpha', 'sonder');
  const args = ssh.mock.calls[0].arguments[1];
  assert.equal(args[0], '-s');
  assert.equal(args.at(-1), 'workflow-ateliers');
  cfg.ateliers_config.envoyer = 'inconnu';
  assert.throws(() => demander(cfg, 'alpha', 'sonder'), /Liaison/);
  assert.equal(ssh.mock.callCount(), 1);
});

test('T11 client SSH refuse la cible, la clé, le chemin et la liaison avant tout envoi', t => {
  const { cfg, inventaire, fichiers, ssh } = clientFictif(t);
  const initial = inventaire.alpha;
  for (const invalide of [{ pilote: '/app/../autre.mjs' }, { pilote: '/a;id.mjs' },
    { pilote: 'relatif.mjs' }, { ssh: '-oProxyCommand=x' }, { utilisateur: 'a b' },
    { identite: 'relatif' }, { port: 0 }, { cle_hote: 'incorrecte' }, { revoque: true },
    { profil_id: 'autre' }]) {
    inventaire.alpha = { ...initial, ...invalide };
    assert.throws(() => demander(cfg, 'alpha', 'sonder'));
  }
  inventaire.alpha = initial;
  cfg.ateliers_config.autoriserLiaison = () => false;
  assert.throws(() => demander(cfg, 'alpha', 'sonder'));
  assert.equal(ssh.mock.callCount(), 0);
  cfg.ateliers_config.autoriserLiaison = () => true;
  demander(cfg, 'alpha', 'sonder');
  fichiers.set([...fichiers.keys()][0], 'clé remplacée');
  assert.throws(() => demander(cfg, 'alpha', 'sonder'), /Liaison/);
  assert.equal(ssh.mock.callCount(), 1);
});

test('T11 client SSH refuse les erreurs, réponses falsifiées et accusés recyclés sans renvoi', t => {
  const { cfg, ssh } = clientFictif(t);
  demander(cfg, 'alpha', 'sonder');
  const ancien = ssh.mock.calls[0].result;
  const falsifie = JSON.parse(ancien.stdout);
  falsifie.message.resultat.controle = false;
  for (const r of [{ status: 255, stderr: 'confidentiel' }, { status: null, signal: 'SIGTERM' },
    { ...ancien, error: Error('confidentiel') }, { status: 0, stdout: 'confidentiel' },
    { status: 0, stdout: 'x'.repeat(65537) }, { status: 0, stdout: '{}' },
    { status: 0, stdout: JSON.stringify(falsifie) }, ancien]) {
    ssh.mock.mockImplementationOnce(() => r);
    const avant = ssh.mock.callCount();
    assert.throws(() => demander(cfg, 'alpha', 'sonder'), /^Error: Liaison refusée$/);
    assert.equal(ssh.mock.callCount(), avant + 1);
  }
});

test('T07 diagnostic, conseil, chemins disponibles et refus du provisionnement', t => {
  const { cfg, trafic, inventaire } = labo(t);
  inventaire.beta.type = 'vm';
  for (const choix of ['poste', 'existante', 'vm', 'distant', 'conseil']) {
    const v = commandeAteliers(cfg, ['init-atelier'], { choix });
    assert.equal(v.action, 'assistant');
    assert.equal(v.diagnostic.chemins.length, 4);
    assert.ok(v.diagnostic.processeurs > 0);
    assert.equal(v.conseil, 'alpha');
    if (choix === 'distant') assert.match(v.question, /indisponible/);
  }
  assert.throws(() => commandeAteliers(cfg, ['init-atelier'], { id: 'alpha', go: true, payant: true }), /Provisionnement/);
  assert.equal(commandeAteliers({ ...cfg, ateliers_config: undefined }, ['init-atelier']).provisionnement, false);
  assert.equal(trafic.length, 0);
  assert.deepEqual(listeAteliers(cfg), []);
});

test('T08 admission unique, témoin aller-retour et ancien alias', t => {
  const { cfg, trafic, inventaire } = labo(t);
  const a = admission(cfg);
  assert.equal(a.nouvelle, true);
  assert.match(a.temoin.retour, /^[a-f0-9]{64}$/);
  assert.deepEqual(admission(cfg).temoin, a.temoin);
  assert.equal(admission(cfg, 'alias-alpha').nouvelle, false);
  assert.deepEqual(trafic.map(p => p.message.action), ['sonder', 'temoin']);
  inventaire.beta.machine = inventaire.alpha.machine;
  assert.throws(() => ajouter(cfg), /déjà connue/);
  assert.equal(commandeAteliers(cfg, ['ateliers']).ateliers.length, 1);
});

test('T09 coupures après chaque échange, aucun atelier partiellement admis', t => {
  for (let coupure = 1; coupure <= 6; coupure++) {
    const { cfg, noeuds, mesures } = labo(t);
    admission(cfg);
    const avant = fs.readFileSync(path.join(cfg.etat, 'ateliers.json'));
    let termines = 0;
    for (const n of Object.values(noeuds)) {
      const origine = n.ateliers_config.envoyer;
      n.ateliers_config.envoyer = (id, p) => {
        const rep = origine(id, p);
        if (++termines === coupure) throw Error('coupure');
        return rep;
      };
    }
    assert.throws(() => ajouter(cfg), /Liaison/);
    assert.deepEqual(fs.readFileSync(path.join(cfg.etat, 'ateliers.json')), avant);
    mesures.beta.version = '4.5.0';
    assert.throws(() => ajouter(cfg));
    mesures.beta.version = '4.6.0';
    mesures.beta.lisible = false;
    assert.throws(() => ajouter(cfg));
    assert.deepEqual(listeAteliers(cfg).map(v => v.id), ['alpha']);
    mesures.beta.lisible = true;
    assert.equal(ajouter(cfg).etat, 'actif');
  }
});

test('T10 les pairs échangent directement sans poste et la mission reste en place', t => {
  const { cfg, noeuds, trafic } = labo(t);
  admission(cfg);
  const m = reserverAtelier(cfg, mission('travail'));
  assert.equal(ajouter(cfg).liaisons, 1);
  const flux = trafic.filter(p => p.message.action === 'synchroniser').map(p => [p.message.de, p.message.vers]);
  assert.deepEqual(flux, [['alpha', 'beta'], ['beta', 'alpha']]);
  cfg.ateliers_config.envoyer = () => { throw Error('hors ligne'); };
  for (const [de, vers] of flux) {
    const ack = demander(noeuds[de], vers, 'synchroniser', { groupe: ['alpha', 'beta'], defi: 'suite' });
    assert.match(ack, /^[0-9a-f]{64}$/);
    const r = JSON.parse(fs.readFileSync(path.join(noeuds[vers].etat, 'ateliers-liaisons.json')));
    assert.equal(r.contenu.liens[0].preuve, ack);
  }
  assert.equal(reserverAtelier(cfg, mission('travail')).atelier, m.atelier);
  assert.equal(commandeAteliers(cfg, ['atelier', 'alpha']).engagees, 1);
});

test('T11 droits de liaison, clé inconnue, remplacée, révoquée et hôte épinglé', t => {
  const { cfg, noeuds, inventaire, trafic, cles } = labo(t);
  assert.throws(() => demander(cfg, 'absent', 'sonder'), /Liaison/);
  assert.throws(() => demander(noeuds.alpha, 'beta', 'maj', { texte: 'invisible' }), /Liaison/);
  assert.throws(() => demander(cfg, 'alpha', 'shell'), /Liaison/);
  assert.equal(trafic.length, 0);
  noeuds.alpha.ateliers_config.signer = b => sign(null, b, cles.beta);
  assert.throws(() => admission(cfg), /Liaison/);
  assert.equal(trafic.length, 1);
  noeuds.alpha.ateliers_config.signer = b => sign(null, b, cles.alpha);
  admission(cfg);
  const { jeton } = reserverAtelier(cfg, mission('unique'));
  const d = destinationAtelier(cfg, 'alpha', jeton);
  assert.ok(d.args.includes('StrictHostKeyChecking=yes'));
  assert.ok(d.args.includes('GlobalKnownHostsFile=none'));
  assert.equal(d.args.at(-1), 'alpha.invalid');
  const nombre = trafic.length;
  inventaire.alpha.cle_hote = inventaire.beta.cle_hote;
  assert.throws(() => destinationAtelier(cfg, 'alpha', jeton));
  inventaire.alpha.revoque = true;
  assert.throws(() => demander(cfg, 'alpha', 'sonder'));
  assert.deepEqual(listeAteliers(cfg), []);
  assert.equal(trafic.length, nombre);
});

test('T12 retrait, rejet des requêtes signées anciennes et conservation du registre', t => {
  const { cfg, noeuds, trafic } = labo(t);
  admission(cfg);
  ajouter(cfg);
  const ancien = trafic.find(p => p.message.de === 'beta' && p.message.vers === 'alpha');
  assert.throws(() => recevoirAtelier(noeuds.alpha, ancien), /Liaison/);
  const envoyer = noeuds.beta.ateliers_config.envoyer;
  let retenu;
  noeuds.beta.ateliers_config.envoyer = (_, p) => { retenu = p; throw Error(); };
  assert.throws(() => demander(noeuds.beta, 'alpha', 'synchroniser', { groupe: ['beta', 'alpha'], defi: 'retard' }));
  noeuds.beta.ateliers_config.envoyer = envoyer;
  assert.equal(admin(cfg, 'retirer', 'beta').etat, 'retire');
  assert.throws(() => recevoirAtelier(noeuds.alpha, retenu), /Liaison/);
  assert.throws(() => ajouter(cfg));
  assert.throws(() => reserverAtelier(cfg, mission('x', 'beta')));
  assert.equal(reserverAtelier(cfg, mission('y')).atelier, 'alpha');
  const r = JSON.parse(fs.readFileSync(path.join(cfg.etat, 'ateliers.json')));
  assert.equal(r.contenu.historique.at(-1).action, 'retirer');
  assert.ok(r.contenu.ateliers[1].temoin);
});

test('T13 saturation et libération sans déplacement ni rôle obligatoire', t => {
  const { cfg } = labo(t);
  admission(cfg);
  ajouter(cfg);
  const a = reserverAtelier(cfg, mission('a'));
  const b = reserverAtelier(cfg, mission('b'));
  assert.equal(a.atelier, 'alpha');
  assert.equal(b.atelier, 'beta');
  assert.equal(reserverAtelier(cfg, mission('c')).etat, 'attente');
  assert.throws(() => libererAtelier(cfg, 'a', b.jeton));
  libererAtelier(cfg, 'a', a.jeton);
  assert.equal(reserverAtelier(cfg, mission('c')).atelier, 'alpha');
  assert.equal(reserverAtelier(cfg, mission('b')).nouvelle, false);
  assert.equal(reserverAtelier(cfg, mission('a')).etat, 'terminee');
  assert.throws(() => destinationAtelier(cfg, 'alpha', a.jeton));
});

test('T14 choix forcé soumis au profil, au projet, aux droits et aux prérequis', t => {
  const { cfg, inventaire, trafic, mesures } = labo(t);
  admission(cfg);
  mesures.beta.prerequis.push('outil');
  ajouter(cfg);
  assert.deepEqual(listeAteliers(cfg, { prerequis: ['outil'] }).map(a => a.id), ['beta']);
  assert.equal(reserverAtelier(cfg, mission('m', 'beta')).atelier, 'beta');
  const debut = trafic.length;
  for (const extra of [{ projet: 'autre' }, { droits: ['publier'] }, { prerequis: ['outil'] }, { profil_id: 'autre' }]) {
    assert.throws(() => reserverAtelier(cfg, { ...mission('refus', 'alpha'), ...extra }));
  }
  inventaire.alpha.autorise = false;
  assert.throws(() => reserverAtelier(cfg, mission('force', 'alpha')));
  assert.equal(trafic.length, debut);
  assert.throws(() => listeAteliers({ ...cfg, profil_id: 'autre' }));
});

test('T15 course de deux auteurs sur la dernière place après une mesure périmée', async t => {
  const { cfg, cles, mesures } = labo(t);
  admission(cfg, 'centre');
  mesures.centre.date = Date.now() - 60_000;
  assert.equal(reserverAtelier(cfg, mission('stale')).etat, 'attente');
  assert.equal(listeAteliers(cfg)[0].disponibles, 0);
  assert.equal(listeAteliers(cfg)[0].alerte, 'controle_impossible');
  delete mesures.centre.date;
  const barriere = new SharedArrayBuffer(4);
  const resultats = await Promise.all(['un', 'deux'].map(id => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), {
      workerData: { id, barriere, cfg: JSON.parse(JSON.stringify(cfg)), cle: cles.centre, mesure: mesures.centre },
    });
    let r;
    w.once('message', v => { r = v; });
    w.once('error', reject);
    w.once('exit', code => code === 0 ? resolve(r) : reject(Error('worker')));
  })));
  assert.deepEqual(resultats.map(r => r.etat).sort(), ['attente', 'reservee']);
  assert.equal(listeAteliers(cfg)[0].engagees, 1);
});

test('T16 pause, maintenance, témoin et mise à jour différée au point stable', t => {
  const { cfg, mesures } = labo(t);
  admission(cfg);
  const m = reserverAtelier(cfg, mission('longue'));
  assert.equal(admin(cfg, 'pause').engagees, 1);
  assert.equal(reserverAtelier(cfg, mission('suite')).etat, 'attente');
  assert.equal(admin(cfg, 'maintenance').etat, 'maintenance');
  assert.equal(admin(cfg, 'tester').etat, 'maintenance');
  assert.equal(admin(cfg, 'maj').differee, true);
  assert.equal(mesures.alpha.version, '4.6.0');
  assert.throws(() => admin(cfg, 'reprendre'));
  libererAtelier(cfg, 'longue', m.jeton);
  assert.equal(admin(cfg, 'maj').version, '4.6.1');
  mesures.alpha.isole = false;
  assert.throws(() => admin(cfg, 'reprendre'));
  mesures.alpha.isole = true;
  assert.equal(admin(cfg, 'reprendre').etat, 'actif');
  assert.equal(reserverAtelier(cfg, mission('suite')).nouvelle, true);
});

test('T17 poste éteint, attentes distinctes et retour sans double remise', t => {
  const { cfg } = labo(t);
  admission(cfg);
  let disponible = false;
  cfg.ateliers_config.poste = { profil_id, autorise: true, projets: ['demo'], droits: ['compiler'],
    prerequis: [], types: ['windows', 'humain'], relever: () => ({ date: Date.now(), disponible }) };
  const file = ['windows', 'humain'].map(poste => ({ ...mission(poste), poste }));
  for (const d of file) assert.equal(reserverAtelier(cfg, d).motif, 'attente_' + d.poste);
  assert.equal(reserverAtelier(cfg, mission('construction')).atelier, 'alpha');
  disponible = true;
  for (const d of file) {
    const m = reserverAtelier(cfg, d);
    assert.ok(m.nouvelle);
    assert.equal(reserverAtelier(cfg, d).nouvelle, false);
    assert.throws(() => reserverAtelier(cfg, mission(d.mission)));
    libererAtelier(cfg, m.mission, m.jeton);
    assert.equal(reserverAtelier(cfg, d).etat, 'terminee');
  }
});

test('T18 retrait différé, coupure de mise à jour et restauration vérifiée', t => {
  const { cfg, noeuds, mesures } = labo(t);
  admission(cfg);
  ajouter(cfg);
  const m = reserverAtelier(cfg, mission('longue', 'beta'));
  assert.equal(admin(cfg, 'retirer', 'beta').differee, true);
  assert.equal(reserverAtelier(cfg, mission('double', 'beta')).etat, 'attente');
  assert.equal(reserverAtelier(cfg, mission('longue', 'beta')).nouvelle, false);
  libererAtelier(cfg, m.mission, m.jeton);
  assert.equal(admin(cfg, 'retirer', 'beta').etat, 'retire');
  const c = noeuds.alpha.ateliers_config;
  const maj = c.maintenance;
  c.maintenance = (action, d) => {
    const res = maj(action, d);
    if (action === 'maj') throw Error('accusé perdu');
    return res;
  };
  assert.throws(() => admin(cfg, 'maj'));
  assert.equal(mesures.alpha.version, '4.6.1');
  const diag = commandeAteliers(cfg, ['atelier', 'alpha']);
  assert.equal(diag.precedente, '4.6.0');
  assert.equal(diag.disponibles, 0);
  assert.throws(() => admin(cfg, 'maj'));
  assert.throws(() => admin(cfg, 'reprendre'));
  assert.equal(admin(cfg, 'maj', 'alpha', { retour: true }).version, '4.6.0');
  assert.equal(admin(cfg, 'reprendre').etat, 'actif');
});

test('T08 ancienne destination détectée et vérifiée avant tout ajout', t => {
  const { cfg, trafic } = labo(t);
  cfg.ssh = { atelier: 'alias-alpha' };
  const aide = commandeAteliers(cfg, ['init-atelier']);
  assert.ok(aide.diagnostic.alias_historique);
  assert.throws(() => admission(cfg, 'beta'));
  assert.equal(trafic.length, 0);
  assert.equal(admission(cfg).id, 'alpha');
});

test('T09 registre endommagé ou déplacé sous un autre profil', t => {
  const { cfg } = labo(t);
  admission(cfg);
  const copie = { ...cfg, profil_id: 'second', ateliers_config: undefined };
  assert.throws(() => listeAteliers(copie), /incompatible/);
  const f = path.join(cfg.etat, 'ateliers.json');
  fs.writeFileSync(f, 'invalide');
  assert.throws(() => admission(cfg));
  assert.equal(fs.readFileSync(f, 'utf8'), 'invalide');
});

test('T11 révocation des droits après réservation et contenu interdit sur le canal', t => {
  const { cfg, inventaire, trafic, mesures } = labo(t);
  admission(cfg);
  const m = reserverAtelier(cfg, { ...mission('lire'), prerequis: ['node'] });
  inventaire.alpha.droits = [];
  const avant = trafic.length;
  assert.throws(() => destinationAtelier(cfg, m.atelier, m.jeton), /retiré/);
  assert.throws(() => demander(cfg, 'alpha', 'sonder', { texte: 'invisible' }), /Liaison/);
  assert.equal(trafic.length, avant);
  inventaire.alpha.droits = ['compiler'];
  mesures.alpha.prerequis = [];
  assert.throws(() => destinationAtelier(cfg, m.atelier, m.jeton), /Prérequis/);
  assert.equal(listeAteliers(cfg)[0].engagees, 1);
});

test('T12 accusé de retrait perdu, reprise et propagation à un nouveau pair', t => {
  const { cfg, noeuds, trafic } = labo(t);
  admission(cfg);
  ajouter(cfg);
  const c = cfg.ateliers_config;
  const origine = c.envoyer;
  c.envoyer = (id, p) => {
    const reponse = origine(id, p);
    if (id === 'beta' && p.message.action === 'revoquer') throw Error('perdu');
    return reponse;
  };
  assert.throws(() => admin(cfg, 'retirer', 'beta'));
  assert.equal(reserverAtelier(cfg, mission('m', 'beta')).etat, 'attente');
  c.envoyer = origine;
  assert.equal(admin(cfg, 'retirer', 'beta').etat, 'retire');
  assert.equal(admission(cfg, 'gamma', 'ajout-atelier').liaisons, 1);
  const n = trafic.length;
  assert.throws(() => demander(noeuds.gamma, 'beta', 'synchroniser', { groupe: ['gamma', 'beta'], defi: 'essai' }));
  assert.throws(() => demander(noeuds.beta, 'gamma', 'synchroniser', { groupe: ['gamma', 'beta'], defi: 'essai' }));
  assert.equal(trafic.length, n);
});

test('T15 aucune libération implicite sur panne, ni nouvelle remise après reprise', t => {
  const { cfg, noeuds } = labo(t);
  admission(cfg);
  const m = reserverAtelier(cfg, mission('m'));
  noeuds.alpha.ateliers_config.relever = () => { throw Error('non divulgué'); };
  assert.equal(reserverAtelier(cfg, mission('n')).etat, 'attente');
  assert.equal(reserverAtelier(cfg, mission('m')).nouvelle, false);
  assert.throws(() => destinationAtelier(cfg, m.atelier, m.jeton), /^Error: Liaison refusée$/);
  assert.equal(listeAteliers(cfg)[0].engagees, 1);
});

test('T10 coordinateur sur le premier atelier et trois participants actifs', t => {
  const { cfg, inventaire } = labo(t);
  inventaire.centre.type = 'existante';
  admission(cfg, 'centre');
  const local = reserverAtelier(cfg, mission('locale', 'centre'));
  ajouter(cfg);
  assert.equal(admission(cfg, 'gamma', 'ajout-atelier').liaisons, 2);
  assert.equal(listeAteliers(cfg).length, 3);
  assert.equal(commandeAteliers(cfg, ['atelier', 'centre']).liaisons, 2);
  assert.equal(admin(cfg, 'retirer', 'beta').etat, 'retire');
  assert.equal(reserverAtelier(cfg, mission('distante')).atelier, 'gamma');
  assert.throws(() => admin(cfg, 'retirer', 'centre'), /autorité/);
  assert.equal(libererAtelier(cfg, local.mission, local.jeton).etat, 'terminee');
});

test('T11 témoin modifié et réutilisation d’une réponse signée refusés', t => {
  const { cfg } = labo(t);
  const c = cfg.ateliers_config;
  const origine = c.envoyer;
  let ancien;
  c.envoyer = (id, p) => {
    const rep = origine(id, p);
    if (p.message.action === 'temoin') {
      ancien = structuredClone(rep);
      rep.message.resultat = 'falsifie';
    }
    return rep;
  };
  assert.throws(() => admission(cfg), /Liaison/);
  c.envoyer = (id, p) => p.message.action === 'temoin' ? ancien : origine(id, p);
  assert.throws(() => admission(cfg), /Liaison/);
  assert.deepEqual(listeAteliers(cfg), []);
});
}

function bancDefi(t) {
  const b = labo(t);
  for (const n of Object.values(b.noeuds)) n.ateliers_config.protocole = 'defi-v2';
  return b;
}

function resigner(paquet, cle, champs) {
  const message = { ...paquet.message, ...champs };
  return { message, signature: sign(null, Buffer.from(JSON.stringify(message)), cle).toString('base64') };
}

if (isMainThread) {
test('T10 défi signé, échange direct, relevé local et admission sans horodatage partagé', t => {
  const { cfg, trafic, mesures } = bancDefi(t);
  admission(cfg);
  ajouter(cfg);
  assert.equal(commandeAteliers(cfg, ['atelier', 'alpha']).liaisons, 1);
  assert.ok(trafic.every(p => p.message.protocole === 'defi-v2' && !Object.hasOwn(p.message, 'date')));
  assert.ok(trafic.some(p => p.message.action === 'synchroniser' && p.message.phase === 'requete'));
  assert.ok(trafic.filter(p => p.message.phase === 'ouverture').every(p =>
    !Object.hasOwn(p.message, 'donnees') && !Object.hasOwn(p.message, 'sel')));
  assert.equal(reserverAtelier(cfg, mission('essai', 'alpha')).nouvelle, true);
  mesures.beta.date = Date.now() - 31_000;
  assert.throws(() => demander(cfg, 'beta', 'sonder'), /Liaison/);
});

test('T11 défi signé, historique à ±82 s refusé, incompatibilité sans repli', t => {
  const { cfg, noeuds, cles, trafic } = labo(t);
  const c = cfg.ateliers_config;
  const cible = noeuds.alpha;
  const origine = c.envoyer;
  for (const ecart of [-82_000, 82_000]) {
    c.envoyer = (_, p) => recevoirAtelier(cible, resigner(p, cles.centre, { date: p.message.date + ecart }));
    assert.throws(() => demander(cfg, 'alpha', 'sonder'), /Liaison/);
  }
  c.envoyer = origine;
  c.protocole = 'defi-v2';
  assert.throws(() => demander(cfg, 'alpha', 'temoin', { defi: 'confidentiel' }));
  assert.equal(trafic.length, 1);
  assert.ok(!JSON.stringify(trafic).includes('confidentiel'));
  cible.ateliers_config.protocole = 'defi-v2';
  assert.match(demander(cfg, 'alpha', 'temoin', { defi: 'confidentiel' }), /^[a-f0-9]{64}$/);
  delete c.protocole;
  assert.throws(() => demander(cfg, 'alpha', 'sonder'));
  c.protocole = 'inconnu';
  assert.throws(() => demander(cfg, 'alpha', 'sonder'));
});

test('T10 défi signé via ssh-pilote avec deux réceptions JSON et une seule exécution', t => {
  const { cfg, noeuds } = bancDefi(t);
  cfg.ateliers_config.envoyer = 'ssh-pilote';
  let effets = 0;
  noeuds.alpha.ateliers_config.maintenance = () => ({ nombre: ++effets });
  const ssh = t.mock.method(childProcess, 'spawnSync', (_, args, { input }) => {
    const rep = recevoirAtelier(noeuds.alpha, JSON.parse(input));
    return { status: 0, stdout: JSON.stringify(rep) };
  });
  const d = { version: '4.6.1', copie: 'contenu-cache' };
  assert.equal(demander(cfg, 'alpha', 'maj', d).nombre, 1);
  assert.equal(ssh.mock.callCount(), 2);
  for (const appel of ssh.mock.calls) {
    assert.equal(appel.arguments[1].at(-1), 'node /app/pilote.mjs reception-atelier --json-stdin');
  }
  assert.ok(!ssh.mock.calls[0].arguments[2].input.includes(d.copie));
  assert.deepEqual(JSON.parse(ssh.mock.calls[1].arguments[2].input).message.donnees, d);
  cfg.ateliers_config.envoyer = (vers, p) => envoyerSSH(cfg, vers, p, ssh);
  assert.equal(demander(cfg, 'alpha', 'maj', d).nombre, 2);
  assert.equal(ssh.mock.callCount(), 4);
  const ancien = JSON.parse(ssh.mock.calls[3].arguments[2].input);
  assert.throws(() => envoyerSSH(cfg, 'alpha', ancien, ssh));
  assert.equal(ssh.mock.callCount(), 4);
});
}

if (isMainThread) {
test('T11 défi signé, preuves anciennes, réponses croisées et modifications refusées', t => {
  const { cfg, noeuds, cles } = bancDefi(t);
  const c = cfg.ateliers_config;
  const reponses = [];
  c.envoyer = (vers, p) => {
    const rep = recevoirAtelier(noeuds[vers], p);
    reponses.push(rep);
    return rep;
  };
  const d = { defi: 'charge-bornee' };
  demander(cfg, 'alpha', 'temoin', d);
  for (const modifier of [
    () => reponses[0],
    rep => ({ ...rep, signature: reponses[0].signature }),
    rep => resigner(rep, cles.alpha, { action: 'sonder' }),
    rep => resigner(rep, cles.alpha, { vers: 'beta' }),
    rep => resigner(rep, cles.alpha, { profil_id: 'autre' }),
    rep => resigner(rep, cles.beta, {}),
  ]) {
    const vus = [];
    c.envoyer = (vers, p) => {
      vus.push(p);
      return modifier(recevoirAtelier(noeuds[vers], p));
    };
    assert.throws(() => demander(cfg, 'alpha', 'temoin', d));
    assert.equal(vus.length, 1);
    assert.ok(!JSON.stringify(vus).includes(d.defi));
  }
  for (const vers of ['alpha', 'beta']) {
    c.envoyer = (id, p) => p.message.phase === 'ouverture' ? recevoirAtelier(noeuds[id], p) : reponses[1];
    assert.throws(() => demander(cfg, vers, 'temoin', d));
  }
});

test('T11 défi signé, usage lié au contenu, à l’action et au profil, expiration monotone', async t => {
  const { cfg, noeuds, cles } = bancDefi(t);
  const { transaction } = await import('./ateliers-etat.mjs');
  const cible = noeuds.alpha;
  let retenu;
  cfg.ateliers_config.envoyer = (_, p) => {
    if (p.message.phase === 'ouverture') return recevoirAtelier(cible, p);
    retenu = p;
    throw Error('coupure');
  };
  assert.throws(() => demander(cfg, 'alpha', 'temoin', { defi: 'initial' }));
  for (const champs of [{ donnees: { defi: 'remplace' } }, { action: 'sonder', donnees: {} },
    { profil_id: 'autre' }, { cles: '0'.repeat(64) }, { nonce: '0'.repeat(64) },
    { defi: '0'.repeat(64) }, { sel: '0'.repeat(64) }, { date: Date.now() - 82_000 }]) {
    assert.throws(() => recevoirAtelier(cible, resigner(retenu, cles.centre, champs)));
  }
  // Vieillir le seul enregistrement de laboratoire, sans changer l'horloge.
  transaction(cible, 'ateliers-liaisons.json', () => assert.fail(), r => {
    assert.equal(r.defis[0].defi, retenu.message.defi);
    r.defis[0].debut.mono -= 30_001;
  });
  assert.throws(() => recevoirAtelier(cible, retenu), /Liaison/);
});

test('T12 défi signé, concurrence entre récepteurs neufs et rejeu après redémarrage', async t => {
  const { cfg, noeuds, cles } = bancDefi(t);
  const cible = noeuds.alpha;
  let ouverture, requete;
  cfg.ateliers_config.envoyer = (_, p) => {
    if (p.message.phase === 'ouverture') {
      ouverture = p;
      return recevoirAtelier(cible, p);
    }
    requete = p;
    throw Error('coupure');
  };
  assert.throws(() => demander(cfg, 'alpha', 'maj', { version: '4.6.1', copie: 'copie' }));
  assert.ok(requete);
  const url = new URL('./transport-ateliers.mjs', import.meta.url).href;
  const source = [
    "const { parentPort, workerData: d } = require('node:worker_threads');",
    "const { sign } = require('node:crypto');",
    "const c = d.cfg.ateliers_config;",
    "c.signer = b => sign(null, b, d.cle);",
    "c.maintenance = () => ({ nombre: Atomics.add(d.effets, 0, 1) + 1 });",
    "import(d.url).then(({ recevoirAtelier }) => {",
    "  try { parentPort.postMessage(recevoirAtelier(d.cfg, d.p).message.phase); }",
    "  catch { parentPort.postMessage('refus'); }",
    "});",
  ].join('\n');
  const effets = new Int32Array(new SharedArrayBuffer(4));
  const recevoir = p => new Promise((resolve, reject) => {
    const w = new Worker(source, { eval: true, workerData: {
      cfg: JSON.parse(JSON.stringify(cible)), p, cle: cles.alpha, effets, url,
    } });
    let r;
    w.once('message', v => { r = v; });
    w.once('error', reject);
    w.once('exit', code => code === 0 ? resolve(r) : reject(Error('récepteur')));
  });
  assert.deepEqual((await Promise.all([recevoir(requete), recevoir(requete)])).sort(), ['refus', 'resultat']);
  assert.equal(await recevoir(requete), 'refus');
  assert.equal(await recevoir(ouverture), 'refus');
  assert.equal(Atomics.load(effets, 0), 1);
});
}

if (isMainThread) test('T12 défi signé, deux processus de réception distincts et troisième processus de rejeu', t => {
  const { cfg, noeuds, cles } = bancDefi(t);
  const url = new URL('./transport-ateliers.mjs', import.meta.url).href;
  // Configuration éphémère du banc transmise par tube local, jamais dans argv ni sur disque.
  const source = [
    "import fs from 'node:fs';",
    "import { createPrivateKey, sign } from 'node:crypto';",
    "const { url, cfg, p, fixture } = JSON.parse(fs.readFileSync(0, 'utf8'));",
    "const { recevoirAtelier } = await import(url);",
    "const cle = createPrivateKey({ key: fixture, format: 'jwk' });",
    "cfg.ateliers_config.signer = b => sign(null, b, cle);",
    "try { process.stdout.write(JSON.stringify(recevoirAtelier(cfg, p))); }",
    "catch { process.stdout.write(JSON.stringify({ refuse: true })); }",
  ].join('\n');
  const fixture = cles.alpha.export({ format: 'jwk' });
  const reception = p => {
    const r = childProcess.spawnSync(process.execPath, ['--input-type=module', '-e', source], {
      input: JSON.stringify({ url, cfg: noeuds.alpha, p, fixture }),
      windowsHide: true, timeout: 5000, encoding: 'utf8',
    });
    assert.equal(r.status, 0);
    return JSON.parse(r.stdout);
  };
  const emis = [];
  cfg.ateliers_config.envoyer = (_, p) => {
    emis.push(p);
    return reception(p);
  };
  assert.match(demander(cfg, 'alpha', 'temoin', { defi: 'essai' }), /^[a-f0-9]{64}$/);
  assert.equal(emis.length, 2);
  assert.equal(reception(emis[1]).refuse, true);
});

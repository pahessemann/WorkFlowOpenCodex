import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as P from './pilote.mjs';

const pilote = fileURLToPath(new URL('./pilote.mjs', import.meta.url));
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const ecrire = (f, v) => fs.writeFileSync(f, JSON.stringify(v));
const lire = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');

function dispositif() {
  const etat = fs.mkdtempSync(path.join(os.tmpdir(), 'delai-agent-'));
  const modeles = { cerveau: 'modele-a', controle: ['modele-b', 'modele-c'], ouvrier: ['modele-d'], lecteur: { fallback: 'modele-e' } };
  const at = { hote: 'atelier', etat, opencodex_dir: null, modeles, passerelle: { delai_max_min: 181 } };
  const fichierAtelier = path.join(etat, 'atelier.json');
  ecrire(fichierAtelier, at);
  const po = { ...at, hote: 'local', etat: path.join(etat, 'local'), atelier_simule: fichierAtelier,
    passerelle: { actif: true, dossier_travail: path.join(etat, 'travail'), ecoute_duree_s: 1, delai_max_min: 1 } };
  fs.mkdirSync(po.etat);
  const demander = (extra = {}) => P.posteDemander(at, { script: 'fiche fictive', agent: true, ...extra }).tache;
  const fichier = (id) => path.join(at.etat, 'poste', 'file', id + '.json');
  return { at, po, demander, fichier };
}

test('la CLI relaie les secondes et laisse le défaut à la configuration de la file', () => {
  const { po, fichier } = dispositif();
  const config = path.join(po.etat, 'config.json');
  ecrire(config, po);
  function cli(...args) {
    return spawnSync(process.execPath, [pilote, 'poste', 'demander', '--fiche-stdin', '--demandeur', 'fictif', ...args], {
      env: { ...process.env, PILOTE_CONFIG: config }, encoding: 'utf8', windowsHide: true, input: 'fiche fictive',
    });
  }
  for (const [options, secondes] of [[['--agent'], 10860], [['--agent', '--delai', '9000'], 9000], [[], 300]]) {
    const r = cli(...options);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(json(fichier(JSON.parse(r.stdout).tache)).delai_s, secondes);
  }
  for (const v of ['9', '10861', 'abc', '10.5', '']) {
    const r = cli('--agent', '--delai', ...(v ? [v] : []));
    assert.notEqual(r.status, 0);
    assert.match(r.stderr + r.stdout, /DÉLAI INVALIDE/);
  }
});

test('la session cachée interrompue rend le rapport partiel et les preuves', () => {
  const { at, po, demander } = dispositif();
  po.passerelle.commande_test = [process.execPath, '-e', [
    "const fs = require('node:fs');",
    "const fiche = fs.readFileSync(0, 'utf8');",
    "if (!fiche.includes('chat interactif') || !fiche.includes('CAPTCHA')) process.exit(2);",
    "fs.mkdirSync('preuves'); fs.writeFileSync('preuves/mesure.txt','mesure fictive');",
    "fs.writeFileSync('retour.md','étape terminée'); fs.writeFileSync('resultat.json', JSON.stringify({resultat:'ok'}));",
    "setTimeout(() => {}, 60000);",
  ].join('\n')];
  const id = demander({ delaiS: 10 });
  assert.match(P.reglePoste(at), /code, un CAPTCHA ou un choix humain.*chat interactif/);
  assert.equal(P.posteEcouter(po, { cycles: 1 }).faites, 1);
  const r = P.posteResultat(at, id);
  assert.equal(r.resultat, 'environnement');
  assert.match(r.erreurs, /ETIMEDOUT/);
  assert.ok(r.duree_s >= 9);
  assert.match(lire(r.retour, 'retour.md'), /étape terminée/);
  assert.equal(lire(r.retour, 'preuves/mesure.txt'), 'mesure fictive');
  assert.equal(json(path.join(r.retour, 'resultat.json')).resultat, r.resultat);
});

test('la reprise du superviseur livre une interruption sans réexécuter la fiche', () => {
  const { at, po, demander } = dispositif();
  const id = demander();
  const { tache, depot } = P.posteAttendreCommande(at);
  const suivi = path.join(po.etat, 'poste-commande-en-cours.json');
  ecrire(suivi, { tache, depot });
  const retour = P.posteEcouter(po, { cycles: 1 });
  assert.equal(retour.faites, 1);
  assert.equal(json(suivi), null);
  const r = P.posteResultat(at, id);
  assert.match(r.sortie, /Superviseur interrompu/);
  assert.match(lire(depot, 'retour.md'), /Preuves absentes/);
  assert.equal(r.resultat, 'environnement');
});

test('un ancien délai explicite gouverne la reprise, un rendu tardif garde son essai', () => {
  const { at, fichier, demander } = dispositif();
  const id = demander();
  const f = fichier(id);
  const pris = P.posteAttendreCommande(at);
  const ancienne = json(f);
  ancienne.delai_s = 300;
  ancienne.pris_le = new Date(Date.now() - 365000).toISOString();
  ecrire(f, ancienne);
  assert.equal(P.posteAttendreCommande(at, { dureeS: -1 }).tache, null);
  ancienne.pris_le = new Date(Date.now() - 425000).toISOString();
  ancienne.historique.at(-1).le = ancienne.pris_le;
  ecrire(f, ancienne);
  fs.mkdirSync(path.join(pris.depot, 'preuves'));
  fs.writeFileSync(path.join(pris.depot, 'preuves', 'trace.txt'), 'première trace');
  const deuxieme = P.posteAttendreCommande(at);
  assert.equal(deuxieme.tache.essais_env, 1);
  assert.match(lire(pris.depot, 'retour.md'), /Délai dépassé/);
  assert.equal(P.posteResultat(at, id).retour_essai_precedent, path.join(pris.depot, 'essai-1', 'retour.md'));
  assert.equal(P.posteRendreCommande(at, id, { resultat: 'ok', sortie: 'observation tardive', pris_le: ancienne.pris_le }).ignore, true);
  assert.match(lire(pris.depot, 'essai-1/retour-poste.md'), /observation tardive/);
  assert.equal(P.posteRendreCommande(at, id, { resultat: 'ok' }).ignore, true);
  assert.equal(json(f).statut, 'en_cours');
  const fin = json(f);
  fin.pris_le = new Date(Date.now() - 430000).toISOString();
  fin.historique.at(-1).le = fin.pris_le;
  ecrire(f, fin);
  assert.equal(P.posteAttendreCommande(at, { dureeS: -1 }).tache, null);
  assert.equal(P.posteResultat(at, id).resultat, 'environnement');
  assert.match(lire(pris.depot, 'retour.md'), /essai 2[\s\S]*Preuves absentes/);
  assert.match(lire(pris.depot, 'essai-1/retour.md'), /Preuves déposées/);
  assert.equal(lire(pris.depot, 'preuves/trace.txt'), 'première trace');
  assert.equal(P.posteRendreCommande(at, id, { resultat: 'ok', pris_le: fin.pris_le }).ignore, true);
});

test('le rendu script garde son code et sa sortie, une seconde livraison est idempotente', () => {
  const { at, po, demander } = dispositif();
  po.passerelle.ssh_commande = [process.execPath, '-e', "console.log('sortie fictive'); process.exit(3)"];
  const id = demander({ agent: false, shell: 'ssh:exemple' });
  assert.equal(P.posteEcouter(po, { cycles: 1 }).faites, 1);
  const r = P.posteResultat(at, id);
  assert.equal(r.resultat, 'echec');
  assert.equal(r.code, 3);
  assert.equal(r.sortie.trim(), 'sortie fictive');
  assert.equal(P.posteRendreCommande(at, id, { resultat: 'ok' }).ignore, true);
  assert.deepEqual(P.posteResultat(at, id), r);
});

test('deux superviseurs rendant la même prise publient un seul verdict cohérent', async () => {
  const { at, po, demander } = dispositif();
  const id = demander();
  const { tache, depot } = P.posteAttendreCommande(at);
  function rendre(resultat) {
    return new Promise((resolve, reject) => {
      const enfant = spawn(process.execPath, [pilote, 'poste', 'rendre-commande', id, '--resultat-stdin'], {
        env: { ...process.env, PILOTE_CONFIG: po.atelier_simule }, windowsHide: true,
      });
      let sortie = '', erreurs = '';
      enfant.stdout.on('data', (b) => { sortie += b; });
      enfant.stderr.on('data', (b) => { erreurs += b; });
      enfant.on('error', reject);
      enfant.on('close', (code) => code ? reject(new Error(erreurs || sortie)) : resolve(JSON.parse(sortie)));
      enfant.stdin.end(JSON.stringify({ resultat, sortie: 'témoin ' + resultat, pris_le: tache.pris_le }));
    });
  }
  const reponses = await Promise.all(['ok', 'echec'].map(rendre));
  assert.equal(reponses.filter((r) => r.ignore).length, 1);
  const gagnant = reponses.find((r) => !r.ignore).resultat;
  assert.equal(P.posteResultat(at, id).resultat, gagnant);
  assert.equal(json(path.join(depot, 'resultat.json')).sortie, 'témoin ' + gagnant);
  assert.ok(lire(depot, 'retour.md').includes('témoin ' + gagnant));
});

for (const racineLiee of [false, true]) {
  test('collecte des preuves avec jonction ' + (racineLiee ? 'à la racine' : 'dans un sous-dossier'), () => {
    const { at, po, demander } = dispositif();
    const id = demander();
    const { tache, depot } = P.posteAttendreCommande(at);
    const travail = path.join(po.passerelle.dossier_travail, id);
    const preuves = path.join(travail, 'preuves');
    const externe = path.join(po.etat, 'autre-dossier');
    fs.mkdirSync(externe);
    fs.writeFileSync(path.join(externe, 'temoin.txt'), 'témoin extérieur fictif');
    fs.mkdirSync(travail, { recursive: true });
    fs.writeFileSync(path.join(travail, 'retour.md'), 'rapport fictif conservé');
    if (!racineLiee) {
      fs.mkdirSync(path.join(preuves, 'mesures'), { recursive: true });
      fs.writeFileSync(path.join(preuves, 'mesures', 'valeur.txt'), '17');
    }
    const relatif = racineLiee ? 'preuves' : path.join('preuves', 'mesures', 'raccourci');
    fs.symlinkSync(externe, path.join(travail, relatif), process.platform === 'win32' ? 'junction' : 'dir');
    ecrire(path.join(po.etat, 'poste-commande-en-cours.json'), { tache, depot, travail });
    assert.equal(P.posteEcouter(po, { cycles: 1 }).faites, 1);
    const r = P.posteResultat(at, id);
    assert.equal(r.statut, 'rendu');
    assert.ok(r.erreurs.includes('Lien refusé : ' + relatif), r.erreurs);
    assert.match(lire(depot, 'retour.md'), /rapport fictif conservé/);
    assert.equal(fs.lstatSync(path.join(depot, relatif), { throwIfNoEntry: false }), undefined);
    if (!racineLiee) assert.equal(lire(depot, 'preuves/mesures/valeur.txt'), '17');
  });
}

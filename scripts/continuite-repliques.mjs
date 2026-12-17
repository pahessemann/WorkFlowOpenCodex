// Transport de laboratoire, une machine, un espace de PID et des volumes locaux.
// Un verrou par votant. Aucune horloge ni clé de départage aléatoire.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export function exiger(condition, motif = 'entree_invalide') {
  if (!condition) throw Object.assign(new Error('Continuité suspendue (' + motif + ')'), { code: 2, motif });
}
export const identifiant = x => typeof x === 'string' && /^[a-z0-9][a-z0-9_-]{0,95}$/.test(x);
const empreinte = objet => createHash('sha256').update(JSON.stringify(objet)).digest('hex');
const absolu = p => typeof p === 'string' && path.isAbsolute(p);
const normal = p => process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p);

function perimetre(cfg) {
  const { id, agent, groupe, votants, joignables } = cfg.continuite;
  exiger(cfg.hote === 'atelier' && [cfg.profil_id, groupe, id, agent].every(identifiant)
    && absolu(cfg.etat) && votants && typeof votants === 'object' && !Array.isArray(votants), 'identite');
  const ids = Object.keys(votants).sort();
  exiger(ids.includes(id) && ids.every(v => identifiant(v) && !['local', 'poste'].includes(v)
    && absolu(votants[v])) && normal(cfg.etat) === normal(votants[id]), 'identite');
  const racines = ids.map(v => normal(votants[v]));
  for (const p of racines) {
    exiger(racines.every(q => q === p || !q.startsWith(p + path.sep))
      && p !== path.parse(p).root, 'dossiers');
  }
  exiger(new Set(racines).size === ids.length, 'dossiers');
  const directs = joignables === undefined ? ids : joignables;
  exiger(Array.isArray(directs) && directs.includes(id) && directs.every(v => ids.includes(v)), 'liaisons');
  const cle = empreinte([1, cfg.profil_id, groupe, ids, racines]);
  return { id, agent, ids, cle, majorite: Math.floor(ids.length / 2) + 1,
    pairs: ids.filter(v => directs.includes(v)).map(v => ({
      id: v, racine: votants[v], dossier: path.join(votants[v], 'continuite')
    })) };
}

function repertoire(p) {
  exiger(fs.lstatSync(p).isDirectory() && normal(fs.realpathSync.native(p)) === normal(p), 'dossier_invalide');
}

function lire(fichier, liens = 1) {
  const s = fs.lstatSync(fichier);
  exiger(s.isFile() && s.nlink <= liens, 'fichier_invalide');
  return JSON.parse(fs.readFileSync(fichier, 'utf8'));
}

function durable(fichier, objet) {
  const fd = fs.openSync(fichier, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, JSON.stringify(objet));
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
}

function publier(pair, contenu) {
  const tmp = path.join(pair.dossier, randomUUID() + '.tmp');
  durable(tmp, { contenu, somme: empreinte(contenu) });
  fs.renameSync(tmp, pair.fichier);
  if (process.platform !== 'win32') {
    const fd = fs.openSync(pair.dossier, 'r');
    try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  }
  pair.copie = contenu;
}

// Publication exclusive d'un verrou complet. Un processus mort ne libère jamais
// le verrou d'un successeur. Après ESRCH, la relève utilise un autre nom lié au
// verrou abandonné. Une deuxième lecture écarte le départ concurrent du titulaire.
function verrouiller(dossier) {
  const jeton = randomUUID();
  const tmp = path.join(dossier, jeton + '.tmp');
  durable(tmp, { pid: process.pid, jeton });
  let verrou = path.join(dossier, 'verrou');
  try {
    for (let i = 0; i < 128; i++) {
      try {
        fs.linkSync(tmp, verrou);
        return () => fs.unlinkSync(verrou);
      } catch (e) { if (e.code !== 'EEXIST') throw e; }
      let ancien;
      try { ancien = lire(verrou, 2); } catch { return null; }
      exiger(Number.isSafeInteger(ancien.pid) && ancien.pid > 0
        && /^[a-f0-9-]{36}$/.test(ancien.jeton), 'verrou_invalide');
      try { process.kill(ancien.pid, 0); return null; }
      catch (e) { if (e.code !== 'ESRCH') return null; }
      try { if (lire(verrou, 2).jeton !== ancien.jeton) return null; } catch { return null; }
      verrou = path.join(dossier, 'suite-' + ancien.jeton);
    }
    return null;
  } finally { fs.unlinkSync(tmp); }
}

function charger(pair, cle) {
  const { contenu, somme } = lire(pair.fichier);
  exiger(contenu && somme === empreinte(contenu), 'integrite');
  const { id, promesse, etat } = contenu;
  exiger(id === pair.id && contenu.cle === cle, 'identite');
  exiger(Number.isSafeInteger(promesse) && promesse >= etat.revision && etat.revision >= 1
    && Number.isSafeInteger(etat.revision) && Array.isArray(etat.journal)
    && etat.journal.at(-1)?.revision === etat.revision && Array.isArray(etat.missions), 'integrite');
  pair.copie = contenu;
}

export function initialiser(cfg, etat) {
  const { id, ids, pairs, cle } = perimetre(cfg);
  exiger(id === ids[0] && pairs.length === ids.length, 'initialisation');
  for (const pair of pairs) {
    repertoire(pair.racine);
    exiger(!fs.existsSync(pair.dossier), 'deja_initialise');
  }
  // Création exclusive sur tous les membres dans le même ordre. En cas de
  // coupure, ne jamais réinitialiser automatiquement un ensemble partiel.
  for (const pair of pairs) fs.mkdirSync(pair.dossier, { mode: 0o700 });
  for (const pair of pairs) {
    durable(path.join(pair.dossier, 'identite.json'), { id: pair.id, cle });
    pair.fichier = path.join(pair.dossier, 'registre.json');
    publier(pair, { id: pair.id, cle, promesse: 1, etat });
    charger(pair, cle);
  }
}

// Registre majoritaire sous exclusion. La promesse sur une majorité précède
// toute publication. Ainsi une écriture interrompue, même cachée sur un seul
// disque, ne peut jamais rattraper une écriture ultérieure confirmée.
export function avecMajorite(cfg, traiter) {
  const { id, ids, pairs, cle, majorite } = perimetre(cfg);
  const acquis = [], prets = [];
  try {
    for (const pair of pairs) {
      try {
        repertoire(pair.racine);
        repertoire(pair.dossier);
        const entete = lire(path.join(pair.dossier, 'identite.json'));
        exiger(entete.id === pair.id && entete.cle === cle, 'identite');
        const liberer = verrouiller(pair.dossier);
        if (!liberer) continue;
        acquis.push(liberer);
        pair.fichier = path.join(pair.dossier, 'registre.json');
        charger(pair, cle);
        prets.push(pair);
      } catch (e) {
        if (pair.id === id || !['ENOENT', 'EACCES', 'EIO', 'EROFS', 'ENOSPC'].includes(e.code)) throw e;
      }
    }
    exiger(prets.length >= majorite && prets.some(p => p.id === id), 'majorite_indisponible');
    const plusRecent = prets.map(p => p.copie.etat).sort((a, b) => b.revision - a.revision)[0];
    let compteur = Math.max(...prets.map(p => p.copie.promesse));
    for (const p of prets) {
      const copie = p.copie;
      if (copie.etat.revision === plusRecent.revision) {
        exiger(empreinte(copie.etat) === empreinte(plusRecent), 'divergence');
      }
      // Confirmer aussi les écritures interrompues visibles avant toute lecture.
      if (copie.etat.revision < plusRecent.revision || copie.promesse < compteur)
        publier(p, { ...copie, etat: plusRecent, promesse: compteur });
    }
    let courant = plusRecent;
    function enregistrer(creer) {
      exiger(Number.isSafeInteger(++compteur), 'mandat_epuise');
      for (const p of prets) publier(p, { ...p.copie, promesse: compteur });
      const suivant = creer(structuredClone(courant), compteur);
      suivant.revision = compteur;
      for (const p of prets) publier(p, { ...p.copie, etat: suivant });
      courant = suivant;
      return courant;
    }
    return traiter({ ids, participants: prets.map(p => p.id), lire: () => courant, enregistrer });
  } finally {
    for (const liberer of acquis.reverse()) {
      try { liberer(); } catch { /* verrou conservé, aucun vol sur délai */ }
    }
  }
}

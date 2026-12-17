import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export class RefusProfil extends Error {
  constructor(message) {
    super(message);
    this.titre = 'PROFIL REFUSÉ';
    this.code = 2;
  }
}

export function exiger(condition, message = 'Configuration de profil invalide.') {
  if (!condition) throw new RefusProfil(message);
}

// Ne jamais remonter erreur.message, cause, chemin, entrée JSON ou extrait de politique.
export function proteger(operation) {
  try { return operation(); }
  catch (erreur) {
    if (erreur instanceof RefusProfil) throw erreur;
    throw new RefusProfil('Ressource de profil indisponible ou illisible.');
  }
}

export const objet = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export function absolu(nom) {
  exiger(typeof nom === 'string' && nom && !/[\x00-\x1f]/.test(nom));
  exiger(process.platform === 'win32' ? /^[a-z]:[\\/]/i.test(nom) : nom.startsWith('/'));
  verifierSegments(nom.slice(path.parse(nom).root.length));
  return path.resolve(nom);
}

function verifierSegments(nom) {
  for (const partie of nom.split(/[\\/]/)) {
    exiger(!/[:*?"<>|\x00-\x1f]|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(partie),
      'Chemin de profil refusé.');
  }
}

export function contient(base, cible) {
  const relatif = path.relative(base, cible);
  return !path.isAbsolute(relatif) && relatif !== '..' && !relatif.startsWith('..' + path.sep);
}

// Le contrôle lexical précède même le premier lstat de la destination.
// Les répertoires parents et les ACL relèvent du provisionnement de confiance.
export function verifierChemin(base, nom, genre, facultatif = false) {
  exiger(typeof nom === 'string' && nom.length > 0);
  const cible = path.isAbsolute(nom) ? absolu(nom) : path.resolve(base, nom);
  if (!path.isAbsolute(nom)) verifierSegments(nom);
  exiger(contient(base, cible), 'Chemin hors profil.');
  const racine = path.parse(cible).root;
  const segments = cible.slice(racine.length).split(path.sep).filter(Boolean);
  exiger(segments.length > 0);
  let courant = racine;
  for (const segment of segments) {
    courant = path.join(courant, segment);
    const st = fs.lstatSync(courant, { throwIfNoEntry: false });
    if (!st && facultatif) return cible;
    exiger(st && !st.isSymbolicLink(), 'Chemin absent ou lien interdit.');
    exiger(st.isDirectory() || (courant === cible && st.isFile() && st.nlink === 1));
    if (courant === cible && genre) exiger(genre === 'dossier' ? st.isDirectory() : st.isFile());
    exiger(path.relative(courant, fs.realpathSync.native(courant)) === '', 'Alias de chemin interdit.');
  }
  return cible;
}

export function lireTexte(base, nom) {
  const fichier = verifierChemin(base, nom, 'fichier');
  const fd = fs.openSync(fichier, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
  try {
    const st = fs.fstatSync(fd);
    const attendu = fs.lstatSync(fichier);
    exiger(st.isFile() && st.nlink === 1 && st.dev === attendu.dev && st.ino === attendu.ino);
    const texte = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(fd));
    exiger(texte.trim() && !texte.includes('\0'), 'Texte de profil vide ou invalide.');
    return texte;
  } finally { fs.closeSync(fd); }
}

export function lireJson(base, nom) {
  const data = JSON.parse(lireTexte(base, nom));
  exiger(objet(data));
  return data;
}

// Écrivain unique. Un verrou abandonné impose une vérification humaine.
export function modifierIndex(base, operation) {
  const verrou = path.join(base, '.profils-verrou.tmp');
  const fd = fs.openSync(verrou, 'wx', 0o600);
  try {
    const { index, resultat, modifie = true } = operation();
    if (modifie) {
      exiger(Number.isSafeInteger(++index.revision));
      const tmp = path.join(base, '.profils-' + randomUUID() + '.tmp');
      const sortie = fs.openSync(tmp, 'wx', 0o600);
      try {
        fs.writeFileSync(sortie, JSON.stringify(index, null, 2) + '\n');
        // Conserver la lecture du groupe de routage, jamais les droits d’écriture du groupe.
        if (process.platform !== 'win32') {
          const ancien = fs.statSync(path.join(base, 'profils.index.json'));
          if (ancien.mode & 0o040) {
            exiger(fs.fstatSync(sortie).gid === ancien.gid, 'Groupe de routage incohérent.');
            fs.fchmodSync(sortie, 0o640);
          }
        }
        fs.fsyncSync(sortie);
      } finally { fs.closeSync(sortie); }
      fs.renameSync(tmp, path.join(base, 'profils.index.json'));
    }
    return { ...resultat, revision: index.revision };
  } finally {
    fs.closeSync(fd);
    fs.unlinkSync(verrou);
  }
}

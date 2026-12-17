import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

class Refus extends Error {
  constructor(motif) {
    super(motif);
    this.titre = 'ATELIERS';
    this.code = 2;
    this.motif = motif;
  }
}
export function verifier(condition, motif = 'Données invalides') {
  if (!condition) throw new Refus(motif);
}

// Les erreurs d'E/S ou d'adaptateur peuvent contenir des chemins ou du texte distant.
export function proteger(operation, motif = 'État indisponible') {
  try { return operation(); }
  catch (e) {
    if (e instanceof Refus) throw e;
    throw new Refus(motif);
  }
}

export function identifiant(id) {
  verifier(typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,62}$/.test(id));
  return id;
}
export function profil(cfg) {
  const id = identifiant(cfg.profil_id);
  verifier(path.isAbsolute(cfg.etat) && (!cfg.ateliers_config || cfg.ateliers_config.profil_id === id),
    'Profil incompatible');
  return id;
}
export function empreinte(objet) {
  return createHash('sha256').update(JSON.stringify(objet)).digest('hex');
}

function fichier(cfg, nom) {
  profil(cfg);
  fs.mkdirSync(cfg.etat, { recursive: true, mode: 0o700 });
  verifier(!fs.lstatSync(cfg.etat).isSymbolicLink());
  return path.join(cfg.etat, nom);
}

function lire(f, id, initial) {
  let stat;
  try { stat = fs.lstatSync(f); }
  catch (e) { if (e.code === 'ENOENT') return initial(); throw e; }
  verifier(stat.isFile() && stat.nlink === 1);
  const { profil_id, contenu, sha256 } = JSON.parse(fs.readFileSync(f, 'utf8'));
  verifier(profil_id === id && sha256 === empreinte([id, contenu]), 'Registre incompatible');
  return contenu;
}

function sauver(f, id, contenu) {
  const tmp = f + '.' + randomUUID() + '.tmp';
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(fd, JSON.stringify({ profil_id: id, contenu, sha256: empreinte([id, contenu]) }));
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, f);
    if (process.platform !== 'win32') {
      const rep = fs.openSync(path.dirname(f), 'r');
      try { fs.fsyncSync(rep); } finally { fs.closeSync(rep); }
    }
  } finally { fs.rmSync(tmp, { force: true }); } // temporaire de cette transaction
}

// Un seul auteur sur disque local. Un verrou orphelin demande un contrôle humain.
export function transaction(cfg, nom, initial, action) {
  return proteger(() => {
    const f = fichier(cfg, nom);
    const verrou = f + '.lock';
    const limite = Date.now() + 3000;
    const attente = new Int32Array(new SharedArrayBuffer(4));
    for (;;) {
      try { fs.writeFileSync(verrou, String(process.pid), { flag: 'wx', mode: 0o600 }); break; }
      catch (e) {
        if (e.code !== 'EEXIST') throw e;
        verifier(Date.now() < limite, 'Registre occupé');
        Atomics.wait(attente, 0, 0, 15);
      }
    }
    try {
      const contenu = lire(f, cfg.profil_id, initial);
      const resultat = action(contenu, () => sauver(f, cfg.profil_id, contenu));
      sauver(f, cfg.profil_id, contenu);
      return resultat;
    } finally { fs.unlinkSync(verrou); } // verrou temporaire
  });
}

export function etatLiaisons(cfg, initial) {
  return proteger(() => lire(fichier(cfg, 'ateliers-liaisons.json'), cfg.profil_id, initial));
}

export const initial = () => ({ revision: 0, ateliers: [], missions: [], historique: [] });
export function registre(cfg) {
  return proteger(() => lire(fichier(cfg, 'ateliers.json'), cfg.profil_id, initial));
}
export function modifier(cfg, action) {
  return transaction(cfg, 'ateliers.json', initial, (r, sauver) => {
    r.revision++;
    return action(r, sauver);
  });
}

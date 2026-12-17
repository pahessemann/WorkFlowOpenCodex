import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const sha = data => createHash('sha256').update(data).digest('hex');
export const json = data => JSON.stringify(data);
export const limite = 128 * 1024 ** 2;
export function exiger(condition, message = 'Point incohérent ou non vérifiable') {
  if (!condition) throw Object.assign(Error(message), { refus: true });
}

export function composant(nom) {
  exiger(typeof nom === 'string' && nom && !/[<>:"/\\|?*\x00-\x1f]|[ .]$/.test(nom)
    && !/^(?:con|nul|prn|aux|com[0-9]|lpt[0-9])(?:\.|$)/i.test(nom), 'Chemin interdit');
  return nom;
}

export function stat(p) {
  const s = fs.lstatSync(p, { throwIfNoEntry: false });
  exiger(!s || s.isDirectory() || (s.isFile() && s.nlink === 1), 'Lien ou fichier spécial interdit');
  return s;
}

// Vérifier chaque parent avant de descendre, y compris les jonctions Windows.
export function dossier(p, creer = false) {
  exiger(typeof p === 'string' && path.isAbsolute(p), 'Dossier absolu requis');
  p = path.resolve(p);
  let dir = path.parse(p).root;
  exiger(dir !== p && !dir.startsWith('\\\\'), 'Racine invalide');
  for (const nom of p.slice(dir.length).split(path.sep)) {
    dir = path.join(dir, composant(nom));
    if (!stat(dir) && creer) {
      try { fs.mkdirSync(dir, { mode: 0o700 }); }
      catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    exiger(stat(dir)?.isDirectory(), 'Dossier inaccessible');
  }
  exiger(path.relative(p, fs.realpathSync.native(p)) === '', 'Alias de dossier interdit');
  return p;
}

const exclu = /^(?:\.git|git~\d+|\.pilote|\.ssh|\.aws|\.gnupg|\.env.*|\.netrc|\.npmrc|\.pypirc|\.git-credentials|poste\.local\.json.*|organisation\.md.*|id_(?:rsa|ed25519|ecdsa).*|.*\.(?:pem|pfx|key|p12|kdbx|sqlite3?|db|dump|sql)|node_modules|vendor|\.?cache[s]?|__pycache__|\.venv|venv|\.next|dist|build|target|coverage|\.gradle|\.pytest_cache|\.terraform|\.kube|\.docker|\.yarn|\.pnpm-store|production|external|(?:droits|autorisations|permissions|mandats|sessions|production|external)(?:\..*)?|\.gitmodules|\.githooks|\.npm|\.pypi|\.config|\.gnupg|\.netrc|\.authinfo|\.htpasswd|.*(?:secret|credential|password|token).*)$/i;
export function admissible(nom) {
  return typeof nom === 'string' && !sensible(nom) && nom.split('/').every(n => !exclu.test(composant(n)));
}

export function sensible(data) {
  const texte = Buffer.isBuffer(data) ? data.toString('latin1').replaceAll('\0', '') : data;
  return /(?:secret|passw(?:or)?d|api[_-]?key|access[_-]?key|token|authorization|private[_-]?key)["']?\s*[:=]\s*\S|BEGIN [A-Z ]*PRIVATE KEY|(?:https?|ssh):\/\/\S+:\S+@|(?:gh[pousr]_|sk-|AKIA)[\w-]{12,}|bearer\s+[\w.-]+/i.test(texte);
}

function git(cwd, args, input, index) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1',
    GIT_NO_REPLACE_OBJECTS: '1', GIT_ATTR_NOSYSTEM: '1' });
  if (index) env.GIT_INDEX_FILE = index;
  try {
    return execFileSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null',
      '-c', 'gc.auto=0', '-c', 'core.untrackedCache=false', ...args], {
      cwd, env, input, maxBuffer: limite, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe']
    });
  } catch { throw Error('Lecture ou écriture Git impossible'); }
}

function verifierDepot(root, verrouPropre = false) {
  dossier(root);
  const admin = dossier(path.join(root, '.git'));
  dossier(path.join(admin, 'objects'));
  for (const nom of ['config', 'HEAD', 'info', 'refs', 'objects/info', 'objects/pack']) stat(path.join(admin, nom));
  exiger(!stat(path.join(admin, 'objects', 'info', 'alternates')) && (verrouPropre || !stat(path.join(admin, 'index.lock'))),
    'Dépôt occupé ou objets externes');
  stat(path.join(admin, 'index'));
  exiger(path.relative(root, git(root, ['rev-parse', '--show-toplevel']).toString().trimEnd()) === '',
    'Dépôt différent du projet');
  return admin;
}

function noms(data) {
  return new TextDecoder('utf-8', { fatal: true }).decode(data).split('\0').filter(Boolean);
}

function cible(root, nom) {
  exiger(admissible(nom));
  let p = root;
  for (const part of nom.split('/')) {
    p = path.join(p, part);
    stat(p);
  }
  return p;
}

function objets(root, ids) {
  const blocs = new Map();
  if (!ids.size) return blocs;
  const data = git(root, ['cat-file', '--batch'], [...ids].join('\n') + '\n');
  let i = 0;
  for (const id of ids) {
    const fin = data.indexOf(10, i);
    exiger(fin > i);
    const [oid, type, longueur] = data.toString('ascii', i, fin).split(' ');
    exiger(id === oid && type === 'blob');
    i = fin + 1;
    const blob = data.subarray(i, i + Number(longueur));
    exiger(blob.length === Number(longueur));
    blocs.set(id, blob);
    i += blob.length + 1;
  }
  return blocs;
}

// Un chemin réunit ses trois versions. Une exclusion vaut pour les trois.
export function photographier(root, verrouPropre = false) {
  verifierDepot(root, verrouPropre);
  const base = git(root, ['rev-parse', '--verify', 'HEAD']).toString().trim();
  exiger(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(base));
  const chemins = new Map(), ids = new Set(), blocs = new Map(), interdits = new Set();
  function entree(nom) {
    if (!chemins.has(nom)) chemins.set(nom, { nom });
    return chemins.get(nom);
  }
  for (const couche of ['base', 'index']) {
    const args = couche === 'base' ? ['ls-tree', '-rz', base] : ['ls-files', '-z', '--stage'];
    for (const ligne of noms(git(root, args))) {
      const [meta, nom] = ligne.split('\t');
      exiger(ligne === meta + '\t' + nom);
      if (!admissible(nom)) continue;
      const [mode, a, b] = meta.split(' ');
      exiger(['100644', '100755'].includes(mode) && (couche === 'base' ? a === 'blob' : b === '0'),
        'Mode Git, sous-module ou conflit non pris en charge');
      const oid = couche === 'base' ? b : a;
      ids.add(oid);
      entree(nom)[couche] = { mode, oid };
    }
  }
  for (const nom of noms(git(root, ['ls-files', '-z', '--others', '--exclude-standard']))) {
    if (admissible(nom)) entree(nom);
  }
  const sources = objets(root, ids);
  const fichiers = [];
  let taille = 0;
  for (const nom of [...chemins.keys()].sort()) {
    const f = chemins.get(nom);
    const p = cible(root, nom);
    const s = stat(p);
    if (s) {
      exiger(s.isFile() && s.size <= limite, 'Type ou taille hors limites');
      const mode = process.platform === 'win32' ? f.index?.mode ?? f.base?.mode ?? '100644'
        : s.mode & 0o111 ? '100755' : '100644';
      f.travail = { mode };
    }
    const versions = ['base', 'index', 'travail'].filter(k => f[k]).map(k =>
      [k, k === 'travail' ? fs.readFileSync(p) : sources.get(f[k].oid)]);
    if (versions.some(([, data]) => sensible(data))) {
      interdits.add(nom);
      continue;
    }
    for (const [k, data] of versions) {
      const hash = sha(data);
      if (!blocs.has(hash)) taille += data.length;
      exiger(taille <= limite, 'Projet trop volumineux');
      blocs.set(hash, data);
      f[k] = { mode: f[k].mode, hash };
    }
    fichiers.push(f);
  }
  verifierNoms(fichiers);
  return { etat: { base, fichiers }, blocs, interdits };
}

export function verifierNoms(fichiers) {
  const vus = new Set();
  for (const f of fichiers) {
    exiger(admissible(f.nom));
    const cle = f.nom.normalize().toLowerCase();
    exiger(!vus.has(cle), 'Chemins ambigus');
    vus.add(cle);
    exiger(f.base || f.travail || f.index);
    for (const v of [f.base, f.index, f.travail].filter(Boolean)) {
      exiger(['100644', '100755'].includes(v.mode) && /^[a-f0-9]{64}$/.test(v.hash));
    }
  }
}

export function comparer(actuel, point, selection) {
  const avant = new Map(actuel.etat.fichiers.map(f => [f.nom, f]));
  const apres = new Map(point.etat.fichiers.map(f => [f.nom, f]));
  const noms = selection.length ? new Set(selection) : new Set([...avant.keys(), ...apres.keys()]);
  const diff = [];
  for (const nom of [...noms].sort()) {
    exiger((avant.has(nom) || apres.has(nom)) && admissible(nom) && !actuel.interdits.has(nom),
      'Sélection inconnue ou protégée');
    const a = avant.get(nom), b = apres.get(nom);
    if (json(a?.index) !== json(b?.index) || json(a?.travail) !== json(b?.travail))
      diff.push({ nom, avant: a, apres: b });
  }
  return diff;
}

function indexer(root, index, modifications, blocs, longueur) {
  const ids = new Map();
  const lignes = modifications.map(([nom, v]) => {
    if (!v) return '0 ' + '0'.repeat(longueur) + '\t' + nom + '\0';
    if (!ids.has(v.hash)) ids.set(v.hash, git(root, ['hash-object', '-w', '--stdin'], blocs.get(v.hash)).toString().trim());
    return v.mode + ' ' + ids.get(v.hash) + '\t' + nom + '\0';
  });
  git(root, ['update-index', '-z', '--index-info'], lignes.join(''), index);
}

function deposer(root, nom, v, blocs) {
  const p = cible(root, nom);
  dossier(path.dirname(p), true);
  fs.writeFileSync(p, blocs.get(v.hash), { flag: 'wx', mode: v.mode === '100755' ? 0o700 : 0o600 });
  exiger(sha(fs.readFileSync(p)) === v.hash);
}

export function essai(dir, point, blocs, selection) {
  const root = fs.mkdtempSync(path.join(dossier(dir, true), 'essai-'));
  git(root, ['init', '--quiet', '--template=', '--object-format=' + (point.etat.base.length === 64 ? 'sha256' : 'sha1')]);
  const fichiers = point.etat.fichiers.filter(f => !selection.length || selection.includes(f.nom));
  const base = path.join(root, '.git', 'base.index');
  for (const [couche, index] of [['base', base], ['index', undefined]]) {
    indexer(root, index, fichiers.filter(f => f[couche]).map(f => [f.nom, f[couche]]), blocs, point.etat.base.length);
  }
  for (const f of fichiers) if (f.travail) deposer(root, f.nom, f.travail, blocs);
  return { dossier: root, arbre_base: git(root, ['write-tree'], undefined, base).toString().trim() };
}

// Le pilote maintient l'exclusion des autres écrivains. Conserver les originaux
// sous .git, y compris en cas d'interruption pendant le remplacement.
export function appliquer(root, diff, blocs, actuel, verifier) {
  const admin = verifierDepot(root);
  for (const { nom, avant } of diff) {
    const p = cible(root, nom);
    exiger(avant?.travail ? stat(p)?.isFile() && sha(fs.readFileSync(p)) === avant.travail.hash : !stat(p),
      'Cible modifiée ou ignorée');
  }
  const reserve = path.join(admin, 'reprise-' + randomUUID());
  fs.mkdirSync(reserve, { mode: 0o700 });
  const index = path.join(admin, 'index'), futur = path.join(reserve, 'futur');
  const verrou = path.join(admin, 'index.lock');
  fs.writeFileSync(verrou, '', { flag: 'wx', mode: 0o600 });
  const annuler = [];
  try {
    if (stat(index)) fs.copyFileSync(index, futur, fs.constants.COPYFILE_EXCL);
    indexer(root, futur, diff.map(d => [d.nom, d.apres?.index]), blocs, actuel.etat.base.length);
    for (const [i, { nom, avant, apres }] of diff.entries()) {
      if (json(avant?.travail) === json(apres?.travail)) continue;
      const p = cible(root, nom), ancien = path.join(reserve, 'ancien-' + i);
      if (avant?.travail) {
        fs.renameSync(p, ancien);
        annuler.push(() => fs.renameSync(ancien, p));
      }
      if (apres?.travail) {
        const neuf = 'neuf-' + i;
        deposer(reserve, neuf, apres.travail, blocs);
        dossier(path.dirname(p), true);
        exiger(!stat(p), 'Cible occupée');
        fs.renameSync(path.join(reserve, neuf), p);
        annuler.push(() => fs.renameSync(p, path.join(reserve, neuf)));
      }
    }
    if (stat(index)) {
      const original = path.join(reserve, 'index');
      fs.renameSync(index, original);
      annuler.push(() => fs.renameSync(original, index));
    }
    fs.renameSync(futur, index);
    annuler.push(() => fs.renameSync(index, futur));
    verifier();
  } catch (e) {
    let incomplet = false;
    for (const retour of annuler.reverse()) {
      try { retour(); } catch { incomplet = true; }
    }
    exiger(!incomplet, 'Retour incomplet, suspendre toute écriture et vérifier la réserve Git');
    throw e;
  } finally {
    fs.unlinkSync(verrou); // Verrou temporaire exclusivement créé ici.
  }
  return reserve;
}

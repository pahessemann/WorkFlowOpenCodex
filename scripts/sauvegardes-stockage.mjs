import fs from 'node:fs';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';
import { composant, dossier, exiger, json, limite, sensible, sha, stat, verifierNoms } from './sauvegardes-git.mjs';

const Gio = 1024 ** 3;
const heure = 3600000, jour = 24 * heure;
const proteges = new Set(['decision', 'go', 'contrat', 'bilan', 'jalon', 'sensible', 'fin', 'avant-restauration']);

export function retention(points, maintenant) {
  const borne = new Date(maintenant);
  const j = borne.getUTCDate();
  borne.setUTCMonth(borne.getUTCMonth() - 5, 0);
  borne.setUTCDate(Math.min(j, borne.getUTCDate()));
  const missions = new Set(), cases = new Set();
  return [...points].sort((a, b) => b.date.localeCompare(a.date) || b.ordre - a.ordre).map(p => {
    const t = Date.parse(p.date), age = maintenant - t;
    let raison = p.nom || proteges.has(p.type) ? 'protégé' : null;
    const id = p.memoire?.mission;
    if (id && !missions.has(id)) {
      missions.add(id);
      if (!p.memoire.terminee) raison = 'mission';
    }
    const unite = age < 7 * jour ? heure : age < 30 * jour ? jour : 7 * jour;
    const caseTemps = unite + '/' + Math.floor((t + (unite === 7 * jour ? 3 * jour : 0)) / unite);
    if (!raison && age < jour) raison = 'récent';
    if (!raison && t > borne.getTime() && !cases.has(caseTemps)) {
      cases.add(caseTemps);
      raison = unite === heure ? 'heure' : unite === jour ? 'jour' : 'semaine';
    }
    return { ...p, archive: !raison, raison: raison ?? 'archive réversible' };
  });
}

export function politiqueDisque({ taux, libreC = Infinity, libre = Infinity, octets = 0 }) {
  exiger(Number.isFinite(taux) && taux >= 0 && libreC >= 0 && libre >= 0 && octets >= 0,
    'Mesure de disque invalide');
  const arret = libreC < 2 * Gio || libre < octets || taux >= 95;
  const niveau = arret ? 'suspendre' : taux >= 85 ? 'limiter' : taux >= 70 ? 'compresser' : 'normal';
  return { niveau, taux, chercher_destination: taux >= 85, compression: taux >= 70,
    autorise: !arret && (taux < 85 || octets <= 1024 ** 2), gain_meme_volume: 0 };
}

function espace(dir) {
  const s = fs.statfsSync(dir);
  return { libre: s.bavail * s.bsize, taux: 100 * (1 - s.bavail / s.blocks) };
}

function taille(dir) {
  let total = 0;
  for (const nom of fs.readdirSync(dir)) {
    const p = path.join(dir, nom);
    const s = stat(p);
    total += s.isFile() ? s.size : taille(p);
  }
  return total;
}

function slug(nom) {
  exiger(typeof nom === 'string' && /^[a-z0-9][a-z0-9_-]{0,95}$/.test(nom), 'Identifiant invalide');
  return composant(nom);
}

function distincts(a, b) {
  for (const [x, y] of [[a, b], [b, a]]) {
    const rel = path.relative(x, y);
    exiger(path.isAbsolute(rel) || rel.startsWith('..' + path.sep), 'Emplacements non séparés');
  }
}

export function contexte(cfg, projet, options) {
  const profil = slug(cfg.profil_id);
  slug(projet);
  exiger(Object.hasOwn(cfg.projets, projet), 'Projet inconnu');
  const chemin = cfg.projets[projet].chemin;
  const config = cfg.sauvegardes ?? {};
  exiger(path.isAbsolute(chemin) && path.isAbsolute(cfg.etat), 'Dossier absolu requis');
  const root = path.resolve(chemin);
  const maintenant = new Date(options.maintenant ?? Date.now()).getTime();
  exiger(Number.isFinite(maintenant), 'Horloge incorrecte');
  const quota = config.quota_octets;
  exiger(quota === undefined || Number.isSafeInteger(quota) && quota > 0, 'Quota invalide');
  function emplacement(base, source) {
    exiger(path.isAbsolute(base));
    distincts(root, base);
    const profilDir = path.resolve(base, 'sauvegardes', profil);
    return { base: path.resolve(base), profilDir, dir: path.join(profilDir, projet), source };
  }
  const local = emplacement(cfg.etat, 'local');
  let secours;
  if (config.secondaire) {
    distincts(cfg.etat, config.secondaire);
    secours = emplacement(config.secondaire, 'secondaire');
  }
  const resultat={ profil, projet, root, local, secours, maintenant, quota, config };
  if(config.envoi)Object.defineProperty(resultat,'hoteSource',{value:cfg});
  return resultat;
}

export function independante(ctx) {
  if (!ctx.secours || ctx.config.independance_verifiee !== true) return false;
  try {
    const dev = stat(dossier(ctx.secours.base)).dev;
    return [ctx.local.base, ctx.root].every(dir => stat(dossier(dir)).dev !== dev);
  } catch { return false; }
}

export function capacite(ctx, dest, octets = 0) {
  const c = process.platform === 'win32' ? espace('C:\\').libre : Infinity;
  exiger(c >= 2 * Gio, 'Seuil de 2 Gio atteint, écritures suspendues');
  const base = dossier(dest.base);
  const volume = espace(base);
  const libreC = process.platform === 'win32' && /^c:/i.test(base) ? c - octets : c;
  let utilise = 0;
  if (ctx.quota) {
    for (const lieu of [ctx.local, ctx.secours].filter(Boolean)) {
      let support;
      try { support = dossier(lieu.base); }
      catch { continue; } // Destination non montée, jamais créée implicitement.
      if (stat(support).dev !== stat(base).dev) continue;
      const racine = path.join(support, 'sauvegardes');
      if (!stat(racine)) continue;
      dossier(racine);
      if (stat(lieu.profilDir)) utilise += taille(dossier(lieu.profilDir));
    }
  }
  const taux = Math.max(volume.taux + octets * (100 - volume.taux) / Math.max(1, volume.libre),
    ctx.quota ? (utilise + octets) * 100 / ctx.quota : 0);
  return politiqueDisque({ ...volume, taux, libreC: Math.max(0, libreC), octets });
}

function lire(fichier) {
  const s = stat(fichier);
  exiger(s?.isFile() && s.size <= limite + 1024 ** 2);
  return fs.readFileSync(fichier);
}

function bloc(dir, hash) {
  const contenu = gunzipSync(lire(path.join(dir, hash + '.gz')), { maxOutputLength: limite });
  exiger(sha(contenu) === hash && !sensible(contenu), 'Bloc altéré');
  return contenu;
}

function verifier(ctx, dir, fichier, id, tailles) {
  const data = lire(fichier);
  exiger(sha(data) === id);
  const p = JSON.parse(data);
  exiger(p.version === 1 && p.profil === ctx.profil && p.projet === ctx.projet &&
    new Date(p.date).toISOString() === p.date && Number.isSafeInteger(p.ordre)
    && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(p.etat.base) && sha(json(p.etat)) === p.empreinte);
  verifierNoms(p.etat.fichiers);
  const blocs = new Map();
  let total = 0;
  for (const f of p.etat.fichiers) {
    for (const v of [f.base, f.index, f.travail].filter(Boolean)) {
      if (blocs.has(v.hash)) continue;
      // Pour un inventaire, valider une fois chaque bloc par destination.
      // Une restauration relit intégralement le point choisi sans ce cache.
      const contenu = tailles?.has(v.hash) ? null : bloc(dir, v.hash);
      if (contenu) tailles?.set(v.hash, contenu.length);
      total += contenu?.length ?? tailles.get(v.hash);
      exiger(total <= limite);
      blocs.set(v.hash, contenu);
    }
  }
  return { point: { ...p, id }, blocs };
}

export function relire(ctx, dest, id) {
  exiger(/^[a-f0-9]{64}$/.test(id));
  const dir = dossier(dest.dir);
  return verifier(ctx, dir, path.join(dir, id + '.json'), id);
}

export function inventaire(ctx) {
  const points = new Map(), alertes = [];
  for (const dest of [ctx.local, ctx.secours].filter(Boolean)) {
    try {
      let dir = dossier(dest.base);
      for (const part of ['sauvegardes', ctx.profil, ctx.projet]) {
        dir = path.join(dir, part);
        if (!stat(dir)) break;
        dossier(dir);
      }
      if (dir !== dest.dir || !stat(dir)) continue;
      const tailles = new Map();
      for (const nom of fs.readdirSync(dir)) {
        if (!nom.endsWith('.json')) continue;
        const id = nom.slice(0, -5);
        try {
          exiger(/^[a-f0-9]{64}$/.test(id));
          const { point } = verifier(ctx, dir, path.join(dir, nom), id, tailles);
          const { etat, ...resume } = point;
          const entree = points.get(id) ?? { ...resume, base: etat.base, sources: [] };
          entree.sources.push(dest.source);
          points.set(id, entree);
        } catch { alertes.push(dest.source + ' · point inutilisable'); }
      }
    } catch { alertes.push(dest.source + ' · stockage indisponible'); }
  }
  const independance = independante(ctx);
  const liste = retention([...points.values()], ctx.maintenant).map(p => ({
    ...p, age_ms: ctx.maintenant - Date.parse(p.date),
    independante: independance && p.sources.includes('secondaire')
  }));
  if (!liste.some(p => p.independante)) alertes.push('Aucune copie indépendante vérifiée, perte potentielle');
  return { liste, alertes };
}

function temporaire(dir, contenu) {
  const fichier = path.join(dir, randomUUID() + '.tmp');
  const fd = fs.openSync(fichier, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, contenu);
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
  return fichier;
}

export function stocker(ctx, dest, point, blocs) {
  const politique = capacite(ctx, dest);
  exiger(politique.autorise, 'Stockage saturé');
  const data = Buffer.from(json(point)), id = sha(data);
  exiger(capacite(ctx, dest, data.length).autorise, 'Quota ou disque saturé');
  const dir = dossier(dest.dir, true);
  const ajouts = new Map();
  let octets = data.length;
  for (const [hash, contenu] of blocs) {
    const fichier = path.join(dir, hash + '.gz');
    if (stat(fichier)) {
      bloc(dir, hash);
      continue;
    }
    const compresse = gzipSync(contenu, { level: politique.compression ? 9 : 1 });
    octets += compresse.length;
    ajouts.set(fichier, compresse);
  }
  const disque = capacite(ctx, dest, octets);
  exiger(disque.autorise, 'Quota ou disque saturé, écriture suspendue');
  for (const [fichier, contenu] of ajouts) {
    const tmp = temporaire(dir, contenu);
    exiger(sha(gunzipSync(lire(tmp))) === path.basename(fichier, '.gz'));
    fs.renameSync(tmp, fichier);
  }
  const tmp = temporaire(dir, data);
  verifier(ctx, dir, tmp, id);
  fs.renameSync(tmp, path.join(dir, id + '.json'));
  relire(ctx, dest, id);
  return { id, octets, nouveaux_blocs: ajouts.size, disque };
}

import { envoyerSecours } from './secours460.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { appliquer, comparer, dossier, essai, exiger, json, photographier, sensible, sha, stat } from './sauvegardes-git.mjs';
import { capacite, contexte, independante, inventaire, relire, stocker } from './sauvegardes-stockage.mjs';
export { politiqueDisque, retention } from './sauvegardes-stockage.mjs';

function proteger(fn) {
  try { return fn(); }
  catch (erreur) {
    const message = erreur?.refus ? erreur.message : 'Opération de sauvegarde impossible';
    throw Object.assign(Error(message), { code: 2, titre: 'Sauvegardes' });
  }
}

function texte(t) {
  exiger(typeof t === 'string' && t.trim() && t.length <= 8192 && !sensible(t), 'Texte non admissible');
  return t;
}

function extraireMemoire(e) {
  const m = {};
  if (e.mission !== undefined) {
    exiger(/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(texte(e.mission)), 'Mission invalide');
    m.mission = e.mission;
    m.terminee = e.type === 'fin' || e.terminee === true;
  }
  if (e.revision !== undefined) {
    exiger(Number.isSafeInteger(e.revision) && e.revision >= 0, 'Révision invalide');
    m.revision = e.revision;
  }
  for (const k of ['fiche', 'prochaine_action']) if (e[k] !== undefined) m[k] = texte(e[k]);
  for (const k of ['decisions', 'tests']) {
    if (e[k] !== undefined) m[k] = Array.isArray(e[k]) ? e[k].map(texte) : [texte(e[k])];
  }
  exiger(json(m).length <= 65536, 'Fiche trop longue');
  return m;
}

function enregistrer(ctx, e, precedent, photo) {
  const { liste } = precedent;
  const point = {
    version: 1, profil: ctx.profil, projet: ctx.projet, date: new Date(ctx.maintenant).toISOString(),
    ordre: (liste[0]?.ordre ?? 0) + 1, type: e.type, memoire: extraireMemoire(e),
    etat: photo.etat, empreinte: sha(json(photo.etat))
  };
  if (e.nom !== undefined) {
    point.nom = texte(e.nom);
    exiger(!liste.some(p => p.nom === point.nom), 'Repère déjà utilisé');
  }
  const alertes = [], copies = {};
  for (const dest of [ctx.local, ctx.secours].filter(Boolean)) {
    try { copies[dest.source] = stocker(ctx, dest, point, photo.blocs); }
    catch { alertes.push(dest.source + ' · écriture ou vérification impossible'); }
  }
  const copie = copies.local ?? copies.secondaire;
  exiger(copie, 'Aucun point vérifié, stockage saturé, indisponible ou altéré. Opération suspendue');
  if(ctx.config.envoi?.projets?.includes(ctx.projet)){
    try{copies.distante=envoyerSecours(ctx.hoteSource,ctx.projet,copie.id)}
    catch{
      exiger(!ctx.config.envoi.obligatoire,'Point local conservé, copie distante requise et non vérifiée');
      alertes.push('Copie distante non vérifiée');
    }
  }
  const sure = !!copies.secondaire && independante(ctx);
  if (!sure) alertes.push('Aucune copie indépendante vérifiée, perte potentielle');
  if (copie.disque.chercher_destination && !sure) alertes.push('Saturation, destination indépendante requise');
  const { etat, ...resume } = point;
  return { ok: true, point: { ...resume, id: copie.id, base: etat.base, independante: sure,
    sources: Object.keys(copies) }, copies, alertes };
}

function capture(cfg, projet, e, options) {
  const ctx = contexte(cfg, projet, options);
  const precedent = inventaire(ctx);
  const dernier = precedent.liste[0];
  const periode_ms = options.sensible ? 30000 : 120000;
  const periodique = e.type === 'periodique';
  exiger(!dernier || dernier.age_ms >= 0, 'Horloge antérieure au dernier point');
  const attente = { ok: true, ignore: true, age_ms: dernier?.age_ms, periode_ms, alertes: precedent.alertes };
  if (periodique && dernier?.age_ms < periode_ms) return attente;
  const photo = photographier(ctx.root);
  if (periodique && dernier && dernier.empreinte === sha(json(photo.etat)) &&
    (!options.memoire || json(extraireMemoire(e)) === json(dernier.memoire))) {
    if(ctx.config.envoi?.projets?.includes(ctx.projet)){
      try{attente.distante=envoyerSecours(cfg,projet,dernier.id,true)}
      catch{attente.distante=envoyerSecours(cfg,projet,dernier.id)}
    }
    return attente;
  }
  exiger(sha(json(photographier(ctx.root).etat)) === sha(json(photo.etat)), 'Projet en cours de modification');
  return enregistrer(ctx, e, precedent, photo);
}

export function capturerEvenement(cfg, projet, evenement, options = {}) {
  return proteger(() => {
    const e = typeof evenement === 'string' ? { type: evenement } : { ...evenement };
    e.type = e.type.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    exiger(['decision', 'go', 'attribution', 'etape', 'sensible', 'reduction', 'fin', 'contrat', 'bilan',
      'jalon', 'manuel'].includes(e.type), 'Événement inconnu');
    return capture(cfg, projet, e, options);
  });
}

export function horlogeSauvegardes(cfg, projet, options = {}) {
  return proteger(() => capture(cfg, projet, { ...options.memoire, type: 'periodique' }, options));
}

function choisir(ctx, liste, repere) {
  const exact = liste.find(p => p.id === repere) ?? liste.find(p => p.nom === repere);
  if (exact) return { choisi: exact, ecart_ms: 0 };
  let t;
  const hier = /^hier ([01]?\d|2[0-3])[h:]([0-5]\d)$/.exec(repere);
  if (hier) {
    const d = new Date(ctx.maintenant);
    d.setDate(d.getDate() - 1);
    t = d.setHours(+hier[1], +hier[2], 0, 0);
    exiger(d.getHours() === +hier[1], 'Heure locale inexistante');
  } else {
    exiger(/^\d{4}-\d\d-\d\d(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)?)?$/.test(repere),
      'Repère absent ou date invalide');
    t = Date.parse(repere);
    exiger(Number.isFinite(t) && new Date(repere.slice(0, 10)).toISOString().startsWith(repere.slice(0, 10)),
      'Date invalide');
  }
  const choisi = liste.find(p => Date.parse(p.date) <= t);
  exiger(choisi, 'Aucun point antérieur vérifié, perte potentielle');
  return { choisi, ecart_ms: t - Date.parse(choisi.date) };
}

function restaurer(ctx, args, options) {
  const selection = [], mots = [];
  let simulation = false, go;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--fichier') selection.push(texte(args[++i]));
    else if (arg === '--essai' && !simulation) simulation = true;
    else if (arg === '--go' && !go) go = texte(args[++i]);
    else {
      exiger(!arg.startsWith('--'), 'Option incorrecte');
      mots.push(arg);
    }
  }
  exiger(mots.length && !(go && simulation), 'Préciser un repère et un seul mode');
  const { liste, alertes } = inventaire(ctx);
  exiger(liste.length, 'Aucun point vérifié, perte potentielle');
  const { choisi, ecart_ms } = choisir(ctx, liste, mots.join(' '));
  const dest = choisi.sources.includes('local') ? ctx.local : ctx.secours;
  const { point, blocs } = relire(ctx, dest, choisi.id);
  const retour = { ok: true, point: choisi, ecart_ms, alertes, revalider_mandat: true };
  const cout = [...blocs.values()].reduce((n, b) => n + b.length, 0);
  if (simulation) {
    exiger(selection.every(nom => point.etat.fichiers.some(f => f.nom === nom)), 'Sélection inconnue');
    exiger(capacite(ctx, dest, 2 * cout + 65536).autorise, 'Espace insuffisant pour l’essai');
    return { ...retour, mode: 'essai', ...essai(dest.dir, point, blocs, selection) };
  }
  const actuel = photographier(ctx.root);
  const diff = comparer(actuel, point, selection);
  const fichiers = diff.map(({ nom, avant, apres }) => ({ nom,
    index: json(avant?.index) !== json(apres?.index), travail: json(avant?.travail) !== json(apres?.travail),
    suppression: !!avant?.travail && !apres?.travail }));
  const plan = { profil: ctx.profil, projet: ctx.projet, cible: ctx.root, point: point.id,
    actuel: sha(json(actuel.etat)), selection: selection.sort(), fichiers, dernier: liste[0].id };
  const empreinte = sha(json(plan));
  if (!go) return { ...retour, mode: 'apercu', fichiers, empreinte, base_identique: actuel.etat.base === point.etat.base };
  exiger(go === empreinte && diff.length, 'GO périmé, hors périmètre ou sans changement');
  exiger(actuel.etat.base === point.etat.base, 'Base différente, utiliser un essai isolé');
  exiger(liste[0].age_ms >= 0, 'Horloge incohérente');
  exiger(typeof options.verifierMandat === 'function' && options.verifierMandat(structuredClone({ ...plan, empreinte })) === true,
    'GO, droits ou exclusion des missions non confirmés');
  const avant = enregistrer(ctx, { type: 'avant-restauration' }, { liste }, actuel);
  exiger(capacite({ ...ctx, quota: undefined }, { base: ctx.root }, 2 * cout + 65536).autorise,
    'Espace insuffisant pour la restauration');
  exiger(sha(json(photographier(ctx.root).etat)) === plan.actuel, 'Projet modifié depuis l’aperçu');
  const reserve = appliquer(ctx.root, diff, blocs, actuel, () => {
    exiger(!comparer(photographier(ctx.root, true), point, selection).length,
      'Échec de vérification de la restauration');
  });
  return { ...retour, mode: 'restaure', fichiers, sauvegarde: avant.point, reserve };
}

export function commandeSauvegardes(cfg, argv, options = {}) {
  const [commande, ...args] = argv;
  if (commande === 'sauvegarder') {
    const i = args.indexOf('--projet');
    const projet = i >= 0 ? args.splice(i, 2)[1] : options.projet ??
      (Object.keys(cfg.projets).length === 1 ? Object.keys(cfg.projets)[0] : undefined);
    const nom = args.join(' ');
    return proteger(() => {
      exiger(projet && nom && !args.some(a => a.startsWith('--')), 'Projet et repère requis');
      return capture(cfg, projet, { ...options.memoire, type: 'manuel', nom: nom === 'maintenant' ? undefined : nom }, options);
    });
  }
  return proteger(() => {
    if (commande === 'restaurer') return restaurer(contexte(cfg, args.shift(), options), args, options);
    exiger(commande === 'sauvegardes', 'Commande inconnue');
    const archives = args.includes('--archives');
    const projets = args.filter(a => a !== '--archives');
    exiger(projets.length <= 1, 'Un seul projet attendu');
    const points = [], alertes = [];
    let archives_total = 0;
    for (const projet of projets.length ? projets : Object.keys(cfg.projets)) {
      const resultat = inventaire(contexte(cfg, projet, options));
      archives_total += resultat.liste.filter(p => p.archive).length;
      points.push(...resultat.liste.filter(p => archives || !p.archive));
      alertes.push(...resultat.alertes);
    }
    return { ok: true, points, archives_total, alertes };
  });
}

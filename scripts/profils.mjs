import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { absolu, contient, exiger, lireJson, lireTexte, modifierIndex, objet, proteger, RefusProfil, verifierChemin } from './profils-fichiers.mjs';

import { installationActive, politiqueActive } from './autorite.mjs';
const contextes = new WeakMap();
const visibilites = ['confidentielle', 'synthetique', 'detaillee'];
const slug = v => typeof v === 'string' && /^[a-z0-9][a-z0-9_-]{0,62}$/.test(v) && !Object.hasOwn(Object.prototype, v);
const liste = v => Array.isArray(v) && v.every(x => typeof x === 'string' && x.trim());
const preference = texte => /^cadreur_neuf_par_defaut: true[ \t]*\r?$/m.test(texte);
const assistant = question => ({ action: 'assistant', question });
const indisponible = 'Profil indisponible. Vérifier l’environnement autorisé ou lancer l’assistant de création.';

export function identiteLocale() {
  return proteger(() => {
    if (process.platform !== 'win32') return 'uid:' + process.geteuid();
    const exe = path.join(process.env.SystemRoot, 'System32', 'whoami.exe');
    const ligne = execFileSync(exe, ['/user', '/fo', 'csv', '/nh'], {
      encoding: 'utf8', windowsHide: true, timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'],
      cwd: path.dirname(exe), env: { SystemRoot: process.env.SystemRoot }
    });
    const sid = ligne.match(/"(S-1-[0-9-]+)"\s*$/);
    exiger(sid);
    return sid[1];
  });
}

function cleFil(chat) {
  exiger(typeof chat === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(chat), 'Identifiant de fil invalide.');
  return createHash('sha256').update(chat).digest('hex');
}

function routage(base) {
  const manifeste = lireJson(base, 'profils.local.json');
  const index = lireJson(base, 'profils.index.json');
  const { hote, environnements, gestionnaires } = manifeste;
  exiger(manifeste.version === 1 && slug(hote) && objet(environnements) && liste(gestionnaires));
  exiger(index.version === 1 && Number.isSafeInteger(index.revision) && index.revision >= 0);
  exiger(objet(index.profils) && objet(index.fils));
  // Un environnement personnel ne consomme jamais la place de l'organisation.
  const pros = Object.values(environnements).filter(e=>e?.type==='professionnel');
  exiger(pros.length <= 1, 'Une seule organisation professionnelle par installation.');
  exiger(!installationActive(base) || !pros.length, 'Organisation déjà rattachée au poste.');
  const racines = [];
  const comptes = new Set();
  for (const [id, env] of Object.entries(environnements)) {
    exiger(slug(id) && !['creer', 'modifier', 'defaut', 'desactiver'].includes(id));
    exiger(objet(env) && ['personnel', 'professionnel'].includes(env.type));
    exiger(liste([env.compte]) && !comptes.has(env.compte) && liste(env.ouverture ?? []));
    comptes.add(env.compte);
    exiger(Array.isArray(env.projets) && env.projets.every(slug));
    const racine = absolu(env.racine);
    exiger(!contient(racine, base) && !racines.some(r => contient(r, racine) || contient(racine, r)),
      'Racines de profils non distinctes.');
    racines.push(racine);
    env.racine = racine;
  }
  for (const [id, p] of Object.entries(index.profils)) {
    exiger(Object.hasOwn(environnements, id) && objet(p) && typeof p.actif === 'boolean' && visibilites.includes(p.visibilite));
  }
  exiger(index.defaut === null || (slug(index.defaut) && index.profils[index.defaut]?.actif));
  for (const [cle, id] of Object.entries(index.fils)) {
    exiger(/^[a-f0-9]{64}$/.test(cle) && slug(id) && Object.hasOwn(index.profils, id));
  }
  if (index.ouvertures !== undefined) {
    exiger(objet(index.ouvertures));
    for (const [cle, reservation] of Object.entries(index.ouvertures)) {
      exiger(/^[a-f0-9]{64}$/.test(cle) && objet(reservation));
      const { profil_id, fil } = reservation;
      exiger(slug(profil_id) && Object.hasOwn(index.profils, profil_id));
      exiger(fil === null || (typeof fil === 'string' && index.fils[fil] === profil_id));
    }
  }
  const compte = identiteLocale();
  return { base, hote, compte, gestion: gestionnaires.includes(compte), environnements, index };
}

function permis(env) {
  return env?.autorise === true && env.isolation_verifiee === true &&
    (env.type !== 'personnel' || env.personnel_autorise === true);
}

function ouvrable(r, id) {
  const env = r.environnements[id];
  return permis(env) && r.index.profils[id]?.actif &&
    (env.compte === r.compte || env.ouverture?.includes(r.compte));
}

function contexte(options) {
  exiger(objet(options) && Object.keys(options).every(k =>
    ['profil', 'projet', 'chat', 'parent', 'perso', 'libre', 'nouveau', 'gestion', 'accueil'].includes(k)),
    'Option de sélection inconnue.');
  const o = { ...options };
  for (const k of ['perso', 'libre', 'nouveau', 'gestion', 'accueil']) {
    exiger(o[k] === undefined || typeof o[k] === 'boolean');
  }
  exiger(!o.libre, 'Fil libre hors du pilote.');
  if (o.gestion) return o;
  for (const [cle, valeur] of [['profil', process.env.PILOTE_PROFIL], ['chat', process.env.PILOTE_CHAT]]) {
    if (valeur !== undefined) {
      exiger(o[cle] === undefined || o[cle] === valeur, 'Contexte de profil contradictoire.');
      o[cle] = valeur;
    }
  }
  if (process.env.PILOTE_PERSO !== undefined) {
    exiger(process.env.PILOTE_PERSO === '1' && o.perso !== false);
    o.perso = true;
  }
  for (const k of ['profil', 'projet', 'parent']) exiger(o[k] === undefined || slug(o[k]));
  if (o.chat !== undefined) {
    exiger(!o.nouveau, 'Un fil neuf exige un contexte vierge.');
    cleFil(o.chat);
  }
  return o;
}

function selectionner(r, o) {
  const { index, environnements } = r;
  const candidats = [];
  if (o.profil !== undefined) candidats.push(o.profil);
  if (o.projet !== undefined) {
    const ids = Object.keys(environnements).filter(id => environnements[id].projets.includes(o.projet));
    exiger(ids.length === 1, 'Projet absent ou ambigu.');
    candidats.push(ids[0]);
  }
  if (o.parent !== undefined) candidats.push(o.parent);
  if (o.chat !== undefined) {
    const lie = index.fils[cleFil(o.chat)];
    exiger(lie, 'Fil sans rattachement vérifié.');
    candidats.push(lie);
  }
  exiger(new Set(candidats).size <= 1, 'Contexte de profil contradictoire.');
  let id = candidats[0];
  if (!id && o.perso) {
    const ids = Object.keys(environnements).filter(i => environnements[i].type === 'personnel' && ouvrable(r, i));
    exiger(ids.length === 1, indisponible);
    id = ids[0];
  }
  // Uniquement une nouvelle ouverture demandée à ACCUEIL, sans contexte déjà lié.
  if (!id && o.accueil) {
    const pros = Object.keys(environnements).filter(i => environnements[i].type === 'professionnel' && ouvrable(r, i));
    exiger(pros.length === 1, indisponible);
    id = pros[0];
  }
  id ??= index.defaut;
  const env = environnements[id];
  exiger(id && ouvrable(r, id) && env.compte === r.compte && (!o.perso || env.type === 'personnel'), indisponible);
  return id;
}

function charger(r, o, avecPolitique) {
  const id = selectionner(r, o);
  const { racine, type } = r.environnements[id];
  const prive = lireJson(racine, 'poste.local.json');
  exiger(prive.profil_id === id && prive.hote === r.hote && objet(prive.modeles));
  exiger(prive.profil_type === undefined || prive.profil_type === type);
  const etat = verifierChemin(racine, absolu(prive.etat), 'dossier');
  exiger(!contient(etat, racine) && objet(prive.projets ?? {}));
  const projets = {};
  for (const [nom, projet] of Object.entries(prive.projets ?? {})) {
    exiger(r.environnements[id].projets.includes(nom) && objet(projet));
    const chemin = verifierChemin(racine, projet.chemin, 'dossier');
    exiger(!contient(etat, chemin) && !contient(chemin, etat));
    projets[nom] = type === 'personnel' ? { chemin } : { ...projet, chemin };
  }
  if (o.projet !== undefined) exiger(Object.hasOwn(projets, o.projet), 'Projet non configuré.');
  const personnelle = type === 'personnel';
  const politique = personnelle ? null : lireTexte(racine, 'ORGANISATION.md');
  if (avecPolitique) {
    if (personnelle) return {personnel:true,texte:lireTexte(racine,'CONSIGNES.md')};
    return {personnel:false,texte:politique};
  }
  // Les options de transport et d’intégration de l’autre mode ne traversent pas cette frontière.
  const cfg = {
    ...(type === 'personnel' ? { modeles: prive.modeles } : prive),
    hote: r.hote, etat, projets, profil_id: id, profil_type: type, profils_actifs: true,
    visibilite: r.index.profils[id].visibilite,
    cadreur_neuf_par_defaut: type === 'personnel' || preference(politique)
  };
  if (prive.adaptateur460 !== undefined) {
    const a = prive.adaptateur460;
    exiger(objet(a) && a.profil_id === id && typeof a.sha256 === 'string' && /^[a-f0-9]{64}$/.test(a.sha256));
    const fichier = verifierChemin(racine, absolu(a.fichier), 'fichier');
    exiger(fichier.endsWith('.cjs') && !contient(etat, fichier) &&
      !Object.values(projets).some(p => contient(p.chemin, fichier)));
    cfg.adaptateur460 = { profil_id: id, fichier, sha256: a.sha256 };
  }
  contextes.set(cfg, {
    base: r.base, id, racine, type, etat,
    destination: o.nouveau === true && o.perso === true && o.profil === id && !o.parent && !o.projet,
    adaptateur: cfg.adaptateur460 && { ...cfg.adaptateur460 }
  });
  return cfg;
}

function amorcer(fichier, options, avecPolitique = false) {
  const o = contexte(options);
  const base = path.dirname(path.resolve(fichier));
  // lstat distingue l’absence, un lien cassé et un refus d’accès.
  const present = fs.lstatSync(path.join(base, 'profils.local.json'), { throwIfNoEntry: false });
  if (o.gestion) {
    const cfg = { profils_actifs: !!present };
    if (present) cfg.hote = routage(base).hote;
    contextes.set(cfg, { base, gestion: true });
    return cfg;
  }
  if (present) return charger(routage(base), o, avecPolitique);
  exiger(!fs.lstatSync(path.join(base, 'profils.index.json'), { throwIfNoEntry: false }) &&
    process.env.PILOTE_PROFILS === undefined && !o.perso && !o.profil && !o.projet &&
    !o.parent && !o.chat && !o.nouveau && !avecPolitique, indisponible);
  const cfg = JSON.parse(fs.readFileSync(fichier, 'utf8').replace(/^\uFEFF/, ''));
  exiger(objet(cfg) && !cfg.profils_actifs && cfg.profil_type !== 'personnel', indisponible);
  const politique = path.join(base, 'ORGANISATION.md');
  cfg.cadreur_neuf_par_defaut = fs.existsSync(politique) &&
    preference((installationActive(base) ? politiqueActive(base) : fs.readFileSync(politique, 'utf8')).replace(/^\uFEFF/, ''));
  return cfg;
}

export function lireConfigProfil(fichier, options = {}) {
  return proteger(() => amorcer(fichier, options));
}

export function lirePolitiqueProfil(fichier, options = {}) {
  return proteger(() => amorcer(fichier, options, true));
}

function actualiser(cfg) {
  const contexte = contextes.get(cfg);
  exiger(contexte?.id && contexte.id === cfg.profil_id && contexte.etat === cfg.etat, indisponible);
  const r = routage(contexte.base);
  const env = r.environnements[contexte.id];
  exiger(ouvrable(r, contexte.id) && env.compte === r.compte && env.racine === contexte.racine &&
    env.type === contexte.type && cfg.profil_type === env.type && cfg.hote === r.hote, indisponible);
  return r;
}

export function cheminProfil(cfg, chemin) {
  return proteger(() => {
    const r = actualiser(cfg);
    return verifierChemin(r.environnements[cfg.profil_id].racine, chemin, null, true);
  });
}

export function rattacherFil(cfg, chat, profilId) {
  return proteger(() => {
    const cle = cleFil(chat);
    const contexte = contextes.get(cfg);
    const id = profilId ?? contexte?.id;
    exiger(contexte && slug(id) && (contexte.gestion || contexte.id === id), indisponible);
    function verifier() {
      if (!contexte.gestion) return actualiser(cfg);
      const r = routage(contexte.base);
      exiger(r.gestion && ouvrable(r, id), indisponible);
      return r;
    }
    verifier();
    return modifierIndex(contexte.base, () => {
      const { index } = verifier();
      const ancien = index.fils[cle];
      exiger(!ancien || ancien === id, 'Fil déjà lié à un autre profil.');
      index.fils[cle] = id;
      return { index, modifie: !ancien, resultat: { chat, profil_id: id } };
    });
  });
}

function administrer(base, action, id, entree) {
  exiger(Object.keys(entree).every(k => k === 'revision' ||
    (k === 'visibilite' && ['creer', 'modifier'].includes(action))), 'Option de gestion refusée.');
  return modifierIndex(base, () => {
    const { gestion, index, environnements } = routage(base);
    exiger(gestion, 'Gestion des profils non autorisée.');
    exiger(entree.revision === undefined || entree.revision === index.revision, 'Révision périmée.');
    const profil = index.profils[id];
    if (action !== 'desactiver') exiger(permis(environnements[id]), indisponible);
    if (action === 'creer') {
      exiger(!profil, 'Profil déjà conservé.');
      const visibilite = entree.visibilite ?? 'confidentielle';
      exiger(visibilites.includes(visibilite));
      index.profils[id] = { actif: true, visibilite };
    } else {
      exiger(profil?.actif, indisponible);
      if (action === 'modifier') {
        exiger(visibilites.includes(entree.visibilite));
        profil.visibilite = entree.visibilite;
      } else if (action === 'defaut') {
        index.defaut = id;
      } else {
        profil.actif = false;
        if (index.defaut === id) index.defaut = null;
      }
    }
    return { index, resultat: { action, profil_id: id, actif: index.profils[id].actif, defaut: index.defaut === id } };
  });
}

// Demande de création seulement. Le service destinataire renouvelle les contrôles
// avant l’ouverture et lie ensuite l’identifiant réellement rendu par l’application.
function ouverture(r, id, sujet, complexe) {
  exiger(slug(id) && ouvrable(r, id), indisponible);
  exiger(typeof sujet === 'string' && sujet.length <= 4096 && !sujet.includes('\0'));
  exiger(complexe === undefined || typeof complexe === 'boolean');
  return {
    action: 'nouveau_fil', nouveau: true, demande: randomUUID(), profil_id: id,
    profil_type: r.environnements[id].type, sujet: sujet.trim(),
    mode: complexe ? 'cadrage_progressif' : 'direct'
  };
}

export function commandeProfils(cfg, argv, entree = {}) {
  return proteger(() => {
    const contexte = contextes.get(cfg);
    exiger(contexte && Array.isArray(argv) && argv.every(a => typeof a === 'string'));
    if (typeof entree === 'string') entree = entree.trim() ? JSON.parse(entree) : {};
    exiger(objet(entree));
    const [commande, action, id] = argv;
    exiger(['profils', 'profil', 'perso'].includes(commande));
    if (!cfg.profils_actifs) return assistant('Quel environnement isolé préparer pour ce profil ?');
    const r = contexte.gestion ? routage(contexte.base) : actualiser(cfg);
    const ids = Object.keys(r.index.profils).filter(i => ouvrable(r, i));
    if (commande === 'profils') {
      exiger(argv.length === 1);
      return { revision: r.index.revision, profils: ids.map(i => ({
        id: i, type: r.environnements[i].type, visibilite: r.index.profils[i].visibilite, defaut: i === r.index.defaut
      })) };
    }
    if (commande === 'perso') {
      const sujet = argv.slice(1).join(' ').trim();
      if (!sujet) return assistant('Quel sujet personnel ouvrir ?');
      const choix = ids.filter(i => r.environnements[i].type === 'personnel');
      if (!choix.length) return assistant('Quel environnement personnel autorisé préparer ?');
      if (choix.length > 1 && entree.profil === undefined) return assistant('Quel profil personnel utiliser ?');
      const cible = entree.profil === undefined ? choix[0] : entree.profil;
      exiger(choix.includes(cible), indisponible);
      return ouverture(r, cible, sujet, entree.complexe);
    }
    if (!action) return assistant('Quel profil ouvrir ?');
    if (!['creer', 'modifier', 'defaut', 'desactiver'].includes(action)) {
      exiger(argv.length === 2);
      return ouverture(r, action, '', false);
    }
    exiger(contexte.gestion && r.gestion, 'Gestion des profils non autorisée.');
    if (id === undefined) return assistant('Quel identifiant de profil utiliser ?');
    exiger(argv.length === 3 && slug(id));
    if (action === 'creer' && !permis(r.environnements[id])) {
      return assistant('Quel environnement isolé faire vérifier pour ce profil ?');
    }
    if (action === 'modifier' && entree.visibilite === undefined && Object.keys(entree).every(k => k === 'revision')) {
      return assistant('Quelle visibilité appliquer ?');
    }
    return administrer(r.base, action, id, { revision: r.index.revision, ...entree });
  });
}

export function installationProfil(fichier, options, source) {
  return proteger(() => {
    const o = contexte(options);
    exiger(!o.gestion && (o.profil || o.perso), 'Sélection explicite requise pour installer.');
    const r = routage(path.dirname(path.resolve(fichier)));
    const id = selectionner(r, o);
    const { racine } = r.environnements[id];
    const perso = r.environnements[id].type === 'personnel';
    if(perso) exiger(!/^(?:ORGANISATION|WORKFLOW)\.md$/i.test(path.basename(source)));
    const politique = verifierChemin(racine, perso ? 'CONSIGNES.md' : 'ORGANISATION.md', 'fichier', true);
    verifierChemin(racine, racine, 'dossier');
    return { politique, source: verifierChemin(racine, source, 'fichier', true) };
  });
}

// Seul l’hôte isolé reçoit le sujet. L’index commun ne contient que les clés
// de routage. La preuve de contenu et le reçu restent chez le destinataire.
function destination(cfg, contexte) {
  const r = actualiser(cfg);
  const a = contexte.adaptateur;
  const courant = lireJson(contexte.racine, 'poste.local.json');
  exiger(courant.profil_id === contexte.id && courant.hote === r.hote && absolu(courant.etat) === contexte.etat);
  for (const k of ['profil_id', 'fichier', 'sha256']) {
    exiger(a[k] === cfg.adaptateur460?.[k] && a[k] === courant.adaptateur460?.[k]);
  }
  const module = verifierChemin(contexte.racine, a.fichier, 'fichier');
  exiger(createHash('sha256').update(fs.readFileSync(module)).digest('hex') === a.sha256);
  const dossier = verifierChemin(contexte.etat, 'ouvertures-personnelles', 'dossier', true);
  return { index: r.index, dossier };
}

function ecrirePreuve(fichier, preuve) {
  const fd = fs.openSync(fichier, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, JSON.stringify(preuve));
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
}

export async function ouvrirFilPersonnel(cfg, intention) {
  try {
    const c = contextes.get(cfg);
    exiger(c?.destination && c.type === 'personnel' && c.adaptateur && !process.env.PILOTE_CHAT);
    exiger(objet(intention) && Object.keys(intention).every(k =>
      ['action', 'nouveau', 'demande', 'profil_id', 'profil_type', 'sujet', 'mode'].includes(k)));
    const { demande, profil_id, sujet, mode } = intention;
    exiger(intention.action === 'nouveau_fil' && intention.nouveau === true &&
      intention.profil_type === 'personnel' && profil_id === c.id);
    exiger(typeof demande === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(demande));
    exiger(typeof sujet === 'string' && sujet.trim() === sujet && sujet.length <= 4096 && !sujet.includes('\0'));
    exiger(mode === 'direct' || (mode === 'cadrage_progressif' && sujet.length > 0));
    const cible = Object.freeze({ profil_id, hote: cfg.hote, demande });
    const message = Object.freeze({ ...cible, sujet, mode, nouveau: true });
    const empreinte = createHash('sha256').update(JSON.stringify(message)).digest('hex');
    const cle = cleFil(demande);
    const preuve = cle + '.json';
    const recu = cle + '.recu.json';
    const service = Object.getOwnPropertyDescriptor(cfg, 'services460');
    exiger(service && !service.writable && !service.configurable);
    const hote = service.value;
    exiger(typeof hote.verifierDestination === 'function' && typeof hote.ouvrirFilPersonnel === 'function');
    destination(cfg, c);
    exiger(await hote.verifierDestination(cible) === true);

    // L’intention est consommée avant le premier effet. Aucun verrou n’est
    // conservé pendant un appel externe, même si sa réponse est perdue.
    const reservation = modifierIndex(c.base, () => {
      const { index, dossier } = destination(cfg, c);
      index.ouvertures ??= {};
      const precedente = index.ouvertures[cle];
      if (precedente) {
        exiger(precedente.profil_id === profil_id && lireJson(dossier, preuve).empreinte === empreinte);
        let chat;
        if (precedente.fil) {
          chat = lireJson(dossier, recu).chat;
          exiger(cleFil(chat) === precedente.fil);
        }
        return { index, modifie: false, resultat: { rejeu: true, chat } };
      }
      if (!fs.lstatSync(dossier, { throwIfNoEntry: false })) fs.mkdirSync(dossier, { mode: 0o700 });
      ecrirePreuve(path.join(dossier, preuve), { empreinte });
      index.ouvertures[cle] = { profil_id, fil: null };
      return { index, resultat: { rejeu: false } };
    });

    const { rejeu } = reservation;
    let chat = reservation.chat;
    if (!chat) {
      // Même en cas de panne avant envoi, seul un constat en lecture peut
      // lever l’incertitude. Le destinataire doit aussi dédupliquer demande.
      const accuse = rejeu ? await hote.retrouverFilPersonnel?.(cible) : await hote.ouvrirFilPersonnel(message);
      exiger(accuse?.nouveau === true && accuse.demande === demande &&
        accuse.profil_id === profil_id && accuse.hote === cible.hote);
      chat = accuse.chat_id;
      const fil = cleFil(chat);
      modifierIndex(c.base, () => {
        const { index, dossier } = destination(cfg, c);
        const entree = index.ouvertures?.[cle];
        exiger(entree?.profil_id === profil_id && lireJson(dossier, preuve).empreinte === empreinte);
        if (entree.fil) {
          exiger(entree.fil === fil && lireJson(dossier, recu).chat === chat);
          return { index, modifie: false };
        }
        exiger(!Object.hasOwn(index.fils, fil));
        const fichier = verifierChemin(dossier, recu, 'fichier', true);
        if (fs.lstatSync(fichier, { throwIfNoEntry: false })) exiger(lireJson(dossier, recu).chat === chat);
        else ecrirePreuve(fichier, { chat });
        index.fils[fil] = profil_id;
        entree.fil = fil;
        return { index };
      });
    }
    return { action: 'ouvrir', chat, chat_id: chat, profil_id, demande, nouveau: true, rejeu };
  } catch {
    throw new RefusProfil('Ouverture personnelle non confirmée. Vérifier la destination et reprendre la même demande.');
  }
}

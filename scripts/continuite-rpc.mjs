// Registre majoritaire répliqué. Aucun fichier distant, aucun bail temporel.
// Les proposants sont de confiance. Les paquets et le transport ne le sont pas.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, createPublicKey, randomUUID, verify } from 'node:crypto';
import { exiger, identifiant } from './continuite-repliques.mjs';

const octets = x => Buffer.from(JSON.stringify(x));
const somme = x => createHash('sha256').update(octets(x)).digest('hex');
const entier = n => Number.isSafeInteger(n) && n > 0;
const operations = ['initialiser', 'sonder', 'promettre', 'accepter'];

function contexte(cfg) {
  const c = cfg.continuite;
  const ids = Object.keys(c.votants).sort();
  exiger(c.transport === 'rpc' && cfg.hote === 'atelier' && path.isAbsolute(cfg.etat)
    && [cfg.profil_id, c.id, c.groupe, c.agent].every(identifiant)
    && ids.includes(c.id) && !Array.isArray(c.votants) && c.joignables === undefined
    && typeof c.signer === 'function' && typeof c.autoriserRPC === 'function', 'configuration_rpc');
  const cles = new Map();
  const membres = ids.map(id => {
    const publique = c.votants[id];
    exiger(identifiant(id) && !['local', 'poste'].includes(id) && typeof publique === 'string', 'identite');
    const cle = createPublicKey({ key: Buffer.from(publique, 'base64'), format: 'der', type: 'spki' });
    exiger(cle.asymmetricKeyType === 'ed25519'
      && cle.export({ format: 'der', type: 'spki' }).toString('base64') === publique, 'identite');
    cles.set(id, cle);
    return [id, publique];
  });
  exiger(new Set(Object.values(c.votants)).size === ids.length, 'identite');
  const groupe = somme(['continuite-rpc-v1', cfg.profil_id, c.groupe, membres]);
  return { cfg, c, ids, groupe, cles, seuil: Math.floor(ids.length / 2) + 1 };
}

function signer(ctx, message) {
  const signature = Buffer.from(ctx.c.signer(octets(message))).toString('base64');
  const paquet = { message, signature };
  verifier(ctx, paquet, ctx.c.id, message.vers);
  return paquet;
}

function verifier(ctx, paquet, de, vers) {
  const { message, signature } = paquet;
  exiger(ctx.cles.has(de) && message.de === de && message.vers === vers
    && message.groupe === ctx.groupe && typeof signature === 'string'
    && verify(null, octets(message), ctx.cles.get(de), Buffer.from(signature, 'base64')), 'signature_rpc');
}

function repertoire(p) {
  exiger(fs.lstatSync(p).isDirectory() && path.relative(p, fs.realpathSync.native(p)) === '', 'dossier_invalide');
}

function synchroniser(p) {
  if (process.platform === 'win32') return;
  const fd = fs.openSync(p, 'r');
  try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}

// Création atomique sans écrasement du prochain numéro local. Deux processus
// lisant la même génération ne peuvent pas tous deux réussir la publication.
function persister(dir, numero, valeur) {
  const tmp = path.join(dir, randomUUID() + '.tmp');
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, octets({ valeur, empreinte: somme(valeur) }));
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
  try {
    fs.linkSync(tmp, path.join(dir, numero + '.json'));
    synchroniser(dir);
  } finally { fs.unlinkSync(tmp); }
}

function valider(ctx, etat, tour) {
  exiger(etat.profil_id === ctx.cfg.profil_id && entier(etat.revision) && etat.revision <= tour
    && entier(etat.mandat) && etat.mandat <= etat.revision && ctx.ids.includes(etat.coordinateur)
    && identifiant(etat.agent_coordinateur) && Array.isArray(etat.missions)
    && Array.isArray(etat.journal) && etat.journal.at(-1)?.revision === etat.revision, 'integrite');
}

function voter(ctx, { de, operation, donnees }) {
  const { cfg, c, groupe, ids } = ctx;
  const dir = path.join(cfg.etat, 'continuite');
  repertoire(cfg.etat);
  if (operation === 'initialiser' && !donnees.ouvrir) {
    exiger(de === ids[0] && donnees.etat.coordinateur === de && !donnees.etat.missions.length, 'initialisation');
    valider(ctx, donnees.etat, 1);
    fs.mkdirSync(dir, { mode: 0o700 });
    synchroniser(cfg.etat);
    persister(dir, 1, { groupe, id: c.id, numero: 1, promesse: 1, accepte: 1,
      etat: donnees.etat, ouvert: false });
    return { ok: true };
  }
  repertoire(dir);
  const generations = new Set(fs.readdirSync(dir).filter(n => n.endsWith('.json')));
  const numero = generations.size;
  exiger(numero > 0, 'integrite');
  for (let i = 1; i <= numero; i++) exiger(generations.has(i + '.json'), 'integrite');
  const fichier = path.join(dir, numero + '.json');
  exiger(fs.lstatSync(fichier).isFile(), 'integrite');
  const { valeur: v, empreinte } = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  exiger(v.groupe === groupe && v.id === c.id && v.numero === numero && empreinte === somme(v)
    && entier(v.promesse) && entier(v.accepte) && v.accepte <= v.promesse, 'integrite');
  valider(ctx, v.etat, v.accepte);
  const inscrire = suite => persister(dir, numero + 1, { ...v, ...suite, numero: numero + 1 });
  if (operation === 'initialiser') {
    exiger(de === ids[0] && !v.ouvert && donnees.ouvrir === somme(v.etat), 'initialisation');
    inscrire({ ouvert: true });
    return { ok: true };
  }
  exiger(v.ouvert === true, 'initialisation');
  if (operation === 'sonder') return { promesse: v.promesse };
  const { tour, etat } = donnees;
  exiger(entier(tour) && tour % ids.length === ids.indexOf(de), 'tour_invalide');
  if (operation === 'promettre') {
    exiger(tour > v.promesse, 'tour_perime');
    inscrire({ promesse: tour });
    return { tour, accepte: v.accepte, etat: v.etat };
  }
  exiger(operation === 'accepter' && tour === v.promesse && tour > v.accepte, 'tour_perime');
  valider(ctx, etat, tour);
  inscrire({ accepte: tour, etat });
  return { tour, empreinte: somme(etat) };
}

export function recevoirContinuite(cfg, paquet) {
  try {
    const ctx = contexte(cfg);
    const m = paquet.message;
    verifier(ctx, paquet, m.de, ctx.c.id);
    exiger(m.type === 'demande' && operations.includes(m.operation)
      && ctx.c.autoriserRPC('reception', m.de, m.operation) === true, 'droits_rpc');
    const resultat = voter(ctx, m);
    return signer(ctx, { type: 'reponse', de: ctx.c.id, vers: m.de,
      groupe: ctx.groupe, demande: somme(m), resultat });
  } catch { exiger(false, 'rpc_refuse'); }
}

function envoyer(ctx, vers, operation, donnees) {
  const { c, groupe, cfg } = ctx;
  exiger(c.autoriserRPC('envoi', vers, operation) === true, 'droits_rpc');
  const message = { type: 'demande', groupe, de: c.id, vers, operation, nonce: randomUUID(), donnees };
  const demande = somme(message);
  const paquet = signer(ctx, structuredClone(message));
  const retour = vers === c.id ? recevoirContinuite(cfg, paquet) : c.rpc(vers, paquet);
  if (typeof retour?.then === 'function') {
    Promise.resolve(retour).catch(() => {});
    exiger(false, 'rpc_asynchrone');
  }
  verifier(ctx, retour, vers, c.id);
  exiger(retour.message.type === 'reponse' && retour.message.demande === demande, 'reponse_rpc');
  return retour.message.resultat;
}

function quorum(ctx, operation, donnees, pairs = ctx.ids) {
  const voix = [];
  // Réserver d'abord localement. Un même proposant ne peut donc pas engager
  // deux contenus concurrents avec le même tour, même après redémarrage.
  for (const id of [ctx.c.id, ...pairs.filter(id => id !== ctx.c.id)]) {
    try {
      const resultat = envoyer(ctx, id, operation, donnees);
      voix.push({ id, resultat });
    } catch {
      if (id === ctx.c.id) exiger(false, 'vote_local_refuse');
    }
  }
  exiger(voix.length >= ctx.seuil, 'majorite_indisponible');
  return voix;
}

function client(cfg) {
  exiger(typeof cfg.continuite.rpc === 'function', 'configuration_rpc');
  return contexte(cfg);
}

export function initialiserRPC(cfg, etat) {
  const ctx = client(cfg);
  exiger(ctx.c.id === ctx.ids[0], 'initialisation');
  // Seul le proposant ayant reçu toutes les confirmations demande l'ouverture.
  for (const donnees of [{ etat }, { ouvrir: somme(etat) }]) {
    for (const id of ctx.ids) {
      try { exiger(envoyer(ctx, id, 'initialiser', donnees).ok === true); }
      catch { exiger(false, 'initialisation_rpc'); }
    }
  }
}

export function avecMajoriteRPC(cfg, traiter) {
  const ctx = client(cfg);
  const { ids, c } = ctx;
  let courant;
  function cycle(creer) {
    const sondes = quorum(ctx, 'sonder', {});
    const max = Math.max(...sondes.map(v => v.resultat.promesse));
    const tour = (Math.floor(max / ids.length) + 1) * ids.length + ids.indexOf(c.id);
    exiger(entier(tour), 'mandat_epuise');
    const votes = quorum(ctx, 'promettre', { tour }, sondes.map(v => v.id));
    const dernier = votes.map(v => v.resultat).sort((a, b) => b.accepte - a.accepte)[0];
    for (const { resultat: r } of votes) {
      exiger(r.tour === tour && entier(r.accepte) && r.accepte < tour
        && (r.accepte !== dernier.accepte || somme(r.etat) === somme(dernier.etat)), 'divergence');
    }
    valider(ctx, dernier.etat, dernier.accepte);
    // Chaque mutation reprend un tour complet. Une concurrence invalide la
    // transaction, y compris si elle se produit entre intention et accusé.
    exiger(!courant || somme(courant) === somme(dernier.etat), 'revision_concurrente');
    const suivant = structuredClone(dernier.etat);
    if (creer) {
      creer(suivant, tour);
      suivant.revision = tour;
    }
    const confirmations = quorum(ctx, 'accepter', { tour, etat: suivant }, votes.map(v => v.id));
    exiger(confirmations.every(v => v.resultat.tour === tour
      && v.resultat.empreinte === somme(suivant)), 'divergence');
    courant = suivant;
    return confirmations.map(v => v.id);
  }
  // Une lecture republie la valeur acceptée la plus récente pour rendre
  // définitive toute publication interrompue qu'elle aurait observée.
  const participants = cycle();
  return traiter({ ids, participants, lire: () => courant,
    enregistrer(creer) { cycle(creer); return courant; } });
}

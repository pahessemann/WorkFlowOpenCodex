import { isDeepStrictEqual } from 'node:util';
import { exiger, identifiant, initialiser, avecMajorite } from './continuite-repliques.mjs';
import { initialiserRPC, avecMajoriteRPC } from './continuite-rpc.mjs';
export { recevoirContinuite } from './continuite-rpc.mjs';

const objet = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const actif = (c, e) => c.id === e.coordinateur && c.agent === e.agent_coordinateur;
const titulaire = (c, f) => c.id === f.proprietaire && c.agent === f.agent;
const chercher = (e, mission) => e.missions.find(f => f.mission === mission);
const texte = x => typeof x === 'string' && x.length <= 2048 && !!x.trim();
const types = ['atelier', 'humain', 'windows'];

function adaptateur(c, nom, ...args) {
  try {
    if (typeof c[nom] === 'function') {
      const resultat = c[nom](...structuredClone(args));
      if (typeof resultat?.then === 'function') {
        Promise.resolve(resultat).catch(() => {});
        return undefined;
      }
      return structuredClone(resultat);
    }
  } catch { /* ne pas transmettre de message du système cible */ }
}

function autorise(c, verbe, contexte) {
  return adaptateur(c, 'autoriser', verbe, contexte) === true;
}

function trace(c, revision, verbe, fiche) {
  const ligne = { revision, verbe, date: new Date().toISOString(), atelier: c.id, agent: c.agent };
  if (fiche) Object.assign(ligne, {
    mission: fiche.mission, action: fiche.action, mandat: fiche.mandat,
    revision_mission: fiche.revision, etat: fiche.etat, accuse: fiche.accuse
  });
  return ligne;
}

function vue(tx, depuis = 0) {
  const e = tx.lire();
  exiger(Number.isSafeInteger(depuis) && depuis >= 0 && depuis <= e.revision, 'revision');
  return { actif: true, ...e, participants: tx.participants, journal: e.journal.filter(j => j.revision > depuis) };
}

function modifier(tx, c, f, verbe, changements) {
  const e = tx.enregistrer((etat, n) => {
    const suivante = chercher(etat, f.mission);
    Object.assign(suivante, changements, { revision: f.revision + 1 });
    etat.journal.push(trace(c, n, verbe, suivante));
    return etat;
  });
  return chercher(e, f.mission);
}

function verifierFiche(tx, fiche) {
  const f = chercher(tx.lire(), fiche?.mission);
  exiger(f && f.mandat === fiche.mandat && f.proprietaire === fiche.proprietaire
    && f.agent === fiche.agent, 'ancien_mandat');
  exiger(isDeepStrictEqual(f, fiche), 'fiche_perimee');
  return f;
}

function elire(tx, c, demande) {
  const e = tx.lire();
  exiger(e.mandat === demande.mandat && !actif(c, e), 'ancien_mandat');
  exiger(autorise(c, 'elire', { precedent: e.coordinateur, mandat: e.mandat,
    candidat: c.id, agent: c.agent, participants: tx.participants }), 'droits');
  tx.enregistrer((etat, n) => {
    for (const f of etat.missions) {
      if (f.proprietaire === e.coordinateur && ['prete', 'attente', 'incertain'].includes(f.etat)) {
        if (f.etat === 'incertain') f.relecture_coordinateur = true;
        else f.etat = 'suspendue';
        f.revision++;
        etat.journal.push(trace(c, n, 'suspendre', f));
      }
    }
    Object.assign(etat, { coordinateur: c.id, agent_coordinateur: c.agent, mandat: n });
    etat.journal.push(trace(c, n, 'elire'));
    return etat;
  });
  return vue(tx);
}

function attribuer(tx, c, d) {
  const e = tx.lire();
  exiger(actif(c, e) && e.mandat === d.mandat, 'ancien_mandat');
  const { projet, mission, proprietaire, agent, action, cible, portee, type } = d;
  exiger([projet, mission, proprietaire, agent, action, cible, portee].every(identifiant)
    && tx.ids.includes(proprietaire) && types.includes(type));
  const contrat = { profil_id: e.profil_id, projet, mission, proprietaire, agent, action, cible, portee, type };
  exiger(autorise(c, 'attribuer', { ...contrat, mandat: e.mandat }), 'droits');
  const avant = chercher(e, mission);
  if (avant) {
    exiger(Object.keys(contrat).every(k => avant[k] === contrat[k]), 'conflit_mission');
    return { nouvelle: false, fiche: avant };
  }
  exiger(!e.missions.some(f => f.action === action), 'action_connue');
  exiger(!e.missions.some(f => f.cible === cible && f.etat !== 'confirmee'), 'cible_occupee');
  exiger(tx.participants.includes(proprietaire), 'proprietaire_absent');
  const suivant = tx.enregistrer((etat, n) => {
    const f = { ...contrat, mandat: n, revision: 1, accuse: null, point: null,
      etat: type === 'atelier' ? 'prete' : 'attente' };
    etat.missions.push(f);
    etat.journal.push(trace(c, n, 'attribuer', f));
    return etat;
  });
  return { nouvelle: true, fiche: chercher(suivant, mission) };
}

function point(tx, c, d) {
  const f = verifierFiche(tx, d.fiche);
  exiger(titulaire(c, f) && f.etat === 'prete', 'proprietaire');
  exiger(objet(d.point));
  const { id, date, tests, prochaine_action } = d.point;
  exiger(texte(id) && texte(date) && Number.isFinite(Date.parse(date)) && Date.parse(date) <= Date.now()
    && (!f.point || Date.parse(date) >= Date.parse(f.point.date))
    && Array.isArray(tests) && tests.every(texte) && texte(prochaine_action), 'point_invalide');
  const copie = { id, date, tests, prochaine_action };
  exiger(autorise(c, 'point', { fiche: f, point: copie }), 'droits');
  return { fiche: modifier(tx, c, f, 'point', { point: copie }) };
}

function comparerPoint(c, f, destination) {
  const controle = adaptateur(c, 'verifierPoint', f, destination);
  exiger(controle?.verifie === true && controle.id === f.point.id && Array.isArray(controle.ecarts),
    'copie_non_verifiee');
  return controle.ecarts.length;
}

function reprendre(tx, c, d) {
  const e = tx.lire();
  exiger(actif(c, e), 'coordinateur');
  const f = verifierFiche(tx, d.fiche);
  exiger(['prete', 'suspendue'].includes(f.etat) && f.type === 'atelier', 'reprise_interdite');
  const { proprietaire, agent } = d;
  exiger(tx.participants.includes(proprietaire) && identifiant(agent)
    && (proprietaire !== f.proprietaire || agent !== f.agent), 'identite');
  exiger(f.point, 'point_absent');
  const destination = { proprietaire, agent };
  exiger(autorise(c, 'reprendre', { fiche: f, ...destination }), 'droits');
  const ecarts = comparerPoint(c, f, destination);
  const ecart_ms = Date.now() - Date.parse(f.point.date);
  if (ecarts || ecart_ms < 0) return { reprise: false, motif: 'ecart', ecarts, ecart_ms, fiche: f };
  // Enregistrer le gel avant l'exclusion. En cas de panne à la ressource,
  // aucune exécution ne doit pouvoir repartir sous l'ancien mandat.
  const gelee = f.etat === 'suspendue' ? f : modifier(tx, c, f, 'suspendre', { etat: 'suspendue' });
  const suivant = tx.enregistrer((etat, n) => {
    const nouvelle = chercher(etat, f.mission);
    Object.assign(nouvelle, destination, { mandat: n, revision: gelee.revision + 1, etat: 'prete' });
    exiger(autorise(c, 'reprendre', { fiche: gelee, ...destination }), 'droits');
    exiger(adaptateur(c, 'exclure', gelee, nouvelle) === true, 'exclusion_non_prouvee');
    exiger(comparerPoint(c, gelee, destination) === 0, 'ecart_apres_exclusion');
    exiger(autorise(c, 'reprendre', { fiche: gelee, ...destination }), 'droits');
    etat.journal.push(trace(c, n, 'reprendre', nouvelle));
    return etat;
  });
  return { reprise: true, ecart_ms, fiche: chercher(suivant, f.mission) };
}

function appliquer(tx, c, f, verbe, automatique = false) {
  const lecture = verbe === 'relire';
  exiger((titulaire(c, f) && !f.relecture_coordinateur) || (lecture && actif(c, tx.lire())), 'proprietaire');
  if (f.etat === 'confirmee') return { fiche: f, doublon: true };
  exiger(f.type === 'atelier' && f.etat === (lecture ? 'incertain' : 'prete'),
    f.etat === 'incertain' ? 'relecture_requise' : 'suspendue');
  const methode = lecture ? 'relire' : 'executer';
  if (!autorise(c, verbe, f) || typeof c[methode] !== 'function') {
    if (automatique) return { fiche: f, motif: 'droits_ou_adaptateur' };
    exiger(false, 'droits_ou_adaptateur');
  }
  const enCours = lecture ? f : modifier(tx, c, f, 'intention', { etat: 'incertain' });
  if (!lecture && !autorise(c, verbe, enCours)) return { fiche: enCours, motif: 'droits' };
  const retour = adaptateur(c, methode, enCours);
  if (!retour || retour.action !== f.action || retour.cible !== f.cible || !identifiant(retour.accuse))
    return { fiche: enCours, motif: 'effet_incertain' };
  return { fiche: modifier(tx, c, enCours, verbe, { etat: 'confirmee', accuse: retour.accuse }) };
}

function reveil(tx, c) {
  const resultats = [];
  for (const f of tx.lire().missions) {
    if (f.etat === 'incertain' && ((titulaire(c, f) && !f.relecture_coordinateur) || actif(c, tx.lire())))
      resultats.push(appliquer(tx, c, f, 'relire', true));
    else if (f.etat === 'prete' && titulaire(c, f))
      resultats.push(appliquer(tx, c, f, 'effet', true));
  }
  return { ...vue(tx), resultats };
}

export function commandeContinuite(cfg, argv, entree = {}) {
  try {
    exiger(Array.isArray(argv));
    const args = argv[0] === 'continuite' ? argv.slice(1) : argv;
    const [verbe] = args;
    const d = typeof entree === 'string' ? JSON.parse(entree || '{}') : entree;
    exiger(args.length === 1 && objet(d));
    const c = cfg.continuite;
    if (c === undefined && verbe === 'etat') return { actif: false };
    exiger(objet(c), 'configuration');
    const distant = c.transport === 'rpc';
    exiger(distant || (c.transport === undefined && c.rpc === undefined), 'configuration_rpc');
    if (distant) exiger(!['transport', 'rpc', 'votants', 'joignables', 'signer', 'autoriserRPC']
      .some(k => Object.hasOwn(d, k)), 'configuration_rpc');
    exiger(d.profil_id === undefined || d.profil_id === cfg.profil_id, 'identite');
    if (verbe === 'initialiser') {
      exiger(autorise(c, verbe, { profil_id: cfg.profil_id, groupe: c.groupe,
        id: c.id, agent: c.agent, votants: Object.keys(c.votants) }), 'droits');
      const ouvrir = distant ? initialiserRPC : initialiser;
      ouvrir(cfg, { profil_id: cfg.profil_id, coordinateur: c.id, agent_coordinateur: c.agent,
        mandat: 1, revision: 1, missions: [], journal: [trace(c, 1, verbe)] });
      return { actif: true, coordinateur: c.id, mandat: 1, revision: 1 };
    }
    const transaction = distant ? avecMajoriteRPC : avecMajorite;
    return transaction(cfg, tx => {
      switch (verbe) {
        case 'etat': return vue(tx);
        case 'synchroniser': return vue(tx, d.depuis);
        case 'elire': return elire(tx, c, d);
        case 'attribuer': return attribuer(tx, c, d);
        case 'point': return point(tx, c, d);
        case 'reprendre': return reprendre(tx, c, d);
        case 'effet':
        case 'relire': return appliquer(tx, c, verifierFiche(tx, d), verbe);
        case 'reveil': return reveil(tx, c);
        default: exiger(false, 'commande_inconnue');
      }
    });
  } catch (e) {
    if (e?.code === 2 && e.motif) throw e;
    exiger(false, e instanceof SyntaxError ? 'donnees_illisibles' : 'stockage_indisponible');
  }
}

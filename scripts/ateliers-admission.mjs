import { randomUUID } from 'node:crypto';
import { liaison } from './transport-ateliers.mjs';
import { empreinte, identifiant, modifier, profil, proteger, registre, verifier } from './ateliers-etat.mjs';
import { autoriser, contient, frais, liste, resoudre, sonder, verifierAtelier, vue } from './ateliers-controles.mjs';

function demande(cfg, d, obligatoire) {
  verifier(!Object.hasOwn(d, 'profil_id') || d.profil_id === profil(cfg), 'Profil incompatible');
  const { projet, droits = [], prerequis = [], atelier, poste } = d;
  if (obligatoire || projet !== undefined) identifiant(projet);
  verifier(liste(droits) && liste(prerequis));
  verifier(poste === undefined || (['windows', 'humain'].includes(poste) && !atelier && obligatoire));
  return { projet, droits: [...droits].sort(), prerequis: [...prerequis].sort(),
    atelier: atelier === undefined ? undefined : resoudre(cfg, atelier), poste };
}

function permis(p, f) {
  return (!f.projet || contient(p.projets, [f.projet])) && contient(p.droits, f.droits);
}

function candidats(cfg, r, f) {
  const resultat = [];
  for (const a of r.ateliers) {
    if (a.etat === 'retire' || (f.atelier && f.atelier !== a.id)) continue;
    try {
      const p = verifierAtelier(cfg, a);
      if (permis(p, f) && contient(a.prerequis, f.prerequis)) resultat.push(a);
    } catch { /* Toute identité invalide sort de la sélection. */ }
  }
  verifier(!f.atelier || resultat.length === 1, 'Atelier interdit ou incompatible');
  return resultat;
}

export function listeAteliers(cfg, filtre = {}) {
  return proteger(() => {
    const f = demande(cfg, filtre, false);
    const r = registre(cfg);
    return candidats(cfg, r, f).map(a => vue(r, a));
  });
}

function choisir(cfg, r, f) {
  if (f.poste) {
    const p = cfg.ateliers_config.poste;
    verifier(p?.autorise === true && p.profil_id === cfg.profil_id && permis(p, f) &&
      contient(p.types, [f.poste]) && contient(p.prerequis, f.prerequis), 'Poste interdit');
    let mesure;
    try { mesure = p.relever(); } catch { /* Une panne ne libère aucune réservation. */ }
    if (!frais(mesure?.date) || mesure.disponible !== true ||
        r.missions.some(m => m.poste && m.etat === 'reservee')) return { motif: 'attente_' + f.poste };
    return { poste: f.poste };
  }
  const choix = [];
  for (const a of candidats(cfg, r, f)) {
    if (a.etat !== 'actif') continue;
    try { sonder(cfg, a); }
    catch {
      a.mesure = 0;
      a.alerte = 'controle_impossible';
      if (f.atelier) verifier(false, 'Atelier non vérifiable');
      continue;
    }
    if (!contient(a.prerequis, f.prerequis)) {
      verifier(!f.atelier, 'Prérequis absent');
      continue;
    }
    choix.push(vue(r, a));
  }
  const libres = choix.filter(a => a.disponibles && frais(a.mesure));
  libres.sort((a, b) => a.charge / a.capacite - b.charge / b.capacite ||
    b.disponibles - a.disponibles || a.id.localeCompare(b.id));
  return libres.length ? { atelier: libres[0].id } : { motif: 'aucune_place_verifiee' };
}

function reponse(m, nouvelle) {
  const { mission, etat, atelier, poste, motif } = m;
  return { mission, etat, atelier, poste, motif, nouvelle, ...(nouvelle ? { jeton: m.jeton } : {}) };
}

export function reserverAtelier(cfg, options) {
  return proteger(() => {
    const mission = options.mission;
    verifier(typeof mission === 'string' && /^[a-z0-9][a-z0-9_.:-]{0,127}$/i.test(mission));
    const filtre = demande(cfg, options, true);
    return modifier(cfg, r => {
      autoriser(cfg, 'reserver', { mission, ...filtre });
      let m = r.missions.find(m => m.mission === mission);
      if (m) {
        verifier(empreinte(m.filtre) === empreinte(filtre), 'Mission déjà liée');
        if (m.etat !== 'attente') return reponse(m, false);
      } else {
        m = { mission, filtre };
        r.missions.push(m);
      }
      const choix = choisir(cfg, r, filtre);
      if (choix.motif) {
        Object.assign(m, { etat: 'attente', motif: choix.motif });
        return reponse(m, false);
      }
      Object.assign(m, choix, { etat: 'reservee', date: Date.now(), jeton: randomUUID(), motif: undefined });
      return reponse(m, true);
    });
  });
}

export function libererAtelier(cfg, mission, jeton) {
  return modifier(cfg, r => {
    autoriser(cfg, 'liberer', { mission });
    const m = r.missions.find(m => m.mission === mission);
    verifier(m && typeof jeton === 'string' && jeton === m.jeton, 'Réservation inconnue');
    if (m.etat === 'reservee') Object.assign(m, { etat: 'terminee', fin: Date.now() });
    return reponse(m, false);
  });
}

export function destinationAtelier(cfg, id, jeton) {
  return proteger(() => {
    return modifier(cfg, r => {
      const m = r.missions.find(m => m.atelier === identifiant(id) && m.jeton === jeton && m.etat === 'reservee');
      verifier(m && typeof jeton === 'string', 'Réservation inconnue');
      autoriser(cfg, 'reserver', { mission: m.mission, ...m.filtre });
      const a = r.ateliers.find(a => a.id === id);
      const p = verifierAtelier(cfg, a);
      verifier(permis(p, m.filtre), 'Accès retiré');
      verifier(id !== cfg.ateliers_config.id, 'Exécution locale');
      sonder(cfg, a);
      verifier(contient(a.prerequis, m.filtre.prerequis), 'Prérequis absent');
      return liaison(cfg, id);
    });
  }, 'Destination refusée');
}

import { randomUUID } from 'node:crypto';
import { cible, demander, liaison } from './transport-ateliers.mjs';
import { empreinte, identifiant, profil, verifier } from './ateliers-etat.mjs';

export const liste = v => Array.isArray(v) && v.length <= 256 && v.every(identifiant);
export const contient = (a, b) => liste(a) && liste(b) && b.every(v => a.includes(v));
export const frais = date => Number.isSafeInteger(date) && date <= Date.now() && Date.now() - date <= 30_000;
export const versionValide = v => typeof v === 'string' && /^4\.6\.\d{1,5}$/.test(v);
export const actives = (r, id) => r.missions.filter(m => m.atelier === id && m.etat === 'reservee').length;

export function autoriser(cfg, action, contexte) {
  profil(cfg);
  const c = cfg.ateliers_config;
  verifier(c && identifiant(c.id) === c.autorite && Array.isArray(c.actions) && c.actions.includes(action) &&
    (!c.autoriser || c.autoriser(action, structuredClone(contexte)) === true), 'Action interdite');
  cible(cfg, c.id);
}

export function resoudre(cfg, nom) {
  identifiant(nom);
  const inv = cfg.ateliers_config?.inventaire ?? {};
  const ids = Object.keys(inv).filter(id => id === nom ||
    (Array.isArray(inv[id].alias) && inv[id].alias.includes(nom)));
  verifier(ids.length === 1, 'Atelier absent ou ambigu');
  cible(cfg, ids[0]);
  return identifiant(ids[0]);
}

export function identite(cfg, id) {
  const p = cible(cfg, id);
  const { machine, publique, cle_hote, ssh, utilisateur, port, pilote, identite } = p;
  identifiant(machine);
  verifier(liste(p.projets) && p.projets.length && liste(p.droits) && Number.isSafeInteger(p.capacite) &&
    p.capacite > 0 && p.capacite <= 4096, 'Périmètre incomplet');
  if (id !== cfg.ateliers_config.id) liaison(cfg, id);
  return empreinte([id, machine, publique, cle_hote, ssh, utilisateur, port, pilote, identite]);
}

export function verifierAtelier(cfg, a) {
  verifier(a && a.etat !== 'retire' && a.identite === identite(cfg, a.id), 'Identité non admise');
  return cible(cfg, a.id);
}

export function sonder(cfg, a, temoin = false) {
  const p = verifierAtelier(cfg, a);
  const s = demander(cfg, a.id, 'sonder');
  verifier(s.machine === p.machine && versionValide(s.version) && (!a.version || a.version === s.version) &&
    liste(s.prerequis) && contient(s.prerequis, p.exige ?? []) &&
    Number.isSafeInteger(s.capacite) && s.capacite > 0 && Number.isSafeInteger(s.charge) &&
    s.charge >= 0 && frais(s.date), 'Diagnostic incompatible ou périmé');
  if (temoin) {
    const defi = randomUUID();
    const retour = demander(cfg, a.id, 'temoin', { defi });
    verifier(retour === empreinte(['temoin', a.id, defi]), 'Échec du témoin');
    a.temoin = { defi, retour, date: Date.now() };
  }
  Object.assign(a, { alerte: undefined, version: s.version, mesure: s.date, chargeExterne: s.charge,
    capacite: Math.min(p.capacite, s.capacite), prerequis: s.prerequis });
}

export function vue(r, a) {
  const engagees = actives(r, a.id);
  const charge = engagees + a.chargeExterne;
  return { id: a.id, etat: a.etat, version: a.version, capacite: a.capacite, mesure: a.mesure,
    charge, engagees, alerte: a.alerte, pause: a.etat !== 'actif', operation: a.operation,
    disponibles: a.etat === 'actif' && frais(a.mesure) ? Math.max(0, a.capacite - charge) : 0 };
}

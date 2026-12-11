#!/usr/bin/env node
// Déploiement sandbox par les agents via l'API du déployeur (v3.6) : plan, application, suivi.
// Compte lu dans un fichier privé (deploiement.compte_fichier) ; jamais affiché. Production toujours refusée.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';

export class RefusDeploiement extends Error { constructor(titre, message, code = 2) { super(message); this.titre = titre; this.code = code; } }
const refuser = (t, m, c = 2) => { throw new RefusDeploiement(t, m, c); };
const ETATS_FINALS = ['succeeded', 'failed', 'blocked', 'interrupted'];

export function reglages(cfg) {
  const d = cfg.deploiement || {};
  const fichier = d.compte_fichier || path.join(cfg.etat || path.join(os.homedir(), '.pilote'), 'secrets', 'deployeur.env');
  return { url: String(d.url || '').replace(/\/+$/, ''), fichier, environnements: Array.isArray(d.environnements) ? d.environnements.filter((e) => typeof e === 'string').map((e) => e.toLowerCase()) : [], applications: d.applications || {}, attente_s: d.attente_s || 1800, intervalle_s: d.intervalle_s || 10 };
}
export function lireCompte(fichier) {
  if (!fs.existsSync(fichier)) refuser('COMPTE DÉPLOYEUR ABSENT', 'fichier ' + fichier + ' introuvable : y renseigner DEPLOYEUR_LOGIN et DEPLOYEUR_PASSWORD (jamais dans Git ni dans un message)', 4);
  const env = {}; for (const l of fs.readFileSync(fichier, 'utf8').split(/\r?\n/)) { const t = l.trim(); if (!t || t.startsWith('#')) continue; const i = t.indexOf('='); if (i > 0) env[t.slice(0, i).trim()] = t.slice(i + 1).trim(); }
  if (!env.DEPLOYEUR_LOGIN || !env.DEPLOYEUR_PASSWORD) refuser('COMPTE DÉPLOYEUR INCOMPLET', fichier + ' : DEPLOYEUR_LOGIN ou DEPLOYEUR_PASSWORD vide', 4);
  return { url: env.DEPLOYEUR_URL ? env.DEPLOYEUR_URL.replace(/\/+$/, '') : null, login: env.DEPLOYEUR_LOGIN, motDePasse: env.DEPLOYEUR_PASSWORD };
}
export function verifierEnvironnement(cfg, environnement) {
  const r = reglages(cfg); const e = String(environnement || '').toLowerCase();
  if (e === 'prod' || e === 'production') refuser('PRODUCTION REFUSÉE', 'les agents ne déploient jamais en production', 3);
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(e) || !r.environnements.includes(e)) refuser('ENVIRONNEMENT NON AUTORISÉ', e + ' : environnements admis pour les agents : ' + r.environnements.join(', '), 3);
  return e;
}
export function applicationDe(cfg, projetOuApplication) {
  const r = reglages(cfg); return r.applications[projetOuApplication] || projetOuApplication;
}

export function livraisonManuelle(cfg, projet) {
  return [cfg.livraison_manuelle, cfg.livraison_par_paul].some((liste) => Array.isArray(liste) && liste.includes(projet));
}

export async function ouvrirSession(cfg) {
  const r = reglages(cfg); const compte = lireCompte(r.fichier); const url = compte.url || r.url;
  if (!url) refuser('URL DÉPLOYEUR ABSENTE', 'renseigner deploiement.url ou DEPLOYEUR_URL dans le fichier de compte', 4);
  const rep = await fetch(url + '/api/v1/session', { method: 'POST', headers: { 'content-type': 'application/json', origin: url }, body: JSON.stringify({ schemaVersion: 1, nom: compte.login, motDePasse: compte.motDePasse }) });
  const j = await rep.json().catch(() => null);
  if (!rep.ok || !j?.ok) refuser('CONNEXION DÉPLOYEUR REFUSÉE', (j?.error?.code || 'HTTP ' + rep.status) + (j?.error?.message ? ' : ' + j.error.message : ''), 4);
  if (j.data?.acteur?.changementRequis) refuser('MOT DE PASSE À CHANGER', 'le compte du déployeur a un mot de passe temporaire : il faut le changer dans l’interface du déployeur', 4);
  const cookie = String(rep.headers.get('set-cookie') || '').split(';')[0];
  const s = { url, cookie, csrf: j.data.csrf, acteur: { nom: j.data.acteur?.nom, role: j.data.acteur?.role } };
  s.api = async (methode, chemin, corps) => {
    const h = { cookie, origin: url }; if (corps !== undefined) { h['content-type'] = 'application/json'; }
    if (methode !== 'GET') h['x-csrf-token'] = s.csrf;
    const x = await fetch(url + chemin, { method: methode, headers: h, body: corps !== undefined ? JSON.stringify(corps) : undefined });
    const k = await x.json().catch(() => null);
    if (!x.ok || !k?.ok) refuser('DÉPLOYEUR : ' + (k?.error?.code || 'HTTP ' + x.status), (k?.error?.message || methode + ' ' + chemin) + (k?.error?.retryable ? ' (réessayable)' : ''), k?.error?.retryable ? 5 : 2);
    return k.data;
  };
  s.fermer = async () => { try { await fetch(url + '/api/v1/session', { method: 'DELETE', headers: { cookie, origin: url, 'x-csrf-token': s.csrf } }); } catch {} };
  return s;
}
async function avecSession(cfg, f) { const s = await ouvrirSession(cfg); try { return await f(s); } finally { await s.fermer(); } }

const resumeOp = (o) => ({ operationId: o.operationId, application: o.application, environnement: o.environnementChoisi, etat: o.etat, phase: o.phase || null, sha: o.source?.sha || null, acteur: o.acteur?.nom || o.acteur || null, creeA: o.creeA, termineA: o.termineA || null, erreur: o.erreur ? { code: o.erreur.code, message: o.erreur.message } : null });

export const catalogue = (cfg) => avecSession(cfg, async (s) => { const d = await s.api('GET', '/api/v1/catalogue'); return { acteur: s.acteur, applications: (d.applications || []).map((a) => ({ id: a.id, libelle: a.libelle, depot: a.depot, environnements: (a.instances || []).filter((i) => i.statut === 'actif' && i.type !== 'prod').map((i) => i.id) })) }; });
export async function versions(cfg, environnement, application = null) {
  const env = verifierEnvironnement(cfg, environnement);
  return avecSession(cfg, async (s) => { const d = await s.api('GET', '/api/v1/environnements/' + env + '/versions'); const liste = d.versions || d.applications || d; const app = application ? applicationDe(cfg, application) : null; return { environnement: env, versions: Array.isArray(liste) ? liste.filter((v) => !app || v.application === app || v.id === app) : liste }; });
}
export const operations = (cfg, limite = 10) => avecSession(cfg, async (s) => { const d = await s.api('GET', '/api/v1/operations?limite=' + Number(limite || 10)); return { operations: (d.operations || d || []).map(resumeOp) }; });
export const statut = (cfg, operationId) => avecSession(cfg, async (s) => { const d = await s.api('GET', '/api/v1/operations/' + encodeURIComponent(operationId)); return { ...resumeOp(d.operation || d), journal: (d.journal || []).slice(-15) }; });

function corpsPlan(cfg, application, environnement, { sha, ref }) {
  if (!sha && !ref) refuser('SOURCE ABSENTE', 'donner --sha <SHA40> ou --ref <branche|tag>');
  if (sha && !/^[0-9a-f]{40}$/i.test(String(sha))) refuser('SHA INVALIDE', 'le déployeur exige un SHA complet de 40 caractères (git rev-parse) : ' + sha);
  return { schemaVersion: 1, application: applicationDe(cfg, application), environnement: verifierEnvironnement(cfg, environnement), ...(sha ? { sha: String(sha).toLowerCase() } : { ref: String(ref) }) };
}
const resumePlan = (p) => ({ planId: p.planId, application: p.application, environnement: p.environnementChoisi || p.environnement, sha: p.source?.sha || null, source: p.source?.libelle || null, artefact: p.artefact?.statut || null, expireA: p.expireA || null });
export async function plan(cfg, application, environnement, src) {
  const corps = corpsPlan(cfg, application, environnement, src);
  return avecSession(cfg, async (s) => resumePlan(await s.api('POST', '/api/v1/plans', corps)));
}

export async function livrer(cfg, application, environnement, { sha, ref, requestId, attendre, intervalle, log = () => {} } = {}) {
  const r = reglages(cfg); const corps = corpsPlan(cfg, application, environnement, { sha, ref });
  const projets = Object.keys(r.applications).filter((projet) => r.applications[projet] === corps.application);
  if ([application, corps.application, ...projets].some((projet) => livraisonManuelle(cfg, projet))) {
    refuser('LIVRAISON MANUELLE', 'la livraison de cette application est réservée au responsable', 3);
  }
  return avecSession(cfg, async (s) => {
    const p = await s.api('POST', '/api/v1/plans', corps); const rp = resumePlan(p);
    if (rp.environnement !== corps.environnement || rp.application !== corps.application || (corps.sha && rp.sha !== corps.sha)) {
      refuser('PLAN NON CONFORME', 'la cible ou la révision du plan diffère de la demande', 3);
    }
    log('plan ' + rp.planId + ' : ' + rp.application + ' ' + rp.environnement + ' ' + (rp.sha || '').slice(0, 8) + ' (artefact ' + rp.artefact + ')');
    const rid = requestId || ('agent-' + rp.application + '-' + rp.environnement + '-' + String(rp.sha || 'ref').slice(0, 8) + '-' + Date.now().toString(36));
    const op = await s.api('POST', '/api/v1/operations', { schemaVersion: 1, requestId: rid, plan: p }); let o = op.operation || op;
    log('opération ' + o.operationId + ' lancée' + (op.dedoublonne ? ' (dédoublonnée)' : ''));
    const limite = Date.now() + 1000 * (attendre ?? r.attente_s); const pas = 1000 * (intervalle ?? r.intervalle_s);
    while (!ETATS_FINALS.includes(o.etat) && Date.now() < limite) { await new Promise((ok) => setTimeout(ok, pas)); const d = await s.api('GET', '/api/v1/operations/' + encodeURIComponent(o.operationId)); o = d.operation || d; log('  ' + o.etat + (o.phase ? ' · ' + o.phase : '')); }
    const res = { plan: rp, requestId: rid, ...resumeOp(o), termine: ETATS_FINALS.includes(o.etat), succes: o.etat === 'succeeded' };
    if (!res.termine) res.suite = 'opération encore en cours : pilote.mjs deployer statut ' + o.operationId;
    else if (o.etat === 'blocked') res.suite = 'cible restaurée automatiquement ; retour arrière soumis à validation humaine (rollback)';
    else if (o.etat === 'interrupted') res.suite = 'service interrompu : reprise (resume) soumise à validation humaine';
    return res;
  });
}

export async function cli(cfg, a, o) {
  const [sous, ...reste] = a; const log = (m) => process.stderr.write(m + '\n');
  switch (sous) {
    case 'catalogue': return catalogue(cfg);
    case 'versions': return versions(cfg, reste[0], reste[1] || null);
    case 'operations': return operations(cfg, o.limite);
    case 'statut': return statut(cfg, reste[0]);
    case 'plan': return plan(cfg, reste[0], reste[1], { sha: o.sha, ref: o.ref });
    case 'livrer': return livrer(cfg, reste[0], reste[1], { sha: o.sha, ref: o.ref, requestId: o['request-id'], attendre: o.attendre ? Number(o.attendre) : undefined, log });
    default: refuser('SOUS-COMMANDE INCONNUE', 'usage : pilote.mjs deployer catalogue | versions <environnement> [app] | operations [--limite N] | statut <op_id> | plan <app> <environnement> --sha <SHA40>|--ref <ref> | livrer <app> <environnement> --sha <SHA40>|--ref <ref> [--request-id id] [--attendre s] ; <app> = identifiant du catalogue ou nom de projet (deploiement.applications)');
  }
}


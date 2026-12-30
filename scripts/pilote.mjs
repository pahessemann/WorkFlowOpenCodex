#!/usr/bin/env node
// pilote.mjs — orchestrateur du workflow $dev v2.2.
// Écrit de zéro pour la v2.2. Aucune dépendance externe ; Node 20+.
// Configuration : poste.local.json à la racine du skill (ou PILOTE_CONFIG).
// État : dossier cfg.etat (campagnes/, comptes.json, refus.json, bilans/).
import fs from 'node:fs';
import { verifierActualite, coordination, distribuer, relaisPoste, releverRelais, proteges as chatsProteges, resumeCoordination } from './coordination.mjs';
import { livraisonManuelle, verifierEnvironnement, RefusDeploiement } from './deployeur.mjs';
import { avecProfil, lectureProfil } from './profil.mjs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';

import { statut as statutAutorite, installationActive, ouvrir as ouvrirAutorite, archi as verifierArchi } from './autorite.mjs';
export const RACINE = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const ETATS_ISSUE = ['en_attente', 'preflight', 'en_cours', 'revue', 'recette', 'fusionnee', 'close', 'bloquee', 'en_pause'];
export const ETATS_CAMPAGNE = ['brouillon', 'en_cours', 'en_pause', 'close'];
export const CRITICITES = ['leger', 'standard', 'sensible'];
export const MAX_ESSAIS = 3;
import {lireConfigProfil,commandeProfils,rattacherFil,cheminProfil} from './profils.mjs';
import {commandes460,commande460,brancher,evenement} from './integration460.mjs';
import {serviceUsage} from './usages.mjs';
import {personnel} from './perso.mjs';
import { collecter, consolider, synthese } from './portefeuille.mjs';
import {detecter,consigne412} from './fronts412.mjs'
import { dossiers as dossiersPoint } from './coordination.mjs';
import {lireSections,lireServeur,archivesCodex} from './point-codex.mjs';
import { catalogueCodex } from './catalogue-codex.mjs';
import {servicePrompts,lignePrompt,nomPrompt} from './prompts.mjs';
import {conduire,stats,bilan,garder,controlerArchives,noterTransition} from './conduite411.mjs'
import {clore,conditionsCampagne} from './fin411.mjs'
import {empreinte} from './preuves411.mjs'
import {planifier} from './plan411.mjs'
import {autoriser as droit411} from './cadrage411.mjs'
import {verifier as qualite411} from './preuves411.mjs'
function preparer411(cfg,c){
  const politique=cfg.conduite411?.missions?.[c.id]
  if(!politique||c.fin411)return
  const m=cfg.conduite411?.mandats?.[c.id]
  if(!m||m.cible!==c.id||!m.version||m.profil!==(cfg.profil_id||'courant')||!Number.isInteger(m.revision))
    refuser('MANDAT INVALIDE','Contrat de mission incomplet')
  c.fin411={...politique.fin,revision:m.revision,attendue:m.revision,version:m.version,
    responsable:m.responsable,proprietaire:m.responsable,mandat:m.id}
  if(politique.plan)c.plan411=structuredClone(politique.plan)
}
function verifierAdmission411(cfg,c,i){
  if(!c.fin411?.mandat)return
  const m=cfg.conduite411?.mandats?.[c.id],f=c.fin411
  const v=droit411(m,{mandat:f.mandat,profil:cfg.profil_id||'courant',revision:f.revision,
    version:f.version,cible:c.id,action:'realiser',agent:f.responsable})
  if(!v.autorise||c.statut!=='en_cours'||f.pause||f.revoque||i.arret||f.proprietaire!==f.responsable)
    refuser('MANDAT INACTIF',v.motif||'Vérifier le titulaire et la pause')
  if(c.plan411){
    const taches=c.plan411.taches.map(t=>({...t,fini:issues(c).some(x=>x.linear_id===t.id&&x.statut==='close')}))
    const actifs=issues(c).filter(x=>['preflight','en_cours','revue','recette'].includes(x.statut)&&x.linear_id!==i.linear_id)
    const actives=actifs.map(x=>taches.find(t=>t.id===x.linear_id)||{id:x.linear_id})
    const r=planifier({...c.plan411,taches,actives,hotes:cfg.conduite411?.hotes||[]})
    if(!r.liste.some(x=>x.id===i.linear_id&&x.hote===(cfg.conduite411?.source||cfg.hote)))
      refuser('ADMISSION DIFFÉRÉE','Vérifier le plan, les conflits et la capacité')
  }
}
import * as actualisation from './actualisation.mjs'
import {equipe,apercu,controleCloture} from './equipes414.mjs'
import {vueEquipes} from './vue414.mjs'
import {inventaire,planArbre,actualiserSuffixe,enArbre} from './arborescence.mjs'
export const VERSION = '4.14.2';
function elements411(c){return c.items.flatMap(it=>it.type==='milestone'?it.issues:[it])}
function api411(cfg){
  return {
    lire:(id,fn)=>{const c=lireCampagne(cfg,id);return fn(c,elements411(c))},
    modifier:(id,fn)=>modifierCampagne(cfg,id,c=>fn(c,elements411(c)))
  }
}
function cycle411(cfg,maintenant){
  const res=[]
  for(const c of listerCampagnes(cfg)){
    const dues=issues(c).some(i=>i.preuve411?.echeance<=maintenant&&!(i.preuve411.controleLe>=i.preuve411.echeance))
    const fin=c.fin411?.automatique&&c.statut==='en_cours'&&issues(c).every(i=>i.statut==='close')
    if(!dues&&!fin)continue
    try{
      api411(cfg).modifier(c.id,(courante,l)=>{
        if(dues){
          const a=controlerArchives(cfg,courante,l,maintenant)
          if(a.resultats.some(x=>!x.ok))res.push({campagne:c.id,action:'preuve à restaurer'})
        }
        if(fin){
          const r=bilan(cfg,courante,l)
          if(r.cloturee||r.rappel)res.push({campagne:c.id,action:r.cloturee?'clôture confirmée':'accord de mise en service requis'})
        }
      })
    }catch{res.push({campagne:c.id,action:'vérifier le suivi de fin'})}
  }
  return res
}
const cheminConfig=()=>process.env.PILOTE_CONFIG||path.join(RACINE,'poste.local.json');
const routageActif=()=>fs.existsSync(path.join(path.dirname(cheminConfig()),'profils.local.json'));
function enregistrementProfil(cfg,id){if(cfg.profils_actifs)rattacherFil(cfg,id)}

const PASTILLES = { PROMPT:'🪄', AUTO: '🟢', SUP: '🟠', MS: '🔷', DEV: '🔵', CADRE: '🟣', PROTO: '🎨', TEST: '🧪', RELAIS: '⚙️', BILAN: '📘', AIDE: '🏠', ARCHI: '🏛', PROJET: '💬' };
// v3.6.5 : un chat DEV ouvert par une campagne porte 🤖 ; 🔵 reste aux chats DEV lancés par le responsable.
const PASTILLE_DEV_CAMPAGNE = '🤖';
const DOSSIERS = { PROMPT:'04 Prompts', AUTO: '01 Campagnes', SUP: '01 Campagnes', MS: '01 Campagnes', DEV: '02 Développement', CADRE: '03 Cadrage & prototypes', PROTO: '03 Cadrage & prototypes', TEST: '05 Relais & maintenance', RELAIS: '05 Relais & maintenance', BILAN: '05 Relais & maintenance', AIDE: '00 Accueil', ARCHI: '00 Accueil', PROJET: '00 Accueil' };
export const TITRE_ARCHI = '🏛 ARCHI · workflow';
const SUFFIXES = ['⏸ GO', '⛔ BLOQUÉ', '✅'];

export class Refus extends Error { constructor(titre, message, code = 2) { super(message); this.titre = titre; this.code = code; } }
const refuser = (titre, message, code) => { throw new Refus(titre, message, code); };

// ---------- configuration ----------
export function lireConfig(fichier=cheminConfig(),selection={}) {
  const c=brancher(lireConfigProfil(fichier,selection));
  for (const k of ['hote', 'modeles', 'etat']) if (c[k] === undefined) refuser('CONFIGURATION INCOMPLÈTE', 'clé manquante : ' + k);
  c.etat = c.etat.replace(/^~(?=$|[\\/])/, os.homedir());
  c.admission ||= { dev_max: 4, lourdes_max: 1 };
  for (const v of Object.values(c.projets || {})) if (v.chemin && !path.isAbsolute(v.chemin)) v.chemin = path.join(c.etat, v.chemin);
  if (c.appServerFactice && !path.isAbsolute(c.appServerFactice)) c.appServerFactice = path.join(c.etat, c.appServerFactice);
  return c;
}

// ---------- état sur disque ----------
const dossierCampagnes = (cfg) => path.join(cfg.etat, 'campagnes');
function ecrireJson(f, v) { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.' + process.pid + '.tmp'; fs.writeFileSync(t, JSON.stringify(v, null, 2) + '\n'); fs.renameSync(t, f); }
function lireJson(f, defaut) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return defaut; } }
function verrou(cfg, fn) {
  const v = path.join(cfg.etat, '.verrou'); fs.mkdirSync(cfg.etat, { recursive: true });
  for (let i = 0; i < 100; i++) {
    try { const fd = fs.openSync(v, 'wx'); fs.writeSync(fd, String(process.pid)); fs.closeSync(fd); break; }
    catch (e) { if (e.code !== 'EEXIST') throw e; const age = Date.now() - (fs.statSync(v,{throwIfNoEntry:false})?.mtimeMs??Date.now()); if (age > 60000 && cfg.coordination412?.mode!=='actif') fs.rmSync(v, { force: true }); else spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},50)']); if (i === 99) refuser('VERROU', 'état occupé : ' + v); }
  }
  try { return fn(); } finally { fs.rmSync(v, { force: true }); }
}
export const fichierCampagne = (cfg, nom) => path.join(dossierCampagnes(cfg), nom + '.json');
export function lireCampagne(cfg, nom) { if (!nom || nom === true || String(nom).startsWith('-')) refuser('CAMPAGNE ABSENTE', 'nom de campagne attendu en premier argument (reçu : ' + (nom === undefined || nom === true ? 'rien' : nom) + ')'); const c = lireJson(fichierCampagne(cfg, nom)); if (!c) refuser('CAMPAGNE INCONNUE', nom); return c; } // v2.8.3 : message clair sans nom
// Seuls les fichiers de campagne comptent (id et items) : matrices et preuves rangées à côté sont ignorées (2.6.1).
export function listerCampagnes(cfg) { const d = dossierCampagnes(cfg); return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => { try { return lireJson(path.join(d, f)); } catch { return null; } }).filter((c) => c && typeof c.id === 'string' && Array.isArray(c.items)) : []; }
export function issues(c) { return c.items.flatMap((it) => it.type === 'milestone' ? it.issues.map((i) => ({ ...i, milestone: it.slug })) : [it]); }
function trouverIssue(c, id) { for (const it of c.items) { if (it.type === 'milestone') { const i = it.issues.find((x) => x.linear_id === id); if (i) return i; } else if (it.linear_id === id) return it; } if (c.transferts?.[id]) { const e = new Refus('ISSUE TRANSFÉRÉE', id + ' a été transférée de ' + c.id + ' vers ' + c.transferts[id] + ' (scission)'); e.de = c.id; e.vers = c.transferts[id]; throw e; } refuser('ISSUE INCONNUE', id + ' hors de la campagne ' + c.id); }
export function modifierCampagne(cfg, nom, fn, profondeur = 0) { try { return verrou(cfg, () => { const c = lireCampagne(cfg, nom); const r = fn(c); c.maj = new Date().toISOString(); ecrireJson(fichierCampagne(cfg, nom), c); return r; }); } catch (e) { if (e instanceof Refus && e.titre === 'ISSUE TRANSFÉRÉE' && e.vers && e.vers !== nom && profondeur < 3) return modifierCampagne(cfg, e.vers, fn, profondeur + 1); throw e; } }
// ---------- v2.7 : campagnes sœurs (scission), redirection des issues transférées, issues retenues ----------
export function redirigerCampagne(cfg, nom, id) { const c = lireJson(fichierCampagne(cfg, nom), null); const v = c?.transferts?.[id]; return v && v !== nom && fs.existsSync(fichierCampagne(cfg, v)) ? v : nom; }
export function statutsAvecSoeurs(cfg, c) { const m = {}; for (const n of c.soeurs || []) { const s = lireJson(fichierCampagne(cfg, n), null); if (s?.items) for (const i of issues(s)) m[i.linear_id] = i.statut; } for (const i of issues(c)) m[i.linear_id] = i.statut; return m; }
export function retenues(cfg, c) {
  const tout = [...issues(c)]; for (const n of c.soeurs || []) { const s = lireJson(fichierCampagne(cfg, n), null); if (s?.items) tout.push(...issues(s)); }
  const parDep = {}; for (const i of tout) if (i.statut !== 'close') for (const d of i.blocked_by || []) (parDep[d] ||= []).push(i.linear_id);
  const res = {}; for (const i of issues(c)) { const vus = new Set(); const pile = [i.linear_id]; while (pile.length) for (const x of parDep[pile.pop()] || []) if (!vus.has(x)) { vus.add(x); pile.push(x); } res[i.linear_id] = vus.size; }
  return res;
}
export function avancement(c) { const l = issues(c); const closes = l.filter((i) => i.statut === 'close').length; return { closes, total: l.length, pourcent: l.length ? Math.round(100 * closes / l.length) : 0 }; }

// ---------- modèles ----------
function idsModeles(cfg) {
  const m = cfg.modeles;
  return { O: m.cerveau, S: m.controle[0], Sol: m.controle[1], H: m.ouvrier[0], Luna: m.ouvrier[1], Terra: m.lecteur.fallback, Astra: m.second_regard, F: m.fable_standby ? m.cerveau : (m.oeil || m.recours) }; // v2.19.3 : Fable en standby = Opus
}
// Matrice compacte (modeles.md §2) : [primaire, fallback] par criticité, en rôles.
export const MATRICE = {
  dev: { leger: ['H', 'Luna'], standard: ['S', 'O'], sensible: ['O', 'S'] }, // v2.7 : Sonnet en standard, Opus en sensible et à l'escalade
  revue: { leger: ['H', 'Luna'], standard: ['S', 'Sol'], sensible: ['O', 'Astra'] },
  tests: { leger: ['H', 'Luna'], standard: ['S', 'Sol'], sensible: ['O', 'Astra'] },
  cadrage: { leger: ['S', 'Sol'], standard: ['O', 'S'], sensible: ['O', 'S'] },
  visuel: { leger: ['S', 'Terra'], standard: ['S', 'Terra'], sensible: ['O', 'Astra'] },
  'choix-visuel': { leger: ['F', 'O'], standard: ['F', 'O'], sensible: ['F', 'O'] },
  prototype: { leger: ['S', 'Sol'], standard: ['S', 'Sol'], sensible: ['O', 'S'] },
  ingestion: { leger: ['H', 'Luna'], standard: ['S', 'Sol'], sensible: ['O', 'S'] },
  finalisation: { leger: ['H', 'Luna'], standard: ['H', 'S'], sensible: ['S', 'O'] },
  pilotage: { leger: ['H', 'Luna'], standard: ['H', 'S'], sensible: ['O', 'S'] },
  automatisation: { leger: ['H', 'Luna'], standard: ['H', 'S'], sensible: ['O', 'S'] },
  digest: { leger: ['H', 'Luna'], standard: ['H', 'Luna'], sensible: ['H', 'Luna'] },
  'recette-milestone': { leger: ['S', 'Sol'], standard: ['S', 'Sol'], sensible: ['S', 'Sol'] },
  lecteur: { leger: ['H', 'Luna'], standard: ['H', 'Luna'], sensible: ['H', 'Luna'] },
  discussion: { leger: ['S', 'Sol'], standard: ['S', 'Sol'], sensible: ['O', 'S'] }, // v2.18 : chat 💬 PROJET
};
// Substitutions en sous-agent quand la matrice désigne un modèle indisponible (§1 bis).
const SUBSTITUTS = { revue: 'O', tests: 'H', visuel: 'O', prototype: 'O', lecteur: 'O', cadrage: 'O', ingestion: 'O', finalisation: 'O', pilotage: 'O', automatisation: 'O', dev: 'O' };
const estOpenAI = (id) => /^gpt-/.test(id);
// v2.13 : relais chez l'autre fournisseur quand un modèle Anthropic est refusé (quota, panne) : Sol pour Sonnet et Haiku, Astra pour Opus et Fable.
function relaisOpenAI(ids, id) { return [ids.O, ids.F].includes(id) ? ids.Astra : ([ids.S, ids.H].includes(id) ? ids.Sol : null); }
// ---------- v2.17 : modes de fournisseur (claude, mixte, gpt, auto) et relevé de l’abonnement ----------
export const MODES_FOURNISSEUR = ['claude', 'mixte', 'gpt', 'auto'];
const SEUILS_AUTO = { mixte: 85, gpt: 95, codex_max: 95 };
const VERS_GPT = { H: 'Terra', S: 'Sol', O: 'Astra', F: 'Astra' };
const dossierOcx = (cfg) => cfg.opencodex_dir === undefined ? path.join(os.homedir(), '.opencodex') : cfg.opencodex_dir;
const msDe = (x) => (typeof x === 'number' ? (x < 1e12 ? x * 1000 : x) : null);
const isoDe = (x) => (x ? new Date(x).toISOString() : null);
const fichierFournisseur = (cfg) => path.join(cfg.etat, 'fournisseur.json');
const fichierAbonnement = (cfg) => path.join(cfg.etat, 'abonnement.jsonl');
export function lireAbonnement(cfg, maintenant = Date.now()) {
  const d = dossierOcx(cfg); const q = d ? lireJson(path.join(d, 'provider-account-quota-cache.json'), null) : null; const x = d ? lireJson(path.join(d, 'codex-quota-cache.json'), null) : null;
  const fen = (v) => (v.displayWindows || []).find((w) => /fable/i.test(w.label || '')) || null;
  const comptes = Object.entries(q?.rows || {}).filter(([k]) => k.startsWith('anthropic')).map(([k, v]) => { const remise = msDe(v.weeklyResetAt); const f = fen(v); const fr = f ? msDe(f.resetAt) : null; return { id: k.split('\u0000').pop(), compte: k.split('\u0000').pop().slice(0, 6), pct: remise && remise < maintenant ? 0 : (v.weeklyPercent ?? null), remise, maj: msDe(v.updatedAt), fable: f ? (fr && fr < maintenant ? 0 : f.percent ?? null) : null }; }).sort((a, b) => (b.maj || 0) - (a.maj || 0));
  const choisi = cfg.etat ? lireJson(fichierFournisseur(cfg), {}).compte_actif : null; const actif = comptes.find((c) => choisi && c.id === choisi) || comptes[0] || null; const fables = comptes.map((c) => c.fable).filter((p) => p !== null);
  const cx = x?.quotas?.__main__ || x?.mainPolicyQuota?.quota || null; const cxr = cx ? msDe(cx.weeklyResetAt) : null;
  return { le: new Date(maintenant).toISOString(), anthropic: actif ? { id: actif.id, compte: actif.compte, pct: actif.pct, remise: isoDe(actif.remise) } : null, comptes: comptes.map((c) => ({ id: c.id, compte: c.compte, pct: c.pct, remise: isoDe(c.remise), maj: isoDe(c.maj), actif: c === actif })), fable_pct: fables.length ? Math.min(...fables) : null, codex: cx ? { pct: cxr && cxr < maintenant ? 0 : (cx.weeklyPercent ?? null), remise: isoDe(cxr) } : null };
}
// v2.19.4 : consommer d'abord le compte Anthropic qui se réinitialise le plus tôt (quota qui serait perdu).
export function compteAPrivilegier(a, maintenant = Date.now(), max = 95) { const cands = (a?.comptes || []).filter((c) => c.pct !== null && c.pct < max && c.remise && Date.parse(c.remise) > maintenant).sort((x, y) => Date.parse(x.remise) - Date.parse(y.remise)); const c = cands[0]; if (!c || c.actif) return null; return { id: c.id, compte: c.compte, pct: c.pct, remise: c.remise, heures: Math.round((Date.parse(c.remise) - maintenant) / 3600000) }; }
export function basculerCompteAnthropic(cfg, id) { const ocx = cfg.ocx || path.join(os.homedir(), '.local', 'npm', 'bin', 'ocx'); const reel = cfg.hote === 'atelier' && !cfg.appServerFactice && cfg.etat && path.resolve(cfg.etat) === path.resolve(os.homedir(), '.pilote'); let action = 'noté'; if (reel && fs.existsSync(ocx)) { const r = spawnSync(ocx, ['account', 'use', 'anthropic', id], { encoding: 'utf8', timeout: 30000 }); if (r.status !== 0) return { action: 'échec', sortie: (r.stderr || r.stdout || '').trim().slice(0, 160) }; action = 'basculé'; } ecrireJson(fichierFournisseur(cfg), { ...lireJson(fichierFournisseur(cfg), {}), compte_actif: id }); return { action, id }; }
// v2.20 : fenêtre à consommer : un compte avec beaucoup de quota libre et une remise à zéro proche.
export function fenetreAConsommer(cfg, a, maintenant = Date.now()) { const s = { reste_min_pct: 30, heures_max: 36, ...(cfg.abonnement?.consommer || {}) }; const c = (a?.comptes || []).filter((x) => x.pct !== null && x.remise && Date.parse(x.remise) > maintenant).map((x) => ({ id: x.id, compte: x.compte, reste: 100 - x.pct, remise: x.remise, heures: Math.round((Date.parse(x.remise) - maintenant) / 3600000) })).filter((x) => x.reste >= s.reste_min_pct && x.heures <= s.heures_max).sort((x, y) => x.heures - y.heures); return c[0] || null; }
export async function relancerOrchestrateur(cfg, nom, texte) {
  const c = lireCampagne(cfg, nom); if (!c.chat) return { action: 'aucun chat' }; if (!cfg.appServerSocket && !cfg.appServerFactice) return { action: 'au prochain réveil' };
  if (relaisSuspendu(lireRegistreChats(cfg), c.chat) || clearEnAttente(cfg)) return { action: 'relais clear en attente' };
  const { connecter } = await import('./appserver.mjs'); const s = await connecter(avecMode(cfg)); const e = cfg.execution || {};
  try { const lu = await s.call('thread/read', { threadId: c.chat }).catch(() => null); const st = lu?.thread?.status?.type; if (st === 'active') return { action: 'déjà au travail' };
    if (!lu?.thread || st === 'notLoaded') await s.call('thread/resume', { threadId: c.chat, model: modeleCampagne(cfg,c), approvalPolicy: e.approvalPolicy || 'never', sandbox: e.sandbox || 'workspace-write' }).catch(() => null);
    await s.call('turn/start', { threadId: c.chat, model: modeleCampagne(cfg,c), effort: c.chat_effort || 'medium', ...parametresTour(cfg), input: [{ type: 'text', text: texte }] }); return { action: 'relancé' }; } finally { s.fermer(); }
}
export async function reprendreCampagne(cfg, nom, motif = 'reprise décidée par le responsable') {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['reprendre', nom, '--motif', motif]);
  const r = lancer(cfg, nom); modifierCampagne(cfg, nom, (c) => { delete c.pause_motif; }); decision(cfg, nom, 'GLOBAL', 'Reprise : ' + motif + '.');
  let relance; try { const cr = lireCampagne(cfg, nom); const texte = pilotageParChat(cr) ? 'Reprise (' + motif + ') : la campagne est en cours. ' + consigneCampagneAutonome(cfg, cr) : cfg.workflow_autonome === true ? 'Reprise (' + motif + ') : la campagne est en cours. ' + consigneAutonome(cfg, cr) : 'Reprise (' + motif + ') : la campagne est en cours. Reprends chaque issue depuis l’état noté au journal, lance les revues et admissions en attente ; une commande autonome hors atelier passe par poste demander, un blocage par un cadreur. ' + sessionHumainePoste + ' Termine par ton bloc et ta ligne d’état.'; relance = await relancerOrchestrateur(cfg, nom, texte); } catch (e) { relance = { action: 'au prochain réveil', erreur: e.message }; }
  return { ...r, relance };
}
export function mettreEnPause(cfg, nom, { economie = false } = {}) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['pause', nom, ...(economie ? ['--economie'] : [])]);
  const r = changerStatutCampagne(cfg, nom, 'en_pause'); if (economie) modifierCampagne(cfg, nom, (c) => { c.pause_motif = 'economie'; }); decision(cfg, nom, 'GLOBAL', 'Pause' + (economie ? ' par économie de quota : reprise automatique dès qu’un compte offre une fenêtre à consommer' : '') + '.'); return { ...r, pause_motif: economie ? 'economie' : null };
}
export function modeFournisseur(cfg, { abonnement = null, maintenant = Date.now() } = {}) {
  const e = cfg.etat ? lireJson(fichierFournisseur(cfg), {}) : {}; const mode = MODES_FOURNISSEUR.includes(e.mode) ? e.mode : (MODES_FOURNISSEUR.includes(cfg.modeles?.fournisseur) ? cfg.modeles.fournisseur : 'claude');
  if (mode !== 'auto') return { mode, effectif: mode, raison: 'mode choisi' };
  const s = { ...SEUILS_AUTO, ...(cfg.modeles?.fournisseur_auto || {}) }; const a = abonnement || lireAbonnement(cfg, maintenant); const ids = idsModeles(cfg); const refus = cfg.etat ? refusActifs(cfg) : [];
  const pct = a.anthropic?.pct ?? null; const cx = a.codex?.pct ?? null; const gptOuMixte = cx !== null && cx >= s.codex_max ? 'mixte' : 'gpt';
  if ([ids.H, ids.S, ids.O].every((m) => refus.includes(m))) return { mode, effectif: gptOuMixte, raison: 'Anthropic refuse tous ses modèles' };
  if (pct === null) return { mode, effectif: 'claude', raison: 'abonnement Anthropic inconnu' };
  if (pct >= s.gpt) return { mode, effectif: gptOuMixte, raison: 'Anthropic à ' + pct + ' % de la semaine' + (gptOuMixte === 'mixte' ? ', Codex à ' + cx + ' %' : '') };
  return { mode, effectif: pct >= s.mixte ? 'mixte' : 'claude', raison: 'Anthropic à ' + pct + ' % de la semaine' };
}
export function sousAgentsDispo(cfg, effectif = null) { const e = effectif || modeFournisseur(cfg).effectif; if (e !== 'gpt') return cfg.modeles.sous_agents || []; const ids = idsModeles(cfg); return cfg.modeles.sous_agents_gpt || [ids.Sol, ids.Astra, ids.Terra, ids.Luna, ids.S]; }
export function fableDisponible(cfg) { if (cfg.modeles?.fable_standby) return false; const ids = idsModeles(cfg); if (!ids.F || (cfg.etat && refusActifs(cfg).includes(ids.F))) return false; const a = lireAbonnement(cfg); return a.fable_pct === null || a.fable_pct < (cfg.modeles?.fable_seuil_pct ?? 80); }
function rolesSelonMode(cfg, effectif, tache, criticite, p, f, entree = 0) {
  if (effectif === 'gpt' && entree > 272000) effectif = 'claude'; // palier des modèles OpenAI
  if (effectif !== 'gpt' && tache === 'cadrage' && criticite !== 'leger' && fableDisponible(cfg)) [p, f] = ['F', 'O']; // cadreurs sur Fable 5.1
  const petite = (tache === 'automatisation' && criticite === 'leger') || tache === 'digest';
  if (effectif === 'mixte') { if (['revue', 'tests'].includes(tache) && criticite !== 'leger') [p, f] = criticite === 'sensible' ? ['Astra', 'O'] : ['Sol', 'S']; if (petite) [p, f] = ['Luna', 'H']; }
  if (effectif === 'gpt') { if (petite) [p, f] = ['Luna', 'Terra']; else { p = VERS_GPT[p] || p; f = VERS_GPT[f] || f; if (f === p) f = p === 'Astra' ? 'Sol' : 'Astra'; } }
  return [p, f];
}
// Modèle réellement envoyé à chaque thread/start, thread/resume et turn/start : en mode gpt, les chats existants passent aussi chez OpenAI.
// À la reprise, conserver le fournisseur et le registre historique du fil.
function modeleActuel(m) {
  if (m === 'gpt-6.2-astra') return 'gpt-6.3-astra';
  return typeof m === 'string' ? m.replace(/^((?:anthropic2?\/)?claude-(?:opus|sonnet)-5-)5$/, (_, prefixe) => prefixe + '6') : m;
}
export function modeleCampagne(cfg, c) {
  const original = modeleActuel(c.chat_modele_avant_ocx), courant = modeleActuel(c.chat_modele); const ids = idsModeles(cfg);
  const alternatifs = { [ids.H]: ids.Terra, [ids.S]: ids.Sol, [ids.O]: ids.Astra, [ids.F]: ids.Astra };
  return original && alternatifs[String(original).replace(/^anthropic2?\//, '')] === courant ? original : courant;
}
export function modeleEffectif(cfg, m) {
  m = modeleActuel(m);
  if (!m || !cfg?.modeles) return m; let eff; try { eff = modeFournisseur(cfg).effectif; } catch { return m; } const fable = cfg.modeles.fable_standby && /^(anthropic[/])?claude-fable-/.test(String(m)) && !modelesReserves(cfg).some((x) => String(m).endsWith(x)); if (fable) return catalogue(cfg, eff === 'gpt' ? idsModeles(cfg).Astra : idsModeles(cfg).O); if (eff !== 'gpt') return m; // v2.19.3 : Fable 5.1 en standby, chats existants compris
  const ids = idsModeles(cfg); const court = String(m).replace(/^anthropic2?\//, ''); const cible = { [ids.H]: ids.Terra, [ids.S]: ids.Sol, [ids.O]: ids.Astra, [ids.F]: ids.Astra }[court]; return cible ? catalogue(cfg, cible) : m;
}
function avecMode(cfg) { if (cfg && !cfg.transformerModele) Object.defineProperty(cfg, 'transformerModele', { value: (m) => modeleEffectif(cfg, m), enumerable: false, configurable: true }); return cfg; }
export function relevesAbonnement(cfg, n = 200) { const f = fichierAbonnement(cfg); if (!fs.existsSync(f)) return []; return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).slice(-n).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); }
function vitesseAbonnement(prec, a, maintenant) {
  if (a.anthropic?.pct === null || a.anthropic?.pct === undefined) return null; const age = (p) => maintenant - Date.parse(p.le);
  const ref = [...prec].reverse().find((p) => p.anthropic?.compte === a.anthropic.compte && age(p) >= 50 * 60000 && age(p) <= 6 * 3600000);
  if (!ref || ref.anthropic.pct === null || a.anthropic.pct < ref.anthropic.pct) return null; return Math.round((a.anthropic.pct - ref.anthropic.pct) / (age(ref) / 3600000) * 10) / 10;
}
export function releverAbonnement(cfg, { maintenant = Date.now(), forcer = false } = {}) {
  const prec = relevesAbonnement(cfg, 60); const der = prec[prec.length - 1];
  if (!forcer && der && maintenant - Date.parse(der.le) < 55 * 60000) return { action: 'rien', dernier: der };
  const a = lireAbonnement(cfg, maintenant); if (!a.anthropic && !a.codex) return { action: 'rien', raison: 'quotas d’opencodex introuvables' };
  const m = modeFournisseur(cfg, { abonnement: a, maintenant }); const r = { ...a, vitesse_pt_h: vitesseAbonnement(prec, a, maintenant), mode: m.mode, effectif: m.effectif };
  fs.mkdirSync(cfg.etat, { recursive: true }); fs.appendFileSync(fichierAbonnement(cfg), JSON.stringify(r) + '\n'); return { action: 'releve', releve: r };
}
export function resumeAbonnement(cfg, maintenant = Date.now()) {
  try { const a = lireAbonnement(cfg, maintenant); if (!a.anthropic && !a.codex) return null; const m = modeFournisseur(cfg, { abonnement: a, maintenant }); const der = relevesAbonnement(cfg, 1)[0]; return { conseil: compteAPrivilegier(a, maintenant), consommer: fenetreAConsommer(cfg, a, maintenant), ...a, vitesse_pt_h: der && der.anthropic?.compte === a.anthropic?.compte ? der.vitesse_pt_h ?? null : null, mode: m.mode, effectif: m.effectif, raison: m.raison }; } catch { return null; }
}
export function appliquerRosterSousAgents(cfg, effectif) {
  const liste = sousAgentsDispo(cfg, effectif).slice(0, 5).map((m) => catalogue(cfg, m)); const e = lireJson(fichierFournisseur(cfg), {});
  if (e.roster === liste.join(',')) return { action: 'rien', liste };
  const ocx = cfg.ocx || path.join(os.homedir(), '.local', 'npm', 'bin', 'ocx'); const reel = cfg.hote === 'atelier' && !cfg.appServerFactice && cfg.etat && path.resolve(cfg.etat) === path.resolve(os.homedir(), '.pilote');
  if (!reel || !fs.existsSync(ocx)) return { action: 'non appliqué', liste, raison: reel ? 'ocx absent' : 'hôte sans opencodex d’atelier' };
  const r = spawnSync(ocx, ['agent', 'subagents', 'set', liste.join(',')], { encoding: 'utf8', timeout: 30000 });
  if (r.status === 0) ecrireJson(fichierFournisseur(cfg), { ...lireJson(fichierFournisseur(cfg), {}), roster: liste.join(',') });
  return { action: r.status === 0 ? 'appliqué' : 'échec', liste, sortie: (r.stderr || r.stdout || '').trim().slice(0, 200) };
}
export function choisirFournisseur(cfg, mode) {
  if (mode === undefined || mode === true) { const m = modeFournisseur(cfg); return { ...m, abonnement: resumeAbonnement(cfg), sous_agents: sousAgentsDispo(cfg, m.effectif) }; }
  if (!MODES_FOURNISSEUR.includes(mode)) refuser('MODE INCONNU', mode + ' (modes : ' + MODES_FOURNISSEUR.join(', ') + ')');
  const avant = modeFournisseur(cfg); const e = lireJson(fichierFournisseur(cfg), {}); const le = new Date().toISOString();
  ecrireJson(fichierFournisseur(cfg), { ...e, mode, depuis: le, historique: [...(e.historique || []).slice(-30), { le, mode, effectif_avant: avant.effectif }] });
  const apres = modeFournisseur(cfg); const roster = appliquerRosterSousAgents(cfg, apres.effectif);
  if (apres.effectif !== avant.effectif) ecrireJson(fichierFournisseur(cfg), { ...lireJson(fichierFournisseur(cfg), {}), effectif_note: apres.effectif });
  let atelier = null; if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) { try { atelier = appelAtelier(cfg, ['fournisseur', mode]); } catch (x) { atelier = { erreur: x.message }; } }
  return { mode, effectif: apres.effectif, avant: avant.effectif, raison: apres.raison, sous_agents: sousAgentsDispo(cfg, apres.effectif), roster, atelier, effet: apres.effectif === avant.effectif ? 'aucun changement de modèles' : 'nouveaux chats, relances et sous-agents sur le mode ' + apres.effectif + ' dès maintenant ; une bascule coûte une fois le cache en cours' };
}
// Garde de boucle : au 3ᵉ sous-agent de même tâche démarré à neuf sur une issue en 12 h, un cadreur au lieu d’un nouvel essai.
function dateConclusionCadreur(cfg, nom, id) {
  const f = path.join(dossierCampagnes(cfg), nom + '.decisions.md'); if (!fs.existsSync(f)) return null;
  const ds = fs.readFileSync(f, 'utf8').split('\n').filter((x) => x.includes(' · ' + id + ' · ') && x.includes('Conclusion du cadreur')).map((x) => Date.parse(x.slice(2, 26))).filter((x) => !Number.isNaN(x)); return ds.length ? Math.max(...ds) : null;
}
export function gardeBoucle(cfg, nom, id, tache, { maintenant = Date.now() } = {}) {
  if (cfg.workflow_autonome === true) return { issue: id, tache, consigne: 'Choisir librement une approche proportionnée ; pas de cadreur imposé.' };
  const fenetre = (cfg.admission?.boucle_fenetre_h ?? 12) * 3600000; const max = cfg.admission?.boucle_max ?? 2;
  return modifierCampagne(cfg, nom, (c) => { const i = trouverIssue(c, id); const recents = (i.neufs || []).filter((x) => maintenant - Date.parse(x.le) < fenetre); const concl = dateConclusionCadreur(cfg, nom, id);
    const memes = recents.filter((x) => x.tache === tache && (!concl || Date.parse(x.le) > concl));
    if (memes.length >= max) refuser('CADREUR REQUIS', (max + 1) + 'ᵉ sous-agent ' + tache + ' à neuf sur ' + id + ' en ' + Math.round(fenetre / 3600000) + ' h : lance le cadreur de déblocage (pilote.mjs lancer cadrage deblocage-' + id + ' --depuis-role AUTO --projet <projet> --nouveau --fiche-stdin) au lieu d’un nouvel essai ; sa conclusion au journal rouvre ' + max + ' essais.', 5);
    recents.push({ tache, le: new Date(maintenant).toISOString() }); i.neufs = recents; return { issue: id, tache, a_neuf_12h: memes.length + 1, avant_cadreur: max }; });
}
function refusActifs(cfg) { const r = lireJson(path.join(cfg.etat, 'refus.json'), {}); const now = Date.now(); return Object.keys(r).filter((m) => Date.parse(r[m].jusque) > now); }
export function catalogue(cfg, id) { id = modeleActuel(id); return (cfg.modeles.catalogue || {})[id] || id; }
function modelesReserves(cfg) { return [...(cfg.modeles.reserves || []), ...(cfg.modeles.reserve_paul || [])]; }
function controlerModele(cfg, id, sousAgent) {
  if (modelesReserves(cfg).includes(id)) refuser('MODÈLE RÉSERVÉ AU RESPONSABLE', id + ' n’est jamais attribué automatiquement');
  if (sousAgent && !sousAgentsDispo(cfg).includes(id)) refuser('MODÈLE INDISPONIBLE', id + ' n’est pas disponible en sous-agent (modeles.sous_agents, ou sous_agents_gpt en mode gpt)');
  return id;
}
export function router(cfg, { tache, criticite, volumetrie = 'compact', sousAgent = false, entree = 0, trivial = false }) {
  if (tache === 'img2code') refuser('TÂCHE NON REPRISE', 'img2code reste dans l’archive');
  if (!MATRICE[tache]) refuser('TÂCHE INCONNUE', tache + ' (tâches : ' + Object.keys(MATRICE).join(', ') + ')');
  if (trivial) criticite = 'leger'; // proportionnalité (modeles.md §0)
  if (!CRITICITES.includes(criticite)) refuser('CRITICITÉ INCONNUE', String(criticite));
  if (!['compact', 'large'].includes(volumetrie)) refuser('VOLUMÉTRIE INCONNUE', String(volumetrie));
  if (tache === 'recette-milestone' && sousAgent) refuser('MODÈLE INDISPONIBLE', 'recette de Milestone : chat 🧪 TEST Sonnet lancé par pilote.mjs, jamais en sous-agent');
  const mf = modeFournisseur(cfg); const ids = idsModeles(cfg), refus = refusActifs(cfg), dispo = sousAgentsDispo(cfg, mf.effectif); // v2.17
  let [p, f] = rolesSelonMode(cfg, mf.effectif, tache, criticite, ...MATRICE[tache][criticite], entree);
  let primaire = ids[p], fallback = ids[f], substitution = null;
  if (sousAgent && !dispo.includes(primaire)) { const s = ids[mf.effectif === 'gpt' ? 'Astra' : (SUBSTITUTS[tache] || 'O')]; substitution = { de: primaire, vers: s }; primaire = s; }
  const remplacants = { [ids.Luna]: [ids.S, ids.O], [ids.Terra]: [ids.Sol, ids.S, ids.O], [ids.F]: [ids.Astra, ids.O], [ids.Sol]: [ids.S, ids.O], [ids.Astra]: [ids.O] }; // v2.13
  if (sousAgent && fallback && !dispo.includes(fallback)) fallback = (remplacants[fallback] || [ids.O, ids.Luna]).find((m) => m && m !== primaire && dispo.includes(m)) || null;
  const garde = (id) => { if (!id) return null; if (entree > 100000 && id === ids.H) return null; if (entree > 272000 && estOpenAI(id)) return null; return id; };
  let choisi = garde(primaire), raison = 'matrice';
  if (!choisi && entree > 100000 && primaire === ids.H) { choisi = garde(sousAgent ? (dispo.includes(ids.Luna) && entree <= 272000 ? ids.Luna : (dispo.includes(ids.S) ? ids.S : ids.O)) : (entree <= 272000 ? ids.Luna : ids.S)); raison = 'garde de volume'; }
  if (choisi && refus.includes(choisi)) { const relais = relaisOpenAI(ids, choisi); const alt = [fallback, relais].find((m) => m && !refus.includes(m) && (!sousAgent || dispo.includes(m)) && !modelesReserves(cfg).includes(m)); choisi = garde(alt); raison = alt && alt === relais && alt !== fallback ? 'refus fournisseur : relais OpenAI' : 'refus fournisseur : alternative'; }
  if (!choisi) refuser('MODÈLE INDISPONIBLE', 'aucun modèle admissible pour ' + tache + ' ' + criticite);
  controlerModele(cfg, choisi, sousAgent);
  const res = { tache, criticite, volumetrie, sous_agent: sousAgent, modele: choisi, catalogue: catalogue(cfg, choisi), fallback: fallback && controlerModeleSilencieux(cfg, fallback, sousAgent), raison, fournisseur: mf.effectif };
  if (substitution) res.substitution = substitution;
  if (tache === 'revue' && sousAgent) res.consigne = 'Sous-agent démarré à neuf. Limite la revue au diff, à la fiche et aux critères de l’issue. ' + lectureProfil;
  else if (sousAgent) res.consigne = lectureProfil;
  if (volumetrie === 'large') {
    const direct = (tache === 'cadrage' && criticite === 'sensible') || tache === 'visuel';
    let lecteur = null;
    if (!direct) {
      lecteur = entree > 100000 ? cfg.modeles.lecteur.au_dela : cfg.modeles.lecteur.jusqu_a_100k;
      if (sousAgent && !dispo.includes(lecteur)) lecteur = ids.O;
      if (refus.includes(lecteur)) lecteur = entree < 272000 ? cfg.modeles.lecteur.fallback : ids.Luna;
    }
    res.lecteur = lecteur; res.executant = choisi; res.budget_resume_tokens = (cfg.contexte || {}).resume_large_max_tokens || 8000;
    if (direct) res.raison += ' ; accès direct au volume (exception §3)';
  }
  return res;
}
function controlerModeleSilencieux(cfg, id, sa) { try { return controlerModele(cfg, id, sa); } catch { return null; } }
export function escalade(cfg, { criticite, essai, nature = 'bug', sousAgent = false }) {
  const ids = idsModeles(cfg); essai = Number(essai);
  if (essai > MAX_ESSAIS) refuser('CIRCUIT-BREAKER', 'plus de ' + MAX_ESSAIS + ' essais : issue ⛔ BLOQUÉ, escalade au responsable (blocages.md)', 4);
  let id;
  if (criticite === 'leger') id = [null, ids.H, ids.S, ids.O][essai];
  else if (essai === 1) id = criticite === 'standard' ? ids.S : ids.O; // v2.7 : Opus dès le 2ᵉ essai en standard
  else if (essai === 2) id = nature === 'bug-subtil' ? ids.Astra : ids.O;
  else id = nature === 'architecture' && cfg.modeles.fable_autorise ? cfg.modeles.recours : ids.Astra;
  const effF = modeFournisseur(cfg).effectif; const dispo = sousAgentsDispo(cfg, effF);
  if (effF === 'gpt') { const g = { [ids.H]: ids.Terra, [ids.S]: ids.Sol, [ids.O]: ids.Astra, [ids.F]: ids.Astra, [cfg.modeles.recours]: ids.Astra }; id = g[id] || id; } // v2.17
  if (sousAgent && !dispo.includes(id)) id = [cfg.modeles.recours, ids.F].includes(id) && dispo.includes(ids.Astra) ? ids.Astra : ids.O; // v2.13 : Fable absent, Astra
  if (refusActifs(cfg).includes(id)) { const r = relaisOpenAI(ids, id); if (r && (!sousAgent || dispo.includes(r))) id = r; }
  controlerModele(cfg, id, sousAgent);
  return { criticite, essai, nature, modele: id, catalogue: catalogue(cfg, id), consigne: essai === 2 && id === ids.O ? 'nouvelle approche et contexte enrichi' : undefined };
}

// ---------- titres, badges, cartes ----------
export function titre(role, projet, objet, etat, campagne = null, canal = 'accueil') {
  role = String(role).toUpperCase(); if (!PASTILLES[role]) refuser('RÔLE INCONNU', role);
  if(role==='PROMPT')return {titre:nomPrompt,dossier:DOSSIERS.PROMPT};
  if (role === 'AIDE') return { titre: canal === 'aide' ? TITRE_AIDE : TITRE_ACCUEIL, dossier: DOSSIERS.AIDE };
  if (role === 'ARCHI') return { titre: TITRE_ARCHI, dossier: DOSSIERS.ARCHI }; // titre fixe, comme AIDE : ni projet ni suffixe d'état
  const pastille = role === 'DEV' && campagne ? PASTILLE_DEV_CAMPAGNE : PASTILLES[role];
  const parts = [pastille + ' ' + role, projet, objet].filter(Boolean); if (etat) parts.push(etat);
  return { titre: parts.join(' · '), dossier: DOSSIERS[role] + (role === 'DEV' ? ' / ' + projet : '') };
}
export function titreCampagne(c) {
  const a = avancement(c); const role = c.mode === 'supervise' ? 'SUP' : 'AUTO';
  let etat = a.pourcent + '%'; const l = issues(c);
  if (c.statut === 'close') etat += ' · ✅'; else if (c.livraison_echec) etat += ' · ⛔ BLOQUÉ'; else if (c.attente_go) etat += ' · ⏸ GO'; else if (l.length && l.filter((i) => i.statut !== 'close').every((i) => i.statut === 'bloquee')) etat += ' · ⛔ BLOQUÉ';
  return titre(role, c.projet, c.id, etat);
}
export function badge(role, id, projet, hote, modele, essai, canal = 'accueil') { return '▸ ' + (role === 'AIDE' ? titre(role, null, null, null, null, canal).titre : (PASTILLES[role] || '') + ' ' + role) + (id ? ' #' + String(id).replace(/^[A-Z]+-/, '') : '') + ' · ' + projet + ' · ' + (hote === 'atelier' ? '☁ atelier' : '💻 local') + ' · ' + modele + (essai ? ' · essai ' + essai + '/' + MAX_ESSAIS : ''); }

// ---------- réglage d'exécution appliqué à chaque tour ----------
export function parametresTour(cfg) {
  const e = cfg.execution || {}; const p = {};
  if (e.approvalPolicy) p.approvalPolicy = e.approvalPolicy;
  if (e.sandbox === 'danger-full-access') p.sandboxPolicy = { type: 'dangerFullAccess' };
  else if (e.sandbox === 'read-only') p.sandboxPolicy = { type: 'readOnly', networkAccess: false };
  return p; // à fusionner dans CHAQUE turn/start (création et reprise)
}

// ---------- campagnes ----------
export function composer(cfg, { nom, projet, ids = [], depuis, mode = 'auto', hoteExecution, hoteLivraison }) {
  if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(nom || '')) refuser('NOM INVALIDE', 'kebab-case attendu');
  if (!['auto', 'supervise'].includes(mode)) refuser('MODE INCONNU', mode);
  return verrou(cfg, () => {
    const f = fichierCampagne(cfg, nom); const c = lireJson(f) || { id: nom, projet, mode, statut: 'brouillon', mandat: '', hote_execution: hoteExecution || 'atelier', hote_livraison: hoteLivraison || (mode === 'supervise' ? 'local' : 'atelier'), contrat_valide: false, items: [] };
    if (c.statut !== 'brouillon') refuser('CAMPAGNE NON BROUILLON', nom + ' est ' + c.statut);
    const items = depuis ? JSON.parse(fs.readFileSync(depuis, 'utf8')) : ids.map((id) => (/^MS-/.test(id) ? { type: 'milestone', linear_id: id, slug: id.toLowerCase(), issues: [] } : { type: 'issue_standalone', linear_id: id }));
    for (const it of items) {
      const norm = (i) => ({ statut: 'en_attente', criticite: 'standard', branche: 'codex/issue-' + i.linear_id, sha_valide: null, sha_reprise: null, branche_reprise: null, attempts: 0, modele_courant: null, blocked_by: [], ...i });
      const x = it.type === 'milestone' ? { statut: 'en_attente', branche_integration: 'codex/ms-' + it.slug, sha_depart: null, ...it, issues: (it.issues || []).map(norm) } : norm({ type: 'issue_standalone', ...it });
      for (const i of x.type === 'milestone' ? x.issues : [x]) { if (!ETATS_ISSUE.includes(i.statut)) refuser('STATUT INCONNU', i.statut); if (!CRITICITES.includes(i.criticite)) refuser('CRITICITÉ INCONNUE', i.criticite); }
      const k = c.items.findIndex((y) => y.linear_id === x.linear_id); if (k >= 0) c.items[k] = x; else c.items.push(x);
    }
    c.maj = new Date().toISOString(); ecrireJson(f, c); return { campagne: nom, statut: c.statut, items: c.items.length, issues: issues(c).length };
  });
}
export function validerContrat(cfg, nom) {
  const f = path.join(dossierCampagnes(cfg), nom + '.contrat.md');
  if (!fs.existsSync(f)) refuser('CONTRAT NON VALIDÉ', 'contrat absent : ' + f);
  return modifierCampagne(cfg, nom, (c) => { preparer411(cfg,c); c.contrat_valide = true; c.contrat = f; return { campagne: nom, contrat_valide: true }; });
}
export function lancer(cfg, nom, mode) {
  return modifierCampagne(cfg, nom, (c) => {
    if (!c.contrat_valide) refuser('CONTRAT NON VALIDÉ', 'lancer refuse une campagne sans contrat validé (cadrage)');
    if (c.statut !== 'brouillon' && c.statut !== 'en_pause') refuser('CAMPAGNE DÉJÀ ' + c.statut.toUpperCase(), nom);
    if (mode) c.mode = mode; c.statut = 'en_cours'; c.lancee_le ||= new Date().toISOString();
    return { campagne: nom, statut: c.statut, mode: c.mode, ...titreCampagne(c) };
  });
}
export function changerStatutCampagne(cfg, nom, statut) { if (!ETATS_CAMPAGNE.includes(statut)) refuser('STATUT INCONNU', statut); return modifierCampagne(cfg, nom, (c) => { if(statut==='close'){
    try{const r=clore(cfg,c,issues(c));return {campagne:nom,statut,...r}}
    catch(e){refuser('CLÔTURE PRÉMATURÉE',e.message,5)}
  }
  c.statut=statut;delete c.cloture_le;return {campagne:nom,statut}; }); }
// v3.6.1 : la clôture d’une campagne range son chat tout de suite (archivage immédiat si le chat est au repos, sinon au prochain réveil, sans délai).
export async function cloturerCampagne(cfg, nom) {
  const r = changerStatutCampagne(cfg, nom, 'close'); let archivage = [];
  if(r.deja)return {...r,cloture_le:lireCampagne(cfg,nom).cloture_le,archivage};
  try { const { connecter } = await import('./appserver.mjs'); const s = await connecter(avecMode(cfg)); try { archivage = (await archiverTermines(cfg, s)).filter((x) => x.motif?.includes('campagne ' + nom + ' ')); } finally { s?.fermer(); } }
  catch (e) { archivage = [{ action: 'archivage différé au prochain réveil', erreur: e.message }]; }
  return { ...r, cloture_le: lireCampagne(cfg, nom).cloture_le, archivage, regle: 'chat de campagne archivé dès la clôture : tout de suite s’il est au repos, sinon au prochain réveil (10 min)' };
}
export function verifierPreuveRecette(id, preuve) {
  if (!preuve || !fs.existsSync(preuve)) refuser('PREUVE DE RECETTE ABSENTE', 'clôture de ' + id + ' : fournir pilote.mjs statut <campagne> ' + id + ' close <matrice.json>, matrice de couverture de la fiche (voir references/test.md)', 5);
  const m = lireJson(preuve, null);
  if (!m || m.issue !== id || !Array.isArray(m.criteres) || !m.criteres.length) refuser('PREUVE DE RECETTE INVALIDE', preuve + ' : attendu { issue: "' + id + '", criteres: [ { critere, controle, resultat, preuve } ] }', 5);
  const fautes = m.criteres.filter((k) => !k.critere || !k.controle || !(k.resultat === 'ok' || (k.resultat === 'non_applicable' && String(k.justification || '').length >= 15)));
  if (fautes.length) refuser('RECETTE INCOMPLÈTE', fautes.length + ' critère(s) de ' + id + ' sans contrôle réussi ou sans justification : ' + fautes.map((k) => k.critere || '?').slice(0, 5).join(' | '), 5);
  return m.criteres.length;
}
export function verifierPreuveAutonome(id, preuve) {
  if (!preuve || !fs.existsSync(preuve) || !fs.statSync(preuve).isFile()) refuser('PREUVE ABSENTE', 'Clôture de ' + id + ' : fournir un compte rendu de vérification lisible.', 5);
  const contenu = fs.readFileSync(preuve, 'utf8').trim();
  if (contenu.length < 15) refuser('PREUVE INSUFFISANTE', 'Le compte rendu doit préciser les vérifications et leur résultat.', 5);
  return 1;
}
export function statutIssue(cfg, nom, id, statut, preuve, { attend = null, quoi = null, rappel, sansFusion = null, irreversible = null } = {}) {
  if (attend === 'responsable') attend = 'paul'; // format du registre existant
  nom = redirigerCampagne(cfg, nom, id);
  if (['revue','recette','fusionnee','close'].includes(statut)) verifierActualite(cfg,nom,id);
  if (!ETATS_ISSUE.includes(statut)) refuser('STATUT INCONNU', statut + ' (liste fermée : ' + ETATS_ISSUE.join(', ') + ')');
  if (attend || rappel !== undefined) verifierArret(statut, attend, quoi, rappel);
  if (attend === 'paul' && cfg.workflow_autonome !== true) verifierCadreur(cfg, nom, id, irreversible); // v2.9
  if (statut === 'close') { const c0 = lireCampagne(cfg, nom); const i0 = issues(c0).find((x) => x.linear_id === id); if (i0?.empile_sur?.length) { const st0 = statutsAvecSoeurs(cfg, c0); const att = i0.empile_sur.filter((d) => !['close', 'fusionnee'].includes(st0[d])); if (att.length) refuser('CLÔTURE PRÉMATURÉE', id + ' est empilée sur ' + att.join(', ') + ' : clôture après leur fusion ou clôture, puis pilote.mjs desempiler'); } if (i0) { const fu = verifierFusion(cfg, c0, i0, { sansFusion }); if (fu.motif && sansFusion) decision(cfg, nom, id, 'Clôture sans fusion (v2.8.4) : ' + fu.motif); } } // v2.8-2.8.4
  const avant411=statut==='close'?lireCampagne(cfg,nom):null
  const hash411=avant411&&(cfg.conduite411?.preuves||avant411.fin411)&&preuve&&fs.existsSync(preuve)&&fs.statSync(preuve).isFile()&&fs.statSync(preuve).size<=16777216?empreinte(fs.readFileSync(preuve)):null
  const nbCriteres = statut === 'close' ? (cfg.workflow_autonome === true ? verifierPreuveAutonome(id, preuve) : verifierPreuveRecette(id, preuve)) : 0;
  let favLevee = false; const res = modifierCampagne(cfg, nom, (c) => { const i = trouverIssue(c, id); const avant = i.statut; if (i.revue_favorable && avant !== statut && ['en_cours', 'bloquee', 'en_attente', 'preflight'].includes(statut)) { delete i.revue_favorable; favLevee = true; } if (statut === 'close' && i.empile_sur?.length) { const st0 = statutsAvecSoeurs(cfg, c); const att = i.empile_sur.filter((d) => !['close', 'fusionnee'].includes(st0[d])); if (att.length) refuser('CLÔTURE PRÉMATURÉE', id + ' est empilée sur ' + att.join(', ') + ' : clôture après leur fusion ou clôture, puis pilote.mjs desempiler'); } i.statut = statut; if (i.poste === 'retour') { delete i.poste; delete i.poste_tache; delete i.poste_resultat; delete i.poste_retour; } if (statut === 'close') { if(c.statut==='en_pause'||c.maj!==avant411.maj||JSON.stringify(issues(avant411).find(x=>x.linear_id===id)?.sha_valide)!==JSON.stringify(i.sha_valide))refuser('CLÔTURE PRÉMATURÉE','Campagne en pause ou révision modifiée')
    controleCloture(cfg,nom,id,i.sha_valide||c.fin411?.version)
    const exigences=cfg.conduite411?.missions?.[nom]?.qualite?.[id]
    if(exigences){
      const matrice=lireJson(preuve,null)
      const qualite=qualite411({...exigences,suivi:true,version:i.sha_valide||c.fin411?.version},matrice?.observations||[])
      if(!qualite.accepte)refuser('RECETTE INCOMPLÈTE','Contrôles obligatoires manquants')
      i.qualite411=qualite
    }
    garder(cfg,c,i,preuve,hash411)
    i.close_le = new Date().toISOString(); i.preuve_recette = path.resolve(preuve); i.criteres_couverts = nbCriteres; } else if (statut !== 'fusionnee') { delete i.close_le; delete i.preuve_recette; if(i.preuve411){(i.historique411??=[]).push(i.preuve411);delete i.preuve411;} }
    if (attend) i.arret = creerArret(attend, quoi, rappel, irreversible); else if (avant !== statut) delete i.arret; // un changement de statut sans --attend lève l'arrêt (v2.6)
    const fin=statut==='close'&&c.fin411?bilan(cfg,c,issues(c)):null
    return { campagne: nom, issue: id, statut, avant,...(fin?{fin}:{}), ...(i.arret ? { arret: i.arret } : {}), ...avancement(c) }; });
  noterTransition(cfg,nom,res)
  if ((['recette', 'fusionnee'].includes(res.avant) || favLevee) && ['en_cours', 'bloquee', 'en_attente', 'preflight'].includes(statut)) { const d = desempilerEnfants(cfg, nom, id, 'la dépendance ' + id + ' repasse en ' + statut); if (d.length) res.desempilees = d; } // v2.8
  return res;
}
export function essai(cfg, nom, id, resultat, retour) {
  return modifierCampagne(cfg, nom, (c) => {
    const i = trouverIssue(c, id);
    if(resultat==='reprise'){
      const d=cfg.conduite411?.reprises?.[nom]?.[id]
      const m=cfg.conduite411?.mandats?.[nom]
      if(!d?.cause||!d.methode||!d.decision||!d.ancienne||d.methode===d.ancienne||i.attempts<MAX_ESSAIS||
        i.statut!=='bloquee'||c.statut!=='en_cours'||i.cycles411?.some(x=>x.decision===d.decision)||
        !droit411(m,{...d,action:'reprendre',cible:nom,profil:cfg.profil_id||'courant'}).autorise)
        refuser('REPRISE REFUSÉE','Diagnostic, nouvelle méthode et décision du responsable requis')
      ;(i.cycles411??=[]).push({decision:d.decision,essais:i.attempts,le:new Date().toISOString()})
      i.attempts=0;i.statut='en_attente'
      return {issue:id,cycles:i.cycles411.length,statut:i.statut}
    }
    if (resultat === 'succes') return { issue: id, attempts: i.attempts };
    if (resultat !== 'echec') refuser('RÉSULTAT INCONNU', resultat);
    if(retour===true)refuser('RETOUR INVALIDE','Identifiant requis')
    if(retour){
      const cle=empreinte(String(retour))
      if(i.attempts>=MAX_ESSAIS||i.retours411?.includes(cle))return {issue:id,attempts:i.attempts,doublon:true}
      ;(i.retours411??=[]).push(cle)
    }
    if(i.attempts>=MAX_ESSAIS)return {issue:id,attempts:i.attempts,statut:'bloquee',responsable:'CADRE'}
    i.attempts = (i.attempts || 0) + 1;
    if (i.attempts >= MAX_ESSAIS) { i.statut = 'bloquee'; return { issue: id, attempts: i.attempts, statut: 'bloquee', responsable:'CADRE', message:'CIRCUIT-BREAKER : diagnostic requis avec CADRE' }; }
    return { issue: id, attempts: i.attempts, prochain_essai: i.attempts + 1 };
  });
}
export function reprise(cfg, nom, id, sha, branche) { return modifierCampagne(cfg, nom, (c) => { const i = trouverIssue(c, id); i.sha_reprise = sha; i.branche_reprise = branche; return { issue: id, sha_reprise: sha, branche_reprise: branche }; }); }
// Limites d'admission en clair : message de reprise, digest et contexte (v2.4.3).
export function limitesTexte(cfg) { const a = cfg.admission || {}; return 'Limites d\'admission actuelles sur cet hôte (poste.local.json) : ' + (a.dev_max || 4) + ' développements actifs et ' + (a.lourdes_max || 1) + ' charges lourdes par campagne' + (a.lourdes_max_hote ? ', ' + a.lourdes_max_hote + ' sur l\'hôte' : '') + '. Elles priment sur les chiffres de ta consigne initiale et sur toute décision antérieure du journal ; une place libre sous ces limites s\'utilise sans attendre. Admission différée tant que l\'attente CPU dépasse ' + (a.garde_cpu_pct ?? 40) + ' % sur 60 s (pilote.mjs le refuse lui-même).'; }
// Ligne GLOBAL inscrite par 🏛 ARCHI dans le journal de chaque campagne en cours, après un GO du responsable (archi.md).
export function decisionGlobale(cfg, texte) { if (!String(texte || '').trim()) refuser('TEXTE ABSENT', 'usage : pilote.mjs decision-globale <texte> | --texte-stdin'); const toutes = listerCampagnes(cfg); const enCours = toutes.filter((c) => c.statut === 'en_cours').map((c) => c.id); const ignorees = toutes.filter((c) => c.statut !== 'en_cours').map((c) => c.id);
  for (const n of enCours) decision(cfg, n, 'GLOBAL', texte); return { inscrit: enCours, ignorees, resume: 'inscrit dans : ' + (enCours.join(', ') || 'aucune') + ' ; ignorées (pas en cours) : ' + (ignorees.join(', ') || 'aucune') }; }
// v2.21 : une revue favorable inscrite suffit pour empiler les issues dépendantes, sans attendre le statut recette.
export function verdictRevue(texte) { const s = String(texte || '').trim(); const m = s.match(/^(?:revue\s*:?\s*)?([dD][éeÉE]favorable|favorable)\b/i); if (!m) return null; const sha = (s.match(/\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/i) || [])[0] || null; return { verdict: /^d/i.test(m[1]) ? 'defavorable' : 'favorable', sha }; }
export function marquerRevue(cfg, nom, id, verdict, sha = null) {
  if (String(verdict).toLowerCase()==='favorable') verifierActualite(cfg,nom,id);
  if (!['favorable', 'defavorable'].includes(verdict)) refuser('VERDICT INCONNU', 'favorable ou defavorable (reçu : ' + verdict + ')');
  nom = redirigerCampagne(cfg, nom, id); let avait = false;
  const r = modifierCampagne(cfg, nom, (c) => { const i = trouverIssue(c, id); if (!ACTIFS_ISSUE.includes(i.statut)) refuser('REVUE HORS STATUT', id + ' est ' + i.statut + ' : un verdict de revue ne s’inscrit que sur une issue active'); avait = !!i.revue_favorable; if (verdict === 'favorable') i.revue_favorable = { le: new Date().toISOString(), ...(sha && sha !== true ? { sha: String(sha).slice(0, 40) } : {}) }; else delete i.revue_favorable; return { campagne: nom, issue: id, statut: i.statut, revue: verdict, ...(i.revue_favorable?.sha ? { sha: i.revue_favorable.sha } : {}) }; });
  if (verdict === 'defavorable' && avait && r.statut !== 'recette') { const d = desempilerEnfants(cfg, nom, id, 'revue défavorable de ' + id); if (d.length) r.desempilees = d; }
  return r;
}
export function revueIssue(cfg, nom, id, verdict, { sha = null } = {}) { const r = marquerRevue(cfg, nom, id, verdict, sha); decision(cfg, r.campagne, id, 'v2.21 : revue ' + verdict + ' inscrite' + (r.sha ? ' (SHA ' + r.sha + ')' : '') + (verdict === 'favorable' ? ' ; les issues qui en dépendent deviennent admissibles par empilement' : '')); return r; }
export function decision(cfg, nom, id, texte) { if (!id || id === true || !net(texte)) refuser('DÉCISION VIDE', 'usage : decision <campagne> <ID|GLOBAL> <texte> (reçu : ' + (id === undefined || id === true ? 'aucun identifiant' : id + ' sans texte') + ')'); nom = redirigerCampagne(cfg, nom, id); // v2.8.5 : plus de ligne « undefined » au journal
 lireCampagne(cfg, nom); const f = path.join(dossierCampagnes(cfg), nom + '.decisions.md'); fs.appendFileSync(f, '- ' + new Date().toISOString() + ' · ' + id + ' · ' + texte.replace(/\s+/g, ' ') + '\n'); const rv = id !== 'GLOBAL' ? verdictRevue(texte) : null; if (rv) { try { return { journal: f, revue: marquerRevue(cfg, nom, id, rv.verdict, rv.sha) }; } catch {} } return { journal: f }; } // v2.21 : une décision FAVORABLE ou DÉFAVORABLE inscrit le verdict
export function consigneAutonome(cfg, c) {
  return lectureProfil + ' ' + sessionHumainePoste + ' Mode autonome : travaille dans le périmètre du contrat. Choisis des tests et une revue proportionnés. Le routeur pilote.mjs modele fournit le modèle de chaque tâche. Ne supprime ni ne modifie les routes et contrats existants : ajoute une route ou un contrat distinct si nécessaire. Protège les données et les secrets. Vérifie le candidat et sa base avant toute fusion autorisée. Mets à jour le suivi prévu au mandat. '
    + (livraisonReservee(cfg, c) ? regleLivraisonManuelle(c) : 'Livre uniquement si le mandat et la politique locale autorisent explicitement une cible configurée. Pour une application rattachée, utilise exclusivement le déployeur : deployer livrer <application> <environnement> --sha <SHA40>. Vérifie ensuite la version servie. La production est toujours refusée par le pilote.')
    + ' Termine avec la ligne d’état.';
}
export function contexte(cfg, nom) {
  const c = lireCampagne(cfg, nom); const l = issues(c); const par = {};
  const voieC = !!c.voie_recette?.chat; const retC = retenues(cfg, c); const trierRet = (x) => [...x].sort((a, b) => (retC[b.linear_id] || 0) - (retC[a.linear_id] || 0)); const stC = statutsAvecSoeurs(cfg, c); const critC = chaineCritique(cfg, c); // v2.7-2.8
  for (const i of l) (par[i.statut] ||= []).push(i.linear_id + (i.sha_reprise ? '@reprise:' + i.sha_reprise.slice(0, 8) : '') + (i.attempts ? ' essais:' + i.attempts : ''));
  return { campagne: c.id, projet: c.projet, mode: c.mode, statut: c.statut, signalements: signalementsLivraison(cfg, c), hote_execution: c.hote_execution, ...avancement(c), par_statut: par, a_qualifier: l.filter((i) => i.statut === 'bloquee' && !i.arret && !i.poste_exclu).map((i) => i.linear_id), admission: { dev_max: cfg.admission?.dev_max || 4, ouvertes_max: ouvertesMax(cfg), en_attente_exterieure: l.filter((i) => ACTIFS_ISSUE.includes(i.statut) && attendDehors(i)).map((i) => i.linear_id + ' (' + i.arret.attend + ')'), lourdes_max: cfg.admission?.lourdes_max || 1, ...(cfg.admission?.lourdes_max_hote ? { lourdes_max_hote: cfg.admission.lourdes_max_hote } : {}), regle: limitesTexte(cfg) }, a_relancer: trierRet(l.filter((i) => ACTIFS_ISSUE.includes(i.statut) && !auPoste(i) && !(voieC && i.statut === 'recette'))).map((i) => i.linear_id), voie_recette: voieC ? c.voie_recette.chat : null, chaine_critique: critC, admissibles: l.filter((i) => i.statut === 'en_attente' && !i.poste_exclu).map((i) => [i, admissibilite(cfg, c, i, stC)]).filter(([, a]) => a.ok).map(([i, a]) => i.linear_id + (a.empile ? ' (empilée sur ' + a.empile.sur.join(', ') + ')' : '')), a_rebaser: l.filter((i) => i.statut !== 'close' && i.empile_sur?.length && i.empile_sur.every((d) => ['close', 'fusionnee'].includes(stC[d]))).map((i) => i.linear_id), exclues_poste: l.filter((i) => i.poste_exclu && i.statut !== 'close').map((i) => i.linear_id + ' : ' + i.poste_exclu), poste_a_debloquer: l.filter((i) => aDebloquerPoste(cfg, i)).map((i) => i.linear_id + ' : ' + i.poste_env_echecs + ' échecs d’environnement (' + (i.poste_env_cause || 'voir le retour') + ')'), au_poste: l.filter(auPoste).map((i) => i.linear_id + ' (' + i.poste + ')'), retours_poste: l.filter((i) => i.poste === 'retour').map((i) => ({ issue: i.linear_id, resultat: i.poste_resultat, retour: i.poste_retour })), ligne_etat: ligneEtat(cfg, nom).ligne, a_recetter: voieC ? [] : trierRet(l.filter((i) => i.statut === 'fusionnee')).map((i) => i.linear_id), retient: Object.fromEntries(Object.entries(retC).filter(([, n]) => n > 0)), consigne: cfg.workflow_autonome === true ? consigneAutonome(cfg, c) : (livraisonReservee(cfg, c) ? regleLivraisonManuelle(c) + ' ' : '') + lectureProfil + ' ' + limitesTexte(cfg) + ' ' + reglePoste(cfg) + ' Sous-agents (v2.13) : passe à spawn_agent le champ catalogue de pilote.mjs modele (ex. ' + catalogue(cfg, idsModeles(cfg).S) + '), jamais le nom court ; disponibles en sous-agent : ' + sousAgentsDispo(cfg).map((m) => catalogue(cfg, m)).join(', ') + '. Garde de boucle (v2.17) : demande le modèle de chaque sous-agent par pilote.mjs modele <tâche> <criticité> compact ' + c.id + ' --sous-agent --issue <ID> ; au 3ᵉ sous-agent de même tâche démarré à neuf sur une issue en 12 h, il répond CADREUR REQUIS : lance alors le cadreur de déblocage au lieu d’un nouvel essai. Si spawn_agent refuse un modèle de cette liste, signale-le à ARCHI au journal (pilote.mjs decision) au lieu de changer de modèle en silence. Aucun agent concurrent : relancer seulement les issues listées dans a_relancer, depuis leur fiche. Les issues de a_relancer sont déjà admises et gardent leur place : vérifie chaque propriétaire et sa fiche, reprends uniquement après arrêt confirmé (sous-agent dev, revue ou recette selon son statut), sans attendre de place libre ; des places toutes occupées n’empêchent que les nouvelles admissions. Une passe qui ne relance rien alors que a_relancer n’est pas vide est une erreur. Ensuite, chaque issue de a_recetter reçoit sa recette propre (critères de sa fiche, charge lourde), puis passe à close si elle réussit. Une issue de au_poste attend le poste Windows : ne la relance pas. Chaque retour de retours_poste : lis retour.md et les preuves ; si environnement, diagnostique, vérifie un changement et indique --changement au redépôt ; ne relance jamais une session précédente encore active ; réutilise les preuves valides selon test.md ; tout changement de statut solde le retour. Une issue de exclues_poste attend le responsable (motif indiqué) : ne la redépose pas au poste et ne l’admets pas. Une issue de poste_a_debloquer attend une action du responsable sur le poste : ne la redépose pas (pilote.mjs le refuse). Quand tu arrêtes une issue (bloquee, ou revue/recette qui attend autre chose que ton travail), dis qui la débloque : pilote.mjs statut <campagne> <ID> <statut> --attend responsable|agents|poste|env --quoi "<cause courte ; pour le responsable : l’action exacte et la réponse proposée>", ou pilote.mjs arret <campagne> <ID> --attend … --quoi … sans changer le statut ; qualifie aussi chaque issue de a_qualifier. $dev point en dépend (point.md). Avant de passer une issue en bloquee (hors action irréversible), cherche une solution ou une décision avec un cadreur : node ' + RACINE + '/scripts/pilote.mjs lancer cadrage deblocage-<ID> --depuis-role AUTO --projet <projet> --nouveau --fiche-stdin (fiche de 15 lignes : blocage, essais, options ; le cadreur conclut par pilote.mjs decision <campagne> <ID> "Conclusion du cadreur : … ; réservé au responsable : oui|non") ; dans les limites du mandat validé, le cadreur propose une décision et, si autorisé, publie une issue corrective (pilote.mjs campagne ajouter) et écrit sa conclusion au journal ; l’issue reste en_attente (pilote.mjs arret … --attend agents --quoi "cadrage de déblocage") et ne passe bloquee --attend responsable que si le cadreur conclut à un motif réservé au responsable, avec sa réponse proposée. v2.9 : --attend responsable est refusé sans cette conclusion (CADREUR REQUIS) ; motif réservé au responsable d’emblée (action irréversible ou root, secret à fournir, hors mandat) : --reserve "<motif>". Ne demande jamais une décision au responsable dans ton texte : seule la ligne d’état lui parle. Une issue qui attend le responsable, le poste ou l’environnement ne compte plus dans tes places : continue d’admettre tant que dev_max et ouvertes_max le permettent. Si la campagne ne bouge plus pendant 2 h, le réveil lance lui-même les cadreurs. v2.11 : une action réservée au responsable que conclut un cadreur (root dans atelier : root-atelier ; CLI du déployeur sur le serveur : serveur-cli ; livraison sous GO ou mandat anticipé : livraison) se demande par pilote.mjs executant demander <campagne> <type> --issue <ID> (…) ; l’exécutant de l’hôte la traite en 5 min, même poste éteint, et inscrit le résultat au journal (pilote.mjs executant etat <campagne>). Ne la mets pas --attend responsable : dépose toujours la demande d’abord (v2.14.1) ; seul un refus « aucun mandat » de l’exécutant justifie --attend responsable. a_relancer et a_recetter sont triés : les premières issues débloquent le plus d’issues (retient), traite-les d’abord. Admission empilée (v2.8, v2.21) : une issue dont les dépendances ont une revue favorable inscrite ou sont en recette est admissible (liste admissibles) ; dès qu’une revue est favorable, inscris-la aussitôt par pilote.mjs revue <campagne> <ID> favorable --sha <SHA> (une décision qui commence par FAVORABLE l’inscrit aussi, DÉFAVORABLE la retire), sans attendre la recette ; pilote.mjs ouvrir la fait partir de la branche de sa dépendance (champ empilement) ; sa PR vise cette branche et ne fusionne qu’après la clôture de la dépendance. Issues de a_rebaser : dépendance fusionnée, rebase leur branche sur la cible, rétablis la PR vers la cible, puis pilote.mjs desempiler <campagne> <ID>. Traite d’abord chaine_critique. Bloc d’état (v2.10, v2.21.1) : chaque message final se termine par la sortie de pilote.mjs ligne-etat <campagne> --texte, recopiée à l’identique en texte normal (ni bloc de code, ni balise <pre>). Charges lourdes : pilote.mjs lourde <campagne> --issue <ID> -- <commande> (la file sert d’abord les issues qui en débloquent le plus).' + (voieC ? ' Voie de recette dédiée (v2.7) : quand le code d’une issue est fait et sa revue favorable, passe-la en recette (pilote.mjs statut <campagne> <ID> recette) sans jouer la recette toi-même ; les issues en recette ou fusionnées appartiennent à la voie (chat 🧪 TEST), qui les clôt ou te les renvoie en en_cours avec la cause au journal ; elles ne comptent pas dans tes places.' : '') };
}
export function digest(cfg, nom) {
  const c = lireCampagne(cfg, nom); const l = issues(c); const depuis = Date.now() - 86400000;
  const j = path.join(dossierCampagnes(cfg), nom + '.decisions.md');
  const dec = fs.existsSync(j) ? fs.readFileSync(j, 'utf8').split('\n').filter((x) => x && Date.parse(x.slice(2, 26)) > depuis) : [];
  return { campagne: nom, ...avancement(c), closes_24h: l.filter((i) => i.close_le && Date.parse(i.close_le) > depuis).map((i) => i.linear_id), bloquees: l.filter((i) => i.statut === 'bloquee').map((i) => i.linear_id), ligne_etat: ligneEtat(cfg, nom).ligne, signalements: [...signalementsLivraison(cfg, c), ...signalementsPoste(cfg, c), ...ligneMenage(cfg), ...l.flatMap((i) => i.signalements || []), ...[...new Set(l.map((i) => i.projet || c.projet))].filter((p) => carteSquelette(cfg, p)).map((p) => 'carte ' + p + ' encore à l\'état de squelette (utilisable)')], decisions_24h: dec, chats_archives_24h: chatsArchives24h(cfg), modele: router(cfg, { tache: 'digest', criticite: 'leger', sousAgent: true }).modele, lignes_max: 15 };
}

// ---------- préflight, comptes ----------
function git(cwd, ...a) { const r = spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8', windowsHide: true }); return { code: r.status ?? 1, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() }; }

// Validation humaine rattachée à la version et à la base, sans effectuer de fusion.
export function presenterLocal(cfg, nom, { dossier, branche, lancer: instructions } = {}) {
  if (!dossier || !path.isAbsolute(dossier) || !branche || !net(instructions)) refuser('PRÉSENTATION INCOMPLÈTE', 'Fournir --dossier absolu, --branche et --lancer pour la version locale.');
  const c = lireCampagne(cfg, nom); const principal = cfg.projets?.[c.projet]?.branche_principale || 'main';
  const tete = git(dossier, 'rev-parse', '--verify', 'HEAD'); const ref = git(dossier, 'rev-parse', '--verify', 'refs/heads/' + branche); const base = git(dossier, 'rev-parse', '--verify', 'refs/remotes/origin/' + principal); const etat = git(dossier, 'status', '--porcelain');
  if (branche === principal || tete.code || ref.code || base.code || tete.out !== ref.out || !/^[0-9a-f]{40}$/.test(tete.out) || etat.code || etat.out) refuser('VERSION NON FIGÉE', 'Le worktree doit être propre, à la tête d’une branche candidate distincte de la branche principale, avec sa référence distante disponible.');
  return modifierCampagne(cfg, nom, (x) => { x.validation_locale = { sha: tete.out, branche, base_sha: base.out, branche_principale: principal, dossier, instructions: net(instructions), presente_le: new Date().toISOString(), go: null }; return { campagne: nom, ...x.validation_locale, action: cfg.workflow_autonome === true ? 'Version figée ; le GO de campagne couvre la fusion après contrôles, hors déploiement.' : 'le responsable teste localement puis donne son GO sur ce SHA.' }; });
}
export function validerLocal(cfg, nom, sha) {
  return modifierCampagne(cfg, nom, (c) => { const v = c.validation_locale; if (!v || !/^[0-9a-f]{40}$/.test(String(sha)) || sha !== v.sha) refuser('SHA NON PRÉSENTÉ', 'Le GO explicite du responsable doit viser exactement le SHA présenté.'); const h = git(v.dossier, 'rev-parse', '--verify', 'refs/heads/' + v.branche); const b = git(v.dossier, 'rev-parse', '--verify', 'refs/remotes/origin/' + v.branche_principale); const w = git(v.dossier, 'status', '--porcelain'); if (h.code || h.out !== v.sha || b.code || b.out !== v.base_sha || w.code || w.out) refuser('VERSION MODIFIÉE', 'Candidat, base ou worktree modifié : présenter et tester une nouvelle version.'); v.go = { sha, le: new Date().toISOString() }; return { campagne: nom, sha, go: v.go, rappel: 'Enregistrer uniquement après le GO explicite du responsable ; aucun déploiement.' }; });
}
export function verifierValidationLocale(cfg, nom) {
  const c = lireCampagne(cfg, nom); const v = c.validation_locale; const autonome = cfg.workflow_autonome === true && c.statut === 'en_cours' && c.contrat_valide === true && cfg.projets?.[c.projet]?.main_deploie === false;
  if (cfg.workflow_autonome === true && cfg.projets?.[c.projet]?.main_deploie === true) refuser('DÉPLOIEMENT MANUEL', 'Cette fusion déclenche un déploiement réservé au responsable.');
  if (!v || (!autonome && (!v.go || v.go.sha !== v.sha))) refuser('GO LOCAL ABSENT', 'Aucune validation locale ni autorisation de campagne applicable ; une fusion qui déclenche un déploiement reste réservée au responsable.');
  const h = git(v.dossier, 'rev-parse', '--verify', 'refs/heads/' + v.branche); const b = git(v.dossier, 'rev-parse', '--verify', 'refs/remotes/origin/' + v.branche_principale); const w = git(v.dossier, 'status', '--porcelain'); if (h.code || h.out !== v.sha || b.code || b.out !== v.base_sha || w.code || w.out) refuser('VERSION MODIFIÉE', 'Candidat, base ou worktree modifié : requalifier les preuves avant fusion.');
  return { campagne: nom, sha: v.sha, branche: v.branche, cible: v.branche_principale, autorisee: true, autorisation: autonome ? 'GO de lancement de la campagne' : 'GO local', rappel: 'Vérifier aussi les refs distantes immédiatement avant fusion ; le responsable garde les déploiements à sa main.' };
}
function lireEnv(f) { const o = {}; if (!fs.existsSync(f)) return o; for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) { const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (m) o[m[1]] = m[2]; } return o; }
// ---------- fiche d'issue : mentions de modèle, nature du livrable ----------
const ALIAS_MODELES = [[/\bfable\s*5[.,]2\b|claude-fable-5-2/i, 'claude-fable-5-2'], [/\bfable\s*5[.,]1\b|claude-fable-5-1/i, 'claude-fable-5-1'], [/\bfable\b(?!\s*5)/i, 'claude-fable'],
  [/\bopus\b|claude-opus/i, 'claude-opus-5-6'], [/\bsonnet\b|claude-sonnet/i, 'claude-sonnet-5-6'], [/\bhaiku\b|claude-haiku/i, 'claude-haiku-5-5'],
  [/gpt-6\.3-astra|\bastra\b/i, 'gpt-6.3-astra'], [/gpt-6\.2-sol\b/i, 'gpt-6.2-sol'], [/gpt-6-luna|\bluna\b/i, 'gpt-6-luna'], [/gpt-6\.1-terra|\bterra\b/i, 'gpt-6.1-terra'], [/\bgpt-\d[\w.-]*/i, 'gpt']];
export function mentionsModele(cfg, texte) {
  const vus = new Set(); const res = [];
  for (const [re, id] of ALIAS_MODELES) { if (re.test(texte || '') && !vus.has(id)) { vus.add(id); res.push({ modele: id, reserve_paul: modelesReserves(cfg).includes(id) }); } }
  return res.filter((m) => !(m.modele === 'claude-fable' && (vus.has('claude-fable-5-1') || vus.has('claude-fable-5-2'))));
}
export const signalementModele = (id, m) => id + ' : la fiche nomme ' + m.modele + ', mention ignorée (une issue ne nomme jamais de modèle ; le routeur choisit)' + (m.reserve_paul ? ' — réservé au responsable : à lancer à la main si le responsable le souhaite' : '');
export function natureFiche(texte) {
  const t = texte || '';
  const sansCode = /recette d[ée]veloppeur[\s\S]{0,120}sans objet/i.test(t) && /aucun code\b(?! de\b| du\b| des\b| d’| d')|aucune r[ée]alisation applicative|sans modification de d[ée]p[ôo]t/i.test(t);
  const citeCode = /`[^`\s]+\.(ts|tsx|mjs|cjs|js|vue|cs|py|sql|sh|ps1)`|surface\(?s?\)? d.ex[ée]cution\s*:\s*(backend|frontend|infrastructure)/i.test(t); // v2.20.3 : une fiche qui cite du code reste du code
  return sansCode && !citeCode ? 'livrable' : 'code';
}
function dossierLivrables(projet, id) {
  const pj = path.join(projet.chemin, 'PROJECT.md'); const m = fs.existsSync(pj) && fs.readFileSync(pj, 'utf8').match(/^[>*\s-]*\**Livrables\**\s*:\s*`?([^`\n]+)`?/mi);
  return m ? path.resolve(projet.chemin, m[1].trim().replace('<ID>', id)) : path.join(projet.chemin, 'livrables', id);
}
// ---------- lecture de la fiche Linear par sous-agent (toujours, sans réglage) ----------
export function lireFiche(cfg, id, { maxAgeMin = 10 } = {}) {
  const f = path.join(cfg.etat, 'fiches', id + '.md');
  if (fs.existsSync(f) && (Date.now() - fs.statSync(f).mtimeMs) < maxAgeMin * 60000) return { texte: fs.readFileSync(f, 'utf8'), source: 'cache' };
  if (!cfg.codexExecutable) return { texte: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', source: fs.existsSync(f) ? 'cache ancien' : null };
  const sortie = f + '.' + process.pid + '.tmp'; fs.mkdirSync(path.dirname(f), { recursive: true });
  const consigne = lectureProfil + '\n\n' + 'Avec l outil Linear, lis l issue ' + id + ' et recopie mot pour mot son titre (première ligne, préfixée par « # ») puis sa description complète, sans rien ajouter ni commenter. Si tu n as pas d outil Linear ou si l issue est introuvable, réponds seulement : FICHE INDISPONIBLE';
  const modele = catalogue(cfg, cfg.modeles.ouvrier?.[1] || 'gpt-6-luna');
  const r = spawnSync(cfg.codexExecutable, ['exec', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only', '-m', modele, '-C', os.tmpdir(), '-o', sortie], { input: consigne, encoding: 'utf8', windowsHide: true, timeout: 3 * 60000 });
  const texte = fs.existsSync(sortie) ? fs.readFileSync(sortie, 'utf8').trim() : ''; fs.rmSync(sortie, { force: true });
  if (r.status === 0 && texte && !/^FICHE INDISPONIBLE/.test(texte)) { fs.writeFileSync(f, texte + '\n'); return { texte, source: 'linear' }; }
  return { texte: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', source: fs.existsSync(f) ? 'cache ancien' : null };
}
// ---------- complétion de la carte en arrière-plan ----------
export const carteSquelette = (cfg, nomProjet) => { const f = path.join(cfg.etat, 'carte', nomProjet + '.md'); return fs.existsSync(f) && /^Statut : squelette/m.test(fs.readFileSync(f, 'utf8')); };
export function lancerAgentCarte(cfg, nomProjet) {
  if (!cfg.codexExecutable) return null;
  const conf = process.env.PILOTE_CONFIG || path.join(RACINE, 'poste.local.json');
  const enfant = spawn(process.execPath, [path.join(RACINE, 'scripts', 'carte-agent.mjs'), conf, nomProjet], { detached: true, stdio: 'ignore', windowsHide: true });
  enfant.unref(); return enfant.pid;
}

// ---------- carte de dépôt : générée sur place si absente ----------
export function genererCarte(cfg, nomProjet, projet) {
  const f = path.join(cfg.etat, 'carte', nomProjet + '.md'); fs.mkdirSync(path.dirname(f), { recursive: true });
  const fichiers = git(projet.chemin, 'ls-files').out.split('\n').filter(Boolean); const parDossier = {};
  for (const x of fichiers) { const d = x.includes('/') ? x.split('/')[0] + '/' : '(racine)'; parDossier[d] = (parDossier[d] || 0) + 1; }
  const lire = (n) => { const p = path.join(projet.chemin, n); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''; };
  let scripts = []; try { scripts = Object.keys(JSON.parse(lire('package.json') || '{}').scripts || {}); } catch {}
  const gates = cfg.workflow_autonome === true ? [] : lire('PROJECT.md').split('\n').filter((l) => /`(final|conditionnelle):/.test(l)).map((l) => l.replace(/^>\s*/, '').trim()).slice(0, 20);
  const corps = ['# Carte de dépôt — ' + nomProjet, '', 'Statut : squelette (générée par pilote.mjs ouvrir le ' + new Date().toISOString().slice(0, 10) + ' ; un sous-agent Haiku la complète en arrière-plan)', '',
    'Dépôt : ' + projet.chemin + ' · branche principale ' + (projet.branche_principale || 'main') + ' · ' + fichiers.length + ' fichiers suivis', '', '## Dossiers', '',
    ...Object.entries(parDossier).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([d, n]) => '- ' + d + ' (' + n + ')'), '', '## Scripts package.json', '', scripts.length ? scripts.map((s) => '- ' + s).join('\n') : 'aucun', '', '## Gates (PROJECT.md)', '', gates.length ? gates.join('\n') : 'aucune déclarée', ''].join('\n');
  fs.writeFileSync(f, corps); return f;
}

export function ouvrir(cfg, nom, id, { compte, fiche, livrable, aBlanc, nature: natureForcee = null } = {}) { nom = redirigerCampagne(cfg, nom, id);
  const c = lireCampagne(cfg, nom); const i = trouverIssue(c, id);
  verifierAdmission411(cfg,c,i)
  if(i.attempts>=MAX_ESSAIS)refuser('CIRCUIT-BREAKER','Diagnostic CADRE requis',4);
  const nomProjet = i.projet || c.projet; const projet = (cfg.projets || {})[nomProjet]; // dépôt propre à l'issue (campagne multi-dépôts)
  const bloque = (raison) => { if (!aBlanc) statutIssue(cfg, nom, id, 'bloquee'); refuser('PRÉFLIGHT TECHNIQUE BLOQUÉ', id + ' : ' + raison); };
  const reparations = []; const signalements = [];
  for (const d of [cfg.etat, path.join(cfg.etat, 'campagnes'), path.join(cfg.etat, 'carte')]) if (!fs.existsSync(d)) { fs.mkdirSync(d, { recursive: true }); reparations.push('dossier créé : ' + d); }
  if (!projet?.chemin || !fs.existsSync(projet.chemin)) bloque('dépôt ' + nomProjet + ' introuvable (' + (projet?.chemin || 'aucun chemin') + ') : le responsable doit cloner le dépôt sur cet hôte ou corriger projets.' + nomProjet + '.chemin dans poste.local.json');
  if (!fs.existsSync(path.join(cfg.etat, 'carte', nomProjet + '.md'))) { reparations.push('carte générée : ' + genererCarte(cfg, nomProjet, projet)); const pid = aBlanc ? null : lancerAgentCarte(cfg, nomProjet); if (pid) reparations.push('complétion de la carte lancée en arrière-plan (sous-agent Haiku, pid ' + pid + ')'); }
  else if (carteSquelette(cfg, nomProjet)) signalements.push('carte ' + nomProjet + ' encore à l\'état de squelette (utilisable)');
  let texteFiche = fiche ? (fs.existsSync(fiche) ? fs.readFileSync(fiche, 'utf8') : fiche) : '';
  if (!fiche) { const lu = lireFiche(cfg, id); texteFiche = lu.texte; if (!lu.source) signalements.push(id + ' : fiche Linear non analysée (lecture par sous-agent impossible) ; démarrage poursuivi'); }
  for (const m of mentionsModele(cfg, texteFiche)) signalements.push(signalementModele(id, m));
  if (natureForcee && !['code', 'livrable'].includes(natureForcee)) refuser('NATURE INCONNUE', natureForcee + ' (code ou livrable)');
  if (natureForcee === 'code' && i.nature === 'livrable' && !aBlanc) { modifierCampagne(cfg, nom, (cc) => { const ii = trouverIssue(cc, id); delete ii.nature; delete ii.livrables; }); decision(cfg, nom, id, 'Nature corrigée en code (pilote.mjs ouvrir --nature code, v2.20.3) : démarrage avec worktree et branche.'); i.nature = undefined; } // v2.20.3
  const nature = livrable || natureForcee === 'livrable' ? 'livrable' : (natureForcee || i.nature || natureFiche(texteFiche));
  const routage = nature === 'livrable' && /visuel|direction artistique|maquette|planche|identit[ée] visuelle/i.test(texteFiche + ' ' + (i.titre || '')) ? router(cfg, { tache: 'choix-visuel', criticite: i.criticite }) : null;
  if (signalements.length && !aBlanc) modifierCampagne(cfg, nom, (cc) => { const ii = trouverIssue(cc, id); ii.signalements = [...new Set([...(ii.signalements || []), ...signalements])]; });
  if (nature === 'livrable') {
    const dossier = dossierLivrables(projet, id);
    if (!aBlanc) { effet412(cfg,nomProjet,nom+'/'+id,'ouvrir'); fs.mkdirSync(dossier, { recursive: true }); modifierCampagne(cfg, nom, (cc) => { const ii = trouverIssue(cc, id); ii.statut = 'preflight'; ii.admise_le ||= new Date().toISOString(); ii.nature = 'livrable'; ii.livrables = dossier; }); }
    return { issue: id, nature, a_blanc: !!aBlanc, livrables: dossier, worktree: null, consigne: 'démarrage allégé : aucun worktree applicatif, aucune branche, aucun compte ; livrables (planche, note, maquette statique) dans ' + dossier, routage, reparations, signalements, statut: aBlanc ? i.statut : 'preflight' };
  }
  if (aBlanc) return { issue: id, nature, a_blanc: true, routage, reparations, signalements, statut: i.statut };
  if (i.poste_exclu) refuser('ADMISSION DIFFÉRÉE', id + ' attend le responsable : ' + i.poste_exclu, 5);
  gardeCpu(cfg, i);
  const l = issues(c), actifs = actifsAdmission(l, id, !!c.voie_recette?.chat);
  if (actifs.length >= (cfg.admission.dev_max || 4)) refuser('ADMISSION DIFFÉRÉE', 'limite de ' + cfg.admission.dev_max + ' développements actifs atteinte', 5);
  const ouvertes = ouvertesAdmission(l, id, !!c.voie_recette?.chat); if (ouvertes.length >= ouvertesMax(cfg)) refuser('ADMISSION DIFFÉRÉE', 'limite de ' + ouvertesMax(cfg) + ' issues ouvertes atteinte (dont ' + (ouvertes.length - actifs.length) + ' en attente du responsable, du poste ou de l’environnement)', 5); // v2.9
  const adm = admissibilite(cfg, c, i); if (!adm.ok) refuser('ADMISSION DIFFÉRÉE', adm.raison, 5); // v2.7-2.8 : sœurs et admission empilée
  const base = adm.empile?.branche ? 'origin/' + adm.empile.branche : i.sha_valide || l.find((x) => x.linear_id === id)?.sha_depart || c.items.find((it) => it.type === 'milestone' && it.issues.some((x) => x.linear_id === id))?.sha_depart || 'origin/' + (projet.branche_principale || 'main');
  const wt = path.join(cfg.worktrees || path.join(cfg.etat, 'worktrees'), nomProjet, id);
  if (compte && !compteLibre(cfg, nomProjet, projet, compte)) refuser('COMPTE INDISPONIBLE', 'réserve ' + compte + '_<n> vide ou entièrement prise pour ' + nomProjet + ' sur cet hôte (' + path.join(projet.chemin, '.env.local') + ') : le responsable doit fournir des comptes ' + compte + '_<n>_USERNAME / _PASSWORD ; issue non admise');
  effet412(cfg,nomProjet,nom+'/'+id,'ouvrir')
  exclure(projet.chemin, [...(projet.hors_git || []), '.env.local']);
  if (fs.existsSync(wt)) { if (git(wt, 'status', '--porcelain').out) bloque('worktree existant non propre : ' + wt); }
  else { git(projet.chemin, 'fetch', '-q', 'origin'); const r = git(projet.chemin, 'worktree', 'add', '-q', '-B', i.branche, wt, base); if (r.code) bloque(/denied|permission|authenticat|403|could not read/i.test(r.err) ? 'accès Git refusé au dépôt ' + nomProjet + ' : le responsable doit donner à ce compte le droit de lecture/écriture sur son origin (' + r.err.split('\n')[0] + ')' : 'worktree : ' + r.err); }
  const p = git(wt, 'push', '-q', '-u', 'origin', i.branche + ':' + i.branche); if (p.code) bloque((/denied|permission|authenticat|403/i.test(p.err) ? 'accès en écriture refusé sur origin de ' + nomProjet + ' : le responsable doit accorder le droit de pousser à ce compte — ' : 'branche distante : ') + p.err.split('\n')[0]);
  for (const f of projet.hors_git || []) { const s = path.join(projet.chemin, f); if (fs.existsSync(s)) { fs.copyFileSync(s, path.join(wt, f)); if (!fs.readFileSync(s).equals(fs.readFileSync(path.join(wt, f)))) bloque('copie hors Git différente : ' + f); } }
  let reserve = null;
  if (compte) reserve = reserverCompte(cfg, nomProjet, projet, id, compte, wt);
  modifierCampagne(cfg, nom, (cc) => { const ii = trouverIssue(cc, id); ii.statut = 'preflight'; ii.admise_le ||= new Date().toISOString(); ii.worktree = wt; ii.base = base; if (reserve) ii.compte = reserve; if (adm.empile) { ii.empile_sur = adm.empile.sur; ii.empile_base = adm.empile.base_sur; ii.empile_profondeur = adm.empile.profondeur; } else { delete ii.empile_sur; delete ii.empile_base; delete ii.empile_profondeur; } });
  return { issue: id, nature, worktree: wt, branche: i.branche, base, empilement: adm.empile ? { ...adm.empile, consigne: adm.empile.branche ? 'issue empilée : pars de origin/' + adm.empile.branche + ', PR vers ' + adm.empile.branche + ' ; ne fusionne pas avant la clôture de ' + adm.empile.sur.join(', ') + ' ; à sa fusion, rebase sur la cible puis pilote.mjs desempiler' : 'dépendance d’un autre dépôt en recette (' + adm.empile.sur.join(', ') + ') : développe contre son contrat ; fusion après sa clôture' } : null, compte: reserve, reparations, signalements, reprise: i.sha_reprise ? { sha: i.sha_reprise, branche: i.branche_reprise, consigne: 'examiner le WIP avant de coder' } : null, statut: 'preflight' };
}
function numerosCompte(projet, compte) { const env = lireEnv(path.join(projet.chemin, '.env.local')); return Object.keys(env).map((k) => k.match(new RegExp('^' + compte + '_(\\d+)_USERNAME$'))?.[1]).filter(Boolean).filter((n) => env[compte + '_' + n + '_USERNAME'].replace(/["']/g, '').trim()); }
function compteLibre(cfg, projetNom, projet, compte) { const reg = lireJson(path.join(cfg.etat, 'comptes.json'), {}); const pris = reg[projetNom + ':' + compte] || {}; return numerosCompte(projet, compte).some((n) => !pris[n]); }
// Fichiers hors Git (AGENTS.override.md, .env.local) exclus dans le dépôt commun à tous les worktrees.
function exclure(depot, fichiers) { const d = git(depot, 'rev-parse', '--git-common-dir').out; if (!d) return; const f = path.resolve(depot, d, 'info', 'exclude'); fs.mkdirSync(path.dirname(f), { recursive: true }); const deja = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/) : []; const manquants = fichiers.map((x) => '/' + x).filter((x) => !deja.includes(x)); if (manquants.length) fs.appendFileSync(f, (deja.length && deja.at(-1) !== '' ? '\n' : '') + manquants.join('\n') + '\n'); }
function reserverCompte(cfg, projetNom, projet, id, compte, wt) {
  return verrou(cfg, () => {
    const env = lireEnv(path.join(projet.chemin, '.env.local'));
    const nums = Object.keys(env).map((k) => k.match(new RegExp('^' + compte + '_(\\d+)_USERNAME$'))?.[1]).filter(Boolean).filter((n) => env[compte + '_' + n + '_USERNAME'].replace(/["']/g, '').trim());
    const reg = lireJson(path.join(cfg.etat, 'comptes.json'), {}); const k = projetNom + ':' + compte; reg[k] ||= {};
    const libre = nums.find((n) => !reg[k][n]);
    if (!libre) { statutIssueSansVerrou(cfg, id); refuser('COMPTE INDISPONIBLE', 'aucun ' + compte + ' libre pour ' + projetNom + ' sur cet hôte : issue non admise'); }
    reg[k][libre] = { issue: id, depuis: new Date().toISOString() }; ecrireJson(path.join(cfg.etat, 'comptes.json'), reg);
    const lignes = [compte + '_USERNAME=' + env[compte + '_' + libre + '_USERNAME'], compte + '_PASSWORD=' + (env[compte + '_' + libre + '_PASSWORD'] || '')];
    const cible = path.join(wt, '.env.local'); const avant = fs.existsSync(cible) ? fs.readFileSync(cible, 'utf8').split(/\r?\n/).filter((x) => x && !x.startsWith(compte + '_USERNAME=') && !x.startsWith(compte + '_PASSWORD=')) : [];
    fs.writeFileSync(cible, [...avant, ...lignes].join('\n') + '\n', { mode: 0o600 });
    return { compte, numero: Number(libre) };
  });
}
function statutIssueSansVerrou() { /* l'issue reste en_attente : non admise */ }
export function rendre(cfg, nom, id) {
  const c = lireCampagne(cfg, nom); const i = trouverIssue(c, id); if (!i.compte) return { issue: id, compte: null };
  return verrou(cfg, () => { const reg = lireJson(path.join(cfg.etat, 'comptes.json'), {}); const k = c.projet + ':' + i.compte.compte; const n = String(i.compte.numero); const histo = reg._relais ||= []; if (reg[k]?.[n]?.issue === id) { delete reg[k][n]; histo.push({ compte: k + '_' + n, issue: id, rendu_le: new Date().toISOString() }); } ecrireJson(path.join(cfg.etat, 'comptes.json'), reg); const cc = lireCampagne(cfg, nom); delete trouverIssue(cc, id).compte; ecrireJson(fichierCampagne(cfg, nom), cc); return { issue: id, compte_rendu: k + '_' + n }; });
}
export function refus(cfg, modele, message, minutes = 60) {
  const m = String(message).match(/retry[- ]after[^0-9]*(\d+)/i); const duree = m ? Number(m[1]) * 1000 : minutes * 60000;
  const f = path.join(cfg.etat, 'refus.json'); const r = lireJson(f, {}); r[modele] = { jusque: new Date(Date.now() + duree).toISOString(), message: String(message).slice(0, 200) }; ecrireJson(f, r); return { modele, jusque: r[modele].jusque };
}
export function deployer(cfg, projet, cible) {
  if (!cfg.deploiement_serveurs) refuser('DÉPLOIEMENT REFUSÉ SUR CET HÔTE', 'hôte ' + cfg.hote + ' : déploiement et administration de serveurs réservés au poste local (projet de déploiement)', 3);
  return { projet, cible, consigne: 'déploiement serveur depuis le poste : action irréversible, ⏸ GO du responsable puis procédure de déploiement' };
}


// ---------- $dev livrer : livraison sur le poste (option b), plan figé au GO, répétition à blanc, arrêt à la première erreur ----------
const sha256 = (t) => createHash('sha256').update(t).digest('hex');
export const sha256Fichier = (f) => sha256(fs.readFileSync(f));
export function extrairePlan(texte) {
  const m = String(texte || '').match(/```json\s+livraison\s*\n([\s\S]*?)\n```/);
  if (!m) refuser('PLAN INVALIDE', 'plan-livraison.md doit contenir un bloc ```json livraison', 6);
  let p; try { p = JSON.parse(m[1]); } catch (e) { refuser('PLAN INVALIDE', 'bloc json livraison illisible : ' + e.message, 6); }
  const cibles = p.cibles || {}; const fautes = [];
  if (!Object.keys(cibles).length) fautes.push('aucune cible');
  for (const [n, c] of Object.entries(cibles)) if (!c.ssh) fautes.push('cible ' + n + ' sans alias ssh');
  if (!p.paquet?.chemin || !p.paquet?.sha256) fautes.push('paquet sans chemin ou sans sha256');
  if (!p.retour_arriere?.procedure) fautes.push('procédure de retour arrière absente');
  if (!Array.isArray(p.etapes) || !p.etapes.length) fautes.push('aucune étape');
  for (const e of p.etapes || []) { if (!cibles[e.cible]) fautes.push('étape ' + e.id + ' : cible inconnue ' + e.cible); if (!e.commande) fautes.push('étape ' + e.id + ' sans commande'); if (!e.retour) fautes.push('étape ' + e.id + ' sans commande de retour arrière'); }
  for (const v of p.verification || []) if (!cibles[v.cible] || !v.commande) fautes.push('vérification invalide : ' + JSON.stringify(v).slice(0, 80));
  if (fautes.length) refuser('PLAN INVALIDE', fautes.join(' ; '), 6);
  return p;
}
// v2.22 : projets que le responsable déploie lui-même depuis le déployeur (poste.local.json : livraison_manuelle) ; le travail des agents s’arrête à la fusion.
export const livraisonReservee = (cfg, c) => !!c && livraisonManuelle(cfg, c.projet);
export const regleLivraisonManuelle = (c) => 'Livraison par le responsable (v2.22) : le projet ' + c.projet + ' est déployé par le responsable lui-même depuis le déployeur. Ne livre rien et ne touche à aucun serveur : ni $dev livrer, ni livraison-go, ni exécutant livraison, ni poste demander vers un serveur pour déployer. Ton travail s’arrête au commit et à la fusion dans la branche principale ; une issue de livraison, de phase 2 ou de vérification sur serveur se clôt sans fusion (motif « livraison par le responsable depuis le déployeur »), puis la campagne continue.';
export function refuserSiLivraisonManuelle(cfg, c) { if (livraisonReservee(cfg, c)) refuser('LIVRAISON MANUELLE', cfg.workflow_autonome === true ? 'le responsable déploie lui-même. Les fusions couvertes par le mandat sont autonomes après vérifications ; une fusion déclenchant un déploiement attend son autorisation.' : 'le projet ' + c.projet + ' est déployé par le responsable depuis le déployeur : fusionne dans la branche principale, clos l’issue de livraison sans fusion (motif « livraison par le responsable depuis le déployeur ») et continue, sans GO, sans exécutant et sans serveur', 6); }
// API des versions précédentes.
export { livraisonReservee as livreParPaul, regleLivraisonManuelle as regleLivraisonPaul, refuserSiLivraisonManuelle as refuserSiLivreParPaul };
// v3.6.2 (applications rattachées) : pour une application rattachée au déployeur, rien ne part du poste vers un serveur (ni image, ni fichiers, ni compose) ; toute mise à jour passe par pilote.mjs deployer (déployeur → serveur).
export const PROCEDURE_DEPLOYEUR = 'ORGANISATION.md';
export function rattacheAuDeployeur(cfg, c) { return (c && cfg.deploiement?.applications?.[c.projet]) || null; }
export function refuserSiRattacheAuDeployeur(cfg, c) { const app = rattacheAuDeployeur(cfg, c); if (app) refuser('LIVRAISON PAR LE DÉPLOYEUR', 'le projet ' + c.projet + ' (' + app + ') est rattaché au déployeur : aucune livraison ne part du poste vers un serveur (ni construction ni envoi d’image, ni copie de fichiers, ni docker compose up). Livre par node <pilote> deployer livrer ' + app + ' <environnement> --sha <SHA40> après autorisation de la cible selon ' + PROCEDURE_DEPLOYEUR, 6); }
export function goLivraison(cfg, nom, plan) { refuserSiLivraisonManuelle(cfg, lireCampagne(cfg, nom)); refuserSiRattacheAuDeployeur(cfg, lireCampagne(cfg, nom)); // v2.22, v3.6.2
  if (plan && !path.isAbsolute(plan)) plan = path.join(cfg.etat, plan);
  if (!fs.existsSync(plan)) refuser('PLAN ABSENT', plan, 6);
  const texte = fs.readFileSync(plan, 'utf8'); extrairePlan(texte);
  return modifierCampagne(cfg, nom, (c) => { if (c.hote_livraison !== 'local') refuser('LIVRAISON NON LOCALE', nom + ' ne livre pas depuis le poste', 6);
    c.livraison = { plan: path.resolve(plan), sha256: sha256(texte), go_le: new Date().toISOString(), utilise: false }; c.attente_go = false; delete c.livraison_echec;
    return { campagne: nom, go: c.livraison }; });
}
function viaAtelier(cfg, args, entree, delai = 120000) {
  const q = (x) => "'" + String(x).replace(/'/g, "'\\''") + "'";
  const r = spawnSync('ssh', ['-o', 'BatchMode=yes', cfg.ssh.atelier, 'node ' + q(cfg.pilote_atelier) + ' ' + args.map(q).join(' ')], { input: entree, encoding: 'utf8', windowsHide: true, timeout: delai, maxBuffer: 16*1024*1024 });
  if (r.status !== 0) refuser('ATELIER INJOIGNABLE', (r.stderr || r.stdout || '').trim().slice(0, 300), 6);
  return JSON.parse(r.stdout);
}
export function infoLivraison(cfg, nom) {
  if (cfg.registre_distant) return viaAtelier(cfg, ['livraison-info', nom]);
  const c = lireCampagne(cfg, nom); const plan = c.livraison?.plan;
  return { campagne: nom, projet: c.projet, chat: c.chat || null, hote_livraison: c.hote_livraison, livraison: c.livraison || null, plan_texte: plan && fs.existsSync(plan) ? fs.readFileSync(plan, 'utf8') : null };
}
export function marquerLivraison(cfg, nom, champs) {
  if (cfg.registre_distant) return viaAtelier(cfg, ['livraison-marquer', nom, '--json-stdin'], JSON.stringify(champs));
  return modifierCampagne(cfg, nom, (c) => { c.livraison = { ...(c.livraison || {}), ...(champs.livraison || {}) }; if ('livraison_echec' in champs) { if (champs.livraison_echec) c.livraison_echec = champs.livraison_echec; else delete c.livraison_echec; } return { campagne: nom, livraison: c.livraison, livraison_echec: c.livraison_echec || null }; });
}
export async function posterSup(cfg, nom, texte) {
  if (cfg.registre_distant) return viaAtelier(cfg, ['poster', nom, '--texte-stdin'], texte);
  const c = lireCampagne(cfg, nom); if (!c.chat) return { campagne: nom, poste: false, raison: 'campagne sans chat' };
  const { connecter } = await import('./appserver.mjs'); const s = await connecter(avecMode(cfg));
  try { const lu = await s.call('thread/read', { threadId: c.chat, includeTurns: true }).catch(() => null); const t = (lu?.thread?.turns || []).at(-1);
    if (!lu?.thread || lu.thread.status?.type === 'notLoaded') { const e = cfg.execution || {}; await s.call('thread/resume', { threadId: c.chat, model: modeleCampagne(cfg,c), approvalPolicy: e.approvalPolicy || 'never', sandbox: e.sandbox || 'workspace-write' }).catch(() => null); } // v2.8.2 : chat recréé ou non chargé
    const entree = '📦 Message de pilote.mjs (livraison, information) — note-le au journal, n\'exécute rien sur les serveurs :\n' + texte;
    const r = t?.status === 'inProgress' ? await s.call('turn/steer', { threadId: c.chat, expectedTurnId: t.id, input: [{ type: 'text', text: entree }] }).catch(() => null) : null;
    if (!r) await s.call('turn/start', { threadId: c.chat, model: modeleCampagne(cfg,c), effort: 'low', ...parametresTour(cfg), input: [{ type: 'text', text: entree }] });
    return { campagne: nom, poste: true, chat: c.chat }; } finally { s.fermer(); }
}
function lancerSsh(cfg, alias, commande, delaiS = 60) {
  const base = Array.isArray(cfg.ssh_commande) ? cfg.ssh_commande : [cfg.ssh_commande || 'ssh'];
  const r = spawnSync(base[0], [...base.slice(1), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', alias, commande], { encoding: 'utf8', windowsHide: true, timeout: delaiS * 1000 });
  return { code: r.status ?? 124, sortie: ((r.stdout || '') + (r.stderr || '')).trim() };
}
export function maintenirEveille(cfg) {
  if (!cfg.maintien_eveille || process.platform !== 'win32') return { actif: false, relacher: () => {} };
  const ps = "Add-Type -Namespace P -Name E -MemberDefinition '[DllImport(\"kernel32.dll\")] public static extern uint SetThreadExecutionState(uint f);'; [P.E]::SetThreadExecutionState(0x80000041) | Out-Null; while (Get-Process -Id " + process.pid + " -EA SilentlyContinue) { Start-Sleep 20 }";
  const e = spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps], { detached: true, stdio: 'ignore', windowsHide: true }); e.unref();
  return { actif: true, pid: e.pid, relacher: () => { try { process.kill(e.pid); } catch {} } };
}
export async function executerLivraison(cfg, nom, { aBlanc = false, journal = null, echo = false } = {}) {
  if (!cfg.deploiement_serveurs) refuser('LIVRAISON REFUSÉE SUR CET HÔTE', 'hôte ' + cfg.hote + ' : $dev livrer s\'exécute uniquement depuis le poste', 6);
  refuserSiRattacheAuDeployeur(cfg, lireCampagne(cfg, nom)); // v3.6.2
  const info = infoLivraison(cfg, nom);
  if (info.hote_livraison !== 'local') refuser('LIVRAISON NON LOCALE', nom + ' ne livre pas depuis le poste', 6);
  if (!info.livraison?.sha256) refuser('GO ABSENT', nom + ' : aucun GO de livraison enregistré (node <pilote> livraison-go ' + nom + ' <plan-livraison.md>, sur instruction du responsable)', 6);
  if (info.livraison.utilise && !aBlanc) refuser('GO DÉJÀ UTILISÉ', 'ce GO a servi le ' + info.livraison.utilise + ' ; un nouveau GO du responsable est requis', 6);
  if (!info.plan_texte || sha256(info.plan_texte) !== info.livraison.sha256) refuser('PLAN MODIFIÉ DEPUIS LE GO', 'empreinte du plan ' + (info.plan_texte ? sha256(info.plan_texte).slice(0, 12) : 'absente') + ' ≠ empreinte validée ' + info.livraison.sha256.slice(0, 12) + ' : livraison refusée, nouveau GO requis', 6);
  const plan = extrairePlan(info.plan_texte);
  if(!aBlanc&&cfg.sauvegardes?.actives){
    if(!info.projet)refuser('PROJET NON IDENTIFIÉ','Vérifier le point de reprise');
    evenement(cfg,info.projet,{type:'sensible'});
  }
  const racine = (cfg.projets?.[info.projet] || {}).chemin || cfg.etat;
  const dossier = journal || path.join(racine, 'livrables', 'livraison', new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16));
  fs.mkdirSync(dossier, { recursive: true }); fs.writeFileSync(path.join(dossier, 'plan-livraison.md'), info.plan_texte);
  const fj = path.join(dossier, 'journal.log'); const log = (m) => { fs.appendFileSync(fj, new Date().toISOString() + ' ' + m + '\n'); if (echo) process.stderr.write(new Date().toLocaleTimeString('fr-FR') + ' ' + String(m).split('\n')[0].slice(0, 180) + '\n'); }; // v2.8.2 : progression visible dans la fenêtre
  const eveil = maintenirEveille(cfg);
  const fin = async (codeSortie, message, echec) => { log(message.split('\n')[0]); await posterSup(cfg, nom, message).catch((e) => log('message SUP impossible : ' + e.message)); marquerLivraison(cfg, nom, echec ? { livraison_echec: { le: new Date().toISOString(), message: message.slice(0, 500) } } : { livraison: aBlanc ? { derniere_repetition: new Date().toISOString() } : { livree_le: new Date().toISOString() }, livraison_echec: null }); eveil.relacher(); log('maintien éveillé relâché'); return { campagne: nom, a_blanc: aBlanc, code: codeSortie, journal: dossier, message }; };
  try {
    log('début ' + (aBlanc ? 'répétition à blanc' : 'livraison réelle') + ' · plan ' + info.livraison.sha256.slice(0, 12) + ' · maintien éveillé ' + (eveil.actif ? 'actif' : 'inactif'));
    await posterSup(cfg, nom, '▸ Livraison ' + nom + (aBlanc ? ' (répétition à blanc)' : '') + ' démarrée sur le poste. Journal : ' + dossier).catch((e) => log('message SUP impossible : ' + e.message));
    // 1. répétition à blanc : tous les contrôles, aucun effet
    const ctrl = []; const versions = {};
    for (const [n, c] of Object.entries(plan.cibles)) {
      const a = lancerSsh(cfg, c.ssh, 'true', 20); ctrl.push({ controle: 'accès SSH ' + n, ok: a.code === 0, detail: a.sortie.slice(0, 160) });
      if (a.code !== 0) continue;
      const d = lancerSsh(cfg, c.ssh, 'df -Pk ' + (c.chemin_disque || '/') + ' | tail -1', 30); const libre = Number((d.sortie.split(/\s+/)[3]) || 0) / 1048576;
      ctrl.push({ controle: 'disque ' + n, ok: d.code === 0 && libre >= (c.disque_min_gio || 1), detail: libre.toFixed(1) + ' Gio libres (minimum ' + (c.disque_min_gio || 1) + ')' });
      if (c.version) { const v = lancerSsh(cfg, c.ssh, c.version, 30); versions[n] = v.sortie.slice(0, 200); ctrl.push({ controle: 'version en place ' + n, ok: v.code === 0, detail: versions[n] }); }
    }
    const verifierFichier = (chemin, attendu) => { if (cfg.registre_distant) { const r = lancerSsh(cfg, cfg.ssh.atelier, 'sha256sum ' + JSON.stringify(chemin), 60); return { ok: r.code === 0 && (!attendu || r.sortie.startsWith(attendu)), detail: r.sortie.slice(0, 100) }; } if (!fs.existsSync(chemin)) return { ok: false, detail: 'absent' }; const h = sha256(fs.readFileSync(chemin)); return { ok: !attendu || h === attendu, detail: h.slice(0, 16) }; };
    ctrl.push({ controle: 'paquet présent et intègre', ...verifierFichier(plan.paquet.chemin, plan.paquet.sha256) });
    ctrl.push({ controle: 'procédure de retour arrière présente', ...verifierFichier(plan.retour_arriere.procedure, null) });
    ctrl.push({ controle: 'retour arrière déclaré pour chaque étape', ok: plan.etapes.every((e) => e.retour), detail: plan.etapes.length + ' étapes' });
    fs.writeFileSync(path.join(dossier, 'repetition-a-blanc.json'), JSON.stringify({ controles: ctrl, versions }, null, 2));
    for (const x of ctrl) log((x.ok ? 'OK ' : 'ÉCHEC ') + x.controle + ' — ' + x.detail);
    const ko = ctrl.filter((x) => !x.ok);
    if (ko.length) return await fin(7, '⛔ Répétition à blanc en échec : la livraison ne démarre pas.\n' + ko.map((x) => '- ' + x.controle + ' : ' + x.detail).join('\n') + '\nJournal : ' + dossier, true);
    if (aBlanc) return await fin(0, '✅ Répétition à blanc réussie (' + ctrl.length + ' contrôles). Versions en place : ' + JSON.stringify(versions) + '\nJournal : ' + dossier, false);
    // 2. livraison réelle : le GO est consommé, étapes du plan seulement, arrêt à la première erreur
    effet412(cfg,info.projet,nom+'/livraison','livrer',info.livraison.sha256)
    marquerLivraison(cfg, nom, { livraison: { utilise: new Date().toISOString() } });
    for (const e of plan.etapes) {
      log('étape ' + e.id + ' · ' + (e.titre || '') + ' · cible ' + e.cible + ' · ' + e.commande);
      const r = lancerSsh(cfg, plan.cibles[e.cible].ssh, e.commande, e.delai_s || 900);
      fs.appendFileSync(path.join(dossier, 'sorties.log'), '### étape ' + e.id + ' (code ' + r.code + ')\n' + r.sortie + '\n');
      if (r.code !== 0) return await fin(8, '⛔ Livraison arrêtée à l\'étape ' + e.id + ' (' + (e.titre || '') + ') sur ' + e.cible + ', code ' + r.code + '. Aucune correction ni nouvel essai.\nDernières lignes : ' + r.sortie.split('\n').slice(-5).join(' | ').slice(0, 400) + '\nRetour arrière correspondant (NON exécuté, à lancer par le responsable s\'il le décide) : ' + e.retour + '\nProcédure : ' + plan.retour_arriere.procedure + '\nJournal : ' + dossier, true);
      log('étape ' + e.id + ' réussie');
    }
    // 3. vérification après livraison
    const verif = (plan.verification || []).map((v) => { const r = lancerSsh(cfg, plan.cibles[v.cible].ssh, v.commande, 60); return { titre: v.titre || v.commande, cible: v.cible, ok: r.code === 0 && (!v.attendu || new RegExp(v.attendu).test(r.sortie)), sortie: r.sortie.slice(0, 160) }; });
    const vApres = {}; for (const [n, c] of Object.entries(plan.cibles)) if (c.version) vApres[n] = lancerSsh(cfg, c.ssh, c.version, 30).sortie.slice(0, 200);
    fs.writeFileSync(path.join(dossier, 'verification.json'), JSON.stringify({ verification: verif, versions_avant: versions, versions_apres: vApres }, null, 2));
    const vko = verif.filter((x) => !x.ok);
    return await fin(vko.length ? 9 : 0, (vko.length ? '⛔ Livraison exécutée, mais la vérification signale ' + vko.length + ' écart(s) ; aucune correction tentée.' : '✅ Livraison ' + nom + ' terminée.') + '\nSanté : ' + verif.map((x) => (x.ok ? 'ok ' : 'ÉCART ') + x.cible + ' · ' + x.titre).join(' ; ') + '\nVersions en place : ' + JSON.stringify(vApres) + '\nJournal : ' + dossier, vko.length > 0);
  } catch (e) { eveil.relacher(); throw e; }
}
export async function livrer(cfg, nom, { aBlanc = false } = {}) { refuserSiLivraisonManuelle(cfg, lireCampagne(cfg, nom)); refuserSiRattacheAuDeployeur(cfg, lireCampagne(cfg, nom)); // v2.22, v3.6.2
  if (!cfg.deploiement_serveurs) refuser('LIVRAISON REFUSÉE SUR CET HÔTE', 'hôte ' + cfg.hote + ' : $dev livrer s\'exécute uniquement depuis le poste', 6);
  // v2.8.2 : l'exécuteur déterministe tourne directement, au premier plan, sans session codex exec (son outil de commande l'avait coupé au bout d'environ 10 s le 21/11).
  if (cfg.chat_local?.option !== 'b') refuser('LIVRAISON LOCALE INDISPONIBLE', 'chat_local.option doit valoir "b" dans poste.local.json (livraison autorisée depuis le poste)', 6);
  const info = infoLivraison(cfg, nom);
  if (!info.livraison?.sha256) refuser('GO ABSENT', nom + ' : aucun GO de livraison enregistré', 6);
  if (!info.plan_texte || sha256(info.plan_texte) !== info.livraison.sha256) refuser('PLAN MODIFIÉ DEPUIS LE GO', 'empreinte différente de celle validée au GO', 6);
  if (info.livraison.utilise && !aBlanc) refuser('GO DÉJÀ UTILISÉ', 'nouveau GO du responsable requis', 6);
  if(!aBlanc&&cfg.sauvegardes?.actives){
    if(!info.projet)refuser('PROJET NON IDENTIFIÉ','Vérifier le point de reprise');
    evenement(cfg,info.projet,{type:'sensible'});
  }
  const racine = (cfg.projets?.[info.projet] || {}).chemin || cfg.etat;
  const dossier = path.join(racine, 'livrables', 'livraison', new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16) + (aBlanc ? '-a-blanc' : ''));
  const r = await executerLivraison(cfg, nom, { aBlanc, journal: dossier, echo: true });
  return { ...r, plan_sha256: info.livraison.sha256.slice(0, 12) };
}

// ---------- v2.11 : exécutant de l'hôte d'atelier : traite les demandes des campagnes, même poste éteint ----------
export const TYPES_EXECUTANT = ['livraison', 'serveur-cli', 'root-atelier', 'construction'];
export const CLI_EXECUTANT = ['publication', 'acces-github', 'paquets', 'catalogue', 'session'];
const dossierExecutant = (cfg, s) => path.join(cfg.etat, 'executant', s);
export function demanderExecutant(cfg, nom, type, o = {}) { if (type === 'livraison') refuserSiLivraisonManuelle(cfg, lireCampagne(cfg, nom)); // v2.22
  lireCampagne(cfg, nom);
  if (type !== 'construction-ano' && !TYPES_EXECUTANT.includes(type)) refuser('TYPE INCONNU', String(type) + ' (liste fermée : ' + TYPES_EXECUTANT.join(', ') + ')');
  if (!o.issue || o.issue === true) refuser('ISSUE ABSENTE', 'usage : executant demander <campagne> ' + type + ' --issue <ID> …');
  const d = { id: 'ex-' + Date.now().toString(36) + '-' + type, campagne: nom, type, issue: o.issue, demande_le: new Date().toISOString() };
  if (type === 'livraison') { if (!o.plan || o.plan === true) refuser('PLAN ABSENT', '--plan <plan-livraison.md> requis'); d.plan = path.resolve(o.plan); if (!fs.existsSync(d.plan)) refuser('PLAN ABSENT', d.plan); const t = fs.readFileSync(d.plan, 'utf8'); extrairePlan(t); d.plan_sha256 = sha256(t); }
  if (type === 'root-atelier') { for (const k of ['source', 'cible', 'sha256']) if (!o[k] || o[k] === true) refuser('ARGUMENT ABSENT', '--source <fichier> --cible <chemin absolu> --sha256 <empreinte> requis');
    d.source = path.resolve(o.source); d.cible = String(o.cible); d.sha256 = String(o.sha256).toLowerCase();
    if (!path.isAbsolute(d.cible) || d.cible.includes('..')) refuser('CIBLE INVALIDE', d.cible); if (!fs.existsSync(d.source)) refuser('SOURCE ABSENTE', d.source);
    if (sha256(fs.readFileSync(d.source)) !== d.sha256) refuser('EMPREINTE DIFFÉRENTE', 'sha256 de ' + d.source + ' ≠ ' + d.sha256.slice(0, 12)); }
  if (type === 'serveur-cli') { let e = null; try { e = JSON.parse(o.etapes || ''); } catch { refuser('ÉTAPES INVALIDES', '--etapes-stdin : tableau JSON [{ "nom": "…", "args": ["publication", "…"] }]'); }
    if (!Array.isArray(e) || !e.length) refuser('ÉTAPES INVALIDES', 'au moins une étape');
    for (const x of e) { if (!x || !/^[a-z0-9-]{2,60}$/.test(x.nom || '') || !Array.isArray(x.args) || !x.args.length || x.args.some((a) => typeof a !== 'string')) refuser('ÉTAPES INVALIDES', JSON.stringify(x).slice(0, 120));
      if (!CLI_EXECUTANT.includes(x.args[0])) refuser('COMMANDE NON AUTORISÉE', x.args[0] + ' (autorisées : ' + CLI_EXECUTANT.join(', ') + ')');
      if (x.args.join(' ').includes('lecteurs ajouter')) refuser('COMMANDE NON AUTORISÉE', 'lecteurs ajouter : le jeton créé serait à placer, hors exécutant'); }
    d.etapes = e; }
  if (type === 'construction' || type === 'construction-ano') {
    // Le type historique désigne une cible précise dans les files existantes.
    const environnement = type === 'construction-ano' ? 'ano' : o.environnement;
    try { d.environnement = verifierEnvironnement(cfg, environnement); }
    catch (e) { if (e instanceof RefusDeploiement) refuser(e.titre, e.message, e.code); throw e; }
    const apps = String(o.applications || '').split(',').map((x) => x.trim()).filter(Boolean); if (!apps.length || apps.some((a) => !/^[a-z][a-z0-9-]{1,30}$/.test(a))) refuser('APPLICATIONS INVALIDES', '--applications <app>,<app> (identifiants du déployeur ; liste fermée vérifiée par l’exécutant)'); if (o.sha && o.sha !== true && !/^[0-9a-f]{40}$/.test(o.sha)) refuser('SHA INVALIDE', String(o.sha)); d.applications = apps; if (o.sha && o.sha !== true) d.sha = o.sha; else d.ref = o.ref && o.ref !== true ? String(o.ref) : 'main'; if (o.sortie && o.sortie !== true) d.sortie = path.resolve(o.sortie); }
  ecrireJson(path.join(dossierExecutant(cfg, 'demandes'), d.id + '.json'), d);
  decision(cfg, nom, d.issue, 'Demande à l’exécutant de l’hôte (v2.11) : ' + type + ' ' + d.id + (d.plan ? ' · plan ' + d.plan_sha256.slice(0, 12) : '') + (d.cible ? ' · ' + d.cible + ' ← ' + d.sha256.slice(0, 8) : '') + (d.etapes ? ' · ' + d.etapes.length + ' étape(s)' : '') + ' ; traitée dans les 5 min, même poste éteint.');
  return { demande: d, consigne: 'résultat : pilote.mjs executant etat ' + nom + ' (et une ligne au journal)' };
}
export function etatExecutant(cfg, nom = null) {
  const lire = (s) => { const d = dossierExecutant(cfg, s); return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => lireJson(path.join(d, f), null)).filter(Boolean) : []; };
  const res = Object.fromEntries(lire('resultats').map((r) => [r.id, r]));
  return lire('demandes').filter((d) => !nom || d.campagne === nom).sort((a, b) => String(a.demande_le).localeCompare(String(b.demande_le)))
    .map((d) => ({ id: d.id, campagne: d.campagne, type: d.type, issue: d.issue, demande_le: d.demande_le, statut: res[d.id]?.statut || 'en_attente', message: res[d.id]?.message || null, le: res[d.id]?.le || null }));
}

// ---------- v2.3 : registre des chats, lanceur, ménage ----------
export const STATUTS_CHAT = ['actif', 'attente_go', 'bloque', 'clos', 'archive', 'a_creer'];
const sectionDe = (dossier) => String(dossier || '').split(' / ')[0];
const NOMS_COURTS = { 'claude-opus-5-5': 'Opus 5.5', 'claude-sonnet-5-5': 'Sonnet 5.5', 'gpt-6.2-astra': 'Astra 6.2', 'claude-opus-5-6': 'Opus 5.6', 'claude-sonnet-5-6': 'Sonnet 5.6', 'claude-haiku-5-5': 'Haiku 5.5', 'claude-fable-5-1': 'Fable 5.1', 'claude-fable-5-2': 'Fable 5.2', 'gpt-6-luna': 'Luna', 'gpt-6.2-sol': 'Sol', 'gpt-6.3-astra': 'Astra 6.3', 'gpt-6.1-terra': 'Terra' };
export const nomCourt = (m) => NOMS_COURTS[String(m || '').replace(/^[a-z]+\d*\//, '')] || m;
const normaliserObjet = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9#]+/g, ' ').trim();
const jetons = (t) => new Set(normaliserObjet(t).split(' ').filter((x) => x.length > 2));
const proximite = (a, b) => { const A = jetons(a), B = jetons(b); if (!A.size || !B.size) return 0; let n = 0; for (const x of A) if (B.has(x)) n++; return n / (A.size + B.size - n); };
const LIBELLE_PRIVE = 'Chat privé';
const REPRISE_PRIVEE = 'Pour alléger ce chat privé, proposer $dev clear dans ce chat. Transmettre le contexte uniquement dans le premier message du remplaçant, sans écrire de fiche sur disque.';
const CONSIGNE_CHAT_PRIVE = 'Garde le contexte dans ce chat. Utilise son titre neutre et conserve uniquement le rôle et l’état dans le suivi.';
function identitePrivee(role) {
  if (role === 'ARCHI' || role === 'AIDE') return { titre: role === 'ARCHI' ? TITRE_ARCHI : TITRE_ACCUEIL, dossier: DOSSIERS[role] };
  return { titre: (PASTILLES[role] ? PASTILLES[role] + ' ' + role + ' · ' : '') + LIBELLE_PRIVE, dossier: DOSSIERS[role] || null };
}
const estAccueil = (x) => x?.role === 'AIDE' && canalSuivi(x) === 'accueil';

function etatAccueil(valeur) {
  const lu = lireLigneEtat(valeur);
  for (const [icone, etat] of Object.entries(ETATS_LIGNE)) {
    const ligne = icone + ' ' + etat;
    if (lu?.etat === etat || valeur === ligne || valeur === etat) {
      return { etat_ligne: etat, derniere_ligne: ligne,
        ...(lu ? { action_requise: etat === 'À TOI' || lu.toi.trim().toLowerCase() !== 'rien' } : {}) };
    }
  }
  return null;
}

function historiqueAccueil(entree) {
  const { action, le } = entree || {};
  const actions = ['🏠 ACCUEIL enregistré', 'chat AIDE enregistré', 'dernier message sans ligne d’état',
    'archivage clear confirmé', 'remplacement du canal confirmé', 'ménage : rattaché au registre'];
  const etat = Object.values(ETATS_LIGNE).find((valeur) => action === 'ligne d’état : ' + valeur);
  // Les références de clear sont déjà présentes dans clear_source, remplace et remplace_par.
  const resume = etat ? 'ligne d’état : ' + etat : actions.includes(action) ? action : 'suivi actualisé';
  const date = typeof le === 'string' ? Date.parse(le) : NaN;
  return { ...(Number.isFinite(date) ? { le: new Date(date).toISOString() } : {}), action: resume };
}

// Projection commune au registre et au tableau, y compris pour un ancien producteur.
export function suiviAccueil(x) {
  if (!estAccueil(x)) return x;
  const suivi = { role: 'AIDE', titre: TITRE_ACCUEIL, dossier: DOSSIER_AIDE };
  for (const cle of ['chat_id', 'workflow', 'canal', 'hote', 'modele', 'effort', 'prive', 'statut',
    'cree_le', 'derniere_activite', 'dernier_tour', 'derniere_ligne_le', 'derniere_relance', 'archive_le',
    'relance_demandee', 'taille_contexte', 'relances', 'ligne_absente', 'clos', 'clear_source', 'remplace', 'remplace_par']) {
    if (['string', 'number', 'boolean'].includes(typeof x[cle])) suivi[cle] = x[cle];
  }
  if (!STATUTS_CHAT.includes(suivi.statut)) delete suivi.statut;
  if (x.objet) suivi.objet = x.prive ? LIBELLE_PRIVE : 'workflow';
  if (!x.prive && x.projet) suivi.projet = 'workflow';
  if (!x.prive && x.lien?.type === 'sujet') suivi.lien = { type: 'sujet', id: 'workflow' };
  if (Array.isArray(x.historique) && !x.prive) suivi.historique = x.historique.map(historiqueAccueil);
  const etat = etatAccueil(x.derniere_ligne) || etatAccueil(x.ligne_etat) || etatAccueil(x.etat_ligne);
  if (etat) Object.assign(suivi, etat, { action_requise: etat.action_requise ?? (etat.etat_ligne === 'À TOI' || x.action_requise === true) });
  return suivi;
}
// Une liste positive empêche un champ libre ajouté par un client de réapparaître dans un rapport.
function suiviChat(x) {
  if (estAccueil(x)) return suiviAccueil(x);
  if (x?.role === 'AIDE' && !x.prive && (x.derniere_ligne || x.ligne_etat)) {
    const derniere = x.derniere_ligne || x.ligne_etat;
    const etat = lireLigneEtat(derniere)?.etat || (Object.values(ETATS_LIGNE).includes(derniere) ? derniere : x.etat_ligne);
    const suivi = { ...x };
    delete suivi.ligne_etat;
    delete suivi.derniere_ligne;
    delete suivi.etat_ligne;
    if (Object.values(ETATS_LIGNE).includes(etat)) suivi.etat_ligne = suivi.derniere_ligne = etat;
    return suivi;
  }
  if (!x?.prive) return x;
  const suivi = { prive: true, objet: LIBELLE_PRIVE, ...identitePrivee(x.role) };
  if (x.role === 'AIDE' && x.canal === 'aide') Object.assign(suivi, { canal: 'aide', titre: TITRE_AIDE });
  for (const k of ['chat_id', 'workflow', 'role', 'statut', 'hote', 'modele', 'effort', 'issue', 'campagne',
    'cree_le', 'derniere_activite', 'dernier_tour', 'derniere_ligne_le', 'derniere_relance', 'archive_le', 'relance_demandee',
    'taille_contexte', 'relances', 'ligne_absente', 'clos', 'orchestrateur', 'voie_recette', 'clear_source', 'remplace', 'remplace_par']) {
    if (['string', 'number', 'boolean'].includes(typeof x[k])) suivi[k] = x[k];
  }
  if (['issue', 'campagne'].includes(x.lien?.type) && typeof x.lien.id === 'string') suivi.lien = { type: x.lien.type, id: x.lien.id };
  if (Object.values(ETATS_LIGNE).includes(x.etat_ligne)) suivi.etat_ligne = suivi.derniere_ligne = x.etat_ligne;
  else { const l = lireLigneEtat(x.derniere_ligne || x.ligne_etat); if (l) suivi.etat_ligne = suivi.derniere_ligne = l.etat; }
  return suivi;
}
function registreStocke(cfg) {
  return Object.fromEntries(Object.entries(lireJson(fichierChats(cfg), {})).map(([id, x]) =>
    [id, x?.prive && !appartientAuWorkflow(x) ? { ...suiviChat(x), workflow: null } : suiviChat(x)]));
}
function appartientAuWorkflow(x) {
  if (!x || typeof x !== 'object') return false;
  if (x.workflow !== undefined) return x.workflow === '$dev';
  // Les créations et inscriptions des versions précédentes restent valides. Le ménage
  // antérieur pouvait aussi inscrire un chat d'après son titre, avec cette trace précise.
  return Object.hasOwn(DOSSIERS, x.role) && !(Array.isArray(x.historique) ? x.historique : []).some((h) => h.action === 'ménage : rattaché au registre');
}
export function lireRegistreChats(cfg) {
  const reg = lireJson(fichierChats(cfg), {});
  const suivis = Object.fromEntries(Object.entries(reg).filter(([, x]) => appartientAuWorkflow(x)).map(([id, x]) => [id, suiviChat({ ...x, chat_id: id })]));
  for (const c of listerCampagnes(cfg)) {
    const ajouter = (id, role, issue) => {
      if (!id || Object.hasOwn(suivis, id)) return;
      suivis[id] = suiviChat({ ...reg[id], chat_id: id, role, campagne: c.id, projet: c.projet,
        ...(issue ? { issue } : {}), titre: reg[id]?.titre || titre(role, c.projet, issue || c.id).titre,
        statut: reg[id]?.statut || 'actif', hote: reg[id]?.hote || c.hote_execution || cfg.hote });
    };
    ajouter(c.chat, c.mode === 'supervise' ? 'SUP' : 'AUTO');
    ajouter(c.voie_recette?.chat, 'TEST');
    for (const i of issues(c)) ajouter(i.cadreur?.chat, 'CADRE', i.linear_id);
  }
  return suivis;
}
// 3.3 : registre des chats des deux hôtes pour le tableau de bord ; atelier injoignable n’est pas une erreur, il est signalé.
export function chatsDeuxHotes(cfg) {
  const local = Object.values(lireRegistreChats(cfg)).map((x) => ({ ...x, hote: x.hote || cfg.hote }));
  let distant = [], atelier_injoignable = null;
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) { try { distant = Object.values(appelAtelier(cfg, ['chats'])).filter(appartientAuWorkflow).map((x) => ({ ...suiviChat(x), hote: 'atelier' })); } catch (e) { atelier_injoignable = e.message; } }
  return { hote: cfg.hote, chats: [...local, ...distant], atelier_injoignable };
}
// 3.4 : campagnes vues par le tableau de bord (projet, chat, livraison) ; sur le poste, lues sur l’hôte d’exécution.
export function campagnesTableau(cfg) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['tableau-campagnes']);
  return { hote: cfg.hote, campagnes: listerCampagnes(cfg).filter((c) => c.statut !== 'close').map((c) => ({ id: c.id, projet: c.projet, statut: c.statut, mode: c.mode || null, chat: c.chat || null, hote_execution: c.hote_execution || null, hote_livraison: c.hote_livraison || null, attente_go: !!c.attente_go, livraison_manuelle: livraisonReservee(cfg, c), livraison_par_paul: livraisonReservee(cfg, c), livraison: c.livraison ? { plan: c.livraison.plan || null, sha256: c.livraison.sha256 || null, go_le: c.livraison.go_le || null, utilise: !!c.livraison.utilise } : null })) };
}
export function inscrireChat(cfg, e) {
  if (typeof e.chat_id !== 'string' || !e.chat_id || Object.hasOwn(Object.prototype, e.chat_id)) refuser('CHAT ABSENT', 'chat_id requis');
  if (e.statut && !STATUTS_CHAT.includes(e.statut)) refuser('STATUT INCONNU', e.statut + ' (liste fermée : ' + STATUTS_CHAT.join(', ') + ')');
  return verrou(cfg, () => inscrireChatSousVerrou(cfg, e));
}
function inscrireChatSousVerrou(cfg, e) {
  const f = fichierChats(cfg); const reg = registreStocke(cfg); const ancien = Object.hasOwn(reg, e.chat_id) ? reg[e.chat_id] : {}; const maintenant = new Date().toISOString();
  // Un appel partiel ou un rôle fourni par erreur ne doit pas déclasser l’ID historique.
  if (estAccueil(ancien) || (cfg.hote === 'local' && lireJson(fichierAide(cfg), {})?.chat_id === e.chat_id)) {
    e = { ...e, role: 'AIDE', canal: 'accueil' };
  }
  if (estAccueil({ ...ancien, ...e })) {
    const etat = etatAccueil(e.derniere_ligne) || etatAccueil(e.ligne_etat) || etatAccueil(e.etat_ligne);
    if (etat) e = { ...e, ...etat, action_requise: etat.action_requise ?? (etat.etat_ligne === 'À TOI' || e.action_requise === true) };
  }
  reg[e.chat_id] = { statut: 'actif', taille_contexte: 0, relances: 0, cree_le: maintenant, ...ancien, ...e, derniere_activite: e.derniere_activite || ancien.derniere_activite || maintenant, historique: [...(ancien.historique || []), ...(e.action ? [{ le: maintenant, action: e.action }] : [])] };
  reg[e.chat_id].workflow = '$dev';
  reg[e.chat_id].prive = !!(ancien.prive || e.prive);
  reg[e.chat_id] = suiviChat(reg[e.chat_id]); delete reg[e.chat_id].action; ecrireJson(f, reg); return reg[e.chat_id];
}
// Confirmer la création manuelle par les deux identifiants, sous le même verrou.
export function rattacherCreation(cfg, attente, chat) {
  return verrou(cfg, () => {
    const reg = registreStocke(cfg);
    const x = reg[attente];
    if (chat && x?.statut === 'clos' && x.remplace_par === chat && Object.hasOwn(reg, chat)) return reg[chat];
    if (!chat || Object.hasOwn(Object.prototype, chat) || !attente?.startsWith('a_creer-') || x?.statut !== 'a_creer' || x.clear_source || !appartientAuWorkflow(x)) refuser('CRÉATION INCONNUE', 'entrée a_creer attendue');
    if (Object.hasOwn(reg, chat) || Object.hasOwn(lireRegistreChats(cfg), chat) || ['AIDE', 'PROMPT', 'ARCHI'].includes(x.role)) refuser('RATTACHEMENT IMPOSSIBLE', 'vérifier le chat et la commande dédiée à son rôle');
    reg[attente] = { ...x, clos: true, statut: 'clos', remplace_par: chat };
    reg[chat] = { ...x, chat_id: chat, statut: 'actif', derniere_activite: new Date().toISOString() };
    ecrireJson(fichierChats(cfg), reg);
    return reg[chat];
  });
}
const fichierClear = (cfg) => path.join(cfg.etat, 'clear', 'relais.json');
const clearEnAttente = (cfg) => lireJson(fichierClear(cfg), null)?.statut === 'en_cours';
function relaisSuspendu(registre, chat) {
  const suivi = registre[chat];
  return suivi?.clear_source || suivi?.remplace_par || (suivi?.remplace && registre[suivi.remplace]?.statut !== 'archive');
}
// Prépare une identité de remplacement après création et vérification du chat dans l'application.
export function clearPreparer(cfg, ancien, nouveau) {
  if (!ancien || !nouveau || ancien === nouveau) refuser('CHATS INVALIDES', 'deux identifiants de chat distincts sont requis');
  return verrou(cfg, () => { if (clearEnAttente(cfg)) refuser('RELAIS INTERROMPU', 'récupérer le transfert précédent avant de continuer'); const f = path.join(cfg.etat, 'chats.json'); const reg = registreStocke(cfg); const a = lireRegistreChats(cfg)[ancien];
    if (!a || a.clos || ['archive', 'clos', 'a_creer'].includes(a.statut)) refuser('CHAT INDISPONIBLE', 'chat source absent ou indisponible');
    if (Object.hasOwn(lireRegistreChats(cfg), nouveau) || reg[nouveau] || idsCanaux(cfg).includes(nouveau)) refuser('CHAT DÉJÀ ENREGISTRÉ', nouveau);
    const le = new Date().toISOString(); reg[nouveau] = { ...a, chat_id: nouveau, statut: 'a_creer', clos: false, clear_source: ancien, cree_le: le, derniere_activite: le, taille_contexte: 0, relances: 0, historique: [{ le, action: 'reprise clear préparée depuis ' + ancien }] };
    for (const k of ['etat_ligne', 'dernier_tour', 'remplace_par', 'archive_le', 'relance_demandee', 'derniere_relance', 'derniere_ligne', 'derniere_ligne_le', 'ligne_absente']) delete reg[nouveau][k];
    reg[nouveau] = suiviChat(reg[nouveau]);
    ecrireJson(f, reg); return { ancien, nouveau, prepare: true };
  });
}
// Sur atelier, créer le remplaçant en attente : il ne travaille pas avant le transfert.
export async function clearCreerAtelier(cfg, ancien, fiche) {
  if (cfg.hote !== 'atelier' || (!cfg.appServerSocket && !cfg.appServerFactice)) refuser('APP-SERVER INDISPONIBLE', 'sur le poste, créer le chat avec les outils de l’application');
  const a = lireRegistreChats(cfg)[ancien]; if (!a || a.clos || ['archive', 'clos', 'a_creer'].includes(a.statut)) refuser('CHAT INDISPONIBLE', 'chat source absent ou indisponible');
  if (!String(fiche || '').trim() || !a.modele || !a.titre) refuser('REPRISE INCOMPLÈTE', 'fiche, titre et modèle sont requis');
  if (clearEnAttente(cfg)) refuser('RELAIS INTERROMPU', 'récupérer le transfert précédent avant de continuer');
  const { connecter } = await import('./appserver.mjs'); const s = await connecter(cfg);
  try { const e = cfg.execution || {}; const source = a.prive ? await s.call('thread/read', { threadId: ancien, includeTurns: false }) : null;
    const cwd = source?.thread?.cwd || a.cwd || (cfg.projets?.[a.projet] || {}).chemin || cfg.etat;
    const t = await s.call('thread/start', { model: a.modele, cwd, approvalPolicy: e.approvalPolicy || 'never', sandbox: e.sandbox || 'workspace-write' });
    const nouveau = t.thread?.id; if(nouveau)enregistrementProfil(cfg,nouveau); if (!nouveau) refuser('CHAT NON CRÉÉ', 'identifiant absent');
    await s.call('thread/name/set', { threadId: nouveau, name: a.titre });
    const texte = (a.prive ? CONSIGNE_CHAT_PRIVE + '\n' : '') + 'Reprise du chat précédent. Lis cette fiche, confirme sa réception et attends que le transfert soit confirmé avant toute action.\n\n' + String(fiche).trim() + '\n\n' + REGLE_LIGNE_ETAT;
    await s.call('turn/start', { threadId: nouveau, model: a.modele, effort: a.effort || 'medium', ...parametresTour(cfg), input: [{ type: 'text', text: texte }] });
    clearPreparer(cfg, ancien, nouveau); const rg = await rangerChat(cfg, s, nouveau, a.dossier);
    return { ancien, nouveau, titre: a.titre, hote: cfg.hote, prepare: true, range: !!rg?.range };
  } finally { s.fermer(); }
}
// Le chat de reprise est vérifié dans l'application avant tout transfert.
export function clearRattacher(cfg, ancien, nouveau) {
  if (!ancien || !nouveau || ancien === nouveau) refuser('CHATS INVALIDES', 'deux identifiants de chat distincts sont requis');
  return verrou(cfg, () => {
    if (clearEnAttente(cfg)) refuser('RELAIS INTERROMPU', 'récupérer le transfert précédent avant de continuer');
    const f = path.join(cfg.etat, 'chats.json'); const reg = registreStocke(cfg); const avantReg = structuredClone(reg); const suivis = lireRegistreChats(cfg); const a = suivis[ancien]; const n = suivis[nouveau];
    if (!a || !n) refuser('CHAT INCONNU', 'les deux chats doivent être enregistrés sur le même hôte');
    if (['archive', 'clos'].includes(a.statut) || ['archive', 'clos'].includes(n.statut) || (n.statut === 'a_creer' && n.clear_source !== ancien) || a.clos || n.clos) refuser('CHAT INDISPONIBLE', 'le chat source et son remplaçant doivent être disponibles');
    if (!!a.prive !== !!n.prive || (a.prive && n.clear_source !== ancien)) refuser('RELAIS DIFFÉRENT', 'le remplacement privé doit être préparé pour cette source');
    for (const k of ['role', 'projet', 'objet', 'hote', 'issue', 'campagne']) if ((a[k] || null) !== (n[k] || null)) refuser('RELAIS DIFFÉRENT', 'le champ ' + k + ' ne correspond pas');
    if (JSON.stringify(a.lien || null) !== JSON.stringify(n.lien || null)) refuser('RELAIS DIFFÉRENT', 'le lien ne correspond pas');
    if (a.role === 'AIDE') {
      const canal = canalSuivi(a);
      if (!Object.hasOwn(CANAUX, canal) || canalSuivi(n) !== canal) refuser('RELAIS DIFFÉRENT', 'les canaux AIDE ne correspondent pas');
      const autre = lireObjetAccueil(fichierAide(cfg, autreCanal(canal)));
      if ([ancien, nouveau].includes(autre.chat_id)) refuser('CONFLIT DE CANAUX', 'cet ID appartient à l’autre canal');
    }
    if (['ARCHI', 'PROMPT', 'AIDE'].includes(a.role) && Object.entries(reg).some(([id, x]) => id !== ancien && id !== nouveau && x.role === a.role && (a.role !== 'AIDE' || canalSuivi(x) === canalSuivi(a)) && !x.clos && !['archive', 'clos', 'a_creer'].includes(x.statut))) refuser('CHAT EN DOUBLE', 'un autre chat ' + a.role + ' est encore actif');
    const fichiers = []; const campagnes = listerCampagnes(cfg);
    if (a.campagne && !campagnes.some((c) => c.id === a.campagne)) refuser('SUIVI INTROUVABLE', 'la campagne liée au chat est absente');
    if (a.campagne && a.issue && !campagnes.some((c) => c.id === a.campagne && issues(c).some((i) => i.linear_id === a.issue))) refuser('SUIVI INTROUVABLE', 'l’issue liée au chat est absente de la campagne');
    for (const c of campagnes) {
      let modifie = false;
      if (c.chat === ancien) { c.chat = nouveau; c.recreer_chat=false; modifie = true; }
      if (c.voie_recette?.chat === ancien) { c.voie_recette.chat = nouveau; modifie = true; }
      for (const item of c.items || []) for (const i of item.type === 'milestone' ? item.issues || [] : [item]) {
        if (i.cadreur?.chat === ancien) { i.cadreur.chat = nouveau; modifie = true; }
      }
      if (modifie) fichiers.push({ fichier: fichierCampagne(cfg, c.id), avant: lireJson(fichierCampagne(cfg, c.id)), apres: c });
    }
    if (['AUTO', 'SUP'].includes(a.role) && !fichiers.some((x) => x.avant.chat === ancien)) refuser('SUIVI INTROUVABLE', 'la campagne ne référence pas le chat source');
    if (a.role==='PROMPT'){
      const f=path.join(cfg.etat,'usages.json'),avant=lireJson(f,null),apres=structuredClone(avant);
      const canal=apres?.fils.find(x=>x.canal==='prompt');
      if(canal?.id!==ancien||canal.reservation||canal.archiveEnAttente)refuser('REPRISE SUSPENDUE','vérifier le principal');
      canal.id=nouveau;apres.historique.push({canal:'prompt',ancien,nouveau,version:VERSION,le:new Date().toISOString()});
      fichiers.push({fichier:f,avant,apres});
    }
    if (a.role === 'AIDE') { const fa = fichierAide(cfg, canalSuivi(a)); const aide = lireJson(fa, null); if (!aide || aide.chat_id !== ancien) refuser('SUIVI INTROUVABLE', 'le registre AIDE ne référence pas le chat source'); fichiers.push({ fichier: fa, avant: aide, apres: { ...aide, chat_id: nouveau } }); }
    const le = new Date().toISOString();
    reg[ancien] = { ...a, statut: 'clos', clos: true, remplace_par: nouveau, historique: [...(a.historique || []), { le, action: 'relais clear vers ' + nouveau }] };
    reg[nouveau] = { ...n, statut: a.statut, clos: false, remplace: ancien, historique: [...(n.historique || []), { le, action: 'reprise clear de ' + ancien }] }; delete reg[nouveau].clear_source;
    reg[ancien] = suiviChat(reg[ancien]); reg[nouveau] = suiviChat(reg[nouveau]);
    const relais = { statut: 'en_cours', ancien, nouveau, fichiers: [...fichiers, { fichier: f, avant: avantReg, apres: reg }] };
    ecrireJson(fichierClear(cfg), relais);
    const termines = [];
    try { for (const x of relais.fichiers) { ecrireJson(x.fichier, x.apres); termines.push(x); } ecrireJson(fichierClear(cfg), { ancien, nouveau, statut: 'termine' }); }
    catch (e) { for (const x of termines.reverse()) ecrireJson(x.fichier, x.avant); ecrireJson(fichierClear(cfg), { ancien, nouveau, statut: 'restaure' }); throw e; }
    return { ancien, nouveau, rattache: true, suivis: fichiers.map((x) => path.basename(x.fichier)), consigne: 'Vérifier le chat de reprise, puis archiver le chat précédent sans le supprimer.' };
  });
}
export function clearRecuperer(cfg) {
  return verrou(cfg, () => { const f = fichierClear(cfg); const r = lireJson(f, null); if (!r || r.statut !== 'en_cours') return { action: 'rien' };
    const permis = (p) => p === path.join(cfg.etat, 'chats.json') || p === fichierAide(cfg) || p === fichierAide(cfg, 'aide') || (path.dirname(p) === dossierCampagnes(cfg) && path.extname(p) === '.json');
    for (const x of r.fichiers || []) { if (!permis(x.fichier)) refuser('RELAIS INVALIDE', 'chemin hors registre'); const v = lireJson(x.fichier, null); const s = JSON.stringify(v); if (s !== JSON.stringify(x.avant) && s !== JSON.stringify(x.apres)) refuser('REGISTRE MODIFIÉ', 'le suivi a changé depuis le transfert ; conservation des données'); }
    for (const x of r.fichiers || []) ecrireJson(x.fichier, x.avant);
    ecrireJson(f, { ancien: r.ancien, nouveau: r.nouveau, statut: 'restaure' }); return { action: 'restaure', ancien: r.ancien, nouveau: r.nouveau };
  });
}
export function clearMarquerArchive(cfg, ancien, nouveau) {
  return verrou(cfg, () => { if (clearEnAttente(cfg)) refuser('RELAIS INTERROMPU', 'récupérer le transfert précédent avant de continuer'); const f = fichierChats(cfg); const reg = registreStocke(cfg); const a = reg[ancien]; const n = reg[nouveau];
    if (!a || !n || a.remplace_par !== nouveau || n.remplace !== ancien) refuser('RELAIS NON VÉRIFIÉ', 'transfert absent ou différent');
    const le = new Date().toISOString(); reg[ancien] = { ...a, statut: 'archive', archive_le: le, historique: [...(a.historique || []), { le, action: 'archivage clear confirmé' }] };
    reg[ancien] = suiviChat(reg[ancien]);
    ecrireJson(f, reg); return { ancien, nouveau, archive: true };
  });
}
async function rangerChat(cfg, s, chat, dossier) {
  const nom = sectionDe(dossier); if (!nom) return null;
  const l = await s.call('threadSection/list', {}).catch(() => null); let sec = (l?.data || []).find((x) => x.name === nom);
  if (!sec && l) sec = (await s.call('threadSection/create', { name: nom }).catch(() => null))?.section || null;
  if (!sec?.id) return { range: false, dossier: nom };
  await s.call('thread/section/move', { threadId: chat, sectionId: sec.id }).catch(() => null); return { range: true, dossier: nom };
}
// ----- lanceur -----
export const LANCEUR = { cadrage: { role: 'CADRE', tache: 'cadrage' }, prototype: { role: 'PROTO', tache: 'prototype' }, issue: { role: 'DEV', tache: 'dev' }, iteration: { role: 'DEV', tache: 'dev' },
  clear: { clear: true },
  milestone: { role: 'MS', tache: 'pilotage' }, test: { role: 'TEST', tache: 'recette-milestone' }, cloture: { role: 'BILAN', tache: 'finalisation' }, nettoyeur: { role: 'RELAIS', tache: 'automatisation', criticite: 'leger' },
  'cadrage-court': { inline: true, tache: 'cadrage' }, finaliser: { inline: true, tache: 'finalisation' }, projet: { inline: true, tache: 'cadrage' }, menage: { inline: true, tache: 'pilotage', criticite: 'leger' },
  archi: { role: 'ARCHI', fixe: true }, evolution: { role: 'ARCHI', fixe: true }, poste: { direct: true }, discuter: { role: 'PROJET', tache: 'discussion', nouveau: true }, discute: { role: 'PROJET', tache: 'discussion', nouveau: true }, discussion: { role: 'PROJET', tache: 'discussion', nouveau: true }, // v2.18 : toujours un nouveau chat ; v2.18.1 : alias
  digest: { direct: true }, etat: { direct: true }, point: { direct: true }, modele: { direct: true }, accueil: { direct: true }, aide: { direct: true }, livrer: { direct: true }, pause: { direct: true }, reprendre: { direct: true }, campagne: { direct: true }, fournisseur: { direct: true }, abonnement: { direct: true }, tableau: { direct: true } }; // v2.19.2 ; 3.3 : tableau (lecture seule, url du tableau de bord)
function registresFusionnes(cfg) {
  const local = Object.fromEntries(Object.entries(lireRegistreChats(cfg)).map(([k, v]) => [k, { ...v, chat_id: k, hote: v.hote || cfg.hote }]));
  if (!cfg.registre_distant) return local;
  try { const d = viaAtelier(cfg, ['chats']); return { ...Object.fromEntries(Object.entries(d).filter(([, v]) => appartientAuWorkflow(v)).map(([k, v]) => [k, { ...suiviChat(v), chat_id: k, hote: v.hote || 'atelier' }])), ...local }; } catch { return local; }
}
export async function lancerCommande(cfg, { commande, args = [], depuisModele = null, depuisRole = null, fiche = '', projet = null, criticite = null, garder = null, nouveau = false, prive = false, deblocageAutomatique = false }) {
  const spec = LANCEUR[commande]; if (!spec) refuser('COMMANDE INCONNUE', '$dev ' + commande);
  if (spec.clear) return { action: 'executer_ici', commande: '$dev clear', consigne: avecProfil('Reprendre le chat courant selon references/clear.md ; ne pas déléguer, ne pas archiver tant que le relais et le registre ne sont pas vérifiés. Vérifier la confirmation de réception de la fiche avant le rattachement.') };
  if (prive && (spec.direct || spec.inline)) refuser('CHAT DÉDIÉ REQUIS', '--prive accompagne la création d’un chat dédié');
  if (spec.fixe) return lancerArchi(cfg, { commande, args, fiche, prive });
  const ligneCommande = '$dev ' + [commande, ...args].join(' ');
  if (['accueil', 'aide'].includes(commande)) return { action: 'executer_ici', commande: ligneCommande,
    resultat: executer([commande, ...args], cfg), consigne: 'Appliquer le plan du canal demandé avec les outils de l’application et vérifier son résultat.' };
  if (spec.direct && !['poste', 'campagne', 'livrer'].includes(commande)) { try { return { action: 'executer_ici', commande: ligneCommande, resultat: executer([commande, ...args], cfg), consigne: 'commande déterministe exécutée par le lanceur : recopie resultat (ou son champ rendu/__texte) tel quel' }; } catch (e) { if (e instanceof Refus) throw e; } } // v2.19.2
  if (spec.direct) return { action: 'executer_ici', commande: ligneCommande, consigne: 'commande déterministe : node <pilote> ' + [commande, ...args].join(' ') + (commande === 'point' ? ' --texte, puis recopier la sortie telle quelle (lecture seule)' : '') + ', aucun modèle requis' };
  const r = router(cfg, { tache: spec.tache, criticite: spec.criticite || criticite || 'standard' });
  const cadre = spec.role === 'CADRE';
  const projetVerifie=!!projet && projet!=='general';
  if (cadre && garder && nouveau) refuser('CHOIX INCOMPATIBLES', 'Choisir --garder <chat> ou --nouveau');
  // Un déblocage interne conserve son identité stable, y compris après une interruption.
  const cadreNeuf = cadre && !garder && !deblocageAutomatique && (nouveau || cfg.cadreur_neuf_par_defaut === true);
  if (cadre && projet && !prive && !nouveau && !garder && !cadreNeuf) {
    const dossiers=demandeCoordination(cfg,[projet,'trouver'],{});
    if (dossiers.length) {
      const id=dossiers[0].cadre, x=registresFusionnes(cfg)[id];
      if (!x || x.clos || x.prive || x.role!=='CADRE' || x.statut==='archive') refuser('CADRE INDISPONIBLE','Vérifier le transfert du responsable avant toute reprise');
      return {action:'ouvrir',chat:id,hote:x.hote,titre:x.titre,modele:x.modele,dossiers,ligne:'→ '+x.titre,poster:ligneCommande+'\n'+fiche};
    }
  }
  const ici = !cadreNeuf && !(cadre && garder) && !prive && !spec.nouveau && depuisModele && String(depuisModele).replace(/^[a-z]+\d*\//, '') === r.modele && !['AIDE', 'PROMPT', 'ARCHI', 'AUTO', 'SUP', 'PROJET'].includes(String(depuisRole || '').toUpperCase()); // v2.18 : un chat 💬 PROJET délègue toujours // ARCHI et les orchestrateurs délèguent toujours (v2.6.3)
  if (ici) return { action: 'executer_ici', commande: ligneCommande, modele: r.modele, consigne: 'le modèle du chat courant est celui du routeur : exécuter ici' };
  const resume = String(fiche || '').trim();
  if (spec.inline) {
    const consigne = lectureProfil + '\n\n' + 'Fiche de lancement (à compléter par la fiche ciblée du pilote si la mission est suivie) :\n' + resume + '\n\nExécute ' + ligneCommande + ' selon le skill ' + path.join(RACINE, 'SKILL.md') + ' (pilote : ' + (cfg.pilote || path.join(RACINE, 'scripts', 'pilote.mjs')) + '). Résume le bilan en cinq lignes maximum. Si une décision ou un GO reste nécessaire, rends la demande complète selon WORKFLOW.md, même au-delà de cinq lignes.';
    if (!cfg.codexExecutable) return { action: 'sous_agent', modele: r.modele, catalogue: r.catalogue, execute: false, consigne };
    const sortie = path.join(os.tmpdir(), 'lanceur-' + process.pid + '.md'); const e = cfg.execution || {};
    const x = spawnSync(cfg.codexExecutable, ['exec', '--ephemeral', '--skip-git-repo-check', '-s', e.sandbox || 'workspace-write', '-c', 'approval_policy="' + (e.approvalPolicy || 'never') + '"', '-m', r.catalogue, '-C', cfg.etat, '-o', sortie], { input: consigne, encoding: 'utf8', windowsHide: true, timeout: 30 * 60000 });
    const res = fs.existsSync(sortie) ? fs.readFileSync(sortie, 'utf8').trim() : ''; fs.rmSync(sortie, { force: true });
    return { action: 'sous_agent', modele: r.modele, execute: true, code: x.status, resultat: res || 'aucune réponse du sous-agent (code ' + x.status + ')' };
  }
  if (spec.nouveau) return lancerDiscussion(cfg, { args, projet, resume, ligneCommande, r, prive });
  const objet = args.join(' ').trim() || commande;
  projet ||= Object.keys(cfg.projets || {}).find((p) => normaliserObjet(objet + ' ' + resume).includes(normaliserObjet(p))) || 'general';
  const t = prive ? identitePrivee(spec.role) : titre(spec.role, projet, objet);
  const reg = cadreNeuf ? {} : registresFusionnes(cfg);
  const vivants = Object.values(reg).filter((x) => x.role === spec.role && !relaisSuspendu(reg, x.chat_id) && ['actif', 'attente_go', 'bloque', 'a_creer'].includes(x.statut || 'actif'));
  const ouvrirExistant = (x) => ({ action: 'ouvrir', chat: x.chat_id, hote: x.hote, titre: x.titre, modele: x.modele, ligne: '→ déjà ouvert : ' + x.titre + ' (' + nomCourt(x.modele) + ', ' + sectionDe(x.dossier) + ')' });
  if (garder) { const x = reg[garder]; if (!vivants.includes(x) || (prive && !x.prive)) refuser('CHAT INCONNU', 'vérifier l’identifiant et le mode privé'); return ouvrirExistant(x); }
  const meme = !prive && vivants.find((x) => !x.prive && normaliserObjet(x.objet) === normaliserObjet(objet) && (x.projet || projet) === projet);
  if (meme) return ouvrirExistant(meme);
  const proches = nouveau || prive ? [] : vivants.filter((x) => !x.prive && proximite(x.objet, objet) >= 0.5);
  const qf = path.join(cfg.etat, 'lanceur-questions.json'); const dejaPosees = lireJson(qf, {});
  if (proches.length && !dejaPosees[spec.role + ':' + normaliserObjet(objet)]) {
    dejaPosees[spec.role + ':' + normaliserObjet(objet)] = new Date().toISOString(); ecrireJson(qf, dejaPosees);
    return { action: 'question', candidats: proches.map((x) => ({ chat: x.chat_id, titre: x.titre })), question: 'Sujet proche d’un chat existant : lequel garder ? Relancer avec --garder <chat> pour le reprendre, ou --nouveau pour en créer un.' };
  }
  const ouverture = cadreNeuf ? 'Fil CADRE neuf. Utiliser uniquement la fiche utile. Vérifier la coordination avant toute action. Le responsable en place conserve sa mission jusqu’à un transfert vérifié. Ne relancer ni archiver aucun ancien fil.\n' : '';
  const consigne = ouverture + 'Fiche de lancement (rédigée par le chat lanceur, à compléter par la fiche ciblée du pilote si la mission est suivie) :\n' + resume + '\n\nCommande à exécuter : ' + ligneCommande + ' (lis ' + path.join(RACINE, 'SKILL.md').replace(/\\/g, '/') + ' et la référence de la commande).';
  try {
    const c = await ouvrirChatTravail(cfg, { role: spec.role, projet, objet, modele: r.modele, consigne, prive, projetVerifie });
    return { action: 'cree', ...(c.coordination412?{coordination412:c.coordination412}:{}), chat: c.chat, hote: c.delegue_a || cfg.hote, titre: c.titre, dossier: sectionDe(c.dossier), modele: r.modele, range: c.range ?? null, ligne: '→ ouvert : ' + c.titre + ' (' + nomCourt(r.modele) + ', ' + sectionDe(c.dossier) + ')' };
  } catch (e) {
    if (!(e instanceof Refus) || !['APP-SERVER INDISPONIBLE', 'CHAT NON CRÉÉ'].includes(e.titre)) throw e;
    const id = 'a_creer-' + randomUUID(); const premier = (prive ? CONSIGNE_CHAT_PRIVE + '\n' : '') + '▣ ' + t.titre + '\nModèle     : ' + r.modele + '\n\n' + consigne;
    inscrireChat(cfg, { chat_id: id, prive, titre: t.titre, role: spec.role, objet, projet, dossier: t.dossier, modele: r.catalogue, hote: cfg.hote, statut: 'a_creer', lien: { type: 'sujet', id: objet }, action: 'à créer à la main (' + e.titre + ')' });
    return { action: 'a_creer', registre: id, bloc: { dossier: sectionDe(t.dossier), titre: t.titre, modele: r.catalogue, premier_message: avecProfil(premier) }, raison: prive ? e.titre : e.message };
  }
}
// v2.18 : $dev discuter <projet> [sujet] : un nouveau chat 💬 PROJET à chaque appel, jamais rouvert (contextes courts), lecture seule, relais par le lanceur.
async function lancerDiscussion(cfg, { args, projet, resume, ligneCommande, r, prive }) {
  const connus = Object.keys(cfg.projets || {}); if (projet && connus.length && !connus.includes(projet) && projet !== 'general') refuser('PROJET INCONNU', projet + ' (projets : ' + connus.join(', ') + ')');
  const premier = !projet && args[0] && connus.includes(args[0]) ? args[0] : null; const p = projet || premier || 'general'; // v2.18.1 : sans projet connu, discussion générale sur les projets en cours
  const sujet = (premier ? args.slice(1) : args).join(' ').trim(); const d = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(' ', ' ').replace(':', 'h');
  const objet = sujet || 'discussion du ' + d.replace(/\s+/g, ' ');
  const consigne = (resume ? 'Fiche de lancement (à compléter par la fiche ciblée du pilote si la mission est suivie) :\n' + resume + '\n\n' : '') + 'Commande : ' + ligneCommande + '. Tu es le chat de discussion 💬 PROJET ' + (p === 'general' ? 'général (tous les projets en cours : point de toutes les campagnes en cours, sans PROJECT.md particulier)' : 'du projet ' + p) + ' : lis ' + path.join(RACINE, 'references', 'discuter.md').replace(/\\/g, '/') + ' et suis-le (lecture seule, relais par le lanceur avec --depuis-role PROJET). Charge le contexte décrit, présente-toi en 5 lignes au plus, puis attends la question du responsable.';
  try {
    const c = await ouvrirChatTravail(cfg, { role: 'PROJET', projet: p, objet, modele: r.modele, consigne, prive });
    return { action: 'cree', chat: c.chat, hote: c.delegue_a || cfg.hote, titre: c.titre, dossier: sectionDe(c.dossier), modele: r.modele, range: c.range ?? null, ligne: '→ ouvert : ' + c.titre + ' (' + nomCourt(r.modele) + ', ' + sectionDe(c.dossier) + ')' };
  } catch (e) {
    if (!(e instanceof Refus) || !['APP-SERVER INDISPONIBLE', 'CHAT NON CRÉÉ'].includes(e.titre)) throw e;
    const t = prive ? identitePrivee('PROJET') : titre('PROJET', p, objet); const id = 'a_creer-' + randomUUID();
    inscrireChat(cfg, { chat_id: id, prive, titre: t.titre, role: 'PROJET', objet, projet: p, dossier: t.dossier, modele: r.catalogue, hote: cfg.hote, statut: 'a_creer', lien: { type: 'sujet', id: objet }, action: 'à créer à la main (' + e.titre + ')' });
    return { action: 'a_creer', registre: id, bloc: { dossier: sectionDe(t.dossier), titre: t.titre, modele: r.catalogue, premier_message: avecProfil((prive ? CONSIGNE_CHAT_PRIVE + '\n' : '') + '▣ ' + t.titre + '\nModèle     : ' + r.modele + '\n\n' + consigne) }, raison: prive ? e.titre : e.message };
  }
}
// ----- ménage -----
// ----- 🏛 ARCHI : chat unique de l'architecte du workflow, sur le poste, modèle fixe hors routeur (archi.md) -----
export const modeleArchi = (cfg) => cfg.modeles.archi || cfg.modeles.cerveau || 'claude-opus-5-6';
const estTitreArchi = (t) => /^🏛\uFE0F?\sARCHI\s·\sworkflow/u.test(String(t || ''));
export function premierMessageArchi(cfg, modele) {
  return ['▣ 🏛 ARCHI — workflow', 'Rôle    : architecte du workflow $dev v' + VERSION + ' : conçoit, outille et vérifie ; n’exécute ni campagne, ni issue, ni livraison',
    'Modèle  : ' + modele + '  ·  Hôte : 💻 local  ·  Dossier : 00 Accueil', lectureProfil, 'Lit     : ' + path.join(RACINE, 'references', 'archi.md') + ' et ' + path.join(RACINE, 'references', 'decisions-workflow.md') + ', puis les seuls fichiers concernés',
    'Badge   : ▸ 🏛 ARCHI · workflow · 💻 local · <modèle>', 'Reprise : si ce chat est recréé, repartir de la fiche de reprise dans ' + path.join(cfg.etat, 'reprises'), REGLE_LIGNE_ETAT].join('\n');
}
function lancerArchi(cfg, { commande, args = [], fiche = '', prive = false }) {
  const ligne = '$dev ' + [commande, ...args].join(' ');
  if (commande === 'evolution' && !args.join(' ').trim()) refuser('SUJET ABSENT', 'usage : $dev evolution <sujet>');
  const resume = String(fiche || '').trim();
  const message = commande === 'evolution' ? (resume ? 'Fiche de lancement (à compléter par la fiche ciblée du pilote si la mission est suivie) :\n' + resume + '\n\n' : '') + ligne : null;
  const vivants = Object.values(registresFusionnes(cfg)).filter((x) => x.role === 'ARCHI' && ['actif', 'attente_go', 'bloque', 'a_creer'].includes(x.statut || 'actif'))
    .sort((a, b) => (a.statut === 'a_creer') - (b.statut === 'a_creer') || String(b.derniere_activite || '').localeCompare(String(a.derniere_activite || '')));
  if (vivants.length) {
    const x = vivants[0];
    if (prive && !x.prive) refuser('CHAT ARCHI EXISTANT', 'inscrire explicitement le chat existant comme privé avant de le reprendre');
    const signalements = vivants.length > 1 ? [vivants.length + ' chats ARCHI vivants au registre : le plus récent est gardé, les autres sont à signaler à $dev menage'] : [];
    if (x.statut === 'a_creer') return { action: 'ouvrir', chat: x.chat_id, statut: 'a_creer', titre: TITRE_ARCHI, signalements, ligne: '→ ' + TITRE_ARCHI + ' est déjà à créer à la main (bloc rendu au premier appel) : aucun doublon créé', ...(message ? { poster: message } : {}) };
    return { action: 'ouvrir', chat: x.chat_id, hote: x.hote || 'local', titre: TITRE_ARCHI, modele: x.modele, signalements, ...(message ? { poster: message, ensuite: 'poster le message dans ce chat (outil de l’application), puis l’ouvrir' } : { ensuite: 'ouvrir le chat, sans rien poster' }),
      ligne: '→ ouvert : ' + TITRE_ARCHI + ' (' + nomCourt(x.modele) + ', 00 Accueil)' };
  }
  if (cfg.hote !== 'local') refuser('CHAT ARCHI SUR LE POSTE', TITRE_ARCHI + ' vit sur le poste : lancer ' + ligne + ' depuis le poste (' + TITRE_ACCUEIL + '), jamais depuis ' + cfg.hote);
  const modele = modeleArchi(cfg); const id = 'a_creer-archi-' + Date.now();
  inscrireChat(cfg, { chat_id: id, prive, titre: TITRE_ARCHI, role: 'ARCHI', objet: 'workflow', projet: 'workflow', dossier: DOSSIERS.ARCHI, modele, hote: 'local', statut: 'a_creer', lien: { type: 'sujet', id: 'workflow' }, action: 'à créer à la main (le poste n’a pas d’app-server)' });
  return { action: 'a_creer', registre: id, bloc: { dossier: DOSSIERS.ARCHI, titre: TITRE_ARCHI, modele, catalogue: catalogue(cfg, modele), premier_message: premierMessageArchi(cfg, modele) + (message ? '\n\n' + message : '') },
    ensuite: 'créer le chat avec ce bloc, le ranger dans 00 Accueil, puis : node <pilote> archi enregistrer <chat_id>' };
}
export function enregistrerArchi(cfg, id, modele) {
  if (!id) refuser('CHAT ABSENT', 'usage : pilote.mjs archi enregistrer <chat_id> [--modele <modèle>]');
  const reg = lireRegistreChats(cfg);
  for (const [k, v] of Object.entries(reg)) if (k !== id && v.role === 'ARCHI' && !v.clear_source && v.statut === 'a_creer') inscrireChat(cfg, { chat_id: k, statut: 'clos', action: 'remplacé par le chat ' + id });
  return inscrireChat(cfg, { chat_id: id, prive: Object.values(reg).some((x) => x.role === 'ARCHI' && !x.clear_source && x.statut === 'a_creer' && x.prive), role: 'ARCHI', titre: TITRE_ARCHI, objet: 'workflow', projet: 'workflow', dossier: DOSSIERS.ARCHI, modele: modele || reg[id]?.modele || modeleArchi(cfg), hote: 'local', lien: { type: 'sujet', id: 'workflow' }, statut: 'actif', action: 'chat ARCHI enregistré' });
}
// ----- ménage -----
const PASTILLE_ROLE = /^(🟢|🟠|🔷|🔵|🤖|🟣|🎨|🧪|⚙️|📘|❓|💬|🏛\uFE0F?)\s(AUTO|SUP|MS|DEV|CADRE|PROTO|TEST|RELAIS|BILAN|AIDE|PROJET|ARCHI)\s·\s(.+)$/u;
function taillesSessions(racine, ids = null, detail = false) {
  const voulus = ids ? new Set(ids) : null; if (voulus?.size === 0) return {}; const chemins = {}; const pile = [racine];
  while (pile.length) { const d = pile.pop(); let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const x of l) { const p = path.join(d, x.name); if (x.isDirectory()) pile.push(p); else { const m = x.name.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/); if (m && (!voulus || voulus.has(m[1]))) chemins[m[1]] = p; } } }
  const res = {};
  for (const [id, p] of Object.entries(chemins)) { try { const t = fs.statSync(p).size; const n = Math.min(t, 4 * 1048576); const fd = fs.openSync(p, 'r'); const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, t - n); fs.closeSync(fd);
    const m = [...b.toString('utf8').matchAll(/"last_token_usage":\{"input_tokens":(\d+)/g)].at(-1); if (m) {
      if (!detail) res[id] = Number(m[1]);
      else {
        const ligne=b.toString('utf8').split('\n').filter(l=>l.includes('"last_token_usage"')).at(-1);
        const info=JSON.parse(ligne)?.payload?.info;
        res[id]={utilise:info?.last_token_usage?.input_tokens,capacite:info?.model_context_window,fiable:true};
      }
    } } catch {} }
  return res; // contexte réel du dernier tour ; absent = inconnu (jamais estimé par la taille du fichier)
}
export function donneesMenage(cfg, ids = null) {
  const camp = listerCampagnes(cfg).map((c) => ({ id: c.id, statut: c.statut, chat: c.chat || null, voie: c.voie_recette?.chat || null, issues: issues(c).map((i) => ({ id: i.linear_id, statut: i.statut })) }));
  const chats = lireRegistreChats(cfg); const suivis = ids ? ids.filter((id) => Object.hasOwn(chats, id)) : Object.keys(chats);
  return { chats, coordination:[...chatsProteges(cfg,chats)], campagnes: camp, tailles: taillesSessions(path.join(os.homedir(), '.codex', 'sessions'), suivis), aide: lireJson(fichierAide(cfg), {}).chat_id || null, assistance: lireJson(fichierAide(cfg, 'aide'), {}).chat_id || null };
}
export function analyserMenage(cfg, { chats = [], maintenant = new Date(), linear = {} } = {}) {
  if (cfg.registre_distant && !chats.some((c) => c.hote === 'atelier')) { try { chats = [...chats, ...viaAtelier(cfg, ['chats-app'])]; } catch {} }
  const conf = { seuil: cfg.chats?.seuil_contexte ?? 300000, dormant: cfg.chats?.dormant_jours ?? 14, archive: cfg.chats?.archive_apres_heures != null ? cfg.chats.archive_apres_heures / 24 : (cfg.chats?.archive_apres_jours ?? 1 / 24) }; // v2.6.2 : en heures (1 h)
  const ids = chats.map((c) => c.id); const loc = donneesMenage(cfg, ids); let dist = { chats: {}, campagnes: [], tailles: {}, aide: null };
  if (cfg.registre_distant) { try { dist = viaAtelier(cfg, ['menage-donnees', '--ids', ids.join(',') || '-']); } catch {} }
  const reg = { ...Object.fromEntries(Object.entries(dist.chats).filter(([, v]) => appartientAuWorkflow(v)).map(([k, v]) => [k, { ...suiviChat(v), hote: v.hote || 'atelier' }])), ...Object.fromEntries(Object.entries(loc.chats).map(([k, v]) => [k, { ...v, hote: v.hote || cfg.hote }])) };
  const campagnes = [...dist.campagnes, ...loc.campagnes]; const tailles = { ...dist.tailles, ...loc.tailles };
  const aides = new Set([loc.aide, loc.assistance, dist.aide, dist.assistance].filter(Boolean));
  const issuesCloses = new Set(campagnes.flatMap((c) => c.issues.filter((i) => i.statut === 'close').map((i) => i.id)));
  for (const [id, etatL] of Object.entries(linear)) if (/merg|termin|done|cancel|annul|prod|sandbox/i.test(etatL)) issuesCloses.add(id);
  const campEnCours = new Set(campagnes.filter((c) => c.statut === 'en_cours').flatMap((c) => [c.chat, c.voie]).filter(Boolean));
  const jours = (d) => d ? (maintenant - Date.parse(d)) / 86400000 : 0;
  const lignes = []; const rappels = []; const proteges = [];
  const vivants = chats.filter((c) => !(c.archive ?? c.archived));
  const parCle = {};
  for (const c of vivants) {
    const r = reg[c.id];
    if (!Object.hasOwn(reg, c.id) || (c.hote && r.hote && c.hote !== r.hote) || ['a_creer', 'archive'].includes(r.statut) || relaisSuspendu(reg, c.id)) continue;
    const t = r.prive || estAccueil(r) ? r.titre : c.titre ?? c.title ?? r.titre ?? '';
    const m = t.match(PASTILLE_ROLE) || (['CADRE','DEV'].includes(r.role)&&enArbre(t)?[t]:null); const role = r.role;
    const archi = role === 'ARCHI' || estTitreArchi(t); // jamais archivé, clos ni recréé par le ménage ; peut être signalé trop lourd
    const protege = loc.coordination.includes(c.id) || dist.coordination?.includes(c.id) || archi || role === 'AIDE' || estTitreAide(t) || aides.has(c.id) || campEnCours.has(c.id) || r?.orchestrateur && campEnCours.has(c.id);
    if (protege) proteges.push(c.id);
    const maj = c.maj || c.updatedAt || r?.derniere_activite; const age = jours(maj);
    if ((r.prive ? r.statut === 'attente_go' : /⏸ GO/.test(t)) && age > 1) rappels.push('⏸ GO en souffrance depuis ' + Math.round(age * 24) + ' h : ' + t);
    if ((r.prive ? r.statut === 'bloque' : /⛔/.test(t)) && age > 2) rappels.push('⛔ bloqué depuis ' + Math.round(age) + ' j : ' + t);
    const ajout = (categorie, action, sure, ops) => lignes.push({ n: lignes.length + 1, chat: c.id, hote: r.hote || cfg.hote, prive: !!r.prive, titre: t, categorie, action, sure, ops });
    const lien = r?.lien || (r?.issue ? { type: 'issue', id: r.issue } : r?.campagne ? { type: 'campagne', id: r.campagne } : null);
    const objetClos = lien && ((lien.type === 'issue' && issuesCloses.has(lien.id)) || (lien.type === 'campagne' && campagnes.some((x) => x.id === lien.id && x.statut === 'close')) || r?.statut === 'clos');
    const estClos = r.prive ? r.statut === 'clos' : /✅\s*$/.test(t);
    if (role && !protege && !r.prive) { const cle = role + '|' + normaliserObjet(r.objet || m?.[3] || t); (parCle[cle] ||= []).push({ c, maj }); }
    const taille = tailles[c.id] || r?.taille_contexte || 0;
    if (protege) { if (archi && taille > conf.seuil) ajout('trop_lourd', r.prive ? REPRISE_PRIVEE : 'contexte estimé ' + Math.round(taille / 1000) + 'k tokens : ARCHI écrit sa fiche de reprise, puis le responsable le recrée à la main (jamais archivé par le ménage)', false, []); continue; }
    if (objetClos && !estClos) ajout('a_cloturer', 'poster le bilan, puis passer en ✅', true, [{ type: 'cloturer', titre: t.replace(/\s·\s(⏸ GO|⛔ BLOQUÉ)$/u, '') + ' · ✅' }]);
    else if (estClos && age > conf.archive) ajout('a_archiver', '✅ depuis ' + (age >= 1 ? Math.round(age) + ' j' : Math.round(age * 24) + ' h') + ' : déplacer dans 99 Archives', true, [{ type: 'archiver' }]);
    else if (!estClos && age > conf.dormant) ajout('dormant', 'sans activité depuis ' + Math.round(age) + ' j : reprendre, mettre en pause ou archiver ?', false, [{ type: 'dormant' }]);
    if (role && (!m || (DOSSIERS[role] && c.dossier && sectionDe(DOSSIERS[role]) !== c.dossier))) {
      const ops = []; if (!m && r) ops.push({ type: 'renommer', titre: titre(role, r.projet || 'general', r.objet || t, null, r.campagne).titre }); if (DOSSIERS[role] && c.dossier !== sectionDe(DOSSIERS[role])) ops.push({ type: 'ranger', dossier: sectionDe(DOSSIERS[role]) });
      if (ops.length) ajout('mal_nomme', ops.map((o) => o.type === 'renommer' ? 'renommer en « ' + o.titre + ' »' : 'ranger dans ' + o.dossier).join(', '), true, ops); }
    if (r?.ligne_absente && !estClos) ajout('sans_ligne', 'dernier message sans ligne d’état : le lui rappeler', false, []);
    if (taille > conf.seuil) ajout('trop_lourd', r.prive ? REPRISE_PRIVEE : 'contexte estimé ' + Math.round(taille / 1000) + 'k tokens : fiche de reprise, recréer, archiver l’ancien', false, [{ type: r.prive ? 'proposer_clear' : 'recreer' }]);
  }
  for (const l of Object.values(parCle)) if (l.length > 1) { l.sort((a, b) => String(b.maj).localeCompare(String(a.maj))); for (const x of l.slice(1)) lignes.push({ n: lignes.length + 1, chat: x.c.id, hote: reg[x.c.id].hote || cfg.hote, titre: x.c.titre ?? x.c.title, categorie: 'doublon', action: 'doublon de « ' + (l[0].c.titre ?? l[0].c.title) + ' » : garder le plus récent, archiver celui-ci', sure: false, ops: [{ type: 'archiver' }] }); }
  const date = maintenant.toISOString().slice(0, 10); const dossier = path.join(cfg.etat, 'menage'); fs.mkdirSync(dossier, { recursive: true });
  const totaux = {}; for (const l of lignes) totaux[l.categorie] = (totaux[l.categorie] || 0) + 1;
  for (const l of lignes) {
    const x = reg[l.chat]; l.statut_chat = x.statut; l.activite_chat = x.derniere_activite || null;
  }
  const analyse = { perimetre_verifie: true, date: maintenant.toISOString(), lignes, rappels, proteges, totaux };
  ecrireJson(path.join(dossier, 'derniere.json'), analyse); ecrireJson(path.join(dossier, date + '.json'), analyse);
  const texte = [...rappels, ...lignes.map((l) => l.n + '. ' + l.titre + ' — ' + l.categorie + ' — ' + l.action + ' — ' + (l.sure ? 'sûre' : 'à décider'))];
  let rapport = texte;
  if (texte.length > 39) { fs.writeFileSync(path.join(dossier, date + '.md'), '# Ménage du ' + date + '\n\n' + texte.map((x) => '- ' + x).join('\n') + '\n'); rapport = [...rappels.slice(0, 10), ...Object.entries(totaux).map(([k, v]) => k + ' : ' + v + ' chat(s)'), 'Détail : ' + path.join(dossier, date + '.md')]; }
  rapport.push('Totaux : ' + (Object.entries(totaux).map(([k, v]) => k + ' ' + v).join(', ') || 'rien à faire') + ' · appliquer : $dev menage appliquer surs | <numéros> | tout');
  const attente = lignes.filter((l) => !l.sure).length; ecrireJson(path.join(dossier, 'attente.json'), { n: attente, le: maintenant.toISOString() });
  if (cfg.registre_distant) { try { viaAtelier(cfg, ['menage-attente', String(attente)]); } catch {} }
  return { rapport: rapport.slice(0, 40), lignes: lignes.length, totaux, proteges_ids: proteges.join(','), en_attente_decision: attente, fichier: path.join(dossier, date + '.json') };
}
function operationMenage(x, o) {
  if (!x.prive) return o;
  const type = o.type === 'recreer' ? 'proposer_clear' : o.type;
  return { type, chat: o.chat, titre: x.titre, dossier: x.dossier, categorie: o.categorie,
    ...(type === 'proposer_clear' ? { consigne: REPRISE_PRIVEE } : {}) };
}
async function executerOpsChats(cfg, ops) {
  const suivis = lireRegistreChats(cfg);
  const proteges = new Set(listerCampagnes(cfg).filter((c) => c.statut === 'en_cours').flatMap((c) => [c.chat, c.voie_recette?.chat]));
  for(const chat of chatsProteges(cfg,suivis)) proteges.add(chat);
  const admises = ops.filter((o) => Object.hasOwn(suivis, o.chat) && (!suivis[o.chat].hote || suivis[o.chat].hote === cfg.hote) && !relaisSuspendu(suivis, o.chat) &&
    !['archive', 'a_creer'].includes(suivis[o.chat].statut) && !['ARCHI', 'PROMPT', 'AIDE'].includes(suivis[o.chat].role) &&
    !proteges.has(o.chat) && ['archiver', 'cloturer', 'renommer', 'ranger', 'recreer', 'proposer_clear'].includes(o.type));
  if (!admises.length) return [];
  const { connecter } = await import('./appserver.mjs'); const s = await connecter(avecMode(cfg)); const res = [];
  try { for (const operation of admises) { const x = suivis[operation.chat];
    const o = operationMenage(x, operation); try {
    if (o.type === 'renommer') await s.call('thread/name/set', { threadId: o.chat, name: o.titre });
    else if (o.type === 'ranger') await rangerChat(cfg, s, o.chat, o.dossier);
    else if (o.type === 'archiver') { await rangerChat(cfg, s, o.chat, '99 Archives'); await s.call('thread/archive', { threadId: o.chat }); }
    else if (o.type === 'cloturer') { const reg = lireRegistreChats(cfg)[o.chat] || {}; await s.call('turn/start', { threadId: o.chat, model: reg.modele, effort: 'low', ...parametresTour(cfg), input: [{ type: 'text', text: 'Ménage : l’objet de ce chat est clos. Écris son bilan en 5 lignes au plus (résultat, preuves, suite), sans autre action.' }] }).catch(() => null); await s.call('thread/name/set', { threadId: o.chat, name: o.titre }); }
    else if (o.type === 'proposer_clear') {
      await s.call('turn/start', { threadId: o.chat, model: x.modele, effort: 'low', ...parametresTour(cfg), input: [{ type: 'text', text: REPRISE_PRIVEE }] });
    }
    else if (o.type === 'recreer') { const reg = lireRegistreChats(cfg)[o.chat] || {}; await s.call('turn/start', { threadId: o.chat, model: reg.modele, effort: 'low', ...parametresTour(cfg), input: [{ type: 'text', text: 'Ménage : ce chat est trop lourd. Écris une fiche de reprise concise avec les numéros et options des choix ouverts dans ' + path.join(cfg.etat, 'reprises', o.chat + '.md') + ', puis arrête-toi ; il sera recréé à partir de cette fiche.' }] }).catch(() => null); }
    res.push({ ...o, fait: true });
  } catch (e) { res.push({ ...o, fait: false, erreur: x.prive ? 'opération impossible' : e.message }); } } } finally { s.fermer(); }
  for (const o of res.filter((x) => x.fait)) { const st = { archiver: 'archive', cloturer: 'clos' }[o.type]; inscrireChat(cfg, { chat_id: o.chat, ...(st ? { statut: st } : {}), ...(o.type === 'renommer' || o.type === 'cloturer' ? { titre: o.titre } : {}), action: 'ménage : ' + o.type }); }
  return res;
}
export async function appliquerMenage(cfg, selection = 'surs', { chats = null, maintenant = new Date(), linear = {} } = {}) {
  let analyse = lireJson(path.join(cfg.etat, 'menage', 'derniere.json'), null);
  if (chats || !analyse) { analyserMenage(cfg, { chats: chats || [], maintenant, linear }); analyse = lireJson(path.join(cfg.etat, 'menage', 'derniere.json'), null); }
  if (analyse.perimetre_verifie !== true) refuser('ANALYSE À REFAIRE', 'relire les chats puis relancer le ménage avant d’appliquer cet ancien lot. ' + REPRISE_PRIVEE);
  const nums = /^[\d,\s]+$/.test(selection) ? new Set(selection.split(/[,\s]+/).filter(Boolean).map(Number)) : null;
  const suivis = registresFusionnes(cfg);
  const admissibles = analyse.lignes.filter((l) => {
    const x = suivis[l.chat];
    return Object.hasOwn(suivis, l.chat) && (!l.hote || l.hote === x.hote) && !!x.prive === !!l.prive &&
      x.statut === l.statut_chat && (x.derniere_activite || null) === l.activite_chat &&
      !['archive', 'a_creer'].includes(x.statut) && !relaisSuspendu(suivis, l.chat) && l.categorie !== 'hors_registre';
  });
  const choisies = admissibles.filter((l) => selection === 'surs' ? l.sure : selection === 'tout' ? l.categorie !== 'dormant' : nums?.has(l.n));
  const proteges = new Set([...chatsProteges(cfg,suivis), ...analyse.proteges, ...Object.entries(suivis).filter(([, x]) => ['AIDE', 'PROMPT', 'ARCHI'].includes(x.role)).map(([id]) => id),
    ...listerCampagnes(cfg).filter((c) => c.statut === 'en_cours').flatMap((c) => [c.chat, c.voie_recette?.chat])]);
  const ops = choisies.flatMap((l) => {
    const x = suivis[l.chat];
    return l.ops.filter((o) => ['archiver', 'cloturer', 'renommer', 'ranger', 'recreer', 'proposer_clear'].includes(o.type) &&
      !(proteges.has(l.chat) && ['archiver', 'cloturer', 'recreer'].includes(o.type))).map((o) => ({
      ...operationMenage(x, { type: o.type, chat: l.chat, titre: o.titre, dossier: o.dossier, categorie: l.categorie }),
      hote: x.hote, n: l.n
    }));
  });
  const surAtelier = ops.filter((o) => o.hote === 'atelier' || (o.hote === cfg.hote && (cfg.appServerSocket || cfg.appServerFactice)));
  const outil = ops.filter((o) => !surAtelier.includes(o));
  let faits = [];
  if (surAtelier.length) faits = cfg.registre_distant && !cfg.appServerSocket ? viaAtelier(cfg, ['menage-executer', '--json-stdin'], JSON.stringify(surAtelier)) : await executerOpsChats(cfg, surAtelier);
  for (const o of outil) inscrireChat(cfg, { chat_id: o.chat, ...(o.type === 'archiver' ? { statut: 'archive' } : o.type === 'cloturer' ? { statut: 'clos', titre: o.titre } : {}), action: 'ménage : ' + o.type + ' (outil de l’application)' });
  const compte = (l) => Object.entries(l.reduce((a, o) => (a[o.categorie] = (a[o.categorie] || 0) + 1, a), {})).map(([k, v]) => k + ':' + v).join(', ') || 'aucune';
  const enAttente = admissibles.filter((l) => !choisies.includes(l));
  return { selection, applique_texte: compte(ops), en_attente_texte: compte(enAttente.map((l) => ({ categorie: l.categorie }))), faits_par_pilote: faits, operations_outil: outil.map((o) => ({ chat: o.chat, type: o.type, titre: o.titre, ...(o.type === 'proposer_clear' ? { consigne: REPRISE_PRIVEE } : {}), dossier: o.type === 'archiver' ? '99 Archives' : o.dossier })), proteges_ids: analyse.proteges.join(',') };
}

export const ligneMenage = (cfg) => { const a = lireJson(path.join(cfg.etat, 'menage', 'attente.json'), {}); return a.n > 0 ? ['Ménage : ' + a.n + ' actions en attente de décision'] : []; };
// ---------- chats de travail sur le poste (livraisons) et tâches planifiées déclarées ----------
export const MESSAGE_CHAT_LOCAL = 'aucun chat interactif n’est créé sur le poste ; une livraison passe uniquement par $dev livrer <campagne> (exécuteur déterministe au premier plan, plan figé au GO, répétition à blanc d’abord)';
export function chatLocalDisponible(cfg) { return !!cfg.chat_local?.actif; }
export function signalementsLivraison(cfg, c) { if (c.hote_livraison !== 'local') return []; if (c.livraison_echec) return ['⛔ livraison de ' + c.id + ' arrêtée : ' + String(c.livraison_echec.message || '').split('\n')[0]]; return ['livraison de ' + c.id + ' : préparer plan-livraison.md sur atelier, ⏸ GO du responsable (livraison-go), puis $dev livrer ' + c.id + ' depuis le poste ; ' + MESSAGE_CHAT_LOCAL]; }
const fichierTache = (cfg, nom) => path.join(cfg.etat, 'taches', nom + '.json');
export function noterTacheReussie(cfg, nom, detail = {}) { ecrireJson(fichierTache(cfg, nom), { derniere_reussite: new Date().toISOString(), ...detail }); }
export function etatTaches(cfg) {
  return (cfg.taches_planifiees || []).map((t) => {
    const r = { nom: t.nom, frequence: t.frequence, role: t.role, protegee: t.protegee !== false, derniere_reussite: lireJson(fichierTache(cfg, t.nom), {}).derniere_reussite || null };
    if (process.platform === 'win32') {
      const q = spawnSync('powershell.exe', ['-NoProfile', '-Command', "$i = Get-ScheduledTask -TaskName '" + t.nom.replace(/'/g, "''") + "' -EA SilentlyContinue | Get-ScheduledTaskInfo; if ($i) { @{ derniere_execution = $i.LastRunTime.ToString('o'); resultat = $i.LastTaskResult; prochaine = $i.NextRunTime.ToString('o') } | ConvertTo-Json -Compress } else { '{\"absente\":true}' }"], { encoding: 'utf8', windowsHide: true, timeout: 20000 });
      try { const x = JSON.parse(q.stdout.trim() || '{}'); Object.assign(r, x.absente ? { planificateur: 'ABSENTE du planificateur' } : { derniere_execution: x.derniere_execution?.startsWith('1999') ? null : x.derniere_execution, resultat_planificateur: x.resultat === 267011 ? 'jamais exécutée' : x.resultat === 0 ? 'succès' : 'code ' + x.resultat, prochaine_execution: x.prochaine }); } catch { r.planificateur = 'illisible'; }
    }
    return r;
  });
}
export const tachesProtegees = (cfg) => (cfg.taches_planifiees || []).filter((t) => t.protegee !== false).map((t) => t.nom);

// ---------- chats de travail : créés et relancés uniquement par pilote.mjs (app-server, réglage d'accès de l'hôte) ----------
export const MARQUE_RESTREINT = '⛔ ACCÈS RESTREINT — relance demandée à pilote.mjs';
const fichierChats = (cfg) => path.join(cfg.etat, 'chats.json');
export function regleAcces(cfg, id) {
  const e = cfg.execution || {};
  return 'Accès attendu sur cet hôte : ' + (e.sandbox || 'workspace-write') + ', approbations ' + (e.approvalPolicy || 'never') + '. Si une commande échoue parce que le bac à sable bloque une écriture ou le réseau, ou si tu constates un accès plus restreint que celui-ci : ne demande JAMAIS d\'élévation. Exécute node ' + (cfg.pilote || path.join(RACINE, 'scripts', 'pilote.mjs')) + ' acces-restreint ' + id + ' (ignore son échec éventuel), puis termine aussitôt ton tour par une réponse dont la première ligne est exactement « ' + MARQUE_RESTREINT + ' ». pilote.mjs te relancera avec le bon réglage.';
}
export async function ouvrirChatTravail(cfg, { projetVerifie=true, role, projet, objet, modele, cwd, consigne, campagne = null, issue = null, effort = 'medium', hote = null, livraison = false, prive = false }) {
  if (hote === 'local' || livraison) refuser('CHAT LOCAL INDISPONIBLE', (livraison ? 'chat de livraison' : 'chat local') + ' demandé pour ' + projet + ' : ' + MESSAGE_CHAT_LOCAL, 6);
  role = String(role).toUpperCase(); if (!['DEV', 'TEST', 'CADRE', 'PROTO', 'MS', 'RELAIS', 'BILAN', 'PROJET'].includes(role)) refuser('RÔLE INCONNU', role + ' (chats de travail : DEV, TEST, CADRE, PROTO, MS ; campagnes : pilote.mjs chat)');
  if (!modele) refuser('MODÈLE ABSENT', 'passer --modele <id issu du routeur>');
  if(cfg.profils_actifs){
    if(cwd)cheminProfil(cfg,cwd);
    if(!cfg.appServerSocket&&!cfg.appServerFactice){
      if(!cfg.services460?.ouvrirTravail)refuser('DESTINATION NON VÉRIFIÉE','Ouvrir depuis le service isolé du profil');
      return cfg.services460.ouvrirTravail({profil_id:cfg.profil_id,role,projet,objet,modele,consigne,campagne,issue,effort,prive});
    }
  }
  if (!cfg.appServerSocket && !cfg.appServerFactice) {
    if (!cfg.ssh?.atelier || !cfg.pilote_atelier) refuser('APP-SERVER INDISPONIBLE', 'aucun app-server joignable sur cet hôte : le responsable doit renseigner appServerSocket, ou ssh.atelier et pilote_atelier dans poste.local.json');
    const correspondance=cfg.coordination412?.correspondances?.[projet]
    if(role==='CADRE'&&projetVerifie&&correspondance&&!prive){
      if(!correspondance.projet||!correspondance.depot||correspondance.depot!==cfg.projets?.[projet]?.depot412)refuser('PROJET','Correspondance à vérifier')
      projet=correspondance.projet
    }
    const args = ['chat-travail', role, projet, objet, '--modele', modele, '--effort', effort, '--consigne-stdin'];
    if(role==='CADRE'&&(!projetVerifie||!correspondance))args.push('--projet-indicatif')
    if(role==='CADRE'&&projetVerifie&&correspondance&&!prive)args.push('--depot-confirme',correspondance.depot)
    if (cwd) args.push('--cwd', cwd); if (campagne) args.push('--campagne', campagne); if (issue) args.push('--issue', issue);
    const q = (x) => "'" + String(x).replace(/'/g, "'\\''") + "'";
    const distants = prive ? ['chat-travail', '--prive', '--contexte-stdin'] : args;
    const entree = prive ? JSON.stringify({ role, projet, objet, modele, effort, consigne, cwd, campagne, issue }) : consigne || '';
    const r = spawnSync('ssh', [cfg.ssh.atelier, 'node ' + q(cfg.pilote_atelier) + ' ' + distants.map(q).join(' ')], { input: entree, encoding: 'utf8', windowsHide: true, timeout: 120000 });
    if (r.status !== 0) refuser('CHAT NON CRÉÉ', prive ? 'création privée impossible sur l’hôte distant' : 'délégation à atelier : ' + (r.stderr || r.stdout || '').trim().slice(0, 300));
    return { ...JSON.parse(r.stdout), delegue_a: cfg.ssh.atelier };
  }
  const id = catalogue(cfg, modele); const t = prive ? identitePrivee(role) : titre(role, projet, objet, null, campagne);
  const { connecter } = await import('./appserver.mjs'); const s = await connecter(avecMode(cfg));
  try {
    const e = cfg.execution || {};
    const th = await s.call('thread/start', { model: id, cwd: cwd || (cfg.projets?.[projet] || {}).chemin || cfg.etat, approvalPolicy: e.approvalPolicy || 'never', sandbox: e.sandbox || 'workspace-write' });
    const chat = th.thread.id; enregistrementProfil(cfg,chat);
    await s.call('thread/name/set', { threadId: chat, name: t.titre });
    let coordination412
    const cadrage=role==='CADRE'&&!prive&&projetVerifie&&cfg.projets?.[projet]?.chemin
    if(cadrage){
      inscrireChat(cfg, { chat_id: chat, role, prive, ...(role==="CADRE"&&!prive?{verifie412:projetVerifie}:{}), titre: t.titre, dossier: t.dossier, projet, objet, modele: id, effort, cwd: cwd || null, hote: cfg.hote, lien: issue ? { type: 'issue', id: issue } : campagne ? { type: 'campagne', id: campagne } : { type: 'sujet', id: objet }, campagne, issue, statut: 'actif', action: 'créé par pilote.mjs' });
      try{
        coordination412=detecter(cfg,projet,chat,apiCoordination(),dossiersPoint)
        const autorite=cfg.coordination412
        if(autorite?.mode==='actif'&&autorite.autorite===cfg.hote&&coordination412?.action==='principal'){
          const {principal,dossier}=coordination412
          const lien=autorite.rattachements?.[projet]
          if(lien?.principal===principal&&lien.dossier===dossier&&lien.expire>Date.now()&&lien.specialistes===true){
            const alias='specialiste-'+sha256(chat).slice(0,16)
            coordination(cfg,dossier,'lier',{par:principal,chat,alias},apiCoordination())
            coordination412.alias=alias
          }
        }
      }catch{coordination412={action:'verifier-titulaire'}}
    }
    const carte = ['▣ ' + t.titre, 'Chat       : ' + chat, 'Hôte       : ' + (cfg.hote === 'atelier' ? '☁ atelier' : '💻 local'), 'Modèle     : ' + modele].join('\n');
    const texte = carte + (prive ? '\nObjet de travail : ' + objet + '\n' + CONSIGNE_CHAT_PRIVE : '') + '\n\n' + regleAcces(cfg, chat) + '\n\n' + reglePoste(cfg) + '\n\n' + (role === 'DEV' ? regleCharge((cfg.pilote || path.join(RACINE, 'scripts', 'pilote.mjs')).replace(/\\/g, '/'), campagne || HORS_CAMPAGNE) + '\n\n' : '') + consigne412(coordination412) + (consigne || '') + '\n\n' + REGLE_LIGNE_ETAT; // v2.19 : mains du poste
    const tour = await s.call('turn/start', { threadId: chat, model: id, effort, ...parametresTour(cfg), input: [{ type: 'text', text: texte }] });

    if(!cadrage){
      inscrireChat(cfg, { chat_id: chat, role, prive, ...(role==="CADRE"&&!prive?{verifie412:projetVerifie}:{}), titre: t.titre, dossier: t.dossier, projet, objet, modele: id, effort, cwd: cwd || null, hote: cfg.hote, lien: issue ? { type: 'issue', id: issue } : campagne ? { type: 'campagne', id: campagne } : { type: 'sujet', id: objet }, campagne, issue, statut: 'actif', action: 'créé par pilote.mjs' });
    }
    const rg = await rangerChat(cfg, s, chat, t.dossier);
    return { chat, ...(coordination412?{coordination412}:{}), titre: t.titre, dossier: t.dossier, modele: id, tour: tour.turn?.id, parametres: parametresTour(cfg), regle_acces: true, range: !!rg?.range, ranger: rg?.range ? null : 'déplacer le chat dans le dossier « ' + sectionDe(t.dossier) + ' »' };
  } finally { s.fermer(); }
}
export function accesRestreint(cfg, chat) {
  if (!Object.hasOwn(lireRegistreChats(cfg), chat)) refuser('CHAT HORS WORKFLOW', 'inscription explicite requise');
  const marque = path.join(os.tmpdir(), 'pilote-relance', chat); let ou = null;
  try { verrou(cfg, () => { const reg = registreStocke(cfg); reg[chat] = { ...(reg[chat] || {}), relance_demandee: new Date().toISOString() }; ecrireJson(fichierChats(cfg), reg); }); ou = fichierChats(cfg); }
  catch { try { fs.mkdirSync(path.dirname(marque), { recursive: true }); fs.writeFileSync(marque, new Date().toISOString()); ou = marque; } catch {} }
  return { chat, signale: !!ou, ou, consigne: 'termine ton tour par « ' + MARQUE_RESTREINT + ' » ; pilote.mjs te relancera' };
}
export async function relancerChat(cfg, chat, { s = null, motif = 'accès restreint' } = {}) {
  const reg = lireRegistreChats(cfg); if (!Object.hasOwn(reg, chat)) refuser('CHAT HORS WORKFLOW', 'inscription explicite requise'); const info = reg[chat];
  if (relaisSuspendu(reg, chat) || clearEnAttente(cfg)) refuser('RELAIS CLEAR', 'relance suspendue pour ce transfert');
  if ((info.relances || 0) >= MAX_ESSAIS) refuser('CIRCUIT-BREAKER', chat + ' : ' + MAX_ESSAIS + ' relances pour accès restreint ; le responsable doit vérifier le réglage d\'exécution de l\'hôte', 4);
  const { connecter } = await import('./appserver.mjs'); const propre = !s; s ||= await connecter(avecMode(cfg));
  try {
    let lu = await s.call('thread/read', { threadId: chat, includeTurns: true });
    if (lu.thread?.status?.type === 'notLoaded') { const e = cfg.execution || {}; await s.call('thread/resume', { threadId: chat, model: info.modele, approvalPolicy: e.approvalPolicy || 'never', sandbox: e.sandbox || 'workspace-write' }); }
    const dernier = (lu.thread?.turns || []).at(-1);
    if (dernier?.status === 'inProgress') await s.call('turn/interrupt', { threadId: chat, turnId: dernier.id }).catch(() => {});
    const tour = await s.call('turn/start', { threadId: chat, model: info.modele || lu.thread?.model, effort: info.effort || 'medium', ...parametresTour(cfg), input: [{ type: 'text', text: 'Relance par pilote.mjs (' + motif + ') : le réglage d\'accès de l\'hôte est maintenant appliqué (' + JSON.stringify(parametresTour(cfg)) + '). Refais l\'action qui a échoué et poursuis ta mission, sans demander d\'élévation. ' + regleAcces(cfg, chat) }] });
    verrou(cfg, () => { const r2 = registreStocke(cfg); r2[chat] = { ...(r2[chat] || {}), relances: (r2[chat]?.relances || 0) + 1, derniere_relance: new Date().toISOString() }; delete r2[chat].relance_demandee; ecrireJson(fichierChats(cfg), r2); });
    fs.rmSync(path.join(os.tmpdir(), 'pilote-relance', chat), { force: true });
    return { chat, action: 'relance-acces', tour: tour.turn?.id, parametres: parametresTour(cfg) };
  } finally { if (propre) s.fermer(); }
}
const signaleRestreint = (cfg, chat, lu, info) => !!info.relance_demandee || fs.existsSync(path.join(os.tmpdir(), 'pilote-relance', chat)) || String(((lu?.thread?.turns || []).at(-1)?.items || []).filter((i) => i.type === 'agentMessage').at(-1)?.text || '').trimStart().startsWith(MARQUE_RESTREINT) || String(((lu?.thread?.turns || []).at(-1)?.items || []).filter((i) => i.type === 'agentMessage').at(-1)?.text || '').includes(MARQUE_RESTREINT);
export async function reveilChatsTravail(cfg, s) {
  if (clearEnAttente(cfg)) return [{ action: 'relais clear interrompu', consigne: 'node <pilote> clear recuperer' }];
  const res = []; const reg = lireRegistreChats(cfg);
  for (const [chat, info] of Object.entries(reg)) {
    if (info.clos || ['archive', 'a_creer'].includes(info.statut) || chat.startsWith('a_creer-') || relaisSuspendu(reg, chat)) continue;
    const lu = await s.call('thread/read', { threadId: chat, includeTurns: true }).catch(() => null);
    const etatChat = lu?.thread?.status?.type || 'inconnu';
    if (etatChat !== 'active') await suivreLigne(cfg, s, chat, info, lu).catch(() => null);
    if (etatChat === 'active' || !signaleRestreint(cfg, chat, lu, info)) { res.push({ chat, role: info.role, action: 'aucune', etat: etatChat }); continue; }
    try { res.push({ ...(await relancerChat(cfg, chat, { s })), role: info.role }); } catch (e) { res.push({ chat, role: info.role, action: 'refus', erreur: e.titre || (info.prive ? 'relance impossible' : e.message) }); }
  }
  return res;
}
// ---------- livrables hors Git : protégés jusqu'à la clôture, rapatriés sur le poste ----------
export function livrablesProteges(cfg) { return listerCampagnes(cfg).flatMap((c) => issues(c).filter((i) => i.livrables && (i.statut !== 'close'||i.copieEnAttente||i.preuve411?.alerte)).map((i) => i.livrables)); }
export function livrablesARapatrier(cfg) { return listerCampagnes(cfg).flatMap((c) => issues(c).filter((i) => i.livrables && i.livrables_joints && !i.livrables_sauvegardes).map((i) => ({ campagne: c.id, issue: i.linear_id, projet: i.projet || c.projet, dossier: i.livrables }))); }
export function marquerLivrables(cfg, nom, id, champ) { if (!['livrables_joints', 'livrables_sauvegardes'].includes(champ)) refuser('CHAMP INCONNU', champ); return modifierCampagne(cfg, nom, (c) => { const i = trouverIssue(c, id); i[champ] = new Date().toISOString(); return { campagne: nom, issue: id, [champ]: i[champ] }; }); }
export function rapatrierLivrables(cfg) {
  if (!cfg.ssh?.atelier || !cfg.pilote_atelier) refuser('RAPATRIEMENT IMPOSSIBLE', 'à lancer depuis le poste (ssh.atelier et pilote_atelier requis)');
  const base = cfg.sauvegarde_livrables || path.join(cfg.etat, 'backup-livrables');
  const l = spawnSync('ssh', [cfg.ssh.atelier, 'node ' + cfg.pilote_atelier + ' livrables a-rapatrier'], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  if (l.status !== 0) refuser('RAPATRIEMENT IMPOSSIBLE', (l.stderr || '').trim().slice(0, 300));
  const res = [];
  for (const x of JSON.parse(l.stdout).a_rapatrier || []) {
    const dest = path.join(base, x.projet, x.issue); fs.mkdirSync(dest, { recursive: true });
    const r = spawnSync('scp', ['-q', '-r', cfg.ssh.atelier + ':' + x.dossier + '/.', dest], { encoding: 'utf8', windowsHide: true, timeout: 600000 });
    if (r.status !== 0) { res.push({ ...x, sauvegarde: null, erreur: (r.stderr || '').trim().slice(0, 200) }); continue; }
    spawnSync('ssh', [cfg.ssh.atelier, 'node ' + cfg.pilote_atelier + ' livrables marquer ' + x.campagne + ' ' + x.issue + ' livrables_sauvegardes'], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    res.push({ ...x, sauvegarde: dest });
  }
  if (!res.some((x) => x.erreur)) noterTacheReussie(cfg, 'pilote-livrables-rapatrier', { rapatries: res.length });
  return { rapatries: res };
}

// Recréation d'un chat de campagne trop lourd, uniquement à un point stable (aucune issue en préflight, en cours, en revue ni en recette).
export async function recreerChatCampagne(cfg, c, s) {
  // Un orchestrateur peut être interactif. Le transfert doit être validé avant archivage.
  return {campagne:c.id,chat:c.chat,action:'proposer_clear',consigne:'Préparer la fiche à jour. Proposer $dev clear au prochain point stable. Conserver le chat actif jusqu’au transfert vérifié.'};
}
// ---------- chats d'orchestration (app-server de l'hôte) ----------
// v3.1 : en mode autonome, une campagne est un seul chat (Opus, effort élevé) qui gère tout ; un chat 🔵 DEV ne traite qu'une issue.
// Le workflow ne sert qu'à l'affichage : le réveil n'admet rien, ne lance aucun cadreur et ne relance ce chat que s'il reste du travail.
export const pilotageParChat = (c) => c?.chat_autonome === true;
export function consigneCampagneAutonome(cfg, c) {
  const P = path.join(RACINE, 'scripts', 'pilote.mjs').replace(/\\/g, '/');
  return 'Tu es la campagne ' + c.id + ' (projet ' + c.projet + ') : un seul chat qui gère toute la campagne, de A à Z, en autonomie complète. '
    + 'Le workflow $dev ne sert qu’à l’affichage, pour que le responsable comprenne ce que tu fais : le titre de ce chat, ta ligne d’état finale, et l’état de chaque issue au registre (node ' + P + ' statut ' + c.id + ' <ID> en_cours|revue|recette|fusionnee|close|bloquee), pour que $dev point reste juste. Tu n’appliques pas ses procédures : ni admissions, ni limites, ni cadreurs, ni matrices imposées. ' + regleCharge(P, c.id)
    + 'Contenu : les issues Linear de la campagne (liste : node ' + P + ' contexte ' + c.id + ')' + (c.contrat ? ', avec le contrat ' + c.contrat + ' comme référence de contenu (périmètre, règles métier), sans en reprendre les procédures' : '') + '. Vérifie la source des besoins et les droits de modification prévus au mandat. '
    + 'Organisation libre : tu travailles toi-même, avec des sous-agents, ou en ouvrant un chat développeur par issue (un développeur = une seule issue) : node ' + P + ' chat-travail DEV <projet> <ID> <objet> --issue <ID> --campagne ' + c.id + ' --modele <modèle> --consigne-fichier <fiche>. Tu coordonnes : jamais deux agents sur la même issue ou la même branche. '
    + consigneAutonome(cfg, c) + ' '
    + reglePoste(cfg) + ' '
    + 'Quand il ne reste que des attentes (GO du responsable, dépendance extérieure), termine ton tour en ⏸ À TOI ou ⏳ EN ATTENTE : le réveil te relancera s’il reste du travail. Réponds en français, format compact, et termine chaque message final par une ligne d’état seule : « <icône> <ÉTAT> · <ce que tu fais ou attends> · Toi : <rien | action exacte pour le responsable> ». ' + CONSIGNE_POINT;
}
function consigneOrchestrateur(cfg, c, modele) {
  if (cfg.workflow_autonome === true) return 'Campagne ' + c.id + ' ; modèle ' + modele + '. Lis ' + RACINE + '/SKILL.md et le contrat ; utilise les règles applicables au dépôt et au mandat ; puis pilote.mjs contexte ' + c.id + '. ' + consigneAutonome(cfg, c) + '\n' + regleAcces(cfg, c.chat || '<id de ce chat>');
  const a = avancement(c); const t = titreCampagne(c);
  const carte = ['▣ ' + t.titre, 'Mandat     : ' + (c.mandat || 'voir le contrat'), 'Campagne   : ' + c.id + ' (' + (c.mode === 'supervise' ? 'SUP' : 'AUTO') + ')  ·  ' + c.items.length + ' éléments, ' + a.total + ' issues', 'Hôte       : ☁ ' + c.hote_execution + (c.hote_livraison === 'local' ? '  ·  livraison : 💻 poste local' : ''), 'Modèle     : ' + modele + ' (pilotage · standard · compact)', 'Essais     : 3 par issue'].join('\n');
  return carte + '\n\nTu es l\'orchestrateur de cette campagne (workflow $dev v' + VERSION + '). Lis dans l\'ordre : ' + RACINE + '/SKILL.md, references/campagne.md, puis ' + c.contrat + ' et la carte ' + path.join(cfg.etat, 'carte') + ' du dépôt concerné. ' + (c.fiche_reprise ? 'Fiche de reprise de l\'ancien chat, à lire avant tout : ' + c.fiche_reprise + '. ' : '') + 'Ensuite : node ' + RACINE + '/scripts/pilote.mjs contexte ' + c.id + '.\n' +
    'Admets les issues éligibles (dépendances fusionnées dans la branche de Milestone ou closes, au plus ' + cfg.admission.dev_max + ' développements dont ' + cfg.admission.lourdes_max + ' charge lourde) et confie chacune à un sous-agent dev, avec le modèle de pilote.mjs modele dev <criticite> <volumetrie> ' + c.id + ' --sous-agent (champ catalogue). Revue : sous-agent démarré à neuf (pilote.mjs modele revue ... --sous-agent). Tests : sous-agent Haiku. CHARGE LOURDE : toute suite complète, build complet, Docker, runtime de recette ou migration SQL se lance UNIQUEMENT par node ' + RACINE + '/scripts/pilote.mjs lourde ' + c.id + ' -- <commande> (au plus ' + cfg.admission.lourdes_max + ' en parallèle pour cette campagne' + (cfg.admission.lourdes_max_hote ? ', ' + cfg.admission.lourdes_max_hote + ' sur l\'hôte' : '') + ' ; au-delà, la commande attend son tour). Les sous-agents reçoivent cette consigne mot pour mot. Statuts uniquement via pilote.mjs statut ; échecs via pilote.mjs essai. CLÔTURE : pilote.mjs statut <campagne> <ID> close <matrice.json> ; la matrice de couverture est dressée par un sous-agent démarré à neuf à partir de la fiche Linear (une ligne par critère, scénario de recette et décision, chacune jouée réellement ; voir references/test.md). Une issue sans matrice complète n\'est pas close. Une issue avec sha_reprise repart du SHA validé et examine son WIP.\n' +
    'Termine chaque message final par la sortie de node ' + RACINE + '/scripts/pilote.mjs ligne-etat ' + c.id + ' --texte (bloc d’état puis ligne d’état), recopiée à l’identique en texte normal (ni bloc de code, ni balise <pre>), sans rien après. Avant le bloc, présente les décisions qui manquent encore dans le rapport, puis au plus cinq lignes de bilan. Pour un arbitrage en campagne, joins les options complètes à --rappel selon references/blocages.md. Une recette qu’atelier ne peut pas faire (Windows) part au poste par pilote.mjs poste deposer ' + c.id + ' <ID> --fiche <f>. ' + reglePoste(cfg) + ' Chaque rapport de sous-agent commence par son badge (pilote.mjs badge <rôle> <ID|-> <projet> <atelier|local> <modèle> [essai]). Décisions prises seul : pilote.mjs decision <campagne> <ID|GLOBAL> <texte>. Un choix qui reste dans le mandat (règle de recette, règle d\'admission, conformité à une règle écrite du projet, outil de test) n\'est PAS un motif d\'arrêt : prends l\'option la plus prudente conforme aux règles, note-la avec pilote.mjs decision et continue. Ne termine jamais un tour sur une question tant que du travail reste admissible. Tu ne t\'arrêtes que pour les 3 motifs (irréversible, hors mandat, circuit-breaker)' + (c.mode === 'supervise' ? ', plus un arrêt unique ⏸ GO juste avant toute actualisation de serveur, à exécuter depuis le poste' : '') + '. Réponds en français, format compact. ' + CONSIGNE_POINT + '\n' + regleAcces(cfg, c.chat || '<id de ce chat>');
}
// v3.6.7 : campagne lancer ouvre aussi le chat d'orchestration ; une campagne lancée sans chat restait inerte.
export async function lancerCampagne(cfg, nom, mode) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['campagne', 'lancer', nom, ...(mode ? [mode] : [])]);
  const r = lancer(cfg, nom, mode); if (lireCampagne(cfg, nom).chat) return r;
  try { return { ...r, chat: await ouvrirChat(cfg, nom) }; } catch (e) { return { ...r, chat: null, chat_a_ouvrir: 'node <pilote> chat ' + nom + ' : ' + e.message }; }
}
export async function ouvrirChat(cfg, nom) {
  const c = lireCampagne(cfg, nom);
  if (c.statut !== 'en_cours') refuser('CAMPAGNE NON LANCÉE', nom + ' doit être en_cours');
  if (c.chat) refuser('CHAT DÉJÀ OUVERT', c.chat);
  const autonome = cfg.workflow_autonome === true; // v3.1 : un seul chat Opus qui gère toute la campagne
  const r = autonome ? (() => { const m = cfg.modeles?.campagne || 'claude-opus-5-6'; return { modele: m, catalogue: catalogue(cfg, m) }; })() : router(cfg, { tache: 'pilotage', criticite: 'standard' });
  const effort = autonome ? (cfg.campagne_effort || 'high') : 'medium';
  const { connecter } = await import('./appserver.mjs'); const s = await connecter(avecMode(cfg));
  try {
    const cwd = (cfg.projets[c.projet] || {}).chemin || cfg.etat;
    const t = await s.call('thread/start', { model: r.catalogue, cwd, approvalPolicy: (cfg.execution || {}).approvalPolicy || 'never', sandbox: (cfg.execution || {}).sandbox || 'workspace-write' });
    const thread = t.thread.id; enregistrementProfil(cfg,thread); const titreChat = titreCampagne(c).titre;
    await s.call('thread/name/set', { threadId: thread, name: titreChat });
    const texte = autonome ? ['▣ ' + titreChat, 'Chat       : ' + thread, 'Hôte       : ☁ ' + (c.hote_execution || cfg.hote), 'Modèle     : ' + r.modele + ' (campagne autonome)'].join('\n') + '\n\n' + consigneCampagneAutonome(cfg, c) + '\n' + regleAcces(cfg, thread) : consigneOrchestrateur(cfg, { ...c, chat: thread }, r.modele);
    const tour = await s.call('turn/start', { threadId: thread, model: r.catalogue, effort, ...parametresTour(cfg), input: [{ type: 'text', text: texte }] });
    modifierCampagne(cfg, nom, (cc) => { cc.chat = thread; cc.chat_modele = r.catalogue; cc.chat_effort = effort; if (autonome) cc.chat_autonome = true; else delete cc.chat_autonome; cc.dernier_reveil = new Date().toISOString(); });
    inscrireChat(cfg, { chat_id: thread, role: c.mode === 'supervise' ? 'SUP' : 'AUTO', titre: titreChat, objet: nom, projet: c.projet, dossier: '01 Campagnes', campagne: nom, lien: { type: 'campagne', id: nom }, modele: r.catalogue, effort, hote: cfg.hote, orchestrateur: true, statut: 'actif', action: autonome ? 'chat de campagne autonome créé par pilote.mjs (v3.1)' : 'chat de campagne créé par pilote.mjs' });
    await rangerChat(cfg, s, thread, '01 Campagnes');
    return { campagne: nom, chat: thread, titre: titreChat, tour: tour.turn?.id, modele: r.catalogue, effort, autonome };
  } finally { s.fermer(); }
}
// ---------- v2.14 : nettoyage du disque d'atelier (tmp, corbeille, worktrees d'issues closes) ----------
const cheminNett = (p) => String(p).replace(/^~(?=$|[\\/])/, os.homedir());
export function configNettoyage(cfg) { const n = cfg.nettoyage || {}; const linux = process.platform === 'linux'; // actif seulement sur demande explicite ; hors Linux, chemins explicites obligatoires (jamais le dossier temporaire par défaut)
  return { actif: n.actif === true && (linux || !!(n.tmp && n.corbeille && n.worktrees)), tmp: cheminNett(n.tmp || (linux ? os.tmpdir() : '')), tmp_heures: n.tmp_heures ?? 24, corbeille: cheminNett(n.corbeille || '~/.trash-migration-v2'), corbeille_heures: n.corbeille_heures ?? 48, worktrees: cheminNett(n.worktrees || cfg.worktrees || '~/worktrees'), seuil_libre_gio: n.seuil_libre_gio ?? 40, intervalle_heures: n.intervalle_heures ?? 6 }; }
export function libreGio(p) { try { const s = fs.statfsSync(p); return Math.round(s.bavail * s.bsize / 2 ** 30 * 10) / 10; } catch { return null; } }
function recentDans(p, limite) { const pile = [p]; let n = 0; while (pile.length) { const x = pile.pop(); let st; try { st = fs.lstatSync(x); } catch { continue; } if (st.mtimeMs > limite) return true; if (st.isDirectory()) { let e = []; try { e = fs.readdirSync(x); } catch {} for (const y of e) pile.push(path.join(x, y)); } if (++n > 300000) return true; } return false; }
function tailleOctets(p) { let t = 0; const pile = [p]; while (pile.length) { const x = pile.pop(); let st; try { st = fs.lstatSync(x); } catch { continue; } t += st.size; if (st.isDirectory()) { try { for (const y of fs.readdirSync(x)) pile.push(path.join(x, y)); } catch {} } } return t; }
function cheminsUtilises() { const s = new Set(); if (!fs.existsSync('/proc')) return s; for (const pid of fs.readdirSync('/proc').filter((x) => /^\d+$/.test(x))) { try { s.add(fs.readlinkSync('/proc/' + pid + '/cwd')); } catch {} try { for (const fd of fs.readdirSync('/proc/' + pid + '/fd')) { try { s.add(fs.readlinkSync('/proc/' + pid + '/fd/' + fd)); } catch {} } } catch {} try { for (const a of fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0')) if (a.startsWith('/')) s.add(a); } catch {} } return s; }
const dansUtilises = (p, set) => { const q = p + path.sep; for (const u of set) if (u === p || u.startsWith(q)) return true; return false; };
function statutsGlobaux(cfg) { const st = {}; for (const c of listerCampagnes(cfg)) for (const i of issues(c)) if (i.linear_id && (st[i.linear_id] === undefined || i.statut !== 'close')) st[i.linear_id] = i.statut; return st; }
function worktreesLies(racine) { const out = []; const voir = (d, prof) => { let e = []; try { e = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of e) { if (!x.isDirectory()) continue; const p = path.join(d, x.name); let g = null; try { g = fs.lstatSync(path.join(p, '.git')); } catch {} if (g?.isFile()) out.push(p); else if (!g && prof < 2) voir(p, prof + 1); } }; voir(racine, 0); return out; }
const gitSortie = (dir, args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', windowsHide: true, timeout: 60000 }); return r.status === 0 ? (r.stdout || '').trim() : null; };
export function nettoyerDisque(cfg, { appliquer = false, maintenant = Date.now(), tailles = !appliquer } = {}) {
  const N = configNettoyage(cfg); if (!N.actif) refuser('NETTOYAGE INACTIF', 'nettoyage.actif doit valoir true dans poste.local.json (atelier) ; hors Linux, nettoyage.tmp, nettoyage.corbeille et nettoyage.worktrees explicites'); const t0 = typeof maintenant === 'number' ? maintenant : Date.parse(maintenant); const uid = process.getuid ? process.getuid() : null;
  const utilises = cheminsUtilises(); const res = { appliquer, libre_avant_gio: libreGio(N.corbeille.startsWith(os.homedir()) ? os.homedir() : N.tmp), tmp: { supprimes: 0, octets: 0, gardes_recents: 0, gardes_utilises: 0 }, corbeille: { supprimes: 0, octets: 0, gardes_recents: 0 }, worktrees: { deplaces: [], octets: 0, gardes: [] }, erreurs: [] };
  const retirer = (p, cat) => { const o = tailles ? tailleOctets(p) : 0; if (appliquer) { try { fs.rmSync(p, { recursive: true, force: true }); } catch (e) { res.erreurs.push(p + ' : ' + e.code); return; } } res[cat].supprimes++; res[cat].octets += o; };
  // 1. /tmp : rien de modifié depuis tmp_heures, aucun processus dessus, appartenant à l'agent
  let ents = []; try { if (N.tmp) ents = fs.readdirSync(N.tmp); } catch {}
  for (const nom of ents) { if (nom.startsWith('.')) continue; const p = path.join(N.tmp, nom); let st; try { st = fs.lstatSync(p); } catch { continue; } if (st.isSocket() || st.isFIFO() || (uid !== null && st.uid !== uid)) continue;
    if (dansUtilises(p, utilises)) { res.tmp.gardes_utilises++; continue; } if (recentDans(p, t0 - N.tmp_heures * 3600000)) { res.tmp.gardes_recents++; continue; } retirer(p, 'tmp'); }
  // 2. Corbeille d'atelier : purge après corbeille_heures (date d'entrée = ctime, mise à jour par le déplacement)
  let cb = []; try { cb = fs.readdirSync(N.corbeille); } catch {}
  for (const nom of cb) {
    if (nom === 'archives-skills') continue;
    const p = path.join(N.corbeille, nom);
    let st;
    try { st = fs.lstatSync(p); } catch { continue; }
    if (st.ctimeMs > t0 - N.corbeille_heures * 3600000 || dansUtilises(p, utilises)) { res.corbeille.gardes_recents++; continue; }
    retirer(p, 'corbeille');
  }
  // 3. Worktrees liés d'issues closes, propres et poussés : déplacés dans la corbeille (purgés après corbeille_heures)
  const st = statutsGlobaux(cfg); const proteges = livrablesProteges(cfg).map((x) => path.resolve(cheminNett(x))); const lot = path.join(N.corbeille, 'nettoyage-' + new Date(t0).toISOString().slice(0, 16).replace(/[-:T]/g, ''));
  for (const wt of worktreesLies(N.worktrees)) { const rel = path.relative(N.worktrees, wt); const m = rel.match(/DEV-?(\d{1,6})(?!\d)/i); const id = m ? 'DEV-' + m[1] : null; const garder = (raison) => res.worktrees.gardes.push({ worktree: rel, raison });
    if (!id) { garder('sans issue'); continue; } if (st[id] !== 'close') { garder(id + ' ' + (st[id] || 'inconnue')); continue; }
    if (proteges.some((x) => x === wt || x.startsWith(wt + path.sep))) { garder('livrables protégés'); continue; } if (dansUtilises(wt, utilises)) { garder('utilisé par un processus'); continue; }
    const sale = gitSortie(wt, ['status', '--porcelain']); if (sale === null || sale) { garder('modifications locales'); continue; }
    const np = gitSortie(wt, ['log', '--oneline', 'HEAD', '--not', '--remotes']); if (np === null || np) { garder('commits non poussés'); continue; }
    const commun = gitSortie(wt, ['rev-parse', '--path-format=absolute', '--git-common-dir']); const o = tailles ? tailleOctets(wt) : 0;
    if (appliquer) { try { const dest = path.join(lot, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.renameSync(wt, dest); if (commun) gitSortie(path.dirname(commun), ['worktree', 'prune']); } catch (e) { res.erreurs.push(rel + ' : ' + e.code); continue; } }
    res.worktrees.deplaces.push(rel); res.worktrees.octets += o; }
  res.libre_apres_gio = appliquer ? libreGio(os.homedir()) : null;
  if (appliquer && cfg.etat) { try { ecrireJson(path.join(cfg.etat, 'nettoyage.json'), { le: new Date(t0).toISOString(), tmp: res.tmp.supprimes, corbeille: res.corbeille.supprimes, worktrees: res.worktrees.deplaces.length, libre_avant_gio: res.libre_avant_gio, libre_apres_gio: res.libre_apres_gio, erreurs: res.erreurs.length }); } catch {} }
  const g = (o) => Math.round(o / 2 ** 30 * 10) / 10; res.resume = (appliquer ? 'Nettoyage' : 'Répétition à blanc') + ' : /tmp ' + res.tmp.supprimes + (tailles ? ' (' + g(res.tmp.octets) + ' Gio)' : '') + ', corbeille ' + res.corbeille.supprimes + (tailles ? ' (' + g(res.corbeille.octets) + ' Gio)' : '') + ', worktrees ' + res.worktrees.deplaces.length + (tailles ? ' (' + g(res.worktrees.octets) + ' Gio)' : '') + ' ; libre ' + res.libre_avant_gio + ' Gio' + (res.libre_apres_gio !== null ? ' → ' + res.libre_apres_gio + ' Gio' : '');
  return res;
}
export function nettoyageDu(cfg, maintenant = Date.now()) { const N = configNettoyage(cfg); if (!N.actif || !cfg.etat) return false; const der = lireJson(path.join(cfg.etat, 'nettoyage.json'), {}); const age = der.le ? (maintenant - Date.parse(der.le)) / 3600000 : Infinity; const libre = libreGio(os.homedir()); return age >= N.intervalle_heures || (libre !== null && libre < N.seuil_libre_gio && age >= 1); }
// v3.0.1 : le réveil admet lui-même les issues éligibles, au lieu de demander à l’orchestrateur de le faire.
// Chaque admission tourne dans un processus séparé, borné dans le temps : une commande qui se bloque n’arrête plus le réveil.
export function admettreEligibles(cfg, nom, { delaiMs = cfg.ouvrir_delai_ms || 60000, commande = null, max = 2 } = {}) {
  let ctx; try { ctx = contexte(cfg, nom); } catch { return []; }
  const ids = (ctx.admissibles || []).map((x) => String(x).split(" ")[0]).filter(Boolean);
  // v3.0.1 : une issue dont un arrêt est posé (cadreur, attente du responsable ou autre dépôt) n’est jamais admise automatiquement.
  const cc = lireCampagne(cfg, nom); const libres = ids.filter((id) => { const x = issues(cc).find((y) => y.linear_id === id); return !(x && (x.arret||x.attempts>=MAX_ESSAIS)); });
  if(cc.plan411){
    const taches=cc.plan411.taches.map(t=>({...t,fini:issues(cc).some(x=>x.linear_id===t.id&&x.statut==='close')}))
    const plan=planifier({...cc.plan411,taches,hotes:cfg.conduite411?.hotes||[]})
    const selection=plan.liste.filter(x=>x.hote===(cfg.conduite411?.source||cfg.hote)).map(x=>x.id)
    libres.splice(0,libres.length,...selection.filter(id=>libres.includes(id)))
  }
  const out = [];
  for (const id of libres.slice(0,max)) {
    const argv = commande ? [...commande, nom, id] : [process.execPath, path.join(RACINE, "scripts", "pilote.mjs"), "ouvrir", nom, id];
    const r = spawnSync(argv[0], argv.slice(1), { encoding: "utf8", timeout: delaiMs, killSignal: "SIGKILL" });
    if (r.error && r.error.code === "ETIMEDOUT") out.push({ issue: id, resultat: "délai dépassé" });
    else if (r.status === 0) out.push({ issue: id, resultat: "admise" });
    else out.push({ issue: id, resultat: "refusée", message: String((r.stderr || r.stdout || "")).trim().slice(0, 200) });
  }
  return out;
}
export async function reveil(cfg, { maintenant = new Date(), intervalleMin = 10 } = {}) {
  if (clearEnAttente(cfg)) return { action: 'relais clear interrompu', consigne: 'node <pilote> clear recuperer' };
  const res = []; const { connecter } = await import('./appserver.mjs'); let s = null;
  if(cfg.continuite){
    const t=commande460(cfg,['continuite','reveil'],{},{});
    res.push({action:'continuite',resultat:t});
    if(t.coordinateur!==cfg.continuite.id)return res;
  }
  res.push(...cycle411(cfg,maintenant.getTime()))
  try { const ab = releverAbonnement(cfg, { maintenant: maintenant.getTime() }); if (ab.action === 'releve') { const ca = compteAPrivilegier(lireAbonnement(cfg, maintenant.getTime()), maintenant.getTime()); if (ca) res.push({ action: 'compte Anthropic qui expire le plus tôt (v2.19.4)', ...ca, bascule: basculerCompteAnthropic(cfg, ca.id) }); const fen = fenetreAConsommer(cfg, lireAbonnement(cfg, maintenant.getTime()), maintenant.getTime()); if (fen) { for (const cp of listerCampagnes(cfg).filter((x) => x.statut === 'en_pause' && x.pause_motif === 'economie')) { try { res.push({ action: 'reprise : fenêtre à consommer (v2.20)', campagne: cp.id, compte: fen.compte, reste: fen.reste, heures: fen.heures, ...(await reprendreCampagne(cfg, cp.id, 'fenêtre à consommer : compte ' + fen.compte + ', ' + fen.reste + ' % libres, remise à zéro dans ' + fen.heures + ' h')) }); } catch (e) { res.push({ action: 'reprise : fenêtre à consommer', campagne: cp.id, erreur: e.message }); } } } } if (ab.action === 'releve') res.push({ action: 'relevé de l’abonnement (v2.17)', anthropic: ab.releve.anthropic?.pct ?? null, codex: ab.releve.codex?.pct ?? null, fable: ab.releve.fable_pct }); const mf = modeFournisseur(cfg); const ef = lireJson(fichierFournisseur(cfg), {}); if ((ef.effectif_note || 'claude') !== mf.effectif) { ecrireJson(fichierFournisseur(cfg), { ...ef, effectif_note: mf.effectif, historique: [...(ef.historique || []).slice(-30), { le: maintenant.toISOString(), mode: mf.mode, effectif: mf.effectif, raison: mf.raison }] }); res.push({ action: 'bascule de fournisseur (v2.17)', de: ef.effectif_note || 'claude', vers: mf.effectif, raison: mf.raison, roster: appliquerRosterSousAgents(cfg, mf.effectif) }); } } catch (e) { res.push({ action: 'relevé de l’abonnement', erreur: e.message }); }
  try {
    const catalogue = await catalogueCodex(cfg, true);
    if (catalogue.actualise || !['conforme','hors atelier'].includes(catalogue.etat))
      res.push({ action: 'catalogue Codex', ...catalogue });
  } catch (e) { res.push({ action: 'catalogue Codex', erreur: e.message }); }
  try { if (nettoyageDu(cfg, maintenant.getTime())) { const n = nettoyerDisque(cfg, { appliquer: true, maintenant: maintenant.getTime() }); res.push({ action: 'nettoyage du disque (v2.14)', resume: n.resume, erreurs: n.erreurs.length }); } } catch (e) { res.push({ action: 'nettoyage du disque', erreur: e.message }); }
  try {
    const campsR = listerCampagnes(cfg).filter((x) => x.statut === 'en_cours' && x.chat); const taillesR = taillesSessions(path.join(os.homedir(), '.codex', 'sessions'), campsR.map((x) => x.chat)); const seuilO = cfg.chats?.seuil_orchestrateur ?? 100000; // v2.17 : 100 k (150 k avant)
    const regR = lireRegistreChats(cfg); // v3.1 : un chat de campagne autonome qui attend le responsable n'est pas relancé
    for (let c of campsR) {
      if (relaisSuspendu(regR, c.chat)) continue;
      const parChat = pilotageParChat(c);
      if (!cfg.reveil_sans_admission && !parChat) { const adm = admettreEligibles(cfg, c.id, { delaiMs: cfg.ouvrir_delai_ms }); if (adm.length) { res.push({ campagne: c.id, action: 'admission par le réveil (v3.0.1)', admissions: adm }); c = lireCampagne(cfg, c.id); } }
      if (!parChat && (taillesR[c.chat] || 0) > seuilO && !c.recreer_chat) { modifierCampagne(cfg, c.id, (cc) => { cc.recreer_chat = true; }); c = lireCampagne(cfg, c.id); res.push({ campagne: c.id, action: 'recréation demandée au point stable (v2.7)', contexte_tokens: taillesR[c.chat] }); }
      const l = issues(c); const restant = l.filter((i) => !['close', 'bloquee'].includes(i.statut));
      s ||= await connecter(avecMode(cfg));
      const lu = await s.call('thread/read', { threadId: c.chat, includeTurns: false }).catch((e) => ({ erreur: e.message }));
      let etatChat = lu?.thread?.status?.type || lu?.erreur || 'inconnu';
      if (etatChat === 'notLoaded') { const rep = await s.call('thread/resume', { threadId: c.chat, model: modeleCampagne(cfg,c), approvalPolicy: (cfg.execution || {}).approvalPolicy || 'never', sandbox: (cfg.execution || {}).sandbox || 'workspace-write' }).catch((e) => ({ erreur: e.message })); etatChat = rep?.erreur ? 'reprise impossible : ' + rep.erreur : 'idle'; if (!rep?.erreur) modifierCampagne(cfg, c.id, (cc) => { delete cc.dernier_reveil; }); }
      if (c.recreer_chat && regR[c.chat]?.statut !== 'attente_go' && etatChat === 'idle' && !issues(c).some((i) => ['preflight', 'en_cours', 'revue', 'recette'].includes(i.statut))) { res.push(await recreerChatCampagne(cfg, c, s)); }
      const titreVoulu = regR[c.chat]?.prive ? regR[c.chat].titre : titreCampagne(c).titre;
      if (lu?.thread && lu.thread.name !== titreVoulu) await s.call('thread/name/set', { threadId: c.chat, name: titreVoulu }).catch(() => {});
      const heure = Number(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', hour12: false }).format(maintenant));
      const jour = maintenant.toISOString().slice(0, 10);
      const digestDu = heure >= 8 && c.dernier_digest !== jour;
      const recent = c.dernier_reveil && (maintenant - Date.parse(c.dernier_reveil)) < intervalleMin * 60000;
      let dr = null; // v2.6.5 : relance sur changement, sinon une fois par heure
      if (etatChat === 'idle' && restant.length && !digestDu) { dr = decisionReprise(cfg, c, { maintenant, intervalleMin }); if (dr.memoriser) modifierCampagne(cfg, c.id, (cc) => { cc.empreinte_repos = dr.empreinte; cc.repos_le = maintenant.toISOString(); }); }
      if (!parChat && etatChat === 'idle' && restant.length) { try { const ca = await cadreursAuto(cfg, lireCampagne(cfg, c.id), { maintenant }); if (ca) res.push(ca); } catch (e) { res.push({ campagne: c.id, action: 'cadreurs', erreur: e.message }); } } // v2.9
      if (parChat) { const attendResponsable = regR[c.chat]?.statut === 'attente_go'; const memB = memoireBasse(cfg); if (etatChat !== 'idle' || !restant.length || attendResponsable || memB !== null || !(digestDu || dr?.relancer)) { res.push({ campagne: c.id, chat: etatChat, action: 'aucune', restant: restant.length, ...(attendResponsable ? { raison: 'attend le responsable (v3.1)' } : memB !== null ? { raison: 'mémoire basse : ' + memB + ' Gio disponibles (v3.6.6)' } : dr ? { raison: dr.raison } : {}) }); continue; }
        const tA = await s.call('turn/start', { threadId: c.chat, model: modeleCampagne(cfg,c), effort: c.chat_effort || 'high', ...parametresTour(cfg), input: [{ type: 'text', text: 'Reprise automatique de la campagne ' + c.id + ' par le réveil : poursuis ta mission. ' + consigneCampagneAutonome(cfg, c) }] });
        modifierCampagne(cfg, c.id, (cc) => { cc.dernier_reveil = maintenant.toISOString(); if (digestDu) cc.dernier_digest = jour; cc.empreinte_repos = null; delete cc.repos_le; });
        res.push({ campagne: c.id, action: 'reprise (campagne autonome, v3.1)', tour: tA.turn?.id, restant: restant.length, ...(dr ? { raison: dr.raison } : {}) }); continue; }
      if (etatChat !== 'idle' || (!restant.length && !digestDu) || (!digestDu && !dr?.relancer)) { res.push({ campagne: c.id, chat: etatChat, action: 'aucune', restant: restant.length, ...(dr ? { raison: dr.raison } : {}) }); continue; }
      const texte = cfg.workflow_autonome === true ? ('Reprise de la campagne ' + c.id + '. ' + consigneAutonome(cfg, c)) : digestDu ? 'Digest quotidien : produis le digest des dernières 24 h (node ' + RACINE + '/scripts/pilote.mjs digest ' + c.id + ', 15 lignes maximum, rubrique « À confirmer » comprise), puis reprends la campagne. ' + limitesTexte(cfg) + ' Termine ton tour par la sortie de node ' + RACINE + '/scripts/pilote.mjs ligne-etat ' + c.id + ' --texte, recopiée à l’identique en texte normal (ni bloc de code, ni balise <pre>) (v2.10).' : 'Reprise automatique : node ' + RACINE + '/scripts/pilote.mjs contexte ' + c.id + ', puis admets les issues éligibles et poursuis. Rappel : charges lourdes uniquement via pilote.mjs lourde ' + c.id + ' -- <commande>. Aucun agent concurrent : relance seulement les issues listées dans a_relancer. Les issues de a_relancer sont déjà admises et gardent leur place : vérifie chaque propriétaire et sa fiche, reprends uniquement après arrêt confirmé (sous-agent dev, revue ou recette selon son statut), sans attendre de place libre ; des places toutes occupées n’empêchent que les nouvelles admissions. Une passe qui ne relance rien alors que a_relancer n’est pas vide est une erreur. Les issues de a_recetter reçoivent chacune leur recette propre, puis passent à close. Un choix dans le mandat n\'est pas un motif d\'arrêt : prends l\'option la plus prudente conforme aux règles, note-la avec pilote.mjs decision et continue ; ne termine jamais un tour sur une question tant que du travail reste admissible. ' + limitesTexte(cfg) + ' Une recette qu’atelier ne peut pas faire part au poste Windows : node ' + RACINE + '/scripts/pilote.mjs poste deposer ' + c.id + ' <ID> --fiche <f> (l’issue sort du quota) ; les retours arrivent dans retours_poste. Avant de passer une issue en bloquee (hors action irréversible), cherche une solution ou une décision avec un cadreur : node ' + RACINE + '/scripts/pilote.mjs lancer cadrage deblocage-<ID> --depuis-role AUTO --projet <projet> --nouveau --fiche-stdin (fiche de 15 lignes : blocage, essais, options ; le cadreur conclut par pilote.mjs decision <campagne> <ID> "Conclusion du cadreur : … ; réservé au responsable : oui|non") ; dans les limites du mandat validé, le cadreur propose une décision et, si autorisé, publie une issue corrective (pilote.mjs campagne ajouter) et écrit sa conclusion au journal ; l’issue reste en_attente (pilote.mjs arret … --attend agents --quoi "cadrage de déblocage") et ne passe bloquee --attend responsable que si le cadreur conclut à un motif réservé au responsable, avec sa réponse proposée. v2.9 : --attend responsable est refusé sans cette conclusion (CADREUR REQUIS) ; motif réservé au responsable d’emblée (action irréversible ou root, secret à fournir, hors mandat) : --reserve "<motif>". Ne demande jamais une décision au responsable dans ton texte : seule la ligne d’état lui parle. Une issue qui attend le responsable, le poste ou l’environnement ne compte plus dans tes places : continue d’admettre tant que dev_max et ouvertes_max le permettent. Si la campagne ne bouge plus pendant 2 h, le réveil lance lui-même les cadreurs. v2.11 : une action réservée au responsable que conclut un cadreur (root dans atelier : root-atelier ; CLI du déployeur sur le serveur : serveur-cli ; livraison sous GO ou mandat anticipé : livraison) se demande par pilote.mjs executant demander <campagne> <type> --issue <ID> (…) ; l’exécutant de l’hôte la traite en 5 min, même poste éteint, et inscrit le résultat au journal (pilote.mjs executant etat <campagne>). Ne la mets pas --attend responsable : dépose toujours la demande d’abord (v2.14.1) ; seul un refus « aucun mandat » de l’exécutant justifie --attend responsable. Termine ton tour par la ligne rendue par node ' + RACINE + '/scripts/pilote.mjs ligne-etat ' + c.id + ' (champ ligne), seule en dernière ligne.';
      const t = await s.call('turn/start', { threadId: c.chat, model: modeleCampagne(cfg,c), effort: 'medium', ...parametresTour(cfg), input: [{ type: 'text', text: texte + (digestDu ? '' : ' Termine ton tour par la sortie de node ' + RACINE + '/scripts/pilote.mjs ligne-etat ' + c.id + ' --texte, recopiée à l’identique en texte normal (ni bloc de code, ni balise <pre>), avec les décisions manquantes puis au plus cinq lignes de bilan au-dessus.') }] });
      modifierCampagne(cfg, c.id, (cc) => { cc.dernier_reveil = maintenant.toISOString(); if (digestDu) cc.dernier_digest = jour; cc.empreinte_repos = null; delete cc.repos_le; });
      res.push({ campagne: c.id, action: digestDu ? 'digest' : 'reprise', tour: t.turn?.id, restant: restant.length, ...(dr ? { raison: dr.raison } : {}) });
    }
    for (const c of listerCampagnes(cfg).filter((x) => x.statut === 'en_cours' && x.voie_recette?.chat)) { try { s ||= await connecter(avecMode(cfg)); res.push(await reveilVoieRecette(cfg, c, s, { maintenant, intervalleMin })); } catch (e) { res.push({ campagne: c.id, voie: 'recette', action: 'erreur', erreur: e.message }); } } // v2.7
    s ||= await connecter(avecMode(cfg));
    try { res.push(...await distribuer(cfg,s,apiCoordination(),maintenant.getTime())); }
    catch { res.push({action:'coordination à vérifier'}); }
    res.push(...(await reveilChatsTravail(cfg, s)).filter((x) => x.action !== 'aucune'));
    const adoption=await actualisation.cycle(cfg,apiActualisation(),()=>s)
    if(adoption)res.push({action:'actualisation',...adoption})
    try { res.push(...(await archiverTermines(cfg, s, maintenant))); } catch (e) { res.push({ action: 'archivage impossible', erreur: e.message }); } // v2.6.2
  } finally { s?.fermer(); }
  return res;
}


// ---------- v2.6.2 : archivage automatique des chats terminés (réveil, chats.archive_apres_heures) ----------
const RE_ID_ISSUE = /^[A-Z][A-Z0-9]*-\d+$/;
export function chatsAArchiver(cfg, maintenant = new Date()) {
  const reg = lireRegistreChats(cfg); const h = cfg.chats?.archive_apres_heures ?? 1;
  const camps = listerCampagnes(cfg); const etatIssue = {}; for (const c of camps) for (const i of issues(c)) etatIssue[i.linear_id] = i.statut;
  const proteges = [...idsCanaux(cfg),...chatsProteges(cfg,reg)]; const out = [];
  const depuisH = (d) => d ? (maintenant - Date.parse(d)) / 3600000 : 0;
  for (const [id, x] of Object.entries(reg)) {
    const t = String(x.titre || '');
    if (relaisSuspendu(reg, id) || ['archive', 'a_creer'].includes(x.statut) || ['AIDE', 'PROMPT', 'ARCHI'].includes(x.role) || proteges.includes(id) || estTitreAide(t) || estTitreArchi(t)) continue; // jamais AIDE ni ARCHI
    if ((x.hote || cfg.hote) !== cfg.hote) continue; // seul l'hôte du chat l'archive
    const c = camps.find((k) => k.chat === id || k.voie_recette?.chat === id) || (x.orchestrateur || x.voie_recette ? camps.find((k) => k.id === x.campagne) : null);
    if (c || ['AUTO', 'SUP'].includes(x.role)) { // chat de campagne : campagne close et bilan terminé
      if (!c || c.statut !== 'close') continue;
      if (x.statut === 'attente_go' || /⏸/.test(String(x.ligne_etat || ''))) continue; // v3.6.3 (D78) : un chat de campagne qui attend le responsable (⏸) n’est jamais archivé, même campagne close
      const bilan = Object.values(reg).some((b) => b.role === 'BILAN' && [b.campagne, b.lien?.id, b.objet].includes(c.id) && ['clos', 'archive'].includes(b.statut));
      const closeDepuis = depuisH(c.cloture_le || c.maj); const closeH = cfg.chats?.campagne_close_archive_heures ?? 24; // v2.15.3 : bilan versé hors chat 📘 BILAN : campagne close depuis chats.campagne_close_archive_heures (24 h par défaut, v3.5.1)
      if (c.cloture_le) { out.push({ chat: id, ...(x.prive ? { prive: true } : {}), titre: t, motif: 'campagne ' + c.id + ' close (clôture explicite, archivage immédiat)' }); continue; } // v3.6.1 : campagne cloturer range le chat sans délai
      if ((bilan || closeDepuis >= closeH) && depuisH(x.derniere_ligne_le || x.derniere_activite || c.maj) >= h) out.push({ chat: id, ...(x.prive ? { prive: true } : {}), titre: t, motif: 'campagne ' + c.id + ' close' + (bilan ? ', bilan fait' : ' depuis ' + Math.floor(closeDepuis) + ' h') });
      continue;
    }
    // v2.15.3 : un chat est terminé par sa ligne ✅, par la clôture de son issue (aussi lue dans le sujet d'un cadreur : deblocage-DEV-1050),
    // ou par 48 h d'inactivité (chats.inactif_archive_heures), sauf attente du GO du responsable et chat DEV d'une issue ouverte.
    const issue = x.lien?.type === 'issue' ? x.lien.id : x.issue || (RE_ID_ISSUE.test(x.objet || '') ? x.objet : (String(x.objet || '').match(/\b[A-Z][A-Z0-9]*-\d+\b/) || [])[0] || null);
    const fini = x.statut === 'clos' || /✅\s*$/.test(t); const issueClose = !!issue && etatIssue[issue] === 'close'; const issueOuverte = !!issue && !!etatIssue[issue] && !issueClose;
    const age = depuisH(x.derniere_ligne_le || x.derniere_activite || x.cree_le); const inactifH = x.role === 'PROJET' ? (cfg.chats?.discussion_archive_heures ?? 24) : (cfg.chats?.inactif_archive_heures ?? 48); // v2.18 : discussions rangées après 24 h
    const enGo = x.statut === 'attente_go' || /⏸/.test(String(x.ligne_etat || '')) || /⏸ GO\s*$/u.test(t);
    let motif = null;
    if (issueClose && age >= h) motif = 'issue ' + issue + ' close';
    else if (fini && !issueOuverte && age >= h) motif = 'terminé depuis ' + Math.floor(age) + ' h';
    else if (!fini && !enGo && !(x.role === 'DEV' && issueOuverte) && age >= inactifH) motif = 'inactif depuis ' + Math.floor(age) + ' h';
    if (motif) out.push({ chat: id, ...(x.prive ? { prive: true } : {}), titre: t, motif });
  }
  return out;
}
export async function archiverTermines(cfg, s, maintenant = new Date()) {
  const res = [];
  for (const x of chatsAArchiver(cfg, maintenant)) {
    const lu = await s.call('thread/read', { threadId: x.chat, includeTurns: false }).catch(() => null);
    if (lu?.thread?.status?.type === 'active') continue; // en plein tour : au prochain réveil
    try { await rangerChat(cfg, s, x.chat, '99 Archives'); await s.call('thread/archive', { threadId: x.chat });
      inscrireChat(cfg, { chat_id: x.chat, statut: 'archive', archive_le: maintenant.toISOString(), action: 'archivé par le réveil : ' + x.motif }); res.push({ chat: x.chat, titre: x.titre, action: 'archive', motif: x.motif }); }
    catch (e) { if (/no rollout found|not found/i.test(e.message || '')) { inscrireChat(cfg, { chat_id: x.chat, statut: 'archive', archive_le: maintenant.toISOString(), action: 'chat disparu de l’application : retiré du registre actif (v2.15.3)' }); res.push({ chat: x.chat, titre: x.titre, action: 'disparu', motif: x.motif }); } else res.push({ chat: x.chat, titre: x.titre, action: 'archivage impossible', erreur: x.prive ? 'archivage impossible' : e.message }); }
  }
  return res;
}
export function chatsArchives24h(cfg, maintenant = Date.now()) { return Object.values(lireRegistreChats(cfg)).filter((x) => x.statut === 'archive' && x.archive_le && maintenant - Date.parse(x.archive_le) < 86400000).map((x) => x.titre || x.chat_id); }

// ---------- v2.6.2 : ajouter une issue à une campagne en cours ----------
export function ajouterIssues(cfg, nom, ids = [], { projet = null, criticite = 'standard', bloqueePar = [], milestone = null, motif = '' } = {}) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['campagne', 'ajouter', nom, ...ids, '--motif', String(motif || ''), '--criticite', criticite, ...(projet ? ['--projet', projet] : []), ...(bloqueePar.length ? ['--bloquee-par', bloqueePar.join(',')] : []), ...(milestone ? ['--milestone', milestone] : [])]);
  const usage = 'usage : pilote.mjs campagne ajouter <campagne> <ID…> --motif "<décision du responsable ou clause du contrat>" [--projet p] [--criticite c] [--bloquee-par ID,ID] [--milestone slug]';
  if (!ids.length) refuser('ISSUE ABSENTE', usage);
  if (motif === true || !net(motif)) refuser('MOTIF ABSENT', 'une issue ajoutée en cours de campagne doit être couverte par une décision ou le contrat. ' + usage);
  if (!CRITICITES.includes(criticite)) refuser('CRITICITÉ INCONNUE', criticite);
  for (const id of [...ids, ...bloqueePar]) if (!RE_ID_ISSUE.test(id)) refuser('IDENTIFIANT INVALIDE', id);
  if (projet && cfg.projets && !cfg.projets[projet]) refuser('PROJET INCONNU', projet);
  const maintenant = new Date().toISOString();
  const r = modifierCampagne(cfg, nom, (c) => {
    if (c.statut === 'close') refuser('CAMPAGNE CLOSE', nom + ' est close : composer une nouvelle campagne');
    const ms = milestone ? c.items.find((it) => it.type === 'milestone' && (it.slug === milestone || it.linear_id === milestone)) : null;
    if (milestone && !ms) refuser('MILESTONE INCONNU', milestone);
    const presentes = new Set(issues(c).map((i) => i.linear_id)); const ajoutees = [], deja = [];
    for (const id of ids) {
      if (presentes.has(id)) { deja.push(id); continue; }
      const i = { linear_id: id, statut: 'en_attente', criticite, branche: 'codex/issue-' + id, sha_valide: null, sha_reprise: null, branche_reprise: null, attempts: 0, modele_courant: null, blocked_by: [...bloqueePar], ...(projet ? { projet } : {}), ajoutee_le: maintenant, ajout_motif: net(motif).slice(0, 300) };
      if (ms) ms.issues.push(i); else c.items.push({ type: 'issue_standalone', ...i }); presentes.add(id); ajoutees.push(id);
    }
    c.maj = maintenant; return { campagne: nom, statut: c.statut, ajoutees, deja_presentes: deja, ...avancement(c) };
  });
  for (const id of r.ajoutees) decision(cfg, nom, id, 'Ajoutée à la campagne en cours (pilote.mjs campagne ajouter' + (milestone ? ', milestone ' + milestone : '') + ') : ' + net(motif) + (bloqueePar.length ? ' ; bloquée par ' + bloqueePar.join(', ') : ''));
  return { ...r, regle: 'admise au prochain réveil selon ses dépendances et les limites d’admission ; la fiche Linear reste la source du contenu' };
}

// ---------- v2.6.5 : relance sur changement, sinon une fois par heure (reveil.relance_sans_changement_min) ----------
export function empreinteReprise(cfg, c) {
  const l = issues(c);
  const parts = l.map((i) => [i.linear_id, i.statut, i.poste || '', i.poste_resultat || '', i.attempts || 0, i.arret?.le || '', i.worktree && ACTIFS_ISSUE.includes(i.statut) && fs.existsSync(i.worktree) ? git(i.worktree, 'rev-parse', 'HEAD').out : '']);
  const j = path.join(dossierCampagnes(cfg), c.id + '.decisions.md'); const taille = fs.existsSync(j) ? fs.statSync(j).size : 0;
  const taches = lireTaches(cfg).filter((t) => t.campagne === c.id).map((t) => t.id + ':' + t.statut);
  return sha256(JSON.stringify([parts, taille, taches, c.statut, !!c.attente_go, peutAdmettre(cfg, c)])).slice(0, 16); // v2.8.1
}
// v2.8.1-2.8.3 : une place libre, l'attente CPU sous la garde et au moins une issue admissible.
export function peutAdmettre(cfg, c) {
  const l = issues(c); const p = cfg.admission?.garde_cpu_pct ?? 40; const cpu = pressionCpu(cfg); const stE = statutsAvecSoeurs(cfg, c);
  return actifsAdmission(l, null, !!c.voie_recette?.chat).length < (cfg.admission?.dev_max || 4) && ouvertesAdmission(l, null, !!c.voie_recette?.chat).length < ouvertesMax(cfg) && (cpu === null || cpu <= p) && l.some((i) => i.statut === 'en_attente' && !i.poste_exclu && admissibilite(cfg, c, i, stE).ok);
}
// Décide d'une reprise pour un orchestrateur au repos : changement d'état → reprise (au plus toutes les intervalleMin) ; sinon une fois par heure.
export function decisionReprise(cfg, c, { maintenant = new Date(), intervalleMin = 10 } = {}) {
  const E = empreinteReprise(cfg, c); const max = cfg.reveil?.relance_sans_changement_min ?? 60;
  const min = (d) => d ? (maintenant - Date.parse(d)) / 60000 : Infinity;
  if (min(c.dernier_reveil) < intervalleMin) return { relancer: false, raison: 'reprise récente', empreinte: E };
  if (c.empreinte_repos === undefined) return { relancer: true, raison: 'première reprise (aucun état mémorisé)', empreinte: E };
  if (c.empreinte_repos === null) return { relancer: false, memoriser: true, raison: 'état mémorisé à la fin du tour', empreinte: E };
  if (E !== c.empreinte_repos) return { relancer: true, raison: 'changement détecté', empreinte: E };
  const repos = c.repos_le ? min(c.repos_le) : min(c.dernier_reveil); // durée de repos depuis la fin du dernier tour
  if (repos >= max) return { relancer: true, raison: 'relance horaire sans changement', empreinte: E };
  const adm = cfg.reveil?.relance_admission_min ?? 20; // v2.8.3 : orchestrateur au repos alors qu'une admission est possible
  if (repos >= adm && peutAdmettre(cfg, c)) return { relancer: true, raison: 'admission possible (place libre, CPU sous la garde, issue admissible) depuis ' + Math.round(repos) + ' min', empreinte: E };
  const relMin = cfg.reveil?.relance_a_relancer_min ?? 20; const voieR = !!c.voie_recette?.chat; // v2.11 : issues admises qui ne bougent plus
  if (repos >= relMin && issues(c).some((i) => ACTIFS_ISSUE.includes(i.statut) && !auPoste(i) && !attendDehors(i) && !(voieR && i.statut === 'recette'))) return { relancer: true, raison: 'issues admises sans mouvement depuis ' + Math.round(repos) + ' min (v2.11)', empreinte: E };
  return { relancer: false, raison: 'aucun changement depuis ' + Math.round(repos) + ' min (relance horaire à ' + max + ' min)', empreinte: E };
}

// ---------- v2.7 : scission d'une campagne, voie de recette dédiée ----------
export function scinderCampagne(cfg, nom, { projets = [], vers = null } = {}) {
  const usage = 'usage : pilote.mjs campagne scinder <campagne> --projet <p>[,<q>] --vers <nouvelle>';
  if (!projets.length || !vers) refuser('ARGUMENT ABSENT', usage);
  if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(vers)) refuser('NOM INVALIDE', 'kebab-case attendu');
  if (fs.existsSync(fichierCampagne(cfg, vers))) refuser('CAMPAGNE EXISTANTE', vers);
  const le = new Date().toISOString();
  const r = verrou(cfg, () => {
    const c = lireCampagne(cfg, nom); if (c.statut === 'close') refuser('CAMPAGNE CLOSE', nom);
    const proj = (i) => i.projet || c.projet; const garder = [], deplacer = [], mixtes = [];
    for (const it of c.items) { const l = it.type === 'milestone' ? it.issues : [it]; const n = l.filter((i) => projets.includes(proj(i))).length;
      if (!l.length) (projets.includes(it.projet || c.projet) ? deplacer : garder).push(it); else if (n === l.length) deplacer.push(it); else if (!n) garder.push(it); else mixtes.push(it.linear_id || it.slug); }
    if (mixtes.length) refuser('MILESTONE MIXTE', 'milestones à cheval sur plusieurs projets : ' + mixtes.join(', '));
    if (!deplacer.length) refuser('AUCUNE ISSUE', 'aucune issue des projets ' + projets.join(', ') + ' dans ' + nom);
    for (const it of deplacer) for (const i of it.type === 'milestone' ? it.issues : [it]) i.projet ||= c.projet;
    const ids = deplacer.flatMap((it) => it.type === 'milestone' ? [it.linear_id, ...it.issues.map((i) => i.linear_id)] : [it.linear_id]).filter(Boolean);
    const soeursAvant = (c.soeurs || []).filter((x) => x !== vers);
    const n = { id: vers, projet: projets[0], mode: c.mode, statut: c.statut, mandat: c.mandat, hote_execution: c.hote_execution, hote_livraison: c.hote_livraison, contrat_valide: c.contrat_valide, contrat: c.contrat, items: deplacer, lancee_le: le, maj: le, scindee_de: nom, soeurs: [nom, ...soeursAvant] };
    c.items = garder; c.soeurs = [...new Set([...soeursAvant, vers])]; c.transferts = { ...(c.transferts || {}), ...Object.fromEntries(ids.map((x) => [x, vers])) }; c.maj = le;
    ecrireJson(fichierCampagne(cfg, vers), n); ecrireJson(fichierCampagne(cfg, nom), c);
    for (const sn of soeursAvant) { const s = lireJson(fichierCampagne(cfg, sn), null); if (s) { s.soeurs = [...new Set([...(s.soeurs || []), vers])]; ecrireJson(fichierCampagne(cfg, sn), s); } }
    const jA = path.join(dossierCampagnes(cfg), nom + '.decisions.md'); if (fs.existsSync(jA)) fs.copyFileSync(jA, path.join(dossierCampagnes(cfg), vers + '.decisions.md'));
    const taches = []; for (const t of lireTaches(cfg).filter((x) => x.campagne === nom && ids.includes(x.issue))) { t.campagne = vers; (t.historique ||= []).push({ le, action: 'campagne scindée : ' + nom + ' → ' + vers }); ecrireTache(cfg, t); taches.push(t.id); }
    return { campagne: nom, vers, projets, deplacees: ids, restantes: issues(c).length, nouvelle: { ...avancement(n) }, taches_poste: taches };
  });
  const txt = 'Scission (pilote.mjs campagne scinder, v2.7) : les issues des projets ' + projets.join(', ') + ' passent de ' + nom + ' à ' + vers + ' (' + r.deplacees.length + ' identifiants). Campagnes sœurs : dépendances suivies entre elles ; un statut ou une décision visant une issue transférée est redirigé automatiquement.';
  decision(cfg, nom, 'GLOBAL', txt); decision(cfg, vers, 'GLOBAL', txt);
  return { ...r, ensuite: 'ouvrir le chat de ' + vers + ' : node <pilote> chat ' + vers + ' ; voie de recette : node <pilote> campagne voie-recette <campagne>' };
}
// v3.0.2 : campagne deplacer <campagne> <ID…> --vers <cible> : déplace seulement ces issues (pas tout un projet).
// La cible est créée en brouillon si elle n’existe pas ; les issues y reprennent leur contrat et ne sont pas lancées.
export function deplacerIssues(cfg, nom, ids, { vers = null, mode = null } = {}) {
  if (!ids.length || !vers) refuser("ARGUMENT ABSENT", "usage : pilote.mjs campagne deplacer <campagne> <ID…> --vers <cible>");
  if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(vers)) refuser("NOM INVALIDE", "kebab-case attendu");
  if (vers === nom) refuser("CAMPAGNE IDENTIQUE", "la cible doit être différente de la source");
  const le = new Date().toISOString();
  const r = verrou(cfg, () => {
    const c = lireCampagne(cfg, nom); if (c.statut === "close") refuser("CAMPAGNE CLOSE", nom);
    const deplacer = []; const reste = [];
    for (const it of c.items) {
      if (it.type === "milestone") { const sous = (it.issues || []).filter((i) => ids.includes(i.linear_id)); for (const i of sous) deplacer.push({ ...i, type: "issue_standalone", projet: i.projet || it.projet || c.projet, milestone_source: it.slug }); const restes = (it.issues || []).filter((i) => !ids.includes(i.linear_id)); if (!sous.length) reste.push(it); else if (restes.length) reste.push({ ...it, issues: restes }); }
      else if (ids.includes(it.linear_id)) deplacer.push({ ...it, projet: it.projet || c.projet }); else reste.push(it);
    }
    const manquantes = ids.filter((x) => !deplacer.some((i) => i.linear_id === x));
    if (manquantes.length) refuser("ISSUE ABSENTE", manquantes.join(", ") + " hors de " + nom);
    c.items = reste; c.transferts = { ...(c.transferts || {}), ...Object.fromEntries(ids.map((x) => [x, vers])) }; c.maj = le;
    let n = lireJson(fichierCampagne(cfg, vers), null);
    if (n && n.statut === "close") refuser("CAMPAGNE CLOSE", vers);
    if (!n) n = { id: vers, projet: deplacer[0].projet || c.projet, mode: mode || c.mode, statut: "brouillon", mandat: c.mandat, hote_execution: c.hote_execution, hote_livraison: c.hote_livraison, contrat_valide: c.contrat_valide, contrat: c.contrat, items: [], lancee_le: null, maj: le, deplacee_de: [nom], soeurs: [] };
    n.items = [...(n.items || []), ...deplacer]; n.maj = le; n.soeurs = [...new Set([...(n.soeurs || []), nom])];
    c.soeurs = [...new Set([...(c.soeurs || []), vers])];
    ecrireJson(fichierCampagne(cfg, vers), n); ecrireJson(fichierCampagne(cfg, nom), c);
    return { campagne: nom, vers, deplacees: ids, restantes: issues(c).length, cible_statut: n.statut, cible_issues: issues(n).length };
  });
  const txt = "Déplacement (campagne deplacer, v3.0.2-test) : " + ids.join(", ") + " passent de " + nom + " à " + vers + ". Trace dans transferts, à ne pas compter deux fois.";
  decision(cfg, nom, "GLOBAL", txt); decision(cfg, vers, "GLOBAL", txt);
  return { ...r, ensuite: "lancer la cible : node <pilote> campagne lancer " + vers + " auto" };
}
function consigneVoie(cfg, c) {
  if (cfg.workflow_autonome === true) return 'Mode autonome : aide la campagne ' + c.id + ' à vérifier les issues avec les contrôles adaptés ; réutilise les preuves pertinentes, sans matrice ni revue imposée. ' + consigneAutonome(cfg, c);
  const P = RACINE + '/scripts/pilote.mjs';
  return lectureProfil + ' Tu ne développes rien. Pour chaque issue de a_recetter, dans l’ordre (les premières débloquent le plus d’issues), confie sa recette à un sous-agent (modèle : node ' + P + ' modele tests <criticite> compact ' + c.id + ' --sous-agent --issue <ID>, champ catalogue ; CADREUR REQUIS au 3ᵉ à neuf en 12 h : cadreur de déblocage) : matrice de couverture dressée à neuf depuis la fiche Linear, une ligne par critère, scénario et décision, chacune jouée réellement (dispositif de recette du projet, données synthétiques) ; charges lourdes uniquement par node ' + P + ' lourde ' + c.id + ' -- <commande> ; ce qu’atelier ne peut pas jouer part au poste Windows par node ' + P + ' poste deposer ' + c.id + ' <ID> --fiche <f>. Réutilise les preuves valides. Au plus 6 sous-agents. Matrice complète : node ' + P + ' statut ' + c.id + ' <ID> close <matrice.json>. Échec dû au code : node ' + P + ' statut ' + c.id + ' <ID> en_cours puis node ' + P + ' decision ' + c.id + ' <ID> "<lignes ko, cause, preuve>" (l’orchestrateur corrige). Ligne injouable : cadreur de déblocage (node ' + P + ' lancer cadrage deblocage-<ID> --depuis-role AUTO --projet <projet> --nouveau --fiche-stdin), jamais de blocage direct. Ne rends pas la main tant qu’une issue de a_recetter n’a pas d’agent. Interdits : gestionnaire de mots de passe, données réelles, base partagée, déploiement, fusion vers une branche qui déploie. Termine chaque message final par la ligne rendue par node ' + P + ' recettes ' + c.id + ' (champ ligne), seule en dernière ligne. Réponds en français, format compact.';
}
export function recettesVoie(cfg, nom) {
  const c = lireCampagne(cfg, nom); const l = issues(c); const ret = retenues(cfg, c); const stR = statutsAvecSoeurs(cfg, c);
  const x = l.filter((i) => ['recette', 'fusionnee'].includes(i.statut) && !i.poste_exclu && !(i.empile_sur?.length && !i.empile_sur.every((d) => ['close', 'fusionnee'].includes(stR[d])))); const auP = x.filter(auPoste);
  const aR = x.filter((i) => !auPoste(i)).sort((a, b) => (ret[b.linear_id] || 0) - (ret[a.linear_id] || 0));
  const ids = aR.map((i) => i.linear_id); const extrait = ids.slice(0, 4).join(', ') + (ids.length > 4 ? '…' : '');
  const ligne = aR.length ? formatLigne('▶', aR.length + ' issue(s) à recetter (' + extrait + ')' + (auP.length ? ' ; ' + auP.length + ' au poste Windows' : '') + ' ; reprise au prochain réveil') : formatLigne('⏳', auP.length ? 'retour du poste Windows attendu pour ' + auP.map((i) => i.linear_id).join(', ') : 'aucune issue à recetter : l’orchestrateur en passe en recette', 'rien');
  return { campagne: nom, voie: c.voie_recette?.chat || null, a_recetter: aR.map((i) => ({ issue: i.linear_id, statut: i.statut, criticite: i.criticite || 'standard', projet: i.projet || c.projet, worktree: i.worktree || null, branche: i.branche_reprise || i.branche || null, sha: i.sha_reprise || i.sha_valide || null, retient: ret[i.linear_id] || 0, derniere_decision: derniereDecision(cfg, nom, i.linear_id) })), au_poste: auP.map((i) => i.linear_id), consigne: consigneVoie(cfg, c), ligne };
}
export async function creerVoieRecette(cfg, nom) {
  const c = lireCampagne(cfg, nom); if (c.statut !== 'en_cours') refuser('CAMPAGNE NON LANCÉE', nom + ' doit être en_cours');
  if (c.voie_recette?.chat) return { campagne: nom, chat: c.voie_recette.chat, action: 'existe' };
  const r = router(cfg, { tache: 'recette-milestone', criticite: 'standard' }); const t = titre('TEST', c.projet, 'recettes ' + nom);
  const { connecter } = await import('./appserver.mjs'); const s = await connecter(avecMode(cfg));
  try {
    const e = cfg.execution || {};
    const th = await s.call('thread/start', { model: r.catalogue, cwd: (cfg.projets?.[c.projet] || {}).chemin || cfg.etat, approvalPolicy: e.approvalPolicy || 'never', sandbox: e.sandbox || 'workspace-write' });
    const chat = th.thread.id; enregistrementProfil(cfg,chat); await s.call('thread/name/set', { threadId: chat, name: t.titre });
    const carte = ['▣ ' + t.titre, 'Rôle       : voie de recette de la campagne ' + nom + ' (v' + VERSION + ')', 'Chat       : ' + chat, 'Hôte       : ☁ ' + cfg.hote, 'Modèle     : ' + r.modele].join('\n');
    const texte = carte + '\n\nTu es la voie de recette de la campagne ' + nom + ' : tu prends les issues en recette ou fusionnées, tu joues leur recette et tu les clos, en parallèle de l’orchestrateur. Lis ' + RACINE + '/SKILL.md, references/test.md et references/recette-atelier.md, puis : node ' + RACINE + '/scripts/pilote.mjs recettes ' + nom + '.\n' + consigneVoie(cfg, c) + '\n' + regleAcces(cfg, chat);
    const tour = await s.call('turn/start', { threadId: chat, model: r.catalogue, effort: 'medium', ...parametresTour(cfg), input: [{ type: 'text', text: texte }] });
    modifierCampagne(cfg, nom, (cc) => { cc.voie_recette = { chat, modele: r.catalogue, cree_le: new Date().toISOString(), dernier_reveil: new Date().toISOString(), empreinte_repos: null }; });
    inscrireChat(cfg, { chat_id: chat, role: 'TEST', titre: t.titre, dossier: t.dossier, projet: c.projet, objet: 'recettes ' + nom, modele: r.catalogue, effort: 'medium', hote: cfg.hote, campagne: nom, lien: { type: 'campagne', id: nom }, voie_recette: true, statut: 'actif', action: 'voie de recette créée par pilote.mjs' });
    await rangerChat(cfg, s, chat, t.dossier);
    return { campagne: nom, chat, titre: t.titre, modele: r.catalogue, tour: tour.turn?.id };
  } finally { s.fermer(); }
}
export async function reveilVoieRecette(cfg, c, s, { maintenant = new Date(), intervalleMin = 10 } = {}) {
  const v = c.voie_recette; const r = recettesVoie(cfg, c.id); const e = cfg.execution || {};
  const lu = await s.call('thread/read', { threadId: v.chat, includeTurns: false }).catch((x) => ({ erreur: x.message }));
  let etat = lu?.thread?.status?.type || lu?.erreur || 'inconnu';
  if (etat === 'notLoaded') { const rep = await s.call('thread/resume', { threadId: v.chat, model: v.modele, approvalPolicy: e.approvalPolicy || 'never', sandbox: e.sandbox || 'workspace-write' }).catch((x) => ({ erreur: x.message })); etat = rep?.erreur ? 'reprise impossible : ' + rep.erreur : 'idle'; }
  if (etat !== 'idle' || !r.a_recetter.length) return { campagne: c.id, voie: 'recette', chat: etat, action: 'aucune', a_recetter: r.a_recetter.length };
  const dr = decisionReprise(cfg, { ...c, dernier_reveil: v.dernier_reveil, empreinte_repos: v.empreinte_repos, repos_le: v.repos_le }, { maintenant, intervalleMin });
  if (dr.memoriser) modifierCampagne(cfg, c.id, (cc) => { cc.voie_recette.empreinte_repos = dr.empreinte; cc.voie_recette.repos_le = maintenant.toISOString(); });
  if (!dr.relancer) return { campagne: c.id, voie: 'recette', action: 'aucune', raison: dr.raison, a_recetter: r.a_recetter.length };
  const t = await s.call('turn/start', { threadId: v.chat, model: v.modele, effort: 'medium', ...parametresTour(cfg), input: [{ type: 'text', text: 'Reprise de la voie de recette : node ' + RACINE + '/scripts/pilote.mjs recettes ' + c.id + ', puis : ' + r.consigne }] });
  modifierCampagne(cfg, c.id, (cc) => { cc.voie_recette.dernier_reveil = maintenant.toISOString(); cc.voie_recette.empreinte_repos = null; delete cc.voie_recette.repos_le; });
  return { campagne: c.id, voie: 'recette', action: 'reprise', tour: t.turn?.id, raison: dr.raison, a_recetter: r.a_recetter.length };
}

// ---------- v2.8 : admission empilée, chaîne critique, priorité des charges lourdes, poste éveillé sur secteur ----------
export function issuesAvecSoeurs(cfg, c) {
  const out = issues(c).map((i) => ({ ...i, projet: i.projet || c.projet, campagne: c.id }));
  for (const n of c.soeurs || []) { const s = lireJson(fichierCampagne(cfg, n), null); if (s?.items) out.push(...issues(s).map((i) => ({ ...i, projet: i.projet || s.projet, campagne: s.id }))); }
  return out;
}
// Une issue est admissible si ses dépendances sont fusionnées ou closes, ou (empilement) en recette ou avec une revue favorable inscrite (v2.21).
export function admissibilite(cfg, c, i, stS = statutsAvecSoeurs(cfg, c)) {
  if(i.attempts>=MAX_ESSAIS)return {ok:false,motif:'diagnostic CADRE requis'}
  const ouvertes = (i.blocked_by || []).filter((d) => !['fusionnee', 'close'].includes(stS[d]));
  if (!ouvertes.length) return { ok: true, empile: null };
  const max = cfg.admission?.empilement_max ?? 3;
  const by = Object.fromEntries(issuesAvecSoeurs(cfg, c).map((x) => [x.linear_id, x])); const pret = (d) => stS[d] === 'recette' || (!!by[d]?.revue_favorable && ACTIFS_ISSUE.includes(stS[d])) || (cfg.workflow_autonome === true && ACTIFS_ISSUE.includes(stS[d]) && !!(by[d]?.sha_reprise || by[d]?.sha_valide) && !!(by[d]?.branche_reprise || by[d]?.branche)); // l'agent juge si le SHA et sa branche conviennent
  const pasPretes = ouvertes.filter((d) => !pret(d));
  if (max <= 0 || pasPretes.length) return { ok: false, raison: 'dépendances sans revue favorable (ni verdict favorable inscrit, ni en recette, ni fusionnées, ni closes) : ' + (pasPretes.length ? pasPretes : ouvertes).join(', ') };
  const projet = i.projet || c.projet;
  const memeDepot = ouvertes.filter((d) => by[d] && by[d].projet === projet);
  if (memeDepot.length > 1) return { ok: false, raison: 'plusieurs dépendances du même dépôt prêtes (revue favorable ou recette) (' + memeDepot.join(', ') + ') : une seule branche de base possible' };
  const profondeur = 1 + Math.max(0, ...ouvertes.map((d) => by[d]?.empile_profondeur || 0));
  if (profondeur > max) return { ok: false, raison: 'empilement de profondeur ' + profondeur + ', au-delà de ' + max };
  const base = memeDepot[0] ? by[memeDepot[0]] : null;
  return { ok: true, empile: { sur: ouvertes, base_sur: base?.linear_id || null, branche: base ? (base.branche_reprise || base.branche) : null, profondeur } };
}
export function chaineCritique(cfg, c) {
  const tout = issuesAvecSoeurs(cfg, c).filter((i) => i.statut !== 'close'); const ids = new Set(tout.map((i) => i.linear_id)); const enfants = {};
  for (const i of tout) for (const d of i.blocked_by || []) if (ids.has(d)) (enfants[d] ||= []).push(i.linear_id);
  const memo = {}; const L = (id, pile = new Set()) => { if (memo[id] != null) return memo[id]; if (pile.has(id)) return 0; pile.add(id); const v = 1 + Math.max(0, ...(enfants[id] || []).map((x) => L(x, pile))); pile.delete(id); return (memo[id] = v); };
  let best = null; for (const i of tout) if (best === null || L(i.linear_id) > L(best)) best = i.linear_id;
  const chaine = []; const vus = new Set(); let cur = best;
  while (cur && !vus.has(cur) && chaine.length < 15) { vus.add(cur); chaine.push(cur); cur = [...(enfants[cur] || [])].sort((a, b) => L(b) - L(a))[0]; }
  return chaine.length > 1 ? chaine : [];
}
// La dépendance d'issues empilées repasse en développement : ces issues reviennent en attente, travail conservé.
export function desempilerEnfants(cfg, nom, id, motif) {
  const out = []; const camps = [nom, ...(lireCampagne(cfg, nom).soeurs || [])];
  for (const n of camps) { try { modifierCampagne(cfg, n, (cc) => { for (const it of cc.items) for (const i of it.type === 'milestone' ? it.issues : [it]) {
    if (!(i.empile_sur || []).includes(id) || !ACTIFS_ISSUE.includes(i.statut)) continue;
    const sha = i.worktree && fs.existsSync(i.worktree) ? git(i.worktree, 'rev-parse', 'HEAD').out : '';
    i.statut = 'en_attente'; if (sha) { i.sha_reprise = sha; i.branche_reprise = i.branche; } delete i.empile_sur; delete i.empile_base; delete i.empile_profondeur; out.push({ campagne: n, issue: i.linear_id, sha_reprise: sha || null }); } }); } catch {} }
  for (const x of out) decision(cfg, x.campagne, x.issue, 'Désempilée (v2.8) : ' + motif + ' ; remise en attente, travail conservé' + (x.sha_reprise ? ' (sha_reprise ' + x.sha_reprise.slice(0, 8) + ')' : '') + ', réadmise quand la dépendance retrouve une revue favorable ou repasse en recette.');
  return out;
}
export function desempiler(cfg, nom, id) {
  nom = redirigerCampagne(cfg, nom, id);
  const r = modifierCampagne(cfg, nom, (c) => { const i = trouverIssue(c, id); const avant = i.empile_sur || null; delete i.empile_sur; delete i.empile_base; delete i.empile_profondeur; return { campagne: nom, issue: id, etait_empilee_sur: avant }; });
  decision(cfg, nom, id, 'Désempilée après fusion de ' + (r.etait_empilee_sur || []).join(', ') + ' : branche rebasée sur sa cible, PR rétablie vers la cible.');
  return r;
}
export function prochainLourd(tickets, libre) { const e = tickets.filter((t) => libre(t.campagne)).sort((a, b) => (b.priorite || 0) - (a.priorite || 0) || String(a.depuis).localeCompare(String(b.depuis)) || a.pid - b.pid); return e[0]?.pid ?? null; }
export function decisionVeille(enAttente, sauvegarde) { if (enAttente > 0 && !sauvegarde) return 'desactiver'; if (enAttente === 0 && sauvegarde) return 'restaurer'; return 'rien'; }
// Sur secteur seulement (valeurs AC) : veille et veille prolongée coupées tant que la file du poste n'est pas vide, puis restaurées.
export function garderEveilSecteur(cfg, enAttente) {
  if (process.platform !== 'win32' || cfg.passerelle?.eveil_secteur !== true || cfg.atelier_simule || cfg.passerelle?.commande_test) return { action: 'rien', raison: 'non applicable' };
  const f = path.join(cfg.etat, 'poste-veille.json'); const sauv = lireJson(f, null); const a = decisionVeille(enAttente, sauv);
  const lire = (sub) => { const r = spawnSync('powercfg', ['/query', 'SCHEME_CURRENT', 'SUB_SLEEP', sub], { encoding: 'utf8', windowsHide: true }); const m = (r.stdout || '').match(/(?:courant alternatif|AC Power Setting Index)[^:\n]*:\s*(0x[0-9a-f]+)/i); return m ? parseInt(m[1], 16) : null; };
  const regler = (sub, v) => spawnSync('powercfg', ['/setacvalueindex', 'SCHEME_CURRENT', 'SUB_SLEEP', sub, String(v)], { windowsHide: true }).status === 0;
  const activer = () => spawnSync('powercfg', ['/setactive', 'SCHEME_CURRENT'], { windowsHide: true });
  if (a === 'desactiver') { const s = { STANDBYIDLE: lire('STANDBYIDLE'), HIBERNATEIDLE: lire('HIBERNATEIDLE'), le: new Date().toISOString() }; if (s.STANDBYIDLE === null || s.HIBERNATEIDLE === null) return { action: 'rien', raison: 'lecture powercfg impossible' }; ecrireJson(f, s); regler('STANDBYIDLE', 0); regler('HIBERNATEIDLE', 0); activer(); return { action: 'desactiver', sauvegarde: s }; }
  if (a === 'restaurer') { regler('STANDBYIDLE', sauv.STANDBYIDLE); regler('HIBERNATEIDLE', sauv.HIBERNATEIDLE); activer(); fs.rmSync(f, { force: true }); return { action: 'restaurer', valeurs: sauv }; }
  return { action: 'rien', etat: sauv ? 'veille coupée sur secteur' : 'réglage d’origine' };
}

// ---------- v2.8.4 : pas de clôture d'une issue autonome sans fusion dans la branche principale ----------
export function verifierFusion(cfg, c, i, { sansFusion = null } = {}) {
  if (sansFusion && sansFusion !== true && net(sansFusion)) return { verifie: false, motif: net(sansFusion) };
  if (i.milestone || i.nature === 'livrable' || !(i.branche_reprise || i.branche)) return { verifie: false, motif: 'non applicable (milestone, livrable ou sans branche)' };
  const projet = (cfg.projets || {})[i.projet || c.projet]; if (!projet?.chemin || !fs.existsSync(path.join(projet.chemin, '.git'))) return { verifie: false, motif: 'dépôt absent sur cet hôte' };
  const princ = projet.branche_principale || 'main'; const br = i.branche_reprise || i.branche; const id = i.linear_id;
  git(projet.chemin, 'fetch', '-q', 'origin', princ); git(projet.chemin, 'fetch', '-q', 'origin', br);
  const ref = ['origin/' + br, br].find((r) => git(projet.chemin, 'rev-parse', '--verify', '-q', r).code === 0);
  // v2.11.1 : la tête réelle du travail (worktree de l'issue s'il existe) doit être dans la branche principale ; une branche distante restée à son point de départ ne prouve rien
  const wt = i.worktree && fs.existsSync(path.join(i.worktree, '.git')) ? i.worktree : null; const tete = wt ? git(wt, 'rev-parse', 'HEAD').out.trim() : null;
  const refSha = ref ? git(projet.chemin, 'rev-parse', ref).out.trim() : null; const aVerifier = tete || refSha;
  if (aVerifier && git(projet.chemin, 'merge-base', '--is-ancestor', aVerifier, 'origin/' + princ).code === 0) return { verifie: true, branche: br, cible: princ, par: tete ? 'historique (tête du worktree ' + tete.slice(0, 8) + ')' : 'historique' };
  if (tete) { // travail rebasé après la fusion de la PR, ou fusion par squash : commits équivalents, ou fichiers de l'issue identiques dans la branche principale
    const ch = git(projet.chemin, 'cherry', 'origin/' + princ, tete).out.split('\n').filter(Boolean);
    if (ch.length && ch.every((l) => l.startsWith('-'))) return { verifie: true, branche: br, cible: princ, par: 'commits équivalents déjà dans ' + princ };
    const mb = git(projet.chemin, 'merge-base', tete, 'origin/' + princ).out.trim(); const fic = mb ? git(projet.chemin, 'diff', '--name-only', mb, tete).out.split('\n').filter(Boolean) : [];
    if (fic.length && git(projet.chemin, 'diff', '--quiet', tete, 'origin/' + princ, '--', ...fic).code === 0) return { verifie: true, branche: br, cible: princ, par: 'contenu du worktree identique dans ' + princ }; }
  if (cfg.gh !== false && (!tete || tete === refSha)) { const url = git(projet.chemin, 'remote', 'get-url', 'origin').out; const depot = (url.match(/github\.com[:/](.+?)(\.git)?$/) || [])[1];
    if (depot) { const r = spawnSync('gh', ['pr', 'list', '--repo', depot, '--state', 'merged', '--head', br, '--base', princ, '--json', 'number,mergeCommit'], { encoding: 'utf8', windowsHide: true, timeout: 30000 }); try { const l = JSON.parse(r.stdout || '[]'); if (l.length) return { verifie: true, branche: br, cible: princ, par: 'PR #' + l[0].number + ' fusionnée' }; } catch {} } }
  refuser('CLÔTURE SANS FUSION', id + ' : ' + (tete && tete !== refSha ? 'la tête du worktree (' + tete.slice(0, 8) + ') n’est ni poussée sur ' + br + ' ni fusionnée dans ' + princ : 'la branche ' + br + ' n’est pas fusionnée dans ' + princ + ' (' + (ref ? 'absente de son historique' : 'introuvable') + ', aucune PR fusionnée)') + ' ; vérifier le candidat et les preuves, puis fusionner dans le cadre du mandat et clore. Issue sans code livré : --sans-fusion "<motif>".');
}

// ---------- charges lourdes : verrou réel (lourdes_max par campagne) ----------
function pidVivant(pid) { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
export function prendreCreneauLourd(cfg, nom, { attenteMax = 4 * 3600000, pas = 5000, libelle = '', priorite = 0 } = {}) {
  if (nom !== HORS_CAMPAGNE) lireCampagne(cfg, nom); // v3.6.6 : un chat DEV hors campagne passe aussi par la file
  const max = cfg.admission.lourdes_max || 1; const racine = path.join(cfg.etat, 'lourdes'); const dir = path.join(racine, nom); const fileDir = path.join(racine, '_file');
  fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(fileDir, { recursive: true });
  const debut = Date.now(); let annonce = false;
  const maxHote = cfg.admission.lourdes_max_hote || Infinity, gardeGio = cfg.admission.garde_ram_lourde_gio || 0;
  const vivantsDans = (d) => { let n = 0; for (const f of fs.existsSync(d) ? fs.readdirSync(d) : []) { const o = lireJson(path.join(d, f), {}); if (o.pid && pidVivant(o.pid)) n++; } return n; };
  const occupesHote = () => (fs.existsSync(racine) ? fs.readdirSync(racine) : []).filter((d) => d !== '_file').reduce((n, d) => n + vivantsDans(path.join(racine, d)), 0);
  const ramLibreGio = () => { try { const m = fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/); if (m) return Number(m[1]) / 1048576; } catch {} return os.freemem() / 2 ** 30; };
  const ticket = path.join(fileDir, process.pid + '.json'); ecrireJson(ticket, { pid: process.pid, campagne: nom, priorite, depuis: new Date().toISOString(), libelle }); // v2.8 : file par priorité
  const tickets = () => fs.readdirSync(fileDir).map((f) => { const o = lireJson(path.join(fileDir, f), null); if (!o?.pid || !pidVivant(o.pid)) { fs.rmSync(path.join(fileDir, f), { force: true }); return null; } return o; }).filter(Boolean);
  try {
    for (;;) {
      const hoteOk = occupesHote() < maxHote && ramLibreGio() >= gardeGio;
      const monTour = hoteOk && prochainLourd(tickets(), (camp) => vivantsDans(path.join(racine, camp)) < max) === process.pid;
      for (let k = 1; monTour && k <= max; k++) {
        const f = path.join(dir, k + '.lock');
        try { const fd = fs.openSync(f, 'wx'); fs.writeSync(fd, JSON.stringify({ pid: process.pid, libelle, priorite, depuis: new Date().toISOString() })); fs.closeSync(fd); return f; }
        catch (e) { if (e.code !== 'EEXIST') throw e; const o = lireJson(f, {}); if (!o.pid || !pidVivant(o.pid)) fs.rmSync(f, { force: true }); }
      }
      if (Date.now() - debut > attenteMax) refuser('CRÉNEAU LOURD INDISPONIBLE', 'attente de plus de ' + Math.round(attenteMax / 60000) + ' min pour ' + nom, 5);
      if (!annonce) { process.stderr.write('Charge lourde en file (priorité ' + priorite + ') : créneaux occupés pour ' + nom + ', attente…\n'); annonce = true; }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, pas);
    }
  } finally { fs.rmSync(ticket, { force: true }); }
}
export function lourde(cfg, nom, commande, options = {}) {
  if (!commande.length) refuser('COMMANDE ABSENTE', 'usage : pilote.mjs lourde <campagne> [--issue <ID>] -- <commande> [arguments]');
  let priorite = 0; if (options.issue) { nom = redirigerCampagne(cfg, nom, options.issue); try { const c = lireCampagne(cfg, nom); priorite = (retenues(cfg, c)[options.issue] || 0) + (chaineCritique(cfg, c).includes(options.issue) ? 1000 : 0); } catch {} }
  const verrou = prendreCreneauLourd(cfg, nom, { ...options, priorite, libelle: commande.join(' ').slice(0, 200) });
  try { const r = spawnSync(commande[0], commande.slice(1), { stdio: 'inherit', shell: process.platform === 'win32' && !path.isAbsolute(commande[0]), windowsHide: true }); return { campagne: nom, commande: commande.join(' '), code: r.status ?? 1, priorite }; }
  finally { fs.rmSync(verrou, { force: true }); }
}


// ---------- contrats par commande $dev ----------
export const COMMANDES = {
  'campagne composer': ['campagne.md', 'inline'], 'campagne ajouter': ['campagne.md', 'inline'], desempiler: ['campagne.md', 'inline'], 'campagne scinder': ['campagne.md', 'inline'], 'campagne voie-recette': ['test.md', 'TEST'], recettes: ['test.md', 'TEST'], point: ['point.md', 'inline'], 'campagne lancer': ['campagne.md', 'AUTO/SUP'], milestone: ['execution.md', 'MS'], issue: ['issue.md', 'DEV'],
  iteration: ['iteration.md', 'DEV'], finaliser: ['finalisation.md', 'inline'], cadrage: ['cadrage.md', 'CADRE'], 'cadrage-court': ['cadrage-court.md', 'inline'],
  projet: ['projet.md', 'inline'], digest: ['campagne.md', 'inline'], prototype: ['prototype.md', 'PROTO'], test: ['test.md', 'inline ou TEST'],
  nettoyeur: ['nettoyeur.md', 'RELAIS'], accueil: ['aide.md', 'AIDE'], aide: ['aide.md', 'AIDE'], menage: ['menage.md', 'inline'], lancer: ['lanceur.md', 'inline'], livrer: ['livraison.md', 'SUP'], cloture: ['cloture.md', 'BILAN'], pause: ['campagne.md', 'inline'], reprendre: ['campagne.md', 'inline'], etat: [null, 'inline'], modele: ['modeles.md', 'inline'],
  archi: ['archi.md', 'ARCHI'], evolution: ['archi.md', 'ARCHI'], poste: ['poste.md', 'inline'], fournisseur: ['modeles.md', 'inline'], abonnement: ['modeles.md', 'inline'], discuter: ['discuter.md', 'PROJET'], discute: ['discuter.md', 'PROJET'], discussion: ['discuter.md', 'PROJET'],
};
export function contrat(commande) {
  if (commande === 'img2code') refuser('COMMANDE NON REPRISE', 'img2code reste dans l’archive');
  const c = COMMANDES[commande]; if (!c) refuser('COMMANDE INCONNUE', commande);
  const ref = c[0] && path.join(RACINE, 'references', c[0]);
  return { commande: '$dev ' + commande, reference: ref, existe: ref ? fs.existsSync(ref) : true, chat: c[1] };
}
export function etat(cfg, nom) {
  const libre = os.freemem() / 2 ** 30; let disque = null;
  try { const s = fs.statfsSync(cfg.etat); disque = Math.round((s.bavail * s.bsize) / 2 ** 30 * 100) / 100; } catch {}
  const base = { pilote: cfg.pilote || null, pilote_existe: !!cfg.pilote && fs.existsSync(cfg.pilote), hote: cfg.hote, deploiement_serveurs: !!cfg.deploiement_serveurs, ram_libre_gio: Math.round(libre * 100) / 100, disque_etat_libre_gio: disque, garde_disque_gio: cfg.garde_disque_gio || null, sous_agents: cfg.modeles.sous_agents || [], admission: cfg.admission, chat_local: chatLocalDisponible(cfg) ? 'disponible' : 'indisponible : ' + MESSAGE_CHAT_LOCAL, taches_planifiees: etatTaches(cfg), pression_cpu_60s: pressionCpu(cfg), garde_cpu_pct: cfg.admission?.garde_cpu_pct ?? 40, passerelle: (() => { try { return posteFile(cfg); } catch (e) { return { erreur: e.message }; } })() };
  if (nom) return { ...base, campagne: contexte(cfg, nom) };
  return { ...base, campagnes: listerCampagnes(cfg).map((c) => ({ id: c.id, statut: c.statut, mode: c.mode, ...avancement(c), titre: titreCampagne(c).titre })) };
}

// ---------- accueil du poste (rôle AIDE) ----------
export const TITRE_ACCUEIL = '🏠 ACCUEIL';
export const TITRE_AIDE = '❓ AIDE';
const CANAUX = {
  accueil: { titre: TITRE_ACCUEIL, fichier: 'aide.json', consigne: premierMessageAccueil },
  aide: { titre: TITRE_AIDE, fichier: 'assistance.json', consigne: premierMessageAide }
};
const canalSuivi = (x) => x?.canal ?? 'accueil';
const autreCanal = (canal) => canal === 'accueil' ? 'aide' : 'accueil';
const estTitreAide = (t) => t === TITRE_ACCUEIL || t.startsWith('❓ AIDE');
const DOSSIER_AIDE = DOSSIERS.AIDE;
const fichierAide = (cfg, canal = 'accueil') => path.join(cfg.etat, CANAUX[canal].fichier);
function idsCanaux(cfg) {
  return Object.keys(CANAUX).map((canal) => lireJson(fichierAide(cfg, canal), {}).chat_id).filter(Boolean);
}
function cheminSkill(cfg) { const f = cfg.skill_md || path.join(RACINE, 'SKILL.md'); return path.isAbsolute(f) ? f : path.join(cfg.etat, f); }
export function empreinteSkill(cfg, modele = cfg.modeles.aide || 'gpt-6-luna', canal = 'accueil') {
  const skill = cheminSkill(cfg);
  const reference = path.join(path.dirname(skill), 'references', 'aide.md');
  const hash = createHash('sha256').update(fs.readFileSync(skill)).update('\0');
  if (fs.existsSync(reference)) hash.update(fs.readFileSync(reference));
  return hash.update('\0').update(CANAUX[canal].consigne(cfg, modele)).digest('hex').slice(0, 16);
}
const rappelPersonnel = 'Pour toute question sur un projet perso ou personnel, répondre directement avec $dev perso <sujet> dans 🏠 ACCUEIL. Hôte au choix avec $dev perso --hote local <sujet> ou $dev perso --hote atelier <sujet>. En cas de choix multiple, demander l’hôte. Fil neuf isolé avec PROJET.md et CONSIGNES.md personnels, sans procédure ni documentation de société. Le cadrage est adaptatif. Ne jamais présenter $dev cadrage, $dev projet ou --nouveau comme prérequis. Une demande de rappel ne lance rien. Ne proposer un chat libre que si la personne le souhaite. En cas de doute, relire la version installée avant de répondre.';
export function premierMessageAccueil(cfg, modele) {
  const pilote = JSON.stringify((cfg.pilote || path.join(RACINE, 'scripts', 'pilote.mjs')).replaceAll('\\', '/'));
  return [
    '▣ ' + TITRE_ACCUEIL, 'Rôle technique AIDE · workflow $dev v' + VERSION + ' · poste local · ' + modele,
    'Lis ' + cheminSkill(cfg) + ' et references/aide.md. Pour une demande personnelle, choisir le parcours personnel avant toute lecture de profil. Pour un travail professionnel exclusivement, appliquer ensuite cette consigne : ' + lectureProfil,
    'Pour une nouvelle demande de travail dans ACCUEIL, le profil professionnel est le choix par défaut. Une demande de cadreur en langage courant suffit. Sans indication personnelle, ouvrir le cadreur professionnel sans demander « pro ou perso ? », même si le dépôt reste à identifier. Le nom seul ne prouve aucun rattachement. Réserver le parcours personnel à une demande personnelle explicite ou à un contexte personnel vérifié. Un chat libre reste hors workflow. Conserver le profil des fils existants. Si des indications se contredisent, suspendre et poser une seule question ciblée. Ne jamais changer de profil après un refus.',
    'Exemple, « J’ai besoin d’un cadreur pour deux correctifs sur le portail » ouvre un cadreur professionnel. « Mon projet » ne signifie pas « projet personnel ». Le cadreur peut identifier le dépôt ensuite, avant toute modification.',
    'Pour un cadrage, transmettre --projet avec la clé du dépôt vérifié. Éviter les déductions par titre. Si le lanceur renvoie coordination412, conserve le fil neuf et le responsable. Pour proposer, présente un seul GO de coordination. Pour principal, propose le rattachement au titulaire après vérification du mandat. Pour deja-proposee, ne répète pas la question. Une ressemblance de nom ne prouve aucun lien.',
    rappelPersonnel,
    'Sur demande explicite $dev prompt ou $dev p, lire references/prompteur.md et retrouver le principal. Préserver le CADRE direct et le chat libre.',
    'Réponds ici aux questions et aux discussions. Une commande citée, expliquée ou donnée en exemple reste du texte. Si plusieurs destinations vérifiées restent possibles, pose une seule question sur la destination. Ne déduis pas une ambiguïté de la seule absence de profil.',
    'Pour $dev perso avec sujet, lire uniquement references/perso.md et appliquer scripts/perso-codex.mjs depuis le poste avant toute donnée métier. Le chat est visible dans Codex, le projet travaille sur l’hôte choisi. Pas de liaison 4.6 pour le personnel. Ne jamais relancer une ancienne demande. Sans sujet, demander uniquement le sujet. Attendre la relecture native et le reçu. En cas d’échec, aucun repli.',
    'Pour une autre commande $dev explicitement demandée, utilise le lanceur avec une fiche concise qui conserve tous les choix ouverts et respecte sa décision :',
    'node ' + pilote + ' lancer <commande> <arguments> --depuis-role AIDE --depuis-modele ' + modele + ' --fiche-stdin',
    '$dev accueil retrouve ce chat. $dev aide ouvre le chat distinct ❓ AIDE pour les questions d’usage. $dev discuter ouvre le rôle PROJET. Une demande de chat libre suit la procédure native ci-dessous.',
    'Garde les consultations sur place. Pour $dev point, restitue tout le rapport de point --texte. Pour $dev tableau, exécute tableau servir et ouvre son URL dans le navigateur intégré, ou donne le lien.',
    'Pour $dev etat chats, consulte le registre. Passe à etat chats --chats-stdin les seuls derniers messages locaux suivis et non privés. Utilise l’état neutre enregistré des chats privés.',
    'Sur demande explicite d’ouvrir un chat libre, appelle directement create_thread dans l’application. Utilise target {type:"projectless"} par défaut. Pour un projet explicitement choisi, résous son projectId avec list_projects et utilise target {type:"project",projectId,environment:{type:"local"}}.',
    'Dans prompt, transmets la demande autonome et les seuls éléments désignés. Demande de commencer dès le premier tour et de suivre les règles générales de la machine et celles du dossier choisi. Aucun héritage du contexte ACCUEIL, mandat workflow ou ligne d’état imposée au nouveau chat.',
    'Pour un chat libre, aucun lanceur de rôles, registre du pilote, campagne, issue ou écriture Linear. Relis le chat créé par ID avec read_thread et vérifie destination, premier message et démarrage du premier tour avant de rendre son lien cliquable (codex://threads/<id> vérifié).',
    'Si le projet demandé est introuvable, signale-le avant toute création. Si la création est interrompue, retrouve le résultat avec list_threads puis read_thread avant toute nouvelle tentative. Tant que le résultat reste incertain, attends ou signale le doute sans créer de doublon.',
    'Signale un manque du workflow par « ⚠ Workflow : ». ' + REGLE_LIGNE_ETAT,
    'Pour toute ouverture libre vérifiée, donne le lien dans le corps de ta réponse. Recopie exactement cette dernière ligne, sans ajout :',
    '✅ TERMINÉ · Ouverture vérifiée · Toi : rien',
    'Si la vérification reste en attente, garde une ligne d’état générique. Le titre, le sujet et le lien du chat libre restent hors de toute ligne d’état.'
  ].join('\n');
}
export function premierMessageAide(cfg, modele) {
  return [
    '▣ ' + TITRE_AIDE, 'Assistance d’usage du workflow $dev v' + VERSION + ' · poste local · ' + modele,
    'Lis ' + cheminSkill(cfg) + ' et references/aide.md. Pour une demande personnelle, choisir le parcours personnel avant toute lecture de profil. Pour un travail professionnel exclusivement, appliquer ensuite cette consigne : ' + lectureProfil,
    rappelPersonnel,
    'Sur demande explicite $dev prompt ou $dev p, lire references/prompteur.md et retrouver le principal. Préserver le CADRE direct et le chat libre.',
    'Pour ton badge, utilise badge avec --role AIDE --canal aide.',
    'Réponds aux questions en français sur le fonctionnement, les rôles et les commandes. Présente les exemples comme du texte.',
    'Pour lancer une commande ou ouvrir un chat libre, indique le point d’entrée 🏠 ACCUEIL ($dev accueil).',
    'Ne lance aucune commande de travail, ne crée aucun chat et ne transmets pas la demande depuis cette assistance.',
    REGLE_LIGNE_ETAT
  ].join('\n');
}
function modeleAide(cfg, indisponibles, titre) {
  const voulu = cfg.modeles.aide || 'gpt-6-luna'; const secours = 'claude-haiku-5-5';
  const m = indisponibles.includes(voulu) ? secours : voulu;
  if (indisponibles.includes(m)) refuser('MODÈLE INDISPONIBLE', 'ni ' + voulu + ' ni ' + secours + ' pour ' + titre);
  return { modele: m, catalogue: catalogue(cfg, m), signalement: m !== voulu ? voulu + ' indisponible : ' + titre + ' proposé sur ' + secours : null };
}
// L’application reste la source du titre, du rangement et des messages effectivement reçus.
function lireObjetAccueil(fichier) {
  try {
    const objet = JSON.parse(fs.readFileSync(fichier, 'utf8'));
    if (!objet || typeof objet !== 'object' || Array.isArray(objet)) throw new Error();
    return objet;
  } catch (e) {
    if (e.code === 'ENOENT') return {};
    refuser('REGISTRE ILLISIBLE', fichier);
  }
}
function registreAccueil(cfg, canal) {
  if (cfg.hote !== 'local') refuser('ACCUEIL SUR LE POSTE', 'utiliser le pilote local');
  const reg = lireObjetAccueil(fichierAide(cfg, canal));
  if (Object.keys(reg).length && !idAccueilValide(reg.chat_id)) refuser('REGISTRE ILLISIBLE', fichierAide(cfg, canal));
  return reg;
}
function idAccueilValide(id) {
  return typeof id === 'string' && !!id.trim() && !Object.hasOwn(Object.prototype, id);
}

const titreObserve = (chat) => chat?.titre ?? chat?.title ?? chat?.name;
function modeleObserve(chat) {
  const modele = chat?.modele ?? chat?.model;
  return typeof modele === 'string' ? modele.trim() : '';
}
function suiviCanalActif(suivi, canal) {
  return suivi?.role === 'AIDE' && appartientAuWorkflow(suivi) && canalSuivi(suivi) === canal &&
    !suivi.clos && !['archive', 'clos', 'a_creer'].includes(suivi.statut);
}
function messageCanal(cfg, modele, empreinte, canal) {
  return CANAUX[canal].consigne(cfg, modele) + '\n[' + canal.toUpperCase() + ' ' + empreinte + ']';
}
export const accueil = (cfg, options) => planCanal(cfg, 'accueil', options);
export const aide = (cfg, options) => planCanal(cfg, 'aide', options);

function planCanal(cfg, canal, { chats, recreer = false, migrer = false, inventaireComplet = false, indisponibles = [] } = {}) {
  const reg = registreAccueil(cfg, canal);
  const titre = CANAUX[canal].titre;
  const estAccueil = canal === 'accueil';
  const autre = registreAccueil(cfg, autreCanal(canal));
  if (reg.chat_id && reg.chat_id === autre.chat_id) refuser('CONFLIT DE CANAUX', 'vérifier les deux identifiants enregistrés');
  if (migrer && (!estAccueil || !reg.chat_id || recreer)) refuser('MIGRATION IMPOSSIBLE', 'la migration vise uniquement le chat enregistré');
  const id = reg.chat_id || null;
  const chat = chats?.find((c) => c.id === id);
  const effectif = modeleObserve(chat);
  const modele = effectif || reg.modele || cfg.modeles.aide || 'gpt-6-luna';
  const empreinte = empreinteSkill(cfg, modele, canal);
  const base = { chat_id: id, canal, registre: fichierAide(cfg, canal), skill_hash: empreinte, archiver: [], archiver_dans: '99 Archives', signalements: [] };
  if (!chats || (id && !chat && (migrer || !inventaireComplet))) return { ...base, action: 'verifier', raison: 'inventaire à vérifier',
    ensuite: 'Relire le chat enregistré par ID et son rangement avec les outils du poste. Fournir l’inventaire par --chats-fichier (id, titre, archive, modele réellement utilisé, dossier, position à partir de 1 et, pour migrer, empreinte du marqueur reçu). Relancer la même commande avec ces observations. Si l’ID manque, vérifier aussi les archives. Hors migration, --inventaire-complet confirme une absence vérifiée sur toutes les pages.' };
  const archive = chat?.archive || chat?.archived;
  if (migrer && archive) refuser('CHAT ARCHIVÉ', 'vérifier le chat enregistré sur le poste');
  const suivis = lireRegistreChats(cfg);
  if (id && (clearEnAttente(cfg) || relaisSuspendu(suivis, id) || (suivis[id] && (suivis[id].role !== 'AIDE' || canalSuivi(suivis[id]) !== canal)))) refuser('SUIVI INCOMPATIBLE', 'vérifier le rôle et la reprise avant de modifier ce chat');
  const doublons = chats.filter((c) => c.id !== id && suiviCanalActif(suivis[c.id], canal) && !c.archive && !c.archived);
  if (doublons.length) base.signalements.push('Autres identifiants suivis comme AIDE : ' + doublons.map((c) => c.id).sort().join(', '));
  if (!id && doublons.length) refuser('REGISTRE À VÉRIFIER', 'rétablir l’identifiant AIDE enregistré avant une création');
  const position = estAccueil || !autre.chat_id ? 1 : 2;
  const rangement = { titre, dossier: DOSSIER_AIDE, position };
  if (chat && !archive && !migrer && !recreer && installationActive(RACINE) && cfg.etat===path.join(os.homedir(),'.pilote')) {
    const registre=lireJson(path.join(cfg.etat,'usages.json'),{});
    const suivi=registre.fils?.find(x=>x.canal===canal);
    if(!suivi || suivi.id!==id || suivi.version!==VERSION || reg.skill_hash!==empreinte)
      return {...base,action:'renouveler',ensuite:'ARCHI sur le poste poursuit le renouvellement des chats d’usage avec pilote.mjs usages. Ne jamais réinjecter la consigne dans un fil périmé.'};
  }
  if (recreer || !chat || archive) {
    const m = modeleAide(cfg, indisponibles, titre);
    if (m.signalement) base.signalements.push(m.signalement);
    if (recreer && chat && !archive) base.archiver.push(id);
    const hash = empreinteSkill(cfg, m.modele, canal);
    return { ...base, chat_id: null, skill_hash: hash, action: 'creer', raison: recreer ? 'recréation demandée' : archive ? 'archivé' : 'absent',
      creation: { ...rangement, avant_dossier: '01 Campagnes', position: estAccueil ? 'en tête du dossier' : 'après ACCUEIL', modele: m.modele, modele_catalogue: m.catalogue, hote: 'local', premier_message: messageCanal(cfg, m.modele, hash, canal) },
      ensuite: 'Créer le chat avec le premier message, le ranger et vérifier son ID, son titre, sa position et sa consigne. Si la création est incertaine, vérifier le premier message et le marqueur dans l’application avant de réessayer. Puis appeler ' + canal + ' enregistrer <id> --modele <modèle observé>' + (id ? ' --remplace ' + id : '') + '. Archiver ensuite les seuls ID listés dans archiver.' };
  }
  const aJour = (!effectif || reg.modele === effectif && suivis[id]?.modele === effectif) && reg.skill_hash === empreinte && reg.titre === titre && reg.dossier === DOSSIER_AIDE &&
    suivis[id]?.role === 'AIDE' && suivis[id]?.titre === titre && titreObserve(chat) === titre;
  if (aJour && (!migrer || effectif && chat.empreinte === empreinte) && (chat.position === position || (!migrer && chat.position === undefined)) &&
      (chat.dossier === DOSSIER_AIDE || (!migrer && chat.dossier === undefined))) return { ...base, action: 'ouvrir', raison: 'à jour', ensuite: 'ouvrir le chat enregistré' };
  if (!effectif) return { ...base, action: 'verifier', raison: 'modèle effectif à relever',
    ensuite: 'Relire le modèle actuel sur cet ID dans l’application et le fournir dans modele. Conserver ce modèle pendant la migration.' };
  const placement = estAccueil ? 'Le placer en tête avec move_thread_to_sidebar_section et le beforeThreadId du premier autre chat.' : 'Le ranger dans 00 Accueil après ACCUEIL.';
  return { ...base, action: 'maj', modele_observe: effectif, raison: 'actualiser le chat enregistré', ...rangement,
    message: messageCanal(cfg, modele, empreinte, canal),
    ensuite: 'Conserver le modèle actuel. Sur ce même ID, vérifier le titre et le renommer si nécessaire. Relire la section 00 Accueil. ' + placement + ' Conserver l’ordre relatif de tous les autres chats. Relire le fil : poster message seulement si son marqueur manque. En cas d’erreur, relire avant de réessayer. Après relecture du titre, du rangement et du marqueur reçu, fournir [{id,titre,modele,dossier,position,empreinte}] à ' + canal + ' confirmer ' + id + ' --chats-fichier <observations.json>.' };
}
function confirmerCanal(cfg, canal, id, chats) {
  return verrou(cfg, () => {
    const reg = registreAccueil(cfg, canal);
    const titre = CANAUX[canal].titre;
    const autre = registreAccueil(cfg, autreCanal(canal));
    if (autre.chat_id === id) refuser('CONFLIT DE CANAUX', 'cet ID appartient à l’autre canal');
    if (!idAccueilValide(id) || id !== reg.chat_id) refuser('CHAT DIFFÉRENT', 'relire le registre AIDE');
    const chat = chats?.find((c) => c.id === id);
    const modele = modeleObserve(chat);
    if (!modele) refuser('ACCUEIL NON VÉRIFIÉ', 'relire le modèle effectif sur le même ID');
    const hash = empreinteSkill(cfg, modele, canal);
    if (!chat || chat.archive || chat.archived || titreObserve(chat) !== titre || chat.dossier !== DOSSIER_AIDE ||
        chat.position !== (canal === 'accueil' || !autre.chat_id ? 1 : 2) || chat.empreinte !== hash) refuser('ACCUEIL NON VÉRIFIÉ', 'relire le titre, le rangement et le marqueur de la consigne sur le même ID');
    const suivis = lireObjetAccueil(fichierChats(cfg));
    const suivi = suivis[id];
    if (clearEnAttente(cfg) || (suivi && (suivi.role !== 'AIDE' || canalSuivi(suivi) !== canal || !appartientAuWorkflow(suivi) || relaisSuspendu(suivis, id)))) refuser('SUIVI INCOMPATIBLE', 'vérifier le rôle et la reprise de cet ID');
    if (!suivi || suivi.canal !== canal || suivi.titre !== titre || suivi.dossier !== DOSSIER_AIDE || suivi.modele !== modele) {
      suivis[id] = suiviChat({ chat_id: id, workflow: '$dev', role: 'AIDE', hote: 'local', statut: 'actif', ...suivi, canal, modele, titre, dossier: DOSSIER_AIDE });
      ecrireJson(fichierChats(cfg), suivis);
    }
    // Écrire l’empreinte en dernier. Une interruption entre les deux écritures se rejoue sur le même ID.
    if (reg.skill_hash !== hash || reg.modele !== modele || reg.titre !== titre || reg.dossier !== DOSSIER_AIDE) {
      Object.assign(reg, { modele, titre, dossier: DOSSIER_AIDE, skill_hash: hash });
      ecrireJson(fichierAide(cfg, canal), reg);
    }
    return reg;
  });
}
export const enregistrerAccueil = (cfg, id, modele, remplace) => enregistrerCanal(cfg, 'accueil', id, modele, remplace);
export const enregistrerAide = (cfg, id, modele, remplace) => enregistrerCanal(cfg, 'aide', id, modele, remplace);
function enregistrerCanal(cfg, canal, id, modele, remplace, dejaVerrouille=false) {
  const titre = CANAUX[canal].titre;
  if (!idAccueilValide(id)) refuser('CHAT ABSENT', 'usage : pilote.mjs ' + canal + ' enregistrer <chat_id> [--modele <modèle>]');
  const operation=()=>{
    const ancien = registreAccueil(cfg, canal);
    const autre = registreAccueil(cfg, autreCanal(canal));
    if (autre.chat_id === id) refuser('CONFLIT DE CANAUX', 'cet ID appartient à l’autre canal');
    if (ancien.chat_id === id) {
      if (ancien.skill_hash !== empreinteSkill(cfg, ancien.modele, canal) || ancien.titre !== titre) refuser('CONFIRMATION REQUISE', 'relire le plan puis utiliser ' + canal + ' confirmer');
      return ancien;
    }
    if ((ancien.chat_id || undefined) !== remplace) refuser('CHAT DIFFÉRENT', 'pour remplacer ce canal vérifié, fournir --remplace <id enregistré>');
    modele ||= cfg.modeles.aide || 'gpt-6-luna';
    const reg = { chat_id: id, titre, dossier: DOSSIER_AIDE, modele, cree_le: new Date().toISOString(), skill_hash: empreinteSkill(cfg, modele, canal) };
    const suivis = lireObjetAccueil(fichierChats(cfg));
    const existant = suivis[id];
    if (clearEnAttente(cfg) || relaisSuspendu(suivis, id) || relaisSuspendu(suivis, remplace) ||
        (existant && !suiviCanalActif(existant, canal)) || (remplace && Object.values(suivis).some((x) => x.clear_source === remplace))) {
      refuser('SUIVI INCOMPATIBLE', 'vérifier le rôle et le relais du chat');
    }
    if (Object.entries(suivis).some(([cle, x]) => cle !== id && cle !== remplace && suiviCanalActif(x, canal))) {
      refuser('CHAT EN DOUBLE', 'un autre identifiant actif est déjà suivi pour ce canal');
    }
    if (!existant) inscrireChatSousVerrou(cfg, { chat_id: id, role: 'AIDE', canal, titre, objet: canal === 'aide' ? 'assistance' : 'workflow',
      projet: 'workflow', dossier: DOSSIER_AIDE, modele, hote: 'local', lien: { type: 'sujet', id: 'workflow' }, statut: 'actif', action: titre + ' enregistré' });
    if (remplace && suiviCanalActif(suivis[remplace], canal)) {
      inscrireChatSousVerrou(cfg, { chat_id: remplace, statut: 'clos', clos: true, action: 'remplacement du canal confirmé' });
    }
    ecrireJson(fichierAide(cfg, canal), reg);
    return reg;
  };
  return dejaVerrouille?operation():verrou(cfg,operation);
}
// $dev nettoyeur : chats ✅ de plus de 7 jours vers 99 Archives ; le chat AIDE n'est jamais archivé.
export function candidatsNettoyeur(cfg, chats, { maintenant = new Date(), jours = 7 } = {}) {
  const proteges = idsCanaux(cfg); const suivis = lireRegistreChats(cfg);
  return chats.filter((c) => { const t = c.titre ?? c.title ?? ''; const m = Date.parse(c.maj || c.updatedAt || 0);
    return Object.hasOwn(suivis, c.id) && !['AIDE', 'PROMPT', 'ARCHI'].includes(suivis[c.id].role) && !c.archive && !estTitreAide(t) && !proteges.includes(c.id) && (suivis[c.id].prive ? suivis[c.id].statut === 'clos' : /✅\s*$/.test(t)) && maintenant - m > jours * 86400000; }).map((c) => c.id);
    // (le chat 🏛 ARCHI ne porte jamais ✅ : il n'est donc jamais candidat)
}


// ---------- v2.5 : ligne d'état des chats (SKILL.md §2.3 bis) ----------
export const ETATS_LIGNE = { '▶': 'EN COURS', '⏳': 'EN ATTENTE', '⏸': 'À TOI', '⛔': 'BLOQUÉ', '✅': 'TERMINÉ' };
const STATUT_PAR_LIGNE = { 'EN COURS': 'actif', 'EN ATTENTE': 'actif', 'À TOI': 'attente_go', 'BLOQUÉ': 'bloque', 'TERMINÉ': 'clos' };
const SUFFIXE_PAR_LIGNE = { 'À TOI': '⏸ GO', 'BLOQUÉ': '⛔ BLOQUÉ', 'TERMINÉ': '✅' };
const CONSIGNE_POINT = 'Pour $dev point, recopie intégralement le rapport du pilote avec toutes ses rubriques et sa ligne d’état. Précise la décision attendue en cas de blocage.';
export const REGLE_LIGNE_ETAT = 'Un seul arbitrage à la fois, avec acquis, repère stable et suite. Pour un arbitrage, suis la rubrique Décisions et rappels de WORKFLOW.md, y compris au retour d’une délégation. Ligne d’état : termine CHAQUE message final par une ligne seule, la dernière, au format exact « <icône> <ÉTAT> · <ce que tu fais ou attends, en une phrase> · Toi : <rien | action exacte pour le responsable> », avec un seul de ces états : ▶ EN COURS (tu travailles, ou tes sous-agents, avec reprise automatique prévue), ⏳ EN ATTENTE (poste, créneau, dépendance, réveil), ⏸ À TOI (un des 3 motifs d’interruption), ⛔ BLOQUÉ, ✅ TERMINÉ. ' + CONSIGNE_POINT;
const net = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export function formatLigne(icone, quoi, toi = 'rien') { if (!ETATS_LIGNE[icone]) refuser('ÉTAT INCONNU', icone); return icone + ' ' + ETATS_LIGNE[icone] + ' · ' + net(quoi) + ' · Toi : ' + net(toi || 'rien'); }
const RE_LIGNE = /^(▶|⏳|⏸|⛔|✅)\uFE0F?\s+(EN COURS|EN ATTENTE|À TOI|BLOQUÉ|TERMINÉ)\s+·\s+(.+?)\s+·\s+Toi\s*:\s*(.+)$/u;
export function lireLigneEtat(texte) {
  const l = String(texte || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).at(-1) || '';
  const m = l.replace(/^[>*_\x60\s]+|[*_\x60\s]+$/g, '').match(RE_LIGNE);
  return m ? { icone: m[1], etat: m[2], quoi: m[3], toi: m[4], ligne: m[0], statut: STATUT_PAR_LIGNE[m[2]], suffixe: SUFFIXE_PAR_LIGNE[m[2]] || null } : null;
}
const ACTIFS_ISSUE = ['preflight', 'en_cours', 'revue', 'recette'];
export const auPoste = (i) => ['en_file', 'en_cours'].includes(i.poste);
// Admission : une issue qui attend le poste Windows ne compte pas dans dev_max (v2.5).
export const ouvertesAdmission = (l, sauf = null, voie = false) => l.filter((x) => ACTIFS_ISSUE.includes(x.statut) && !auPoste(x) && x.linear_id !== sauf && !(voie && x.statut === 'recette')); // v2.7 : la voie de recette porte ses issues
export const ATTENTES_EXTERIEURES = ['paul', 'poste', 'env'];
export const attendDehors = (i) => ATTENTES_EXTERIEURES.includes(i.arret?.attend); // v2.9
// v2.9 : une issue qui attend le responsable, le poste ou l'environnement libère sa place ; ouvertes_max (2 × dev_max) borne le total ouvert.
export const actifsAdmission = (l, sauf = null, voie = false) => ouvertesAdmission(l, sauf, voie).filter((x) => !attendDehors(x));
export const ouvertesMax = (cfg) => cfg.admission?.ouvertes_max || 2 * (cfg.admission?.dev_max || 4);
export function ligneEtat(cfg, nom) {
  const c = lireCampagne(cfg, nom); const l = issues(c); const st = statutsAvecSoeurs(cfg, c);
  const liste = (x, f = (i) => i.linear_id) => x.slice(0, 4).map(f).join(', ') + (x.length > 4 ? '…' : '');
  const exclus = l.filter((i) => i.poste_exclu && i.statut !== 'close'); const travail = actifsAdmission(l).filter((i) => i.poste !== 'retour' && !i.poste_exclu); const dehors = ouvertesAdmission(l).filter((i) => attendDehors(i) && i.poste !== 'retour' && !i.poste_exclu); const pourResponsable = l.filter((i) => i.statut !== 'close' && i.arret?.attend === 'paul'); /* v2.9 */ const poste = l.filter(auPoste); const retours = l.filter((i) => i.poste === 'retour');
  const bloquees = l.filter((i) => i.statut === 'bloquee'); const attente = l.filter((i) => i.statut === 'en_attente' && !i.poste_exclu);
  const stE = new Proxy(st, { get: (o, k) => o[k] ?? 'close' }); const gelees = attente.filter((i) => i.arret); const eligibles = attente.filter((i) => !i.arret && admissibilite(cfg, c, i, stE).ok); // v2.8 : admission empilée comprise ; v2.21.1 : une issue arrêtée n’est pas affichée admissible
  const noteBloq = bloquees.length ? ' ; ⛔ ' + bloquees.length + ' bloquée(s) : ' + liste(bloquees) : '';
  const debloquer = l.filter((i) => aDebloquerPoste(cfg, i) && !i.arret); // v2.12.1 : un arrêt posé (cadreur, agents) prime, comme dans $dev point
  const toiParts = [...(exclus.length ? ['à faire par toi : ' + exclus.slice(0, 2).map((i) => i.linear_id + ' (' + i.poste_exclu + ')').join(', ')] : []), ...(debloquer.length ? ['débloquer le poste pour ' + debloquer.slice(0, 2).map((i) => i.linear_id + ' (' + (i.poste_env_cause || 'voir le retour') + ')').join(', ')] : []), ...(pourResponsable.length ? ['décider pour ' + pourResponsable.slice(0, 3).map((i) => i.linear_id + ' (' + net(i.arret.quoi).slice(0, 90) + ')').join(', ') + (pourResponsable.length > 3 ? '…' : '')] : [])]; // v2.9 : ligne d'état honnête
  const actionResponsable = toiParts.length ? toiParts.join(' ; ') : 'rien';
  const vu = lireJson(path.join(cfg.etat, 'poste', 'vu.json'), null); const posteOccupe = lireTaches(cfg).some((t) => t.statut === 'en_cours'); const posteAbsent = !posteOccupe && (!vu || Date.now() - Date.parse(vu.le) > 3600000);
  let ligne;
  if (c.statut === 'close') ligne = formatLigne('✅', 'campagne close (' + avancement(c).closes + '/' + l.length + ' issues closes)');
  else if (c.statut === 'brouillon') ligne = formatLigne('⏳', 'campagne en brouillon, aucun agent lancé', 'valider le contrat, puis $dev campagne lancer ' + nom);
  else if (c.statut === 'en_pause') ligne = formatLigne('⏳', 'campagne en pause', '$dev reprendre ' + nom + ' quand tu veux');
  else if (c.livraison_echec) ligne = formatLigne('⛔', 'livraison arrêtée : ' + String(c.livraison_echec.message || '').split('\n')[0], 'lire le journal de livraison, puis décider');
  else if (c.attente_go) ligne = formatLigne('⏸', 'GO attendu avant la livraison', c.hote_livraison === 'local' ? 'donner ton GO, puis $dev livrer ' + nom + ' depuis le poste' : 'donner ton GO dans ce chat');
  else if (l.length && bloquees.length && l.every((i) => ['close', 'bloquee'].includes(i.statut))) ligne = formatLigne(pourResponsable.length ? '⏸' : '⛔', 'toutes les issues restantes sont bloquées : ' + liste(bloquees), toiParts.length ? actionResponsable : 'reprendre une issue dans son chat 🔵 DEV'); // v2.9.1
  else if (travail.length || retours.length || dehors.length) {
    const parts = []; if (travail.length) parts.push(travail.length + ' issue(s) en travail (' + liste(travail, (i) => i.linear_id + ' ' + i.statut) + ')');
    if (dehors.length) parts.push(dehors.length + ' en attente hors agents (' + liste(dehors, (i) => i.linear_id + ' : ' + ATTENTES[i.arret.attend]) + ')');
    if (retours.length) parts.push('retours du poste à vérifier : ' + liste(retours)); if (poste.length) parts.push(poste.length + ' au poste Windows (' + liste(poste) + ')');
    ligne = formatLigne(travail.length || retours.length ? '▶' : pourResponsable.length ? '⏸' : '⏳', parts.join(' ; ') + noteBloq + ' ; reprise automatique au prochain réveil', actionResponsable);
  } else if (poste.length) ligne = formatLigne('⏳', 'retour du poste Windows attendu pour ' + liste(poste) + noteBloq, posteAbsent ? 'ouvrir ta session sur le poste pour que la passerelle relève la file' : actionResponsable);
  else if (eligibles.length) ligne = formatLigne('▶', 'admission de ' + liste(eligibles) + ' au prochain réveil' + noteBloq, actionResponsable);
  else if (attente.length) ligne = formatLigne(pourResponsable.length ? '⏸' : '⏳', attente.length + ' issue(s) attendent leurs dépendances' + noteBloq, toiParts.length ? actionResponsable : bloquees.length ? 'reprendre les issues bloquées pour débloquer la suite' : actionResponsable); // v2.9.1 : ce que le responsable doit faire prime
  else if (exclus.length) ligne = formatLigne('⏸', 'il ne reste que ta part : ' + liste(exclus) + noteBloq, actionResponsable);
  else ligne = formatLigne('✅', 'toutes les issues sont closes', '$dev cloture ' + nom);
  // v2.10 : bloc d'état (Toi en premier) et dernière ligne courte ; l'ancienne ligne reste dans « detail ».
  const MOTS = { preflight: 'démarrage', en_cours: 'dev', revue: 'revue', recette: 'recette', fusionnee: 'à recetter' };
  const six = (x, f) => x.slice(0, 6).map(f).join(' · ') + (x.length > 6 ? ' · +' + (x.length - 6) : '');
  const ret = retenues(cfg, c); const deb = (id) => (ret[id] ? ' → débloque ' + ret[id] + ' issue(s)' : '');
  const ex = etatExecutant(cfg, nom).filter((x) => x.statut === 'en_attente' || (x.le && Date.now() - Date.parse(x.le) < 86400000)); const exKo = ex.filter((x) => x.statut === 'refus' && /aucun mandat/i.test(x.message || '') && !ex.some((y) => y.issue === x.issue && y.type === x.type && y.statut === 'fait' && String(y.le) > String(x.le))); // v2.15.2 : seul un mandat manquant revient au responsable ; les autres échecs restent dans 🛠 Exécutant
  const court = (s, n = 110) => { s = net(s).replace(/\.$/, ''); if (s.length <= n) return s; const t = s.slice(0, n); return t.slice(0, Math.max(40, t.lastIndexOf(' '))) + '…'; };
  const toi = [...(c.statut === 'brouillon' ? ['valider le contrat, puis $dev campagne lancer ' + nom] : []), ...(c.attente_go ? [c.hote_livraison === 'local' ? 'donner ton GO, puis $dev livrer ' + nom + ' depuis le poste' : 'donner ton GO dans ce chat'] : []), ...(c.livraison_echec ? ['lire le journal de livraison, puis décider'] : []),
    ...pourResponsable.map((i) => i.linear_id + ' · ' + court(i.arret.quoi, 160) + deb(i.linear_id)),
    ...exclus.map((i) => i.linear_id + ' · ' + court(i.poste_exclu, 160) + deb(i.linear_id)),
    ...debloquer.map((i) => i.linear_id + ' · débloquer le poste Windows : ' + court(i.poste_env_cause || 'voir le retour du poste', 80) + deb(i.linear_id)),
    ...(poste.length && posteAbsent && !travail.length ? ['ouvrir ta session sur le poste pour que la passerelle relève la file (' + liste(poste) + ')'] : []),
    ...exKo.map((x) => x.issue + ' · exécutant ' + x.type + (x.statut === 'refus' ? ' refusé : ' : ' en échec : ') + court(x.message || 'voir le journal', 90))];
  const icone = ligne.split(' ')[0]; const av = avancement(c); const attenteExt = dehors.filter((i) => i.arret.attend !== 'paul'); const bloqueesV = bloquees.filter((i) => i.arret?.attend !== 'paul'); // v2.21.1 : une bloquée qui t’attend est déjà dans 👤 Toi
  const agents = [...travail, ...l.filter((i) => i.statut === 'fusionnee' && !auPoste(i) && i.poste !== 'retour' && !i.poste_exclu)]; // v2.11.2 : les issues fusionnées à recetter restent visibles
  const rappels = pourResponsable
    .filter(i => i.arret.rappel)
    .map(i => '**' + i.linear_id + '**\n' + i.arret.rappel);
  const bloc = ['**' + nom + '** · ' + av.closes + '/' + l.length + ' closes · ' + icone + ' ' + ETATS_LIGNE[icone],
    ...(toi.length ? ['- 👤 **À toi (' + toi.length + ')** :', ...toi.map((t, k) => '  ' + (k + 1) + '. ' + t)] : []), // v2.21.2 : une action par ligne
    ...rappels,
    ...(ex.length ? ['- 🛠 Exécutant (' + ex.length + ') : ' + six(ex, (x) => x.issue + ' ' + x.type + ' (' + ({ en_attente: 'en attente', fait: 'fait', refus: 'refusé', echec: 'échec' }[x.statut] || x.statut) + ')')] : []),
    ...(agents.length ? ['- 🤖 Agents (' + agents.length + ') : ' + six(agents, (i) => i.linear_id + ' ' + (MOTS[i.statut] || i.statut))] : []),
    ...(poste.length || retours.length ? ['- 🪟 Poste Windows (' + poste.length + ')' + (poste.length ? ' : ' + six(poste, (i) => i.linear_id) : '') + (retours.length ? ' · retour à lire : ' + six(retours, (i) => i.linear_id) : '') + (posteAbsent ? ' · poste éteint' + (vu?.le ? ' depuis ' + new Date(vu.le).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') : '')] : []), // v2.11
    ...(attenteExt.length ? ['- ⏳ Attente (' + attenteExt.length + ') : ' + six(attenteExt, (i) => i.linear_id + ' ' + ATTENTES[i.arret.attend])] : []),
    ...(attente.length ? ['- 🕓 À venir (' + attente.length + ') : ' + [eligibles.length ? 'admissibles ' + six(eligibles, (i) => i.linear_id) : null, gelees.length ? 'en attente ' + six(gelees, (i) => i.linear_id + ' (' + court(i.arret.quoi, 60) + ')') : null, attente.length - eligibles.length - gelees.length ? (attente.length - eligibles.length - gelees.length) + ' attendent leurs dépendances' : null].filter(Boolean).join(' · ')] : []), // v2.21.1 : plus de « 0 attendent »
    ...(bloqueesV.length ? ['- ⛔ Bloquée (' + bloqueesV.length + ') : ' + six(bloqueesV, (i) => i.linear_id + ' (' + (i.arret ? (i.arret.attend === 'paul' ? 'toi' : ATTENTES[i.arret.attend]) : i.cadreur ? 'cadreur' : 'à qualifier') + ')')] : [])].join('\n');
  const special = ['close', 'brouillon', 'en_pause'].includes(c.statut) || !!c.livraison_echec || !!c.attente_go || icone === '✅';
  const comptes = [agents.length ? agents.length + ' agent(s) au travail' : null, poste.length ? poste.length + ' au poste' : null, retours.length ? retours.length + ' retour(s) à lire' : null, eligibles.length ? eligibles.length + ' admissible(s)' : null, attenteExt.length + gelees.length ? (attenteExt.length + gelees.length) + ' en attente' : null, attente.length - eligibles.length - gelees.length ? (attente.length - eligibles.length - gelees.length) + ' à venir' : null, bloqueesV.length ? bloqueesV.length + ' bloquée(s)' : null].filter(Boolean);
  const courte = special ? ligne : formatLigne(icone, comptes.join(' · ') || 'rien en cours', toi.length ? court(toi[0].replace(/ → débloque .*$/, ''), 90) + (toi.length > 1 ? ' (+' + (toi.length - 1) + ' dans À toi)' : '') : 'rien'); // v2.21.1 : l’action elle-même, plus de renvoi
  return { campagne: nom, ligne: courte, bloc, detail: ligne, texte: bloc + '\n\n' + courte };
}

// ---------- v2.6 : $dev point (references/point.md) ----------
export const ATTENTES = { paul: 'Toi', agents: 'agents', poste: 'poste', env: 'environnement' };
const STATUTS_ARRET = ['bloquee', 'revue', 'recette', 'en_attente', 'fusionnee', 'preflight', 'en_cours'];
function creerArret(attend, quoi, rappel, irreversible) {
  const arret = { attend, quoi: net(quoi).slice(0, 240), le: new Date().toISOString() };
  if (attend === 'paul' && irreversible && irreversible !== true) arret.irreversible = net(irreversible).slice(0, 160);
  if (rappel) arret.rappel = rappel.trim().replace(/\r\n?/g, '\n');
  return arret;
}

function verifierArret(statut, attend, quoi, rappel) {
  if (rappel !== undefined && (attend !== 'paul' || typeof rappel !== 'string' || !rappel.trim())) {
    refuser('RAPPEL INVALIDE', 'Fournir le texte des choix ouverts avec une attente humaine.');
  }
  if (!ATTENTES[attend]) refuser('ATTENTE INCONNUE', String(attend) + ' (liste fermée : ' + Object.keys(ATTENTES).join(', ') + ')');
  if (!net(quoi) || quoi === true) refuser('CAUSE ABSENTE', 'usage : --attend ' + attend + ' --quoi "<cause courte ; pour le responsable, l\'action exacte et la réponse proposée>"');
  if (statut && !STATUTS_ARRET.includes(statut)) refuser('STATUT SANS ARRÊT', statut + ' : --attend s\'emploie avec ' + STATUTS_ARRET.join(', '));
}
// Qualifie un arrêt sans changer le statut (ni solder un retour du poste).
export function qualifierArret(cfg, nom, id, { attend, quoi, rappel, lever = false, irreversible = null } = {}) {
  if (attend === 'responsable') attend = 'paul';
  return modifierCampagne(cfg, nom, (c) => { const i = trouverIssue(c, id);
    if (lever && rappel !== undefined) refuser('RAPPEL INVALIDE', 'Un arrêt levé ne peut recevoir de rappel.');
    if (lever) { delete i.arret; return { campagne: nom, issue: id, statut: i.statut, arret: null }; }
    verifierArret(i.statut, attend, quoi, rappel);
    if (attend === 'paul') verifierCadreur(cfg, nom, id, irreversible);
    i.arret = creerArret(attend, quoi, rappel, irreversible);
    return { campagne: nom, issue: id, statut: i.statut, arret: i.arret }; });
}
// v2.9 : pas d'attente du responsable sans conclusion d'un cadreur de déblocage au journal (sauf action irréversible ou root)
export function conclusionCadreur(cfg, nom, id) {
  const f = path.join(dossierCampagnes(cfg), nom + '.decisions.md'); if (!fs.existsSync(f)) return null;
  const textes = fs.readFileSync(f, 'utf8').split('\n').filter((x) => x.includes(' · ' + id + ' · ')).map((x) => x.slice(2).replace(/^\S+ · \S+ · /, ''));
  return textes.filter((t) => /^(conclusion du cadreur|cadreur de déblocage)/i.test(t) && !/\b(ouvert|lancé|ouverture)\b/i.test(t.slice(0, 90))).at(-1) || null;
}
function verifierCadreur(cfg, nom, id, irreversible) {
  if (cfg.workflow_autonome === true) return;
  if (irreversible && irreversible !== true && net(irreversible)) return;
  if (!conclusionCadreur(cfg, nom, id)) refuser('CADREUR REQUIS', id + ' : avant d’attendre le responsable, ouvre un cadreur de déblocage (pilote.mjs lancer cadrage deblocage-' + id + ' --depuis-role AUTO --projet <projet> --nouveau --fiche-stdin) et attends sa conclusion au journal (« Conclusion du cadreur : … ») ; l’issue reste en_attente --attend agents pendant le cadrage. Motif réservé au responsable d’emblée (action irréversible ou root, secret à fournir, hors mandat) : --reserve "<motif>".');
}
// v2.9 : le réveil lance lui-même les cadreurs quand la campagne n'a pas bougé depuis reveil.cadreur_apres_min (120 min).
export async function cadreursAuto(cfg, c, { maintenant = new Date(), lanceur = lancerCommande } = {}) {
  const E = empreinteReprise(cfg, c); const apres = cfg.reveil?.cadreur_apres_min ?? 120; const max = cfg.reveil?.cadreurs_max ?? 3;
  if (c.immobile?.e !== E) { modifierCampagne(cfg, c.id, (cc) => { cc.immobile = { e: E, depuis: maintenant.toISOString() }; }); return null; }
  const immobileMin = (maintenant - Date.parse(c.immobile.depuis)) / 60000; if (immobileMin < apres) return null;
  const l = issues(c); const ret = retenues(cfg, c); const conclu = (i) => !!conclusionCadreur(cfg, c.id, i.linear_id);
  const enCours = l.filter((i) => i.statut !== 'close' && i.cadreur && maintenant - Date.parse(i.cadreur.le) < 6 * 3600000 && !conclusionCadreur(cfg, c.id, i.linear_id)).length;
  const cible = (i) => { if (i.statut === 'close' || auPoste(i) || i.poste_exclu || i.arret?.irreversible || ['poste', 'agents'].includes(i.arret?.attend)) return false;
    if (i.cadreur && Date.parse(i.cadreur.le) >= Date.parse(c.immobile.depuis)) return false;
    if (i.arret?.attend === 'paul' && conclu(i)) return false; // attend vraiment le responsable, après cadrage
    return ACTIFS_ISSUE.includes(i.statut) || i.statut === 'bloquee' || ['paul', 'env'].includes(i.arret?.attend); };
  const choix = l.filter(cible).sort((a, b) => (ret[b.linear_id] || 0) - (ret[a.linear_id] || 0)).slice(0, Math.max(0, max - enCours));
  if (!choix.length) return null;
  const lances = [];
  for (const i of choix) { const id = i.linear_id;
    const fiche = ['Cadreur de déblocage lancé par le réveil (v2.9) : la campagne ' + c.id + ' n’a pas bougé depuis ' + Math.round(immobileMin) + ' min.', 'Issue : ' + id + ' (' + (i.titre || '') + '), statut ' + i.statut + (i.arret ? ', arrêt ' + i.arret.attend + ' : ' + i.arret.quoi : '') + '.', 'Dernière ligne au journal : ' + (derniereDecision(cfg, c.id, id) || 'aucune') + '.', 'Contexte : node ' + RACINE + '/scripts/pilote.mjs contexte ' + c.id + ' ; journal ' + path.join(dossierCampagnes(cfg), c.id + '.decisions.md') + '.', 'Dans les limites du mandat validé : tu décides et publies, si le mandat le permet, une issue corrective (pilote.mjs campagne ajouter).', 'Conclusion obligatoire : node ' + RACINE + '/scripts/pilote.mjs decision ' + c.id + ' ' + id + ' "Conclusion du cadreur : <décision et suite> ; réservé au responsable : oui|non".', 'Réservé au responsable seulement pour une action irréversible, root ou hors mandat, avec la réponse proposée.'].join('\n');
    try { const r = await lanceur(cfg, { commande: 'cadrage', args: ['deblocage-' + id], depuisRole: 'AUTO', projet: i.projet || c.projet, nouveau: true, deblocageAutomatique: true, fiche });
      const chat = r.chat || r.registre || null; modifierCampagne(cfg, c.id, (cc) => { trouverIssue(cc, id).cadreur = { le: maintenant.toISOString(), chat, action: r.action }; });
      decision(cfg, c.id, id, 'Cadreur de déblocage lancé par le réveil (v2.9) : campagne immobile depuis ' + Math.round(immobileMin) + ' min ; ' + (r.action === 'ouvrir' ? 'cadreur déjà ouvert ' : 'chat ') + (chat || r.action) + '.'); lances.push({ issue: id, action: r.action, chat });
    } catch (e) { lances.push({ issue: id, erreur: e.message }); } }
  return { campagne: c.id, action: 'cadreurs de déblocage (v2.9)', immobile_min: Math.round(immobileMin), lances };
}
function derniereDecision(cfg, nom, id) {
  const f = path.join(dossierCampagnes(cfg), nom + '.decisions.md'); if (!fs.existsSync(f)) return null;
  const l = fs.readFileSync(f, 'utf8').split('\n').filter((x) => x.includes(' · ' + id + ' · ')).at(-1);
  return l ? l.slice(2).replace(/^\S+ · \S+ · /, '').slice(0, 220) : null;
}
const mediane = (v) => { const s = [...v].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const demiHeure = (h) => Math.max(0.5, Math.round(h * 2) / 2);
export function estimerReste(cfg, c, l, attenteResponsable, maintenant = Date.now()) {
  // v2.13.1 : débit réel des 24 dernières heures, sinon médiane divisée par le parallélisme mesuré (plus les places occupées à l'instant du point), avec un plancher de chaîne de dépendances
  const mesurees = l.filter((i) => i.admise_le && i.close_le && Date.parse(i.close_le) > Date.parse(i.admise_le));
  const durees = mesurees.map((i) => (Date.parse(i.close_le) - Date.parse(i.admise_le)) / 3600000);
  const closes = l.filter((i) => i.statut === 'close' && i.close_le).length;
  const recentes = l.filter((i) => i.statut === 'close' && i.close_le && maintenant - Date.parse(i.close_le) < 86400000).length;
  const depuis = c.lancee_le ? Math.max(1, (maintenant - Date.parse(c.lancee_le)) / 3600000) : null;
  const med = durees.length >= 5 ? mediane(durees) : null;
  let par = null; if (med) { const debut = Math.min(...mesurees.map((i) => Date.parse(i.admise_le))), fin = Math.max(...mesurees.map((i) => Date.parse(i.close_le))); par = Math.max(1, Math.min(cfg.admission?.dev_max || 4, durees.reduce((a, b) => a + b, 0) / Math.max(1, (fin - debut) / 3600000))); }
  let parIssue = null, base;
  const premiere = mesurees.length ? Math.min(...mesurees.map((i) => Date.parse(i.admise_le))) : null;
  const fenetre = Math.max(1, Math.min(24, depuis ?? 24, premiere ? (maintenant - premiere) / 3600000 : 24)); // campagne plus jeune que 24 h : fenêtre réduite
  if (recentes >= 3) { parIssue = fenetre / recentes; base = 'débit des ' + Math.round(fenetre) + ' dernières heures : ' + recentes + ' clôture(s)'; }
  else if (med) { parIssue = med / par; base = 'durée médiane de ' + durees.length + ' issues mesurées, parallélisme mesuré ' + par.toFixed(1); }
  else if (durees.length) { parIssue = mediane(durees); base = 'durée médiane de ' + durees.length + ' issue(s) mesurée(s)'; } // v2.20.1 : plus de rythme « temps écoulé / clôtures », qui grimpait avec l’horloge
  else base = 'aucune clôture mesurée';
  const mesures = Math.max(durees.length, closes);
  const auPosteI = (i) => !!(i.poste_requis || i.poste || i.arret?.attend === 'poste'); // v2.20.1 : livraison ou recette au poste, hors temps d’agents
  const tout = l.filter((i) => i.statut !== 'close'); const au_poste = tout.filter(auPosteI).map((i) => i.linear_id); const reste = tout.filter((i) => !auPosteI(i)); const sansToi = reste.filter((i) => !attenteResponsable.has(i.linear_id));
  const profondeur = (ens) => { const ids = new Set(ens.map((i) => i.linear_id)); const par_id = new Map(ens.map((i) => [i.linear_id, i])); const memo = new Map(); const pile = new Set();
    const p = (id) => { if (memo.has(id)) return memo.get(id); if (pile.has(id)) return 0; pile.add(id); const d = 1 + Math.max(0, ...((par_id.get(id)?.blocked_by) || []).filter((b) => ids.has(b)).map(p)); pile.delete(id); memo.set(id, d); return d; };
    return Math.max(0, ...ens.map((i) => p(i.linear_id))); };
  const unite = med || parIssue;
  const fourchette = (ens) => { if (!ens.length) return [0, 0]; if (parIssue === null) return null; const centre = Math.max(ens.length * parIssue, profondeur(ens) * unite); return [demiHeure(centre * 0.75), demiHeure(centre * 1.5)]; };
  return { unite: 'heures de travail des agents', si_actions_faites: fourchette(reste), sinon: fourchette(sansToi), au_poste, plafond_sans_toi: (l.length - tout.length) + sansToi.length + au_poste.length, fiabilite: mesures < 5 ? 'faible' : mesures < 15 ? 'moyenne' : 'bonne', base, chaine_restante: profondeur(reste) };
}
const h = (f) => !f ? 'non mesurable' : f[1] === 0 ? '0 h' : f[0] === f[1] ? f[0] + ' h' : f[0] + ' à ' + f[1] + ' h';
const tempsRestant = (e) => { const n = (e.au_poste || []).length; if (n && e.si_actions_faites && e.si_actions_faites[1] === 0) return 'en attente du poste (' + e.au_poste.join(', ') + ')'; return h(e.si_actions_faites) + (e.fiabilite === 'faible' && e.si_actions_faites !== null ? ' · estimation faible' : '') + (n ? ' + ' + n + ' en attente du poste' : ''); }; // v2.20.1
export function rendrePoint(p) {
  p={...p,actions_paul:p.actions_humaines ?? p.actions_paul ?? []};
  const L = p.suivi ? synthese(p,tempsRestant,h) : detailCible(p);
  if(p.equipes?.length)L.push('',vueEquipes(p.equipes,{partiel:p.equipesPartiel}))
  const ab = p.abonnement; if (ab) { const d = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '?'); const v = ab.vitesse_pt_h; L.push('', '**Abonnement** : ' + [ab.anthropic ? 'Anthropic ' + ab.anthropic.pct + ' % de la semaine' + (v !== null && v !== undefined ? ' (+' + String(v).replace('.', ',') + ' pt/h)' : '') + ', remise à zéro ' + d(ab.anthropic.remise) : null, ab.fable_pct !== null && ab.fable_pct !== undefined ? 'Fable ' + ab.fable_pct + ' %' : null, ab.codex ? 'Codex ' + ab.codex.pct + ' %, remise à zéro ' + d(ab.codex.remise) : null, 'fournisseur : ' + (ab.mode === 'auto' ? 'auto → ' + ab.effectif : ab.effectif)].filter(Boolean).join(' · ')); if ((ab.comptes || []).length > 1) L.push('Comptes Anthropic : ' + ab.comptes.map((c) => c.compte + ' ' + c.pct + ' %' + (c.actif ? ' (actif)' : '') + ', remise à zéro ' + d(c.remise)).join(' · ') + (ab.consommer ? ' 🔥 à consommer : compte ' + ab.consommer.compte + ', ' + ab.consommer.reste + ' % libres avant sa remise à zéro dans ' + ab.consommer.heures + ' h' : '') + (ab.conseil ? ' ⚠ le compte ' + ab.conseil.compte + ' se réinitialise dans ' + ab.conseil.heures + ' h avec ' + (100 - ab.conseil.pct) + ' % libres : bascule au prochain relevé (ou pilote.mjs abonnement compte ' + ab.conseil.id + ')' : '')); } // v2.17, v2.19.4
  const r = p.ressources, v=r.volume;
  const nombre=x=>x.toLocaleString('fr-FR');
  L.push('', '**Ressources** · '+r.hote,'',
    '- Mémoire libre '+nombre(r.ram_libre_gio)+' Gio · charge '+nombre(r.charge_1min)+' pour '+r.coeurs+' cœurs'+
    (r.pression_cpu_60s!=null?' · attente CPU '+nombre(r.pression_cpu_60s)+' %':''));
  if(r.disque_libre_gio!=null)L.push('- Disque libre '+nombre(r.disque_libre_gio)+' Gio'+
    (r.disque_seuil_gio!=null&&r.disque_libre_gio<r.disque_seuil_gio?' ⚠':'')+
    (v?.non_alloue_gio!=null?' · '+nombre(v.non_alloue_gio)+' Gio non alloués'+(v.non_alloue_gio<15?' ⚠':''):''));
  if(!p.suivi && v?.sauvegarde && !['success','inconnu'].includes(v.sauvegarde.resultat))L.push('- ⚠ Sauvegarde en échec');
  if(p.campagnes.length)L.push('- Places occupées · '+p.campagnes.map(c=>c.campagne+' '+c.places.occupees+'/'+c.places.max).join(', '));
  const ar = p.chats_archives_24h || []; if (ar.length) L.push('', '**Chats archivés (24 h)** : ' + ar.length + ' — ' + ar.slice(0, 6).join(' ; ') + (ar.length > 6 ? ' ; …' : ''));
  if (p.coordination?.length) L.push('', '📨 Coordination des agents', ...p.coordination.map(x=>'• '+x));
  if(p.prompts?.length)L.push('','**🪄 Prompts à décider**','',...p.prompts.map(x=>'- '+x.titre.replace(/[\r\n\[\]<>]/g,' ')+' · V'+x.v+' · '+x.etat));
  L.push('', p.ligne_etat);
  return L.join('\n');
}
function detailCible(p) {
  const L = [ '**Campagnes**', '', '| Campagne | Avancement | Clôtures 24 h | Reste | Temps restant (heures de travail des agents) |', '|---|---|---|---|---|'];
  for (const c of p.campagnes) { const e = c.estimation; const sinon = e.plafond_sans_toi < c.total ? ' ; sans tes actions : ' + h(e.sinon) + ', plafond ' + e.plafond_sans_toi + '/' + c.total : '';
    L.push('| ' + c.campagne + ' (' + ({ auto: 'AUTO', supervise: 'SUP' }[c.mode] || String(c.mode || '').toUpperCase()) + ') | ' + c.closes + '/' + c.total + ' (' + c.pourcent + ' %) | ' + c.closes_24h + ' | ' + c.reste + ' | ' + tempsRestant(e) + sinon + ' |'); }
  const aCloturer = p.campagnes.filter((c) => c.statut === 'en_cours' && c.total > 0 && c.closes === c.total && c.reste === 0);
  if (aCloturer.length) { L.push('', '**Campagnes à clôturer**', ''); for (const c of aCloturer) L.push('- ' + c.campagne + ' : toutes les issues sont closes, mais la campagne est encore enregistrée en cours ; vérifier le bilan puis la clôturer.'); }
  if (p.campagnes.some((c) => c.bloc)) { L.push('', '**État par campagne**', ''); for (const c of p.campagnes) if (c.bloc) L.push(c.bloc, ''); L.pop(); } // v2.10
  const arrets = p.campagnes.flatMap((c) => c.arrets.map((a) => ({ ...a, campagne: c.campagne })));
  L.push('', '**Blocages**', ''); if (!arrets.length) L.push('Aucun.'); else { // v2.20.2 : ce qui t’attend, puis ce que les agents règlent seuls
    const court = (s, n) => { s = String(s ?? '').replace(/\|/g, '/'); return s.length > n ? s.slice(0, n - 1) + '…' : s; }; const toi = arrets.filter((a) => a.attend === 'paul'); const seuls = arrets.filter((a) => a.attend !== 'paul');
    L.push('👤 **À toi** (' + toi.length + ')' + (toi.length ? '' : ' : rien'));
    if (toi.length) { L.push('', '| Issue | Campagne | Ce que tu dois faire |', '|---|---|---|'); for (const a of toi) L.push('| ' + a.issue + ' | ' + a.campagne + ' | ' + court(a.quoi, 180) + ' |'); }
    L.push('', '🤖 **Les agents s’en chargent seuls** (' + seuls.length + ')');
    if (seuls.length) { L.push('', '| Issue | Campagne | Attend | Cause |', '|---|---|---|---|'); for (const a of seuls) L.push('| ' + a.issue + ' | ' + a.campagne + ' | ' + ({ poste: 'poste Windows', a_qualifier: 'à qualifier', agents: 'agents' }[a.attend] || a.qui) + ' | ' + court(a.quoi, 110) + ' |'); }
  }
  L.push('', '**Ce que tu dois faire**', ''); if (!p.actions_paul.length) L.push('Rien.'); else p.actions_paul.forEach((a, k) => L.push((k + 1) + '. ' + a.action + (a.travail ? '' : ' — débloque ' + a.debloque + ' issue(s) (' + a.issues.join(', ') + ')')));
  return L;
}

function sourcePoint(cfg, now, sonder,tout) {
  const alertes=[];
  const probleme=source=>alertes.push(cfg.hote+' · '+source+' indisponible ou incomplet');
  let reg={}, dossiers=[];
  const f=fichierChats(cfg);
  const brut=lireJson(f,null);
  if(fs.existsSync(f) && (!brut || typeof brut!=='object' || Array.isArray(brut)))probleme('registre des chats');
  try { reg=lireRegistreChats(cfg); } catch { probleme('registre des chats'); }
  try { dossiers=dossiersPoint(cfg); } catch { probleme('suivi des missions'); }
  const campagnes=listerCampagnes(cfg);
  if(fs.existsSync(dossierCampagnes(cfg)) && fs.readdirSync(dossierCampagnes(cfg)).some(n=>
    /^[a-zA-Z0-9_-]+\.json$/.test(n) && !campagnes.some(c=>n===c.id+'.json')))probleme('registre des campagnes');
  let archives=new Set();
  try { archives=archivesCodex(reg,cfg.codexHome); } catch { probleme('archives Codex'); }
  const codex=sonder?lireServeur(cfg,reg):null;
  if(sonder&&cfg.appServerSocket&&!codex)probleme('liste Codex');
  let adoption=null
  try{adoption=actualisation.suivi(cfg,apiActualisation())}catch{probleme('actualisation')}
  let equipes=[]
  try{equipes=apercu(cfg,reg,now)}catch{probleme('équipes DEV')}
  return {equipes,...collecter({cfg,reg,archives,campagnes,dossiers,issues,lireLigneEtat,now,alertes,tout}),codex,...(adoption?{adoption}:{})};
}

export function point(cfg, noms = [], { maintenant = Date.now(), collecte=false, tout=false, sections=null } = {}) {
  const distant=cfg.hote==='local' && (cfg.registre_distant || cfg.atelier_simule);
  if(noms.length){
    if(distant)return appelAtelier(cfg,['point',...noms]);
    const p=pointHote(cfg,noms,maintenant);
    return {...p,rendu:rendrePoint(p)};
  }
  let vue=null;
  if(sections&&!tout){
    try{vue=lireSections(sections);}catch{refuser('SECTIONS INCOMPLÈTES','Relire les sections ou lancer le point sans entrée applicative.');}
  }
  const ici=sourcePoint(cfg,maintenant,!vue,tout);
  if(collecte)return {version:VERSION,source:ici,rapport:pointHote(cfg,[],maintenant)};
  const sources=[ici];
  let p;
  if(distant){
    try{
      const r=appelAtelier(cfg,['point','--collecte',...(tout?['--tout']:[])],undefined,15000);
      if(r.version!==VERSION || !r.source || !r.rapport)throw new Error('incompatible');
      sources.push(r.source);
      p=r.rapport;
    } catch { ici.alertes.push('Atelier indisponible ou incompatible · vérifier la liaison et la version'); }
  }
  if(!p)p=pointHote(cfg,[],maintenant);
  else {
    try { p.coordination=[...new Set([...p.coordination,...resumeCoordination(cfg,null,maintenant,lireRegistreChats(cfg))])]; }
    catch { ici.alertes.push('Coordination du poste indisponible'); }
    p.chats_archives_24h.push(...chatsArchives24h(cfg,maintenant));
  }
  p.actions_humaines=p.actions_paul;
  consolider(p,sources,maintenant,formatLigne,{vue,tout});
  const presents=new Set(p.suivi.taches.map(t=>t.lien).filter(Boolean))
  p.equipes=sources.flatMap(s=>s.equipes||[]).filter(e=>presents.has('codex://threads/'+e.dev))
  p.equipesPartiel=sources.some(s=>s.alertes?.length>0)||!!(distant&&sources.length<2)

  if(cfg.hote==='local'&&cfg.profil_type!=='personnel'&&cfg.etat&&(!cfg.profils_actifs||cfg.visibilite==='detaillee')){
    try{
      const sujets=servicePrompts(cfg)('point').filter(x=>x.attente);
      if(sujets.length){
        const index=Object.fromEntries(sujets.map(x=>[servicePrompts(cfg)('lire',{id:x.id}).auteur,true]));
        const archives=archivesCodex(index,cfg.codexHome);
        p.prompts=servicePrompts(cfg,false,archives)('point').filter(x=>x.attente);
        if(p.prompts.length)p.ligne_etat=p.ligne_etat.includes('À TOI')?p.ligne_etat+' · Consulter aussi $dev p point.':'⏸ À TOI · '+p.prompts.length+' décision(s) de prompt · Toi : consulter $dev p point.';
      }
    }catch{p.coordination.push('Prompts indisponibles · vérifier le relevé local')}
  }
  if(cfg.conduite411?.mesures&&cfg.visibilite!=='masquee'){
    try{const m=stats(cfg);p.mesures={silencieux:m.silencieux,groupes:m.groupes.length}
      if(!m.silencieux&&m.groupes.some(g=>g.recommandation))p.coordination.push('Attentes à examiner dans $dev stats')
    }catch{p.coordination.push('Mesures locales indisponibles')}
  }
  return {...p,rendu:rendrePoint(p)};
}

function pointHote(cfg,noms,maintenant) {
  const choisies = noms.length ? noms.map((n) => lireCampagne(cfg, n)) : listerCampagnes(cfg).filter((c) => c.statut === 'en_cours');
  const actions = new Map(); const campagnes = [];
  for (const c of choisies) {
    const l = issues(c); const par = {}; for (const i of l) par[i.statut] = (par[i.statut] || 0) + 1;
    const dependants = (id) => { const vus = new Set(); const pile = [id]; while (pile.length) { const x = pile.pop(); for (const j of l) if (j.statut !== 'close' && (j.blocked_by || []).includes(x) && !vus.has(j.linear_id)) { vus.add(j.linear_id); pile.push(j.linear_id); } } return [...vus]; };
    const arrets = [];
    for (const i of l) { if (i.statut === 'close') continue; let attend = null, quoi = null;
      if (i.arret) ({ attend, quoi } = i.arret);
      else if (i.poste_exclu) { attend = 'paul'; quoi = i.poste_exclu; }
      else if (aDebloquerPoste(cfg, i)) { attend = 'paul'; quoi = 'débloquer le poste Windows : ' + (i.poste_env_cause || 'voir le retour du poste'); }
      else if (auPoste(i)) { attend = 'poste'; quoi = 'recette Windows ' + (i.poste === 'en_cours' ? 'en cours' : 'en file') + ' à la passerelle'; }
      else if (i.statut === 'bloquee') { attend = 'a_qualifier'; quoi = derniereDecision(cfg, c.id, i.linear_id) || 'aucune ligne au journal'; }
      if (attend) arrets.push({ issue: i.linear_id, statut: i.statut, attend, qui: ATTENTES[attend] || 'à qualifier', quoi, ...(i.arret?.rappel ? { rappel: i.arret.rappel } : {}), retient: dependants(i.linear_id) }); }
    const attenteResponsable = new Set();
    for (const a of arrets.filter((x) => x.attend === 'paul')) { attenteResponsable.add(a.issue); a.retient.forEach((d) => attenteResponsable.add(d));
      const cle = net(a.quoi).toLowerCase(); const ex = actions.get(cle) || { action: net(a.quoi), issues: [], retenues: new Set(), campagnes: new Set() };
      ex.issues.push(a.issue); ex.retenues.add(a.issue); a.retient.forEach((d) => ex.retenues.add(d)); ex.campagnes.add(c.id); actions.set(cle, ex); }
    const closes24 = l.filter((i) => i.close_le && maintenant - Date.parse(i.close_le) < 86400000).length;
    campagnes.push({ campagne: c.id, mode: c.mode, statut: c.statut, ...avancement(c), reste: l.filter((i) => i.statut !== 'close').length, par_statut: par, closes_24h: closes24,
      places: { occupees: actifsAdmission(l, null, !!c.voie_recette?.chat).length, max: cfg.admission?.dev_max || 4, ouvertes: ouvertesAdmission(l, null, !!c.voie_recette?.chat).length, ouvertes_max: ouvertesMax(cfg) }, arrets, estimation: estimerReste(cfg, c, l, attenteResponsable, maintenant), ...(({ ligne, bloc }) => ({ ligne_etat: ligne, bloc }))(ligneEtat(cfg, c.id)) }); // v2.10
  }
  const actionsHumaines = [...actions.values()].map((x) => ({ action: x.action, issues: x.issues, debloque: x.retenues.size, campagnes: [...x.campagnes] })).sort((a, b) => b.debloque - a.debloque);
  const ressources = { hote: cfg.hote, disque_libre_gio: libreGio(os.homedir()), disque_seuil_gio: configNettoyage(cfg).seuil_libre_gio, volume: cfg.etat ? lireJson(path.join(cfg.etat, 'executant', 'btrfs.json'), null) : null, ram_libre_gio: Math.round(os.freemem() / 2 ** 30 * 10) / 10, charge_1min: Math.round(os.loadavg()[0] * 10) / 10, coeurs: os.cpus().length, pression_cpu_60s: pressionCpu(cfg) };
  const n = campagnes.length; const qualifier = campagnes.flatMap((c) => c.arrets.filter((a) => a.attend === 'a_qualifier').map((a) => a.issue));
  const toi = actionsHumaines.slice(0, 2).map((a) => a.action + ' (' + a.issues.join(', ') + ')').join(' ; ') + (actionsHumaines.length > 2 ? ' ; et ' + (actionsHumaines.length - 2) + ' autre(s) action(s)' : '');
  const ligne_etat = actionsHumaines.length ? formatLigne('⏸', 'point de ' + n + ' campagne(s) fait' + (qualifier.length ? ', ' + qualifier.length + ' blocage(s) à qualifier' : ''), toi) : formatLigne('✅', 'point de ' + n + ' campagne(s) fait, rien ne t’attend' + (qualifier.length ? ' ; ' + qualifier.length + ' blocage(s) à qualifier par les orchestrateurs' : ''), 'rien');

  const p = { genere_le: new Date(maintenant).toISOString(), campagnes, actions_humaines: actionsHumaines, actions_paul: actionsHumaines, ressources, abonnement: resumeAbonnement(cfg, maintenant), chats_archives_24h: chatsArchives24h(cfg, maintenant), ligne_etat, consigne: 'Recopie intégralement le champ rendu, y compris quand il finit par ⏸ À TOI. Toutes les rubriques du point restent visibles.' };
  try { p.coordination=resumeCoordination(cfg,noms.length?noms:null,maintenant,lireRegistreChats(cfg)); }
  catch { p.coordination=['Coordination à vérifier']; }
  return p;
}

// ---------- v2.5 : passerelle poste Windows (references/poste.md) ----------
const dossierPoste = (cfg, ...p) => path.join(cfg.etat, 'poste', ...p);
export const STATUTS_TACHE = ['en_file', 'en_cours', 'rendu', 'bloque', 'retiree'];
export function lireTaches(cfg) { const d = dossierPoste(cfg, 'file'); return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => lireJson(path.join(d, f))).filter(Boolean) : []; }
const ecrireTache = (cfg, t) => ecrireJson(dossierPoste(cfg, 'file', t.id + '.json'), t);
function marquerIssuePoste(cfg, t, etat, extra = {}) {
  try { modifierCampagne(cfg, t.campagne, (c) => { const i = trouverIssue(c, t.issue); delete i.poste_resultat; delete i.poste_retour; if (etat) Object.assign(i, { poste: etat, poste_tache: t.id }, extra); else { delete i.poste; delete i.poste_tache; } }); } catch {}
}
function appelAtelier(cfg, args, entree, delai = 120000) {
  if (cfg.atelier_simule) { const r = spawnSync(process.execPath, [path.join(RACINE, 'scripts', 'pilote.mjs'), ...args], { input: entree, encoding: 'utf8', windowsHide: true, env: { ...process.env, PILOTE_CONFIG: cfg.atelier_simule } }); if (r.status !== 0) refuser('ATELIER INJOIGNABLE', (r.stderr || r.stdout || '').trim().slice(0, 300), 6); return JSON.parse(r.stdout); }
  if (!cfg.ssh?.atelier || !cfg.pilote_atelier) refuser('ATELIER INJOIGNABLE', 'ssh.atelier et pilote_atelier requis dans poste.local.json', 6);
  return viaAtelier(cfg, args, entree, delai);
}
export function posteDeposer(cfg, nom, id, { fiche = '', criticite = null, priorite = 5, reglages = [], forcer = false, changement = '' } = {}) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['poste', 'deposer', nom, id, '--fiche-stdin', '--priorite', String(priorite), ...(criticite ? ['--criticite', criticite] : []), ...(reglages.length ? ['--reglages', reglages.join(';')] : []), ...(forcer ? ['--forcer'] : []), ...(changement ? ['--changement', changement] : [])], fiche);
  if (!String(fiche).trim()) refuser('FICHE ABSENTE', 'la fiche de délégation est obligatoire (--fiche <f> ou --fiche-stdin) : SHA, étapes, attendu, critères');
  const c = lireCampagne(cfg, nom); const i = trouverIssue(c, id);
  if (cfg.workflow_autonome !== true && !forcer && (i.poste_env_echecs || 0) >= maxEchecsEnv(cfg)) refuser('POSTE À DÉBLOQUER', id + ' : ' + i.poste_env_echecs + ' échecs d’environnement au poste (dernière cause : ' + (i.poste_env_cause || 'voir le retour') + ') ; redépôt seulement après l’action du responsable, avec --forcer');
  if (i.poste_exclu && !forcer) refuser('POSTE EXCLU', id + ' a été retirée de la passerelle : ' + i.poste_exclu + ' (nouveau dépôt seulement sur instruction du responsable : --forcer)');
  if (lireTaches(cfg).some((t) => t.campagne === nom && t.issue === id && ['en_file', 'en_cours'].includes(t.statut))) refuser('TÂCHE DÉJÀ EN FILE', id + ' attend déjà le poste');
  if (cfg.workflow_autonome !== true && i.poste_env_diagnostic_requis && net(changement).length < 20) refuser('DIAGNOSTIC REQUIS', id + ' : préciser avec --changement le diagnostic et le changement vérifié avant redépôt (20 caractères au moins).');
  const maintenant = new Date().toISOString();
  const t = { id: 'P' + Date.now().toString(36) + '-' + id, campagne: nom, issue: id, projet: i.projet || c.projet, criticite: criticite || i.criticite || 'standard', priorite: Number(priorite) || 5, reglages, fiche: String(fiche), anti_rejeu_v223: true, statut: 'en_file', depose_le: maintenant, essais_env: 0, historique: [{ le: maintenant, action: 'déposée' }] };
  verrou(cfg, () => ecrireTache(cfg, t)); marquerIssuePoste(cfg, t, 'en_file');
  if (forcer && (i.poste_exclu || i.poste_env_echecs)) modifierCampagne(cfg, nom, (cc) => { const x = trouverIssue(cc, id); delete x.poste_exclu; delete x.poste_env_echecs; delete x.poste_env_cause; });
  if (i.poste_env_diagnostic_requis) { if (net(changement)) decision(cfg, nom, id, 'Redépôt après diagnostic : ' + net(changement)); modifierCampagne(cfg, nom, (cc) => { delete trouverIssue(cc, id).poste_env_diagnostic_requis; }); }
  return { tache: t.id, issue: id, statut: 'en_file', regle: 'l’issue sort du quota dev_max tant qu’elle attend le poste' };
}
export function postePrendre(cfg, { poste = 'poste', maintenant = new Date() } = {}) {
  const delai = (cfg.passerelle?.delai_max_min || 180) * 60000; const le = maintenant.toISOString(); const expirees = []; let prise = null;
  verrou(cfg, () => {
    ecrireJson(dossierPoste(cfg, 'vu.json'), { poste, le });
    const toutes = lireTaches(cfg);
    for (const t of toutes.filter((x) => x.statut === 'en_cours' && !x.hors_passerelle && x.type !== 'commande' && maintenant - Date.parse(x.pris_le) > delai)) {
      t.essais_env = (t.essais_env || 0) + 1; t.statut = t.anti_rejeu_v223 || t.essais_env >= MAX_ESSAIS ? 'bloque' : 'en_file'; t.historique.push({ le, action: 'délai dépassé : ' + (t.statut === 'bloque' ? 'bloquée' : 'remise en file') }); ecrireTache(cfg, t); expirees.push(t);
    }
    const file = toutes.filter((x) => x.statut === 'en_file' && x.type !== 'commande').sort((a, b) => a.priorite - b.priorite || String(a.depose_le).localeCompare(String(b.depose_le)));
    if (file[0]) { prise = file[0]; Object.assign(prise, { statut: 'en_cours', pris_le: le, poste }); prise.historique.push({ le, action: 'prise par ' + poste }); ecrireTache(cfg, prise); }
  });
  for (const t of expirees.filter((x) => x.statut === 'bloque')) { compterEchecEnv(cfg, t, 'délai dépassé sur le poste'); if (t.anti_rejeu_v223) modifierCampagne(cfg, t.campagne, (c) => { trouverIssue(c, t.issue).poste_env_diagnostic_requis = true; }); }
  for (const t of expirees) marquerIssuePoste(cfg, t, t.statut === 'bloque' ? 'retour' : 'en_file', t.statut === 'bloque' ? { poste_resultat: 'environnement', poste_retour: t.anti_rejeu_v223 ? 'délai dépassé : tâche bloquée, diagnostiquer avant redépôt' : 'délai dépassé ' + MAX_ESSAIS + ' fois : tâche bloquée' } : {});
  const tl = lireTaches(cfg); const enFile = tl.filter((t) => t.statut === 'en_file').length; const enCours = tl.filter((t) => t.statut === 'en_cours' && !t.hors_passerelle).length;
  if (!prise) return { tache: null, expirees: expirees.map((t) => t.id), en_file: enFile, en_cours: enCours };
  marquerIssuePoste(cfg, prise, 'en_cours'); const depot = dossierPoste(cfg, 'retours', prise.id); fs.mkdirSync(depot, { recursive: true });
  return { tache: prise, depot, expirees: expirees.map((t) => t.id), en_file: enFile, en_cours: enCours };
}
export function posteRendre(cfg, tid, { resultat, retour = '', ligne = null, issue = null, campagne = null, preuves = null } = {}) {
  if (!['ok', 'echec', 'environnement'].includes(resultat)) refuser('RÉSULTAT INCONNU', String(resultat) + ' (ok, echec ou environnement)');
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) {
    const p = appelAtelier(cfg, ['poste', 'preparer-rendu', ...(tid ? ['--tache', tid] : []), ...(issue ? ['--issue', issue] : []), ...(campagne ? ['--campagne', campagne] : [])]);
    let ok = null; if (preuves) { if (!fs.existsSync(preuves)) refuser('PREUVES ABSENTES', preuves); if (cfg.atelier_simule) { fs.cpSync(preuves, path.join(p.depot, 'preuves'), { recursive: true }); ok = true; } else ok = spawnSync('scp', ['-q', '-r', '-o', 'BatchMode=yes', preuves, cfg.ssh.atelier + ':' + p.depot + '/preuves'], { encoding: 'utf8', windowsHide: true, timeout: 600000 }).status === 0; }
    const r = appelAtelier(cfg, ['poste', 'rendre', p.tache, '--resultat', resultat, '--retour-stdin', ...(ligne ? ['--ligne', ligne] : [])], String(retour || '') + (preuves && !ok ? '\n⚠ Preuves non déposées sur atelier : elles restent sur le poste dans ' + preuves : ''));
    return { ...r, tache_creee: p.cree, preuves_deposees: ok };
  }
  if (!tid) tid = postePreparerRendu(cfg, { issue, campagne }).tache;
  let t; const le = new Date().toISOString();
  verrou(cfg, () => { t = lireJson(dossierPoste(cfg, 'file', tid + '.json'), null); if (!t) refuser('TÂCHE INCONNUE', tid); Object.assign(t, { statut: 'rendu', resultat, rendu_le: le, ligne }); t.historique.push({ le, action: 'rendue : ' + resultat }); ecrireTache(cfg, t); });
  const depot = dossierPoste(cfg, 'retours', tid); fs.mkdirSync(depot, { recursive: true }); fs.writeFileSync(path.join(depot, 'retour.md'), String(retour || 'Aucun retour écrit.') + '\n');
  let essaiCompte = null; if (resultat === 'echec') { try { essaiCompte = essai(cfg, t.campagne, t.issue, 'echec'); } catch {} }
  marquerIssuePoste(cfg, t, 'retour', { poste_resultat: resultat, poste_retour: path.join(depot, 'retour.md') });
  let echecsEnv = null; if (resultat === 'environnement') echecsEnv = compterEchecEnv(cfg, t, causeRetour(retour)); else if (resultat === 'ok') { try { modifierCampagne(cfg, t.campagne, (c) => { const i = trouverIssue(c, t.issue); delete i.poste_env_echecs; delete i.poste_env_cause; }); } catch {} }
  if (resultat === 'environnement' && t.anti_rejeu_v223) modifierCampagne(cfg, t.campagne, (c) => { trouverIssue(c, t.issue).poste_env_diagnostic_requis = true; });
  return { tache: tid, issue: t.issue, resultat, retour: path.join(depot, 'retour.md'), preuves: path.join(depot, 'preuves'), essai: resultat === 'echec' ? essaiCompte : 'non compté', ...(echecsEnv !== null ? { echecs_environnement: echecsEnv, a_debloquer_par_paul: cfg.workflow_autonome !== true && echecsEnv >= maxEchecsEnv(cfg) } : {}) };
}
export function posteRetirer(cfg, cible, { motif = '', campagne = null } = {}) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['poste', 'retirer', cible, '--motif', motif, ...(campagne ? ['--campagne', campagne] : [])]);
  if (!net(motif)) refuser('MOTIF ABSENT', 'usage : pilote.mjs poste retirer <tâche|ID> --motif "<raison>" [--campagne <nom>]');
  const toutes = lireTaches(cfg); const parId = toutes.filter((t) => t.id === cible);
  const cands = parId.length ? parId : toutes.filter((t) => ['en_file', 'en_cours'].includes(t.statut) && t.issue === cible && (!campagne || t.campagne === campagne));
  if (!cands.length) refuser('TÂCHE INCONNUE', cible + ' : aucune tâche en file ou en cours');
  if (cands.length > 1) refuser('TÂCHE AMBIGUË', cible + ' : préciser --campagne (' + cands.map((t) => t.campagne).join(', ') + ')');
  let t = cands[0];
  if (t.statut === 'en_cours') refuser('TÂCHE EN COURS', t.id + ' s’exécute déjà sur le poste depuis ' + t.pris_le + ' : attendre son retour');
  if (t.statut !== 'en_file') refuser('TÂCHE NON RETIRABLE', t.id + ' est ' + t.statut);
  const le = new Date().toISOString();
  verrou(cfg, () => { t = lireJson(dossierPoste(cfg, 'file', t.id + '.json'), t); if (t.statut !== 'en_file') refuser('TÂCHE NON RETIRABLE', t.id + ' est ' + t.statut); Object.assign(t, { statut: 'retiree', retiree_le: le, motif: net(motif) }); t.historique.push({ le, action: 'retirée : ' + net(motif) }); ecrireTache(cfg, t); });
  marquerIssuePoste(cfg, t, null);
  modifierCampagne(cfg, t.campagne, (c) => { trouverIssue(c, t.issue).poste_exclu = net(motif); });
  decision(cfg, t.campagne, t.issue, 'Retirée de la passerelle poste par le responsable (via 🏛 ARCHI) : ' + net(motif) + '. Ne pas la redéposer au poste ni l’admettre : elle attend le responsable.');
  return { tache: t.id, issue: t.issue, campagne: t.campagne, statut: 'retiree', motif: net(motif), regle: 'issue exclue de la passerelle et de l’admission ; nouveau dépôt seulement avec --forcer, sur instruction du responsable' };
}
// ---------- v2.19 : mains du poste : commandes à la demande depuis atelier (poste demander, écoute permanente du poste) ----------
const GARDES_COMMANDE = [[/\b(1password|bitwarden|keepass(xc)?|lastpass|lpass|dashlane|keeper|cmdkey|vaultcmd)\b|\bop\s+(read|item|signin|run|inject)\b|\bbw\s+(get|unlock|login|list|sync)\b|Get-StoredCredential|CredentialManager/i, 'gestionnaire de mots de passe : interdit (AGENTS.md du poste)']];
const GARDES_POWERSHELL = [[/\b(Remove-Item|rm|rmdir|rd|del|erase|ri)\b[^\n;|]*(-Recurse|\s-r\b|\s\/s\b|-rf\b|-Force)/i, 'suppression définitive sur le poste : Corbeille uniquement (Microsoft.VisualBasic.FileIO.FileSystem, SendToRecycleBin)'], [/\b(Format-Volume|Clear-Disk|diskpart|Initialize-Disk)\b/i, 'opération disque interdite sur le poste']];
const ecouteFichier = (cfg) => dossierPoste(cfg, 'ecoute.json');
export function posteConnecte(cfg, maintenant = Date.now()) { const e = lireJson(ecouteFichier(cfg), null); return { connecte: !!e && maintenant - Date.parse(e.le) < 150000, ecoute_le: e?.le || null, poste: e?.poste || null }; }
function verifierCommande(shell, texte) { for (const [re, m] of [...GARDES_COMMANDE, ...(shell === 'powershell' ? GARDES_POWERSHELL : [])]) if (re.test(texte)) refuser('COMMANDE REFUSÉE', m); }
const sessionHumainePoste = 'Si la tâche exige un code, un CAPTCHA ou un choix humain, ouvre dès le départ un chat interactif sur le poste. Le responsable intervient directement dans l’interface. La session cachée de la passerelle ne peut pas recevoir cette intervention.';
export function reglePoste(cfg) {
  const p = cfg.pilote_atelier || cfg.pilote || path.join(RACINE, 'scripts', 'pilote.mjs');
  return sessionHumainePoste + ' Mains du poste (v2.19) : une commande à jouer hors atelier (sur le poste Windows configuré, ou sur un serveur autorisé accessible par les alias SSH du poste) ne se demande JAMAIS au responsable : node ' + p + ' poste demander --shell ssh:<alias>|powershell --objet "<quoi>" --attendre 300 --script-stdin (script complet sur l’entrée standard, dans les limites des droits accordés ; réponse : code, sortie, erreurs), ou --agent --fiche-stdin pour une tâche autonome qui demande du jugement (--delai en secondes, --attendre limite uniquement l’attente du demandeur). Poste non connecté : la demande attend sa connexion ; relis-la par poste resultat <tâche> et termine ton tour en ⏳ EN ATTENTE, sans rien demander au responsable. Restent au responsable : une action irréversible sans son GO, un secret à saisir, un geste physique.';
}
function delaiDemande(cfg, agent, valeur) {
  if (!agent) return Math.min(Math.max(Number(valeur) || 300, 10), 3600);
  const maximum = Number(cfg.passerelle?.delai_max_min ?? 180) * 60;
  const secondes = valeur === undefined ? maximum : Number(valeur);
  if (!Number.isSafeInteger(maximum) || maximum < 10 || !Number.isSafeInteger(secondes) ||
      secondes < 10 || secondes > maximum || secondes * 1000 > 2147483647)
    refuser('DÉLAI INVALIDE', '--delai attend un entier en secondes de 10 à ' + Math.min(maximum, 2147483));
  return secondes;
}
function delaiTache(cfg, t) {
  // La durée enregistrée au dépôt reste valable après une reconfiguration du poste.
  return t.delai_s == null ? delaiDemande(cfg, t.mode === 'agent') : Number(t.delai_s);
}
export function posteDemander(cfg, { script = '', shell = 'powershell', agent = false, objet = '', demandeur = null, attendreS = 0, delaiS, maintenant = new Date() } = {}) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['poste', 'demander', ...(agent ? ['--agent'] : ['--shell', shell]), '--objet', objet || 'commande', '--attendre', String(attendreS), ...(delaiS === undefined ? [] : ['--delai', String(delaiS)]), ...(demandeur ? ['--demandeur', demandeur] : []), '--script-stdin'], script, (Number(attendreS) + 60) * 1000);
  const texte = String(script || ''); if (!texte.trim()) refuser(agent ? 'FICHE ABSENTE' : 'SCRIPT ABSENT', 'usage : pilote.mjs poste demander --shell powershell|ssh:<alias> --objet "<quoi>" [--attendre <s>] [--delai <s>] --script-stdin ; ou --agent --fiche-stdin');
  if (!agent && !/^(powershell|ssh:[A-Za-z0-9._-]+)$/.test(shell)) refuser('SHELL INCONNU', shell + ' (powershell, ou ssh:<alias SSH du poste>)');
  verifierCommande(agent ? 'agent' : shell, texte);
  const le = maintenant.toISOString(); const t = { id: 'C' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type: 'commande', mode: agent ? 'agent' : 'script', shell: agent ? null : shell, script: texte, objet: net(objet || 'commande').slice(0, 120), demandeur, priorite: 0, delai_s: delaiDemande(cfg, agent, delaiS), statut: 'en_file', depose_le: le, essais_env: 0, historique: [{ le, action: 'demandée' + (demandeur ? ' par ' + demandeur : '') }] };
  verrou(cfg, () => ecrireTache(cfg, t));
  if (!(Number(attendreS) > 0)) return { tache: t.id, statut: 'en_file', ...posteConnecte(cfg), suite: 'pilote.mjs poste resultat ' + t.id };
  const fin = Date.now() + Number(attendreS) * 1000; for (;;) { const r = posteResultat(cfg, t.id); if (['rendu', 'bloque'].includes(r.statut) || Date.now() >= fin) return r; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500); }
}
export function posteResultat(cfg, tid) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['poste', 'resultat', tid]);
  const t = lireJson(dossierPoste(cfg, 'file', tid + '.json'), null); if (!t || t.type !== 'commande') refuser('TÂCHE INCONNUE', String(tid)); const base = { tache: tid, objet: t.objet, statut: t.statut };
  if (t.statut !== 'rendu') { const p = posteConnecte(cfg);
    const precedent = t.mode === 'agent' && t.essais_env > 0 ? dossierPoste(cfg, 'retours', tid, 'essai-' + t.essais_env, 'retour.md') : null;
    return { ...base, ...p, ...(precedent && fs.existsSync(precedent) ? { retour_essai_precedent: precedent } : {}), message: t.statut === 'en_cours' ? 'en cours sur ' + t.poste + ' depuis ' + t.pris_le : p.connecte ? 'le poste écoute : prise imminente' : 'poste non connecté : la demande attend sa connexion (ne pas la confier au responsable)', suite: 'pilote.mjs poste resultat ' + tid }; }
  const r = lireJson(path.join(dossierPoste(cfg, 'retours', tid), 'resultat.json'), {}); return { ...base, resultat: t.resultat, code: r.code ?? null, duree_s: r.duree_s ?? null, sortie: r.sortie ?? '', erreurs: r.erreurs ?? '', retour: dossierPoste(cfg, 'retours', tid) };
}
export function posteAttendreCommande(cfg, { poste = 'poste', dureeS = 80 } = {}) {
  const fin = Date.now() + Math.min(Number(dureeS) || 80, 100) * 1000;
  for (;;) {
    const le = new Date(); const iso = le.toISOString(); let prise = null;
    verrou(cfg, () => { ecrireJson(ecouteFichier(cfg), { poste, le: iso }); const toutes = lireTaches(cfg);
      for (const x of toutes.filter((y) => y.type === 'commande' && y.statut === 'en_cours' && le - Date.parse(y.pris_le) > (delaiTache(cfg, y) + 120) * 1000)) {
        if (x.mode === 'agent') {
          const erreurs = 'Délai dépassé sans rendu du superviseur.';
          publierRetourCommande(cfg, x, { resultat: 'environnement', erreurs, duree_s: Math.floor((le - Date.parse(x.pris_le)) / 1000) });
        }
        x.essais_env = (x.essais_env || 0) + 1;
        x.statut = x.essais_env >= 2 ? 'rendu' : 'en_file';
        if (x.statut === 'rendu') Object.assign(x, { resultat: 'environnement', rendu_le: iso });
        x.historique.push({ le: iso, action: 'délai dépassé : ' + (x.statut === 'rendu' ? 'abandonnée' : 'remise en file') });
        ecrireTache(cfg, x);
      }
      const f = toutes.filter((y) => y.type === 'commande' && y.statut === 'en_file').sort((a, b) => String(a.depose_le).localeCompare(String(b.depose_le)));
      if (f[0]) { prise = f[0]; Object.assign(prise, { statut: 'en_cours', pris_le: iso, poste }); prise.historique.push({ le: iso, action: 'prise par ' + poste }); ecrireTache(cfg, prise); } });
    if (prise) {
      const depot = dossierEssai(dossierPoste(cfg, 'retours', prise.id), prise);
      fs.mkdirSync(depot, { recursive: true });
      return { tache: prise, depot };
    }
    if (Date.now() >= fin) return { tache: null }; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500);
  }
}
// Le premier essai garde les chemins historiques. Le second dispose de ses propres preuves.
function dossierEssai(racine, t) {
  return t.mode === 'agent' && t.essais_env ? path.join(racine, 'essai-' + (t.essais_env + 1)) : racine;
}
function publierRetourCommande(cfg, t, r, tardif = false) {
  const depot = dossierPoste(cfg, 'retours', t.id);
  const essai = dossierEssai(depot, t);
  fs.mkdirSync(essai, { recursive: true });
  const coupe = (x) => String(x ?? '').slice(-30000);
  const bilan = { resultat: r.resultat, code: r.code ?? null, duree_s: r.duree_s ?? null, sortie: coupe(r.sortie), erreurs: coupe(r.erreurs) };
  if (t.mode === 'agent') {
    const fichier = path.join(essai, 'retour.md');
    const preuves = path.join(essai, 'preuves');
    const observations = r.sortie || (!tardif && fs.existsSync(fichier) && fs.readFileSync(fichier, 'utf8'));
    const retour = [
      'Demande ' + t.id + ' · essai ' + ((t.essais_env || 0) + 1) + ' · ' + bilan.resultat,
      bilan.erreurs,
      observations || 'Retour de session absent.',
      fs.existsSync(preuves) && fs.readdirSync(preuves).length ? 'Preuves déposées dans ' + preuves : 'Preuves absentes du dépôt de cet essai.',
    ].filter(Boolean).join('\n') + '\n';
    if (!bilan.sortie) bilan.sortie = coupe(retour);
    // Garder aussi le rapport de chaque essai quand le résultat courant est remplacé.
    const archive = path.join(depot, 'essai-' + ((t.essais_env || 0) + 1));
    fs.mkdirSync(archive, { recursive: true });
    const nom = tardif ? 'retour-poste.md' : 'retour.md';
    for (const dir of tardif ? [archive] : [archive, depot]) {
      const tmp = path.join(dir, nom + '.' + process.pid + '.tmp');
      fs.writeFileSync(tmp, retour);
      fs.renameSync(tmp, path.join(dir, nom));
    }
    ecrireJson(path.join(archive, tardif ? 'resultat-poste.json' : 'resultat.json'), bilan);
    if (tardif) return;
  }
  ecrireJson(path.join(depot, 'resultat.json'), bilan);
}
export function posteRendreCommande(cfg, tid, r = {}) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['poste', 'rendre-commande', tid, '--resultat-stdin'], JSON.stringify(r));
  return verrou(cfg, () => {
    const t = lireJson(dossierPoste(cfg, 'file', tid + '.json'), null);
    if (!t || t.type !== 'commande') refuser('TÂCHE INCONNUE', String(tid));
    const resultat = ['ok', 'echec', 'environnement'].includes(r.resultat) ? r.resultat : 'environnement';
    if (t.statut !== 'en_cours' || (r.pris_le ? r.pris_le !== t.pris_le : t.essais_env > 0)) {
      // Un agent déconnecté peut encore rapporter des observations sur un essai expiré.
      const prises = t.historique.filter((h) => h.action.startsWith('prise par '));
      const indice = prises.findIndex((h) => h.le === r.pris_le);
      if (t.mode === 'agent' && indice >= 0 && indice < t.essais_env)
        publierRetourCommande(cfg, { ...t, essais_env: indice }, { ...r, resultat }, true);
      return { tache: tid, statut: t.statut, resultat: t.resultat, ignore: true };
    }
    publierRetourCommande(cfg, t, { ...r, resultat });
    const le = new Date().toISOString();
    Object.assign(t, { statut: 'rendu', resultat, rendu_le: le });
    t.historique.push({ le, action: 'rendue : ' + resultat });
    ecrireTache(cfg, t);
    return { tache: tid, resultat };
  });
}
function consignePosteLocal(cfg) {
  return [
    'Respecte le profil local et le mandat de la tâche pour les répertoires, les périphériques et les réglages Windows.',
    cfg.worktrees && 'Répertoire de worktrees configuré : ' + cfg.worktrees + '.',
    cfg.garde_disque_gio && 'Espace libre minimal sur le volume de ' + cfg.etat + ' : ' + cfg.garde_disque_gio + ' Gio.',
    'Une impression exige une cible autorisée et disponible. À défaut, suspends le test d’impression. Restaure les réglages modifiés, même en cas d’échec.',
  ].filter(Boolean).join(' ');
}
function consigneCommandeAgent(cfg, t, travail) {
  return ['Tu es le développeur local du poste Windows configuré (workflow $dev v' + VERSION + ', mains du poste). Demande ' + t.id + (t.demandeur ? ' du chat ' + t.demandeur : '') + ' : ' + t.objet + '.', '', lectureProfil, sessionHumainePoste, 'Règles absolues :',
    '- N’ouvre, ne consulte ni n’utilise aucun gestionnaire de mots de passe ; aucun secret, jeton ni mot de passe dans le retour.',
    consignePosteLocal(cfg),
    '- Préserve les fichiers existants. Si un retrait est autorisé, utilise la Corbeille.',
    '- Serveurs (alias SSH du poste) : lecture et actions demandées par la fiche ; une action irréversible (suppression de données, migration, déploiement) seulement si la fiche cite le GO du responsable, sinon arrête-toi et dis-le.',
    '- Pour chaque étape : commande exacte, code de sortie, sortie utile.', '', 'Fiche :', t.script, '', 'Livrables, dans ' + travail + ' :',
    '1. retour.md : 40 lignes au plus : commandes, codes de sortie, sorties utiles, conclusion.', 'Place les preuves à transmettre dans preuves/ et indique les autres chemins dans retour.md.', '2. resultat.json : {"resultat":"ok"} si la demande est remplie, {"resultat":"echec"} sinon, {"resultat":"environnement"} si c’est le poste ou un outil.', '', REGLE_LIGNE_ETAT].join('\n');
}
function travailCommande(cfg, t) {
  const racine = cfg.passerelle?.dossier_travail || path.join(cfg.etat, 'passerelle');
  return dossierEssai(path.join(racine, t.id), t);
}
export function executerCommandePoste(cfg, t) {
  const p = cfg.passerelle || {}; const travail = travailCommande(cfg, t); fs.mkdirSync(travail, { recursive: true }); const debut = Date.now(); const delai = delaiTache(cfg, t) * 1000; const duree = () => Math.round((Date.now() - debut) / 1000);
  if (t.mode === 'agent') {
    const r = router(cfg, { tache: 'dev', criticite: 'standard' }); const e = cfg.execution || {}; const sortie = path.join(travail, 'dernier-message.md');
    const [exe, ...args] = p.commande_test || [cfg.codexExecutable, 'exec', '--skip-git-repo-check', '-s', e.sandbox || 'workspace-write', '-c', 'approval_policy="' + (e.approvalPolicy || 'never') + '"', '-m', r.catalogue, '-C', travail, '-o', sortie];
    if (!exe) refuser('CODEX INTROUVABLE', 'codexExecutable manquant dans poste.local.json');
    const x = spawnSync(exe, args, { input: consigneCommandeAgent(cfg, t, travail), encoding: 'utf8', windowsHide: true, cwd: travail, timeout: delai });
    const dernier = fs.existsSync(sortie) ? fs.readFileSync(sortie, 'utf8') : (x.stdout || ''); const ret = fs.existsSync(path.join(travail, 'retour.md')) ? fs.readFileSync(path.join(travail, 'retour.md'), 'utf8') : dernier;
    let resultat = lireJson(path.join(travail, 'resultat.json'), {})?.resultat; if (!['ok', 'echec', 'environnement'].includes(resultat)) resultat = x.error ? 'environnement' : x.status === 0 ? 'ok' : 'environnement';
    return { resultat: x.error || x.signal ? 'environnement' : resultat, code: x.status, duree_s: duree(), modele: r.modele, sortie: ret, erreurs: x.error?.message || x.signal || '' };
  }
  let exe, args, input = null;
  if (t.shell === 'powershell') { const f = path.join(travail, 'script.ps1'); fs.writeFileSync(f, '\ufeff[Console]::OutputEncoding = [Text.Encoding]::UTF8' + '\r\n' + t.script); exe = p.powershell || 'powershell.exe'; args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f]; }
  else { const base = p.ssh_commande || ['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15']; exe = base[0]; args = [...base.slice(1), String(t.shell).slice(4), 'bash -s']; input = t.script; }
  const x = spawnSync(exe, args, { input, encoding: 'utf8', windowsHide: true, cwd: travail, timeout: delai, maxBuffer: 64 * 1024 * 1024 });
  return { resultat: x.error ? 'environnement' : x.status === 0 ? 'ok' : 'echec', code: x.status, duree_s: duree(), sortie: x.stdout || '', erreurs: (x.stderr || '') + (x.error ? '\n' + x.error.message : '') };
}
function transfererPreuvesAgent(cfg, travail, depot) {
  const erreurs = [];
  if (!fs.lstatSync(path.join(travail, 'preuves'), { throwIfNoEntry: false })) return erreurs;
  const racine = path.join(fs.realpathSync.native(travail), 'preuves');
  // Seul cet instantané temporaire, hors du dossier de la session, est remis au transport.
  const temporaire = fs.mkdtempSync(path.join(cfg.etat, 'envoi-preuves-'));
  const instantane = path.join(temporaire, 'preuves');
  const tampon = Buffer.allocUnsafe(65536);
  function collecter(source, cible) {
    const stat = fs.lstatSync(source, { bigint: true });
    const nom = path.relative(path.dirname(racine), source);
    if (stat.isSymbolicLink() || path.relative(source, fs.realpathSync.native(source)) || (stat.isFile() && stat.nlink > 1n)) {
      erreurs.push('Lien refusé : ' + nom);
      return;
    }
    if (stat.isDirectory()) {
      fs.mkdirSync(cible);
      for (const entree of fs.readdirSync(source)) collecter(path.join(source, entree), path.join(cible, entree));
      return;
    }
    if (source === racine || !stat.isFile()) {
      erreurs.push('Type de preuve refusé : ' + nom);
      return;
    }
    const fd = fs.openSync(source, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
    try {
      const lu = fs.fstatSync(fd, { bigint: true });
      if (!lu.isFile() || lu.dev !== stat.dev || lu.ino !== stat.ino || lu.nlink !== 1n || path.relative(source, fs.realpathSync.native(source))) {
        erreurs.push('Preuve modifiée pendant la collecte : ' + nom);
        return;
      }
      const sortie = fs.openSync(cible, 'wx');
      try {
        let n;
        while ((n = fs.readSync(fd, tampon)) > 0) fs.writeFileSync(sortie, tampon.subarray(0, n));
      } finally { fs.closeSync(sortie); }
    } finally { fs.closeSync(fd); }
  }
  try {
    collecter(racine, instantane);
    if (fs.existsSync(instantane)) {
      if (cfg.atelier_simule) {
        fs.cpSync(instantane, path.join(depot, 'preuves'), { recursive: true, filter: (_, cible) => {
          if (!fs.lstatSync(cible, { throwIfNoEntry: false })?.isSymbolicLink()) return true;
          erreurs.push('Lien refusé au dépôt : ' + path.relative(depot, cible));
          return false;
        } });
      } else {
        const copie = spawnSync('scp', ['-q', '-r', '-o', 'BatchMode=yes', instantane, cfg.ssh.atelier + ':' + depot + '/'], { windowsHide: true, timeout: 600000 });
        if (copie.status !== 0) erreurs.push('Transfert incomplet. Preuves conservées sur le poste dans ' + racine);
      }
    }
  } finally { fs.rmSync(temporaire, { recursive: true, force: true }); }
  return erreurs;
}
function publierSessionPoste(cfg, prise) {
  const t = prise.tache;
  const travail = prise.travail || travailCommande(cfg, t);
  const r = prise.resultat || { resultat: 'environnement', erreurs: 'Superviseur interrompu avant le rendu.' };
  if (!r.sortie) {
    const rapport = ['retour.md', 'dernier-message.md'].map((nom) => path.join(travail, nom)).find((f) => fs.existsSync(f));
    if (rapport) r.sortie = fs.readFileSync(rapport, 'utf8');
  }
  if (prise.depot) {
    try { r.erreurs = [r.erreurs, ...transfererPreuvesAgent(cfg, travail, prise.depot)].filter(Boolean).join('\n'); }
    catch (e) { r.erreurs = [r.erreurs, 'Transfert incomplet. ' + e.message].filter(Boolean).join('\n'); }
  }
  return appelAtelier(cfg, ['poste', 'rendre-commande', t.id, '--resultat-stdin'], JSON.stringify({ ...r, pris_le: t.pris_le }));
}
export function posteEcouter(cfg, { cycles = Infinity } = {}) {
  if (cfg.hote !== 'local') refuser('PASSERELLE SUR LE POSTE', 'pilote.mjs poste ecouter s’exécute sur le poste Windows', 6);
  const p = cfg.passerelle || {}; if (!p.actif || p.ecoute === false) return { action: 'aucune', raison: 'écoute inactive (passerelle.actif, passerelle.ecoute)' };
  fs.mkdirSync(cfg.etat, { recursive: true }); const v = path.join(cfg.etat, 'poste-ecoute.verrou'); const tenu = tenirVerrouVoie(v); if (tenu) return { action: 'aucune', raison: 'écoute déjà active (pid ' + tenu + ')' };
  let n = 0, echecs = 0, faites = 0; const poste = os.hostname(); const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  try {
    const suivi = path.join(cfg.etat, 'poste-commande-en-cours.json');
    let active = lireJson(suivi, null);
    while (n++ < cycles) {
      if (!active) {
        let r; try { r = appelAtelier(cfg, ['poste', 'attendre-commande', '--poste', poste, '--duree', String(p.ecoute_duree_s || 80)], undefined, 150000); echecs = 0; }
        catch (e) { if (++echecs >= (p.ecoute_echecs_max || 10)) return { action: 'arret', raison: 'atelier injoignable ' + echecs + ' fois de suite : ' + e.message, faites }; pause(p.ecoute_pause_ms ?? 30000); continue; }
        if (!r.tache) continue;
        if (r.tache.mode === 'agent') {
          // Avant le lancement, enregistrer uniquement l'identité et les chemins nécessaires à la reprise.
          const { id, mode, essais_env, pris_le } = r.tache;
          active = { tache: { id, mode, essais_env, pris_le }, depot: r.depot, travail: travailCommande(cfg, r.tache) };
          ecrireJson(suivi, active);
        }
        let x; try { x = executerCommandePoste(cfg, r.tache); } catch (e) { x = { resultat: 'environnement', code: null, sortie: '', erreurs: e.message }; }
        if (!active) {
          try { appelAtelier(cfg, ['poste', 'rendre-commande', r.tache.id, '--resultat-stdin'], JSON.stringify({ ...x, pris_le: r.tache.pris_le })); faites++; } catch {}
          continue;
        }
        active.resultat = x;
        ecrireJson(suivi, active);
      }
      try { publierSessionPoste(cfg, active); }
      catch (e) { return { action: 'rendu en attente', raison: e.message, faites }; }
      ecrireJson(suivi, null);
      active = null;
      faites++;
    }
    return { action: 'cycles', faites };
  } finally { fs.rmSync(v, { force: true }); }
}
export function posteFile(cfg) {
  if (cfg.hote === 'local' && (cfg.registre_distant || cfg.atelier_simule)) return appelAtelier(cfg, ['poste', 'file']);
  const tout = lireTaches(cfg); const l = tout.filter((t) => t.type !== 'commande'); const vu = lireJson(dossierPoste(cfg, 'vu.json'), null); const n = (s) => l.filter((t) => t.statut === s);
  const cm = tout.filter((t) => t.type === 'commande'); const commandes = { en_file: cm.filter((t) => t.statut === 'en_file').map((t) => t.id + ' : ' + t.objet), en_cours: cm.filter((t) => t.statut === 'en_cours').map((t) => t.id + ' : ' + t.objet + ' depuis ' + t.pris_le), rendues_24h: cm.filter((t) => t.statut === 'rendu' && Date.now() - Date.parse(t.rendu_le) < 86400000).length, ecoute: posteConnecte(cfg) }; // v2.19
  return { commandes, en_file: n('en_file').map((t) => t.issue + ' (' + t.campagne + ')'), en_cours: n('en_cours').map((t) => t.issue + ' depuis ' + t.pris_le), bloquees: n('bloque').map((t) => t.issue), retirees: n('retiree').map((t) => t.issue + ' : ' + t.motif), rendues_24h: l.filter((t) => t.statut === 'rendu' && Date.now() - Date.parse(t.rendu_le) < 86400000).map((t) => t.issue + ' : ' + t.resultat), poste_vu_le: vu?.le || null };
}
function consignePoste(cfg, t, travail, imprimantePdf = false) {
  return ['Tu es la session de la passerelle poste du workflow $dev v' + VERSION + ', sur le poste Windows configuré. Tâche ' + t.id + ' : ' + t.issue + ' (campagne ' + t.campagne + ', projet ' + t.projet + ').', '', lectureProfil, sessionHumainePoste, 'Règles absolues :',
    '- N’ouvre, ne consulte ni n’utilise aucun gestionnaire de mots de passe. Aucun secret, jeton, DSN, mot de passe ni donnée personnelle dans les journaux, le retour ou les preuves : uniquement les données synthétiques des dispositifs.',
    '- Aucune base partagée, aucun serveur cible, aucun déploiement, aucune fusion, aucune clôture d’issue, aucune écriture dans Linear.',
    consignePosteLocal(cfg),
    '- Préserve les fichiers existants. Si un retrait est autorisé, utilise la Corbeille.',
    '- Réglages Windows permis pour cette tâche, toujours restaurés à la fin même en cas d’échec (try/finally), valeur d’origine notée dans le retour : ' + (t.reglages?.length ? t.reglages.join(' ; ') : 'aucun') + '.',
    cfg.passerelle?.imprimante_pdf === true ? (imprimantePdf === 'voie' ? 'Le réglage par défaut appartient à la relève principale. Pour un test autorisé, désigne explicitement « ' + IMPRIMANTE_PDF + ' ».' : imprimantePdf ? 'Pour le test autorisé, la passerelle a déjà mis « ' + IMPRIMANTE_PDF + ' » par défaut et la restaurera.' : 'La cible PDF configurée est indisponible. Suspends le test d’impression.') : '',
    '- Pour chaque étape : commande exacte, code de sortie, chemin du journal. Une étape en échec : arrête-toi, ne contourne pas le dispositif.', '', 'Fiche de la tâche :', t.fiche, '', 'Livrables, dans ' + travail + ' :',
    '1. preuves\\ : journaux, matrice (JSON, une ligne par critère : ok, non_applicable justifié ou echec), commandes.jsonl.',
    '2. retour.md : 15 lignes au plus : issue, SHA testé, versions des outils, codes de sortie, chemin des preuves, anomalies, verdict proposé (prêt pour clôture, ou bloqué avec la cause), réglages modifiés et restaurés.',
    '3. resultat.json : {"resultat":"ok"} si tous les critères sont ok ou non applicables justifiés ; {"resultat":"echec"} si le code de la branche est en cause ; {"resultat":"environnement"} si c’est le poste ou un outil (non compté comme essai).', '',
    REGLE_LIGNE_ETAT + ' Ici, ta tâche est finie quand tu écris cette ligne : ✅ TERMINÉ si le résultat est ok, ⛔ BLOQUÉ si c’est echec ou environnement (avec la cause en une phrase), et « Toi : rien » : c’est l’orchestrateur de la campagne qui relit le retour et décide de la clôture.'].join('\n');
}
function executerTachePoste(cfg, t, travail, imprimantePdf = false) {
  const r = router(cfg, { tache: 'tests', criticite: t.criticite || 'standard' }); const sortie = path.join(travail, 'dernier-message.md'); const e = cfg.execution || {}; const test = cfg.passerelle?.commande_test;
  const [exe, ...args] = test || [cfg.codexExecutable, 'exec', '--skip-git-repo-check', '-s', e.sandbox || 'workspace-write', '-c', 'approval_policy="' + (e.approvalPolicy || 'never') + '"', '-m', r.catalogue, '-C', travail, '-o', sortie];
  if (!exe) refuser('CODEX INTROUVABLE', 'codexExecutable manquant dans poste.local.json');
  const x = spawnSync(exe, args, { input: consignePoste(cfg, t, travail, imprimantePdf), encoding: 'utf8', stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true, cwd: travail, timeout: (cfg.passerelle?.delai_max_min || 180) * 60000, env: { ...process.env, PASSERELLE_TRAVAIL: travail } });
  return { code: x.status, modele: r.modele, dernier: fs.existsSync(sortie) ? fs.readFileSync(sortie, 'utf8') : (x.stdout || '') };
}
// v2.12 : voies de relève supplémentaires quand la relève principale est occupée, selon la RAM libre et le CPU du poste.
export function voiesPoste(cfg) { const p = cfg.passerelle || {}; return { max: Math.max(1, Number(p.voies_max ?? 3)), ram_min: Number(p.ram_libre_min_gio ?? 4), cpu_max: Number(p.cpu_max_pct ?? 60) }; }
export function mesurerPoste(cfg) {
  const t = cfg.passerelle?.ressources_test; if (t) return { ram_libre_gio: t.ram_libre_gio, cpu_pct: t.cpu_pct };
  const tot = () => os.cpus().reduce((s, c) => { const x = c.times; s.idle += x.idle; s.all += x.user + x.nice + x.sys + x.idle + x.irq; return s; }, { idle: 0, all: 0 });
  const a = tot(); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000); const b = tot(); const all = b.all - a.all;
  return { ram_libre_gio: Math.round(os.freemem() / 2 ** 30 * 10) / 10, cpu_pct: all > 0 ? Math.round((1 - (b.idle - a.idle) / all) * 100) : 0 };
}
function tenirVerrouVoie(f) { // null : la voie est à ce processus ; sinon le pid vivant qui la tient
  try { const fd = fs.openSync(f, 'wx'); fs.writeSync(fd, String(process.pid)); fs.closeSync(fd); return null; }
  catch (e) { if (e.code !== 'EEXIST') throw e; const pid = Number(fs.readFileSync(f, 'utf8')); let vivant = false; try { process.kill(pid, 0); vivant = pid !== process.pid; } catch {} if (vivant) return pid; fs.writeFileSync(f, String(process.pid)); return null; }
}
// ---------- v2.16 : archivage automatique des chats du poste par la passerelle (app-server local) ----------
export function clientAppServerLocal(cfg) {
  const exe = cfg.codexExecutable; if (!exe || !fs.existsSync(exe)) throw new Error('codexExecutable introuvable');
  const p = spawn(exe, ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  let buf = '', n = 0; const att = new Map();
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); if (m.id != null && att.has(m.id)) { att.get(m.id)(m); att.delete(m.id); } } catch {} } });
  const appel = (method, params) => new Promise((res, rej) => { const k = ++n; att.set(k, (m) => (m.error ? rej(new Error(m.error.message || JSON.stringify(m.error))) : res(m.result))); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: k, method, params }) + '\n'); setTimeout(() => { if (att.has(k)) { att.delete(k); rej(new Error('délai dépassé : ' + method)); } }, 20000); });
  const pret = appel('initialize', { clientInfo: { name: 'pilote-passerelle', title: 'pilote', version: VERSION } }).then(() => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'initialized' }) + '\n'));
  return { call: async (m, x) => { await pret; return appel(m, x && x.model && ['thread/start', 'thread/resume', 'turn/start'].includes(m) ? { ...x, model: modeleEffectif(cfg, x.model) } : x); }, fermer: () => { try { p.kill(); } catch {} } };
}
export async function archiverChatsPoste(cfg, { client = null, maintenant = Date.now(), appliquer = true } = {}) {
  const h = cfg.chats?.archive_apres_heures ?? 1, inactif = cfg.chats?.inactif_archive_heures ?? 48; const c = client || clientAppServerLocal(cfg); const res = [];
  const suivis = lireRegistreChats(cfg); const protections=chatsProteges(cfg,suivis);
  const actifs = new Set(listerCampagnes(cfg).filter((x) => x.statut !== 'close').flatMap((x) => [x.chat, x.voie_recette?.chat]));
  try {
    let cur = null; const fils = [];
    for (let k = 0; k < 10; k++) { const r = await c.call('thread/list', { limit: 50, ...(cur ? { cursor: cur } : {}) }); fils.push(...(r?.data || [])); cur = r?.nextCursor; if (!cur) break; }
    for (const t of fils) {
      const x = suivis[t.id];
      if (protections.has(t.id) || !Object.hasOwn(suivis, t.id) || (x.hote && x.hote !== cfg.hote) || ['AIDE', 'PROMPT', 'ARCHI'].includes(x.role) ||
        ['archive', 'a_creer', 'attente_go'].includes(x.statut) || relaisSuspendu(suivis, t.id) || actifs.has(t.id) || t.status?.type === 'active') continue;
      const titre = x.prive ? x.titre : String(t.name || x.titre || '');
      const age = (maintenant - Number(t.updatedAt || 0) * 1000) / 3600000;
      const motif = (x.statut === 'clos' || /✅\s*$/u.test(titre)) && age >= h ? 'terminé depuis ' + Math.floor(age) + ' h' : (!/⏸/u.test(titre) && age >= inactif ? 'inactif depuis ' + Math.floor(age) + ' h' : null);
      if (!motif) continue;
      if (!appliquer) { res.push({ chat: t.id, titre, action: 'a_archiver', motif }); continue; }
      try { await c.call('thread/archive', { threadId: t.id });
        inscrireChat(cfg, { chat_id: t.id, statut: 'archive', archive_le: new Date(maintenant).toISOString(), action: 'archivé sur le poste' });
        res.push({ chat: t.id, titre, action: 'archive', motif }); } catch (e) { res.push({ chat: t.id, titre, action: 'archivage impossible', erreur: x.prive ? 'archivage impossible' : e.message }); }
    }
  } finally { if (!client) c.fermer(); }
  return res;
}
export async function archiverChatsPosteSiDu(cfg, maintenant = Date.now(), client = null) {
  if (cfg.passerelle?.archivage_chats !== true || cfg.passerelle?.commande_test) return null;
  const f = path.join(cfg.etat, 'archivage-chats-poste.json'); const der = lireJson(f, {});
  if (der.le && maintenant - Date.parse(der.le) < 3600000) return null;
  let r; try { r = await archiverChatsPoste(cfg, { maintenant, client }); } catch (e) { r = [{ action: 'archivage impossible', erreur: e.message }]; }
  ecrireJson(f, { le: new Date(maintenant).toISOString(), archives: r.filter((x) => x.action === 'archive').map((x) => x.titre), erreurs: r.filter((x) => x.action !== 'archive').length }); return r;
}

// Sur le poste : relève une tâche de la file d'atelier (tâche planifiée pilote-poste-passerelle). Voie 1 : relève principale, seule à régler
// l'imprimante et la veille ; voies 2 et suivantes (v2.12) : ouvertes seulement si la voie 1 est occupée et que la RAM et le CPU le permettent.
export function posteRelever(cfg) {
  if (cfg.hote !== 'local') refuser('PASSERELLE SUR LE POSTE', 'pilote.mjs poste relever s’exécute sur le poste Windows', 6);
  const p = cfg.passerelle || {}; if (!p.actif) return { action: 'aucune', raison: 'passerelle inactive (poste.local.json : passerelle.actif)' };
  if (cfg.garde_disque_gio) { try { const s = fs.statfsSync(cfg.etat); if (s.bavail * s.bsize / 2 ** 30 < cfg.garde_disque_gio) return { action: 'aucune', raison: 'volume de ' + cfg.etat + ' sous la garde de ' + cfg.garde_disque_gio + ' Gio' }; } catch {} }
  fs.mkdirSync(cfg.etat, { recursive: true }); const fv = (n) => path.join(cfg.etat, n === 1 ? 'poste-releve.verrou' : 'poste-releve-' + n + '.verrou');
  const V = voiesPoste(cfg); let voie = 1; const occupee = tenirVerrouVoie(fv(1));
  if (occupee) {
    if (V.max < 2) return { action: 'aucune', raison: 'relève déjà en cours (pid ' + occupee + ')' };
    const m = mesurerPoste(cfg);
    if (m.ram_libre_gio < V.ram_min || m.cpu_pct > V.cpu_max) return { action: 'aucune', raison: 'relève principale en cours (pid ' + occupee + ') ; pas de voie supplémentaire : RAM libre ' + m.ram_libre_gio + ' Gio (minimum ' + V.ram_min + '), CPU ' + m.cpu_pct + ' % (maximum ' + V.cpu_max + ')', ressources: m };
    voie = 0; for (let n = 2; n <= V.max && !voie; n++) if (!tenirVerrouVoie(fv(n))) voie = n;
    if (!voie) return { action: 'aucune', raison: 'les ' + V.max + ' voies de relève sont occupées', ressources: m };
  }
  const vl = fv(voie); const principale = voie === 1;
  try {
    const r = appelAtelier(cfg, ['poste', 'prendre', '--poste', os.hostname() + (principale ? '' : '-voie' + voie)]);
    const veille = principale ? garderEveilSecteur(cfg, (r.en_cours ?? (r.tache ? 1 : 0)) + (r.en_file || 0)) : { action: 'rien', raison: 'voie ' + voie + ' : veille réglée par la relève principale' }; // v2.8 : poste éveillé sur secteur tant que la file n'est pas vide
    if (!r.tache) return { action: 'aucune', voie, raison: 'file vide', expirees: r.expirees, veille };
    const t = r.tache; const travail = path.join(p.dossier_travail || path.join(cfg.etat, 'passerelle'), t.id); fs.mkdirSync(path.join(travail, 'preuves'), { recursive: true });
    if (!p.commande_test) { try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {} }
    const eveil = maintenirEveille(cfg); const imp = principale ? basculerImprimante(cfg) : { active: false, note: null, restaurer: () => null }; let x;
    try { x = executerTachePoste(cfg, t, travail, principale ? imp.active : 'voie'); } finally { imp.restaurer(); eveil.relacher(); }
    let resultat = lireJson(path.join(travail, 'resultat.json'), {})?.resultat; if (!['ok', 'echec', 'environnement'].includes(resultat)) resultat = 'environnement';
    const retour = (fs.existsSync(path.join(travail, 'retour.md')) ? fs.readFileSync(path.join(travail, 'retour.md'), 'utf8') : 'Aucun retour écrit par la session (code ' + x.code + ') : compté comme échec d’environnement.') + (imp.note ? '\n- ' + imp.note + ' (passerelle)' : '');
    const ligne = lireLigneEtat(x.dernier)?.ligne || null;
    let preuves = false;
    if (cfg.atelier_simule) { fs.cpSync(path.join(travail, 'preuves'), path.join(r.depot, 'preuves'), { recursive: true }); preuves = true; }
    else { const s = spawnSync('scp', ['-q', '-r', '-o', 'BatchMode=yes', path.join(travail, 'preuves'), cfg.ssh.atelier + ':' + r.depot + '/'], { encoding: 'utf8', windowsHide: true, timeout: 600000 }); preuves = s.status === 0; }
    const rendu = appelAtelier(cfg, ['poste', 'rendre', t.id, '--resultat', resultat, '--retour-stdin', ...(ligne ? ['--ligne', ligne] : [])], retour + (preuves ? '' : '\n⚠ Preuves non déposées sur atelier : elles restent sur le poste dans ' + travail));
    return { action: 'tache', voie, veille, tache: t.id, issue: t.issue, modele: x.modele, code: x.code, resultat, preuves_deposees: preuves, travail, ligne, essai: rendu.essai, imprimante: imp.note, ...(rendu.echecs_environnement ? { echecs_environnement: rendu.echecs_environnement } : {}) };
  } finally { fs.rmSync(vl, { force: true }); }
}
export function posteInstaller(cfg) {
  if (process.platform !== 'win32' || cfg.hote !== 'local') refuser('PASSERELLE SUR LE POSTE', 'l’installation de la tâche planifiée se fait sur le poste Windows', 6);
  const nom = 'pilote-poste-passerelle'; const min = cfg.passerelle?.intervalle_min || 10; const pilote = cfg.pilote || path.join(RACINE, 'scripts', 'pilote.mjs');
  const ps = ["$ErrorActionPreference = 'Stop'",
    "$a = New-ScheduledTaskAction -Execute 'C:\\Windows\\System32\\conhost.exe' -Argument '--headless \"" + process.execPath + "\" \"" + pilote + "\" poste relever'",
    "$t1 = New-ScheduledTaskTrigger -AtLogOn -User ($env:USERDOMAIN + '\\' + $env:USERNAME)",
    "$t2 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes " + min + ")",
    "$cl = Get-CimClass -Namespace ROOT\\Microsoft\\Windows\\TaskScheduler -ClassName MSFT_TaskSessionStateChangeTrigger",
    "$t3 = New-CimInstance -CimClass $cl -ClientOnly; $t3.StateChange = 8; $t3.UserId = ($env:USERDOMAIN + '\\' + $env:USERNAME); $t3.Enabled = $true",
    "$s = New-ScheduledTaskSettingsSet -Hidden -MultipleInstances Parallel -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes " + ((cfg.passerelle?.delai_max_min || 180) + 15) + ")",
    "Register-ScheduledTask -TaskName '" + nom + "' -Action $a -Trigger @($t1, $t2, $t3) -Settings $s -Description 'Passerelle poste du workflow $dev : relève la file des tests Windows sur atelier' -Force | Out-Null",
    "(Get-ScheduledTask -TaskName '" + nom + "').State"].join('; ');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', ps], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  if (r.status !== 0) refuser('TÂCHE NON INSTALLÉE', ((r.stderr || '') + (r.stdout || '')).trim().slice(0, 400));
  const nomE = 'pilote-poste-ecoute'; const psE = ps.replace("poste relever'", "poste ecouter'").replace('-MultipleInstances Parallel', '-MultipleInstances IgnoreNew').replace(/-ExecutionTimeLimit \(New-TimeSpan -Minutes \d+\)/, '-ExecutionTimeLimit ([TimeSpan]::Zero)').split("'" + nom + "'").join("'" + nomE + "'").replace('relève la file des tests Windows sur atelier', 'écoute les commandes demandées par atelier (v2.19)'); // v2.19
  const rE = spawnSync('powershell.exe', ['-NoProfile', '-Command', psE], { encoding: 'utf8', windowsHide: true, timeout: 60000 }); if (rE.status !== 0) refuser('TÂCHE NON INSTALLÉE', nomE + ' : ' + ((rE.stderr || '') + (rE.stdout || '')).trim().slice(0, 400));
  return { ecoute: { tache: nomE, etat: rE.stdout.trim(), commande: 'node ' + pilote + ' poste ecouter' }, tache: nom, etat: r.stdout.trim(), declencheurs: ['ouverture de session', 'déverrouillage', 'toutes les ' + min + ' min'], commande: 'node ' + pilote + ' poste relever' };
}
// Tableau des chats : dernière ligne d'état de chaque chat (registres des deux hôtes, plus les chats locaux fournis).
export function chatsEtat(cfg, { chats = [], local = false } = {}) {
  const sans = 'pas encore de ligne d’état'; const fournis = Object.fromEntries(chats.map((c) => [c.id, c])); const lignes = []; const vus = new Set();
  if (cfg.registre_distant && !local) { try { lignes.push(...appelAtelier(cfg, ['etat', 'chats', '--local']).tableau); } catch (e) { lignes.push('atelier injoignable : ' + e.message); } }
  const suivis = lireRegistreChats(cfg);
  for (const c of listerCampagnes(cfg).filter((x) => x.chat && x.statut !== 'close')) {
    if (suivis[c.chat]?.prive) continue;
    vus.add(c.chat); lignes.push(titreCampagne(c).titre + ' — ' + ligneEtat(cfg, c.id).ligne);
  }
  for (const [id, x] of Object.entries(suivis)) {
    if (vus.has(id) || ['archive', 'a_creer'].includes(x.statut) || id.startsWith('a_creer')) continue;
    const fourni = fournis[id]; const f = fourni?.hote && x.hote && fourni.hote !== x.hote ? null : fourni; const l = lireLigneEtat(f?.dernier_message);
    if (estAccueil(x)) {
      const etat = etatAccueil(l?.ligne) || x;
      const intervention = etat.action_requise && etat.etat_ligne !== 'À TOI' ? ' · Intervention requise' : '';
      lignes.push(TITRE_ACCUEIL + ' — ' + (etat.derniere_ligne || x.statut || sans) + intervention);
    } else if (x.prive || x.role === 'AIDE') lignes.push(x.titre + ' — ' + (l?.etat || x.etat_ligne || x.statut));
    else lignes.push((f?.titre || x.titre) + ' — ' + (l?.ligne || x.derniere_ligne || sans));
  }
  return { chats: lignes.length, tableau: lignes };
}

// Réveil : lit la ligne d'état du dernier message d'un chat, met à jour le registre et le suffixe du titre.
async function suivreLigne(cfg, s, chat, info, lu) {
  const tour = (lu?.thread?.turns || []).at(-1); const msg = (tour?.items || []).filter((i) => i.type === 'agentMessage').at(-1)?.text; if (!msg) return null;
  const nouveauTour = info.prive && typeof tour.id === 'string' && tour.id !== info.dernier_tour;
  const activite = nouveauTour ? { dernier_tour: tour.id, derniere_activite: new Date().toISOString() } : {};
  if (info.prive && lu.thread?.name && lu.thread.name !== info.titre) {
    await s.call('thread/name/set', { threadId: chat, name: info.titre }).catch(() => {});
  }
  const l = lireLigneEtat(msg);
  if (!l) { if (!info.ligne_absente || nouveauTour) inscrireChat(cfg, { chat_id: chat, ...activite, ligne_absente: true, action: 'dernier message sans ligne d’état' }); return null; }
  const accueil = estAccueil(info) ? etatAccueil(l.ligne) : null;
  const suivi = accueil || (info.prive || info.role === 'AIDE'
    ? { etat_ligne: l.etat, derniere_ligne: l.etat }
    : { derniere_ligne: l.ligne });
  if (nouveauTour || info.derniere_ligne !== suivi.derniere_ligne || (accueil && accueil.action_requise !== info.action_requise) || info.ligne_absente) {
    inscrireChat(cfg, { chat_id: chat, ...activite, ...suivi, derniere_ligne_le: new Date().toISOString(), ligne_absente: false,
      ...(['archive', 'a_creer'].includes(info.statut) ? {} : { statut: l.statut }), action: 'ligne d’état : ' + l.etat });
  }
  if (!info.prive && info.role && info.objet && !['AUTO', 'SUP', 'MS', 'AIDE', 'PROMPT', 'ARCHI'].includes(info.role)) { const standard = titre(info.role, info.projet || 'general', info.objet, l.suffixe, info.campagne).titre; const voulu = ['CADRE','DEV'].includes(info.role)?actualiserSuffixe(lu?.thread?.name,standard,l.suffixe):standard; if (lu?.thread?.name && lu.thread.name !== voulu) await s.call('thread/name/set', { threadId: chat, name: voulu }).catch(() => {}); }
  return accueil || l;
}
export function signalementsPoste(cfg, c) {
  const l = issues(c); const out = []; const vu = lireJson(path.join(cfg.etat, 'poste', 'vu.json'), null); const enFile = l.filter((i) => i.poste === 'en_file');
  if (enFile.length && !lireTaches(cfg).some((t) => t.statut === 'en_cours') && (!vu || Date.now() - Date.parse(vu.le) > 86400000)) out.push('poste Windows non vu depuis ' + (vu ? Math.round((Date.now() - Date.parse(vu.le)) / 3600000) + ' h' : 'sa mise en service') + ' : ' + enFile.length + ' tâche(s) en file (' + enFile.map((i) => i.linear_id).join(', ') + ')');
  for (const i of l.filter((x) => aDebloquerPoste(cfg, x))) out.push('poste à débloquer par le responsable : ' + i.linear_id + ' (' + i.poste_env_echecs + ' échecs d’environnement : ' + (i.poste_env_cause || 'voir le retour') + ')');
  for (const i of l.filter((x) => x.poste === 'retour' && x.poste_resultat === 'environnement')) out.push('poste : ' + i.linear_id + ' en échec d’environnement (non compté comme essai)');
  return out;
}

// ---------- v2.5.4 : imprimante PDF automatique, plafond des échecs d'environnement, rendu hors file, garde CPU ----------
export const IMPRIMANTE_PDF = 'Microsoft Print to PDF';
function imprimanteOps(cfg) {
  const sim = cfg.passerelle?.imprimante_simulee;
  if (sim) return { lire: () => lireJson(sim, {}).defaut || null, existe: (n) => (lireJson(sim, {}).liste || []).includes(n), definir: (n) => { const e = lireJson(sim, {}); e.defaut = n; e.historique = [...(e.historique || []), n]; ecrireJson(sim, e); return true; } };
  if (process.platform !== 'win32') return null;
  const ps = (c) => (spawnSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8', windowsHide: true, timeout: 60000 }).stdout || '').trim();
  const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  return { lire: () => ps('(Get-CimInstance Win32_Printer | Where-Object Default | Select-Object -First 1).Name') || null,
    existe: (n) => ps('(Get-CimInstance Win32_Printer | Where-Object Name -eq ' + q(n) + ' | Measure-Object).Count') === '1',
    definir: (n) => ps('$p = Get-CimInstance Win32_Printer | Where-Object Name -eq ' + q(n) + '; if ($p) { (Invoke-CimMethod -InputObject $p -MethodName SetDefaultPrinter).ReturnValue } else { 1 }') === '0' };
}
// Bascule l'imprimante par défaut sur « Microsoft Print to PDF » le temps d'une tâche de la passerelle (AGENTS.md : tests d'impression), puis la restaure.
export function basculerImprimante(cfg) {
  const etat = { note: null, restauree: null, active: false, restaurer: () => null };
  if (cfg.passerelle?.imprimante_pdf !== true) return etat;
  const ops = imprimanteOps(cfg); if (!ops) return etat;
  let avant = null; try { avant = ops.lire(); } catch {}
  if (!avant) { etat.note = 'Imprimante par défaut inconnue, bascule impossible à restaurer.'; return etat; }
  if (!ops.existe(IMPRIMANTE_PDF)) { etat.note = 'Imprimante : « ' + IMPRIMANTE_PDF + ' » absente du poste, défaut inchangé (prérequis manquant).'; return etat; }
  if (avant === IMPRIMANTE_PDF) { etat.note = 'Imprimante : « ' + IMPRIMANTE_PDF + ' » était déjà l’imprimante par défaut.'; etat.active = true; return etat; }
  if (!ops.definir(IMPRIMANTE_PDF)) { etat.note = 'Imprimante : bascule vers « ' + IMPRIMANTE_PDF + ' » refusée par Windows, défaut inchangé.'; return etat; }
  etat.active = true;
  etat.restaurer = () => { let ok = false; try { ok = !!avant && ops.definir(avant) && ops.lire() === avant; } catch {} etat.restauree = ok; etat.note = 'Imprimante : « ' + avant + ' » → « ' + IMPRIMANTE_PDF + ' » le temps de la tâche, restaurée : ' + (ok ? 'oui' : 'NON, à vérifier sur le poste') + '.'; return ok; };
  return etat;
}
const maxEchecsEnv = (cfg) => cfg.passerelle?.max_echecs_env ?? 2;
export const aDebloquerPoste = (cfg, i) => cfg.workflow_autonome !== true && (i.poste_env_echecs || 0) >= maxEchecsEnv(cfg) && !auPoste(i) && i.statut !== 'close';
function causeRetour(texte) { const l = String(texte || '').split(/\r?\n/).map((x) => x.replace(/^[-*#\s]+/, '').trim()).filter(Boolean); return (l.find((x) => /verdict|anomalie|cause/i.test(x)) || l[0] || 'voir le retour').slice(0, 180); }
function compterEchecEnv(cfg, t, cause) { let n = 0; try { modifierCampagne(cfg, t.campagne, (c) => { const i = trouverIssue(c, t.issue); i.poste_env_echecs = (i.poste_env_echecs || 0) + 1; i.poste_env_cause = cause; n = i.poste_env_echecs; }); } catch {} return n; }
// Rendu d'un résultat produit hors passerelle (chat manuel du poste) : rattache ou crée la tâche, sans changer l'état de l'issue.
export function postePreparerRendu(cfg, { issue = null, campagne = null, tache = null } = {}) {
  const depotDe = (id) => { const d = dossierPoste(cfg, 'retours', id); fs.mkdirSync(d, { recursive: true }); return d; };
  if (tache) { const t = lireJson(dossierPoste(cfg, 'file', tache + '.json'), null); if (!t) refuser('TÂCHE INCONNUE', tache); return { tache: t.id, depot: depotDe(t.id), cree: false }; }
  if (!issue || !campagne) refuser('ISSUE ABSENTE', 'usage : pilote.mjs poste rendre --issue <ID> --campagne <nom> --resultat <r> --retour-stdin [--preuves <dossier>]');
  const viv = lireTaches(cfg).find((t) => t.campagne === campagne && t.issue === issue && ['en_file', 'en_cours'].includes(t.statut));
  if (viv) return { tache: viv.id, depot: depotDe(viv.id), cree: false };
  const c = lireCampagne(cfg, campagne); const i = trouverIssue(c, issue); const le = new Date().toISOString();
  const t = { id: 'P' + Date.now().toString(36) + '-' + issue, campagne, issue, projet: i.projet || c.projet, criticite: i.criticite || 'standard', priorite: 5, reglages: [], fiche: 'Résultat produit hors passerelle (chat du poste), rendu par poste rendre --issue.', statut: 'en_cours', hors_passerelle: true, depose_le: le, pris_le: le, poste: 'hors passerelle', essais_env: 0, historique: [{ le, action: 'créée pour un rendu hors passerelle' }] };
  verrou(cfg, () => ecrireTache(cfg, t));
  return { tache: t.id, depot: depotDe(t.id), cree: true };
}
// Garde CPU à l'admission : attente CPU moyenne sur 60 s (PSI Linux) ; absente sous Windows.
export function pressionCpu(cfg) {
  const f = cfg.admission?.pression_cpu_fichier || ['/sys/fs/cgroup/cpu.pressure', '/proc/pressure/cpu'].find((x) => fs.existsSync(x));
  if (!f || !fs.existsSync(f)) return null; const m = fs.readFileSync(f, 'utf8').match(/^some .*avg60=([\d.]+)/m); return m ? Number(m[1]) : null;
}
// v3.6.6 : garde mémoire. Sous admission.garde_ram_admission_gio, aucune admission ni relance d'orchestrateur.
export function memoireLibreGio() { try { const m = fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/); if (m) return Number(m[1]) / 1048576; } catch {} return os.freemem() / 2 ** 30; }
export function memoireBasse(cfg) { const g = cfg.admission?.garde_ram_admission_gio; if (!g) return null; const libre = cfg.admission?.memoire_libre_test ?? memoireLibreGio(); return libre < g ? Math.round(libre * 10) / 10 : null; }
export const HORS_CAMPAGNE = 'hors-campagne';
export function regleCharge(P, nom) { return 'Exception obligatoire, ressources de l’hôte (v3.6.6) : chaque commande lourde (dotnet build ou dotnet test, pnpm build, test ou typecheck d’un dépôt entier, Storybook, Playwright ou navigateur de recette) passe par node ' + P + ' lourde ' + nom + ' --issue <ID> -- <commande>, qui attend une place libre et assez de mémoire. Compile .NET sans serveur de compilation (-p:UseSharedCompilation=false). Un seul Storybook et un seul navigateur par issue ; arrête tes serveurs de test à la fin de chaque recette. '; }
export function gardeCpu(cfg, i) {
  if (i && i.statut !== 'en_attente') return null; const g = cfg.admission?.garde_cpu_pct ?? 40; const p = pressionCpu(cfg);
  if (p !== null && p > g) refuser('ADMISSION DIFFÉRÉE', 'attente CPU de ' + p + ' % sur 60 s, au-dessus de la garde de ' + g + ' % : admission reportée au prochain réveil', 5);
  const mb = memoireBasse(cfg); if (mb !== null) refuser('ADMISSION DIFFÉRÉE', 'mémoire disponible ' + mb + ' Gio, sous la garde de ' + cfg.admission.garde_ram_admission_gio + ' Gio : admission reportée au prochain réveil', 5);
  return p;
}

// ---------- CLI ----------
function options(argv) { const o = { _: [] }; for (let k = 0; k < argv.length; k++) { const a = argv[k]; if (a === '--prive' || a === '--tout') { o[a.slice(2)] = true; continue; } if (a.startsWith('--')) { const n = a.slice(2); const v = argv[k + 1] && !argv[k + 1].startsWith('--') ? argv[++k] : true; o[n] = v; } else o._.push(a); } return o; }
// v2.7 : une commande visant une issue transférée (scission) est rejouée sur la campagne sœur.
export function executer(argv, cfg = null) { try { return executerBrut(argv, cfg); } catch (e) { if (e instanceof Refus && e.titre === 'ISSUE TRANSFÉRÉE' && e.de && e.vers && argv.includes(e.de)) return executerBrut(argv.map((x) => x === e.de ? e.vers : x), cfg); throw e; } }
const COMMANDES_LANCEUR_SEUL = ['discuter', 'discute', 'discussion', 'cadrage', 'prototype', 'issue', 'iteration', 'milestone', 'cloture', 'cadrage-court', 'finaliser', 'projet', 'evolution']; // archi a sa propre sous-commande (archi enregistrer) // v2.19.1 : « lancer » oublié par un chat lanceur
// Le contrôleur associe chaque effet à une mission approuvée hors du message de l’agent.
export function effet412(cfg,projet,operation,action,version){
  const c=cfg.coordination412
  if(!c||c.mode==='observation'||(Array.isArray(c.projets)&&!c.projets.includes(projet)))return
  const p=c.operations?.[operation]
  if(!projet||!operation||!p?.id)refuser('COORDINATION','Identité de l’opération requise')
  if(c.mode!=='actif'||!p||p.projet!==projet||p.action!==action||!p.dossier||
    version&&p.version!==version)refuser('COORDINATION','Droit correspondant requis pour '+operation)
  const appel=(op,donnees)=>cfg.hote==='local'&&cfg.registre_distant?
    coordinationDistante(cfg,p.dossier,op,donnees):coordination(cfg,p.dossier,op,donnees,apiCoordination())
  const recu=appel('reserver',p)
  if(recu?.etat!=='reserve')refuser('COORDINATION',recu?.etat||'Admission à vérifier')
  const prise=appel('engager',{...p,jeton:recu.jeton})
  if(prise?.etat!=='engage')refuser('COORDINATION','Admission non confirmée')
  return prise
}
export function apiActualisation(){
  return {...apiCoordination(),campagnes:listerCampagnes,issues,version:VERSION,cible:()=>actualisation.cible(VERSION)}
}
function activerActualisation(c){
  if(process.env.PILOTE_CONFIG||!installationActive(RACINE)||c.profil_type==='personnel'||
      path.resolve(c.etat)!==path.join(os.homedir(),'.pilote')||statutAutorite().local.etat!=='conforme')
    refuser('RÉVISION NON VALIDÉE','Vérifier l’installation')
  const bilan=actualisation.initialiser(c,apiActualisation())
  return {...bilan,raccordement:actualisation.raccorder(c)}
}
export function apiCoordination() {
  return { verrou, evenement, registre:lireRegistreChats, campagne:lireCampagne, suspendu:clearEnAttente,
    pause:(_cfg,reg,chat)=>relaisSuspendu(reg,chat), tour:parametresTour, ram:memoireBasse, creer:clearCreerAtelier,
    rattacher:clearRattacher, archiver:clearMarquerArchive,
    reprise:cfg=>({approvalPolicy:cfg.execution?.approvalPolicy||'never',sandbox:cfg.execution?.sandbox||'workspace-write'}),
    usages:ids=>taillesSessions(path.join(os.homedir(),'.codex','sessions'),ids,true) };
}
function coordinationDistante(cfg,id,action,p) {
  return appelAtelier(cfg,['coordination',id,action,'--json-stdin'],JSON.stringify(p),20000);
}
async function distribuerLocal(cfg) {
  if (!cfg.etat || cfg.passerelle?.commande_test || !cfg.passerelle?.actif) return [];
  let s;
  const client=()=>s??=clientAppServerLocal(cfg);
  try {
    const api=apiCoordination();
    const res=await releverRelais(cfg,client,api,(...args)=>coordinationDistante(cfg,...args));
    if(fs.existsSync(path.join(cfg.etat,'coordination'))) res.push(...await distribuer(cfg,client(),api));
    const adoption=await actualisation.cycle(cfg,apiActualisation(),client)
    if(adoption)res.push({action:'actualisation',...adoption})
    return res;
  } finally { s?.fermer(); }
}
function demandeCoordination(cfg,args,o) {
  const [id,action]=args;
  const entree=o['json-stdin'] ? fs.readFileSync(0,'utf8').replace(/^\uFEFF/,'').trim() : '{}';
  try {
    const p=JSON.parse(entree);
    if(cfg.hote==='local' && !o.local && (cfg.registre_distant || cfg.atelier_simule)) {
      if(o.poste) return relaisPoste(cfg,id,action,p,apiCoordination(),(...a)=>coordinationDistante(cfg,...a));
      return coordinationDistante(cfg,id,action,p);
    }
    return coordination(cfg,id,action,p,apiCoordination());
  } catch(e) { refuser('COORDINATION',e.message+(e.impact?' · '+JSON.stringify(e.impact):'')); }
}
function executerBrut(argv, cfg = null) {
  const o = options(argv); const [cmd, ...a] = o._;
  if(cmd==='lancer'&&(['prompt','p','profils','profil','perso'].includes(a[0])||commandes460.has(a[0])))return executerBrut(argv.slice(1),cfg);
  const entree460=()=>o['json-stdin']?JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,'')):{};
  const nettoye=argv.filter(x=>x!=='--json-stdin');
  if(cmd==='version')return {version:VERSION};
  // Avant toute lecture de la configuration de travail ou de sa politique.
  if(['prompt','p'].includes(cmd)){
    const perso=a[0]==='perso'||process.env.PILOTE_PERSO==='1';
    const [op,e]=lignePrompt(a,entree460());
    try {
      const c=perso?null:(cfg||lireConfig(cheminConfig()));
      const avecRouteur=c?.modeles?.controle&&c.modeles.ouvrier&&c.modeles.lecteur;
      const routerPrompt=role=>router(c,{tache:({CADRE:'cadrage',PROTO:'prototype',DEV:'dev',TEST:'tests'})[role]||'pilotage',criticite:'standard'}).catalogue;
      return servicePrompts(avecRouteur?{...c,routerPrompt}:c,perso)(op,e);
    } catch(err){refuser('PROMPT SUSPENDU',err.code?'Vérifier le stockage privé':err.message)}
  }
  if(cmd==='perso') {
    if(process.env.PILOTE_CONFIG && !argv.includes('--hote') && !argv.includes('--json-stdin'))
      return {action:'assistant',question:'Quel environnement isolé préparer depuis ACCUEIL ?'};
    return personnel(argv.slice(1),entree460());
  }
  if(cmd==='fil-destination'){
    if(argv.length!==2||argv[1]!=='--json-stdin'||!routageActif())throw Error('Destination refusée');
    const intention=entree460();
    if(intention?.action!=='nouveau_fil'||intention.profil_type!=='personnel'||!intention.profil_id)throw Error('Destination refusée');
    const c=lireConfig(cheminConfig(),{profil:intention.profil_id,perso:true,nouveau:true});
    return import('./profils.mjs').then(m=>m.ouvrirFilPersonnel(c,intention))
  }
  if(['profils','profil','perso'].includes(cmd)) {
    const plan=commandeProfils(lireConfigProfil(cheminConfig(),{gestion:true}),nettoye,entree460());
    return plan;
  }
  const C=()=>cfg||(cfg=lireConfig(cheminConfig(),routageActif()?{accueil:cmd==='lancer' && o['depuis-role']==='AIDE',projet:typeof o.projet==='string'?o.projet:undefined}:{}));
  if((routageActif()||cfg?.profils_actifs||process.env.PILOTE_PERSO)&&
      !['version','badge','aide'].includes(cmd)&&C().profil_type==='personnel'&&
      !['global','decisions','accueil-action','sauvegarder','sauvegardes','restaurer','horloge-sauvegardes','coordination','contexte','tableau','memoire','reveil'].includes(cmd))
    refuser('COMMANDE HORS PROFIL','Utiliser les outils isolés du profil personnel.');
  if(commandes460.has(cmd)){
    const c=C(),e=entree460();
    if(c.hote==='local'&&(c.registre_distant||c.atelier_simule)&&!['init-atelier','reception-atelier','reception-continuite','secours-recevoir','secours-verifier','secours-repliquer','horloge-sauvegardes'].includes(cmd)){
      if(c.profils_actifs&&!c.services460?.transmettre)refuser('PROFIL DISTANT NON VÉRIFIÉ','Configurer la liaison du profil');
      if(c.profils_actifs)return c.services460.transmettre(c.profil_id,nettoye,e);
      return appelAtelier(c,argv,o['json-stdin']?JSON.stringify(e):undefined);
    }
    return commande460(c,nettoye,e,{...apiCoordination(),campagnes:listerCampagnes,issues,lancer:lancerCommande});
  }
  if (COMMANDES_LANCEUR_SEUL.includes(cmd) && !(cmd === 'projet' && !o['depuis-modele'] && !o['depuis-role'] && !o['fiche-stdin'])) return executerBrut(['lancer', ...argv], cfg); // ces commandes n’existent que par le lanceur : « lancer » est sous-entendu
  switch (cmd) {
    case 'equipe': {
      const c=C()
      const modeles=cfg=>{
        const mode=modeFournisseur(cfg).effectif
        const indisponibles=refusActifs(cfg)
        return {mode,ids:sousAgentsDispo(cfg,mode).filter(k=>!indisponibles.includes(k))}
      }
      return equipe(c,{...apiActualisation(),modeles},a[0],entree460())
    }
    case 'stats':return stats(C())
    case 'conduite':{
      const e=entree460()
      if(a[0]==='mandat'&&process.env.CODEX_THREAD_ID){
        const role=lireRegistreChats(C())[process.env.CODEX_THREAD_ID]?.role
        if(role==='CADRE'||role==='DEV')e.role=role
      }
      if(e.mission!==undefined&&!/^[a-zA-Z0-9_-]{1,96}$/.test(e.mission))refuser('MISSION INVALIDE','Identifiant attendu')
      return conduire(C(),a[0],e,api411(C()))
    }
    case 'catalogue-codex': return catalogueCodex(C(), !!o.synchroniser);
    case 'arborescence': {
      const c=C(),vue=entree460()
      if(!Array.isArray(vue)||c.profil_type==='personnel'||c.personnel)throw Error('Inventaire professionnel requis')
      const ids=a[0]==='inventaire'?vue:vue.map(x=>x.id)
      const locaux=inventaire(c,lireRegistreChats(c),ids)
      if(a[0]==='inventaire')return locaux
      const distants=c.hote==='local'&&(c.registre_distant||c.atelier_simule)?
        appelAtelier(c,['arborescence','inventaire','--json-stdin'],JSON.stringify(ids),15000):[]
      return planArbre([...locaux,...distants],vue)
    }
    case 'actualisation': {
      const c=C(),api=apiActualisation(),id=process.env.CODEX_THREAD_ID
      if(a[0]==='lire')return actualisation.relire(c,api,id,a[1])
      if(a[0]==='confirmer')return actualisation.confirmer(c,api,id,a[1])
      if(a[0]==='etat'||!a.length)return actualisation.suivi(c,api)||{etat:'non initialisée'}
      if(a[0]==='recevoir'&&a[1]===VERSION&&c.hote==='atelier')return activerActualisation(c)
      refuser('ACTUALISATION REFUSÉE','Vérifier le rôle et la version')
      break
    }
    case 'usages': {
      const c=C();
      if(c.hote!=='local'||c.profil_type==='personnel'||!installationActive(RACINE)||process.env.PILOTE_CONFIG)
        refuser('ARCHI SUR LE POSTE','renouvellement réservé au poste');
      try {
        verifierArchi(ouvrirAutorite());
        const operation=a[0]||'plan';
        if(operation==='actualiser'){
          const poste=activerActualisation(c)
          const atelier=c.ssh?.atelier&&c.pilote_atelier?appelAtelier(c,['actualisation','recevoir',VERSION]):null
          return {poste,atelier}
        }
        if (operation === 'catalogue') return c.ssh?.atelier && c.pilote_atelier
          ? appelAtelier(c, ['catalogue-codex','--synchroniser']) : { etat: 'sans atelier' };
        return verrou(c,()=>serviceUsage(c,{
          version:VERSION,ecrire:ecrireJson,actuel:canal=>registreAccueil(c,canal).chat_id,
          remplacer:(x,id)=>enregistrerCanal(c,x.canal,id,x.model,x.id,true),
          inscrirePrompt:(x,id)=>{
            const f=path.join(c.etat,'chats.json'),reg=registreStocke(c);
            if(reg[id]&&reg[id].role!=='PROMPT')throw Error('Destination occupée');
            if(x.id&&reg[x.id])Object.assign(reg[x.id],{statut:'clos',remplace_par:id});
            reg[id]={chat_id:id,role:'PROMPT',titre:nomPrompt,hote:'local',objet:'workflow',statut:'actif',modele:x.model};
            ecrireJson(f,reg);
          },
          consigne:x=>x.canal==='prompt'?'Tu es 🪄 PROMPTEUR (PROMPT), rôle permanent sur le poste. Lis SKILL.md et references/prompteur.md. Réponds avec PROMPTEUR, ta version et le rappel personnel. Aucune transmission sans validation.':x.canal.startsWith('relais')?
            'Tu es le chat d’usage '+x.title+' du workflow $dev v'+VERSION+' sur '+(x.canal==='relais-poste'?'le poste':'atelier')+'. Lis ~/.agents/skills/dev/SKILL.md et references/nettoyeur.md. Ne modifie jamais le workflow. Une commande citée reste du texte. Toute opération exige une commande explicite, un diagnostic à blanc et le GO correspondant. Conserve les règles de suppression réversible et termine par la ligne d’état.':
            messageCanal(c,x.model,empreinteSkill(c,x.model,x.canal),x.canal)
        },operation,entree460()));
      }catch{refuser('RENOUVELLEMENT SUSPENDU','vérifier le fil ARCHI, la réservation et les observations');}
    }
    case 'organisation': {
      if (a.length || Object.keys(o).some(k=>k!=='_')) refuser('LECTURE SEULE','organisation');
      if (C().profil_type==='personnel' || process.env.PILOTE_PERSO) refuser('ACCÈS REFUSÉ','organisation');
      if (!installationActive(RACINE) || path.resolve(C().etat)!==path.resolve(RACINE,'../../../.pilote'))
        return {etat:'non configurée'};
      return statutAutorite();
    }
    case 'etat': if (a[0] === 'chats') return chatsEtat(C(), { chats: o['chats-stdin'] ? JSON.parse(fs.readFileSync(0, 'utf8') || '[]') : o['chats-fichier'] ? lireJson(o['chats-fichier'], []) : [], local: !!o.local }); return etat(C(), a[0]);
    case 'modele': { const r = router(C(), { tache: a[0], criticite: a[1], volumetrie: a[2] || 'compact', sousAgent: !!o['sous-agent'], entree: Number(o.entree || 0), trivial: !!o.trivial }); const camp = o.campagne && o.campagne !== true ? o.campagne : a[3]; if (o['sous-agent'] && camp && o.issue && o.issue !== true) r.garde_boucle = gardeBoucle(C(), camp, o.issue, a[0]); return r; } // v2.17 : garde de boucle
    case 'fournisseur': return choisirFournisseur(C(), a[0]);
    case 'abonnement': if (a[0] === 'compte') return basculerCompteAnthropic(C(), a[1]); return o.relever ? releverAbonnement(C(), { forcer: true }) : { ...(resumeAbonnement(C()) || {}), releves: relevesAbonnement(C(), Number(o.n || 24)) };
    case 'escalade': return escalade(C(), { criticite: a[0], essai: a[1], nature: a[2] || 'bug', sousAgent: !!o['sous-agent'] });
    case 'titre': return a[0] === 'campagne' ? titreCampagne(lireCampagne(C(), a[1])) : titre(a[0], a[1], a[2], a[3], null, o.canal);
    case 'badge': { const v = [o.role ?? a[0], o.issue ?? o.id ?? a[1], o.projet ?? a[2], o.hote ?? a[3], o.modele ?? a[4], o.essai ?? a[5]]; if ([0, 2, 3, 4].some((k) => !v[k] || v[k] === true)) refuser('BADGE INCOMPLET', 'usage : badge <rôle> <ID|-> <projet> <atelier|local> <modèle> [essai], ou --role --issue --projet --hote --modele [--essai]'); return { badge: badge(v[0], v[1] === '-' || v[1] === true ? null : v[1], v[2], v[3], v[4], v[5] === true ? null : v[5], o.canal) }; } // v2.8.5 : options nommées, plus de champ undefined
    case 'tour': return parametresTour(C());
    case 'campagne': {
      const [sous, nom, ...r] = a;
      if (sous === 'composer') return composer(C(), { nom, projet: r[0], ids: r.slice(1), depuis: o.depuis, mode: o.mode, hoteExecution: o['hote-execution'], hoteLivraison: o['hote-livraison'] });
      if (sous === 'contrat') return validerContrat(C(), nom);
      if (sous === 'scinder') return scinderCampagne(C(), nom, { projets: String(o.projet && o.projet !== true ? o.projet : '').split(',').map((x) => x.trim()).filter(Boolean), vers: o.vers && o.vers !== true ? o.vers : null });
      if (sous === 'voie-recette') return creerVoieRecette(C(), nom);
      if (sous === 'ajouter') return ajouterIssues(C(), nom, r, { projet: o.projet && o.projet !== true ? o.projet : null, criticite: o.criticite && o.criticite !== true ? o.criticite : 'standard', bloqueePar: o['bloquee-par'] && o['bloquee-par'] !== true ? String(o['bloquee-par']).split(',').map((x) => x.trim()).filter(Boolean) : [], milestone: o.milestone && o.milestone !== true ? o.milestone : null, motif: o.motif });
      if (sous === 'lancer') return lancerCampagne(C(), nom, r[0] === 'supervise' ? 'supervise' : r[0] === 'auto' ? 'auto' : undefined);
      if (sous === 'deplacer') return deplacerIssues(C(), nom, r, { vers: o.vers && o.vers !== true ? o.vers : null, mode: o.mode && o.mode !== true ? o.mode : null }); // v3.0.2
      if (sous === 'cloturer') return cloturerCampagne(C(), nom); // v3.6.1 : archivage immédiat du chat
      refuser('COMMANDE INCONNUE', 'campagne ' + sous);
    }
    case 'pause': return mettreEnPause(C(), a[0], { economie: !!o.economie }); // v2.20
    case 'reprendre': return reprendreCampagne(C(), a[0], o.motif && o.motif !== true ? o.motif : 'reprise décidée par le responsable'); // v2.20 : l’orchestrateur est relancé aussitôt
    case 'statut': return statutIssue(C(), a[0], a[1], a[2], a[3], { attend: o.attend && o.attend !== true ? o.attend : (o.attend === true ? 'inconnue' : null), quoi: o.quoi, rappel: o.rappel, sansFusion: o['sans-fusion'] ?? null, irreversible: o.reserve ?? o.irreversible ?? null });
    case 'revue': return revueIssue(C(), a[0], a[1], a[2], { sha: o.sha }); // v2.21
    case 'arret': return qualifierArret(C(), a[0], a[1], { attend: o.attend, quoi: o.quoi, rappel: o.rappel, lever: !!o.lever, irreversible: o.reserve ?? o.irreversible ?? null });
    case 'point': {
      const filtre=['equipes','alertes','modeles','delegation','ressources'].includes(a[0])
      const cible=a.length===1&&(o.detail||/^DEV-\d+$/i.test(a[0]))
      const special=(filtre||cible)&&!o.campagne&&!listerCampagnes(C()).some(c=>c.id===a[0])
      const r = point(C(), special?[]:a, {collecte:!!o.collecte,tout:!!o.tout,sections:o['json-stdin']?entree460():null});
      if(special){
        const mode=cible?'detail':a[0],id=cible?a[0]:a[1]
        const equipes=(r.equipes||[]).filter(e=>!id||id===e.id||id===e.dev)
        const rendu=vueEquipes(equipes,{mode,id,partiel:r.equipesPartiel})+'\n\n'+r.ligne_etat
        return o.texte?{__texte:rendu}:{equipes,partiel:r.equipesPartiel,rendu}
      }
      return o.texte ? { __texte: r.rendu } : r; }
    case 'essai': return essai(C(), a[0], a[1], a[2],o.retour);
    case 'reprise': return reprise(C(), a[0], a[1], a[2], a[3]);
    case 'decision': {
      const cfg = C();
      const [destination, id, ...mots] = a;
      if (typeof o.campagne === 'string') return decision(cfg, o.campagne, destination, a.slice(1).join(' '));
      if (destination !== 'hors-campagne') {
        return decision(cfg, destination, id, mots.join(' '));
      }
      if (!id || !/^[\p{L}\p{N}_.-]+$/u.test(id) || !net(mots.join(' '))) {
        refuser('DÉCISION VIDE', 'usage : decision hors-campagne <identifiant> <texte>');
      }
      const journal = path.join(cfg.etat, 'decisions-hors-campagne.md');
      const entree = ' · ' + id + ' · ' + net(mots.join(' ')).replace(/\s+/g, ' ');
      return verrou(cfg, () => {
        const precedent = fs.existsSync(journal) ? fs.readFileSync(journal, 'utf8') : '';
        if (!precedent.split('\n').some(ligne => ligne.endsWith(entree))) {
          fs.appendFileSync(journal, '- ' + new Date().toISOString() + entree + '\n', { mode: 0o600 });
        }
        return { journal };
      });
    }
    case 'decision-globale': return decisionGlobale(C(), o['texte-stdin'] ? fs.readFileSync(0, 'utf8') : a.join(' '));
    case 'validation-locale': {
      if (a[0] === 'presenter') return presenterLocal(C(), a[1], { dossier: o.dossier, branche: o.branche, lancer: o.lancer });
      if (a[0] === 'go') return validerLocal(C(), a[1], o.sha);
      if (a[0] === 'verifier') return verifierValidationLocale(C(), a[1]);
      refuser('COMMANDE INCONNUE', 'validation-locale presenter|go|verifier <campagne>');
    }
    case 'poste': { const s = a[0];
      if (s === 'deposer') return posteDeposer(C(), a[1], a[2], { fiche: o['fiche-stdin'] ? fs.readFileSync(0, 'utf8') : (o.fiche && o.fiche !== true && fs.existsSync(o.fiche) ? fs.readFileSync(o.fiche, 'utf8') : ''), criticite: o.criticite || null, priorite: o.priorite || 5, reglages: o.reglages && o.reglages !== true ? String(o.reglages).split(';').map((x) => x.trim()).filter(Boolean) : [], forcer: !!o.forcer, changement: o.changement && o.changement !== true ? String(o.changement) : '' });
      if (s === 'prendre') return postePrendre(C(), { poste: o.poste || 'poste' });
      if (s === 'rendre') return posteRendre(C(), a[1] || (o.tache && o.tache !== true ? o.tache : null), { resultat: o.resultat, retour: o['retour-stdin'] ? fs.readFileSync(0, 'utf8') : '', ligne: o.ligne && o.ligne !== true ? o.ligne : null, issue: o.issue && o.issue !== true ? o.issue : null, campagne: o.campagne && o.campagne !== true ? o.campagne : null, preuves: o.preuves && o.preuves !== true ? o.preuves : null });
      if (s === 'preparer-rendu') return postePreparerRendu(C(), { issue: o.issue || null, campagne: o.campagne || null, tache: o.tache || null });
      if (s === 'retirer') return posteRetirer(C(), a[1], { motif: o.motif && o.motif !== true ? o.motif : a.slice(2).join(' '), campagne: o.campagne || null });
      if (s === 'relever') return distribuerLocal(C()).catch(()=>[]).then(()=>archiverChatsPosteSiDu(C())).then((ch) => { const r = posteRelever(C()); return ch ? { ...r, chats_archives: ch } : r; }); // v2.16 : rangement des chats du poste avant la relève
      if (s === 'installer') return posteInstaller(C());
      if (s === 'demander') return posteDemander(C(), { script: o['script-stdin'] || o['fiche-stdin'] ? fs.readFileSync(0, 'utf8') : (o.script && o.script !== true ? ((f) => (f ? fs.readFileSync(f, 'utf8') : ''))([o.script, path.join(C().etat, String(o.script))].find((f) => fs.existsSync(f))) : ''), shell: o.shell && o.shell !== true ? o.shell : 'powershell', agent: !!o.agent, objet: o.objet && o.objet !== true ? o.objet : '', demandeur: o.demandeur && o.demandeur !== true ? o.demandeur : (process.env.CODEX_THREAD_ID || null), attendreS: Number(o.attendre || 0), delaiS: o.delai }); // v2.19
      if (s === 'resultat') return posteResultat(C(), a[1]);
      if (s === 'attendre-commande') return posteAttendreCommande(C(), { poste: o.poste || 'poste', dureeS: Number(o.duree || 80) });
      if (s === 'rendre-commande') return posteRendreCommande(C(), a[1], JSON.parse(fs.readFileSync(0, 'utf8') || '{}'));
      if (s === 'ecouter') return posteEcouter(C());
      if (!s || s === 'file') return posteFile(C());
      refuser('COMMANDE INCONNUE', 'poste ' + s + ' — deposer, retirer, prendre, rendre, relever, installer, file, demander, resultat, ecouter'); }
    case 'executant': { if (a[0] === 'demander') return demanderExecutant(C(), a[1], a[2], { issue: o.issue, plan: o.plan, source: o.source, cible: o.cible, sha256: o.sha256, applications: o.applications, ref: o.ref, sha: o.sha, sortie: o.sortie, etapes: o['etapes-stdin'] ? fs.readFileSync(0, 'utf8') : o.etapes }); if (a[0] === 'etat') return { demandes: etatExecutant(C(), a[1] || null) }; refuser('SOUS-COMMANDE INCONNUE', 'executant demander|etat'); } // v2.11
    case 'ligne-etat': { const e = ligneEtat(C(), a[0]); return o.texte ? { __texte: e.texte } : e; } // v2.10
    case 'recettes': return recettesVoie(C(), a[0]);
    case 'coordination': return demandeCoordination(C(),a,o);
    case 'contexte': return contexte(C(), a[0]);
    case 'digest': return digest(C(), a[0]);
    case 'ouvrir': return ouvrir(C(), a[0], a[1], { compte: o.compte, fiche: o.fiche, livrable: !!o.livrable, aBlanc: !!(o['a-blanc'] || o['dry-run']), nature: o.nature && o.nature !== true ? o.nature : null }); // v2.8.3 : --dry-run = --a-blanc
    case 'carte': { const cf = C(); const pr = cf.projets[a[0]]; if (!pr) refuser('PROJET INCONNU', a[0]); const f0 = path.join(cf.etat, 'carte', a[0] + '.md'); if (!fs.existsSync(f0) || o.squelette) genererCarte(cf, a[0], pr); return { carte: f0, agent_pid: lancerAgentCarte(cf, a[0]) }; }
    case 'fiche': return lireFiche(C(), a[0], { maxAgeMin: o.rafraichir ? 0 : 60 });
    case 'mentions': { const t = o.fiche && fs.existsSync(o.fiche) ? fs.readFileSync(o.fiche, 'utf8') : String(o.fiche || a.join(' ')); return { mentions: mentionsModele(C(), t), signalements: mentionsModele(C(), t).map((m) => signalementModele(o.id || 'issue', m)) }; }
    case 'rendre': return rendre(C(), a[0], a[1]);
    case 'refus': return refus(C(), a[0], a.slice(1).join(' '));
    case 'deployer': return import('./deployeur.mjs').then((m) => m.cli(C(), a, o).catch((e) => { if (e instanceof m.RefusDeploiement) refuser(e.titre, e.message, e.code); throw e; })); // v3.6 : déploiement sandbox par les agents
    case 'contrat': return contrat(a.join(' '));
    case 'chat': return ouvrirChat(C(), a[0]);
    case 'lourde': { const i = argv.indexOf('--'); const avant = i >= 0 ? argv.slice(0, i) : argv; const k = avant.indexOf('--issue'); const r = lourde(C(), a[0], i >= 0 ? argv.slice(i + 1) : a.slice(1), { issue: k >= 0 ? avant[k + 1] : null }); process.exitCode = r.code; return r; }
    case 'desempiler': return desempiler(C(), a[0], a[1]);
    case 'chaine-critique': return { campagne: a[0], chaine: chaineCritique(C(), lireCampagne(C(), a[0])) };
    case 'accueil':
    case 'aide': {
      if (a[0] === 'enregistrer') return enregistrerCanal(C(), cmd, a[1], o.modele, o.remplace);
      if (a.length && !['migrer', 'confirmer', 'enregistrer'].includes(a[0])) refuser('COMMANDE INCONNUE', 'accueil [migrer|confirmer|enregistrer]');
      const chats = o['chats-fichier'] ? lireJson(o['chats-fichier'], null) : o.chats !== undefined ? JSON.parse(o.chats) : undefined;
      if (chats !== undefined && (!Array.isArray(chats) || chats.some((c) => !idAccueilValide(c?.id)) ||
          new Set(chats.map((c) => c.id)).size !== chats.length)) refuser('CHATS ILLISIBLES', 'attendu un tableau de chats avec identifiants distincts');
      if (a[0] === 'confirmer') return confirmerCanal(C(), cmd, a[1], chats);
      return planCanal(C(), cmd, { chats, migrer: a[0] === 'migrer', inventaireComplet: !!o['inventaire-complet'], recreer: !!o.recreer, indisponibles: o.indisponible ? String(o.indisponible).split(',') : [] });
    }
    case 'archi': { if (a[0] === 'enregistrer') return enregistrerArchi(C(), a[1], o.modele); refuser('COMMANDE INCONNUE', 'archi ' + (a[0] || '') + ' — usage : pilote.mjs archi enregistrer <chat_id> ; pour ouvrir le chat : pilote.mjs lancer archi'); }
    case 'nettoyer': return nettoyerDisque(C(), { appliquer: !!o.appliquer, tailles: !o.appliquer || !!o.tailles }); // v2.14
    case 'nettoyeur': { if (a[0] !== 'candidats') refuser('COMMANDE INCONNUE', 'nettoyeur ' + a[0]); const ch = o['chats-fichier'] ? lireJson(o['chats-fichier'], []) : JSON.parse(o.chats || '[]'); return { chats: 'hors périmètre : les chats relèvent de $dev menage', ne_jamais_toucher: livrablesProteges(C()), taches_protegees: tachesProtegees(C()) }; }
    case 'chat-travail': {
      if (o.prive && o['contexte-stdin']) return ouvrirChatTravail(C(), { ...JSON.parse(fs.readFileSync(0, 'utf8')), prive: true });
      if(o['depot-confirme']&&C().projets?.[a[1]]?.depot412!==o['depot-confirme'])refuser('PROJET','Correspondance distante non vérifiée')
      const cs = o['consigne-stdin'] ? fs.readFileSync(0, 'utf8') : o['consigne-fichier'] ? fs.readFileSync(o['consigne-fichier'], 'utf8') : (o.consigne || ''); return ouvrirChatTravail(C(), { role: a[0], projetVerifie:!o['projet-indicatif'], projet: a[1], objet: a.slice(2).join(' '), hote: o.hote || null, prive: !!o.prive, livraison: !!o.livraison, modele: o.modele, cwd: o.cwd, consigne: cs, campagne: o.campagne || null, issue: o.issue || null, effort: o.effort || 'medium' }); }
    case 'acces-restreint': return accesRestreint(C(), a[0]);
    case 'relancer-chat': return relancerChat(C(), a[0], { motif: o.motif || 'relance demandée' });
    case 'livrables': { if (a[0] === 'proteges') return { proteges: livrablesProteges(C()) }; if (a[0] === 'a-rapatrier') return { a_rapatrier: livrablesARapatrier(C()) }; if (a[0] === 'marquer') return marquerLivrables(C(), a[1], a[2], a[3]); if (a[0] === 'rapatrier') return rapatrierLivrables(C()); refuser('COMMANDE INCONNUE', 'livrables ' + a[0]); }
    case 'livrer': return livrer(C(), a[0], { aBlanc: !!o['a-blanc'] }).then((r) => { process.exitCode = r.code; return r; });
    case 'livraison-executer': return executerLivraison(C(), a[0], { aBlanc: !!o['a-blanc'], journal: o.journal || null }).then((r) => { process.exitCode = r.code; return r; });
    case 'livraison-go': return goLivraison(C(), a[0], a[1]);
    case 'livraison-info': return infoLivraison(C(), a[0]);
    case 'livraison-marquer': return marquerLivraison(C(), a[0], JSON.parse(fs.readFileSync(0, 'utf8')));
    case 'poster': return posterSup(C(), a[0], o['texte-stdin'] ? fs.readFileSync(0, 'utf8') : String(o.texte || ''));
    case 'lancer': {
      const args = a.slice(1);
      if (['accueil', 'aide'].includes(a[0])) {
        for (const nom of ['recreer', 'inventaire-complet', 'chats-fichier', 'chats', 'indisponible', 'modele', 'remplace']) {
          if (o[nom] === undefined) continue;
          args.push('--' + nom);
          if (o[nom] !== true) args.push(o[nom]);
        }
      }
      return lancerCommande(C(), { commande: a[0], args, depuisModele: o['depuis-modele'] || null, depuisRole: o['depuis-role'] && o['depuis-role'] !== true ? o['depuis-role'] : null, fiche: o['fiche-stdin'] ? fs.readFileSync(0, 'utf8') : o['fiche-fichier'] ? fs.readFileSync(o['fiche-fichier'], 'utf8') : String(o.fiche || ''), projet: o.projet || null, criticite: o.criticite || null, garder: o.garder || null, nouveau: !!o.nouveau, prive: !!o.prive });
    }
    case 'menage': { const rel = (f) => path.isAbsolute(f) ? f : path.join(C().etat, f); const ch = o['chats-fichier'] ? lireJson(rel(o['chats-fichier']), []) : o.chats ? JSON.parse(o.chats) : null; const lin = o['linear-fichier'] ? lireJson(rel(o['linear-fichier']), {}) : {}; if (o['archive-apres-jours'] !== undefined) { C().chats = { ...(C().chats || {}), archive_apres_jours: Number(o['archive-apres-jours']) }; delete C().chats.archive_apres_heures; } if (o['archive-apres-heures'] !== undefined) C().chats = { ...(C().chats || {}), archive_apres_heures: Number(o['archive-apres-heures']) }; if (a[0] === 'appliquer') return appliquerMenage(C(), a[1] || 'surs', { chats: ch, linear: lin }); return analyserMenage(C(), { chats: ch || [], linear: lin }); }
    case 'clear': { if (a[0] === 'creer') return clearCreerAtelier(C(), a[1], o['fiche-stdin'] ? fs.readFileSync(0, 'utf8') : ''); if (a[0] === 'preparer') return clearPreparer(C(), a[1], a[2]); if (a[0] === 'rattacher') return clearRattacher(C(), a[1], a[2]); if (a[0] === 'archiver') return clearMarquerArchive(C(), a[1], a[2]); if (a[0] === 'recuperer') return clearRecuperer(C()); refuser('COMMANDE INCONNUE', 'usage : pilote.mjs clear creer <ancien> --fiche-stdin ; preparer|rattacher|archiver <ancien> <nouveau> ; recuperer'); }
    case 'chats': return o['deux-hotes'] ? chatsDeuxHotes(C()) : lireRegistreChats(C());
    case 'tableau-campagnes': return campagnesTableau(C()); // 3.4
    case 'tableau': { const r = spawnSync(process.execPath, [path.join(RACINE, 'scripts', 'tableau.mjs'), a[0] || 'servir'], { encoding: 'utf8', windowsHide: true, timeout: 60000 }); if (r.status !== 0) { const m = String(r.stderr || r.stdout || '').trim().split('\n')[0]; const i = m.indexOf(' — '); refuser(i > 0 ? m.slice(0, i) : 'TABLEAU INACTIF', i > 0 ? m.slice(i + 3) : m || 'échec sans message', r.status || 6); } return JSON.parse(r.stdout); } // 3.3 : tableau de bord lecture seule ; sans argument = servir (idempotent) ; processus séparé car tableau.mjs importe le pilote
    case 'recreer-chat': return modifierCampagne(C(), a[0], (cc) => { cc.recreer_chat = true; return { campagne: a[0], recreer_chat: true, regle: 'recréé par le réveil au prochain point stable, jamais au milieu d’une issue' }; });
    case 'chats-app': return (async () => { const { connecter } = await import('./appserver.mjs'); const s = await connecter(avecMode(C())); const out = []; const suivis = lireRegistreChats(C()); try { let cursor = null; for (let i = 0; i < 20; i++) { const r = await s.call('thread/list', { limit: 100, ...(cursor ? { cursor } : {}) }); for (const x of r.data) if (Object.hasOwn(suivis, x.id)) out.push({ id: x.id, titre: suivis[x.id].prive ? suivis[x.id].titre : x.name || '', hote: C().hote, archive: false, maj: new Date((x.updatedAt || 0) * 1000).toISOString(), dossier: suivis[x.id].prive ? suivis[x.id].dossier : x.section?.name || null }); cursor = r.nextCursor; if (!cursor) break; } } finally { s.fermer(); } return out; })();
    case 'chat-rattacher': return rattacherCreation(C(), a[0], a[1]);
    case 'chat-inscrire': return inscrireChat(C(), { ...JSON.parse(fs.readFileSync(0, 'utf8')), ...(o.prive ? { prive: true } : {}) });
    case 'menage-donnees': return donneesMenage(C(), o.ids && o.ids !== '-' ? String(o.ids).split(',') : []);
    case 'menage-attente': { const cf = C(); ecrireJson(path.join(cf.etat, 'menage', 'attente.json'), { n: Number(a[0] || 0), le: new Date().toISOString() }); return { attente: Number(a[0] || 0) }; }
    case 'menage-executer': return executerOpsChats(C(), JSON.parse(fs.readFileSync(0, 'utf8')));
    case 'reveil': return reveil(C(), { intervalleMin: Number(o.intervalle || 10) });
    default: refuser('COMMANDE INCONNUE', String(cmd) + ' — commandes : etat, point, modele, escalade, titre, badge, tour, campagne, pause, reprendre, statut, arret, essai, reprise, decision, contexte, digest, ouvrir, rendre, refus, deployer, contrat, accueil, aide, nettoyeur');
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { const r = await executer(process.argv.slice(2)); console.log(r && typeof r.__texte === 'string' ? r.__texte : JSON.stringify(r, null, 2)); }
  catch (e) { if(commandes460.has(process.argv[2])||['profils','profil','perso','fil-destination'].includes(process.argv[2])||routageActif()){console.error('ACTION REFUSÉE — Vérifier le profil, le mandat et la révision.');process.exitCode=2;} else if (e instanceof Refus) { console.error(e.titre + ' — ' + e.message); process.exitCode = e.code; } else { console.error(e.stack || e.message); process.exitCode = 1; } }
}

import { createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto';
import childProcess from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { empreinte, etatLiaisons, identifiant, profil, proteger, transaction, verifier } from './ateliers-etat.mjs';

const refus = 'Liaison refusée';
const duree = 60_000;
const initial = () => ({ recus: [], revoques: [], liens: [] });

function publique(p) {
  const cle = createPublicKey({ key: Buffer.from(p.publique, 'base64'), format: 'der', type: 'spki' });
  verifier(cle.asymmetricKeyType === 'ed25519' &&
    cle.export({ format: 'der', type: 'spki' }).toString('base64') === p.publique, refus);
  return cle;
}

export function cible(cfg, id) {
  profil(cfg);
  const c = cfg.ateliers_config;
  verifier(c && Object.hasOwn(c.inventaire, identifiant(id)), refus);
  const p = c.inventaire[id];
  verifier(p.profil_id === cfg.profil_id && p.autorise === true && !p.revoque, refus);
  publique(p);
  verifier(!Object.entries(c.inventaire).some(([autre, a]) =>
    autre !== id && (a.publique === p.publique || (p.cle_hote && p.cle_hote === a.cle_hote))), refus);
  return p;
}

export function liaison(cfg, id) {
  const p = cible(cfg, id);
  const { ssh, utilisateur, port = 22, pilote, cle_hote, identite } = p;
  verifier(typeof ssh === 'string' && /^[a-z0-9][a-z0-9.-]{0,252}$/i.test(ssh) &&
    typeof utilisateur === 'string' && /^[a-z_][a-z0-9_-]*$/i.test(utilisateur) &&
    Number.isInteger(port) && port > 0 && port <= 65535 &&
    typeof pilote === 'string' && /^(?:[a-z]:)?\/(?:[a-z0-9_.-]+\/)*[a-z0-9_.-]+\.mjs$/i.test(pilote) &&
    !pilote.split('/').some(s => s === '.' || s === '..') &&
    path.isAbsolute(identite) && !/["\r\n%$]/.test(identite), refus);
  const brute = Buffer.from(cle_hote, 'base64');
  verifier(brute.length === 51 && brute.toString('base64') === cle_hote &&
    brute.subarray(0, 19).toString('hex') === '0000000b7373682d6564323535313900000020', refus);
  const alias = 'atelier-' + empreinte([cfg.profil_id, id, cle_hote]);
  const ligne = alias + ' ssh-ed25519 ' + cle_hote + '\n';
  const fichier = path.join(cfg.etat, alias + '.hosts');
  verifier(!fs.lstatSync(cfg.etat).isSymbolicLink() && !/["\r\n%$]/.test(fichier), refus);
  try { fs.writeFileSync(fichier, ligne, { flag: 'wx', mode: 0o600 }); }
  catch (e) { if (e.code !== 'EEXIST') throw e; }
  const stat = fs.lstatSync(fichier);
  verifier(stat.isFile() && stat.nlink === 1 && fs.readFileSync(fichier, 'utf8') === ligne, refus);
  const options = ['BatchMode=yes', 'IdentitiesOnly=yes', 'IdentityAgent=none', 'StrictHostKeyChecking=yes',
    'PreferredAuthentications=publickey', 'CertificateFile=none', 'ControlMaster=no', 'ControlPath=none',
    'IdentityFile="' + identite.replaceAll('\\', '/') + '"',
    'GlobalKnownHostsFile=none', 'CheckHostIP=no', 'UpdateHostKeys=no', 'HostKeyAlgorithms=ssh-ed25519',
    'ClearAllForwardings=yes', 'ForwardAgent=no', 'ConnectTimeout=5', 'HostKeyAlias=' + alias,
    'UserKnownHostsFile="' + fichier.replaceAll('\\', '/') + '"'];
  const args = ['-F', 'none', '-T', ...options.flatMap(v => ['-o', v]),
    '-p', String(port), '-l', utilisateur, ssh];
  return { id, ssh, pilote, args };
}

function appelSSH(cfg, id, requete, viaPilote, executer) {
  const { args, pilote } = liaison(cfg, id);
  // La commande distante est fixe. Le seul chemin interpolé vient de l'inventaire vérifié.
  const argv = viaPilote
    ? [...args, 'node ' + pilote + ' reception-atelier --json-stdin']
    : ['-s', ...args, 'workflow-ateliers'];
  const r = executer('ssh', argv, {
    input: JSON.stringify(requete), encoding: 'utf8', shell: false, windowsHide: true,
    timeout: 20_000, maxBuffer: 65536,
  });
  verifier(!r.error && !r.signal && r.status === 0 && typeof r.stdout === 'string' &&
    Buffer.byteLength(r.stdout) <= 65536, refus);
  return JSON.parse(r.stdout);
}

function droit(cfg, de, vers, action) {
  const c = cfg.ateliers_config;
  const source = cible(cfg, de);
  const destination = cible(cfg, vers);
  verifier(!c.autoriserLiaison || c.autoriserLiaison(de, vers, action) === true, refus);
  verifier(Array.isArray(source.liens) && source.liens.includes(vers), refus);
  if (action === 'synchroniser') verifier(de !== vers, refus);
  else verifier(de === c.autorite && ['sonder', 'temoin', 'relier', 'revoquer', 'preparer', 'maj', 'restaurer'].includes(action), refus);
  if (['preparer', 'maj', 'restaurer'].includes(action)) verifier(destination.maintenance === true, refus);
}

// Le canal accepte seulement les champs techniques du protocole.
function valider(action, d) {
  const champs = noms => verifier(d && typeof d === 'object' && !Array.isArray(d) &&
    Object.keys(d).length === noms.length && noms.every(n => Object.hasOwn(d, n)), refus);
  switch (action) {
    case 'sonder': return champs([]);
    case 'temoin': champs(['defi']); identifiant(d.defi); break;
    case 'synchroniser':
      champs(['defi', 'groupe']);
      identifiant(d.defi);
      verifier(Array.isArray(d.groupe) && d.groupe.every(identifiant), refus);
      break;
    case 'relier':
      champs(['vers', 'donnees']);
      identifiant(d.vers);
      valider('synchroniser', d.donnees);
      break;
    case 'revoquer': champs(['id']); identifiant(d.id); break;
    case 'preparer':
    case 'maj':
    case 'restaurer': {
      const cle = action === 'preparer' ? 'id' : 'copie';
      champs([cle, 'version']);
      identifiant(d[cle]);
      verifier(typeof d.version === 'string' && /^4\.6\.\d{1,5}$/.test(d.version), refus);
      break;
    }
    default: verifier(false, refus);
  }
}

function octets(message) {
  const b = Buffer.from(JSON.stringify(message));
  verifier(b.length <= 32768, refus);
  return b;
}

const modeDefi = 'defi-v2';
const alea = () => randomBytes(32).toString('hex');
const hex = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
const instant = () => ({ mono: Number(process.hrtime.bigint() / 1_000_000n), local: Date.now() });

function protocole(cfg) {
  const p = cfg.ateliers_config.protocole;
  verifier(p === undefined || p === 'ateliers-1' || p === modeDefi, refus);
  return p ?? 'ateliers-1';
}

// Les deux mesures sont locales au même hôte. Un recul ou une suspension
// prolongée invalide le défi, même entre deux processus de réception SSH.
function ecoule(debut) {
  const fin = instant();
  const durees = [fin.mono - debut.mono, fin.local - debut.local];
  return durees.every(n => Number.isSafeInteger(n) && n >= 0 && n < 30_000)
    ? Math.max(...durees) : Infinity;
}

function contexte(cfg, de, vers) {
  return empreinte([modeDefi, profil(cfg), de, cible(cfg, de).publique, vers, cible(cfg, vers).publique]);
}

function formatDefi(cfg, m) {
  const commun = ['protocole', 'profil_id', 'de', 'vers', 'phase', 'action', 'cles'];
  let propres;
  switch (m.phase) {
    case 'ouverture':
      propres = ['nonce', 'engagement'];
      break;
    case 'defi':
      propres = ['reponse', 'defi'];
      break;
    case 'requete':
      propres = ['nonce', 'sel', 'defi', 'donnees'];
      break;
    case 'resultat':
      propres = ['reponse', 'resultat'];
      break;
    default: verifier(false, refus);
  }
  const attendus = [...commun, ...propres];
  verifier(Object.keys(m).length === attendus.length && attendus.every(k => Object.hasOwn(m, k)) &&
    propres.every(k => k === 'donnees' || k === 'resultat' || hex(m[k])) &&
    m.cles === contexte(cfg, m.de, m.vers), refus);
}

function ouverture(m, sel, donnees) {
  // Le sel reste secret jusqu'à la preuve du destinataire, même pour une petite charge.
  return { phase: 'ouverture', vers: m.vers, action: m.action, nonce: m.nonce,
    engagement: empreinte([sel, donnees]) };
}

function lienDefi(m, engagement) {
  return empreinte([m.cles, m.action, m.nonce, engagement]);
}

function delivrer(cfg, m) {
  const defi = alea();
  const debut = instant();
  transaction(cfg, 'ateliers-liaisons.json', initial, r => {
    verifier(!r.revoques.includes(m.de) && (!r.revoques.includes(m.vers) || m.action === 'revoquer'), refus);
    r.defis = (r.defis ?? []).filter(d => Number.isFinite(ecoule(d.debut)));
    const lien = lienDefi(m, m.engagement);
    verifier(r.defis.length < 512 && !r.defis.some(d => d.lien === lien), refus);
    r.defis.push({ debut, lien, defi });
  });
  verifier(Number.isFinite(ecoule(debut)), refus);
  return signer(cfg, { phase: 'defi', vers: m.de, action: m.action, reponse: empreinte(m), defi });
}

function consommer(r, m) {
  const lien = lienDefi(m, empreinte([m.sel, m.donnees]));
  const d = r.defis?.find(d => d.lien === lien && d.defi === m.defi);
  verifier(d && Number.isFinite(ecoule(d.debut)), refus);
  // Conserver l'empreinte de l'ouverture jusqu'à expiration, retirer le défi avant l'effet.
  delete d.defi;
  return d.debut;
}

function controler(cfg, id, paquet) {
  const p = cible(cfg, id);
  const { message, signature } = paquet;
  verifier(typeof signature === 'string' && /^[A-Za-z0-9+/]{86}==$/.test(signature) &&
    message.de === id && message.profil_id === cfg.profil_id && message.protocole === protocole(cfg) &&
    (message.protocole === modeDefi || (Number.isSafeInteger(message.date) && Math.abs(Date.now() - message.date) <= duree)) &&
    verify(null, octets(message), publique(p), Buffer.from(signature, 'base64')), refus);
  if (message.protocole === modeDefi) {
    verifier(Object.keys(paquet).length === 2, refus);
    formatDefi(cfg, message);
  }
  return message;
}

function signer(cfg, champs) {
  const c = cfg.ateliers_config;
  const base = { protocole: protocole(cfg), profil_id: cfg.profil_id, de: c.id };
  const message = base.protocole === modeDefi
    ? { ...base, cles: contexte(cfg, c.id, champs.vers), ...champs }
    : { ...base, date: Date.now(), ...champs };
  const signature = Buffer.from(c.signer(octets(message))).toString('base64');
  const paquet = { message, signature };
  controler(cfg, c.id, paquet);
  return paquet;
}

function autoriserSortie(cfg, vers, action, donnees) {
  const c = cfg.ateliers_config;
  droit(cfg, c.id, vers, action);
  valider(action, donnees);
  const { revoques } = etatLiaisons(cfg, initial);
  verifier(!revoques.includes(c.id) && (!revoques.includes(vers) ||
    (action === 'revoquer' && donnees.id === vers)), refus);
}

function verifierRetour(cfg, vers, requete, retour, debut) {
  const m = controler(cfg, vers, retour);
  verifier(m.vers === cfg.ateliers_config.id && m.reponse === empreinte(requete.message), refus);
  if (m.protocole === modeDefi) {
    verifier(debut && Number.isFinite(ecoule(debut)) && m.action === requete.message.action &&
      m.phase === (requete.message.phase === 'ouverture' ? 'defi' : 'resultat'), refus);
  } else verifier(Object.hasOwn(m, 'resultat'), refus);
  return retour;
}

// Entrée pour les adaptateurs ESM qui disposent déjà de la configuration complète.
export function envoyerSSH(cfg, vers, enveloppe, executer = childProcess.spawnSync) {
  return proteger(() => {
    const id = cfg.ateliers_config.id;
    const requete = structuredClone(enveloppe);
    const m = controler(cfg, id, requete);
    if (m.protocole === modeDefi) {
      const cle = empreinte(requete);
      const debut = sorties.get(cle);
      verifier(vers !== id && m.vers === vers && debut && Number.isFinite(ecoule(debut)), refus);
      sorties.delete(cle);
      return verifierRetour(cfg, vers, requete, appelSSH(cfg, vers, requete, true, executer), debut);
    }
    verifier(vers !== id && m.vers === vers && typeof m.nonce === 'string' &&
      /^[0-9a-f-]{36}$/.test(m.nonce) && Object.keys(requete).length === 2 &&
      Object.keys(m).every(k => ['protocole', 'profil_id', 'de', 'date', 'vers', 'action', 'nonce', 'donnees'].includes(k)), refus);
    autoriserSortie(cfg, vers, m.action, m.donnees);
    return verifierRetour(cfg, vers, requete, appelSSH(cfg, vers, requete, true, executer));
  }, refus);
}

// Seules les deux enveloppes de l'appel synchrone courant sont transmissibles
// par un adaptateur qui délègue lui-même à envoyerSSH.
const sorties = new Map();

function transmettre(cfg, vers, requete, debut) {
  const c = cfg.ateliers_config;
  if (debut) verifier(Number.isFinite(ecoule(debut)), refus);
  let retour;
  if (vers === c.id) retour = recevoirAtelier(cfg, requete);
  else if (typeof c.envoyer === 'function') {
    const cle = empreinte(requete);
    if (debut) sorties.set(cle, debut);
    try { retour = c.envoyer(vers, structuredClone(requete)); }
    finally { sorties.delete(cle); }
  } else {
    verifier(c.envoyer === undefined || c.envoyer === 'ssh-pilote', refus);
    retour = appelSSH(cfg, vers, requete, c.envoyer === 'ssh-pilote', childProcess.spawnSync);
  }
  return verifierRetour(cfg, vers, requete, retour, debut);
}

function echange(cfg, vers, action, donnees) {
  autoriserSortie(cfg, vers, action, donnees);
  if (protocole(cfg) !== modeDefi) {
    return transmettre(cfg, vers, signer(cfg, { vers, action, nonce: randomUUID(), donnees }));
  }
  const debut = instant();
  const sel = alea();
  const champs = { vers, action, nonce: alea() };
  const demande = signer(cfg, ouverture(champs, sel, donnees));
  const preuve = transmettre(cfg, vers, demande, debut);
  autoriserSortie(cfg, vers, action, donnees);
  verifier(demande.message.cles === contexte(cfg, cfg.ateliers_config.id, vers) &&
    demande.message.engagement === empreinte([sel, donnees]), refus);
  const requete = signer(cfg, { phase: 'requete', ...champs, sel, defi: preuve.message.defi, donnees });
  return transmettre(cfg, vers, requete, debut);
}

export function demander(cfg, id, action, donnees = {}) {
  return proteger(() => {
    const debut = instant();
    const m = echange(cfg, id, action, donnees).message;
    if (m.protocole !== modeDefi || action !== 'sonder') return m.resultat;
    // L'âge est établi sur l'hôte de mesure. Compter tout le trajet par prudence.
    const { age, ...mesure } = m.resultat;
    const total = age + ecoule(debut);
    verifier(Number.isSafeInteger(age) && age >= 0 && total < 30_000, refus);
    return { ...mesure, date: Date.now() - total };
  }, refus);
}

// Chaque source ouvre elle-même la liaison. L'autorité vérifie aussi le reçu du destinataire.
export function relier(cfg, de, vers, groupe) {
  return proteger(() => {
    droit(cfg, de, vers, 'synchroniser');
    const donnees = { groupe, defi: randomUUID() };
    const preuve = demander(cfg, de, 'relier', { vers, donnees });
    const m = controler(cfg, vers, preuve);
    if (m.protocole === modeDefi) verifier(m.phase === 'resultat' && m.action === 'synchroniser', refus);
    verifier(m.vers === de && m.resultat === empreinte(donnees), refus);
    return empreinte(preuve);
  }, refus);
}

function traiter(cfg, m) {
  const c = cfg.ateliers_config;
  const d = m.donnees;
  switch (m.action) {
    case 'sonder': {
      const r = c.relever();
      verifier(r.profil_id === profil(cfg) && r.isole === true && r.lisible === true &&
        r.machine === cible(cfg, c.id).machine, refus);
      const mesure = { machine: r.machine, version: r.version, capacite: r.capacite, charge: r.charge,
        prerequis: r.prerequis };
      if (m.protocole !== modeDefi) return { ...mesure, date: r.date };
      const age = Date.now() - r.date;
      verifier(Number.isSafeInteger(r.date) && age >= 0 && age < 30_000, refus);
      return { ...mesure, age };
    }
    case 'temoin': return empreinte(['temoin', c.id, d.defi]);
    case 'relier': return echange(cfg, d.vers, 'synchroniser', d.donnees);
    case 'synchroniser': return empreinte(d);
    case 'revoquer': return d.id;
    case 'preparer':
    case 'maj':
    case 'restaurer':
      verifier(typeof c.maintenance === 'function', refus);
      return c.maintenance(m.action, d);
  }
}

function revoquer(r, id) {
  if (!r.revoques.includes(id)) r.revoques.push(id);
  r.liens = r.liens.filter(l => l.de !== id);
}

export function revoquerLocalement(cfg, id) {
  transaction(cfg, 'ateliers-liaisons.json', initial, r => revoquer(r, id));
}

// Entrée du sous-système, sous le compte isolé de la cible. Aucune commande libre.
export function recevoirAtelier(cfg, paquet) {
  return proteger(() => {
    const c = cfg.ateliers_config;
    const m = controler(cfg, paquet.message.de, paquet);
    const v2 = m.protocole === modeDefi;
    verifier(m.vers === c.id, refus);
    droit(cfg, m.de, m.vers, m.action);
    if (v2 && m.phase === 'ouverture') return delivrer(cfg, m);
    verifier(v2 ? m.phase === 'requete' : typeof m.nonce === 'string' && /^[0-9a-f-]{36}$/.test(m.nonce), refus);
    valider(m.action, m.donnees);
    let debut;
    transaction(cfg, 'ateliers-liaisons.json', initial, r => {
      verifier(!r.revoques.includes(m.de) && (!r.revoques.includes(c.id) ||
        (m.action === 'revoquer' && m.donnees.id === c.id)), refus);
      if (v2) debut = consommer(r, m);
      else {
        r.recus = r.recus.filter(n => n.fin >= Date.now());
        verifier(!r.recus.some(n => n.nonce === m.nonce) && m.date + duree >= Date.now(), refus);
        r.recus.push({ nonce: m.nonce, fin: m.date + duree });
      }
      if (m.action === 'revoquer') {
        const id = identifiant(m.donnees.id);
        verifier(id !== c.autorite, refus);
        revoquer(r, id);
      }
      if (m.action === 'relier') verifier(!r.revoques.includes(m.donnees.vers), refus);
      if (m.action === 'synchroniser') {
        const groupe = m.donnees.groupe;
        verifier(Array.isArray(groupe) && groupe.includes(m.de) && groupe.includes(c.id), refus);
        for (const id of groupe) {
          cible(cfg, id);
          verifier(!r.revoques.includes(id), refus);
        }
        r.liens = r.liens.filter(l => l.de !== m.de);
        r.liens.push({ de: m.de, groupe, date: v2 ? Date.now() : m.date, preuve: empreinte(m.donnees) });
      }
    });
    if (v2) verifier(Number.isFinite(ecoule(debut)), refus);
    const resultat = traiter(cfg, m);
    const reponse = { vers: m.de, reponse: empreinte(m), resultat };
    if (!v2) return signer(cfg, reponse);
    verifier(Number.isFinite(ecoule(debut)), refus);
    return signer(cfg, { phase: 'resultat', action: m.action, ...reponse });
  }, refus);
}

// À invoquer depuis le point d'entrée restreint de l'hôte après sélection du profil.
// Une seule enveloppe par processus, aucune configuration reçue sur le canal.
export function servirAtelier(cfg) {
  return proteger(() => {
    const b = Buffer.alloc(65537);
    let taille = 0;
    for (;;) {
      const n = fs.readSync(0, b, taille, b.length - taille, null);
      if (!n) break;
      taille += n;
      verifier(taille < b.length, refus);
    }
    const retour = recevoirAtelier(cfg, JSON.parse(b.toString('utf8', 0, taille)));
    fs.writeFileSync(1, JSON.stringify(retour));
  }, refus);
}

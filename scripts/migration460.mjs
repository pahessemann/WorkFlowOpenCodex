// Répétition hors ligne. Aucun import du code témoin, aucun sélecteur d'installation active.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const ancienne = '4.5.1', nouvelle = '4.6.0';
const marqueur = '.banc-460.json';
const sha = data => createHash('sha256').update(data).digest('hex');
const encoder = objet => Buffer.from(JSON.stringify(objet, null, 2) + '\n');
const entier = n => Number.isSafeInteger(n) && n >= 0;
const objet = o => !!o && typeof o === 'object' && !Array.isArray(o);
const identifiant = s => typeof s === 'string' && /^[a-z0-9][a-z0-9_.-]{0,127}$/i.test(s);
const joindre = path.join;
const prive = /^(?:\.git|\.pilote|\.ssh|\.aws|node_modules|\.env.*|.*\.(?:pem|key|pfx|p12|kdbx)|id_(?:rsa|ed25519)|organisation\.md.*|.*\.local\.json.*|profils\.index\.json|credentials.*|secrets?.*|config\.json|registre\.json|evenements\.json)$/i;

function exiger(ok, motif = 'Données synthétiques ambiguës ou invalides') {
  if (!ok) throw Object.assign(Error(motif), { code: 2 });
}

function stat(p) {
  const s = fs.lstatSync(p, { throwIfNoEntry: false });
  exiger(!s || s.isDirectory() || (s.isFile() && s.nlink === 1), 'Lien ou fichier spécial interdit');
  return s;
}

function dossier(dir) {
  exiger(stat(dir)?.isDirectory(), 'Dossier de banc absent ou invalide');
  return dir;
}

function fichier(p, limite = 1024 ** 2) {
  const s = stat(p);
  exiger(s?.isFile() && s.size <= limite, 'Fichier manquant ou trop volumineux');
  return fs.readFileSync(p);
}

function decoder(data) {
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
}

function ouvrir(banc) {
  exiger(typeof banc === 'string' && path.isAbsolute(banc), 'Chemin absolu du banc requis');
  const dir = path.resolve(banc);
  let p = path.parse(dir).root;
  exiger(p !== dir && !p.startsWith('\\\\'), 'Racine interdite');
  for (const nom of dir.slice(p.length).split(path.sep)) p = dossier(joindre(p, nom));
  exiger(path.relative(dir, fs.realpathSync.native(dir)) === '', 'Alias du banc interdit');
  const brut = fichier(joindre(dir, marqueur));
  const m = decoder(brut);
  exiger(m?.jetable === true && ['local', 'atelier'].includes(m.hote)
    && typeof m.profil_id === 'string' && /^[a-z0-9][a-z0-9_-]{0,95}$/.test(m.profil_id)
    && typeof m.version_pair === 'string', 'Marqueur de banc jetable invalide');
  return { dir, m, ancre: sha(brut), sortie: joindre(dir, 'migration') };
}

function noms(dir, attendus, facultatifs = []) {
  const liste = fs.readdirSync(dossier(dir));
  exiger(attendus.every(n => liste.includes(n)) && liste.every(n => attendus.includes(n) || facultatifs.includes(n)),
    'Contenu inattendu du banc');
  for (const nom of liste) stat(joindre(dir, nom));
  return liste;
}

// Inclure les dossiers vides, les chemins et le caractère exécutable dans l'empreinte.
function lireCode(root) {
  const entrees = [], connus = new Set();
  let total = 0;
  function visiter(dir, prefixe) {
    for (const nom of fs.readdirSync(dossier(dir)).sort()) {
      const chemin = prefixe + nom, cle = chemin.normalize().toLowerCase();
      exiger(!prive.test(nom) && !connus.has(cle) && !/[\\:<>|?*"\x00-\x1f]|[ .]$/.test(nom)
        && !/^(?:con|nul|prn|aux|com\d|lpt\d)(?:\.|$)/i.test(nom), 'Entrée de code privée ou ambiguë');
      connus.add(cle);
      const p = joindre(dir, nom), s = stat(p);
      if (s.isDirectory()) {
        entrees.push({ chemin });
        visiter(p, chemin + '/');
      } else {
        total += s.size;
        exiger(total <= 128 * 1024 ** 2, 'Copie de code trop volumineuse');
        const contenu = fichier(p, 64 * 1024 ** 2);
        entrees.push({ chemin, contenu, executable: !!(s.mode & 0o111) });
      }
    }
  }
  visiter(root, '');
  const index = new Map(entrees.map(e => [e.chemin, e.contenu]));
  exiger(index.get('SKILL.md')?.length && index.get('scripts/pilote.mjs')?.length, 'Copie du code incomplète');
  const versions = [...index.get('scripts/pilote.mjs').toString().matchAll(
    /^export\s+const\s+VERSION\s*=\s*['"](\d+\.\d+\.\d+)['"]\s*;?\s*$/gm)];
  const titre = /^# [^\r\n]*?\b(\d+\.\d+\.\d+)\s*$/m.exec(index.get('SKILL.md').toString());
  const version = versions.length === 1 ? versions[0][1] : null;
  const empreinte = sha(encoder(entrees.map(e => [e.chemin, e.contenu ? sha(e.contenu) : null, e.executable])));
  return { entrees, empreinte, version: titre && titre[1] !== version ? null : version,
    fichiers: entrees.filter(e => e.contenu).length };
}

function verifierProfil(valeur, m) {
  if (!valeur || typeof valeur !== 'object') return;
  for (const [k, v] of Object.entries(valeur)) {
    exiger(!/^(?:__proto__|constructor|prototype|.*(?:secret|token|password|credential|private_key|api_key).*)$/i.test(k),
      'Champ non autorisé dans les témoins');
    if (k === 'profil_id' || k === 'profil') exiger(v === m.profil_id, 'Profil contradictoire');
    if (k === 'hote') exiger(v === m.hote, 'Hôte contradictoire');
    verifierProfil(v, m);
  }
}

function uniques(liste, champ = 'id') {
  exiger(Array.isArray(liste));
  const ids = new Set();
  for (const element of liste) {
    exiger(objet(element) && identifiant(element[champ]) && !ids.has(element[champ]), 'Identifiant absent ou ambigu');
    ids.add(element[champ]);
  }
  return ids;
}

function convertir(config, registre, m) {
  for (const doc of [config, registre]) {
    exiger(doc?.synthetique === true && doc.hote === m.hote && doc.profil_id === m.profil_id,
      'Identité synthétique du banc non confirmée');
    verifierProfil(doc, m);
  }
  exiger(config.etat === 'etat' && objet(config.modeles) && objet(config.projets));
  exiger(entier(registre.revision) && entier(registre.reveils));
  exiger(Object.keys(registre).every(k => ['synthetique', 'hote', 'profil_id', 'revision', 'reveils',
    'campagnes', 'missions', 'rattachements'].includes(k)), 'Schéma du registre inconnu');
  const campagnes = uniques(registre.campagnes);
  const missions = uniques(registre.missions);
  uniques(registre.rattachements, 'chat');
  let actif = registre.reveils !== 0;
  let issues = 0;
  for (const c of registre.campagnes) {
    uniques(c.issues);
    for (const i of c.issues) {
      issues++;
      if (['preflight', 'en_cours', 'execution', 'revue', 'recette'].includes(i.statut)) actif = true;
      else exiger(['en_attente', 'fusionnee', 'close', 'bloquee', 'en_pause'].includes(i.statut), 'État d’issue inconnu');
    }
  }
  for (const mission of registre.missions) {
    exiger(entier(mission.mandat) && entier(mission.revision) && identifiant(mission.proprietaire));
    if (mission.campagne !== undefined) exiger(campagnes.has(mission.campagne), 'Campagne absente');
    if (!['terminee', 'close', 'en_attente', 'en_pause', 'bloquee'].includes(mission.statut)) actif = true;
  }
  for (const lien of registre.rattachements) exiger(missions.has(lien.mission), 'Rattachement sans mission');
  const rattacher = item => ({ ...item, profil_id: m.profil_id });
  const converti = { ...registre, version: nouvelle,
    campagnes: registre.campagnes.map(c => ({ ...rattacher(c), issues: c.issues.map(rattacher) })),
    missions: registre.missions.map(rattacher), rattachements: registre.rattachements.map(rattacher) };
  return { actif, converti: encoder(converti), comptages: { campagnes: campagnes.size, issues,
    missions: missions.size, rattachements: registre.rattachements.length } };
}

function entree(banc) {
  const ctx = ouvrir(banc);
  const { dir, m } = ctx;
  const source = joindre(dir, 'source'), candidat = joindre(dir, 'candidat');
  noms(source, ['code', 'config.json', 'etat']);
  noms(candidat, ['code']);
  const config = fichier(joindre(source, 'config.json'));
  const natif = m.format_etat === 'natif-4.5.1';
  exiger(natif || m.format_etat === undefined, 'Format de banc inconnu');
  let registre, conversion;
  if (natif) {
    const cfg = decoder(config);
    exiger(m.synthetique === true && entier(m.reveils) && cfg.synthetique === true
      && cfg.hote === m.hote && cfg.profil_id === m.profil_id && cfg.etat === 'etat'
      && objet(cfg.modeles) && objet(cfg.projets), 'Banc natif synthétique non confirmé');
    verifierProfil(cfg, m);
    registre = lireNatif(source);
    conversion = traduireNatif(registre, m);
  } else {
    noms(joindre(source, 'etat'), ['registre.json']);
    registre = fichier(joindre(source, 'etat', 'registre.json'));
    conversion = convertir(decoder(config), decoder(registre), m);
  }
  const avant = lireCode(joindre(source, 'code')), apres = lireCode(joindre(candidat, 'code'));
  const empreintes = { banc: ctx.ancre, source: avant.empreinte, candidat: apres.empreinte,
    config: sha(config), registre: empreinteEtat(registre), migre: empreinteEtat(conversion.converti) };
  const comptages = { ...conversion.comptages, fichiers_source: avant.fichiers, fichiers_candidat: apres.fichiers };
  const plan = encoder({ hote: m.hote, profil_id: m.profil_id, empreintes, comptages });
  const compatible = avant.version === ancienne && apres.version === nouvelle && m.version_pair === nouvelle;
  return { ...ctx, ...conversion, compatible, avant, apres, config, registre, empreintes, comptages, plan };
}

function ecrire(p, data, executable = false) {
  const fd = fs.openSync(p, 'wx', executable ? 0o700 : 0o600);
  try {
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
}

function creer(dir) {
  fs.mkdirSync(dir, { mode: 0o700 });
  return dir;
}

function deposer(dir, copie, registre, config, journal) {
  const code = creer(joindre(dir, 'code'));
  for (const e of copie.entrees) {
    const p = joindre(code, e.chemin);
    if (e.contenu) ecrire(p, e.contenu, e.executable);
    else creer(p);
  }
  ecrire(joindre(dir, 'config.json'), config);
  const etat = creer(joindre(dir, 'etat'));
  if (registre instanceof Map) {
    for (const [nom, contenu] of registre) {
      if (contenu === null) creer(joindre(dir, nom));
      else ecrire(joindre(dir, nom), contenu);
    }
  } else ecrire(joindre(etat, 'registre.json'), registre);
  if (journal) ecrire(joindre(creer(joindre(dir, 'reconciliation')), 'evenements.json'), journal);
}

function controler(dir, copie, registre, config, journal, installation = false) {
  const natif = registre instanceof Map;
  const attendus = ['code', 'etat', 'config.json'];
  if (journal) attendus.push('reconciliation');
  if (natif && installation) attendus.push('profils.index.json', 'protection.json');
  noms(dir, attendus);
  const etat = joindre(dir, 'etat');
  if (natif) verifierNatif(dir, registre, installation);
  else {
    noms(etat, ['registre.json'], installation ? ['evenements.json'] : []);
    exiger(fichier(joindre(etat, 'registre.json'), 4 * 1024 ** 2).equals(registre), 'Empreinte de copie divergente');
  }
  exiger(fichier(joindre(dir, 'config.json')).equals(config)
    && lireCode(joindre(dir, 'code')).empreinte === copie.empreinte, 'Empreinte de copie divergente');
  if (journal) {
    noms(joindre(dir, 'reconciliation'), ['evenements.json']);
    exiger(fichier(joindre(dir, 'reconciliation', 'evenements.json'), 32 * 1024 ** 2).equals(journal), 'Réconciliation divergente');
  }
}

function evenements(ctx) {
  const p = joindre(ctx.sortie, 'installation', 'etat', 'evenements.json');
  const data = stat(p) ? fichier(p) : encoder([]);
  const liste = decoder(data);
  uniques(liste);
  verifierProfil(liste, ctx.m);
  for (const e of liste) {
    exiger(e.profil_id === ctx.m.profil_id && e.hote === ctx.m.hote && entier(e.revision),
      'Événement sans identité vérifiée');
  }
  if (ctx.converti instanceof Map) {
    const ajouts = verifierNatif(joindre(ctx.sortie, 'installation'), ctx.converti, true, ctx.m);
    if (ajouts.length) {
      const tous = [...liste, ...ajouts];
      uniques(tous);
      return { data: encoder(tous), nombre: tous.length };
    }
  }
  return { data, nombre: liste.length };
}

function interrompre(options, etape) {
  exiger(options.interrompreApres !== etape, 'Interruption simulée après ' + etape);
}

// Chaque étape est préparée dans un dossier neuf. Une interruption y laisse
// les fichiers partiels à l'écart, sans les réutiliser au prochain passage.
function etape(ctx, nom, produire, verifier, options) {
  const cible = joindre(ctx.sortie, nom);
  if (!stat(cible)) {
    exiger(ctx.autorise === nom || (ctx.autorise === 'migration' && nom !== 'retour'), 'Étape absente');
    const tmp = fs.mkdtempSync(joindre(ctx.sortie, '.preparation-'));
    produire(tmp);
    interrompre(options, nom + '-copie');
    verifier(tmp);
    exiger(entree(ctx.dir).plan.equals(ctx.plan), 'Entrées modifiées pendant la répétition');
    exiger(!stat(cible), 'Étape concurrente détectée');
    fs.renameSync(tmp, cible);
    interrompre(options, nom);
  }
  verifier(dossier(cible));
}

function repeter(banc, action, options) {
  exiger(['simuler', 'migrer', 'verifier', 'rollback'].includes(action), 'Action de répétition inconnue');
  const ctx = entree(banc);
  const { dir, sortie, m, plan, config, registre, converti, avant, apres, empreintes, comptages } = ctx;
  const commun = { hote: m.hote, profil_id: m.profil_id, reveils: 0, empreintes, comptages };
  if (!ctx.compatible || ctx.actif)
    return { ...commun, ok: false, statut: ctx.compatible ? 'differe' : 'incompatible', suspendu: true };
  function resultat(statut, racine, version, journal) {
    return { ...commun, ok: true, statut, version, code: joindre(racine, 'code'),
      etat: joindre(racine, 'etat'), config: joindre(racine, 'config.json'),
      ...(registre instanceof Map && version === nouvelle && {
        index: joindre(racine, 'profils.index.json'), protection: joindre(racine, 'protection.json') }),
      ...(journal && { evenements: journal.nombre, empreinte_evenements: sha(journal.data) }) };
  }
  if (action === 'simuler') return resultat('simulation', joindre(dir, 'source'), ancienne);
  if (action !== 'verifier' && process.platform === 'win32') {
    const s = fs.statfsSync('C:\\');
    exiger(s.bavail * s.bsize >= 2 * 1024 ** 3, 'Espace système insuffisant');
  }
  if (!stat(sortie)) {
    exiger(action === 'migrer', 'Migration absente');
    creer(sortie);
  }
  ctx.autorise = action === 'migrer' ? 'migration' : action === 'rollback' ? 'retour' : null;
  const connus = ['plan', 'sauvegarde', 'installation', 'retour'];
  const existants = fs.readdirSync(dossier(sortie));
  for (const nom of existants) {
    exiger(connus.includes(nom) || /^\.preparation-[a-zA-Z0-9]{6}$/.test(nom), 'Sortie non réservée au banc');
    dossier(joindre(sortie, nom));
  }
  const presents = connus.filter(nom => existants.includes(nom));
  exiger(presents.every((nom, i) => nom === connus[i]), 'Étapes incohérentes');
  exiger(action === 'migrer' || presents.length >= 3, 'Migration incomplète');
  exiger(action !== 'migrer' || !existants.includes('retour'), 'Retour déjà effectué, utiliser un nouveau banc');

  etape(ctx, 'plan', p => ecrire(joindre(p, 'plan.json'), plan), p => {
    noms(p, ['plan.json']);
    exiger(fichier(joindre(p, 'plan.json')).equals(plan), 'Empreintes du banc modifiées');
  }, options);
  etape(ctx, 'sauvegarde', p => deposer(p, avant, registre, config),
    p => controler(p, avant, registre, config), options);
  etape(ctx, 'installation', p => deposer(p, apres, converti, config),
    p => controler(p, apres, converti, config, null, true), options);
  const journal = evenements(ctx);
  if (action === 'rollback' || existants.includes('retour')) {
    const sauvegarde = joindre(sortie, 'sauvegarde');
    etape(ctx, 'retour', p => {
      const origine = lireCode(joindre(sauvegarde, 'code'));
      deposer(p, origine, registre instanceof Map ? lireNatif(sauvegarde) : fichier(joindre(sauvegarde, 'etat', 'registre.json')),
        fichier(joindre(sauvegarde, 'config.json')), journal.data);
    }, p => {
      controler(p, avant, registre, config, journal.data);
      exiger(evenements(ctx).data.equals(journal.data), 'Événements modifiés, réconciliation à reprendre');
      controler(joindre(sortie, 'installation'), apres, converti, config, null, true);
    }, options);
    return { ...resultat('retour', joindre(sortie, 'retour'), ancienne, journal),
      reconciliation: joindre(sortie, 'retour', 'reconciliation', 'evenements.json') };
  }
  return resultat(action === 'verifier' ? 'verifie' : 'migre', joindre(sortie, 'installation'), nouvelle, journal);
}

export function migration460(banc, action, options = {}) {
  try { return repeter(banc, action, options); }
  catch (e) {
    if (e?.code === 2) throw e;
    throw Object.assign(Error('Banc inaccessible, incomplet ou illisible'), { code: 2 });
  }
}

// État natif sur banc synthétique. Le format historique à registre unique garde
// ses empreintes. Un arbre inclut aussi les chemins et les dossiers vides.
function empreinteEtat(etat) {
  if (Buffer.isBuffer(etat)) return sha(etat);
  return sha(encoder([...etat.keys()].sort().map(k => [k, etat.get(k) === null ? null : sha(etat.get(k))])));
}

const journalNatif = /^etat\/(?:tableau-actions\.jsonl|decisions-hors-campagne\.md|campagnes\/[a-z0-9-]+\.decisions\.md)$/;
const dossierNatif = /^(?:campagnes|clear|coordination(?:\/[a-zA-Z0-9_-]+(?:\/vues)?)?)$/;
const fichierNatif = /^(?:chats\.json|aide\.json|assistance\.json|liaisons-coordination\.json|clear\/relais\.json|campagnes\/[a-zA-Z0-9_-]+\.json|coordination\/[a-zA-Z0-9_-]+\/(?:registre\.json|vues\/[a-zA-Z0-9_-]+\.md))$/;

function lireNatif(dir, installation = false) {
  dossier(dir);
  const etat = new Map(), vus = new Set();
  let total = 0;
  function parcourir(prefixe) {
    const rep = dossier(joindre(dir, 'etat', prefixe));
    for (const nom of fs.readdirSync(rep).sort()) {
      const rel = prefixe + nom, cle = 'etat/' + rel, p = joindre(rep, nom);
      exiger(!vus.has(cle.toLowerCase()) && !/^(?:con|nul|prn|aux|com\d|lpt\d)(?:\.|$)/i.test(nom),
        'Nom d’état ambigu');
      vus.add(cle.toLowerCase());
      if (stat(p).isDirectory()) {
        exiger(dossierNatif.test(rel), 'Dossier d’état non pris en charge');
        etat.set(cle, null);
        parcourir(rel + '/');
      } else {
        exiger(fichierNatif.test(rel) || journalNatif.test(cle) || (installation && rel === 'evenements.json'),
          'Fichier d’état non pris en charge ou verrou présent');
        const data = fichier(p, 8 * 1024 ** 2);
        total += data.length;
        exiger(total <= 16 * 1024 ** 2, 'État natif trop volumineux');
        etat.set(cle, data);
      }
    }
  }
  parcourir('');
  if (installation) {
    for (const nom of ['profils.index.json', 'protection.json']) etat.set(nom, fichier(joindre(dir, nom), 8 * 1024 ** 2));
  }
  return etat;
}

function validerJournal(nom, octets, m) {
  const texte = new TextDecoder('utf-8', { fatal: true }).decode(octets);
  exiger(!texte || texte.endsWith('\n'), 'Écriture de journal incomplète');
  if (nom.endsWith('.jsonl')) {
    for (const ligne of texte.split('\n').filter(Boolean)) {
      const e = JSON.parse(ligne);
      exiger(objet(e) && typeof e.le === 'string' && Number.isFinite(Date.parse(e.le)), 'Événement natif invalide');
      if (m) verifierProfil(e, m);
    }
  }
}

// Seuls les journaux peuvent croître. Même une suppression suivie d'un retour
// à une version antérieure du journal d'origine est refusée.
function verifierNatif(dir, attendu, installation, m) {
  const observe = lireNatif(dir, installation), ajouts = [];
  if (installation) observe.delete('etat/evenements.json'); // Contrôlé par evenements().
  for (const nom of new Set([...attendu.keys(), ...observe.keys()])) {
    const a = attendu.get(nom), b = observe.get(nom);
    exiger(b !== undefined, 'État natif incomplet');
    if (a === null && b === null || Buffer.isBuffer(a) && a.equals(b)) continue;
    const origine = a ?? Buffer.alloc(0);
    exiger(installation && journalNatif.test(nom) && b.length > origine.length
      && b.subarray(0, origine.length).equals(origine), 'Empreinte de l’état natif divergente');
    if (nom.startsWith('etat/campagnes/'))
      exiger(attendu.has(nom.replace('.decisions.md', '.json')), 'Journal sans campagne');
    const supplement = b.subarray(origine.length);
    validerJournal(nom, supplement, m);
    if (m) ajouts.push({ id: sha(nom + ':' + sha(supplement)), hote: m.hote, profil_id: m.profil_id,
      fichier: nom, position: origine.length, sha256: sha(supplement), contenu_base64: supplement.toString('base64') });
  }
  return ajouts;
}

function jsonNatif(data, m) {
  const valeur = decoder(data);
  // JSON.parse garde la dernière occurrence. Détecter aussi les clés échappées
  // pour ne perdre aucun identifiant lors de la conversion.
  const pile = [];
  const texte = new TextDecoder().decode(data);
  for (const [mot] of texte.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}]/g)) {
    if (mot === '{') pile.push(new Set());
    else if (mot === '}') pile.pop();
    else if (mot.endsWith(':')) {
      const cle = JSON.parse(mot.slice(0, -1));
      exiger(!pile.at(-1).has(cle), 'Clé JSON dupliquée');
      pile.at(-1).add(cle);
    }
  }
  verifierProfil(valeur, m);
  return valeur;
}

const roles451 = new Set(['AUTO', 'SUP', 'MS', 'DEV', 'CADRE', 'PROTO', 'TEST', 'RELAIS', 'BILAN', 'AIDE', 'ARCHI', 'PROJET']);
const idFil = s => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,160}$/.test(s) && !Object.hasOwn(Object.prototype, s);
const clos = c => c.clos || ['archive', 'clos'].includes(c.statut);

function traduireNatif(registre, m) {
  const profil_id = m.profil_id;
  exiger(idFil(profil_id) && profil_id.length <= 63 && !['creer', 'modifier', 'defaut', 'desactiver'].includes(profil_id));
  const converti = new Map(registre), docs = new Map(), campagnes = new Map(), suivis = new Map();
  const proteges = new Set(), dossiers = [], rattachements = {};
  const comptages = { chats: 0, ecartes: 0, campagnes: 0, issues: 0, dossiers: 0, missions: 0, messages: 0 };
  let actif = m.reveils !== 0;
  for (const [nom, contenu] of registre) {
    if (journalNatif.test(nom)) validerJournal(nom, contenu, m);
    if (contenu === null || !nom.endsWith('.json')) continue;
    const doc = jsonNatif(contenu, m);
    docs.set(nom, doc);
    if (nom.startsWith('etat/campagnes/')) {
      if (objet(doc) && !Object.hasOwn(doc, 'id') && !Object.hasOwn(doc, 'items')
        && identifiant(doc.issue) && Array.isArray(doc.criteres)) continue;
      exiger(identifiant(doc?.id) && nom === 'etat/campagnes/' + doc.id + '.json' && identifiant(doc.projet)
        && ['brouillon', 'en_cours', 'en_pause', 'close'].includes(doc.statut)
        && ['auto', 'supervise'].includes(doc.mode) && Array.isArray(doc.items), 'Campagne native incohérente');
      const issues = new Map();
      for (const item of doc.items) {
        exiger(['milestone', 'issue_standalone'].includes(item.type), 'Type d’élément inconnu');
        for (const i of item.type === 'milestone' ? item.issues : [item]) {
          exiger(identifiant(i.linear_id) && !issues.has(i.linear_id), 'Issue absente ou dupliquée');
          if (['preflight', 'en_cours', 'revue', 'recette'].includes(i.statut)) actif = true;
          else exiger(['en_attente', 'fusionnee', 'close', 'bloquee', 'en_pause'].includes(i.statut), 'État d’issue inconnu');
          issues.set(i.linear_id, i);
        }
      }
      campagnes.set(doc.id, { doc, issues });
      comptages.issues += issues.size;
      converti.set(nom, encoder({ ...doc, profil_id }));
    } else if (nom.startsWith('etat/coordination/')) {
      exiger(identifiant(doc.id) && nom === 'etat/coordination/' + doc.id + '/registre.json'
        && doc.schema === 1 && entier(doc.version) && objet(doc.roles) && objet(doc.messages)
        && objet(doc.m?.projet) && entier(doc.m.revision) && objet(doc.m.missions), 'Dossier de coordination incompatible');
      dossiers.push(doc);
      converti.set(nom, encoder({ ...doc, profil_id }));
    }
  }
  for (const nom of registre.keys()) {
    if (nom.endsWith('.decisions.md')) exiger(campagnes.has(nom.slice('etat/campagnes/'.length, -'.decisions.md'.length)), 'Journal orphelin');
    if (/^etat\/coordination\/[^/]+$/.test(nom)) exiger(docs.has(nom + '/registre.json'), 'Dossier sans registre');
  }
  const chats = docs.get('etat/chats.json');
  exiger(objet(chats), 'Registre de chats natif requis');
  for (const [id, c] of Object.entries(chats)) {
    exiger(idFil(id) && objet(c) && (c.chat_id === undefined || c.chat_id === id), 'Identité de chat contradictoire');
    const ancien = c.workflow === undefined && roles451.has(c.role)
      && !c.historique?.some(h => h.action === 'ménage : rattaché au registre');
    if (c.workflow !== '$dev' && !ancien) { comptages.ecartes++; continue; }
    exiger(roles451.has(c.role) && ['actif', 'attente_go', 'bloque', 'clos', 'archive', 'a_creer'].includes(c.statut),
      'Rôle ou statut de chat inconnu');
    if (c.clear_source || c.relance_demandee || c.statut === 'a_creer') actif = true;
    suivis.set(id, { ...c, workflow: '$dev', chat_id: id, profil_id });
    if (!id.startsWith('a_creer-')) rattachements[sha(id)] = profil_id;
  }
  function actuel(id) {
    const vus = new Set();
    while (true) {
      const c = suivis.get(id);
      exiger(c && !vus.has(id), 'Rattachement absent ou circulaire');
      if (!c.remplace_par) return c;
      const prochain = suivis.get(c.remplace_par);
      exiger(clos(c) && prochain?.role === c.role && !!prochain.prive === !!c.prive
        && (prochain.remplace === id || id.startsWith('a_creer-')), 'Relais contradictoire');
      vus.add(id);
      id = c.remplace_par;
    }
  }
  function proteger(id, roles, projet, campagne, garder = true) {
    const c = actuel(id);
    exiger(roles.includes(c.role) && (!garder || !clos(c)) && (!projet || !c.projet || c.projet === projet)
      && (!campagne || !c.campagne || c.campagne === campagne), 'Rôle ou rattachement incompatible');
    if (garder) proteges.add(c.chat_id);
    return c;
  }
  const permanents = new Set();
  for (const [id, c] of suivis) {
    actuel(id);
    if (c.remplace) {
      const ancien = suivis.get(c.remplace);
      exiger(ancien?.remplace_par === id, 'Prédécesseur incohérent');
      if (ancien.statut !== 'archive') actif = true;
    }
    const campagne = c.campagne || (c.lien?.type === 'campagne' && c.lien.id);
    if (c.lien?.type === 'campagne') exiger(c.lien.id === campagne);
    if (campagne && campagne !== 'hors-campagne') {
      const cible = campagnes.get(campagne);
      exiger(cible && (!c.projet || c.projet === cible.doc.projet), 'Campagne de chat inconnue');
      const issue = c.issue || (c.lien?.type === 'issue' && c.lien.id);
      if (c.lien?.type === 'issue') exiger(issue === c.lien.id);
      if (issue) exiger(cible.issues.has(issue), 'Issue de chat inconnue');
    }
    if (['ARCHI', 'AIDE'].includes(c.role) && !clos(c)) {
      const cle = c.role === 'ARCHI' ? 'archi' : c.canal ?? 'accueil';
      exiger(!permanents.has(cle), 'Responsable permanent ambigu');
      permanents.add(cle);
      proteges.add(id);
    }
  }
  for (const [canal, fichier] of [['accueil', 'aide'], ['aide', 'assistance']]) {
    const ref = docs.get('etat/' + fichier + '.json');
    if (ref !== undefined) {
      const c = proteger(ref.chat_id, ['AIDE']);
      exiger((c.canal ?? 'accueil') === canal && ref.chat_id === c.chat_id, 'Canal permanent contradictoire');
    }
  }
  for (const { doc: c, issues } of campagnes.values()) {
    const garder = c.statut === 'en_cours';
    for (const [id, role] of [[c.chat, c.mode === 'supervise' ? 'SUP' : 'AUTO'], [c.voie_recette?.chat, 'TEST']]) {
      if (!id) continue;
      const chat = proteger(id, [role], c.projet, c.id, garder);
      exiger(!garder || id === chat.chat_id, 'Campagne liée à un ancien responsable');
    }
    for (const i of issues.values()) if (i.cadreur?.chat) {
      const cadre = proteger(i.cadreur.chat, ['CADRE'], c.projet, c.id, garder && i.statut !== 'close');
      exiger(!cadre.issue || cadre.issue === i.linear_id, 'Cadreur rattaché à une autre issue');
    }
  }
  const transfert = docs.get('etat/clear/relais.json');
  if (transfert !== undefined) {
    if (transfert.statut === 'en_cours') actif = true;
    else {
      exiger(['termine', 'restaure'].includes(transfert.statut) && suivis.has(transfert.ancien)
        && idFil(transfert.nouveau) && !transfert.fichiers, 'Transfert non vérifiable');
      if (transfert.statut === 'termine')
        exiger(suivis.get(transfert.ancien).remplace_par === transfert.nouveau, 'Relais non confirmé');
    }
  }
  const liaisons = docs.get('etat/liaisons-coordination.json') ?? [];
  exiger(Array.isArray(liaisons));
  for (const lien of liaisons) {
    exiger(m.hote === 'local' && identifiant(lien.id) && identifiant(lien.projet)
      && (lien.alias === 'cadre' || lien.alias?.startsWith('specialiste-')), 'Liaison locale invalide');
    exiger(!proteger(lien.chat, ['CADRE'], lien.projet).prive, 'Liaison privée interdite');
  }

  const principaux = new Map();
  for (const r of dossiers) {
    const { projet, missions, sujets, decisions } = r.m;
    exiger(identifiant(projet.id) && objet(sujets) && objet(decisions) && r.roles.cadre,
      'Mémoire de coordination incomplète');
    const campagne = campagnes.get(projet.campagne)?.doc;
    if (projet.campagne) exiger(campagne?.projet === projet.id, 'Campagne du dossier incompatible');
    // Un acteur décrit seulement sur l'autre hôte ne constitue pas un lien vérifié.
    exiger(!r.poste || !Object.keys(r.poste).length, 'Rattachement interhôte à vérifier séparément');
    for (const [mission, issue] of Object.entries(r.issues ?? {})) {
      exiger(Object.hasOwn(missions, mission) && campagnes.get(projet.campagne)?.issues.has(issue),
        'Rattachement de mission à une issue inconnue');
    }
    const attribuees = new Set();
    const obligatoires = new Set(r.clos ? [] : ['cadre']);
    for (const [id, x] of Object.entries(r.messages)) {
      exiger(id === x.id && x.de !== x.vers && Object.hasOwn(r.roles, x.de) && Object.hasOwn(r.roles, x.vers)
        && (!x.mission || Object.hasOwn(missions, x.mission))
        && ['envoyee', 'recue', 'traitement', 'attente', 'resultat', 'cloturee'].includes(x.etat),
      'Message de coordination incohérent');
      if (x.etat !== 'cloturee') {
        exiger(!r.clos, 'Dossier clos avec demande ouverte');
        if (x.mission) {
          const responsable = missions[x.mission].responsable;
          exiger(!attribuees.has(x.mission) && (!responsable || responsable === x.vers),
            'Attribution de mission contradictoire');
          attribuees.add(x.mission);
        }
        obligatoires.add(x.de);
        obligatoires.add(x.vers);
        if (x.etat === 'traitement' || x.envoi || x.relais) actif = true;
      }
      comptages.messages++;
    }
    for (const [id, mission] of Object.entries(missions)) {
      exiger(id === mission.id && entier(mission.revision) && Object.hasOwn(sujets, mission.sujet)
        && (!mission.responsable || Object.hasOwn(r.roles, mission.responsable))
        && (!mission.campagne || mission.campagne === projet.campagne)
        && ['prete', 'en_cours', 'terminee', 'bloquee', 'a_revoir'].includes(mission.etat)
        && (!r.clos || mission.etat === 'terminee'), 'Mission native incohérente');
      for (const dep of mission.dependances) exiger(dep !== id && Object.hasOwn(missions, dep), 'Dépendance absente');
      for (const d of mission.decisions) {
        exiger(Object.hasOwn(decisions, d) && entier(mission.revisions[d])
          && mission.revisions[d] <= decisions[d].revision, 'Révision de décision incompatible');
        if (mission.revisions[d] !== decisions[d].revision && mission.etat !== 'a_revoir') actif = true;
      }
      if (mission.etat === 'en_cours') actif = true;
      if (mission.etat !== 'terminee' && mission.responsable) obligatoires.add(mission.responsable);
      comptages.missions++;
    }
    const acteurs = new Set();
    for (const [alias, id] of Object.entries(r.roles)) {
      const roles = alias === 'cadre' || alias.startsWith('specialiste-') ? ['CADRE']
        : alias === 'auto' ? ['AUTO', 'SUP'] : alias.startsWith('dev-') ? ['DEV', 'TEST'] : [];
      const c = proteger(id, roles, projet.id, projet.campagne, obligatoires.has(alias));
      exiger(!!c.prive === !!projet.prive && !acteurs.has(c.chat_id), 'Responsable ambigu ou confidentialité incompatible');
      acteurs.add(c.chat_id);
      if (alias === 'auto' && campagne) exiger(campagne.chat === c.chat_id, 'Autre orchestrateur');
      if (!r.clos && alias === 'cadre') {
        exiger(!principaux.has(projet.id) || principaux.get(projet.id) === c.chat_id, 'Deux responsables principaux');
        principaux.set(projet.id, c.chat_id);
      }
    }
  }

  // Les entrées non rattachées restent exclusivement dans la sauvegarde 4.5.1.
  converti.set('etat/chats.json', encoder(Object.fromEntries(suivis)));
  converti.set('profils.index.json', encoder({ version: 1, revision: 1, defaut: null,
    profils: { [profil_id]: { actif: false, visibilite: 'confidentielle' } }, fils: rattachements }));
  converti.set('protection.json', encoder({ version: 1, profil_id, hote: m.hote,
    fils: [...proteges].map(sha).sort() }));
  Object.assign(comptages, { campagnes: campagnes.size, dossiers: dossiers.length, chats: suivis.size,
    rattachements: Object.keys(rattachements).length, proteges: proteges.size });
  return { actif, converti, comptages };
}

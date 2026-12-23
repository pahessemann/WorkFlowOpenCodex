// Exécuter depuis l’installation du skill. Le répertoire courant peut être un projet.
import { linkSync, lstatSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const socle = new URL('../WORKFLOW.md', import.meta.url);
const racine = fileURLToPath(new URL('../', import.meta.url));

function lire(fichier, nom) {
  const octets = readFileSync(fichier);
  if (octets.includes(0)) throw new Error(`${nom} doit être un texte Markdown UTF-8.`);
  const contenu = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(octets);
  if (!contenu.trim()) throw new Error(`${nom} est vide.`);
  return contenu;
}

function installer(source, politique) {
  if (lstatSync(politique, { throwIfNoEntry: false })) return 'Politique existante conservée.';
  const contenu = lire(source, 'Le profil validé');
  const temporaire = path.join(path.dirname(politique), '.organisation-' + randomUUID() + '.tmp');
  writeFileSync(temporaire, contenu, { flag: 'wx', mode: 0o600 });
  try {
    // Le profil devient visible en entier et une installation concurrente est préservée.
    linkSync(temporaire, politique);
  } catch (erreur) {
    if (erreur.code !== 'EEXIST') throw erreur;
    return 'Politique existante conservée.';
  } finally {
    unlinkSync(temporaire);
  }
  return 'Politique installée.';
}

function routagePresent(base) {
  return ['profils.local.json', 'profils.index.json'].some(nom =>
    lstatSync(path.join(base, nom), { throwIfNoEntry: false }));
}

try {
  const [commande, ...args] = process.argv.slice(2);
  if (!['lire', 'installer'].includes(commande)) throw new Error();
  const source = commande === 'installer' ? args.shift() : undefined;
  if (commande === 'installer' && (!source || source.startsWith('--'))) throw new Error();
  const options = {};
  while (args.length) {
    const option = args.shift();
    if (option === '--perso' && !options.perso) options.perso = true;
    else if (['--profil', '--chat', '--parent', '--projet'].includes(option) && args.length &&
      !Object.hasOwn(options, option.slice(2))) options[option.slice(2)] = args.shift();
    else throw new Error();
  }
  const fichier = process.env.PILOTE_CONFIG || path.join(racine, 'poste.local.json');
  const base = path.dirname(path.resolve(fichier));
  // L’installation initiale historique reste autonome, même sans les autres scripts.
  const gere = Object.keys(options).length || ['PILOTE_PROFILS', 'PILOTE_PROFIL', 'PILOTE_CHAT', 'PILOTE_PERSO']
    .some(cle => process.env[cle] !== undefined) || routagePresent(base) || routagePresent(racine);
  const profils = gere ? await import('./profils.mjs') : null;
  const politique = path.join(racine, 'ORGANISATION.md');
  const ancre = lstatSync(path.join(racine, '.autorite-470'), {throwIfNoEntry:false}) ||
    (lstatSync(path.join(racine,'scripts','autorite.mjs'),{throwIfNoEntry:false}) && (await import('./autorite.mjs')).installationActive(racine));
  if (ancre && commande === 'installer') throw Error('Politique administrée par ARCHI');
  if (commande === 'installer') {
    const cible = gere ? profils.installationProfil(fichier, options, source) : { politique, source };
    console.log(installer(cible.source, cible.politique));
  } else {
    const profil = gere ? profils.lirePolitiqueProfil(fichier,options) : null;
    if(profil?.personnel) {
      process.stdout.write('CONSIGNES.md\n'+profil.texte+'\n');
    } else {
      const organisation = profil ? profil.texte : ancre ? (await import('./autorite.mjs')).politiqueActive(path.resolve(racine)) : lire(politique, 'ORGANISATION.md');
      const workflow = lire(socle, 'WORKFLOW.md');
      process.stdout.write('WORKFLOW.md\n' + workflow + '\nORGANISATION.md\n' + organisation + '\n');
    }
  }
} catch {
  console.error('ORGANISATION.md inaccessible. Vérifier la sélection du profil et son installation.');
  process.exitCode = 1;
}

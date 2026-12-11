// Exécuter depuis l’installation du skill. Le répertoire courant peut être un projet.
import { linkSync, lstatSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const socle = new URL('../WORKFLOW.md', import.meta.url);
const politique = new URL('../ORGANISATION.md', import.meta.url);

function lire(fichier, nom) {
  const octets = readFileSync(fichier);
  if (octets.includes(0)) throw new Error(`${nom} doit être un texte Markdown UTF-8.`);
  const contenu = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(octets);
  if (!contenu.trim()) throw new Error(`${nom} est vide.`);
  return contenu;
}

function installer(source) {
  if (lstatSync(politique, { throwIfNoEntry: false })) return 'Politique existante conservée.';
  const contenu = lire(source, 'Le profil validé');
  const temporaire = new URL('../.organisation-' + randomUUID() + '.tmp', import.meta.url);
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

try {
  const [commande, source, ...suite] = process.argv.slice(2);
  if (commande === 'installer' && source && !suite.length) {
    console.log(installer(source));
  } else if (commande === 'lire' && !source) {
    const workflow = lire(socle, 'WORKFLOW.md');
    const organisation = lire(politique, 'ORGANISATION.md');
    process.stdout.write(`WORKFLOW.md\n${workflow}\nORGANISATION.md\n${organisation}\n`);
  } else {
    throw new Error('Usage : organisation.mjs lire | installer <fichier-UTF-8-validé>');
  }
} catch (erreur) {
  console.error(erreur.message);
  process.exitCode = 1;
}

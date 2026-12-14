// Installer les deux skills à partir des objets Git de la révision validée.
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const [clone, destination = path.join(homedir(), '.agents', 'skills')] = process.argv.slice(2);
if (!clone) throw Error('Usage : node scripts/installer-hairline.mjs <clone de Hairline> [racine des skills]');
const revision = '034f4bf9902c6adcf3cf39d82f85e6010cb4e094';
const git = (...args) => execFileSync('git', ['--no-replace-objects', '-C', clone, ...args], { windowsHide: true });
const racine = path.resolve(destination);
const ajouts = [];

for (const nom of ['hairline-create', 'hairline-adopt']) {
  const arbre = revision + ':skills/' + nom;
  const noms = git('ls-tree', '-rz', '--name-only', arbre).toString().split('\0').filter(Boolean);
  if (!noms.includes('SKILL.md')) throw Error('Skill incomplet : ' + nom);
  const fichiers = new Map(noms.map(f => [f, git('show', arbre + '/' + f)]));
  fichiers.set('LICENSE', git('show', revision + ':LICENSE'));
  fichiers.set('agents/openai.yaml', Buffer.from('policy:\n  allow_implicit_invocation: false\n'));
  const cible = path.join(racine, nom);
  if (fs.lstatSync(cible, { throwIfNoEntry: false })) {
    if (!fs.lstatSync(cible).isDirectory()) throw Error('Destination inattendue : ' + cible);
    for (const [f, contenu] of fichiers) {
      const local = path.join(cible, f);
      if (fs.realpathSync(local) !== path.join(fs.realpathSync(cible), f) || !fs.readFileSync(local).equals(contenu))
        throw Error('Installation existante différente, à sauvegarder avant mise à jour : ' + local);
    }
    console.log(nom + ' déjà vérifié');
  } else {
    ajouts.push({ nom, fichiers, cible });
  }
}
fs.mkdirSync(racine, { recursive: true });
for (const { nom, fichiers, cible } of ajouts) {
  // Préparer à côté des racines découvertes. Un rejeu reprend après le dernier renommage.
  const stage = fs.mkdtempSync(path.join(path.dirname(racine), '.installation-' + nom + '-'));
  for (const [f, contenu] of fichiers) {
    const sortie = path.join(stage, f);
    fs.mkdirSync(path.dirname(sortie), { recursive: true });
    fs.writeFileSync(sortie, contenu, { flag: 'wx' });
  }
  fs.renameSync(stage, cible);
  console.log(nom + ' installé · ' + revision);
}

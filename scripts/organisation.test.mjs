import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, statSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const depot = fileURLToPath(new URL('../', import.meta.url));

test('première installation, lecture depuis un projet et réinstallation avec profil personnalisé', (t) => {
  const essai = mkdtempSync(path.join(tmpdir(), 'organisation-'));
  t.after(() => rmSync(essai, { recursive: true, force: true })); // Installation fictive jetable.
  const skill = path.join(essai, 'skills', 'dev');
  function copierVersion(destination) {
    mkdirSync(path.join(destination, 'scripts'), { recursive: true });
    for (const fichier of ['SKILL.md', 'WORKFLOW.md', 'scripts/organisation.mjs']) {
      copyFileSync(path.join(depot, fichier), path.join(destination, fichier));
    }
  }
  copierVersion(skill);
  const entree = readFileSync(path.join(skill, 'SKILL.md'), 'utf8');
  const lecture = entree.match(/`node (scripts\/organisation\.mjs) (lire)`/);
  assert.ok(lecture, 'Le skill doit indiquer la commande de lecture de cette installation');
  const executer = (...args) => spawnSync(process.execPath, [path.join(skill, lecture[1]), ...args], {
    cwd: essai, encoding: 'utf8'
  });

  // Le projet peut contenir un document homonyme sans influer sur le chargement.
  writeFileSync(path.join(essai, 'ORGANISATION.md'), 'Profil du mauvais dossier.');
  const manquant = executer(lecture[2]);
  assert.notEqual(manquant.status, 0);
  assert.match(manquant.stderr, /ORGANISATION\.md/);
  const source = path.join(essai, 'regles-validees.md');
  writeFileSync(source, '   ');
  assert.notEqual(executer('installer', source).status, 0);
  writeFileSync(source, 'Profil au mauvais encodage', 'utf16le');
  assert.notEqual(executer('installer', source).status, 0);
  const politique = '# Équipe Mosaïque\n\nLa coordinatrice approuve la livraison sur le banc Indigo.\n';
  writeFileSync(source, politique);
  const creation = executer('installer', source);
  assert.equal(creation.status, 0, creation.stderr);
  const fichier = path.join(skill, 'ORGANISATION.md');
  if (process.platform !== 'win32') assert.equal(statSync(fichier).mode & 0o777, 0o600);
  assert.equal(readFileSync(fichier, 'utf8'), politique);

  function verifierLecture(profil) {
    const sortie = executer(lecture[2]);
    assert.equal(sortie.status, 0, sortie.stderr);
    const socle = readFileSync(path.join(skill, 'WORKFLOW.md'), 'utf8');
    assert.equal(sortie.stdout, `WORKFLOW.md\n${socle}\nORGANISATION.md\n${profil}\n`);
  }
  verifierLecture(politique);
  const personnalise = politique + 'Recette réservée à l’équipe Jade.\r\n';
  writeFileSync(fichier, personnalise);
  const avant = readFileSync(fichier);
  copierVersion(skill);
  const reprise = executer('installer', source);
  assert.equal(reprise.status, 0, reprise.stderr);
  assert.match(reprise.stdout, /existante conservée/);
  assert.deepEqual(readFileSync(fichier), avant);
  verifierLecture(personnalise);

  const autre = path.join(essai, 'autre-poste', 'dev');
  copierVersion(autre);
  const importe = spawnSync(process.execPath, [path.join(autre, lecture[1]), 'installer', fichier]);
  assert.equal(importe.status, 0, importe.stderr.toString());
  assert.deepEqual(readFileSync(path.join(autre, 'ORGANISATION.md')), avant);

  writeFileSync(fichier, '');
  assert.equal(executer('installer', source).status, 0);
  assert.equal(readFileSync(fichier).length, 0);
  assert.notEqual(executer(lecture[2]).status, 0);
});

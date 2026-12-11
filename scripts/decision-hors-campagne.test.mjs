import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('decision hors campagne accepte un rejeu sans créer de campagne', () => {
  const etat = fs.mkdtempSync(path.join(os.tmpdir(), 'journal-test-'));
  try {
    const config = path.join(etat, 'config.json');
    fs.writeFileSync(config, JSON.stringify({ etat, hote: 'local', modeles: {} }));
    const pilote = fileURLToPath(new URL('./pilote.mjs', import.meta.url));
    const ecrire = (...args) => spawnSync(process.execPath, [pilote, 'decision', 'hors-campagne', ...args], {
      encoding: 'utf8', env: { ...process.env, PILOTE_CONFIG: config },
    });
    for (let i = 0; i < 2; i++) {
      const r = ecrire('TEST-1', 'Choix de test.');
      assert.equal(r.status, 0, r.stderr);
    }
    assert.notEqual(ecrire('TEST-2').status, 0);
    const lignes = fs.readFileSync(path.join(etat, 'decisions-hors-campagne.md'), 'utf8').trim().split('\n');
    assert.equal(lignes.length, 1);
    assert.match(lignes[0], / · TEST-1 · Choix de test\.$/);
    assert.equal(fs.existsSync(path.join(etat, 'campagnes')), false);
    // Même un nom de campagne historique identique ne doit pas recevoir un choix privé.
    const campagnes = path.join(etat, 'campagnes');
    fs.mkdirSync(campagnes);
    fs.writeFileSync(path.join(campagnes, 'hors-campagne.json'), JSON.stringify({ id: 'hors-campagne', items: [] }));
    assert.equal(ecrire('TEST-2', 'Choix privé.').status, 0);
    assert.equal(fs.existsSync(path.join(campagnes, 'hors-campagne.decisions.md')), false);
  } finally {
    fs.rmSync(etat, { recursive: true, force: true }); // Fixture temporaire.
  }
});

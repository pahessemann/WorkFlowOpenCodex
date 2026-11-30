import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as D from './deployeur.mjs';

const cfg = { etat: fs.mkdtempSync(path.join(os.tmpdir(), 'pilote-deployeur-')), deploiement: { applications: { 'mon-api': 'mon-api' } } };
const code = (f) => { try { f(); return null; } catch (e) { return e.titre; } };

test('v3.6 : la production est refusée par le pilote, ano et pp admis, autre environnement refusé', () => {
  assert.equal(code(() => D.verifierEnvironnement(cfg, 'prod')), 'PRODUCTION REFUSÉE');
  assert.equal(code(() => D.verifierEnvironnement(cfg, 'production')), 'PRODUCTION REFUSÉE');
  assert.equal(code(() => D.verifierEnvironnement(cfg, 'recette')), 'ENVIRONNEMENT NON AUTORISÉ');
  assert.equal(D.verifierEnvironnement(cfg, 'ANO'), 'ano'); assert.equal(D.verifierEnvironnement(cfg, 'pp'), 'pp');
});

test('v3.6 : le compte vient d’un fichier privé, jamais affiché ; absent ou incomplet, refus explicite', () => {
  const f = path.join(cfg.etat, 'deploy.env');
  assert.equal(code(() => D.lireCompte(f)), 'COMPTE DÉPLOYEUR ABSENT');
  fs.writeFileSync(f, '# test\nDEPLOYEUR_LOGIN=agent\nDEPLOYEUR_PASSWORD=\n');
  assert.equal(code(() => D.lireCompte(f)), 'COMPTE DÉPLOYEUR INCOMPLET');
  fs.writeFileSync(f, 'DEPLOYEUR_URL=https://deploy.exemple/\nDEPLOYEUR_LOGIN=agent\nDEPLOYEUR_PASSWORD=s3cret-de-test\n');
  const c = D.lireCompte(f); assert.equal(c.login, 'agent'); assert.equal(c.url, 'https://deploy.exemple');
  assert.ok(!JSON.stringify(D.reglages(cfg)).includes('s3cret'), 'les réglages ne portent jamais le secret');
});

test('v3.6 : un projet du workflow se traduit en application du déployeur ; un SHA court ou une source absente sont refusés avant tout appel', async () => {
  assert.equal(D.applicationDe(cfg, 'mon-api'), 'mon-api'); assert.equal(D.applicationDe(cfg, 'mon-app'), 'mon-app');
  const sans = { ...cfg, deploiement: { ...cfg.deploiement, compte_fichier: path.join(cfg.etat, 'absent.env') } };
  await assert.rejects(D.plan(sans, 'mon-api', 'ano', { sha: 'abc123' }), (e) => e.titre === 'COMPTE DÉPLOYEUR ABSENT');
  await assert.rejects(D.livrer(sans, 'mon-api', 'prod', { sha: 'a'.repeat(40) }), (e) => e.titre === 'PRODUCTION REFUSÉE');
});


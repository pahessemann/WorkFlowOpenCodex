import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as D from './deployeur.mjs';

const cfg = { etat: fs.mkdtempSync(path.join(os.tmpdir(), 'pilote-deployeur-')), deploiement: { environnements: ['integration', 'demo'], applications: { 'mon-api': 'mon-api' } } };
const code = (f) => { try { f(); return null; } catch (e) { return e.titre; } };

test('v3.6 : la production est refusée par le pilote, seules les cibles configurées sont admises, autre environnement refusé', () => {
  for (const environnements of [undefined, [], 'integration']) {
    assert.equal(code(() => D.verifierEnvironnement({ deploiement: { environnements } }, 'integration')), 'ENVIRONNEMENT NON AUTORISÉ');
  }
  assert.equal(code(() => D.verifierEnvironnement({ deploiement: { environnements: ['prod'] } }, 'PROD')), 'PRODUCTION REFUSÉE');
  assert.equal(code(() => D.verifierEnvironnement(cfg, 'prod')), 'PRODUCTION REFUSÉE');
  assert.equal(code(() => D.verifierEnvironnement(cfg, 'production')), 'PRODUCTION REFUSÉE');
  assert.equal(code(() => D.verifierEnvironnement(cfg, 'recette')), 'ENVIRONNEMENT NON AUTORISÉ');
  assert.equal(D.verifierEnvironnement(cfg, 'INTEGRATION'), 'integration'); assert.equal(D.verifierEnvironnement(cfg, 'demo'), 'demo');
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
  await assert.rejects(D.plan(sans, 'mon-api', 'integration', { sha: 'abc123' }), (e) => e.titre === 'SHA INVALIDE');
  await assert.rejects(D.versions(sans, 'autre'), (e) => e.titre === 'ENVIRONNEMENT NON AUTORISÉ');
  await assert.rejects(D.plan(sans, 'mon-api', 'autre', { ref: 'main' }), (e) => e.titre === 'ENVIRONNEMENT NON AUTORISÉ');
  await assert.rejects(D.livrer(sans, 'mon-api', 'prod', { sha: 'a'.repeat(40) }), (e) => e.titre === 'PRODUCTION REFUSÉE');
});


test('la livraison manuelle protège le projet et son identifiant au catalogue', async () => {
  const local = { deploiement: { applications: { projet: 'api' }, environnements: ['integration'] }, livraison_manuelle: ['projet'] };
  for (const nom of ['projet', 'api']) {
    await assert.rejects(D.livrer(local, nom, 'integration', { ref: 'main' }), (e) => e.titre === 'LIVRAISON MANUELLE');
  }
});

test('la livraison vérifie le plan avant de créer une opération', async (t) => {
  const compte = path.join(cfg.etat, 'compte-factice.env');
  fs.writeFileSync(compte, 'DEPLOYEUR_LOGIN=test\nDEPLOYEUR_PASSWORD=test\n');
  const local = { deploiement: { url: 'https://service.invalid', compte_fichier: compte, environnements: ['integration'] } };
  let cible = 'production';
  const appels = [];
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    const route = new URL(url).pathname;
    appels.push([opts.method, route]);
    const data = route.endsWith('/plans') ? { planId: 'p', application: 'api', environnementChoisi: cible, source: { sha: 'a'.repeat(40) } }
      : route.endsWith('/operations') ? { operationId: 'op', etat: 'succeeded' } : { csrf: 'test' };
    return Response.json({ ok: true, data });
  });
  const livrer = () => D.livrer(local, 'api', 'integration', { sha: 'a'.repeat(40) });
  await assert.rejects(livrer(), (e) => e.titre === 'PLAN NON CONFORME');
  assert.equal(appels.some(([, route]) => route.endsWith('/operations')), false);
  cible = 'integration';
  assert.equal((await livrer()).succes, true);
  assert.equal(appels.filter(([, route]) => route.endsWith('/operations')).length, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { lancerCommande, lireConfig, lireRegistreChats, apiCoordination, router } from './pilote.mjs';
import { coordination } from './coordination.mjs';

function scenario(profil = true) {
  const etat = fs.mkdtempSync(path.join(os.tmpdir(), 'cadre-'));
  const config = path.join(etat, 'poste.local.json');
  fs.writeFileSync(config, JSON.stringify({ etat, hote: 'atelier', appServerFactice: 'journal',
    modeles: { cerveau: 'claude-opus-5-6', controle: ['claude-sonnet-5-6', 'gpt-6.2-sol'], ouvrier: ['claude-haiku-5-5', 'gpt-6-luna'], lecteur: { fallback: 'gpt-6.1-terra' } } }));
  if (profil) fs.writeFileSync(path.join(etat, 'ORGANISATION.md'), '# Profil\r\ncadreur_neuf_par_defaut: true\r\n');
  const cfg = lireConfig(config);
  const lancer = options => lancerCommande(cfg, { commande: 'cadrage', projet: 'demo', args: ['export catalogue'], depuisRole: 'ARCHI', ...options });
  const appels = () => fs.readFileSync(cfg.appServerFactice, 'utf8').trim().split('\n').map(JSON.parse);
  return {cfg, lancer, appels};
}

test('CADRE neuf même à sujet identique ou proche et avec un modèle compatible', async () => {
  const { cfg, lancer, appels } = scenario();
  const premier = await lancer();
  const avant = lireRegistreChats(cfg)[premier.chat];
  const depuisModele = router(cfg, { tache: 'cadrage', criticite: 'standard' }).modele;
  const second = await lancer({ depuisRole: 'CADRE', depuisModele });
  const proche = await lancer({ args: ['export catalogue mensuel'], depuisRole: 'AIDE' });
  assert.deepEqual([premier.chat, second.chat, proche.chat], ['factice-1', 'factice-2', 'factice-3']);
  assert.deepEqual(lireRegistreChats(cfg)[premier.chat], avant);
  const reprise = await lancer({ garder: premier.chat, depuisRole: 'CADRE', depuisModele });
  assert.equal(reprise.chat, premier.chat);
  await assert.rejects(lancer({ garder: premier.chat, nouveau: true }), /garder/);
  assert.deepEqual(appels().filter(a => a.method === 'turn/start').map(a => a.params.threadId), [premier.chat, second.chat, proche.chat]);
});

test('Ouvrir un autre CADRE laisse le dossier et son responsable intacts', async () => {
  const { cfg, lancer } = scenario(false);
  const { chat } = await lancer();
  const dossier = (action, p = {}) => coordination(cfg, 'exemple', action, p, apiCoordination());
  dossier('projet', { id: 'demo', chat, objectif: 'Exporter' });
  const avant = dossier('lire');
  assert.equal((await lancer()).chat, chat);
  assert.equal((await lancer({ nouveau: true })).chat, 'factice-2');
  cfg.cadreur_neuf_par_defaut = true;
  assert.equal((await lancer()).chat, 'factice-3');
  assert.deepEqual(dossier('lire'), avant);
});

test('Le déblocage automatique et les autres rôles gardent la détection des doublons', async () => {
  const { lancer } = scenario();
  for (const demande of [{depuisRole: 'AUTO', deblocageAutomatique: true, nouveau: true}, {commande: 'prototype'}]) {
    const a = await lancer(demande);
    const b = await lancer(demande);
    assert.equal(a.action, 'cree');
    assert.equal(b.action, 'ouvrir');
    assert.equal(a.chat, b.chat);
  }
});

test('Deux CADRE privés distincts gardent des libellés neutres', async () => {
  const { cfg, lancer } = scenario();
  const a = await lancer({prive: true});
  const b = await lancer({prive: true});
  assert.notEqual(a.chat, b.chat);
  assert.doesNotMatch(JSON.stringify(lireRegistreChats(cfg)), /export catalogue/);
  assert.equal((await lancer({prive: true, garder: a.chat})).chat, a.chat);
});

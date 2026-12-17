import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { generateKeyPairSync, randomBytes, randomUUID, sign } from 'node:crypto';
import { apiCoordination, lireRegistreChats, issues, listerCampagnes } from './pilote.mjs';
import { coordination } from './coordination.mjs';
import { attribuer, commande460 } from './integration460.mjs';

const api = { ...apiCoordination(), registre: lireRegistreChats, issues, campagnes: listerCampagnes };
const pilote = (cfg, argv, entree = {}) => commande460(cfg, argv, entree, api);
const continuite = (cfg, verbe, entree) => pilote(cfg, ['continuite', verbe], entree);

function laboratoire(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'parcours460-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 }));
  const profil_id = 'essai', ids = ['a0', 'alpha', 'beta'];
  const inventaire = {}, noeuds = {}, votants = {}, trafic = [];
  const cible = path.join(temp, 'effets');
  let accord;
  for (const id of ids) {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const etat = votants[id] = path.join(temp, id);
    fs.mkdirSync(etat);
    const agent = id + '-1', machine = 'machine-' + id;
    inventaire[id] = {
      profil_id, agent, machine, liens: ids, type: 'existante', autorise: true,
      publique: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
      alias: ['alias-' + id], capacite: 1, projets: ['demo'], droits: ['compiler'],
      ssh: id + '.invalid', utilisateur: 'service', pilote: '/app/pilote.mjs',
      identite: path.join(temp, 'fictif-' + id),
      cle_hote: Buffer.concat([Buffer.from('0000000b7373682d6564323535313900000020', 'hex'),
        randomBytes(32)]).toString('base64')
    };
    noeuds[id] = { etat, profil_id, hote: 'atelier', modeles: {}, projets: { demo: {} },
      ateliers_config: {
        profil_id, id, autorite: 'a0', inventaire,
        actions: ['init-atelier', 'ajout-atelier', 'reserver', 'liberer'],
        signer: b => sign(null, b, privateKey),
        envoyer(vers, paquet) {
          if (!noeuds[id].continuite.joignables.includes(vers)) throw Error('Coupure');
          trafic.push(paquet.message.action);
          return pilote(noeuds[vers], ['reception-atelier'], paquet);
        },
        relever: () => ({ profil_id, machine, lisible: true, isole: true, date: Date.now(),
          version: '4.6.0', charge: 0, capacite: 1, prerequis: ['node'] })
      },
      continuite: {
        id, agent, groupe: 'parcours', votants, joignables: ids,
        autoriser(verbe, f) {
          return verbe === 'initialiser' || !!accord && f.profil_id === profil_id &&
            f.projet === accord.projet && f.action === accord.action && f.cible === accord.cible &&
            f.mission === accord.mission && f.portee === accord.portee && f.proprietaire === 'alpha';
        },
        executer(f) {
          fs.appendFileSync(cible, JSON.stringify({ action: f.action, cible: f.cible, agent, mandat: f.mandat }) + '\n');
          throw Error('Accusé perdu après exécution');
        },
        relire(f) {
          const preuve = JSON.parse(fs.readFileSync(cible, 'utf8'));
          if (preuve.agent === f.agent && preuve.mandat === f.mandat)
            return { action: preuve.action, cible: preuve.cible, accuse: 'preuve-1' };
        }
      }
    };
  }
  return { ...noeuds, ids, trafic, cible, autoriser: contrat => { accord = contrat; } };
}

test('T48 ACCUEIL, GO reçu, admission signée, affectation, coupure et reprise sans double effet', async t => {
  const { a0, alpha, beta, ids, trafic, cible, autoriser } = laboratoire(t);
  a0.accueil460 = { visibilite: 'detaillee', droits: ['choix', 'go'],
    mandats: { suivi: { d3: { type: 'travail', cible: 'demo', revision: 3, portee: 'compiler' } } } };
  fs.writeFileSync(path.join(a0.etat, 'chats.json'), JSON.stringify({
    cad: { chat_id: 'cad', role: 'CADRE', statut: 'actif', workflow: '$dev', projet: 'demo', titre: 'Essai' },
    prv: { prive: true, role: 'DEV', titre: 'TemoinMasque' }
  }));
  const co = (action, p = {}) => coordination(a0, 'suivi', action, { chat: 'cad', ...p }, api);
  co('projet', { id: 'demo', objectif: 'Compiler' });
  co('sujet', { id: 'export', titre: 'Périmètre', revisionAttendue: 1 });
  co('arbitrage', { id: 'd3', sujet: 'export', revisionAttendue: 2, question: 'Quel périmètre ?',
    conseil: 'B', motif: 'Ciblé', go: 'compiler', reponse: 'B', options: [
      { code: 'A', libelle: 'Tout', consequences: 'Long' },
      { code: 'B', libelle: 'Filtre', consequences: 'Court' }
    ] });
  const vue = () => pilote(a0, ['global']);
  const repondre = action => {
    const v = vue(), [d] = v.decisions;
    return pilote(a0, ['accueil-action'], { action, profil_id: v.profil_id, revision: v.revision,
      requete: randomUUID(), id: d.id, decision_revision: d.revision, choix: 'B' });
  };
  assert.equal((await repondre('choix')).agent_confirme, false);
  assert.equal(co('lire').revision, 3);
  assert.equal(vue().decisions[0].choix, 'B');
  assert.equal(fs.existsSync(cible), false);
  const go = await repondre('go');
  assert.equal(co('recevoir', { id: go.message }).etat, 'cloturee');
  const memoire = co('lire');
  assert.equal(memoire.revision, 4);
  assert.equal(vue().historique.find(h => h.id === go.requete)?.titre, 'd3 · B');

  const admission = pilote(a0, ['init-atelier', 'alpha'], { go: true });
  assert.match(admission.temoin.retour, /^[a-f0-9]{64}$/);
  assert.equal(pilote(a0, ['ajout-atelier', 'beta'], { go: true }).liaisons, 1);
  assert.ok(trafic.includes('temoin') && trafic.includes('synchroniser'));
  const debut = continuite(a0, 'initialiser');
  const contrat = { projet: memoire.projet.id, mission: 'filtre', action: go.message,
    cible: a0.accueil460.mandats.suivi.d3.cible, portee: a0.accueil460.mandats.suivi.d3.portee,
    mandat: debut.mandat, droits: ['compiler'], prerequis: ['node'] };
  autoriser(contrat);
  const { fiche, reservation } = attribuer(a0, contrat);
  assert.equal(reservation.atelier, 'alpha');
  assert.equal(fiche.proprietaire, reservation.atelier);
  assert.equal(fiche.agent, 'alpha-1');
  const liberer = () => pilote(a0, ['liberer-place'], { mission: fiche.mission, jeton: reservation.jeton });
  assert.throws(liberer);
  assert.equal(pilote(a0, ['atelier', 'alpha']).engagees, 1);
  const avant = continuite(a0, 'etat');

  a0.continuite.joignables = ['a0'];
  alpha.continuite.joignables = beta.continuite.joignables = ['alpha', 'beta'];
  assert.throws(() => continuite(a0, 'reveil'), { motif: 'majorite_indisponible' });
  assert.equal(continuite(alpha, 'reveil').missions[0].etat, 'incertain');
  assert.equal(continuite(beta, 'etat').missions[0].etat, 'incertain');
  assert.equal(fs.existsSync(cible), true);

  for (const n of [a0, alpha, beta]) n.continuite.joignables = ids;
  assert.throws(liberer);
  assert.equal(continuite(alpha, 'reveil').missions[0].accuse, 'preuve-1');
  const retour = continuite(a0, 'synchroniser', { depuis: avant.revision });
  assert.deepEqual(retour.journal.map(j => j.verbe), ['intention', 'relire']);
  assert.equal(retour.missions.length, 1);
  assert.equal(retour.missions[0].etat, 'confirmee');
  assert.equal(retour.missions[0].proprietaire, 'alpha');
  assert.equal(liberer().etat, 'terminee');
  assert.equal(pilote(a0, ['atelier', 'alpha']).engagees, 0);
  assert.equal(attribuer(a0, contrat).nouvelle, false);
  assert.deepEqual(continuite(alpha, 'reveil').resultats, []);
  assert.deepEqual(fs.readFileSync(cible, 'utf8').trim().split('\n').map(l => JSON.parse(l)),
    [{ action: go.message, cible: contrat.cible, agent: fiche.agent, mandat: fiche.mandat }]);
  const reouverture = vue();
  assert.equal(reouverture.decisions.length, 0);
  assert.equal(reouverture.historique[0].etat, 'Accusé reçu');
  assert.doesNotMatch(JSON.stringify(reouverture), /TemoinMasque/);
});

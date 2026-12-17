import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';
import { fork } from 'node:child_process';
import { generateKeyPairSync, sign, createPrivateKey } from 'node:crypto';
import { Worker, MessageChannel, receiveMessageOnPort } from 'node:worker_threads';
import { commandeContinuite, recevoirContinuite } from './continuite.mjs';

// Le fil d'E/S est interne à chaque client synchrone. Seul TCP relie les
// votants. Le banc reste sur la boucle locale avec des clés jetables.
function clientTCP() {
  const { port1, port2 } = new MessageChannel();
  const worker = new Worker(`
    const net = require('node:net');
    const { workerData: canal } = require('node:worker_threads');
    canal.on('message', ({port, paquet, signal}) => {
      const s = net.createConnection(port, '127.0.0.1');
      let texte = '';
      s.setTimeout(2000, () => s.destroy());
      s.on('connect', () => s.end(JSON.stringify(paquet)));
      s.on('data', b => { texte += b; });
      s.on('error', () => {});
      s.on('close', () => {
        canal.postMessage(texte);
        Atomics.store(signal, 0, 1);
        Atomics.notify(signal, 0);
      });
    });
  `, { eval: true, workerData: port2, transferList: [port2] });
  worker.unref();
  return (port, paquet) => {
    const signal = new Int32Array(new SharedArrayBuffer(4));
    port1.postMessage({ port, paquet, signal });
    if (Atomics.wait(signal, 0, 0, 5000) === 'timed-out') throw Error('délai');
    return JSON.parse(receiveMessageOnPort(port1).message);
  };
}

function instance() {
  const envoyer = clientTCP();
  let cfg, options = {}, precedent, differe;
  const serveur = net.createServer({ allowHalfOpen: true }, s => {
    let texte = '';
    s.setTimeout(3000, () => s.destroy());
    s.on('error', () => {});
    s.setEncoding('utf8');
    s.on('data', b => {
      texte += b;
      if (texte.length > 1024 * 1024) s.destroy();
    });
    s.on('end', () => {
      try { s.end(JSON.stringify(recevoirContinuite(cfg, JSON.parse(texte)))); }
      catch { s.end('null'); }
    });
  });
  serveur.listen(0, '127.0.0.1', () => process.send(serveur.address().port));
  process.on('disconnect', () => process.exit(0));
  process.on('message', m => {
    if (m.initial) {
      const { id, etat, votants, cle, ports } = m.initial;
      const privee = createPrivateKey({ key: Buffer.from(cle, 'base64'), format: 'der', type: 'pkcs8' });
      const barriere = path.join(etat, 'mandat');
      const cible = path.join(etat, 'cible');
      const depot = f => {
        if (Number(fs.readFileSync(barriere)) !== f.mandat) throw Error('ancien mandat');
        fs.appendFileSync(cible, f.action + '\n');
        throw Error('réponse perdue');
      };
      cfg = { hote: 'atelier', profil_id: 'p1', etat, continuite: {
        transport: 'rpc', id, agent: id + '1', groupe: 'g1', votants,
        signer: b => sign(null, b, privee),
        autoriserRPC: (sens, pair, op) => options.interdit !== [sens, pair, op].join('/'),
        rpc(vers, paquet) {
          if (options.coupes?.includes(vers)) return null;
          if (options.differer === vers && paquet.message.donnees.etat?.missions.length) {
            differe = paquet;
            return null;
          }
          if (options.alterer === vers) paquet.message.nonce += 'x';
          const reponse = envoyer(ports[vers], paquet);
          if (options.rejouer === vers) return precedent;
          if (options.retenir === vers) precedent = reponse;
          if (options.perdre === vers && paquet.message.donnees.etat?.missions.length) return null;
          return reponse;
        },
        rejouer: vers => ({ refuse: !!differe && envoyer(ports[vers], differe) === null }),
        autoriser: verbe => verbe !== options.refus,
        verifierPoint: f => ({ verifie: true, id: f.point.id, ecarts: [] }),
        exclure(_, n) {
          if (!options.exclusion) return false;
          fs.writeFileSync(barriere, String(n.mandat));
          return true;
        },
        executer: depot,
        relire(f) {
          if (fs.readFileSync(cible, 'utf8') === f.action + '\n')
            return { action: f.action, cible: f.cible, accuse: 'recu' };
        }
      } };
      return process.send(true);
    }
    if (m.options) { options = m.options; return process.send(true); }
    try {
      if (m.verbe === 'ressource') cfg.continuite.executer(m.d);
      if (m.verbe === 'retard') return process.send(cfg.continuite.rejouer(m.d));
      const resultat = commandeContinuite(cfg, [m.verbe], m.d);
      process.send(resultat);
    } catch (e) { process.send({ erreur: e.motif || e.message }); }
  });
}

async function banc(t, ids) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'rpc-vote-'));
  const ports = {}, votants = {}, cles = {}, processus = {}, dossiers = {};
  async function fermer(id) {
    const p = processus[id];
    if (!p || p.exitCode !== null || p.signalCode) return;
    const fin = once(p, 'exit');
    p.disconnect();
    await fin;
  }
  t.after(async () => {
    await Promise.all(ids.map(fermer));
    fs.rmSync(racine, { recursive: true, force: true, maxRetries: 3 });
  });
  async function lancer(id) {
    const p = processus[id] = fork(new URL(import.meta.url), ['votant-test'], {
      execArgv: [], windowsHide: true, cwd: dossiers[id],
      env: { ...process.env, NODE_TEST_CONTEXT: '' }
    });
    [ports[id]] = await once(p, 'message', { signal: AbortSignal.timeout(10000) });
  }
  async function transmettre(id, message) {
    const p = processus[id];
    const retour = once(p, 'message', { signal: AbortSignal.timeout(15000) });
    p.send(message);
    return (await retour)[0];
  }
  const relier = () => Promise.all(ids.map(id => transmettre(id, { initial: {
    id, etat: dossiers[id], votants, cle: cles[id], ports
  } })));
  for (const id of ids) {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    cles[id] = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');
    votants[id] = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
    dossiers[id] = path.join(racine, id);
    fs.mkdirSync(dossiers[id]);
  }
  await Promise.all(ids.map(lancer));
  await relier();
  const appel = (id, verbe, d) => transmettre(id, { verbe, d });
  assert.equal((await appel('a', 'initialiser')).mandat, 1);
  return { appel, dossiers, options: (id, options) => transmettre(id, { options }),
    async redemarrer(id) { await fermer(id); await lancer(id); await relier(); } };
}

const contrat = { mandat: 1, mission: 'm', projet: 'p', proprietaire: 'a', agent: 'a1',
  action: 'action-1', cible: 'sortie', portee: 'compiler', type: 'atelier' };
const minorite = { erreur: 'majorite_indisponible' };

if (process.argv[2] === 'votant-test' && process.send) instance();
else {
  test('T26 RPC à deux, partition, droits des deux sens, signature et réponse rejouée', async t => {
    const { appel, options } = await banc(t, ['a', 'b']);
    assert.deepEqual(await appel('a', 'etat', { transport: 'dossiers' }), { erreur: 'configuration_rpc' });
    assert.deepEqual(await appel('a', 'etat', { profil_id: 'p2' }), { erreur: 'identite' });
    await options('a', { coupes: ['b'] });
    assert.deepEqual(await appel('a', 'attribuer', contrat), minorite);
    await options('a', { interdit: 'envoi/b/sonder' });
    assert.deepEqual(await appel('a', 'etat'), minorite);
    await options('a', { alterer: 'b' });
    assert.deepEqual(await appel('a', 'etat'), minorite);
    await options('a', { retenir: 'b' });
    assert.equal((await appel('a', 'etat')).mandat, 1);
    await options('a', { rejouer: 'b' });
    assert.deepEqual(await appel('a', 'etat'), minorite);
    await options('a', {});
    await options('b', { interdit: 'reception/a/promettre' });
    assert.deepEqual(await appel('a', 'etat'), minorite);
    await options('b', { coupes: ['a'] });
    assert.deepEqual(await appel('b', 'elire', { mandat: 1 }), minorite);
    await options('b', { refus: 'elire' });
    assert.deepEqual(await appel('b', 'elire', { mandat: 1 }), { erreur: 'droits' });
    assert.deepEqual((await appel('a', 'etat')).missions, []);
  });

  test('T27 RPC à trois, redémarrage, ancien mandat exclu et effet unique après relève', async t => {
    const { appel, options, redemarrer, dossiers } = await banc(t, ['a', 'b', 'c']);
    const { fiche } = await appel('a', 'attribuer', contrat);
    assert.ok(fiche);
    const ancien = (await appel('a', 'point', { fiche, point: {
      id: 's1', date: new Date().toISOString(), tests: ['ok'], prochaine_action: 'compiler'
    } })).fiche;
    await options('a', { coupes: ['b', 'c'] });
    for (const id of ['b', 'c']) await options(id, { coupes: ['a'] });
    assert.deepEqual(await appel('a', 'effet', ancien), minorite);
    const election = await appel('b', 'elire', { mandat: 1 });
    assert.ok(election.mandat > ancien.mandat);
    const d = { fiche: election.missions[0], proprietaire: 'b', agent: 'b1' };
    assert.deepEqual(await appel('b', 'reprendre', d), { erreur: 'exclusion_non_prouvee' });
    await options('b', { coupes: ['a'], exclusion: true });
    const reprise = await appel('b', 'reprendre', d);
    assert.ok(reprise.fiche.mandat > election.mandat);
    assert.deepEqual(await appel('b', 'ressource', ancien), { erreur: 'ancien mandat' });
    assert.equal((await appel('b', 'reveil')).missions[0].etat, 'incertain');
    await redemarrer('c');
    await options('c', { coupes: ['a'] });
    assert.equal((await appel('c', 'etat')).missions[0].etat, 'incertain');
    await options('a', {});
    assert.deepEqual(await appel('a', 'effet', ancien), { erreur: 'ancien_mandat' });
    assert.equal((await appel('b', 'reveil')).missions[0].accuse, 'recu');
    assert.deepEqual((await appel('b', 'reveil')).resultats, []);
    assert.equal(fs.readFileSync(path.join(dossiers.b, 'cible'), 'utf8'), 'action-1\n');
  });

  test('T27 RPC candidatures concurrentes avec un seul votant commun', async t => {
    const { appel, options } = await banc(t, ['a', 'b', 'c']);
    await options('b', { coupes: ['c'] });
    await options('c', { coupes: ['b'] });
    const resultats = await Promise.all(['b', 'c'].map(id => appel(id, 'elire', { mandat: 1 })));
    const succes = resultats.filter(r => r.actif);
    assert.ok(succes.length <= 1);
    let e = await appel('a', 'etat');
    if (e.mandat === 1) e = await appel('b', 'elire', { mandat: 1 });
    assert.ok(e.mandat > 1);
    if (succes.length) assert.equal(e.coordinateur, succes[0].coordinateur);
    const vue = await appel('a', 'etat');
    assert.equal(vue.journal.filter(j => j.verbe === 'elire').length, 1);
    for (const id of ['b', 'c']) assert.equal((await appel(id, 'etat')).mandat, e.mandat);
  });

  test('T30 RPC promesse seule conservée au redémarrage, acceptation tardive refusée', async t => {
    const { appel, options, redemarrer } = await banc(t, ['a', 'b', 'c']);
    await options('a', { coupes: ['c'], differer: 'b' });
    assert.deepEqual(await appel('a', 'attribuer', contrat), minorite);
    await options('c', { coupes: ['a'] });
    await options('b', { interdit: 'reception/c/accepter' });
    assert.deepEqual(await appel('c', 'etat'), minorite);
    await redemarrer('b');
    // La promesse supérieure a survécu sans aucune acceptation correspondante.
    assert.deepEqual(await appel('a', 'retard', 'b'), { refuse: true });
    assert.equal((await appel('c', 'elire', { mandat: 1 })).coordinateur, 'c');
    await options('a', {});
    assert.deepEqual((await appel('a', 'etat')).missions, []);
  });

  test('T30 RPC confirmation majoritaire perdue, récupération par un autre quorum', async t => {
    const { appel, options, redemarrer } = await banc(t, ['a', 'b', 'c']);
    await options('a', { coupes: ['c'], perdre: 'b' });
    assert.deepEqual(await appel('a', 'attribuer', contrat), minorite);
    await redemarrer('b');
    await options('c', { coupes: ['a'] });
    const e = await appel('c', 'etat');
    assert.equal(e.missions.length, 1);
    assert.equal(e.missions[0].action, contrat.action);
    await options('a', {});
    assert.equal((await appel('a', 'attribuer', contrat)).nouvelle, false);
  });
}

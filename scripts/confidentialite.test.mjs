import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as P from './pilote.mjs';
import { connecterFactice } from './appserver.mjs';

const temoin = 'TEMOIN-SYNTHETIQUE-XYZ';
const ligne = '⏳ EN ATTENTE · ' + temoin + ' · Toi : ' + temoin;
const vieux = '2020-03-05T00:00:00Z';
const neutre = (valeur) => assert.doesNotMatch(JSON.stringify(valeur), /TEMOIN-SYNTHETIQUE-XYZ/);
const lire = (cfg, fichier) => JSON.parse(fs.readFileSync(path.join(cfg.etat, fichier), 'utf8'));
function config() {
  const etat = fs.mkdtempSync(path.join(os.tmpdir(), 'confidentialite-'));
  return { etat, hote: 'local', opencodex_dir: etat,
    modeles: { cerveau: 'modele-A', controle: ['modele-B', 'modele-C'], ouvrier: ['modele-D', 'modele-E'],
      lecteur: { fallback: 'modele-F' }, second_regard: 'modele-G', oeil: 'modele-H' } };
}
const chatApp = (id) => ({ id, titre: '🟣 CADRE · ' + temoin + ' · ✅', dernier_message: ligne, maj: vieux, dossier: temoin });

test('un identifiant inscrit ou référencé par la campagne ouvre le suivi, un titre imité reste extérieur', async () => {
  const c = config();
  const ancien = { role: 'CADRE', titre: 'Cadre existant', statut: 'actif' };
  fs.writeFileSync(path.join(c.etat, 'chats.json'), JSON.stringify({ inscrit: ancien,
    infere: { ...ancien, historique: [{ action: 'ménage : rattaché au registre' }] },
    autre: { ...ancien, workflow: 'autre' } }));
  fs.mkdirSync(path.join(c.etat, 'campagnes'));
  fs.writeFileSync(path.join(c.etat, 'campagnes', 'essai.json'), JSON.stringify({ id: 'essai', statut: 'close', items: [
    { type: 'issue_standalone', linear_id: 'DEMO-1', statut: 'close', cadreur: { chat: 'lie' } }] }));
  assert.deepEqual(Object.keys(P.lireRegistreChats(c)).sort(), ['inscrit', 'lie']);
  const externes = ['libre', 'infere', 'autre'].map(chatApp);
  const etat = P.chatsEtat(c, { chats: [...externes, { id: 'inscrit', titre: 'Nom fourni', dernier_message: '▶ EN COURS · test · Toi : rien' }] });
  neutre(etat); assert.match(etat.tableau.join('\n'), /Nom fourni — ▶ EN COURS · test/);
  const rapport = P.analyserMenage(c, { chats: externes, linear: { 'DEMO-1': 'Done' } });
  assert.equal(rapport.lignes, 0); neutre(rapport);
  const ids = []; await P.reveilChatsTravail(c, { call: async (_, p) => { ids.push(p.threadId); return {}; } });
  assert.deepEqual(ids.sort(), ['inscrit', 'lie']);
  assert.throws(() => P.accesRestreint(c, 'libre'), /inscription explicite/);
  await assert.rejects(P.relancerChat(c, 'libre'), /inscription explicite/);
  assert.throws(() => P.clearPreparer(c, 'infere', 'nouveau'));
});

test('un lot en cache est revalidé avant les opérations locales et distantes', async () => {
  const c = config();
  P.inscrireChat(c, { chat_id: 'inscrit', role: 'DEV', titre: '🔵 DEV · essai' });
  P.analyserMenage(c, { chats: [{ id: 'inscrit', titre: '🔵 DEV · essai · ✅', maj: vieux }] });
  const lot = lire(c, 'menage/derniere.json'); assert.equal(lot.lignes[0].categorie, 'a_archiver');
  const f = path.join(c.etat, 'menage', 'derniere.json');
  fs.writeFileSync(f, JSON.stringify({ ...lot, perimetre_verifie: false }));
  await assert.rejects(P.appliquerMenage(c, 'tout'), /ancien lot/);
  lot.lignes.push({ ...lot.lignes[0], chat: 'exterieur', n: 2, ops: [{ type: 'archiver' }] });
  fs.writeFileSync(f, JSON.stringify(lot));
  P.inscrireChat(c, { chat_id: 'inscrit', prive: true });
  for (const choix of ['surs', '1,2', 'tout']) {
    const resultat = await P.appliquerMenage(c, choix);
    assert.deepEqual(resultat.operations_outil, []); assert.deepEqual(resultat.faits_par_pilote, []);
  }
  assert.equal(P.lireRegistreChats(c).inscrit.statut, 'actif');
  assert.equal(P.lireRegistreChats(c).exterieur, undefined);
});

test('les alias et le cadreur privé hors campagne gardent leur contexte dans le premier message', async () => {
  for (const commande of ['discuter', 'discute', 'discussion', 'cadrage']) {
    const c = config();
    const resultat = await P.executer([commande, '--prive', temoin, '--depuis-modele', c.modeles.cerveau], c);
    assert.equal(resultat.action, 'a_creer');
    const { premier_message, ...bloc } = resultat.bloc;
    assert.ok(premier_message.includes(temoin)); neutre(bloc);
    const id = resultat.registre; neutre(lire(c, 'chats.json'));
    assert.equal(P.lireRegistreChats(c)[id].prive, true);
    assert.deepEqual(await P.reveilChatsTravail(c, { call: () => assert.fail('identifiant provisoire réveillé') }), []);
    const chat = P.executer(['chat-rattacher', id, 'manuel'], c);
    assert.equal(chat.prive, true); assert.equal(chat.statut, 'actif');
    assert.deepEqual(P.rattacherCreation(c, id, 'manuel'), chat);
    assert.throws(() => P.rattacherCreation(c, id, 'second'));
    neutre(P.chatsEtat(c, { chats: [chatApp('manuel')] }));
    assert.equal(fs.existsSync(path.join(c.etat, 'lanceur-questions.json')), false);
  }
});

test('création, réveil, tableaux, archives et relais clear gardent uniquement les métadonnées privées', async () => {
  const c = config(); c.hote = 'atelier'; c.appServerFactice = path.join(c.etat, 'app.jsonl'); c.appServerFacticeMessage = ligne;
  const cree = await P.executer(['lancer', 'cadrage', temoin, '--prive', '--fiche', temoin], c);
  assert.equal(cree.action, 'cree'); neutre(cree);
  const id = cree.chat; const serveur = connecterFactice(c);
  await P.reveilChatsTravail(c, serveur);
  const reg = lire(c, 'chats.json'); neutre(reg);
  assert.equal(reg[id].derniere_ligne, 'EN ATTENTE'); assert.equal(reg[id].role, 'CADRE');
  const intrus = { titre: temoin, objet: temoin, projet: temoin, dossier: temoin, cwd: temoin, action: temoin,
    historique: [{ texte: temoin }], lien: { type: 'sujet', id: temoin }, tableau: [{ brut: [temoin] }], dernier_message: ligne };
  P.inscrireChat(c, { ...intrus, chat_id: id, prive: false });
  // Simuler également un registre ancien enrichi par un client externe.
  const fichier = path.join(c.etat, 'chats.json');
  fs.writeFileSync(fichier, JSON.stringify({ [id]: { ...reg[id], ...intrus } }));
  for (const resultat of [P.lireRegistreChats(c), P.chatsDeuxHotes(c), P.chatsEtat(c, { chats: [chatApp(id)] }),
    P.analyserMenage(c, { chats: [chatApp(id)] }), lire(c, 'menage/derniere.json')]) neutre(resultat);
  const suite = await P.clearCreerAtelier(c, id, temoin);
  neutre(suite); neutre(lire(c, 'chats.json')); const nouveau = suite.nouveau;
  P.clearRattacher(c, id, nouveau); neutre(lire(c, 'clear/relais.json'));
  P.clearMarquerArchive(c, id, nouveau);
  await P.reveilChatsTravail(c, serveur);
  assert.equal(P.lireRegistreChats(c)[nouveau].prive, true);
  neutre(lire(c, 'chats.json')); neutre(P.chatsArchives24h(c));
  const appels = fs.readFileSync(c.appServerFactice, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(appels.filter((x) => x.method === 'turn/start').every((x) => x.params.input[0].text.includes(temoin)));
  neutre(appels.filter((x) => x.method === 'thread/name/set'));
});

test('le poste ignore le titre usurpé et garde le journal du chat privé neutre', async () => {
  const c = config();
  P.inscrireChat(c, { chat_id: 'prive', role: 'DEV', statut: 'clos', prive: true, titre: temoin });
  const archives = []; const client = { call: async (method, p) => {
    if (method === 'thread/list') return { data: ['prive', 'externe'].map((id) => ({ id, name: chatApp(id).titre, updatedAt: 1 })) };
    if (method === 'thread/archive') archives.push(p.threadId);
    return {};
  } };
  c.passerelle = { archivage_chats: true };
  const resultat = await P.archiverChatsPosteSiDu(c, Date.now(), client); neutre(resultat);
  const journal = lire(c, 'archivage-chats-poste.json'); neutre(journal); assert.deepEqual(journal.archives, [resultat[0].titre]);
  assert.deepEqual(archives, ['prive']); assert.equal(resultat[0].action, 'archive');
});

test('le ménage applique les opérations privées vérifiées et écarte une ligne devenue périmée', async () => {
  for (const hote of ['local', 'atelier']) {
    const c = config(); c.hote = hote;
    if (hote === 'atelier') c.appServerFactice = path.join(c.etat, 'app.jsonl');
    for (const chat_id of ['valide', 'change']) {
      P.inscrireChat(c, { chat_id, role: 'CADRE', statut: 'clos', prive: true, titre: temoin });
    }
    const rapport = P.analyserMenage(c, { chats: ['valide', 'change'].map(chatApp) });
    assert.equal(rapport.totaux.a_archiver, 2);
    const lot = lire(c, 'menage/derniere.json');
    for (const l of lot.lignes) {
      // Même si un ancien client enrichit une opération, sa copie brute ne sort pas du pilote.
      for (const o of l.ops) Object.assign(o, { titre: temoin, dossier: temoin, raw: [temoin] });
    }
    fs.writeFileSync(path.join(c.etat, 'menage/derniere.json'), JSON.stringify(lot));
    P.inscrireChat(c, { chat_id: 'change', statut: 'attente_go' });
    const suite = await P.appliquerMenage(c);
    neutre(suite); assert.equal(P.lireRegistreChats(c).change.statut, 'attente_go');
    const operations = hote === 'local' ? suite.operations_outil : suite.faits_par_pilote;
    assert.ok(operations.some((o) => o.type === 'archiver' && o.chat === 'valide'));
    assert.ok(operations.every((o) => o.chat === 'valide'));
    if (c.appServerFactice) neutre(fs.readFileSync(c.appServerFactice, 'utf8'));
  }
});

test('un chat privé trop lourd reçoit la consigne clear, y compris via une ancienne opération recreer', async () => {
  const verifierConsigne = (texte) => {
    assert.match(texte, /\$dev clear/);
    assert.match(texte, /uniquement dans le premier message/);
    assert.doesNotMatch(texte, /reprises[\\/]|charge\.md\b|Écris une fiche/);
  };
  for (const hote of ['local', 'atelier']) {
    const c = config(); c.hote = hote;
    if (hote === 'atelier') c.appServerFactice = path.join(c.etat, 'app.jsonl');
    P.inscrireChat(c, { chat_id: 'charge', role: 'CADRE', prive: true, taille_contexte: 500000 });
    const analyse = P.analyserMenage(c, { chats: [{ id: 'charge', titre: temoin }] });
    assert.equal(analyse.totaux.trop_lourd, 1); verifierConsigne(analyse.rapport.join('\n')); neutre(analyse);
    const f = path.join(c.etat, 'menage/derniere.json');
    const lot = lire(c, 'menage/derniere.json'); const proposition = lot.lignes.find((l) => l.categorie === 'trop_lourd');
    assert.equal(proposition.ops[0].type, 'proposer_clear');
    proposition.ops = [{ type: 'recreer', consigne: temoin }]; fs.writeFileSync(f, JSON.stringify(lot));
    const r = await P.appliquerMenage(c, String(proposition.n)); neutre(r);
    const actions = hote === 'local' ? r.operations_outil : r.faits_par_pilote;
    assert.equal(actions[0].type, 'proposer_clear'); verifierConsigne(actions[0].consigne);
    if (hote === 'atelier') {
      // Un poste plus ancien peut aussi envoyer directement son opération à l’hôte d’exécution.
      const configuration = path.join(c.etat, 'config-test.json'); fs.writeFileSync(configuration, JSON.stringify(c));
      const cli = spawnSync(process.execPath, [fileURLToPath(new URL('./pilote.mjs', import.meta.url)), 'menage-executer', '--json-stdin'],
        { env: { ...process.env, PILOTE_CONFIG: configuration }, input: JSON.stringify([{ type: 'recreer', chat: 'charge' }]), encoding: 'utf8' });
      assert.equal(cli.status, 0, cli.stderr);
      const appels = fs.readFileSync(c.appServerFactice, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
      const tours = appels.filter((x) => x.method === 'turn/start'); assert.equal(tours.length, 2);
      for (const tour of tours) verifierConsigne(tour.params.input[0].text);
    }
    assert.equal(fs.existsSync(path.join(c.etat, 'reprises')), false);
  }
});

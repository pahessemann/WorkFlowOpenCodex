#!/usr/bin/env node
// Joue evals/evals.json contre pilote.mjs, chaque cas avec un état neuf.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const racine = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pilote = path.join(racine, 'scripts', 'pilote.mjs');
const { cas, preparations = {} } = JSON.parse(fs.readFileSync(path.join(racine, 'evals', 'evals.json'), 'utf8'));
const base = () => ({ hote: 'local', deploiement_serveurs: true, admission: { dev_max: 4, lourdes_max: 1 },
  modeles: { cerveau: 'claude-opus-5-5', dev: ['claude-opus-5-5', 'claude-sonnet-5-5'], controle: ['claude-sonnet-5-5', 'gpt-6.2-sol'], ouvrier: ['claude-haiku-5-5', 'gpt-6-luna'],
    lecteur: { jusqu_a_100k: 'claude-haiku-5-5', au_dela: 'claude-sonnet-5-5', fallback: 'gpt-6.1-terra' }, second_regard: 'gpt-6.2-astra', recours: 'claude-fable-5-1', oeil: 'claude-fable-5-1',
    reserves: ['claude-fable-5-2'], sous_agents: ['claude-haiku-5-5', 'claude-opus-5-5', 'claude-fable-5-1', 'gpt-6-luna'], fable_autorise: false } });
// Sans argument, jouer tout le catalogue. Sinon, chaque argument est un identifiant exact.
const ids = process.argv.slice(2);
const inconnus = ids.filter(id => !cas.some(c => c.id === id));
if (inconnus.length) throw new Error('Cas inconnu : ' + inconnus.join(', '));
const selection = ids.length ? cas.filter(c => ids.includes(c.id)) : cas;
let ok = 0;
const echecs = [];
for (const c of selection) {
  const etat = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-'));
  const cfg = { ...base(), etat, opencodex_dir: path.join(etat, 'ocx') }; // v2.17 : quotas d’opencodex isolés
  for (const [k, v] of Object.entries(c.config || {})) { if (v === null) delete cfg[k]; else if (k === 'modeles') Object.assign(cfg.modeles, v); else cfg[k] = v; }
  const f = path.join(etat, 'poste.local.json'); fs.writeFileSync(f, JSON.stringify(cfg));
  const run = (argv, entree) => spawnSync(process.execPath, [pilote, ...argv], {
    cwd: etat, encoding: 'utf8', windowsHide: true, input: JSON.stringify(entree),
    env: { ...process.env, PILOTE_CONFIG: f, CODEX_HOME: path.join(etat, 'codex'), USERPROFILE: etat, HOME: etat, CODEX_THREAD_ID: 'chat-evaluation' },
  });
  try {
    // Une étape nommée peut être partagée entre scénarios, jamais son état.
    for (const etape of c.avant || []) {
      const a = typeof etape === 'string' ? preparations[etape] : etape;
      if (!a) throw new Error('Préparation inconnue : ' + etape);
      if (Array.isArray(a) || a.argv) {
        const argv = a.argv ?? a;
        const preparation = run(argv, a.entree);
        if (preparation.status !== 0) throw new Error('préparation ' + argv.join(' ') + ' : ' + (preparation.stderr || preparation.error || preparation.status));
      } else {
        const cible = path.join(etat, a.fichier);
        fs.mkdirSync(path.dirname(cible), { recursive: true });
        fs.writeFileSync(cible, a.contenu ?? '# contrat\n');
      }
    }
    const r = run(c.argv, c.entree);
    const sortie = (r.stdout || '') + (r.stderr || '');
    const attendu = c.attendu;
    if (r.status !== attendu.code) throw new Error('code ' + r.status + ' (attendu ' + attendu.code + ') ' + (r.error || sortie.trim().slice(0, 160)));
    const contenu = attendu.fichier ? fs.readFileSync(path.join(etat, attendu.fichier), 'utf8') : sortie;
    const observation = attendu.cle ? JSON.stringify(JSON.parse(contenu)[attendu.cle], null, 2) : contenu;
    if (observation === undefined) throw new Error('entrée absente : ' + attendu.cle);
    if (attendu.nombre !== undefined) {
      const liste = JSON.parse(observation);
      if (!Array.isArray(liste) || liste.length !== attendu.nombre) throw new Error('taille de liste attendue : ' + attendu.nombre);
    }
    for (const texte of [attendu.contient].flat()) {
      if (!observation.includes(texte)) throw new Error('texte attendu absent : ' + texte);
    }
    if (attendu.exclut && observation.includes(attendu.exclut)) throw new Error('texte exclu présent : ' + attendu.exclut);
    ok++;
  } catch (err) {
    echecs.push(c.id + ' : ' + err.message);
  } finally {
    if (!process.env.EVALS_CONSERVER_ETAT) fs.rmSync(etat, { recursive: true, force: true });
  }
}
console.log(JSON.stringify({ total: selection.length, reussis: ok, echecs }, null, 2));
process.exitCode = echecs.length ? 1 : 0;


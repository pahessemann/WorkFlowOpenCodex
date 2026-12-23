// Comparer le catalogue visible du serveur effectivement joint par le pilote.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { setTimeout as attendre } from 'node:timers/promises';
import { connecter } from './appserver.mjs';

function ids(liste) {
  if (!liste.length || liste.some(x => typeof x !== 'string' || !x.trim()) || new Set(liste).size !== liste.length)
    throw Error('Catalogue vide, ambigu ou incomplet');
  return liste.sort();
}
export async function pages(call, methode, params = {}) {
  const elements = [], vus = new Set();
  let cursor;
  do {
    if (vus.has(cursor) || vus.size >= 100) throw Error('Pagination Codex incohérente');
    vus.add(cursor);
    const r = await call(methode, { ...params, limit: 100, cursor }, 5000);
    if (!Array.isArray(r?.data)) throw Error('Réponse Codex incomplète');
    elements.push(...r.data);
    cursor = r.nextCursor;
  } while (cursor);
  return elements;
}
export async function auRepos(call) {
  const fils = await pages(call, 'thread/loaded/list');
  for (const threadId of fils) {
    const { thread } = await call('thread/read', { threadId, includeTurns: false }, 5000);
    if (thread?.id !== threadId || !['idle','notLoaded'].includes(thread.status?.type)) return false;
  }
  return true;
}
export function comparer(disque, serveur) {
  const attendus = ids(disque.models.filter(m => m.visibility === 'list').map(m => m.slug));
  const recus = ids(serveur.map(m => m.id));
  const absents = attendus.filter(id => !recus.includes(id));
  const perimes = recus.filter(id => !attendus.includes(id));
  return { etat: absents.length || perimes.length ? 'écart' : 'conforme', attendus, absents, perimes };
}
export async function synchroniser(api, appliquer = false) {
  const initial = await api.lire();
  if (!appliquer || initial.etat === 'conforme') return initial;
  const report = raison => ({ ...initial, etat: 'différé', raison });
  if (!await api.libre()) return report('chat actif ou état incertain');
  const service = api.service();
  if (!service) return report('serveur hors du service contrôlé');
  await api.pause();
  const controle = await api.lire();
  if (controle.etat === 'conforme') return controle;
  if (JSON.stringify(controle) !== JSON.stringify(initial)) return report('catalogue en cours de modification');
  if (service !== api.service() || !await api.libre()) return report('serveur ou activité modifiés');
  if (!api.redemarrer(service)) return report('redémarrage déjà demandé');
  const final = await api.relire();
  if (JSON.stringify(initial.attendus) !== JSON.stringify(final.attendus) || final.etat !== 'conforme')
    throw Error('Catalogue différent après reprise, vérifier le serveur');
  return { ...final, actualise: true };
}

const unite = 'codex-atelier.service';
const exec = (programme, args, timeout = 5000) => execFileSync(programme, args, { timeout, encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim();
export function serviceDuSocket(socket, nom = unite) {
  const pid = exec('/usr/bin/systemctl', ['--user','show',nom,'-p','MainPID','--value']);
  if (!/^[1-9]\d+$/.test(pid)) return null;
  const pair = exec('/usr/bin/python3', ['-I','-B','-c',
    'import socket,struct,sys,os\ns=socket.socket(socket.AF_UNIX);s.settimeout(2);s.connect(sys.argv[1])\np,u,g=struct.unpack("3i",s.getsockopt(socket.SOL_SOCKET,socket.SO_PEERCRED,12));print(p if u==os.getuid() else 0)', socket]);
  return pid === pair ? pid : null;
}

export async function catalogueCodex(cfg, appliquer = false) {
  if (cfg.synchroniser_catalogue !== true || process.platform !== 'linux' || cfg.hote !== 'atelier' || cfg.profil_type === 'personnel' ||
      cfg.appServerFactice || process.env.PILOTE_CONFIG || process.env.PILOTE_PERSO ||
      cfg.etat !== path.join(os.homedir(), '.pilote') || !cfg.appServerSocket) return { etat: 'hors atelier' };
  const racine = path.join(os.homedir(), '.codex');
  const fichier = path.join(racine, 'opencodex-catalog.json');
  const controle = path.join(racine, 'app-server-control', 'app-server-control.sock');
  const session = async f => {
    const s = await connecter(cfg);
    try { return await f(s.call); } finally { s.fermer(); }
  };
  const lire = () => session(async call => comparer(JSON.parse(fs.readFileSync(fichier,'utf8')),
    await pages(call, 'model/list', { includeHidden: false })));
  const service = () => fs.realpathSync(controle) === fs.realpathSync(cfg.appServerSocket) && serviceDuSocket(cfg.appServerSocket);
  const api = {
    lire, service, libre: () => session(auRepos), pause: () => attendre(2000),
    redemarrer(pid) {
      // Un seul essai par processus pour ce catalogue. Le verrou disparaît avec le processus appelant.
      const verrou = path.join(cfg.etat, 'catalogue-codex.lock');
      const trace = path.join(cfg.etat, 'catalogue-codex-essai.json');
      const cible = [pid, fs.statSync(fichier).mtimeMs];
      if (fs.existsSync(trace)) {
        const dernier = JSON.parse(fs.readFileSync(trace, 'utf8'));
        if (Date.now() - dernier.date < 600000 || JSON.stringify(dernier.cible) === JSON.stringify(cible)) return false;
      }
      if (service() !== pid) return false;
      const r = exec('/usr/bin/flock', ['-n', verrou, '/bin/sh','-ec',
        'test "$(systemctl --user show codex-atelier.service -p MainPID --value)" = "$1" && systemctl --user restart --no-block codex-atelier.service && echo ok', 'catalogue',pid]);
      if (r !== 'ok') return false;
      fs.writeFileSync(trace, JSON.stringify({ date: Date.now(), cible }), { mode: 0o600 });
      return true;
    },
    async relire() {
      for (let i=0; i<35; i++) {
        await attendre(1000);
        try { if (service()) { const r = await lire(); if (r.etat === 'conforme') return r; } } catch { /* démarrage */ }
      }
      throw Error('Reprise Codex à vérifier au prochain réveil');
    }
  };
  return synchroniser(api, appliquer);
}

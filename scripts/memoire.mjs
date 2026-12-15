// Une mémoire par projet. Les identifiants sont techniques et neutres.
// Seul le pilote lit les sources, sérialise les écritures et accorde des droits.
function verifier(ok, message) {
  if (!ok) throw Error(message);
}

function texte(valeur) {
  verifier(typeof valeur === 'string' && valeur.trim(), 'Texte requis');
  return valeur.trim();
}

function identifiant(id) {
  verifier(typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id)
    && !Object.hasOwn(Object.prototype, id) && id !== 'prototype' && id !== 'null', 'Identifiant invalide');
  return id;
}

function lire(table, id) {
  verifier(Object.hasOwn(table, identifiant(id)), 'Référence inconnue');
  return table[id];
}

function liste(valeurs = []) {
  verifier(Array.isArray(valeurs), 'Liste attendue');
  return [...new Set(valeurs.map(texte))];
}

function liens(table, valeurs) {
  return liste(valeurs).map(id => lire(table, id).id);
}

// Sélection explicite des champs, y compris dans les événements historiques.
function details(prive, p, requis, facultatifs, listes) {
  const champs = {};
  for (const nom of requis) champs[nom] = prive ? 'Privé' : texte(p[nom]);
  for (const nom of facultatifs) champs[nom] = prive || p[nom] === undefined ? '' : texte(p[nom]);
  for (const nom of listes) champs[nom] = prive ? [] : liste(p[nom]);
  return champs;
}

function nouveau(table, id) {
  verifier(!Object.hasOwn(table, id), 'Identifiant déjà attribué');
}

function sujet(m, p) {
  nouveau(m.sujets, p.id);
  const parent = p.parent == null ? null : lire(m.sujets, p.parent);
  const dependances = liens(m.sujets, p.dependances);
  const prive = p.prive || parent?.prive || dependances.some(id => m.sujets[id].prive);
  // Les arcs ne visent que des entrées déjà créées. Aucun cycle possible.
  m.sujets[p.id] = { id: p.id, revision: 1, etat: 'ouvert', parent: parent?.id ?? null,
    dependances, prive, ...details(prive, p, ['titre'], [], ['references']) };
}

function arbitrer(m, action, p) {
  const { id } = p;
  if (action === 'reporter') {
    verifier(m.arbitrage === id, 'Arbitrage inactif');
    const a = lire(m.arbitrages, id);
    a.etat = 'reporte';
    a.revision++;
    m.arbitrage = null;
    return;
  }
  verifier(m.arbitrage === null, 'Un arbitrage est déjà actif');
  if (action === 'reprendre') {
    const a = lire(m.arbitrages, id);
    verifier(a.etat === 'reporte', 'Arbitrage non reporté');
    a.etat = 'actif';
    a.revision++;
  } else {
    nouveau(m.arbitrages, id);
    const s = lire(m.sujets, p.sujet);
    const prive = p.prive || s.prive;
    const options = [];
    if (!prive) {
      verifier(Array.isArray(p.options) && p.options.length >= 2, 'Options incomplètes');
      for (const o of p.options) {
        const code = identifiant(o.code);
        verifier(!options.some(x => x.code === code), 'Code option déjà attribué');
        options.push({ code, libelle: texte(o.libelle), consequences: texte(o.consequences) });
      }
      verifier(options.some(o => o.code === p.conseil), 'Conseil hors options');
    }
    m.arbitrages[id] = { id, revision: 1, sujet: s.id, prive, etat: 'actif', options,
      ...details(prive, p, ['question', 'conseil', 'motif', 'go', 'reponse'], [], []) };
  }
  m.arbitrage = id;
}

// Fermeture transitive, indépendante de l'ordre des clés après relecture JSON.
function propager(table, ids) {
  const aval = new Map();
  for (const x of Object.values(table)) {
    for (const amont of [x.parent, ...x.dependances]) {
      if (!amont) continue;
      if (!aval.has(amont)) aval.set(amont, []);
      aval.get(amont).push(x.id);
    }
  }
  const atteints = new Set(ids);
  for (const id of atteints) {
    for (const enfant of aval.get(id) ?? []) atteints.add(enfant);
  }
  return [...atteints];
}

function impactDecision(m, d) {
  // Deux missions du même sujet peuvent avoir des acquis entièrement différents.
  const directes = Object.values(m.missions).filter(x => x.decisions.includes(d.id));
  const missions = propager(m.missions, directes.map(x => x.id));
  const sujets = propager(m.sujets, [d.sujet, ...missions.map(id => m.missions[id].sujet)]);
  return { sujets, missions };
}

function decider(m, action, p) {
  const { id } = p;
  const ancien = m.decisions[id];
  if (action === 'reviser') verifier(ancien, 'Décision inconnue');
  const s = lire(m.sujets, p.sujet ?? ancien?.sujet);
  const a = p.arbitrage === undefined ? null : lire(m.arbitrages, p.arbitrage);
  if (a) verifier(a.id === m.arbitrage && a.sujet === s.id, 'Arbitrage inactif ou sujet différent');
  const prive = Boolean(p.prive || s.prive || ancien?.prive || a?.prive);
  const d = { id, sujet: s.id, revision: 1, historique: [], prive, arbitrage: a?.id ?? null,
    ...details(prive, p, ['choix', 'motif'], [], ['alternatives', 'consequences', 'references']) };
  if (a) verifier(a.prive === prive, 'Confidentialité incompatible avec cet arbitrage');
  if (a && !prive) {
    const option = a.options.find(o => o.code === d.choix);
    verifier(option, 'Choix hors options');
    d.libelle = option.libelle;
    d.consequences = liste([option.consequences, ...d.consequences]);
    d.alternatives = liste([...d.alternatives, ...a.options.filter(o => o !== option)
      .map(o => o.code + ' — ' + o.libelle + ' — ' + o.consequences)]);
  }
  if (ancien) {
    verifier(s.id === ancien.sujet && prive === ancien.prive, 'Sujet ou confidentialité incompatible');
    const impact = impactDecision(m, ancien);
    if (p.confirmer !== true) {
      const resume = 'Contradiction à confirmer pour ' + id + ' r' + ancien.revision
        + ' · sujets ' + impact.sujets.join(', ') + ' · missions ' + (impact.missions.join(', ') || 'aucune');
      throw Object.assign(Error(resume), { code: 'CONTRADICTION', revisionDecision: ancien.revision, impact,
        avant: ancien.libelle || ancien.choix, apres: d.libelle || d.choix });
    }
    verifier(p.revisionDecision === ancien.revision, 'Révision de décision périmée');
    const { historique, ...version } = ancien;
    d.historique = [...historique, version];
    d.revision = ancien.revision + 1;
    d.impact = impact;
    for (const entree of [...impact.missions.map(i => m.missions[i]), ...impact.sujets.map(i => m.sujets[i])]) {
      entree.etat = 'a_revoir';
      entree.revision++;
    }
  }
  if (a) {
    a.etat = 'resolu';
    a.decision = id;
    a.revision++;
    m.arbitrage = null;
  }
  m.decisions[id] = d;
  return { revisionDecision: d.revision, ...(d.impact && { impact: d.impact }) };
}

function revisions(m, decisions) {
  return Object.fromEntries(decisions.map(id => [id, lire(m.decisions, id).revision]));
}

function mission(m, p) {
  nouveau(m.missions, p.id);
  const s = lire(m.sujets, p.sujet);
  const dependances = liens(m.missions, p.dependances);
  const decisions = liens(m.decisions, p.decisions);
  const prive = p.prive || s.prive || dependances.some(id => m.missions[id].prive)
    || decisions.some(id => m.decisions[id].prive);
  const x = { id: p.id, revision: 1, sujet: s.id, etat: 'prete', prive, decisions, dependances,
    revisions: revisions(m, decisions), fichiers: [], preuves: [], essais: [],
    derniere: '', prochaine: '', motif: '',
    ...details(prive, p, ['action'], ['responsable', 'position', 'campagne'], ['limites', 'criteres', 'references']) };
  m.missions[x.id] = x;
}

function obsolete(m, x) {
  return x.etat === 'a_revoir' || x.decisions.some(id => x.revisions[id] !== lire(m.decisions, id).revision);
}

function etape(m, p) {
  const x = lire(m.missions, p.id);
  const etat = p.etat ?? 'en_cours';
  verifier(['en_cours', 'bloquee', 'terminee'].includes(etat), 'État de mission inconnu');
  verifier(!obsolete(m, x), 'Mission obsolète, relecture nécessaire');
  verifier(x.etat !== 'terminee', 'Mission terminée');
  verifier(etat === 'bloquee' || x.dependances.every(id => m.missions[id].etat === 'terminee' && !obsolete(m, m.missions[id])),
    'Dépendance non terminée');
  verifier(!p.prive || x.prive, 'Étape privée sur mission partagée');
  const trace = details(x.prive, p, [], ['derniere', 'prochaine', 'motif'], ['fichiers', 'preuves', 'essais']);
  verifier(etat !== 'bloquee' || x.prive || trace.motif, 'Motif de blocage requis');
  for (const nom of ['fichiers', 'preuves', 'essais']) x[nom] = liste([...x[nom], ...trace[nom]]);
  x.derniere = trace.derniere || x.derniere;
  x.prochaine = etat === 'terminee' ? '' : trace.prochaine || x.prochaine;
  x.motif = trace.motif;
  x.etat = etat;
  x.revision++;
  return { etat, ...trace };
}

function revalider(m, p) {
  const type = p.type ?? 'mission';
  verifier(type === 'sujet' || type === 'mission', 'Type de relecture inconnu');
  verifier(p.revisionAttendue !== undefined, 'Révision attendue requise');
  const x = lire(type === 'sujet' ? m.sujets : m.missions, p.id);
  verifier(x.etat === 'a_revoir', 'Aucune relecture en attente');
  verifier(!p.prive || x.prive, 'Relecture privée sur élément partagé');
  if (type === 'mission') {
    verifier(x.dependances.every(id => !obsolete(m, m.missions[id])), 'Dépendance obsolète');
    x.revisions = revisions(m, x.decisions);
    x.etat = 'prete';
    x.motif = '';
  } else {
    x.etat = 'ouvert';
  }
  x.revision++;
  return { type, motif: x.prive ? 'Privé' : texte(p.motif) };
}

export function appliquerMemoire(m = {}, action, payload) {
  const revision = m.revision ?? 0;
  verifier(Number.isSafeInteger(revision) && revision >= 0 && revision < Number.MAX_SAFE_INTEGER, 'Révision invalide');
  verifier(payload && typeof payload === 'object' && !Array.isArray(payload), 'Objet attendu');
  verifier(payload.revisionAttendue === undefined || payload.revisionAttendue === revision,
    'Révision périmée, relire la mémoire');
  verifier(payload.prive === undefined || typeof payload.prive === 'boolean', 'Confidentialité invalide');
  const id = identifiant(payload.id);
  const prive = Boolean(payload.prive || m.projet?.prive);
  const p = { ...payload, prive };
  let suite;
  let trace;
  if (action === 'projet') {
    verifier(!Object.keys(m).length, 'Projet déjà initialisé');
    const projet = { id, revision: 1, prive,
      ...details(prive, p, ['objectif'], ['campagne', 'mandat'], ['limites', 'references']) };
    suite = { projet, sujets: {}, decisions: {}, missions: {}, arbitrages: {}, arbitrage: null, historique: [] };
  } else {
    verifier(m.projet, 'Initialiser un projet explicitement');
    suite = structuredClone(m);
    switch (action) {
      case 'sujet': sujet(suite, p); break;
      case 'campagne':
        verifier(!suite.projet.campagne && !suite.projet.prive, 'Campagne déjà liée ou dossier privé');
        suite.projet.campagne=id;
        suite.projet.revision++;
        break;
      case 'progression': {
        const s=lire(suite.sujets,id);
        verifier(['ouvert','investigation','attente','resolu'].includes(p.etat) && s.etat!=='a_revoir','Étape invalide ou relecture requise');
        if(p.etat==='resolu') {
          verifier(!Object.values(suite.arbitrages).some(a=>a.sujet===id && a.etat!=='resolu'),'Arbitrage en attente');
          verifier(!Object.values(suite.sujets).some(x=>x.parent===id && x.etat!=='resolu'),'Sous-sujet en attente');
        }
        s.etat=p.etat; s.revision++;
        trace={etat:s.etat};
        break;
      }
      case 'arbitrage':
      case 'reporter':
      case 'reprendre': arbitrer(suite, action, p); break;
      case 'decision':
      case 'reviser': trace = decider(suite, action, p); break;
      case 'mission': mission(suite, p); break;
      case 'etape': trace = etape(suite, p); break;
      case 'revalider': trace = revalider(suite, p); break;
      default: throw Error('Action mémoire inconnue');
    }
  }
  suite.revision = revision + 1;
  suite.historique.push({ revision: suite.revision, action, id, ...trace });
  return suite;
}

export function contexteMission(m, id) {
  verifier(m.projet, 'Aucun projet');
  const x = lire(m.missions, id);
  const projet = m.projet;
  const s = lire(m.sujets, x.sujet);
  const dependances = x.dependances.map(i => lire(m.missions, i));
  const decisions = x.decisions.map(i => lire(m.decisions, i));
  const prive = projet.prive || s.prive || x.prive || [...decisions, ...dependances].some(d => d.prive);
  const perime = obsolete(m, x) || dependances.some(d => obsolete(m, d));
  const base = { revision: m.revision, revisionMission: x.revision, projet: projet.id,
    mission: id, sujet: x.sujet, etat: x.etat, prive, obsolete: perime,
    bloque: prive || perime || x.etat === 'bloquee' || dependances.some(d => d.etat !== 'terminee') };
  if (prive) return { ...base, decisions: [] };
  return structuredClone({
    ...base, objectif: projet.objectif, mandat: projet.mandat, campagne: x.campagne || projet.campagne,
    position: x.position || s.titre, action: x.action, responsable: x.responsable,
    limites: liste([...projet.limites, ...x.limites]), criteres: x.criteres,
    references: liste([...projet.references, ...s.references, ...x.references, ...decisions.flatMap(d => d.references)]),
    decisions: decisions.map(d => ({ id: d.id, revision: d.revision, revisionLue: x.revisions[d.id],
      choix: d.choix, libelle: d.libelle ?? '', consequences: d.consequences })),
    dependances: dependances.map(({ id, etat, revision }) => ({ id, etat, revision })),
    fichiers: x.fichiers, preuves: x.preuves, essais: x.essais, derniere: x.derniere,
    prochaine: x.prochaine, motif: x.motif
  });
}

// Pas de nom de fichier issu d'un libellé. Les références restent du texte.
function md(texte) {
  return texte.replace(/[\r\n]+/g, ' ').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replace(/([\\`*_[\]{}|])/g, '\\$1');
}

function ligne(nom, valeur) {
  const contenu = Array.isArray(valeur) ? valeur.join(' · ') : valeur;
  return contenu ? '- ' + nom + ' — ' + md(contenu) : '';
}

function ficheArbitrage(a) {
  if (!a) return ['Aucun arbitrage actif.'];
  if (a.prive) return ['Arbitrage privé.'];
  return ['### ' + a.id + ' — ' + md(a.question), '',
    ...a.options.map(o => '- ' + o.code + ' — ' + md(o.libelle) + ' — ' + md(o.consequences)),
    ligne('Conseil', a.conseil + ' — ' + a.motif), ligne('Portée du GO à confirmer séparément', a.go),
    ligne('Réponse courte', a.reponse)];
}

function ficheDecision(d) {
  const lignes = ['## ' + d.id + ' · ' + d.sujet, ''];
  if (d.prive) return [...lignes, 'Décision privée.', ''];
  for (const v of [d, ...d.historique.slice().reverse()]) {
    lignes.push('### Révision ' + v.revision + (v === d ? ' · en vigueur' : ' · remplacée'), '',
      ligne('Choix', [v.choix, v.libelle].filter(Boolean)), ligne('Motivation', v.motif),
      ligne('Alternatives', v.alternatives), ligne('Conséquences', v.consequences),
      ligne('Références', v.references), ligne('Arbitrage', v.arbitrage),
      ligne('Sujets affectés', v.impact?.sujets), ligne('Missions affectées', v.impact?.missions), '');
  }
  return lignes;
}

function ficheMission(c) {
  const lignes = ['## ' + c.mission + ' · ' + c.etat, ''];
  if (c.prive) return [...lignes, 'Mission privée.', ''];
  return [...lignes, c.obsolete ? '**Révision obsolète, relecture obligatoire.**' : c.bloque ? '**Mission bloquée.**' : '',
    ligne('Objectif', c.objectif), ligne('Mandat', c.mandat), ligne('Campagne', c.campagne),
    ligne('Position', [c.sujet, c.position]), ligne('Responsable', c.responsable),
    ligne('Décisions', c.decisions.map(d => d.id + ' r' + d.revision + ' — ' + (d.libelle || d.choix))),
    ligne('Action', c.action), ligne('Limites', c.limites), ligne('Critères', c.criteres),
    ligne('Dépendances', c.dependances.map(d => d.id + ' (' + d.etat + ')')),
    ligne('Motif', c.motif), ligne('Références', c.references), ligne('Fichiers modifiés', c.fichiers),
    ligne('Preuves', c.preuves), ligne('Essais infructueux', c.essais),
    ligne('Dernière action vérifiée', c.derniere), ligne('Prochaine action', c.prochaine), ''];
}

function graphe(m) {
  const lignes = ['Les flèches vont du prérequis vers le travail concerné.', '', '```mermaid', 'flowchart TD'];
  for (const s of Object.values(m.sujets)) {
    lignes.push('  S_' + s.id + '["Sujet ' + s.id + '"]');
    if (s.parent) lignes.push('  S_' + s.parent + ' -->|contient| S_' + s.id);
    for (const id of s.dependances) lignes.push('  S_' + id + ' --> S_' + s.id);
  }
  for (const d of Object.values(m.decisions)) {
    lignes.push('  S_' + d.sujet + ' --> D_' + d.id + '["Décision ' + d.id + '"]');
  }
  for (const x of Object.values(m.missions)) {
    lignes.push('  S_' + x.sujet + ' --> M_' + x.id + '["Mission ' + x.id + '"]');
    for (const id of x.decisions) lignes.push('  D_' + id + ' --> M_' + x.id);
    for (const id of x.dependances) lignes.push('  M_' + id + ' --> M_' + x.id);
  }
  return [...lignes, '```'];
}

export function vuesMemoire(m) {
  if (!m.projet) return {};
  const p = m.projet;
  const page = (titre, lignes) => ['# ' + titre + ' · ' + p.id, '',
    'Vue générée · révision ' + m.revision, '', ...lignes, ''].join('\n').replace(/\n{3,}/g, '\n\n');
  const sujets = Object.values(m.sujets);
  const decisions = Object.values(m.decisions);
  const missions = Object.values(m.missions);
  const reportes = Object.values(m.arbitrages).filter(a => a.etat === 'reporte');
  return {
    'synthese.md': page('Synthèse', [p.prive ? 'Projet privé.' : md(p.objectif), '',
      ligne('Campagne', p.campagne), ligne('Mandat', p.mandat), ligne('Limites', p.limites),
      ligne('Références', p.references), '', '## Acquis', '',
      ...decisions.map(d => ligne(d.id, d.prive ? 'Privé' : d.libelle || d.choix)),
      '', '## Arbitrage en cours', '', ...ficheArbitrage(m.arbitrages[m.arbitrage]),
      '', ligne('Arbitrages reportés', reportes.map(a => a.id))]),
    'progression.md': page('Progression', ['## Sujets', '',
      ...sujets.flatMap(s => [ligne(s.id, [s.prive ? 'Privé' : s.titre, s.etat]), ligne('Références', s.references)]),
      '', '## Missions', '', ...missions.map(x => ligne(x.id, x.etat)),
      '', '## Historique', '', ...m.historique.map(h => ligne('r' + h.revision,
        [h.action, h.id, h.etat, h.derniere, h.motif].filter(Boolean)))]),
    'graphe.md': page('Dépendances', graphe(m)),
    'decisions.md': page('Décisions', decisions.flatMap(ficheDecision)),
    'missions.md': page('Fiches de mission', missions.flatMap(x => ficheMission(contexteMission(m, x.id))))
  };
}

export function seuilContexte({ utilise, capacite, fiable, volume, jalon, execution, interactif, stable } = {}) {
  const mesure = fiable === true && Number.isFinite(utilise) && utilise >= 0
    && Number.isFinite(capacite) && capacite > 0;
  // Aucun pourcentage estimé n'est communiqué, même en présence d'un compteur partiel.
  const part = mesure ? Math.min(1, utilise / capacite) : null;
  let action = 'continuer';
  if (mesure ? part >= 0.85 : volume === 'critique') action = 'reprendre';
  else if (mesure ? part >= 0.70 : volume === 'eleve') action = 'preparer';
  else if (mesure ? part >= 0.50 : volume === 'moyen' || jalon === true) action = 'consolider';
  return { action, fiable: mesure, ...(mesure && { pourcentage: Math.round(part * 10000) / 100 }),
    automatique: action === 'reprendre' && execution === true && interactif === false && stable === true };
}

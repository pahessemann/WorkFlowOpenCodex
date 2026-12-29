// Lot 3 · données JSON fiables du pilote, acteur authentifié, verrou externe.
// e.revision identifie le mandat (à changer aussi lors d'un transfert, d'un
// changement de périmètre ou d'obligations). e.versionEchanges démarre à 0.
// evt commun {type,acteur,mission,profil,hote,revision,id,versionAttendue?}
// message + {destinataire,genre,texte,perimetre?,references?:[{id,revision}],
//            enReponseA?}. reponse/decision ferment une demande déjà accusée.
// accuse et invalider ciblent l'id existant. Seul DEV invalide.
// memoire + {destinataires:[ids agents],texte,perimetre?,references?,sources?:[ids mémoire]}
// Une source doit être partagée avec tous les lecteurs. DEV coordonne les mémoires.
// e.references = [{id,revision,texte?,destinataires?,perimetre?,obligatoire?}]
// Les listes de contraintes et preuves attendues sont des textes communs ou
// des objets {texte,destinataires?,perimetre?}. Les preuves acquises restent
// dans le registre qualité. Pour les citer, fournir dans e.preuves des objets
// {id,revision,destinataires,perimetre?} sans contenu libre. Seuls les identifiants
// de la révision courante sont transmis, sans validation implicite.
// Chemins relatifs à la racine du mandat. Une portée vide désigne un échange
// général. Les textes libres sont à contrôler en amont. Canal coordination
// par défaut, direct seulement sur e.dialogueDirect === true.
// Genres info, question, reponse, dependance, arbitrage (vers DEV), decision
// (depuis DEV). Les demandes bloquantes sont dependance et arbitrage.
// e.budgetOctets borne la fiche JSON UTF-8. Un dépassement obligatoire bloque
// l'envoi, sans troncature. Le canal est un conseil de routage, jamais un envoi.

function exiger(ok, motif) {
  if (!ok) throw Error(motif);
}
const texte = x => typeof x === 'string' && x.trim().length > 0;
const version = x => texte(x) || (Number.isSafeInteger(x) && x >= 0);
const liste = (xs = []) => {
  exiger(Array.isArray(xs), 'Liste attendue');
  return xs;
};
const enveloppe = e => ({ mission: e.id, profil: e.profil, hote: e.hote, revision: e.revision });
const ici = (e, x) => Object.entries(enveloppe(e)).every(([k,v]) => x[k] === v);
const compatible = (e, x) => ['profil','hote','mission'].every(k =>
  !Object.hasOwn(x,k) || x[k] === enveloppe(e)[k]) && (x.prive === undefined || x.prive === false);

function membre(e, id) {
  exiger([e.id,e.dev,e.profil,e.hote,id].every(texte) && version(e.revision)
    && typeof e.prive === 'boolean', 'Identité ou révision manquante');
  const agents = liste(e.agents).filter(a => a.id === id);
  exiger(id !== e.cadre && agents.length === (id === e.dev ? 0 : 1), 'Fil non autorisé ou ambigu');
  if (id === e.dev) return null;
  const a = agents[0];
  exiger(compatible(e,a) && (a.revision === undefined || a.revision === e.revision),
    'Agent hors mission, profil, hôte ou révision');
  return a;
}

function chemins(xs) {
  return liste(xs).map(p => {
    exiger(texte(p) && !/[:*?"<>|\x00-\x1f]/.test(p), 'Périmètre invalide');
    const parts = p.split(/[\\/]/);
    exiger(parts.every(s => s && !/[. ]$/.test(s)), 'Chemin hors périmètre');
    return parts.join('/');
  });
}
function couvre(a, paths) {
  if (!a) return true;
  const racines = chemins(a.perimetre);
  return paths.every(p => racines.some(r => p === r || p.startsWith(r + '/')));
}
function visible(e, a, x) {
  return compatible(e,x) && (x.destinataires === undefined || liste(x.destinataires).includes(a?.id ?? e.dev))
    && couvre(a, chemins(x.perimetre));
}
function refs(e) {
  const table = new Map();
  for (const r of liste(e.references)) {
    exiger(texte(r?.id) && version(r.revision) && !table.has(r.id), 'Référence non versionnée ou ambiguë');
    table.set(r.id,r);
  }
  return table;
}
function actuelle(e, table, x) {
  return ici(e,x) && compatible(e,x) && !x.invalide && x.references.every(v => {
    const r = table.get(v.id);
    return r && r.revision === v.revision && compatible(e,r) && !r.obsolete && !r.invalide;
  });
}

// Ordre d'ajout contractuel. Une source est nécessairement antérieure.
// Un changement de version invalide aussi ses dérivés sans modifier le journal.
function memoires(e, table) {
  const valides = new Map();
  for (const m of liste(e.memoires)) {
    if (actuelle(e,table,m) && m.sources.every(id => valides.has(id))) valides.set(m.id,m);
  }
  return valides;
}
function courriers(e, table) {
  const valides = new Map();
  for (const m of liste(e.messages)) {
    if (actuelle(e,table,m) && (!m.enReponseA || valides.has(m.enReponseA))) valides.set(m.id,m);
  }
  return valides;
}

function lisible(e,a,m,table) {
  return m.destinataire === (a?.id ?? e.dev) && couvre(a,m.perimetre)
    && m.references.every(r => visible(e,a,table.get(r.id)));
}

export function boite(e, acteur) {
  const a = membre(e,acteur);
  if (e.prive) return [];
  const table = refs(e);
  const messages = courriers(e,table);
  // Une réponse périmée rouvre la demande, sans réécrire le journal.
  return structuredClone([...messages.values()].filter(m => lisible(e,a,m,table))
    .map(m => m.resolution && !messages.has(m.resolution) ? {...m,resolution:null} : m));
}

function verifierCycle(messages, depart, cible) {
  const atteints = new Set([cible]);
  for (const id of atteints) {
    exiger(id !== depart, 'Dépendance circulaire');
    for (const m of messages.values()) {
      if (m.acteur === id && !messages.has(m.resolution) && ['dependance','arbitrage'].includes(m.genre))
        atteints.add(m.destinataire);
    }
  }
}

function disponible(e,id) {
  const a = membre(e,id);
  exiger(!a || ['actif','attente','bloque'].includes(a.etat), 'Agent indisponible');
  return a;
}

function contenu(e, evt, participants, table) {
  exiger(texte(evt.texte) && Buffer.byteLength(evt.texte) <= 8192, 'Texte vide ou trop long');
  const perimetre = chemins(evt.perimetre);
  exiger(participants.every(a => couvre(a,perimetre)), 'Hors périmètre');
  const references = liste(evt.references).map(v => {
    const r = table.get(v?.id);
    exiger(r && r.revision === v.revision && !r.obsolete && !r.invalide &&
      participants.every(a => visible(e,a,r)), 'Référence périmée ou interdite');
    return {id:r.id,revision:r.revision};
  });
  return {texte:evt.texte,perimetre,references};
}

export function traiterEchange(e, evt) {
  exiger(!e.prive && evt && compatible(e,evt), 'Échange privé ou hors mission interdit');
  exiger(ici(e,evt), 'Mission, profil, hôte ou révision périmée');
  exiger(['actif','attente','bloque'].includes(e.etat), 'Mission suspendue ou close');
  const {type,acteur,id} = evt;
  const auteur = disponible(e,acteur);
  exiger(texte(id) && id.length <= 160, 'Identifiant requis');
  const precedent = e.versionEchanges ?? 0;
  exiger(Number.isSafeInteger(precedent) && precedent >= 0 && Number.isSafeInteger(precedent+1)
    && (evt.versionAttendue === undefined || evt.versionAttendue === precedent), 'Version périmée');
  const base = {...enveloppe(e), id, acteur, version:precedent+1};
  const table = refs(e);
  const messages = courriers(e,table);
  const notes = memoires(e,table);
  const m = messages.get(id);
  // Les contrôles précèdent toutes les écritures. Aucun champ libre de evt n'est recopié.
  if (type === 'accuse') {
    exiger(m && lisible(e,auteur,m,table) && !m.accuse, 'Accusé interdit, doublon ou message obsolète');
    m.accuse = {acteur,version:base.version};
  } else if (type === 'invalider') {
    exiger(!auteur, 'Invalidation réservée au DEV');
    // DEV peut lever explicitement une attente obsolète de la même mission.
    const cible = m ?? notes.get(id) ?? liste(e.messages).find(x =>
      x.id === id && ici(e,x) && !x.invalide && ['dependance','arbitrage'].includes(x.genre));
    exiger(cible, 'Entrée inconnue ou obsolète');
    const demande = messages.get(m?.enReponseA);
    if (demande && ['dependance','arbitrage'].includes(demande.genre))
      verifierCycle(messages,demande.acteur,demande.destinataire);
    cible.invalide = {acteur,version:base.version};
    if (demande) demande.resolution = null;
  } else {
    exiger(![...liste(e.messages),...liste(e.memoires)].some(x => x.id === id), 'Identifiant déjà utilisé');
    if (type === 'memoire') {
      const destinataires = [...liste(evt.destinataires)];
      exiger(destinataires.length && !destinataires.includes(e.dev)
        && new Set(destinataires).size === destinataires.length, 'Ciblage mémoire invalide');
      const lecteurs = destinataires.map(d => disponible(e,d));
      const sources = [...liste(evt.sources)];
      for (const source of sources) {
        const s = notes.get(source);
        exiger(s && (!auteur || s.acteur === acteur || s.destinataires.includes(acteur))
          && destinataires.every(d => s.destinataires.includes(d)), 'Source obsolète ou diffusion interdite');
      }
      const note = {...base,destinataires,sources,...contenu(e,evt,[auteur,...lecteurs],table)};
      (e.memoires ??= []).push(note);
    } else {
      exiger(type === 'message', 'Type inconnu');
      const {destinataire,genre,enReponseA} = evt;
      const cible = disponible(e,destinataire);
      exiger(destinataire !== acteur, 'Auto-envoi interdit');
      exiger(['info','question','reponse','dependance','arbitrage','decision'].includes(genre), 'Genre inconnu');
      if (genre === 'arbitrage') exiger(!cible, 'Arbitrage à adresser au DEV');
      if (genre === 'decision') exiger(!auteur, 'Décision réservée au DEV');
      const entree = {...base,destinataire,genre,...contenu(e,evt,[auteur,cible],table),
        canal:e.dialogueDirect === true ? 'direct' : 'coordination'};
      let demande;
      if (genre === 'reponse' || genre === 'decision') {
        demande = messages.get(enReponseA);
        exiger(demande?.accuse && !messages.has(demande.resolution) && demande.acteur === destinataire
          && demande.destinataire === acteur && (genre === 'decision' ? demande.genre === 'arbitrage'
            : ['question','dependance'].includes(demande.genre)), 'Demande non accusée, close ou incompatible');
        entree.enReponseA = demande.id;
      } else exiger(enReponseA === undefined, 'Lien de réponse interdit');
      if (['dependance','arbitrage'].includes(genre)) verifierCycle(messages,acteur,destinataire);
      (e.messages ??= []).push(entree);
      if (demande) demande.resolution = id;
    }
  }
  e.versionEchanges = base.version;
  return {type,...base};
}

// Diagnostic uniquement. Même au seuil critique, le pilote vérifie le tour,
// la stabilité et les reçus avant tout transfert.
export function surveillerSaturation({utilise,capacite,fiable,volume,jalon} = {}) {
  const mesure = fiable === true && Number.isFinite(utilise) && utilise >= 0
    && Number.isFinite(capacite) && capacite > 0;
  const part = mesure ? Math.min(1,utilise/capacite) : null;
  let action = 'continuer';
  if (mesure ? part >= .85 : volume === 'critique') action = 'reprendre';
  else if (mesure ? part >= .70 : volume === 'eleve') action = 'preparer';
  else if (mesure ? part >= .50 : volume === 'moyen' || jalon === true) action = 'consolider';
  return {action,...(mesure && part>=.95?{prioritaire:true}:{}),fiable:mesure,...(mesure && {pourcentage:Math.round(part*10000)/100})};
}

function obligations(e,a,cle) {
  const resultats = [];
  for (const x of [...liste(e[cle]),...liste(a[cle])]) {
    if (texte(x)) resultats.push(x);
    else {
      exiger(texte(x?.texte), 'Obligation illisible');
      if (visible(e,a,x)) resultats.push(x.texte);
    }
  }
  return [...new Set(resultats)];
}
function taille(obj) {
  return Buffer.byteLength(JSON.stringify(obj));
}
export function ficheMission(e, id) {
  const a = membre(e,id);
  exiger(a, 'Agent requis');
  if (e.prive) return {mission:e.id,agent:id,revision:e.revision,prive:true,bloque:true};
  const table = refs(e);
  const max = e.budgetOctets ?? 16384;
  exiger(Number.isSafeInteger(max) && max > 0, 'Budget invalide');
  const fiche = {...enveloppe(e), agent:id,dev:e.dev,parent:a.parent,risque:e.risque,
    etat:e.etat,etatAgent:a.etat,prive:false,specialite:a.specialite,modele:a.modele,
    confirme:a.confirme,autonomie:a.autonomie,profondeur:a.profondeur,
    objectifMission:e.objectif,objectif:a.objectif,perimetre:chemins(a.perimetre),
    versionEchanges:e.versionEchanges ?? 0, references:[],memoire:[],attentes:[],
    obsolete:false,bloque:!['actif','attente'].includes(e.etat) || !['actif','planifie'].includes(a.etat),
    budget:{maxOctets:max,octets:0,omissions:0}};
  for (const cle of ['contraintes','limites','criteres','obligations','preuvesAttendues'])
    fiche[cle] = obligations(e,a,cle);
  const options = [];
  fiche.preuves = liste(e.preuves).filter(p => texte(p?.id) && p.revision === e.revision
    && Array.isArray(p.destinataires) && !p.invalide && !p.obsolete && visible(e,a,p))
    .map(p => ({id:p.id,revision:p.revision}));
  for (const r of table.values()) {
    if (!visible(e,a,r)) continue;
    const ref = {id:r.id,revision:r.revision};
    if (r.obsolete || r.invalide) {
      if (r.obligatoire !== false) {
        fiche.obsolete = fiche.bloque = true;
        fiche.references.push({...ref,obsolete:true});
      }
    } else {
      if (texte(r.texte)) ref.texte = r.texte;
      if (r.obligatoire === false) options.push([fiche.references,ref]);
      else fiche.references.push(ref);
    }
  }
  const messages = courriers(e,table);
  // Une décision du DEV reste obligatoire après lecture ou reprise.
  fiche.decisions = [...messages.values()].filter(m => m.genre === 'decision' && lisible(e,a,m,table))
    .map(({id,texte,enReponseA,version,references}) => ({id,texte,enReponseA,version,references}));
  for (const m of liste(e.messages)) {
    if (ici(e,m) && !m.invalide && m.acteur === id && ['arbitrage','dependance'].includes(m.genre)
      && !messages.has(m.id)) fiche.obsolete = fiche.bloque = true;
  }
  for (const m of messages.values()) {
    if (m.acteur !== id || !['arbitrage','dependance'].includes(m.genre)) continue;
    if (!messages.has(m.resolution)) {
      fiche.attentes.push({id:m.id,genre:m.genre,destinataire:m.destinataire});
      fiche.bloque = true;
    }
  }
  for (const m of [...memoires(e,table).values()].reverse()) {
    if (m.destinataires.includes(id) && couvre(a,m.perimetre)
      && m.references.every(r => visible(e,a,table.get(r.id))))
      options.push([fiche.memoire,{id:m.id,acteur:m.acteur,texte:m.texte,version:m.version,references:m.references}]);
  }
  const b = fiche.budget;
  function mesurer() {
    let n;
    do { n = b.octets; b.octets = taille(fiche); } while (n !== b.octets);
    return b.octets;
  }
  b.omissions = options.length;
  for (const [liste,valeur] of options) {
    liste.push(valeur);
    b.omissions--;
    if (mesurer() > max) {
      liste.pop();
      b.omissions++;
    }
  }
  if (mesurer() > max) b.depassement = fiche.bloque = true;
  mesurer();
  return structuredClone(fiche);
}

// Protocole ACCUEIL. Aucune dépendance au navigateur ou au pilote.
export const pages = {
  home: 'Vue générale', decisions: 'Décisions', campagnes: 'Campagnes', agents: 'Agents',
  ateliers: 'Ateliers', projets: 'Projets', sauvegardes: 'Sauvegardes', profils: 'Profils', historique: 'Historique'
}
const collections = Object.keys(pages).slice(1)
export const fils = { libre: 'Chat libre', personnel: 'Personnel', cadreur: 'Cadreur neuf' }
const texte = x => typeof x === 'string' && !!x.trim()
const revision = x => texte(x) || (Number.isSafeInteger(x) && x >= 0)
const chaines = x => Array.isArray(x) && x.every(texte)
const unique = xs => Array.isArray(xs) && xs.every(x => texte(x?.id)) &&
  new Set(xs.map(x => x.id)).size === xs.length

export function dateValide(date) {
  return texte(date) && /^\d{4}-\d\d-\d\dT/.test(date) && Number.isFinite(Date.parse(date))
}

export function verifier(v) {
  if (v?.ok === false || v?.refus || v?.erreur || !texte(v?.profil_id) || !revision(v.revision) || !dateValide(v.date) ||
      v.stale !== false || !chaines(v.droits)) return false
  for (const nom of collections) {
    if (!unique(v[nom])) return false
    for (const o of v[nom]) {
      if ('profil_id' in o && !texte(o.profil_id)) return false
      if ('droits' in o && !chaines(o.droits)) return false
    }
  }
  return v.profils.every(p => ['detaillee','synthetique','confidentielle'].includes(p.visibilite)) &&
    v.decisions.every(d => unique(d.options ?? []) && (d.go === undefined || typeof d.go === 'boolean')) &&
    v.campagnes.every(c => unique(c.etapes ?? []) &&
      (c.etapes ?? []).every(e => e.dependances === undefined || chaines(e.dependances))) &&
    v.ateliers.every(h => unique(h.places ?? []))
}

// Les champs sont déjà filtrés côté serveur. Un profil inconnu ne reçoit
// jamais implicitement le niveau détaillé du profil courant.
export function filtrer(v, filtre = '') {
  const niveaux = new Map(v.profils.map(p => [p.id, p.visibilite]))
  if (!niveaux.has(v.profil_id)) niveaux.set(v.profil_id, 'detaillee')
  const resultat = { ...v }
  for (const nom of collections) {
    if (nom === 'profils') continue
    resultat[nom] = v[nom].filter(o => {
      const id = o.profil_id ?? v.profil_id
      return (!filtre || filtre === id) && niveaux.get(id) === 'detaillee'
    })
  }
  return resultat
}

export function memoire(v, d) {
  return JSON.stringify([v.profil_id, v.revision, d.profil_id, d.id, d.revision, d.options, d.choix, d.go])
}

export function autorise(v, action, cible) {
  if (!v || v.stale !== false || !v.droits.includes(action)) return false
  const courant = v.profils.find(p => p.id === v.profil_id)
  if (courant && courant.visibilite !== 'detaillee') return false
  if (Object.hasOwn(fils, action)) return !cible
  if (cible?.profil_id && cible.profil_id !== v.profil_id) return false
  if (!cible || (cible.droits !== undefined && !cible.droits.includes(action))) return false
  switch (action) {
    case 'choix':
    case 'go':
      return v.decisions.includes(cible) && revision(cible.revision) && !cible.go &&
        texte(cible.titre) && !!cible.options?.length &&
        cible.options.every(o => texte(o.titre) && texte(o.effet)) &&
        (action !== 'go' || texte(cible.portee))
    case 'chat':
      return (v.agents.includes(cible) || v.decisions.includes(cible)) && texte(cible.chat_id)
    case 'pause':
    case 'reprendre':
      return v.ateliers.includes(cible) && cible.pause === (action === 'reprendre')
    case 'apercu':
      return v.sauvegardes.includes(cible)
    default: return false
  }
}

// Repartir des deux relevés, jamais des attributs HTML. Ne sérialiser
// que les paramètres admis pour la commande sélectionnée.
export function preparer(avant, apres, filtre, action, cible, valeur, requete) {
  if (!verifier(avant) || !verifier(apres) || !texte(requete) ||
      avant.profil_id !== apres.profil_id || avant.revision !== apres.revision ||
      (Object.hasOwn(fils, action) && filtre && filtre !== avant.profil_id)) return null
  const ancienne = filtrer(avant, filtre)
  const nouvelle = filtrer(apres, filtre)
  const nom = collections.find(n => ancienne[n].includes(cible))
  const objet = nom && nouvelle[nom].find(o => o.id === cible.id)
  if (!autorise(ancienne, action, cible) || !autorise(nouvelle, action, objet) ||
      JSON.stringify(cible) !== JSON.stringify(objet)) return null
  const corps = { action, profil_id: apres.profil_id, revision: apres.revision, requete }
  if (Object.hasOwn(fils, action)) {
    if (!texte(valeur) || valeur.trim().length > 160) return null
    return { ...corps, sujet: valeur.trim() }
  }
  if (action === 'chat') return { ...corps, id: objet.chat_id }
  if (action === 'choix' || action === 'go') {
    if (!objet.options.some(o => o.id === valeur)) return null
    return { ...corps, id: objet.id, decision_revision: objet.revision, choix: valeur }
  }
  return { ...corps, id: objet.id }
}

export function confirme(corps, retour) {
  if (retour?.ok !== true || retour.accuse !== true || retour.requete !== corps.requete ||
      retour.refus || retour.erreur) return false
  if (corps.action === 'chat') return retour.chat_id === corps.id
  if (Object.hasOwn(fils, corps.action)) return texte(retour.chat_id)
  if (corps.action === 'apercu') return texte(retour.detail)
  return true
}

export function places(v) {
  return v.ateliers.flatMap(h => (h.places ?? []).map(p => ({
    atelier: h, place: p, agent: v.agents.find(a => a.id === p.agent_id && (!a.atelier_id || a.atelier_id === h.id))
  })))
}

// Géométries immuables de Hairline 0.5.1. Hors gabarit, garder la liste exacte.
const parents = [-1, 0, 0, 1, 1, 2, 2, 2]
export function figure(type, v, campagne) {
  if (type === 'hub' || type === 'riffle') return v.agents.length === 8 ? v.agents : []
  if (type === 'stack') return v.sauvegardes.length === 5 ? v.sauvegardes : []
  if (type === 'cabinet') {
    const liste = places(v)
    return liste.length === 12 && v.ateliers.every(h => Array.isArray(h.places) && h.capacite === h.places.length) ? liste : []
  }
  const liste = campagne?.etapes
  if (type !== 'rebuild' || liste?.length !== parents.length) return []
  return liste.every((e, i) => parents[i] < 0 ? e.dependances?.length === 0 :
    e.dependances?.length === 1 && e.dependances[0] === liste[parents[i]].id) ? liste : []
}

export function indice(type, lecture) {
  if (type === 'rebuild') return ['root','pkg 1·1','pkg 1·2','pkg 2·1','pkg 2·2','pkg 2·3','pkg 2·4','pkg 2·5'].indexOf(lecture)
  const motif = { hub: /^tile ([1-8])$/, riffle: /^0([1-8])$/, cabinet: /^blade ([1-9]|1[0-2])$/, stack: /^fr ([1-5])$/ }[type]
  const n = motif?.exec(lecture)
  return n ? Number(n[1]) - 1 : -1
}

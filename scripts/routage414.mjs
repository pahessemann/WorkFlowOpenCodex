// V4.14 · proposition pure. Le pilote filtre le catalogue réel (profil, hôte,
// refus, quota), réserve les places sous verrou et vérifie le modèle confirmé.
const niveaux = {
  trivial: [1, 1, 'low'], standard: [3, 1, 'medium'],
  complexe: [6, 2, 'high'], critique: [10, 3, 'high'],
}
const specialites = new Set([
  'analyse', 'architecture', 'backend', 'frontend', 'sql', 'integration',
  'design', 'tests', 'execution-tests', 'performance', 'securite', 'revue',
  'documentation', 'livraison', 'diagnostic', 'correctif', 'contre-expertise',
])
// fable = 5.1 exclusivement. Aucun rapprochement approximatif des versions.
const claude = new Set(['haiku', 'sonnet', 'opus', 'fable'])
const gpt = new Set(['luna', 'terra', 'sol', 'astra'])

function verifier(ok, message) {
  if (!ok) throw new Error(message)
}
function entier(n, champ) {
  verifier(Number.isSafeInteger(n) && n >= 0, champ + ' : entier positif ou nul requis')
}
function chargeValide(n) {
  verifier(Number.isFinite(n) && n >= 0 && n <= 1, 'charge hors de [0,1]')
}
function objet(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x)
}

export function limites(risque) {
  verifier(typeof risque === 'string' && Object.hasOwn(niveaux, risque), 'risque inconnu')
  const [places, profondeur] = niveaux[risque]
  return { places, profondeur }
}

// Plafond commun à tous les DEV, jamais un crédit par équipe. Quota en places.
// Mémoire mobilisable en Mio après les réserves du pilote. Hypothèses de recette :
// 1 Gio/place, diminution proportionnelle à la charge, arrêt à 95 %.
// Déduire les réservations concurrentes une seule fois sous le verrou de l'hôte.
export function capaciteHote(options) {
  verifier(objet(options), 'paramètres hôte requis')
  const { places, charge, memoireLibreMo, quota } = options
  entier(places, 'places')
  entier(quota, 'quota')
  chargeValide(charge)
  verifier(Number.isFinite(memoireLibreMo) && memoireLibreMo >= 0, 'memoireLibreMo invalide')
  const cpu = charge >= 0.95 ? 0 : places - Math.floor(places * charge)
  return Math.min(cpu, Math.floor(memoireLibreMo / 1024), quota)
}

function modeEffectif(mode, h, disponibles, volume) {
  verifier(['auto', 'claude', 'gpt', 'mixte'].includes(mode), 'fournisseur inconnu')
  if (volume > 272000) return 'claude'
  if (mode !== 'auto') return mode
  const sansClaude = !['haiku', 'sonnet', 'opus'].some(id => disponibles.has(id))
  if (sansClaude || h.anthropic_pct > 95) return h.codex_pct > 95 ? 'mixte' : 'gpt'
  return h.anthropic_pct >= 85 ? 'mixte' : 'claude'
}

// Ordre décroissant de préférence. Aucun repli vers une classe inférieure
// pour une tâche sensible. "design" tranche un choix, "frontend" l'implémente.
function candidats(s, risque, mode, echecs, h) {
  const leger = risque === 'trivial'
  const sensible = risque === 'complexe' || risque === 'critique'
  const openai = mode === 'gpt'
  const fort = openai ? ['astra'] : ['opus', 'astra']
  const courant = openai ? ['sol', 'astra'] : ['sonnet', 'opus', 'sol', 'astra']
  const petit = openai ? ['luna', 'terra', ...courant] : ['haiku', 'luna', ...courant]

  if (s === 'contre-expertise') {
    // Si l'auteur est connu, imposer l'autre fournisseur. Le DEV contrôle
    // séparément l'identité du fil et son indépendance.
    if (gpt.has(h.modeleAuteur)) return ['opus']
    return h.modeleAuteur || openai ? ['astra'] : ['astra', 'opus']
  }
  if (echecs === 2) {
    if (leger) return fort
    if (openai) return ['astra']
    if (s === 'architecture' && h.fable_autorise === true)
      return h.fable_standby ? fort : ['fable', 'astra']
    return ['astra']
  }
  if (echecs === 1) {
    if (leger) return courant
    return h.bugSubtil && !openai ? ['astra', 'opus'] : fort
  }
  if (s === 'design') return openai ? ['astra'] : ['fable', ...fort]
  if (s === 'architecture') return leger ? courant : fort
  if (leger) return petit
  if (['revue', 'tests', 'execution-tests'].includes(s)) {
    if (sensible) return mode === 'mixte' ? ['astra', 'opus'] : fort
    if (openai) return courant
    const controle = mode === 'mixte' ? ['sol', 'sonnet', 'opus', 'astra']
      : ['sonnet', 'sol', 'opus', 'astra']
    if (s === 'execution-tests') return mode === 'mixte'
      ? ['sol', 'sonnet', 'haiku', 'opus', 'astra']
      : ['sonnet', 'haiku', 'sol', 'opus', 'astra']
    return s === 'revue' && mode === 'claude' ? courant : controle
  }
  if (sensible) return fort
  if (s === 'documentation' || s === 'livraison')
    return openai ? ['terra', ...courant] : ['haiku', ...courant]
  return courant
}

// Observations du DEV sur la même spécialité et le même risque. Comparaison
// uniquement à niveau égal, en mode mixte. Jamais de promotion automatique
// de droits ni d'expérimentation sur une tâche sensible.
function observer(liste, resultats, departager, raisons) {
  const premier = liste[0]
  const a = resultats[premier]
  if (!a || a.essais < 5) {
    raisons.push('observation supervisée (moins de 5 essais validés)')
    return premier
  }
  const autre = { sonnet: 'sol', sol: 'sonnet' }[premier]
  const b = resultats[autre]
  if (liste.includes(autre) && b?.essais >= 5) {
    const ecart = b.succes / b.essais - a.succes / a.essais
    if (ecart > 0 || (ecart === 0 && departager && b.dureeMs < a.dureeMs)) {
      raisons.push(ecart > 0 ? 'meilleur taux de réussite observé' : 'durée observée plus courte')
      return autre
    }
  }
  raisons.push('historique supervisé ' + a.succes + '/' + a.essais)
  return premier
}

/**
 * disponibles : identifiants courts vérifiés, en minuscules. Les identifiants
 * inconnus ne sont jamais élus. echecs : métier uniquement, remis à zéro après
 * réussite des tests ciblés. historique (tous champs facultatifs) :
 * { anthropic_pct, codex_pct, fable_pct, fable_standby, fable_autorise,
 *   bugSubtil, modeleAuteur, resultats:{sonnet:{essais:8,succes:7,dureeMs:500}} }
 * Pourcentages consommés (0..100), durée moyenne facultative. Sans télémétrie
 * auto privilégie Claude. Le résultat désigne l'exécutant DEMANDÉ, jamais
 * confirmé. Au-delà de 15k, l'appelant doit préparer le résumé avant envoi.
 */
export function choisirModele(options) {
  verifier(objet(options), 'paramètres de routage requis')
  const { specialite: s, risque, disponibles, charge = 0, urgence = false,
    historique: h = {}, echecs = 0, volume = 0, fournisseur = 'auto' } = options
  limites(risque)
  verifier(specialites.has(s), 'spécialité inconnue')
  verifier(Array.isArray(disponibles) && disponibles.every(id => typeof id === 'string'),
    'disponibles doit être un tableau d’identifiants courts')
  chargeValide(charge)
  verifier(typeof urgence === 'boolean', 'urgence doit être booléenne')
  entier(volume, 'volume')
  entier(echecs, 'echecs')
  verifier(echecs <= 3, 'echecs hors de [0,3]')
  verifier(echecs < 3, 'BLOQUÉ après trois échecs métier, transmettre au CADRE')
  verifier(objet(h), 'historique invalide')
  for (const cle of ['anthropic_pct', 'codex_pct', 'fable_pct'])
    if (Object.hasOwn(h, cle)) verifier(Number.isFinite(h[cle]) && h[cle] >= 0 && h[cle] <= 100, cle + ' invalide')
  for (const cle of ['fable_autorise', 'fable_standby', 'bugSubtil'])
    if (Object.hasOwn(h, cle)) verifier(typeof h[cle] === 'boolean', cle + ' doit être booléen')
  if (Object.hasOwn(h, 'modeleAuteur'))
    verifier(claude.has(h.modeleAuteur) || gpt.has(h.modeleAuteur), 'modeleAuteur inconnu')
  const resultats = h.resultats === undefined ? {} : h.resultats
  verifier(objet(resultats), 'historique.resultats invalide')
  for (const r of Object.values(resultats)) {
    verifier(objet(r), 'observation invalide')
    entier(r.essais, 'essais')
    entier(r.succes, 'succes')
    verifier(r.succes <= r.essais, 'succes supérieur aux essais')
    if (Object.hasOwn(r, 'dureeMs')) entier(r.dureeMs, 'dureeMs')
  }

  const offre = new Set(disponibles)
  if (h.fable_standby || h.fable_pct >= 80) offre.delete('fable')
  if (volume > 100000) offre.delete('haiku')
  if (volume > 272000) for (const id of gpt) offre.delete(id)
  const mode = modeEffectif(fournisseur, h, offre, volume)
  const ordre = candidats(s, risque, mode, echecs, h)
  const eligibles = ordre.filter(id => offre.has(id) && (mode !== 'gpt' || gpt.has(id)))
  verifier(eligibles.length, 'Aucun modèle admissible disponible pour ' + s + ' (' + risque +
    ', ' + mode + ') ; attendre ou saisir le DEV sans baisse de qualité')
  const raisons = [s + ' ' + risque, fournisseur + ' → ' + mode, 'essai ' + (echecs + 1)]
  if (echecs) raisons.push('escalade métier')
  if (s === 'contre-expertise' && !h.modeleAuteur) raisons.push('indépendance à vérifier par le DEV')
  if (s === 'revue') raisons.push('fil neuf indépendant')
  if (urgence || charge >= 0.8) raisons.push(urgence ? 'urgence' : 'charge élevée')
  if (volume > 15000) {
    const lecteurs = mode === 'gpt' ? ['terra', 'luna']
      : ['haiku', 'sonnet', 'terra', 'luna', 'opus']
    const lecteur = lecteurs.find(id => offre.has(id))
    verifier(lecteur, 'Prélecture indisponible, découper le volume avant routage')
    raisons.push('prélecture ' + lecteur + ', résumé ≤ 8000 tokens avant exécution')
  }
  const comparaison = mode === 'mixte' && risque === 'standard' && !echecs &&
    ['revue', 'tests', 'execution-tests'].includes(s)
  const modele = observer(comparaison ? eligibles : eligibles.slice(0, 1), resultats,
    urgence || charge >= 0.8, raisons)
  if (modele !== ordre[0]) raisons.push('substitution ' + ordre[0] + ' → ' + modele)
  const effort = ['opus', 'astra', 'fable'].includes(modele) ? 'high'
    : echecs || s === 'architecture' ? 'medium' : niveaux[risque][2]
  return { modele, effort, motif: raisons.join(' · ') }
}

import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'

// Sous verrou, ARCHI authentifie l'acteur, protège e.preuves et le contrat
// d'équipe contre toute écriture directe et recharge e.executions depuis le
// journal du pilote, inaccessible en écriture aux fils. Projection exhaustive
// de la recette courante, échecs compris, ordonnée par fin de contrôle.
// Chaque entrée {id, contenu} est le SHA-256 hex et le texte UTF-8 du reçu
// relu (p. ex. preuves411.lire). Le hachage garantit l'intégrité, pas l'origine.
// Ne jamais constituer cette projection depuis evt, une capture ou un log libre.
// Schéma du reçu ci-dessous. controle inclut le scénario et la commande ou
// le geste, observation est l'extrait expurgé du résultat réellement constaté.
// ordre est un numéro de fin strictement croissant, jamais recyclé par le
// pilote. Celui-ci ne lance le contrôle DEV qu'après les contrôles techniques
// et le CADRE après le DEV (le numéro de fin seul ne prouve pas l'absence
// de chevauchement). code vaut 0 pour une exécution achevée normalement,
// resultat porte le verdict indépendant de la réussite du transport.
// role est le mandat de contrôle vérifié par le pilote, spécialité métier libre.
// ecriture reste vrai pour tout auteur de cette révision, même après sa tâche.
// À chaque intégration, changer e.revision et recharger la projection. Archiver
// les anciens reçus hors projection, y compris si une empreinte est réutilisée.

const champs = ['mission','profil','hote','revision','risque','critere','acteur',
  'role','ordre','mode','controle','observation','code','resultat']
const texte = x => typeof x === 'string' && x.length > 0 && x.trim() === x
function exiger(ok, raison) {
  if (!ok) throw Error(raison)
}

function preparer(e) {
  exiger(e && [e.id,e.profil,e.hote,e.revision,e.dev,e.cadre].every(texte), 'Contexte qualité incomplet')
  exiger(e.dev !== e.cadre, 'DEV et CADRE doivent être distincts')
  exiger(['trivial','standard','complexe','critique'].includes(e.risque), 'Risque inconnu')
  exiger(Array.isArray(e.criteres) && e.criteres.length && e.criteres.every(texte) &&
    new Set(e.criteres).size === e.criteres.length, 'Critères absents, invalides ou dupliqués')
  exiger(Array.isArray(e.agents) && Array.isArray(e.preuves), 'Équipe ou preuves invalides')
  const agents = new Map()
  for (const a of e.agents) {
    exiger(texte(a?.id) && !agents.has(a.id) && a.id !== e.dev && a.id !== e.cadre,
      'Identité agent ambiguë')
    agents.set(a.id,a)
  }
  const techniques = e.risque === 'trivial' ? [] : ['testeur','relecteur']
  if (e.risque === 'critique') techniques.push('contre-expert')
  const roles = [...techniques,'dev','cadre']
  const lignes = new Map(e.criteres.map(c => [c,new Map()]))
  const mandats = new Map()
  let ordre = 0
  exiger(Array.isArray(e.executions), 'Journal des exécutions indisponible')
  for (const recu of e.executions) {
    exiger(typeof recu?.contenu === 'string' &&
      createHash('sha256').update(recu.contenu).digest('hex') === recu.id, 'Intégrité du reçu invalide')
    let r
    try { r = JSON.parse(recu.contenu) } catch { throw Error('Reçu illisible') }
    exiger(r && Object.keys(r).length === champs.length && champs.every(k => Object.hasOwn(r,k)) &&
      r.mode === 'reel' && texte(r.controle) && texte(r.observation) &&
      Number.isSafeInteger(r.code) && ['ok','echec'].includes(r.resultat), 'Exécution réelle non établie')
    exiger(r.mission === e.id && r.profil === e.profil && r.hote === e.hote &&
      r.revision === e.revision && r.risque === e.risque && lignes.has(r.critere),
      'Reçu hors périmètre ou révision périmée')
    exiger(Number.isSafeInteger(r.ordre) && r.ordre > ordre, 'Ordre des reçus ambigu')
    ordre = r.ordre
    exiger(roles.includes(r.role), 'Rôle de contrôle inattendu')
    if (r.role === 'dev' || r.role === 'cadre') {
      exiger(r.acteur === e[r.role], 'Titulaire du contrôle incorrect')
    } else {
      exiger(agents.get(r.acteur)?.ecriture === false, 'Contrôleur inconnu ou auteur')
      exiger(!mandats.has(r.acteur) || mandats.get(r.acteur) === r.role, 'Contrôleurs non distincts')
      mandats.set(r.acteur,r.role)
    }
    const {acteur,critere,role,revision} = r
    const preuve = {type:'preuve',acteur,critere,role,revision,execution:recu.id}
    // Le dernier passage fait foi même si son auteur ne dépose aucune preuve.
    lignes.get(critere).set(role, {preuve,ordre,ok:r.code === 0 && r.resultat === 'ok'})
  }
  return {lignes,roles}
}

function examiner(ligne, roles, preuves) {
  const manques = []
  let precedent = 0
  for (const role of roles) {
    const r = ligne.get(role)
    let motif
    if (!r) motif = 'exécution absente'
    else if (!r.ok) motif = 'échec'
    else if (['dev','cadre'].includes(role) && r.ordre <= precedent) motif = 'contrôle à rejouer'
    else if (!preuves.some(p => isDeepStrictEqual(p,r.preuve))) motif = 'preuve absente ou invalide'
    if (motif) manques.push(role + ' · ' + motif)
    if (r) precedent = Math.max(precedent,r.ordre)
  }
  return manques
}

// evt = {type:'preuve',acteur,critere,role,revision,execution} sans autre champ.
// Retourne une copie du lien retenu. Aucun changement sur erreur.
export function ajouterPreuve(e,evt) {
  const {lignes,roles} = preparer(e)
  exiger(evt?.type === 'preuve' && evt.revision === e.revision, 'Événement ou révision invalide')
  const ligne = lignes.get(evt.critere)
  exiger(ligne, 'Critère inconnu')
  const r = ligne.get(evt.role)
  exiger(r && isDeepStrictEqual(evt,r.preuve), 'Dernier reçu correspondant introuvable')
  exiger(r.ok, 'Contrôle en échec')
  exiger(!e.preuves.some(p => p?.execution === evt.execution), 'Preuve déjà déposée')
  if (['dev','cadre'].includes(evt.role)) {
    const manques = examiner(ligne,roles.slice(0,roles.indexOf(evt.role)+1),[...e.preuves,evt])
    exiger(!manques.length, manques.join(', '))
  }
  e.preuves.push(r.preuve)
  return {...r.preuve}
}

// Lecture pure. Les preuves anciennes restent consultables mais ne comptent
// jamais à la place du dernier reçu de chaque couple critère / rôle.
export function bilanQualite(e) {
  try {
    const {lignes,roles} = preparer(e)
    const criteres = Array.from(lignes,([critere,ligne]) => {
      const manques = examiner(ligne,roles,e.preuves)
      return {critere,valide:!manques.length,manques}
    })
    const manques = criteres.flatMap(c => c.manques.map(m => c.critere + ' · ' + m))
    return {valide:!manques.length,manques,criteres}
  } catch (err) {
    return {valide:false,manques:[err.message],criteres:[]}
  }
}

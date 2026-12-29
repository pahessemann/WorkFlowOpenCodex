import test from 'node:test'
import assert from 'node:assert/strict'
import { limites, choisirModele, capaciteHote } from './routage414.mjs'

const tous = ['haiku', 'sonnet', 'opus', 'fable', 'luna', 'terra', 'sol', 'astra']
const choix = (options = {}) => choisirModele({
  specialite: 'backend', risque: 'standard', disponibles: tous, ...options,
})
const id = options => choix(options).modele
const capacite = options => capaciteHote({
  places: 10, charge: 0, memoireLibreMo: 16384, quota: 10, ...options,
})

test('places et profondeur, résultats indépendants', () => {
  for (const [r, places, profondeur] of [
    ['trivial', 1, 1], ['standard', 3, 1], ['complexe', 6, 2], ['critique', 10, 3],
  ]) {
    limites(r).places = 0
    assert.deepEqual(limites(r), { places, profondeur })
  }
  assert.throws(() => limites('constructor'), /risque/)
})

test('plafond partagé entre deux DEV sous verrou simulé, descendants inclus', () => {
  const max = capacite({ quota: 4 })
  let occupes = 0
  function reserver(risque) {
    const n = Math.min(limites(risque).places, max - occupes)
    occupes += n
    return n
  }
  assert.equal(reserver('standard'), 3)
  assert.equal(reserver('complexe'), 1)
  assert.equal(reserver('trivial'), 0)
  assert.equal(occupes, 4)
})

test('quota nul, saturation, mémoire et charge bornent la capacité', () => {
  assert.equal(capacite({}), 10)
  assert.equal(capacite({ charge: 0.5 }), 5)
  assert.equal(capacite({ charge: 0.95 }), 0)
  assert.equal(capacite({ charge: 1 }), 0)
  assert.equal(capacite({ quota: 0 }), 0)
  assert.equal(capacite({ places: 0 }), 0)
  assert.equal(capacite({ memoireLibreMo: 1023 }), 0)
  assert.equal(capacite({ memoireLibreMo: 2048, quota: 3 }), 2)
  for (const options of [{ quota: -1 }, { places: 1.5 }, { memoireLibreMo: NaN }, { charge: 2 }])
    assert.throws(() => capacite(options), Error)
})

test('matrice standard des 17 spécialités, choix visuel distinct de son implémentation', () => {
  for (const [modele, roles] of Object.entries({
    sonnet: ['analyse', 'backend', 'frontend', 'sql', 'integration', 'tests',
      'execution-tests', 'performance', 'securite', 'revue', 'diagnostic', 'correctif'],
    haiku: ['livraison', 'documentation'], opus: ['architecture'],
    fable: ['design'], astra: ['contre-expertise'],
  })) {
    for (const specialite of roles) assert.equal(id({ specialite }), modele, specialite)
  }
  assert.match(choix({ specialite: 'revue' }).motif, /fil neuf/)
})

test('une seule ligne sensible conserve la qualité, même sous pression', () => {
  for (const risque of ['complexe', 'critique']) {
    const options = { risque, specialite: 'correctif', volume: 1, charge: 1, urgence: true }
    const r = choix(options)
    assert.equal(r.modele, 'opus')
    assert.equal(r.effort, 'high')
    assert.equal(id({ ...options, disponibles: ['sonnet', 'astra'] }), 'astra')
    assert.throws(() => choix({ ...options, disponibles: ['sonnet', 'sol', 'haiku'] }), /admissible/)
  }
  assert.equal(id({ risque: 'trivial' }), 'haiku')
})

test('disponibilité vérifiée, substitutions explicites, aucun modèle inventé', () => {
  const disponibles = ['opus', 'haiku', 'sol']
  assert.match(choix({ disponibles }).motif, /substitution sonnet → opus/)
  assert.equal(id({ specialite: 'revue', disponibles }), 'opus')
  assert.equal(id({ specialite: 'execution-tests', disponibles }), 'haiku')
  assert.equal(id({ specialite: 'tests', disponibles }), 'sol')
  assert.throws(() => choix({ disponibles: [] }), /admissible/)
  assert.throws(() => choix({ disponibles: ['fable52', 'claude-fable-5-2', 'inconnu'] }), /admissible/)
})

test('escalades métier bornées et retour nominal après réussite', () => {
  const suite = risque => [0, 1, 2].map(echecs => id({ risque, echecs }))
  assert.deepEqual(suite('trivial'), ['haiku', 'sonnet', 'opus'])
  assert.deepEqual(suite('standard'), ['sonnet', 'opus', 'astra'])
  assert.deepEqual(suite('critique'), ['opus', 'opus', 'astra'])
  assert.equal(id({ echecs: 1, historique: { bugSubtil: true } }), 'astra')
  assert.throws(() => choix({ echecs: 3 }), /CADRE/)
  assert.equal(id({ echecs: 0 }), 'sonnet')
})

test('Fable 5.1 réservé au choix visuel ou au troisième essai architecture autorisé', () => {
  const options = { specialite: 'architecture', echecs: 2 }
  assert.equal(id(options), 'astra')
  const historique = { fable_autorise: true }
  assert.equal(id({ ...options, historique }), 'fable')
  assert.equal(id({ ...options, historique, echecs: 1 }), 'opus')
  assert.equal(id({ specialite: 'backend', echecs: 2, historique }), 'astra')
  assert.equal(id({ specialite: 'design', historique: { fable_pct: 80 } }), 'opus')
  assert.equal(id({ specialite: 'design', historique: { fable_standby: true } }), 'opus')
  assert.equal(id({ ...options, historique: { ...historique, fable_standby: true } }), 'opus')
  assert.throws(() => choix({ ...options, historique: { fable_autorise: 'false' } }), /booléen/)
})

test('contre-expertise indépendante du fournisseur auteur connu ou refus', () => {
  const options = { specialite: 'contre-expertise', risque: 'critique' }
  assert.equal(id({ ...options, historique: { modeleAuteur: 'opus' } }), 'astra')
  assert.equal(id({ ...options, historique: { modeleAuteur: 'sol' } }), 'opus')
  assert.throws(() => choix({ ...options, historique: { modeleAuteur: 'opus' },
    disponibles: ['opus', 'sonnet'] }), /admissible/)
  assert.match(choix(options).motif, /indépendance à vérifier/)
})

test('claude, mixte, gpt et bascule auto selon les quotas hebdomadaires', () => {
  const revue = { specialite: 'revue' }
  assert.equal(id({ ...revue, fournisseur: 'claude' }), 'sonnet')
  assert.equal(id({ ...revue, fournisseur: 'mixte' }), 'sol')
  assert.equal(id({ fournisseur: 'mixte' }), 'sonnet')
  assert.equal(id({ fournisseur: 'gpt' }), 'sol')
  assert.equal(id({ fournisseur: 'gpt', risque: 'critique' }), 'astra')
  assert.throws(() => choix({ fournisseur: 'gpt', disponibles: ['sonnet'] }), /admissible/)
  for (const [anthropic_pct, codex_pct, mode] of [
    [84, 0, 'claude'], [85, 0, 'mixte'], [95, 0, 'mixte'], [96, 95, 'gpt'], [96, 96, 'mixte'],
  ]) assert.ok(choix({ ...revue, historique: { anthropic_pct, codex_pct } }).motif.includes('auto → ' + mode))
})

test('gardes de volume et prélecture, aucun envoi brut par le module', () => {
  assert.doesNotMatch(choix({ volume: 15000 }).motif, /prélecture/)
  assert.match(choix({ volume: 15001 }).motif, /prélecture haiku.*8000/)
  assert.equal(id({ volume: 100000, risque: 'trivial' }), 'haiku')
  assert.match(choix({ volume: 100001 }).motif, /prélecture sonnet/)
  assert.notEqual(id({ volume: 100001, risque: 'trivial' }), 'haiku')
  assert.equal(id({ volume: 272000, fournisseur: 'gpt' }), 'sol')
  assert.equal(id({ volume: 272001, fournisseur: 'gpt' }), 'sonnet')
  assert.throws(() => choix({ volume: 272001, disponibles: ['sol', 'astra'] }), /admissible/)
  const sansLecteur = { volume: 16000, disponibles: ['fable'], specialite: 'design' }
  assert.throws(() => choix(sansLecteur), /admissible.*gpt/)
  assert.throws(() => choix({ ...sansLecteur, fournisseur: 'claude' }), /Prélecture/)
})

test('observation supervisée, priorité à la réussite puis durée à charge élevée ou en urgence', () => {
  const options = { specialite: 'tests', fournisseur: 'mixte' }
  const comparer = (essais, succes, autres = {}) => choix({ ...options, ...autres,
    historique: { resultats: {
      sonnet: { essais, succes, dureeMs: 200 }, sol: { essais: 10, succes: 8, dureeMs: 500 },
    } },
  })
  assert.match(choix(options).motif, /observation supervisée/)
  assert.equal(comparer(4, 4).modele, 'sol')
  assert.equal(comparer(5, 5).modele, 'sonnet')
  assert.equal(comparer(5, 4).modele, 'sol')
  assert.equal(comparer(5, 4, { urgence: true }).modele, 'sonnet')
  assert.equal(comparer(5, 4, { charge: 0.8 }).modele, 'sonnet')
  assert.equal(comparer(5, 3, { urgence: true }).modele, 'sol')
  assert.equal(comparer(5, 5, { risque: 'critique' }).modele, 'astra')
  assert.throws(() => comparer(1, 2), /succes/)
})

test('contrat JSON déterministe, aucune mutation ni confirmation implicite', () => {
  const options = Object.freeze({ disponibles: Object.freeze([...tous]), historique: Object.freeze({}) })
  const r = choix(options)
  assert.deepEqual(Object.keys(r).sort(), ['effort', 'modele', 'motif'])
  assert.deepEqual(choix(options), JSON.parse(JSON.stringify(r)))
  for (const invalide of [{ risque: 'leger' }, { specialite: 'autre' }, { fournisseur: 'x' },
    { charge: -1 }, { echecs: 4 }, { echecs: 0.5 }, { volume: Infinity }, { disponibles: null },
    { urgence: 1 }, { historique: null }, { historique: { anthropic_pct: 101 } }])
    assert.throws(() => choix(invalide), Error)
})

test('troisième essai standard sans second regard disponible, suspension sans répéter Opus', () => {
  assert.throws(() => choix({ echecs: 2, disponibles: ['sonnet', 'opus'] }), /admissible/)
  assert.equal(id({ echecs: 2, specialite: 'architecture', disponibles: ['opus', 'astra'],
    historique: { fable_autorise: true } }), 'astra')
})

test('invariants de sélection sur les quatre modes, quatre risques et trois essais', () => {
  for (const fournisseur of ['auto', 'gpt', 'claude', 'mixte'])
    for (const risque of ['trivial', 'standard', 'complexe', 'critique'])
      for (const echecs of [0, 1, 2])
        for (const specialite of ['backend', 'tests', 'execution-tests', 'design', 'contre-expertise']) {
          const options = { fournisseur, risque, echecs, specialite }
          const modele = id(options)
          assert.equal(id({ ...options, disponibles: [...tous].reverse() }), modele)
          if (fournisseur === 'gpt') assert.ok(['luna', 'terra', 'sol', 'astra'].includes(modele))
          if (['complexe', 'critique'].includes(risque)) assert.ok(['opus', 'astra', 'fable'].includes(modele))
          if (modele === 'fable') assert.equal(specialite, 'design')
        }
})

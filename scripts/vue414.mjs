// Projection pure du relevé déjà cloisonné (profil, hôtes et archives) côté pilote.
// Tableau : /api/point → point.equipes[], point.equipesPartiel (booléen).
// Servir uniquement ce module à /vue414.mjs, en text/javascript (UTF-8).
const modes = ['resume', 'equipes', 'detail', 'alertes', 'modeles', 'delegation', 'ressources'];
const liste = v => Array.isArray(v) ? v : [];
const texte = v => typeof v === 'string' || typeof v === 'number'
  ? String(v).replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g, ' ').trim() : '';
const joindre = (...champs) => champs.map(texte).filter(Boolean).join(' · ');
const visible = x => x && x.id && !x.archive && x.etat !== 'archive' && x.statut !== 'archive';
const uniques = items => [...new Map(liste(items).filter(visible).map(x => [x.id, x])).values()];
const libelles = new Map([['planifie', 'planifié'], ['bloque', 'bloqué'], ['termine', 'terminé']]);
const etat = v => libelles.get(v) || texte(v) || 'état inconnu';
const actifs = agents => agents.filter(a => a.etat === 'actif').length;
const nombre = (n, nom) => n + ' ' + nom + (n > 1 ? 's' : '');
const charge = agents => 'Charge ' + actifs(agents) + '/' + agents.length + ' en activité';
const cle = e => JSON.stringify([e.profil, e.hote, e.id]);

function activite(iso) {
  return typeof iso === 'string' && /^\d{4}-\d\d-\d\dT/.test(iso) && Number.isFinite(Date.parse(iso))
    ? 'activité ' + iso : 'activité inconnue';
}

// Les liens de parenté seuls déterminent l’ordre. Une dépendance n’ajoute aucun agent.
function arbre(e, agents, mode) {
  const vus = new Set(), lignes = [], enfants = new Map(), ids = new Set(agents.map(a => a.id));
  for (const a of agents) {
    if (!enfants.has(a.parent)) enfants.set(a.parent, []);
    enfants.get(a.parent).push(a);
  }
  function visiter(a, niveau, isole = false) {
    if (vus.has(a.id)) return;
    vus.add(a.id);
    const deps = [...new Set(liste(a.dependances).map(id => ids.has(id) || id === e.dev ? texte(id) : 'hors relevé'))];
    const modele = joindre('demandé ' + (texte(a.modele) || 'inconnu'),
      'confirmé ' + (texte(a.confirme) || 'inconnu'), a.motif);
    const delegation = joindre('parent ' + (isole ? 'non vérifiable' : texte(a.parent)),
      a.autonomie, a.recu === true ? 'reçu confirmé' : 'délégation non vérifiable');
    const suivi = joindre(activite(a.activite), deps.length ? 'dépend de ' + deps.join(', ') : '');
    const detail = mode === 'modeles' ? modele : mode === 'delegation' ? delegation :
      mode === 'ressources' ? suivi : joindre(a.objectif, delegation, suivi, modele);
    lignes.push({ niveau, titre: joindre(a.specialite, a.id, etat(a.etat)), detail });
    for (const enfant of enfants.get(a.id) || []) visiter(enfant, niveau + 1);
  }
  for (const a of enfants.get(e.dev) || []) visiter(a, 0);
  for (const a of agents) if (!ids.has(a.parent)) visiter(a, 0, true);
  for (const a of agents) visiter(a, 0, true); // cycle sans racine
  return lignes;
}

function controles(e, agents) {
  const alertes = liste(e.alertes).map(texte).filter(Boolean);
  if (!agents.length || agents.some(a => a.recu !== true)) alertes.push('Délégation non vérifiable');
  const manques = liste(e.qualite?.manques).map(texte).filter(Boolean);
  if (manques.length) alertes.push('Qualité · manque ' + manques.join(', '));
  else if (e.qualite?.valide === false) alertes.push('Qualité non validée');
  return [...new Set(alertes)];
}

// Les chaînes sont du texte brut destiné à textContent. Aucun objet source n’est renvoyé.
export function tableauEquipes(equipes, { mode = 'equipes', id, partiel = false } = {}) {
  if (!modes.includes(mode)) throw new Error('Mode de vue des équipes inconnu');
  if (mode === 'detail' && !texte(id)) throw new Error('Détail sans identifiant de mission ou de DEV');
  const visibles = liste(equipes).filter(visible);
  const missions = [...new Map(visibles.map(e => [cle(e), e])).values()]
    .filter(e => id == null || e.id === id || e.dev === id);
  const groupes = [], agents = new Map(), hotes = new Map();
  let totalAlertes = 0;
  for (const e of missions) {
    const membres = uniques(e.agents);
    const alertes = controles(e, membres);
    totalAlertes += alertes.length;
    const hote = e.prive ? 'Privé' : texte(e.hote) || 'Hôte inconnu';
    if (!hotes.has(hote)) hotes.set(hote, new Map());
    for (const a of membres) {
      agents.set(a.id, a);
      hotes.get(hote).set(a.id, a);
    }
    if (mode === 'resume' || (mode === 'alertes' && !alertes.length)) continue;
    if (e.prive) {
      groupes.push({ titre: 'Mission privée', charge: charge(membres), infos: '', nbAlertes: alertes.length,
        alertes: alertes.length ? [nombre(alertes.length, 'alerte')] : [], lignes: [] });
      continue;
    }
    const complet = mode === 'detail' || mode === 'equipes';
    const signaux = complet || mode === 'alertes' || mode === 'delegation' ? alertes : [];
    groupes.push({
      titre: joindre(e.nom, e.id, 'DEV ' + (texte(e.dev) || 'inconnu'), e.profil, hote),
      charge: charge(membres),
      infos: joindre(etat(e.etat), e.risque, complet && e.objectif, complet && e.cadre && 'CADRE ' + e.cadre,
        complet && e.revision && 'révision ' + e.revision, complet && e.qualite?.valide === true &&
        !liste(e.qualite.manques).length && 'qualité validée'),
      alertes: signaux, nbAlertes: signaux.length,
      lignes: mode === 'alertes' ? [] : arbre(e, membres, mode)
    });
  }
  const bilan = joindre(nombre(missions.length, 'équipe'), nombre(agents.size, 'agent'),
    nombre(actifs([...agents.values()]), 'actif'), nombre(totalAlertes, 'alerte'), partiel && 'relevé partiel');
  const ressources = [...hotes].map(([nom, fils]) => joindre(nom, charge([...fils.values()])));
  const vide = !missions.length ? 'Aucune équipe visible.' : 'Aucune alerte relevée.';
  return { bilan, ressources, groupes, vide };
}

// Pas de HTML, lien, titre ni cellule injectés par les champs libres.
const md = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/\|/g, '&#124;').replace(/[\\\x60*_[\]~#]/g, '\\$&');

export function vueEquipes(equipes, { mode = 'resume', id, partiel } = {}) {
  const { bilan, ressources, groupes, vide } = tableauEquipes(equipes, { mode, id, partiel });
  if (mode === 'resume') return '**Équipes DEV** · ' + bilan;
  const lignes = ['## Équipes DEV · ' + bilan];
  if (mode === 'ressources') for (const r of ressources) lignes.push('- ' + md(r));
  if (!groupes.length) lignes.push(vide);
  for (const g of groupes) {
    lignes.push('', '### ' + md(joindre(g.titre, g.charge)), md(g.infos));
    for (const alerte of g.alertes) lignes.push('- ⚠ ' + md(alerte));
    for (const a of g.lignes) lignes.push('  '.repeat(a.niveau) + '- **' + md(a.titre) + '** · ' + md(a.detail));
  }
  return lignes.join('\n').trimEnd();
}

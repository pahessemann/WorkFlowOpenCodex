const icons={
 brand:'M2 5l5 14 5-14 5 14 5-14',
 home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z',
 decide:'M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 14l3 3 5-6',camp:'M5 21V4m0 1q4-3 8-1t7-1v11q-3 3-7 1t-8 1',
 agents:'M10 19v-2q0-4-4-4t-4 4v2h8z M9 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M22 19v-2q0-4-4-4t-4 4v2h8z M21 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 hosts:'M3 4h18v6H3z M3 14h18v6H3z M6 7h1m-1 10h1m5-10h6m-6 10h6',
 projects:'M3 5h7l2 3h9v12H3z M3 10h18',history:'M3 11a9 9 0 1 1 2 7M3 5v6h6 M12 7v5l4 2',
 backup:'M3 4h18v5H3z M5 9v11h14V9 M10 13h4',profiles:'M12 3l8 3v6q0 6-8 10-8-4-8-10V6z M9 12l2 2 4-5',
 moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 arrow:'M4 12h16m-6-6 6 6-6 6',right:'M9 6l6 6-6 6',back:'M19 12H4m6-6-6 6 6 6',plus:'M4 12h16M12 4v16',close:'M5 5l14 14m0-14L5 19',menu:'M3 5h18M3 12h18M3 19h18',
 activity:'M2 12h5l3-9 4 18 3-9h5',check:'M4 12l5 5L20 6',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',chat:'M4 4h16v13H9l-5 4z M8 9h8m-8 4h5',play:'M6 4l13 8-13 8z',pause:'M7 4v16m10-16v16',density:'M4 5h16M4 10h16M4 15h16M4 20h16',
 network:'M9 3h6v5H9z M2 16h6v5H2zm14 0h6v5h-6zM12 8v4m-7 4v-4h14v4',file:'M5 3h9l5 5v13H5z M14 3v5h5M9 12h6m-6 4h5', search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10',alert:'M12 3 2 21h20z M12 9v5m0 3v.3'
};

import { pages, fils, verifier, dateValide, filtrer, memoire, autorise, preparer, confirme, places, figure, indice } from './modele.js'

const $ = s => document.querySelector(s)
const main = $('#main'), modal = $('dialog'), rail = $('#rail')
const etroit = matchMedia('(max-width:800px)')
const reduit = matchMedia('(prefers-reduced-motion: reduce)')
const symboles = { decisions:'decide', campagnes:'camp', ateliers:'hosts', projets:'projects',
  sauvegardes:'backup', profils:'profiles', historique:'history' }
const couleurs = { decisions:'warn', campagnes:'blue', agents:'violet', ateliers:'ok' }
const chaine = s => typeof s === 'string' ? s : ''
const nom = o => chaine(o.titre) || chaine(o.mission) || o.id
const resume = (...xs) => xs.map(chaine).filter(Boolean).join(' · ')
const date = d => dateValide(d) ? new Date(d).toLocaleString('fr-FR') : chaine(d)
const cherche = (liste, id) => liste.find(o => o.id === id)
const jeton = new URLSearchParams(location.search).get('jeton')
if (location.search) history.replaceState(null, '', location.pathname)
let source, vue, derniereDate, filtre = '', page = 'home', detail = false, mode = 'Mixte'
let dessin, occupe = false, generation = 0, lecture, incertain = false
const selection = new Map(), choix = new Map()
const actif = () => cherche(vue[page], selection.get(page)) ?? vue[page][0]
const enAttente = () => vue.decisions.filter(d => !d.go)
const permis = (action, cible) => !!jeton && !occupe && !incertain && autorise(vue, action, cible)

function el(type, classe, ...contenu) {
  const n = document.createElement(type)
  if (classe) n.className = classe
  n.append(...contenu.flat().filter(x => x !== undefined && x !== null && x !== false))
  return n
}
const div = (cl, ...args) => el('div', cl, ...args)
const petit = s => s && el('small', '', s)
const texte = s => chaine(s) && el('p', 'muted', s)
const tag = (s, cl = '') => chaine(s) && el('span', 'tag ' + cl, s)
const etat = o => tag(o.etat, 'blue')
const vide = () => el('p', 'empty', 'Aucun élément visible.')
const boite = (titre, contenu, suite) => el('section', 'box',
  div('boxhead between', el('h2','',titre), suite), contenu)
function icone(type) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const trait = document.createElementNS(svg.namespaceURI, 'path')
  for (const [k,v] of Object.entries({ viewBox:'0 0 24 24', class:'ic', 'aria-hidden':true,
    stroke:'currentColor', 'stroke-width':1.8, fill:'none', 'stroke-linecap':'round', 'stroke-linejoin':'round' }))
    svg.setAttribute(k,v)
  trait.setAttribute('d', icons[symboles[type] || type])
  svg.append(trait)
  return svg
}
const insigne = type => el('span','ico ' + (couleurs[type] || 'ok'), icone(type))
function bouton(label, action, cl = '', ic, desactive = false) {
  const b = el('button', cl, ic && icone(ic), label)
  b.type = 'button'
  b.disabled = desactive
  b.onclick = e => { if (b.isConnected && !b.disabled && e.detail < 2) action(e) }
  return b
}
function outil(label, ic, action, cl = 'ghost') {
  const b = bouton('',action,cl,ic)
  b.title = label
  b.setAttribute('aria-label', label)
  return b
}
function liste(label, valeurs, initial, changer) {
  const s = el('select')
  s.setAttribute('aria-label', label)
  for (const [cle, titre] of valeurs) s.add(new Option(titre, cle))
  s.value = initial
  s.onchange = () => changer(s.value)
  return s
}
function ligne(type, titre, info, statut, ouvrir, courant) {
  const b = bouton([insigne(type), el('span','grow',el('b','',titre),petit(info)),statut,icone('right')], ouvrir, 'entry')
  if (courant) b.setAttribute('aria-current','true')
  return b
}
function entree(type, o, courant = false) {
  const info = resume(o.role, date(o.date), o.id !== nom(o) && o.id, o.objectif)
  return ligne(type, nom(o), info, etat(o), () => aller(type,o), courant)
}
function lien(type, id, label) {
  const o = cherche(vue[type], id)
  return o && bouton(label || nom(o), () => aller(type,o),'link',type)
}
function fermer() {
  modal.close()
  modal.replaceChildren()
}
function dialogue(titre, contenu, libelle, suite) {
  fermer()
  const h = el('h2','',titre)
  h.id = 'modalHeading'
  modal.append(div('modalhead between',h,outil('Fermer','close',fermer)), contenu,
    div('actions',bouton(suite ? 'Annuler' : 'Fermer',fermer),suite && bouton(libelle,suite,'btn')))
  modal.showModal()
}
modal.oncancel = fermer
function menu(ouvert) {
  document.body.classList.toggle('menu',ouvert)
  $('.page').inert = ouvert || occupe
  if (ouvert) $('#rail .active')?.focus()
}
$('#cover').onclick = () => menu(false)
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('menu')) {
    menu(false)
    $('#bar .mobile').focus()
  }
})
matchMedia('(max-width:1040px)').onchange = () => menu(false)
function aller(type, objet) {
  fermer()
  menu(false)
  page = type
  detail = !!objet
  if (objet) selection.set(page, objet.id)
  afficher()
  main.focus({preventScroll:true})
  window.scrollTo(0,0)
}
function appliquerFiltre(id) {
  filtre = id
  vue = filtrer(source,filtre)
  selection.clear()
  choix.clear()
  aller('home')
}
function navigation() {
  const groupe = (titre, types) => [div('navtitle',titre), ...types.map(type => {
    const n = type === 'decisions' && vue && enAttente().length
    const b = bouton([pages[type], n ? el('span','chip',n) : null], () => aller(type),
      'nav' + (type === page ? ' active' : ''), type)
    if (type === page) b.setAttribute('aria-current','page')
    return b
  })]
  rail.replaceChildren(div('brand row nowrap',icone('brand'),div('','Work',el('span','','Flow')),
    outil('Fermer le menu','close',() => menu(false),'ghost mobile')),
    el('nav','',groupe('Pilotage',['home','decisions','campagnes','agents']),
      groupe('Ressources',['ateliers','projets','sauvegardes']),groupe('Suivi',['profils','historique'])),
    div('railfoot',div('demo',el('b','','WorkFlow · 4.6.0'),vue ? 'Tableau connecté' : 'Source indisponible')))
  const themes = outil('Changer le thème',document.body.classList.contains('dark') ? 'sun' : 'moon',() => {
    const sombre = document.body.classList.toggle('dark')
    dessin?.update({theme:sombre?'dark':'light'})
    navigation()
  })
  const densite = outil('Changer la densité','density',() => {
    densite.setAttribute('aria-pressed',document.body.classList.toggle('dense'))
  })
  densite.setAttribute('aria-pressed',document.body.classList.contains('dense'))
  const select = vue?.profils.length ? liste('Profil affiché', [['','Tous les profils'],
    ...vue.profils.map(p => [p.id,nom(p)])], filtre,appliquerFiltre) : null
  const relire = outil('Actualiser','history',() => actualiser(true))
  relire.disabled = occupe
  $('#bar').replaceChildren(div('row nowrap',outil('Menu principal','menu',() => menu(true),'mobile ghost'),
    el('span','crumb','Accueil'),el('span','crumb',icone('right')),el('b','hide-xs',pages[page])),
    div('row nowrap',select,relire,densite,themes))
}

function nouveau() {
  const types = Object.entries(fils).filter(([a]) => permis(a))
  const aide = texte(' ')
  const sujet = el('input')
  sujet.maxLength = 160
  sujet.required = true
  sujet.autocomplete = 'off'
  const changer = a => {
    sujet.value = ''
    aide.textContent = {libre:'Conversation libre hors workflow.', personnel:'Nouveau fil dans l’espace personnel isolé.',
      cadreur:'Nouveau fil de cadrage sans transfert de mandat.'}[a]
  }
  const type = liste('Type de chat',types,types[0][0],changer)
  changer(type.value)
  dialogue('Nouveau chat',div('stack',el('label','','Type de chat',type),aide,el('label','','Sujet',sujet)),
    'Ouvrir un nouveau fil',() => {
      sujet.setCustomValidity(sujet.value.trim() ? '' : 'Indique un sujet.')
      if (sujet.reportValidity()) envoyer(type.value,undefined,sujet.value)
    })
}
function entete() {
  const modes = page === 'decisions' && div('seg',...['Liste','Focus','Mixte'].map(m => {
    const b = bouton(m,() => {mode = m; detail = false; afficher()},m === mode ? 'active' : '')
    b.setAttribute('aria-pressed',mode === m)
    return b
  }))
  const creation = ['agents','home'].includes(page) && bouton('Nouveau',nouveau,'btn','plus',
    (!!filtre && filtre !== vue.profil_id) || !Object.keys(fils).some(a => permis(a)))
  return div('between title',div('',el('h1','',pages[page]),texte('Relevé du ' + date(derniereDate))),
    modes,creation)
}
function bloc(type, titre, items, limite = 4) {
  return boite(titre,items.length ? items.slice(0,limite).map(o => entree(type,o)) : vide(),
    bouton('Tout voir',() => aller(type),'link','arrow'))
}
function compteurs(p) {
  if (p.visibilite !== 'synthetique') return null
  return div('',...['decisions','campagnes','agents'].map(k => {
    const n = p.compteurs?.[k]
    return Number.isSafeInteger(n) && n >= 0 ? div('pair',pages[k],el('b','',n)) : null
  }))
}
function accueil() {
  const profils = vue.profils.filter(p => !filtre || filtre === p.id)
  const limites = profils.filter(p => p.visibilite !== 'detaillee')
  const synthese = limites.length ? boite('Profils à visibilité limitée',limites.map(p =>
    div('pad',el('b','',nom(p)),p.intervention === true && texte('Intervention demandée'),
      compteurs(p))),bouton('Profils',() => aller('profils'),'link','profiles')) : null
  if (limites.length && limites.length === profils.length && (filtre || cherche(profils,vue.profil_id))) return synthese
  const stats = div('stats', ...Object.keys(couleurs).map(type => {
    const d = type === 'decisions'
    return bouton([div('between',div('row g8',insigne(type),pages[type]),icone('right')),
      div('between',el('strong','',d ? enAttente().length : vue[type].length),petit(d ? 'en attente' : 'visibles'))],
      () => aller(type), 'stat box')
  }))
  const interventions = profils.filter(p => p.visibilite === 'detaillee' && p.intervention === true)
  const mesures = vue.mesures411
  let suivi = null
  if (mesures && (!filtre || filtre === vue.profil_id)) {
    const noms = {actif:'Activité',technique:'Attente technique',humain:'Décision',dependance:'Dépendances',reprise:'Reprise'}
    const lignes = Object.entries(mesures.durees || {}).map(([k,n]) =>
      div('between',petit(noms[k]),el('strong','',n < 60000 ? Math.round(n/1000)+' s' : Math.round(n/60000)+' min')))
    suivi = boite('Temps cumulés du profil', [petit(mesures.indisponible ? 'Relevé indisponible' :
      mesures.silencieux ? 'Observation silencieuse' : 'Durées cumulées des agents'), ...lignes])
  }
  const lies=vue.agents.filter(a=>a.coordination412)
  const commun=lies.length?boite('Coordination par projet',lies.sort((a,b)=>
    chaine(a.projet_id).localeCompare(chaine(b.projet_id))||a.coordination412.localeCompare(b.coordination412)).map(a=>
    ligne('agents',chaine(a.projet_id)+' · '+nom(a),a.coordination412,null,()=>aller('agents',a)))):null
  return div('',stats,suivi,commun,interventions.length ? boite('Intervention demandée',interventions.map(p =>
    ligne('profiles',nom(p),'Consulter le profil autorisé',null,() => aller('profils')))) : null,
    div('cols',div('stack',synthese,bloc('decisions','À toi de décider',enAttente()),
      bloc('campagnes','Campagnes',vue.campagnes),bloc('historique','Dernière activité',vue.historique,3)),
    div('stack',schema('hub','Réseau des agents'),bloc('agents','Agents',vue.agents,8),
      bloc('ateliers','État des ateliers',vue.ateliers),bloc('sauvegardes','Sauvegardes',vue.sauvegardes,1))))
}

function double(liste, carte) {
  const cible = actif(), i = liste.indexOf(cible)
  const disposition = page === 'decisions' ? mode : 'Mixte'
  const mixte = disposition === 'Mixte' && !etroit.matches
  const focus = disposition === 'Focus'
  if (mixte || (!focus && !detail)) {
    const lignes = boite(pages[page], liste.map(o => entree(page,o,o === cible)),tag(String(liste.length)))
    return mixte ? div('split',lignes,carte(cible)) : lignes
  }
  return div('focus stack',div('between',
    focus ? bouton('Précédente',() => aller(page,liste[i-1]),'','back',i === 0)
      : bouton(pages[page],() => aller(page),'link','back'),
    tag((i+1) + ' / ' + liste.length),
    bouton('Suivante',() => aller(page,liste[i+1]),'','arrow',i === liste.length-1)),carte(cible))
}
function fiche(o, ...corps) {
  return el('section','box pad',div('between',el('span','eyebrow',resume(o.role,o.id,date(o.date))),etat(o)),
    el('h2','question',nom(o)),...corps)
}
function conversation(o) {
  return o.chat_id && bouton('Voir le chat',() => envoyer('chat',o),'link','chat',!permis('chat',o))
}
function decision(d) {
  const cle = memoire(vue,d)
  const options = d.options ?? []
  const retenue = cherche(options,choix.get(cle) ?? d.choix)
  const conseil = cherche(options,d.conseil)
  const optionsDOM = div('stack g8',...options.map((o,i) => {
    const b = bouton([el('span','',o.id),div('grow',nom(o),o === conseil && tag('Conseil','ok'),
      petit(chaine(o.effet)))],() => {
      choix.set(cle,o.id)
      afficher()
      main.querySelectorAll('.choice')[i].focus({preventScroll:true})
    },'choice','',d.go)
    b.setAttribute('aria-pressed',o === retenue)
    return b
  }))
  optionsDOM.setAttribute('role','group')
  optionsDOM.setAttribute('aria-label','Options')
  function valider(go) {
    const action = go ? 'go' : 'choix'
    return bouton(go ? 'Choix + GO…' : 'Valider le choix seul',() => {
      dialogue(go ? 'Confirmer le GO ?' : 'Valider uniquement le choix ?',
        div('stack',texte(resume(d.id,nom(d))),el('h3','',resume(retenue.id,nom(retenue))),
          texte(retenue.effet),el('p',go ? 'note warn' : 'note ok',go ? d.portee : 'Aucune exécution autorisée.')),
        go ? 'Confirmer le GO' : 'Confirmer le choix',() => envoyer(action,d,retenue.id))
    },go ? 'btn' : '','',!retenue || !permis(action,d))
  }
  return fiche(d,
    d.acquis && el('p','mb',el('b','','Déjà validé · '),chaine(d.acquis)),
    d.choix && el('p','note ok mb','Choix enregistré · ',chaine(d.choix)), optionsDOM,
    conseil && d.pourquoi && el('p','mt green',el('b','','Pourquoi ' + conseil.id + ' ? '),chaine(d.pourquoi)),
    d.portee && el('p','scope mt',el('b','','Portée du GO · '),chaine(d.portee)),
    d.go ? tag('GO enregistré','ok') : texte('Le choix seul n’autorise aucune exécution.'),
    div('actions mt',!d.go && options.length ? [valider(false),valider(true)] : null,
      conversation(d),lien('campagnes',d.campagne_id,'Campagne')))
}
function dependances(c,e) {
  if (!e.dependances) return 'Dépendances non renseignées'
  if (!e.dependances.length) return 'Aucun prérequis'
  return 'Dépend de ' + e.dependances.map(id => {
    const parent = cherche(c.etapes,id)
    return parent ? resume(parent.id,nom(parent)) : 'Étape hors vue'
  }).join(', ')
}
function etape(c,e) {
  const suite = c.etapes.filter(x => x.dependances?.includes(e.id))
  dialogue(nom(e),div('stack',texte(resume(e.id,e.etat)),texte(dependances(c,e)),
    el('h3','','Dépendances directes en aval'),suite.length ? suite.map(x =>
      bouton(nom(x),() => etape(c,x))) : vide()))
}
function campagne(c) {
  const liste = c.etapes ?? []
  const termine = liste.filter(e => e.terminee === true).length
  const progression = el('progress')
  progression.max = liste.length || 1
  progression.value = termine
  progression.setAttribute('aria-label','Étapes terminées')
  return div('stack',fiche(c, texte(c.objectif),
    liste.length && liste.every(e => typeof e.terminee === 'boolean') ?
      div('mt',progression,texte(termine + ' étapes terminées sur ' + liste.length)) : null,
    div('actions',lien('projets',c.projet_id),vue.decisions.filter(d => d.campagne_id === c.id)
      .map(d => lien('decisions',d.id,'Décision ' + d.id)))),
    schema('rebuild','Dépendances',c),boite('Étapes',liste.length ? liste.map(e =>
      ligne('camp',nom(e),resume(e.id,dependances(c,e)),etat(e),() => etape(c,e))) : vide()),
    associes('agents','Agents concernés',a => a.campagne_id === c.id))
}
function associes(type, titre, predicat) {
  const elements = vue[type].filter(predicat)
  return elements.length ? boite(titre,elements.map(o => entree(type,o))) : null
}
function agent(a) {
  return div('stack',fiche(a,a.coordination412 && texte(a.coordination412),a.mission !== nom(a) && texte(a.mission),
    div('actions mt',conversation(a),lien('decisions',a.decision_id,'Décision ' + a.decision_id),
      lien('campagnes',a.campagne_id),lien('ateliers',a.atelier_id),lien('projets',a.projet_id))),
    schema('riffle','Fiches des agents'))
}
const placeNom = p => nom(p.atelier) + ' · Place ' + p.place.id
function place(p) {
  dialogue(placeNom(p),div('stack',texte(p.place.etat),p.agent ? entree('agents',p.agent) :
    texte('Aucun agent visible pour cette place.'),lien('ateliers',p.atelier.id)))
}
function atelier(h) {
  const action = h.pause ? 'reprendre' : 'pause'
  const label = h.pause ? 'Reprendre' : 'Mettre en pause'
  const infos = [['Capacité',Number.isSafeInteger(h.capacite) && h.capacite >= 0 ? String(h.capacite) : ''],
    ['Processeur',chaine(h.cpu)],['Mémoire',chaine(h.memoire)]]
  const liste = places(vue)
  return div('stack',fiche(h,infos.filter(([,v]) => v).map(([k,v]) =>
    div('pair',el('span','',k),el('b','',v))),typeof h.pause === 'boolean' &&
    bouton(label,() => dialogue(label + ' ?',texte(nom(h)),label,() => envoyer(action,h)),
      'mt',h.pause ? 'play' : 'pause',!permis(action,h))),
    schema('cabinet','Répartition des places'),
    boite('Places visibles',liste.length ? liste.map(p => ligne('hosts',placeNom(p),
      p.agent && nom(p.agent),etat(p.place),() => place(p))) : vide()),
    associes('agents','Missions attribuées',a => a.atelier_id === h.id))
}
function sauvegarde(s) {
  return div('stack',fiche(s,texte(s.detail),div('actions mt',
    bouton('Aperçu de restauration',() => envoyer('apercu',s),'btn','history',!permis('apercu',s)),
    lien('campagnes',s.campagne_id))),schema('stack','Points de reprise'))
}
function contenu() {
  if (page === 'home') return accueil()
  const items = vue[page]
  if (!items.length) return boite(pages[page],vide())
  if (page === 'projets') return div('cardgrid',...items.map(p =>
    fiche(p,texte(p.objectif),associes('campagnes','Campagnes',c => c.projet_id === p.id),
      associes('agents','Agents',a => a.projet_id === p.id))))
  if (page === 'profils') return div('stack',div('cardgrid',...items.map(p => el('section','box pad',
    insigne('profiles'),el('h2','',nom(p)),div('',tag(({detaillee:'Détaillée',synthetique:'Synthétique',
      confidentielle:'Confidentielle'})[p.visibilite],'violet')),
    p.intervention === true && texte('Intervention demandée'),compteurs(p),
    bouton('Voir ce profil',() => appliquerFiltre(p.id),'link')))),
    bouton('Afficher tous les profils',() => appliquerFiltre('')))
  if (page === 'historique') return boite('Journal',items.map(o =>
    div('activity',icone('history'),div('grow',el('b','',nom(o)),petit(resume(date(o.date),o.etat)),texte(o.detail)))))
  return double(items,({decisions:decision,campagnes:campagne,agents:agent,ateliers:atelier,sauvegardes:sauvegarde})[page])
}

function schema(type,titre,c) {
  const elements = figure(type,vue,c)
  if (!elements.length || !window.hairline?.[type]) return null
  const conteneur = div('visual')
  conteneur.dataset.fig = type
  const repos = titre + ' · ' + elements.length + ' éléments'
  const legende = el('b','',repos)
  legende.id = 'readout'
  let pointe, joue = false
  function lire(s) {
    pointe = elements[indice(type,s)]
    if (!pointe) legende.textContent = repos
    else if (type === 'cabinet') legende.textContent = resume(placeNom(pointe),pointe.place.etat,pointe.agent && nom(pointe.agent))
    else legende.textContent = resume(pointe.id,nom(pointe),pointe.etat,date(pointe.date),c && dependances(c,pointe))
  }
  function ouvrir() {
    if (!pointe) return
    if (type === 'cabinet') place(pointe)
    else if (type === 'rebuild') etape(c,pointe)
    else aller(type === 'stack' ? 'sauvegardes' : 'agents',pointe)
  }
  const lecture = outil('Lire le parcours','play',() => {
    joue = !joue
    dessin.update({play:joue})
    lecture.replaceChildren(icone(joue ? 'pause' : 'play'))
    lecture.title = joue ? 'Suspendre le parcours' : 'Lire le parcours'
    lecture.setAttribute('aria-label',lecture.title)
  },'play')
  const zoom = outil('Agrandir la figure','grid',() => {
    zoom.setAttribute('aria-pressed',cadre.classList.toggle('expanded'))
  })
  const cadre = boite(titre,[div('figure',div('eyebrow','Hairline · ' + type),conteneur,!reduit.matches && lecture),
    div('figcap',legende,petit('Sélectionne un élément ici ou dans la liste.'))],zoom)
  // Le moteur mesure le SVG connecté. La liste reste disponible si le montage échoue.
  queueMicrotask(() => {
    if (!conteneur.isConnected) return
    try {
      dessin = window.hairline[type](conteneur,{label:repos,onRead:lire,intensity:0.65,
        play:false,theme:document.body.classList.contains('dark') ? 'dark' : 'light'})
      conteneur.onclick = ouvrir
      conteneur.addEventListener('keydown',e => { if (e.key === 'Enter') ouvrir() })
    } catch { cadre.remove() }
  })
  return cadre
}

const avis = msg => { $('#status').textContent = msg }
function afficher() {
  dessin?.destroy()
  dessin = null
  navigation()
  if (!vue) {
    main.replaceChildren(el('h1','mb',pages[page]),div('box pad',el('h2','','Source indisponible'),
      texte(derniereDate ? 'Dernier relevé du ' + date(derniereDate) : 'Aucun relevé vérifié.'),
      bouton('Réessayer',() => actualiser(true),'mt','history')))
    return
  }
  main.replaceChildren(entete(),
    jeton ? bouton('🪄 Prompts',async()=>{
      const r=await fetch('/api/prompts/billet',{method:'POST',headers:{'X-Jeton':jeton},cache:'no-store'})
      if(!r.ok)return avis('Accès aux prompts indisponible')
      location.assign('/accueil/prompts.html#'+(await r.json()).billet)
    },'mb','history') : '',
    (!jeton || !vue.droits.length) && !occupe ? el('p','note warn mb','Lecture seule · Aucune action autorisée dans cette session.') : '',
    contenu())
}
etroit.onchange = reduit.onchange = () => { if (vue) afficher() }

function invalider(sessionRefusee = false) {
  generation++
  lecture?.abort()
  lecture = null
  fermer()
  occupe = rail.inert = false
  menu(false)
  source = vue = null
  selection.clear()
  choix.clear()
  filtre = ''
  afficher()
  avis(incertain ? 'Envoi non confirmé. Vérifie le résultat avant toute nouvelle demande.' :
    sessionRefusee === true || !jeton ? 'Session indisponible. Rouvre le tableau depuis Accueil.' :
      'Connexion ou autorisation indisponible. Actions suspendues.')
}
function integrer(v) {
  // Un simple changement d'horodatage conserve aussi les références utilisées
  // par les boutons et les confirmations en cours.
  derniereDate = v.date
  const modifie = !source || JSON.stringify({...source,date:null}) !== JSON.stringify({...v,date:null})
  if (modifie) {
    fermer()
    choix.clear()
    if (source?.profil_id !== v.profil_id) { filtre = ''; selection.clear(); detail = false }
    if (filtre && !cherche(v.profils,filtre)) filtre = ''
    avis('')
    source = v
    vue = filtrer(v,filtre)
  }
  return modifie
}
async function api(signal,corps) {
  const headers = jeton ? {'X-Jeton':jeton} : {}
  const options = {headers,cache:'no-store',mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer',
    signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])}
  if (corps) {
    options.method = 'POST'
    headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(corps)
  }
  const reponse = await fetch(corps ? '/api/accueil/action' : '/api/accueil',options)
  if (reponse.status !== 200) throw Object.assign(Error(),{statut:reponse.status})
  const donnees = await reponse.json()
  if (signal.aborted) throw Error()
  if (!corps && !verifier(donnees)) {
    if (donnees?.stale === true && dateValide(donnees.date)) derniereDate = donnees.date
    throw Error()
  }
  return donnees
}
async function actualiser(force = false) {
  if (occupe || lecture || document.hidden || !navigator.onLine) return
  const numero = ++generation
  lecture = new AbortController()
  try {
    const v = await api(lecture.signal)
    if (numero !== generation) return
    if (integrer(v) || force) afficher()
    else if ($('.title p')) $('.title p').textContent = 'Relevé du ' + date(derniereDate)
    if (incertain) avis('Envoi non confirmé. Vérifie le résultat puis rouvre le tableau pour agir.')
  } catch (e) {
    if (numero === generation) invalider(e.statut === 403)
  } finally {
    if (numero === generation) lecture = null
  }
}
async function envoyer(action,cible,valeur) {
  if (!navigator.onLine || document.hidden) return invalider()
  if (!permis(action,cible)) return
  occupe = true
  const numero = ++generation
  lecture?.abort()
  lecture = new AbortController()
  const signal = lecture.signal
  const contexte = filtre
  fermer()
  afficher()
  $('.page').inert = rail.inert = true
  avis('Vérification des droits et de la révision…')
  try {
    const frais = await api(signal)
    if (numero !== generation) return
    const corps = preparer(source,frais,contexte,action,cible,valeur,crypto.randomUUID())
    if (!corps || contexte !== filtre || !navigator.onLine || document.hidden) {
      integrer(frais)
      avis('Demande suspendue. Vérifie le profil, les droits et la révision.')
      return
    }
    avis('En attente de l’accusé de réception…')
    incertain = true
    const retour = await api(signal,corps).catch(() => null)
    if (numero !== generation) return
    const ok = confirme(corps,retour)
    incertain = !ok && retour?.ok !== false
    const apres = await api(signal)
    if (numero !== generation) return
    integrer(apres)
    if (!ok) {
      avis(incertain ? 'Envoi non confirmé. Vérifie le résultat puis rouvre le tableau pour agir.' :
        'Demande refusée. Vérifie les droits et la révision.')
      return
    }
    choix.clear()
    avis(retour.agent_confirme === false ? 'Reçu par le pilote. Confirmation de l’agent en attente.' :
      'Accusé de réception du pilote reçu.')
    if (action === 'apercu' && source.profil_id === corps.profil_id && source.revision === corps.revision &&
        permisApercu(corps.id)) dialogue('Aperçu de restauration',texte(retour.detail))
  } catch {
    if (numero === generation) invalider()
  } finally {
    if (numero === generation) {
      $('#status').scrollIntoView({block:'nearest'})
      lecture = null
      occupe = false
      afficher()
    }
    if (!occupe) $('.page').inert = rail.inert = false
  }
}
function permisApercu(id) {
  return autorise(vue,'apercu',cherche(vue.sauvegardes,id))
}
window.addEventListener('offline',invalider)
window.addEventListener('pagehide',invalider)
window.addEventListener('pageshow',() => actualiser(true))
window.addEventListener('online',() => actualiser(true))
document.addEventListener('visibilitychange',() => document.hidden ? invalider() : actualiser(true))
setInterval(() => actualiser(),15000)
if (navigator.onLine) actualiser()
else invalider()

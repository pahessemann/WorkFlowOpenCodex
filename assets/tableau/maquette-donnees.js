/* Maquette 3.5 : données fictives servies à la place de l’API (fetch remplacé). Rien n’est envoyé au serveur. */
(() => {
  sessionStorage.setItem('jeton', 'maquette');
  const maintenant = Date.now(); const il_y_a = (min) => new Date(maintenant - min * 60000).toISOString();
  const bloc = (n, etat) => '**' + n + '** · 12/35 closes · ' + etat + '\n- 👤 Toi (1) : 1. valider le scénario de tri → débloque DEMO-4\n- 🤖 Agents (6) : DEMO-1 recette · DEMO-2 dev · DEMO-3 revue · +3';
  const point = { releve_le: il_y_a(0.4), erreur: null, point: { suivi: {
    scope:{mode:'codex',ecarts:[],limites:[]},bilan:{cadres_suivis:1,dev_suivis:1,cadrages:1,dev_independants:1,verifications:1,campagnes:3,blocages:2,dependances_hors_activite:1},alertes:[],perimetre:['poste','atelier'],services:['Sauvegarde en échec sur atelier · exemple'],
    groupes:[{id:'demo-catalogue',closes:12,total:35,suivie:true,etat:'en_cours'},{id:'demo-export',closes:27,total:28,suivie:true,etat:'en_pause'},{id:'demo-outils',closes:2,total:2,suivie:true,etat:'en_cours'}],
    taches:[{famille:'issue',issue:'DEMO-4',attend:'paul',bloque:true,situation:'Décision demandée',campagne:'demo-catalogue'},
      {famille:'issue',issue:'DEMO-5',attend:'agents',bloque:true,situation:'Cadrage en cours',campagne:'demo-catalogue'},
      {famille:'cadre',projet:'Catalogue',role:'CADRE',nom:'Format d’export',etat:'EN COURS',le:il_y_a(10)},
      {famille:'dev',projet:'Catalogue',role:'DEV',nom:'Contrôler le fichier',etat:'EN ATTENTE',controle:'État ancien à vérifier',le:il_y_a(1500)}]},
    coordination: ['exemple · q1 · cadre → specialiste-format · en traitement'], genere_le: il_y_a(0.4), ligne_etat: '⏸ À TOI · point de 3 campagne(s) fait · Toi : valider le scénario de tri (DEMO-4) ; décider pour DEMO-6',
    actions_humaines: [{ action: 'valider le scénario de tri (proposé : oui, sur les données de démonstration)', issues: ['DEMO-4'], campagne: 'demo-catalogue' }, { action: 'décider pour DEMO-6 : format des dates (proposé : ISO)', issues: ['DEMO-6', 'DEMO-7'], campagne: 'demo-export' }],
    campagnes: [
      { campagne: 'demo-catalogue', mode: 'auto', statut: 'en_cours', closes: 12, total: 35, closes_24h: 4, places: { occupees: 7, max: 15 }, estimation: { si_actions_faites: [9, 18], fiabilite: 'moyenne' }, ligne_etat: '⏸ À TOI · 6 agents au travail · Toi : valider le scénario de tri', bloc: bloc('demo-catalogue', '⏸ À TOI'), arrets: [{ issue: 'DEMO-4', attend: 'humain', quoi: 'valider le scénario de tri (proposé : oui)' }, { issue: 'DEMO-5', attend: 'agents', quoi: 'cadrage de déblocage en cours' }] },
      { campagne: 'demo-export', mode: 'auto', statut: 'en_pause', closes: 27, total: 28, closes_24h: 0, places: { occupees: 0, max: 15 }, estimation: { si_actions_faites: [1, 2], fiabilite: 'bonne' }, ligne_etat: '⏳ EN ATTENTE · en pause par économie · Toi : rien', bloc: '**demo-export** · 27/28 closes · ⏳ EN ATTENTE', arrets: [] },
      { campagne: 'demo-outils', mode: 'auto', statut: 'en_cours', closes: 2, total: 2, closes_24h: 2, places: { occupees: 0, max: 15 }, estimation: { si_actions_faites: [0, 0], fiabilite: 'faible' }, ligne_etat: '✅ TERMINÉ · toutes les issues sont closes · Toi : $dev cloture demo-outils', bloc: '**demo-outils** · 2/2 closes · ✅ TERMINÉ', arrets: [] }],
    ressources: { hote: 'atelier', ram_libre_gio: 41.3, disque_libre_gio: 83.5, disque_seuil_gio: 40, charge_1min: 0.4, coeurs: 8, pression_cpu_60s: 0.23, volume: { sauvegarde: { resultat: 'ok', le: '27/11 05:23' } } },
    abonnement: { anthropic: { compte: '000001', pct: 51, remise: il_y_a(-6000) }, vitesse_pt_h: 1, codex: { pct: 75, remise: il_y_a(-7000) }, mode: 'gpt', effectif: 'gpt', comptes: [{ id: '000001', compte: '000001', pct: 51, actif: true }, { id: '000002', compte: '000002', pct: 4, actif: false }] },
    rendu: '**Campagnes**\n\n| Campagne | Avancement | Clôtures 24 h | Reste |\n|---|---|---|---|\n| demo-catalogue (AUTO) | 12/35 (34 %) | 4 | 23 |\n| demo-export (AUTO) | 27/28 (96 %) | 0 | 1 |\n\n**Blocages**\n\n👤 À toi : DEMO-4 · valider le scénario de tri\n\n⏸ À TOI · point de 3 campagne(s) fait · Toi : valider le scénario de tri' } };
  const chats = { releve_le: il_y_a(0.4), erreur: null, atelier_injoignable: null, chats: [
    { chat_id: 'c1', titre: '🟢 AUTO · catalogue-demo · demo-catalogue · 34%', role: 'AUTO', hote: 'atelier', dossier: '01 Campagnes', statut: 'actif', ligne_etat: '⏸ À TOI · recette de la fiche contrat terminée, le scénario de tri attend ta validation · Toi : valider le scénario de tri', ligne_etat_le: il_y_a(12) },
    { chat_id: 'c2', titre: '🔵 DEV · catalogue-demo · DEMO-4 tri des articles', role: 'DEV', hote: 'atelier', dossier: '02 Développement / catalogue-demo', statut: 'attente_go', ligne_etat: '⏸ À TOI · Les deux ordres de tri sont prêts · Toi : choisir le tri initial.', ligne_etat_le: il_y_a(1500) },
    { chat_id: 'c3', titre: '🟣 CADRE · catalogue-demo · filtres', role: 'CADRE', hote: 'atelier', dossier: '03 Cadrage & prototypes', statut: 'bloque', ligne_etat: '⛔ BLOQUÉ · le suivi de démonstration est indisponible · Toi : vérifier le raccordement de test', ligne_etat_le: il_y_a(1400) },
    { chat_id: 'c4', titre: '🟣 CADRE · outils-demo · choix du format d’export', role: 'CADRE', hote: 'atelier', dossier: '03 Cadrage & prototypes', statut: 'actif', ligne_etat: '▶ EN COURS · L’orchestrateur autonome a démarré son premier tour · Toi : rien', ligne_etat_le: il_y_a(70) },
    { chat_id: 'c5', titre: '🧪 TEST · export-demo · recettes export-demo', role: 'TEST', hote: 'atelier', dossier: '04 Relais & maintenance', statut: 'actif', ligne_etat: '⏳ EN ATTENTE · aucune issue à recetter pour l’instant · Toi : rien', ligne_etat_le: il_y_a(200) },
    { chat_id: 'c6', titre: '⚙️ RELAIS · bibliotheque-demo · storybook-v2', role: 'RELAIS', hote: 'atelier', dossier: '04 Relais & maintenance', statut: 'actif', ligne_etat: null },
    { chat_id: 'l1', titre: '🏠 ACCUEIL', role: 'AIDE', hote: 'local', dossier: '00 Accueil', statut: 'actif', ligne_etat: null },
    { chat_id: 'l2', titre: '🏛 ARCHI · workflow', role: 'ARCHI', hote: 'local', dossier: '00 Accueil', statut: 'actif', ligne_etat: null },
    { chat_id: 'l3', titre: '🎨 PROTO · catalogue-demo · fiche-article', role: 'PROTO', hote: 'local', dossier: '03 Cadrage & prototypes', statut: 'actif', ligne_etat: null }] };
  const campagnes = { releve_le: il_y_a(0.4), erreur: null, campagnes: [{ id: 'demo-catalogue', projet: 'catalogue-demo', statut: 'en_cours', chat: 'c1', hote_livraison: 'atelier', livraison_manuelle: false, livraison: null }, { id: 'demo-export', projet: 'export-demo', statut: 'en_pause', chat: 'x', hote_livraison: 'local', livraison_manuelle: false, livraison: { plan: '/etat/plans/demo-export.md' } }, { id: 'demo-outils', projet: 'outils-demo', statut: 'en_cours', chat: null, hote_livraison: 'local', livraison_manuelle: true, livraison: null }] };
  const version = { version: '3.5.0-maquette', hote: 'local', rafraichissement_s: 60, cache_s: 60, actions: ['pause', 'reprendre', 'relancer-chat', 'chat', 'lancer', 'livraison-info', 'livraison-go', 'decision-globale', 'abonnement-compte', 'menage'], commandes_lanceur: ['cadrage', 'issue', 'discuter', 'prototype'], projets: ['catalogue-demo', 'outils-demo', 'catalogue-demo'], livraison_manuelle: ['outils-demo'] };
  let journal = [{ le: il_y_a(30), action: 'menage', params: {}, ok: true }, { le: il_y_a(90), action: 'pause', params: { campagne: 'demo-export' }, ok: true }, { le: il_y_a(300), action: 'relancer-chat', params: { chat: 'c2' }, ok: false, refus: 'CIRCUIT-BREAKER', message: '3 relances pour accès restreint' }];
  const reponse = (o, delai = 250) => new Promise((r) => setTimeout(() => r({ ok: true, status: 200, json: async () => o }), delai));
  window.fetch = (url, init = {}) => {
    const p = String(url).replace(/\?.*$/, '');
    if (p === '/api/version') return reponse(version);
    if (p === '/api/point') return reponse(point, 600);
    if (p === '/api/chats') return reponse(chats, 500);
    if (p === '/api/campagnes') return reponse(campagnes);
    if (p === '/api/journal') return reponse({ journal: [...journal].reverse() });
    if (p === '/api/action') { const corps = JSON.parse(init.body || '{}'); const ok = corps.action !== 'relancer-chat'; const r = ok ? { ok: true, action: corps.action, resultat: corps.action === 'livraison-info' ? { campagne: corps.campagne, projet: 'export-demo', livraison: { plan: '/etat/plans/demo-export.md' }, plan_texte: '# plan de livraison demo-export\n- étape 1 : déposer le paquet\n- étape 2 : redémarrer le service\n- retour arrière : paquet précédent' } : { campagne: corps.campagne, statut: corps.action === 'pause' ? 'en_pause' : 'en_cours', maquette: true } } : { ok: false, action: corps.action, refus: 'CIRCUIT-BREAKER', message: 'c2 : 3 relances pour accès restreint ; vérifier le réglage d’exécution de l’hôte' };
      journal.push({ le: new Date().toISOString(), action: corps.action, params: corps, ok, refus: r.refus, message: r.message }); return reponse(r, 700); }
    return reponse({ refus: 'INCONNU' });
  };
})();

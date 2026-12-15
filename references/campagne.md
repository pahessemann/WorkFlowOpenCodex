# Composer, lancer et reprendre une campagne

**Coordination.** Retrouver l’unique AUTO ou SUP de la campagne et le CADRE principal de chaque projet dans le [suivi du pilote](coordination.md). Un cadreur de déblocage intervient comme spécialiste temporaire. Il transmet ses conclusions à CADRE et à l’orchestrateur sans étendre son mandat. Pendant un arbitrage, poursuivre les travaux indépendants. À chaque délégation ou reprise, vérifier la [fiche de mission](../WORKFLOW.md#prendre-une-mission) et l’activité réelle de l’ancien agent. Une entrée dans `a_relancer` ne prouve pas son arrêt.

Une campagne en cours adopte la règle commune au prochain point stable, sans issue en `preflight`, `en_cours`, `revue` ou `recette`. Vérifier la prise en compte au réveil suivant.

1. Préparer le contrat et le lot d’issues à partir de la source de suivi de l’organisation. `campagne composer <nom> <projet> <MS|ID...> [--depuis <items.json>]` crée le brouillon. Pour chaque issue, préciser l’identifiant, la criticité, les dépendances, la branche et le SHA de départ.
2. Vérifier la validation du contrat, le mode et l’hôte prévus. `campagne lancer <nom> auto|supervise` exige le contrat validé. Vérifier l’orchestrateur dans le registre. Si son ouverture échoue, reprendre via `chat <nom>`.
3. Relire `contexte <nom>` à chaque reprise. Vérifier les chats actifs, les dépendances, les fichiers partagés, les ressources et les éventuels comptes réservés avant `ouvrir`. Examiner `sha_reprise` et le WIP si présents. Le mode autonome confie le travail au chat de campagne. Ne pas admettre une seconde fois une issue déjà en cours.
4. Enregistrer les statuts, essais et décisions via le pilote. Pour un arrêt, préciser sa cause et qui peut agir selon [blocages.md](blocages.md). Poursuivre les issues indépendantes. `digest` résume les événements et `ligne-etat <nom> --texte` fournit le bloc de suivi.
5. Les validations de fusion, de recette, de déploiement et les interruptions relèvent du mandat et d’`ORGANISATION.md`. Pour les commandes lourdes, `lourde <campagne> -- <commande>` applique les limites de l’hôte. Si une passerelle est configurée, suivre [poste.md](poste.md) et les retours du registre.
6. Ajouter une issue couverte avec `campagne ajouter <campagne> <ID…> --motif "<motif>"`. Utiliser le réveil configuré pour reprendre les campagnes qui peuvent avancer. Le registre et l’état du chat priment sur une hypothèse d’inactivité.

## Campagnes sœurs et voie de recette (v2.7)

- `pilote.mjs campagne scinder <c> --projet <p>[,<q>] --vers <nouvelle>` : les items de ces projets (milestones entiers)
  passent dans une campagne sœur, même contrat, journal copié, tâches du poste suivies. `transferts` redirige toute
  commande (`statut`, `essai`, `decision`, `ouvrir`…) visant une issue transférée ; les dépendances sont lues dans les deux
  campagnes (`statutsAvecSoeurs`). Ouvrir ensuite le chat de la sœur : `pilote.mjs chat <nouvelle>`.
## Chaîne critique et admission empilée (v2.8)

- `contexte` donne `chaine_critique` (plus longue suite de dépendances non closes, campagnes sœurs comprises), `admissibles`
  (avec « empilée sur X » le cas échéant) et `a_rebaser`. Traite d'abord la chaîne critique.
- Une issue dont les dépendances sont en `recette` ou ont une revue favorable inscrite (v2.21) est admissible. Inscrire chaque revue favorable
  aussitôt : `pilote.mjs revue <c> <ID> favorable --sha <SHA>` (une décision qui commence par FAVORABLE l'inscrit aussi, DÉFAVORABLE la retire
  et remet en attente les issues empilées ; un retour en développement la retire aussi). Ensuite : `pilote.mjs ouvrir` part de `origin/<branche de la
  dépendance>` (même dépôt) et rend `empilement` ; sa PR vise cette branche. Dépendance d'un autre dépôt : empilement logique,
  base par défaut. Profondeur maximale : `admission.empilement_max` (3). Plusieurs dépendances du même dépôt en recette : attendre.
- Clôture d'une issue empilée refusée tant que sa dépendance n'est pas fusionnée ou close (`CLÔTURE PRÉMATURÉE`). Si la
  dépendance repasse en développement, les issues empilées reviennent en `en_attente` (`sha_reprise` conservé, ligne au journal).
- Clôture refusée tant que la branche de l'issue n'est pas fusionnée dans la branche principale de son dépôt (`CLÔTURE SANS FUSION`, v2.8.4) :
  fusionner la PR d'abord. Issue sans code livré (analyse, décision, livrable seul) : `statut … close <matrice> --sans-fusion "<motif>"`.
  Ne s'applique ni aux issues de milestone, ni aux livrables, ni aux issues sans branche.
- Après fusion de la dépendance (`a_rebaser`) : rebase sur la cible, PR rétablie vers la cible, `pilote.mjs desempiler <c> <ID>`.
- Charges lourdes : `pilote.mjs lourde <c> --issue <ID> -- <commande>` ; priorité = issues retenues, +1000 sur la chaîne critique.

v2.20 : `$dev reprendre <nom>` reprend la campagne avec son orchestrateur enregistré, après contrôle de son activité. `$dev pause <nom> --economie` marque une pause par économie de quota, reprise seule par le réveil dès qu’un compte offre une fenêtre à consommer.

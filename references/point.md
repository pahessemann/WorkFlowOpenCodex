# Pilotage global · `$dev point` · 4.9.0

Depuis ACCUEIL ou un chat du workflow, lancer `node <pilote> point --texte`. Restituer intégralement le rapport du pilote en texte normal, ligne d’état comprise. Sans `--texte`, le JSON conserve les champs historiques et ajoute `suivi` avec le bilan, les groupes, les tâches et les alertes. Le [tableau](tableau.md) utilise les mêmes données.

- Depuis le poste, le point global rapproche les registres de travail locaux et ceux de l’atelier configuré. Sur atelier seul, la vue couvre cet hôte. Une panne de la liaison donne un point partiel. Une source muette ne prouve jamais l’absence de travail.
- `$dev point <campagne…>` reste ciblé, y compris pour une campagne en pause. Le détail de progression, les estimations et les places des campagnes actives gardent leur portée initiale.
- Lecture seule. Aucune relance, écriture, validation, ouverture, notification ou synchronisation. Les relevés d’abonnement restent périodiques. Les chats libres et personnels sont exclus. Les missions privées ont un libellé neutre.

## Lire le rapport

1. **À toi maintenant** présente les actions confirmées par impact puis ancienneté connue. Retrouver dans le projet les options, conséquences, recommandation et portée du GO enregistrées. Une action reste à traiter dans son fil. L’identifiant enregistré sert à construire le lien quand il existe.
2. **Par projet**, retrouver les cadrages, sujets de spécialistes, missions, campagnes et leurs issues, ainsi que les DEV indépendants. Distinguer une pause ou un brouillon d’une campagne en cours. Les issues rattachées sont rapprochées par identifiant. Un fil remplacé ne devient pas une nouvelle tâche. Plusieurs sujets dans un même fil restent distincts.
3. **À vérifier** signale dans chaque projet les ouvertures incertaines, contradictions, résultats sans accusé et états absents ou anciens. Au-delà de 24 h, une demande tirée du dernier état d’un fil est à reconfirmer. Un arrêt inscrit dans une campagne demeure valable jusqu’à sa levée. Une date de registre ne garantit pas que l’agent travaille encore.
4. **Terminés en 24 h**, puis rapport détaillé des campagnes, blocages et acteurs, actions, abonnement, ressources, archives, coordination et ligne finale. Les tâches closes sans horodatage exploitable ne sont pas attribuées à cette période.

## Qui débloque : le champ `arret` des issues

L'orchestrateur le renseigne chaque fois qu'il arrête une issue (`bloquee`, ou `revue`/`recette` qui attend
autre chose que son propre travail) :

- `pilote.mjs statut <campagne> <ID> <statut> --attend paul|agents|poste|env --quoi "<cause courte>"` ;
- `pilote.mjs arret <campagne> <ID> --attend … --quoi …` qualifie sans changer le statut (ni solder un retour
  du poste) ; `--lever` efface l'arrêt.
- `--attend paul` exige une ligne « Conclusion du cadreur : … » au journal de l'issue (`CADREUR REQUIS`, v2.9), sauf
  `--reserve "<motif>"` (irréversible ou root, secret à fournir, hors mandat). La ligne d'état liste ces issues dans
  « Toi : décider pour … », et `places` donne aussi `ouvertes` / `ouvertes_max`.
- Pour `paul`, `--quoi` donne l'action exacte et, pour une décision, la réponse proposée :
  « Le document Word perd ses tableaux. Valider le moteur HtmlToOpenXml pour les conserver. ».
- Un changement de statut sans `--attend` lève l'arrêt. `contexte` liste `a_qualifier` (issues `bloquee`
  sans arrêt) : l'orchestrateur les qualifie à sa reprise.

Sans arrêt renseigné, le script déduit seulement ce qu'il sait : issue retirée du poste ou poste à débloquer
→ `Toi` ; issue au poste → `poste` ; autre issue `bloquee` → `à qualifier`.

## Temps restant

En **heures de travail des agents** (temps écoulé, places actuelles comprises), en fourchette de 0,75 à 1,5 fois
l'estimation centrale, dans deux cas :

- **si tes actions sont faites** : toutes les issues non closes ;
- **sinon** : sans les issues qui attendent le responsable et celles qui en dépendent, avec le **plafond** des issues
  atteignables sans lui.

Base de calcul (v2.13.1) : d'abord le **débit réel**, si au moins 3 issues ont été closes sur la fenêtre de mesure (24 h, ou
depuis la première admission pour une campagne plus jeune) : temps par issue = fenêtre / clôtures. Sinon, à partir de 5 issues
mesurées (`admise_le` posé par `ouvrir`, `close_le`), durée médiane divisée par le **parallélisme mesuré** (heures d'issues
closes / fenêtre où elles ont tourné, plafonné à `dev_max`) ; sinon, rythme de clôture depuis le lancement. Le nombre de
places occupées à l'instant du point n'entre plus dans le calcul : il faisait varier l'estimation d'un facteur 6 d'un point à
l'autre. **Plancher** : jamais moins que la plus longue chaîne de dépendances restante × la durée médiane. Fiabilité : `faible` sous
5 mesures, `moyenne` sous 15, `bonne` au-delà.

v2.20 : sous la ligne **Abonnement**, une ligne **Comptes Anthropic** (pourcentage, compte actif, remise à zéro), avec 🔥 quand un compte offre une fenêtre à consommer (`modeles.md` `v2.20).

v2.20.1 : **Temps restant** ne chiffre que le travail des agents. Une issue de livraison ou de recette au poste (`poste_requis: true` dans les items de la campagne, issue déposée à la passerelle, ou arrêt `--attend poste`) est comptée à part : « 3 à 6 h + 2 en attente du poste », ou « en attente du poste (DEV-x, DEV-y) » quand il ne reste qu’elles. L’unité est la durée médiane des issues déjà closes, ou le débit des 24 dernières heures, jamais le temps écoulé depuis le lancement : le total ne grimpe plus avec l’horloge. « estimation faible » ne qualifie que la part chiffrée.

v2.20.2 : **Blocages** en deux parties : « 👤 À toi » (arrêts `--attend paul` : issue, campagne, ce que tu dois faire), puis « 🤖 Les agents s’en chargent seuls » (agents, poste Windows, à qualifier ; cause raccourcie à 110 caractères).

Le bloc « À toi » de chaque campagne reproduit le [rappel de décision](blocages.md#rappeler-un-choix-en-campagne) enregistré avec l’arrêt. La dernière ligne garde le geste court. Un point reste une consultation, même si une décision est ouverte. Afficher tous les arrêts ne demande pas de trancher tous les sujets ensemble.

Conserver aussi le suivi des [demandes de coordination](coordination.md) fourni par le pilote, avec les états et alertes disponibles. Un résultat transmis reste ouvert jusqu’à confirmation de son intégration. Préserver les libellés neutres des missions privées.

Les arrêts sont renseignés par `statut` ou `arret` avec `--attend` et `--quoi`. Identifier l’action concrète, le rôle compétent selon `ORGANISATION.md` et les issues qui en dépendent. L’estimation utilise les clôtures récentes, les dépendances et la capacité effective. Une attente externe n’est pas une durée de travail agent.

Le bloc « À toi » de chaque campagne reproduit le [rappel de décision](blocages.md#rappeler-un-choix-en-campagne) enregistré avec l’arrêt. La dernière ligne garde le geste court. Un point reste une consultation, même si une décision est ouverte. Afficher tous les arrêts ne demande pas de trancher tous les sujets ensemble.

Conserver aussi le suivi des [demandes de coordination](coordination.md) fourni par le pilote, avec les états et alertes disponibles. Un résultat transmis reste ouvert jusqu’à confirmation de son intégration. Préserver les libellés neutres des missions privées. Même ciblé ou terminé par `⏸ À TOI`, le point garde toutes ses rubriques et sa ligne d’état. Les trois lignes sont réservées au geste isolé sans arbitrage ou à une question ciblée sur un souci.

# Pilotage global · `$dev point` · 4.9.5

## Coordination par projet · 4.12.0

Pour plusieurs cadrages du même projet professionnel, lire [la coordination par projet](projet412.md). Un seul principal arbitre. Les spécialistes gardent leurs fils. Les lectures compatibles avancent ensemble. Avant une opération commune, vérifier le mandat et le droit sur le registre de référence. Un conflit suspend uniquement le travail concerné.

## Équipes DEV · 4.14.0

Le point global inclut les équipes réellement rattachées. Passer le filtre à pointDepuisCodex(tools, filtre). Utiliser $dev point equipes, alertes, delegation, modeles ou ressources. Pour une mission, $dev point DEV-123 --detail. En cas d’homonymie avec un filtre, utiliser point <nom> --campagne. Conserver les liens, l’état de couverture et les limites du relevé. Toute consultation reste en lecture seule. Voir [Équipes DEV](equipes414.md).

## Choisir la vue

- **`$dev point` depuis Codex sur le poste.** Appeler `pointDepuisCodex(tools)` de [l’adaptateur de lecture](../scripts/point-depuis-codex.mjs) avec les outils de l’application. Lire le code installé vérifié et exécuter la fonction dans l’environnement d’outils du chat, comme pour le renouvellement des fils. Le résultat est le rapport à restituer. L’adaptateur lit `list_threads({limit:50})`, transmet uniquement les trois sections de travail (name et itemKeys des fils) et les identifiants actifs, en JSON UTF-8 sur l’entrée standard de `node <pilote> point --texte --json-stdin`. Les identifiants viennent de la section entière, indépendamment de la liste des fils récents. Ne jamais transmettre de prévisualisation, titre ni conversation.
- **Sans accès aux outils de l’application**, lancer `node <pilote> point --texte`. Le pilote consulte la liste paginée des fils sur les serveurs Codex disponibles. Le tableau automatique utilise cette vue. La couverture des sections peut différer si un hôte ne dispose pas de serveur. Sans aucune liste, la vue de repli des registres est indiquée. Ne jamais déduire une absence de travail d’une panne.
- **`$dev point --tout`** lance `node <pilote> point --tout --texte`. Inclure les pauses historiques, les brouillons, les travaux hors section et les campagnes clôturées. Les chats archivés ne redeviennent pas des tâches. Une campagne nommée conserve son affichage détaillé.
- **Archives Codex.** À chaque point global, chaque hôte lit uniquement les noms des fichiers dans le dossier archived_sessions de son profil Codex. Un identifiant archivé sort des actions, des alertes et des compteurs, même avec --tout ou une section périmée. Le désarchivage rétablit les règles ordinaires au point suivant. Un simple déplacement ne vaut jamais archivage. Les campagnes, issues et missions conservent leur état propre. Un échec de lecture est signalé et ne masque aucun travail. Aucun registre modifié.
- **Suivi.** Croiser les identifiants de 01 Campagnes, 02 Développement et 03 Cadrage & prototypes avec les rôles du pilote. Un titre seul ne prouve rien. Un fil terminé encore classé reste visible avec son état. Les compteurs de fils suivis sont distincts des tâches ouvertes et des campagnes en exécution. Une exécution hors section, une attente humaine confirmée ou un arrêt à traiter restent signalés à part. Aucun effet sur les missions.

Sans `--texte`, le JSON expose les détails de couverture et les écarts dans `suivi.scope`, les compteurs dans `suivi.bilan` et les liens, tâches et campagnes dans `suivi.taches` et `suivi.groupes`. Le [tableau](tableau.md) utilise les mêmes données.

- Depuis le poste, le point global rapproche les registres de travail locaux et ceux de l’atelier configuré. Sur atelier seul, la vue couvre cet hôte. Une panne de la liaison donne un point partiel. Une source muette ne prouve jamais l’absence de travail.
- `$dev point <campagne…>` reste ciblé, y compris pour une campagne en pause. Le détail de progression, les estimations et les places des campagnes actives gardent leur portée initiale.
- Lecture seule. Aucune relance, écriture, validation, ouverture, notification ou synchronisation. Les relevés d’abonnement restent périodiques. Les chats libres et personnels sont exclus. Les missions privées ont un libellé neutre.

Les arrêts sont renseignés par `statut` ou `arret` avec `--attend` et `--quoi`. Identifier l’action concrète, le rôle compétent selon `ORGANISATION.md` et les issues qui en dépendent. L’estimation utilise les clôtures récentes, les dépendances et la capacité effective. Une attente externe n’est pas une durée de travail agent.

Le bloc « À toi » de chaque campagne reproduit le [rappel de décision](blocages.md#rappeler-un-choix-en-campagne) enregistré avec l’arrêt. La dernière ligne garde le geste court. Un point reste une consultation, même si une décision est ouverte. Afficher tous les arrêts ne demande pas de trancher tous les sujets ensemble.

Conserver aussi le suivi des [demandes de coordination](coordination.md) fourni par le pilote, avec les états et alertes disponibles. Un résultat transmis reste ouvert jusqu’à confirmation de son intégration. Préserver les libellés neutres des missions privées. Même ciblé ou terminé par `⏸ À TOI`, le point garde toutes ses rubriques et sa ligne d’état. Les trois lignes sont réservées au geste isolé sans arbitrage ou à une question ciblée sur un souci.

## 🪄 PROMPTEUR · 4.10.0

Le point professionnel inclut uniquement les décisions ouvertes des prompts. Les accusés techniques restent dans $dev p point. Exclure les fils archivés et les sujets personnels.

## Actualisation · 4.13.0

Suivre [le protocole de mise à jour dans le même fil](actualisation.md) à chaque installation, correctifs compris. Renouveler séparément les chats d’usage. Distinguer une version installée d’une lecture confirmée.

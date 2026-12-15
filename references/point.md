# Point des campagnes — `$dev point [campagne…]`

`node <pilote> point [campagne…] --texte` lit le registre configuré et rend le rapport avec sa ligne d’état. Sans `--texte`, les mêmes données sont disponibles en JSON. En configuration distribuée, le poste interroge le registre distant. En cas d’indisponibilité, indiquer l’hôte concerné et la fraîcheur des données.

Le rapport présente l’avancement des campagnes, les issues arrêtées et leur cause, les actions humaines, les ressources et l’estimation du travail restant. Restituer le rapport complet, y compris pour un point ciblé. Une campagne terminée reste identifiable dans le suivi prévu par le pilote.

Les arrêts sont renseignés par `statut` ou `arret` avec `--attend` et `--quoi`. Identifier l’action concrète, le rôle compétent selon `ORGANISATION.md` et les issues qui en dépendent. L’estimation utilise les clôtures récentes, les dépendances et la capacité effective. Une attente externe n’est pas une durée de travail agent.

Le bloc « À toi » de chaque campagne reproduit le [rappel de décision](blocages.md#rappeler-un-choix-en-campagne) enregistré avec l’arrêt. La dernière ligne garde le geste court. Un point reste une consultation, même si une décision est ouverte. Afficher tous les arrêts ne demande pas de trancher tous les sujets ensemble.

Conserver aussi le suivi des [demandes de coordination](coordination.md) fourni par le pilote, avec les états et alertes disponibles. Un résultat transmis reste ouvert jusqu’à confirmation de son intégration. Préserver les libellés neutres des missions privées. Même ciblé ou terminé par `⏸ À TOI`, le point garde toutes ses rubriques et sa ligne d’état. Les trois lignes sont réservées au geste isolé sans arbitrage ou à une question ciblée sur un souci.

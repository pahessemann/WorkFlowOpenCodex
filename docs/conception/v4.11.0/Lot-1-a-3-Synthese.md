# V4.11.0 · Lots 1 à 3 · Synthèse des décisions

**Document de conception du socle réutilisable.** Les trois premiers lots définissent les mesures, le cadrage et la réalisation parallèle. Cette synthèse reprend les décisions de conception. Les exemples de paramètres sont à qualifier, aucune installation n'en découle.

## Lot 1 · Mesure des performances

| Décision | Conception retenue |
|---|---|
| 1.1 | Mesurer depuis la demande jusqu'au résultat vérifié, diagnostiquer les écarts et conserver le contexte de comparaison. |
| 1.2 | Distinguer durée calendaire, travail actif cumulé, attentes humaines, techniques et dépendances. Utiliser des durées monotones locales et un chemin critique pour éviter les doubles comptes. Reconstituer l'ordre interhôtes par les liens de causalité, sans soustraire aveuglément deux horloges. |
| 1.3 | Comparer des missions similaires par difficulté S à XXL, rôle, modèle, domaine et environnement. Afficher les incertitudes et la taille de l'échantillon. |
| 1.4 | Notation contextualisée avec critères impératifs non compensables. Observer silencieusement pendant 30 jours, puis calibrer sous supervision. Une note ne déclenche ni nouvelle permission ni modification durable. |
| 1.5 | Recueillir les événements utiles par hôte et profil dans un stockage local SQLite. Prévoir provenance, reprise, synchronisation différentielle signée et dédoublonnage par identifiant. Aucune conversation brute dans les statistiques. |
| 1.6 | Synthèse progressive dans ACCUEIL, suivi courant avec `$dev point`, approfondissement envisagé avec `$dev stats`, vues Hairline et audit par ARCHI. Séparer travaux actifs, attentes humaines et actions des agents. |
| 1.7 | Identifier l'anomalie, vérifier l'hypothèse, proposer un changement motivé, simuler ses effets et comparer avant et après validation. Les recommandations ne réécrivent pas les règles. |

**Pondération initiale à calibrer.** Qualité 25 %, pertinence 15 %, rapidité 15 %, productivité, autonomie, efficacité et coordination 10 % chacune, maintenabilité 5 %. Les lacunes de preuve, violations d'autorisation ou pertes de travail ne se compensent pas par une réalisation rapide.

**Objectifs indicatifs.** Réduire le délai entre GO et résultat vérifié de 30 %, les attentes évitables et sollicitations humaines inutiles de 50 %, les reprises de 40 %. Viser la traçabilité et la vérifiabilité à J+7 de toutes les preuves obligatoires. Comparer à une référence mesurée de même périmètre et de même qualité. Distinguer les durées observées des gains estimés.

**À éprouver.** Deux agents travaillent simultanément, les horloges divergent et un événement est rejoué après coupure. L'activité cumulée peut dépasser la durée du projet, aucune attente ne disparaît et aucun événement n'est compté deux fois. Une référence insuffisante produit une estimation indéterminée.

## Lot 2 · Cadrage adaptatif

| Décision | Conception retenue |
|---|---|
| 2.1 | Réévaluer complexité, périmètre, incertitude, dépendances, réversibilité et conséquences. Une seule tâche peut être très complexe. |
| 2.2 | Ajuster la profondeur par sous-problème. N0 direct déjà autorisé, N1 express, N2 court, N3 standard, N4 approfondi, N5 multidisciplinaire et N6 récursif. Le niveau ne confère aucun droit. |
| 2.3 | Comprendre les demandes spontanées en séparant objectif, contraintes et moyens suggérés. Corriger les erreurs évidentes. Ne pas deviner une cible sensible, une négation ou un consentement. PROMPTEUR est facultatif. |
| 2.4 | Rechercher et réutiliser les connaissances autorisées de la conversation, mission, projet, organisation, workflow et préférences. Vérifier la révision, l'origine et la possibilité de réutilisation directe, adaptée ou conceptuelle. Préserver les frontières des profils. |
| 2.5 | Résoudre les faits vérifiables et les choix techniques courants dans le mandat. Expliciter les hypothèses, les conséquences indirectes et les décisions réservées. Une question principale à la fois avec identifiant stable, options, recommandation et portée du GO. |
| 2.6 | Décomposer récursivement objectif, chantier, lot, sujet, tâche et opération selon le besoin. Arrêter lorsque le périmètre, le contexte, la vérification et la transmission sont maîtrisés. Fusionner les petites opérations si utile. Aucune création automatique d'issue par sous-problème. |
| 2.7 | Distinguer faits, documentation, hypothèses, inconnues, décisions et contradictions. Prioriser ce qui peut invalider le projet. Explorer depuis les sources disponibles jusqu'au prototype isolé autorisé. Confiance C0 inconnue à C5 confirmée sur cible. |
| 2.8 | CADRE conserve la vision globale. Spécialistes ciblés, avis indépendants selon le risque, échanges identifiés. AUTO coordonne l'exécution autorisée et renvoie les changements de besoin à CADRE. Une réception ne vaut pas intégration. |
| 2.9 | Vérifier fidélité, périmètre, exigences, décisions, faisabilité, architecture, dépendances, découpage, risques, critères, régressions, livraison, réversibilité et transmission. Simuler la compréhension sur les sujets complexes. Séparer qualification et autorisation. |
| 2.10 | Conserver les motivations et révisions. Transmettre à chaque agent le résumé utile, les références et les changements qui le concernent. Distinguer émission, réception, compréhension, prise en compte, application et vérification selon le besoin. |

**Continuité.** Préparer la relève au point stable avant saturation, réconcilier la base réelle, le mandat et la propriété de la mission. Ne jamais relancer un second exécutant sur la seule foi d'un délai. Une modification de décision ne rouvre que les travaux affectés.

**Précision du lot 4.** Pour un nouveau sujet confié au workflow, CADRE choisit le parcours. La correction légère reste dans le même fil côté utilisateur. Les références du lot 2 sont mobilisées uniquement si utiles. Aucun parcours complet imposé pour une correction locale.

**À éprouver.** Demande dictée avec négation, correction de trois libellés, tâche unique de migration, décision modifiée au cours d'une campagne et reprise d'un agent sans le chat initial. Vérifier la conservation de la cible et de l'intention, la propagation sélective et l'absence de doublon.

## Lot 3 · Parallélisation intelligente

| Décision | Conception retenue |
|---|---|
| 3.1 | Détecter le parallélisme du projet à l'opération. PAR-1 indépendant, PAR-2 prérequis commun, PAR-3 partiel, PAR-4 isolation nécessaire, PAR-5 séquentiel et PAR-? incertain. Rechercher le prérequis minimal et les mutualisations compatibles. |
| 3.2 | Construire le graphe orienté des dépendances, identifier cycles et attentes fantômes, calculer chemins critiques et marges. Simuler durées théoriques, réalisables et prudentes. Préciser les conditions humaines dont dépend une prévision. |
| 3.3 | Adapter les effectifs selon les travaux disponibles, le gain marginal, les coûts de prise en main, de coordination, d'intégration et de reprise. Renforcer progressivement, réduire à un point stable et conserver de la capacité interactive. |
| 3.4 | Répartir selon les capacités qualifiées, la localité des données et la charge. Préserver le poste. Les ateliers sans spécialisation obligatoire coordonnent leurs travaux même hors ligne du poste. Suspendre les effets concurrents si l'attribution exclusive n'est plus vérifiable. |
| 3.5 | Séparer rôle, expertise, modèle et effort de raisonnement. Comparer les résultats réellement vérifiés par type de mission. Respecter les verrouillages et distinguer modèle demandé, observé et affiché. Modes économique, équilibré par défaut, accéléré et excellence. |
| 3.6 | Isoler les écritures concurrentes, inventorier et protéger les changements préexistants, réserver les composants sensibles, vérifier les contrats et simuler les fusions. Conserver les points de reprise. Aucune réécriture forcée d'un historique partagé. |
| 3.7 | Permettre le chevauchement des analyses, développements, tests, corrections et préparations de livraison pour chaque lot prêt et autorisé. Réguler les travaux ouverts selon la capacité réelle de contrôle. |
| 3.8 | Priorités P0 critique à P5 arrière-plan, P3 par défaut. Respecter les arbitrages, hériter temporairement de la priorité d'une dépendance, limiter les attentes indéfinies et simuler l'impact d'une urgence. Une pause humaine reste sous contrôle humain. |
| 3.9 | File d'intégration progressive, vérification des compositions exactes y compris multidépôts, simulations isolées, dernière référence stable conservée, changement fautif isolé. Revalider les résultats affectés par une modification de la base. |
| 3.10 | Mesurer durée, travail cumulé, coordination, reprises et qualité. Estimer le gain par historique, reconstruction, simulation ou expérience comparable. Afficher la confiance, rechercher les ralentissements et proposer des améliorations sous supervision. |

**Ordre de réalisation envisagé.** Graphe et simulations, capacités et routage, isolation et réservations, ordonnancement et régulation, intégration et références stables, mesures et interface. Commencer en observation sur des scénarios isolés. Qualifier les limites de chaque hôte avant la montée en charge. La priorité n'étend jamais le mandat.

**À éprouver.** Graphe cyclique, ressource exclusive, disponibilité limitée d'un modèle, déconnexion d'un atelier, attribution concurrente, intervention urgente, modifications locales préexistantes, incompatibilité entre deux changements isolément valides, reprise après révocation et comparaison à une exécution séquentielle. Aucune double exécution, perte ou dégradation tolérée au nom de la vitesse.

## Continuité des points de conception

Les lots suivants détaillent l'autonomie des agents, le contrôle qualité, la conservation des preuves, la gestion des incidents et la finalisation. Chaque révision de conception du socle doit rester distincte d'une installation et d'une publication de version. Les paramètres privés, dossiers de travaux, observations d'audit et preuves réelles restent dans leur environnement d'origine.

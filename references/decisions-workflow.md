# Journal des choix de conception du socle

En 4.6.0, vérifier le profil avant toute lecture privée. Pour `perso`, utiliser le routage isolé. `global` et `decisions` appliquent les droits de la source. Une réponse dans le tableau passe par le pilote. Voir le [guide ACCUEIL](accueil460.md).

Les identifiants historiques permettent de retrouver les capacités introduites. Les mandats, outils retenus et seuils d’une installation figurent dans son `ORGANISATION.md` et sa configuration locale. Les versions correspondantes sont recensées dans le [changelog](../CHANGELOG.md).

| Repère | Capacité publique |
|---|---|
| P1 | Cadrer un mandat vérifiable, progresser dans ses limites et signaler les décisions ouvertes. |
| P2 | Configurer les modèles de développement, de contrôle, de lecture et les solutions de repli disponibles. |
| P3 | Adapter le routage à la difficulté et aux échecs constatés. |
| P4 | Décrire la tâche et la criticité dans la fiche. Le routeur résout le modèle. |
| P5 | Préparer et publier un cadrage dans l’outil de suivi raccordé, dont Linear. |
| P6 | Capitaliser un bilan après intégration dans la documentation retenue, dont un vault Obsidian. |
| P7 | Identifier les chats par rôle, suivre leur activité et retrouver leur propriétaire via le registre. |
| P8 | Livrer sur plan figé par empreinte avec répétition à blanc, journal et arrêt sur erreur. |
| P9 | Utiliser AIDE comme lanceur, distinguer rangement des chats et nettoyage technique. |
| P10 | Proposer et vérifier les évolutions du workflow dans le chat ARCHI. |
| P11 | Lire les limites de l’hôte à la reprise et diffuser les décisions applicables aux campagnes concernées. |
| P12 | Déléguer une recette à une passerelle Windows configurée et reconnaître les échecs d’environnement. |
| P13 | Terminer le rapport par une ligne d’état et le prochain geste attendu. |
| P14 | Réutiliser une preuve équivalente après vérification et diagnostiquer un échec avant redépôt. |
| P15 | En mode autonome, confier la campagne à un orchestrateur et isoler le travail par issue. |
| P16 | Distinguer une fusion couverte par le mandat d’une fusion qui déclenche aussi une livraison. |
| P17 | Consulter le tableau local en boucle locale et soumettre ses actions aux contrôles du pilote. |
| P18 | Distinguer les chats ouverts directement et ceux ouverts par une campagne. |
| P19 | Différer le travail selon les ressources de l’hôte et mettre les commandes lourdes en file. |
| P20 | Ouvrir ou retrouver l’orchestrateur au lancement, sans double exécution. |

## Hairline · 14 décembre 2026

La 4.3.0 introduit Hairline à la demande dans le parcours UI. Le choix dépend du mécanisme à expliquer et de sa lisibilité au repos. Les critères et la procédure figurent dans les références de prototype, de réalisation et de recette UI.

## Décisions et rappels · 15 décembre 2026

Chaque demande doit suffire pour répondre après une interruption. La 4.4.0 conserve les options ouvertes lors des relais et distingue la validation des opérations. Voir WORKFLOW.md, scripts/profil.mjs, scripts/pilote.mjs et les contrats de cadrage et de reprise.

## Cadrage progressif · 15 décembre 2026

Pour éviter les pertes de contexte, CADRE conserve la vue du projet et présente un arbitrage à la fois. AUTO pilote l’exécution. Le réveil réutilise le registre, vérifie le dernier propriétaire et conserve les chats interactifs. Cette règle remplace les questions groupées du cadrage et la recréation directe des orchestrateurs. Voir WORKFLOW.md, references/coordination.md, scripts/pilote.mjs, scripts/coordination.mjs et scripts/memoire.mjs.

## Ouverture des cadreurs · 4.5.1

17/12/2026 — Pour éviter de rouvrir un ancien échange sur un sujet identique, distinguer création de fil et attribution de mission. Préférence locale facultative, reprise explicite et déblocages automatiques préservés. Voir `scripts/pilote.mjs`, `WORKFLOW.md` et les références du lanceur, d’ACCUEIL, de cadrage et de coordination.

## 17 décembre 2026 · 4.6.0 · Réserves de recette

Les deux hôtes peuvent être décalés. Pour les nouvelles liaisons, vérifier la fraîcheur par défi signé à usage unique et refuser le mélange de protocoles. Éprouver le quorum hors des disques partagés, contrôler la copie distante après dépôt et vérifier l’origine exacte de l’interface. Voir `transport-ateliers.mjs`, `continuite-rpc.mjs`, `secours460.mjs`, `tableau.mjs`, `migration460.mjs` et les essais T03, T10–12, T21, T25–30, T36 et T43–45. Le GO couvre la recette sur copies. L’activation reste distincte.


4.7.0 · Un poste pilote une organisation. ARCHI valide ses règles et les ateliers en reçoivent une copie en lecture seule. La commande `$dev organisation` permet de repérer une divergence et de consulter la dernière révision.

4.7.1 · Après une mise à jour, les nouveaux fils ACCUEIL, AIDE et RELAIS confirment leur rôle et leur version. Les anciens fils sont archivés après vérification.

4.8.0 · Depuis ACCUEIL, `$dev perso --hote local <sujet>` ou `$dev perso --hote atelier <sujet>` ouvre un espace isolé. Le projet crée ses propres documents. Un hôte indisponible suspend la demande.

4.9.0 · `$dev point` réunit les campagnes, les cadrages et les développements indépendants du poste et de l’atelier. Les décisions et blocages sont regroupés par travail.

4.9.1 · Les actions à prendre apparaissent en tête du point. Les états anciens sont à reconfirmer. Le rapport sépare les blocages actifs des dépendances en attente.

4.9.2 · Le point utilise les sections Campagnes, Développement et Cadrage. `$dev point --tout` élargit la vue aux dossiers hors suivi. Une exécution hors section reste signalée.

4.9.3 · Les exemples et la reprise de fil passent à Opus 5.6, Sonnet 5.6 et Astra 6.3. Les références historiques et le fournisseur sont conservés.

4.9.4 · Un atelier Linux configuré peut comparer le catalogue au serveur. La reprise du service attend que tous les fils soient au repos et que le propriétaire de la connexion soit vérifié.

4.9.5 · Les fils archivés quittent le suivi, les compteurs et les demandes de décision, même avec `--tout`. Un fil désarchivé redevient éligible au relevé suivant. Une campagne conserve ses propres arrêts.

## 4.14.0 · Équipes DEV

Le CADRE conserve la lecture seule du code. Le DEV délègue les changements, vérifie la livraison et en rend compte au CADRE. Une seule attribution pour une correction triviale. Adoption au point stable, sans interrompre les travaux existants.

## 4.14.1 · Distribution et contrôle

Le délai est visible dès la mise en file. Le spécialiste accuse réception puis prend la demande en charge. Les blocages humains et les transmissions incertaines ne donnent aucun droit de reprise.

## 4.14.2 · Arborescence des chats

Le poste pilote le classement visuel, y compris pour les fils distants déjà ouverts. Conserver les rubriques, identifiants, historiques et états. Ne déduire aucun rattachement du texte des titres.

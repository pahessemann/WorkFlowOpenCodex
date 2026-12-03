# WorkFlowOpenCodex

WorkFlowOpenCodex est un skill pour piloter des travaux de développement depuis un chat Codex avec la commande `$dev`. Il s’adresse à la personne qui suit plusieurs sujets à la fois et doit pouvoir répondre à trois questions : qu’a-t-on décidé de construire, qu’est-ce qui a réellement été testé, et qu’est-ce qui attend encore une décision ?

Pour un correctif isolé, une issue Linear et un chat de développement suffisent. Pour une évolution qui touche plusieurs composants, on regroupe les issues en **campagne**. Un chat en garde la responsabilité du cadrage validé jusqu’au bilan. On peut revenir le lendemain, demander le point et retrouver les blocages sans relire chaque conversation.

## Comment s’organise le travail ?

Prenons une application de gestion de commandes. Vous voulez permettre à un client de télécharger les résultats de sa recherche en CSV.

| Notion | Ce qu’elle représente | Dans cet exemple |
| --- | --- | --- |
| **Projet** | Le produit ou le dépôt que vous suivez dans la durée. Il peut accueillir plusieurs campagnes. | L’application de gestion de commandes. |
| **Jalon** (*milestone*) | Une étape du projet dans Linear. Elle regroupe des issues qui contribuent au même résultat. | « Le client peut récupérer ses données ». |
| **Issue** | Une tâche précise, avec un résultat qu’on peut vérifier. Elle peut aussi être lancée seule. | « Exporter uniquement les commandes qui correspondent aux filtres actifs ». |
| **Campagne** | Le travail confié à un chat pour atteindre un objectif défini. On la compose avec un ou plusieurs jalons, des issues individuelles, ou les deux. | La campagne `export-csv` coordonne la route API, le bouton et la vérification du fichier obtenu. |

Le **cadrage** fixe avec vous le résultat attendu, les critères pour l’accepter et les limites du mandat. Le **GO** autorise le lancement dans ce périmètre. Une **dépendance** indique qu’une tâche a besoin du résultat d’une autre. Par exemple, on peut préparer le bouton pendant que la route API se développe, puis tester le téléchargement dès que les deux sont disponibles.

### À quel chat s’adresser ?

- **🟣 CADRE** pour décider *quoi construire*. C’est ici qu’on tranche, par exemple, si le CSV doit contenir la page affichée ou tous les résultats filtrés.
- **🟢 AUTO** pour suivre *l’ensemble de la campagne*. Un seul chat en est responsable. Il organise le travail, suit les dépendances et rassemble les résultats. Un chat **🔵 DEV**, lorsqu’il en ouvre un, traite une seule issue.
- **❓ AIDE** pour trouver la bonne commande ou consulter le tableau de bord. Pour savoir ce qui bloque une campagne précise, on peut aussi saisir `$dev point <nom>` depuis un chat du workflow.

### Quand peut-on dire que c’est fini ?

Une campagne **en brouillon** a un périmètre préparé. **En cours**, ses issues peuvent se trouver à des étapes différentes. La **revue** examine le changement de code et ses risques. La **recette** vérifie le résultat du point de vue de l’utilisateur, par exemple en téléchargeant le CSV et en comparant son contenu aux commandes filtrées.

Une issue **fusionnée** a rejoint la branche cible. La **livraison** rend cette version disponible dans un environnement précis. La campagne peut être **close** quand toutes ses issues sont terminées ou que les exceptions ont été explicitement mises de côté. Le bilan permet alors de voir ce qui a été vérifié, où la version est disponible et ce qui reste à reprendre.

## Les skills du workflow

| Skill | Quand l’utiliser | Exemple |
| --- | --- | --- |
| [`$dev`](SKILL.md) | Cadrer un besoin, confier une issue à un développeur ou coordonner plusieurs issues en campagne. | `$dev point export-csv` pour voir ce qui avance et ce qui bloque. |
| [`$ponytail`](https://github.com/dietrichgebert/ponytail) | Développer un correctif en réutilisant le code existant et en gardant les vérifications nécessaires. Le workflow utilise le niveau `full` par défaut. | Relire le correctif d’export avec `$ponytail-review` avant la fusion. |
| [`$unslop`](https://github.com/heydamir/unslop) | Retravailler un écran qui paraît générique. Partir de ce que l’utilisateur vient y faire pour choisir la hiérarchie, les couleurs et la typographie. | Sur une page de commandes, faire ressortir les commandes en retard et l’action de relance. |
| [`$impeccable`](https://github.com/pbakaus/impeccable) | Examiner ou affiner une interface existante. `critique` classe les défauts de conception, `audit` examine notamment l’accessibilité et l’affichage mobile, `polish` affine les détails. | `$impeccable audit` sur le formulaire de commande pour vérifier sa lisibilité sur mobile. |

Le plugin **Ponytail** fournit aussi cinq commandes ciblées.

- `$ponytail-review` relit un changement et ses effets sur le code voisin. `$ponytail-audit` étend la revue à tout le dépôt.
- `$ponytail-debt` recense les raccourcis signalés dans le code pour retrouver ce qui reste à reprendre.
- `$ponytail-help` explique les modes disponibles. `$ponytail-gain` présente les économies mesurées sur le banc d’essai du projet Ponytail.

Pour les décisions techniques complexes, le workflow prévoit également **Claude Advisor**, une option de Claude Code qui permet de demander un second avis à un autre modèle.

## Quelle commande utiliser ?

| Votre besoin | À saisir dans le chat Codex |
| --- | --- |
| Explorer une idée avant de décider d’en faire un projet | `$dev discuter <projet> <sujet>` |
| Transformer un petit besoin en une issue avec des critères vérifiables | `$dev cadrage-court <sujet>` |
| Cadrer une évolution qui touche plusieurs écrans ou dépôts | `$dev cadrage <sujet>` |
| Confier une issue déjà prête à un développeur | `$dev issue <ID>` |
| Voir ce qui avance, ce qui bloque et qui peut débloquer la suite | `$dev point` |
| Garder une vue d’ensemble ouverte pendant la journée | `$dev tableau` |

## Exemple · ajouter un export CSV

Supposons que l’export nécessite une route API et un bouton dans l’application. Le bouton dépend de la route. Le test doit démontrer que le fichier téléchargé respecte les filtres choisis à l’écran.

1. **Cadrer.** Dans le chat, saisir `$dev cadrage Export CSV des résultats filtrés`. Le cadreur précise avec vous les colonnes attendues, les droits d’accès et le cas d’une liste vide. Ces décisions deviennent les critères de recette dans Linear.
2. **Préparer.** Une fois les issues créées, `$dev campagne composer export-csv mon-app DEV-101 DEV-102` les réunit dans un brouillon. Remplacez le projet et les identifiants de cet exemple par les vôtres. À ce stade, le développement n’a pas commencé.
3. **Lancer.** Après validation du périmètre, `$dev campagne lancer export-csv auto` ouvre la campagne autonome. Le GO de lancement couvre les fusions prévues par le mandat, après revue et tests. Le chat de campagne coordonne les dépendances et peut confier chaque issue à un développeur dédié.
4. **Suivre.** `$dev point export-csv` indique si l’API est prête, si l’interface attend encore et si une action vous revient. À la clôture, le bilan rassemble le résultat et les preuves de recette. Une fusion, une livraison en sandbox et une mise en production sont trois états distincts.

## Où retrouver le travail ?

| Support | Ce qu’on y retrouve |
| --- | --- |
| **Linear** | Le besoin, les critères d’acceptation, les dépendances et l’état des issues. |
| **Git** | Les modifications, les demandes de fusion et la révision exacte qui a été testée. |
| **Obsidian** | Les bilans durables des travaux fusionnés, avec les résultats de recette et les limites connues. |
| **Chat et tableau de bord** | Le travail en cours et les décisions attendues. Le point conserve toutes ses rubriques, même si une action vous revient. Une demande d’intervention isolée ou une explication ciblée tient en trois lignes : le problème, la solution proposée et l’action précise à effectuer. |

Le **poste** sert au pilotage et aux vérifications qui exigent Windows. L’**atelier** est la machine distante qui peut poursuivre les développements et les tests lorsque le poste est éteint. Une tâche qui exige le poste attend son retour. Le routeur choisit, parmi les modèles configurés sur l’hôte, celui qui convient au développement, à la revue ou au test.

## Raccorder un premier projet

Le pilote requiert **Node.js 20 ou plus récent**. Pour reproduire le fonctionnement poste–atelier, il faut aussi Git, Codex sur les hôtes concernés, une liaison SSH et un app-server Codex accessible sur l’atelier. Les accès à Linear, au coffre de notes Obsidian et au déployeur dépendent de votre environnement.

1. Installer le contenu du dépôt dans le dossier du skill `~/.agents/skills/dev/` sur chaque hôte concerné.
2. Sur chaque hôte, copier [la configuration d’exemple](poste.local.exemple.json) dans `poste.local.json`. Adapter les chemins, le projet, les modèles disponibles, les réglages d’accès et la connexion à l’atelier. Pour le fonctionnement décrit ci-dessus, régler `workflow_autonome` à `true`.
3. Dans Codex, saisir `$dev projet mon-app` avec le nom du projet. Cette étape rattache le dépôt et vérifie son `PROJECT.md`, notamment la branche principale, les commandes de test et les environnements.
4. Essayer `$dev point`. Cette commande de lecture permet de vérifier ce que le poste voit avant de confier une première issue.

Les livraisons automatiques en sandbox passent par le déployeur configuré. Le profil de référence utilise la sandbox anonymisée pour les recettes et les livraisons automatiques, réserve la préproduction aux demandes explicites et laisse la production à l’opérateur.

Pour adapter le workflow, consulter le [contrat des commandes](SKILL.md), le [raccordement d’un projet](references/projet.md), le [routage des modèles](references/modeles.md) ou le [fonctionnement du tableau de bord](references/tableau.md).

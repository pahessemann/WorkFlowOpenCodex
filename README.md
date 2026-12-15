# WorkFlowOpenCodex

WorkFlowOpenCodex est un skill pour piloter des travaux de développement depuis un chat Codex avec la commande `$dev`. Il s’adresse à la personne qui suit plusieurs sujets à la fois et doit pouvoir répondre à trois questions : qu’a-t-on décidé de construire, qu’est-ce qui a réellement été testé, et qu’est-ce qui attend encore une décision ?

Un libellé à corriger sur plusieurs écrans peut se régler en un échange. Une seule issue d’export peut demander plusieurs décisions sur les droits, les filtres et le format du fichier. Le [cadrage](WORKFLOW.md#choisir-la-profondeur-du-cadrage) s’adapte à ce qu’il reste à comprendre. Vous pouvez reprendre après une interruption sans relire les conversations.

Ce guide décrit la version **4.5.0**. La branche de référence est `main`. Pour installer cette version après publication, utiliser l’étiquette Git `v4.5.0`.

Vous tranchez un sujet à la fois. Chaque rappel reprend les choix acquis, les options encore possibles, leurs conséquences et une recommandation motivée. Vous pouvez répondre en une ligne, par exemple `2B · GO`. Le GO couvre les opérations annoncées. [Exemple après une réponse partielle](WORKFLOW.md#décisions-et-rappels)

## Installer avec un agent

Sur l’hôte à installer, prévoir Node.js 20 ou plus récent et une copie de la version publique. Donner cette consigne à l’agent dans une session privée de l’organisation.

> Installe WorkFlowOpenCodex dans le dossier du skill `~/.agents/skills/dev/`. Suis le parcours ci-dessous. Explique-moi comment fonctionne un mandat, vérifie si j’ai déjà une politique et propose de reprendre celle d’un autre poste de mon équipe. Si nous devons en rédiger une, aborde les sujets à préciser un par un et fais-moi valider le texte. Termine en lisant une de nos règles depuis l’installation. Cette demande porte uniquement sur l’installation.

1. **Repérer l’installation.** Résoudre le chemin du dossier personnel sur cet hôte. Chercher `ORGANISATION.md` à la racine du skill installé, avant toute copie. S’il existe, le conserver octet pour octet, y compris s’il est vide ou illisible. Dans ce dernier cas, signaler le problème à l’installateur. Une réinstallation ne régénère pas le profil.
2. **Installer les fichiers communs.** Prendre les fichiers de la version publique dans une archive décompressée à part. Sur un poste neuf, créer le dossier du skill et y copier le contenu de cette version. Pour une mise à jour, comparer les fichiers communs, appliquer ceux de la version et signaler les modifications locales en conflit avant de les remplacer. Conserver les fichiers propres à l’installation, notamment `ORGANISATION.md`, `poste.local.json` et les registres. Éviter les copies en miroir qui effacent la destination.
3. **Choisir la politique.** Si le profil existe, passer au contrôle de lecture. Sinon, proposer à l’installateur de désigner une copie privée et autorisée provenant d’un autre poste de la même organisation. Relire ensemble ses règles et vérifier qu’elles s’appliquent sur ce poste. À défaut, parcourir les thèmes ci-dessous en tenant compte des décisions déjà prises.
4. **Faire valider le texte.** Présenter les règles envisagées, y compris les réponses « à préciser ». Pour un profil repris, montrer les adaptations proposées. Attendre la validation explicite de l’installateur. Le texte peut désigner une source de configuration autorisée. Garder hors du texte, des échanges et des preuves tout secret, jeton ou identifiant de connexion.
5. **Créer le profil privé.** Utiliser le fichier validé, en Markdown UTF-8, dans un emplacement privé hors du dépôt public. Depuis la racine du skill installé, exécuter `node scripts/organisation.mjs installer "<chemin du fichier validé>"`. La création est exclusive. Si un profil est apparu entre-temps, la commande le conserve. Restreindre l’accès au dossier aux utilisateurs autorisés et garder le profil hors publication.
6. **Vérifier la lecture.** Suivre l’entrée [SKILL.md](SKILL.md) de la copie installée. Sa commande `node scripts/organisation.mjs lire` charge les deux documents pour l’agent. Faire reformuler une règle propre à cette installation, par exemple qui autorise la livraison et sur quelle cible. Comparer à la règle validée. Si une réponse manque, elle reste « à préciser ». Corriger toute divergence avant un travail qui en dépend. Ce contrôle se fait sur chaque hôte concerné, en session privée.

**Mise à jour et restauration.** Avant de remplacer un fichier, inventorier récursivement sur chaque hôte les `SKILL.md` qui déclarent `name: dev-orchestrator` dans les racines de découverte, y compris dans les sous-dossiers cachés, renommés ou imbriqués dans le skill installé. Sauvegarder la copie à remplacer dans un dossier privé hors de ces racines et hors des zones nettoyées. Vérifier la sauvegarde en la relisant et en comparant la liste des chemins et les empreintes SHA-256 avec la source. Conserver cette sauvegarde indépendamment de toute archive de migration.

Pour archiver d’anciennes copies dans la corbeille gérée par le pilote, utiliser le sous-dossier réservé `archives-skills/`. Vérifier avant le déplacement que le nettoyeur en service l’exclut, ou établir une protection persistante sur le système de fichiers si une ancienne version tourne encore. Comparer à nouveau noms et empreintes après déplacement. Après installation ou restauration, refaire cet inventaire récursif sur chaque hôte et vérifier qu’un seul manifeste déclare ce nom, au chemin prévu. Pour revenir en arrière, restaurer les fichiers communs depuis la sauvegarde vérifiée en préservant le profil, la configuration et les registres en service.

**Mise à jour de plusieurs hôtes.** Vérifier les versions et les adaptations locales avant de rétablir les échanges. En cas de coupure ou de versions incompatibles, suspendre les échanges et les nouvelles prises en charge concernés. Si nécessaire, restaurer chaque installation depuis sa propre sauvegarde. Conserver séparément les journaux récents et vérifier les missions et leurs responsables avant de reprendre. Une campagne active adopte les nouvelles règles au prochain point stable, sans issue en `preflight`, `en_cours`, `revue` ou `recette`. Contrôler le réveil suivant.

### Vérifier les accès utiles

Le manifeste déclare `dev-orchestrator` et `agents/openai.yaml` demande une invocation explicite. Pour utiliser le raccourci textuel `$dev`, indiquer dans les instructions de l’installation qu’une commande commençant par ce raccourci ouvre le `SKILL.md` installé. Limiter cette convention aux dossiers et chats concernés et respecter le workflow déclaré par les autres dossiers.

Avant le premier travail, identifier avec l’installateur les répertoires que l’agent peut modifier, les services qu’il peut joindre et les opérations qui demandent une validation. Vérifier les accès retenus par des lectures ciblées du dépôt et du suivi des tâches. Une liaison distante ou un déployeur se vérifie uniquement si l’équipe l’utilise. Consigner les limites dans `ORGANISATION.md` et les paramètres machine dans `poste.local.json`.

### Décisions à couvrir pour le profil

| Sujet | Ce que l’installateur doit décider |
| --- | --- |
| Décisions | Qui valide le périmètre, qui peut autoriser une exception, et comment consigner le GO ? |
| Outils | Où suivre les issues, les dépendances, les décisions et les preuves ? Quels accès sont disponibles aux agents ? |
| Hôtes | Où piloter, exécuter et tester ? Que peut faire chaque machine si une autre est indisponible ? |
| Environnements | Quelles cibles existent ? Pour chacune, quelles données, recettes et livraisons sont permises ? |
| Validations | Quels tests et quelles preuves conditionnent une fusion ou une livraison ? Qui valide, et à quel moment ? |
| Actions réservées | Quelles opérations exigent une décision distincte, sont réservées à un rôle ou sont interdites ? Comment traiter un retour arrière ? |

Une réponse absente ne confère aucune autorisation. Les choix communs à l’équipe vivent dans son profil. Les exceptions propres à une application et les commandes de test vont dans son `PROJECT.md`. Les chemins, les modèles, les limites de ressources et les raccordements machine vont dans `poste.local.json`.

## Comment s’organise le travail ?

Prenons une application de gestion de commandes. Vous voulez permettre à un client de télécharger les résultats de sa recherche en CSV.

| Notion | Ce qu’elle représente | Dans cet exemple |
| --- | --- | --- |
| **Projet** | Le produit ou le dépôt que vous suivez dans la durée. Il peut accueillir plusieurs campagnes. | L’application de gestion de commandes. |
| **Jalon** (*milestone*) | Une étape du projet dans Linear. Elle regroupe des issues qui contribuent au même résultat. | « Le client peut récupérer ses données ». |
| **Issue** | Une tâche précise, avec un résultat qu’on peut vérifier. Elle peut aussi être lancée seule. | « Exporter uniquement les commandes qui correspondent aux filtres actifs ». |
| **Campagne** | Le travail confié à un chat pour atteindre un objectif défini. On la compose avec un ou plusieurs jalons, des issues individuelles, ou les deux. | La campagne `export-csv` coordonne la route API, le bouton et la vérification du fichier obtenu. |

Le **cadrage** fixe avec vous le résultat attendu, les critères pour l’accepter et les limites du mandat. Un choix de conception ne déclenche aucune publication ni exécution. Le **GO** autorise les opérations énumérées sur les cibles indiquées. Il peut inclure le lancement si le mandat le prévoit. Une **dépendance** indique qu’une tâche a besoin du résultat d’une autre. Par exemple, on peut préparer le bouton pendant que la route API se développe, puis tester le téléchargement dès que les deux sont disponibles.

### À quel chat s’adresser ?

- **🟣 CADRE** pour décider *quoi construire*. Le même cadreur suit le projet et rassemble les conclusions des spécialistes temporaires. C’est ici qu’on tranche, par exemple, si le CSV doit contenir la page affichée ou tous les résultats filtrés.
- **🟢 AUTO** pour suivre *l’ensemble de la campagne*. Un seul chat en est responsable. Il organise le travail, suit les dépendances et rassemble les résultats. Un chat **🔵 DEV**, lorsqu’il en ouvre un, traite une seule issue.
- **❓ AIDE** (`$dev aide`) répond en français aux questions d’usage. Par exemple, « que fait `$dev cadrage` ? » y reçoit une explication. Pour ouvrir un chat, AIDE vous indique ACCUEIL.
- **🏠 ACCUEIL** (`$dev accueil`) ouvre les chats. Retrouvez-le en tête de `00 Accueil`, à côté d’AIDE. Par exemple, « ouvre un chat libre pour classer trois mots » démarre une conversation ordinaire sans projet. Vous pouvez aussi préciser le projet. [Utiliser ACCUEIL](references/aide.md#ouvrir-depuis-accueil). Pour savoir ce qui bloque une campagne précise, on peut aussi saisir `$dev point <nom>` depuis un chat du workflow.

### Quand peut-on dire que c’est fini ?

Une campagne **en brouillon** a un périmètre préparé. **En cours**, ses issues peuvent se trouver à des étapes différentes. La **revue** examine le changement de code et ses risques. La **recette** vérifie le résultat du point de vue de l’utilisateur, par exemple en téléchargeant le CSV et en comparant son contenu aux commandes filtrées.

Une issue **fusionnée** a rejoint la branche cible. La **livraison** rend cette version disponible dans un environnement précis. La campagne peut être **close** quand toutes ses issues sont terminées ou que les exceptions ont été explicitement mises de côté. Le bilan permet alors de voir ce qui a été vérifié, où la version est disponible et ce qui reste à reprendre.

## Les skills du workflow

| Skill | Quand l’utiliser | Exemple |
| --- | --- | --- |
| [`$dev`](SKILL.md) | Cadrer un besoin, confier une issue à un développeur ou coordonner plusieurs issues en campagne. | `$dev point export-csv` pour voir ce qui avance et ce qui bloque. |
| [`$ponytail`](https://github.com/dietrichgebert/ponytail) | Développer un correctif en réutilisant le code existant et en gardant les vérifications nécessaires. Le niveau `full` convient à un changement de code et à sa vérification. | Relire le correctif d’export avec `$ponytail-review` avant la fusion. |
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

1. **Cadrer.** Dans le chat, saisir `$dev cadrage Export CSV des résultats filtrés`. Le cadreur précise avec vous les colonnes attendues, les droits d’accès et le cas d’une liste vide. Après autorisation de publier, ces décisions deviennent les critères de recette dans Linear.
2. **Préparer.** Une fois les issues créées, `$dev campagne composer export-csv mon-app DEV-101 DEV-102` les réunit dans un brouillon. Remplacez le projet et les identifiants de cet exemple par les vôtres. À ce stade, le développement n’a pas commencé.
3. **Lancer.** Après validation du périmètre, `$dev campagne lancer export-csv auto` ouvre la campagne autonome. Les fusions prévues par le mandat suivent les validations de l’équipe. Le chat de campagne coordonne les dépendances et peut confier chaque issue à un développeur dédié.
4. **Suivre.** `$dev point export-csv` indique si l’API est prête, si l’interface attend encore et si une action vous revient. À la clôture, le bilan rassemble le résultat et les preuves de recette. Une fusion, une livraison en sandbox et une mise en production sont trois états distincts.

## Où retrouver le travail ?

| Support | Ce qu’on y retrouve |
| --- | --- |
| **Registre du pilote** | Le sujet, la progression, les décisions et leurs révisions, les missions et leurs responsables, même hors campagne. Les analyses et les preuves restent dans leurs fichiers sources. |
| **Linear** | Le besoin, les critères d’acceptation, les dépendances et l’état des issues. |
| **Git** | Les modifications, les demandes de fusion et la révision exacte qui a été testée. |
| **Obsidian** | Les bilans durables des travaux fusionnés, avec les résultats de recette et les limites connues. |
| **Chat et tableau de bord** | Le travail en cours et les décisions attendues. Le point conserve toutes ses rubriques, même si une action vous revient. Une demande d’intervention indique le problème, la solution proposée et l’action attendue. |

Pour [reprendre un chat](WORKFLOW.md#reprendre-un-chat), la fiche indique le dernier résultat vérifié, les preuves et la suite. Vous gardez la main sur le transfert de vos conversations interactives. Le [pilote](references/coordination.md) permet de retrouver une demande transmise et de vérifier que son résultat a été intégré.

Avec la passerelle Windows et un hôte d’exécution distant, cet hôte peut poursuivre les travaux compatibles pendant que le poste est éteint. Le profil de l’équipe détermine quelles opérations elle y autorise. Le routeur choisit, parmi les modèles configurés sur l’hôte, celui qui convient au développement, à la revue ou au test.

## Installer Hairline pour les travaux UI

Sur chaque hôte de prototypage ou de réalisation UI, cloner [le dépôt Hairline](https://github.com/lucasmarkes/hairline) hors des dossiers de skills, puis lancer depuis un dossier de travail extérieur aux racines de skills. Remplacer le chemin du script par celui de l’installation.

```sh
git clone https://github.com/lucasmarkes/hairline hairline-source
node "<chemin du workflow>/scripts/installer-hairline.mjs" hairline-source
```

Le script lit les objets Git de la révision `034f4bf9902c6adcf3cf39d82f85e6010cb4e094`, installe ensemble `hairline-create` et `hairline-adopt` dans `~/.agents/skills` et désactive leur invocation implicite. Une seconde exécution vérifie les fichiers. Si une copie diffère, la sauvegarder hors des dossiers de skills et vérifier les différences avant son remplacement. Dans un nouveau chat, le rôle appelle le skill retenu par son nom. La dépendance applicative se décide lors de la [réalisation UI](references/ui-realisation.md).

## Raccorder un premier projet

Le pilote et le lecteur de profil utilisent **Node.js 20 ou plus récent**. La gestion des dépôts nécessite Git. Le suivi intégré des jalons et des issues utilise Linear. L’archivage des bilans dans Obsidian nécessite un vault configuré et accessible. Le pilotage distant nécessite SSH et un app-server Codex sur l’hôte d’exécution. La livraison par déployeur nécessite un service compatible et configuré pour l’application et la cible.

1. Sur chaque hôte retenu, partir de [l’exemple de configuration](poste.local.exemple.json) si `poste.local.json` est absent. Conserver les réglages existants à la réinstallation. Vérifier les chemins du pilote, des projets et de l’état, les modèles disponibles, les droits d’exécution et les connexions nécessaires aux commandes choisies. Une valeur d’exemple n’autorise aucune opération.
2. Après l’installation, demander explicitement `$dev projet mon-app` pour rattacher le dépôt. Préciser dans son `PROJECT.md` la branche cible, les commandes de test et les environnements propres à l’application.
3. Dans une installation raccordée, `$dev point` permet de consulter l’état avant de confier une première issue.

Le [socle](WORKFLOW.md), le [répertoire des commandes](SKILL.md), le [raccordement d’un projet](references/projet.md) et le [tableau de bord](references/tableau.md) détaillent le fonctionnement.

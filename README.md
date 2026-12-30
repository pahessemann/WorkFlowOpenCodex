# WorkFlowOpenCodex · 4.14.2

## Arborescence des chats · 4.14.2

Sur le poste, le CADRE principal porte 👑. Les spécialistes et les DEV rattachés portent ├─ puis └─. Les indépendants conservent leur titre. Après création, rattachement, transfert, clôture ou archivage, appliquer [le classement du poste](references/coordination.md#classement-sur-le-poste) depuis Codex sur le poste, y compris pour les fils hébergés sur atelier. Le point et les consultations restent en lecture seule.

## Suivi des demandes · 4.14.1

Une demande commence au passage en traitement. Jusque-là, préciser si elle attend sa distribution, son accusé ou sa prise en charge. Pour une analyse déléguée à un spécialiste, déclarer la lecture seule selon le [protocole de coordination](references/coordination.md). Ne jamais déduire un GO du silence. Vérifier la demande existante avant tout renvoi.

## Équipes DEV · 4.14.0

Pour un travail professionnel, lire [Équipes DEV](references/equipes414.md). CADRE examine le code en lecture seule. Pour toute modification applicative, un DEV dédié délègue le code à un spécialiste mandaté, vérifie et intègre. Une correction triviale mobilise un seul exécutant. Une réponse seule reste directe. Les commandes de supervision sont en lecture seule. Au point stable des travaux existants, conserver les décisions et les modifications avant adoption.

## Actualisation des DEV et CADRE · 4.13.0

À chaque installation validée, [conserver les fils de travail](references/actualisation.md). Au prochain tour autorisé, vérifier la révision sur l’hôte et accuser réception dans le même fil. Conserver les questions en attente. Aucun GO implicite, aucune relance. Le suivi figure dans $dev point.

## Coordination par projet · 4.12.0

Pour plusieurs cadrages du même projet professionnel, lire [la coordination par projet](references/projet412.md). Un seul principal arbitre. Les spécialistes gardent leurs fils. Les lectures compatibles avancent ensemble. Avant une opération commune, vérifier le mandat et le droit sur le registre de référence. Un conflit suspend uniquement le travail concerné.

**ACCUEIL ouvre les nouveaux travaux en professionnel par défaut.** Pour un projet personnel, précisez « perso » ou utilisez `$dev perso <sujet>`. Pour travailler hors workflow, demandez un chat libre.

Avec `$dev`, vous pilotez un projet depuis Codex. Le cadreur vous soumet **une décision à la fois**. Quand vous revenez, vous retrouvez les choix validés, les tests effectués et la prochaine action.

[Installer avec un agent](#installer-avec-un-agent) · [Exemple d’export CSV](#exemple--ajouter-un-export-csv) · [Commandes](SKILL.md) · [Fiche PDF](docs/fiche/fiche-dev-v4.14.2.pdf) · [Notes de version](CHANGELOG.md)

## Par où commencer ?

Dans Codex, ouvrez **ACCUEIL** avec `$dev accueil`. Indiquez le résultat souhaité ou utilisez directement une commande.

| Votre besoin | Comment commencer |
| --- | --- |
| Clarifier une idée avant de la confier à un agent | `$dev prompt` ou `$dev p` retrouve le [PROMPTEUR](references/prompteur.md). |
| Obtenir une réponse ou confier une tâche ponctuelle | Demandez un **chat libre**. Il reste hors du pilote et des campagnes. |
| Travailler sur un projet personnel | `$dev perso <sujet>` demande où travailler si plusieurs hôtes répondent. Voir [la configuration et le choix de l’hôte](references/perso.md). |
| Vérifier les règles de votre organisation | `$dev organisation` indique la révision du poste et celle de chaque atelier configuré. Voir [la diffusion signée](references/autorite.md). |
| Retrouver les arbitrages en attente | `$dev decisions` rappelle les options, leurs conséquences et la portée du GO. |
| Suivre plusieurs travaux | [`$dev point`](references/point.md) réunit campagnes, cadrages et DEV indépendants. `$dev tableau` ouvre la vue interactive. |

**Pour essayer le tableau sans installation**, téléchargez et décompressez [la branche principale](https://github.com/pahessemann/WorkFlowOpenCodex/archive/refs/heads/main.zip), puis ouvrez `assets/accueil/demo.html` dans votre navigateur. Les neuf vues utilisent des données fictives, hors ligne. Dans *Décisions*, sélectionnez une option pour voir ce que sa validation autorise.

### 4.11.0 · Conduite adaptative des travaux

Le pilote adapte le cadrage au risque, calcule les dépendances et refuse les clôtures prématurées. Une petite correction reste dans son fil. Avec Node.js 24 et les mesures activées, `$dev stats` distingue activité et attentes. Voir [les commandes et les réglages](references/conduite411.md).

### 4.10.0 · Préparer une demande avec le PROMPTEUR

Ouvrez **04 Prompts** ou utilisez `$dev p` dans ACCUEIL. Décrivez le résultat souhaité avec vos mots. Le [PROMPTEUR](references/prompteur.md) précise les points ambigus, prépare un texte adapté à son destinataire et vous le soumet avant transmission.

Par exemple, « Je veux exporter les données du tableau, mais je ne sais pas comment le demander » peut devenir une demande de cadrage qui précise les colonnes attendues, les droits à respecter et la manière de vérifier le résultat.

- Retrouvez vos brouillons avec `$dev p point` et préparez un sujet personnel avec `$dev p perso`.
- Validez la version, le rôle et la destination avant un envoi. Un accusé confirme la compréhension de la demande. L’exécution demande son propre accord.
- Si Codex exige votre accord dans le fil émetteur, ouvrez ce fil et confirmez-y l’envoi. En cas de doute, vérifiez le dernier échange avant de recommencer.

### 4.9.5 · Respect des archives de Codex

Les fils archivés quittent le suivi, les compteurs et les demandes de décision, même avec `--tout`. Un fil désarchivé redevient éligible au relevé suivant. Une campagne conserve ses propres arrêts. [Consulter le guide](references/point.md)

### Fonctions disponibles

- **[Profils et ACCUEIL](references/accueil460.md)** — Chaque fil garde son [profil](references/profils.md). Si une réponse se perd, ACCUEIL peut retrouver le reçu d’ouverture et le fil correspondant sans créer de doublon.
- **[Ateliers](references/ateliers.md)** — `$dev init-atelier` guide le diagnostic de la première machine. `$dev ajout-atelier` vérifie les liaisons avec les autres. `$dev ateliers` permet ensuite de suivre leur état.
- **[Continuité](references/continuite.md)** — Les ateliers configurés peuvent se coordonner sans le poste. Une reprise exige un mandat valide. `$dev sauvegardes` permet d’examiner les [points de reprise](references/sauvegardes.md) avant toute restauration.

L’installation du socle ne démarre aucun service. Avant d’activer les [neuf vues en direct](references/interface460.md), les ouvertures de fils ou la coordination distante, vérifiez les comptes isolés, les connecteurs et les droits sur vos machines. Suivez les [contrôles sur copies](references/recette460.md). Sans confirmation du service de destination, une ouverture reste en préparation.

## Ce que vous installez et ce que vous personnalisez

**GitHub fournit le socle commun. Votre organisation définit ses propres règles en privé.** Deux documents Markdown expliquent aux agents comment travailler ensemble et ce qu’ils sont autorisés à faire chez vous.

| Document | Question à laquelle il répond | Où le trouver |
| --- | --- | --- |
| [`WORKFLOW.md`](WORKFLOW.md) | Comment cadrer un besoin, répartir le travail, vérifier le résultat et reprendre une mission ? | Dans ce dépôt, puis dans chaque installation. |
| `ORGANISATION.md` | Qui peut donner le GO ? Quels outils et environnements utiliser ? Quelles opérations exigent une validation distincte ? | Dans le dossier du skill installé. L’agent vous aide à le créer ou à reprendre un profil privé autorisé. |

Deux fichiers complètent ces règles à des niveaux différents.

- **Sur chaque machine**, `poste.local.json` indique les chemins, les modèles et les ressources disponibles. Le dépôt fournit [un exemple à adapter](poste.local.exemple.json).
- **Dans chaque projet**, `PROJECT.md` décrit l’application, sa branche cible, ses commandes de test et les effets d’une fusion. Voir [le raccordement d’un projet](references/projet.md).

### Exemple · qui autorise une livraison ?

Le socle demande de vérifier le mandat avant de livrer. Une équipe peut écrire dans son profil privé « Le responsable de version doit approuver chaque livraison en production ». Le projet précise si une fusion déclenche automatiquement cette livraison. Dans ce cas, l’agent vérifie que le GO couvre les deux opérations avant de fusionner.

**Une connexion configurée ne donne aucune autorisation.** Si une règle manque ou si deux consignes se contredisent, l’agent suspend l’action concernée et poursuit les travaux indépendants autorisés.

## Installer avec un agent

Prévoyez **Codex et Node.js 20 ou plus récent** sur la machine. Git sert à travailler sur les dépôts. L’agent peut récupérer la [version stable 4.14.2](https://github.com/pahessemann/WorkFlowOpenCodex/tree/main). La branche de référence est `main`.

Pour configurer une organisation, copiez cette consigne dans un chat privé autorisé à lire ses règles.

```text
Installe WorkFlowOpenCodex depuis https://github.com/pahessemann/WorkFlowOpenCodex
(branche main, vérifier la version 4.14.2 dans SKILL.md) dans ~/.agents/skills/dev/. Suis la procédure du README.

Vérifie d’abord si le poste possède déjà un profil ORGANISATION.md.
Conserve les fichiers privés et les réglages existants.
Si le profil manque, propose de reprendre celui de mon équipe ou aide-moi
à en créer un, une question à la fois. Fais-moi valider le texte avant de l’installer.
Configure le poste avec moi, puis reformule une règle pour vérifier sa lecture.
Limite-toi à l’installation. Ne lance aucune campagne et ne publie rien.
```

### Parcours de l’agent

1. **Inspecter avant de copier.** Résoudre le dossier personnel de l’hôte et chercher le skill existant. Si le dossier existe, suivre d’abord les [précautions de mise à jour](#mise-à-jour-et-restauration). Préserver `ORGANISATION.md` octet pour octet. Si le fichier est vide ou illisible, signaler le problème et conserver l’original.
2. **Installer le socle.** Décompresser la version publique à part. Copier ses fichiers communs dans `~/.agents/skills/dev/`, avec `SKILL.md` à la racine. Garder l’installation privée séparée du dépôt public de travail.
3. **Choisir le profil.** Si le profil est déjà installé, passer à la vérification. Sinon, proposer une copie autorisée de la même organisation et vérifier que ses règles conviennent. À défaut, aborder les [questions de configuration](#décisions-à-couvrir-pour-le-profil) une par une.
4. **Faire valider le texte.** Présenter les adaptations et les réponses encore « à préciser ». Après validation explicite, préparer un fichier Markdown UTF-8 dans un emplacement privé. Garder les secrets, jetons et identifiants de connexion hors du texte, des échanges et des preuves.
5. **Installer le profil validé.** Depuis la racine du skill installé, exécuter la commande ci-dessous avec le chemin du fichier validé. Le script préserve tout profil déjà présent, même si un autre agent vient de le créer.
6. **Vérifier sur chaque hôte.** Lire les deux documents avec la commande de contrôle. En session privée, reformuler une règle concrète et la comparer au texte validé. Corriger tout écart avant d’engager l’action concernée.

```sh
# Une seule fois, si le profil est absent
node scripts/organisation.mjs installer "<chemin du fichier validé>"

# Contrôle en session privée, car cette commande affiche aussi le profil
node scripts/organisation.mjs lire
```

Restreindre l’accès au dossier aux personnes autorisées. Le [fichier d’exclusion Git](.gitignore) couvre `ORGANISATION.md` et `poste.local.json`. Conserver hors publication les profils réels, les configurations locales, les registres et les preuves internes.

**Organisation unique.** Gardez le profil professionnel en dehors du dépôt. Pour plusieurs machines, préparez [la diffusion signée](references/autorite.md) depuis le poste et vérifiez les accusés de chaque atelier. Après une mise à jour, [renouvelez les fils d’usage](references/usages.md) si le poste est configuré.

### Décisions à couvrir pour le profil

| Sujet | Questions à poser |
| --- | --- |
| Responsabilités | Qui valide le périmètre et les exceptions ? Où consigner le GO ? |
| Outils | Où suivre les tâches, les décisions et les preuves ? Quels accès sont disponibles ? |
| Machines | Où piloter, exécuter et tester ? Que faire si un hôte devient indisponible ? |
| Environnements | Quelles cibles existent ? Quelles données et opérations sont permises sur chacune ? |
| Validations | Quels tests et quelles preuves conditionnent une fusion ou une livraison ? |
| Actions réservées | Quelles opérations sont interdites ou soumises à un accord distinct ? Qui peut autoriser un retour arrière ? |

### Vérifier les accès utiles

Le manifeste [`SKILL.md`](SKILL.md) déclare `dev-orchestrator`. [La configuration de l’agent](agents/openai.yaml) désactive l’invocation implicite. Pour activer le raccourci dans les espaces concernés, ajouter cette consigne aux instructions locales en adaptant le chemin si nécessaire.

> Dans les chats rattachés à ce workflow, une commande qui commence par `$dev` demande de lire `~/.agents/skills/dev/SKILL.md` et de suivre la référence de la commande. Respecter le workflow déclaré par le dossier. Une conversation libre reste libre.

Sur chaque machine, vérifier `poste.local.json` ou le créer à partir de [l’exemple](poste.local.exemple.json). Vérifier les chemins, modèles et droits d’exécution. Tester les connexions nécessaires par des lectures ciblées. Une mission peut exister hors campagne et sans Linear.

| Fonction utilisée | Prérequis correspondant |
| --- | --- |
| Suivi intégré des issues et des jalons | Accès au projet Linear concerné |
| Archivage des bilans dans Obsidian | Coffre de notes configuré et accessible |
| Pilotage distant | SSH et app-server Codex sur l’hôte d’exécution |
| Livraison automatisée | Déployeur compatible et configuré pour l’application et la cible |

### Raccorder un premier projet

1. Demander explicitement `$dev projet mon-app` en remplaçant `mon-app` par le nom du projet.
2. Vérifier le chemin du dépôt dans `poste.local.json`, puis les commandes et les effets de la fusion dans `PROJECT.md`.
3. Demander `$dev aide` pour retrouver une commande ou `$dev point` pour consulter les campagnes suivies.

## Comment s’organise le travail ?

### À quel chat s’adresser ?

| Chat | Quand l’utiliser |
| --- | --- |
| 🏠 **ACCUEIL** | Ouvrir un chat libre ou un chat `$dev` avec le bon rôle. [Accéder à ACCUEIL](references/aide.md#ouvrir-depuis-accueil) avec `$dev accueil`. |
| ❓ **AIDE** | Poser une question sur le fonctionnement ou les commandes avec `$dev aide`. |
| 🟣 **CADRE** | Définir le résultat attendu, les critères et les limites. Le cadreur principal suit le projet et rassemble les conclusions des spécialistes. |
| 🟢 **AUTO** | Suivre une campagne. L’orchestrateur organise les missions, suit les dépendances et vérifie les résultats. |
| 🔵 **DEV** | Réaliser une tâche précise et transmettre les preuves à l’orchestrateur. |

Le [cadrage](WORKFLOW.md#choisir-la-profondeur-du-cadrage) dépend des risques et des inconnues. Une correction de libellé peut tenir en un échange. Une seule tâche d’export peut demander des choix successifs sur les droits, les filtres et le format du fichier.

À chaque [demande de décision](WORKFLOW.md#décisions-et-rappels), CADRE rappelle les acquis et présente les options, leurs conséquences et sa recommandation. **Choisir une option fixe le plan. Donner le GO autorise uniquement les opérations annoncées sur les cibles indiquées.**

## Quelle commande utiliser ?

**Ouvrir un cadreur.** Pour démarrer chaque cadrage dans un fil neuf, ajoutez la ligne `cadreur_neuf_par_defaut: true` dans votre `ORGANISATION.md`. Sans cette ligne, le lanceur peut retrouver un chat existant. Vous pouvez toujours demander un nouveau fil ou désigner le fil à rouvrir. Une ouverture conserve le responsable du projet. [Détails du lanceur](references/lanceur.md#ouvrir-un-cadreur).

| Votre besoin | À saisir dans le chat Codex |
| --- | --- |
| Explorer une idée | `$dev discuter <projet> <sujet>` |
| Préparer une issue simple avec des critères vérifiables | `$dev cadrage-court <sujet>` |
| Cadrer une évolution, même si elle tient en une seule grosse tâche | `$dev cadrage <sujet>` |
| Confier une issue déjà prête à un développeur | `$dev issue <ID>` |
| Voir ce qui avance et ce qui bloque | `$dev point` |
| Garder une vue d’ensemble ouverte | [`$dev tableau`](references/tableau.md) |
| Reprendre le travail dans un nouveau chat | [`$dev clear`](WORKFLOW.md#reprendre-un-chat) |

## Exemple · ajouter un export CSV

Vous voulez permettre à un client de télécharger les résultats de sa recherche. Le cadreur vous demande si l’export doit contenir la page affichée ou tous les résultats filtrés. Vous choisissez tous les résultats filtrés.

1. **Cadrer** avec `$dev cadrage Export CSV des résultats filtrés`. Le cadreur précise les droits et les critères de recette. Après autorisation de publier, ces critères rejoignent les issues dans Linear.
2. **Préparer** avec `$dev campagne composer export-csv mon-app DEV-101 DEV-102`. Les deux issues de cet exemple concernent la route API et le bouton. La commande les réunit dans un brouillon. Une campagne peut aussi regrouper des jalons, chacun composé de plusieurs issues.
3. **Lancer** avec `$dev campagne lancer export-csv auto` après validation du mandat. Le bouton peut être préparé pendant le développement de la route. Le test du téléchargement dépend des deux.
4. **Suivre** avec `$dev point export-csv`. Le rapport indique les travaux en cours, les blocages et les décisions qui vous reviennent.

### Quand peut-on dire que c’est fini ?

La revue vérifie le changement de code et ses risques. La recette vérifie le résultat pour l’utilisateur. Ici, on télécharge le CSV avec un filtre actif et on vérifie que le fichier contient les deux commandes attendues et exclut la troisième.

Une issue fusionnée a rejoint la branche cible. Une livraison rend une version disponible sur un environnement précis. Le bilan distingue ce qui a été fusionné, livré et vérifié. La campagne peut être close quand les issues sont terminées ou que les exceptions ont été explicitement mises de côté.

## Où retrouver le travail ?

Le [pilote](references/coordination.md) conserve les sujets, les décisions et leurs révisions, les responsables et la progression. Chaque mission reçoit une fiche avec le contexte utile, les preuves disponibles et la prochaine action. Les analyses détaillées restent dans leurs fichiers sources.

Si une décision évolue, le cadreur identifie les missions à réexaminer. Les travaux indépendants continuent. Une demande reste ouverte jusqu’à ce que son résultat soit vérifié et intégré. Vous gardez la main sur le transfert de vos conversations interactives.

Selon les outils retenus par votre équipe, Linear suit les critères et les dépendances, Git conserve les révisions testées et Obsidian accueille les bilans. Avec une passerelle Windows et un hôte distant, les travaux autorisés sur cet hôte peuvent continuer quand le poste est éteint.

## Les skills du workflow

Le dépôt contient le skill `$dev`. Les outils complémentaires ci-dessous s’installent séparément selon vos besoins.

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

## Installer Hairline pour les travaux UI

Sur chaque hôte de prototypage ou de réalisation UI, cloner [le dépôt Hairline](https://github.com/lucasmarkes/hairline) hors des dossiers de skills, puis lancer le script depuis un dossier de travail extérieur à ces répertoires. Remplacer le chemin du script par celui de l’installation.

```sh
git clone https://github.com/lucasmarkes/hairline hairline-source
node "<chemin du workflow>/scripts/installer-hairline.mjs" hairline-source
```

Le script lit les objets Git de la révision `034f4bf9902c6adcf3cf39d82f85e6010cb4e094`, installe ensemble `hairline-create` et `hairline-adopt` dans `~/.agents/skills` et désactive leur invocation implicite. Une seconde exécution vérifie les fichiers. Si une copie diffère, la sauvegarder hors des dossiers de skills et vérifier les différences avant son remplacement. Dans un nouveau chat, le rôle appelle le skill retenu par son nom. La dépendance applicative se décide lors de la [réalisation UI](references/ui-realisation.md).

## Mise à jour et restauration

Pour passer de la 4.5.1 à la 4.6.0, répétez la [migration](references/migration460.md) et le retour arrière sur des copies avant toute modification des registres actifs.

**Avant toute mise à jour**, inventorier récursivement sur chaque hôte les `SKILL.md` qui déclarent `name: dev-orchestrator` dans les racines de découverte, y compris dans les sous-dossiers cachés, renommés ou imbriqués dans le skill installé. Sauvegarder la copie à remplacer dans un dossier privé hors de ces racines et hors des zones nettoyées. Vérifier la sauvegarde en la relisant et en comparant la liste des chemins et les empreintes SHA-256 avec la source. Conserver cette sauvegarde indépendamment de toute archive de migration.

**Pendant la mise à jour**, comparer les fichiers communs et signaler les modifications locales en conflit avant de les remplacer. Conserver `ORGANISATION.md`, `poste.local.json` et les registres en service. Éviter les copies en miroir qui effacent la destination.

Pour archiver d’anciennes copies dans la corbeille gérée par le pilote, utiliser le sous-dossier réservé `archives-skills/`. Vérifier avant le déplacement que le nettoyeur en service l’exclut, ou établir une protection persistante sur le système de fichiers si une ancienne version tourne encore. Comparer à nouveau noms et empreintes après déplacement. Après installation ou restauration, refaire cet inventaire récursif sur chaque hôte et vérifier qu’un seul manifeste déclare ce nom, au chemin prévu. Pour revenir en arrière, restaurer les fichiers communs depuis la sauvegarde vérifiée en préservant le profil, la configuration et les registres en service.

**Mise à jour de plusieurs hôtes.** Vérifier les versions et les adaptations locales avant de rétablir les échanges. En cas de coupure ou de versions incompatibles, suspendre les échanges et les nouvelles prises en charge concernés. Si nécessaire, restaurer chaque installation depuis sa propre sauvegarde. Conserver séparément les journaux récents et vérifier les missions et leurs responsables avant de reprendre. Une campagne active adopte les nouvelles règles au prochain point stable, sans issue en `preflight`, `en_cours`, `revue` ou `recette`. Contrôler le réveil suivant.

# Conduire un travail avec `$dev`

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

**ACCUEIL · 4.11.1**

Pour une nouvelle demande de travail dans ACCUEIL, le profil professionnel est le choix par défaut. Une demande de cadreur en langage courant suffit. Sans indication personnelle, ouvrir le cadreur professionnel sans demander « pro ou perso ? », même si le dépôt reste à identifier. Le nom seul ne prouve aucun rattachement. Réserver le parcours personnel à une demande personnelle explicite ou à un contexte personnel vérifié. Un chat libre reste hors workflow. Conserver le profil des fils existants. Si des indications se contredisent, suspendre et poser une seule question ciblée. Ne jamais changer de profil après un refus.

Exemple, « J’ai besoin d’un cadreur pour deux correctifs sur le portail » ouvre un cadreur professionnel. « Mon projet » ne signifie pas « projet personnel ». Le cadreur peut identifier le dépôt ensuite, avant toute modification.

Un poste pilote une organisation. ARCHI valide ses règles et les ateliers en reçoivent une copie en lecture seule. La commande `$dev organisation` permet de repérer une divergence et de consulter la dernière révision. [Guide](references/autorite.md)

Après une mise à jour, les nouveaux fils ACCUEIL, AIDE et RELAIS confirment leur rôle et leur version. Les anciens fils sont archivés après vérification. [Guide](references/usages.md)

Depuis ACCUEIL, `$dev perso --hote local <sujet>` ou `$dev perso --hote atelier <sujet>` ouvre un espace isolé. Le projet crée ses propres documents. Un hôte indisponible suspend la demande. [Guide](references/perso.md)

## Espace de travail et autorité

Sélectionner le profil avant la lecture des données privées. Conserver ce rattachement pendant toute la vie du fil. Pour changer, ouvrir un autre fil sans réutiliser l’historique. Un fil personnel travaille directement ou propose de fractionner un travail complexe. Aucun outil, journal, document ou service de l’organisation n’est consulté ni modifié depuis ce fil.

ACCUEIL présente les interventions autorisées par chaque profil. Le choix, son GO limité et sa réception par le responsable sont trois faits distincts. Un cadreur neuf ne remplace jamais le propriétaire d’une mission. Au réveil, relire la décision, le propriétaire, le mandat et la preuve de tout effet incertain. Suspendre les effets si l’autorité est incertaine. Consulter le [guide des commandes et des limites](references/accueil460.md).

Une issue décrit un résultat vérifiable. Une campagne coordonne une ou plusieurs issues qui contribuent au même résultat. Le mandat fixe ce que les agents peuvent décider pour ce travail. Chaque organisation précise ses propres règles dans le fichier privé `ORGANISATION.md` de son installation.

## Ouvrir un chat ou obtenir de l’aide

Dans `00 Accueil`, `$dev aide` retrouve [❓ AIDE](references/aide.md#poser-une-question-dans-aide), qui explique le workflow en français. Pour une ouverture, AIDE vous indique `$dev accueil`. Cette commande retrouve [🏠 ACCUEIL](references/aide.md#ouvrir-depuis-accueil), le chat historique. Demandez-y « ouvre un chat libre pour… » pour démarrer la tâche dans une conversation locale, sans projet par défaut ou dans le projet indiqué. Le lien vers le nouveau chat arrive après confirmation de sa création. Cette conversation applique les règles du poste et du dossier choisi et reste hors du suivi des campagnes.

Une commande explicite comme `$dev cadrage catalogue` suit le [lanceur de rôles](references/lanceur.md). Les consultations comme `$dev point` restent dans ACCUEIL. Une commande citée en exemple ne déclenche aucune action.

## Cadrer et obtenir le GO

Décrire qui utilisera le résultat, dans quelle situation et comment cette personne pourra le vérifier. Pour un export CSV, un critère pourrait être « avec un filtre actif, le fichier contient les deux commandes visibles et exclut la troisième ». Relever aussi l’état initial, les données nécessaires et les cas qui demandent un arbitrage.

Délimiter les dépôts, les issues, les environnements, les effets permis et les actions réservées. Identifier qui peut autoriser quoi à partir du profil. Consigner chaque décision sur le support convenu. Un choix de conception n’autorise ni publication ni exécution. Le GO couvre le résultat et les opérations énumérées. Une fusion qui déclenche une livraison exige que ses deux effets soient couverts.

Le suivi commence par un rattachement explicite au workflow ou par un lien de campagne existant. Avant de proposer un rangement, une action Linear ou de publier un état, vérifier ce lien dans le registre. Un autre workflow peut employer les mêmes titres de chats.

### Choisir la profondeur du cadrage

CADRE évalue les risques, les inconnues, les dépendances et le volume de contexte. Le nombre d’issues ne fixe ni la profondeur du cadrage ni le nombre de chats. Si le résultat et sa vérification sont clairs et les risques maîtrisés, préparer directement le brouillon. Regrouper les demandes simples par thème quand elles partagent les mêmes critères.

Pour un sujet complexe, conserver une synthèse du projet et décomposer le sujet en questions vérifiables. Donner à chacune un repère stable et un état. Traiter d’abord celle dont dépendent les autres. Si une nouvelle difficulté apparaît, approfondir cette branche autant que nécessaire, puis reporter la conclusion dans le sujet parent. À chaque transition, rappeler les acquis utiles, situer la progression et annoncer la suite. Garder les autres sujets consultables, y compris les choix reportés.

- **Correction courte.** Renommer « Télécharger » en « Exporter » sur trois écrans. Vérifier les trois libellés et la conservation des actions. Une seule revue des libellés suffit, même avec trois issues.
- **Une issue complexe.** Pour un export filtré, distinguer 1. périmètre, 2. droits et 3. format. En étudiant les droits, on découvre que certains champs sont masqués. Garder l’issue et ajouter le sous-sujet 2.1 sous « 2. Droits ». « Le filtre est acquis (1). Nous vérifions les colonnes masquées (2.1) avant de fixer le format (3). » Une fois 2.1 tranché, reprendre 2, puis 3.

### Coordonner le projet et la campagne

Pour une demande de cadreur, appliquer le [choix du profil](references/lanceur.md#ouvrir-un-cadreur). Distinguer « reprendre un sujet » et « rouvrir ce chat ». L’ouverture d’un fil neuf laisse l’attribution des missions intacte.

Un seul **CADRE principal par projet** garde la synthèse, rapproche les conclusions et présente un seul arbitrage à la fois. Les spécialistes temporaires peuvent enquêter en parallèle dans les limites de leur mission. Ils rendent leurs conclusions et leurs preuves à CADRE. **AUTO** (ou SUP en mode supervisé) coordonne une campagne et poursuit les travaux indépendants pendant une attente. Une mission peut exister sans campagne et sans Linear.

Pour une demande de travail reçue dans le mauvais chat du workflow, retrouver le responsable par identifiant et utiliser le [relais du pilote](references/coordination.md), y compris entre hôtes. Transmettre la demande avec son identifiant et les limites du mandat. Le demandeur vérifie le résultat avant de [confirmer son intégration](references/etats.md#états-dune-demande-de-coordination). Ne pas exécuter la même action dans le chat d’origine. Respecter les restrictions des chats de lecture et d’aide.

## Avancer avec les dépendances

Le pilote distingue la composition d’un brouillon et le lancement. Avant de lancer, consulter les registres, vérifier le mandat et rattacher le travail à un seul orchestrateur. Chaque issue garde son objet, sa branche ou son espace de travail et ses preuves. Rendre explicite le résultat dont dépend une autre issue, par exemple la disponibilité d’un fichier de test. Sérialiser deux changements incompatibles sur le même fichier.

Dans le mandat validé, choisir une méthode proportionnée, noter une décision qui engage la suite et poursuivre les tâches indépendantes. Pour déléguer, transmettre le critère à vérifier, les fichiers utiles, les dépendances et la portée des autorisations. L’agent délégué lit la politique sur son propre hôte. Si elle manque ou contredit celle du mandat, il signale le point précis avant l’action concernée.

### Prendre une mission

1. **Contexte commun.** Vérifier auprès du pilote les identifiants du projet, de la campagne éventuelle, du sujet et de la mission, le responsable et la révision. Lire le mandat et les restrictions du rôle et de l’hôte.
2. **Fiche ciblée.** Donner l’objectif global, la position dans le plan, les acquis applicables avec leurs révisions, l’action et le résultat attendus, les limites, dépendances, critères et références. Sur 80 décisions dont quatre s’appliquent, charger ces quatre décisions.
3. **Sources consultables.** Laisser accessibles le reste des décisions, les schémas, analyses et preuves sur leurs supports autorisés. Avant de valider, écrire, publier ou déléguer, revérifier la révision, le responsable et le mandat. Suspendre les effets incompatibles et actualiser la fiche si une décision a changé.

### Suivre les décisions

Le registre du pilote fait foi pour les états, les responsables, les révisions et les dépendances. Relier chaque décision aux sujets et missions concernés. En cas de contradiction, exposer l’ancien choix et les effets du changement avant application. Après confirmation, conserver la décision remplacée, sa motivation, les alternatives et leurs conséquences. Réexaminer uniquement les travaux qui en dépendent.

Si un autre rédacteur a avancé la révision, relire et rapprocher les modifications avant de réessayer. Ne jamais écraser une décision concurrente. Afficher la révision sur chaque vue Markdown générée. Après une interruption, reconstruire les vues manquantes ou divergentes depuis le registre et les sources référencées. Signaler toute ambiguïté de sens et préserver les analyses humaines et les preuves dans leurs fichiers d’origine.

### Choisir où exécuter une tâche

Vérifier les outils et les droits du chat qui recevra le travail. Une requête HTTP peut suffire à lire une ressource. Une page qui exécute du JavaScript peut demander un navigateur sans interface. Si une personne doit saisir un code, résoudre un CAPTCHA ou choisir dans une fenêtre, démarrer directement dans un chat interactif sur le poste autorisé par le profil.

Pour un agent de la passerelle, `passerelle.delai_max_min` donne la durée par défaut en minutes. Avec `--delai`, indiquer la durée d’exécution en secondes. Une tâche déjà déposée garde sa durée explicite lors de la reprise. Avec `--attendre`, indiquer combien de secondes le demandeur attend le résultat. Si cette attente expire, conserver l’identifiant et consulter `poste resultat <tâche>`. Si l’agent est interrompu, le superviseur produit un `retour.md` récupérable dès l’interruption ou à la reprise. Il préserve les preuves déjà déposées et indique celles qui manquent.

## Obtenir une décision

Quand une action dépasse le mandat, qu’une validation manque ou qu’un environnement est indisponible, suspendre l’action concernée. Expliquer l’effet attendu, le choix proposé, qui peut agir et ce qui peut continuer. À la reprise, rattacher la décision au sujet et, le cas échéant, à l’issue. Vérifier que la révision, la cible et les effets prévus correspondent toujours au mandat.

Pour une décision prise hors campagne, utiliser `pilote.mjs decision hors-campagne <référence> "<décision>"`. La référence permet de retrouver la décision dans le journal privé de l’hôte.

### Décisions et rappels

Dans tous les rôles, la première demande et **chaque relance** doivent permettre de répondre à partir du dernier message seul. Appliquer cette règle aussi après une délégation, une interruption ou une reprise. Un rappel accompagne la prochaine demande de décision, sans déclencher de notification périodique.

1. Commencer par le nombre de décisions ouvertes et de validations attendues. Rappeler l’objectif en une phrase et les choix déjà actés qui influencent la suite. Expliquer ce qui reste bloqué et ce qui peut avancer.
2. Présenter un seul arbitrage à la fois, en langage courant, avec son numéro stable. Indiquer où retrouver les autres sujets sans demander de les trancher en parallèle. Redonner **toutes les options réelles** avec leurs lettres, un intitulé explicite et les conséquences concrètes de chacune. Recommander une option et dire pourquoi, en fonction des priorités convenues. Signaler les incompatibilités entre choix.
3. Distinguer les choix du **GO**. Préciser les opérations, les objets et la cible couverts par la validation, y compris les changements de statut. Proposer une réponse courte, par exemple `2B · GO`. Le lecteur peut aussi répondre en toutes lettres. Placer les détails techniques et les preuves après les décisions.
4. Après une réponse partielle, acter ce qui est clair et garder les points ouverts avec leurs numéros et lettres d’origine. Reprendre le choix en cours ou, en cas de report, annoncer le suivant. Un choix seul ne vaut pas GO. Un GO seul ne complète pas une réponse manquante. Respecter les autorisations déjà accordées et poursuivre le travail indépendant.
5. Avant un rappel, vérifier la dernière proposition, les réponses, le mandat et les sources autorisées. Si une option manque, la rechercher. Si elle reste inconnue, préciser ce qui manque et demander seulement l’information nécessaire. Ne jamais inventer une option ou réaffecter un ancien code. Si les effets changent, expliquer la différence avant de demander une nouvelle décision sur le changement.

**Exemple après trois jours.** Une décision et une validation restent ouvertes. Vous avez choisi le CSV (1A). Le fichier sera lu par une équipe francophone.

**2. Quel séparateur utiliser ?**

- **2A — Virgule.** L’import existant fonctionne directement. L’équipe doit choisir le séparateur dans son tableur.
- **2B — Point-virgule.** Le tableur de l’équipe ouvre les colonnes directement. Il faut ajuster l’import existant.

Je recommande **2A** pour préserver l’import quotidien. Le **GO** autorise la mise à jour du brouillon d’export et de ses critères de test. Vous pouvez répondre `2A · GO`.

Réserver les trois lignes à un geste isolé sans arbitrage ou à une question ciblée sur un souci. Indiquer « Problème — », « Solution proposée — » puis la ligne d’état avec le geste précis après « Toi : » ou « rien » si un agent s’en charge. Pour `$dev point`, restituer le rapport intégral du pilote. En campagne, joindre le [rappel à l’arrêt humain](references/blocages.md#rappeler-un-choix-en-campagne). En mode privé, transmettre les détails directement dans le chat autorisé et conserver des libellés neutres dans le suivi.

## Faire la recette et rendre le résultat

Jouer le parcours convenu sur la révision et dans l’environnement autorisés. Conserver le scénario, la commande ou le geste effectué, le résultat observé et les limites, sans donnée sensible. Dans l’exemple du CSV, ouvrir le fichier téléchargé et comparer ses lignes aux commandes attendues. Une suite de tests réussie et un export réellement téléchargé répondent à deux questions différentes.

Distinguer ce qui est développé, revu, fusionné, livré et vérifié sur la cible. Après une livraison autorisée, vérifier la version servie. À la clôture, relier chaque critère à sa preuve ou à l’exception acceptée et libérer les ressources utilisées selon la politique applicable.

## Reprendre un chat

Retrouver le responsable et la dernière activité dans le registre. Compléter la [fiche de mission](#prendre-une-mission) avec les fichiers modifiés, les preuves, les essais infructueux, la dernière action vérifiée, le blocage éventuel et la prochaine action. Vérifier ces éléments même sans historique de conversation. Garder les références privées sur leur support autorisé.

Avec une mesure fiable de l’occupation du contexte, consolider les acquis à 50 %, préparer la fiche à 70 % et organiser la reprise au prochain point stable à partir de 85 %. Sans mesure fiable, s’appuyer sur le volume estimé et les jalons, sans annoncer de pourcentage. Seuls les agents d’exécution peuvent être renouvelés automatiquement. Pour un chat interactif, proposer la reprise et laisser la personne qui le conduit choisir le moment.

Avec `$dev clear`, le remplaçant reçoit la fiche et attend. Vérifier sa réception, transférer le suivi dans le registre, vérifier qu’un seul chat peut poursuivre, puis archiver le précédent. Si une étape échoue, reprendre au dernier état vérifié. Une campagne déjà active se poursuit depuis son chat enregistré.

Le réveil, le ménage et le transfert appliquent le [même contrôle](references/coordination.md). Suivre les [seuils de surveillance](references/blocages.md#vérifier-une-demande-sans-réponse). Un délai seul ne prouve jamais l’arrêt. Tant qu’un ancien agent peut agir, ne lancer aucune seconde exécution. Après arrêt confirmé, vérifier l’attribution exclusive au successeur avant de reprendre au dernier point vérifié. Écarter les effets tardifs de l’ancien agent.

Pour un chat lancé avec `--prive`, le contexte détaillé reste dans le chat. Le registre et ses vues affichent des libellés neutres pour le titre, l’objet et les textes libres, y compris si l’application fournit un titre ou un dernier message. Après le transfert, vérifier l’identité du remplaçant, son rôle, son état et la conservation du mode privé. Avant de revenir à une version qui ignore ce mode, suspendre le suivi des chats privés.

Les commandes et leurs contrats figurent dans [l’entrée du skill](SKILL.md). Le [parcours d’installation](README.md#installer-avec-un-agent) permet de configurer les décisions propres à une équipe.

## Illustrer un mécanisme

CADRE décrit ce que la personne doit comprendre. Si une figure interactive aide à le montrer, PROTO essaie le catalogue Hairline et confronte le résultat au thème et aux critères du projet. Pour une figure retenue, DEV suit la [réalisation UI](references/ui-realisation.md) et TEST vérifie le parcours au clavier et sur écran tactile. Pour une tâche sans besoin d’illustration, poursuivre sans charger ces skills ni ajouter de paquet.

## 🪄 PROMPTEUR · 4.10.0

$dev prompt ou $dev p retrouve le principal de 04 Prompts. $dev p point retrouve les brouillons, $dev p perso prépare un sujet isolé. ACCUEIL propose ce rôle pour clarifier une intention. Une demande directe de CADRE ouvre toujours un fil neuf. Le GO de transmission reste limité à la version et au destinataire présentés. Voir references/prompteur.md.

## Conduite des travaux · 4.11.0

Pour un nouveau travail confié au workflow, CADRE choisit le parcours. Lire [conduite](references/conduite411.md) selon le besoin. La réponse ou la petite correction autorisée reste dans le même fil avec son contrôle direct. Ne créer aucune formalité pour elle. Pour une mission suivie, vérifier le mandat et les effets indirects avant chaque action engageante. AUTO applique le plan aux travaux prêts. Au troisième échec, suspendre les nouveaux essais et faire examiner la cause par CADRE. Une installation requiert un mandat distinct si elle dépasse la préparation. Confirmer le résultat sur chaque cible avant de clore.

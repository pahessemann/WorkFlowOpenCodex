# Changelog du socle public

## 4.14.2 — Arborescence des CADRE et DEV

Dans Codex sur le poste, le principal porte une couronne. Les spécialistes et les DEV rattachés sont groupés par branches. Les indépendants restent distincts. Le réveil conserve ces repères lors des changements d’état. Après une modification de la composition des équipes, suivre le [classement du poste](references/coordination.md#classement-sur-le-poste).

## 4.14.1 — Alerte sur les demandes non distribuées

Le contrôle et le point détectent une demande en retard même si le réveil ne passe pas. Le réveil prévient le responsable d’un blocage technique sans relancer le travail. La prise en charge est distincte de la réception. Le [guide de coordination](references/coordination.md) décrit les analyses en lecture seule, la correction avant envoi et le contrôle des transmissions incertaines.

## 4.14.0 — Équipes DEV et délégation vérifiée

Le CADRE examine le code en lecture seule et confie chaque modification applicative à un DEV dédié. Le DEV délègue à un spécialiste, vérifie les preuves et intègre. Une correction simple mobilise un seul exécutant. Le suivi des équipes est disponible avec $dev point equipes.

Les fils existants adoptent les règles à leur prochain point stable. Le [guide des équipes](references/equipes414.md) précise les conditions d’isolation, de raccordement du contrôleur et de vérification des reçus. Une installation seule ne modifie pas les permissions des dépôts existants.

## 4.13.0 — Actualisation des DEV et CADRE dans leur fil

Au prochain tour autorisé, relire la version locale et conserver les décisions, questions, mandats et travaux. Le pilote rapproche les accusés du tour terminé. Le point distingue confirmations, reports et anomalies. Les cinq chats d’usage gardent leur renouvellement séparé.

## 4.12.0 — Coordination des cadrages par projet

Détection des sujets concurrents, reçus de mission, arbitrage des ressources et suivi dans ACCUEIL et le point. Un seul cadrage reste direct. Le contrôle des opérations exige une autorité et des mandats configurés. Voir [le guide](references/projet412.md).

## 4.11.1 — Profil professionnel par défaut dans ACCUEIL

Une demande de cadreur ouvre directement le parcours professionnel. Le personnel explicite, les chats libres et les profils déjà liés restent isolés. ACCUEIL demande une précision en cas de contradiction ou de plusieurs destinations réelles.

## 4.11.0 — Conduite adaptative des travaux

Le cadreur ajuste la profondeur du travail au besoin. Une correction locale reste dans le même fil. Pour les projets suivis, le pilote planifie les travaux compatibles, vérifie le mandat et contrôle les preuves avant la clôture. Trois échecs métier déclenchent un diagnostic.

Les mesures locales sont facultatives. La commande `$dev stats` distingue activité et attentes. Les recommandations restent silencieuses pendant les trente premiers jours. La configuration peut séparer les preuves et les mesures du registre.

Consulter [le guide de conduite](references/conduite411.md) pour les prérequis, les commandes et les limites.

## 4.10.0 — PROMPTEUR

- Formulation progressive, bibliothèque, apprentissage supervisé, reprise et transmission vérifiée.
- Vue des prompts par profil, migration des sections et renouvellement des cinq canaux d’usage.

## 4.9.5 — Respect des archives de Codex

Les fils archivés quittent le suivi, les compteurs et les demandes de décision, même avec `--tout`. Un fil désarchivé redevient éligible au relevé suivant. Une campagne conserve ses propres arrêts. [Guide](references/point.md)

## 4.9.4 — Synchronisation du catalogue Codex

Un atelier Linux configuré peut comparer le catalogue au serveur. La reprise du service attend que tous les fils soient au repos et que le propriétaire de la connexion soit vérifié. [Guide](references/modeles.md)

## 4.9.3 — Routage des modèles OpenCodex

Les exemples et la reprise de fil passent à Opus 5.6, Sonnet 5.6 et Astra 6.3. Les références historiques et le fournisseur sont conservés. [Guide](references/modeles.md)

## 4.9.2 — Suivi des sections Codex

Le point utilise les sections Campagnes, Développement et Cadrage. `$dev point --tout` élargit la vue aux dossiers hors suivi. Une exécution hors section reste signalée. [Guide](references/point.md)

## 4.9.1 — Rapport de suivi plus lisible

Les actions à prendre apparaissent en tête du point. Les états anciens sont à reconfirmer. Le rapport sépare les blocages actifs des dépendances en attente. [Guide](references/point.md)

## 4.9.0 — Point global sur les travaux

`$dev point` réunit les campagnes, les cadrages et les développements indépendants du poste et de l’atelier. Les décisions et blocages sont regroupés par travail. [Guide](references/point.md)

## 4.8.0 — Choix de l’hôte personnel

Depuis ACCUEIL, `$dev perso --hote local <sujet>` ou `$dev perso --hote atelier <sujet>` ouvre un espace isolé. Le projet crée ses propres documents. Un hôte indisponible suspend la demande. [Guide](references/perso.md)

## 4.7.1 — Renouvellement des chats d’usage

Après une mise à jour, les nouveaux fils ACCUEIL, AIDE et RELAIS confirment leur rôle et leur version. Les anciens fils sont archivés après vérification. [Guide](references/usages.md)

## 4.7.0 — Organisation unique et diffusion signée

Un poste pilote une organisation. ARCHI valide ses règles et les ateliers en reçoivent une copie en lecture seule. La commande `$dev organisation` permet de repérer une divergence et de consulter la dernière révision. [Guide](references/autorite.md)

## 4.6.0 — Profils, ateliers et décisions dans ACCUEIL — 17/12/2026

- Chaque fil reste lié à son profil. `$dev perso` ouvre un espace personnel isolé avec un cadrage adapté à la demande.
- ACCUEIL rassemble les interventions et les décisions selon les droits du profil. Les reçus persistants permettent de retrouver une ouverture après une interruption sans la relancer.
- Le tableau propose neuf vues et une démonstration autonome hors ligne. Le choix d’une option et le GO d’exécution restent distincts.
- Les ateliers vérifient leurs identités et leurs liaisons par défis signés. La coordination vérifie les mandats avant une reprise.
- Les sauvegardes incrémentales permettent de comparer les points de reprise et de préparer une restauration contrôlée.
- Avant activation, vérifier les services locaux et répéter la [migration et le retour en 4.5.1](references/migration460.md) sur des copies.

## 4.5.1 — Ouverture des cadreurs — 17/12/2026

- `--nouveau` crée un fil CADRE distinct, même pour une demande identique. Le profil peut activer cette règle par défaut.
- `--garder <chat>` retrouve le fil demandé. Le responsable du dossier et les contrôles des déblocages automatiques restent en place.

## 4.5.0 — Cadrage progressif et continuité du contexte — 15/12/2026

Le cadrage s’adapte à la complexité, même pour une seule tâche. Le responsable de cadrage garde la vision globale et présente un arbitrage à la fois. Les missions ciblées disposent d’un historique des décisions, de vues Markdown et d’une fiche de reprise. Le pilote suit les échanges jusqu’à intégration, contrôle les révisions et protège les chats interactifs et les transferts. Voir [le parcours](WORKFLOW.md) et [la coordination](references/coordination.md).

## 4.4.0 — Décisions et rappels — 15/12/2026

Chaque rôle reprend les options ouvertes, leurs effets et sa recommandation avant les détails techniques. Les numéros restent stables après une réponse partielle. Le GO couvre les opérations indiquées. Le pilote conserve le rappel complet dans le point et la ligne d’état reste courte. [Exemple de décision](WORKFLOW.md#décisions-et-rappels)

## 4.3.0 — Figures interactives Hairline — 14/12/2026

PROTO peut choisir une figure du catalogue, créer une figure originale ou adapter un SVG fourni. Le projet consommateur décide de la dépendance. La recette couvre le thème, la lecture au repos, le clavier, le tactile et le mouvement réduit. [Parcours de prototype](references/prototype.md).

## 4.2.0 — Deux chats dans 00 Accueil — 11/12/2026

`$dev accueil` retrouve 🏠 ACCUEIL, le chat historique renommé sur son identifiant. À ses côtés, `$dev aide` retrouve ❓ AIDE, un chat distinct qui répond en français aux questions d’usage et indique ACCUEIL pour les ouvertures. ACCUEIL relaie les commandes explicites. Sur demande, il ouvre un chat libre local et rend son lien après vérification. Le sujet du chat libre reste hors du suivi du pilote. [Parcours et migration](references/aide.md).

## 4.1.0 — périmètre des chats et retours du poste — 11/12/2026

Le suivi, le ménage et les actions liées à Linear exigent un rattachement explicite ou un lien de campagne existant. L’invocation implicite du skill est désactivée. À la réinstallation, sauvegarder hors des racines de skills et vérifier qu’une seule copie est active.

La passerelle distingue le délai de l’agent et l’attente du demandeur. Après interruption, un retour récupérable inventorie les preuves. Une intervention humaine se prépare dans un chat interactif. Le mode `--prive` conserve un suivi technique au lancement, au réveil et après `$dev clear`. Les décisions hors campagne ont leur journal privé.

## 4.0.0 — version stable — 11/12/2026

La version testée avec le socle commun et le profil privé devient la version 4. Les travaux des anciennes branches sont réunis sur la branche principale. Le comportement des campagnes et le parcours d’installation restent ceux du socle validé.

## 3.7.0 — socle commun et politique d’organisation — 11/12/2026

`WORKFLOW.md` décrit le mandat, la recette et la reprise. Le README guide la rédaction ou la reprise d’une politique privée. Le skill charge le socle et le profil de l’hôte à chaque ouverture et reprise. Une réinstallation préserve le fichier existant.

Le [journal des choix de conception](references/decisions-workflow.md) conserve les repères P1 à P20. Les entrées antérieures retracent les comportements de chaque version. Les règles en vigueur dans une installation figurent dans son `ORGANISATION.md`.

## 3.6.7 — le lancement d’une campagne ouvre son chat d’orchestration — 03/12/2026

`pilote.mjs campagne lancer` passe la campagne en cours puis ouvre aussitôt son chat d’orchestration s’il n’existe pas, sans jamais en créer un second. Depuis le poste, la commande est jouée sur l’hôte d’exécution. Si l’ouverture échoue, la réponse donne la commande `chat` à relancer.

## 3.6.6 — garde mémoire et file lourde obligatoire — 03/12/2026

Sous `admission.garde_ram_admission_gio`, le pilote diffère toute admission et le réveil ne relance plus les orchestrateurs. Même en mode autonome et hors campagne, chaque commande lourde (compilation ou tests .NET, build, test ou typecheck d’un dépôt entier, Storybook, navigateur de recette) passe par `pilote.mjs lourde`, qui attend une place libre et assez de mémoire.

## 3.6.5 — chats développeur de l’humain et des campagnes — 03/12/2026

Un chat `DEV` ouvert par une campagne porte la pastille 🤖 ; celui que l’humain lance avec `$dev issue` garde 🔵. Le réveil et le ménage conservent la pastille lorsqu’ils mettent à jour un titre.

## 3.5.0-test — page du tableau de bord refondue — 27/11/2026

En-tête avec état global, compteurs et fraîcheur ; deux colonnes avec panneau d'actions sur écran large, tout empilé dans un panneau étroit ; chats regroupés et filtrés ; confirmations inline et toasts ; thème et densité mémorisés ; maquette à données fictives sur `/maquette.html`. Serveur et API inchangés.

## 3.4.0-test — actions du tableau de bord — 27/11/2026

Boutons du tableau de bord sous jeton de session : pause et reprise d'une campagne, relance d'un chat, création du chat d'une campagne, lancement d'un chat de travail avec fiche, GO de livraison sur l'empreinte du plan présenté, décision globale, compte du fournisseur, ménage. Chaque bouton joue une commande existante du pilote sur le bon hôte et rend son refus tel quel ; journal des actions.

## 3.3.0-test — tableau de bord local — 27/11/2026

`scripts/tableau.mjs` sert sur `127.0.0.1` une page en lecture seule (point des campagnes, lignes d'état, chats ouverts des deux hôtes), rafraîchie toutes les 60 s, avec cache et derniers chiffres conservés quand l'hôte distant est injoignable. `pilote.mjs tableau servir|url|arret` ; tâche planifiée à l'ouverture de session ; le chat d'aiguillage ouvre la page dans le navigateur intégré de l'application. Les actions viendront en 3.4.

## 3.2.0-test — GO unique et fusions autonomes — 26/11/2026

Le mandat peut couvrir à la fois le lancement et les fusions après vérification. Le pilote distingue fusion ordinaire et fusion qui déclenche un déploiement.

## 3.1.0-test — une campagne, un chat autonome — 25/11/2026

En mode autonome, une campagne est un seul chat qui gère toute la campagne ; un chat développeur ne traite qu'une issue. Le workflow ne sert qu'à l'affichage : le réveil n'admet plus d'issues et ne lance plus de cadreurs pour ces campagnes, et il ne relance pas un chat qui attend l'humain.

## 3.0.2-test — déplacer des issues entre campagnes — 25/11/2026

`campagne deplacer` déplace des issues précises, y compris celles d'une milestone, vers une autre campagne, avec la trace des transferts.

## 3.0.1-test — réveil borné — 25/11/2026

Le réveil admet les issues éligibles dans un processus borné dans le temps ; une issue arrêtée n'est jamais admise automatiquement.

## Essai autonome — reprises cohérentes — 24/11/2026

Le réveil et la reprise après pause transmettent désormais la même consigne d’exécution.

## Essai autonome — clarification API — 24/11/2026

La fiche de travail distingue les contraintes d’API du projet et le mandat de la campagne.

## Essai — branche workflow-autonome — 24/11/2026

Premiers essais du routage proportionné et du suivi des campagnes autonomes avec les intégrations Linear et Obsidian.

## 2.23 — 24/11/2026

Passerelle : sortie sans tampon, preuves partielles conservées et diagnostic avant redépôt après échec d'environnement. Recette : preuves équivalentes réutilisables après vérification, revue indépendante et suite finale conservées.

## 2.22 — 23/11/2026

Projets livrés par l'humain lui-même : les agents s'arrêtent à la fusion ; livraison, GO et exécutant de livraison sont refusés pour ces projets. 104 évaluations, 93 tests.

## 2.21.2 — 23/11/2026

Les actions attendues de l'humain s'affichent une par ligne, sous « À toi » en gras. 104 évaluations, 92 tests.

## 2.21.1 — 23/11/2026

Bloc d'état plus lisible : l'action attendue de l'humain en clair dans la dernière ligne, plus de doublon entre « Toi » et « Bloquée », issues arrêtées affichées « en attente », recopie sans bloc de code. 104 évaluations, 92 tests.

## 2.21 — 23/11/2026

Une revue favorable inscrite suffit pour démarrer les issues qui en dépendent, sans attendre la recette (`pilote.mjs revue`). 104 évaluations, 91 tests.

## 2.20.3 — 23/11/2026

Une fiche qui cite du code n'est plus classée « livrable » au démarrage, et `ouvrir --nature code|livrable` corrige une issue déjà admise. 104 évaluations, 90 tests.

## 2.20.2 — 23/11/2026

Le point sépare les blocages qui attendent l'humain de ceux que les agents règlent seuls. 104 évaluations, 89 tests.

## 2.20.1 — 23/11/2026

Temps restant du point : seul le travail des agents est chiffré, les issues au poste sont affichées « en attente du poste », et le total ne grimpe plus avec l'horloge. 104 évaluations, 88 tests.

## 2.20 — 23/11/2026

Plusieurs comptes Anthropic : bascule horaire sur celui qui se réinitialise le plus tôt, fenêtre à consommer qui reprend les campagnes mises en pause par économie, comptes affichés dans le point ; la reprise d'une campagne relance son orchestrateur. 104 évaluations, 87 tests.

## 2.19.2 — 23/11/2026

`fournisseur` et `abonnement` connus du lanceur, commandes directes exécutées par le lanceur, test de couverture des commandes documentées. 104 évaluations, 84 tests.

## 2.19.1 — 23/11/2026

Le lanceur accepte une commande de chat (`discute`, `cadrage`, `prototype`…) sans le mot `lancer`. 104 évaluations, 83 tests.

## 2.19 — 23/11/2026

Mains du poste : tout chat de l'hôte d'exécution fait jouer une commande sur le poste, ou sur un serveur que seul le poste joint, sans passer par l'humain (`poste demander`, résultat rendu dans le même tour) ; écoute permanente du poste quand il est connecté. 104 évaluations, 82 tests.

## 2.18.1 — 23/11/2026

Alias `$dev discute` et `$dev discussion` ; sans projet, une discussion générale sur les projets en cours ; le chat d'aiguillage nomme la commande. 102 évaluations, 81 tests.

## 2.18 — 23/11/2026

`$dev discuter <projet> [sujet]` : un nouveau chat de discussion `💬 PROJET` à chaque appel, en lecture seule, qui charge le contexte du projet et confie au lanceur toute action demandée ; rangé après 24 h sans activité. 102 évaluations, 81 tests.

## 2.17 — 23/11/2026

Modes de fournisseur `$dev fournisseur claude|mixte|gpt|auto` (tout Claude, revues et tests chez OpenAI, tout GPT, ou bascule selon l'abonnement), cadreurs sur Fable 5.1, relevé horaire de l'abonnement dans `$dev point`, orchestrateurs plus légers (100 k) et garde de boucle avant cadreur. 100 évaluations, 80 tests.

## 2.16 — 23/11/2026

La passerelle du poste range automatiquement les chats du workflow terminés ou inactifs du poste, jamais les chats libres. 97 évaluations, 79 tests.

## 2.15.3 — 23/11/2026

Archivage automatique des chats : fin reconnue par la clôture de l'issue liée, par 48 h d'inactivité (hors attente de décision), et campagne close sans chat de bilan rangée après 24 h. 97 évaluations, 78 tests.

## 2.15.2 — 22/11/2026

Construction de contrôle sur l'environnement de test par l'exécutant de l'hôte (versions, plan, apply, status ; sans migration). Le bloc d'état ne renvoie à l'humain que les refus de l'exécutant faute de mandat. 97 évaluations, 77 tests.

## 2.15.1 — 22/11/2026

Correctif de l'exécutant de l'hôte (non publié dans le socle) ; version alignée. 97 évaluations, 77 tests.

## 2.15 — 22/11/2026

Nouvelle demande possible à l'exécutant de l'hôte : construction de contrôle sur l'environnement de test, limitée à cet environnement et sans migration. 97 évaluations, 77 tests.

## 2.14.1 — 22/11/2026

La consigne de livraison tient compte du mandat de l’exécutant configuré. 97 évaluations, 76 tests.

## 2.14 — 22/11/2026

Nettoyage automatique du disque du VPS par le réveil : fichiers temporaires de plus de 24 h sans processus, corbeille purgée après 48 h, worktrees d'issues closes propres et poussés déplacés dans la corbeille. Activation explicite seulement (`nettoyage.actif`). Le point des campagnes affiche le disque libre. 97 évaluations, 76 tests.

## 2.13.1 — 22/11/2026

Correctif de calcul : le temps restant du point des campagnes repose sur le débit réel (24 dernières heures, ou depuis la première admission), sinon sur la durée médiane divisée par le parallélisme mesuré, avec un plancher de chaîne de dépendances. Il ne dépend plus du nombre d'agents au travail à l'instant du point. 97 évaluations, 75 tests.

## 2.13 — 22/11/2026

Modèles des sous-agents : le routeur relève un fallback absent par un modèle proche, prend Astra à l'escalade quand Fable n'est pas disponible, et relaie vers les modèles OpenAI (Sol, Astra) quand un modèle Anthropic et son fallback sont refusés. La consigne des orchestrateurs impose le nom de catalogue pour lancer un sous-agent. 97 évaluations, 74 tests.

## 2.12.1 — 22/11/2026

Correctif d'affichage : dans le bloc d'état, une issue au plafond des échecs d'environnement n'est plus attribuée à l'humain quand un arrêt confié aux agents est posé, comme dans le point des campagnes. 97 évaluations, 73 tests.

## 2.12 — 22/11/2026

Passerelle poste : relèves parallèles. Quand la relève principale est occupée, jusqu'à deux voies supplémentaires prennent d'autres tests Windows si la RAM libre et le CPU le permettent ; seule la relève principale règle l'imprimante et la veille. 97 évaluations, 73 tests.

## 2.11.2 — 21/11/2026

Correctif d’affichage : une issue fusionnée qui attend sa recette reste visible dans le bloc d’état (rubrique des agents, « à recetter »). 97 évaluations, 72 tests.

## 2.11.1 — 21/11/2026

Correctif : la règle de clôture après fusion vérifie la tête réelle du travail (worktree de l’issue), et non plus seulement la branche distante, qui pouvait être restée à son point de départ et passer pour fusionnée. 97 évaluations, 72 tests.

## 2.11 — 21/11/2026

`pilote.mjs executant demander|etat` : une campagne dépose une demande d’action réservée à l’humain (installation root, commandes du serveur de déploiement, livraison sous mandat), traitée par un exécutant installé sur l’hôte et propre à chaque installation (non publié). Le bloc d’état montre ces demandes, et un refus remonte dans « ce que tu dois faire ». Le réveil relance les orchestrateurs dont des issues admises ne bougent plus, et signale le poste éteint. 97 évaluations, 71 tests.

## 2.10 — 21/11/2026

État de campagne lisible d’un coup d’œil : le script rend un bloc d’une ligne par rubrique (l’action attendue en premier, puis agents, poste Windows, attentes, issues à venir, bloquées) et une ligne d’état courte ; les orchestrateurs les recopient à l’identique, et `$dev point` affiche le même bloc. 97 évaluations, 70 tests.

## 2.9.1 — 21/11/2026

Correctif : quand le reste d’une campagne attend ses dépendances, la ligne d’état affiche l’action attendue (⏸) au lieu d’un message générique. 97 évaluations, 69 tests.

## 2.9 — 21/11/2026

Plus d’attente sans travail. Une issue qui attend une décision, le poste ou l’environnement libère sa place d’admission (le total ouvert reste borné). Une issue ne peut attendre une décision qu’après la conclusion d’un cadreur de déblocage, sauf motif réservé déclaré (`--reserve`). Le réveil lance lui-même les cadreurs quand une campagne n’a pas bougé depuis deux heures. La ligne d’état nomme la décision attendue. 97 évaluations, 69 tests.

## 2.8.5 — 21/11/2026

Correctif : `pilote.mjs badge` accepte les options nommées et refuse un badge incomplet au lieu d’afficher « undefined » ; `pilote.mjs decision` refuse un appel sans identifiant ou sans texte au lieu d’écrire une ligne vide au journal. La consigne des orchestrateurs donne la syntaxe exacte. 97 évaluations, 68 tests.

## 2.8.4 — 21/11/2026

Une issue de campagne ne peut plus être close tant que sa branche n’est pas fusionnée dans la branche principale de son dépôt : la commande répond « CLÔTURE SANS FUSION ». Une issue qui ne livre pas de code se clôt avec `--sans-fusion "<motif>"`, inscrit au journal. 97 évaluations, 67 tests.

## 2.8.3 — 21/11/2026

Le réveil relance toutes les 20 minutes un orchestrateur au repos tant qu’une admission est possible (place libre, CPU sous la garde, issue admissible). `ouvrir --dry-run` est un synonyme de `--a-blanc` ; un nom de campagne absent donne un message explicite. 97 évaluations, 66 tests.

## 2.8.2 — 21/11/2026

`$dev livrer` lance directement l’exécuteur de livraison, au premier plan, avec la progression affichée : la session intermédiaire, qui coupait les étapes longues au bout d’une dizaine de secondes, est supprimée. Le réveil relance un orchestrateur dès qu’une admission redevient possible (2.8.1). 97 évaluations, 65 tests.

## 2.8 — 21/11/2026

Chaîne critique raccourcie : admission empilée (une issue démarre sur la branche de sa dépendance dès la revue favorable, profondeur 3, clôture après la dépendance, désempilement automatique si elle échoue), chaîne critique et issues admissibles dans le contexte de l’orchestrateur, file des charges lourdes par priorité, poste Windows maintenu éveillé sur secteur tant que des tests l’attendent. 97 évaluations, 63 tests.

## 2.7 — 21/11/2026

Consommation réduite : Sonnet pour le développement et la revue de criticité standard (Opus en sensible et à l’escalade), relances des orchestrateurs seulement sur changement d’état (sinon une fois par heure), recréation des orchestrateurs à 150 k tokens, compression du contexte à 200 k. Campagnes plus rapides : `campagne scinder` (campagnes sœurs avec dépendances croisées et redirection des issues transférées), voie de recette dédiée (`campagne voie-recette`, `recettes`), tri des issues par nombre d’issues retenues. Versions 2.6.3 à 2.6.5 : cadreur de déblocage avant tout blocage, relances corrigées. 95 évaluations, 58 tests.

## 2.6.2 — 20/11/2026

Archivage automatique des chats terminés par le réveil du VPS, une heure après la fin (jamais l’accueil, l’architecte, une campagne en cours ni un chat actif). Commande `campagne ajouter` pour inscrire une issue dans une campagne en cours, avec son motif. Correctif 2.6.1 : un fichier JSON étranger dans le dossier des campagnes faisait planter le ménage. 93 évaluations, 53 tests.

## 2.6 — 20/11/2026

`$dev point` : le point des campagnes en un rendu fixe, en lecture seule (avancement, blocages et qui les débloque, actions de l’humain dédoublonnées et triées, ressources de l’hôte, temps restant en heures de travail des agents). Les orchestrateurs disent qui débloque chaque issue arrêtée (`statut --attend --quoi`, `arret`). Tests indépendants de la charge réelle de l’hôte. 91 évaluations, 49 tests.

## 2.5.4 — 20/11/2026

Passerelle poste : imprimante PDF basculée et restaurée automatiquement, plafond des échecs d’environnement, rendu d’un résultat produit à la main. Garde CPU à l’admission. ARCHI délègue toujours au lanceur. 86 évaluations, 46 tests.

## 2.5.3 — 20/11/2026

Plus de développements en parallèle par campagne ; plafond des charges lourdes de l’hôte inchangé, car c’est lui qui protège le CPU.

## 2.5.2 — 20/11/2026

Limites d’admission du VPS ajustées sur mesure : plus de développements en parallèle par campagne (la mémoire a de la marge), moins de charges lourdes simultanées sur l’hôte (le CPU est le facteur limitant).

## 2.5.1 — 20/11/2026

Première publication du socle commun, issu du workflow `$dev` v2.5.1 :

- contrat de campagne, GO unique, 3 motifs d'interruption, campagnes `AUTO` et `SUP` ;
- routeur de modèles proportionné et escalade en 3 essais ;
- chats identifiables (titre, carte d'identité, badge), registre, lanceur, `❓ AIDE`, `🏛 ARCHI`, ménage ;
- ligne d'état en fin de chaque réponse, calculée pour les campagnes, lue par le réveil ;
- passerelle poste Windows : file sur le VPS, relève automatique, retrait (`poste retirer`) ;
- livraison depuis le poste, plan figé, répétition à blanc ;
- limites d'admission lisibles et rappelées à chaque reprise ;
- 82 évaluations et 42 tests.

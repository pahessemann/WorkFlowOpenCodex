# Conduire un travail avec `$dev`

Une issue décrit un résultat vérifiable. Une campagne coordonne plusieurs issues qui contribuent au même résultat. Le mandat fixe ce que les agents peuvent décider pour ce travail. Chaque organisation précise ses propres règles dans le fichier privé `ORGANISATION.md` de son installation.

## Ouvrir un chat ou obtenir de l’aide

Dans `00 Accueil`, `$dev aide` retrouve [❓ AIDE](references/aide.md#poser-une-question-dans-aide), qui explique le workflow en français. Pour une ouverture, AIDE vous indique `$dev accueil`. Cette commande retrouve [🏠 ACCUEIL](references/aide.md#ouvrir-depuis-accueil), le chat historique. Demandez-y « ouvre un chat libre pour… » pour démarrer la tâche dans une conversation locale, sans projet par défaut ou dans le projet indiqué. Le lien vers le nouveau chat arrive après confirmation de sa création. Cette conversation applique les règles du poste et du dossier choisi et reste hors du suivi des campagnes.

Une commande explicite comme `$dev cadrage catalogue` suit le [lanceur de rôles](references/lanceur.md). Les consultations comme `$dev point` restent dans ACCUEIL. Une commande citée en exemple ne déclenche aucune action.

## Cadrer et obtenir le GO

Décrire qui utilisera le résultat, dans quelle situation et comment cette personne pourra le vérifier. Pour un export CSV, un critère pourrait être « avec un filtre actif, le fichier contient les deux commandes visibles et exclut la troisième ». Relever aussi l’état initial, les données nécessaires et les cas qui demandent un arbitrage.

Délimiter les dépôts, les issues, les environnements, les effets permis et les actions réservées. Identifier qui peut autoriser quoi à partir du profil. Présenter les questions ouvertes ensemble et conserver la décision au support convenu. Le GO couvre le résultat et les opérations énumérées. Une fusion qui déclenche une livraison exige que ses deux effets soient couverts.

Le suivi commence par un rattachement explicite au workflow ou par un lien de campagne existant. Avant de proposer un rangement, une action Linear ou de publier un état, vérifier ce lien dans le registre. Un autre workflow peut employer les mêmes titres de chats.

## Avancer avec les dépendances

Le pilote distingue la composition d’un brouillon et le lancement. Avant de lancer, consulter les registres, vérifier le mandat et rattacher le travail à un seul orchestrateur. Chaque issue garde son objet, sa branche ou son espace de travail et ses preuves. Rendre explicite le résultat dont dépend une autre issue, par exemple la disponibilité d’un fichier de test. Sérialiser deux changements incompatibles sur le même fichier.

Dans le mandat validé, choisir une méthode proportionnée, noter une décision qui engage la suite et poursuivre les tâches indépendantes. Pour déléguer, transmettre le critère à vérifier, les fichiers utiles, les dépendances et la portée des autorisations. L’agent délégué lit la politique sur son propre hôte. Si elle manque ou contredit celle du mandat, il signale le point précis avant l’action concernée.

### Choisir où exécuter une tâche

Vérifier les outils et les droits du chat qui recevra le travail. Une requête HTTP peut suffire à lire une ressource. Une page qui exécute du JavaScript peut demander un navigateur sans interface. Si une personne doit saisir un code, résoudre un CAPTCHA ou choisir dans une fenêtre, démarrer directement dans un chat interactif sur le poste autorisé par le profil.

Pour un agent de la passerelle, `passerelle.delai_max_min` donne la durée par défaut en minutes. Avec `--delai`, indiquer la durée d’exécution en secondes. Une tâche déjà déposée garde sa durée explicite lors de la reprise. Avec `--attendre`, indiquer combien de secondes le demandeur attend le résultat. Si cette attente expire, conserver l’identifiant et consulter `poste resultat <tâche>`. Si l’agent est interrompu, le superviseur produit un `retour.md` récupérable dès l’interruption ou à la reprise. Il préserve les preuves déjà déposées et indique celles qui manquent.

## Obtenir une décision

Quand une action dépasse le mandat, qu’une validation manque ou qu’un environnement est indisponible, suspendre l’action concernée. Expliquer l’effet attendu, le choix proposé, qui peut agir et ce qui peut continuer. À la reprise, rattacher la décision à l’issue et vérifier que la révision, la cible et les effets prévus correspondent toujours au mandat.

Pour une décision prise hors campagne, utiliser `pilote.mjs decision hors-campagne <référence> "<décision>"`. La référence permet de retrouver la décision dans le journal privé de l’hôte.

### Décisions et rappels

Dans tous les rôles, la première demande et **chaque relance** doivent permettre de répondre à partir du dernier message seul. Appliquer cette règle aussi après une délégation, une interruption ou une reprise. Un rappel accompagne la prochaine demande de décision, sans déclencher de notification périodique.

1. Commencer par le nombre de décisions ouvertes et de validations attendues. Rappeler l’objectif en une phrase et les choix déjà actés qui influencent la suite. Expliquer ce qui reste bloqué et ce qui peut avancer.
2. Poser chaque question en langage courant avec un numéro stable. Redonner **toutes les options réelles** avec leurs lettres, un intitulé explicite et les conséquences concrètes de chacune. Recommander une option et dire pourquoi, en fonction des priorités convenues. Signaler les incompatibilités entre choix.
3. Distinguer les choix du **GO**. Préciser les opérations, les objets et la cible couverts par la validation, y compris les changements de statut. Proposer une réponse courte, par exemple `1A · 2B · GO`. Le lecteur peut aussi répondre en toutes lettres. Placer les détails techniques et les preuves après les décisions.
4. Après une réponse partielle, acter ce qui est clair et reprendre seulement les points ouverts, avec leurs numéros et lettres d’origine. Un choix seul ne vaut pas GO. Un GO seul ne complète pas une réponse manquante. Respecter les autorisations déjà accordées et poursuivre le travail indépendant.
5. Avant un rappel, vérifier la dernière proposition, les réponses, le mandat et les sources autorisées. Si une option manque, la rechercher. Si elle reste inconnue, préciser ce qui manque et demander seulement l’information nécessaire. Ne jamais inventer une option ou réaffecter un ancien code. Si les effets changent, expliquer la différence avant de demander une nouvelle décision sur le changement.

**Exemple après trois jours.** Une décision et une validation restent ouvertes. Vous avez choisi le CSV (1A). Le fichier sera lu par une équipe francophone.

**2. Quel séparateur utiliser ?**

- **2A — Virgule.** L’import existant fonctionne directement. L’équipe doit choisir le séparateur dans son tableur.
- **2B — Point-virgule.** Le tableur de l’équipe ouvre les colonnes directement. Il faut ajuster l’import existant.

Je recommande **2A** pour préserver l’import quotidien. Le **GO** autorise la mise à jour du brouillon d’export et de ses critères de test. Vous pouvez répondre `2A · GO`.

Pour un geste isolé sans arbitrage ou une question ciblée sur un souci, garder le format court prévu par l’installation. Pour `$dev point`, restituer le rapport intégral du pilote. En campagne, joindre le [rappel à l’arrêt humain](references/blocages.md#rappeler-un-choix-en-campagne). En mode privé, transmettre les détails directement dans le chat autorisé et conserver des libellés neutres dans le suivi.

## Faire la recette et rendre le résultat

Jouer le parcours convenu sur la révision et dans l’environnement autorisés. Conserver le scénario, la commande ou le geste effectué, le résultat observé et les limites, sans donnée sensible. Dans l’exemple du CSV, ouvrir le fichier téléchargé et comparer ses lignes aux commandes attendues. Une suite de tests réussie et un export réellement téléchargé répondent à deux questions différentes.

Distinguer ce qui est développé, revu, fusionné, livré et vérifié sur la cible. Après une livraison autorisée, vérifier la version servie. À la clôture, relier chaque critère à sa preuve ou à l’exception acceptée et libérer les ressources utilisées selon la politique applicable.

## Reprendre un chat

Consulter le registre du pilote pour identifier le chat responsable et sa dernière activité. La fiche de reprise contient l’objectif, le mandat, l’état réel, les décisions, la révision, les preuves, le blocage éventuel et la prochaine action. Garder les références aux données privées sur leur support autorisé.

Avec `$dev clear`, le remplaçant reçoit la fiche et attend. Vérifier sa réception, transférer le suivi dans le registre, vérifier qu’un seul chat peut poursuivre, puis archiver le précédent. Si une étape échoue, reprendre au dernier état vérifié. Une campagne déjà active se poursuit depuis son chat enregistré.

Pour un chat lancé avec `--prive`, le contexte détaillé reste dans le chat. Le registre et ses vues affichent des libellés neutres pour le titre, l’objet et les textes libres, y compris si l’application fournit un titre ou un dernier message. Après le transfert, vérifier l’identité du remplaçant, son rôle, son état et la conservation du mode privé. Avant de revenir à une version qui ignore ce mode, suspendre le suivi des chats privés.

Les commandes et leurs contrats figurent dans [l’entrée du skill](SKILL.md). Le [parcours d’installation](README.md#installer-avec-un-agent) permet de configurer les décisions propres à une équipe.

## Illustrer un mécanisme

CADRE décrit ce que la personne doit comprendre. Si une figure interactive aide à le montrer, PROTO essaie le catalogue Hairline et confronte le résultat au thème et aux critères du projet. Pour une figure retenue, DEV suit la [réalisation UI](references/ui-realisation.md) et TEST vérifie le parcours au clavier et sur écran tactile. Pour une tâche sans besoin d’illustration, poursuivre sans charger ces skills ni ajouter de paquet.

# Tableau Accueil · 4.6.0

## Ouverture

Servir `assets/accueil/index.html` depuis le serveur local du tableau avec `?jeton=…`. Servir `app.css`, `app.js`, `modele.js` et `hairline.js` sous `/accueil/`, avec les types CSS et JavaScript usuels, sans cache. La page utilise les modules du navigateur, sans compilation. Le jeton disparaît de l’adresse et reste seulement en mémoire dans la page. Pour le renouveler, rouvrir le tableau depuis Accueil.

La démonstration `assets/accueil/demo.html` s’ouvre directement hors ligne. Ses données fictives, ses choix et ses incidents simulés restent dans cette page. Sa politique de sécurité interdit les connexions. Les deux pages incorporent ou chargent localement le moteur Hairline 0.5.1 de la maquette D13. La licence MIT et l’attribution sont conservées dans le moteur et la démonstration.

## Utilisation

La vue générale donne les totaux des listes visibles. Le filtre de profil limite la consultation. Les profils synthétiques ont leurs compteurs séparés, les profils confidentiels indiquent exclusivement le besoin d’intervention sous un libellé neutre. Un filtre ne change jamais l’identité de la session.

Décisions s’ouvre en Mixte. Sur un panneau étroit, ouvrir une ligne pour voir la fiche. Liste et Focus conservent le choix local lors des changements de disposition. Un clic sur une option prépare la réponse. Valider le choix seul et Choix + GO demandent deux confirmations distinctes selon l’action choisie. Annuler ou Échap ferme la confirmation sans envoi. Un GO exige une portée explicite. Le pilote reste responsable du mandat et des règles propres aux livraisons.

Les pages Campagnes, Agents, Ateliers, Projets, Sauvegardes, Profils et Historique présentent les objets reçus. Une fiche permet de suivre les liens disponibles. La répartition des places montre uniquement les places déclarées. Un aperçu de restauration ne modifie aucun fichier. Nouveau propose les seuls types de conversation autorisés. Un fil neuf reçoit uniquement son sujet. Voir le chat cible l’identifiant fourni pour la fiche.

Les figures répondent au pointeur et au toucher. Utiliser Tab puis Entrée sur les listes pour atteindre les mêmes objets. Le parcours animé est facultatif et disparaît en mouvement réduit. Le moteur D13 possède des gabarits fixes.

| Figure | Source exacte |
| --- | --- |
| hub et riffle | Huit agents visibles dans l’ordre reçu |
| cabinet | Douze places explicites, par atelier puis dans l’ordre de chaque liste, avec capacités concordantes |
| stack | Cinq points dans l’ordre reçu |
| rebuild | Huit étapes, racine puis deux enfants portant respectivement deux et trois feuilles, dans cet ordre |

Pour toute autre géométrie, consulter la liste complète. Les liens de dépendance proviennent de chaque étape. Une relation hors vue reste signalée sans exposer de détail supplémentaire.

## Contrat HTTP

`GET /api/accueil` et `POST /api/accueil/action` utilisent la même origine et l’en-tête `X-Jeton`. Aucun transfert vers une autre origine. Les réponses JSON ne doivent contenir que la projection autorisée, erreurs comprises. Le serveur vérifie la session, l’origine, la fraîcheur, le profil, les droits et la portée de chaque action. La révision globale doit changer pour toute modification utile, y compris les droits et la visibilité.

Un relevé contient `profil_id`, `revision` (texte ou entier), `date` ISO, `stale: false`, `droits` (actions autorisées) et huit tableaux, vides si nécessaire. Chaque objet porte un `id` texte unique dans sa collection. Les champs communs sont `titre`, `etat`, `profil_id` et éventuellement `droits` pour restreindre les droits globaux. Les objets des autres profils sont consultatifs.

| Collection | Champs utilisés selon disponibilité |
| --- | --- |
| decisions | revision, options avec id, titre et effet, conseil, pourquoi, acquis, portee, choix, go, chat_id, campagne_id |
| campagnes | objectif, projet_id, etapes avec id, titre, etat, terminee et dependances (identifiants) |
| agents | role, mission, atelier_id, campagne_id, projet_id, decision_id, chat_id |
| ateliers | capacite, cpu, memoire, pause, places avec id, agent_id et etat |
| projets | objectif |
| sauvegardes | date, detail, campagne_id |
| profils | visibilite parmi detaillee, synthetique et confidentielle, intervention, compteurs neutres agents, campagnes et decisions |
| historique | date, detail |

Le corps JSON de chaque action reprend `action`, `profil_id`, `revision`, `requete` (UUID unique) et les paramètres suivants.

| Action | Complément |
| --- | --- |
| choix, go | id de décision, decision_revision et choix (identifiant d’option) |
| chat | id du fil à rouvrir |
| libre, personnel, cadreur | sujet de 1 à 160 caractères après retrait des espaces externes |
| pause, reprendre | id d’atelier |
| apercu | id de sauvegarde |

La page relit le relevé avant l’envoi puis après la réponse. Elle attend HTTP 200, `ok: true`, `accuse: true` et l’écho de `requete`. Une conversation exige aussi `chat_id`, identique à la cible pour une réouverture. Le serveur assure l’ouverture. Un aperçu exige un texte `detail`. Avec `agent_confirme: false`, l’agent reste à confirmer dans l’historique. Une réponse incertaine suspend les actions jusqu’à vérification et réouverture. Le serveur doit aussi dédupliquer les requêtes et contrôler atomiquement les révisions.

Le tableau relit la source toutes les 15 secondes au premier plan. Chaque requête attend au plus 10 secondes. Le navigateur efface les fiches et les brouillons lorsque la page est masquée, à la perte de connexion, sur relevé invalide ou périmé. Seule la date du dernier relevé peut rester visible. Aucun envoi automatique après reconnexion.

## Vérification isolée

Lancer `node --test scripts/interface460.test.mjs` avec Node 20 ou ultérieur. Les tests s’exécutent en mémoire, sans dépendance, serveur, configuration locale ou pilote.

Pour la recette navigateur, intercepter les requêtes avec Playwright avant la navigation. Servir les fichiers locaux à une origine de boucle locale fictive et refuser toute autre origine. Répondre aux deux routes avec des objets témoins et compter les POST.

- T37 — Parcourir les neuf pages vides, chargées et nominales entre 320 et 1 440 px, dans les deux thèmes et densités. Contrôler largeur de page, fiches et lignes.
- T38 — Choisir une option, alterner les dispositions, rétrécir, revenir et annuler. Vérifier zéro POST et le maintien du choix si seule la date change.
- T39 — Comparer la légende de chaque figure à la fiche ouverte au pointeur, puis au toucher. Refaire en mouvement réduit et par les listes au clavier.
- T40 — Injecter 0, 1, 8 et 25 agents, des capacités variables et une étape à deux parents. Comparer les totaux et les relations aux objets visibles.
- T41 — Modifier les droits, la portée, la révision ou le profil entre affichage et confirmation. Simuler une coupure, un relevé périmé et un retour de page. Vérifier la disparition des détails et l’absence de renvoi.
- T42 — Parcourir la démonstration sans appel API. Dans le tableau connecté au témoin, vérifier les trois types de nouveau fil, le retour au bon identifiant, les doubles clics et le refus d’un accusé incohérent.

Cette recette vérifie le navigateur avec un service simulé. La vérification des effets durables, des identités et des accusés réels relève de la recette intégrée du pilote.

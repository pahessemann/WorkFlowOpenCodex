# ACCUEIL et pilote 4.6.0

Après une mise à jour, les nouveaux fils ACCUEIL, AIDE et RELAIS confirment leur rôle et leur version. Les anciens fils sont archivés après vérification. [Guide](usages.md)

Depuis ACCUEIL, `$dev perso --hote local <sujet>` ou `$dev perso --hote atelier <sujet>` ouvre un espace isolé. Le projet crée ses propres documents. Un hôte indisponible suspend la demande. [Guide](perso.md)

## Choisir une entrée

| Demande | Action du pilote | Limite |
|---|---|---|
| `$dev perso <sujet>` | Demander un fil neuf au profil personnel autorisé. | Transmettre la seule intention au service isolé. Ne jamais annoncer une ouverture sur la seule émission de la demande. |
| `$dev global` | Lire les interventions et les états autorisés. | Le plafond du profil et celui de chaque source s’appliquent avant affichage. |
| `$dev decisions` | Lire les arbitrages actifs avec options, conséquences et portée. | Retenir les repères donnés par le cadreur. Un GO de travail ne vaut jamais livraison. |
| `$dev tableau` | Ouvrir les [neuf vues](interface460.md) si le profil est géré ou si `accueil460` est configuré. | Accès local par jeton. L’ancienne page reste disponible sur les installations historiques sans activation. |
| `$dev point` | Obtenir le rapport intégral du pilote. | Conserver toutes ses rubriques et sa ligne d’état. |
| `$dev init-atelier`, `$dev ajout-atelier`, `$dev ateliers` | Suivre le [diagnostic des ateliers](ateliers.md). | Vérifier les droits et la preuve de retour avant admission. |
| `$dev sauvegardes`, `$dev sauvegarder maintenant`, `$dev restaurer` | Examiner les [points de reprise](sauvegardes.md). | La restauration réelle impose exclusion, aperçu, mandat et GO sur son empreinte. |

AIDE explique, ACCUEIL ouvre et oriente, ARCHI fait évoluer les règles. Garder les échanges ouverts dans le chat. La démo autonome utilise exclusivement des exemples.

## Brancher un profil en laboratoire

Configurer les [profils](profils.md) et contrôler les comptes, chemins, droits et journaux avant toute donnée réelle. Pour la destination personnelle, faire appeler `node scripts/pilote.mjs fil-destination --json-stdin` par son service dédié sur une session sans historique. Fournir l’intention du routeur sur l’entrée standard. Vérifier l’accusé et le rattachement au profil avant de donner le lien. L’absence de service laisse la demande en préparation.

Dans la configuration de test du profil, un exemple minimal pour lire et choisir sans GO est `"accueil460":{"visibilite":"detaillee","droits":["choix"]}`. Un profil géré hérite au maximum de sa propre visibilité. La source distante produit `global --source` et doit limiter sa réponse avant tout transfert. Les entrées `sources` portent un identifiant, un libellé neutre et un plafond `maximum`. Une source indisponible invalide la vue. La lecture distante ne donne aucun droit de mutation.

Le navigateur lit `GET /api/accueil` et utilise `POST /api/accueil/action` sur la même origine avec le jeton de session. Le chat passe le même objet à `accueil-action --json-stdin`. Renvoyer le profil, la révision, un identifiant de requête neuf, l’action, l’identifiant du choix et la révision de la décision. Le GO exige le droit `go` et un mandat `accueil460.mandats[dossier][arbitrage]` de type `travail` précisant la cible, la révision et la portée exacte. Après refus, relire. Après perte de liaison, consulter l’historique avant de réessayer. Distinguer l’enregistrement de la réponse et sa réception par le cadreur.

## Services privés

Un administrateur peut configurer `adaptateur460` avec `profil_id`, `fichier` absolu protégé en .cjs et `sha256` validé. Le module privé expose `ouvrir({profil_id,hote,etat})`. Ses méthodes sont celles de l’environnement de confiance. Restreindre le compte système, les accès aux ressources et la liaison. Conserver les secrets hors du dépôt, des arguments et des journaux. Ne jamais charger du code envoyé par un chat.

- `ouvrir`, `ouvrirTravail` et les méthodes de destination documentées dans le guide des profils gèrent les conversations. Un chat libre reste hors registre. L’ouverture personnelle demande un service séparé et ne transporte aucun contexte d’entreprise.
- `vueDistante` et `transmettre` contrôlent l’identité et les droits des deux extrémités. `ateliers` et `continuite` fournissent les contrôles d’admission, signatures et exécution. Le [guide de recette](recette460.md) décrit le défi signé, les votes de [continuité](continuite.md) par SSH et la sauvegarde distante.
- `affecter --json-stdin` réserve une place puis engage le mandat. Vérifier l’accusé de la cible avant `liberer-place --json-stdin`. Une réservation incertaine exige réconciliation. Aucun renvoi automatique d’un effet douteux.
- Activer `sauvegardes.actives` puis lancer une seule horloge `horloge-sauvegardes --service` par profil sous supervision. Contrôler le dernier point et les alertes. Le service `restauration(plan)` doit vérifier les droits et l’exclusion au moment d’écrire. Ne jamais le remplacer par une approbation constante.

## Retrouver un accusé d’ouverture

Pour `personnel`, `cadreur`, `libre` et `chat`, conserver la demande initiale côté appelant. Après une réponse perdue, renvoyer **la même demande** avec `relecture:true`, y compris sa révision initiale. Un doublon ordinaire reste refusé. La relecture vérifie les droits et la visibilité actuels, ainsi que l’accès au fil pour `chat`. Une nouvelle révision de la vue n’invalide pas le reçu. Le succès rend `{ok:true,accuse:true,requete,chat_id,rejeu:true}` sans rappeler l’ouverture.

Dans `actions-accueil`, le contrôleur publie avant l’effet une réservation `<clé>.json`, puis un reçu `<clé>.recu.json` lié au fil confirmé. La clé dérive de la requête. L’empreinte SHA-256 lie hôte, profil, action, requête, révision initiale et sujet exact ou identifiant. Aucun sujet n’est stocké en clair. Réserver au contrôleur les écritures sur ce dossier et ses parents. La publication atomique sans remplacement exige un système de fichiers local acceptant les liens physiques. Un témoin redirigé ou à plusieurs liens bloque la lecture.

Si seule la réservation liée existe, le connecteur privé `retrouverOuverture({hote,profil_id,action,requete})` consulte en lecture seule une preuve durable de la destination. Il doit rendre `{ok:true,verifie:true,hote,profil_id,action,requete,chat_id}` pour cette demande exacte. Pour `chat`, le fil doit être celui demandé. Pour `cadreur`, prévoir une corrélation durable avec la requête avant toute réconciliation. Le contrôleur seul publie le reçu. Si la preuve manque, diverge ou que le témoin est ancien et sans empreinte, suspendre sans renvoi. Ne jamais déduire le fil du titre ou du dernier fil créé.

## Limites de la recette

Utiliser la [répétition sur copies](migration460.md). Les répliques locales éprouvent les partitions simulées. Elles ne démontrent aucune tolérance à la perte de la machine. Une copie sur un second dossier ne prouve aucune indépendance physique. Ne pas activer en exploitation avant contrôle des comptes, du transport, de la restauration et de l’unicité du coordinateur.

## 🪄 PROMPTEUR · 4.10.0

$dev prompt ou $dev p retrouve le principal de 04 Prompts. $dev p point retrouve les brouillons, $dev p perso prépare un sujet isolé. ACCUEIL propose ce rôle pour clarifier une intention. Une demande directe de CADRE ouvre toujours un fil neuf. Le GO de transmission reste limité à la version et au destinataire présentés. Voir references/prompteur.md.

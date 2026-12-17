# Sauvegarder et restaurer un projet

Les commandes s'appliquent au profil actif. Vérifier le profil, le projet et les droits locaux avant tout appel. Le pilote reste responsable de l'exclusivité des écritures, des missions, de la portée du GO et du filtrage de ce qu'il transmet à une interface.

## Créer et retrouver un point

- `$dev sauvegarder maintenant --projet demo` prend un point immédiat.
- `$dev sauvegarder "Avant refonte" --projet demo` crée un point protégé. Le nom doit être unique dans ce projet.
- `$dev sauvegardes demo` liste les points retenus, leur âge réel en millisecondes, leurs sources et les alertes. Sans projet, la liste couvre le profil. Ajouter `--archives` pour voir aussi les anciens points.

Chaque point contient la référence de base Git et les trois versions autorisées de chaque chemin (base, index, travail). Une absence dans une version représente une suppression. Un renommage conserve les données des deux chemins. Les contenus binaires restent bruts après décompression. Les blocs identiques sont partagés entre les points du même projet et du même profil.

## Revenir à un état antérieur

1. Demander `$dev restaurer demo hier 14h30`. L'aperçu consulte le dernier point vérifié à cette heure ou avant. Il donne l'écart réel, les changements de l'index et du travail, les suppressions et l'empreinte du plan. Une date ISO avec décalage explicite évite toute ambiguïté lors des changements d'heure. « Hier » utilise l'heure locale du processus. Un identifiant exact ou un nom retrouve aussi un point archivé.
2. Ajouter `--essai` pour créer un nouveau dépôt isolé sans toucher au projet, même après perte de l'original. L'essai retourne le dossier et l'identifiant de l'arbre filtré de base. Dans ce dossier, utiliser `git diff --cached <arbre_base>`, `git diff` et `git ls-files --others`. Aucun historique, branche, accès distant ou effet externe n'est recréé. Pour abandonner, laisser l'essai de côté. Le module ne le purge jamais.
3. Pour limiter le retour, répéter `--fichier chemin/relatif` pour chaque fichier dès l'aperçu. Inclure les deux chemins d'un renommage. Sans cette option, le retour concerne tous les fichiers autorisés.
4. Après accord, le pilote reprend la même demande avec `--go <empreinte>`. Il doit fournir un contrôle de mandat à jour. Tout changement du point, du projet, de la sélection, du dernier point ou de l'état observé impose un nouvel aperçu. Une base Git différente exige une reconstruction isolée.
5. Le module crée et relit un point protégé avant écriture. Il conserve les originaux et l'ancien index sous `.git/reprise-*`, verrouille l'index et vérifie le résultat. Une erreur pendant la pose déclenche un retour aux originaux. Une panne de processus peut interrompre ce retour. Dans ce cas, suspendre les écrivains, vérifier la réserve, le verrou et le point préalable avant de reprendre. Le remplacement de plusieurs fichiers ne constitue pas une transaction atomique du système.

Relire les décisions, la fiche, les tests et la prochaine action comme éléments historiques. Réexaminer le propriétaire, le mandat, les autorisations, les effets externes et la dernière révision auprès de l'autorité actuelle. Une restauration ne réactive aucun GO, ne remet aucune mission et n'annule aucune opération de production.

## Contrat du pilote

Importer les fonctions synchrones de `scripts/sauvegardes.mjs`. Elles renvoient des objets sérialisables. Un refus lève une erreur avec `code = 2`. Un échec de capture avant un acte sensible doit suspendre cet acte.

- `commandeSauvegardes(cfg, argv, options = {})` attend le verbe en première position. Pour sauvegarder, préciser le projet dans la commande ou dans `options.projet` si la configuration en comporte plusieurs. Pour restaurer sur le projet, `options.verifierMandat(plan)` doit répondre strictement `true` sous exclusion des autres écrivains. Le pilote de confiance contrôle le profil, le projet, la cible, la sélection, les missions, l'identité, les droits et le GO délimité par l'empreinte. Une option reçue du client ne doit jamais fournir ce contrôle.
- `capturerEvenement(cfg, projet, evenement, options = {})` attend un type ou un objet avec `type`. Types immédiats admis — `decision`, `go`, `attribution`, `etape`, `sensible`, `reduction`, `fin`, `contrat`, `bilan`, `jalon`, `manuel`. Appeler avant une opération sensible ou une réduction de contexte. Les champs facultatifs sont `nom`, `mission`, `revision` entière, `terminee`, `fiche`, `decisions`, `tests` et `prochaine_action`. Utiliser des textes expurgés, ou des listes de textes pour les décisions et les tests. La mémoire est disponible dans `point.memoire`.
- `horlogeSauvegardes(cfg, projet, options = {})` effectue un contrôle. L'appeler régulièrement depuis une horloge dédiée, par exemple toutes les cinq secondes, hors réveil de coordination. Le premier passage établit la référence. Ensuite, attendre au moins 120 secondes depuis le dernier point vérifié, ou 30 secondes si `options.sensible` est vrai. Un passage sans changement renvoie `ignore: true` et l'âge du point. Fournir `options.memoire` à chaque passage pour suivre la fiche. Pour les essais, `options.maintenant` accepte un instant ISO ou des millisecondes depuis l'époque Unix.
- `retention(points, maintenant)` classe les résumés d'un projet. `politiqueDisque({ taux, libreC, libre, octets })` calcule le niveau pour un pourcentage d'utilisation et des volumes en octets.

## Stockage et seuils

Utiliser Node 20 ou plus récent et Git installé. Fournir `cfg.profil_id`, `cfg.etat` et `cfg.projets[projet].chemin` depuis une configuration locale de confiance. Les identifiants sont des slugs minuscules. Les dossiers absolus, privés, distincts et existants doivent être autorisés pour le profil. Le stockage est sous `sauvegardes/<profil>/<projet>` dans l'état et, si configuré, sous `cfg.sauvegardes.secondaire`. Le pilote doit vérifier les droits système et le montage avant l'appel. Le module n'établit aucune connexion.

Les fichiers temporaires exclusifs sont synchronisés et relus. Le manifeste ne devient visible qu'après contrôle SHA-256 des blocs et renommage final. La liste ignore les temporaires et écarte les points corrompus. Une restauration relit les blocs choisis. Le retour signale les sources valides et la perte potentielle sans copie indépendante. L'indépendance exige à la fois un volume distinct du dépôt et de l'état et une attestation explicite `cfg.sauvegardes.independance_verifiee = true` après contrôle de l'infrastructure. Si l'origine manque, cette distinction ne peut plus être revérifiée. La source secondaire reste identifiable. Une empreinte détecte une altération accidentelle. Protéger le stockage des écritures non autorisées.

| Âge | Sélection courante |
| --- | --- |
| Moins de 24 h | Tous les points |
| De 24 h à moins de 7 jours | Le plus récent par heure UTC |
| De 7 jours à moins de 30 jours | Le plus récent par jour UTC |
| De 30 jours à moins de 6 mois calendaires | Le plus récent par semaine commençant le lundi UTC |
| À partir de 6 mois | Les points protégés |

S'ajoutent à chaque période les points nommés, décisions, GO, contrats, bilans, jalons, fins de mission, points avant acte sensible ou restauration et le dernier point de chaque mission inachevée. Les archives restent consultables et restaurables. Ce classement ne libère aucun octet.

Le plus contraignant du taux du volume et du quota facultatif `cfg.sauvegardes.quota_octets` par profil et volume détermine l'admission. La déduplication et la compression sont permanentes. Dès 70 %, les nouveaux blocs passent à la compression maximale. Dès 85 %, limiter chaque écriture à 1 Mio et rechercher une autre destination. Le module tente systématiquement la destination secondaire configurée. Dès 95 %, refuser les écritures concernées. Sous Windows, moins de 2 Gio libres sur le lecteur système C suspend les écritures. Aucun gain de place n'est attribué à un déplacement sur le même volume.

## Limites et recette

Le dépôt doit avoir une base Git existante et son propre répertoire `.git`. Les worktrees à administration déportée, sous-modules, conflits, chemins ambigus, liens, jonctions et fichiers spéciaux sont refusés. Les modes Git ordinaires et exécutables sont conservés sans copier les droits système. Limite de 128 Mio de contenus distincts par point et par sortie Git. La capture relit le projet pour détecter les modifications concurrentes. Sérialiser les appels par projet.

N'utiliser que des dépôts approuvés et des sources autorisées. Les nouveaux fichiers suivent les exclusions Git. Les règles supplémentaires écartent notamment les caches, dépendances, fichiers de configuration privés, noms et contenus sensibles reconnus, y compris dans les versions indexées. Ces motifs ne garantissent pas la détection de données arbitraires. Séparer physiquement les données de production, habilitations, secrets et autres profils du projet. Les archives ne sont pas chiffrées par ce module.

Lancer `node --test scripts/sauvegardes.test.mjs` dans une copie de travail avec un dossier temporaire dédié. T19 à T24 utilisent des dépôts Git jetables. L'horloge, les pannes, la perte du support et les seuils sont simulés. Une preuve sur deux supports indépendants reste nécessaire avant d'autoriser une relève réelle.

# V4.11.0 · Lot 6/8 · Conservation des preuves

**Conception consolidée par délégation · Révision 1 · À implémenter après le GO de réalisation.** Une preuve doit rester lisible après la fermeture d'un chat ou le retrait d'un répertoire de travail. Le lot 5 établit ce qui a été vérifié. Le lot 6 conserve le strict nécessaire pour retrouver cette observation. Le lot 8 utilisera ce résultat à la clôture.

## Décision de départ — aucun fichier supplémentaire pour une tâche légère

CADRE choisit le parcours. L'utilisateur n'a ni niveau à choisir ni dossier à administrer. L'exécutant réutilise le résultat du contrôle déjà effectué. Pas de second test pour fabriquer une pièce, pas de capture systématique, pas de conversation, d'archive ou de dépôt supplémentaire. Une obligation propre au projet reste applicable.

| Situation | Trace suffisante | Stockage supplémentaire |
|---|---|---|
| Question ou correction de trois fautes hors mission suivie | La réponse et, le cas échéant, la modification déjà visible | Zéro fichier, zéro entrée dédiée, zéro transfert |
| Libellé local vérifié hors campagne | Retour court indiquant le libellé et l'action conservée | Aucun fichier de preuve, aucune capture par défaut |
| Petit changement dans une issue suivie | Résultat dans le bilan existant, rattaché à la bonne révision | Une référence dans le support existant si celui-ci est durable |
| Export sur 20 000 lignes de test | Résultat observé, données synthétiques reproductibles, décompte et cas contrôlés | Aucun export complet conservé par défaut |
| Défaut visuel dont le rendu est le critère | Une vue utile et expurgée si la preuve visuelle est indispensable | Une pièce partagée entre les critères compatibles |
| Incident ou livraison sensible | Observation minimale de la version et du résultat réels, lien avec la décision et état de reprise | Ensemble protégé, copie indépendante vérifiée selon la politique applicable |

## Les douze décisions

### 6.1 · Distinguer réponse, preuve, livrable et sauvegarde

Une réponse ponctuelle peut suffire à la mission. Une preuve justifie un verdict précis. Le livrable est ce que l'utilisateur veut récupérer. La sauvegarde de travail sert à reprendre le projet. Un commit situe le code, il ne démontre pas à lui seul un comportement. Un fichier demandé comme livrable doit rester disponible même si un résumé suffit pour sa recette. Éviter de recopier le dépôt, les dépendances, un chat ou une base de données pour prouver un résultat.

### 6.2 · Sélectionner la trace minimale selon le besoin

Appliquer le tableau de départ après le contrôle qualité. Pour une mission persistante, relever uniquement le critère, la révision ou version du livrable, le contexte de vérification pertinent, le geste ou la commande expurgée, l'attendu, l'observé et le verdict. Réutiliser les champs et identifiants présents, y compris pour des critères multiples. Une preuve ne couvre plusieurs critères que si son observation les distingue. Une seule anomalie locale n'impose pas de transformer le reste du travail en campagne.

### 6.3 · Donner aux preuves suivies une identité stable

Référencer les preuves persistantes par un identifiant opaque dans le périmètre profil, projet et mission. Associer cet identifiant au contrôle et à la version testée. L'index privé indique où lire la pièce, sa taille, son empreinte d'intégrité et ses copies vérifiées. Séparer l'identité de l'observation de celle du contenu. Deux exécutions utilisant le même fichier gardent leurs propres verdicts. Un déplacement modifie la localisation. Un nouvel essai produit une nouvelle observation liée à la précédente.

Un chemin local, une URL à durée limitée ou le nom du fichier ne suffit jamais comme unique référence durable. Si la trace tient dans un bilan déjà durable et versionné, référencer son entrée sans créer un fichier par critère. Hors Git, identifier la version par le contenu du livrable et son contexte.

### 6.4 · Sécuriser la preuve avant de libérer l'espace de travail

Pour une pièce obligatoire, vérifier la cible et les droits, contrôler la source, écrire vers une zone autorisée hors du répertoire temporaire, puis relire et comparer le contenu. Publier la référence seulement après vérification de la pièce et relecture de la révision de la mission. Assurer une écriture atomique du manifeste et sérialiser les modifications concurrentes au sein du projet. Si la source change pendant la copie, reprendre sur un état stabilisé.

Une interruption entre la copie et l'indexation doit pouvoir être reprise sans produire de doublon. Une preuve introuvable ou une référence incomplète bloque uniquement la validation qui en dépend et la libération de son dernier support. Conserver un résultat fonctionnel déjà établi distinct de son état de conservation. Ne jamais déclarer une sauvegarde réussie sur la seule foi d'un envoi.

### 6.5 · Ne conserver qu'un exemplaire utile par support autorisé

Réutiliser les mécanismes de stockage existants. Dédupliquer les contenus identiques à l'intérieur d'un même projet et profil, et conserver les relations entre les critères et les pièces. Aucune déduplication entre profils. Vérifier les droits à la résolution de chaque référence. Compresser les textes quand le volume diminue effectivement. Éviter de recompresser les formats déjà compacts et les archives imbriquées.

Conserver l'extrait probant d'un journal, le premier échec exploitable et la confirmation finale. Conserver également les résultats contradictoires nécessaires au diagnostic. Ne pas garder les sorties répétitives, les caches, les captures de chaque étape ou une vidéo intégrale par défaut. Une transformation qui supprime le détail décisif ne peut servir de preuve équivalente.

### 6.6 · Protéger les jalons et alléger l'historique courant

Réutiliser la conservation progressive du système de sauvegarde pour les points de travail. La vue courante présente tous les points de moins de 24 h, puis un par heure jusqu'à 7 jours, un par jour jusqu'à 30 jours et un par semaine jusqu'à 6 mois. Ensuite, privilégier les points protégés. Les archives restent consultables selon les règles de conservation applicables. Une réduction de la vue ne libère aucun octet.

Protéger à tout âge les preuves uniques requises par un contrat, les versions recettées ou livrées encore référencées, les décisions et exceptions utiles, les incidents ouverts, les points nommés, les derniers états de missions inachevées et les points nécessaires à la restauration. N'appliquer aucun délai uniforme de suppression. Une pièce protégée reste hors du nettoyage tant qu'une exigence active en dépend. Regrouper les vues et index, sans produire de copie périodique inchangée.

### 6.7 · Maîtriser l'espace occupé avant chaque écriture

Appliquer le plus contraignant des seuils du volume, du quota du profil et des règles locales. Tenir compte de l'espace de travail temporaire, des écritures simultanées et de la taille prévisible du transfert.

| Taux d'occupation de référence | Action |
|---|---|
| Moins de 70 % | Écriture minimale, compression et déduplication |
| Dès 70 % | Compression renforcée pour les futurs contenus utiles et arrêt des pièces facultatives volumineuses |
| Dès 85 % | Écriture limitée à 1 Mio sur le support concerné et recherche d'une destination autorisée disposant de marge |
| Dès 95 % | Aucune nouvelle écriture sur ce support. Conserver les originaux et signaler la capacité manquante si aucune autre destination n'est admissible |

Ne pas contourner les limites par découpage artificiel. Privilégier un volume de données ou un atelier autorisé. Respecter l'arrêt imposé par la réserve système de l'hôte. Si aucune destination ne convient, garder la source, suspendre uniquement les opérations concernées et rendre l'état exact. Un déplacement sur le même volume ne compte pas comme espace récupéré.

### 6.8 · Séparer sauvegarde du projet et transfert des pièces

La sauvegarde d'un dépôt n'inclut pas automatiquement les éléments temporaires, ignorés, hors Git ou issus d'un répertoire de travail lié. Pour ces pièces, employer une collecte restreinte aux chemins admissibles et refuser les liens, jonctions ou sorties du périmètre. Ne pas contourner les exclusions du système de sauvegarde. La preuve doit être récupérable après la disparition du répertoire de travail.

Pour une pièce irremplaçable ou un livrable protégé, rechercher une copie vérifiée sur un support indépendant approuvé. Deux chemins sur le même disque ne suffisent pas. Si l'autre hôte est déconnecté, conserver une file de transferts identifiés et le statut « copie en attente ». À la reconnexion, rapprocher les reçus avant toute nouvelle émission. Vérifier l'intégrité et l'indépendance du support avant de libérer une source protégée. Ne jamais qualifier de redondante une sauvegarde locale unique.

### 6.9 · Contrôler immédiatement et à J+7

À la clôture d'une mission suivie, résoudre les références obligatoires depuis leur emplacement durable. Vérifier leur lecture, leur intégrité et leur lien avec les critères et la bonne version. Regrouper les vérifications différées à J+7 par support et par objet unique. Relire le contenu une seule fois par objet et contrôler tous ses rattachements. Ne créer aucune tâche individuelle pour une correction ponctuelle hors suivi.

Si l'hôte est indisponible, conserver le statut « contrôle différé » et l'échéance initiale. Vérifier au retour sans renvoyer en boucle la même alerte. Distinguer indisponibilité, pièce absente, altérée et non attribuable. Tester périodiquement la reconstruction isolée d'un échantillon de pièces protégées, en priorité après un changement de support. Une vérification d'intégrité ne rejoue pas le produit et ne réactive pas un mandat clos.

### 6.10 · Réparer prudemment les références anciennes

Commencer par un inventaire en lecture seule et regrouper les anciens chemins communs sans fusionner leurs critères. Prioriser les cas sensibles. Rechercher une référence durable ou une copie préexistante dans le périmètre autorisé. Vérifier le contenu, la révision, le scénario, la mission et la cible. Un nom identique, la présence d'un identifiant dans un chemin ou une date proche ne suffisent pas. Présenter l'origine et le nouveau rattachement dans un aperçu réversible avant toute reprise autorisée.

En l'absence de correspondance certaine, laisser la référence « à vérifier ». Si une nouvelle vérification est autorisée et encore possible, la conserver avec sa propre date et sa révision. Elle ne reconstitue pas rétroactivement une observation ancienne. Ne pas modifier automatiquement les statuts historiques, les issues, les chats ou les notes.

### 6.11 · Cloisonner les preuves et les sauvegardes Git

Stocker uniquement les résultats minimaux autorisés. Écarter secrets, sessions, données personnelles inutiles et informations d'autres profils avant toute persistance ou transmission. Distinguer anonymisation d'un libellé et confidentialité du contenu. Si une pièce ne peut pas être expurgée sans perdre sa valeur, la garder exclusivement sur un support protégé autorisé ou indiquer la limite. Aucun identifiant sensible dans un nom de pièce ou une adresse partagée.

Pour une conception réutilisable dont la sauvegarde Git est autorisée, préparer un point après chaque lot ou jalon significatif, avec une sélection explicite des documents génériques. Vérifier la visibilité du dépôt, la branche, le diff, le commit et la relecture distante. Ne jamais copier aveuglément un répertoire, une branche privée ou son historique. Les preuves opérationnelles, configurations, journaux et annexes privées restent hors du dépôt public. L'enregistrement d'une étape de conception ne déclenche ni fusion, ni installation, ni publication de version. En cas d'échec, garder le point local et vérifier la référence distante avant de réessayer.

### 6.12 · Nettoyer de façon réversible et mesurer le résultat

Avant tout rangement, fournir une simulation listant volumes, objets encore utilisés, dernières copies et blocages. Revérifier les références sous exclusion des autres écritures juste avant l'opération. Préserver toute pièce encore utilisée, toute source en cours de transfert, tout fichier dont l'origine est incertaine et les travaux non sauvegardés. Pour les éléments éligibles, suivre la politique locale de mise en corbeille ou d'archivage réversible sur mandat. Aucun effacement définitif automatique.

Mesurer les octets physiques avant et après, les octets évités par réutilisation, les contrôles en retard, la part de preuves obligatoires lisibles à la clôture et à J+7, les dernières copies en danger et les restaurations réellement réussies. Compter une fois les octets d'une pièce partagée, mais vérifier chaque rattachement. Afficher séparément le nombre de contrôles dus, réussis, différés et en défaut. Si aucun contrôle n'est dû, afficher « sans objet ». La cible est 100 % des références obligatoires dues vérifiables et aucun fichier de preuve dédié pour une tâche triviale hors contrat.

## Raccordement à la future réalisation

1. **Lot 4 et lot 5.** Le rapport courant suffit aux tâches légères. Seules les obligations persistantes alimentent l'index. Le vérificateur garde le verdict métier.
2. **Pilote.** Faire évoluer le rattachement de la recette avant la clôture. Conserver la lecture des anciennes références et fournir une résolution par identifiant stable. Une référence stable doit fonctionner sur un autre hôte autorisé sans reprendre le chemin absolu de la source.
3. **Stockage et reprise.** Réutiliser les contrôles d'admission, de compression, d'intégrité, de reprise et les points protégés. Séparer la collecte d'artefacts du mécanisme qui exige une base Git classique. Ne pas dupliquer une pièce déjà durable.
4. **Nettoyage et lot 7.** Protéger les sources avant tout rangement. Sur perte d'accès ou altération, isoler la pièce concernée, vérifier la copie et rapprocher les reçus. Une correction de l'index conserve la provenance. L'ancienne référence reste consultable.
5. **Lot 8 et supervision.** La clôture contrôle les références requises. Une copie indépendante encore exigée reste explicitement en attente. Aucun bilan supplémentaire par défaut pour les petites demandes. Ne signaler que ce qui exige une intervention ou menace une preuve.

## Recette isolée à prévoir

Utiliser des données synthétiques et des volumes simulés pour les seuils. Une qualification réelle de la copie indépendante devra utiliser deux supports distincts vérifiés. Les cas suivants sont des scénarios à exécuter lors de la réalisation.

| Cas | Décision | Situation | Résultat attendu |
|---|---|---|---|
| T01 | 6.1 | Trois fautes corrigées hors suivi | Une réponse, zéro fichier de preuve, zéro transfert et aucune opération à J+7 |
| T02 | 6.1 | Fichier demandé comme livrable | Fichier récupérable même si le bilan de test tient en une phrase |
| T03 | 6.2 | Un contrôle vérifie trois critères | Trois rattachements et une seule observation utile |
| T04 | 6.2 | Export volumineux sur données synthétiques | Critères vérifiables sans copie intégrale facultative de l'export |
| T05 | 6.3 | Pièce déplacée et répertoire initial absent | Résolution du même identifiant vers le contenu vérifié |
| T06 | 6.3 | Deux essais produisent des octets identiques | Deux observations distinctes, aucun écrasement |
| T07 | 6.4 | Coupure entre copie et publication de l'index | Aucun faux succès, reprise sans doublon et protection de la source |
| T08 | 6.4 | Source modifiée pendant la copie | Rejet de l'état incohérent et réexamen du résultat |
| T09 | 6.5 | Même pièce dans trois dossiers d'un projet | Une seule copie par support et trois liens valides, dernier exemplaire protégé |
| T10 | 6.5 | Même fichier dans deux profils | Aucun partage de référence ou de bloc entre profils |
| T11 | 6.6 | Jalon ancien protégé et mission inachevée | Conservation après réduction de la vue courante |
| T12 | 6.6 | Archivage sur le même volume | Aucune libération fictive de capacité |
| T13 | 6.7 | Occupation juste avant puis à 70, 85 et 95 % | Seuil exact appliqué, refus de dépasser les limites et source intacte |
| T14 | 6.7 | Quota plus strict que le disque ou réserve système atteinte | Limite la plus protectrice appliquée avant écriture |
| T15 | 6.8 | Pièce hors Git dans un répertoire de travail lié | Relecture de la copie hors de ce répertoire une fois la source indisponible |
| T16 | 6.8 | Second support absent puis reconnexion après perte du reçu | Aucune duplication, vérification de la copie et de son indépendance |
| T17 | 6.9 | Trois critères partagent une pièce à J+7 | Une seule lecture du contenu, trois liens contrôlés |
| T18 | 6.9 | Hôte hors ligne puis copie altérée | Différé puis défaut explicite, aucun reclassement en réussite |
| T19 | 6.10 | Ancienne preuve portant le même nom mais autre révision | Aucun rattachement automatique et aucun changement de statut |
| T20 | 6.10 | Nouvelle recette après perte d'une pièce | Nouvelle observation datée, manque historique conservé |
| T21 | 6.11 | Données privées mêlées à une trace utile | Expurgation avant écriture ou restriction de destination, aucune fuite |
| T22 | 6.11 | Sauvegarde de conception sur une branche dédiée | Seulement les documents génériques prévus, relecture exacte, branche stable inchangée |
| T23 | 6.12 | Une référence est ajoutée après simulation de nettoyage | Rangement refusé pour l'objet redevenu nécessaire |
| T24 | 6.12 | Deux noms sur le même disque, perte simulée du support | Aucune affirmation de redondance, restauration isolée contrôlée sur le véritable second support |
| T25 | Transversal | Pièce lisible mais mauvaise cible ou paramètres différents | Aucun verdict reporté par simple ressemblance |
| T26 | Transversal | Contrôle obligatoire en échec avant rangement | Conservation du diagnostic et de la preuve de correction, aucune purge implicite |
| T27 | Transversal | Ancien registre, puis retour à la version précédente | Références historiques lisibles, nouvelles pièces conservées, aucune relance de mission |
| T28 | Transversal | Plusieurs sauvegardes sans changement | Aucun nouveau contenu, commit ou transfert de pièce inutile |

**Bascule future.** Commencer par une simulation sur un inventaire isolé. Comparer les résolutions et les volumes, valider une reprise après perte de la source, puis activer au point stable après autorisation. Garder les références antérieures en lecture et les objets intacts en cas de retour arrière. Les éventuels rattachements historiques feront l'objet d'une opération distincte.

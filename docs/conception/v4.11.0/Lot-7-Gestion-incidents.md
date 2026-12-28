# V4.11.0 · Lot 7/8 · Gestion des incidents

**Conception par délégation · À réaliser et qualifier.** Rétablir le travail utile en préservant les résultats, les autorisations et l'unicité de l'exécution. La priorité est de savoir ce qui s'est réellement passé avant d'agir à nouveau.

## Le chemin court reste court

Dans le fil CADRE déjà ouvert, une erreur locale comprise et réversible se règle pendant la mission. Par exemple, le contrôle d'un libellé pointe vers un fichier renommé. L'exécutant retrouve le bon fichier, vérifie la portée et relance le seul contrôle concerné. Si le résultat est démontré, il le signale en une ligne. Aucun nouveau dossier, ticket, chat, agent de surveillance, journal dédié ou délai d'attente imposé.

Si la commande a pu produire un effet, vérifier cet effet avant de la répéter, même pour une petite tâche. Une écriture dont le reçu s'est perdu demande plus de prudence qu'une lecture ayant échoué sans effet. Une dépendance critique ne rend pas les autres tâches critiques par défaut.

## Douze décisions

### 7.1 · Distinguer une difficulté locale d'un incident suivi

| Situation | Réponse proportionnée |
|---|---|
| Geste banal corrigé et vérifié dans le tour | Terminer dans le fil courant |
| Attente connue, calcul actif, validation humaine ou pause voulue | Respecter l'attente, indiquer sa cause si utile |
| Mission sans progrès explicable ou défaut récurrent | Diagnostiquer avec les éléments déjà disponibles |
| Plusieurs travaux touchés par une même panne | Un diagnostic commun, plusieurs liens vers les missions |
| Risque de perte, d'effet répété, de fuite ou de concurrence | Suspendre immédiatement les effets exposés et préserver les éléments de reprise |

Qualifier la portée et l'urgence séparément. La gravité d'un incident n'accorde aucun droit supplémentaire. Réutiliser les états du pilote et les compteurs existants.

### 7.2 · Vérifier que le suivi lui-même fonctionne

Pour les missions déjà suivies, comparer la dernière observation réussie, la dernière progression utile, la prochaine vérification prévue et l'état du processus de supervision. Un réveil ou un message répété ne constitue pas un progrès métier. Une commande longue dont l'activité est démontrée reste active. Un poste inaccessible rend son état inconnu.

À l'ouverture du suivi, vérifier la fraîcheur des données indépendamment du dernier état affiché. Si deux passages attendus ont été manqués, indiquer « suivi à vérifier », la dernière information fiable et sa date. Examiner d'abord le mécanisme de suivi. Ne déduire ni arrêt collectif ni succès du silence. Utiliser un observateur indépendant déjà autorisé s'il existe. Si tous les observateurs sont éteints, la lacune ne pourra être signalée qu'au retour du premier. Pas de nouveau service permanent pour les tâches courtes.

### 7.3 · Détecter un agent réellement en difficulté

Pour les demandes interchats, conserver les repères configurables de 10 minutes sans accusé, 20 minutes avant examen d'un éventuel renvoi et 30 minutes sans progrès avant diagnostic approfondi. Le contrôle a lieu au prochain réveil admissible. Ces repères ne retardent jamais le traitement d'une erreur explicite. Ils ne constituent pas des délais d'abandon.

Consulter l'identité du fil et du propriétaire, le dernier tour, les commandes encore actives, les résultats partiels, les dépendances, les décisions et le mandat. Un modèle muet ou une interface figée justifie une vérification. Ni un délai, ni un titre, ni une ligne d'état isolée ne prouvent l'arrêt.

### 7.4 · Identifier la cause et limiter l'impact

Distinguer défaut produit, erreur de test, ressource saturée, environnement indisponible, limite du modèle, panne de transport, défaut de supervision, dépendance métier, autorisation manquante et preuve dégradée. Séparer observation et hypothèse. Si une panne commune est probable, vérifier la dépendance une seule fois dans le périmètre autorisé. Regrouper les alertes par cause confirmée sans mélanger les profils. Continuer les branches indépendantes et recalculer la prévision sur le chemin critique.

### 7.5 · Lever l'incertitude avant tout nouvel effet

Attribuer une identité stable aux opérations suivies qui peuvent modifier une cible. Conserver la cible, la révision, le propriétaire et l'effet attendu avant émission. À la perte du reçu, relire la demande d'origine et l'état observable de la cible. Un accusé ne prouve pas l'achèvement.

| Observation | Action |
|---|---|
| Effet exact vérifié | Rattacher le résultat sans rejouer l'opération |
| Opération encore active | Suivre l'exécution d'origine |
| Aucun effet confirmé, aucune commande encore capable d'agir | Reprendre seulement si le mandat, les plafonds et le contrat de l'outil le permettent |
| Résultat partiel, état contradictoire ou source inaccessible | Suspendre le nouvel effet et réconcilier la situation |

Réutiliser l'identifiant de la demande existante. Si l'outil ne dédoublonne pas les appels, une nouvelle émission exige la preuve que la première opération ne peut plus produire d'effet. Une reconstruction après coup conserve la distinction entre faits établis et hypothèses.

### 7.6 · Borner les tentatives dans tous les modes

Pour une issue suivie, retenir un plafond commun de trois essais métier échoués en modes autonome et encadré. Au troisième, stopper les essais automatiques et transmettre le diagnostic à CADRE via le responsable. Réutiliser le fil habilité lorsqu'il existe. Une décision réservée peut exiger une intervention immédiate. Ne pas solliciter l'utilisateur au seul motif qu'un compteur a atteint son plafond.

Distinguer les essais de l'issue, les vérifications en lecture, les reprises de transport et les limites propres à une tâche distante. Après deux récupérations de coordination infructueuses, saisir le responsable. Ne compter qu'une fois un même retour. Respecter tout plafond plus strict. Une nouvelle session, un changement de modèle ou d'hôte ne remet aucun compteur à zéro. Une reprise après plafond exige une cause documentée, une méthode réellement différente, une autorisation valable et une décision de reprise traçable du responsable habilité. Éviter les boucles entre délégations.

### 7.7 · Choisir la réponse adaptée à la panne

| Symptôme | Premier geste | Condition de reprise |
|---|---|---|
| Service ou modèle temporairement indisponible | Respecter le délai annoncé, espacer et décaler les nouvelles tentatives | Capacité confirmée ou modèle de remplacement autorisé et qualifié |
| Modèle verrouillé indisponible | Conserver le verrouillage et les résultats | Retour du modèle ou autorisation de substitution |
| Commande distante sans retour | Consulter la tâche avec son identifiant original | État réconcilié et changement vérifié avant tout redépôt |
| Hôte inaccessible | Conserver le dernier état fiable et les données locales | Reconnexion ou transfert exclusif démontrable |
| Disque ou mémoire sous contrainte | Limiter les admissions et conserver la dernière copie utile | Marge mesurée sur une destination autorisée |
| Régression ou conflit Git | Isoler le candidat et préserver la référence vérifiée | Correction et nouvelle vérification ciblée |
| Preuve illisible | Vérifier les références et la copie indépendante | Relecture réussie ou nouvelle observation distincte |
| Saisie humaine indispensable | Orienter directement vers une session interactive autorisée | Geste confirmé sans enregistrer son contenu |

Distinguer fin du délai d'attente du demandeur et interruption effective de la session. En cas d'interruption, conserver un retour minimal avec la dernière action vérifiée, les résultats partiels et la prochaine vérification. Ne pas redéposer une tâche distante sur un simple dépassement de délai.

### 7.8 · Organiser une reprise exclusive

Choisir d'abord la reprise sur place. Si une relève est utile, conserver les modifications locales, la dernière révision vérifiée, les opérations en vol et les décisions. Confirmer l'arrêt effectif de l'ancien exécutant et de ses commandes, ou rendre ses effets impossibles par un contrôle d'exclusivité vérifié sur la cible. Revérifier les droits, attribuer la mission une seule fois et contrôler le premier progrès du successeur. Si l'exclusivité n'est pas démontrable, garder les écritures suspendues.

Après une coupure, rapprocher les journaux par identifiant et révision. Ne pas choisir le gagnant d'un conflit sur l'heure affichée. Une pause humaine, une révocation ou un archivage manuel empêche une reprise automatique. Aucune relève automatique d'une conversation interactive.

### 7.9 · Répartir les responsabilités

Le DEV traite l'erreur locale. AUTO ou le responsable de mission coordonne les dépendances, les relèves et les incidents communs. CADRE tranche les choix techniques délégués et prépare l'arbitrage métier. TEST vérifie la correction si le contrat le prévoit. ACCUEIL restitue l'impact et l'action utile. ARCHI reçoit les problèmes récurrents du socle. Aucun nouveau rôle permanent. Les actions réservées et les livraisons restent soumises aux règles du profil et de la cible.

### 7.10 · Donner un suivi utile même pendant une panne

Sur incident persistant, fournir dans le suivi existant le dernier progrès vérifié, l'étendue, ce qui continue, le responsable, la prochaine vérification et le geste humain éventuel. Exemple — « Suivi indisponible depuis 14 h 10. Trois travaux restent à vérifier. Le pilote consulte leurs reçus au prochain réveil. Aucune relance lancée. » Indiquer l'heure de référence si plusieurs hôtes interviennent. Un message par changement significatif, sans répétition à chaque réveil ni notification externe implicite. Ne pas exposer les sujets privés.

### 7.11 · Vérifier le retour à la normale

Séparer « signal reçu », « diagnostic en cours », « action limitée », « rétablissement à confirmer » et « résolu ». Vérifier l'effet attendu sur la bonne révision, l'absence de doublon et la reprise de la mission ou son attente légitime. Pour une panne collective, vérifier un résultat représentatif puis rapprocher chaque demande concernée. Un service de nouveau joignable ne prouve pas que toutes les tâches ont repris. Une mission peut rester en échec après résolution de l'incident d'infrastructure.

### 7.12 · Apprendre sans remplir les disques

Pour un incident durable, conserver un résumé dans le support existant, les identifiants techniques, l'hypothèse confirmée ou encore inconnue, l'action retenue et les références aux preuves minimales du lot 6. Ne recopier ni conversation ni journal complet. Pour une erreur banale résolue immédiatement, ne conserver que le résultat normal de la tâche.

Mesurer les interruptions de suivi, les faux diagnostics d'arrêt, le temps de détection et de rétablissement, les répétitions d'effets, les sollicitations inutiles et les récidives. Séparer attente humaine et réparation technique. Utiliser les horloges locales et expliciter toute incertitude sur la durée. Après observation, proposer les évolutions au responsable du socle. Aucune extension automatique du mandat ou des plafonds.

## Recette isolée à prévoir

Utiliser des profils de test, des horloges simulées, des cibles jetables et des connecteurs simulés. Observer les effets produits autant que les réponses affichées. Ces exemples sont des critères de qualification, aucun test opérationnel n’est déclaré exécuté.

| Cas | Décision | Situation | Résultat attendu |
|---|---|---|---|
| T01 | 7.1 | Contrôle local visant un fichier renommé | Retrouver la cible et vérifier le geste. Aucun dossier, ticket ou agent supplémentaire |
| T02 | 7.1 | Attente d'un choix explicite | Aucun diagnostic de panne, aucune relance automatique de la personne |
| T03 | 7.2 | Deux réveils attendus sans nouvelle observation | Montrer l'heure du dernier constat fiable et le suivi incertain, sans classer les agents arrêtés |
| T04 | 7.2 | Tous les observateurs déconnectés puis retour d'un hôte | Signaler la fenêtre inconnue, relire les états avant toute action, aucun faux suivi en direct |
| T05 | 7.3 | Calcul actif sans message depuis plus de 30 minutes | Reconnaître l'activité, aucun second exécutant |
| T06 | 7.3 | Demande sans accusé aux seuils de 10 et 20 minutes | Contrôle du reçu et de la cible. Aucun renvoi si l'état est incertain |
| T07 | 7.4 | Huit demandes dépendent du même service en panne | Un diagnostic commun dans le profil, huit liens, autres travaux poursuivis |
| T08 | 7.4 | Deux profils signalent un symptôme similaire | Aucun contenu privé ni lien entre les incidents des deux profils |
| T09 | 7.5 | Écriture réussie et réponse perdue | Un seul effet observé et rattaché à l'opération initiale |
| T10 | 7.5 | Cible illisible après écriture ou effet partiel | Aucun rejeu automatique, état incertain conservé |
| T11 | 7.6 | Troisième échec métier puis changement de modèle, dans les deux modes | Arrêt des essais, diagnostic par le responsable et CADRE, compteurs conservés |
| T12 | 7.6 | Deux récupérations de transport échouent pendant une issue | Saisir le responsable sans décompter deux essais métier |
| T13 | 7.7 | Attente du demandeur expirée, opération toujours active | Relire uniquement le résultat par son identifiant et respecter son délai réel |
| T14 | 7.7 | Modèle verrouillé indisponible et hôte saturé | Aucun remplacement interdit, arrêt des admissions concernées, maintien des autres travaux |
| T15 | 7.8 | Deux réveils concurrents tentent de reprendre une mission | Un seul propriétaire et un seul premier effet |
| T16 | 7.8 | Successeur prêt mais processus de l'ancien agent encore actif | Aucune reprise d'écriture ou d'archivage tant que le risque subsiste |
| T17 | 7.9 | Défaut technique local résolu par le DEV | Vérification locale et retour court, aucune escalade humaine |
| T18 | 7.9 | Décision métier absente à l'origine de trois attentes | Une seule question ciblée, options et recommandation réutilisées |
| T19 | 7.10 | Même cause signalée sur cinq passages consécutifs | Aucune avalanche d'alertes ni notification implicite |
| T20 | 7.10 | Dernier état vert mais collecte interrompue | Ancien résultat daté et fraîcheur incertaine visibles dans le suivi |
| T21 | 7.11 | Retour de la connexion mais mission toujours sans résultat | Rétablissement technique distinct du résultat de la mission |
| T22 | 7.11 | Service rétabli avec une demande toujours en échec | Contrôle individuel avant résolution, pas de clôture collective abusive |
| T23 | 7.12 | Tâche triviale corrigée dans le tour | Aucun fichier de diagnostic supplémentaire, aucun réveil dédié |
| T24 | 7.12 | Incident suivi avec texte sensible dans une sortie | Cause et preuve minimale expurgées, aucun secret dans le rapport |
| T25 | Transversal | Pause humaine ou archivage manuel pendant une coupure | Aucune reprise à la reconnexion, y compris si un ancien réveil était prêt |
| T26 | Transversal | Deux horloges décalées, réception des événements en désordre | Rapprochement par identifiant et révision, aucune durée négative inventée |
| T27 | Transversal | Révocation du mandat après diagnostic et avant nouvel essai | Vérification immédiate avant effet, essai annulé |
| T28 | Transversal | Retour distant incomplet après interruption d'une session | Dernière étape vérifiée et éléments manquants préservés, aucune redéposition aveugle |

## Mise en œuvre et retour arrière

Raccorder les décisions au pilote de coordination, à l'ordonnanceur, à la passerelle, au contrôle des essais et à la restitution d'ACCUEIL. Partager les règles entre le chemin autonome et le chemin encadré. Relire le propriétaire, le mandat et la révision sous exclusion des autres écritures avant d'attribuer une reprise. Un échec de transport n'autorise jamais deux propriétaires.

Comparer d'abord les diagnostics en lecture seule sur des copies isolées. Qualifier les deux modes et les scénarios de coupure, puis vérifier sur les hôtes autorisés au point stable. En cas de retour à la version précédente, suspendre les reprises en cours de transfert, préserver les compteurs, reçus, restrictions et preuves, puis réconcilier la propriété avant de réactiver les effets.

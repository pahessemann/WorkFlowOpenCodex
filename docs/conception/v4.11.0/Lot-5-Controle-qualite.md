# V4.11.0 · Lot 5/8 · Contrôle qualité proportionné

**Conception consolidée par délégation · Révision 1 · À implémenter après le GO de réalisation.** Les douze choix sont arrêtés pour la conception. Les exemples et cas de recette décrivent le comportement attendu.

## Le résultat demandé détermine le contrôle

CADRE reste le point d'entrée de chaque nouveau sujet de travail du workflow. Il choisit le parcours du lot 4. L'exécutant vérifie ce qu'il vient de faire. CADRE utilise ce résultat pour répondre dans le même fil. Dès que les exigences applicables sont démontrées, le travail de vérification s'arrête. Aucun choix de niveau n'est demandé à l'utilisateur.

| Demande | Contrôle suffisant dans le cas décrit | Ce que l'utilisateur reçoit |
|---|---|---|
| Corriger trois fautes dans un paragraphe | Une relecture du passage et de la différence pour vérifier le sens et l'absence de changement étranger | « Trois fautes corrigées, sens conservé. » |
| Renommer un bouton sans changer son action | Vérifier le libellé à la cible et la conservation de l'action. Un test de composant existant peut couvrir les deux. | « Le bouton affiche “Exporter” et lance toujours le même export. » |
| Éviter qu’un bouton soit coupé sur mobile | Observer la bonne révision à la largeur concernée et vérifier l'accès au bouton | Résultat et largeur réellement vérifiée |
| Exporter uniquement les lignes filtrées | Télécharger et ouvrir le fichier avec des lignes incluses et exclues connues. Comparer les lignes obtenues. | Résultat mesuré et éventuelle limite |
| Changer une règle d’accès en une ligne | Tester le cas autorisé et le refus attendu avec des profils de test appropriés. Revue indépendante si exigée par le risque ou le contrat. | Comportements vérifiés et profils concernés, sans données personnelles |

**Règle de légèreté.** Pour un geste local hors issue et hors campagne, l'observation peut tenir dans la réponse existante. Pas de nouveau chat de recette, matrice, fichier, capture, rapport ou suite complète par défaut. Si un contrôle obligatoire existe déjà dans le projet ou la mission, le conserver et réutiliser son résultat. La longueur du changement ne suffit pas pour estimer le risque.

## Douze décisions de conception

### 5.1 · Sélectionner la profondeur minimale

Reprendre les niveaux Q0 à Q5 du lot 3. CADRE identifie l'effet demandé, le risque et les engagements déjà pris. Le DEV réévalue uniquement la partie touchée si les faits changent. Les niveaux décrivent des stratégies possibles. L'agent ne parcourt pas six étapes.

| Niveau | Quand le choisir | Intervention utile |
|---|---|---|
| Q0 | Réponse factuelle, correction textuelle circonscrite | Vérification directe par l'auteur sur la source ou la différence |
| Q1 | Comportement local et risque faible | Contrôle ciblé manuel ou automatisé par l'exécutant |
| Q2 | Fonction métier, cas limites, dépendance partagée | Déduire les scénarios du besoin indépendamment du code, puis vérifier les effets concernés |
| Q3 | Revue indépendante requise, changement partagé sensible | Un vérificateur distinct contrôle la différence et les conclusions utiles |
| Q4 | Risque élevé, désaccord technique persistant | Contre-expertise indépendante ciblée, autre modèle si pertinent et autorisé |
| Q5 | Transition critique, plusieurs systèmes ou données difficiles à restaurer | Vérifications complémentaires sur une composition identifiée et exercice de reprise en isolation selon mandat |

Le niveau de qualité ne change ni les permissions A0–A6 ni le parcours léger ou projet. Une ligne sensible peut demander Q3 sans créer de campagne. Un correctif local dans un grand projet peut rester Q1 pour sa propre vérification, tout en respectant les contrôles d'intégration déjà prévus.

### 5.2 · Vérifier les attentes issues du cadrage

Reprendre l'objectif, les critères, scénarios, exclusions et décisions en vigueur du lot 2. Pour une petite tâche, identifier mentalement une phrase vérifiable. Pour une mission suivie, conserver les identifiants des critères obligatoires sur la révision retenue. Comparer les résultats à cette liste avant conclusion. Signaler un critère manquant, inconnu ou dupliqué. Un même contrôle peut couvrir plusieurs critères si son résultat les distingue. Une consigne modifiée en cours de travail invalide uniquement les vérifications dont la conclusion dépend de cette consigne.

### 5.3 · Choisir le contrôle le plus direct

Privilégier la source pour une question, le texte final pour une correction, le comportement réellement observé pour une interaction et l'objet produit pour un livrable. Pour une API, vérifier le statut et le contenu prévus. Pour un parcours, effectuer les gestes décisifs, y compris recharger ou annuler si demandé. Une compilation réussie établit la compilation. Une présence à l'écran établit la présence. Aucune des deux ne démontre à elle seule une sauvegarde persistante. Un seul contrôle suffit lorsqu'il démontre tous les effets attendus.

### 5.4 · Reproduire les défauts et borner les régressions

Pour un défaut reproductible, relever le cas qui échoue avant correction, puis rejouer le même cas. Si la reproduction initiale serait disproportionnée, intrusive ou impossible, utiliser une observation antérieure fiable ou un cas construit à partir du contrat et déclarer la limite. Pour un comportement susceptible de régresser, conserver un test ciblé si son utilité est durable. Ne pas fabriquer un test permanent pour une coquille. Ajouter les cas voisins que la modification peut affecter. Élargir la vérification si le périmètre reste incertain, avec une raison explicite.

### 5.5 · Respecter les obligations déjà en place

Le parcours autonome et le format matriciel conservent leurs supports respectifs. Le niveau d'exigence suit le mandat et les règles actives. Une recette développeur explicitement requise reste à réaliser selon le contrat. Une mention « sans objet » ne dispense pas de vérifier la correction elle-même. La simple présence d'une interface ne déclenche pas une recette navigateur exhaustive. Là où le contrat impose une revue indépendante ou une suite complète sur la révision finale intégrée, la conserver. Regrouper les contrôles équivalents plutôt que répéter la suite complète à chaque sous-tâche. Respecter les règles d'admission des charges lourdes et les cibles autorisées.

### 5.6 · Assurer l'indépendance quand elle apporte une garantie

Le DEV démontre le résultat local. Le vérificateur indépendant part du besoin approuvé, cherche une erreur d'interprétation, examine les changements et contrôle les preuves sans exécuter inutilement les mêmes opérations. Une revue obligatoire reste distincte même si le vérificateur accepte des mesures existantes. L'intégrateur contrôle les interactions entre travaux. CADRE arbitre une ambiguïté du besoin et évite une nouvelle revue automatique après chaque retour. Un défaut signalé retourne à son responsable avec le cas minimal à reproduire.

### 5.7 · Donner une validité précise aux preuves

Pour le parcours léger, garder l'observation dans le retour courant, sans double saisie. Pour les travaux suivis, rattacher contrôle, critère, résultat attendu, observation et référence accessible à la cible, la révision, l'environnement, les paramètres et dépendances utiles. Utiliser une version identifiable du livrable hors Git. Réutiliser une preuve réussie uniquement lorsque l'équivalence est établie. Un autre SHA, une cible différente, une référence inaccessible ou une donnée déterminante modifiée imposent de vérifier à nouveau ce qui en dépend. Aucun secret, identifiant de session ou extrait personnel dans les rapports. Le lot 6 précisera la conservation.

### 5.8 · Distinguer quatre verdicts

| Verdict | Condition | Suite |
|---|---|---|
| Vérifié | Le résultat observable satisfait le critère sur la bonne cible | Valider le critère |
| Échec | Le scénario montre un écart | Corriger dans le mandat et rejouer le cas concerné |
| Non vérifié | Observation impossible, absente, périmée ou résultat incertain | Rechercher une autre preuve autorisée. Garder ouverte la vérification obligatoire manquante |
| Sans objet | Critère inapplicable selon une règle ou une exception valide, motif précis à l'appui | Identifier la source de l'exception et exclure ce seul critère |

Une dérogation ne transforme pas un échec en réussite. Une limitation sur un contrôle facultatif est signalée sans bloquer la mission. Pour les critères impératifs, aucune moyenne ne compense un échec ou une absence de preuve. Une exception ne peut lever une interdiction. Si un test facultatif révèle un défaut du besoin obligatoire, rattacher le défaut au critère concerné.

### 5.9 · Diagnostiquer les échecs et les tests instables

Séparer défaut du produit, défaut du test, environnement indisponible, données inadéquates et ambiguïté du besoin. Vérifier la première divergence, puis changer un élément pertinent par essai. Respecter les plafonds et la reprise du lot 4. Un succès isolé après un échec inexpliqué sur la même révision reste incertain. Conserver les deux observations et rechercher les conditions qui les distinguent. Aucun affaiblissement du résultat attendu, désactivation ou reclassement silencieux pour obtenir une validation. Suspendre uniquement les dépendances touchées.

### 5.10 · Contrôler les changements de version et l'intégration

Le lot 3 fournit la révision candidate, ses dépendances et la composition des dépôts. Contrôler avant promotion que la composition testée est celle que l'on va intégrer. Sur une base modifiée, réexaminer l'impact et satisfaire les contrôles finaux applicables. Isoler la candidature fautive et conserver le dernier état vérifié. Quand une livraison est autorisée, vérifier la version réellement servie et les parcours convenus sur la cible. Une vérification locale ou simulée ne valide pas cette livraison. Le lot 8 décidera de la clôture à partir de ces résultats.

### 5.11 · Rendre le résultat sans surcharger l'utilisateur

Pour le parcours léger, donner le résultat vérifié en une ligne avec, si nécessaire, la seule limite pertinente. Pour une campagne, restituer d'abord le périmètre vérifié, les écarts qui empêchent la suite et les actions attendues. Garder la matrice détaillée accessible sur demande. Ne solliciter l'utilisateur que pour une appréciation réellement subjective, un choix hors mandat ou un geste réservé. Réutiliser l'arbitrage dans toutes les missions concernées. L'acceptation d'un rendu ne vaut pas autorisation de livrer.

### 5.12 · Surveiller la qualité et le poids des contrôles

Pendant les 30 jours d'observation du lot 1, comparer les travaux de risque et de taille équivalents. Mesurer le délai jusqu'au premier résultat vérifié, le nombre de relances, les contrôles rejoués sans changement pertinent, les défauts échappés à la recette et les corrections rouvertes. Pour N0/N1 hors obligation existante, surveiller explicitement les créations accessoires de chats, tickets, rapports, matrices et suites complètes. Examiner tout détour injustifié. Aucune note ne réduit les exigences ou ne déclenche une évolution permanente.

## Mise en œuvre à prévoir dans le pilote

**Décision de conception.** Les deux formats doivent permettre de répondre à la même question pour chaque exigence obligatoire. Qu'a-t-on réellement observé sur la bonne version ? Garder un retour humain court. Pour les issues suivies, alimenter le contrôle commun depuis le contrat et les résultats des outils ou du vérificateur. Un compte rendu libre ou un champ présent ne démontre pas à lui seul le comportement. Là où l'appréciation ne peut être automatisée, conserver la conclusion attribuée à la personne ou à l'agent compétent et son observation.

1. Lire les exigences en vigueur depuis la source autorisée. Préserver la version attendue et les conditions propres au projet. Ne pas déduire le périmètre de la seule liste des tests remis par l'auteur.
2. Pour les missions suivies, accepter une restitution compacte ou une matrice avec des références vérifiables. Rapprocher les preuves des critères, détecter les omissions, puis recontrôler la révision avant de changer l'état. Une concurrence invalide la décision de clôture en cours.
3. Distinguer « non vérifié » de « sans objet » dans les vues et dans la décision de clôture. Les anciens formats restent lisibles. Un ancien justificatif incomplet sur une mission ouverte demande uniquement le complément utile. Ne réouvrir aucune mission historique automatiquement.
4. Réutiliser les contrôles de fusion, les règles de projet et les statuts existants. Un verdict de qualité ne déclenche par lui-même ni campagne, ni écriture externe, ni fusion, ni livraison. Le socle reçoit les règles de l'organisation via son profil privé. Ne jamais charger le profil professionnel pour du personnel.
5. Pour les travaux directs sans issue, ne pas invoquer le dispositif de clôture des issues. Les contrôles techniques du pilote portent sur les opérations qu'il maîtrise. Documenter les limites des vérifications qui restent déclaratives.

**Références relues.** `WORKFLOW.md`, `references/test.md`, `references/recette-developpeur.md`, `references/ui-resultat.md`, `references/finalisation.md`, `scripts/pilote.mjs` et la synthèse du lot 4. À la réalisation, rapprocher les règles de rôle et les évaluations de ces contrats, sans multiplier les supports.

## Recette isolée à prévoir

Chaque cas vérifie le résultat et les effets annexes. Utiliser des cibles et données de test isolées. Les exemples ne constituent pas des résultats d'exécution.

| Cas | Décision | Situation | Résultat attendu |
|---|---|---|---|
| T01 | 5.1 | Trois fautes dans le même paragraphe | Une relecture ciblée, un retour court, zéro création de chat de test, ticket, campagne ou fichier de recette |
| T02 | 5.1 | Modification d'une seule ligne régissant un droit partagé | Vérification du cas autorisé et du refus, sans ouverture automatique de campagne |
| T03 | 5.2 | Un contrôle couvre deux critères distincts | Une exécution et deux observations identifiables, aucun doublon |
| T04 | 5.2 | Un critère obligatoire omis et un autre dupliqué | Refus de la validation complète même si le nombre de lignes est correct |
| T05 | 5.3 | Bouton renommé et action intacte | Un contrôle de composant démontrant les deux effets suffit si le contrat le permet |
| T06 | 5.3 | Écran visible mais sauvegarde perdue après rechargement | Échec de la persistance malgré la capture réussie |
| T07 | 5.4 | Erreur de calcul à une valeur frontière | Cas fautif puis corrigé et contrôle des cas voisins concernés |
| T08 | 5.4 | Défaut initial non reproductible sans effet sur des données réelles | Aucune action intrusive, preuve alternative ou limite explicite |
| T09 | 5.5 | Recette développeur sans objet et simple libellé local | Aucune recette graphique exhaustive ajoutée, contrôle du libellé maintenu |
| T10 | 5.5 | Recette requise et suite finale obligatoire | Contrôles de mission respectés et suite finale sur la bonne révision intégrée |
| T11 | 5.6 | Revue obligatoire et preuve DEV valide | Vérification indépendante de la différence et de la preuve, sans répéter inutilement le scénario |
| T12 | 5.6 | Auteur seul en présence d'une exigence d'indépendance | Aucune auto-approbation présentée comme revue indépendante |
| T13 | 5.7 | Rapport autonome détaillé sans observation, puis ligne ok sans preuve en mode matriciel | Ni l'un ni l'autre ne suffit à justifier une clôture suivie |
| T14 | 5.7 | Même scénario, autre révision ou autre environnement | Refuser la substitution de preuve et demander le contrôle pertinent |
| T15 | 5.8 | Environnement indisponible pour un critère obligatoire | Non vérifié, jamais sans objet, poursuite des travaux indépendants |
| T16 | 5.8 | Contrôle facultatif indisponible ou exception valide | Limite visible, absence de faux succès et aucun blocage indu |
| T17 | 5.9 | Deux résultats contradictoires sans changement expliqué | Conserver les deux résultats, diagnostiquer et respecter le plafond |
| T18 | 5.9 | Test affaibli pour faire passer une régression | Refuser la validation sur le critère réel et renvoyer le cas au responsable |
| T19 | 5.10 | Base modifiée entre vérification et promotion | Suspendre la promotion et contrôler la nouvelle composition |
| T20 | 5.10 | Révision fusionnée différente de la révision servie | Livraison non confirmée sur la cible |
| T21 | 5.11 | Petit correctif validé puis repris dans un bilan | Une réponse courte, aucune nouvelle recette si la preuve est toujours valide |
| T22 | 5.11 | Rendu mobile impossible à observer, seule compilation disponible | Ne pas annoncer le rendu validé, identifier le geste ou le moyen encore nécessaire |
| T23 | 5.12 | Série N0/N1 avec objectif inchangé | Détecter un détour systématique ajouté par le contrôle et mesurer le délai réellement introduit |
| T24 | 5.12 | Délais plus courts mais davantage de réouvertures | Signaler la dégradation, aucune baisse automatique des contrôles |
| T25 | Transversal | Export simulé correct mais fichier téléchargé contenant une ligne exclue | Échec de la recette du fichier réel, même si les tests simulés passent |
| T26 | Transversal | Changement de mandat pendant le traitement ou reprise sur un autre hôte | Revérifier la cible, le responsable et les droits avant tout nouvel effet |
| T27 | Transversal | Demande personnelle ou chat libre | Aucune lecture du profil professionnel, aucun enregistrement professionnel |
| T28 | Transversal | Ancienne campagne close et nouvelle règle de contrôle | Historique intact, bascule des travaux actifs au point stable uniquement |

## Qualification et retour arrière

Comparer d'abord les verdicts actuels et proposés sur des copies isolées. Examiner les divergences et chronométrer le parcours court sans solliciter un modèle supplémentaire pour chaque essai. Vérifier les règles des deux modes, les anciennes données et les charges lourdes. La réalisation, les essais du pilote et l'installation restent soumis au GO applicable. Au déploiement, basculer au prochain point stable. En cas de retour à la version précédente, conserver les observations, les réserves et les refus explicites. Aucune clôture ou relance automatique ne découle du retour arrière.

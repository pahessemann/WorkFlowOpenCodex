# Conduire un travail avec `$dev`

Une issue décrit un résultat vérifiable. Une campagne coordonne plusieurs issues qui contribuent au même résultat. Le mandat fixe ce que les agents peuvent décider pour ce travail. Chaque organisation précise ses propres règles dans le fichier privé `ORGANISATION.md` de son installation.

## Cadrer et obtenir le GO

Décrire qui utilisera le résultat, dans quelle situation et comment cette personne pourra le vérifier. Pour un export CSV, un critère pourrait être « avec un filtre actif, le fichier contient les deux commandes visibles et exclut la troisième ». Relever aussi l’état initial, les données nécessaires et les cas qui demandent un arbitrage.

Délimiter les dépôts, les issues, les environnements, les effets permis et les actions réservées. Identifier qui peut autoriser quoi à partir du profil. Présenter les questions ouvertes ensemble et conserver la décision au support convenu. Le GO couvre le résultat et les opérations énumérées. Une fusion qui déclenche une livraison exige que ses deux effets soient couverts.

## Avancer avec les dépendances

Le pilote distingue la composition d’un brouillon et le lancement. Avant de lancer, consulter les registres, vérifier le mandat et rattacher le travail à un seul orchestrateur. Chaque issue garde son objet, sa branche ou son espace de travail et ses preuves. Rendre explicite le résultat dont dépend une autre issue, par exemple la disponibilité d’un fichier de test. Sérialiser deux changements incompatibles sur le même fichier.

Dans le mandat validé, choisir une méthode proportionnée, noter une décision qui engage la suite et poursuivre les tâches indépendantes. Pour déléguer, transmettre le critère à vérifier, les fichiers utiles, les dépendances et la portée des autorisations. L’agent délégué lit la politique sur son propre hôte. Si elle manque ou contredit celle du mandat, il signale le point précis avant l’action concernée.

## Obtenir une décision

Quand une action dépasse le mandat, qu’une validation manque ou qu’un environnement est indisponible, suspendre l’action concernée. Expliquer l’effet attendu, le choix proposé, qui peut agir et ce qui peut continuer. À la reprise, rattacher la décision à l’issue et vérifier que la révision, la cible et les effets prévus correspondent toujours au mandat.

## Faire la recette et rendre le résultat

Jouer le parcours convenu sur la révision et dans l’environnement autorisés. Conserver le scénario, la commande ou le geste effectué, le résultat observé et les limites, sans donnée sensible. Dans l’exemple du CSV, ouvrir le fichier téléchargé et comparer ses lignes aux commandes attendues. Une suite de tests réussie et un export réellement téléchargé répondent à deux questions différentes.

Distinguer ce qui est développé, revu, fusionné, livré et vérifié sur la cible. Après une livraison autorisée, vérifier la version servie. À la clôture, relier chaque critère à sa preuve ou à l’exception acceptée et libérer les ressources utilisées selon la politique applicable.

## Reprendre un chat

Consulter le registre du pilote pour identifier le chat responsable et sa dernière activité. La fiche de reprise contient l’objectif, le mandat, l’état réel, les décisions, la révision, les preuves, le blocage éventuel et la prochaine action. Garder les références aux données privées sur leur support autorisé.

Avec `$dev clear`, le remplaçant reçoit la fiche et attend. Vérifier sa réception, transférer le suivi dans le registre, vérifier qu’un seul chat peut poursuivre, puis archiver le précédent. Si une étape échoue, reprendre au dernier état vérifié. Une campagne déjà active se poursuit depuis son chat enregistré.

Les commandes et leurs contrats figurent dans [l’entrée du skill](SKILL.md). Le [parcours d’installation](README.md#installer-avec-un-agent) permet de configurer les décisions propres à une équipe.

# Renouvellement des chats d’usage à chaque mise à jour

Sur un poste avec autorité configurée, inscrire les cinq fils d’usage. ACCUEIL et AIDE restent en tête de leur section. Les deux RELAIS gardent leur hôte. Les fils de travail et ARCHI restent en place.

## Étape obligatoire de l’installation

1. Vérifier la concordance de la version de SKILL.md et du résultat de `node scripts/pilote.mjs version` sur les hôtes. Depuis le fil ARCHI du poste, après installation des fichiers, exécuter `node scripts/pilote.mjs usages plan`. Un changement de version ou de consigne génère le plan automatiquement. Le registre privé usages.json conserve les identifiants, les réservations et les remplacements. Au premier raccordement seulement, préparer un tableau vérifié par ID dans l’ordre accueil, aide, relais-poste, relais-atelier avec canal, id, title, sectionId, model, reasoningEffort, hostId et projectId. Utiliser `usages initialiser --json-stdin`.
2. Exécuter la fonction `renouvelerCodex(tools, signaler)` de [l’adaptateur](../scripts/renouveler-codex.mjs) dans l’environnement d’outils du chat ARCHI. Lire le code installé vérifié et utiliser les appels Codex App et la commande du pilote prévus par cet adaptateur. L’interface de bureau est nécessaire pour créer et archiver les chats. Aucun accès direct aux bases de données de Codex. Lancer à nouveau la même fonction après la fin des premiers tours jusqu’à obtenir `termine:true`. Vérifier le classement d’ACCUEIL puis d’AIDE en tête de 00 Accueil et contrôler les deux RELAIS sur leurs hôtes respectifs.
3. Une réservation précède la création. Si la réponse se perd, retrouver le marqueur dans le premier tour et conserver l’identifiant. Ne jamais recréer à l’aveugle. Si une réponse manque, si un fil travaille ou si l’interface est indisponible, laisser l’étape en attente et reprendre avec ARCHI. Ne jamais annoncer une mise à jour terminée avant vérification.
4. Le pilote attend une réponse avec la nouvelle version, la bonne destination et le bon rôle. ACCUEIL et AIDE doivent citer `$dev perso <sujet>`. Archiver les anciens fils seulement après validation des successeurs. L’historique reste dans les archives Codex, sans import des anciennes consignes. Aucune opération de nettoyage ne démarre. Ne jamais supprimer les anciens chats.

## Catalogue et renouvellement en 4.9.4

Avant toute réservation, l’adaptateur vérifie le serveur d’atelier avec `node scripts/pilote.mjs usages catalogue` depuis ARCHI sur le poste. Si la synchronisation est différée, garder les fils en place et reprendre l’adaptateur après le prochain contrôle conforme. Les relances de l’adaptateur ne doivent jamais créer de doublons. Voir [le contrôle des modèles](modeles.md#catalogue-du-serveur-codex).

## 🪄 PROMPTEUR · 4.10.0

Migrer les sections avant le renouvellement. Lire la procédure de references/prompteur.md. Vérifier les cinq identités, cinq confirmations et la position du PROMPTEUR en tête de 04. Son premier enregistrement ne possède pas de prédécesseur.

## Actualisation · 4.13.0

Suivre [le protocole de mise à jour dans le même fil](actualisation.md) à chaque installation, correctifs compris. Renouveler séparément les chats d’usage. Distinguer une version installée d’une lecture confirmée.

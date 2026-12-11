# Finaliser une issue — `$dev finaliser <ID>`

1. Identifier la PR, son SHA, les critères, les contrôles réussis et la revue correspondante. Vérifier la recette développeur quand elle est requise.
2. Lire la branche cible dans le contrat. Vérifier si une fusion déclenche un déploiement (`main_deploie`) et appliquer les autorisations de fusion et de livraison d’`ORGANISATION.md`. Une revue favorable constitue une preuve technique.
3. Après intégration vérifiée, noter le SHA, la PR, les preuves et les décisions dans `.pilote/bilans/<ID>.md`. En campagne, enregistrer `statut <campagne> <ID> fusionnee`.
4. Produire la matrice de recette pour la clôture selon [test.md](test.md). Rendre le compte éventuel avec `rendre <campagne> <ID>`. Si la documentation du projet est raccordée et sa mise à jour autorisée, suivre [ingestion.md](ingestion.md).
5. Pour un livrable hors Git, vérifier sa présence dans la destination prévue avant `livrables marquer <campagne> <ID> livrables_joints`. L’intégration `livrables rapatrier` utilise le stockage de sauvegarde configuré.

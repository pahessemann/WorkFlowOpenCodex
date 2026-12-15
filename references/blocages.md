# Blocages et escalade

Qualifier la cause et continuer les issues indépendantes. Le registre distingue les attentes d’une décision humaine, des agents, du poste et de l’environnement. Avec `statut` ou `arret`, fournir `--attend <acteur> --quoi "<cause et prochain geste>"`. Utiliser le vocabulaire accepté par le pilote de la version installée.

Un défaut récupérable relève du mandat de l’agent. Diagnostiquer avant de réessayer et noter la preuve, le changement tenté et son résultat. Le circuit-breaker borne les tentatives. Si le pilote demande un cadrage de déblocage, ouvrir ou retrouver le cadreur, puis consigner sa conclusion au journal. Le motif `--reserve` correspond aux actions effectivement réservées dans le mandat et dans `ORGANISATION.md`.

Si une capacité manque sur l’hôte courant, vérifier les relais configurés et autorisés. Une attente technique libère une place d’admission. Pour une décision, préciser le résultat empêché, la solution proposée et la personne ou le rôle habilité.

## Rappeler un choix en campagne

Pour un arbitrage réservé, utiliser `statut` ou `arret` avec `--attend responsable`, `--quoi` pour le geste court et `--rappel` pour le [message autonome](../WORKFLOW.md#décisions-et-rappels). Fournir le rappel en un seul argument, avec des retours à la ligne si utile. Garder les données sensibles et les sujets privés dans le chat. Les contrôles de mandat et de cadrage habituels s’appliquent.

Exemple de paramètres après le choix du CSV, pour une décision encore ouverte.

```text
--attend responsable --quoi "choisir le séparateur (2A ou 2B) et valider le brouillon" --rappel "CSV retenu en 1A. 2. Quel séparateur ? 2A Virgule préserve l’import quotidien. 2B Point-virgule facilite la lecture dans le tableur mais exige de modifier l’import. Je recommande 2A pour protéger le traitement quotidien. Le GO autorise la mise à jour du brouillon. Réponse proposée 2A · GO."
```

Actualiser le rappel avec `arret` après une réponse partielle. Remettre tous les choix encore ouverts à chaque remplacement. Une fois l’attente résolue, lever l’arrêt avec `arret … --lever`. Un ancien arrêt sans rappel conserve son action courte. Le chat responsable retrouve les options avant de les représenter.

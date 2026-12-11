# Blocages et escalade

Qualifier la cause et continuer les issues indépendantes. Le registre distingue les attentes d’une décision humaine, des agents, du poste et de l’environnement. Avec `statut` ou `arret`, fournir `--attend <acteur> --quoi "<cause et prochain geste>"`. Utiliser le vocabulaire accepté par le pilote de la version installée.

Un défaut récupérable relève du mandat de l’agent. Diagnostiquer avant de réessayer et noter la preuve, le changement tenté et son résultat. Le circuit-breaker borne les tentatives. Si le pilote demande un cadrage de déblocage, ouvrir ou retrouver le cadreur, puis consigner sa conclusion au journal. Le motif `--reserve` correspond aux actions effectivement réservées dans le mandat et dans `ORGANISATION.md`.

Si une capacité manque sur l’hôte courant, vérifier les relais configurés et autorisés. Une attente technique libère une place d’admission. Pour une décision, préciser le résultat empêché, la solution proposée et la personne ou le rôle habilité.

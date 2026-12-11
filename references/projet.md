# Raccorder un projet — `$dev projet <nom>`

Identifier le checkout et sa branche principale. Dans `PROJECT.md`, décrire l’identité du projet et ses raccordements, son exécution, ses gates de validation et ses surfaces sensibles. Renseigner les outils et environnements désignés par `ORGANISATION.md`, les commandes réellement disponibles et l’effet d’une fusion sur la branche principale.

Déclarer le chemin local dans `projets` de `poste.local.json` sur les hôtes concernés. Le validateur `node scripts/validate-project.mjs <dépôt>` vérifie le contrat et distingue `RACCORDEMENT` de `PRET_POUR_DEVELOPPEMENT`. Dans un dépôt partagé, un [contrat local hors Git](worktree-local.md) peut compléter l’installation.

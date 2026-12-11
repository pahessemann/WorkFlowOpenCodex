# Réserver un compte de recette

Si le scénario nécessite une authentification, consulter le rôle, la cible et la source d’accès autorisés dans `ORGANISATION.md` et `PROJECT.md`. Une référence d’accès ne contient aucun secret.

L’intégration de réserve du pilote lit les entrées numérotées du `.env.local` du checkout principal sur l’hôte d’exécution. `ouvrir <campagne> <ID> --compte <COMPTE>` réserve un numéro libre et fournit le couple au worktree dans son fichier privé. Le registre conserve seulement le numéro. Une réserve vide bloque cette admission.

Déconnecter la session puis utiliser `rendre <campagne> <ID>` à la clôture. Ne pas partager un compte déjà réservé ni exposer ses valeurs dans les preuves.

# Déployer avec un service compatible

`ORGANISATION.md` désigne les cibles, les actions déléguées, les validations et la conduite à tenir en cas d’incident. Vérifier la cible et la révision couvertes par le mandat. Une fusion ou la présence d’un compte de service ne confère aucun droit de livraison. Les projets à livraison manuelle se déclarent dans `livraison_manuelle` de la configuration locale.

## Prérequis de l’intégration

Le pilote appelle un service compatible avec son API de session, son catalogue, ses plans et ses opérations. L’installation fournit ce service, le raccordement des projets (`deploiement.applications`), la liste des environnements admis et le fichier privé indiqué par `deploiement.compte_fichier`. Le pilote lit l’URL depuis `deploiement.url` ou `DEPLOYEUR_URL`, et utilise `DEPLOYEUR_LOGIN` et `DEPLOYEUR_PASSWORD` pour ouvrir une session avec cookie et jeton CSRF. Le connecteur refuse techniquement la production. Restreindre l’accès au fichier au compte d’exécution. Un mot de passe temporaire doit être renouvelé par la personne habilitée.

| Commande après `node <pilote> deployer` | Résultat |
|---|---|
| `catalogue` | Applications et environnements exposés par le service |
| `versions <env> [app]` | Versions installées |
| `operations [--limite N]` ou `statut <op_id>` | Opérations récentes ou résultat d’une opération |
| `plan <app> <env> --sha <SHA40>` | Vérification de la source et de l’artefact sans application |
| `livrer <app> <env> --sha <SHA40> [--request-id id] [--attendre s]` | Application et suivi du plan |

`--ref <ref>` permet de désigner une référence à résoudre. Noter le SHA effectivement livré, l’identifiant d’opération et la version servie. Après une coupure, réutiliser le même identifiant de requête pour éviter un doublon. En cas de verrou, consulter l’opération en cours. Si l’opération est interrompue, conserver son état et suivre la procédure approuvée. Le chemin de livraison SSH ne doit pas contourner les contrôles du service pour un projet raccordé.

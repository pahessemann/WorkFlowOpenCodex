# Tunnel SSH pour un retour de connexion local

Lorsqu’un service de l’atelier utilise une adresse de retour `127.0.0.1` sur le poste, vérifier si l’environnement fournit déjà un transfert SSH du port local vers le port distant. Réutiliser ce tunnel plutôt que d’en créer un pour chaque opération. Les ports, l’alias SSH et les éventuelles tâches planifiées sont propres à chaque installation et restent dans sa configuration privée.

Sur Windows, vérifier l’écoute avec `Test-NetConnection 127.0.0.1 -Port <port> -InformationLevel Quiet` et la configuration effective avec `ssh -G <alias> | Select-String '^localforward '`. Un port ouvert ne suffit pas à prouver qu’il appartient au tunnel ni qu’un service distant répond. Vérifier au besoin le processus et la disponibilité du service.

Si le tunnel manque, utiliser les instructions privées de l’installation. Une relance non interactive peut utiliser `ssh -N -o BatchMode=yes -o ExitOnForwardFailure=yes <alias>` ; ne pas créer de doublon. Si une authentification interactive est nécessaire, arrêter et demander à l’utilisateur. Ne pas enregistrer de mot de passe ni de clé dans le workflow ou ses journaux.

Si une tâche Windows doit maintenir le tunnel, vérifier son utilisateur, son déclencheur, ses conditions d’alimentation et sa durée maximale. Ne modifier la configuration SSH ou la tâche qu’en conformité avec les instructions et autorisations propres à l’installation.

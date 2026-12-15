# Passerelle de tests et de commandes sur un poste Windows

Pour un relais entre hôtes, suivre la [coordination du pilote](coordination.md). Conserver le même identifiant de demande et le mandat. Un défaut de liaison ne prouve ni l’échec du dépôt ni l’arrêt du travail. Vérifier la file, l’activité et les preuves avant tout nouvel envoi. Le résultat doit encore être intégré par le demandeur.

Cette intégration optionnelle relie un hôte d’exécution au poste capable de jouer un scénario Windows. `ORGANISATION.md` définit les machines, les actions déléguées, les réglages système et les limites. Configurer le registre, le canal de communication, les accès non interactifs, le dossier de travail et les gardes de ressources dans `poste.local.json`. Le pilote utilise les rôles techniques `local` et `atelier`. L’alias SSH est propre à l’installation.

## Déposer et relever une recette

- `poste deposer <campagne> <ID> --fiche <f>` met la tâche en file. La fiche précise le scénario, la révision, le dossier, les commandes et les preuves attendues. La tâche en attente du poste libère sa place d’admission.
- `poste relever` traite la file sur le poste quand `passerelle.actif` est activé. `poste file` présente la file et le dernier signe de vie. Une tâche planifiée peut assurer la relève. Le nombre de voies et les seuils CPU, RAM et disque relèvent de la configuration de l’hôte.
- Les voies secondaires prennent des tâches distinctes. La voie principale gère les réglages de veille et d’impression si ces fonctions sont activées. Pour le test d’impression PDF, vérifier la disponibilité de `Microsoft Print to PDF`, puis restaurer les réglages même en cas d’échec.
- `poste rendre` renvoie un résultat et ses preuves. À la reprise, lire `retours_poste`. Un échec d’environnement demande un diagnostic et un changement vérifié avant redépôt. `poste retirer <tâche|ID> --motif "<raison>"` exclut une tâche de la relève. Vérifier la raison avant toute réintégration.

## Demander une commande

Si la tâche exige un code, un CAPTCHA ou un choix humain, ouvrir dès le départ un chat interactif sur le poste. Le responsable intervient directement dans l’interface. La passerelle exécute ses agents dans une fenêtre cachée.

`poste demander --shell powershell|ssh:<alias> --objet "<résultat>" --script-stdin` soumet une commande à la passerelle. `--agent --fiche-stdin` permet de transmettre une tâche à un agent du poste. Utiliser uniquement les accès et opérations couverts par le mandat. Ne pas confondre l’accès réseau du poste avec une autorisation d’utiliser la cible. Tant que le poste est hors ligne, suivre l’identifiant de la demande existante.

### Durée et reprise d’une demande agent

Avec `poste demander --agent --fiche-stdin`, la durée d’exécution par défaut est `passerelle.delai_max_min` converti en secondes (180 minutes en l’absence de configuration). Pour un autre délai, passer `--delai <secondes>` au dépôt. L’agent accepte un entier de 10 secondes au maximum configuré. Une tâche déjà déposée garde son délai. Pour un script, le défaut reste 300 secondes et le maximum 3 600 secondes.

`--attendre <secondes>` borne uniquement l’attente du demandeur. À son expiration, consulter `poste resultat <tâche>` avec le même identifiant.

Après une interruption, le superviseur publie `retour.md` et `resultat.json` dans le dossier `poste/retours/<tâche>/` du registre. Il conserve le rapport partiel et transfère le contenu de `preuves/`. Le retour indique les preuves absentes ou restées sur le poste. Si le superviseur s’arrête, l’écoute reprend le rendu à son prochain démarrage.

Si aucun rendu n’arrive dans les 120 secondes suivant le délai, l’écoute sur atelier écrit un bilan d’expiration et autorise un second essai. Après la seconde expiration, le résultat est `environnement`. Les rapports des essais restent dans `essai-1/` et `essai-2/`. Les preuves du premier gardent le chemin `preuves/`, celles du second se trouvent dans `essai-2/preuves/`. Pendant le réessai, `poste resultat <tâche>` indique le chemin du retour précédent. Un rendu reçu après expiration complète les fichiers de son essai dans `retour-poste.md` et `resultat-poste.json` sans modifier le verdict courant.

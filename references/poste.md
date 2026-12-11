# Passerelle de tests et de commandes sur un poste Windows

Cette intégration optionnelle relie un hôte d’exécution au poste capable de jouer un scénario Windows. `ORGANISATION.md` définit les machines, les actions déléguées, les réglages système et les limites. Configurer le registre, le canal de communication, les accès non interactifs, le dossier de travail et les gardes de ressources dans `poste.local.json`. Le pilote utilise les rôles techniques `local` et `atelier`. L’alias SSH est propre à l’installation.

## Déposer et relever une recette

- `poste deposer <campagne> <ID> --fiche <f>` met la tâche en file. La fiche précise le scénario, la révision, le dossier, les commandes et les preuves attendues. La tâche en attente du poste libère sa place d’admission.
- `poste relever` traite la file sur le poste quand `passerelle.actif` est activé. `poste file` présente la file et le dernier signe de vie. Une tâche planifiée peut assurer la relève. Le nombre de voies et les seuils CPU, RAM et disque relèvent de la configuration de l’hôte.
- Les voies secondaires prennent des tâches distinctes. La voie principale gère les réglages de veille et d’impression si ces fonctions sont activées. Pour le test d’impression PDF, vérifier la disponibilité de `Microsoft Print to PDF`, puis restaurer les réglages même en cas d’échec.
- `poste rendre` renvoie un résultat et ses preuves. À la reprise, lire `retours_poste`. Un échec d’environnement demande un diagnostic et un changement vérifié avant redépôt. `poste retirer <tâche|ID> --motif "<raison>"` exclut une tâche de la relève. Vérifier la raison avant toute réintégration.

## Demander une commande

`poste demander --shell powershell|ssh:<alias> --objet "<résultat>" --script-stdin` soumet une commande à la passerelle. `--agent --fiche-stdin` permet de transmettre une tâche à un agent du poste. Utiliser uniquement les accès et opérations couverts par le mandat. Ne pas confondre l’accès réseau du poste avec une autorisation d’utiliser la cible. Tant que le poste est hors ligne, suivre l’identifiant de la demande existante.

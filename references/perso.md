# Projet personnel · 4.8.0

## Dans ACCUEIL sur le poste

| Demande | Effet |
| --- | --- |
| `$dev perso --hote local <sujet>` | Espace personnel sur le poste |
| `$dev perso --hote atelier <sujet>` | Espace personnel sur un atelier Linux via SSH |
| `$dev perso <sujet>` | Choix automatique si un seul hôte répond. Si les deux répondent, demander « Poste ou atelier ? » |

Une question sur la commande appelle une explication. Une commande sans sujet appelle uniquement une question sur le besoin. AIDE explique, ACCUEIL ouvre sur demande explicite. Ne jamais lancer un projet pour tester une commande citée. Si une destination choisie est indisponible, suspendre sans repli. Aucun choix n’autorise une deuxième ouverture.

## Préparer chaque hôte

Créer `~/Perso-Codex` sous le compte de travail, hors de toute arborescence professionnelle. Sous Linux, réserver les droits au propriétaire. Préparer une image Docker locale avec `/bin/sh`, puis définir `WORKFLOW_PERSO_IMAGE` avec son identifiant complet `sha256:…` dans la session du pilote. L’image et les chemins personnels restent propres à la machine. Le moteur utilise Docker Desktop Linux sur Windows et le contexte local par défaut sous Linux.

Pour utiliser un atelier depuis Windows, définir `WORKFLOW_PERSO_SSH` avec un alias SSH déjà vérifié. L’environnement non interactif de destination doit aussi connaître son image. Vérifier la sonde avant toute ouverture.

## Ouverture vérifiée

Avant toute lecture métier, utiliser les seuls scripts [perso.mjs](../scripts/perso.mjs) et [perso-codex.mjs](../scripts/perso-codex.mjs). Ne charger ni politique, ni mémoire, ni configuration professionnelle. Ne jamais passer par le connecteur 4.6 pour créer un projet personnel. Ne jamais envoyer une demande personnelle au lanceur de cadrage professionnel ou aux registres du pilote.

1. Conserver un UUID neuf par demande, y compris si l’hôte reste à choisir. Utiliser les API Codex App du poste avec la fonction `ouvrirPersonnel(tools,{sujet,hote,requete})` de perso-codex.mjs. Dans l’environnement d’outils du chat, reprendre la fonction installée vérifiée et ses appels. Pour une sélection automatique, omettre hote. Le sujet est le texte initial seul. Ne jamais transférer de conversation. En cas de retour choisir, reprendre le même UUID et le choix de la personne responsable.
2. Le service vérifie le moteur isolé sur la destination. Il réserve l’hôte avant l’effet et prépare les fichiers. Le chat natif est créé sur le poste hors de tout projet de société. Son dossier local sert au dialogue uniquement, y compris quand les fichiers résident sur atelier. Le chat reçoit les consignes, le sujet seul et l’accès au script personnel. Le code de travail est lancé sur la destination. Le réseau du conteneur est désactivé. Les outils et dépendances disponibles sont ceux de l’image locale. Aucune exécution de remplacement sur la machine hôte.
3. Vérifier la présence dans la barre latérale native, le premier message, la destination et le reçu avant de donner le lien. Si l’affichage tarde ou si un appel échoue après création, appeler `ouvrirPersonnel(tools,{requete,hote,relecture:true})`. Garder le même identifiant et la même destination. En cas de doute, rechercher le marqueur sur toutes les pages du poste et relire le fil. Une absence incertaine ne justifie jamais un nouvel envoi. Un reçu 4.6 appartient au service antérieur. Ne pas le réémettre ni importer le contenu sans accord.
4. Si le pilote de bureau n’est pas disponible, `node scripts/pilote.mjs perso --hote atelier "exemple"` ne fait qu’indiquer la disponibilité et la prochaine étape. Un espace préparé seul ne prouve aucune ouverture.

## Travail dans le fil

Le fil personnel utilise exclusivement `node "$HOME/.agents/skills/dev/scripts/perso.mjs"` avec un objet JSON UTF-8 sur l’entrée standard. Les champs sont `action` égal à `travail`, `hote`, `requete` et `commande` (script sh). Émettre depuis le dossier neutre du fil confirmé, sans altérer CODEX_THREAD_ID. Lire d’abord PROJET.md et CONSIGNES.md dans /projet. Adapter le cadrage au sujet, une question à la fois si nécessaire. Conserver les décisions dans ce seul espace.

Chaque demande dispose de son propre dossier sous `~/Perso-Codex`. Le conteneur ne monte que le projet. La session Codex conserve les droits du compte utilisateur.

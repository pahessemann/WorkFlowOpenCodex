# Tableau de bord local — `$dev tableau`

`$dev point` réunit les campagnes, les cadrages et les développements indépendants du poste et de l’atelier. Les décisions et blocages sont regroupés par travail. [Guide](point.md)

En 4.6.0, vérifier le profil avant toute lecture privée. Pour `perso`, utiliser le routage isolé. `global` et `decisions` appliquent les droits de la source. Une réponse dans le tableau passe par le pilote. Voir le [guide ACCUEIL](accueil460.md).

Pour lire la [coordination](coordination.md), distinguer le CADRE principal du projet, les spécialistes temporaires et l’orchestrateur de campagne. Interpréter le suivi des demandes comme dans [le point](point.md). Préserver les libellés privés neutres. Avant une relance ou une création, vérifier le responsable, la révision et l’activité auprès du pilote. Un affichage ancien ou un délai dépassé ne prouve pas l’arrêt.

Le serveur `scripts/tableau.mjs` écoute sur `127.0.0.1`. Il affiche l’état des campagnes, les actions attendues, leurs blocages, les ressources et les chats. Les commandes `tableau servir`, `tableau url` et `tableau arret` permettent de gérer le serveur. Le port effectif figure dans `tableau.json` si le port choisi était indisponible. Le démarrage planifié et le navigateur utilisé dépendent de l’installation.

Les données proviennent du pilote. Un chat libre ouvert depuis ACCUEIL reste hors du tableau, y compris son sujet. En topologie distribuée, le tableau a besoin du registre distant, de l’alias SSH et du chemin du pilote distant. Le cache conserve le dernier résultat et sa date si une lecture échoue. La maquette à données fictives se trouve sur `/maquette.html`.

## API et actions

- `/api/point`, `/api/chats`, `/api/campagnes`, `/api/version` et `/api/journal` exposent les données de suivi.
- `POST /api/action` vérifie le jeton de session, l’origine locale, l’action et ses paramètres. Chaque action appelle la commande correspondante du pilote et restitue son refus le cas échéant.
- Pause, reprise, relance, ouverture de chat, ménage, décision globale et choix du compte s’utilisent dans les limites d’`ORGANISATION.md`. Le journal identifie le tableau comme source de la demande.
- Pour une livraison sur plan, présenter le texte et vérifier au moins huit caractères de son SHA-256 avant d’enregistrer le GO. Un projet à livraison réservée conserve cette protection.

Les tests du serveur avec pilote simulé sont dans `scripts/tableau.test.mjs`.

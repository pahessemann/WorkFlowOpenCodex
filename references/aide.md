# 🏠 ACCUEIL et ❓ AIDE

## Coordination par projet · 4.12.0

Pour plusieurs cadrages du même projet professionnel, lire [la coordination par projet](projet412.md). Un seul principal arbitre. Les spécialistes gardent leurs fils. Les lectures compatibles avancent ensemble. Avant une opération commune, vérifier le mandat et le droit sur le registre de référence. Un conflit suspend uniquement le travail concerné.

**ACCUEIL · 4.11.1**

Pour une nouvelle demande de travail dans ACCUEIL, le profil professionnel est le choix par défaut. Une demande de cadreur en langage courant suffit. Sans indication personnelle, ouvrir le cadreur professionnel sans demander « pro ou perso ? », même si le dépôt reste à identifier. Le nom seul ne prouve aucun rattachement. Réserver le parcours personnel à une demande personnelle explicite ou à un contexte personnel vérifié. Un chat libre reste hors workflow. Conserver le profil des fils existants. Si des indications se contredisent, suspendre et poser une seule question ciblée. Ne jamais changer de profil après un refus.

Exemple, « J’ai besoin d’un cadreur pour deux correctifs sur le portail » ouvre un cadreur professionnel. « Mon projet » ne signifie pas « projet personnel ». Le cadreur peut identifier le dépôt ensuite, avant toute modification.

Après une mise à jour, les nouveaux fils ACCUEIL, AIDE et RELAIS confirment leur rôle et leur version. Les anciens fils sont archivés après vérification. [Guide](usages.md)

Depuis ACCUEIL, `$dev perso --hote local <sujet>` ou `$dev perso --hote atelier <sujet>` ouvre un espace isolé. Le projet crée ses propres documents. Un hôte indisponible suspend la demande. [Guide](perso.md)

En 4.6.0, vérifier le profil avant toute lecture privée. Pour `perso`, utiliser le routage isolé. `global` et `decisions` appliquent les droits de la source. Une réponse dans le tableau passe par le pilote. Voir le [guide ACCUEIL](accueil460.md).

Les deux chats du poste ont des identifiants distincts et se retrouvent dans `00 Accueil`. `$dev accueil` mène au chat historique renommé 🏠 ACCUEIL. `$dev aide` mène au chat d’assistance ❓ AIDE, rangé à côté.

## Poser une question dans AIDE

Demandez par exemple « Que fait `$dev discuter catalogue` ? ». AIDE répond en français, explique la commande et peut indiquer la référence à lire. Si vous demandez « ouvre un chat pour classer trois mots », AIDE indique `$dev accueil` et la demande à y reprendre. Il vous laisse lancer cette ouverture depuis ACCUEIL. La même règle vaut pour une commande de travail donnée à AIDE.

## Ouvrir depuis ACCUEIL

| Dans ACCUEIL | Réponse |
| --- | --- |
| « Comment cadrer une idée ? » ou « Que fait `$dev cadrage exemple` ? » | Répondre ici. Une commande citée dans une question ou un exemple reste du texte. |
| « Ouvre un chat libre pour classer les mots poire, abricot et cerise » | Ouvrir un chat ordinaire sur le poste, sans projet par défaut. |
| « Ouvre un chat libre dans le projet Démo pour classer ces trois mots » | Retrouver le projet demandé dans l’application et y ouvrir le chat ordinaire local. |
| `$dev cadrage catalogue de démonstration` ou `$dev discuter catalogue` | Transmettre la commande explicite au [lanceur](lanceur.md) avec `--depuis-role AIDE` et le modèle effectif. Suivre la destination qu’il indique. |
| « Ouvre le chat pour le catalogue » avec plusieurs destinations plausibles | Poser une seule question sur la destination et attendre la réponse avant toute ouverture. |

### Demander un cadreur

Pour une demande explicite de cadreur dans le workflow, utiliser le [lanceur](lanceur.md#ouvrir-un-cadreur) et afficher le fil qu’il renvoie par son identifiant. « Ouvre un cadreur pour reprendre le catalogue » désigne le sujet. Avec la préférence de fil neuf, ouvrir un nouveau chat directement. « Rouvre le cadreur précédent du catalogue » demande une réouverture explicite via `--garder`. La création d’un chat seule n’autorise aucun travail supplémentaire.

### Ouvrir un chat libre

Utiliser la création native `create_thread` avec un premier message autonome dans `prompt`. Inclure la tâche et les seuls éléments désignés pour ce chat. Omettre l’historique d’ACCUEIL, son profil de rôle, sa fiche et ses consignes de suivi. Choisir `target.type = projectless` par défaut. Pour un projet explicitement choisi, retrouver son `projectId` avec `list_projects`, puis utiliser cet identifiant, `target.type = project` et `environment.type = local`. Si ce projet est introuvable, le signaler avant de créer le chat.

Le destinataire commence la tâche dès son premier tour et applique les règles générales de la machine et celles du dossier choisi. Cette ouverture se fait sans lanceur, inscription au pilote, ligne d’état imposée, issue, campagne ou écriture Linear. Le sujet reste hors du registre, des rapports, du tableau et des textes d’état d’ACCUEIL. Après une ouverture libre réussie, terminer par la ligne exacte « ✅ TERMINÉ · Ouverture vérifiée · Toi : rien ». Le lien vérifié figure dans le corps de la réponse.

Relire le chat par identifiant avec `read_thread`. Vérifier sa destination, son premier message et le démarrage du premier tour, puis rendre son lien cliquable. Utiliser le lien renvoyé par l’application ou la forme `codex://threads/<id>` avec cet identifiant vérifié. En cas de retour interrompu, rechercher le résultat avec `list_threads` puis vérifier les mêmes éléments sur l’identifiant retrouvé avant de rendre son lien. Si le résultat reste indéterminé, le signaler sans lien de succès ni nouvelle création. Reprendre la création seulement après avoir établi son échec.

### Consulter sur place

Pour [le point](point.md), recopier le rapport intégral du pilote avec ses rubriques et sa ligne d’état. Pour [le tableau](tableau.md), ouvrir l’URL de session rendue par `tableau servir` dans le navigateur prévu par l’installation. Pour `$dev etat chats`, partir de `pilote.mjs chats` et des seuls chats suivis. Utiliser l’état neutre du registre pour les chats privés. Lire le dernier message uniquement pour les chats locaux suivis et non privés et le passer à `etat chats --chats-stdin`.

## Retrouver ou actualiser ACCUEIL

1. **Inventaire.** Sur le poste, consulter les chats locaux actifs et archivés, en paginant si nécessaire. Relever `id`, `titre`, `archive`, `modele` (modèle effectif du chat), `dossier` et `position` (1 pour le premier). Utiliser `node <pilote> accueil --chats-fichier <inventaire.json>`. Le pilote retrouve l’identifiant enregistré dans `aide.json` sous le répertoire d’état. Un chat libre homonyme reste intact. Si le pilote répond `verifier`, relire le chat par identifiant et compléter l’inventaire. Hors migration, fournir `--inventaire-complet` uniquement après avoir vérifié son absence dans toutes les pages actives et archivées.
2. **Migration en place.** Exécuter `node <pilote> accueil migrer --chats-fichier <inventaire.json>`. Inclure le modèle observé et, si elle existe, l’empreinte du marqueur reçu. Pour `maj`, conserver le modèle effectif, renommer le chat enregistré `🏠 ACCUEIL` et le placer en tête de `00 Accueil` en préservant l’ordre des autres chats. Relire le fil. Poster le `message` fourni seulement si son marqueur manque. Après interruption, reprendre les vérifications sur le même identifiant.
3. **Confirmation.** Dans l’application, relire le titre, le modèle effectif, le dossier, la position et le marqueur reçu. Fournir ces observations sous forme de tableau JSON avec les champs `id`, `titre`, `modele`, `dossier`, `position` et `empreinte` (valeur lue dans le marqueur). Exécuter `node <pilote> accueil confirmer <id> --chats-fichier <observations.json>`. `$dev accueil` retrouve ensuite ce même chat avec son historique. Pour `ouvrir`, ouvrir le chat sans poster de message.
4. **Création.** Suivre le bloc `creation` lorsque le pilote répond `creer`. Utiliser le modèle et le premier message fournis, puis vérifier dans l’application le nouvel identifiant, le titre, le rangement et la réception de la consigne. Exécuter `node <pilote> accueil enregistrer <id> --modele <modèle>`. En cas de remplacement vérifié, reprendre aussi `--remplace <ancien_id>` du plan. Réserver `--recreer` à une demande explicite de repartir avec un contexte neuf. Après vérification du nouveau chat, attendre la fin d’un tour actif avant d’archiver les seuls identifiants prévus par le plan. Si l’application ne permet pas l’étape requise, indiquer l’action restante.

## Retrouver ou préparer le chat d’assistance

Exécuter `node <pilote> aide --chats-fichier <inventaire.json>` sur le poste. Pour `creer`, utiliser le premier message d’assistance fourni, puis ranger ❓ AIDE juste après 🏠 ACCUEIL. Relire le modèle, le titre, la section et le premier message sur son identifiant distinct. Enregistrer cet identifiant avec `node <pilote> aide enregistrer <id> --modele <modèle>`. Pour `maj`, relire le marqueur d’AIDE et confirmer avec `node <pilote> aide confirmer <id> --chats-fichier <observations.json>`. Pour `ouvrir`, retrouver le chat enregistré sans nouvelle création.

Le pilote conserve le rôle technique `AIDE` pour les deux chats. Le canal `accueil` utilise le registre historique `aide.json`, le canal `aide` utilise `assistance.json`. En cas de conflit d’identifiants, relire les deux chats dans l’application avant de poursuivre.

Le [ménage](menage.md) protège ACCUEIL et AIDE, y compris avec `appliquer tout`. Les chats sortent du périmètre du [nettoyeur](nettoyeur.md). Utiliser les identifiants enregistrés pour distinguer les deux chats, même si leurs titres affichés changent. En cas de retour arrière de la migration, rétablir l’ancien titre et les consignes précédentes sur le même identifiant. Les chats libres déjà ouverts restent disponibles.

## 🪄 PROMPTEUR · 4.10.0

$dev prompt ou $dev p retrouve le principal de 04 Prompts. $dev p point retrouve les brouillons, $dev p perso prépare un sujet isolé. ACCUEIL propose ce rôle pour clarifier une intention. Une demande directe de CADRE ouvre toujours un fil neuf. Le GO de transmission reste limité à la version et au destinataire présentés. Voir references/prompteur.md.

## Actualisation · 4.13.0

Suivre [le protocole de mise à jour dans le même fil](actualisation.md) à chaque installation, correctifs compris. Renouveler séparément les chats d’usage. Distinguer une version installée d’une lecture confirmée.

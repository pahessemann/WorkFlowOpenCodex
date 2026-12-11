# Aide — `$dev aide [--recreer]`

Une seule commande donne toujours accès au chat d'aiguillage `❓ AIDE · workflow` : elle ouvre le chat enregistré ou indique comment le créer ou l’actualiser.

## Registre

`.pilote/aide.json` (dossier `etat` de `poste.local.json`) : `chat_id`, `titre`, `dossier`,
`modele`, `cree_le`, `skill_hash` (empreinte du `SKILL.md` à la création ou au dernier
avis de mise à jour).

## Déroulé (agent qui reçoit `$dev aide`)

1. Lister les chats de l'hôte local, actifs **et** archivés (`list_threads`, puis
   `list_threads` en mode `history` avec `archived: true`), et garder ceux dont le titre est
   exactement `❓ AIDE · workflow` : `[{ id, titre, archive, maj }]`.
2. `node <pilote> aide --chats-fichier <fichier.json> [--recreer] [--indisponible gpt-6-luna]`.
   Le script décide, sans rien toucher :

| Situation | `action` | Ce que fait l'agent |
| :--- | :--- | :--- |
| Chat enregistré, actif, `skill_hash` à jour | `ouvrir` | Ouvre le chat, ne poste rien |
| Chat enregistré, `SKILL.md` modifié depuis | `maj` | Poste la ligne `message` (« ℹ SKILL.md mis à jour le <date> : relis-le avant de répondre »), puis `pilote.mjs aide enregistrer <id>`, puis ouvre |
| Aucun chat actif (absent, supprimé, archivé) | `creer` | Crée le chat (bloc `creation`), le range, l'enregistre, l'ouvre. Un ancien chat archivé reste archivé |
| Chat actif non enregistré (créé hors `$dev aide`) | `creer` | Archive l'ancien dans `99 Archives`, puis crée |
| `--recreer` | `creer` | Archive le chat actuel dans `99 Archives`, puis crée un chat neuf (contexte vierge) |
| Plusieurs chats actifs de ce titre | selon le cas | Garde le plus récent, archive les autres (`archiver`) et le signale |

3. Si un chat à archiver est en plein tour, attendre la fin du tour avant de l'archiver.
4. Rendre compte en 3 lignes au plus : action, chat, signalements (doublons, modèle de secours).

**Idempotence** : deux appels successifs ne créent jamais deux chats ; le second répond `ouvrir`.

## Création

- **Dossier** : `00 Accueil`, créé s'il manque et placé avant `01 Campagnes` ; le chat est mis
  en tête du dossier. L'application ne permet pas qu'un chat soit à la fois épinglé et rangé
  dans un dossier : le chat AIDE est rangé dans `00 Accueil`, en tête, et n'est pas épinglé.
- **Titre exact** : `❓ AIDE · workflow`, sans suffixe d'état.
- **Modèle** : lire `modeles.aide` dans la configuration de l’hôte. Vérifier le repli annoncé par le pilote si le modèle est indisponible.
- **Hôte** : le poste local (chat sans projet).
- **Premier message** : le bloc `creation.premier_message`, tel quel.
- Puis : `node <pilote> aide enregistrer <chat_id> --modele <modèle>`.

## Sans outil de pilotage des chats

Si l'agent ne peut pas créer, ranger, archiver ou ouvrir un chat par programme, il affiche la
marche à suivre à la main : dossier, titre exact, modèle et premier message à coller. Il
enregistre ensuite l'identifiant que le responsable lui donne (`aide enregistrer`), pour que le
registre reste à jour.

## Aiguillage et suivi

Le chat AIDE explique le workflow et oriente les demandes couvertes par le mandat. Pour lancer une commande, utiliser le [lanceur](lanceur.md) avec le modèle réel du chat et une fiche de contexte. Pour une évolution, retrouver le chat ARCHI enregistré. Vérifier la réception de la fiche avant de conclure.

Pour un [point des campagnes](point.md), restituer le rapport du registre configuré. Pour l’état des chats, consulter d’abord le registre (`pilote.mjs chats`). Utiliser l’état neutre enregistré pour les chats privés. Pour les seuls chats locaux suivis par `$dev` et non privés, fournir les identifiants et derniers messages à `etat chats --chats-stdin`. Conserver l’origine et la fraîcheur des données distantes.

Pour ouvrir le [tableau local](tableau.md), `tableau servir` démarre ou retrouve le serveur et fournit son URL de session. Ouvrir cette URL dans le navigateur prévu par l’installation. Une consultation ne demande aucune action sur la page.

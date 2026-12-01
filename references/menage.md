# Ménage des chats — `$dev menage` et `$dev menage appliquer`

Le ménage ne s'occupe que des chats. Worktrees, branches, processus et caches relèvent de `$dev nettoyeur`.

## Analyse (lecture seule) : `node <pilote> menage --chats-fichier <f> [--linear-fichier <f>]`

Modèle : routeur `pilotage leger`. L'agent fournit la liste des chats des deux hôtes, sous la forme `[{ id, titre, hote, archive, maj, dossier }]` lue avec `list_threads`, en incluant les dossiers de la barre latérale. Il peut fournir en option l'état Linear des issues liées. `pilote.mjs` confronte ces chats au registre des deux hôtes, aux campagnes et à la taille des sessions.

| Catégorie | Critère | Action | Sûre |
| :--- | :--- | :--- | :---: |
| `a_cloturer` | objet clos (issue close, campagne close), titre sans ✅ | bilan posté, puis titre en ✅ | oui |
| `a_archiver` | ✅ depuis plus de `chats.archive_apres_heures` (1 h ; le réveil d'atelier l'archive déjà de lui-même, v2.6.2) | déplacer dans `99 Archives` et archiver | oui |
| `mal_nomme` | titre non conforme au §2.1 ou mauvais dossier | renommer, ranger | oui |
| `hors_registre` | chat inconnu du registre | rattacher (sûr) ; rôle illisible : archivage proposé | oui / non |
| `doublon` | même rôle et même objet | garder le plus récent, archiver l'autre | non |
| `dormant` | aucune activité depuis `chats.dormant_jours` (14), objet non clos | demander : reprendre, mettre en pause ou archiver | non |
| `sans_ligne` | dernier message sans ligne d'état (relevé par le réveil, v2.5) | rappeler la règle au chat | non |
| `trop_lourd` | contexte estimé au-delà de `chats.seuil_contexte` | fiche de reprise, recréation, archivage de l'ancien | non |

En tête du rapport viennent les rappels : `⏸ GO` en attente depuis plus de 24 h, et `⛔` depuis plus de 48 h. Viennent ensuite une ligne par chat (numéro, titre, catégorie, action, sûre ou non), puis les totaux et la commande pour appliquer. Le rapport fait 40 lignes au plus. Au-delà, il donne un résumé par catégorie, et le détail va dans `.pilote/menage/<date>.md`. L'analyse est gardée dans `.pilote/menage/derniere.json`.

## Application : `node <pilote> menage appliquer surs | <numéros> | tout`

- `surs` : seulement les actions sûres. `<numéros>` : les lignes choisies, sûres ou non. `tout` : tout, sauf les chats dormants.
- Sur atelier, `pilote.mjs` applique lui-même : renommer, ranger, archiver et poster, par l'app-server. Pour les chats du poste, il rend `operations_outil`, que l'agent applique avec les outils de l'application (`set_thread_title`, `move_thread_to_sidebar_section`, `set_thread_archived`).
- **Garde-fous** : archiver ne supprime jamais rien. Les chats `❓ AIDE`, `🏛 ARCHI` et les chats de campagne en cours ne sont jamais archivés. Chaque action est inscrite au registre avec sa date (`historique`).
- **`🏛 ARCHI`** : jamais archivé, clos ni recréé par le ménage, même avec `appliquer tout`. Il peut être rattaché au registre et signalé `trop_lourd` (action à décider, sans opération automatique) : ARCHI écrit alors sa fiche de reprise et Paul le recrée à la main (`archi.md`).

## Passage hebdomadaire

`menage.hebdo` (lundi 08:00) : une automatisation du poste lance l'analyse et applique `surs`, puis poste dans `❓ AIDE` un rapport de 10 lignes au plus (ce qui a été fait, ce qui attend une décision). Le digest de chaque campagne affiche « Ménage : N actions en attente de décision » quand N > 0.

## Archivage automatique : fin d'un chat (v2.15.3)

Le réveil range dans `99 Archives`, après `chats.archive_apres_heures` (1 h), tout chat terminé :

- ligne `✅ TERMINÉ` ou statut `clos`, sauf chat d'une issue encore ouverte ;
- **issue close** : chat lié à une issue close, quelle que soit sa dernière ligne (l'issue est aussi lue dans le sujet d'un cadreur, ex.
  `deblocage-DEV-1050`, `fusion-DEV-1385`, `livraison-DEV-1360`) ;
- **inactif** : aucune activité depuis `chats.inactif_archive_heures` (48 h), sauf GO de Paul attendu (`⏸`) et chat `DEV` d'une issue ouverte ;
- **campagne close** : dès `pilote.mjs campagne cloturer <nom>` (v3.6.1), le chat de campagne est archivé tout de suite s'il est au repos, sinon au prochain réveil, sans délai ; pour une campagne close autrement, quand son 📘 BILAN est terminé ou `chats.campagne_close_archive_heures` après la clôture (24 h par défaut ; 1 h sur atelier).

Jamais : `❓ AIDE`, `🏛 ARCHI`, une campagne en cours, un chat en plein tour, ni un chat qui attend Paul (statut `attente_go` ou ligne `⏸`), y compris le chat d'une campagne close (v3.6.3, D78 : des retouches demandées après la clôture peuvent attendre un GO). L'archivage est réversible (désarchiver dans l'application).

Sur le poste (v2.16), la passerelle applique les mêmes règles aux chats du workflow du poste (✅ depuis 1 h, inactif 48 h), jamais aux
chats libres de Paul (`poste.md`).

v2.18 : un chat `💬 PROJET` (discussion, `discuter.md`) est rangé par le réveil après 24 h sans activité (`chats.discussion_archive_heures`), ou 1 h après sa ligne `✅`.

## Procédure de clôture (v2.22.1)

1. À la clôture d’une campagne, son orchestrateur poste le bilan, puis pose le titre ✅ sur son chat (set_thread_title), dans le même tour.
2. À chaque ménage, l’agent relit la liste ouverte des chats (list_threads), la passe à menage --chats-fichier, et applique les actions sûres.
3. Un chat terminé (campagne close, cadreur ✅, développeur fini) est rangé ensuite ; un chat encore ouvert est gardé, avec la raison au rapport.
4. Les chats d’atelier s’archivent par l’application (set_thread_archived), pas par le script du poste.

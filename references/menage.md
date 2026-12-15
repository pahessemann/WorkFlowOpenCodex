# Ménage des chats — `$dev menage` et `$dev menage appliquer`

Le ménage ne s'occupe que des chats. Worktrees, branches, processus et caches relèvent de `$dev nettoyeur`.

## Vérifier avant toute opération

Même avec `appliquer tout`, protéger le CADRE principal d’un projet ouvert, les participants à une demande non clôturée et les transferts en cours. Ces protections s’appliquent aux deux hôtes, au réveil et au rangement automatique, même après 48 heures d’inactivité ou la clôture d’une issue. Un spécialiste temporaire peut être rangé après intégration de son résultat si les autres conditions sont réunies.

Vérifier le rattachement et l’activité auprès du [pilote](coordination.md) avant l’analyse et de nouveau avant application. Écarter les chats libres et ceux d’un autre workflow. En cas d’incertitude sur le responsable ou l’arrêt de l’ancien agent, conserver les chats et diagnostiquer. Pour une conversation interactive, proposer [le transfert vérifié](clear.md) et attendre la demande explicite.

## Analyse (lecture seule) : `node <pilote> menage --chats-fichier <f> [--linear-fichier <f>]`

Modèle : routeur `pilotage leger`. L'agent fournit la liste des chats des hôtes raccordés, sous la forme `[{ id, titre, hote, archive, maj, dossier }]` lue avec `list_threads`, en incluant les dossiers de la barre latérale. Avant toute consultation de Linear, limiter la liste aux identifiants d’issues explicitement liés aux chats suivis ou présents dans leur campagne. L’état de ces issues peut être fourni au pilote. `pilote.mjs` confronte ces chats au registre des deux hôtes, aux campagnes et à la taille des sessions.

| Catégorie | Critère | Action | Sûre |
| :--- | :--- | :--- | :---: |
| `a_cloturer` | objet clos (issue close, campagne close), titre sans ✅ | bilan posté, puis titre en ✅ | oui |
| `a_archiver` | ✅ depuis plus de `chats.archive_apres_heures` (1 h ; le réveil d'atelier l'archive déjà de lui-même, v2.6.2) | déplacer dans `99 Archives` et archiver | oui |
| `mal_nomme` | titre non conforme au §2.1 ou mauvais dossier | renommer, ranger | oui |
| `doublon` | même rôle et même objet | vérifier le responsable enregistré et les travaux en cours avant de proposer un rangement | non |
| `dormant` | aucune activité depuis `chats.dormant_jours` (14), objet non clos | demander : reprendre, mettre en pause ou archiver | non |
| `sans_ligne` | dernier message sans ligne d'état (relevé par le réveil, v2.5) | rappeler la règle au chat | non |
| `trop_lourd` | contexte estimé au-delà de `chats.seuil_contexte` | préparer la fiche selon les [seuils de contexte](../WORKFLOW.md#reprendre-un-chat) | non |

En tête du rapport viennent les rappels : `⏸ GO` en attente depuis plus de 24 h, et `⛔` depuis plus de le délai configuré. Viennent ensuite une ligne par chat (numéro, titre, catégorie, action, sûre ou non), puis les totaux et la commande pour appliquer. Le rapport fait 40 lignes au plus. Au-delà, il donne un résumé par catégorie, et le détail va dans `.pilote/menage/<date>.md`. L'analyse est gardée dans `.pilote/menage/derniere.json`.

## Application : `node <pilote> menage appliquer surs | <numéros> | tout`

- `surs` : seulement les actions sûres. `<numéros>` : les lignes choisies, sûres ou non. `tout` : tout, sauf les chats dormants.
- Sur atelier, `pilote.mjs` applique lui-même : renommer, ranger, archiver et poster, par l'app-server. Pour les chats du poste, il rend `operations_outil`, que l'agent applique avec les outils de l'application (`set_thread_title`, `move_thread_to_sidebar_section`, `set_thread_archived`).
- **Garde-fous** : archiver ne supprime jamais rien. Les chats `🏠 ACCUEIL`, `❓ AIDE`, `🏛 ARCHI`, le CADRE principal d’un projet ouvert, les participants aux demandes ouvertes et les chats de campagne en cours ne sont jamais archivés. ACCUEIL et AIDE ont chacun leur identifiant protégé. Un chat libre homonyme reste hors du ménage. Le registre conserve l’historique des actions ordinaires. Un suivi privé ne conserve que les métadonnées techniques.
- **`🏛 ARCHI`** : jamais archivé, clos ni recréé par le ménage, même avec `appliquer tout`. Une fois inscrit, il peut être signalé `trop_lourd` (action à décider, sans opération automatique) : ARCHI prépare sa fiche puis applique [la reprise vérifiée](clear.md).

## Passage hebdomadaire

Si un passage périodique est prévu dans `ORGANISATION.md`, configurer son horaire, les actions déléguées et la destination du rapport. `menage` seul fournit l’analyse.

## Archivage automatique : fin d'un chat (v2.15.3)

Le réveil range dans `99 Archives`, après `chats.archive_apres_heures` (1 h), tout chat terminé :

- ligne `✅ TERMINÉ` ou statut `clos`, sauf chat d'une issue encore ouverte ;
- **issue close** : chat lié à une issue close, quelle que soit sa dernière ligne (l'issue est aussi lue dans le sujet d’un spécialiste temporaire déjà rattaché, ex.
  `deblocage-DEMO-1`, `fusion-DEMO-2`, `livraison-DEMO-3`) ;
- **inactif** : aucune activité depuis `chats.inactif_archive_heures` (le délai configuré), sauf GO en attente (`⏸`) et chat `DEV` d'une issue ouverte ;
- **campagne close** : dès `pilote.mjs campagne cloturer <nom>` (v3.6.1), le chat de campagne est archivé tout de suite s'il est au repos, sinon au prochain réveil, sans délai ; pour une campagne close autrement, quand son 📘 BILAN est terminé ou `chats.campagne_close_archive_heures` après la clôture (24 h par défaut).

Jamais : `🏠 ACCUEIL`, `❓ AIDE`, `🏛 ARCHI`, le CADRE principal d’un projet ouvert, les participants à une demande ouverte, les chats en transfert, une campagne en cours, un chat en plein tour, ni un chat qui attend une décision (statut `attente_go` ou ligne `⏸`), y compris le chat d'une campagne close (des retouches demandées après la clôture peuvent attendre un GO). L'archivage est réversible (désarchiver dans l'application).

Sur le poste (v2.16), la passerelle applique les mêmes règles aux chats du workflow du poste (✅ depuis 1 h, inactivité au-delà du délai configuré), jamais aux
chats libres du responsable (`poste.md`).

v2.18 : un chat `💬 PROJET` (discussion, `discuter.md`) est rangé par le réveil après 24 h sans activité (`chats.discussion_archive_heures`), ou 1 h après sa ligne `✅`.

## Procédure de clôture (v2.22.1)

1. À la clôture d’une campagne, son orchestrateur poste le bilan, puis pose le titre ✅ sur son chat (set_thread_title), dans le même tour.
2. À chaque ménage, l’agent relit la liste ouverte des chats (list_threads), la passe à menage --chats-fichier, et applique les actions sûres.
3. Un chat terminé (campagne close, spécialiste libéré, développeur fini) est rangé ensuite ; un chat encore ouvert est gardé, avec la raison au rapport.
4. Les chats d’atelier s’archivent par l’application (set_thread_archived), pas par le script du poste.

## Identité du chat et confidentialité

L’analyse, l’application du lot et l’archivage sur le poste vérifient l’identifiant du chat auprès du registre ou de la campagne qui le référence. Les inscriptions des versions précédentes restent valides, sauf celles dont l’historique indique un rattachement automatique par titre. Pour confirmer l’une de ces anciennes entrées, utiliser `chat-inscrire` après vérification de l’identité. Un titre imitant le workflow, une pastille ✅ ou le dossier de l’application ne suffisent jamais à autoriser une opération.

Un lot antérieur au contrôle de périmètre doit être recalculé avant `menage appliquer`. Sur un lot récent, le pilote vérifie de nouveau le rattachement, l’hôte et le mode privé de chaque ligne. Les chats privés gardent leur libellé neutre dans les propositions, les opérations et les rapports d’archivage. Le ménage utilise leur état enregistré et écarte les rapprochements par sujet.

Pour un chat privé trop lourd, le ménage propose `$dev clear` dans le chat concerné. Sur le poste, `operations_outil` rend `proposer_clear` avec la consigne à poster. Sur l’hôte d’exécution, le pilote la transmet au chat. Une ancienne opération `recreer` reçue pour cet identifiant suit la même procédure. La fiche de reprise est transmise dans le premier message du remplaçant, sans copie dans le dossier `reprises/`.

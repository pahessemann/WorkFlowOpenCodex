# 💬 PROJET — discuter d'un projet sans rien déclencher (v2.18)

Cette commande explicite ouvre un chat de rôle PROJET. Pour une conversation ordinaire dans l’application, demander un chat libre à [🏠 ACCUEIL](aide.md).

Alias (v2.18.1) : `$dev discute`, `$dev discussion`. Sans projet connu en premier argument, la discussion est **générale** :
`💬 PROJET · general · <sujet ou date>`, contexte = point de toutes les campagnes en cours, sans `PROJECT.md` particulier.

`$dev discuter <projet> [sujet]` ouvre **à chaque appel un nouveau chat** `💬 PROJET · <projet> · <sujet ou « discussion du JJ/MM HHhMM »>`,
sur l’hôte configuré, dans `00 Accueil`, avec le modèle du routeur (`discussion standard`). Un chat de
discussion n'est jamais rouvert par la commande : on repart d'un contexte court. Il est rangé dans `99 Archives` après 24 h sans
activité (`chats.discussion_archive_heures`) ou 1 h après sa ligne `✅`.

## À l'ouverture (contexte à charger, rien de plus)

1. `PROJECT.md` et `AGENTS.override.md` du dépôt (dossier courant du chat), puis la carte du dépôt si elle existe.
2. L'état des campagnes du projet : `node <pilote> etat` (campagnes dont `projet` est ce projet), puis
   `node <pilote> point <campagne…> --texte` pour celles qui sont en cours.
3. Les 20 dernières lignes des journaux de décisions de ces campagnes (`<etat>/campagnes/<campagne>.decisions.md`).
4. Se présenter en 5 lignes au plus (projet, campagnes en cours, les décisions attendues), puis attendre la question.

Le reste se lit à la demande : code, `git log` et `git diff`, issues et milestones Linear (lecture), notes Obsidian (lecture).

## Lecture seule

Le chat explique, compare des options, donne son avis et chiffre. Il n'écrit rien : ni fichier, ni branche, ni commit, ni issue ou
commentaire Linear, ni note Obsidian, ni commande `pilote.mjs` qui modifie l'état (`statut`, `decision`, `campagne …`, `poste deposer`,
`executant demander`). Commandes permises : `point`, `etat`, `contexte`, `ligne-etat`, `modele`, `abonnement`, `fournisseur` sans argument.

## Relais par le lanceur

Quand la discussion débouche sur une action **et qu’elle est autorisée selon `ORGANISATION.md`** (« lance-le », « cadre ça », une commande `$dev`), le chat la
confie au [lanceur](lanceur.md) avec une fiche ciblée (demande exacte, acquis, limites, repères et références). Retrouver le responsable existant via la [coordination](coordination.md).

`node <pilote> lancer <commande> [arguments] --depuis-role PROJET --projet <projet> --fiche-stdin`.

| Besoin | Commande relayée |
|---|---|
| Décider, découper, écrire des issues | `cadrage <sujet>` |
| Issue à ajouter à une campagne en cours | `cadrage <sujet>` : le cadreur vérifie le mandat avant `campagne ajouter` |
| Maquette ou prototype | `prototype <sujet>` |
| Changer le workflow lui-même | `evolution <sujet>` (vers 🏛 ARCHI) |

Le chat recopie la ligne rendue (« → ouvert : … ») et ne fait pas le travail lui-même. Un chat 💬 PROJET délègue toujours, même si
son modèle est celui du routeur pour la commande.

## Ligne d'état

Chaque message final se termine par une ligne seule : `⏳ EN ATTENTE · discussion sur <sujet> · Toi : <ta réponse attendue ou rien>`,
ou `✅ TERMINÉ · <ce qui a été conclu ou relayé> · Toi : rien` quand le responsable clôt la discussion. Suivre les [seuils de contexte](../WORKFLOW.md#reprendre-un-chat) et laisser le choix du transfert à la personne qui conduit la discussion.

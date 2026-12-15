# Lancer une commande explicite depuis ACCUEIL ou un chat de travail

Depuis [🏠 ACCUEIL](aide.md), seules les commandes de workflow explicitement demandées empruntent ce parcours. Pour une commande de rôle, transmettre `--depuis-role AIDE` avec le modèle réel d’ACCUEIL. Une demande de chat libre passe par la création native locale. Une question, même si elle cite une commande, reçoit sa réponse dans ACCUEIL. ❓ AIDE répond en français et indique `$dev accueil` à qui souhaite ouvrir un chat.

**Règle de délégation.** Le chat courant n'exécute une commande `$dev` que si son modèle est celui que le routeur désigne pour cette commande. Sinon, il délègue :

- à un **chat dédié** si la commande a un type de chat (`CADRE`, `PROTO`, `DEV`, `TEST`, `MS`, `BILAN`, `RELAIS`, `PROJET`) ; `discuter` crée toujours un nouveau chat, sans recherche de doublon (v2.18), et un chat `💬 PROJET` délègue toujours (`--depuis-role PROJET`) ;
- à un **sous-agent** si elle s'exécute inline (`cadrage-court`, `finaliser`, `projet`, `menage`) : le bilan courant tient en 5 lignes. Transmettre en entier les [décisions et rappels](../WORKFLOW.md#décisions-et-rappels) ;
- les commandes déterministes (`digest`, `etat`, `point`, `modele`, `fournisseur`, `abonnement`, `aide`, `accueil`, `livrer`, `campagne`, `pause`, `reprendre`, `poste`) s'exécutent sur place, sans modèle ; v2.19.2 : le lanceur les exécute lui-même (sauf `poste`, `campagne` et `livrer`) et rend `resultat`, que le chat recopie.
- `archi` et `evolution` visent le chat fixe `🏛 ARCHI · workflow` (v2.4, `archi.md`) : pas de routeur. Le chat ARCHI enregistré (y compris en `a_creer`) est toujours rouvert, jamais doublé ; pour `evolution`, la réponse porte le message à y poster (`poster` : fiche de lancement, puis la commande). Sans chat ARCHI : bloc à coller et entrée `a_creer` sur le poste, refus `CHAT ARCHI SUR LE POSTE` sur un hôte d’exécution distant.

Le chat lanceur ne fait que lancer : il ne cadre pas et ne code pas. **ARCHI** lance toujours avec `--depuis-role ARCHI` : jamais `executer_ici`, même si son modèle est celui du routeur (v2.5.4).

## `node <pilote> lancer <commande> [arguments] --depuis-modele <modèle du chat> --fiche-stdin [--projet <p>] [--criticite <c>] [--garder <chat> | --nouveau] [--prive]`

1. **Routage** : le routeur donne le modèle de la commande (ex. `cadrage standard`, soit Opus 5.5). S'il est identique au modèle du chat courant, la réponse est `executer_ici`.
2. **Doublon** : les registres des deux hôtes sont consultés. Un chat vivant (`actif`, `attente_go`, `bloque`, `a_creer`) de même rôle et même objet est rouvert (`action: ouvrir`). Pour un sujet proche (même vocabulaire à 50 % ou plus), une seule question : `--garder <chat>` ou `--nouveau`.
3. **Fiche de lancement** : Viser 15 lignes. Conserver les décisions ouvertes avec leurs repères et leurs options, même si la fiche dépasse cette longueur. Elle contient la demande mot pour mot, l'essentiel de ce qui a été dit avant, et les issues, fichiers et liens cités. C'est le seul contexte transmis, jamais l'historique brut.
4. **Création** par `chat-travail` (app-server de l'hôte d'exécution, accès de l'hôte) : titre `pilote.mjs titre`, dossier selon le rôle (rangement automatique sur atelier), modèle du routeur, inscription au registre.
5. **Premier message** : carte d'identité, règle d'accès, fiche de lancement et commande à exécuter. Le chat reçoit également la consigne de lire `WORKFLOW.md` et le profil privé `ORGANISATION.md` sur son hôte.
6. **Réponse au lanceur**, en une ligne : `→ ouvert : 🟣 CADRE · <projet> · <objet> (Opus 5.5, 03 Cadrage & prototypes)`.

**Repli** : si aucun chat ne peut être créé par programme, `lancer` rend un bloc prêt à coller (dossier, titre exact, modèle, premier message). Il inscrit quand même le chat au registre avec le statut `a_creer`, puis rend son identifiant dans `registre`. Un identifiant provisoire `a_creer` ne permet pas de rendre un lien de chat. Après avoir vérifié le chat créé dans l’application, exécuter `node <pilote> chat-rattacher <registre> <chat_id>` sur le même hôte. Pour ARCHI, utiliser `archi enregistrer <chat_id>`.

v2.19.1 : `node <pilote> discuter|cadrage|prototype|issue|… --depuis-modele … --fiche-stdin` sans le mot `lancer` est accepté comme `lancer <commande> …` : ces commandes n’existent que par le lanceur.

## Suivi privé

Pour un cadreur hors campagne, utiliser `node <pilote> lancer cadrage <sujet> --prive --fiche-stdin`. Les alias de discussion et `chat-travail <rôle> <projet> <objet> --modele <modèle> --prive` transmettent le même mode. Le premier message et la fiche manuelle contiennent le contexte de travail et vont uniquement dans le chat destinataire. Le titre de l’application et le registre portent le rôle et « Chat privé ».

Le lanceur ouvre un chat dédié, même si le modèle courant convient. Il écarte les rapprochements par sujet en mode privé. Pour rouvrir un chat privé de même rôle, passer son identifiant avec `--garder` sur une commande qui réutilise les chats. Les discussions ouvrent toujours un nouveau chat. Le réveil ignore les identifiants provisoires `a_creer`. Leur rattachement par identifiant conserve la confidentialité.

Pour inscrire explicitement un chat existant, appeler `node <pilote> chat-inscrire --json-stdin` avec `chat_id`, `role` et les métadonnées techniques vérifiées. Ajouter `--prive` pour activer le suivi privé, y compris sur une inscription antérieure. Les mises à jour suivantes conservent ce choix. Le registre courant, les nouveaux rapports et les nouveaux journaux de suivi utilisent les métadonnées protégées. Les rapports produits avant ce choix gardent leur historique.

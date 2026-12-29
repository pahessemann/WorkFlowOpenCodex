# Lancer une commande explicite depuis ACCUEIL ou un chat de travail

**4.14.0 · [Équipes DEV](equipes414.md).** Pour les travaux professionnels après adoption au point stable, CADRE garde le code en lecture seule. DEV délègue toute modification applicative, vérifie les reçus et intègre. Cette règle prévaut sur les anciens raccourcis d’exécution.


## Coordination par projet · 4.12.0

Pour plusieurs cadrages du même projet professionnel, lire [la coordination par projet](projet412.md). Un seul principal arbitre. Les spécialistes gardent leurs fils. Les lectures compatibles avancent ensemble. Avant une opération commune, vérifier le mandat et le droit sur le registre de référence. Un conflit suspend uniquement le travail concerné.

**ACCUEIL · 4.11.1**

Pour une nouvelle demande de travail dans ACCUEIL, le profil professionnel est le choix par défaut. Une demande de cadreur en langage courant suffit. Sans indication personnelle, ouvrir le cadreur professionnel sans demander « pro ou perso ? », même si le dépôt reste à identifier. Le nom seul ne prouve aucun rattachement. Réserver le parcours personnel à une demande personnelle explicite ou à un contexte personnel vérifié. Un chat libre reste hors workflow. Conserver le profil des fils existants. Si des indications se contredisent, suspendre et poser une seule question ciblée. Ne jamais changer de profil après un refus.

Exemple, « J’ai besoin d’un cadreur pour deux correctifs sur le portail » ouvre un cadreur professionnel. « Mon projet » ne signifie pas « projet personnel ». Le cadreur peut identifier le dépôt ensuite, avant toute modification.

Depuis ACCUEIL, `$dev perso --hote local <sujet>` ou `$dev perso --hote atelier <sujet>` ouvre un espace isolé. Le projet crée ses propres documents. Un hôte indisponible suspend la demande. [Guide](perso.md)

En 4.6.0, vérifier le profil avant toute lecture privée. Pour `perso`, utiliser le routage isolé. `global` et `decisions` appliquent les droits de la source. Une réponse dans le tableau passe par le pilote. Voir le [guide ACCUEIL](accueil460.md).

Depuis [🏠 ACCUEIL](aide.md), seules les commandes de workflow explicitement demandées empruntent ce parcours. Pour une commande de rôle, transmettre `--depuis-role AIDE` avec le modèle réel d’ACCUEIL. Une demande de chat libre passe par la création native locale. Une question, même si elle cite une commande, reçoit sa réponse dans ACCUEIL. ❓ AIDE répond en français et indique `$dev accueil` à qui souhaite ouvrir un chat.

## Ouvrir un cadreur

Le pilote lit la ligne exacte `cadreur_neuf_par_defaut: true` dans `ORGANISATION.md` à côté du fichier de configuration actif. Si elle est présente, toute demande de cadreur crée un fil neuf, même si le projet, l’objet ou le modèle correspondent à un chat ouvert. Aucun choix entre des sujets proches. Sans cette ligne, la recherche habituelle s’applique.

- `node <pilote> lancer cadrage <sujet> --nouveau --fiche-stdin` force un fil neuf avec ou sans préférence. Y afficher le nouvel identifiant renvoyé et ouvrir ce fil dans l’application. En cas de création manuelle, suivre la fiche reçue.
- `--garder <chat>` permet de rouvrir explicitement un fil identifié. Si la destination est ambiguë, demander laquelle. Les deux options sont incompatibles.
- Transmettre uniquement la fiche utile. Conserver les anciens fils sans les relancer ni les archiver. Les déblocages automatiques gardent leur contrôle des doublons.

## Attribution et délégation

**Responsable de la mission.** Consulter la [coordination](coordination.md) avant de choisir un chat. Retrouver le CADRE principal par projet, AUTO ou SUP par campagne. Un spécialiste temporaire a sa propre mission et rend sa conclusion au CADRE du projet. Un nouveau sujet ou un modèle compatible n’autorise pas à remplacer le responsable. Respecter les périmètres privés. En cas d’erreur de destinataire, transmettre par le pilote sous le même identifiant et avec les mêmes limites.

**Règle de délégation.** Pour une commande routée, vérifier le modèle, le rôle et la responsabilité de la mission. Le chat courant ne peut l’exécuter que si ces trois conditions sont remplies. Dans les autres cas, suivre les règles de délégation ci-dessous.

- à un **chat dédié** si la commande a un type de chat (`CADRE`, `PROTO`, `DEV`, `TEST`, `MS`, `BILAN`, `RELAIS`, `PROJET`) ; `discuter` crée toujours un nouveau chat, sans recherche de doublon (v2.18), et un chat `💬 PROJET` délègue toujours (`--depuis-role PROJET`) ;
- à un **sous-agent** si elle s'exécute inline (`cadrage-court`, `finaliser`, `projet`, `menage`) : le bilan courant tient en 5 lignes. Transmettre en entier les [décisions et rappels](../WORKFLOW.md#décisions-et-rappels) ;
- les commandes déterministes (`digest`, `etat`, `point`, `modele`, `fournisseur`, `abonnement`, `aide`, `accueil`, `livrer`, `campagne`, `pause`, `reprendre`, `poste`) s'exécutent sur place, sans modèle ; v2.19.2 : le lanceur les exécute lui-même (sauf `poste`, `campagne` et `livrer`) et rend `resultat`, que le chat recopie.
- `archi` et `evolution` visent le chat fixe `🏛 ARCHI · workflow` (v2.4, `archi.md`) : pas de routeur. Le chat ARCHI enregistré (y compris en `a_creer`) est toujours rouvert, jamais doublé ; pour `evolution`, la réponse porte le message à y poster (`poster` : fiche de lancement, puis la commande). Sans chat ARCHI : bloc à coller et entrée `a_creer` sur le poste, refus `CHAT ARCHI SUR LE POSTE` sur un hôte d’exécution distant.

Le chat lanceur ne fait que lancer : il ne cadre pas et ne code pas. **ARCHI** lance toujours avec `--depuis-role ARCHI` : jamais `executer_ici`, même si son modèle est celui du routeur (v2.5.4).

## `node <pilote> lancer <commande> [arguments] --depuis-modele <modèle du chat> --fiche-stdin [--projet <p>] [--criticite <c>] [--garder <chat> | --nouveau] [--prive]`

1. **Routage** : le routeur donne le modèle de la commande (ex. `cadrage standard`, soit Opus 5.5). Respecter `executer_ici` seulement si le rôle, le rattachement et le mandat le permettent.
2. **Doublon** : consulter les registres des deux hôtes. Pour les commandes qui réutilisent un chat par objet, appliquer les règles suivantes. Un chat vivant (`actif`, `attente_go`, `bloque`, `a_creer`) de même rôle et même objet est rouvert (`action: ouvrir`). Pour un sujet proche (même vocabulaire à 50 % ou plus), une seule question : `--garder <chat>` ou `--nouveau`.
3. **Fiche de lancement**. Reprendre la demande exacte, les identifiants, les restrictions et la [fiche ciblée](../WORKFLOW.md#prendre-une-mission). Conserver les repères et options utiles sans copier l’historique brut. Si le canal limite la longueur, référencer la fiche complète sur un support autorisé et vérifier sa lecture.
4. **Création** par `chat-travail` (app-server de l'hôte d'exécution, accès de l'hôte) : titre `pilote.mjs titre`, dossier selon le rôle (rangement automatique sur atelier), modèle du routeur, inscription au registre.
5. **Premier message**. Transmettre l’identité, la règle d’accès, la fiche et la commande. Le destinataire lit `WORKFLOW.md`, `ORGANISATION.md` et [coordination.md](coordination.md) sur son hôte. Il vérifie l’attribution et la révision avant d’agir. L’envoi seul ne prouve pas la réception.
6. **Réponse au lanceur**, en une ligne : `→ ouvert : 🟣 CADRE · <projet> · <objet> (Opus 5.5, 03 Cadrage & prototypes)`.

**Repli** : si aucun chat ne peut être créé par programme, `lancer` rend un bloc prêt à coller (dossier, titre exact, modèle, premier message). Il inscrit quand même le chat au registre avec le statut `a_creer`, puis rend son identifiant dans `registre`. Un identifiant provisoire `a_creer` ne permet pas de rendre un lien de chat. Après avoir vérifié le chat créé dans l’application, exécuter `node <pilote> chat-rattacher <registre> <chat_id>` sur le même hôte. Pour ARCHI, utiliser `archi enregistrer <chat_id>`.

v2.19.1 : `node <pilote> discuter|cadrage|prototype|issue|… --depuis-modele … --fiche-stdin` sans le mot `lancer` est accepté comme `lancer <commande> …` : ces commandes n’existent que par le lanceur.

## Suivi privé

Pour un cadreur hors campagne, utiliser `node <pilote> lancer cadrage <sujet> --prive --fiche-stdin`. Les alias de discussion et `chat-travail <rôle> <projet> <objet> --modele <modèle> --prive` transmettent le même mode. Le premier message et la fiche manuelle contiennent le contexte de travail et vont uniquement dans le chat destinataire. Le titre de l’application et le registre portent le rôle et « Chat privé ».

Le lanceur ouvre un chat dédié, même si le modèle courant convient. Il écarte les rapprochements par sujet en mode privé. Pour rouvrir un chat privé de même rôle, passer son identifiant avec `--garder` sur une commande qui réutilise les chats. Les discussions ouvrent toujours un nouveau chat. Le réveil ignore les identifiants provisoires `a_creer`. Leur rattachement par identifiant conserve la confidentialité.

Pour inscrire explicitement un chat existant, appeler `node <pilote> chat-inscrire --json-stdin` avec `chat_id`, `role` et les métadonnées techniques vérifiées. Ajouter `--prive` pour activer le suivi privé, y compris sur une inscription antérieure. Les mises à jour suivantes conservent ce choix. Le registre courant, les nouveaux rapports et les nouveaux journaux de suivi utilisent les métadonnées protégées. Les rapports produits avant ce choix gardent leur historique.

## 🪄 PROMPTEUR · 4.10.0

$dev prompt ou $dev p retrouve le principal de 04 Prompts. $dev p point retrouve les brouillons, $dev p perso prépare un sujet isolé. ACCUEIL propose ce rôle pour clarifier une intention. Une demande directe de CADRE ouvre toujours un fil neuf. Le GO de transmission reste limité à la version et au destinataire présentés. Voir references/prompteur.md.

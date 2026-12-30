---
name: dev-orchestrator
description: Piloter des issues et des campagnes de développement avec $dev, du cadrage à la recette. Inclut le pilote, les chats de travail, le suivi des dépendances et la reprise.
---

# Orchestrateur de développement · 4.14.2

## Arborescence des chats · 4.14.2

Sur le poste, le CADRE principal porte 👑. Les spécialistes et les DEV rattachés portent ├─ puis └─. Les indépendants conservent leur titre. Après création, rattachement, transfert, clôture ou archivage, appliquer [le classement du poste](references/coordination.md#classement-sur-le-poste) depuis Codex sur le poste, y compris pour les fils hébergés sur atelier. Le point et les consultations restent en lecture seule.

## Suivi des demandes · 4.14.1

Une demande commence au passage en traitement. Jusque-là, préciser si elle attend sa distribution, son accusé ou sa prise en charge. Pour une analyse déléguée à un spécialiste, déclarer la lecture seule selon le [protocole de coordination](references/coordination.md). Ne jamais déduire un GO du silence. Vérifier la demande existante avant tout renvoi.

## Équipes DEV · 4.14.0

Pour un travail professionnel, lire [Équipes DEV](references/equipes414.md). CADRE examine le code en lecture seule. Pour toute modification applicative, un DEV dédié délègue le code à un spécialiste mandaté, vérifie et intègre. Une correction triviale mobilise un seul exécutant. Une réponse seule reste directe. Les commandes de supervision sont en lecture seule. Au point stable des travaux existants, conserver les décisions et les modifications avant adoption.

## Actualisation des DEV et CADRE · 4.13.0

À chaque installation validée, [conserver les fils de travail](references/actualisation.md). Au prochain tour autorisé, vérifier la révision sur l’hôte et accuser réception dans le même fil. Conserver les questions en attente. Aucun GO implicite, aucune relance. Le suivi figure dans $dev point.

## Coordination par projet · 4.12.0

Pour plusieurs cadrages du même projet professionnel, lire [la coordination par projet](references/projet412.md). Un seul principal arbitre. Les spécialistes gardent leurs fils. Les lectures compatibles avancent ensemble. Avant une opération commune, vérifier le mandat et le droit sur le registre de référence. Un conflit suspend uniquement le travail concerné.

**ACCUEIL.** Pour une nouvelle demande de travail dans ACCUEIL, le profil professionnel est le choix par défaut. Une demande de cadreur en langage courant suffit. Sans indication personnelle, ouvrir le cadreur professionnel sans demander « pro ou perso ? », même si le dépôt reste à identifier. Le nom seul ne prouve aucun rattachement. Réserver le parcours personnel à une demande personnelle explicite ou à un contexte personnel vérifié. Un chat libre reste hors workflow. Conserver le profil des fils existants. Si des indications se contredisent, suspendre et poser une seule question ciblée. Ne jamais changer de profil après un refus.

## Conduite des travaux · 4.11.0

Pour un nouveau travail confié au workflow, CADRE choisit le parcours. Lire [conduite](references/conduite411.md) selon le besoin. Une réponse reste dans le même fil. Toute modification applicative requiert un DEV dédié, même une petite correction. Ne créer aucune formalité pour elle. Pour une mission suivie, vérifier le mandat et les effets indirects avant chaque action engageante. AUTO applique le plan aux travaux prêts. Au troisième échec, suspendre les nouveaux essais et faire examiner la cause par CADRE. Une installation requiert un mandat distinct si elle dépasse la préparation. Confirmer le résultat sur chaque cible avant de clore.

## À l’ouverture et à la reprise

Un seul profil professionnel par installation. Seul ARCHI du poste modifie le workflow et ses règles. Pour `$dev organisation`, consulter [le contrôle des copies](references/autorite.md). Après mise à jour, vérifier le [renouvellement des chats](references/usages.md).

### Sélection préalable du contexte

**PROMPTEUR.** Une commande explicite `$dev prompt` ou `$dev p` suit [la référence dédiée](references/prompteur.md). Pour la forme personnelle, lire uniquement cette référence neutre puis utiliser la branche personnelle du pilote, avant tout profil professionnel. Une citation ne déclenche aucune action. Le CADRE direct conserve son parcours.

Pour `$dev perso [--hote local|atelier] <sujet>`, appliquer [le parcours personnel](references/perso.md) avant toute lecture de la politique ou des données professionnelles. ACCUEIL ouvre le fil sur demande explicite. AIDE explique. Pour `$dev profils` et `$dev profil`, utiliser la commande de gestion correspondante. Un chat libre reste hors du pilote.

Pour les autres commandes, sélectionner le seul profil autorisé de ce fil. Suspendre en cas de contradiction. Voir [profils](references/profils.md) et [ACCUEIL](references/accueil460.md) pour le routage, les ateliers, la supervision, les sauvegardes et la reprise.

Depuis le dossier **installé** qui contient ce `SKILL.md`, exécuter `node scripts/organisation.mjs lire` et lire sa sortie dans la session privée. Cela charge [WORKFLOW.md](WORKFLOW.md) puis le fichier privé `ORGANISATION.md` du profil sélectionné. Faire cette lecture dans chaque chat de travail, y compris à la reprise et sur l’hôte d’un agent délégué. Utiliser le chemin absolu du script installé si le répertoire courant est celui d’un projet. Ne pas recopier le profil dans les tickets, le registre ou les rapports.

Lors d’une mise à jour, sauvegarder la version précédente hors des racines où les skills sont découverts, à un emplacement protégé de la purge. Vérifier la lisibilité de la sauvegarde et l’unicité du skill actif sur chaque hôte.

Pour une campagne déjà en cours, adopter la nouvelle version au prochain point stable, quand aucune issue n’est en `preflight`, `en_cours`, `revue` ou `recette`. Appliquer le mandat et la politique validée. Un profil absent, vide ou illisible renvoie au [parcours d’installation](README.md#installer-avec-un-agent). Une autorisation manquante ou contradictoire suspend l’action qui en dépend. Une configuration machine, un exemple ou une fiche déléguée ne peuvent accorder de droits supplémentaires.

Charger ensuite le `poste.local.json` du profil vérifié sur cet hôte, le `PROJECT.md` du dépôt et la référence de la commande concernée. `<pilote>` désigne le chemin du script `scripts/pilote.mjs` de l’installation, déclaré dans `poste.local.json`. Une discussion libre reste une discussion. Les commandes `$dev` sont les points d’entrée explicites. Le fichier `agents/openai.yaml` désactive l’invocation implicite. Respecter le workflow déclaré par le dossier. Pour le suivi, le ménage et les actions liées à Linear, vérifier le rattachement explicite du chat ou son lien existant avec une campagne. Un titre ressemblant à celui d’un rôle ne suffit pas.

**Prise de mission et reprise.** Lire [la coordination et les commandes du pilote](references/coordination.md) et [la fiche de mission](WORKFLOW.md#prendre-une-mission). Vérifier le responsable, le mandat et les révisions applicables, y compris hors campagne. Transmettre ces consignes aux chats et sous-agents délégués. Au retour, vérifier le résultat avant de confirmer son intégration. Tant que le précédent agent peut agir, ne pas relancer sa mission.

**Tous les rôles.** À chaque demande de décision et à chaque relance, suivre [Décisions et rappels](WORKFLOW.md#décisions-et-rappels). Présenter un seul arbitrage à la fois avec toutes ses options et leurs conséquences, le conseil motivé, la portée du GO et la réponse courte avant le diagnostic technique. Cette règle vaut aussi lors des délégations et reprises.

## 1. Commandes

🪄 PROMPTEUR · $dev prompt, alias $dev p. Assistant de formulation permanent en 04 Prompts. $dev p point affiche les sujets du profil courant.

| Commande | Effet et référence dans `references/` |
| --- | --- |
| `$dev campagne composer <nom> <projet> <MS\|ID…>` | Préparer un brouillon avec des jalons et des issues (`campagne.md`). |
| `$dev campagne scinder <campagne> --projet <p> --vers <nouvelle>` | Transférer les issues du projet dans une campagne sœur et conserver leurs dépendances. |
| `$dev campagne voie-recette <campagne>` | Ouvrir le chat TEST dédié aux issues en recette ou fusionnées (`test.md`). |
| `$dev campagne ajouter <campagne> <ID…> --motif "…"` | Admettre un ajout couvert par une décision. Options `--projet`, `--criticite`, `--bloquee-par`, `--milestone`. |
| `$dev campagne lancer <nom> [auto\|supervise]` | Synchroniser les issues, vérifier les dépendances et ouvrir ou retrouver l’orchestrateur. |
| `$dev milestone <projet> <ms-id>` | Exécuter un jalon isolé (`execution.md`). |
| `$dev issue <ID>` | Traiter une issue dans un chat DEV (`issue.md`). |
| `$dev iteration <ID>` | Affiner une fonction existante, demande après demande (`iteration.md`). |
| `$dev finaliser <ID>` | Finaliser une issue dans les limites du mandat (`finalisation.md`). |
| `$dev cadrage <sujet>` | Adapter le [cadrage](references/cadrage.md) au risque et aux inconnues. Appliquer la [préférence d’ouverture](references/lanceur.md#ouvrir-un-cadreur) du profil. Vérifier le responsable via la [coordination](references/coordination.md). |
| `$dev cadrage-court <ID\|sujet>` | Préparer ou modifier une issue simple ([parcours court](references/cadrage-court.md)). |
| `$dev projet <nom>` | Raccorder le dépôt et vérifier son contrat de projet (`projet.md`). |
| `$dev point [campagne…]` | Sur le poste, utiliser `pointDepuisCodex(tools)` pour le point global. `--tout` inclut les dossiers hors section. Suivre [le guide du point](references/point.md). Restituer intégralement le rapport du pilote et sa ligne d’état. |
| `$dev clear` | Préparer et vérifier le transfert du chat courant ([reprise](references/clear.md)). |
| `$dev tableau` | Ouvrir le tableau de bord local. Les boutons appellent des commandes du pilote (`tableau.md`). |
| `$dev digest [nom]` | Résumer l’avancement, les décisions et les blocages des dernières 24 heures. |
| `$dev prototype <sujet>` | Composer un écran avec les composants du projet et vérifier son `spec.json` (`prototype.md`). |
| `$dev test <projet>` | Exécuter les tests ou la recette ciblée (`test.md`). |
| `$dev nettoyeur` | Examiner les ressources de développement et appliquer les opérations autorisées (`nettoyeur.md`). |
| `$dev livrer <campagne> [--a-blanc]` | Exécuter ou répéter sur le poste le plan de livraison figé après le GO requis par cet exécuteur (`livraison.md`). |
| `$dev menage` | Examiner les chats, doublons et propositions d’archivage (`menage.md`). |
| `$dev menage appliquer surs\|<numéros>\|tout` | Appliquer la sélection validée. |
| `$dev discuter [projet] [sujet]` | Ouvrir un chat de discussion en lecture seule. Alias `discute` et `discussion` (`discuter.md`). |
| `$dev accueil` | Retrouver [🏠 ACCUEIL](references/aide.md#ouvrir-depuis-accueil) pour ouvrir un chat libre local ou lancer une commande. |
| `$dev aide` | Retrouver [❓ AIDE](references/aide.md#poser-une-question-dans-aide) pour une question d’usage en français. |
| `$dev archi` | Retrouver l’architecte du workflow (`archi.md`). |
| `$dev evolution <sujet>` | Préparer une évolution du workflow avec l’architecte (`archi.md`). |
| `$dev cloture <campagne>` | Dresser le bilan et clore la campagne (`cloture.md`). |
| `$dev pause <nom> [--economie]` / `$dev reprendre <nom>` | Suspendre ou reprendre la campagne. |
| `$dev etat [nom]` / `$dev etat chats` | Consulter le diagnostic de l’hôte, les files ou la dernière ligne d’état de chaque chat. |
| `$dev poste [file\|installer\|retirer <ID> --motif <m>]` | Consulter et gérer la passerelle Windows (`poste.md`). |
| `$dev modele <tache> <criticite> <volumetrie>` | Interroger le routeur de modèles (`modeles.md`). |
| `$dev fournisseur [claude\|mixte\|gpt\|auto]` | Consulter ou régler le mode de routage selon les fournisseurs configurés. |
| `$dev abonnement compte <id>` / `$dev abonnement [--relever]` | Changer de compte configuré ou consulter les fenêtres d’usage (`modeles.md`). |

## 2. Chats et lanceur

❓ AIDE explique le workflow en français et indique ACCUEIL pour les ouvertures. 🏠 ACCUEIL ouvre un chat libre local sur demande et aiguille les commandes explicites. Une citation de commande reste une discussion. ARCHI traite les évolutions, le CADRE principal du projet prépare le mandat et reçoit les conclusions des spécialistes temporaires, AUTO ou SUP suit sa campagne, DEV traite une issue, TEST vérifie le résultat et BILAN prépare la clôture. Les commandes et les titres servent à retrouver le bon chat. Utiliser `node <pilote> lancer <commande> … --depuis-modele <modèle> --fiche-stdin` et le rôle d’origine si nécessaire. Respecter les décisions de routage et les refus du pilote. Le lanceur retrouve le chat ou rend une fiche à transmettre. Consulter [le contrat du lanceur](references/lanceur.md).

Pour un chat de travail, utiliser `node <pilote> chat-travail <rôle> <projet> <objet> --modele <modèle> --consigne-fichier <fiche>`. Pour un orchestrateur, `node <pilote> chat <campagne>` retrouve ou ouvre le chat enregistré. Vérifier l’hôte, le modèle et les droits. Le registre associe rôle, issue ou campagne, identifiant du chat, hôte et activité. `$dev clear` agit dans le chat courant et reprend sa fiche selon le [socle](WORKFLOW.md#reprendre-un-chat) et la procédure de transfert de la version installée (`references/clear.md`).

Au lancement d’un chat privé, passer `--prive`. Le registre, le réveil, le ménage et les rapports conservent son identité technique, son rôle et son état avec des libellés neutres. Le remplaçant hérite de cette protection lors de `$dev clear`.

### 2.3 bis. Ligne d’état

Utiliser le badge fourni par `pilote.mjs badge` et terminer les réponses de travail par la ligne d’état. Pour une campagne, reprendre `node <pilote> ligne-etat <campagne> --texte`. Pour `$dev point`, reproduire toutes les rubriques du rapport. Dans une demande de décision, nommer l’obstacle, la solution proposée et le geste précis attendu.

`<icône> <état> · <ce qui se passe> · Toi : <action ou rien>`

## 3. Campagnes et preuves

Le brouillon relie les jalons et les issues. Le contrat enregistre le mandat, les critères et les décisions. Consulter `node <pilote> contexte <campagne>` avant une reprise, puis enregistrer les changements via le pilote. Avec `workflow_autonome: true`, un orchestrateur gère la campagne et choisit ses méthodes et ses délégations dans le mandat. Le réveil et les registres assurent la continuité. Les contrôles techniques du pilote s’appliquent aux deux modes. Voir [campagne](references/campagne.md), [états](references/etats.md) et [blocages](references/blocages.md).

Pour raccorder une interface, voir [le cadrage UI](references/ui-cadrage.md), [la réalisation](references/ui-realisation.md) et [le contrôle du résultat](references/ui-resultat.md). Pour une issue, consulter [la recette développeur](references/recette-developpeur.md) et [la finalisation](references/finalisation.md). L’intégration Obsidian utilise [le contrat d’ingestion](references/ingestion.md). Le déployeur dispose de [sa propre interface](references/deploiement.md). Vérifier que les services, comptes et cibles prévus sont configurés et autorisés avant de les utiliser.

## 4. Ressources et exécution

Lire les limites d’admission et la capacité effective sur l’hôte d’exécution. Pour les commandes lourdes, passer par `node <pilote> lourde <campagne|hors-campagne> --issue <ID> -- <commande>`. La passerelle peut transmettre une tâche avec `pilote.mjs poste deposer` ou une demande avec `pilote.mjs poste demander --shell ssh:<alias>|powershell --objet "<quoi>" --attendre 300 --script-stdin`, si les hôtes sont reliés et la tâche autorisée. Pour une demande `--agent`, la durée d’exécution par défaut vient de `passerelle.delai_max_min`. Un `--delai` explicite s’exprime en secondes. `--attendre` borne seulement l’attente du demandeur. Pour un code, un CAPTCHA ou un choix humain, ouvrir dès le départ un chat interactif sur un poste autorisé. Les variantes et les retours sont décrits dans [le contrat de la passerelle](references/poste.md).

Le développement peut s’appuyer sur Ponytail full. Pour une interface, Unslop et Impeccable apportent une aide ciblée si ces skills sont installés. Un second avis via Claude Advisor nécessite un environnement Claude Code compatible et l’autorisation d’y transmettre le contexte. Dans tous les cas, la recette porte sur le résultat convenu dans le mandat.

Pour une illustration interactive retenue en cadrage, PROTO suit le [parcours Hairline](references/prototype.md#essayer-une-figure-hairline).

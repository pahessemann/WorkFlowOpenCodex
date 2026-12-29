# Routage des modèles

- [Équipes DEV](equipes414.md). Évaluer le risque par mission. Une ligne sensible reste sensible. Même une micro-modification applicative revient à un exécutant, y compris au même spécialiste si sa fiche est encore pertinente. DEV coordonne et vérifie. Le modèle dépend du risque et de la disponibilité de l’hôte.

À la délégation, fournir la [fiche ciblée](../WORKFLOW.md#prendre-une-mission) et les références consultables. Pour préparer un relais, suivre les [seuils de contexte](../WORKFLOW.md#reprendre-un-chat). Les limites de taille des résumés et les seuils de routage ne déterminent pas le remplacement d’un chat.

Le pilote choisit à partir de la tâche, de sa criticité (`leger`, `standard`, `sensible`), du volume de contexte et de la disponibilité. Une issue décrit le résultat et les risques. Les modèles et fournisseurs accessibles, les restrictions d’usage et les arbitrages de coût relèvent de l’installation.

- `node <pilote> modele <tâche> <criticité> compact|large` donne le modèle, le repli et les instructions de contexte. Pour un sous-agent, ajouter `--sous-agent` afin de vérifier sa disponibilité effective. Utiliser le nom du catalogue rendu par le pilote.
- Les rôles du bloc `modeles` de `poste.local.json` couvrent développement, contrôle, logistique, prélecture, choix visuel, second regard et recours. Le catalogue associe les noms de routage aux identifiants réels du fournisseur. Vérifier séparément les modèles accessibles aux chats et aux sous-agents.
- Pour un contexte volumineux, faire lire les éléments nécessaires et transmettre un résumé borné. Conserver les références des preuves afin que le relecteur puisse vérifier le diff exact. La revue indépendante démarre dans un contexte neuf.
- Les modes `fournisseur claude|mixte|gpt|auto` et le suivi `abonnement` nécessitent des fournisseurs, modèles et données de quota compatibles. Le basculement de compte suppose une configuration multi-compte autorisée.
- En cas d’indisponibilité, suivre le repli rendu par le routeur. Après un échec, `essai` et `escalade` conservent la trace et évitent de répéter une tentative identique. Déclarer les modèles réservés dans `modeles.reserves`. Le pilote les écarte de l’attribution automatique.


## Reprise des modèles

Les exemples et la reprise de fil passent à Opus 5.6, Sonnet 5.6 et Astra 6.3. Les références historiques et le fournisseur sont conservés.

## Catalogue du serveur Codex

Un atelier Linux configuré peut comparer le catalogue au serveur. La reprise du service attend que tous les fils soient au repos et que le propriétaire de la connexion soit vérifié. Activer `synchroniser_catalogue` uniquement sur un atelier utilisant `codex-atelier.service`, le catalogue local `~/.codex/opencodex-catalog.json` et le socket de contrôle Codex. Vérifier `node scripts/pilote.mjs catalogue-codex` avant toute synchronisation. Sans cette option, le service reste inchangé.

## 🪄 PROMPTEUR · 4.10.0

Principal et analyse sur Opus, conception et réalisation sur Sonnet, indexation sur Haiku. Appliquer le catalogue et les exclusions du profil avant tout choix. Trois spécialistes simultanés au maximum.

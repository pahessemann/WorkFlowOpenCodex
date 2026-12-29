# Actualiser les DEV et CADRE dans leur fil

**4.14.0 · [Équipes DEV](equipes414.md).** Pour les travaux professionnels après adoption au point stable, CADRE garde le code en lecture seule. DEV délègue toute modification applicative, vérifie les reçus et intègre. Cette règle prévaut sur les anciens raccourcis d’exécution.


## Lors de chaque installation validée

ARCHI vérifie les empreintes des deux installations et l'absence de divergence. Exécuter le renouvellement habituel par `renouvelerCodex`. Son étape idempotente `node scripts/pilote.mjs usages actualiser` prépare les fils de travail sur le poste et son atelier avant le renouvellement des chats d’usage. Si un hôte est absent, reprendre cette étape dès son retour. Vérifier le bilan de chaque hôte. Une réinstallation identique conserve les reçus. Une révision différente remplace la cible et conserve le journal précédent.

Vérifier sur chaque hôte la commande locale ajoutée dans `hooks.json`. Elle appelle Node, le fichier `scripts/actualisation-hook.mjs` installé et le répertoire d’état. Dans Codex, vérifier la confiance dans `/hooks` lors du premier raccordement ou si sa définition change. Ne jamais approuver automatiquement. Une définition contradictoire suspend le raccordement. Si un serveur garde une configuration ancienne, attendre un point stable avant de recharger. Voir [Hooks Codex](https://developers.openai.com/codex/hooks/).

## Au prochain tour autorisé

Le pilote n’ouvre aucun tour. L’événement UserPromptSubmit fournit le contexte au début du prochain tour du même fil. Ce choix donne priorité à la demande humaine même si elle arrive pendant une vérification. Un fil dormant reste différé. Un tour déjà engagé se poursuit. Une pause, une commande, une campagne en cours de traitement ou un transfert imposent d’attendre la prochaine reprise compatible. Les archives, remplacements, missions finies, profils personnels, chats privés ou libres sont exclus.

DEV ou CADRE, conserve l’historique, le modèle, le responsable, la copie de travail, les limites, les décisions et les preuves. Relis le skill, le changement de version et les consignes utiles à ton rôle. La commande de lecture fournie vérifie la révision sur l’hôte. Vérifie le résultat et lance la confirmation renvoyée dans ce même tour. En cas de divergence ou de droits insuffisants, ne confirme rien. Ne demande aucun droit supplémentaire. Aucune opération métier, relance, validation ni réponse à une question en attente ne découle du rappel.

## Vérification et reprise

À chaque réveil, le pilote rapproche les deux commandes réussies et le reçu du tour terminé. Utiliser `node scripts/pilote.mjs actualisation etat` sur chaque hôte. Le rapport `$dev point` limite le suivi aux fils visibles. Une confirmation atteste un accusé explicite de la révision vérifiée. Le pilote ne mesure pas la compréhension du modèle. En cas de coupure, attendre le rapprochement. Si un tour terminé manque de preuve, seul un nouveau tour autorisé peut porter le rappel. Une lecture indisponible reste signalée.

Le journal local `actualisation.json` ne garde ni demande ni réponse. Les révisions précédentes sont dans `historique-actualisation`. Pour suspendre, désactiver uniquement cette commande dans Codex. Avant un retour à une version antérieure sans ce mécanisme, conserver les reçus et la configuration, retirer uniquement cette entrée après comparaison avec la sauvegarde et restaurer le socle stable au point de reprise. Aucun fil de travail à recréer.

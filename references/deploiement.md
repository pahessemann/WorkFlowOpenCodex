# Déploiement sandbox par les agents — `pilote.mjs deployer` (v3.6)

Décision de Paul du 30/11/2026 : les agents livrent eux-mêmes sur Ano après une fusion couverte par le mandat, depuis le
poste ou depuis atelier, avec un compte de service du déployeur. PP n'est livré qu'à la demande de Paul ; la production
reste à sa main.

## Règle absolue : rien ne part du poste vers un serveur (v3.6.2, D77)

Pour toute application rattachée au déployeur — toutes les applications du catalogue du déployeur,
en Ano comme en PP — **aucun déploiement ne part d'un poste
ni d'atelier vers un serveur** : ni construction d'image, ni envoi d'image (`docker push`, `docker save | ssh`), ni copie de
fichiers (`scp`), ni `docker compose up`. Il n'existe que deux chemins : **déployeur → serveur** (livraison d'une
application) et **déployeur → déployeur** (auto-mise à jour de deployeur.exemple). Une intervention manuelle sur l'un de ces
conteneurs, même ponctuelle, rendrait la version servie différente de celle connue du déployeur et bloquerait les mises à
jour suivantes ; une recréation manuelle n'a lieu que sur GO explicite de Paul pour ce cas précis.

Le poste et atelier servent à **corriger le code** (branche, PR, fusion, tag) et à **lire** (interface web, CLI, journaux).
En cas d'échec, l'agent lit le rapport (`deployer statut <op>`, journaux du interface web), corrige par un nouveau commit dans le
dépôt de l'application ou une nouvelle version du déployeur, puis relivre ; il ne relance jamais la même version et ne
corrige jamais à la main sur le serveur.

**Procédure de référence** (communiquée par Paul à ses collègues le 30/11/2026), dans le vault Obsidian :
`apps/projets/deployeur/05-INFRA/02-Zoom-Infra/10-procedure-mise-a-jour-agents.md` (aussi depuis la synthèse infra du
projet deployeur). Elle décrit la mise à jour par l'interface ou par la CLI (`sudo <cli-deployeur> …` sur vm-srv-web), la lecture du
rapport et la table des codes d'erreur, la mise à jour du déployeur lui-même et les variables d'environnement. Tout agent
qui livre la lit avant sa première livraison (`vault.mjs` ou lecture directe du vault de l'hôte). Là où elle demande un
GO de Paul par plan, le workflow applique ses propres décisions : le GO unique de lancement couvre les livraisons Ano
(D73 à D75) ; PP, production, `rollback` et `resume` restent à Paul.

Application par le pilote : `livraison-go`, `livrer` et l'exécuteur de livraison refusent `LIVRAISON PAR LE DÉPLOYEUR`
pour tout projet présent dans `deploiement.applications` ; l'ancienne livraison par plan SSH ne subsiste que pour les
projets sans récepteur.

## Compte

- Fichier privé, hors Git : `deploiement.compte_fichier` de `poste.local.json` (par défaut `<etat>/secrets/deployeur.env`),
  droits limités à l'utilisateur (0600 sur atelier, ACL de Paul sur le poste). Lignes `DEPLOYEUR_URL`, `DEPLOYEUR_LOGIN`,
  `DEPLOYEUR_PASSWORD`. Jamais lu par un agent autrement que par le pilote, jamais affiché, jamais dans Linear ni dans un message.
- Session web du déployeur (`POST /api/v1/session`, cookie et jeton CSRF), ouverte pour une commande puis fermée. Rôle attendu :
  opérateur. Un mot de passe temporaire est refusé (`MOT DE PASSE À CHANGER`) : Paul le change dans l'interface du déployeur.

## Commandes

| Commande | Effet |
| :--- | :--- |
| `deployer catalogue` | applications du déployeur et environnements actifs (Prod jamais listée) |
| `deployer versions <app> <ano\|pp>` | versions installées sur l'environnement |
| `deployer operations [--limite N]` | dernières opérations, tous acteurs |
| `deployer statut <op_id>` | état d'une opération et fin de son journal |
| `deployer plan <app> <ano\|pp> --sha <SHA40>\|--ref <ref>` | plan sans effet (contrôle de la source, de la recette et de l'artefact) |
| `deployer livrer <app> <ano\|pp> --sha <SHA40>\|--ref <ref> [--request-id id] [--attendre s]` | plan, application et suivi jusqu'à l'état final |

`<app>` : identifiant du catalogue (`deployer catalogue`) ou
nom de projet du workflow, traduit par `deploiement.applications`. Le SHA est complet (40 caractères, `git rev-parse`).

## Règles

1. **Après fusion seulement**, sur le SHA fusionné de la branche principale, **sur Ano** ; vérifier ensuite la version
   servie (empreintes d'assets, route, `deployer versions`) et consigner l'opération dans Linear (commentaire, statut « En sandbox »).
   **PP à la demande de Paul seulement** (livraison comme recette), par exemple quand des données manquent en Ano ; la recette
   automatique après livraison se joue sur Ano (décisions du 30/11/2026, D74 et D75).
2. **Production refusée** deux fois : `PRODUCTION REFUSÉE` par le pilote avant tout appel, `PROD_REFUSEE` par le service.
   `deploiement.environnements` (`ano`, `pp`) borne les cibles admises.
3. **Une opération à la fois** sur le déployeur : un refus `OCCUPE` (réessayable) attend la fin de l'opération en cours
   (`deployer operations`), sans forcer ni libérer de verrou.
4. **`blocked` ou `interrupted`** : la cible a été restaurée ou le service interrompu ; l'agent rapporte l'opération et
   laisse à Paul la décision de `rollback` ou `resume` (jamais lancés par un agent).
5. **Idempotence** : relancer après une coupure le **même** `--request-id` (le déployeur dédoublonne) ; un nouveau plan sinon.
6. **Secrets** : aucun identifiant dans les commandes, les preuves, les journaux de campagne ni Linear ; les refus du déployeur
   sont rapportés par leur code.


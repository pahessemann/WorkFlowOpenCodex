# Ateliers · admission et exploitation

Le pilote appelle les exports synchrones de `scripts/ateliers.mjs` avec le profil déjà choisi. Le registre de référence appartient au coordinateur, sur un disque local. Un client déconnecté attend sa réponse. Il ne crée jamais de registre de substitution.

## Parcours accompagné

1. `$dev init-atelier` présente le diagnostic local, les ateliers connus, l’existence éventuelle de l’ancien alias SSH et les options configurées. Choisir `poste`, `existante`, `vm`, `distant` ou `conseil`. Une option disponible signifie qu’une cible est déclarée. Son admission reste à vérifier.
2. Préparer sur la cible un compte isolé, le service restreint, le profil lisible, ses droits, la version compatible et les outils nécessaires. Vérifier les identités par un canal indépendant. Une machine partagée exige une autorisation et une vérification d’isolation pour ce profil. L’assistant ne crée ni machine, ni compte, ni accès payant.
3. Désigner un identifiant. Le pilote appelle `commandeAteliers(cfg, ['init-atelier', id], {choix})` puis, après accord pour cette cible, ajoute `go: true`. Le contrôle vérifie la destination, le relevé signé et le résultat d’un calcul sur défi aléatoire. La première admission doit correspondre à `cfg.ssh.atelier` si cet alias existe. Plusieurs alias d’une même machine renvoient à un identifiant stable.
4. `$dev ajout-atelier` suit le même parcours. Chaque pair établit lui-même une liaison directe vers le nouveau membre et réciproquement. Chaque destinataire conserve le groupe vérifié et l’empreinte du défi. Le coordinateur contrôle les reçus signés dans les deux sens avant admission. Ces échanges synchronisent les identités des membres. Le journal des missions et les mandats restent du ressort de la coordination.
5. Après une coupure, rejouer l’admission avec le même identifiant. Les traces de liaison seules n’ouvrent aucune place. Un atelier déjà admis retrouve son témoin sans seconde installation. Utiliser `tester` pour une preuve récente.

## Commandes

`commandeAteliers(cfg, argv, entree = {})` reçoit les mots de la commande sans les options du pilote et un objet ou son JSON. Un refus lève une erreur avec `code = 2`, `titre` et `motif` neutres. Les réponses détaillées restent dans le profil. Filtrer de nouveau pour toute vue partagée.

| Commande | Effet |
|---|---|
| `$dev ateliers` | Liste locale datée. Les mesures de plus de 30 secondes ne proposent aucune place. |
| `$dev atelier <id>` | Dernier diagnostic, témoin, engagements et opération en attente. |
| `$dev atelier pause <id>` | Suspend les nouvelles réservations. Les agents engagés gardent leur place. |
| `$dev atelier maintenance <id>` | Isole la machine des nouvelles affectations. |
| `$dev atelier tester <id>` | Contrôle immédiat et nouveau témoin, sans reprise implicite. |
| `$dev atelier maj <id>` | Passe en maintenance. Après libération, réitérer la commande différée. Vérifie la copie précédente avant mise à jour et contrôle le résultat. |
| `$dev atelier reprendre <id>` | Rouvre les admissions après un relevé et un témoin valides, si aucune opération ne reste en attente. |
| `$dev atelier retirer <id>` | Bloque les affectations. Réitérer après fin confirmée, puis vérifier la révocation locale et sur les pairs. L’historique reste disponible sur disque. |

Si une mise à jour perd son accusé, la machine reste en maintenance avec `operation: "controle"`. Vérifier l’arrêt de la mise à jour et la disponibilité de la copie. Après autorisation, appeler `maj` avec `{retour:true}`. L’adaptateur doit garantir l’exclusion de l’ancien processus avant restauration. La version précédente est contrôlée par un nouveau témoin avant `reprendre`. Un retrait interrompu peut être répété. Une clé compromise doit aussi être désactivée sur les comptes et dans l’inventaire. Si le contact n’est plus sûr, le retrait reste à réconcilier hors ligne. Transférer l’autorité avant de retirer son hôte.

## Contrat du lanceur

- `listeAteliers(cfg, {projet, droits, prerequis, atelier})` accepte un filtre facultatif. Chaque ligne expose `id, etat, capacite, charge, engagees, mesure, disponibles, pause, version, operation`. Les identités invalides sont écartées. Un choix manuel interdit déclenche un refus.
- `reserverAtelier(cfg, {mission, projet, droits, prerequis, atelier, profil_id, poste})` exige une mission stable unique dans le profil et un projet. Déduire les droits et prérequis du mandat vérifié. Les tableaux omis signifient une tâche sans exigence supplémentaire. Le choix manuel `atelier` est facultatif. Le contrôle relit la charge sous verrou après filtrage, puis classe par occupation relative, places libres et identifiant.
- Une réponse `etat: "reservee"` avec `nouvelle: true` donne un `jeton` privé à conserver et un `atelier` ou un `poste`. Obtenir ensuite l’attribution confirmée par le coordinateur avant tout effet. Un rejeu renvoie `nouvelle: false` sans jeton. Relire l’état de l’action en cas d’accusé perdu. Ne jamais renvoyer automatiquement. Une attente peut être réexaminée avec exactement la même demande.
- Pour une tâche Windows ou humaine, passer `poste: "windows"` ou `poste: "humain"`. La file réserve une place spécifique après contrôle du poste. Les motifs `attente_windows` et `attente_humain` préservent les demandes hors ligne. Le pilote assure la remise à la passerelle.
- `destinationAtelier(cfg, id, jeton)` vérifie une réservation distante, les droits et un nouveau relevé. Le résultat `{id, ssh, pilote, args}` fournit les arguments OpenSSH complets jusqu’à la destination. Ajouter uniquement la commande autorisée avec des arguments correctement échappés pour l’hôte distant. Utiliser `spawnSync` sans shell local. Ne jamais utiliser `ssh` seul, ni revenir à l’ancien alias après un refus. Si l’identifiant est celui du coordinateur local, utiliser l’exécuteur local sous les mêmes contrôles de mandat.
- `libererAtelier(cfg, mission, jeton)` exige une fin confirmée ou une exclusion effectivement vérifiée par le pilote. Un silence ne suffit pas. La mission terminée conserve son identité et ne reçoit plus de place.

## Configuration privée de confiance

`cfg.etat` est un dossier absolu protégé propre à `cfg.profil_id`. Les profils, ACL, comptes, chemins parents, clés et mandats doivent être vérifiés en amont. Le pilote construit `cfg.ateliers_config` localement. Les fonctions sont injectées au chargement, jamais depuis les paramètres de commande.

| Champ | Contrat |
|---|---|
| `profil_id, id, autorite` | Profil, identité du service local et identité du coordinateur. Seul `id === autorite` modifie les affectations. |
| `actions` | Liste explicite des opérations autorisées parmi `init-atelier, ajout-atelier, pause, maintenance, tester, reprendre, maj, retirer, reserver, liberer`. |
| `inventaire` | Objet indexé par identifiant technique stable. Utiliser des minuscules ASCII, chiffres, tirets et tirets bas, 63 caractères au plus. |
| `signer(octets)` | Signature Ed25519 binaire par l’identité locale du profil. La clé privée reste dans l’adaptateur. |
| `relever()` | Rend `{profil_id, machine, lisible:true, isole:true, version, capacite, charge, prerequis, date}` après vérification locale. Version `4.6.x`, date en millisecondes Unix, charge en places consommées hors réservations de ce registre. |
| `autoriser(action, contexte)` et `autoriserLiaison(de, vers, action)` | Contrôles supplémentaires facultatifs. Si fournis, seul `true` autorise. Le pilote contrôle les mandats et les droits de lecture avant chaque appel. |
| `poste` | `{profil_id, autorise:true, projets, droits, types, prerequis, relever}` avec `types` parmi `windows, humain` et `relever()` donnant `{date, disponible}`. |
| `maintenance(action, donnees)` | Adaptateur local de versions. `preparer` valide la copie et renvoie `{id, version, verifiee:true}` pour la demande `{id, version}`. `maj` et `restaurer` reçoivent `{copie, version}` et rendent `{version, stable:true}` après contrôle. Refuser toute concurrence et toute copie non vérifiée. |

Chaque entrée de l’inventaire comprend `profil_id, autorise:true, publique, liens`. La clé publique Ed25519 est au format SPKI DER encodé en base64. `liens` liste les destinations permises depuis ce membre, y compris sa propre identité pour une sonde locale. `revoque:true` interdit l’usage de l’identité. Pour chaque atelier fournir aussi `machine` vérifiée, `type`, `capacite` maximale, tableaux `projets` et `droits`, éventuellement `alias` et outils `exige`. Les mises à jour nécessitent `maintenance:true` et `version_cible`.

Pour une destination distante fournir `ssh` (nom DNS ou IPv4), `utilisateur`, `port` facultatif, `pilote` absolu en notation avec barres obliques, `identite` (chemin absolu de la clé SSH dédiée côté appelant) et `cle_hote` (champ base64 d’une clé publique SSH Ed25519). Le fichier de confiance dédié contient uniquement cette clé. Désactiver les accès libres côté serveur. Réserver les opérations métier à une entrée contrôlée distincte.

### Client SSH du pilote

Dans le module de confiance épinglé, faire renvoyer à `ouvrir` les fonctions locales et le choix de transport ci-dessous. Le pilote fusionne `ateliers` avec `cfg.ateliers_config`. Aucun import ESM n’est nécessaire dans le module de confiance.

```js
return { ateliers: { signer, relever, envoyer: 'ssh-pilote' } };
```

Le client exécute `ssh` sans shell local avec la commande distante exacte `node <chemin pilote> reception-atelier --json-stdin`. Configurer un chemin absolu vers un fichier `.mjs`, avec barres obliques, sans espace ni composant `.` ou `..`. Le compte distant doit résoudre `node`, sélectionner localement le même profil et n’autoriser que cette commande pour cette liaison. Déclarer le destinataire dans `liens` de l’émetteur des deux côtés. Vérifier les clés publiques applicatives et la clé SSH d’hôte indépendamment. Le client exige un répertoire d’état protégé, une identité SSH utilisable en mode non interactif sans agent et un exécutable OpenSSH de confiance dans le chemin de recherche.

L’entrée standard transporte uniquement l’enveloppe signée. La réception retourne sur stdout un seul objet JSON signé, sans bannière. Le client refuse un échec SSH, un délai dépassé (20 s), une sortie de plus de 65 536 octets, une signature invalide ou un accusé sans lien avec la demande. Aucun renvoi ni changement de transport après échec.

Pour un adaptateur ESM disposant du `cfg` complet, `envoyerSSH(cfg, vers, enveloppe, executer = childProcess.spawnSync)` de `scripts/transport-ateliers.mjs` accepte une enveloppe déjà signée et retourne l’enveloppe réponse vérifiée, de façon synchrone. `executer` est un substitut facultatif de test. L’appel métier `demander(cfg, vers, action, donnees)` signe la demande et restitue seulement le résultat vérifié.

Sans champ `envoyer`, le transport historique utilise le sous-système SSH `workflow-ateliers` associé à `servirAtelier(cfg)`. Une fonction `envoyer(vers, enveloppe)` peut aussi fournir un transport dédié. Toute autre valeur est refusée.

Le transport vérifie les signatures, les autorisations directionnelles, la destination et le lien entre requête et réponse. En mode historique `ateliers-1`, l’horodatage est contrôlé à 60 secondes près. Les nonces consommés et les révocations persistent dans `ateliers-liaisons.json`. Le banc des pairs appelle `recevoirAtelier(cfg, enveloppe)` avec des clés éphémères. Les tests ciblés du client remplacent le processus SSH et les fichiers de confiance en mémoire. Les lancer avec `node --test --test-name-pattern "client SSH" scripts/ateliers.test.mjs`.

### Liaison avec des horloges décalées

Pour l’activer, régler `cfg.ateliers_config.protocole = 'defi-v2'` sur chaque participant, y compris les pairs qui se contactent directement. Le module de confiance peut aussi fournir `{ ateliers: { protocole: 'defi-v2', envoyer: 'ssh-pilote', signer, relever } }`. Le paramètre absent conserve `ateliers-1`. Les modes incompatibles ou inconnus sont refusés sans négociation ni nouvel envoi.

Chaque appel à `demander` utilise deux allers-retours signés. La fonction `envoyer(vers, enveloppe)` ou la commande `reception-atelier --json-stdin` doit donc accepter deux appels consécutifs sur le même état local protégé. Un adaptateur qui appelle `envoyerSSH` en mode défi doit le faire pendant l’appel synchrone de `envoyer`.

1. L’ouverture identifie le profil, l’action, les deux participants et leurs clés. Elle contient un aléa et une empreinte de la demande masquée par un sel aléatoire. Le sel et les données restent chez l’émetteur.
2. Le destinataire vérifie les autorisations et signe un défi aléatoire de 256 bits lié à cette ouverture. L’émetteur vérifie la preuve et les droits avant de transmettre les données et le sel.
3. Le destinataire recalcule l’empreinte et consomme le défi sous verrou dans `ateliers-liaisons.json` avant tout effet. Seul un défi en attente est recevable. Une nouvelle ouverture, même identique après expiration, produit un autre défi et ne réactive aucune ancienne requête.
4. La réponse signée référence la requête exacte. Chaque hôte limite la durée à moins de 30 secondes sur sa propre horloge monotone. Le temps civil local sert aussi à refuser un recul ou une suspension prolongée. Aucun horodatage absolu distant ne sert à valider une signature de ce mode.

Le relevé `sonder` conserve sa limite de fraîcheur. La cible calcule l’âge de la mesure à partir de `relever().date` en millisecondes locales. Le client y ajoute par prudence toute la durée de l’échange et restitue `date` en heure locale. Une mesure future ou trop ancienne est refusée.

Les deux réceptions doivent partager le même disque et la même base de temps monotone. Le registre conserve au plus 512 ouvertures pendant la fenêtre. Un accusé perdu après consommation demande une réconciliation métier avant toute nouvelle tentative. Ne pas restaurer une ancienne copie du registre pour reprendre une liaison active.

## Reprise et preuves

`ateliers.json` conserve les affectations et l’historique avec empreinte de cohérence. L’écriture utilise un verrou exclusif et un remplacement atomique. Un verrou orphelin après arrêt brutal exige de vérifier le processus, les effets distants et l’intégrité du dernier registre avant de déplacer le verrou en archive. Aucun déverrouillage par expiration. Cette protection locale ne couvre ni les écritures concurrentes sur plusieurs coordinateurs ni une restauration obsolète du disque.

Exécuter `node --test scripts/ateliers.test.mjs` avec un dossier temporaire isolé. Les scénarios T07 à T18 utilisent des répertoires distincts, des signatures réelles et deux travailleurs concurrents pour la dernière place. SSH, l’administration système, les coupures réseau et le poste sont simulés. Valider séparément le service SSH, les ACL physiques et les adaptateurs de maintenance avant installation.

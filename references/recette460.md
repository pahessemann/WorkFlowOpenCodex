# Passer de la copie de test à une installation contrôlée

## Préparer le banc

Créer une racine hors des dossiers de découverte, un compte et un état de test par profil, des cibles sans accès métier et des clés propres au banc. Vérifier les droits réels de chaque compte et l’espace disponible. Utiliser uniquement des témoins fictifs. Lancer les tests du dossier scripts et `node scripts/evals.mjs` avec des répertoires de configuration, de travail et de cache jetables. Rejouer après la [migration](migration460.md) et contrôler le retour sur copie.

## Vérifier les liaisons

Pour un nouveau lien, configurer `ateliers_config.protocole` sur `defi-v2` des deux côtés et `envoyer` sur `ssh-pilote`. Admettre les identités de signature et les clés d’hôte par un canal indépendant. Chaque ouverture engage le contenu avant de recevoir le défi signé. L’émetteur ouvre cet engagement avec le défi. Le destinataire vérifie les droits et consomme le défi avant tout effet. La durée est bornée à 30 secondes sur chaque hôte. Les deux appels doivent joindre le même registre local. L’ancien mode garde ses 60 secondes et ne négocie aucun repli. Vérifier aussi les horloges système pour les dates des journaux, les certificats et la conservation des points.

Restreindre le service SSH aux commandes du profil, sans terminal, transmission d’agent, transfert de ports ni interprétation d’une commande arbitraire. Chaque hôte choisit son fichier de configuration local. Utiliser les chemins absolus approuvés. L’entrée du pilote est du JSON sur l’entrée standard. Les récepteurs autorisés sont `reception-atelier`, `reception-continuite` et `secours-recevoir`, chacun avec `--json-stdin`. N’accorder que les récepteurs nécessaires au pair concerné.

## Réplication et relève

Le [mode RPC](continuite.md) emploie une destination SSH vérifiée par votant. L’adaptateur privé fournit `continuite.rpc = 'ssh-pilote'`, `signer`, `autoriserRPC`, le mandat et le contrôle d’exclusion sur la cible. Une élection ne remplace jamais cette dernière preuve. Garder les groupes fixes. Tester la coupure du lien, une réponse tardive, la lecture après perte d’accusé et le retour d’un exécutant avant toute activation. Deux votants exigent deux voix. Pour survivre à la perte d’une voix, vérifier un troisième votant réellement indépendant. Le poste utilisateur reste hors du groupe. Surveiller le volume des générations conservées.

## Déposer et relire un point sur un autre hôte

Utiliser un stockage de secours dédié, accessible par un seul profil. Il doit être distinct du dépôt de travail, du répertoire des clés et de toute synchronisation automatique. Déclarer explicitement les projets autorisés et leur racine dans chaque configuration. Exemple côté émetteur

```json
{"sauvegardes":{"actives":true,"envoi":{"vers":"b","projets":["demo"],"obligatoire":true}}}
```

Côté destinataire de test

```json
{"sauvegardes":{"reception":{"de":"a","projets":["demo"]}}}
```

Le service de confiance vérifie la destination avant le premier envoi avec `autoriserEnvoi`. Le destinataire établit l’identité du pair par la liaison restreinte et la vérifie avec `autoriserDepot`. Une valeur dans le message ne prouve aucune identité. Séparer les clés selon le rôle et limiter les droits sur le stockage. Le transport par défaut reprend la clé d’hôte épinglée. Un adaptateur de confiance dédié peut fournir `transporterSecours` sur un autre canal authentifié. Aucun chemin ou droit de destination n’est choisi par le demandeur.

Chaque capture envoyée transfère le manifeste et les blocs uniques du point. Le stockage réutilise les blocs déjà vérifiés. L’accusé inclut l’empreinte et le défi propre à la requête. Une nouvelle lecture `secours-verifier demo <id>` vérifie le point et tous ses blocs sur la cible. Si nécessaire, `secours-repliquer demo <id>` réexpédie le point local. Un échec obligatoire suspend l’opération et conserve le point local. L’horloge réexamine le dernier point inchangé à échéance. Contrôler les alertes pour les éventuels points antérieurs manqués.

Sur la destination, essayer `restaurer demo <id> --essai` sans accès au dépôt original. Vérifier séparément base, index, travail, fichiers nouveaux et exclusions. Le témoin d’un transfert réussi ne prouve aucune indépendance physique. Confirmer le domaine de panne et la conservation durable avant de compter cette copie comme indépendante. Un profil personnel n’hérite jamais de la destination d’un autre profil.

## Interface

Servir le tableau depuis sa propre origine locale. Les mutations exigent le schéma, l’hôte et le port exacts, le jeton et le format attendu. Vérifier le refus d’un alias différent, la perte de liaison, le retrait de droits après affichage, le double clic et la réception du GO. Tester le panneau intégré à partir de 320 pixels CSS.

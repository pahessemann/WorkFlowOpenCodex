# Organisation unique · 4.7.0

## Règle commune

Un seul profil professionnel gouverne le poste et ses ateliers. Seul ARCHI dans le fil actif enregistré sur le poste peut faire évoluer le workflow et publier les règles après le GO du responsable. Les autres rôles formulent des propositions. Un atelier ne publie jamais de révision, même quand le poste est hors ligne. Les espaces personnels, les chats libres et les profils techniques isolés restent hors diffusion.

## Depuis ACCUEIL

Pour `$dev organisation`, exécuter `node scripts/pilote.mjs organisation` sur le poste. Afficher la date du dernier contrôle, le numéro local et l’état de chaque atelier. Signaler toute divergence ou attente. Le rapport contient des empreintes et aucun texte privé. Ne jamais annoncer une synchronisation sur la seule émission d’une révision.

## Parcours ARCHI

1. Lire `node scripts/autorite.mjs etat` et `node scripts/autorite.mjs historique`. Préparer le nouveau Markdown UTF-8 hors des dossiers du skill, en privé. Présenter les différences au responsable avant son GO.
2. Depuis le fil ARCHI du poste, exécuter `node scripts/autorite.mjs publier N fichier.md`. N est le numéro courant. Le poste contrôle le fil, les droits et la base, signe la révision, l’archive et la diffuse. Une modification directe du fichier actif constitue une divergence. Elle ne sert jamais de source.
3. En cas de retour arrière validé, appeler `node scripts/autorite.mjs restaurer N K` pour republier la version K sous un nouveau numéro. Conserver toutes les révisions.
4. Si une copie diverge, consulter le relevé privé et l’archive sur l’hôte concerné. Après validation, `node scripts/autorite.mjs reparer H EMPREINTE` restaure la politique déjà admise sur H pour cette seule divergence. La révision, l’hôte et le fichier sont contrôlés. Pour un écart du code, suspendre la diffusion et réinstaller depuis le poste après examen séparé.
5. Contrôler les accusés. Si la diffusion périodique est configurée, contrôler la prochaine tentative. Sinon, relancer `node scripts/autorite.mjs diffuser` depuis le poste autorisé. Une indisponibilité n’autorise aucune écriture locale de remplacement. Au prochain point stable, reprendre les numéros manquants dans l’ordre. Une interruption laissant un verrou impose de vérifier l’absence d’écrivain et de conserver le verrou hors du service avant reprise.

## Installation et limites

Associer sur le poste les seuls alias SSH autorisés et leur identité vérifiée. Le service privé sous `~/.workflow-services/4.7.0/autorite` conserve un identifiant unique, une clé publique commune, les empreintes des fichiers propres à l’hôte, les révisions et les divergences. La clé de signature reste sur le poste. Ne jamais copier de clé privée, de réglage machine ou de registre vers un atelier. Initialiser chaque copie sur la même base vérifiée. Un nouvel atelier reste hors diffusion tant que son ancrage et ses droits ne sont pas vérifiés.

Les agents lisent la dernière politique signée. Les scripts et documents du workflow sont installés séparément par ARCHI après leurs tests. Le canal récurrent transporte seulement les règles, jamais de code exécutable. Les droits en lecture seule et les contrôles du pilote limitent les modifications ordinaires. Un compte propriétaire des fichiers ou un administrateur peut changer les permissions. Pour une séparation système entre agents partageant un compte, isoler le service de déploiement sous une identité distincte et protéger les répertoires parents. Après un changement de fil ARCHI, vérifier son nouveau rattachement et renouveler l’ancrage local avant de signer.

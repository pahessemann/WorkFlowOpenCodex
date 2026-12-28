# Sélection du profil et ouverture d’un fil

**ACCUEIL · 4.11.1**

Pour une nouvelle demande de travail dans ACCUEIL, le profil professionnel est le choix par défaut. Une demande de cadreur en langage courant suffit. Sans indication personnelle, ouvrir le cadreur professionnel sans demander « pro ou perso ? », même si le dépôt reste à identifier. Le nom seul ne prouve aucun rattachement. Réserver le parcours personnel à une demande personnelle explicite ou à un contexte personnel vérifié. Un chat libre reste hors workflow. Conserver le profil des fils existants. Si des indications se contredisent, suspendre et poser une seule question ciblée. Ne jamais changer de profil après un refus.

Exemple, « J’ai besoin d’un cadreur pour deux correctifs sur le portail » ouvre un cadreur professionnel. « Mon projet » ne signifie pas « projet personnel ». Le cadreur peut identifier le dépôt ensuite, avant toute modification.

Un poste pilote une organisation. ARCHI valide ses règles et les ateliers en reçoivent une copie en lecture seule. La commande `$dev organisation` permet de repérer une divergence et de consulter la dernière révision. [Guide](autorite.md)

Après une mise à jour, les nouveaux fils ACCUEIL, AIDE et RELAIS confirment leur rôle et leur version. Les anciens fils sont archivés après vérification. [Guide](usages.md)

Depuis ACCUEIL, `$dev perso --hote local <sujet>` ou `$dev perso --hote atelier <sujet>` ouvre un espace isolé. Le projet crée ses propres documents. Un hôte indisponible suspend la demande. [Guide](perso.md)

Le pilote résout le profil **avant toute lecture de la configuration de travail ou de sa politique**. Le chat libre reste hors du pilote. Un titre, une ressemblance de sujet et un chemin transmis par le chat ne prouvent aucun rattachement.

## Depuis l’accueil

- `$dev profils` montre les identifiants actifs que le compte peut ouvrir, leur type, la visibilité et le défaut. Conserver les identifiants techniques neutres.
- `$dev profil <id>` demande un fil neuf dans l’espace choisi. Un changement de profil laisse l’ancien fil intact.
- `$dev perso <sujet>` transmet uniquement le sujet saisi à un environnement personnel autorisé. Si le besoin est simple, travailler directement. Si plusieurs étapes, des dépendances ou un risque le justifient, proposer un cadrage progressif. Poser une question à la fois et conserver les réponses dans cet espace. Ne déclencher aucune procédure d’entreprise.
- Pour un cadreur, « reprendre le sujet » ouvre un nouveau fil si la préférence `cadreur_neuf_par_defaut: true` est active. En mode personnel cette préférence est imposée. Réserver `--garder <id>` à une demande explicite de réouverture. Vérifier le rattachement et le rôle du fil. L’ouverture conserve le responsable et ne relance aucun ancien agent.

En cas d’absence d’environnement, demander où préparer l’espace isolé. Si plusieurs destinations personnelles sont possibles, demander laquelle utiliser. À la première contradiction, suspendre l’ouverture. Aucun essai avec un autre compte ou avec le profil par défaut après un refus.

## Préparer une installation gérée

Le chemin `PILOTE_CONFIG` désigne le point d’entrée habituel, par défaut `poste.local.json` à la racine du skill. Placer les deux fichiers de routage suivants **à côté** de ce chemin. Le fichier historique lui-même peut être absent. Imposer `PILOTE_PROFILS=1` au lanceur pour refuser une perte des deux fichiers. Protéger ces chemins, l’environnement du processus et les répertoires parents contre les modifications par les agents.

Le manifeste `profils.local.json` relève de l’administrateur. Sa structure minimale est illustrée ci-dessous. Remplacer les valeurs fictives, y compris les identités, sur le seul hôte concerné.

```json
{
  "version": 1,
  "hote": "local",
  "gestionnaires": ["uid:3010"],
  "environnements": {
    "bleu": {
      "type": "personnel",
      "compte": "uid:3020",
      "racine": "/srv/espaces/bleu",
      "autorise": true,
      "isolation_verifiee": true,
      "personnel_autorise": true,
      "ouverture": ["uid:3010"],
      "projets": ["exemple"]
    }
  }
}
```

Utiliser le résultat de `identiteLocale()` sous chaque identité d’exécution, SID Windows ou `uid:<n>` Linux. Sous Windows fournir un chemin absolu avec lecteur. Les types acceptés sont `professionnel` et `personnel`. Employer des identifiants ASCII minuscules de 1 à 63 caractères, chiffres, tirets et tirets bas admis après le premier caractère alphanumérique. Réserver les verbes de gestion. Chaque environnement possède un compte distinct et une racine locale distincte. Un droit d’ouverture autorise la demande de fil. Seul le compte de destination peut charger le contenu.

Avant de déclarer l’isolation vérifiée, contrôler les permissions réelles des comptes sur les fichiers, caches, sauvegardes, journaux, accès réseau, services et outils. Séparer les sessions et interdire les accès croisés même sans pilote. Tester les alias, les liens, les jonctions et les points de montage. Le module valide la déclaration, l’identité et les chemins qu’il manipule. Il ne crée ni compte ni cloisonnement système. Un contrôle de chemin ne protège pas contre un remplacement concurrent par un autre processus disposant de droits d’écriture sur les parents.

Initialiser une seule fois `profils.index.json` dans le même dossier protégé.

```json
{"version":1,"revision":0,"defaut":null,"profils":{},"fils":{}}
```

L’index contient l’activation et la visibilité par identifiant, le défaut et les associations permanentes de l’empreinte SHA-256 du fil au profil. Protéger ces métadonnées. Confier l’écriture à un service de confiance. Restreindre les autres comptes à la lecture. Sous Linux, pour une lecture de groupe, préparer un dossier avec groupe hérité et un index en mode 0640. Sous Windows, contrôler les permissions héritées des nouveaux fichiers. Après interruption, vérifier l’absence d’écrivain et l’intégrité de l’index avant de mettre à l’écart un verrou temporaire abandonné. Ne jamais réinitialiser l’index pour lever un refus.

## Assistant et cycle de vie

1. Demander l’identifiant neutre puis le type d’usage si nécessaire. Vérifier l’environnement avant activation. La commande `$dev profil creer <id>` active une entrée préautorisée en visibilité confidentielle par défaut. Elle ne modifie aucun droit système.
2. Dans le seul environnement choisi, préparer `poste.local.json` avec `profil_id`, `hote`, `modeles`, `etat` absolu existant et, si nécessaire, `projets`. Chaque projet déclaré dans le manifeste et configuré localement a un `chemin` existant, absolu ou relatif à la racine du profil. Séparer dépôts et état. Placer les deux sous cette racine.
3. Construire la politique privée dans cet espace. Demander successivement le périmètre, les outils autorisés puis les validations nécessaires. Faire relire le texte avant `node scripts/organisation.mjs installer source.md --profil <id>`. Le fichier source UTF-8 doit se trouver dans l’espace. L’installation conserve tout `ORGANISATION.md` existant. Une politique vide ou illisible bloque le chargement.
4. Vérifier avec `node scripts/organisation.mjs lire --profil <id>` dans une session privée. Seuls le socle et la politique choisie sont rendus. Sur un fil lié, ajouter `--chat <id>`. Options supplémentaires disponibles pour la sélection, `--perso`, `--parent <profil>` et `--projet <id>`.
5. `$dev profil modifier <id>` règle `visibilite` parmi `confidentielle`, `synthetique` et `detaillee`. `$dev profil defaut <id>` concerne les nouvelles demandes sans autre contexte. Conserver le défaut professionnel lors de la migration. `$dev profil desactiver <id>` retire le profil des destinations, efface le défaut s’il le désignait et conserve les données et les rattachements. Les anciens fils restent inaccessibles tant que le profil est désactivé.

## Contrat du pilote

Les exports de `scripts/profils.mjs` sont synchrones. Intercepter un refus sans afficher de trace ni relancer une lecture historique.

- Pour `profils`, `profil` et `perso`, appeler directement `commandeProfils(lireConfigProfil(fichier, {gestion:true}), argv, entree)`. Passer la commande complète sans option de transport. L’entrée objet ou JSON peut préciser `revision` pour les modifications, `visibilite` pour la création et la modification, `profil` pour départager les destinations personnelles et `complexe:true` pour proposer le cadrage. Renvoyer la révision affichée à chaque écriture. Une révision dépassée impose une nouvelle lecture.
- Une réponse `assistant` contient une seule question. Une réponse `nouveau_fil` contient une référence de demande, la destination, le sujet et le mode. Le service doit dédupliquer la demande, vérifier de nouveau la destination puis créer le fil avec un environnement vierge. Ne transmettre ni historique, ni répertoire courant, ni variables ou services du profil source.
- Dans la destination, appeler `lireConfigProfil(fichier, {profil, nouveau:true})` avec `perso:true` pour une intention personnelle. Pour une reprise, une délégation ou un réveil, fournir le profil vérifié et le `chat` déjà lié si applicable. `parent` est l’identifiant du profil du parent autorisé et `projet` la clé du projet vérifié. Toutes les indications doivent concorder. Le lanceur peut fixer `PILOTE_PROFIL`, `PILOTE_CHAT` et `PILOTE_PERSO=1`. Ne jamais laisser le défaut décider d’une reprise. `libre:true` refuse la prise en charge.
- Après confirmation de l’identifiant réel, utiliser `rattacherFil(cfgGestion, chat, profilId)` dans le service habilité, ou `rattacherFil(cfgDestination, chat)` si ce processus est l’écrivain de confiance. Garder l’objet retourné par le chargeur. Le rejeu du même lien est sans effet. Un second rattachement contradictoire échoue.
- `cheminProfil(cfg, chemin)` vérifie le confinement avant un accès local. En mode personnel, le chargeur ne conserve que les modèles, les chemins de projet et les champs de contexte nécessaires. Un éventuel `adaptateur460` doit désigner un fichier local `.cjs` protégé, hors état et dépôts, avec `profil_id`, `fichier` absolu et `sha256`. Le pilote vérifie l’empreinte avant chargement. N’autoriser que les services propres à la destination.

Sans routage, sans sélection et sans activation forcée, la lecture historique 4.5.1 conserve la préférence du cadreur. La commande personnelle reste en attente d’un environnement autorisé.

## Recette isolée

Exécuter `node --test scripts/profils.test.mjs scripts/organisation.test.mjs scripts/cadreur-neuf.test.mjs` avec les dossiers temporaires du banc. T01 et T02 contrôlent les demandes et les lectures. T03 exerce les chemins et les droits sur des témoins jetables. Une impossibilité de créer un lien est signalée comme essai ignoré. T04 et T05 contrôlent le cycle de vie et les refus. T06 utilise le lanceur candidat avec un serveur factice. Refaire la recette sous les comptes distincts de destination avant toute activation réelle.

### T03 · Vérifier les droits sans le pilote

Lancer aussi `node --test scripts/profils-isolation.test.mjs` dans un espace temporaire de laboratoire sur chaque système. Le banc ouvre chaque cible en lecture, écriture et ajout, sans création ni troncature. Il exige le succès pour les ressources propres, le refus système pour les autres et des témoins intacts. Un test ignoré ou un lien indisponible reste à vérifier.

- Sous Linux, utiliser un processus ordinaire, `setpriv` et `bwrap` sans bit de privilège. Deux espaces de noms reçoivent des UID et GID distincts avec les capacités retirées et le réseau isolé. Seul le répertoire propre est monté. Le chemin étranger est masqué par un système de fichiers temporaire en lecture seule de mode 0000. Les liens symboliques de fichier et de dossier restent accessibles à la sonde. Le refus attendu est `EACCES`. Les identifiants isolés peuvent correspondre au même compte hôte. Ce test prouve le confinement du montage.
- Sous Windows, utiliser NTFS et PowerShell 7. Le banc crée en mémoire deux jetons restreints avec des SID de restriction distincts. Seules les listes de contrôle d’accès des témoins jetables reçoivent ces SID. Chaque jeton doit obtenir `ERROR_ACCESS_DENIED` sur les cibles de l’autre, y compris via lien physique et jonction. Pour le lien symbolique de fichier, le banc essaie uniquement `CreateSymbolicLinkW` avec `SYMBOLIC_LINK_FLAG_ALLOW_UNPRIVILEGED_CREATE`. Si le système le refuse, conserver le code dans la recette et rejouer sur un banc déjà autorisé. Le lien physique et la jonction couvrent des chemins différents.

Ces sondes ne changent aucun compte. Avant de déclarer l’isolation vérifiée sur un hôte, refaire les contrôles avec les identités d’exécution prévues et les protections du déploiement.

## Consommer une demande personnelle à destination

Le transport authentifié remet l’intention seule à un processus isolé déjà autorisé, avec un environnement vierge. Il contrôle l’origine, le mandat et la destination. Ne jamais donner un accès direct à cette entrée depuis un navigateur. À chaque reprise, conserver la demande et son UUID. Refaire la commande de création produirait un nouvel UUID.

Le point d’entrée `fil-destination --json-stdin` du pilote appelle `await ouvrirFilPersonnel(cfgDestination, intention)`. Charger la configuration avec `{profil:intention.profil_id, perso:true, nouveau:true}` et l’adaptateur privé épinglé. Le service destinataire doit pouvoir écrire l’index protégé et le sous-dossier `ouvertures-personnelles` de son état. Réserver ces droits au processus de confiance. Les agents ordinaires n’ont aucun droit d’écriture sur ces preuves.

Trois méthodes de l’adaptateur interviennent.

- `verifierDestination({profil_id,hote,demande})` doit confirmer par `true` les permissions, le compte et l’isolation effective à chaque appel.
- `ouvrirFilPersonnel({profil_id,hote,demande,sujet,mode,nouveau:true})` ouvre un fil vierge, déduplique durablement par demande et vérifie l’identité du fil dans l’application. Il confirme par `{profil_id,hote,demande,chat_id,nouveau:true}`. Le mode direct accepte un sujet vide pour l’ouverture d’un espace.
- `retrouverFilPersonnel({profil_id,hote,demande})` peut retrouver le même accusé en lecture seule après une interruption. Sans preuve, suspendre l’ouverture. Aucun nouvel envoi automatique.

Le consommateur réserve la demande avant l’effet et vérifie à nouveau les droits avant le rattachement. L’index commun associe les empreintes des demandes et des fils au profil. L’empreinte du contenu et le reçu restent dans l’état du profil. Un fil déjà connu, une réponse incohérente, une demande modifiée ou une preuve absente bloquent la confirmation. Seul un rattachement confirmé permet de renvoyer `chat_id`. Un rejeu confirmé renvoie le même fil avec `rejeu:true`. En cas de restauration ou de perte de l’index, réconcilier les preuves avec l’hôte avant de reprendre.

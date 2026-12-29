# Plusieurs sujets sur un projet

Pour une correction isolée, conserver le parcours court. Ouvrir un spécialiste neuf par défaut. Respecter une reprise explicitement demandée. Utiliser le projet professionnel vérifié du lanceur. Un titre, un nom de dossier ressemblant ou `general` ne suffit jamais.

## Décider du rattachement

Au deuxième CADRE, lire `coordination412` dans le retour du lanceur. Pour `proposer`, présenter une seule fois les deux possibilités. Créer un principal et rattacher les fils existants, ou garder les fils distincts et demander les arbitrages communs à la personne responsable. Recommander un principal si les sujets partagent des données, une règle ou une cible. Le GO couvre la coordination seule. Pour `deja-proposee`, retrouver la proposition existante. Pour `verifier-titulaire`, vérifier les archives, le profil et les chemins avant rattachement. Pour `principal`, conserver le titulaire. Si le retour contient un alias, le spécialiste est déjà rattaché.

Utiliser les commandes [du dossier de coordination](coordination.md) pour créer le principal après accord et rattacher les fils existants. Un seul dossier ouvert par projet dans le registre du profil. Vérifier le mandat avant de l'étendre. Garder les décisions communes chez CADRE, les choix locaux chez leurs spécialistes et l'exécution autorisée chez AUTO et DEV.

## Configurer le pilote

Sur le registre de référence, commencer avec `coordination412.mode` égal à `observation`. Inspecter avec `node scripts/pilote.mjs coordination demo detecter`. La détection en observation ne crée aucune proposition. Vérifier les correspondances, les erreurs, les collisions et les temps d'attente avant activation au point stable. Exemple de configuration fictive à adapter dans le fichier local du contrôleur.

```json
{
  "coordination412": {
    "mode": "observation",
    "autorite": "atelier",
    "projets": ["demo"],
    "correspondances": {"demo": {"projet": "demo", "depot": "depot-demo"}},
    "rattachements": {},
    "operations": {},
    "rapprochements": {}
  }
}
```

Configurer une seule autorité. Chaque hôte confirme la racine dans `projets.demo.chemin` et la même identité dans `projets.demo.depot412` avant une correspondance distante. Utiliser un registre et une configuration par profil. Protéger ces fichiers contre les modifications des exécutants. La liste facultative `projets` délimite les contrôles d'ouverture et de livraison. En mode `actif`, une entrée `rattachements.demo` avec `principal`, `dossier`, `specialistes: true` et `expire` en millisecondes Unix autorise uniquement la liaison au principal confirmé.

## Suivre une mission

Transmettre l'identifiant stable, la base, la révision, le titulaire, les limites, les dépendances, les résultats et les contrôles attendus. Après une coupure, relire la boîte et les reçus. Distinguer envoi, réception, traitement, résultat et intégration. Pour un bilan sans effet, utiliser `interne: true` et `lectureSeule: true` du principal au spécialiste. Respecter un tour en cours ou une attente de GO.

Les actions suivantes utilisent `node scripts/pilote.mjs coordination dossier action --json-stdin`. Avant `rendre`, soumettre le champ `detail` à `prevol-resultat`. Au-delà de 6 000 unités UTF-16, résumer, citer les preuves autorisées et réutiliser le même identifiant. Après `integrer`, vérifier `aConfirmer` et `superviser`. Seul le titulaire confirme l'étape manquante. Un bilan ne relance jamais une livraison.

## Arbitrer les effets

Le contrôleur associe à chaque opération un mandat `conduite411.mandats` indexé par son identifiant. Déclarer `id, profil, projet, dossier, mission, responsable, operation, action, revision, cible, version, base, source, expire, permissions, isole, lit, ecrit, exclusifs`. La base est le commit courant. Les chemins sont relatifs à la racine Git. Les lectures peuvent coexister. Déclarer les contrats partagés, caches et migrations en ressources exclusives même si les fichiers divergent. Pour fusionner ou livrer, joindre le GO ciblé et la composition exacte contrôlée par le moteur d'intégration. Un mandat de fusion ne couvre aucune livraison.

1. Envoyer à `simuler` puis `reserver` les champs `id, chat, mission, mandat, revision, action`. Le pilote relit le périmètre du mandat. En conflit, consulter le titulaire et différer uniquement le travail incompatible.
2. Relire le reçu avec le même identifiant. Ajouter le `jeton` pour `verifier` et `engager`. Un seul passage de réservé à engagé permet l'effet. Pour une ouverture ou une livraison par le pilote, le contrôleur configure ces champs avec `projet, dossier, version` dans `operations`, sous la clé `campagne/issue` ou `campagne/livraison`. La version de livraison est l'empreinte du plan. Ces entrées effectuent elles-mêmes la réservation et l'engagement.
3. En cas de doute, utiliser `signaler-incertitude`. Un délai expiré ne libère rien. Le principal vérifie l'arrêt et les effets réels, puis fait consigner dans `rapprochements[id]` les champs `jeton, arret, effetsVerifies, reference, action` et le successeur éventuel. Appeler `liberer` ou `transferer` avec l'identité du principal, le reçu et le successeur vérifié. Émettre un nouveau mandat révisé avec un nouvel identifiant avant reprise.

Les protections couvrent les entrées raccordées au pilote. Pour un outil externe, y compris une fusion Git directe, vérifier puis engager le droit avant l'effet dans cet outil. Si l'autorité est inaccessible, différer les écritures concernées. Pour revenir en arrière, suspendre les nouveaux effets, rapprocher les reçus et les réservations, puis restaurer la version stable avec une copie conservée du registre. Ne jamais repasser en observation pour contourner un droit refusé.

ACCUEIL et `$dev point` présentent le responsable, les demandes, les conflits et les étapes en attente pour chaque projet visible. Préserver les restrictions de chaque profil et les archives natives.

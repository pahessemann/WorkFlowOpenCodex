# Coordination autonome en laboratoire

Le module `scripts/continuite.mjs` coordonne des ateliers de test sans poste. Chaque atelier garde dans son dossier d’état du profil une identité et une copie du registre. Le poste retrouve les confirmations par le coordinateur. Un réveil ne remplace jamais un agent silencieux.

Deux transports sont disponibles. Le mode historique utilise des répertoires sur une machine. Le [mode RPC](#transport-rpc-entre-machines) relie des votants indépendants. Choisir le mode à la création du groupe. Les formats de stockage diffèrent. Aucune conversion automatique ni aucun repli sur incident.

## Branchement du pilote

Importer `commandeContinuite(cfg, argv, entree = {})`. L’appel est synchrone. Fournir `['continuite', verbe]` ou `[verbe]`, et un objet ou du texte JSON. Retirer `--json-stdin` dans le pilote. Un refus lève `Error` avec `code = 2` et `motif`. Un résultat `incertain` ou `reprise: false` suspend aussi l’action. Relire le registre après une erreur de stockage ou une perte de réponse. Une écriture interrompue peut avoir pris effet.

Sans `cfg.continuite`, seule la consultation `etat` répond `{actif:false}`. Ne jamais basculer vers un autre registre ou envoyer directement après un refus. Le pilote de confiance construit cette configuration en mémoire, après sélection du profil et admission des machines. Aucun adaptateur, chemin, droit ou statut de liaison ne vient de la demande.

```js
import { commandeContinuite } from './continuite.mjs';

const cfg = {
  hote: 'atelier', profil_id: 'p1', etat: dossierA,
  continuite: {
    id: 'a', agent: 'a1', groupe: 'g1',
    votants: { a: dossierA, b: dossierB, c: dossierC },
    joignables: ['a', 'b', 'c'],
    autoriser, verifierPoint, exclure, executer, relire
  }
};
const appel = (verbe, contenu) => commandeContinuite(cfg, [verbe], contenu);
```

- Utiliser des dossiers absolus distincts existants, sans lien ni emboîtement. Dans les deux modes, les identifiants techniques suivent `[a-z0-9][a-z0-9_-]{0,95}`. Dans cet exemple local, garder les mêmes chemins, membres, groupe et profil dans chaque instance. `etat` est la racine du votant local. `id` est son identité stable. `agent` désigne l’incarnation de l’exécuteur attestée par le pilote. Après perte de cet exécuteur, utiliser un identifiant neuf. Les invocations du pilote pour le même exécuteur vivant gardent son identifiant.
- `initialiser` est réservé à la création explicite sur le premier identifiant dans l’ordre ASCII, après autorisation et en présence de tous. Attendre la fin avant ouverture aux agents. Le sous-dossier `continuite` doit être absent partout. Conserver une initialisation interrompue pour diagnostic. Aucun remplacement automatique de stockage perdu.
- `joignables` réduit uniquement les liaisons de laboratoire visibles depuis l’instance. L’absence de ce champ signifie que toutes sont disponibles. Il faut inclure l’instance locale. L’ensemble électoral reste fixe. Un poste demande la synchronisation à un atelier via un client autorisé séparé. Il ne vote jamais.
- `etat` donne la vue complète privée du profil, ses participants joints, ses missions et son journal. `synchroniser` avec `{depuis: revision}` rend la même vue et les seules lignes plus récentes. Mémoriser la révision globale après traitement de **toutes** ses lignes. Une lecture peut réparer les copies. Le pilote filtre toute sortie avant transmission à une interface.

## Routage et réveil

Un groupe possède un coordinateur lié à un atelier et à un agent. `etat.mandat` protège ses attributions. Une mission représente une seule action stable dans le profil. `fiche.mandat` protège l’exécution sur la ressource et `fiche.revision` suit les changements dans la mission. Les écritures avec fiche exigent le dernier objet complet. Ne pas reconstruire une fiche avec des champs fournis par un écran.

Exemple sur le coordinateur, avec le module d’admission et une incarnation vérifiée à destination.

```js
const etat = appel('etat');
const place = reserverAtelier(cfg, { projet: 'p', mission: 'm', droits: ['compiler'] });
if (place.etat === 'reservee' && place.nouvelle) {
  const attribution = appel('attribuer', {
    mandat: etat.mandat, projet: 'p', mission: 'm', action: 'compilation-1',
    cible: 'sortie-1', portee: 'compiler', type: 'atelier',
    proprietaire: place.atelier, agent: agentVerifie
  });
  // Conserver la réservation et rapprocher la fiche avant le réveil.
}
```

L’admission et l’attribution sont deux écritures distinctes. Si la seconde est interrompue, rapprocher la réservation par mission et l’état majoritaire avant de continuer. Une attribution identique rend `nouvelle:false`. Une autre portée, une action déjà associée ou une cible déjà occupée bloquent la création. Utiliser une identité canonique de cible partagée par toutes ses voies d’accès. Conserver le jeton d’admission dans son registre. Contrôler sa validité dans l’adaptateur avant remise et libérer la place après fin attestée.

Sur chaque atelier, le minuteur de confiance appelle `appel('reveil')`. Il peut aussi demander `appel('effet', fiche)` pour une action précise. Seules les missions `prete` de l’incarnation locale sont exécutables. Une mission `windows` ou `humain` reste en attente, même à la reconnexion. La remise au poste et la décision humaine relèvent de leur circuit spécialisé. `reveil` renvoie les résultats par mission et la vue actualisée. Il ne crée ni minuteur, ni commande distante, ni agent.

### Adaptateurs obligatoires selon l’action

Les adaptateurs sont synchrones, bornés et sans réentrée dans le groupe. Ils reçoivent des copies. Une absence, une exception ou une réponse non conforme ne vaut jamais preuve.

- `autoriser(verbe, contexte)` exige exactement `true`. Vérifier les droits actuels, le profil, la réservation, la cible, la portée du GO et les restrictions de chaque opération. Pour `initialiser` et `elire` le contexte identifie le groupe ou la candidature. Pour `attribuer` il contient le contrat et le mandat du coordinateur. Pour `point` et `reprendre` il contient `fiche` et le point ou la destination. Pour `effet` et `relire` il s’agit de la fiche. L’effet est contrôlé à l’état `prete` puis `incertain` avant l’appel. Un identifiant de portée seul n’accorde aucun droit.
- `executer(fiche)` intervient après enregistrement majoritaire de l’intention `incertain`. Les verrous sont propres au mode historique. En RPC, une autre proposition peut avancer entre deux appels. La cible contrôle elle-même le mandat, l’identité et l’action atomiquement avec son écriture. Elle déduplique par profil et action. Retour attendu après confirmation définitive ou lecture probante de la cible, `{action, cible, accuse}` avec identifiant technique stable. La confirmation vaut pour l’effet défini, sans en déduire une autre autorisation.
- Si l’accusé manque ou ne correspond pas, `appel('relire', ficheCourante)` ou le prochain réveil utilise uniquement `relire(fiche)`. Vérifier le résultat réellement obtenu pour cette action et cette cible. Le seul constat d’absence ne suffit jamais à renvoyer. Sans preuve positive, la mission reste `incertain`, sa cible indisponible et le transfert interdit. Les missions indépendantes restent admissibles. Après éviction de l’atelier propriétaire, le coordinateur assure seul la relecture.

## Point et relève

Après une capture vérifiée, le propriétaire peut associer le point à une mission prête. Utiliser seulement du texte expurgé dans les tests et la prochaine action.

```js
const { point } = capturerEvenement(cfg, fiche.projet, {
  type: 'etape', mission: fiche.mission, revision: fiche.revision,
  tests: ['unitaire'], prochaine_action: 'compiler'
});
const enregistre = appel('point', {
  fiche, point: { id: point.id, date: point.date, tests: point.memoire.tests,
    prochaine_action: point.memoire.prochaine_action }
});
```

Sur le candidat autorisé, `appel('elire', {mandat: dernierMandat})` exige la majorité et une incarnation différente. L’élection suspend les actions encore prêtes de l’ancien atelier coordinateur. Elle ne transfère aucune mission. En cas de redémarrage du coordinateur unique, élire sa nouvelle incarnation. Pour un autre exécuteur remplacé, le coordinateur actuel reste en place.

```js
const derniere = appel('etat').missions.find(f => f.mission === 'm');
const resultat = appel('reprendre', {
  fiche: derniere, proprietaire: 'b', agent: 'b2'
});
```

1. `verifierPoint(fiche, destination)` vérifie le dernier point requis, son identité, sa complétude, le projet, la mission, la mémoire et le contenu du dossier cible. Utiliser par exemple `commandeSauvegardes(cfgDestination, ['restaurer', fiche.projet, fiche.point.id])` en aperçu. Vérifier le point exact, sa date, sa provenance, la base, la cohérence des révisions et tout changement d’index ou de fichier. Exiger une copie indépendante vérifiée si le stockage initial est perdu. Retourner `{id, verifie:true, ecarts: fichiers}` seulement après contrôle. Un écart rend `reprise:false` avec le nombre d’écarts et `ecart_ms`, âge réel du point à la comparaison, sans écrasement. Une copie absente ou illisible suspend la reprise. La restauration éventuelle se traite séparément dans un espace isolé.
2. Après gel durable, `exclure(ancienneFiche, nouvelleFiche)` doit obtenir l’arrêt vérifié de l’ancien agent et l’exclusion effective de ses accès concurrents sur toutes les ressources, y compris les commandes encore en vol. Installer la barrière de mandat de façon durable et idempotente. Répondre `true` uniquement sur preuve. Ne pas démarrer le successeur depuis cet adaptateur.
3. Le module recontrôle la copie et les droits après exclusion, puis publie le nouveau mandat. Une erreur laisse la mission en attente de rapprochement. Avant nouvelle tentative, relire l’état et la barrière réelle. Même après `reprise:true`, utiliser le chemin normal d’effet. Le retour de fichiers ne rétablit aucun GO.

## Transport historique sur une machine

`continuite-repliques.mjs` réalise les lectures, écritures, contrôles SHA-256 et réparations sur des dossiers locaux distincts. L’en-tête lie le profil, le groupe, les chemins et les identifiants avant ouverture du registre. Les écritures utilisent un temporaire synchronisé puis renommé. Chaque opération garde les verrous d’une majorité comprenant l’appelant. Deux majorités ont toujours un votant commun. Les verrous sont publiés par lien physique exclusif. Seule la disparition prouvée du PID local autorise le passage à un verrou successeur. En cas de doute ou de contention, attendre puis relire.

La plus haute révision visible est recopiée sur le quorum avant restitution. Chaque nouvelle révision est réservée sur le quorum avant publication. Une interruption peut laisser une réservation inutilisée ou une écriture dont le demandeur ignore le résultat. Une copie minoritaire en retard ne peut dépasser une confirmation plus récente. Les compteurs progressent sans dépendre de l’heure. Les identifiants aléatoires servent uniquement aux fichiers temporaires et aux verrous. Deux votants exigent deux voix. Si le quorum manque, aucune mutation partagée, attribution ou remise. Les calculs locaux autonomes déjà autorisés peuvent continuer hors de ce registre sans valider d’effet partagé.

Ce mode exige un système de fichiers local fiable avec liens physiques et renommage atomique, un espace de PID commun et une configuration protégée. Il suppose des processus coopératifs et des disques sans retour arrière. Le contrôle d’intégrité ne protège pas contre un rédacteur malveillant. Le registre complet est réécrit à chaque transition. Une cible lente peut retenir les verrous. Réserver cette voie aux essais locaux. Ne pas le déployer sur des partages réseau ou des dossiers synchronisés. Les adaptateurs d’admission, de sauvegarde, de réveil et de cible restent à raccorder par le pilote.

## Transport RPC entre machines

Choisir `transport: 'rpc'` uniquement dans la configuration protégée de l’atelier. L’appel métier reste `commandeContinuite(cfg, argv, entree)`. Chaque votant possède sa propre racine `cfg.etat` et sa propre clé Ed25519. Les chemins locaux et PID ne circulent jamais dans le protocole. Les trois clés publiques de cet exemple sont au format SPKI DER encodé en base64, sans en-tête. Les identifiants, clés et valeurs `groupe` et `profil_id` doivent concorder sur chaque machine.

```js
const cfg = {
  hote: 'atelier', profil_id: 'p1', etat: dossierLocal,
  continuite: {
    transport: 'rpc', groupe: 'banc-01', id: 'a', agent: 'a1',
    votants: { a: publiqueA, b: publiqueB, c: publiqueC },
    signer, autoriserRPC, rpc,
    autoriser, verifierPoint, exclure, executer, relire
  }
};
```

Le pilote charge les fonctions depuis l’adaptateur d’hôte de confiance. Ne jamais les définir dans une demande, ni transporter de clé privée. Les propriétés `joignables` et les chemins de pairs du mode historique sont incompatibles avec ce mode.

| Fonction synchrone | Contrat |
| --- | --- |
| `signer(octets)` | Rendre la signature Ed25519 brute de ces octets avec la clé dédiée au votant et au profil. Le module vérifie aussi sa signature locale. |
| `autoriserRPC(sens, pair, operation)` | Exiger `true` pour chaque appel, y compris vers soi-même. Valeurs `envoi` et `reception`. Autoriser seulement les membres actuels et les opérations `initialiser`, `sonder`, `promettre`, `accepter` requises. Retirer le droit d’initialisation après ouverture. |
| `rpc(vers, paquet)` | Choisir le point distant dans l’inventaire épinglé, transmettre l’objet JSON signé et retourner la réponse JSON signée en conservant l’ordre des propriétés. Borner durée, taille et nombre de connexions. Une panne, un refus ou une réponse invérifiable ne compte pour aucune voix. |
| `recevoirContinuite(cfg, paquet)` | Export de `continuite.mjs` à appeler sur l’atelier destinataire après sélection du profil. Vérifie la signature, le groupe, les droits et la destination avant toute opération de stockage. Aucune instruction métier dans cette entrée. |

La signature protège l’intégrité et l’identité. Le registre comporte des données du profil. Utiliser un canal chiffré authentifié avec destination vérifiée avant tout envoi. Dans l’intégration du pilote, le choix `rpc: 'ssh-pilote'` dans **l’adaptateur épinglé** branche `liaison` et l’entrée `reception-continuite --json-stdin`. Les identités d’admission et du votant local doivent correspondre. La configuration distante doit sélectionner le même profil avant lecture du paquet. Prévoir un récepteur indépendant des appels synchrones sortants pour éviter les attentes mutuelles.

### Tours, promesses et interruptions

1. `initialiser` crée les registres vides, puis demande leur ouverture après réception de toutes les confirmations de création. Le premier identifiant dans l’ordre ASCII dirige ces deux étapes. En cas d’interruption conserver les états et suspendre le groupe pour examen.
2. Chaque lecture et chaque mutation sondent les promesses. Le proposant prend un tour entier supérieur au maximum observé, avec son rang fixe dans le groupe comme reste de division par le nombre de membres. Il promet d’abord localement. Chaque votant enregistre le tour avant de répondre et refuse un tour inférieur ou égal. Aucune élection sur silence, horloge ou hasard.
3. Le proposant prend la valeur du plus grand tour accepté parmi les promesses reçues. Une lecture republie cette valeur. Une mutation exige le même état que celui contrôlé en début d’opération. Seul l’auteur du tour promis peut faire accepter une valeur, une seule fois par votant. La confirmation demande une majorité fixe comprenant le votant local. Les réponses signées sont liées à l’empreinte de la demande et à son identifiant aléatoire.
4. Si une majorité a accepté une valeur, tout prochain quorum de promesses rencontre au moins un de ces votants ou un successeur plus récent. Si une mutation échoue, son résultat peut rester indéterminé. Relire le quorum. Le numéro de tour interne avance aussi à la lecture. Seules les mutations changent la révision métier. Des sauts sont normaux.
5. Le vote ne retire aucun accès sur la ressource externe. Le contrôle de mandat et de déduplication sur la cible reste obligatoire, même après un vote réussi. `exclure` doit refuser tout recul de barrière, y compris en cas de concurrence entre deux repreneurs. Une intention incertaine survit à la relève. Aucune répétition aveugle.

Les votants écrivent des générations locales immuables sous `etat/continuite`. Un fichier temporaire synchronisé est publié par lien physique exclusif vers la génération suivante. Une collision échoue sans écrasement. Le répertoire est synchronisé sur les plateformes Unix. Sous Windows, seule la synchronisation du fichier est explicite. Le banc vérifie les redémarrages de processus. La survie à une panne électrique reste à contrôler sur le matériel cible.

**Limites d’exploitation.** Groupe fixe et processus de confiance, sans tolérance aux votants malveillants. Le droit de proposer une valeur complète est réservé aux pairs de confiance. Le protocole ne supporte ni restauration en arrière d’un votant ni réutilisation d’une identité après perte du disque. Suspendre et rapprocher les copies dans ces cas. Ne jamais recréer un votant vide dans le groupe actif. Aucun changement de membres, rotation de clés à chaud ou compactage automatique. Chaque tour réussi ajoute deux générations complètes par participant, y compris à la lecture. Surveiller la capacité et limiter la fréquence avant utilisation prolongée. La concurrence peut faire échouer plusieurs propositions. Relire avant de réessayer.

### Essai sur deux hôtes

Utiliser deux instances de laboratoire configurées en ateliers `a` et `b` avec un profil fictif et un groupe neuf. Ne pas inscrire le poste réel comme arbitre. Les deux inventaires doivent cibler uniquement les pilotes de banc. Prévoir un répertoire d’état vide par machine, deux identités de signature jetables et des liaisons authentifiées dans les deux sens. Aucun appel vers une installation active.

1. Depuis `a` appeler `continuite initialiser`. Depuis `b` appeler `continuite etat`. Vérifier deux participants et le même mandat initial. Retirer le droit RPC d’initialisation.
2. Depuis `a` appeler `continuite attribuer --json-stdin` avec l’objet ci-dessous, après validation du mandat fictif. La cible de banc de `b` doit écrire un compteur durable et simuler une perte d’accusé. L’adaptateur de relecture vérifie la même action.

   ```json
   {"mandat":1,"projet":"p","mission":"m","proprietaire":"b","agent":"b1","action":"test-1","cible":"temoin","portee":"compiler","type":"atelier"}
   ```
3. Couper uniquement la liaison de test dans l’adaptateur. Sur `b`, `continuite elire` avec `{"mandat":1}` et `continuite reveil` doivent échouer. Compteur attendu à zéro. Rétablir la liaison puis appeler `continuite reveil` sur `b`. Vérifier `incertain` sur `a` et un seul effet sur la cible.
4. Redémarrer le récepteur de vote sans changer le dossier ni l’incarnation de l’exécuteur vivant. Répéter `continuite reveil` sur `b` et lire `continuite synchroniser` sur `a`. Vérifier un seul accusé confirmé et un compteur toujours à un. Une relève pendant partition exige un troisième votant indépendant pour conserver une majorité.

## Vérification

Exécuter `node --test scripts/continuite.test.mjs scripts/continuite-rpc.test.mjs scripts/parcours460.test.mjs` en environnement isolé. Le premier fichier couvre le transport historique. Le second lance deux puis trois processus Node avec leurs propres dossiers et clés jetables. Les échanges utilisent TCP sur la boucle locale, sans chiffrement, exclusivement pour ce banc. Les RPC sont signés. Les coupures, droits, preuves d’exclusion et pertes de réponse sont injectés. Le troisième vérifie l’intégration historique du pilote. Ces essais ne prouvent ni le trajet SSH réel, ni l’indépendance physique des machines, ni l’arrêt d’un exécuteur réel.

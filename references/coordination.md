# Coordination des missions · 4.6.0

**4.14.0 · [Équipes DEV](equipes414.md).** Pour les travaux professionnels après adoption au point stable, CADRE garde le code en lecture seule. DEV délègue toute modification applicative, vérifie les reçus et intègre. Cette règle prévaut sur les anciens raccourcis d’exécution.


## Coordination par projet · 4.12.0

Pour plusieurs cadrages du même projet professionnel, lire [la coordination par projet](projet412.md). Un seul principal arbitre. Les spécialistes gardent leurs fils. Les lectures compatibles avancent ensemble. Avant une opération commune, vérifier le mandat et le droit sur le registre de référence. Un conflit suspend uniquement le travail concerné.

En 4.6.0, vérifier le profil avant toute lecture privée. Pour `perso`, utiliser le routage isolé. `global` et `decisions` appliquent les droits de la source. Une réponse dans le tableau passe par le pilote. Voir le [guide ACCUEIL](accueil460.md).

## Ouvrir un fil sans transférer la mission

Le [lanceur](lanceur.md#ouvrir-un-cadreur) peut créer un autre fil pour le même sujet. Vérifier le dossier avant de travailler. Seul un transfert vérifié change le responsable. Une ouverture ne relance ni le dossier ni sa campagne.

## Quand l’utiliser

Dans un chat explicitement rattaché au workflow, CADRE tient un dossier dès qu’il faut conserver un plan, déléguer, reprendre à froid ou gérer des dépendances. Une correction directe sans coordination reste courte. Un dossier peut précéder la campagne et ne requiert aucun ticket. Ne jamais intégrer un chat libre par ressemblance de titre. Une commande de suivi ne vaut ni GO ni extension de mandat.

Utiliser `node <pilote> coordination <dossier> <action> --json-stdin`. Envoyer un objet JSON sur l’entrée standard. Les lectures sans paramètres se passent de `--json-stdin`. Les identifiants de dossier, de demande et les alias sont techniques, neutres, en minuscules ASCII avec chiffres, tirets ou tirets bas. Utiliser un identifiant de chat vérifié dans le registre. Ne jamais y inscrire de secret.

Le poste joint par défaut le pilote d’atelier si le registre distant est configuré. Un même dossier ne doit jamais avoir deux registres. Pour un travail entièrement local, utiliser `--local` sur chaque appel. Pour rattacher un CADRE du poste au registre distant, ajouter `--poste` à `projet` ou `lier` depuis le poste. La passerelle relève ensuite les avis du registre distant pour ce seul chat inscrit. En cas de coupure, relire la boîte sur l’hôte de référence après reconnexion. Ne jamais recréer une demande dont l’envoi est incertain.

## Démarrer et reprendre

1. Appeler `coordination <projet> trouver`. Retrouver le CADRE déjà responsable. Un dossier existant se consulte avec `lire`. En son absence, le CADRE principal crée le dossier avec `projet`. L’identifiant du projet correspond à celui du chat. Un dossier ouvert protège son CADRE du ménage.
2. Prendre la dernière `revision` de la mémoire rendue par `lire` comme `revisionAttendue` pour chaque écriture du plan. En cas de conflit, relire la décision et ses effets avant de proposer une nouvelle écriture. La `version` de transport est indépendante.
3. Décrire le besoin par `sujet` puis ajouter un enfant avec `parent` ou des prérequis avec `dependances`. Utiliser `progression` avec `id` et `etat` parmi `ouvert`, `investigation`, `attente` et `resolu`. Ne jamais renuméroter une branche existante. Résoudre les enfants avant le parent.
4. Si une campagne autorisée existe déjà, indiquer son identifiant à la création ou la rattacher ensuite par `campagne` avec son `id`. Ne pas lancer une campagne pour mémoriser un cadrage.
5. Le CADRE lie les chats spécialisés et l’orchestrateur existants par `lier`. AUTO lie les exécutants. Les champs sont `par` pour le chat du responsable, `chat` pour le destinataire et `alias` parmi `auto`, `specialiste-<nom>`, `dev-<nom>`. Réserver `execution:true` aux DEV dédiés à l’exécution non interactive. Ne jamais activer cette option sur une conversation humaine.

### Exemple hors campagne

Remplacer les identifiants de chats par ceux des rôles effectivement enregistrés. Pour le dossier `export-v2`, envoyer successivement les objets suivants aux actions indiquées.

```json
{"chat":"c1","id":"exemple","objectif":"Exporter les commandes","mandat":"Étudier le format","limites":["Aucune publication"]}
```

Après `projet`, créer le `sujet` puis l’`arbitrage`. Le numéro présenté reste identique lors d’une relance. La rubrique `go` décrit uniquement la portée d’une validation à venir.

```json
{"chat":"c1","revisionAttendue":1,"id":"s1","titre":"Format"}
```

```json
{"chat":"c1","revisionAttendue":2,"id":"q2","sujet":"s1","question":"Quel format ?","options":[{"code":"2A","libelle":"CSV","consequences":"Lecture au tableur"},{"code":"2B","libelle":"JSON","consequences":"Groupes conservés"}],"conseil":"2A","motif":"Le destinataire utilise un tableur","go":"Modifier le brouillon uniquement","reponse":"2A"}
```

Un seul arbitrage est actif. `reporter` et `reprendre` utilisent son `id`. Après une réponse explicite, enregistrer la `decision` en conservant la motivation et les conséquences. Un choix ne vaut jamais autorisation d’écrire dans un système externe.

```json
{"chat":"c1","revisionAttendue":3,"id":"d1","sujet":"s1","arbitrage":"q2","choix":"2A","motif":"Lecture directe"}
```

Pour une correction, appeler `reviser` avec `id`, `choix` et `motif`. Présenter l’impact retourné avant confirmation humaine si nécessaire. Après accord, reprendre avec `revisionDecision` et `confirmer:true`. Les missions affectées sont à revoir. CADRE relit les conséquences et utilise `revalider` avec `type` (sujet ou mission), `id` et `motif`. Ne réutiliser aucun ancien résultat incompatible.

## Confier et intégrer une mission

Après `lier`, AUTO ou, en son absence, CADRE crée la `mission`. Renseigner les décisions utiles, critères, références, limites et dépendances. Pour une issue existante, joindre son identifiant par `issue` afin d’activer aussi le contrôle de révision à la revue et aux changements de statut importants.

```json
{"chat":"c1","revisionAttendue":4,"id":"m1","sujet":"s1","action":"Comparer les lignes","responsable":"specialiste-format","decisions":["d1"],"criteres":["Deux lignes visibles"],"references":["exemple.csv"]}
```

### Distribuer sans perdre une demande · 4.14.1

Pour un avis de lecture seule du CADRE à un spécialiste, préciser la mission attribuée et envoyer avec `lectureSeule:true`. Cette déclaration active le mode interne pour ce seul trajet. Un envoi ordinaire reste en file si le destinataire attend une mission (⏳). Une décision humaine (⏸), un blocage, un transfert, une archive ou un tour actif interdisent la reprise. Ne jamais transformer une tâche d’écriture en avis de lecture seule.

Si le pilote indique « non distribuée », relire le mandat. Pour corriger le mode avant toute tentative, reprendre **le même identifiant**, le même texte et la même mission, avec `lectureSeule:true`. Seul le demandeur initial peut le faire. Après réservation, si la livraison est incertaine, rapprocher le tour et la boîte avant toute intervention. Ne jamais créer une seconde demande pour compenser un silence.

`envoyee` décrit la file. Un identifiant de tour prouve uniquement la transmission. `recue` confirme la réception. Seul `traitement` permet d’annoncer un démarrage. `attente` indique une dépendance déclarée. Un résultat attend son intégration.

Le demandeur utilise `envoyer` avec un identifiant stable et un destinataire lié. Pour un problème de conception, adresser la demande à `cadre`. Pour l’avancement ou la reprise d’une exécution, choisir `auto`. Pour un travail ciblé, reprendre l’alias enregistré. Le pilote conserve la même demande lors d’un renvoi identique.

```json
{"chat":"c1","id":"r1","de":"cadre","vers":"specialiste-format","detail":"Vérifier le filtre et fournir le relevé","mission":"m1","lectureSeule":true}
```

| Acteur | Action | Objet attendu |
|---|---|---|
| Destinataire | `boite` | `chat`. Vérifier la demande, le mandat et sa révision. |
| Destinataire | `recevoir` puis `traiter` | `chat` et `id` de demande. Ne pas travailler avant la prise en charge. |
| Responsable de mission | `fiche` | `id` de mission. Relire avant chaque action importante. Suspendre si `bloque` ou `obsolete`. |
| Responsable de mission | `etape` | `chat`, `revisionAttendue`, `id` de mission, `derniere` action vérifiée, `prochaine` action, listes `fichiers`, `preuves` et `essais`. Signaler `etat:terminee` à la fin. |
| Destinataire | `attendre` | `chat`, `id` de demande et `detail` indiquant la dépendance. Reprendre par `traiter` après vérification. |
| Destinataire | `rendre` | `chat`, `id` de demande et `detail` avec le résultat et les références aux preuves. |
| Demandeur | `integrer` | `chat`, `id` et `detail` après contrôle et intégration effective. Un renvoi ne clôture jamais deux fois. |

## Contrôler et reprendre

Le registre sous `coordination/<dossier>/registre.json` fait foi. Les fichiers de `vues/` sont régénérables. Garder les analyses humaines et les preuves ailleurs. `controle` indique les écarts et alertes. `reconstruire` avec le `chat` du CADRE répare les vues. `fermer` termine le suivi à la fin du projet, après intégration des demandes et résolution des arbitrages. Conserver l’historique.

Le délai de réception court dès la mise en file, puis depuis la dernière tentative. Les lectures de `controle`, `lire`, `superviser` et du point recalculent les retards sans écriture. Si le service est arrêté, une consultation suffit à les voir. Un problème de distribution déclenche au réveil un avis unique dans la boîte du responsable quand le mandat le permet. Le réveil tente de transmettre cet avis dès la détection si le responsable est disponible sur le même hôte. Sinon l’avis reste en boîte jusqu’à la prochaine occasion autorisée. Accuser cet avis avec `recevoir`. Il se ferme aussi dès que la demande avance. Aucun avis en cascade. Les dossiers privés restent neutres. Les pauses et attentes humaines restent protégées. Un envoi sans tour vérifiable se rapproche manuellement et ne se rejoue pas automatiquement.

Le réveil vérifie la réception après 10 minutes, envisage une relance après 20 minutes et examine l’absence de progrès après 30 minutes. Les options locales `coordination.accuse_min`, `relance_min` et `progres_min` adaptent ces valeurs. L’heure de vérification dépend du prochain réveil. Deux échecs appellent le responsable. Une attente humaine, une commande longue ou un transport incertain n’autorise aucun remplacement. Lors d’une reprise interrompue, vérifier le transfert avec la [procédure de reprise](clear.md) avant tout nouveau départ.

Le pilote exploite la dernière mesure de session disponible. `mesure` accepte `chat`, `alias`, `utilise`, `capacite`, `fiable`, `stable` et `interactif`. Sans compteur fiable, indiquer `volume` (moyen, eleve ou critique) ou `jalon:true`. Consolider à 50 %, préparer à 70 %, organiser la reprise au point stable à 85 %. Sur l’hôte d’exécution, seul un DEV déclaré non interactif avec mission suivie, étape vérifiée et ancien tour arrêté peut être remplacé automatiquement. Vérifier l’accusé du remplaçant avant transfert, puis archiver le précédent. Pour les autres chats, proposer `$dev clear`. Les informations privées restent dans le chat autorisé, hors vues et rapports communs.

## Actualisation · 4.13.0

Suivre [le protocole de mise à jour dans le même fil](actualisation.md) à chaque installation, correctifs compris. Renouveler séparément les chats d’usage. Distinguer une version installée d’une lecture confirmée.

## Classement sur le poste

Le classement est visuel, sans création de fil, transfert de mandat ni changement de projet. Le titre n’établit aucun rattachement. Se fier aux rôles enregistrés, aux identifiants de campagne et à la visibilité dans Codex. L’ordre des attributions détermine les branches. Une demande générale reste indépendante tant que le rattachement n’est pas confirmé.

Dans Codex sur le poste, après chaque création, rattachement, transfert, clôture ou archivage de fil professionnel et après renouvellement, utiliser `classerCodex(tools,true)` de `scripts/arborescence-codex.mjs` avec les outils de l’application. Sans second argument, examiner le plan sans écriture. Si l’opération vient d’atelier, le prochain passage sur le poste la prend en compte. Pour couvrir les changements manuels, programmer sur le poste un contrôle périodique avec le même adaptateur. Ne pas lancer de tour de travail. Ne pas écrire durant un point ou une demande de consultation.

Dans **03 Cadrage & prototypes**, afficher le principal puis ses spécialistes. Dans **02 Développement**, conserver les DEV ensemble par campagne ou, hors campagne, par principal. Le suffixe du DEV précise son groupe. L’orchestrateur de campagne reste dans **01 Campagnes** pour préserver les liens du point et éviter un doublon.

```text
👑 PRINCIPAL · Démo
├─ 🟣 Performances · ⏸ GO
└─ 🟣 Export
🟣 CADRE · Démo · Analyse indépendante

├─ 🔵 DEV-10 · Mesures · Démo
└─ 🔵 DEV-11 · Export · Démo
```

Ne pas classer les fils privés, personnels, archivés, remplacés, hors workflow ou ambigus. En cas d’indisponibilité, relire les rubriques au retour du poste. Tout changement de titre ou de position doit être vérifié après application. Pour revenir en arrière, restaurer uniquement les titres et positions constatés avant classement sur les identifiants toujours présents.

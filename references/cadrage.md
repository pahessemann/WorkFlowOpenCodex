# Cadrer un résultat vérifiable

**4.14.0 · [Équipes DEV](equipes414.md).** Pour les travaux professionnels après adoption au point stable, CADRE garde le code en lecture seule. DEV délègue toute modification applicative, vérifie les reçus et intègre. Cette règle prévaut sur les anciens raccourcis d’exécution.


## Coordination par projet · 4.12.0

Pour plusieurs cadrages du même projet professionnel, lire [la coordination par projet](projet412.md). Un seul principal arbitre. Les spécialistes gardent leurs fils. Les lectures compatibles avancent ensemble. Avant une opération commune, vérifier le mandat et le droit sur le registre de référence. Un conflit suspend uniquement le travail concerné.

Dans un [fil neuf](lanceur.md#ouvrir-un-cadreur), partir de la demande et de la fiche utile. Vérifier qui tient déjà le dossier. Si un autre CADRE en est responsable, limiter le travail à une mission distincte ou attendre un transfert vérifié avant de reprendre son mandat.

Partir du besoin, de `PROJECT.md`, des décisions existantes et d’`ORGANISATION.md`. Identifier le livrable, les utilisateurs concernés, le périmètre et les actions déléguées. Une réponse manquante reste ouverte.

## Conduire le cadrage

Consulter la [coordination du pilote](coordination.md) pour retrouver le CADRE principal du projet, le sujet et sa révision. Partir de la [fiche de mission](../WORKFLOW.md#prendre-une-mission) et du dernier acquis vérifié. Le projet peut être suivi hors campagne, avant tout ticket.

1. Évaluer les risques, les inconnues, les dépendances et le volume de contexte. Pour une correction claire, suivre le [parcours court](cadrage-court.md). Regrouper les demandes simples par thème. Voir les [deux exemples](../WORKFLOW.md#choisir-la-profondeur-du-cadrage).
2. Si le besoin est complexe, tracer les sujets et leurs dépendances. Décomposer récursivement la seule branche qui le demande, même tardivement et même pour une seule issue. Garder les repères existants. Un sous-sujet n’impose ni issue ni chat supplémentaire. Distinguer le repère lisible (par exemple 2.1) de l’identifiant technique stable (par exemple `s21`).
3. Instruire sans interruption ce que les sources permettent de résoudre. Si des enquêtes indépendantes le justifient et sont autorisées, confier à chaque spécialiste temporaire une question bornée. CADRE vérifie et intègre les conclusions, preuves et incertitudes. Il reste seul à présenter l’arbitrage du projet.
4. Présenter un seul arbitrage à la fois selon [Décisions et rappels](../WORKFLOW.md#décisions-et-rappels). En cas de report, préserver son repère et poursuivre les sujets indépendants. À chaque transition, rappeler les acquis utiles, situer le sujet dans le plan et annoncer la suite. Relier la synthèse, la progression, les schémas utiles et les sources à la révision du pilote.
5. Présenter le périmètre final avec les critères, le découpage justifié, les dépendances et les effets précis du GO. La validation d’un choix ne permet ni publication ni exécution. Respecter les autorisations déjà accordées.

## Préparer le contrat

- **Données**. Pour chaque donnée, relever la source, le mode d’accès autorisé au runtime, le besoin d’inspection éventuel, la transformation, la destination et la preuve. Pour une interface producteur–consommateur, vérifier les champs, les versions compatibles, l’ordre d’intégration et les cas d’erreur. Une source inaccessible donne lieu à une dépendance explicite.
- **Technique**. Relever les contraintes du projet, les surfaces sensibles et les choix laissés au développeur. Une issue décrit la tâche et la criticité. Le pilote choisit le modèle.
- **Environnements**. Pour chaque scénario, préciser la cible, le rôle et la référence d’accès sans secret, les opérations autorisées, les contrôles attendus et la conduite à tenir en cas d’indisponibilité.
- **Interface**. Si un contrat UI existe, suivre [le cadrage UI](ui-cadrage.md). Rattacher le prototype validé, sa version et les comportements à préserver.

## Découper et valider

Utiliser `templates/MILESTONE.md` pour le résultat commun et `templates/ISSUE-milestone.md` pour chaque delta qui peut être vérifié isolément. Lier les dépendances réelles. Indiquer pour chaque issue les critères observables, la recette requise ou sa dispense motivée, les preuves et les conditions de blocage. Prévoir la revue du résultat intégré et les responsabilités de fusion et de livraison.

Présenter les [décisions et rappels](../WORKFLOW.md#décisions-et-rappels) en premier, puis le périmètre et le découpage. Publier dans l’outil de suivi prévu, uniquement avec le mandat nécessaire. Pour l’intégration Linear, vérifier les identifiants, les liens de dépendance et le projet cible après écriture. Si une documentation est raccordée, consigner les décisions durables dans les destinations autorisées.

## Préparer une campagne

Le contrat précise le résultat, les issues couvertes et exclues, les révisions de départ, les critères de fin, les ressources et les décisions réservées. Conserver la version validée avec le registre. Composer prépare un brouillon. Le lancement est une opération distincte. Pour ajouter une issue couverte à une campagne en cours, utiliser `campagne ajouter` avec le motif et les dépendances. Voir [campagne.md](campagne.md).

## Actualisation · 4.13.0

Suivre [le protocole de mise à jour dans le même fil](actualisation.md) à chaque installation, correctifs compris. Renouveler séparément les chats d’usage. Distinguer une version installée d’une lecture confirmée.

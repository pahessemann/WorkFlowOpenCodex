# Cadrer un résultat vérifiable

Partir du besoin, de `PROJECT.md`, des décisions existantes et d’`ORGANISATION.md`. Identifier le livrable, les utilisateurs concernés, le périmètre et les actions déléguées. Regrouper les questions qui changent réellement le résultat. Une réponse manquante reste ouverte.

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

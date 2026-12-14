# Cadrer une surface UI

Identifier le parcours, la plateforme, les états, l’accessibilité et les comportements à préserver. Si le projet utilise une bibliothèque partagée, lire dans `PROJECT.md` le paquet, le thème, la version adoptée et la documentation correspondante. Vérifier la compatibilité avec la plateforme réelle.

Un agencement complexe peut justifier une maquette de composition ou un [prototype interactif](prototype-editeur.md). Fixer dans l’issue la révision et le résultat à vérifier. Pour une migration, relever les consommateurs et les incompatibilités connues.

En cas de composant manquant, décrire les options existantes et leur limite. Selon les responsabilités et autorisations d’`ORGANISATION.md`, préparer une demande au projet qui maintient la bibliothèque à partir de `templates/ISSUE-composant.md`. Lier les dépendances qui bloquent réellement l’intégration et poursuivre les surfaces indépendantes.

## Choisir une illustration

Écrire le mécanisme à expliquer et ce qui permettra de le comprendre au repos. Par exemple, distinguer les couches qui composent une fenêtre. Orienter PROTO vers Hairline si le geste rend ce mécanisme plus clair. Un formulaire ordinaire ou une tâche de maintenance continue sans illustration.

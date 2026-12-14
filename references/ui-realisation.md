# Assembler ou migrer une interface

Lire dans `PROJECT.md` la plateforme, la bibliothèque et la version prévues. Vérifier le manifeste et le verrouillage des dépendances, puis les exports, styles et options disponibles dans cette version. Comparer l’assemblage à la maquette validée si elle existe. Les données, droits et règles métier restent dans le périmètre du projet consommateur.

Si la bibliothèque ne couvre pas un besoin, consigner le composant recherché et sa limite. Suivre [le parcours de demande](ui-cadrage.md) prévu par le projet. Un changement du produit ou d’un paquet partagé requiert le mandat correspondant.

Pour une migration, vérifier les parcours, données, permissions et états retenus. Pour une montée de version, actualiser la dépendance, son verrouillage et le contrat du projet. Fournir l’aperçu, les versions testées, les contrôles et les écarts. La version déployée se vérifie sur la cible.

## Intégrer une figure retenue

Conserver la figure originale autonome si le projet la prend en charge. Pour une figure du catalogue, ajouter `@lucasmarkes/hairline` avec le gestionnaire et le fichier de verrouillage du seul projet consommateur. Utiliser l’entrée `@lucasmarkes/hairline/react` avec React 18+ ou l’entrée DOM `@lucasmarkes/hairline` et appeler `destroy()` au démontage. Raccorder les couleurs au thème. Placer l’explication et les commandes utiles à portée du clavier et du tactile, y compris au repos.

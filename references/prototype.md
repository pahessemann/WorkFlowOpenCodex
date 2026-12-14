# Prototype UI — `$dev prototype <sujet>`

Créer une référence UI validée avant toute implémentation d'une surface du Design
System. Chat `🎨 PROTO · <projet> · <sujet>` dans `03 Cadrage & prototypes`.

1. Lire la section UI du `PROJECT.md` (thème, paquet, version) et `ui-cadrage.md`.
2. Composer avec les composants réels publiés dans l'éditeur du skill
   (`node scripts/prototype.mjs`, procédure et contrat `spec.json` v1 :
   `prototype-editeur.md`).
3. Vérifier par `node scripts/prototype-check.mjs` ; une révision validée a son
   empreinte.
4. Choix visuels : `pilote.mjs modele choix-visuel <criticite> compact`,
   à partir des captures et d'un résumé, jamais du dépôt brut.
5. Validation par le rôle désigné dans `ORGANISATION.md` ; l'issue de réalisation référence la
   révision, son chemin et son empreinte.

**Chat de travail** : créé par `node <pilote> chat-travail PROTO <projet> <objet> --modele <node <pilote> modele prototype <criticite> <volumetrie>> --consigne-fichier <f>`. Le pilote applique les droits configurés pour le tour. Le mandat et `ORGANISATION.md` bornent les actions permises.

## Essayer une figure Hairline

Quand le cadrage retient une illustration, essayer d’abord une [figure du catalogue](https://hairline.lucasmarkes.com/) sur des données fictives. Pour expliquer les couches d’une fenêtre, essayer `exploded`. Si le catalogue ne couvre pas le besoin, appeler explicitement `$hairline-create` pour une idée originale ou `$hairline-adopt` pour un SVG fourni. Ce dernier s’appuie sur le premier. Une figure originale peut être livrée en HTML autonome. Relier la figure et son explication à la révision du prototype et vérifier sa lecture au repos.

# Capitaliser un bilan après intégration

Cette étape s’applique si `ORGANISATION.md` désigne une documentation et autorise son actualisation. Résoudre la destination du projet dans `PROJECT.md`. Partir du bilan préparé par `$dev finaliser`, de la révision intégrée, des preuves et de la PR correspondante. Une revue sans diff peut référencer les PR déjà intégrées et son SHA de base.

Reprendre seulement les décisions durables, les comportements livrés et les impacts qui changent la documentation existante. Distinguer une version fusionnée d’une version effectivement déployée. Référencer les preuves détaillées dans l’outil de suivi. Rendre la liste des notes modifiées et les points ouverts.

## Intégration optionnelle Obsidian avec Git

`scripts/vault.mjs` suppose un vault dans un checkout Git avec une branche qui suit un distant. Le chemin vient de `vault` dans `poste.local.json` ou de `--vault`. Cette intégration effectue ses modifications sur la branche courante et requiert l’autorisation correspondante.

`node scripts/vault.mjs lire` synchronise le checkout par pull avec rebase. `node scripts/vault.mjs envoyer -m "<message>" <fichiers>` enregistre et pousse les changements. Les chemins relatifs et les références `vault:<chemin>` partent de la racine du vault. Vérifier l’index avant l’enregistrement. En cas de conflit, le script annule le rebase et conserve le commit local. Un échec est rapporté avec son état de reprise.

# Dispositif de recette d'atelier (contrat attendu)

Une installation peut raccorder un service système indépendant pour préparer les environnements de recette à la demande. Le socle n'en fournit pas l'implémentation :
si cette intégration est retenue, fournir le service et le déclarer dans le `poste.local.json` de l’hôte
(`recette.dispositif`). Voici le contrat que les agents attendent.

- **Échange** : `<dispositif>/echange/<application>/{demandes,resultats}`. Une demande est un fichier
  JSON `{"id","action",...}` avec un `id` neuf (minuscules et tirets) ; le résultat apparaît dans
  `resultats/<id>.json`.
- **Actions d'une application** : `preparer`, `construire` (SHA exact présent dans le clone du VPS),
  `semer` (données synthétiques uniquement), `demarrer`, `arreter`, `retirer`, `etat`.
- **Navigateur des agents** : `{"action":"navigateur","port":<p>}` ouvre au navigateur MCP (boucle
  locale) un port d'une plage déclarée par application ; `"ouvrir":false` le referme.
- **Admission** : seules les issues non closes d'une campagne `en_cours` (lues dans
  `.pilote/campagnes/`) sont servies.
- **Santé** : `<dispositif>/echange/<application>/sante.json`, mis à jour périodiquement.
- **Frontend statique** : un serveur de boucle locale, confiné, pour les recettes sans backend.

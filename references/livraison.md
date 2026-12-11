# Livraison sur plan SSH — `$dev livrer <campagne> [--a-blanc]`

Ce chemin s’applique aux campagnes configurées pour la livraison locale. Lire `ORGANISATION.md` pour le canal, les cibles et le rôle qui accorde le mandat. Pour un projet raccordé au service de déploiement, consulter [deploiement.md](deploiement.md).

1. Préparer le paquet et le plan contenant le bloc `json livraison`. Décrire les `cibles` (alias SSH, chemin, espace minimal et contrôle de version), le `paquet` et son SHA-256, `retour_arriere.procedure`, les `etapes` avec leurs retours et la `verification` finale.
2. Après validation du plan exact, `livraison-go <campagne> <plan>` enregistre son empreinte sur l’hôte du registre. Un changement du plan invalide le GO. Un GO sert à une seule livraison réelle.
3. L’exécuteur local demande `hote_livraison: local` et l’option de livraison `chat_local.option: "b"`. Vérifier les accès SSH non interactifs et la présence du paquet. `--a-blanc` contrôle les versions, l’espace, l’empreinte et la procédure de retour avant application.
4. L’exécution suit le plan au premier plan et s’arrête à la première erreur. Relever l’étape atteinte et la procédure de reprise. Le journal et la vérification finale se trouvent dans `livrables/livraison/<date>/`. Un éventuel exécutant distant nécessite son propre dispositif et un mandat explicite.

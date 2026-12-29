# Conduire un travail de la demande à la vérification

## Coordination par projet · 4.12.0

Pour plusieurs cadrages du même projet professionnel, lire [la coordination par projet](projet412.md). Un seul principal arbitre. Les spécialistes gardent leurs fils. Les lectures compatibles avancent ensemble. Avant une opération commune, vérifier le mandat et le droit sur le registre de référence. Un conflit suspend uniquement le travail concerné.

## Dans le fil CADRE

Pour un nouveau travail confié au workflow, CADRE choisit le parcours. Garder les compléments dans le fil courant. Aide, suivi, conversation libre et profil personnel conservent leurs entrées. Le profil de travail actif est la source d'autorité. Ne jamais copier le profil de l'organisation dans un autre environnement.

- Correction locale évidente et autorisée. Vérifier la cible, la différence et le résultat. Répondre en une phrase et donner la ligne d'état. Aucun appel de gestion, autre fil, matrice ou pièce dédiée.
- Demande imprécise. Reformuler l'objectif et les contraintes. Préserver les négations. Vérifier les faits accessibles, demander un seul arbitrage si nécessaire et conserver son repère. Indiquer options, recommandation et portée du GO.
- Sujet complexe. Réévaluer chaque sous-problème séparément. Arrêter la décomposition quand la transmission et le contrôle sont maîtrisés. Distinguer une source actuelle, une hypothèse et une décision. Vérifier la compréhension avec un exemple contraire avant transmission.
- Pour toute action, confronter le mandat aux effets réels, indirects compris. Une capacité technique, un avis ou une réponse de réception ne donnent aucun droit. CADRE arbitre, AUTO coordonne, DEV exécute. Le titulaire garde la responsabilité de la vérification.

Les niveaux N0 à N6 vont du geste direct à la décomposition récursive. Les niveaux A0 à A6 vont de l'observation à l'objectif délégué. Les niveaux Q0 à Q5 vont de la relecture à l'essai de repli sur une composition précise. Ces trois échelles restent indépendantes.

## Utiliser le pilote

Pour les opérations de calcul, appeler `node scripts/pilote.mjs conduite <opération> --json-stdin`. Les données sont des observations structurées par l'agent. Le pilote ne transforme pas le texte de la demande en autorisation. Exemple pour `cadrer` en cas de doute sur la portée.

```json
{"demande":"Préparer la migration sans publication","cible":"jeu de recette","complexe":true,"contraintesConfirmees":true}
```

| Opération | Entrée et usage |
|---|---|
| cadrer | Demande, cible, contraintes, inconnues, sources autorisées et sujets. Retourne la profondeur et le premier manque. |
| transmettre, accuse | Fiche avec destinataires et révisions, puis accusés ordonnés. Conserver les changements pertinents et préparer la relève au point stable. |
| plan | Tâches avec durée, dépendances, lectures, écritures, droits, base et isolement. Hôtes avec modèles qualifiés, charge et réserve. La proposition reste soumise à l'admission réelle. |
| integration | Composition stable et candidats simulés. Refuser toute base périmée ou combinaison non vérifiée. Aucune fusion lancée par cette opération. |
| mandat | Vérifier le geste proposé contre le mandat local de la mission. Les effets externes exigent un accord ciblé. |
| qualite | Confronter les observations aux critères, à la version et à la cible. Une absence de preuve ne vaut jamais réussite. |
| incident, incidents | Diagnostiquer une observation ou regrouper les causes communes par profil. La perte d'un reçu impose de vérifier l'effet avant tout rejeu. |
| fin, etat | Simuler la remise ou lire les obligations d'une campagne. Distinguer disponibilité, contrôle sur chaque cible et clôture. |
| reconcilier, preuves | Sous verrou, reprendre une fin autorisée ou contrôler les preuves arrivées à échéance. |
| reprise | Transférer une mission après arrêt vérifié, autorisation et contrôle du titulaire et de la révision. |
| debut, fin-intervalle | Ouvrir un intervalle local identifié par id, mission et type. Le fermer avec le même id. Arrêter la mesure avant une pause. Une rupture d'horloge rend la durée incertaine. |
| mesure, chronologie | Ajouter une mesure locale sans conversation brute ou calculer les durées d'une mission. |
| export, import | Échanger un lot différentiel avec un pair configuré et conserver le curseur confirmé. Utiliser uniquement le transport autorisé du profil. |

## Activation maîtrisée

Node.js 24 est recommandé pour le journal SQLite intégré. Le répertoire d'état doit être propre au profil. Avec `conduite411.mesures` activé, le pilote note les transitions suivies. Les durées de travail, d'attente et de coordination nécessitent des intervalles réellement observés. Renseigner une durée monotone locale, un identifiant stable et les identifiants des événements parents. Garder les secrets de signature dans l'environnement du service. Le réglage `conduite411.pairs` associe chaque source à un nom de variable distinct. Aucun secret dans le dépôt. Un import signé n'autorise aucune opération de travail.

`$dev stats` correspond à `node scripts/pilote.mjs stats`. ACCUEIL affiche les durées du profil détaillé. Les temps cumulés des agents peuvent excéder la durée calendaire. Les recommandations statistiques restent silencieuses pendant 30 jours. Comparer les échantillons de même contexte et présenter la confiance. Ne modifier aucun droit ou coefficient sur la seule foi d'un score.

Sur une mission suivie, conserver les mandats dans la configuration de confiance `conduite411.mandats`, avec identifiant, source, responsable, profil, cible, révision, version, échéance et liste positive des effets permis. Le dossier de campagne peut porter un plan `plan411` et un contrat de fin `fin411` reliés au mandat. Les anciennes campagnes gardent la clôture explicite. Pour la clôture automatique, exiger un contrat, la permission de clore, la révision courante, le responsable unique et la preuve de chaque obligation. Une campagne en pause reste en pause.

## Contrôle, reprise et remise

Conserver la matrice minimale expurgée des tâches suivies quand les preuves sont activées ou que le contrat de fin le demande. Le pilote vérifie et déduplique les pièces dans l'état du profil. Relire à la clôture puis à J+7. Respecter les seuils de capacité de 70, 85 et 95 %. Une copie sur un même support ne suffit pas à démontrer l'indépendance. Conserver les originaux si la copie requise manque. Ne supprimer aucune preuve sur la seule base de son âge.

Au troisième échec métier, transmettre le diagnostic à CADRE et suspendre les nouveaux essais. Utiliser le même identifiant de retour avec `essai --retour` après coupure. Deux récupérations de transport infructueuses appellent le responsable. Une attente humaine ou un calcul en cours ne justifient aucune relance. Les seuils de 10, 20 et 30 minutes déclenchent un examen. Avant reprise, vérifier l'arrêt effectif, le propriétaire, les effets et l'autorisation.

Après la dernière obligation, réconcilier la fin dans le cycle courant. Si une mise en service exige un GO, présenter version, résultats, réserves, cibles, conditions d'arrêt et retour arrière. Vérifier la version servie et le comportement essentiel. Préserver les preuves, les travaux voisins et les fils actifs. En cas de défaut ultérieur, relier la correction à la version d'origine sans effacer le constat initial.

## Qualification et repli

Jouer les tests Node et le catalogue d'évaluations avec une configuration et un état temporaires. Vérifier séparément les transports, les connecteurs autorisés et les supports physiques avant de les activer. Pour revenir en arrière, suspendre les actions automatiques, rapprocher les effets déjà produits, reprendre le socle précédent au point stable et conserver l'état et les preuves. Aucun déploiement implicite.

## Relier une mission au pilote

Avant validation du contrat, le responsable renseigne la politique locale de confiance. Exemple de forme minimale pour une campagne fictive dont la révision autorise l'exécution et la clôture après recette. L'échéance initiale à zéro rend volontairement cet exemple inactif. Utiliser une échéance autorisée en millisecondes depuis l'époque Unix et un identifiant unique pour chaque mandat.

```json
{
  "conduite411": {
    "mesures": true,
    "preuves": true,
    "mandats": {
      "demo": {
        "id": "accord-1", "profil": "courant", "source": "cadre",
        "revision": 1, "responsable": "auto", "cible": "demo",
        "version": "revision-verifiee", "expire": 0, "permissions": ["realiser", "clore"]
      }
    },
    "missions": {
      "demo": {"fin": {"automatique": true, "transversal": false}}
    }
  }
}
```

Le champ transversal à faux maintient l'attente de recette commune. Renseigner sous la mission un constat de même version et révision avec le résultat réel. Ajouter les cibles attendues dans fin pour une mise en service. Les critères de qualité renforcés se définissent par identifiant de tâche sous qualite. Le plan optionnel utilise les capacités locales de conduite411.hotes. Pour une reprise après trois échecs, consigner sous reprises le diagnostic, la méthode précédente, la nouvelle méthode et la décision à usage unique du titulaire. Le pilote conserve le nombre d'essais de chaque cycle.

## Volume de données

Pour dissocier les nouvelles mesures et preuves du registre, définir dans la configuration privée de l'hôte `conduite411.stockage` avec `racine` (répertoire absolu existant, privé, sans redirection) et `profil` (identifiant du profil actif, ou `courant` en mode historique). Le pilote isole les données du profil dans un sous-répertoire. Si la destination manque ou change de profil, le pilote refuse les écritures concernées. Définir cette destination avant la première mesure. Un changement ultérieur exige de transférer et relire les preuves existantes avant la bascule. En l'absence de ce réglage, les versions compatibles conservent le répertoire d'état initial.

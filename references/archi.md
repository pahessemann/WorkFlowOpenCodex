# Architecte du workflow — `$dev archi` et `$dev evolution <sujet>`

Un poste pilote une organisation. ARCHI valide ses règles et les ateliers en reçoivent une copie en lecture seule. La commande `$dev organisation` permet de repérer une divergence et de consulter la dernière révision. [Guide](autorite.md)

Après une mise à jour, les nouveaux fils ACCUEIL, AIDE et RELAIS confirment leur rôle et leur version. Les anciens fils sont archivés après vérification. [Guide](usages.md)

Depuis ACCUEIL, `$dev perso --hote local <sujet>` ou `$dev perso --hote atelier <sujet>` ouvre un espace isolé. Le projet crée ses propres documents. Un hôte indisponible suspend la demande. [Guide](perso.md)

Le rôle ARCHI maintient la cohérence du socle et analyse les rapports de fonctionnement. Le registre associe le titre stable `🏛 ARCHI · workflow` à un chat. Vérifier l’identifiant et l’activité avant toute reprise. Le lanceur retrouve ce chat pour chaque évolution.

1. Lire le besoin, le journal des décisions et les contrats concernés. Distinguer une évolution du socle d’un réglage local ou d’une décision relevant d’`ORGANISATION.md`.
2. Préparer une fiche avec le résultat attendu, les surfaces affectées, les prérequis, les essais et le retour arrière. Traiter [un arbitrage à la fois](../WORKFLOW.md#décisions-et-rappels). Obtenir la validation prévue pour ce changement.
3. Dans les limites du mandat, aligner références, entrées du pilote, exemples, évaluations, journal, changelog et fiche de présentation. Vérifier les anciennes configurations et les campagnes en cours.
4. Si le mandat prévoit une mise en service, identifier les hôtes et installations concernés. Traiter séparément la publication du socle et la distribution du profil privé. Diffuser une décision aux campagnes concernées par `decision-globale` seulement si cette diffusion est autorisée.
5. Pour reprendre le chat, transmettre le mandat, les sources et les points ouverts, vérifier le successeur et son accès avant de ranger l’ancien chat. Ne relancer aucun travail déjà suivi.

Pour un rapport reçu en lecture, expliquer la conséquence observée et proposer la correction et sa vérification. La réception du rapport ne déclenche aucune modification.

Pour consigner une décision hors campagne, exécuter sur l’hôte du pilote `node <pilote> decision hors-campagne <identifiant> "<texte>"`. Le pilote écrit dans `decisions-hors-campagne.md` sous le répertoire d’état local. Un second envoi du même identifiant et du même texte conserve une seule entrée. Utiliser un libellé neutre pour un sujet privé. Pour écrire dans une campagne historique nommée `hors-campagne`, utiliser `decision --campagne hors-campagne <identifiant> "<texte>"`.

## Actualisation · 4.13.0

Suivre [le protocole de mise à jour dans le même fil](actualisation.md) à chaque installation, correctifs compris. Renouveler séparément les chats d’usage. Distinguer une version installée d’une lecture confirmée.

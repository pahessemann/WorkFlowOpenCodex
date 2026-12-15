# Reprendre un chat avec `$dev clear`

La commande s’exécute dans le chat à transférer. Le registre conserve le rôle, la campagne et l’identité du chat responsable. Garder l’historique accessible.

1. Relever l’identifiant réel du chat, son hôte, son rôle, le projet, le titre, le modèle, le dossier et le répertoire de travail. Comparer ces informations au registre du pilote. En cas d’ambiguïté, garder le chat courant et préciser quelle identité reste à vérifier.
2. Transmettre dans la fiche les choix actés et, pour chaque décision ouverte, le numéro, les options exactes, leurs effets, le conseil motivé et la portée du GO restant. À la prochaine demande, appliquer [Décisions et rappels](../WORKFLOW.md#décisions-et-rappels). Préparer une fiche compacte avec le mandat, les décisions, le résultat acquis, les preuves, le blocage éventuel et la prochaine action. Transmettre uniquement les informations autorisées. Le nouveau chat attend la confirmation du transfert.
3. Sur l’hôte équipé de l’app-server, utiliser `pilote.mjs clear creer <ancien> --fiche-stdin`. Sur le poste, créer le remplaçant avec l’application, vérifier que la fiche lui est parvenue puis jouer `pilote.mjs clear preparer <ancien> <nouveau>`.
4. Sur l’hôte qui tient le registre, jouer `pilote.mjs clear rattacher <ancien> <nouveau>`. Vérifier les références de campagne et l’unicité des rôles. Pour le rôle technique AIDE, vérifier le canal et son identifiant afin de retrouver séparément 🏠 ACCUEIL et ❓ AIDE. Le remplaçant reçoit le suivi et les relances de l’ancien sont désactivées.
5. Ranger et archiver l’ancien chat dans l’application. Après confirmation, jouer `pilote.mjs clear archiver <ancien> <nouveau>`, puis indiquer au nouveau chat qu’il peut poursuivre.

Si le transfert est interrompu, conserver les deux chats. Examiner le registre avant toute relance. La commande `pilote.mjs clear recuperer` permet de reprendre les transferts interrompus dont les registres sont restés compatibles. En cas de conflit, conserver les données et le signaler à la personne habilitée.

## Chat privé

Vérifier l’identifiant du chat source dans le suivi du pilote. Le titre seul ne prouve pas son rattachement. Pour une source privée, préparer le remplaçant depuis cet identifiant avec `clear creer` ou `clear preparer`. Le pilote transmet le mode privé, le rôle et le modèle. Sur le poste, donner au nouveau chat le titre neutre du registre et lui transmettre directement la fiche. Sur l’hôte d’exécution, le pilote lit le répertoire de travail dans l’application et place la fiche dans le premier message.

`clear rattacher` vérifie que le remplaçant privé a été préparé pour cette source. Les deux identifiants restent visibles dans le journal technique du relais. Le réveil du remplaçant reprend après confirmation de l’archivage de l’ancien chat. La fiche et les messages du chat restent à l’écart du registre et du journal du relais.

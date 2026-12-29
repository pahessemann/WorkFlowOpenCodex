# Équipes DEV · 4.14.0

## Contrat et portée

Ces règles s’appliquent après adoption au point stable, en campagne et en développement autonome du profil professionnel. Les profils personnels et les fils libres restent séparés. Une question reste directe. CADRE lit le code, précise la demande, choisit le niveau de risque et vérifie le résultat fonctionnel. Pour toute modification applicative, il confie le besoin à un fil DEV dédié. Le DEV coordonne, délègue le code et les correctifs, examine les preuves et intègre. Les outils de l’hôte doivent fournir la lecture seule aux responsables et isoler le répertoire de travail de chaque exécutant. Une consigne seule ne confine pas un interpréteur de commandes.

| Risque | Agents simultanés | Profondeur | Contrôles en plus de la livraison, de DEV et de CADRE |
|---|---:|---:|---|
| trivial | 1 | 1 | Correction et autocontrôle ciblé par le même exécutant |
| standard | 3 | 1 | Testeur et relecteur indépendants |
| complexe | 6 | 2 | Idem, régression et reprise définies dans les critères |
| critique | 10 | 3 | Contre-expertise distincte, sécurité et retour arrière |

Les droits vont de S0 observation à S1 modifications bornées, S2 choix locaux et demande d’avis, S3 coordination d’un sous-problème. Seul S3 peut attribuer au niveau suivant. Aucune élévation de droits. Un S3 coordinateur réserve son domaine sans en prendre l’écriture. Si la délégation imbriquée manque, le DEV distribue directement. Respecter les quotas et le plafond commun aux équipes. Une ligne sensible reste sensible.

## Déroulement

Utiliser `node scripts/pilote.mjs equipe <opération> --json-stdin` depuis le fil concerné. Le pilote lit CODEX_THREAD_ID, le registre du profil et les archives du même hôte. Ne jamais substituer une identité. Chaque entrée contient mission et revision. Une lecture et un accusé sont deux opérations distinctes.

1. CADRE appelle `ouvrir` avec dev, objectif, risque, criteres (textes vérifiables), perimetre (chemins relatifs), contraintes et references versionnées. Exemple de mission courte.
   ```json
   {"mission":"DEV-123","revision":"rev1","dev":"<fil DEV enregistré>","objectif":"Corriger le libellé","risque":"trivial","criteres":["Libellé conforme"],"perimetre":["src/vue.ts"]}
   ```
2. DEV appelle `preparer` avec specialite, disponibles (identifiants reconnus par les outils), volume et urgence. Lire la proposition, réduire tout contexte trop volumineux et vérifier les capacités réelles avant ouverture. Démarrer le spécialiste en attente. Appeler `attribuer` avec les mêmes informations, agent (fil obtenu), objectif, autonomie (0 à 3), ecriture et perimetre. Un parent S3 joint son attribution courante. Une course d’admission ou un modèle absent impose de différer le travail. Ne pas remplacer un modèle en pleine exécution.
3. Le connecteur de confiance constate séparément le fil, le parent, le modèle et le tour réels. L’agent lit `fiche`, vérifie l’objectif, puis appelle `recevoir` avec generation, modele et tour. Un observateur S0 sans confirmation de modèle dispose de `presence` avec generation pour la messagerie seule. Sa présence ne valide aucune délégation de réalisation.
4. Avant toute modification, vérifier `geste` avec effet `modifier`, chemins et indirects (liste de couples effet et chemin, vide si aucun). Une décision positive concerne ce geste seulement. L’exécuteur vérifie les chemins réels et conserve l’exclusivité. Ne lancer aucune commande indirecte non qualifiée. Une fiche bloquée interdit la livraison. L’auteur appelle `livrer` avec generation et reference du travail puis `statut` avec etat `termine` et stable à vrai, après contrôle. Préserver la copie de travail.
5. Le DEV utilise `integrer` avec nouvelle (révision exacte) et stable à vrai lorsque la composition change. Les anciennes preuves restent dans l’historique. Faire vérifier la révision intégrée. Pour chaque critère, le banc inscrit les résultats dans l’ordre réel, échecs compris. Le contrôleur dépose `preuve` avec critere, role (testeur, relecteur, contre-expert, dev, cadre) et execution (empreinte du reçu). Lire `etat` et appeler `clore` depuis DEV quand toutes les obligations sont satisfaites. Une clôture de campagne reste soumise aux contrôles antérieurs.

## Dialogue, relève et consultation

- Utiliser `message` avec id unique, destinataire, genre et texte court. Genres disponibles : info, question, reponse, dependance, arbitrage et decision. Lire `boite`, puis `accuse` avec id. Répondre avec enReponseA. Le pilote vérifie le destinataire, les références et les cycles. DEV arbitre les interfaces. Les décisions fonctionnelles remontent à CADRE. Entre équipes, passer par les responsables et la coordination de projet.
- Partager uniquement des observations expurgées via `memoire` avec id, texte, destinataires et references. DEV peut `invalider` ou renouveler une `reference` par id, version et texte. Les budgets de fiche sont des approximations en octets UTF-8. Les obligations priment. Utiliser `saturation` avec utilise, capacite, fiable. Consolider à 50 %, préparer à 70 %, organiser la relève à 85 %, prioritaire à 95 %. Sans mesure fiable, utiliser les jalons.
- Une attente conserve sa réservation. Au point stable, `statut` permet la veille. Examiner sa pertinence après 10 ou 30 minutes selon le risque, ou au jalon critique. `reactiver` exige une nouvelle confirmation. Pour un exécutant arrêté, `liberer` exige agent, attribution, arretVerifie, effetsVerifies et constat. Aucune reprise sur simple silence.
- `incident` reçoit id et genre (calcul, silence, attente, transport, metier, arret). Après deux récupérations de transport infructueuses, trois échecs métier ou un arrêt, suspendre. CADRE vérifie les effets et le titulaire avant `reconcilier` ou prépare `transfert` avec ancien, nouveau, arretVerifie, effetsVerifies, autorisation et constat. Le successeur prend connaissance du dossier et confirme par `reprendre` avec jeton, compris et, après trois échecs, nouvelleMethode. Seul un titulaire peut poursuivre. Rapprocher les preuves non importées et renouveler les accusés des descendants avant tout geste.
- `$dev point` préserve les rubriques existantes. `$dev point equipes` et `$dev point DEV-123 --detail` développent les équipes. Filtres alertes, delegation, modeles et ressources. Le tableau utilise la même projection. Un relevé partiel reste indiqué.

## Conditions d’activation

L’état local du profil contient equipes414.json. Réserver la configuration equipes414 à l’autorité du poste. Paramètres possibles : places, quota, memoireLibreMo, charge, historique par spécialité et risque, adoptions par mission, obligatoire et recus. Le mode obligatoire exige une équipe pour chaque clôture professionnelle. L’activer uniquement après qualification du raccordement et au point stable. Les adoptions lient dev, cadre, projet, revision, perimetre et stable à la décision existante. Respecter la période d’observation silencieuse avant de promouvoir un historique supervisé.

Le répertoire absolu recus du contrôleur doit rester extérieur aux copies de travail, accessible en lecture seule aux agents. Le contrôleur utilise les fonctions de scripts/observations414.mjs avec ses propres observations et son verrou. Ne pas alimenter ces fonctions depuis la déclaration d’un exécutant. Vérifier l’identité d’exécution, le modèle réellement utilisé et les restrictions de chaque hôte avant mise en service. Si le connecteur, la preuve ou l’isolation manquent, suspendre le geste. Le pilote n’installe aucun service et ne modifie aucun droit système.

Retour arrière au point stable : suspendre les nouvelles affectations, préserver l’état, les copies de travail et les reçus, rapprocher les effets, restaurer le socle antérieur et vérifier les titulaires avant reprise.

## Raccordement du contrôleur

Le module scripts/controleur414.mjs est chargé uniquement par le processus de confiance du profil. Les sessions CADRE et DEV conservent une permission de lecture seule. La fonction verifierSession vérifie le contexte de travail, la politique, le modèle et la permission retournés par le serveur. Dans une copie de travail exclusive, protéger les fichiers et les reçus indépendamment des instructions du modèle. En cas d’écart, suspendre toute opération.

1. Lire le résultat natif du tour DEV et la création du sous-agent. Vérifier la concordance entre l’appel de création terminé, le parent, le modèle choisi et les métadonnées indépendantes de thread/read. Le contrôleur ne prend aucun identifiant dans une réponse libre. Garder les événements en mémoire pour les fils éphémères, qui ne disposent pas d’un historique persistant à relire.
2. Envoyer la fiche d’attribution et attendre une réponse exacte RECU- suivie de l’identifiant d’attribution. Appeler raccorderControleur puis confirmer avec les événements du transport privé. Un tour incomplet ou sans le bon identifiant interdit tout effet.
3. Recueillir la proposition de l’exécutant sur un tour distinct. Pour un fichier texte existant, livrer valide le geste sous verrou puis appelle modifierTexte414 sur le chemin, la base et la destination de récupération fixés par le contrôleur. Vérifier le fichier relu. Conserver l’ancienne valeur. Ce mode refuse les liens et ne donne aucun interpréteur de commandes au modèle. Une écriture complexe requiert son propre exécutant isolé et un contrôle équivalent. Un reçu manquant après écriture exige le rapprochement des effets avant toute nouvelle tentative.
4. Après intégration, demander au DEV puis au CADRE de vérifier la version relue et ses critères. Le contrôleur vérifie indépendamment le résultat réel et appelle controle à chaque retour. La réponse attendue est VALIDE- suivie de la révision. Conserver les échecs. Un désaccord interdit la clôture.

La recette automatisée se déroule dans des fils éphémères chargés par un serveur en transport privé avec le catalogue du profil courant. Elle ne modifie ni les paramètres permanents ni les registres de travail. Ne pas interpréter l’indisponibilité d’un interpréteur comme un refus système. Contrôler séparément que la lecture fonctionne et que l’ouverture en écriture échoue au niveau du système, directement et dans un sous-processus. Une recette réussie ne valide pas les droits de tous les dépôts applicatifs.

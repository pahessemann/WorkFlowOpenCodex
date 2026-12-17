# Répéter la migration 4.5.1 vers 4.6.0

Le module traite un seul banc jetable par appel. Préparer un dossier neuf par hôte et par profil, hors de toute installation, découverte automatique, purge ou synchronisation. Les deux copies de code sont lues comme des fichiers. Le module ne lance aucun pilote et ne modifie aucun registre actif.

## Entrées du banc

```text
banc/
  .banc-460.json
  source/
    code/                 copie du code 4.5.1
    config.json
    etat/registre.json
  candidat/
    code/                 copie du code 4.6.0
```

Le marqueur `.banc-460.json` doit être présent avant l'essai.

```json
{"jetable":true,"hote":"local","profil_id":"demo","version_pair":"4.6.0"}
```

Utiliser `atelier` pour l'autre hôte. Le répétiteur renseigne `version_pair` à partir de la version prévue sur l'autre banc. Ce contrôle est déclaratif. Il ne contacte aucune machine.

Chaque copie du code contient `SKILL.md` et `scripts/pilote.mjs` avec une unique déclaration `export const VERSION`. La version du titre principal, si présente, doit correspondre. Copier uniquement les sources approuvées, sans métadonnées Git, dépendances, secrets, données de profil ni état. Les liens symboliques, jonctions, fichiers à liens physiques multiples, noms ambigus et fichiers privés connus sont refusés. Les contrôles de noms ne permettent pas de reconnaître un secret arbitraire dans une source. Limites de 64 Mio par fichier et 128 Mio par arbre de code.

Exemple de `source/config.json` synthétique, conservé octet pour octet. Cette pièce sert à comparer les particularités de chaque hôte. Ne pas l'utiliser comme configuration de lancement.

```json
{"synthetique":true,"hote":"local","profil_id":"demo","etat":"etat","modeles":{},"projets":{}}
```

Exemple de `source/etat/registre.json`, seul fichier de cet état.

```json
{
  "synthetique": true, "hote": "local", "profil_id": "demo", "revision": 1, "reveils": 0,
  "campagnes": [{"id":"a","issues":[{"id":"i1","statut":"close"}]}],
  "missions": [{"id":"m1","campagne":"a","mandat":1,"revision":1,"proprietaire":"a","statut":"terminee"}],
  "rattachements": [{"chat":"c1","mission":"m1"}]
}
```

Les trois tableaux peuvent être vides. Les identifiants doivent être uniques dans leur collection. Chaque rattachement vise une mission existante. Une campagne peut rester ouverte au point stable. Une issue en `preflight`, `en_cours`, `execution`, `revue` ou `recette`, une mission hors état stable ou un réveil actif diffèrent la migration. Toute contradiction d'hôte ou de profil bloque le banc concerné. Ne jamais réunir deux registres pour résoudre une ambiguïté.

## Appeler le module

```js
import { migration460 } from './scripts/migration460.mjs';

const simulation = migration460(banc, 'simuler');
if (!simulation.ok) throw Error(simulation.statut);
const installation = migration460(banc, 'migrer');
if (!installation.ok) throw Error(installation.statut);
const controle = migration460(banc, 'verifier');
if (!controle.ok) throw Error(controle.statut);
// Exécuter séparément les suites sur installation.code, puis injecter le témoin.
const retour = migration460(banc, 'rollback');
if (!retour.ok) throw Error(retour.statut);
```

`banc` est un chemin absolu. Les appels synchrones renvoient `ok`, `statut`, `hote`, `profil_id`, `empreintes`, `comptages` et `reveils: 0`. Sur succès, `version`, `code`, `config` et `etat` désignent la copie concernée. La simulation rend les chemins sources sans écrire. Les statuts `differe` et `incompatible` renvoient `ok: false` et `suspendu: true`. Une entrée illisible, une ambiguïté ou une divergence lève une erreur de code 2.

1. Simuler sur les deux bancs. Exiger deux réponses favorables et comparer les versions et empreintes attendues avant de migrer. Sérialiser les appels sans autre écrivain.
2. La migration publie sous `migration/` le plan, la sauvegarde et l'installation dans des dossiers distincts. Le registre candidat reçoit la version et les rattachements explicites au profil. Les identifiants, propriétaires, mandats et révisions sont conservés. Comparer les compteurs et les empreintes SHA-256 après chaque rejeu. Ne pas modifier les entrées. Pour des suites qui écrivent dans le code, utiliser une copie de travail supplémentaire.
3. Pour T45, créer dans `installation.etat` le fichier facultatif `evenements.json` contenant par exemple `[{"id":"e1","profil_id":"demo","hote":"local","revision":2}]`. Ne pas modifier le registre. Le journal est un témoin de réconciliation, sans exécution ni rejeu des opérations décrites.
4. Le retour relit la sauvegarde vérifiée et construit `migration/retour/`. Le code, la configuration et le registre doivent correspondre à la source. `retour.reconciliation` donne le chemin du journal isolé, `retour.evenements` son nombre d'entrées. L'installation candidate, ses événements et la sauvegarde restent sur place. Une modification ultérieure du journal impose une réconciliation séparée.
5. `verifier` contrôle les copies et renvoie le dernier état complet. Le retour est rejouable. Pour recommencer après un retour, créer un autre banc.

## Interruption et limites

Lancer `node --test scripts/migration460.test.mjs` avec un dossier temporaire dédié. Le troisième argument facultatif `{ interrompreApres: 'installation-copie' }` injecte une coupure avant publication. Les valeurs sont `plan`, `sauvegarde`, `installation`, `retour`, chacune avec le suffixe `-copie` avant vérification ou sans suffixe après renommage. Relancer la même action sans injection. Les préparations incomplètes restent isolées et chaque étape publiée est relue. Aucun fichier du banc n'est supprimé par le module.

Le banc requiert un système de fichiers local privé et un seul écrivain. Les empreintes détectent les divergences par rapport aux entrées et au plan conservés. Elles ne protègent pas contre une falsification coordonnée de tous les témoins. Cette répétition ne remplace ni une vérification des droits réels, ni la preuve d'arrêt des agents, ni une migration des installations actives.

## Import hors ligne au format natif 4.5.1

Le mode natif utilise les mêmes actions et les mêmes dossiers de code. Il est réservé aux fichiers synthétiques produits sur le banc. Laisser le marqueur historique inchangé pour les simulations à registre unique. Pour une répétition native, indiquer dans `.banc-460.json` les champs suivants.

```json
{"jetable":true,"synthetique":true,"format_etat":"natif-4.5.1","reveils":0,"hote":"atelier","profil_id":"demo","version_pair":"4.6.0"}
```

Conserver le témoin `source/config.json` décrit plus haut. Remplacer le registre unique par un arbre `source/etat/`. Seul `chats.json` est obligatoire. Voici les chemins acceptés.

| Fichier sous l'état | Traitement |
| --- | --- |
| `chats.json` | Objet indexé par identifiant de chat. Conserver les entrées explicitement suivies et les anciennes inscriptions reconnues par le pilote. Écarter les autres du candidat. |
| `aide.json`, `assistance.json` | Vérifier les identifiants distincts des canaux accueil et aide. |
| `campagnes/<id>.json` | Vérifier le nom, le mode, le projet, les rôles, la voie de recette, les issues directes et celles des jalons, les cadreurs et les statuts. Conserver les mandats. |
| `campagnes/<nom>.json` de preuve | Conserver les matrices avec `issue` et `criteres`, sans les compter comme campagnes. |
| `coordination/<dossier>/registre.json` et `vues/*.md` | Vérifier le schéma 1, les rôles, les missions, les révisions de décisions, les demandes et leurs responsables. Conserver les accusés, les historiques et les vues. |
| `liaisons-coordination.json`, `clear/relais.json` | Vérifier les références locales et suivre les remplacements confirmés. Un transfert en cours suspend la migration. |
| `tableau-actions.jsonl`, `campagnes/<id>.decisions.md`, `decisions-hors-campagne.md` | Conserver le contenu initial et contrôler les ajouts ultérieurs. |

Le test `natif()` de `migration460.test.mjs` montre les deux hôtes synthétiques et produit un dossier avec le rédacteur de coordination. Les références aux chemins de travail ou aux preuves restent des données. Aucune cible externe n'est ouverte.

### Contrôler les sorties

- `installation.etat` garde les formats natifs. Les chats suivis, campagnes et dossiers reçoivent le profil du banc. Les chats hors suivi subsistent dans la sauvegarde et le retour. Leurs identifiants ne figurent pas dans le routage candidat.
- `installation.index` donne le chemin de `profils.index.json`. Le profil y est inactif, confidentiel et sans sélection par défaut. Les clés des fils sont les empreintes SHA-256 des identifiants. Le module ne crée aucun compte et n'accorde aucun droit.
- `installation.protection` donne le chemin de `protection.json`. Comparer les empreintes des permanents, responsables de campagne active, cadreurs, titulaires des rôles encore sollicités et remplaçants avec celles attendues. Ce fichier constitue une preuve de répétition. Les protections opérationnelles restent portées par les registres natifs.
- `comptages` donne notamment les chats suivis et écartés, rattachements, protections, campagnes, issues, dossiers, missions et messages. Les empreintes couvrent les chemins, les dossiers vides et les octets. L'état original restauré doit être identique à sa sauvegarde.

Après migration, les journaux acceptent uniquement des lignes complètes ajoutées en fin de fichier. Le retour conserve chaque ajout dans `retour.reconciliation`, en plus des événements synthétiques habituels. Une entrée par journal indique le fichier relatif, la position initiale, l'empreinte et les octets en base64. Les écritures restent sur le candidat. Une modification de registre, une troncature ou un journal incomplet interdit le retour automatique.

### Limites du banc natif

Un seul profil par banc. Un autre hôte décrit dans un registre de coordination requiert un rapprochement séparé. Les acteurs distants non vérifiables, schémas inconnus, fichiers non prévus, liens, verrous, références ambiguës et contradictions de profil bloquent l'import. Un réveil déclaré actif, une exécution en cours ou une transmission en vol diffèrent la migration. La déclaration des réveils est fournie par le banc. Elle ne prouve aucun arrêt réel. Limites de 8 Mio par fichier natif et de 16 Mio par arbre d'état. Ce banc ne doit recevoir aucune donnée réelle.

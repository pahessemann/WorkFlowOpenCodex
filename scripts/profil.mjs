import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('../', import.meta.url));
export const lectureProfil = `Lis WORKFLOW.md et ORGANISATION.md du seul profil sélectionné par scripts/organisation.mjs lire dans le contexte vérifié du fil. Utilise le skill installé sur cet hôte (« ${racine} »). Pour une campagne en cours, adopte les nouvelles règles au prochain point stable, quand aucune issue n’est en preflight, en_cours, revue ou recette. Respecte le mandat, les restrictions du rôle et les validations en vigueur. Si une règle manque, est inaccessible ou contradictoire, suspends l’action concernée. Pour toute décision, applique « Décisions et rappels » de WORKFLOW.md. À chaque relance, redonne les acquis utiles, un seul arbitrage à la fois en conservant les numéros stables, toutes les options et leurs effets, ton conseil motivé, la portée du GO distinct et une réponse courte avant les détails techniques. Pour un arrêt humain en campagne, joins ce rappel à --rappel et garde le geste bref dans --quoi. Garde les détails privés dans le chat. Pour un cadrage complexe, une mission ou un relais, lis references/coordination.md. CADRE tient le plan et les décisions. AUTO distribue les missions. Utilise le pilote pour enregistrer le dossier, suivre les demandes jusqu’à intégration et vérifier la fiche avant chaque action importante. Transmets cette consigne à chaque chat et sous-agent délégué.`;

export function avecProfil(texte) {
  return texte.includes(lectureProfil) ? texte : texte + '\n\n' + lectureProfil;
}

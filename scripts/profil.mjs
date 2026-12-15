import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('../', import.meta.url));
export const lectureProfil = `Lis WORKFLOW.md et ORGANISATION.md à la racine du skill installé sur cet hôte (« ${racine} »). Pour une campagne en cours, adopte les nouvelles règles au prochain point stable, quand aucune issue n’est en preflight, en_cours, revue ou recette. Respecte le mandat, les restrictions du rôle et les validations en vigueur. Si une règle manque, est inaccessible ou contradictoire, suspends l’action concernée. Pour toute décision, applique « Décisions et rappels » de WORKFLOW.md. À chaque relance, redonne les acquis utiles, les questions ouvertes avec leurs numéros stables, toutes les options et leurs effets, ton conseil motivé, la portée du GO distinct et une réponse courte avant les détails techniques. Pour un arrêt humain en campagne, joins ce rappel à --rappel et garde le geste bref dans --quoi. Garde les détails privés dans le chat. Transmets cette consigne à chaque chat et sous-agent délégué.`;

export function avecProfil(texte) {
  return texte.includes(lectureProfil) ? texte : texte + '\n\n' + lectureProfil;
}

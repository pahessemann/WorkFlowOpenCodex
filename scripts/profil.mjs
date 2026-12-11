import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('../', import.meta.url));
export const lectureProfil = `Lis WORKFLOW.md et ORGANISATION.md à la racine du skill installé sur cet hôte (« ${racine} »). Pour une campagne en cours, adopte les nouvelles règles au prochain point stable, quand aucune issue n’est en preflight, en_cours, revue ou recette. Respecte le mandat, les restrictions du rôle et les validations en vigueur. Si une règle manque, est inaccessible ou contradictoire, suspends l’action concernée. Transmets cette consigne à chaque chat et sous-agent délégué.`;

export function avecProfil(texte) {
  return texte.includes(lectureProfil) ? texte : texte + '\n\n' + lectureProfil;
}

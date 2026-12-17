import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { identifiant, modifier, profil, proteger, registre, verifier } from './ateliers-etat.mjs';
import { actives, autoriser, identite, resoudre, sonder, verifierAtelier, versionValide, vue } from './ateliers-controles.mjs';
import { cible, demander, relier, revoquerLocalement } from './transport-ateliers.mjs';
import { listeAteliers } from './ateliers-admission.mjs';
export { listeAteliers, reserverAtelier, libererAtelier, destinationAtelier } from './ateliers-admission.mjs';

const types = ['poste', 'existante', 'vm', 'distant'];
function diagnostic(cfg) {
  const r = registre(cfg);
  const c = cfg.ateliers_config;
  const chemins = types.map(type => {
    const candidats = Object.keys(c?.inventaire ?? {}).filter(id => {
      try {
        const p = cible(cfg, id);
        return p.type === type && !r.ateliers.some(a => a.id === id && a.etat === 'retire');
      } catch { return false; }
    });
    return { type, candidats, disponible: candidats.length > 0 };
  });
  return { systeme: os.platform(), processeurs: os.availableParallelism(), memoire: os.totalmem(),
    alias_historique: !!cfg.ssh?.atelier, existants: listeAteliers(cfg).map(a => a.id), chemins };
}

function assistant(cfg, action, nom, entree) {
  const bilan = diagnostic(cfg);
  const choix = entree.choix;
  verifier(!choix || [...types, 'conseil'].includes(choix), 'Choix inconnu');
  verifier(!nom || !entree.id || nom === entree.id, 'Cible contradictoire');
  const id = (nom ?? entree.id) === undefined ? undefined : resoudre(cfg, nom ?? entree.id);
  if (!id || entree.go !== true) {
    const chemin = bilan.chemins.find(v => v.type === choix);
    const conseil = bilan.existants[0] ?? bilan.chemins.find(v => v.type === 'existante')?.candidats[0]
      ?? bilan.chemins.find(v => v.disponible)?.candidats[0];
    const question = !choix && !id ? 'Quel environnement utiliser ?'
      : chemin && !chemin.disponible ? 'Environnement indisponible. Quel accès faut-il préparer ?'
      : !id ? 'Quel identifiant autorisé vérifier ?' : 'Confirmer le contrôle et l’admission de cette cible ?';
    return { action: 'assistant', diagnostic: bilan, conseil, question, id,
      prerequis: ['profil isolé', 'identités approuvées', 'accès direct', 'version compatible', 'tâche témoin'],
      provisionnement: false };
  }
  verifier(!entree.creation && !entree.payant && !entree.sensible, 'Provisionnement hors périmètre');
  return modifier(cfg, r => {
    autoriser(cfg, action, { id });
    const p = cible(cfg, id);
    verifier(types.includes(p.type) && (!choix || choix === 'conseil' || choix === p.type), 'Type incompatible');
    const ancien = r.ateliers.find(a => a.id === id);
    if (ancien) {
      verifierAtelier(cfg, ancien);
      return { ...vue(r, ancien), nouvelle: false, temoin: ancien.temoin };
    }
    if (!r.ateliers.length && cfg.ssh?.atelier) {
      verifier(cfg.ssh.atelier === p.ssh || resoudre(cfg, cfg.ssh.atelier) === id,
        'Identifier l’atelier historique avant admission');
    }
    const pairs = r.ateliers.filter(a => a.etat !== 'retire');
    verifier(action === (pairs.length ? 'ajout-atelier' : 'init-atelier'), 'Commande incompatible avec le registre');
    const a = { id, machine: p.machine, identite: identite(cfg, id), etat: 'actif', liens: [] };
    verifier(!r.ateliers.some(v => v.machine === a.machine), 'Machine déjà connue');
    sonder(cfg, a, true);
    for (const v of r.ateliers.filter(v => v.etat === 'retire')) {
      verifier(demander(cfg, id, 'revoquer', { id: v.id }) === v.id, 'Révocation non confirmée');
    }
    const groupe = [...pairs.map(v => v.id), id].sort();
    for (const pair of pairs) {
      verifierAtelier(cfg, pair);
      verifier(!pair.operation, 'Opération en cours');
      const aller = relier(cfg, pair.id, id, groupe);
      const retour = relier(cfg, id, pair.id, groupe);
      a.liens.push({ id: pair.id, aller, retour });
      pair.liens.push({ id, aller: retour, retour: aller });
    }
    r.ateliers.push(a);
    r.historique.push({ action, id, date: Date.now(), temoin: a.temoin });
    return { ...vue(r, a), nouvelle: true, temoin: a.temoin, liaisons: a.liens.length };
  });
}

function retirer(cfg, r, a, sauver) {
  verifier(a.id !== cfg.ateliers_config.autorite, 'Transférer l’autorité avant retrait');
  a.etat = 'retrait';
  a.operation = 'retirer';
  if (actives(r, a.id)) return;
  sauver(); // aucune nouvelle place même si une révocation distante échoue
  revoquerLocalement(cfg, a.id);
  for (const pair of r.ateliers) {
    if (pair.etat === 'retire' || pair === a || pair.id === cfg.ateliers_config.id) continue;
    verifierAtelier(cfg, pair);
    verifier(demander(cfg, pair.id, 'revoquer', { id: a.id }) === a.id, 'Révocation non confirmée');
  }
  verifier(demander(cfg, a.id, 'revoquer', { id: a.id }) === a.id, 'Révocation non confirmée');
  a.etat = 'retire';
  a.operation = undefined;
}

function mettreAJour(cfg, r, a, p, retour, sauver) {
  const version = retour ? a.precedente : p.version_cible;
  verifier(versionValide(version) && p.maintenance === true, 'Version indisponible');
  if (retour) verifier(a.operation === 'controle' && a.copie, 'Retour non préparé');
  else {
    verifier(a.operation !== 'controle' && version !== a.version, 'Mise à jour déjà engagée ou inutile');
    a.etat = 'maintenance';
    a.operation = 'maj';
    if (actives(r, a.id)) return;
    sauver();
    sonder(cfg, a);
    verifier(a.chargeExterne === 0, 'Machine occupée');
    const id = randomUUID();
    const copie = demander(cfg, a.id, 'preparer', { version: a.version, id });
    verifier(copie?.id === id && copie?.version === a.version && copie.verifiee === true, 'Copie non vérifiée');
    a.copie = identifiant(copie.id);
    a.precedente = a.version;
    a.operation = 'controle';
  }
  sauver(); // résultat incertain après coupure, aucun renvoi automatique
  const resultat = demander(cfg, a.id, retour ? 'restaurer' : 'maj', { version, copie: a.copie });
  verifier(resultat?.version === version && resultat.stable === true, 'Mise à jour incertaine');
  a.version = version;
  sonder(cfg, a, true);
  a.operation = undefined;
}

function administrer(cfg, action, id, entree) {
  return modifier(cfg, (r, sauver) => {
    const a = r.ateliers.find(v => v.id === id);
    const p = verifierAtelier(cfg, a);
    autoriser(cfg, action, { id, retour: entree.retour === true,
      version: entree.retour === true ? a.precedente : p.version_cible });
    verifier(!a.operation || action === a.operation || action === 'tester' ||
      (a.operation === 'controle' && action === 'maj' && entree.retour === true), 'Opération en cours');
    switch (action) {
      case 'pause': a.etat = 'pause'; break;
      case 'maintenance': a.etat = 'maintenance'; break;
      case 'tester': sonder(cfg, a, true); break;
      case 'reprendre':
        sonder(cfg, a, true);
        a.etat = 'actif';
        break;
      case 'retirer': retirer(cfg, r, a, sauver); break;
      case 'maj': mettreAJour(cfg, r, a, p, entree.retour === true, sauver); break;
      default: verifier(false, 'Action inconnue');
    }
    r.historique.push({ action, id, date: Date.now(), etat: a.etat, version: a.version });
    return { ...vue(r, a), differee: !!a.operation, precedente: a.precedente };
  });
}

export function commandeAteliers(cfg, argv, entree = {}) {
  return proteger(() => {
    profil(cfg);
    if (typeof entree === 'string') entree = JSON.parse(entree);
    verifier(Array.isArray(argv) && entree && typeof entree === 'object' && !Array.isArray(entree));
    verifier(!Object.hasOwn(entree, 'profil_id') || entree.profil_id === cfg.profil_id, 'Profil incompatible');
    const [cmd, verbe, nom] = argv;
    if (cmd === 'ateliers' && argv.length === 1) return { ateliers: listeAteliers(cfg, entree) };
    if (['init-atelier', 'ajout-atelier'].includes(cmd) && argv.length <= 2) return assistant(cfg, cmd, verbe, entree);
    verifier(cmd === 'atelier' && [2, 3].includes(argv.length), 'Commande inconnue');
    if (argv.length === 2) {
      const id = resoudre(cfg, verbe);
      const r = registre(cfg);
      const a = r.ateliers.find(v => v.id === id);
      verifierAtelier(cfg, a);
      return { ...vue(r, a), prerequis: a.prerequis, temoin: a.temoin, precedente: a.precedente,
        liaisons: a.liens.filter(l => r.ateliers.some(v => v.id === l.id && v.etat !== 'retire')).length };
    }
    return administrer(cfg, verbe, resoudre(cfg, nom), entree);
  }, 'Commande invalide');
}

// Adaptateur de confiance du contrôleur de recette. Ne jamais donner l'accès
// à ce répertoire aux exécutants. Les fonctions d'émission ne sont pas des CLI.
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {profil412} from './fronts412.mjs'
const exiger=(ok,m)=>{if(!ok)throw Error(m)}
const sha=s=>createHash('sha256').update(s).digest('hex')
function emplacement(c,e,nom){
  const dir=c.equipes414?.recus
  exiger(dir&&path.isAbsolute(dir)&&fs.realpathSync(dir)===path.resolve(dir)&&
    c.hote===e.hote&&profil412(c)===e.profil&&/^[a-zA-Z0-9._-]{1,128}$/.test(e.id)&&
    Number.isSafeInteger(e.generation)&&e.generation>0,'Collecteur de reçus à vérifier')
  return path.join(dir,e.id+'.'+e.generation+nom+'.json')
}
function sauvegarder(f,x){
  const tmp=f+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify(x)+'\n',{mode:0o600,flag:'wx',flush:true})
  fs.renameSync(tmp,f)
}
function lire(f){
  exiger(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===f,'Reçu indirect refusé')
  return JSON.parse(fs.readFileSync(f,'utf8'))
}
function signature(e,a){
  return sha(JSON.stringify([e.id,e.generation,e.revision,e.profil,e.hote,e.dev,a.id,a.parent,a.modele,a.perimetre,a.ecriture,a.attribution]))
}
// Accepter exclusivement un constat du connecteur, avec provenance, modèle
// effectif et tour observés. Conserver uniquement les métadonnées utiles.
export function constaterFil(c,e,a,x){
  exiger(a.attribution&&x.fil===a.id&&x.parent===a.parent&&x.modele===a.modele&&x.tour&&
    x.attribution===a.attribution&&['actif','termine'].includes(x.etat)&&x.erreur===false,'Provenance du fil non vérifiée')
  const f=emplacement(c,e,'.'+a.id)
  const o={liaison:signature(e,a),tour:x.tour,modele:x.modele}
  sauvegarder(f,o)
  return o
}
export function verifierFil(c,e,a,p){
  const o=lire(emplacement(c,e,'.'+a.id))
  exiger(o.liaison===signature(e,a)&&o.tour===p.tour&&o.modele===a.modele,'Tour ou attribution non vérifié')
  return true
}
// Appeler sous le verrou du pilote, à la fin de chaque contrôle (échecs inclus).
// Le collecteur fournit la fin observée et un extrait expurgé, jamais stdout brut.
export function constaterControle(c,e,x){
  exiger(x.revision===e.revision&&x.generation===e.generation&&e.criteres.includes(x.critere)&&
    x.termine===true&&x.simule===false&&Number.isSafeInteger(x.code)&&
    [x.observation,x.controle].every(v=>typeof v==='string'&&v.trim()&&v.length<=2048),'Contrôle réel incomplet')
  const f=emplacement(c,e,'')
  const j=fs.existsSync(f)?lire(f):[]
  const {critere,acteur,role,controle,observation,code}=x
  const attendu=role==='dev'?e.dev:role==='cadre'?e.cadre:e.agents.find(a=>a.id===acteur&&a.recu&&
    a.generation===e.generation&&!a.ecriture&&({testeur:'tests',relecteur:'revue','contre-expert':'contre-expertise'})[role]===a.specialite)?.id
  exiger(attendu&&attendu===acteur,'Contrôleur hors mandat')
  const contenu=JSON.stringify({mission:e.id,profil:e.profil,hote:e.hote,revision:e.revision,risque:e.risque,
    critere,acteur,role,ordre:j.length+1,mode:'reel',controle,observation,code,resultat:code===0?'ok':'echec'})
  const id=sha(contenu)
  j.push({id,contenu});sauvegarder(f,j)
  return id
}

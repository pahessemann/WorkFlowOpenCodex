// Une seule source de politique. Le transport n'accepte ni chemins ni commandes du pair.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID, sign, verify } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const ici = fileURLToPath(import.meta.url);
const racine = path.dirname(path.dirname(ici));
const politique = 'ORGANISATION.md';
const etat = path.join(os.homedir(), '.workflow-services', '4.7.0', 'autorite');
const joint = path.join;
export const empreinte = b => createHash('sha256').update(b).digest('hex');
const exige = (ok, motif = 'refus') => { if (!ok) throw Error(motif); };
const existe = f => fs.lstatSync(f, {throwIfNoEntry:false});
function ordinaire(f, max = 4*1024*1024) {
  const st = existe(f);
  exige(st?.isFile() && st.nlink === 1 && st.size <= max && fs.realpathSync.native(f) === path.resolve(f), 'fichier-invalide');
  return fs.readFileSync(f);
}
function texte(b) {
  const t = new TextDecoder('utf-8',{fatal:true}).decode(b);
  exige(t.trim() && !t.includes('\0') && b.length <= 512*1024, 'politique-invalide');
  return t;
}
const json = f => JSON.parse(ordinaire(f).toString('utf8').replace(/^\uFEFF/,''));
function ecrire(f, b, mode=0o600) {
  const tmp = f+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(tmp,b,{mode,flag:'wx',flush:true});
  fs.renameSync(tmp,f);
}
const serie = x => Buffer.from(JSON.stringify(x));
export function signer(org, precedent, b, cle) {
  texte(b);
  const corps = {version:1,organisation:org,numero:(precedent?.corps.numero ?? 0)+1,
    parent:precedent ? empreinte(serie(precedent)) : null, date:new Date().toISOString(),
    sha256:empreinte(b), donnees:b.toString('base64')};
  return {corps,signature:sign(null,serie(corps),cle).toString('base64')};
}
export function verifier(cfg, r, precedent) {
  const c=r.corps;
  exige(c.version===1 && c.organisation===cfg.organisation && typeof c.organisation==='string' &&
    Number.isSafeInteger(c.numero) && c.numero>0 && verify(null,serie(c),cfg.publique,Buffer.from(r.signature,'base64')), 'signature');
  if (precedent !== undefined) exige(c.numero===(precedent?.corps.numero??0)+1 &&
    c.parent===(precedent ? empreinte(serie(precedent)) : null),'chaine');
  const b=Buffer.from(c.donnees,'base64');
  exige(empreinte(b)===c.sha256,'empreinte');
  texte(b);
  return b;
}
export function ouvrir(base=racine, dossier=etat) {
  const cfg=json(joint(dossier,'ancrage.json'));
  exige(cfg.racine===base && ['poste','atelier'].includes(cfg.role) && /^[a-f0-9-]{36}$/.test(cfg.organisation), 'ancrage');
  return {base,dossier,cfg,f:joint(base,politique)};
}
const historique=(s,n)=>joint(s.dossier,'revision-'+n+'.json');
function courant(s) {
  const r=json(joint(s.dossier,'actif.json'));
  verifier(s.cfg,r);
  exige(serie(r).equals(ordinaire(historique(s,r.corps.numero))), 'historique');
  return r;
}
export function politiqueActive(base) {
  const s=ouvrir(base);
  const r=courant(s);
  // Les éditions non signées restent hors du contexte des agents.
  return texte(verifier(s.cfg,r));
}
export function installationActive(base) {
  return path.resolve(base)===joint(os.homedir(),'.agents','skills','dev') && (!!existe(joint(base,'.autorite-470')) || !!existe(joint(etat,'ancrage.json')));
}
function archiver(s,b) {
  const h=empreinte(b), f=joint(s.dossier,'divergence-'+h+'.md');
  if (!existe(f)) fs.writeFileSync(f,b,{flag:'wx',mode:0o600,flush:true});
  exige(ordinaire(f,16*1024*1024).equals(b),'archive');
  return h;
}
function ecarts(s) {
  const alertes=[];
  for(const [rel,h] of Object.entries(s.cfg.fichiers)) {
    try {
      const b=ordinaire(joint(s.base,rel),16*1024*1024);
      if(empreinte(b)!==h) { archiver(s,b); alertes.push(rel); }
    } catch { alertes.push(rel); }
  }
  return alertes;
}
function proteger(s) {
  if(process.platform!=='win32')fs.chmodSync(s.base,0o500);
  if(existe(s.f)?.isFile())fs.chmodSync(s.f,0o400);
}
function remplacer(s,b,avant) {
  exige(ordinaire(s.f).equals(avant),'concurrence');
  try {
    if(process.platform==='win32')fs.chmodSync(s.f,0o600);
    else fs.chmodSync(s.base,0o700);
    const tmp=joint(s.base,'.revision-'+randomUUID()+'.tmp');
    fs.writeFileSync(tmp,b,{mode:0o400,flag:'wx',flush:true});
    exige(ordinaire(s.f).equals(avant),'concurrence');
    fs.renameSync(tmp,s.f);
  } finally { proteger(s); }
  exige(ordinaire(s.f).equals(b),'relecture');
}
function stable(s) {
  const dir=joint(s.cfg.pilote,'campagnes');
  if (s.cfg.role==='poste' && !existe(dir)) return;
  for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.json'))) {
    const d=json(joint(dir,f));
    if(['en_cours','en_pause'].includes(d.statut))
      exige(Array.isArray(d.items) && !d.items.some(i=>['preflight','en_cours','revue','recette'].includes(i.statut)), 'point-stable');
  }
}
function verrou(s,fn) {
  const f=joint(s.dossier,'operation.verrou');
  fs.mkdirSync(f,{mode:0o700});
  try {return fn();} finally {fs.rmdirSync(f);} // Répertoire temporaire vide de cette opération.
}
export function archi(s) {
  exige(s.cfg.role==='poste' && process.platform==='win32' && s.base===racine, 'poste-requis');
  const id=process.env.CODEX_THREAD_ID;
  exige(id && id===s.cfg.archi,'fil-refuse');
  const a=json(joint(s.cfg.pilote,'chats.json'))[id];
  exige(a?.role==='ARCHI' && a.hote==='local' && a.statut==='actif' && !a.clear_source,'role-refuse');
}
function appliquer(s,r,initial=false) {
  const a=initial?null:courant(s);
  if(a && serie(a).equals(serie(r))) return;
  const b=verifier(s.cfg,r,a);
  const ancien=ordinaire(s.f);
  const f=historique(s,r.corps.numero);
  const reprise=!!existe(f);
  if(reprise) exige(ordinaire(f).equals(serie(r)),'historique-divergent');
  if(initial) exige(ancien.equals(b),'base-differente');
  if(!initial && empreinte(ancien)!==a.corps.sha256 && !(reprise && ancien.equals(b))) {
    archiver(s,ancien); throw Error('divergence');
  }
  stable(s);
  if(!reprise)fs.writeFileSync(f,serie(r),{mode:0o600,flag:'wx',flush:true});
  if(!ancien.equals(b))remplacer(s,b,ancien);
  proteger(s);
  ecrire(joint(s.dossier,'actif.json'),serie(r));
}
export function initialiser(s,r) {
  exige(!existe(joint(s.dossier,'actif.json')) && !ecarts(s).length);
  verrou(s,()=>appliquer(s,r,true));
}
export function bilan(s) {
  const a=courant(s), b=ordinaire(s.f);
  const divergence=empreinte(b)===a.corps.sha256 ? null : archiver(s,b);
  const fichiers=ecarts(s);
  return {role:s.cfg.role,numero:a.corps.numero,sha256:a.corps.sha256,revision:empreinte(serie(a)),
    divergence,fichiers,etat:divergence||fichiers.length?'divergence':'conforme'};
}
export function recevoir(s,lot) {
  exige(s.cfg.role==='atelier' && Array.isArray(lot) && lot.length<=20,'destination');
  return verrou(s,()=>{
    if(!lot.length)return bilan(s);
    exige(!ecarts(s).length,'socle-modifie');
    for(const r of lot) { if(r.reparation) reparer(s,r); else appliquer(s,r); }
    return bilan(s);
  });
}
// Une réparation ne peut écrire que la dernière version déjà admise.
function reparer(s,r) {
  const a=courant(s), avant=ordinaire(s.f);
  const x=r.reparation;
  exige(x.organisation===s.cfg.organisation && x.revision===empreinte(serie(a)) &&
    x.divergence===empreinte(avant) && x.cible===s.cfg.hote &&
    verify(null,serie(x),s.cfg.publique,Buffer.from(r.signature,'base64')),'signature');
  stable(s);
  archiver(s,avant);
  remplacer(s,verifier(s.cfg,a),avant);
}
function correction(s,hote,h) {
  archi(s);
  exige(hote===s.cfg.hote || s.cfg.ateliers.includes(hote),'cible');
  const local=hote===s.cfg.hote;
  const r=local?bilan(s):distant(hote,[]);
  exige(h && h===r.divergence && !r.fichiers.length && Number.isSafeInteger(r.numero) &&
    r.numero>0 && r.numero<=courant(s).corps.numero && r.revision===empreinte(ordinaire(historique(s,r.numero))),'conflit');
  const reparation={organisation:s.cfg.organisation,revision:r.revision,divergence:h,cible:hote};
  const ordre={reparation,signature:sign(null,serie(reparation),ordinaire(joint(s.dossier,'signature.pem'))).toString('base64')};
  if(!local)return distant(hote,[ordre]);
  return verrou(s,()=>{reparer(s,ordre);return bilan(s);});
}
function publier(s,cmd,n,source) {
  archi(s);
  return verrou(s,()=>{
    const a=courant(s);
    exige(a.corps.numero===Number(n) && !ecarts(s).length,'base');
    const b=cmd==='restaurer'?verifier(s.cfg,json(historique(s,Number(source)))):ordinaire(path.resolve(source));
    const r=signer(s.cfg.organisation,a,b,ordinaire(joint(s.dossier,'signature.pem')));
    appliquer(s,r);
    return bilan(s);
  });
}
function distant(hote,lot) {
  exige(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,62}$/.test(hote),'cible');
  const r=spawnSync(joint(process.env.SystemRoot,'System32','OpenSSH','ssh.exe'),
    ['-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=8',hote,
     'node ~/.agents/skills/dev/scripts/autorite.mjs recevoir'],
    {windowsHide:true,timeout:60000,input:serie(lot),maxBuffer:65536});
  if(r.status!==0) throw Error(r.stdout?.toString().includes('point-stable')?'point-stable':'indisponible-ou-refus');
  return JSON.parse(r.stdout);
}
export function diffuser(s,transport=distant) {
  exige(s.cfg.role==='poste','poste-requis');
  const local=bilan(s), ateliers={};
  for(const hote of s.cfg.ateliers) {
    try {
      exige(local.etat==='conforme','source-divergente');
      let rep=transport(hote,[]);
      for(;;) {
        exige(rep.role==='atelier' && Number.isSafeInteger(rep.numero) && rep.numero>0 && rep.numero<=local.numero,'retour');
        if(rep.etat!=='conforme'){ateliers[hote]={etat:'divergence',numero:rep.numero,empreinte:/^[a-f0-9]{64}$/.test(rep.divergence)?rep.divergence:null};break;}
        const r=json(historique(s,rep.numero));
        verifier(s.cfg,r);
        exige(rep.revision===empreinte(serie(r)) && rep.sha256===r.corps.sha256,'divergence');
        if(rep.numero===local.numero){ateliers[hote]={etat:'conforme',numero:rep.numero};break;}
        const lot=[];
        for(let i=rep.numero+1;i<=Math.min(rep.numero+20,local.numero);i++)lot.push(json(historique(s,i)));
        rep=transport(hote,lot);
        exige(rep.numero===lot.at(-1).corps.numero,'accuse');
      }
    } catch(e) {ateliers[hote]={etat:['point-stable','divergence','source-divergente'].includes(e.message)?e.message:'en-attente'};}
  }
  const rapport={le:new Date().toISOString(),local,ateliers};
  ecrire(joint(s.dossier,'diffusion.json'),serie(rapport));
  return rapport;
}
export function statut() {
  const s=ouvrir();
  const f=joint(s.dossier,'diffusion.json');
  return {local:bilan(s),derniere:s.cfg.role==='poste'&&existe(f)?json(f):null};
}
export function commande(s,cmd,args) {
  if(cmd==='recevoir')return recevoir(s,JSON.parse(fs.readFileSync(0,'utf8')));
  if(cmd==='diffuser')return diffuser(s);
  if(cmd==='etat')return statut();
  if(cmd==='reparer')return correction(s,...args);
  if(cmd==='historique') {
    const fin=courant(s).corps.numero, liste=[];
    let precedent=null;
    for(let i=1;i<=fin;i++){
      const r=json(historique(s,i)); verifier(s.cfg,r,precedent); precedent=r;
      const {numero,date,sha256}=r.corps; liste.push({numero,date,sha256});
    }
    return liste;
  }
  if(['publier','restaurer'].includes(cmd)) {publier(s,cmd,...args);return diffuser(s);}
  throw Error('commande');
}
if(process.argv[1] && path.resolve(process.argv[1])===ici) {
  try {console.log(JSON.stringify(commande(ouvrir(),process.argv[2],process.argv.slice(3))));}
  catch(e) {console.log(JSON.stringify({erreur:['point-stable','fil-refuse','role-refuse','poste-requis','divergence','signature','chaine'].includes(e.message)?e.message:'refus'}));process.exitCode=1;}
}

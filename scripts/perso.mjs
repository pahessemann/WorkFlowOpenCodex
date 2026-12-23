// Route indépendante du pilote métier. Aucun import de profil ou de politique.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const ici=fileURLToPath(import.meta.url), win=process.platform==='win32';
const propre=win?'local':'atelier';
const base=path.join(os.homedir(),'Perso-Codex');
const valide=x=>{if(!x)throw Error('Contexte personnel refusé');};
const id=x=>typeof x==='string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const sha=b=>createHash('sha256').update(b).digest('hex');
const present=f=>fs.lstatSync(f,{throwIfNoEntry:false});
const interdit=/^(?:ORGANISATION|WORKFLOW|AGENTS(?:\.override)?)\.md(?:$|[. ])/i;
function chemin(d) {
  const st=present(d);
  valide(st?.isDirectory() && !st.isSymbolicLink() && fs.realpathSync.native(d)===d);
  if(!win)valide(st.uid===process.getuid() && !(st.mode&0o077));
}
function parents(d) {
  for(let p=d;;p=path.dirname(p)){
    valide(fs.realpathSync.native(p)===p && !present(p).isSymbolicLink());
    for(const n of ['AGENTS.md','AGENTS.override.md','ORGANISATION.md','WORKFLOW.md'])valide(!present(path.join(p,n)));
    if(path.dirname(p)===p)break;
  }
}
export function bureau(cwd) {
  const origine=path.join(os.homedir(),'Documents','Codex');
  parents(origine);
  if(cwd){
    const cible=path.resolve(cwd);
    valide(cible.startsWith(origine+path.sep));
    parents(cible);
  }
}
function normal(f) {
  const st=present(f);
  valide(st?.isFile() && st.nlink===1 && fs.realpathSync.native(f)===f);
}
function verifier(d) {
  chemin(d);
  const pile=[d];
  while(pile.length){
    const rep=pile.pop();
    for(const n of fs.readdirSync(rep)){
      valide(!interdit.test(n));
      const f=path.join(rep,n), st=present(f);
      valide(st && !st.isSymbolicLink());
      if(st.isDirectory()){valide(fs.realpathSync.native(f)===f);pile.push(f);}
      else normal(f);
    }
  }
}
const creer=(p,b)=>fs.writeFileSync(p,b,{flag:'wx',mode:0o600,flush:true});
const lire=p=>{normal(p);return JSON.parse(fs.readFileSync(p,'utf8'));};
export function espace(racine,req) {
  valide(id(req));chemin(racine);parents(racine);
  const d=path.join(racine,req);
  if(!present(d))fs.mkdirSync(d,{mode:0o700});
  verifier(d);
  for(const [nom,texte] of Object.entries({
    'PROJET.md':'# Projet personnel\n\n## Objectif\n\n## Prochaine étape\n',
    'CONSIGNES.md':'# Consignes personnelles\n\nTravailler dans ce projet uniquement. Respecter les décisions de son propriétaire. Poser une question à la fois si nécessaire. Aucune procédure ni ressource d’entreprise.\n'
  })){
    const f=path.join(d,nom);
    if(!present(f))creer(f,texte);
    normal(f);
  }
  return d;
}
function lancer(exe,argv,input,timeout=30000) {
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^DOCKER_|_PROXY$|^PILOTE_|^CODEX_/i.test(k)));
  const p=spawnSync(exe,argv,{input,env,timeout,windowsHide:true,maxBuffer:2**21,encoding:'utf8'});
  valide(!p.error && p.status===0);
  return p.stdout;
}
function moteur() {
  chemin(base);parents(base);
  if(win){const c=fs.statfsSync(base);valide(c.bavail*c.bsize>=2147483648);}
  const options=['--context',win?'desktop-linux':'default'];
  const image=process.env.WORKFLOW_PERSO_IMAGE;
  valide(typeof image==='string' && /^sha256:[a-f0-9]{64}$/.test(image));
  const endpoint=win?'npipe:////./pipe/dockerDesktopLinuxEngine':'unix:///var/run/docker.sock';
  valide(lancer('docker',[...options,'context','inspect',options[1],'--format','{{.Endpoints.docker.Host}}']).trim()===endpoint);
  valide(lancer('docker',[...options,'image','inspect','--format','{{.Id}}',image]).trim()===image);
  return {options,image};
}
function executer(d,commande) {
  const {options,image}=moteur();
  verifier(d);
  valide(typeof commande==='string' && commande.trim() && Buffer.byteLength(commande)<262144 && !commande.includes('\0'));
  const uid=win?'10001:10001':process.getuid()+':'+process.getgid();
  valide(!uid.startsWith('0:'));
  const args=[...options,'run','--rm','--pull=never','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges=true',
    '--log-driver=none','--ipc=none','--pids-limit=128','--memory=512m','--cpus=1','--tmpfs','/tmp:rw,nosuid,nodev,size=64m',
    '--user',uid,'--mount','type=bind,src='+d+',dst=/projet,bind-recursive=disabled','--workdir','/projet','--entrypoint','/bin/sh','-i',image,
    '-c','exec env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp LANG=C.UTF-8 /bin/sh -eu -s'];
  const sortie=lancer('docker',args,'umask 077\n'+commande+'\n',120000);
  verifier(d);
  return sortie;
}
const sonde='test "$(id -u)" != 0 && test -w . && test -f PROJET.md && test -f CONSIGNES.md && test ! -e /var/run/docker.sock && test ! -e /controle && test ! -e /mnt/c && test ! -e /mnt/d && test ! -e /controle/ORGANISATION.md && printf OK';
function depot(x){
  valide(x.hote===propre && ['sonde','preparer','travail'].includes(x.action));
  if(x.action==='sonde'){moteur();return {hote:propre,version:'4.8.0',pret:true};}
  valide(id(x.requete));
  const d=path.join(base,x.requete);
  if(x.action==='preparer'){
    moteur();espace(base,x.requete);
    valide(executer(d,sonde)==='OK');
    return {hote:propre,requete:x.requete,pret:true,version:'4.8.0'};
  }
  return {hote:propre,requete:x.requete,sortie:executer(d,x.commande)};
}
function joindre(x){
  valide(['local','atelier'].includes(x.hote));
  if(x.hote===propre)return depot(x);
  valide(win && x.hote==='atelier');
  const alias=process.env.WORKFLOW_PERSO_SSH;
  valide(typeof alias==='string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(alias));
  const result=lancer(path.join(process.env.SystemRoot,'System32','OpenSSH','ssh.exe'),
    ['-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=7',alias,
     'node ~/.agents/skills/dev/scripts/perso.mjs destination'],JSON.stringify(x),145000);
  const r=JSON.parse(result);
  valide(r.hote===x.hote && r.requete===x.requete);
  return r;
}
export function choisir(hote,appel=joindre){
  valide(!hote||['local','atelier'].includes(hote));
  const disponibles=(hote?[hote]:['local','atelier']).filter(h=>{
    try{const r=appel({hote:h,action:'sonde'});return r.hote===h && r.version==='4.8.0' && r.pret===true;}catch{return false;}
  });
  if(!disponibles.length)return {action:'indisponible',hote:hote||null};
  if(disponibles.length>1)return {action:'choisir',hotes:disponibles};
  return {action:'disponible',hote:disponibles[0]};
}
export function transaction(racine,x,appel=joindre){
  valide(id(x.requete));chemin(racine);parents(racine);
  const p=path.join(racine,'.demande-'+x.requete+'.json');
  const recu=p+'.recu', envoi=p+'.envoi', creation=p+'.creation';
  if(x.action==='ouvrir'){
    valide(typeof x.sujet==='string' && x.sujet.trim() && x.sujet.length<=4096 && !x.sujet.includes('\0'));
    const empreinte=sha(x.sujet.trim());
    if(!present(p)){
      const choix=choisir(x.hote,appel);
      if(choix.action!=='disponible')return choix;
      creer(p,JSON.stringify({hote:choix.hote,empreinte}));
    }
    const a=lire(p);
    valide(a.empreinte===empreinte && (!x.hote||a.hote===x.hote));
  }
  const {hote,empreinte}=lire(p);
  valide(['local','atelier'].includes(hote)&&(!x.hote||x.hote===hote));
  const requete=x.requete, marqueur='[PERSO '+requete+' '+hote+']';
  const baseRetour={requete,hote,marqueur};
  if(x.action==='travail'){
    const a=lire(recu);
    valide(a.hote===hote && a.requete===requete && id(a.chat_id) && a.chat_id===process.env.CODEX_THREAD_ID);
    return appel({action:'travail',requete,hote,commande:x.commande});
  }
  if(x.action==='confirmer' && racine===base){
    valide(win && typeof x.dossier==='string' && x.dossier);
    bureau(x.dossier);
  }
  if(present(recu)){
    const r=lire(recu);
    valide(r.hote===hote && r.requete===requete && id(r.chat_id) && (!x.chat_id||x.chat_id===r.chat_id));
    return {...baseRetour,action:'confirme',chat_id:r.chat_id};
  }
  if(x.action==='ouvrir' && !present(envoi)){
    const r=appel({action:'preparer',hote,requete});
    valide(r.pret===true && r.requete===requete && r.hote===hote && r.version==='4.8.0');
    creer(envoi,JSON.stringify(baseRetour));
    return {...baseRetour,action:'creer'};
  }
  valide(lire(envoi).marqueur===marqueur);
  if(x.action==='confirmer'){
    valide(id(x.chat_id) && x.marqueur===marqueur && x.visible===true && x.sans_projet===true);
    valide(present(creation) && lire(creation).chat_id===x.chat_id);
    creer(recu,JSON.stringify({...baseRetour,chat_id:x.chat_id}));
    return {...baseRetour,action:'confirme',chat_id:x.chat_id};
  }
  if(x.action==='identifier'){
    valide(id(x.chat_id));
    if(!present(creation))creer(creation,JSON.stringify({chat_id:x.chat_id}));
    valide(lire(creation).chat_id===x.chat_id);
  }
  valide(['identifier','relire','ouvrir'].includes(x.action));
  return {...baseRetour,action:'retrouver',chat_id:present(creation)?lire(creation).chat_id:null};
}
export function personnel(args,entree){
  if(args[0]==='--json-stdin'){
    valide(args.length===1 && entree && typeof entree==='object');
    if(entree.action==='sonde')return choisir(entree.hote);
    if(entree.action==='ouvrir' && win)bureau();
    if(entree.action==='travail' && win)bureau(process.cwd());
    if(entree.action==='ouvrir' && !entree.requete)throw Error('Conserver la requête avant création');
    return transaction(base,entree);
  }
  let hote;
  if(args[0]==='--hote'){hote=args[1];valide(hote);args=args.slice(2);}
  valide(!args.some(a=>a.startsWith('--')));
  if(!args.join(' ').trim())return {action:'preciser',question:'Quel sujet personnel ouvrir ?'};
  const r=choisir(hote);
  return r.action==='disponible'?{...r,action:'ouvrir-depuis-accueil',requete:randomUUID()}:r;
}
if(process.argv[1] && path.resolve(process.argv[1])===ici){
  try{
    const x=JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''));
    const r=process.argv[2]==='destination'?depot(x):personnel(['--json-stdin'],x);
    console.log(JSON.stringify(r));
  }catch{console.error('Accès personnel refusé ou indisponible. Conserver la requête. Aucun repli.');process.exitCode=2;}
}

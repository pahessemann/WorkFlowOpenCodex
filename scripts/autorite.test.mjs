import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {ouvrir,signer,empreinte,initialiser,bilan,recevoir,diffuser,commande,verifier} from './autorite.mjs';
const join=path.join;
function banc(t) {
  const d=fs.mkdtempSync(join(os.tmpdir(),'v47-'));
  const {publicKey,privateKey}=generateKeyPairSync('ed25519'),org=randomUUID();
  const version=(a,n)=>signer(org,a,Buffer.from(n),privateKey);
  const a=version(null,'un'), b=version(a,'deux'), c=version(b,'trois');
  function creer(role){
    const base=join(d,randomUUID()),etat=base+'-etat';
    fs.mkdirSync(base);fs.mkdirSync(etat);fs.mkdirSync(join(etat,'campagnes'));
    fs.writeFileSync(join(base,'ORGANISATION.md'),'un');
    fs.writeFileSync(join(base,'WORKFLOW.md'),'socle');
    fs.writeFileSync(join(etat,'ancrage.json'),JSON.stringify({racine:base,role,organisation:org,pilote:etat,
      publique:publicKey.export({type:'spki',format:'pem'}),ateliers:['a','b'],fichiers:{'WORKFLOW.md':empreinte('socle')}}));
    const s=ouvrir(base,etat);
    initialiser(s,a);
    return s;
  }
  t.after(()=>{for(const r of fs.readdirSync(d))fs.chmodSync(join(d,r),0o700);fs.rmSync(d,{recursive:true,force:true});}); // Banc temporaire.
  return {a,b,c,version,creer,s:creer('atelier'),org,privateKey};
}
test('V47 séquence signée, doublon, ancien numéro, historique et restauration en nouvelle version',t=>{
  const {s,a,b,c,version}=banc(t);
  assert.equal(recevoir(s,[b,b,c]).numero,3);
  assert.throws(()=>recevoir(s,[b]));
  assert.equal(recevoir(s,[version(c,'un')]).sha256,a.corps.sha256);
  assert.deepEqual(commande(s,'historique',[]).map(r=>r.numero),[1,2,3,4]);
  assert.ok(!JSON.stringify(bilan(s)).includes('donnees'));
  if(process.platform!=='win32')assert.equal(fs.statSync(s.f).mode&0o222,0);
});
test('V47 atelier incapable de publier, signer une deuxième organisation ou restaurer',t=>{
  const {s,a,b,c,privateKey}=banc(t);
  for(const cmd of ['publier','restaurer'])assert.throws(()=>commande(s,cmd,[1,1]),/poste-requis/);
  const faux=signer(randomUUID(),a,Buffer.from('autre'),privateKey);
  for(const r of [faux,c,{...b,corps:{...b.corps,date:'x'}}])assert.throws(()=>recevoir(s,[r]));
  assert.equal(bilan(s).numero,1);
});
test('V47 contenu vide, non UTF-8 ou lien détourné refusé',t=>{
  const {s,org,a,privateKey}=banc(t);
  for(const b of [Buffer.from('  '),Buffer.from([255]),Buffer.from([0])])assert.throws(()=>signer(org,a,b,privateKey));
  fs.linkSync(s.f,join(s.dossier,'autre'));
  assert.throws(()=>recevoir(s,[]));
});
test('V47 conflit conservé, aucun écrasement et aucune remontée de contenu',t=>{
  const {s,b}=banc(t);
  fs.chmodSync(s.f,0o600);fs.writeFileSync(s.f,'édition locale');
  const r=recevoir(s,[]);
  assert.equal(r.etat,'divergence');assert.throws(()=>recevoir(s,[b]),/divergence/);
  assert.equal(fs.readFileSync(join(s.dossier,'divergence-'+r.divergence+'.md'),'utf8'),'édition locale');
  assert.equal(fs.readFileSync(s.f,'utf8'),'édition locale');
});
test('V47 reprise d’une interruption entre remplacement et reçu, point stable obligatoire',t=>{
  const {s,b}=banc(t);
  const f=join(s.dossier,'campagnes','essai.json');
  fs.writeFileSync(f,JSON.stringify({statut:'en_cours',items:[{statut:'revue'}]}));
  assert.throws(()=>recevoir(s,[b]),/point-stable/);
  fs.writeFileSync(f,'{}');
  fs.writeFileSync(join(s.dossier,'revision-2.json'),JSON.stringify(b));
  fs.chmodSync(s.f,0o600);fs.writeFileSync(s.f,'deux');
  assert.equal(recevoir(s,[b]).numero,2);
});
test('V47 perte de reçu, atelier hors ligne et reprise indépendante',t=>{
  const {s,b,creer}=banc(t), poste=creer('poste'), autre=creer('atelier');
  assert.throws(()=>recevoir(poste,[b]));
  assert.throws(()=>commande(poste,'publier',[1,s.f]));
  fs.writeFileSync(join(poste.dossier,'revision-2.json'),JSON.stringify(b));
  fs.writeFileSync(join(poste.dossier,'actif.json'),JSON.stringify(b));
  fs.chmodSync(poste.f,0o600);fs.writeFileSync(poste.f,'deux');
  const r=diffuser(poste,(id,lot)=>{if(id==='a')throw Error();const v=recevoir(autre,lot);if(lot.length)throw Error();return v;});
  assert.equal(r.ateliers.a.etat,'en-attente');assert.equal(bilan(autre).numero,2);
  assert.equal(bilan(s).numero,1);
  const ok=diffuser(poste,(id,lot)=>recevoir(id==='a'?s:autre,lot));
  assert.deepEqual(Object.values(ok.ateliers).map(x=>x.etat),['conforme','conforme']);
});
test('V47 changement du socle et verrou concurrent suspendent la réception',t=>{
  const {s,b}=banc(t);
  fs.mkdirSync(join(s.dossier,'operation.verrou'));
  assert.throws(()=>recevoir(s,[b]));
  fs.rmdirSync(join(s.dossier,'operation.verrou'));
  fs.writeFileSync(join(s.base,'WORKFLOW.md'),'modifié');
  assert.equal(bilan(s).etat,'divergence');
  assert.throws(()=>recevoir(s,[b]),/socle-modifie/);
});

test('V47 une réparation exige la signature et la divergence exactes, la copie reste archivée',async t=>{
  const {s,privateKey}=banc(t);
  const {sign}=await import('node:crypto');
  s.cfg.hote='atelier';
  fs.chmodSync(s.f,0o600);fs.writeFileSync(s.f,'édition locale');
  const {revision,divergence}=bilan(s);
  const reparation={organisation:s.cfg.organisation,revision,divergence,cible:'atelier'};
  const signature=sign(null,Buffer.from(JSON.stringify(reparation)),privateKey).toString('base64');
  assert.throws(()=>recevoir(s,[{reparation,signature:'a'}]));
  assert.equal(recevoir(s,[{reparation,signature}]).etat,'conforme');
  assert.throws(()=>recevoir(s,[{reparation,signature}]));
  assert.equal(fs.readFileSync(join(s.dossier,'divergence-'+divergence+'.md'),'utf8'),'édition locale');
});

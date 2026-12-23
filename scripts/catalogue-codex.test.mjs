import test from 'node:test';
import assert from 'node:assert/strict';
import { comparer, synchroniser, auRepos, pages, catalogueCodex } from './catalogue-codex.mjs';

const disque = { models: ['a/opus','b/opus','astra'].map(slug => ({slug,visibility:'list'})).concat({slug:'ancien',visibility:'hide'}) };
const conforme = comparer(disque, [{id:'astra'},{id:'a/opus'},{id:'b/opus'}]);
const ecart = comparer(disque, [{id:'astra'},{id:'a/opus'},{id:'b/ancien'}]);
function banc(changements={}) {
  let compte=0;
  return { lire:async()=>ecart, libre:async()=>true, service:()=>123, pause:async()=>{},
    redemarrer:()=>++compte, relire:async()=>conforme, compte:()=>compte, ...changements };
}
test('4.9.4 · identifiants complets, ordre libre, versions remplacées à nombre égal', () => {
  assert.equal(conforme.etat,'conforme');
  assert.deepEqual(ecart.absents,['b/opus']);
  assert.deepEqual(ecart.perimes,['b/ancien']);
  assert.throws(()=>comparer(disque,[]));
  assert.throws(()=>comparer(disque,[{id:'a'},{id:'a'}]));
});
test('4.9.4 · catalogue paginé et curseur incohérent', async () => {
  const lire = async (_,p)=>p.cursor ? {data:[2]} : {data:[1],nextCursor:'suite'};
  assert.deepEqual(await pages(lire,'model/list'),[1,2]);
  await assert.rejects(pages(async()=>({data:[],nextCursor:'boucle'}),'model/list'));
});
test('4.9.4 · aucune reprise si un seul chat travaille ou si son état est inconnu',async()=>{
  for (const type of ['idle','active','systemError',undefined]) {
    const lire=async(m,p)=>m==='thread/loaded/list'?{data:['a','b']}:{thread:{id:p.threadId,status:{type:p.threadId==='a'?'idle':type}}};
    assert.equal(await auRepos(lire),type==='idle');
  }
  await assert.rejects(auRepos(async()=>{throw Error('déconnecté');}));
});
test('4.9.4 · lecture seule, serveur conforme, activité tardive ou autre processus',async()=>{
  let n=0;
  for (const b of [banc({lire:async()=>conforme}),banc({libre:async()=>false}),banc({libre:async()=>++n===1}),banc({service:()=>null}),banc({service:()=>++n}),banc({lire:async()=>++n%2?ecart:conforme})]) {
    await synchroniser(b,true);
    assert.equal(b.compte(),0);
  }
  const b=banc();
  assert.equal((await synchroniser(b)).etat,'écart');
  assert.equal(b.compte(),0);
  assert.equal((await catalogueCodex({hote:'local'},true)).etat,'hors atelier');
  assert.equal((await catalogueCodex({hote:'atelier',profil_type:'personnel'},true)).etat,'hors atelier');
});
test('4.9.4 · après reprise vérifier les identifiants d’origine et refuser un écart persistant',async()=>{
  const b=banc();
  assert.equal((await synchroniser(b,true)).actualise,true);
  assert.equal(b.compte(),1);
  for (const r of [ecart,{...conforme,attendus:['autre']}])
    await assert.rejects(synchroniser(banc({relire:async()=>r}),true));
  assert.equal((await synchroniser(banc({redemarrer:()=>false}),true)).etat,'différé');
});

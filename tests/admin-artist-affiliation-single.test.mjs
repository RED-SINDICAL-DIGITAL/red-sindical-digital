import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {sqliteD1} from './sqlite-d1.mjs';
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(await readFile(new URL('../worker.js',import.meta.url),'utf8')).toString('base64'));
const synthetic=[{id:'ART-QA-A',nombre:'Ficha sintética A',visible:true,estado:'publicado',afiliado_verificado:false},{id:'ART-QA-B',nombre:'Ficha sintética B',visible:false,estado:'oculto',claimed:true,afiliado_verificado:true},{id:'ART-QA-FEED',nombre:'Canal externo sintético',discovered:true,visible:true}];
async function setup(t){
 const DB=sqliteD1();t.after(()=>DB.close());
 await DB.prepare('CREATE TABLE settings(key TEXT PRIMARY KEY,value_json TEXT NOT NULL,updated_at TEXT NOT NULL)').run();
 await DB.prepare('CREATE TABLE audit_log(actor_type TEXT,actor_name TEXT,action TEXT,entity_type TEXT,entity_id TEXT,meta_json TEXT,created_at TEXT)').run();
 const initial=JSON.stringify(synthetic);
 const map=new Map([['artistas',initial],['artist_access_QAonly',JSON.stringify({artist_id:'ART-QA-A'})]]);
 const kvWrites=[];
 const env={DB,ADMIN_KEY:'solo-local-qa',UADAV_DB:{get:async k=>map.get(k)??null,put:async(k,v)=>{kvWrites.push(k);map.set(k,v)}}};
 const request=async(route,method='GET',body,admin=true)=>{
  const r=await worker.fetch(new Request('https://solo-qa.example/api/'+route,{method,headers:{'Content-Type':'application/json',...(admin?{Authorization:'Bearer solo-local-qa'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})}),env,{});
  return {status:r.status,data:await r.json(),cache:r.headers.get('cache-control')};
 };
 return {DB,map,initial,kvWrites,env,request,edit:(id,verified,revision)=>request('admin/artist-affiliation','PUT',{id,verified,revision}),current:id=>request('admin/artist-affiliation?id='+id),rights:()=>request('artist/rights?token=QAonly','GET',undefined,false)};
}
test('confirma y revierte solo la afiliación, sin escribir catálogo ni la ficha vecina',async t=>{
 const q=await setup(t);
 assert.equal((await q.rights()).data.enabled,false);
 assert.equal((await q.current('ART-QA-A')).data.revision,0);
 const set=await q.edit('ART-QA-A',true,0);assert.equal(set.status,200);assert.equal(set.data.revision,1);assert.equal(set.cache,'no-store');
 assert.equal((await q.rights()).data.enabled,true);
 assert.equal((await q.current('ART-QA-B')).data.verified,true);
 assert.equal((await q.request('public/artista?id=ART-QA-A')).data.afiliado_verificado,true);
 const inventory=await q.request('public/artistas');assert.equal(inventory.data.find(x=>x.id==='ART-QA-A').afiliado_verificado,true);assert.equal(inventory.data.some(x=>x.id==='ART-QA-B'),false);
 assert.equal((await q.edit('ART-QA-A',false,0)).status,409);
 assert.equal((await q.edit('ART-QA-A',false,1)).data.revision,2);assert.equal((await q.rights()).data.enabled,false);
 assert.equal((await q.edit('ART-QA-A',false,2)).data.changed,false);
 assert.deepEqual((await q.DB.prepare('SELECT entity_id FROM audit_log').all()).results.map(x=>x.entity_id),['ART-QA-A','ART-QA-A']);
 assert.equal((await q.request('admin/artist-affiliation')).data.items.length,1);
 assert.equal(q.map.get('artistas'),q.initial);assert.deepEqual(q.kvWrites,[]);
});
test('requiere Admin y rechaza canal externo, campos adicionales y ausencia de D1',async t=>{
 const q=await setup(t);
 const p={id:'ART-QA-A',verified:true,revision:0};
 assert.equal((await q.request('admin/artist-affiliation','PUT',p,false)).status,401);
 assert.equal((await q.request('admin/artist-affiliation','PUT',{...p,visible:true})).status,400);
 assert.equal((await q.request('admin/artist-affiliation','PUT',{...p,verified:'true'})).status,400);
 assert.equal((await q.edit('ART-QA-FEED',true,0)).status,404);
 assert.equal((await q.edit('ART-DESCONOCIDO',true,0)).status,404);
 assert.deepEqual((await q.DB.prepare('SELECT * FROM settings').all()).results,[]);
 delete q.env.DB;
 assert.equal((await q.edit('ART-QA-A',true,0)).status,503);
 assert.deepEqual(q.kvWrites,[]);
});
test('dos cambios concurrentes con la misma revisión solo generan una modificación y un registro',async t=>{
 const q=await setup(t);
 const results=await Promise.all([q.edit('ART-QA-A',true,0),q.edit('ART-QA-A',true,0)]);
 assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
 assert.equal((await q.DB.prepare('SELECT * FROM audit_log').all()).results.length,1);
 assert.deepEqual(q.kvWrites,[]);
});
test('si falla la auditoría, la transacción devuelve error y no deja aplicada la afiliación',async t=>{
 const q=await setup(t);
 await q.DB.prepare("CREATE TRIGGER reject_audit BEFORE INSERT ON audit_log BEGIN SELECT RAISE(ABORT,'qa audit unavailable'); END").run();
 assert.equal((await q.edit('ART-QA-A',true,0)).status,503);
 assert.equal((await q.current('ART-QA-A')).data.verified,false);
 assert.deepEqual((await q.DB.prepare('SELECT * FROM settings').all()).results,[]);
 assert.deepEqual(q.kvWrites,[]);
});

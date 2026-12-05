// Ensayo opcional: Miniflare 4.20260730.0, todo local y con datos sintéticos.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {Miniflare} from 'miniflare';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=await fs.readFile(path.join(root,'worker.js'),'utf8');
const mf=new Miniflare({
 modules:true, script:source, host:'127.0.0.1', port:0,
 compatibilityDate:'2026-08-06', bindings:{ADMIN_KEY:'solo-qa-sintetica-local'},
 d1Databases:{DB:'00000000-0000-4000-8000-000000000a11'},kvNamespaces:{UADAV_DB:'qa-sintetico-afiliacion'}
});
try {
 const [url,DB,KV]=await Promise.all([mf.ready,mf.getD1Database('DB'),mf.getKVNamespace('UADAV_DB')]);
 const schema=t=>source.match(new RegExp('CREATE TABLE IF NOT EXISTS '+t+' \\(.*?\\);','s'))?.[0];
 for(const table of ['settings','audit_log']){assert.ok(schema(table));await DB.prepare(schema(table)).run();}
 const rows=[
  {id:'ART-QA-CANARY',nombre:'Ficha sintética local',visible:true,estado:'publicado',afiliado_verificado:false},
  {id:'ART-QA-VECINA',nombre:'Ficha vecina local',visible:false,estado:'oculto',afiliado_verificado:true}
 ];
 const original=JSON.stringify(rows);
 await KV.put('artistas',original);
 const request=async(p,method='GET',body)=>{
  const r=await fetch(new URL('/api/'+p,url),{method,headers:{authorization:'Bearer solo-qa-sintetica-local','content-type':'application/json'},...(body&&{body:JSON.stringify(body)})});
  return {status:r.status,data:await r.json(),cache:r.headers.get('cache-control')};
 };
 const endpoint='admin/artist-affiliation';
 const edit=(verified,revision)=>request(endpoint,'PUT',{id:rows[0].id,verified,revision});
 const lookup=id=>request(endpoint+'?id='+id);
 assert.equal((await lookup(rows[0].id)).data.verified,false);
 const results=await Promise.all([edit(true,0),edit(true,0)]);
 assert.deepEqual(results.map(a=>a.status).sort(),[200,409]);assert.equal(results.find(a=>a.status===200).cache,'no-store');
 assert.equal((await lookup(rows[0].id)).data.verified,true);
 const cats=(await request('public/artistas')).data;
 assert.equal(cats.find(x=>x.id===rows[0].id).afiliado_verificado,true);
 assert.equal(cats.some(x=>x.id===rows[1].id),false);
 assert.equal((await lookup(rows[1].id)).data.verified,true);
 assert.equal(await KV.get('artistas'),original);
 assert.equal((await edit(false,1)).data.revision,2);
 await DB.prepare("CREATE TRIGGER qa_failed_audit BEFORE INSERT ON audit_log BEGIN SELECT RAISE(ABORT,'qa audit unavailable'); END").run();
 assert.equal((await edit(true,2)).status,503);
 const after=await lookup(rows[0].id);assert.equal(after.data.revision,2);assert.equal(after.data.verified,false);
 const audits=await DB.prepare('SELECT entity_id FROM audit_log ORDER BY id').all();
 assert.deepEqual(audits.results.map(x=>x.entity_id),[rows[0].id,rows[0].id]);
 assert.equal(await KV.get('artistas'),original);
 console.log('PASS workerd/D1/KV local: confirmación, conflicto, catálogo intacto, reversión y rollback por falla de auditoría');
}finally{await mf.dispose();}

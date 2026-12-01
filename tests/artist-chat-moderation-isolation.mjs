import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {sqliteD1} from './sqlite-d1.mjs';
globalThis.crypto ||= webcrypto;
const source=await readFile(new URL('../worker.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const DB=sqliteD1(),kv=new Map();
kv.set('moderation_settings',JSON.stringify({enabled:false}));
const env={DB,ADMIN_KEY:'local-admin-secret',UADAV_DB:{get:async key=>kv.get(key)||null,put:async(key,v)=>kv.set(key,v)}};
const call=async(path,method='GET',body,auth='')=>{const r=await worker.fetch(new Request('https://isolated.example/api/'+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},...(body?{body:JSON.stringify(body)}:{})}),env,{});return {status:r.status,data:await r.json()}};
try{
 await call('health');
 const artist='A-SAFE';
 kv.set('artist_audience_'+artist,JSON.stringify([{id:'LEGACY-KV',artist_id:artist,message:'Legacy entry',status:'visible'}]));
 const blocked=await call('artist/audience-chat','POST',{artist_id:artist,alias:'Test',message:'Mensaje de prueba'});
 assert.equal(blocked.status,503,'chat is closed when moderation is disabled');
 const now=new Date().toISOString();
 await DB.prepare('INSERT INTO artist_audience_messages(id,artist_id,alias,message,status,created_at,data_json) VALUES(?,?,?,?,?,?,?)').bind('MSG-ISOLATED',artist,'Visitor','Hola','visible',now,'{}').run();
 const before=await call('artist/audience-chat?artist_id='+artist);
 assert.equal(before.status,200);assert.deepEqual(before.data.map(x=>x.id),['MSG-ISOLATED'],'old KV fallback is not publicly visible');
 assert.equal((await call('admin/artist-audience-chat','PUT',{id:'MSG-UNKNOWN',status:'hidden'},env.ADMIN_KEY)).status,404,'missing message cannot report success');
 assert.equal((await call('admin/artist-audience-chat','PUT',{id:'MSG-ISOLATED',status:'hidden'},env.ADMIN_KEY)).status,200);
 const after=await call('artist/audience-chat?artist_id='+artist);
 assert.equal(after.status,200);assert.deepEqual(after.data,[],'hidden message cannot be publicly read');
 assert.equal((await call('admin/artist-audience-chat','PUT',{id:'MSG-ISOLATED',status:'invalid'},env.ADMIN_KEY)).status,400);
 console.log('PASS: moderation pause closes artist chat, writes are confirmed in D1, missing update cannot claim success, old KV fallback stays private.');
}finally{DB.close()}

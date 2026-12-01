// Isolated contract against actual Worker source and in-memory SQLite. No external calls.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {sqliteD1} from './sqlite-d1.mjs';
globalThis.crypto ||= webcrypto;
const src=await readFile(new URL('../worker.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const DB=sqliteD1(),kv=new Map(),id='QA-ARTIST-FREE-OWNER',token='ART-local-free-owner-123456789';
const env={DB,ADMIN_KEY:'synthetic-admin-only',UADAV_DB:{get:async k=>kv.get(k)||null,put:async(k,v)=>kv.set(k,v)}};
const artist={id,nombre:'Artista sintético',rubro:'Música',visible:false,pro_active:false};
const setArtist=a=>kv.set('artistas',JSON.stringify([a]));
setArtist(artist);
kv.set('artist_access_'+token,JSON.stringify({artist_id:id,expires:Date.now()+3600000}));
async function call(method='GET',body,credential=token){
 const r=await worker.fetch(new Request('https://isolated.example/api/artist/workspace',{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+credential},...(body?{body:JSON.stringify(body)}:{})}),env,{});
 return {status:r.status,data:await r.json()};
}
try{
 const initial=await call();
 assert.equal(initial.status,200);
 assert.equal(initial.data.pro,false);
 const data=structuredClone(initial.data.data);
 data.quotes=[{id:'QA-QUOTE',client:'PRIVATE CLIENT',fee:'1000',payment_notes:'PRIVATE NOTE'}];
 data.agenda=[{id:'QA-DATE',date:'2099-12-01',status:'Consultada'}];
 data.leads=[{id:'QA-LEAD',client:'PRIVATE LEAD'}];
 const body={revision:0,data};
 assert.equal((await call('PUT',body)).status,403,'Unclaimed artist must not edit');
 setArtist({...artist,claimed:true,claim_status:'pending'});
 assert.equal((await call('PUT',body)).status,403,'Pending artist must not edit');
 setArtist({...artist,claimed:true,claim_status:'approved'});
 const saved=await call('PUT',body);
 assert.equal(saved.status,200,'Approved free artist should edit private data without PRO');
 assert.equal(saved.data.revision,1);
 assert.equal((await call('PUT',body)).status,409,'Revision conflicts must block overwrite');
 const after=await call();
 assert.equal(after.data.data.quotes[0].client,'PRIVATE CLIENT');
 assert.equal(after.data.data.quotes[0].payment_notes,'PRIVATE NOTE');
 assert.equal(after.data.data.agenda[0].date,'2099-12-01');
 assert.equal(after.data.data.leads[0].client,'PRIVATE LEAD');
 assert.equal((await call('PUT',{revision:1,data},'ART-wrong-token')).status,401,'Invalid token must not edit');
 setArtist({...artist,claimed:true,claim_status:'revoked'});
 assert.equal((await call('PUT',{revision:1,data})).status,403,'Revoked artist must not edit');
 const final=await call();
 assert.equal(final.data.revision,1);
 assert.equal(final.data.published,false);
 console.log('PASS actual Worker + SQLite: free approved owner saves private tools; unclaimed/pending/revoked/wrong-token and conflict blocked; history kept private.');
}finally{DB.close()}

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './sqlite-d1.mjs';
const file=process.argv[2];
if(!file)throw Error('Pasá el candidato del Worker como primer argumento.');
const {default:worker}=await import(pathToFileURL(resolve(file)).href);
const DB=sqliteD1(), kv=new Map(), id='QA-ARTIST-STORE-TRANSFER', admin='fixture-only-admin';
const owner='UAC-'+'d'.repeat(64), recipient='UAC-'+'e'.repeat(64);
const env={DB,ADMIN_KEY:admin,UADAV_DB:{get:async k=>kv.get(k)??null,put:async(k,v)=>kv.set(k,v),delete:async k=>kv.delete(k)}};
const originalFetch=globalThis.fetch; globalThis.fetch=async()=>{throw Error('External requests disabled in this test');};
async function call(route,method='GET',data,token=''){
 const response=await worker.fetch(new Request('https://qa.invalid/api/'+route,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{})}),env,{waitUntil:p=>p.catch(()=>{})});
 return {status:response.status,json:await response.json(),cache:response.headers.get('Cache-Control')};
}
async function chain(){
 kv.set('artistas',JSON.stringify([{id,nombre:'Ficha de transferencia QA',visible:true,estado:'publicado'}]));
 await DB.prepare(await readFile(new URL('../scripts/worker-patches/artist-store-schema.sql',import.meta.url),'utf8')).run();
 for(const a of [owner,recipient])assert.equal((await call('account','POST',{data:{}},a)).status,200);
 const claim=async(n,t)=>call('artista/claim','POST',{artist_id:id,name:n,email:n+'@example.invalid'},t);
 const first=await claim('Titular',owner),second=await claim('Adjudicatario',recipient);assert.equal(first.status,200);assert.equal(second.status,200);
 const confirm=await call('admin/artist-claims','PUT',{id:first.json.id,status:'approved',review_note:'Verificación ficticia',confirm_conflict:true},admin);assert.equal(confirm.status,200);
 const session=async(account)=>call('account/artist-session','POST',{artist_id:id},account);
 const s=await session(owner);assert.equal(s.status,200);const old=s.json.token;
 const pub=()=>call('public/artist-store?artist_id='+id), save=(token,url,revision)=>call('artist/store','PUT',{url,revision,enabled:true},token);
 assert.equal((await save(old,'https://example.com/original',0)).status,200);
 assert.deepEqual((await pub()).json,{enabled:true,url:'https://example.com/original'});
 const move=await call('admin/artist-ownership/transfer','POST',{claim_id:second.json.id,reason:'Transferencia autorizada de prueba',confirm_transfer:true},admin);assert.equal(move.status,200);
 assert.deepEqual((await pub()).json,{enabled:false});
 assert.ok([401,403].includes((await call('artist/store','GET',undefined,old)).status));
 const nextSession=await session(recipient);assert.equal(nextSession.status,200);
 const next=nextSession.json.token;const settings=await call('artist/store','GET',undefined,next);
 assert.equal(settings.status,200,'the new owner can open store settings after the actual transfer');
 assert.deepEqual(settings.json,{enabled:false,url:'',revision:0},'the new owner never inherits the first shop');
 assert.equal((await save(next,'https://example.org/nueva',0)).status,200);
 const live=await pub();assert.deepEqual(live.json,{enabled:true,url:'https://example.org/nueva'});assert.match(live.cache,/private, no-store/);
 console.log('OK: transferencia administrada; tienda anterior oculta y nueva tienda solo del titular actual.');
}
try{await chain()}finally{DB.close();globalThis.fetch=originalFetch}

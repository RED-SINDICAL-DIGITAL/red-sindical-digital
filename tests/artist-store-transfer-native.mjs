import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Miniflare} from 'miniflare';
// Local integration only. Do not use the generated worker as a release artifact.
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const baseline=await readFile(resolve(root,'worker.js'),'utf8');
const routes=await readFile(resolve(root,'scripts/worker-patches/artist-store-route.inc'),'utf8');
const anchor="    if(path==='/api/artist/workspace' || path==='/api/artist/assistant'";
assert.equal(baseline.split(anchor).length,2,'The versioned Worker must have exactly one insertion anchor');
assert.ok(!baseline.includes("path==='/api/artist/store'"),'The shop routes must not be duplicated');
const compiled=baseline.replace(anchor,()=>routes.trimEnd()+'\n'+anchor);
console.log('Offline QA Worker SHA-256 '+createHash('sha256').update(compiled).digest('hex'));
const id='QA-ARTIST-STORE-TRANSFER',admin='fixture-only-admin';
const owner='UAC-'+'d'.repeat(64), recipient='UAC-'+'e'.repeat(64);
const mf=new Miniflare({workers:[
 {name:'tienda-qa',modules:true,script:compiled,compatibilityDate:'2026-04-15',
 d1Databases:['DB'],kvNamespaces:['UADAV_DB'],bindings:{ADMIN_KEY:admin},outboundService:'bloquear-salidas'},
 {name:'bloquear-salidas',modules:true,script:'export default {fetch(){return new Response("Disabled in QA",{status:503})}}'}
]});
let DB,kv;
async function call(route,method='GET',data,token=''){
 const response=await mf.dispatchFetch('http://localhost/api/'+route,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const raw=await response.text();
 let json;try{json=JSON.parse(raw)}catch{throw Error('Non JSON for '+route+': '+raw.slice(0,420))}
 return {status:response.status,json,cache:response.headers.get('Cache-Control')};
}
async function chain(){
 await kv.put('artistas',JSON.stringify([{id,nombre:'Ficha de transferencia QA',visible:true,estado:'publicado'}]));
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
 const paused=await call('artist/store','PUT',{url:'https://example.org/nueva',revision:1,enabled:false},next);
 assert.equal(paused.status,200);
 assert.deepEqual((await pub()).json,{enabled:false});
 console.log('OK: transferencia real, no herencia, nueva Tienda habilitada y luego ocultada.');
}
try{DB=await mf.getD1Database('DB');kv=await mf.getKVNamespace('UADAV_DB');await chain()}finally{await mf.dispose()}

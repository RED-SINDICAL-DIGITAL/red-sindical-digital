const { Miniflare }=require('miniflare'),fs=require('node:fs'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const source=fs.readFileSync(process.env.UADAV_WORKER_BASE,'utf8');
assert.equal(createHash('sha256').update(source).digest('hex'),'de4994a62701d2167ace4df9f7f2f81d257d5242e6ce50b5c7ae96a68b7dac69');
const key='qa-advertising-admin-only',out=[];
const m=new Miniflare({workers:[{name:'ads',modules:true,script:source,compatibilityDate:'2026-08-27',bindings:{ADMIN_KEY:key},kvNamespaces:{UADAV_DB:'ads-kv-only-qa'},d1Databases:{DB:'ads-d1-only-qa'},outboundService:async req=>{out.push(req.url);return new Response('Blocked',{status:503})}}]});
(async()=>{try{
 const w=await m.getWorker('ads'),kv=await m.getKVNamespace('UADAV_DB','ads');
 const before={top:{activo:true,html:'Pieza anterior',campo:'conservar'},footer:{activo:false,html:'Archivo'},custom:{x:1}};
 await kv.put('banners',JSON.stringify(before));
 const request=(method,body,admin)=>w.fetch('https://qa-uadav.example.invalid/api/banners',{method,headers:{'Content-Type':'application/json',...(admin?{Authorization:'Bearer '+key}:{})},...(body?{body:JSON.stringify(body)}:{})});
 assert.deepEqual(await (await request('GET')).json(),before);
 const after={...before,top:{...before.top,image_url:'https://example.invalid/nuevo.png',html:'<img src="https://example.invalid/nuevo.png" alt="Publicidad: Superior" loading="lazy">'}};
 assert.equal((await request('POST',after)).status,401);
 assert.deepEqual(await (await request('GET')).json(),before);
 assert.equal((await (await request('POST',after,true)).json()).success,true);
 assert.deepEqual(await (await request('GET')).json(),after);
 for(const url of ['cartelera_slider','bolsa_trabajo','radios','health'])assert.equal((await w.fetch('https://qa-uadav.example.invalid/api/'+url)).status,200,url);
 assert.deepEqual(out,[]);console.log('Worker exacto: GET/guardado autorizado/anónimo rechazado, metadatos intactos y paridad de Cartelera/Bolsa/Radio. Sin red externa.');
}finally{await m.dispose()}})().catch(e=>{console.error(e);process.exitCode=1});

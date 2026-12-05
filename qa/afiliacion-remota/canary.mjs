import candidate from '../../worker.js';
const secretHash='a83e0c1500b78cb9fc0ec8276ac4bc92abafea136d467d51d46725e4b999461f';
const rows=[{id:'ART-QA-CANARY',nombre:'Ficha sintética',visible:true,estado:'publicado',afiliado_verificado:false},{id:'ART-QA-VECINA',nombre:'Ficha de control',visible:false,estado:'oculto',afiliado_verificado:true}];
const cat=JSON.stringify(rows);
const DDL=[
 "CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value_json TEXT NOT NULL DEFAULT '{}',updated_at TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT, actor_type TEXT,actor_name TEXT,action TEXT NOT NULL,entity_type TEXT,entity_id TEXT,meta_json TEXT NOT NULL DEFAULT '{}',created_at TEXT NOT NULL)"
];
const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'};
const fail=code=>{throw new Error(code)};
export default {async fetch(req,env,ctx){
 if(req.method!=='POST'||new URL(req.url).pathname!=='/qa')return new Response('Not found',{status:404,headers});
 const raw=req.headers.get('x-qa-nonce')||'';
 if(raw.length!==64)return new Response('Not found',{status:404,headers});
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==secretHash)return new Response('Not found',{status:404,headers});
 let count=0;
 const check=(condition,label)=>{if(!condition)fail(label);count++};
 try {
  for(const s of DDL) await env.DB.prepare(s).run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS canary_once(id INTEGER PRIMARY KEY)').run();
  const lock=await env.DB.prepare('INSERT OR IGNORE INTO canary_once(id) VALUES (1)').run();
  if(lock.meta.changes!==1)return Response.json({error:'completed or in progress'},{status:409,headers});
  let attempts=0;
  const simulatedKV={get:async k=>k==='artistas'?cat:null,put:async()=>{attempts++;fail('catalog write attempted')}};
  const run=async (route,method='GET',body)=>{
   const d=await candidate.fetch(new Request(new URL('/api/'+route,req.url),{method,headers:{Authorization:'Bearer '+raw,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),{DB:env.DB,ADMIN_KEY:raw,UADAV_DB:simulatedKV},ctx);
   return {status:d.status,data:await d.json(),cache:d.headers.get('cache-control')};
  };
  const route='admin/artist-affiliation', id=rows[0].id;
  const read=(record=id)=>run(route+'?id='+record);
  const edit=(verified,revision)=>run(route,'PUT',{id,verified,revision});
  check((await read()).data.verified===false,'initial value');
  const res=await Promise.all([edit(true,0),edit(true,0)]);
  check(res.map(r=>r.status).sort().join(',')==='200,409','revision conflict');
  check(res.find(r=>r.status===200).cache==='no-store','cache policy');
  check((await read()).data.verified===true,'persisted affiliation');
  check((await read(rows[1].id)).data.verified===true,'neighbor preserved');
  const publicRows=(await run('public/artistas')).data;
  check(publicRows.find(r=>r.id===id)?.afiliado_verificado===true,'public effective value');
  check(!publicRows.some(r=>r.id===rows[1].id),'hidden neighbor not exposed');
  check((await edit(false,1)).data.revision===2,'reversal');
  await env.DB.prepare("CREATE TRIGGER qa_failed_audit BEFORE INSERT ON audit_log BEGIN SELECT RAISE(ABORT,'qa audit unavailable'); END").run();
  check((await edit(true,2)).status===503,'audit error');
  const after=(await read()).data;
  check(after.verified===false&&after.revision===2,'failed audit rolled back');
  const log=await env.DB.prepare('SELECT entity_id FROM audit_log ORDER BY id').all();
  check(log.results.length===2&&log.results.every(r=>r.entity_id===id),'audited only canary');
  check(attempts===0,'no catalogue writes');
  return Response.json({ok:true,checks:count,worker:'exact candidate',d1:'cloud isolated',kv:'synthetic read-only fixture'},{headers});
 }catch (e){return Response.json({ok:false,checks:count,reason:String(e.message).slice(0,100)},{status:500,headers});}
}};

import assert from 'node:assert/strict';
import {sqliteD1} from './sqlite-d1.mjs';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const original=await readFile(process.env.UADAV_WORKER_BASE||'worker.js','utf8');
const hash=createHash('sha256').update(original).digest('hex');
assert.equal(hash,'e8e92443ac4170bc1b82e5326de863bc198b551437b2bf180292e2e8213de5c5','Usá la copia exacta del Worker de producción da179cbf');
const patch=await readFile(new URL('../docs/patches/admin-bolsa-visibilidad.patch',import.meta.url),'utf8');
const old=patch.split('\n').filter(l=>l.startsWith('-')&&!l.startsWith('---')).map(l=>l.slice(1)).join('\n');
const replacement=patch.split('\n').filter(l=>l.startsWith('+')&&!l.startsWith('+++')).map(l=>l.slice(1)).join('\n');
assert.equal(original.split(old).length,2);
const load=async source=>(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default;
const legacy=await load(original),fixed=await load(original.replace(old,replacement));
for(const [worker,patched] of [[legacy,false],[fixed,true]]){
 const DB=sqliteD1(),kv=new Map(),env={DB,ADMIN_KEY:'synthetic-admin-local',UADAV_DB:{get:async k=>kv.get(k)||null,put:async(k,v)=>kv.set(k,v)}};
 const call=async(route,method='GET',body,access='')=>{
  const headers={'Content-Type':'application/json','CF-Connecting-IP':'203.0.113.10'};
  if(access)headers.Authorization='Bearer '+access;
  const r=await worker.fetch(new Request('https://qa.example.invalid/api/'+route,{method,headers,...(body?{body:JSON.stringify(body)}:{})}),env,{});
  return {status:r.status,body:await r.json(),cache:r.headers.get('Cache-Control')};
 };
 const admin=(r,m,b)=>call(r,m,b,env.ADMIN_KEY);
 try{
  const created=await admin('bolsa_trabajo','POST',{titulo:'Oportunidad ficticia',descripcion:'Prueba aislada',contacto:'qa@example.invalid'});
  assert.equal(created.status,200);const id=created.body.item.id;
  assert.deepEqual((await call('bolsa_trabajo')).body.map(j=>j.id),[id]);
  assert.equal((await admin('bolsa_trabajo','PUT',{id,activo:false})).body.item.activo,false);
  assert.deepEqual((await call('bolsa_trabajo')).body,[]);
  assert.deepEqual((await admin('bolsa_trabajo')).body,[]);
  if(!patched){assert.deepEqual((await admin('bolsa_trabajo?admin=1')).body,[]);console.log('Original: el Admin pierde la ficha cuando la oculta.');continue;}
  for(const key of ['', 'wrong']){
   const denial=await call('bolsa_trabajo?admin=1','GET',null,key);
   assert.equal(denial.status,401);assert.equal(denial.body.items,undefined);assert.match(denial.cache,/no-store/);
  }
  const hidden=await admin('bolsa_trabajo?admin=1');assert.equal(hidden.status,200);assert.equal(hidden.body.visibility_supported,true);assert.equal(hidden.body.items[0].id,id);assert.equal(hidden.body.items[0].activo,false);assert.match(hidden.cache,/private, no-store/);
  assert.equal((await admin('bolsa_trabajo','PUT',{id,titulo:'Editada mientras estaba oculta'})).body.item.activo,false);
  assert.deepEqual((await call('bolsa_trabajo')).body,[]);
  assert.notEqual((await call('bolsa_trabajo/postular','POST',{job_id:id,nombre:'QA',email:'qa@example.invalid'})).status,200);
  assert.equal((await admin('bolsa_trabajo','PUT',{id,activo:true})).body.item.activo,true);
  const restored=(await call('bolsa_trabajo')).body;assert.equal(restored.length,1);assert.equal(restored[0].id,id);assert.equal(restored[0].titulo,'Editada mientras estaba oculta');
  console.log('Candidato: 401 sin acceso, listado Admin no cacheable, ocultar, editar sin publicar, bloquear postulación y restaurar la misma ficha.');
 }finally{DB.close()}
}

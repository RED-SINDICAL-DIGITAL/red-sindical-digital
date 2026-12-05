import assert from 'node:assert/strict';
import {sqliteD1} from './sqlite-d1.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
if(!process.env.UADAV_CARTELERA_QA)throw Error('Definí UADAV_CARTELERA_QA con el directorio del ensayo aislado.');
const qa=resolve(process.env.UADAV_CARTELERA_QA);
const oldWorker=(await import(pathToFileURL(resolve(qa,'worker-original.mjs')))).default;
const candidate=(await import(pathToFileURL(resolve(qa,'worker-candidate.mjs')))).default;
const rescue=(await import(pathToFileURL(resolve(qa,'worker-rescue.mjs')))).default;
const DB=sqliteD1(),kv=new Map();
const env={DB,ADMIN_KEY:'isolated-events-admin',UADAV_DB:{get:async k=>kv.get(k)||null,put:async(k,v)=>kv.set(k,v)}};
const ADMIN=env.ADMIN_KEY;
const event={id:'EV-ONLY-QA',titulo:'Escenario ficticio QA',fecha:'2028-10-11',lugar:'Sala QA',estado:'published',link_compra:'https://tickets.example.invalid/qa',ticket_mode:'external'};
const type='https://qa.example.invalid';
async function call(worker,path,method='GET',body,key){
 const headers={'Content-Type':'application/json','CF-Connecting-IP':'203.0.113.20'};
 if(key)headers.Authorization='Bearer '+key;
 const r=await worker.fetch(new Request(type+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})}),env,{});
 const text=await r.text();let data;try{data=JSON.parse(text)}catch{data=text}
 return{status:r.status,data,cache:r.headers.get('Cache-Control')};
}
const seed=(e=event)=>{for(const key of ['eventos_publicados','cartelera_aprobada','eventos_pendientes'])kv.set(key,JSON.stringify([e]))};
const api=(...args)=>call(candidate,...args);
const admin=(p,m,b)=>api(p,m,b,ADMIN);
const visibility='/api/admin/events/visibility';
const publicRoutes=['/api/cartelera','/api/evento?id='+event.id,'/api/cartelera_aprobada','/api/eventos_publicados','/api/public/federated-feed?kind=event','/sitemap.xml','/api/collections'];
async function expectedVisible(worker,visible,routes=publicRoutes){
 for(const path of routes){
  const r=await call(worker,path);
  assert.equal(JSON.stringify(r.data).includes(event.id),visible,path+': '+JSON.stringify(r.data).slice(0,230));
  assert.equal(r.status,path.startsWith('/api/evento?')&&!visible?404:200,path);
 }
}
try{
 seed({...event,estado:'hidden'});
 const legacy=await call(oldWorker,'/api/cartelera','PUT',{id:event.id,titulo:'Edición anterior'},ADMIN);
 assert.equal(legacy.data.item.estado,'published');
 await expectedVisible(oldWorker,true,publicRoutes.slice(0,2));
 console.log('Antes: edición ordinaria de un oculto lo repone en lista y enlace directo.');

 seed();
 kv.set('collections',JSON.stringify([{id:'COLECCION-QA',active:true,mode:'query',query:'ficticio'}]));
 await expectedVisible(candidate,true);
 for(const key of [undefined,'incorrecto']){
  assert.equal((await api(visibility,'POST',{id:event.id,action:'hide'},key)).status,401);
  assert.equal((await api(visibility,'GET',undefined,key)).status,401);
 }
 assert.equal((await admin(visibility,'POST',{id:'INEXISTENTE',action:'hide'})).status,404);
 const hide=await admin(visibility,'POST',{id:event.id,action:'hide'});
 assert.equal(hide.status,200);assert.equal(hide.data.item.estado,'hidden');assert.match(hide.cache,/no-store/);
 await expectedVisible(candidate,false);
 assert.equal((await admin(visibility)).data.items.find(e=>e.id===event.id).estado,'hidden');
 assert.equal((await admin('/api/cartelera','PUT',{id:event.id,titulo:'Editado en oculto',estado:'published'})).status,200);
 await expectedVisible(candidate,false);
 // The pending snapshot predates the edit: approving a feature must not roll it back or publish it.
 const featured=await admin('/api/eventos','PUT',{id:event.id,action:'feature_paid',destacado_pagado:true,destacado_hasta:'2028-11-01'});
 assert.equal(featured.status,200);assert.equal(featured.data.item.titulo,'Editado en oculto');assert.equal(featured.data.item.estado,'hidden');
 await expectedVisible(candidate,false);
 kv.set('eventos_pendientes',JSON.stringify([event]));
 const rejected=await admin('/api/eventos','PUT',{id:event.id,action:'reject_feature'});
 assert.equal(rejected.status,200);assert.equal(rejected.data.item.estado,'hidden');assert.equal(rejected.data.item.link_compra,event.link_compra);
 await expectedVisible(candidate,false);
 // A rollback to the old Worker by itself would ignore the hide state.
 await expectedVisible(oldWorker,true,publicRoutes.slice(0,2));
 console.log('Bloqueo de reversión: el Worker anterior vuelve a mostrar una ficha ocultada por la candidata.');
 // Route all reads and writes through the rescue version using the same D1/KV.
 const rescueCall=(p,m,b)=>call(rescue,p,m,b,ADMIN);
 const persisted=await DB.prepare("SELECT key,value_json,updated_at FROM settings WHERE key=?").bind('event-visibility:'+event.id).first();
 await expectedVisible(rescue,false);
 const restoredList=await rescueCall(visibility);
 assert.equal(restoredList.data.visibility_writable,false);
 assert.equal(restoredList.data.items.find(e=>e.id===event.id).estado,'hidden');
 for(const action of ['hide','publish']){
  assert.equal((await rescueCall(visibility,'POST',{id:event.id,action})).status,409);
 }
 assert.equal((await rescueCall('/api/cartelera','PUT',{id:event.id,titulo:'Editado en rescate',estado:'published'})).status,200);
 kv.set('eventos_pendientes',JSON.stringify([event]));
 assert.equal((await rescueCall('/api/eventos','PUT',{id:event.id,action:'reject_feature'})).data.item.estado,'hidden');
 assert.deepEqual(await DB.prepare("SELECT key,value_json,updated_at FROM settings WHERE key=?").bind('event-visibility:'+event.id).first(),persisted);
 await expectedVisible(rescue,false);
 console.log('Rescate: conserva el oculto en todos los accesos y bloquea activar/desactivar visibilidad, pero permite seguir editando el evento.');

 const brokenDB={...DB,prepare(query){if(query.startsWith("SELECT key FROM settings WHERE key LIKE"))throw Error('QA D1 unavailable');return DB.prepare(query)}};
 env.DB=brokenDB;
 for(const worker of [candidate,rescue])for(const path of ['/api/cartelera','/api/evento?id='+event.id]){
  const r=await call(worker,path);assert.ok(r.status>=500,path);assert.equal(JSON.stringify(r.data).includes(event.id),false);
 }
 env.DB=DB;
 assert.equal((await admin(visibility,'POST',{id:event.id,action:'publish'})).data.item.estado,'published');
 await expectedVisible(candidate,true);
 await expectedVisible(rescue,true);
 const final=await api('/api/evento?id='+event.id);
 assert.equal(final.data.titulo,'Editado en rescate');assert.equal(final.data.link_compra,event.link_compra);
 console.log('Candidata: lista, enlace, alias, federación y sitemap respetan ocultación; editar, aprobar y rechazar un destaque conservan estado y datos; restauración conserva el mismo ID.');
}finally{DB.close()}

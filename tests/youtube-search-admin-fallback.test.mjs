import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
const script=await readFile(new URL('../worker.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(script).toString('base64'));
const sample='abcdefghijk',sharedFetch=globalThis.fetch;
async function run(route,{enabled=true,key=true,iv='success',cached=false,cursor}={}){
 const cache=new Map([['youtube_api_enabled',JSON.stringify(enabled)]]);
 if(cached)cache.set('search_v910_rock',JSON.stringify([{external_id:sample}]));
 const calls=[];
 globalThis.fetch=async input=>{
  const target=new URL(input);
  if(target.pathname==='/api/v1/search'){
   calls.push(['invidious',target.searchParams.get('q')]);
   if(iv==='success')return Response.json([{videoId:sample,title:'Invidious prueba'}]);
   if(iv==='invalid')return Response.json([{title:'no tiene ID'}]);
   return Response.json({},{status:503});
  }
  if(target.hostname==='www.googleapis.com'&&target.pathname==='/youtube/v3/search'){
   calls.push(['youtube',target.searchParams.get('pageToken')]);
   return Response.json({items:[{id:{videoId:sample},snippet:{title:'YouTube prueba'}}],nextPageToken:'siguiente'});
  }
  assert.fail('Salida no contemplada en la prueba: '+target.hostname);
 };
 try{
  const r=await worker.fetch(new Request('https://aislado.example/api/'+route+'?q=rock'+(cursor?'&cursor='+encodeURIComponent(cursor):'')),{...(key?{YOUTUBE_API_KEY:'sintetica'}:{}),UADAV_DB:{get:async k=>cache.get(k)??null,put:async(k,v)=>cache.set(k,v)}},{});
  assert.equal(r.status,200);
  const data=await r.json();
  return {source:r.headers.get('X-UADAV-Search-Source')??data.source,data,calls};
 }finally{globalThis.fetch=sharedFetch;}
}
const routes=['public/search','youtube/search'];
for(const route of routes){
 test(route+' usa Invidious sin gastar cuota aunque YouTube esté activo',async()=>{
  const x=await run(route);assert.equal(x.source,'invidious');assert.ok(x.calls.length>0);assert.ok(x.calls.every(([what])=>what==='invidious'));
 });
 test(route+' no consulta Google si Admin apaga el respaldo, aunque haya clave',async()=>{
  for(const enabled of [false,'false']){
   const x=await run(route,{enabled,iv:'failure'});assert.equal(x.calls.filter(([what])=>what==='youtube').length,0);
   assert.deepEqual(Array.isArray(x.data)?x.data:x.data.content,[]);
  }
 });
 test(route+' consulta Google una vez si el respaldo está activo e Invidious no da resultados usables',async()=>{
  for(const iv of ['failure','invalid']){
   const x=await run(route,{iv});assert.equal(x.source,'youtube_api');assert.deepEqual(x.calls.slice(-1),[['youtube',null]]);assert.ok(x.calls.slice(0,-1).every(([w])=>w==='invidious'));
  }
 });
 test(route+' no consulta Google si no hay una clave',async()=>{
  const x=await run(route,{iv:'failure',key:false});assert.ok(x.calls.every(([w])=>w==='invidious'));
 });
}
test('youtube/search responde desde caché sin llamadas a ningún proveedor',async()=>{
 const x=await run('youtube/search',{cached:true,enabled:false});assert.equal(x.source,'cache');assert.deepEqual(x.calls,[]);
});
test('public/search conserva el cursor de respaldo solo cuando está habilitado',async()=>{
 const x=await run('public/search',{iv:'failure',cursor:'yt:pagina-preexistente'});
 assert.deepEqual(x.calls.slice(-1),[['youtube','pagina-preexistente']]);assert.equal(x.data.cursor,'yt:siguiente');
});

const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{Miniflare}=require('miniflare');
if(!process.env.UADAV_CARTELERA_QA)throw Error('Indicá el directorio generado en UADAV_CARTELERA_QA');
const variants=['original','candidate','rescue'], key='isolated-functional-tests', external=[];
const mf=new Miniflare({workers:variants.map(name=>({name,modules:true,script:fs.readFileSync(path.join(process.env.UADAV_CARTELERA_QA,'worker-'+name+'.mjs'),'utf8'),compatibilityDate:'2026-08-06',bindings:{ADMIN_KEY:key},d1Databases:{DB:'00000000-0000-4000-8000-00000000c481',DEMO_DB:'00000000-0000-4000-8000-00000000c482'},kvNamespaces:{UADAV_DB:'full-worker-qa-isolated'},outboundService:req=>{external.push(new URL(req.url).hostname);return new Response('red cerrada',{status:503})}}))});
const event={id:'QA-ARTS-EVENT-A',titulo:'Teatro Paridad',estado:'published',visible:true,fecha_inicio:'2099-06-10',fecha:'2099-06-10',ciudad:'Rosario',provincia:'Santa Fe',lugar:'Sala ficticia'};
const second={...event,id:'QA-ARTS-EVENT-B',titulo:'Teatro control'};
const call=async(w,p, method='GET',admin=false,input)=>{
 const resp=await w.fetch('https://qa-uadav.example.invalid'+p,{method,headers:{'Content-Type':'application/json',...(admin?{Authorization:'Bearer '+key}:{})},...(input?{body:JSON.stringify(input)}:{})});
 const txt=await resp.text();let body=txt;
 try{body=JSON.parse(txt);if(p==='/api/health')delete body.timestamp}catch{}
 return {status:resp.status,allow:resp.headers.get('access-control-allow-origin'),methods:resp.headers.get('access-control-allow-methods'),body};
};
(async()=>{try{
 const workers=Object.fromEntries(await Promise.all(variants.map(async n=>[n,await mf.getWorker(n)])));
 const kv=await mf.getKVNamespace('UADAV_DB','original');
 const {original,candidate,rescue}=workers;
 for(const [k,v] of Object.entries({config_global:{branding:{name:'UADAV QA'}},eventos_publicados:[event,second],cartelera_aprobada:[event,second],collections:[{id:'QA-MANUAL',mode:'manual',items:[{id:event.id,type:'event',titulo:event.titulo},{id:'QA-VIDEO',type:'content'},{id:second.id,type:'event'},{event_id:event.id,titulo:'Copia editorial'}]},{id:'QA-CATEGORY',mode:'query',query:'teatro'}],bolsa_trabajo:[{id:'QA-JOB-A',titulo:'Oferta ficticia',activo:true,contacto:'qa@example.invalid'}],contrataciones:[{id:'QA-INQUIRY',artist_id:'QA-A1',nombre:'Consulta ficticia',estado:'pendiente'}],radios:[{id:'QA-RADIO',nombre:'Radio ficticia',visible:true}]}))await kv.put(k,JSON.stringify(v));
 const parity=[
 ['/api/health'],['/api/v7/health'],['/api/public/security'],['/api/config'],['/api/radios'],['/api/bolsa_trabajo'],['/api/public/federated-feed?kind=job'],['/api/public/artistas'],['/api/account'],['/api/account','OPTIONS'],['/api/admin/artist-inquiries'],['/api/admin/artist-inquiries','GET',true],['/api/radio/requests'],['/api/eventos'],['/api/cartelera'],['/api/eventos_publicados'],['/api/cartelera_aprobada'],['/api/evento?id='+event.id],['/api/public/federated-feed?kind=event'],['/api/public/federated-feed?kind=all'],['/api/collections'],['/api/cartelera','OPTIONS'],['/api/bolsa_trabajo','OPTIONS'],['/api/admin/artist-inquiries','OPTIONS']];
 let failures=0;const check=(f,s)=>{try{f();console.log('PASS '+s)}catch(e){failures++;console.log('FAIL '+s+' :: '+e.message.split('\n')[0]);}};
 for(const args of parity){const baseline=await call(original,...args);for(const name of ['candidate','rescue']){const result=await call(workers[name],...args);check(()=>{assert.notEqual(baseline.body,"Invalid Origin header");assert.deepEqual(result,baseline)},[name,...args,baseline.status,result.status].join(' '));}}
 for(const name of variants){const w=workers[name]; try{const x=await w.scheduled({cron:'*/10 * * * *',scheduledTime:Date.now()}); check(()=>assert.equal(x.outcome,'ok'),'cron '+name+' '+JSON.stringify(x));}catch(e){check(()=>{throw e},'cron '+name)}}
 const v=await call(candidate,'/api/admin/events/visibility','POST',true,{id:event.id,action:'hide'});
 check(()=>assert.equal(v.status,200),'ocultar evento autorizado');
 const routeChecks=[['/api/cartelera','list'],['/api/eventos_publicados','list'],['/api/cartelera_aprobada','list'],['/api/public/federated-feed?kind=event','list'],['/api/collections','collections'],['/api/evento?id='+event.id,'detail']];
 for(const [url,type] of routeChecks){for(const name of ['candidate','rescue']){const observed=await call(workers[name],url);check(()=>{if(type==='detail')assert.equal(observed.status,404);else{assert.equal(observed.status,200);assert.ok(!JSON.stringify(observed.body).includes(event.id),'evento oculto todavía figura en la respuesta');} },'oculto '+name+' '+url);}}
 for(const name of ['candidate','rescue']){
 const route='/api/collections';
 const pub=await call(workers[name],route);
 const admin=await call(workers[name],route+'?all=true','GET',true);
 check(()=>{const items=pub.body.find(c=>c.id==='QA-MANUAL').items;assert.deepEqual(items.map(i=>i.id),['QA-VIDEO',second.id]);assert.equal(admin.body.find(c=>c.id==='QA-MANUAL').items.length,4);},'colecciones conserva video, segundo evento y copia de administración '+name);
 }
 const blocked=await call(rescue,'/api/admin/events/visibility','POST',true,{id:event.id,action:'publish'});
 check(()=>assert.equal(blocked.status,409),'rescate rechaza republicar');
 const republish=await call(candidate,'/api/admin/events/visibility','POST',true,{id:event.id,action:'publish'});
 check(()=>assert.equal(republish.status,200),'republicar el mismo evento');
 for(const name of ['candidate','rescue']){const pub=await call(workers[name],'/api/collections');check(()=>assert.equal(pub.body.find(c=>c.id==='QA-MANUAL').items.length,4),'colección restaura referencias '+name);}
 check(()=>assert.deepEqual(external,[]),'cero salidas a red o a proveedores');
 console.log('TOTAL_FALLAS '+failures); if (failures) process.exitCode=1;
}finally{await mf.dispose()}})().catch(e=>{console.error(e);process.exitCode=2});

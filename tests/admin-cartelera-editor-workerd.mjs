import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve(process.cwd());
const server=createServer(async(req,res)=>{
 try{
 const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);
 const path=resolve(root,rel);
 if(!path.startsWith(root+sep)||!['js','css','html','json'].some(ext=>path.endsWith('.'+ext)))throw Error();
 const ct=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.json')?'application/json':'text/html';
 res.writeHead(200,{'Content-Type':ct+'; charset=utf-8'});res.end(await readFile(path));
 }catch{res.writeHead(404);res.end()}
});
const {Miniflare}=createRequire(import.meta.url)('miniflare');
const qa=process.env.UADAV_CARTELERA_QA;
if(!qa)throw Error('Generá las tres variantes locales con ensayo-cartelera-visibilidad.py');
const auth='solo-qa-cartelera-banners-local';
const accountOrigin='https://qa-uadav.example.invalid';
const digests={
 candidate:'2aafec7ea965df6022bfb23b2e7ee32fb4f48405ef42e19467fcd6840fcd5b63',
 rescue:'d13faac71895068c6dc317473e770e5e59fed5218780ad3a402c29e25a6976ed',
 original:'e8e92443ac4170bc1b82e5326de863bc198b551437b2bf180292e2e8213de5c5'
};
const workerOptions=async name=>{
 const source=await readFile(resolve(qa,'worker-'+name+'.mjs'));
 assert.equal(createHash('sha256').update(source).digest('hex'),digests[name],name+' module is not the verified release artifact');
 return {name,modules:true,script:source.toString('utf8'),compatibilityDate:'2026-08-06',
 bindings:{ADMIN_KEY:auth},d1Databases:{DB:'00000000-0000-4000-8000-00000000c481'},kvNamespaces:{UADAV_DB:'cartelera-qa-local-compartido'},
 outboundService:()=>new Response('Red externa no permitida en este ensayo',{status:503})
 }};
const mf=new Miniflare({workers:await Promise.all(['candidate','rescue','original'].map(workerOptions))});
let browser,backend='candidate';
const id='EV-QA-BANNER',title='Evento sintético de la agenda',linked='Banner manual del evento',general='Banner general de ejemplo';
const edited=title+' corregido',rescued=title+' revisado';
const event={id,titulo:title,estado:'published',visible:true,fecha_inicio:'2099-10-10',fecha:'2099-10-10',lugar:'Sala ficticia',ciudad:'Rosario',portada:'https://images.example.invalid/evento.jpg'};
const sliders={mode:'custom',private_note:'NO PUBLICAR',slides:[
 {title:linked,description:'Ficticio',link:'/evento.html?id='+id,image:'https://images.example.invalid/local.jpg',private_id:'NO PUBLICAR'},
 {title:general,link:'/radio.html',image:'https://images.example.invalid/general.jpg'},
 {title:'No mostrar: sin ficha',link:'https://uadavstream.com.ar/cartelera.html?id=EV-INEXISTENTE'},
 {title:'No mostrar: desactivado',link:'/radio.html',active:false}
]};
const call=async(worker,path,method='GET',body,admin=false)=>{
 const runtime=await mf.getWorker(worker);
 const r=await runtime.fetch(accountOrigin+'/api/'+path,{method,headers:{'content-type':'application/json',...(admin?{authorization:'Bearer '+auth}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {status:r.status,cache:r.headers.get('cache-control'),data:await r.json()};
};
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const host='http://127.0.0.1:'+server.address().port;
 const kv=await mf.getKVNamespace('UADAV_DB','candidate');
 await kv.put('config_global',JSON.stringify({branding:{name:'UADAV QA'},seo:{canonical_origin:'https://uadavstream.com.ar'}}));
 for(const key of ['cartelera_aprobada','eventos_publicados'])await kv.put(key,JSON.stringify([event]));
 const save=await call('candidate','cartelera_slider','PUT',sliders,true);
 assert.equal(save.status,200);
 assert.equal((await call('original','cartelera_slider')).status,401);
 assert.equal((await call('original','admin/events/hidden-edit','PATCH',{id,titulo:'No editar'},true)).status,404);
 assert.equal(await kv.get('admin_events_hidden-edit'),null);
 assert.equal((await call('candidate','admin/events/hidden-edit','PATCH',{id,titulo:'No editar'})).status,401);
 assert.equal((await call('candidate','admin/events/hidden-edit','PATCH',{id,titulo:'No editar'},true)).status,409);
 const visibleConfig=await call('candidate','cartelera_slider');
 assert.equal(visibleConfig.status,200);assert.equal(visibleConfig.cache,'no-store');
 assert.deepEqual(visibleConfig.data.slides.map(x=>x.title),[linked,general]);assert.doesNotMatch(JSON.stringify(visibleConfig.data),/NO PUBLICAR/);
 assert.equal((await call('candidate','cartelera_slider','GET',null,true)).data.private_note,'NO PUBLICAR');

 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:Number(process.env.UADAV_QA_WIDTH)||390,height:820},serviceWorkers:'block'});
 const errors=[],traffic=[];
 let delayVisibility=null,failVisibilityResponse=false;
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging'});
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(!u.pathname.startsWith('/api/'))return u.origin===host?route.continue():route.abort();
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PUT,PATCH,OPTIONS','access-control-allow-headers':'authorization,content-type'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  const name=backend;if(req.method()!=='GET')traffic.push([name,req.method(),u.pathname]);
  const changesVisibility=req.method()==='POST'&&u.pathname==='/api/admin/events/visibility';
  const failure=changesVisibility&&failVisibilityResponse;
  if(changesVisibility&&delayVisibility)await delayVisibility;
  if(failure)failVisibilityResponse=false;
  const runtime=await mf.getWorker(name);
  const response=await runtime.fetch(accountOrigin+u.pathname+u.search,{method:req.method(),headers:{'content-type':'application/json',...(req.headers().authorization?{authorization:req.headers().authorization}:{})},...(req.postData()?{body:req.postData()}:{})});
  if(failure)return route.fulfill({status:502,headers:{...headers,'content-type':'application/json'},body:JSON.stringify({error:'Respuesta de prueba perdida'})});
  return route.fulfill({status:response.status,headers:{...headers,'content-type':response.headers.get('content-type')||'application/json'},body:await response.text()});
 });
 const goPublic=()=>page.goto(host+'/app.html?view='+encodeURIComponent('/cartelera.html'),{waitUntil:'domcontentloaded'});
 const view=()=>page.frameLocator('#view');
 await goPublic();
 await view().getByText(title,{exact:true}).waitFor();
 await view().locator('#heroSlider').getByText(linked,{exact:true}).waitFor();
 await page.goto(host+'/admin.html?section=events');
 await page.locator('#loginKey').fill(auth);await page.locator('#loginBtn').click();
 await page.getByLabel('Visibilidad',{exact:true}).selectOption('visible');

 const row=page.getByRole('row',{name:new RegExp(title)});
 let releaseHide;delayVisibility=new Promise(resolve=>{releaseHide=resolve});
 await row.getByRole('button',{name:'Ocultar',exact:true}).click();
 const busy=row.getByRole('button',{name:'Ocultando…',exact:true});
 assert.equal(await busy.getAttribute('aria-busy'),'true');
 assert.equal(await busy.isDisabled(),true);
 assert.equal(await row.getByRole('button',{name:'Editar',exact:true}).isDisabled(),true);
 await page.evaluate(()=>window.toggleEventVisibility(0));
 delayVisibility=null;releaseHide();
 await page.waitForFunction(()=>!document.querySelector('tr[data-search*=sintético]'));
 await page.getByLabel('Visibilidad',{exact:true}).selectOption('hidden');
 await row.getByRole('button',{name:'Volver a publicar',exact:true}).waitFor();
 assert.equal(await row.getByRole('button',{name:'Eliminar',exact:true}).count(),0);
 await row.getByRole('button',{name:'Editar',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Editar evento',exact:true});await dialog.waitFor();
 await dialog.getByText('El evento seguirá oculto al guardar.',{exact:true}).waitFor();
 await dialog.locator('#eTitle').fill(edited);
 await dialog.getByRole('button',{name:'Guardar evento',exact:true}).click();
 await page.getByText(edited,{exact:true}).waitFor();
 assert.equal((await call('candidate','admin/events/visibility','GET',null,true)).data.items.find(x=>x.id===id).estado,'hidden');
 assert.deepEqual((await call('candidate','cartelera_slider')).data.slides.map(x=>x.title),[general]);
 assert.equal((await call('candidate','evento?id='+id)).status,404);
 await goPublic();
 await view().locator('#heroSlider').getByText(general,{exact:true}).waitFor();
 assert.equal(await view().getByText(linked,{exact:true}).count(),0);assert.equal(await view().getByText(title,{exact:true}).count(),0);
 backend='rescue';
 await goPublic();
 await view().locator('#heroSlider').getByText(general,{exact:true}).waitFor();
 assert.equal(await view().getByText(linked,{exact:true}).count(),0);
 assert.equal((await call('rescue','evento?id='+id)).status,404);
 assert.equal((await call('rescue','admin/events/visibility','POST',{id,action:'publish'},true)).status,409);
 await page.goto(host+'/admin.html?section=events');
 await page.getByText('Los cambios de visibilidad están en pausa. Los eventos ocultos siguen ocultos.',{exact:true}).waitFor();
 await page.getByLabel('Visibilidad',{exact:true}).selectOption('hidden');
 const rescueRow=page.getByRole('row',{name:new RegExp(edited)});
 await rescueRow.getByRole('button',{name:'Editar',exact:true}).waitFor();
 assert.equal(await rescueRow.getByRole('button',{name:'Volver a publicar',exact:true}).count(),0);
 assert.equal(await rescueRow.getByRole('button',{name:'Eliminar',exact:true}).count(),0);
 const beforeRescue=traffic.length;
 await page.evaluate(()=>window.toggleEventVisibility(0));
 assert.equal(traffic.length,beforeRescue);
 await rescueRow.getByRole('button',{name:'Editar',exact:true}).click();
 await dialog.locator('#eTitle').fill(rescued);
 await dialog.getByRole('button',{name:'Guardar evento',exact:true}).click();
 await page.getByText(rescued,{exact:true}).waitFor();
 assert.equal((await call('rescue','evento?id='+id)).status,404);
 assert.deepEqual((await call('rescue','cartelera_slider')).data.slides.map(x=>x.title),[general]);
 backend='candidate';
 await page.goto(host+'/admin.html?section=events');
 await page.getByLabel('Visibilidad',{exact:true}).selectOption('hidden');
 failVisibilityResponse=true;
 await page.getByRole('row',{name:new RegExp(rescued)}).getByRole('button',{name:'Volver a publicar',exact:true}).click();
 await page.getByText('No hay eventos para este filtro.',{exact:true}).waitFor();
 await page.getByText('No se confirmó el cambio. Revisá la visibilidad actual antes de reintentar.',{exact:true}).waitFor();
 await goPublic();
 await view().locator('#heroSlider').getByText(linked,{exact:true}).waitFor();
 const restored=await call('candidate','evento?id='+id);assert.equal(restored.status,200);assert.equal(restored.data.titulo,rescued);
 assert.deepEqual(traffic.filter(x=>x[2].includes('/events/hidden-edit')),[['candidate','PATCH','/api/admin/events/hidden-edit'],['rescue','PATCH','/api/admin/events/hidden-edit']]);
 assert.deepEqual(traffic.filter(x=>x[2].includes('/events/visibility')),[['candidate','POST','/api/admin/events/visibility'],['candidate','POST','/api/admin/events/visibility']]);
 assert.equal(traffic.some(([,method,path])=>method==='PUT'&&path==='/api/cartelera'),false);
 assert.deepEqual(errors,[]);
 console.log('PASS Workerd + Chromium: acción pendiente visible, un único envío aun con doble clic, y estado confirmado tras perderse la respuesta.');
}finally{
 await browser?.close();await mf.dispose();server.close();
}

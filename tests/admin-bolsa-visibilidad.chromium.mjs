import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve(process.cwd());
const server=createServer(async(req,res)=>{
 try{
 const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);
 const path=resolve(root,rel);
 if(!path.startsWith(root+sep)||!['js','css','html','json'].some(ext=>path.endsWith('.'+ext)))throw Error();
 const ct=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.json')?'application/json':'text/html';
 const data=await readFile(path);res.writeHead(200,{'Content-Type':ct+'; charset=utf-8'});res.end(data);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const host='http://127.0.0.1:'+server.address().port, api='https://uadav-api-staging.uadavstream.workers.dev';
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
 for(const [width,compatible] of [[390,false],[390,true],[1365,true]]){
  const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
  let appsDown=true;const errors=[],writes=[];const job={id:'JOB-FICTICIO',titulo:'Convocatoria ficticia',descripcion:'QA',contacto:'qa@example.invalid',activo:true};
  try{
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging';});
   await page.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(u.origin===host)return r.continue();
    if(u.origin!==api)return r.abort();
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:{...headers,'access-control-allow-methods':'GET, PUT, OPTIONS','access-control-allow-headers':'authorization, content-type'}});
    if(req.method()!=='GET'){
     writes.push([u.pathname,req.method(),req.postDataJSON()]);
     if(u.pathname==='/api/bolsa_trabajo'&&req.method()==='PUT'){Object.assign(job,req.postDataJSON());return r.fulfill({json:{success:true,item:job},headers})}
     return r.abort();
    }
    if(u.pathname==='/api/bolsa_trabajo/postulaciones')return appsDown?r.fulfill({status:503,json:{error:'QA'},headers}):r.fulfill({json:[{id:'POST-QA-LECTURA',job_id:job.id,nombre:'Persona ficticia',estado:'pendiente'}],headers});
    const fixture={'/api/admin_check':{success:true},'/api/config':{branding:{name:'UADAV QA'}},'/api/health':{ok:true,version:'QA'},
      '/api/bolsa_trabajo':compatible&&u.searchParams.get('admin')==='1'?{visibility_supported:true,visibility_writable:true,items:[job]}:job.activo?[job]:[]};
    return r.fulfill({json:fixture[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=jobs');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   const row=page.getByRole('row',{name:/Convocatoria ficticia/});await row.waitFor();
   if(compatible){
    await row.getByRole('button',{name:'Ocultar',exact:true}).click();
    await row.getByRole('button',{name:'Reactivar',exact:true}).waitFor();
    assert.equal(job.activo,false);
    await row.getByRole('button',{name:'Reactivar',exact:true}).click();
    await row.getByRole('button',{name:'Ocultar',exact:true}).waitFor();
    assert.deepEqual(writes.map(w=>w[2]),[{id:job.id,activo:false},{id:job.id,activo:true}]);
   }else{
    assert.equal(await row.getByRole('button',{name:'Ocultar',exact:true}).count(),0);
    await page.getByText(/Este servidor solo muestra oportunidades publicadas/).waitFor();
    await row.getByRole('button',{name:'Editar',exact:true}).click();
    const d=page.getByRole('dialog',{name:'Editar oportunidad',exact:true});await d.waitFor();
    assert.equal(await d.locator('#jActive').count(),0);
    await d.getByRole('button',{name:'Cancelar',exact:true}).click();
    assert.deepEqual(writes,[]);
   }
   await page.getByRole('button',{name:'Postulaciones',exact:true}).click();
   await page.getByText('No se pudieron cargar las postulaciones.').waitFor();
   appsDown=false;
   await page.getByRole('button',{name:'Reintentar',exact:true}).click();
   await page.getByText('Podés consultar las postulaciones. Este servidor no habilita el cambio de estado.').waitFor();
   await page.getByRole('row',{name:/Persona ficticia/}).getByRole('button',{name:'Ver detalle',exact:true}).click();
   const detail=page.getByRole('dialog',{name:'Detalle de postulación'});await detail.waitFor();
   assert.equal(await detail.getByRole('button',{name:'Guardar estado'}).count(),0);
   const before=JSON.stringify(writes);await page.evaluate(()=>window.saveJobApplicationStatus(0));
   assert.equal(JSON.stringify(writes),before);
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px · '+(compatible?'ocultar y reactivar misma ficha sin perderla':'servidor anterior: sin acciones no reversibles')+' · error de bandeja explícito');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

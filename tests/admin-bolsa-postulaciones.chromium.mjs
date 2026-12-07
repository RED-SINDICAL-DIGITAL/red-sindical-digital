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
 for(const width of [390,1365]){
  let reject=true;
  const tasks=[{id:'JOB-ONE',titulo:'Casting de teatro',activo:true},{id:'JOB-TWO',titulo:'Grabación de radio',activo:true}];
  const apps=[{id:'APP-ONE',job_id:'JOB-ONE',artist_nombre:'Persona ficticia 1',estado:'pendiente'},{id:'APP-TWO',job_id:'JOB-TWO',artist_nombre:'Persona ficticia 2',estado:'pendiente'},{id:'APP-OLD',job_id:'JOB-OLD',artist_nombre:'Persona ficticia 3',estado:'recibida'}];
  const writes=[];
  const page=await browser.newPage({viewport:{width,height:830},serviceWorkers:'block'});
  try{
   page.setDefaultTimeout(8000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging'});
   await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(u.origin===host)return route.continue();
    if(u.origin!==api)return route.abort();
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{...headers,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,content-type'}});
    if(req.method()!=='GET'){
     if(u.pathname!=='/api/bolsa_trabajo/postulaciones/estado')return route.abort();
     const body=req.postDataJSON();writes.push(body);
     if(reject)return route.fulfill({status:503,json:{error:'QA: sin confirmación'},headers});
     await new Promise(r=>setTimeout(r,220));
     return route.fulfill({json:{success:true,...body,revision:body.revision+1},headers});
    }
    const data={'/api/admin_check':{success:true},'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true},'/api/bolsa_trabajo':tasks,'/api/bolsa_trabajo/postulaciones':{items:apps,status_writable:true}};
    return route.fulfill({json:data[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=jobs');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   await page.getByRole('button',{name:'Postulaciones 3',exact:true}).click();
   await page.getByText('Oferta sin título disponible',{exact:true}).waitFor();
   const global=page.locator('#globalSearch');
   if(await global.isVisible())await global.fill('Grabación de radio');
   else await global.evaluate(e=>{e.value='Grabación de radio';e.dispatchEvent(new Event('input',{bubbles:true}))});
   const row=page.getByRole('row',{name:/Grabación de radio/});
   await row.getByRole('button',{name:'Gestionar',exact:true}).click();
   const d=page.getByRole('dialog',{name:'Gestionar postulación',exact:true});await d.waitFor();
   await d.getByText('Persona ficticia 2',{exact:true}).waitFor();
   await d.getByLabel('Estado',{exact:true}).selectOption('en_revision');
   const save=d.getByRole('button',{name:'Guardar estado',exact:true});await save.click();
   await d.getByRole('status').getByText('QA: sin confirmación',{exact:true}).waitFor();
   assert.equal(await d.getByLabel('Estado',{exact:true}).inputValue(),'en_revision');
   reject=false;await save.click();
   await page.evaluate(()=>window.saveJobApplicationStatus(1));
   await d.waitFor({state:'hidden'});
   assert.deepEqual(writes,[{id:'APP-TWO',estado:'en_revision',revision:0},{id:'APP-TWO',estado:'en_revision',revision:0}]);
   await row.getByText(/En revisión/i).waitFor();
   assert.equal(await global.inputValue(),'Grabación de radio');
   assert.equal(await page.getByRole('row',{name:/Casting de teatro/}).count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: Bolsa muestra el título, busca, conserva errores y actualiza la postulación correcta sin duplicar.');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

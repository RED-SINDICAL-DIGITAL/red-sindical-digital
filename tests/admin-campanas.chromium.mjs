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
 const content=await readFile(path);res.writeHead(200,{'Content-Type':ct+'; charset=utf-8'});res.end(content);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const host='http://127.0.0.1:'+server.address().port, api='https://uadav-api-staging.uadavstream.workers.dev';
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
 for(const width of [390,1365]){
  let capability=false,writes=0;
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
    if(req.method()!=='GET'){writes++;return route.abort()}
    const version='2026-11-05-admin-quote';
    const data={'/api/admin_check':{success:true},'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true},'/api/banners':{},'/api/monetization/products':[], '/api/monetization/campaigns':[{id:'CAMP-FAKE',entity_id:'EV-QA',entity_type:'event',placement:'cartelera_slider',status:'pending',payment_status:'waived'},{id:'OLD',entity_id:'NO-MOSTRAR',placement:'artist_pro'}],'/api/advertising/policy':capability?{version,territorial_campaigns:true}:{error:'Sin soporte'}};
    return route.fulfill({status:!capability&&u.pathname.endsWith('/advertising/policy')?404:200,json:data[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=ads');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   await page.getByRole('button',{name:'Guardar espacios',exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'+ Campaña',exact:true}).count(),0);
   await page.getByRole('button',{name:'Abrir Campañas',exact:true}).click();
   await page.getByText('Campañas en modo consulta.').waitFor();
   await page.getByText(/EV-QA/).waitFor();assert.equal(await page.getByText(/NO-MOSTRAR/).count(),0);
   assert.equal(await page.getByRole('button',{name:'Nueva campaña',exact:true}).count(),0);
   await page.getByRole('button',{name:'Ver detalles',exact:true}).click();
   const d=page.getByRole('dialog',{name:'Detalles de la campaña',exact:true});await d.waitFor();
   assert.equal(await d.locator('#mcEntityId').isDisabled(),true);
   assert.equal(await d.locator('#mcEntityId').inputValue(),'EV-QA');
   assert.equal(await d.getByRole('button',{name:'Guardar',exact:true}).count(),0);await page.evaluate(()=>window.saveCampaign(0));assert.equal(writes,0);
   await d.getByRole('button',{name:'Cerrar',exact:true}).last().click();
   capability=true;
   await page.getByRole('button',{name:'Volver a comprobar campañas',exact:true}).click();
   await page.getByRole('button',{name:'Nueva campaña',exact:true}).click();
   const edit=page.getByRole('dialog',{name:'Nueva campaña',exact:true});await edit.waitFor();
   assert.equal(await edit.locator('#mcEntityId').isEnabled(),true);
   await edit.getByRole('button',{name:'Guardar',exact:true}).waitFor();
   assert.equal(await page.locator("#main").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   assert.equal(writes,0);assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: campañas consultables sin soporte y editor disponible al recuperar capacidad.');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

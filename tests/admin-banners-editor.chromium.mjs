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
 res.writeHead(200,{'Content-Type':ct+'; charset=utf-8'});res.end(await readFile(path));
 }catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const host='http://127.0.0.1:'+server.address().port, api='https://uadav-api-staging.uadavstream.workers.dev';
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
 for(const width of [390,1365]){
  let rejectSave=false,config={mode:'mixed',seconds:12,historical_key:'conservar',slides:[{title:'Banner histórico',link:'https://uadavstream.com.ar/evento.html?id=EV-OCULTO',active:true,legacy:'conservar'}]};
  const writes=[],errors=[];
  const page=await browser.newPage({viewport:{width,height:830},serviceWorkers:'block'});
  try{
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging'});
   await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(u.origin===host)return route.continue();
    if(u.origin!==api)return route.abort();
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{...headers,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,content-type'}});
    if(req.method()!=='GET'){
      writes.push([u.pathname,req.postDataJSON()]);
      if(u.pathname!=='/api/cartelera_slider')return route.abort();
      if(rejectSave)return route.fulfill({status:503,json:{error:'QA: guardado no confirmado'},headers});
      config=req.postDataJSON();return route.fulfill({json:{success:true},headers});
    }
    const events=[{id:'EV-OCULTO',titulo:'Evento oculto ficticio',estado:'hidden'},{id:'EV-FICTICIO',titulo:'Evento visible ficticio',estado:'published'}];
    const data={'/api/admin_check':{success:true},'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true},'/api/admin/events/visibility':{visibility_supported:true,items:events},'/api/cartelera_slider':config};
    return route.fulfill({json:data[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=events');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   await page.getByRole('button',{name:'Banners de Cartelera',exact:true}).click();
   const d=page.getByRole('dialog',{name:'Banners de Cartelera',exact:true});await d.waitFor();
   const old=d.locator('details').first();
   await old.getByText(/El evento no figura como visible/).waitFor();
   assert.equal(await old.getByLabel('Evento de Cartelera',{exact:true}).inputValue(),'EV-OCULTO');
   assert.equal(await d.locator('details').count(),1);
   await d.getByRole('button',{name:'+ Agregar banner',exact:true}).click();
   let draft=d.locator('details').last();
   await draft.getByLabel('Título',{exact:true}).fill('Agenda general');
   await draft.getByLabel('Enlace del botón (opcional)',{exact:true}).fill('/radio.html');
   await draft.locator('.banner-preview').getByText('Agenda general',{exact:true}).waitFor();
   await d.getByRole('button',{name:'+ Agregar banner',exact:true}).click();
   draft=d.locator('details').last();
   await draft.getByLabel('Título',{exact:true}).fill('Entrada al evento');
   await draft.getByLabel('Tipo de banner',{exact:true}).selectOption('event');
   await d.getByRole('button',{name:'Guardar portada',exact:true}).click();
   await d.getByText(/Elegí un evento para vincular/).waitFor();
   assert.equal(writes.length,0);
   await draft.getByLabel('Evento de Cartelera',{exact:true}).selectOption('EV-FICTICIO');
   await draft.getByRole('button',{name:'Subir banner',exact:true}).click();
   draft=d.locator('details').nth(1);
   assert.equal(await draft.getByLabel('Título',{exact:true}).inputValue(),'Entrada al evento');
   assert.equal(await d.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   rejectSave=true;await d.getByRole('button',{name:'Guardar portada',exact:true}).click();
   await d.getByText(/guardado no confirmado.*formulario quedó abierto/i).waitFor();
   assert.equal(await draft.getByLabel('Título',{exact:true}).inputValue(),'Entrada al evento');
   rejectSave=false;await d.getByRole('button',{name:'Guardar portada',exact:true}).click();
   await d.waitFor({state:'hidden'});
   assert.equal(writes.length,2);
   assert.equal(config.slides[0].legacy,'conservar');assert.equal(config.historical_key,'conservar');
   assert.equal(config.slides[2].link,'/radio.html');assert.equal(config.slides[1].link,'/evento.html?id=EV-FICTICIO');
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: banners generales y vinculados, vista previa, datos existentes y recuperación de guardado.');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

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
  let capability=true,writes=0;
  const rows=[{id:'EV-VISIBLE',titulo:'Evento visible QA',estado:'published',lugar:'Centro'},{id:'EV-HIDDEN',titulo:'Evento oculto QA',estado:'hidden',lugar:'Norte'},{id:'EV-OTHER',titulo:'Evento anterior QA',estado:'expired',lugar:'Oeste'}];
  const page=await browser.newPage({viewport:{width,height:830},serviceWorkers:'block'});
  try{
   page.setDefaultTimeout(8000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging'});
   await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(u.origin===host)return route.continue();
    if(u.origin!==api)return route.abort();
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(req.method()!=='GET'){writes++;return route.abort()}
    const data={'/api/admin_check':{success:true},'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true},'/api/admin/events/visibility':capability?{visibility_supported:true,visibility_writable:true,hidden_edit_supported:true,items:rows}:{},'/api/cartelera':rows.slice(0,1)};
    return route.fulfill({json:data[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=events');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   const show=(word)=>page.getByText(word,{exact:true});
   const picker=page.getByLabel('Visibilidad',{exact:true});
   await picker.selectOption('hidden');await show('Evento oculto QA').waitFor();assert.equal(await show('Evento visible QA').count(),0);
   await page.getByRole('button',{name:'Editar',exact:true}).click();
   const d=page.getByRole('dialog',{name:'Editar evento',exact:true});await d.waitFor();assert.equal(await d.locator('#eTitle').inputValue(),'Evento oculto QA');
   await d.getByRole('button',{name:'Cancelar',exact:true}).click();
   await picker.selectOption('other');await show('Evento anterior QA').waitFor();
   assert.equal(await page.getByRole('link',{name:'Ver',exact:true}).count(),0);
   await picker.selectOption('visible');await show('Evento visible QA').waitFor();
   assert.equal(await show('Evento oculto QA').count(),0);
   assert.equal(await page.locator('#main').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   capability=false;await page.reload();await show('Evento visible QA').waitFor();
   assert.equal(await picker.count(),0);assert.equal(writes,0);assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: filtros por visibilidad, edición apunta a la ficha correcta y respaldo compatible con servidor anterior.');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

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
  let requestState='down',writes=0;
  const page=await browser.newPage({viewport:{width,height:830},serviceWorkers:'block'});
  try{
   page.setDefaultTimeout(8000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging'});
   await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(u.origin===host)return route.continue();
    if(u.origin!==api)return route.abort();
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{...headers,'access-control-allow-methods':'GET,PUT,OPTIONS','access-control-allow-headers':'authorization,content-type'}});
    if(req.method()!=='GET'){writes++;return route.abort()}
    if(u.pathname==='/api/radio/requests'){
     if(requestState==='down')return route.fulfill({status:503,json:{error:'QA caída'},headers});
     const json=requestState==='invalid'?{items:[]}:requestState==='empty'?[]:[{id:'REQ-QA',radio_id:'RAD-QA',listener_name:'Oyente QA',title:'Canción ficticia',status:'pending',dedication:'Prueba local'}];
     return route.fulfill({json,headers});
    }
    const data={'/api/admin_check':{success:true},'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true,build:'11754'},'/api/radios':[{id:'RAD-QA',nombre:'Emisora ficticia'}]};
    return route.fulfill({json:data[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=radios');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   await page.getByText('Emisora ficticia',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Pedidos (no disponibles)',exact:true}).click();
   await page.getByText('No se pudieron cargar los pedidos',{exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Pedidos 0',exact:true}).count(),0);
   requestState='invalid';await page.getByRole('button',{name:'Reintentar pedidos',exact:true}).click();
   await page.getByText('No se pudieron cargar los pedidos',{exact:true}).waitFor();
   requestState='empty';await page.getByRole('button',{name:'Reintentar pedidos',exact:true}).click();
   await page.getByText('Todavía no hay pedidos',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Pedidos 0',exact:true}).waitFor();
   requestState='one';await page.getByRole('button',{name:'Actualizar pedidos',exact:true}).click();
   await page.getByText('Canción ficticia',{exact:true}).waitFor();
   const tab=page.getByRole('button',{name:'Pedidos 1',exact:true});
   assert.equal(await tab.getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#main').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   await page.getByRole('button',{name:'Emisoras 1',exact:true}).click();
   await page.getByText('Emisora ficticia',{exact:true}).waitFor();
   assert.equal(writes,0);assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: emisoras disponibles, errores de pedidos distinguibles y lista recuperada sin escrituras.');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

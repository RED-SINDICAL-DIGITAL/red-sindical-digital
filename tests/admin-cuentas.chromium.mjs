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
  let fails=false,writes=0,slowRequest=false;
  const record=(id,name,artists=0)=>({id,revision:2,name,artists,devices:1,updated_at:'2026-12-04'});
  const a=record('a'.repeat(64),'Cuenta inicial'),b=record('b'.repeat(64),'Ana ficticia',1),c=record('c'.repeat(64),'Cuenta extra');
  const page=await browser.newPage({viewport:{width,height:830},serviceWorkers:'block'});
  try{
   page.setDefaultTimeout(8000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging'});
   await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(u.origin===host)return route.continue();
    if(u.origin!==api)return route.abort();
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{...headers,'access-control-allow-methods':'GET,DELETE,OPTIONS','access-control-allow-headers':'authorization,content-type'}});
    if(req.method()!=='GET'){writes++;return route.abort()}
    if(u.pathname==='/api/admin/accounts'){
     if(fails)return route.fulfill({status:503,json:{error:'QA caída'},headers});
     const q=u.searchParams.get('search');
     if(q==='Lento'){slowRequest=true;await new Promise(r=>setTimeout(r,450))}
     const items = u.searchParams.has('id')?[{...a,revision:3}]:
       u.searchParams.get('offset')==='50'?[c]:q==='Ana'?[b]:q==='Lento'?[record('d'.repeat(64),'Cuenta lenta')]:q?[]:[a,b];
     return route.fulfill({json:{items,has_more:q===''&&u.searchParams.get('offset')==='0',next_offset:50},headers});
    }
    const data={'/api/admin_check':{success:true},'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true,build:'11754'}};
    return route.fulfill({json:data[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=accounts');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   const q=page.getByRole('searchbox',{name:'Buscar cuentas personales'}),status=page.locator('#main').getByRole('status');
   await status.getByText('2 cuentas cargadas.').waitFor();
   await page.getByRole('button',{name:'Cargar más cuentas',exact:true}).click();await status.getByText('3 cuentas cargadas.').waitFor();
   assert.equal(await page.locator('#main').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   await q.fill('Lento');await q.press('Enter');
   for(let attempt=0;!slowRequest&&attempt<100;attempt++)await new Promise(r=>setTimeout(r,10));assert.equal(slowRequest,true);
   assert.equal(await page.getByText('Cuenta inicial',{exact:true}).count(),0);
   await q.fill('Ana');await q.press('Enter');await page.getByText('Ana ficticia',{exact:true}).waitFor();
   await new Promise(r=>setTimeout(r,500));
   assert.equal(await page.getByText('Cuenta lenta',{exact:true}).count(),0);
   assert.equal(await page.getByRole('button',{name:'Eliminar cuenta personal',exact:true}).isDisabled(),true);
   await q.fill('Sin coincidencia');await q.press('Enter');await status.getByText('No hay cuentas con este nombre.').waitFor();
   fails=true;await page.getByRole('button',{name:'Actualizar',exact:true}).click();await status.getByText(/No se pudo cargar la lista/).waitFor();
   assert.equal(await page.getByRole('button',{name:'Eliminar cuenta personal',exact:true}).count(),0);
   fails=false;await q.fill('');await q.press('Enter');await status.getByText('2 cuentas cargadas.').waitFor();
   await page.getByRole('button',{name:'Eliminar cuenta personal',exact:true}).first().click();
   const d=page.getByRole('dialog',{name:'Eliminar cuenta de Cuenta inicial'});await d.waitFor();
   await d.getByLabel('Escribí ELIMINAR para confirmar').fill('ELIMINAR');
   await d.getByRole('button',{name:'Eliminar',exact:true}).click();await d.getByText(/La cuenta cambió desde/).waitFor();
   assert.equal(writes,0);assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: paginación, búsqueda, respuesta tardía, caída y bloqueo de eliminación con revisión cambiada.');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

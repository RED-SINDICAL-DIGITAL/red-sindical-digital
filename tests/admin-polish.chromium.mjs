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
 for(const width of [320,390,768,1365]){
  const page=await browser.newPage({viewport:{width,height:820},serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce'});
  const errors=[];let excelRequests=0;
  try{
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(r.url().includes('/vendor/xlsx-'))excelRequests++});
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging';});
   await page.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(u.origin===host)return r.continue();
    if(u.origin!==api||req.method()!=='GET')return r.abort();
    const fixture={'/api/admin_check':{success:true},'/api/config':{branding:{name:'UADAV QA'}},'/api/health':{ok:true,version:'QA'},
     '/api/admin/exceptions':{items:[]},'/api/artistas':[{id:'A-QA',nombre:'Perfil ficticio'}],
     '/api/bolsa_trabajo':{visibility_supported:true,items:[{id:'JOB-QA',titulo:'Oportunidad ficticia de escenario',activo:true,ciudad:'Rosario',contacto:'qa@example.invalid'}]}};
    return r.fulfill({json:fixture[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=jobs');
   await page.locator('#loginKey').fill('QA-FICTICIA');
   await page.locator('#loginBtn').click();
   const row=page.getByRole('row',{name:/Oportunidad ficticia/});await row.waitFor();
   assert.equal(excelRequests,0);
   if(process.env.UADAV_VISUAL_QA&&[390,1365].includes(width))await page.screenshot({path:process.env.UADAV_VISUAL_QA+'/admin-'+width+'.png',fullPage:true});
   assert.match(await row.getByRole('button',{name:'Editar',exact:true}).evaluate(el=>getComputedStyle(el).borderRadius),/^10px$/);
   const mobile=width<=900;
   assert.ok(await row.getByRole('button',{name:'Editar',exact:true}).evaluate((el,min)=>el.getBoundingClientRect().height>=min,mobile?44:36));
   assert.equal(await row.locator('.admin-card-label').first().isVisible(),mobile);
   assert.equal(await row.evaluate(el=>getComputedStyle(el).display),mobile?'grid':'table-row');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   if(mobile){
    const list=page.locator('.table-wrap').first();
    assert.equal(await list.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    assert.equal(await row.getByRole('button',{name:'Eliminar',exact:true}).evaluate(el=>el.getBoundingClientRect().right<=innerWidth),true);
   }
   await page.locator('#globalSearch').fill('rosario');await row.waitFor();
   await page.locator('#globalSearch').fill('sincoincidencia');await row.waitFor({state:'hidden'});
   await page.locator('#globalSearch').fill('');await row.waitFor();
   await row.getByRole('button',{name:'Editar',exact:true}).click();
   const dialog=page.getByRole('dialog',{name:'Editar oportunidad',exact:true});await dialog.waitFor();
   const save=dialog.getByRole('button',{name:'Guardar',exact:true});
   await save.focus();
   assert.equal(await save.evaluate(el=>getComputedStyle(el).outlineWidth),'3px');
   assert.equal(await save.evaluate(el=>{const r=el.getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=innerHeight}),true);
   await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();
   if(width===1365){
    const download=page.waitForEvent('download');
    await page.evaluate(()=>window.exportXLSX('artists'));
    assert.match((await download).suggestedFilename(),/\.xlsx$/);
    assert.equal(excelRequests,1);
    const second=page.waitForEvent('download');
    await page.evaluate(()=>window.exportXLSX('artists'));
    await second;assert.equal(excelRequests,1);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px · '+(mobile?'tarjetas operables sin desplazamiento horizontal':'tabla y exportación Excel bajo demanda')+' · botones, filtros, teclado y edición');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

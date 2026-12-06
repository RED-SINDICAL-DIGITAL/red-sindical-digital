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
 for(const [width,mode] of [[390,'rescue'],[1365,'rescue'],[390,'candidate'],[390,'legacy']]){
  const page=await browser.newPage({viewport:{width,height:820},serviceWorkers:'block'});
  try{
   let writes=0;const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging';});
   await page.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(req.method()!=='GET'){writes++;return r.abort()}
    if(u.origin===host)return r.continue();
    if(u.origin!==api)return r.abort();
    const event={id:'EVENTO-FICTICIO',titulo:'Evento ficticio',lugar:'Sala de prueba',fecha:'2028-01-01',estado:mode==='legacy'?'published':'hidden'};
    const fixture={'/api/admin_check':{success:true},'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true},
      '/api/admin/events/visibility':mode==='legacy'?{}:{visibility_supported:true,visibility_writable:mode==='candidate',items:[event]},
      '/api/cartelera':[event]};
    return r.fulfill({json:fixture[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=events');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   const row=page.getByRole('row',{name:/Evento ficticio/});await row.waitFor();
   const warning=page.getByText('Los cambios de visibilidad están en pausa. Los eventos ocultos siguen ocultos.',{exact:true});
   assert.equal(await warning.isVisible(),mode==='rescue');
   assert.equal(await row.getByRole('button',{name:'Volver a publicar',exact:true}).count(),mode==='candidate'?1:0);
   assert.equal(await row.getByRole('link',{name:'Ver',exact:true}).count(),mode==='legacy'?1:0);
   assert.equal(await row.getByRole('button',{name:'Editar',exact:true}).count(),1);
   if(mode==='rescue')await page.evaluate(()=>window.toggleEventVisibility(0));
   assert.equal(writes,0);assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px · '+mode+': controles y avisos corresponden al estado del servidor.');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

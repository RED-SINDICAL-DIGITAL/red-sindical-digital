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
 const data=await readFile(path);res.writeHead(200,{'Content-Type':ct+'; charset=utf-8'});res.end(data);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const host='http://127.0.0.1:'+server.address().port, api='https://uadav-api-staging.uadavstream.workers.dev';
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
 for(const width of [390,1365]){
  let queries=0,writes=0;
  const legacy={generated_at:'2026-12-01T10:00:00Z',kv:{bolsa_trabajo:[{id:'JOB-FAKE',status:'published'}],postulaciones_trabajo:[]},tables:{jobs:[]}};
  const signed={...legacy,backup_digest:{algorithm:'SHA-256',format:'json-stringify-without-backup_digest-v1',value:createHash('sha256').update(JSON.stringify(legacy)).digest('hex')}};
  const select=(element,object,name)=>element.setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(typeof object==='string'?object:JSON.stringify(object))});
  const page=await browser.newPage({viewport:{width,height:830},serviceWorkers:'block'});
  try{
   page.setDefaultTimeout(8000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{
    window.UADAV_ENV='staging';window.PLATFORM_ENV='staging';
    const read=File.prototype.text;File.prototype.text=async function(){if(this.name==='lento.json')await new Promise(r=>setTimeout(r,900));return read.call(this)};
   });
   await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(u.origin===host)return route.continue();
    if(u.origin!==api)return route.abort();
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{...headers,'access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'authorization,content-type'}});
    if(req.method()!=='GET'){writes++;return route.abort()}
    if(u.pathname==='/api/v7/export'){queries++;assert.equal(u.searchParams.get('scope'),'bolsa');const safe={...legacy,scope:'bolsa',tables:{settings:[]},backup_integrity:{complete:true},kv:{...legacy.kv,bolsa_trabajo:[{status:'published',id:'JOB-FAKE'}]}};safe.backup_digest={algorithm:'SHA-256',format:'json-stringify-without-backup_digest-v1',value:createHash('sha256').update(JSON.stringify(safe)).digest('hex')};return route.fulfill({json:safe,headers})}
    const data={'/api/admin_check':{success:true},'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true,build:'11754'}};
    return route.fulfill({json:data[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=audit');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   await page.getByText('Respaldo avanzado de la base de datos',{exact:true}).click();
   const file=page.locator('#backupPreviewFile'),out=page.locator('#backupPreviewResult'),compare=page.getByRole('button',{name:'Comparar Bolsa con la copia actual (sin restaurar)',exact:true});
   const restore=page.getByRole('button',{name:/Restauración bloqueada/});
   assert.equal(await restore.isDisabled(),true);
   await select(file,legacy,'anterior.json');await out.getByText(/Sin huella de integridad/).waitFor();
   await select(file,signed,'lento.json');await out.getByText('Revisando respaldo…',{exact:true}).waitFor();
   await select(file,'NO-JSON-DATO-PRIVADO','archivo.json');await out.getByText(/No se pudo leer un archivo JSON válido/).waitFor();
   await new Promise(r=>setTimeout(r,1000));
   assert.equal((await out.textContent()).includes('DATO-PRIVADO'),false);
   assert.equal((await out.textContent()).includes('Estructura reconocida'),false);
   await select(file,{...signed,kv:{...legacy.kv,bolsa_trabajo:[]}},'alterado.json');await out.getByText(/La huella no coincide/).waitFor();
   await compare.click();await out.getByText(/No se puede planificar la recuperación/).waitFor();assert.equal(queries,0);
   await select(file,signed,'completo.json');await out.getByText(/Huella de integridad verificada/).waitFor();assert.equal(queries,0);
   await compare.click();await out.getByText(/Ofertas: 0 faltantes, 0 diferentes, 0 duplicados, 1 iguales/).waitFor();
   assert.equal(queries,1);const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'Descargar respaldo de Bolsa',exact:true}).click();assert.match((await downloaded).suggestedFilename(),/^uadav-bolsa-/);assert.equal(queries,2);assert.equal(writes,0);assert.equal(await restore.isDisabled(),true);assert.deepEqual(errors,[]);
   assert.equal(await page.locator('#main').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   console.log('PASS '+width+'px: respaldo con y sin huella, archivos inválidos, respuesta vieja, comparación y restauración bloqueada.');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

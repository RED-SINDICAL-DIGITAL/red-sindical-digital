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
 for(const [width,disabled] of [[390,false],[1365,false],[390,true]]){
 const alt=disabled?{radio:false,events:false}:{}, errors=[],writes=[];
 const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
 try{
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging';});
  await page.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url());
   if(!['GET','OPTIONS'].includes(req.method())){writes.push([u.pathname,req.method()]);return r.abort()}
   if(u.origin===host)return r.continue();
   if(u.origin!==api)return r.abort();
   const fixture={
    '/api/admin_check':{success:true},'/api/config':{branding:{name:'UADAV QA'},modules:alt},
    '/api/health':{ok:true,version:'QA'},'/api/admin/d1/status':{configured:true},
    '/api/admin/exceptions':{count:0,items:[]},'/api/admin/stats':{artists:1},
    '/api/artistas':[{id:'FAKE-ART',nombre:'Perfil ficticio',visible:false,estado:'oculto'}],
    '/api/admin/artist-affiliation':{success:true,items:[]},
    '/api/cartelera':[{id:'QA-EVENT',titulo:'Evento ficticio',lugar:'Sala de prueba',fecha:'2028-06-18',link_compra:'https://tickets.example.invalid/qa'}]
   };
   return r.fulfill({json:fixture[u.pathname]??[],headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto(host+'/admin.html');
  await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
  const daily=page.getByRole('region',{name:'Ir directo',exact:true});
  await daily.waitFor();
  assert.equal(await daily.getByRole('button').count(),disabled?2:4);
  const artist=daily.getByRole('button',{name:/Artistas/});
  assert.ok(await artist.isVisible());await artist.click();
  await page.getByRole('row',{name:/Perfil ficticio/}).waitFor();
  assert.ok((await page.getByRole('button',{name:'Editar afiliación',exact:true}).count())===1);
  assert.ok(await page.locator('#editorialGuide').isHidden());
  if(width<700)await page.locator('#mobileMenu').click();
  const sr=page.getByRole('searchbox',{name:'Buscar sección',exact:true});
  await sr.fill('afiliación, editar');
  assert.equal(await page.locator('#nav [data-view]').count(),1);
  await page.locator('#navResultStatus').getByText('1 sección encontrada',{exact:true}).waitFor();
  await sr.press('Enter');
  assert.equal(await sr.inputValue(),'');
  assert.equal(new URL(page.url()).searchParams.get('section'),'artists');
  if(width<700){assert.equal(await page.locator('#mobileMenu').getAttribute('aria-expanded'),'false');await page.locator('#mobileMenu').click();}
  await sr.fill('noexiste');
  await page.getByText('No encontré secciones. Probá con otra palabra.',{exact:true}).waitFor();
  await sr.press('Escape');
  assert.equal(await sr.inputValue(),'');
  if(width<700)assert.equal(await page.locator('#mobileMenu').getAttribute('aria-expanded'),'true');
  await sr.fill('respaldo');
  assert.equal(await page.locator('#nav [data-view="audit"]').count(),1);
  await page.getByRole('button',{name:'Limpiar búsqueda',exact:true}).click();
  assert.equal(await sr.inputValue(),'');
  if(!disabled){
   await page.locator('#nav [data-view="events"]').click();
   const ev=page.getByRole('row',{name:/Evento ficticio/});await ev.waitFor();
   await ev.getByRole('button',{name:'Editar',exact:true}).click();
   const ed=page.getByRole('dialog',{name:'Editar evento',exact:true});await ed.waitFor();
   assert.equal(await ed.getByLabel('Enlace externo de entradas (opcional)',{exact:true}).inputValue(),'https://tickets.example.invalid/qa');
   assert.ok(await ed.getByText(/UADAV Stream no cobra ni emite entradas/).isVisible());
   assert.equal(await ed.locator('#eTicketMode,#eCapacity,#eTicketing').count(),0);
   await ed.getByRole('button',{name:'Cancelar',exact:true}).click();
   await page.getByRole('button',{name:/Crear evento/}).click();
   const create=page.getByRole('dialog',{name:'Crear evento',exact:true});
   await create.waitFor();assert.equal(await create.getByLabel('Enlace externo de entradas (opcional)',{exact:true}).inputValue(),'');
   await create.getByRole('button',{name:'Cancelar',exact:true}).click();
  }
  assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  console.log('PASS '+width+'px'+(disabled?' módulos desactivados':'')+' · accesos, búsqueda, teclado y afiliación en solo lectura');
 }finally{await page.close();}
 }
}finally{await browser?.close();server.close();}

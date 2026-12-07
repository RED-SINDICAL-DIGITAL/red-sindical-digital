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
  let rejectSave=false,loseAfterSave=false;
  let config={top:{activo:true,image_url:'https://example.test/original.png',target_url:'',html:'<img src="https://example.test/original.png">',custom:'preservar'},footer:{activo:true,html:'aviso histórico'},other:{custom:'preservar'}};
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
      if(u.pathname!=='/api/banners')return route.abort();
      if(rejectSave)return route.fulfill({status:503,json:{error:'QA: guardado no confirmado'},headers});
      config=req.postDataJSON();if(loseAfterSave)return route.fulfill({status:502,json:{error:'QA: respuesta cortada después del guardado'},headers});return route.fulfill({json:{success:true},headers});
    }
    const data={'/api/admin_check':{success:true},'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true},'/api/banners':config};
    return route.fulfill({json:data[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=ads');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   const save=page.locator('#adsSaveButton'),status=page.locator('#adsSaveStatus'),image=page.locator('#ban_top_image'),target=page.locator('#ban_top_link');
   await save.click();await status.getByText('No hay cambios para guardar.').waitFor();assert.equal(writes.length,0);
   await target.fill('http://example.test');await save.click();await status.getByText(/el enlace debe ser una dirección HTTPS/).waitFor();assert.equal(writes.length,0);
   await target.fill('');await image.fill('https://example.test/reemplazo.png');
   rejectSave=true;await save.click();await status.getByText(/QA: guardado no confirmado.*Tus cambios siguen/).waitFor();
   assert.equal(await image.inputValue(),'https://example.test/reemplazo.png');
   rejectSave=false;await save.click();await status.getByText('Espacios publicitarios guardados.').waitFor();
   assert.equal(config.top.custom,'preservar');assert.equal(config.other.custom,'preservar');assert.equal(config.footer.html,'aviso histórico');
   await image.fill('');await save.click();await status.getByText('Espacios publicitarios guardados.').waitFor();
   assert.equal(config.top.html,'');assert.equal(await page.locator('#adsSlotState_top').textContent(),'Sin pieza');
   config.other.custom='editar desde otra sesión';await image.fill('https://example.test/otro.png');await save.click();
   await status.getByText(/Otra sesión cambió/).waitFor();assert.equal(writes.length,3);
   assert.equal(await image.inputValue(),'https://example.test/otro.png');
   assert.equal(await page.locator('#main').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   config.other.custom='preservar';await page.reload();
   await image.fill('https://example.test/sin-respuesta.png');loseAfterSave=true;
   await save.click();await status.getByText('Espacios publicitarios guardados.').waitFor();
   assert.equal(config.top.image_url,'https://example.test/sin-respuesta.png');
   assert.equal(writes.length,4);
   assert.ok(writes.every(([ruta])=>ruta==='/api/banners'));
   assert.equal(await save.count(),1);assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: publicidad, sin escrituras innecesarias, datos históricos, error, cambios de otra sesión y sin conteos falsos.');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

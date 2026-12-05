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
  const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
  const errors=[],writes=[],reads=[];let outage=true,state='pendiente';
  try{
   page.on('pageerror',e=>errors.push(e.message));
   page.on('dialog',d=>d.accept());
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging';});
   await page.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*'};
    if(u.origin===host)return r.continue();
    if(u.origin!==api)return r.abort();
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:{...headers,'access-control-allow-methods':'GET, PATCH, OPTIONS','access-control-allow-headers':'authorization, content-type'}});
    if(req.method()!=='GET'){
     writes.push([u.pathname,req.method(),req.postDataJSON()]);
     if(u.pathname==='/api/admin/artist-inquiries'&&req.method()==='PATCH'){state=req.postDataJSON().estado;return r.fulfill({json:{success:true},headers})}
     return r.abort();
    }
    reads.push(u.pathname);
    if(u.pathname==='/api/contrataciones'&&outage)return r.fulfill({status:503,json:{error:'Temporalmente no disponible'},headers});
    const inquiry={id:'CONSULTA-QA',artist_id:'ART-QA',nombre:'María QA',ciudad:'Río Cuarto',evento:'Evento ficticio',estado:state,status:state};
    const fixture={
      '/api/admin_check':{success:true},'/api/config':{branding:{name:'UADAV QA'},modules:{ticketing:true,events:true}},'/api/health':{ok:true,version:'QA'},
      '/api/admin/stats':{},'/api/admin/exceptions':{items:[]},'/api/admin/artist-inquiries':{items:[inquiry]},
      '/api/contrataciones':[inquiry],'/api/artistas':[{id:'ART-QA',nombre:'Técnica del Sur'}],
      '/api/ticketing/orders':[{id:'ORD-QA',event_id:'EVENTO-HISTÓRICO-QA',buyer_name:'Cliente ficticio',status:'pending'}]
    };
    return r.fulfill({json:fixture[u.pathname]??[],headers});
   });
   await page.goto(host+'/admin.html?section=requests');
   await page.locator('#loginKey').fill('QA-FICTICIA');await page.locator('#loginBtn').click();
   await page.getByText('No se pudo cargar la bandeja de contrataciones.').waitFor();
   assert.equal(await page.locator('#artistContractRows').count(),0);
   outage=false;
   await page.getByRole('button',{name:'Reintentar',exact:true}).click();
   await page.getByRole('heading',{name:'Consultas de contratación',exact:true}).waitFor();
   const r=page.getByRole('row',{name:/CONSULTA-QA/});
   await page.getByRole('searchbox',{name:'Buscar consulta',exact:true}).fill('cuarto tecnica');
   await r.waitFor();
   const historical=page.locator('details').filter({hasText:'Historial de entradas'});
   assert.equal(await historical.getAttribute('open'),null);
   await historical.locator('summary').click();
   await historical.getByText('EVENTO-HISTÓRICO-QA').waitFor();
   assert.equal(await historical.getByRole('button').count(),0);
   await page.getByRole('button',{name:'Ir a Pendientes',exact:true}).click();
   const card=page.locator('#main section').filter({hasText:'CONSULTA-QA'});
   await card.getByText('María QA · Evento ficticio').waitFor();
   assert.equal(await card.getByRole('button').count(),1);
   await card.getByRole('button',{name:'Revisar',exact:true}).click();
   const detail=page.getByRole('dialog',{name:'Consulta de contratación',exact:true});
   await detail.getByText('Referencia: CONSULTA-QA').waitFor();
   assert.deepEqual(writes,[]);
   await detail.getByRole('button',{name:'Marcar como cerrada',exact:true}).click();
   await detail.waitFor({state:'hidden'});
   await r.getByRole('cell',{name:'Cerrada',exact:true}).waitFor();
   assert.deepEqual(writes,[['/api/admin/artist-inquiries','PATCH',{id:'CONSULTA-QA',estado:'cerrada'}]]);
   assert.deepEqual(errors,[]);assert.ok(reads.includes('/api/admin/artist-inquiries'));
   console.log('PASS '+width+'px: consulta caída, reintento, búsqueda, historial, referencia exacta y cierre ficticio');
  }finally{await page.close()}
 }
}finally{await browser?.close();server.close()}

// Synthetic Cartelera QA: cards are only shown after a fresh public verification.
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
const BASE='http://127.0.0.1:8765';
const API='https://uadav-api.uadavstream.workers.dev/api/';
const key='uadav_public_cache_v123',today=Date.now();
const cached={id:'QA-OLD',titulo:'Cartel anterior',fecha:'2099-01-20',ciudad:'Rosario',visible:true,portada:''};
const fresh={id:'QA-NEW',titulo:'Evento vigente confirmado',fecha:'2099-01-21',ciudad:'Rosario',visible:true,portada:''};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
try{
 for(const viewport of [{name:'mobile',width:390,height:844},{name:'desktop',width:1280,height:800}]){
  for(const offline of [false,true]){
   const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},serviceWorkers:'block'});
   await context.addInitScript(({key,API,today,cached})=>{
    if(location.hostname!=='127.0.0.1')return;
    sessionStorage.setItem(key,JSON.stringify({
      [API+'cartelera']:{time:today-1000,data:[cached]}
    }));
   },{key,API,today,cached});
   let writes=0,settled=0;
   await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(req.method()!=='GET'){writes++;return route.abort()}
    if(url.origin===BASE&&!url.pathname.startsWith('/api/'))return route.continue();
    if(!url.pathname.includes('/api/'))return route.abort();
    const path=url.pathname.split('/api/')[1];
    if(path==='cartelera'||path==='public/federated-feed'){
      await new Promise(r=>setTimeout(r,1800));settled++;
      return route.fulfill({status:offline?503:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(offline?{error:'offline'}:path==='cartelera'?[fresh]:[])});
    }
    if(path==='cartelera_slider')return route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"mode":"off"}'});
    return route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'[]'});
   });
   const page=await context.newPage(),pageErrors=[];
   page.on('pageerror',error=>pageErrors.push(String(error)));
   await page.goto(BASE+'/app.html?view='+encodeURIComponent('/cartelera.html'),{waitUntil:'domcontentloaded'});
   const view=page.frameLocator('#view');
   const old=view.locator('#grid .event-card').filter({hasText:'Cartel anterior'});
   await view.locator('#count').filter({hasText:/^Cargando agenda…$/}).waitFor({state:'visible',timeout:7000});
   await view.locator('#grid').getByText('Cargando agenda…',{exact:true}).waitFor({state:'visible',timeout:7000});
   assert.equal(settled,0,'exercise the window before network responses');
   assert.equal(await old.count(),0,'a stale card must not flash before verification');
   if(!offline){
    await view.locator('#grid .event-card').filter({hasText:'Evento vigente confirmado'}).waitFor({state:'visible',timeout:10000});
    assert.equal(await view.locator('#grid .event-card').filter({hasText:'Cartel anterior'}).count(),0,'withdrawn cards must disappear on refresh');
    assert.equal(await view.locator('#grid').getAttribute('inert'),null,'confirmed cards are actionable');
    assert.doesNotMatch(await view.locator('#count').innerText(),/verificando vigencia/i);
   }else{
    await view.getByRole('button',{name:'Reintentar carga',exact:true}).waitFor({state:'visible',timeout:10000});
    assert.equal(await old.count(),0,'offline must not reveal cached event details');
   }
   assert.equal(writes,0,'QA must not change production data');
   assert.deepEqual(pageErrors,[]);
   console.log('PASS cartelera cache verification',viewport.name,offline?'offline':'refresh',JSON.stringify({writes,settled}));
   await context.close();
  }
 }
 const detail=await browser.newPage({serviceWorkers:'block'});
 let withdrawn=false,catalogReads=0;
 await detail.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===BASE&&!url.pathname.startsWith('/api/'))return route.continue();
  const headers={'Access-Control-Allow-Origin':'*'};
  if(url.pathname==='/api/evento')return route.fulfill({status:withdrawn?404:200,json:withdrawn?{error:'No encontrado'}:cached,headers});
  if(url.pathname==='/api/cartelera'){catalogReads++;return route.fulfill({json:[cached],headers})}
  return route.abort();
 });
 await detail.goto(BASE+'/app.html?view='+encodeURIComponent('/evento.html?id='+cached.id),{waitUntil:'domcontentloaded'});
 const detailView=detail.frameLocator('#view');
 await detailView.getByRole('heading',{name:cached.titulo,exact:true}).waitFor({timeout:8000}).catch(async error=>{throw Error(error.message+' '+(await detailView.locator('#app').innerText({timeout:1200})).slice(0,220))});
 await detail.waitForTimeout(250);
 const oldCatalogReads=catalogReads;
 withdrawn=true;
 await detailView.locator('body').evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
 await detailView.getByRole('heading',{name:'Evento no disponible',exact:true}).waitFor({timeout:8000}).catch(async error=>{throw Error(error.message+' '+(await detailView.locator('#app').innerText({timeout:1200})).slice(0,220))});
 assert.equal(catalogReads,oldCatalogReads,'a withdrawn direct record must not consult the list');
 assert.equal(await detailView.getByRole('heading',{name:cached.titulo,exact:true}).count(),0);
 await detail.close();
 console.log('PASS direct link + back/forward: no fallback to a still-listed withdrawn record');
}finally{await browser.close()}

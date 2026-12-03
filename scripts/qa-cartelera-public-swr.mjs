// Read-only synthetic Cartelera QA: cached public cards are visible but not actionable until verified.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const BASE='http://127.0.0.1:8765';
const API='https://uadav-api.uadavstream.workers.dev/api/';
const key='uadav_public_cache_v123',today=Date.now();
const cached={id:'QA-OLD',titulo:'Cartel anterior',fecha:'2099-01-20',ciudad:'Rosario',visible:true,portada:''};
const fresh={id:'QA-NEW',titulo:'Evento vigente confirmado',fecha:'2099-01-21',ciudad:'Rosario',visible:true,portada:''};
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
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
    if(!url.pathname.includes('/api/'))return route.continue();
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
   try{await old.waitFor({state:'visible',timeout:7000})}catch(error){
    const state=await view.locator('body').evaluate(()=>({url:location.href,api:window.PLATFORM_API_BASE,cacheReady:!!window.UADAVPublicCache,
      saved:sessionStorage.getItem('uadav_public_cache_v123')?.slice(0,450),grid:document.querySelector('#grid')?.textContent?.slice(0,350),
      count:document.querySelector('#count')?.textContent,ready:document.readyState}));
    throw Error('missing cached preview '+JSON.stringify({state,pageErrors,settled})+' '+String(error.message).slice(0,120));
   }
   assert.equal(settled,0,'public cached first paint must precede API responses');
   assert.equal(await view.locator('#grid').getAttribute('inert'),'','unverified links cannot be activated');
   assert.match(await view.locator('#count').innerText(),/verificando vigencia/i);
   if(!offline){
    await view.locator('#grid .event-card').filter({hasText:'Evento vigente confirmado'}).waitFor({state:'visible',timeout:10000});
    assert.equal(await view.locator('#grid .event-card').filter({hasText:'Cartel anterior'}).count(),0,'withdrawn cards must disappear on refresh');
    assert.equal(await view.locator('#grid').getAttribute('inert'),null,'confirmed cards are actionable');
    assert.doesNotMatch(await view.locator('#count').innerText(),/verificando vigencia/i);
   }else{
    await view.getByText('Sin conexión, no se puede confirmar entradas ni eventos').waitFor({state:'visible',timeout:10000});
    assert.equal(await view.locator('#grid').getAttribute('inert'),'','cached items must remain read-only offline');
   }
   assert.equal(writes,0,'QA must not change production data');
   console.log('PASS cartelera cache verification',viewport.name,offline?'offline':'refresh',JSON.stringify({writes,settled}));
   await context.close();
  }
 }
}finally{await browser.close()}

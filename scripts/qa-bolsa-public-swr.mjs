// Read-only browser checks: cached public opportunities are previews, never proof of availability.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const BASE='http://127.0.0.1:8765',API='https://uadav-api.uadavstream.workers.dev/api/';
const key='uadav_public_cache_v123',path='public/federated-feed?kind=job&limit=100';
const oldJob={id:'QA-JOB-OLD',titulo:'Oferta anterior',rubro:'Música',ciudad:'Rosario',estado:'publicada',fecha_limite:'2099-11-30'};
const newJob={id:'QA-JOB-NEW',titulo:'Oportunidad confirmada',rubro:'Música',ciudad:'Rosario',estado:'publicada',fecha_limite:'2099-11-30'};
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const viewport of [{name:'mobile',width:390,height:844},{name:'desktop',width:1280,height:800}]){
  for(const offline of [false,true]){
   const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},serviceWorkers:'block'});
   await context.addInitScript(({key,path,API,oldJob})=>{
    if(location.hostname!=='127.0.0.1')return;
    sessionStorage.setItem(key,JSON.stringify({[API+path]:{time:Date.now()-1000,data:[oldJob]}}));
   },{key,path,API,oldJob});
   let writes=0,verifiedCalls=0;
   await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(req.method()!=='GET'){writes++;return route.abort()}
    if(u.origin===BASE&&!u.pathname.startsWith('/api/'))return route.continue();
    if(!u.pathname.includes('/api/'))return route.continue();
    const resource=u.pathname.split('/api/')[1];
    if(resource==='public/federated-feed'||resource==='bolsa_trabajo'){
     await new Promise(r=>setTimeout(r,1600));verifiedCalls++;
     return route.fulfill({status:offline?503:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(offline?{error:'offline'}:resource==='public/federated-feed'?[newJob]:[])});
    }
    return route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'[]'});
   });
   const page=await context.newPage(),pageErrors=[];
   page.on('pageerror',error=>pageErrors.push(String(error)));
   await page.goto(BASE+'/app.html?view='+encodeURIComponent('/bolsa-trabajo.html'),{waitUntil:'domcontentloaded'});
   const view=page.frameLocator('#view');
   const old=view.locator('#list .job').filter({hasText:'Oferta anterior'});
   try{await old.waitFor({state:'visible',timeout:9000})}catch(error){
    const details=await view.locator('body').evaluate(()=>({url:location.href,hasCache:!!window.UADAVPublicCache,
      key:sessionStorage.getItem('uadav_public_cache_v123')?.slice(0,260),
      listing:document.querySelector('#list')?.textContent?.slice(0,200)}));
    throw Error('cached opportunity not displayed '+JSON.stringify({details,pageErrors,verifiedCalls})+' '+String(error.message).slice(0,120));
   }
   assert.equal(verifiedCalls,0,'cached first paint must precede remote confirmation');
   assert.equal(await view.locator('#list').getAttribute('inert'),'','cached applications stay disabled');
   assert.match(await view.locator('#jobCount').innerText(),/verificando disponibilidad/i);
   if(!offline){
    await view.locator('#list .job').filter({hasText:'Oportunidad confirmada'}).waitFor({state:'visible',timeout:12000});
    assert.equal(await view.locator('#list .job').filter({hasText:'Oferta anterior'}).count(),0,'withdrawn jobs are removed');
    assert.equal(await view.locator('#list').getAttribute('inert'),null,'verified jobs become actionable');
   }else{
    await view.locator('#jobCount').getByText(/verificando disponibilidad/i).waitFor({state:'visible',timeout:12000});
    await page.waitForTimeout(2000);
    assert.equal(await view.locator('#list').getAttribute('inert'),'','no applications without server verification');
   }
   assert.equal(writes,0,'no remote writes');
   console.log('PASS bolsa public cache gate',viewport.name,offline?'offline':'refreshed',JSON.stringify({verifiedCalls,writes}));
   await context.close();
  }
 }
}finally{await browser.close()}

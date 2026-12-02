// Browser regression: first-visit editorial preview, session snapshot, then fresh public directory.
// Synthetic, read-only and isolated. Never uses live accounts or modifies the Worker.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const BASE='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const viewport of [{name:'mobile',width:390,height:844},{name:'desktop',width:1280,height:800}]){
  const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},serviceWorkers:'block'});
  let catalogCalls=0,catalogResolved=0,writes=0;
  const records=[{id:'ART-QA-111',nombre:'Artista Prueba Directorio',rubro:'Música',visible:true,foto:''},
                 {id:'ART-QA-112',nombre:'Segunda Artista Prueba',rubro:'Danza',visible:true,foto:''}];
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(request.method()!=='GET'){writes++;return route.abort()}
   if(url.origin===BASE&&!url.pathname.startsWith('/api/'))return route.continue();
   if(!url.pathname.includes('/api/'))return route.abort();
   const path=url.pathname.split('/api/')[1];
   if(path==='public/artistas'){
    catalogCalls++;
    await new Promise(resolve=>setTimeout(resolve,2400));
    catalogResolved++;
    return route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(records)});
   }
   if(path==='landing_config')return route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({popular_music_enabled:true})});
   return route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'[]'});
  });
  const page=await context.newPage(),pageErrors=[];
  page.on('pageerror',error=>pageErrors.push(String(error)));
  await page.goto(BASE+'/artistas.html?standalone=1',{waitUntil:'domcontentloaded'});
  try{await page.locator('#grid a.card').first().waitFor({state:'visible',timeout:5000})}
  catch(error){
   const state=await page.evaluate(()=>({grid:document.querySelector('#grid')?.innerHTML,
    notice:document.querySelector('#catalogNotice')?.innerText,
    scripts:[...document.scripts].map(x=>x.src||'inline').slice(-14),
    popular:!!window.UADAVPopularArtists,discovery:!!window.UADAVArtistDiscovery,
    regions:!!window.UADAVArtistRegions}));
   throw Error('First paint missing '+JSON.stringify({state,pageErrors,catalogCalls,catalogResolved})+'; '+String(error.message).slice(0,140));
  }
  assert.equal(catalogResolved,0,'editorial preview must appear before the first API response');
  assert.match(await page.locator('#catalogNotice').innerText(),/destacados/i);
  await page.getByText('Artista Prueba Directorio',{exact:true}).first().waitFor({state:'visible',timeout:12000});
  assert.equal(catalogCalls,1,'one catalog fetch on cold visit');
  // Warm navigation must show the complete saved public snapshot before the next API response.
  const completed=catalogResolved;
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByText('Artista Prueba Directorio',{exact:true}).first().waitFor({state:'visible',timeout:5000});
  assert.equal(catalogResolved,completed,'fresh session snapshot must display without awaiting network');
  assert.match(await page.locator('#catalogNotice').innerText(),/última lista guardada/i);
  await page.waitForFunction(()=>document.querySelector('#catalogNotice')?.hidden===true,{timeout:12000});
  assert.ok(catalogCalls>=1&&catalogCalls<=2,'existing public request cache may reuse the first response on immediate return');
  assert.equal(writes,0,'no API writes');
  console.log('PASS directory instant preview and snapshot',viewport.name,JSON.stringify({catalogCalls,writes}));
  await context.close();
 }
}finally{await browser.close()}

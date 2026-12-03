// Read-only browser contract. Override public inputs in Chromium; never submit Admin or start media.
import assert from 'node:assert/strict';
import {chromium,devices} from 'playwright';
const url=new URL(process.argv[2]||'https://invalid.local/promo');
assert.match(url.origin,/^https:\/\/[0-9a-f]{8}\.uadav-stream-staging\.pages\.dev$/);
assert.match(url.pathname,/^\/promo(?:\.html)?$/);
assert.equal(url.search+url.hash,'');
const video=process.env.STAGE_QA_VIDEO_ID||'ABCDEFGHIJK';
assert.match(video,/^[a-zA-Z0-9_-]{11}$/);
const source=clock=>({
 landing_live_spots:[{kind:'artist',source:'youtube',title:'Señal de prueba · no oficial',video_id:video,approved:true,confirmed:true,starts_at:new Date(clock-60000).toISOString(),ends_at:new Date(clock+600000).toISOString()}]
});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined});
try{
 for(const flags of [{live:false,radios:true},{live:true,radios:true}]){
  const time=Date.now();
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:393,height:852}});
  const errors=[], fulfilled=new Set(), blockedMedia=[];
  await context.route('**/*',route=>{
   const target=new URL(route.request().url());
   if(target.pathname==='/api/landing_config'||target.pathname==='/api/web_visibility'){
    fulfilled.add(target.pathname);
    return route.fulfill({json:target.pathname.endsWith('landing_config')?source(time):flags,headers:{'Access-Control-Allow-Origin':'*'}});
   }
   if(target.origin===url.origin&&!target.pathname.startsWith('/api/'))return route.continue();
   if(/youtube|ytimg/i.test(target.hostname))blockedMedia.push(target.hostname);
   return route.abort();
  });
  try{
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   await page.clock.install({time:new Date(time)});
   await page.goto(url.href,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.documentElement.hasAttribute('data-landing-visibility-known')&&!document.documentElement.hasAttribute('data-landing-pending'));
   assert.equal(fulfilled.has('/api/landing_config'),true);
   assert.equal(fulfilled.has('/api/web_visibility'),true);
   const slot=page.locator('#landingManualLive');
   assert.equal(await slot.count(),1);
   assert.equal(await slot.isVisible(),flags.live);
   if(flags.live){
    assert.equal(await slot.locator('h2').innerText(),'Señal de prueba · no oficial');
    assert.equal(await slot.locator('a').getAttribute('href'),'/app.html?view='+encodeURIComponent('/reproducir.html?v='+video));
    assert.equal(await slot.evaluate(el=>el===el.parentElement.firstElementChild),true);
    if(process.env.STAGE_QA_SCREENSHOT)await slot.screenshot({path:process.env.STAGE_QA_SCREENSHOT});
    await page.clock.fastForward(11*60000);
    assert.equal(await slot.isVisible(),false);
    assert.equal(await slot.locator('a').count(),0);
   }
   assert.deepEqual(errors,[]);
   assert.deepEqual(blockedMedia,[]);
   console.log(flags.live?'Mock signal shown before shelves; native route and expiry verified.':'Master disabled: mock signal hidden.');
  }finally{await context.close();}
 }
}finally{await browser.close();}

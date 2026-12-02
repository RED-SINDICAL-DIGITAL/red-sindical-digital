// Live read-only benchmark: compares the already published profile against this PR preview.
// Reporting is observational, never a pass/fail deployment gate. No API writes or user credentials.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const URLS=[
 {version:'production',base:'https://uadavstream.com.ar'},
 {version:'pr109',base:'https://dd2cad01.uadav-stream-staging.pages.dev'}
];
const channel='UCQAwFVphj7e1srdl7XMD05w';
const output='artifacts/artist-channel-speed';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
try{
 for(let trial=1;trial<=2;trial++){
  for(const entry of (trial===1?URLS:[...URLS].reverse())){
   const context=await browser.newContext({viewport:trial===1?{width:390,height:844}:{width:1280,height:800},serviceWorkers:'block'});
   const page=await context.newPage();
   const started=Date.now(),events=[],blockedMethods=[];
   await context.route('**/*',route=>{
    if(route.request().method()!=='GET'){
     blockedMethods.push(route.request().method());return route.abort();
    }
    return route.continue();
   });
   page.on('request',request=>{
    try{
     const u=new URL(request.url());
     if(u.pathname.includes('/youtube/channel_library')){
      events.push({atMs:Date.now()-started,kind:u.searchParams.get('kind'),id:u.searchParams.get('id'),urlHost:u.host});
     }
    }catch{}
   });
   const item={...entry,trial,viewport:trial===1?'mobile':'desktop',events,blockedMethods,measurement:'live-browser-read-only'};
   try{
    await page.goto(entry.base+'/artista.html?standalone=1&channel='+channel,
      {waitUntil:'domcontentloaded',timeout:18000});
    await page.locator('#shareArtist').waitFor({state:'visible',timeout:20000});
    item.profileReadyMs=Date.now()-started;
    await page.locator('[data-tab="videos"]').click({timeout:7000});
    await page.locator('#tab-videos .tile').first().waitFor({state:'visible',timeout:20000});
    item.firstVideoVisibleMs=Date.now()-started;
    item.status='measured';
    item.videoRequests=events.filter(x=>x.kind==='videos').length;
    item.infoRequests=events.filter(x=>x.kind==='info').length;
    const info=events.find(x=>x.kind==='info'),videos=events.find(x=>x.kind==='videos');
    item.videoStartRelativeToInfoMs=info&&videos?videos.atMs-info.atMs:null;
   }catch(error){
    item.status='inconclusive';
    item.reason=String(error?.message||error).slice(0,500);
   }
   results.push(item);
   console.log('LIVE_CHANNEL_BENCHMARK '+JSON.stringify(item));
   await context.close();
  }
 }
}finally{await browser.close()}
await writeFile(output+'/results.json',JSON.stringify(results,null,2)+'\n');
const measured=results.filter(x=>x.status==='measured');
if(measured.length===results.length){
 console.log('LIVE_RESULT_COMPLETE: controlled 2x2 observations; compare visible milliseconds and request-start ordering, do not attribute network variance to code.');
}else console.log('LIVE_RESULT_INCONCLUSIVE: '+measured.length+'/'+results.length+' measurements; cannot claim an end-to-end speedup.');

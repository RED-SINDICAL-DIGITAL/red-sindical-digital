// Direct canonical channel link: fetch videos while channel metadata is still pending.
// Isolated Chromium fixture; no requests to real APIs or user data.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const BASE='http://127.0.0.1:8765',CHANNEL='UCQAwFVphj7e1srdl7XMD05w';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const device of [{name:'mobile',width:390,height:844},{name:'desktop',width:1280,height:800}]){
  const context=await browser.newContext({viewport:{width:device.width,height:device.height},serviceWorkers:'block'});
  let infoRequests=0,videoRequests=0,writeRequests=0,releaseInfo=()=>{},infoHeld=false;
  let infoStarted,videoStarted;
  const gotInfo=new Promise(resolve=>infoStarted=resolve);
  const gotVideo=new Promise(resolve=>videoStarted=resolve);
  const allowInfo=new Promise(resolve=>releaseInfo=resolve);
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(request.method()!=='GET'){writeRequests++;return route.abort();}
   if(url.origin===BASE&&!url.pathname.startsWith('/api/'))return route.continue();
   if(!url.pathname.includes('/api/'))return route.abort();
   const path=url.pathname.split('/api/')[1],kind=url.searchParams.get('kind');
   const reply=data=>route.fulfill({status:200,contentType:'application/json',
    headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(data)});
   if(path==='youtube/channel_library'&&kind==='info'){
    infoRequests++;infoHeld=true;infoStarted();
    await allowInfo;
    return reply({channelId:CHANNEL,nombre:'Canal oficial de prueba',bio:'Perfil público sintético'});
   }
   if(path==='youtube/channel_library'&&kind==='videos'){
    videoRequests++;videoStarted();
    return reply({channel_id:CHANNEL,kind:'videos',items:[{
     id:'dQw4w9WgXcQ',videoId:'dQw4w9WgXcQ',provider:'youtube',
     title:'Video oficial de prueba',thumbnail:'/icon_192.png',
     url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    }],next_cursor:null});
   }
   if(path==='youtube/channel_library')return reply({channel_id:CHANNEL,kind:kind||'playlists',items:[],next_cursor:null});
   return reply([]);
  });
  const page=await context.newPage();
  await page.goto(BASE+'/artista.html?standalone=1&channel='+CHANNEL,{waitUntil:'domcontentloaded'});
  await Promise.race([
   Promise.all([gotInfo,gotVideo]),
   new Promise((_,reject)=>setTimeout(()=>reject(Error('Metadata and videos were not requested concurrently')),12000))
  ]);
  assert.ok(infoHeld,'info request must remain blocked while video request starts');
  assert.equal(infoRequests,1,'one metadata request');
  assert.equal(videoRequests,1,'one initial video request');
  releaseInfo();
  await page.locator('#shareArtist').waitFor({state:'visible',timeout:12000});
  await page.locator('[data-tab="videos"]').click();
  await page.locator('#tab-videos .tile').first().waitFor({state:'visible',timeout:15000});
  // Profile must reuse the already populated cache and issue no second video request.
  await page.waitForTimeout(300);
  assert.equal(videoRequests,1,'profile must reuse the prefetch rather than fetch again');
  assert.equal(writeRequests,0,'no remote writes');
  console.log('PASS parallel initial video and metadata',device.name,JSON.stringify({infoRequests,videoRequests,writeRequests}));
  await context.close();
 }
}finally{await browser.close()}

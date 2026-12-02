// A/B browser timing with identical mocked channel responses and network delays.
// Uses actual deployed frontend builds; makes no API writes and does not touch real artist data.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const CHANNEL='UCQAwFVphj7e1srdl7XMD05w',INFO_DELAY=1200,VIDEO_DELAY=1600;
const builds=[
 {name:'production-ui',base:'https://uadavstream.com.ar'},
 {name:'pr109-ui',base:'https://dd2cad01.uadav-stream-staging.pages.dev'}
];
const out='artifacts/artist-channel-speed';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const observations=[];
try{
 for(const viewport of [{name:'mobile',width:390,height:844},{name:'desktop',width:1280,height:800}]){
  for(const build of builds){
   const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},serviceWorkers:'block'});
   const page=await context.newPage(),t0=Date.now(),events=[];
   let writes=0;
   await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(req.method()!=='GET'){writes++;return route.abort();}
    if(url.origin===build.base&&!url.pathname.startsWith('/api/'))return route.continue();
    if(!url.pathname.includes('/api/'))return route.continue();
    const kind=url.searchParams.get('kind'),channel=url.searchParams.get('id');
    const isCatalog=url.pathname.endsWith('/youtube/channel_library');
    const respond=data=>route.fulfill({status:200,contentType:'application/json',
     headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(data)});
    if(isCatalog&&channel===CHANNEL&&['info','videos'].includes(kind)){
     events.push({kind,startMs:Date.now()-t0});
     await new Promise(r=>setTimeout(r,kind==='info'?INFO_DELAY:VIDEO_DELAY));
     if(kind==='info')return respond({channelId:CHANNEL,nombre:'Artista oficial de ensayo',bio:'Canal de demostración'});
     return respond({kind:'videos',channel_id:CHANNEL,items:[{
      id:'dQw4w9WgXcQ',videoId:'dQw4w9WgXcQ',provider:'youtube',
      title:'Video sintético del canal',thumbnail:'/icon_192.png',
      url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
     }],next_cursor:null});
    }
    return respond([]);
   });
   const result={build:build.name,viewport:viewport.name,infoDelayMs:INFO_DELAY,
     videoDelayMs:VIDEO_DELAY,events,writes};
   try{
    await page.goto(build.base+'/artista.html?standalone=1&channel='+CHANNEL,
      {waitUntil:'domcontentloaded',timeout:18000});
    await page.locator('#shareArtist').waitFor({state:'visible',timeout:16000});
    result.profileReadyMs=Date.now()-t0;
    await page.locator('[data-tab="videos"]').click({timeout:7000});
    await page.locator('#tab-videos .tile').first().waitFor({state:'visible',timeout:16000});
    result.firstVideoVisibleMs=Date.now()-t0;
    result.status='measured';
    result.videoRequests=events.filter(x=>x.kind==='videos').length;
    result.infoRequests=events.filter(x=>x.kind==='info').length;
    const info=events.find(x=>x.kind==='info'),video=events.find(x=>x.kind==='videos');
    result.videoStartRelativeToInfoMs=info&&video?video.startMs-info.startMs:null;
   }catch(e){result.status='inconclusive';result.reason=String(e.message||e).slice(0,350);}
   observations.push(result);console.log('CONTROLLED_CHANNEL_BENCHMARK '+JSON.stringify(result));
   await context.close();
  }
 }
}finally{await browser.close();}
await writeFile(out+'/controlled.json',JSON.stringify(observations,null,2)+'\n');
const measured=observations.filter(x=>x.status==='measured');
console.log(measured.length===observations.length?'CONTROLLED_RESULT_COMPLETE':'CONTROLLED_RESULT_INCONCLUSIVE',measured.length+'/'+observations.length);

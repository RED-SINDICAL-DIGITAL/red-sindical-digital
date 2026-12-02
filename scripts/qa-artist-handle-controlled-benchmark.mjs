// Read-only, controlled A/B of @handle startup on real deployed frontend builds.
// Both frontends receive identical synthetic channel responses, without account data.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const BUILDS=[{name:'production',base:'https://uadavstream.com.ar'},
 {name:'pr110',base:'https://ea080da0.uadav-stream-staging.pages.dev'}];
const CHANNEL='UCQAwFVphj7e1srdl7XMD05w',HANDLE='@pr110_bench_synthetic',OUT='artifacts/artist-handle-speed';
await mkdir(OUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const results=[];
try{
 for(const viewport of [{name:'mobile',width:390,height:844},{name:'desktop',width:1280,height:800}]){
  for(const build of BUILDS){
   const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},serviceWorkers:'block'});
   const page=await context.newPage(),started=Date.now(),events=[];
   let writes=0;
   await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(req.method()!=='GET'){writes++;return route.abort();}
    if(u.origin===build.base&&!u.pathname.startsWith('/api/'))return route.continue();
    if(!u.pathname.includes('/api/'))return route.continue();
    const kind=u.searchParams.get('kind'),id=u.searchParams.get('id');
    const isChannel=u.pathname.endsWith('/youtube/channel_library');
    const reply=data=>route.fulfill({status:200,contentType:'application/json',
      headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(data)});
    if(isChannel&&kind==='info'&&(id===HANDLE||id===CHANNEL)){
     events.push({kind,id,atMs:Date.now()-started});
     await new Promise(r=>setTimeout(r,id===HANDLE?900:650));
     return reply({channelId:CHANNEL,nombre:'Canal ficticio de rendimiento',bio:'Prueba local de identidad'});
    }
    if(isChannel&&kind==='videos'&&id===CHANNEL){
     events.push({kind,id,atMs:Date.now()-started});
     await new Promise(r=>setTimeout(r,1250));
     return reply({kind:'videos',channel_id:CHANNEL,items:[{
      id:'dQw4w9WgXcQ',videoId:'dQw4w9WgXcQ',provider:'youtube',
      title:'Video sintético',thumbnail:'/icon_192.png',
      url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
     }],next_cursor:null});
    }
    return reply([]);
   });
   const result={build:build.name,viewport:viewport.name,events,writes,handleDelayMs:900,videoDelayMs:1250};
   try{
    await page.goto(build.base+'/artista.html?standalone=1&channel='+encodeURIComponent(HANDLE),
      {waitUntil:'domcontentloaded',timeout:18000});
    await page.locator('#shareArtist').waitFor({state:'visible',timeout:16000});
    result.profileReadyMs=Date.now()-started;
    await page.locator('[data-tab="videos"]').click({timeout:7000});
    await page.locator('#tab-videos .tile').first().waitFor({state:'visible',timeout:16000});
    result.firstVideoVisibleMs=Date.now()-started;
    result.videoRequests=events.filter(e=>e.kind==='videos').length;
    result.handleRequests=events.filter(e=>e.kind==='info'&&e.id===HANDLE).length;
    result.status='measured';
   }catch(error){result.status='inconclusive';result.reason=String(error?.message||error).slice(0,320)}
   results.push(result);
   console.log('CONTROLLED_HANDLE_BENCHMARK '+JSON.stringify(result));
   await context.close();
  }
 }
}finally{await browser.close()}
await writeFile(OUT+'/results.json',JSON.stringify(results,null,2)+'\n');
console.log(results.every(x=>x.status==='measured')?'CONTROLLED_HANDLE_COMPLETE':'CONTROLLED_HANDLE_INCONCLUSIVE',results.filter(x=>x.status==='measured').length+'/'+results.length);

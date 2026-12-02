// Synthetic @handle -> verified UC ID -> first video, isolated Chromium; no live API writes.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const BASE='http://127.0.0.1:8765';
const CHANNEL='UCQAwFVphj7e1srdl7XMD05w';
const HANDLE='@pr110_synthetic';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const device of [{name:'mobile',width:390,height:844},{name:'desktop',width:1280,height:800}]){
  const context=await browser.newContext({viewport:{width:device.width,height:device.height},serviceWorkers:'block'});
  const calls=[];
  let writes=0;
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(request.method()!=='GET'){writes++;return route.abort();}
   if(url.origin===BASE&&!url.pathname.startsWith('/api/'))return route.continue();
   if(!url.pathname.includes('/api/'))return route.abort();
   const resource=url.pathname.split('/api/')[1],kind=url.searchParams.get('kind'),id=url.searchParams.get('id');
   const reply=data=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(data)});
   if(resource==='youtube/channel_library'&&kind==='info'){
    calls.push({kind,id});
    assert.ok(id===HANDLE||id===CHANNEL,'only the selected handle or verified channel ID may be queried');
    await new Promise(r=>setTimeout(r,300));
    return reply({channelId:CHANNEL,nombre:'Canal ficticio oficial',bio:'Prueba de canal público'});
   }
   if(resource==='youtube/channel_library'&&kind==='videos'){
    calls.push({kind,id});
    assert.equal(id,CHANNEL,'video catalog must use the verified canonical ID');
    await new Promise(r=>setTimeout(r,400));
    return reply({channel_id:CHANNEL,kind:'videos',items:[{
     id:'dQw4w9WgXcQ',videoId:'dQw4w9WgXcQ',provider:'youtube',
     title:'Video ficticio',thumbnail:'/icon_192.png',
     url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    }],next_cursor:null});
   }
   if(resource==='youtube/channel_library')return reply({channel_id:CHANNEL,kind:kind||'playlists',items:[],next_cursor:null});
   return reply([]);
  });
  const page=await context.newPage();
  await page.goto(BASE+'/artista.html?standalone=1&channel='+encodeURIComponent(HANDLE),{waitUntil:'domcontentloaded'});
  await page.locator('#shareArtist').waitFor({state:'visible',timeout:15000});
  await page.locator('[data-tab="videos"]').click();
  await page.locator('#tab-videos .tile').first().waitFor({state:'visible',timeout:15000});
  await page.waitForTimeout(250);
  const selected=calls.filter(x=>x.kind==='info'&&x.id===HANDLE);
  const videos=calls.filter(x=>x.kind==='videos');
  assert.equal(selected.length,1,'initial identity resolution must query only the selected handle once');
  assert.equal(videos.length,1,'one canonical video catalog request, without duplication');
  assert.equal(videos[0].id,CHANNEL,'canonical video ID must match verified metadata');
  assert.ok(calls.indexOf(videos[0])>calls.indexOf(selected[0]),'videos must not start before handle verification');
  assert.equal(writes,0,'no remote writes');
  console.log('PASS @handle canonical prefetch',device.name,JSON.stringify({calls,writes}));
  await context.close();
 }
}finally{await browser.close()}

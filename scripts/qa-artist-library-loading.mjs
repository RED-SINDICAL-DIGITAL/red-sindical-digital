// Browser regression: synthetic public data, no Cloudflare or production writes.
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:8765';
const out='artifacts/artist-library-loading';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try {
 for(const viewport of [{name:'mobile',width:390,height:844},{name:'desktop',width:1280,height:800}]){
  const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},serviceWorkers:'block'});
  let releaseInitial=null,videoCalls=0,writes=0,privateReads=0;
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(request.method()!=='GET'){writes++;return route.abort();}
   if(url.origin===base&&!url.pathname.startsWith('/api/'))return route.continue();
   if(!url.pathname.includes('/api/'))return route.abort();
   const path=url.pathname.split('/api/')[1];
   if(path.includes('workspace')||path.includes('admin/')||path.includes('presskit'))privateReads++;
   const reply=(status,data)=>route.fulfill({status,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(data)});
   if(path==='public/artista')return reply(200,{
     id:'ART-QA123',nombre:'Artista de prueba',bio:'Perfil de demostración para comprobar la carga.',
     rubro:'Música',visible:true,discovered:true,generated:true,canal:'@syntheticartist',
     youtube_auto_content:true,profile_display:{videos:true,playlists:true},auto_content:[]
   });
   if(path==='youtube/channel_library'&&url.searchParams.get('kind')==='videos'){
     videoCalls++;
     if(videoCalls===1){
       await new Promise(resolve=>{releaseInitial=resolve;});
       return reply(503,{error:'temporary synthetic failure'});
     }
     return reply(200,{kind:'videos',items:[{
       id:'dQw4w9WgXcQ',videoId:'dQw4w9WgXcQ',title:'Video de prueba',
       provider:'youtube',thumbnail:'/icon_192.png',url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
     }],next_cursor:null});
   }
   if(path==='youtube/channel_library')return reply(200,{kind:url.searchParams.get('kind')||'info',items:[],next_cursor:null});
   return reply(200,[]);
  });
  const page=await context.newPage();
  await page.goto(base+'/artista.html?standalone=1&id=ART-QA123',{waitUntil:'domcontentloaded'});
  await page.locator('.artist-lookup-skeleton').waitFor({state:'visible',timeout:15000});
  await page.waitForFunction(()=>document.querySelectorAll('.artist-lookup-skeleton > div').length===3);
  await page.screenshot({path:out+'/'+viewport.name+'-loading.png',fullPage:true});
  assert.equal(videoCalls,1,'only one initial video request');
  assert.ok(releaseInitial,'pending request is controlled by fixture');
  releaseInitial();
  await page.locator('[data-tab="videos"]').click();
  const retry=page.locator('#youtube-videos-controls button');
  await retry.filter({hasText:'Reintentar'}).waitFor({state:'visible',timeout:15000});
  await page.waitForFunction(()=>document.querySelector('.artist-lookup-skeleton')?.style.display==='none');
  await page.screenshot({path:out+'/'+viewport.name+'-retry.png',fullPage:true});
  await retry.click();
  await page.locator('#tab-videos .tile').first().waitFor({state:'visible',timeout:15000});
  await page.waitForFunction(()=>document.querySelector('#youtube-videos-controls')?.getAttribute('aria-busy')==='false');
  assert.equal(videoCalls,2,'retry must issue a single additional video request');
  // Persist a synthetic favorite separately from the public profile's follow list.
  await page.evaluate(()=>localStorage.setItem('uadav_favorites_v1',JSON.stringify([{id:'synthetic-favorite',title:'Guardado de prueba'}])));
  const follow=page.locator('#followArtist');
  await follow.waitFor({state:'visible',timeout:12000});
  await follow.click();
  await page.waitForFunction(()=>document.getElementById('followArtist')?.getAttribute('aria-pressed')==='true');
  const before=await page.evaluate(()=>({
    followed:JSON.parse(localStorage.getItem('uadav_following_v1')||'[]').some(x=>x.id==='ART-QA123'),
    favorites:JSON.parse(localStorage.getItem('uadav_favorites_v1')||'[]').map(x=>x.id)
  }));
  assert.equal(before.followed,true,'synthetic artist should be followed');
  assert.deepEqual(before.favorites,['synthetic-favorite'],'existing favorites must be preserved');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#followArtist[aria-pressed="true"]').waitFor({state:'visible',timeout:15000});
  const after=await page.evaluate(()=>({
    followed:JSON.parse(localStorage.getItem('uadav_following_v1')||'[]').some(x=>x.id==='ART-QA123'),
    favorites:JSON.parse(localStorage.getItem('uadav_favorites_v1')||'[]').map(x=>x.id)
  }));
  assert.equal(after.followed,true,'following state must survive page reload');
  assert.deepEqual(after.favorites,['synthetic-favorite'],'favorites must survive profile reload');

  assert.equal(writes,0,'no writes allowed');
  assert.equal(privateReads,0,'no private API reads allowed');
  await page.screenshot({path:out+'/'+viewport.name+'-loaded.png',fullPage:true});
  console.log('PASS',viewport.name,'skeleton -> 503 retry -> loaded',JSON.stringify({videoCalls,writes,privateReads}));
  await context.close();
 }
}finally{await browser.close();}

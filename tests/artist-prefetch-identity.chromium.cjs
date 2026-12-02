'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const ORIGIN='http://127.0.0.1:8765',CHANNEL='UCHdmFPerxgEUdLeDNO2F_NA';
const artist={id:'qa-prefetch',nombre:'Cantante de Prueba',rubro:'Música · Rock',provincia:'Santa Fe',canal:CHANNEL,visible:true,youtube_auto_content:true};
async function run(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/app.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1365,height:900},serviceWorkers:'block'});let videos=0;
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url.includes('/api/')){
    const u=new URL(url),path=u.pathname;
    let data={};
    if(path.endsWith('/public/artistas')||path.endsWith('/artistas'))data=[artist];
    else if(path.endsWith('/public/artista'))data=artist;
    else if(path.endsWith('/landing_config'))data={popular_music_enabled:false};
    else if(path.endsWith('/config'))data={modules:{artists:true,events:true,radio:true,iptv:true}};
    else if(path.endsWith('/youtube/channel_library')){
     const kind=u.searchParams.get('kind');
     if(kind==='videos'){videos++;data={kind,channel_id:CHANNEL,items:[{id:'aaaaaaaaaaa',videoId:'aaaaaaaaaaa',titulo:'Video del canal',provider:'youtube',url:'https://www.youtube.com/watch?v=aaaaaaaaaaa'}],next_cursor:null}}
     else data={kind,channel_id:CHANNEL,items:[],next_cursor:null};
    }
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'access-control-allow-origin':'*'}});
   }
   return url.startsWith(ORIGIN)?route.continue():route.abort();
  });
  await page.goto(ORIGIN+'/app.html?view=%2Fartistas.html',{waitUntil:'domcontentloaded'});
  const frame=page.frameLocator('#view');
  const link=frame.locator('#grid a.card').filter({hasText:artist.nombre}).first();
  await link.waitFor({state:'visible',timeout:15000});
  assert.equal(await link.getAttribute('data-channel'),CHANNEL);
  await link.hover();
  await page.waitForTimeout(700);
  assert.equal(videos,1,'desktop intent warms first page before navigation');
  await link.click();
  await frame.locator('h1.title').filter({hasText:artist.nombre}).waitFor({state:'visible',timeout:15000});
  await frame.locator('#tab-inicio .tile').first().waitFor({state:'visible',timeout:12000});
  assert.equal(videos,1,'profile reuses prefetched session payload; no duplicate provider request');
  console.log('PASS PREFETCH hover + profile; channel video requests:',videos);
  await page.close();
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
run().catch(e=>{console.error(e);process.exitCode=1});

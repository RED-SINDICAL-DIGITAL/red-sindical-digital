'use strict';
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const ORIGIN='http://127.0.0.1:8765',CHANNEL='UCHdmFPerxgEUdLeDNO2F_NA';
async function run(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/artista.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [320,393,768,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   let videoRequests=0;
   await page.route('**/*',route=>{
    const url=route.request().url();
    if(url.includes('/api/')){
     const u=new URL(url),path=u.pathname;
     let data={};
     if(path.endsWith('/youtube/channel_library')){
      const kind=u.searchParams.get('kind');
      if(kind==='videos'){
       videoRequests++;
       data={kind,channel_id:CHANNEL,items:Array.from({length:8},(_,i)=>({id:'qa-video-'+i,videoId:'aaaaaaaaaa'+i,titulo:'Video del canal '+i,thumbnail:'/media-fallback.svg',url:'https://www.youtube.com/watch?v=aaaaaaaaaa'+i,provider:'youtube'})),next_cursor:null};
      }else if(kind==='info')data={channelId:CHANNEL,nombre:'Soledad Pastorutti',foto:''};
      else data={kind,channel_id:CHANNEL,items:[],next_cursor:null};
     }
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'access-control-allow-origin':'*'}});
    }
    return url.startsWith(ORIGIN)?route.continue():route.abort();
   });
   await page.goto(ORIGIN+'/artista.html?standalone=1&channel='+CHANNEL,{waitUntil:'domcontentloaded'});
   await page.locator('#tab-inicio .artist-featured .tile').first().waitFor({state:'visible',timeout:16000});
   await page.waitForFunction(()=>document.querySelectorAll('#tab-inicio .artist-featured .tile').length>=6,{timeout:16000});
   const loading=await page.locator('#tab-inicio .artist-featured .tile img').evaluateAll(els=>els.map(e=>({loading:e.loading,priority:e.getAttribute('fetchpriority')})));
   assert.equal(loading.length,6);
   assert.ok(loading.slice(0,3).every(x=>x.loading==='eager'&&x.priority==='high'));
   assert.ok(loading.slice(3).every(x=>x.loading==='lazy'&&x.priority===null));
   assert.equal(videoRequests,1);
   await page.locator('#tab-inicio .artist-featured .tile button').first().waitFor({state:'visible'});
   console.log('PASS ARTIST FIRST CONTENT '+width+'px; videos requests '+videoRequests+'; '+JSON.stringify(loading));
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
run().catch(e=>{console.error(e);process.exitCode=1});

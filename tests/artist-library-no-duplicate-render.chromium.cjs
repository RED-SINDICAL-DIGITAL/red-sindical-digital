'use strict';
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const ORIGIN='http://127.0.0.1:8765',CHANNEL='UCHdmFPerxgEUdLeDNO2F_NA';
async function main(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/artista.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [393,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.pathname.endsWith('/uadav-artist-library-v136.js'))return route.fulfill({status:200,contentType:'application/javascript',body:"window.UADAVArtistLibrary={mount({onVideos}){window.__qaVideos=onVideos},isCurrent(){return true}};"});
    if(u.pathname.startsWith('/api/')){
     let data={};
     if(u.pathname.endsWith('youtube/channel_library')&&u.searchParams.get('kind')==='info')data={channelId:CHANNEL,nombre:'Soledad Pastorutti'};
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'access-control-allow-origin':'*'}});
    }
    return u.origin===ORIGIN?route.continue():route.abort();
   });
   await page.goto(ORIGIN+'/artista.html?standalone=1&channel='+CHANNEL,{waitUntil:'domcontentloaded'});
   await page.locator('h1.title').filter({hasText:'Soledad Pastorutti'}).waitFor({state:'visible',timeout:15000});
   const result=await page.evaluate(async()=>{
    const pause=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const item={id:'aaaaaaaaaaa',videoId:'aaaaaaaaaaa',titulo:'Video original',provider:'youtube',url:'https://www.youtube.com/watch?v=aaaaaaaaaaa',thumbnail:'/media-fallback.svg'};
    if(typeof window.__qaVideos!=='function')throw Error('Library callback missing');
    window.__qaVideos([item]);await pause();
    const hero=document.querySelector('.hero');
    const count=document.querySelectorAll('#tab-inicio .artist-featured .tile').length;
    const callback=window.__qaVideos;
    callback([{...item}]);await pause();
    return {sameHero:hero===document.querySelector('.hero'),countBefore:count,countAfter:document.querySelectorAll('#tab-inicio .artist-featured .tile').length};
   });
   assert.equal(result.sameHero,true,'duplicate library response must not recreate profile at '+width);
   assert.equal(result.countBefore,result.countAfter);
   assert.ok(result.countBefore>0);
   console.log('PASS ARTIST DUPLICATE RENDER '+width+'px '+JSON.stringify(result));
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
main().catch(e=>{console.error(e);process.exitCode=1});

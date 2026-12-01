'use strict';
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');

const PORT=8765;
const ORIGIN='http://127.0.0.1:'+PORT;
const invalid={id:'invalid-radio',nombre:'Radio sin servidor',stream_url:'https://',logo:'/radio-fallback.svg'};
const valid={id:'valid-radio',nombre:'Radio de prueba',stream_url:'https://audio.example.com/test.mp3',logo:'/radio-fallback.svg'};
const signal={video_id:'abcdefghijk',provider:'youtube',url:'https://www.youtube.com/watch?v=abcdefghijk',artist_name:'Canal de prueba',title:'Video de prueba',activa:true};

async function main(){
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<60;i++){try{const r=await fetch(ORIGIN+'/app.html');if(r.ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  for(const width of [320,393,768,1280]){
   const page=await browser.newPage({viewport:{width,height:900},permissions:[]});
   const failures=[];
   page.on('pageerror',err=>failures.push(err.message));
   await page.route('**/*',async route=>{
    const request=route.request();const url=request.url();
    if(url.includes('/api/')){
     const pathname=new URL(url).pathname;
     const data=pathname.includes('senales_oficiales')?[signal]:pathname.includes('radios')?[invalid,valid]:pathname.includes('public/live-artists')||pathname.includes('public/live-argentina')?[]:pathname.endsWith('/config')?{modules:{radio:true,iptv:true}}:{};
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
    }
    if(url.startsWith(ORIGIN))return route.continue();
    return route.abort();
   });
   await page.goto(ORIGIN+'/app.html?view=%2Fen-vivo.html',{waitUntil:'domcontentloaded'});
   const frame=page.frameLocator('#view');
   await frame.locator('[data-live-radio]').first().waitFor({state:'visible',timeout:25000});
   assert.equal(await frame.locator('[data-live-radio]').count(),2,'both radio cards appear at '+width);
   // Real user click on a live video card, through the embedded app iframe.
   await frame.locator('#official .card').first().click({timeout:15000});
   await page.waitForFunction(()=>Boolean(window.UADAVShellHost?.playbackState()?.media),{timeout:10000});
   await page.evaluate(()=>window.UADAVShellHost.setMediaMode('mini'));
   // A malformed radio URL must not close the playing video or select the radio.
   await frame.locator('[data-live-radio="0"]').click({timeout:15000});
   let state=await page.evaluate(()=>window.UADAVShellHost.playbackState());
   assert.ok(state.media,'video continues after invalid radio click at '+width);
   assert.equal(state.radio,null,'invalid radio not selected at '+width);
   // A valid radio card must hand off to the shared radio player.
   await frame.locator('[data-live-radio="1"]').click({timeout:15000});
   state=await page.evaluate(()=>window.UADAVShellHost.playbackState());
   assert.equal(state.radio?.id,'valid-radio','valid radio selected at '+width);
   assert.equal(state.media,null,'video stopped when valid radio selected at '+width);
   await page.evaluate(()=>window.UADAVShellHost.navigate('/cartelera.html'));
   state=await page.evaluate(()=>window.UADAVShellHost.playbackState());
   assert.equal(state.radio?.id,'valid-radio','radio survives navigation at '+width);
   console.log('PASS '+width+'px: video click, invalid/valid radio clicks, navigation');
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
main().catch(e=>{console.error(e);process.exitCode=1});

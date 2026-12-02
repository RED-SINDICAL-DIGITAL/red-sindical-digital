'use strict';
const { chromium }=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const ORIGIN='http://127.0.0.1:8765';
async function run(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/en-vivo.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [320,393,768,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   await page.route('**/*',route=>{
    const url=route.request().url();
    if(url.includes('uadav-api.uadavstream.workers.dev/api/')||url.includes('/api/')){
     const path=new URL(url).pathname;
     const result=path.endsWith('/config')?{modules:{radio:true,iptv:true}}:path.includes('radios')?[{nombre:'Radio QA',id:'test',stream_url:'https://station.example.org/live'}]:path.includes('senales_oficiales')?[{title:'Canal QA',url:'https://www.youtube.com/watch?v=abcdefghijk',activa:true}]:[];
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});
    }
    if(url.startsWith(ORIGIN))return route.continue();
    return route.abort();
   });
   await page.goto(ORIGIN+'/en-vivo.html?standalone=1',{waitUntil:'domcontentloaded'});
   // Layout fixture: API loading/visibility is tested separately by live-modules-loading.test.cjs.
   await page.evaluate(()=>{
     const section=document.getElementById('radios');
     section.hidden=false;section.style.display='';
     document.getElementById('liveRadios').innerHTML='<button class="card" type="button">Radio de prueba</button>';
     document.getElementById('transmisiones').hidden=false;
     document.getElementById('transmisiones').style.display='';
     const spacer=document.createElement('div');spacer.style.height='1500px';spacer.setAttribute('aria-hidden','true');document.querySelector('main').appendChild(spacer);
   });
   await page.locator('.live-formats a[href="#radios"]').click();
   await page.waitForFunction(()=>location.hash==='#radios');
   const dims=await page.evaluate(()=>{
    const nav=document.querySelector('.live-formats').getBoundingClientRect();
    const radios=document.getElementById('radios').getBoundingClientRect();
    return {top:nav.top,bottom:nav.bottom,radioTop:radios.top,screen:innerWidth};
   });
   assert.ok(await page.evaluate(()=>scrollY>0),'format click must cause real vertical scrolling at '+width);
   assert.ok(dims.top>=-1&&dims.top<100,'formats stay reachable at '+width+': '+JSON.stringify(dims));
   assert.ok(dims.radioTop>=dims.bottom-2,'radios anchor not hidden behind formats at '+width+': '+JSON.stringify(dims));
   assert.equal(await page.locator('.live-formats a:visible').count(),2);
   console.log('PASS NAV '+width+'px '+JSON.stringify(dims));
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
run().catch(e=>{console.error(e);process.exitCode=1});

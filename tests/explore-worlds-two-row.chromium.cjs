'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const ORIGIN='http://127.0.0.1:8765';
async function main(){
 const server=spawn(process.platform==='win32'?'python':'python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try {
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/app.html',{method:'HEAD'})).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({executablePath:process.env.UADAV_CHROME,headless:true,args:['--no-sandbox']});
  for(const width of [320,393,768,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   await page.route('**/*',route=>route.request().url().startsWith(ORIGIN)?route.continue():route.abort());
   await page.goto(ORIGIN+'/app.html?view=%2Findex-v117.html',{waitUntil:'domcontentloaded'});
   const frame=page.frameLocator('#view');
   const buttons=frame.locator('#worldsSection .world[data-world]');
   await buttons.first().waitFor({state:'visible',timeout:20000});
   const rails=frame.locator('#worldsSection .worlds');
   await rails.nth(1).waitFor({state:'visible'});
   const layout=await rails.evaluateAll(groups=>groups.map(rail=>{
     const cards=[...rail.querySelectorAll('.world[data-world]')];
     return {count:cards.length,visible:cards.filter(el=>el.offsetWidth&&el.offsetHeight&&getComputedStyle(el).visibility!=='hidden').length,
       rows:new Set(cards.map(el=>el.offsetTop)).size,overflow:getComputedStyle(rail).overflowX,
       scrollWidth:rail.scrollWidth,clientWidth:rail.clientWidth};
   }));
   assert.deepEqual(layout.map(r=>r.count),[9,6]);
   assert.deepEqual(layout.map(r=>r.visible),[9,6]);
   if(width<=700){
     assert.ok(layout[0].rows>=2,'primary categories wrap on mobile');
     assert.equal(layout[1].rows,1);
     assert.match(layout[1].overflow,/auto|scroll/);
     assert.ok(layout[1].scrollWidth>layout[1].clientWidth);
     await buttons.last().scrollIntoViewIfNeeded();
     assert.ok(await buttons.last().evaluate(el=>{
       const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1;
     }));
   }
   await buttons.first().click();
   await frame.locator('#musicGenres').waitFor({state:'visible',timeout:10000});
   console.log('PASS WORLDS '+width+'px '+JSON.stringify(layout));
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
main().catch(e=>{console.error(e);process.exitCode=1});

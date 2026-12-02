'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const ORIGIN='http://127.0.0.1:8765';
async function main(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try {
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/app.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [320,393,768,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   await page.route('**/*',route=>route.request().url().startsWith(ORIGIN)?route.continue():route.abort());
   await page.goto(ORIGIN+'/app.html?view=%2Findex-v117.html',{waitUntil:'domcontentloaded'});
   const frame=page.frameLocator('#view');
   const buttons=frame.locator('#worldsSection .world[data-world]');
   await buttons.first().waitFor({state:'visible',timeout:20000});
   const layout=await frame.locator('#worldsSection .worlds').evaluate(rail=>{
     const style=getComputedStyle(rail);const nodes=[...rail.querySelectorAll('.world')];
     const visible=nodes.filter(el=>getComputedStyle(el).display!=='none');
     return {columns:style.gridTemplateColumns,rows:style.gridTemplateRows,flow:style.gridAutoFlow,
      total:nodes.length,visible:visible.length,scrollWidth:rail.scrollWidth,clientWidth:rail.clientWidth,
      first:visible[0]?.getBoundingClientRect().toJSON(),
      second:visible[1]?.getBoundingClientRect().toJSON(),
      third:visible[2]?.getBoundingClientRect().toJSON()};
   });
   assert.equal(layout.total,15,'no category removed at '+width);
   if(width<=700){
    assert.ok(layout.rows.split(' ').length===2,'two rows at '+width+': '+layout.rows);
    assert.ok(layout.second.y>layout.first.y+35,'second card below first at '+width);
    assert.ok(Math.abs(layout.third.y-layout.first.y)<10,'third card begins next column at '+width);
    assert.ok(layout.scrollWidth>layout.clientWidth,'horizontal overflow remains scrollable at '+width);
   }
   await buttons.first().click();
   await frame.locator('#musicGenres').waitFor({state:'visible',timeout:10000});
   console.log('PASS WORLDS '+width+'px '+JSON.stringify({rows:layout.rows,flow:layout.flow,total:layout.total,visible:layout.visible}));
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
main().catch(e=>{console.error(e);process.exitCode=1});

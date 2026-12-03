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
   const more=frame.locator('#homeWorldsMore');
   if(width<=700)await more.waitFor({state:'visible',timeout:6000});
   const layout=await frame.locator('#worldsSection .worlds').evaluate(rail=>{
     const style=getComputedStyle(rail);const nodes=[...rail.querySelectorAll('.world')];
     const visible=nodes.filter(el=>getComputedStyle(el).display!=='none');
     return {columns:style.gridTemplateColumns,rows:style.gridTemplateRows,flow:style.gridAutoFlow,
      total:nodes.length,visible:visible.length,scrollWidth:rail.scrollWidth,clientWidth:rail.clientWidth,
      first:visible[0]?.getBoundingClientRect().toJSON(),
      second:visible[1]?.getBoundingClientRect().toJSON(),
      third:visible[2]?.getBoundingClientRect().toJSON(),
      fourth:visible[3]?.getBoundingClientRect().toJSON()};
   });
   assert.equal(layout.total,15,'no category removed at '+width);
   if(width<=700){
    assert.equal(layout.visible,6,'only the main destinations initially visible at '+width);
    assert.equal(layout.rows.split(' ').length,2,'two compact rows at '+width);
    assert.ok(Math.abs(layout.second.y-layout.first.y)<10&&Math.abs(layout.third.y-layout.first.y)<10,'three tiles on the first row at '+width);
    assert.ok(layout.fourth.y>layout.first.y+35,'fourth card starts the second row at '+width);
    assert.ok(layout.scrollWidth<=layout.clientWidth+1,'no clipped tile or horizontal scroll at '+width);
    await more.click(); assert.equal(await frame.locator('#homeWorldsGrid .world:visible').count(),15);
    await more.click(); assert.equal(await frame.locator('#homeWorldsGrid .world:visible').count(),6);
    for(const key of ['live','events'])await frame.locator('[data-world="'+key+'"]').evaluate(el=>el.style.setProperty('display','none','important'));
    await frame.locator('#worldsSection[data-worlds-primary-count="4"]').waitFor();
    const compact=await frame.locator('#homeWorldsGrid').evaluate(el=>({cols:getComputedStyle(el).gridTemplateColumns.split(' ').length, count:[...el.querySelectorAll('.world')].filter(c=>c.getClientRects().length).length}));
    assert.deepEqual(compact,{cols:2,count:4},'four enabled routes create a balanced grid');
   } else {
    assert.equal(layout.visible,15,'all desktop categories stay visible');
    assert.equal(await more.isVisible(),false,'no redundant desktop disclosure');
   }
   await buttons.first().click();
   await frame.locator('#musicGenres').waitFor({state:'visible',timeout:10000});
   console.log('PASS WORLDS '+width+'px '+JSON.stringify({rows:layout.rows,flow:layout.flow,total:layout.total,visible:layout.visible}));
   if(width<=650){
    await page.goto(ORIGIN+'/promo.html',{waitUntil:'domcontentloaded'});
    const rail=page.locator('.landing-discover-rail');
    assert.equal(await rail.locator('.landing-discover:visible').count(),4);
    const dims=await rail.evaluate(el=>({w:el.clientWidth,scroll:el.scrollWidth,columns:getComputedStyle(el).gridTemplateColumns.split(' ').length}));
    assert.equal(dims.columns,2,'landing has two columns');
    assert.ok(dims.scroll<=dims.w+1,'landing categories fit without horizontal overflow');
    const entry=await page.locator('[data-landing-block="hero"] .landing-actions .landing-btn.primary').boundingBox();
    assert.ok(entry&&entry.height>=44&&entry.y+entry.height<=850,'main entry is reachable on first screen');
   }
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
main().catch(e=>{console.error(e);process.exitCode=1});

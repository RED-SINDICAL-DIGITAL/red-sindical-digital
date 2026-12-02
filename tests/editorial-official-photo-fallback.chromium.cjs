'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const ORIGIN='http://127.0.0.1:8765',CHANNEL='UCCcMBI7rksl75yaARqnJWfQ';
async function run(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/app.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [393,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   let infoRequests=0;
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.pathname.startsWith('/api/')){
     let data={};if(u.pathname.endsWith('channel_library')){
      const kind=u.searchParams.get('kind');
      if(kind==='info'){infoRequests++;data={channelId:CHANNEL,nombre:'Los Palmeras',foto:'https://yt3.ggpht.com/qa-palmeras-avatar'};}
      else data={kind,channel_id:CHANNEL,items:[],next_cursor:null};
     }else if(u.pathname.endsWith('/config'))data={modules:{artists:true}};
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'access-control-allow-origin':'*'}});
    }
    if(u.hostname==='yt3.ggpht.com')return route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"></svg>'});
    return u.origin===ORIGIN?route.continue():route.abort();
   });
   await page.goto(ORIGIN+'/app.html?view='+encodeURIComponent('/artista.html?channel='+CHANNEL),{waitUntil:'domcontentloaded'});
   const f=page.frameLocator('#view');
   await f.locator('h1.title').filter({hasText:'Los Palmeras'}).waitFor({state:'visible',timeout:15000});
   await f.locator('img.artist-avatar').waitFor({state:'visible',timeout:10000});
   assert.match(await f.locator('img.artist-avatar').getAttribute('src'),/^https:\/\/yt3\.ggpht\.com\//);
   assert.equal(infoRequests,1,'provider photo loaded only for selected channel');
   console.log('PASS OFFICIAL PHOTO '+width);
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
run().catch(e=>{console.error(e);process.exitCode=1});

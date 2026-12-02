'use strict';
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const ORIGIN='http://127.0.0.1:8765',CHANNEL='UCHdmFPerxgEUdLeDNO2F_NA';
const artist={id:'qa-santa-fe',nombre:'Artista de Prueba Santa Fe',rubro:'Música · Rock',provincia:'Santa Fe',canal:CHANNEL,visible:true,youtube_auto_content:true};
async function main(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/app.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [393,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   let videoRequests=0;
   await page.route('**/*',async route=>{
    const url=route.request().url();
    if(url.includes('/api/')){
     const u=new URL(url),path=u.pathname;
     let data={};
     if(path.endsWith('/public/artistas')||path.endsWith('/artistas'))data=[artist];
     else if(path.endsWith('/public/artista'))data=artist;
     else if(path.endsWith('/landing_config'))data={popular_music_enabled:false};
     else if(path.endsWith('/youtube/channel_library')){
      const kind=u.searchParams.get('kind');
      if(kind==='videos'){videoRequests++;data={kind:'videos',channel_id:CHANNEL,items:[
       {id:'aaaaaaaaaaa',videoId:'aaaaaaaaaaa',titulo:'Video oficial de prueba',thumbnail:'',provider:'youtube',url:'https://www.youtube.com/watch?v=aaaaaaaaaaa'}
      ],next_cursor:null}}
      else if(kind==='info')data={channelId:CHANNEL,nombre:artist.nombre,foto:'https://yt3.ggpht.com/artist-photo'};
      else data={kind,channel_id:CHANNEL,items:[],next_cursor:null};
     }else if(path.endsWith('/config'))data={modules:{artists:true,events:true,radio:true,iptv:true}};
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'access-control-allow-origin':'*'}});
    }
    return url.startsWith(ORIGIN)?route.continue():route.abort();
   });
   const directory='/artistas.html?cat=musica&genero=Rock&provincia=Santa+Fe';
   await page.goto(ORIGIN+'/app.html?view='+encodeURIComponent(directory),{waitUntil:'domcontentloaded'});
   const frame=page.frameLocator('#view');
   for(let visit=0;visit<2;visit++){
    await frame.locator('#grid a.card').filter({hasText:artist.nombre}).first().waitFor({state:'visible',timeout:20000});
    await frame.locator('#grid a.card').filter({hasText:artist.nombre}).first().click();
    await frame.locator('h1.title').filter({hasText:artist.nombre}).waitFor({state:'visible',timeout:15000});
    await frame.locator('#tab-inicio .tile').first().waitFor({state:'visible',timeout:15000});
    const back=frame.locator('.top-back button[data-nav]');
    assert.match(await back.getAttribute('data-nav'),/provincia=Santa\+Fe/);
    assert.match(await back.getAttribute('data-nav'),/genero=Rock/);
    await back.click();
    await frame.locator('#artistProvince').waitFor({state:'visible',timeout:15000});
    assert.equal(await frame.locator('#artistProvince').inputValue(),'Santa Fe');
   }
   assert.ok(videoRequests<=2,'cached channel video results should reduce repeat network queries: '+videoRequests);
   console.log('PASS ARTIST REVISIT '+width+'px; video requests: '+videoRequests);
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
main().catch(e=>{console.error(e);process.exitCode=1});

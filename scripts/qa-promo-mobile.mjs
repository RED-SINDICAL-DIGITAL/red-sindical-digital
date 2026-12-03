// Layout-only fixtures. Never post data or contact staging/production.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin='http://127.0.0.1:8765';
const dir='artifacts/promo-mobile';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const devices=[[320,660],[390,760],[412,890],[1366,610]];
const landing={landing_page:{values:{hero_video:'/assets/visual/uadav-portada-demo.mp4'}}};
try{
 for(const [width,height] of devices){
  const mobile=width<640;
  const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
  let writes=0;
  await context.route('**/*',request=>{
   const r=request.request(),u=new URL(r.url());
   if(r.method()!=='GET'){writes++;return request.abort();}
   if(u.origin===origin&&!u.pathname.startsWith('/api/'))return request.continue();
   if(u.pathname.startsWith('/api/')){
    const endpoint=u.pathname.split('/').pop();
    const body=endpoint==='landing_config'?landing:endpoint==='web_visibility'?{live:false,cartelera:false,media:false}:{};
    return request.fulfill({json:body,headers:{'access-control-allow-origin':'*'}});
   }
   return request.abort();
  });
  const page=await context.newPage();
  await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
  await page.locator('h1#landingTitle').waitFor({state:'visible'});
  await page.screenshot({path:dir+'/promo-'+width+'x'+height+'.png',fullPage:true});
  const layout=await page.evaluate(()=>{
   const q=s=>document.querySelector(s),r=s=>q(s).getBoundingClientRect();
   const a=q('#cineArtsTrack a'), ar=r('#cineArtsTrack a'), br=r('.landing-hero-bottom a');
   const grid=q('#cinemaCollectionsTrack');
   return {
    viewport:document.documentElement.clientWidth,
    pageOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    hero:r('.landing-hero').height, heroGap:r('#cineArts').top-br.bottom,
    overlap:r('.landing-hero').bottom-r('#cineArts').top,
    posterAspect:ar.width/ar.height,posterWidth:ar.width,trackWidth:r('#cineArtsTrack').width,
    cta:r('.landing-hero .landing-btn.primary').height, font:parseFloat(getComputedStyle(a.querySelector('strong')).fontSize),
    collections: getComputedStyle(grid).gridTemplateColumns.split(' ').filter(x=>parseFloat(x)>0).length,
    gridOverflow:grid.scrollWidth-grid.clientWidth, deviceFont:parseFloat(getComputedStyle(q('.cinema-devices h2')).fontSize),
    footerCount:document.querySelectorAll('footer').length,
    tracks:document.querySelectorAll('[data-rail-scroll]').length, arrows:document.querySelectorAll('[data-rail-step]').length
   };
  });
  assert.ok(layout.pageOverflow<=2,JSON.stringify(layout));
  assert.ok(layout.gridOverflow<=2,JSON.stringify(layout));
  assert.equal(layout.footerCount,1);assert.equal(layout.tracks,2);assert.equal(layout.arrows,0);
  assert.ok(layout.cta>=44,JSON.stringify(layout));
  if(mobile){
   assert.ok(layout.hero<=500,JSON.stringify(layout));
   assert.ok(layout.overlap>=65,JSON.stringify(layout));
   assert.ok(layout.heroGap>=3&&layout.heroGap<=64,JSON.stringify(layout));
   assert.ok(layout.posterAspect>.72&&layout.posterAspect<.8,JSON.stringify(layout));
   assert.ok(layout.posterWidth>=85&&layout.trackWidth/layout.posterWidth>=2.8&&layout.trackWidth/layout.posterWidth<=3.6,JSON.stringify(layout));
   assert.ok(layout.font>=12,JSON.stringify(layout));
   assert.equal(layout.collections,2);
   assert.ok(layout.deviceFont>=21&&layout.deviceFont<=25.5,JSON.stringify(layout));
  }else{
   assert.ok(layout.posterAspect>1.7,JSON.stringify(layout));
   assert.ok(layout.collections>=3,JSON.stringify(layout));
  }
  assert.equal(writes,0);
  await context.close();
  console.log(JSON.stringify({width,height,...layout}));
 }
}finally{await browser.close();}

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
   const pos=s=>r(s);
   const heads=[...document.querySelectorAll('.cinema-rail-head h2,.cinema-collection-title h2')];
   const cta=pos('.landing-hero .landing-btn.primary');
   return {
    viewport:document.documentElement.clientWidth,
    pageOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    hero:r('.landing-hero').height, heroGap:r('#cineArts').top-br.bottom,
    overlap:r('.landing-hero').bottom-r('#cineArts').top,
    posterAspect:ar.width/ar.height,posterWidth:ar.width,trackWidth:r('#cineArtsTrack').width,
    cta:r('.landing-hero .landing-btn.primary').height, font:parseFloat(getComputedStyle(a.querySelector('strong')).fontSize),
    collections: getComputedStyle(grid).gridTemplateColumns.split(' ').filter(x=>parseFloat(x)>0).length,
    gridOverflow:grid.scrollWidth-grid.clientWidth, deviceFont:parseFloat(getComputedStyle(q('.cinema-devices h2')).fontSize),
    chapterGaps:[pos('#cineMedia').top-pos('#cineArtsTrack').bottom,pos('.cinema-collection-title').top-pos('#cineMediaTrack').bottom],
    titlesFit:heads.every(e=>e.scrollWidth<=e.clientWidth+1),
    posterBorder:parseFloat(getComputedStyle(a).borderLeftWidth),
    ctaBounds:[cta.left,cta.right,cta.bottom,br.top],
    devicesBlue:getComputedStyle(q('.cinema-devices'),'::before').backgroundImage,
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
   assert.ok(layout.titlesFit&&layout.posterBorder===0,JSON.stringify(layout));
   assert.ok(layout.chapterGaps.every(n=>n>=20),JSON.stringify(layout));
   assert.ok(layout.ctaBounds[0]>=0&&layout.ctaBounds[1]<=width&&layout.ctaBounds[2]<layout.ctaBounds[3],JSON.stringify(layout));
   assert.ok(layout.devicesBlue.includes('rgb(12, 52, 76)'),layout.devicesBlue);
   assert.equal(layout.collections,2);
   assert.ok(layout.deviceFont>=21&&layout.deviceFont<=25.5,JSON.stringify(layout));
  }else{
   assert.ok(layout.posterAspect>1.7,JSON.stringify(layout));
   assert.ok(layout.collections>=3,JSON.stringify(layout));
  }

  if(mobile){
   const header=page.locator('.editorial-header');
   const bar=()=>header.evaluate(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,width:e.scrollWidth,client:e.clientWidth,position:getComputedStyle(e).position,bg:getComputedStyle(e).backgroundColor,away:e.hasAttribute('data-landing-headroom-away')}));
   const positions=()=>header.evaluate(e=>Object.fromEntries(
    [['menu','#editorialMenu'],['brand','.landing-brand'],['account','.editorial-account']].map(([name,sel])=>{
     const n=e.querySelector(sel),r=n.getBoundingClientRect(),s=getComputedStyle(n);
     return [name,{left:r.left,right:r.right,width:r.width,height:r.height,y:r.y,scroll:n.scrollWidth,client:n.clientWidth,pad:s.paddingLeft}];
    })));
   const verifyLayout=p=>{
    assert.ok(p.menu.left>=0&&p.menu.right+4<=p.brand.left&&p.brand.right+4<=p.account.left&&p.account.right<=width+1,JSON.stringify(p));
    assert.ok(Math.abs((p.brand.left+p.brand.right)/2-width/2)<=1,JSON.stringify(p));
    for(const box of Object.values(p)){
     assert.ok(box.width>=44&&box.height>=44&&box.scroll<=box.client+1,JSON.stringify(p));
     assert.ok(Math.abs(box.y-p.menu.y)<=1,JSON.stringify(p));
    }
   };
   const top=await bar();
   verifyLayout(await positions());
   for(const selector of ['.editorial-skip','#editorialMenu','.editorial-header .landing-brand','.editorial-header .editorial-account']){
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(selector).evaluate(e=>e===document.activeElement),true,'Tab order: '+selector);
   }
   await page.locator('.editorial-account').blur();
   assert.equal(top.position,'fixed');assert.equal(top.top,0);assert.ok(top.width<=top.client+1);
   const topCT=await page.locator('#landingTitle').boundingBox();
   assert.ok(topCT.y>top.bottom,JSON.stringify({top,topCT}));
   await page.evaluate(()=>scrollTo(0,300));
   await page.waitForFunction(()=>document.querySelector('.editorial-header').getBoundingClientRect().bottom<0);
   const hidden=await bar();assert.equal(hidden.away,true);
   const cdp=await context.newCDPSession(page);
   const rail=page.locator('#cineArtsTrack');
   const rb=await rail.boundingBox();
   const xs=Math.min(width-28,Math.round(rb.x+rb.width-40));
   const yr=Math.round(rb.y+rb.height/2);
   assert.ok(yr>0&&yr<height,JSON.stringify(rb));
   const oldY=await page.evaluate(()=>Math.round(scrollY));
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:xs,y:yr}]});
   for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:xs-k*22,y:yr}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForFunction(()=>document.querySelector('#cineArtsTrack').scrollLeft>20);
   assert.ok(Math.abs(await page.evaluate(()=>Math.round(scrollY))-oldY)<=2);
   assert.equal((await bar()).away,true);
   await page.evaluate(()=>scrollBy(0,-12));
   await page.waitForFunction(()=>document.querySelector('.editorial-header').getBoundingClientRect().top===0);
   const revealed=await bar();
   assert.equal(revealed.bg,'rgb(7, 18, 27)');
   verifyLayout(await positions());
   const beforeSwipeBack=await rail.evaluate(e=>e.scrollLeft);
   const backBox=await rail.boundingBox();
   const backY=Math.round(backBox.y+backBox.height*.62);
   const revealedY=await page.evaluate(()=>Math.round(scrollY));
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:70,y:backY}]});
   for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:70+k*22,y:backY}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForFunction(x=>document.querySelector('#cineArtsTrack').scrollLeft<x-15,beforeSwipeBack);
   assert.ok(Math.abs(await page.evaluate(()=>Math.round(scrollY))-revealedY)<=2);
   assert.equal((await bar()).away,false);
   const account=page.getByRole('link',{name:'Mi cuenta'});
   assert.equal(await account.getAttribute('href'),'/app.html?view=%2Fusuario.html%3Fvista%3Dcuenta');
   const menu=page.getByRole('button',{name:'Abrir menú'});
   await menu.click();await page.getByRole('dialog').waitFor({state:'visible'});
   await page.evaluate(()=>scrollBy(0,180));
   assert.equal((await bar()).away,false);
   await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
   assert.equal(await menu.evaluate(e=>document.activeElement===e),true);
   await page.screenshot({path:dir+'/promo-header-revealed-'+width+'.png'});
   await menu.tap();await page.getByRole('dialog').waitFor({state:'visible'});
   await page.getByRole('dialog').locator('a[href="#descubri"]').tap();
   await page.getByRole('dialog').waitFor({state:'hidden'});
   await page.waitForFunction(()=>location.hash==='#descubri');
   console.log('mobile header order verified '+JSON.stringify({width,menuBrandAccount:await positions(),keyboard:true,drawerNavigation:true}));
   console.log('headroom '+JSON.stringify({width,top:top.top,hiddenBottom:hidden.bottom,up:revealed.top,railMoved:true,menuEscape:true}));
  }else{
   assert.equal(await page.locator('.editorial-header').getAttribute('data-landing-headroom'),null);
   assert.equal(await page.locator('.editorial-header').evaluate(e=>getComputedStyle(e).position),'absolute');
   assert.ok(await page.locator('.editorial-header').evaluate(e=>e.querySelector('.landing-brand').getBoundingClientRect().right<e.querySelector('#editorialMenu').getBoundingClientRect().left));
  }
  assert.equal(writes,0);
  await context.close();
  console.log(JSON.stringify({width,height,...layout}));
 }
}finally{await browser.close();}

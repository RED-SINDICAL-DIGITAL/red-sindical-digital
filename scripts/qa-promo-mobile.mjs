// Layout-only fixtures. Never post data or contact staging/production.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin='http://127.0.0.1:8765';
const dir='artifacts/promo-mobile';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const devices=[[320,660],[393,760],[412,890],[1280,720],[1366,610],[1440,900],[1920,1080]];
const landing={landing_page:{values:{hero_video:'/assets/visual/uadav-portada-demo.mp4'}}};
try{
 for(const [width,height] of devices){
  const mobile=width<=640;
  const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
  let writes=0;
  let flags={live:false,cartelera:false,media:false,radios:true,podcasts:false};
  let pages={},config=landing,holdVisibility=false,releaseVisibility;
  const profiles={};
  await context.route('**/*',async request=>{
   const r=request.request(),u=new URL(r.url());
   if(r.method()!=='GET'){writes++;return request.abort();}
   if(u.origin===origin&&!u.pathname.startsWith('/api/'))return request.continue();
   if(u.pathname.startsWith('/api/')){
    const endpoint=u.pathname.split('/').pop();
    if(endpoint==='web_visibility'&&holdVisibility)await new Promise(release=>releaseVisibility=release);
    const body=endpoint==='artista'?(profiles[u.searchParams.get('id')]||null):endpoint==='landing_config'?config:endpoint==='web_visibility'?flags:endpoint==='site_pages'?pages:{};
    return request.fulfill({json:body,headers:{'access-control-allow-origin':'*'}});
   }
   return request.abort();
  });
  const page=await context.newPage();
  await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
  await page.locator('h1#landingTitle').waitFor({state:'visible'});
  assert.equal(await page.locator('a[href*="youtube.com/channel"]').count(),0);
  assert.equal(await page.locator('#scenePerformers').isVisible(),false);
  assert.equal(await page.locator('[data-landing-link="hero_4_url"]').getAttribute('href'),'/app.html?view=%2Findex-v117.html');
  assert.deepEqual(await page.locator('#cineArtsTrack a strong').evaluateAll(items=>items.slice(0,4).map(x=>x.textContent)),['Circo','Teatro','Escena y movimiento','Humor']);
  assert.equal(await page.locator('#landingTitle').textContent(),'La plataforma de los artistas de variedades.');
  assert.equal(await page.locator('#landingDescription').textContent(),'Mirá, descubrí y escuchá artistas de todo el país');
  assert.equal(await page.getByRole('link',{name:'Creá tu perfil',exact:true}).count(),0);
  assert.equal(await page.locator('.editorial-header-actions [aria-label="Entrar a mi cuenta"]').getAttribute('href'),'/app.html?view=%2Fusuario.html%3Fvista%3Dcuenta');
  const art=await page.locator('#cinemaCollectionsTrack .landing-card-art').evaluateAll(cards=>cards.map(card=>{
   const s=getComputedStyle(card,'::before');
   return {outer:card.getBoundingClientRect().height,width:parseFloat(s.width),height:parseFloat(s.height),url:s.backgroundImage,position:s.backgroundPosition};
  }));
  assert.deepEqual(art.map(x=>Math.round(x.width/x.height*100)),[150,150,150,100,100,150],JSON.stringify(art));
  assert.ok(art.every(x=>Math.abs(x.height-x.outer)<2&&x.url.includes('.webp')),JSON.stringify(art));
  assert.equal(new Set(art.map(x=>x.url+x.position)).size,6);
  const photos=await page.locator('main .revista-card-photo[src]').evaluateAll(nodes=>nodes.map(img=>img.getAttribute('src')));
  assert.equal(photos.length,21);assert.equal(new Set(photos).size,21);
  assert.ok(await page.locator('#cineArtsTrack .revista-card-photo').first().evaluate(img=>getComputedStyle(img).objectFit==='cover'));
  await page.screenshot({path:dir+'/promo-'+width+'x'+height+'.png',fullPage:true});
  const layout=await page.evaluate(()=>{
   const q=s=>document.querySelector(s),r=s=>q(s).getBoundingClientRect();
   const a=q('#cineArtsTrack a'), ar=r('#cineArtsTrack .studio-poster'), br=r('.landing-hero-bottom a');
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
    gridOverflow:grid.scrollWidth-grid.clientWidth,
    collectionBoxes:[...grid.querySelectorAll('a')].filter(a=>a.getClientRects().length).map(a=>({x:a.getBoundingClientRect().x,width:a.getBoundingClientRect().width})),
    collectionWidth:grid.clientWidth, deviceFont:parseFloat(getComputedStyle(q('.cinema-devices h2')).fontSize),
    chapterGap:pos('.cinema-collection-title').top-pos('#cineArtsTrack').bottom,
    titlesFit:heads.every(e=>e.scrollWidth<=e.clientWidth+1),
    posterBorder:parseFloat(getComputedStyle(a.querySelector('.studio-poster')).borderLeftWidth),
    ctaBounds:[cta.left,cta.right,cta.bottom,br.top],
    devicesBlue:getComputedStyle(q('.cinema-devices'),'::before').backgroundImage,
    footerCount:document.querySelectorAll('footer').length,
    watchAspect:r('#cinematicWatchTrack .studio-poster').width/r('#cinematicWatchTrack .studio-poster').height,
    collAspect:r('#cinemaCollectionsTrack a').width/r('#cinemaCollectionsTrack a').height,
    tracks:document.querySelectorAll('[data-rail-scroll]').length, arrows:document.querySelectorAll('[data-rail-step]').length
   };
  });
  assert.ok(layout.pageOverflow<=2,JSON.stringify(layout));
  assert.equal(layout.footerCount,1);assert.equal(layout.tracks,6);assert.equal(layout.arrows,0);
  assert.ok(layout.cta>=44,JSON.stringify(layout));
  for(const aspect of [layout.posterAspect,layout.watchAspect])assert.ok(aspect>1.74&&aspect<1.81,JSON.stringify(layout));
  assert.ok(layout.collAspect>.65&&layout.collAspect<.69,JSON.stringify(layout));
  if(mobile){
   assert.ok(layout.hero<=555,JSON.stringify(layout));
   assert.ok(layout.overlap>=65,JSON.stringify(layout));
   assert.ok(layout.heroGap>=3&&layout.heroGap<=82,JSON.stringify(layout));
   assert.ok(layout.posterWidth>=85&&layout.trackWidth/layout.posterWidth>=2.04&&layout.trackWidth/layout.posterWidth<=2.65,JSON.stringify(layout));
   assert.ok(layout.font>=12,JSON.stringify(layout));
   assert.ok(layout.titlesFit&&layout.posterBorder<=1,JSON.stringify(layout));
   assert.ok(layout.chapterGap>=20,JSON.stringify(layout));
   assert.ok(layout.ctaBounds[0]>=0&&layout.ctaBounds[1]<=width&&layout.ctaBounds[2]<layout.ctaBounds[3],JSON.stringify(layout));
   assert.ok(layout.devicesBlue.includes('rgb(17, 94, 116)'),layout.devicesBlue);
   assert.ok(layout.gridOverflow>18,JSON.stringify(layout));
   assert.ok(layout.deviceFont>=21&&layout.deviceFont<=25.5,JSON.stringify(layout));
  }else{
   const sides=await page.evaluate(()=>['#cineArtsTrack','#concertsTrack','#cinemaCollectionsTrack'].map(sel=>{
    const children=[...document.querySelector(sel).children].filter(e=>e.getClientRects().length),r=e=>e.getBoundingClientRect();
    return [sel,r(children[0]).left,document.documentElement.clientWidth-r(children.at(-1)).right];
   }));
   assert.ok(sides.every(([,a,b])=>Math.abs(a-b)<=2),JSON.stringify(sides));
   assert.equal(layout.collectionBoxes.length,6,JSON.stringify(layout));
   const [first,second]=layout.collectionBoxes;
   assert.ok(first.width<=250&&second.width===first.width&&second.x-first.x-first.width>=8&&second.x-first.x-first.width<=16,JSON.stringify(layout.collectionBoxes));
  }

  if(mobile){
   const header=page.locator('.editorial-header');
   const bar=()=>header.evaluate(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,width:e.scrollWidth,client:e.clientWidth,position:getComputedStyle(e).position,bg:getComputedStyle(e).backgroundColor,away:e.hasAttribute('data-landing-headroom-away')}));
   const positions=()=>header.evaluate(e=>Object.fromEntries(
    [['menu','#editorialMenu'],['brand','.landing-brand'],['search','.catalogue-search'],['account','.editorial-header-actions [aria-label="Entrar a mi cuenta"]']].map(([name,sel])=>{
     const n=e.querySelector(sel),r=n.getBoundingClientRect(),s=getComputedStyle(n);
     return [name,{left:r.left,right:r.right,width:r.width,height:r.height,y:r.y,scroll:n.scrollWidth,client:n.clientWidth,pad:s.paddingLeft}];
    })));
   const verifyLayout=p=>{
    assert.ok(p.menu.left>=8&&p.menu.right+3<=p.brand.left&&p.brand.right+3<=p.search.left&&p.search.right+3<=p.account.left&&p.account.right<=width-8,JSON.stringify(p));
    for(const box of Object.values(p)){
     assert.ok(box.width>=44&&box.height>=44&&box.scroll<=box.client+1,JSON.stringify(p));
     assert.ok(Math.abs(box.y-p.menu.y)<=1,JSON.stringify(p));
    }
   };
   const top=await bar();
   verifyLayout(await positions());
   assert.ok(await header.evaluate(e=>e.querySelector('.cinema-mark-name').getBoundingClientRect().right<=e.querySelector('.catalogue-search').getBoundingClientRect().left-6));
   assert.equal(await page.locator('.catalogue-account-label').textContent(),'Entrar');
   assert.ok(await header.evaluate(e=>{
    const name=e.querySelector('.cinema-mark-name'),stream=name.querySelector('b');
    const a=name.getClientRects()[0], b=stream.getBoundingClientRect();
    return name.getClientRects().length===1&&b.left>a.left&&Math.abs((a.top+a.height/2)-(b.top+b.height/2))<=5;
   }));
   for(const selector of ['.editorial-skip','#editorialMenu','.editorial-header .landing-brand','.editorial-header .catalogue-search','.editorial-header .editorial-account[aria-label="Entrar a mi cuenta"]']){
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(selector).evaluate(e=>e===document.activeElement),true,'Tab order: '+selector);
   }
   await page.locator('.editorial-account[aria-label="Entrar a mi cuenta"]').blur();
   assert.equal(top.position,'fixed');assert.equal(top.top,26);assert.ok(top.width<=top.client+1);
   const topCT=await page.locator('#landingTitle').boundingBox();
   assert.ok(topCT.y>top.bottom,JSON.stringify({top,topCT}));
   await page.evaluate(()=>scrollTo(0,300));
   await page.waitForFunction(()=>document.querySelector('.editorial-header').hasAttribute('data-cinematic-scrolled'));
   const sticky=await bar();assert.equal(sticky.top,0);assert.equal(sticky.away,false);
   assert.equal(await page.locator('.catalogue-arrows button:visible').count(),0);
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
   assert.equal((await bar()).away,false);
   await page.evaluate(()=>scrollBy(0,-12));
   await page.waitForFunction(()=>document.querySelector('.editorial-header').getBoundingClientRect().top===0);
   const revealed=await bar();
   assert.equal(revealed.bg,'rgba(19, 19, 19, 0.92)');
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
   const account=page.getByRole('link',{name:'Entrar a mi cuenta'});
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
   await page.waitForFunction(()=>document.getElementById('descubri').getBoundingClientRect().top>=document.querySelector('.editorial-header').getBoundingClientRect().bottom-1);
   for(const id of ['cinemaCollectionsTrack']){
    const track=page.locator('#'+id);
    await track.scrollIntoViewIfNeeded();
    await track.focus();
    assert.equal(await track.getAttribute('tabindex'),'0');
    await page.keyboard.press('End');await page.waitForFunction(id=>document.getElementById(id).scrollLeft>18,id);
    await page.keyboard.press('Home');await page.waitForFunction(id=>document.getElementById(id).scrollLeft<=2,id);
    await track.blur();
    const box=await track.boundingBox(),py=Math.round(box.y+box.height/2),px=Math.round(box.x+box.width*.83);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:px,y:py}]});
    for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:px-k*21,y:py}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForFunction(id=>document.getElementById(id).scrollLeft>18,id);
   }
   console.log('mobile header order verified '+JSON.stringify({width,menuBrandAccount:await positions(),keyboard:true,drawerNavigation:true}));
   console.log('sticky '+JSON.stringify({width,top:top.top,scrolledTop:sticky.top,railMoved:true,menuEscape:true}));
  }else{
   assert.equal(await page.locator('.editorial-header').getAttribute('data-landing-headroom'),null);
   assert.equal(await page.locator('#cinemaCollectionsTrack').getAttribute('tabindex'),'0');
   assert.equal(await page.locator('.editorial-header').evaluate(e=>getComputedStyle(e).position),'fixed');
   assert.ok(await page.locator('.editorial-header').evaluate(e=>e.querySelector('#editorialMenu').getBoundingClientRect().right<e.querySelector('.landing-brand').getBoundingClientRect().left));
   assert.equal(await page.getByRole('banner').getByRole('link',{name:'Buscar',exact:true}).getAttribute('href'),'/app.html?view=%2Fbuscar.html');
   await page.evaluate(()=>scrollTo(0,300));
   await page.waitForFunction(()=>document.querySelector('.editorial-header').hasAttribute('data-cinematic-scrolled'));
   assert.equal(await page.locator('.editorial-header').evaluate(e=>e.getBoundingClientRect().top),0);
   const overflowTrack=page.locator('#cineArtsTrack');
   await overflowTrack.evaluate(e=>{for(let i=0;i<7;i++)e.append(e.lastElementChild.cloneNode(true));});
   const forward=page.getByRole('button',{name:'Ver siguientes: Selección editorial'});
   await forward.waitFor({state:'visible'});await forward.click();
   await page.waitForFunction(()=>document.getElementById('cineArtsTrack').scrollLeft>30);
   await overflowTrack.evaluate(e=>{while(e.children.length>4)e.lastElementChild.remove();e.scrollLeft=0;});
  }
  if(width===393||width===1366){
   await page.evaluate(()=>scrollTo(0,0));
   await page.waitForFunction(()=>document.querySelector('.editorial-header').getBoundingClientRect().top===26);
   await page.getByRole('button',{name:'Abrir menú'}).click();
   const drawer=page.getByRole('dialog');
   const expectLink=(name)=>drawer.getByRole('link',{name,exact:true,includeHidden:true});
   assert.deepEqual(await drawer.locator('summary').evaluateAll(items=>items.map(x=>x.textContent)),['Contenido','Artistas y trabajo','Ayuda']);
   assert.equal(await drawer.locator('details[open]').count(),0);
   assert.equal(await drawer.locator('.editorial-drawer-links a:visible').count(),0);
   assert.equal(await expectLink('Entrar a mi cuenta').count(),1);
   assert.ok(await drawer.locator('.editorial-drawer-links a:visible').evaluateAll(xs=>xs.every(x=>x.querySelector('svg[aria-hidden=true]'))));
   const accountVisible=await drawer.evaluate(d=>{
    const r=d.getBoundingClientRect(),account=d.querySelector('.editorial-drawer-account'),a=account.getBoundingClientRect(),nav=d.querySelector('nav'),n=nav.getBoundingClientRect();
    return a.top>=n.bottom&&a.bottom<=Math.min(innerHeight,r.bottom)&&a.height>=44&&getComputedStyle(nav).overflowY==='auto'&&getComputedStyle(document.documentElement).overflowY==='hidden';
   });
   assert.ok(accountVisible,'account remains visible below the inner scroll area');
   assert.deepEqual(await drawer.locator('.revista-drawer-main a:visible').evaluateAll(links=>links.map(a=>a.getAttribute('aria-label')||a.textContent.trim())),['Catálogo','Artistas']);
   assert.equal(await expectLink('Explorá gratis').count(),0);
   await drawer.locator('#drawerDiscover').press('Enter');
   assert.equal(await drawer.locator('details[open]').count(),1);
   assert.ok(await expectLink('Radio').isVisible());
   assert.equal(await expectLink('Radio').getAttribute('href'),'/app.html?view=%2Fradio.html');
   for(const key of ['En vivo','Cartelera','Podcasts'])assert.equal(await expectLink(key).isVisible(),false);
   await drawer.locator('#drawerSupport').click();
   assert.equal(await drawer.locator('details[open]').count(),1);
   assert.equal(await expectLink('Radio').isVisible(),false);
   const guide=drawer.getByRole('link',{name:'Guía de uso',exact:true});
   assert.equal(await guide.getAttribute('href'),'/guia.html');
   assert.equal(await guide.evaluate(a=>a.closest('details').querySelector('summary').textContent),'Ayuda');
   assert.ok(await drawer.locator('nav a:visible').evaluateAll(items=>items.every(a=>{const r=a.getBoundingClientRect();return r.height>=44&&a.scrollWidth<=a.clientWidth+1;})));
   await page.screenshot({path:dir+'/promo-drawer-grouped-'+width+'.png'});
   if(width===1366){
    const collection=page.locator('#descubri');
    const lockedPosition=await page.evaluate(()=>scrollY);
    await page.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});
    assert.ok(await page.evaluate(y=>Math.abs(scrollY-y)<=1&&getComputedStyle(document.documentElement).overflowY!=='hidden',lockedPosition));
    await page.getByRole('button',{name:'Abrir menú'}).click();
    assert.equal(await drawer.locator('details[open]').count(),0);
    await page.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});
    await collection.scrollIntoViewIfNeeded();
    await page.screenshot({path:dir+'/promo-two-collections-1366.png'});
   }else{
    const response=await Promise.all([page.waitForNavigation(),guide.click()]).then(([r])=>r);
    assert.equal(new URL(page.url()).pathname,'/guia.html');
    assert.equal(response.status(),200);
    await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
    await page.locator('#landingTitle').waitFor({state:'visible'});
   }
  }
  const footer=page.locator('footer');
  assert.equal(await footer.getByRole('link',{name:'Preguntas frecuentes'}).getAttribute('href'),'/guia.html#preguntas-frecuentes');
  assert.equal(await footer.locator('.revista-footer-links a:visible').count(),8);
  assert.equal(await footer.getByRole('link',{name:'Créditos de portada'}).getAttribute('href'),'/creditos-portada.html');
  assert.equal(await footer.locator('.cinema-footer-social').isVisible(),false);
  assert.equal(await page.locator('[data-editorial-live-slot]').isVisible(),false);
  assert.equal(await page.locator('[data-editorial-recent-slot]').isVisible(),false);
  const more=page.locator('#mas-catalogo>summary');
  assert.equal(await page.locator('#family').isVisible(),false);
  await more.click();
  assert.ok(await page.locator('#family').isVisible());
  await more.click();
  const artistBlock=page.getByRole('region',{name:'Un lugar para los artistas'});
  assert.ok(await artistBlock.evaluate(section=>{
   const h=section.querySelector('h2'),p=section.querySelector('.revista-artists-mission'),link=section.querySelector('a strong');
   const x=e=>{const b=e.getBoundingClientRect();return b.left+b.width/2;};
   return [h,p].every(e=>getComputedStyle(e).textAlign==='center'&&Math.abs(x(e)-x(section))<2)&&getComputedStyle(link).textAlign!=='center';
  }));
  const routes=artistBlock.getByRole('link');
  assert.equal(await routes.count(),2);
  assert.equal(await artistBlock.getByRole('link',{name:/^Cartelera/}).count(),0);
  const measurements=await routes.evaluateAll(links=>links.map(a=>{const b=a.getBoundingClientRect();return {x:b.x,y:b.y,h:b.height,end:b.bottom,scroll:a.scrollWidth,client:a.clientWidth,dialog:a.hasAttribute('data-studio-detail')};}));
  assert.ok(measurements.every(a=>a.h>=44&&a.scroll<=a.client+1&&!a.dialog));
  assert.ok(Math.abs(measurements[0].x-measurements[1].x)<1&&measurements[1].y>=measurements[0].end);
  assert.equal(await routes.nth(0).getAttribute('href'),'/app.html?view=%2Fusuario.html%3Fvista%3Dartista');
  assert.equal(await routes.nth(1).getAttribute('href'),'/app.html?view=%2Fbolsa-trabajo.html');
  assert.equal(await artistBlock.locator('.revista-artists-mission').count(),1);
  assert.equal(await page.locator('.catalogue-benefits,.catalogue-mission').count(),0);
  assert.ok(await footer.getByRole('link',{name:'Preguntas frecuentes'}).isVisible());
  if(width===393){
   await page.screenshot({path:dir+'/promo-faq-and-footer-393.png',fullPage:true});
   const editing=await page.evaluate(()=>{
    const host=document.createElement('div'),model=window.UADAVLandingContent;model.mountEditor(host,{});
    const field=k=>host.querySelector('[data-landing-field="'+k+'"]');
    const saved=field('footer_1').value;
    field('footer_1').value='';
    field('footer_instagram_url').value='https://www.instagram.com/example/';
    field('footer_copyright').value='© UADAV Stream';
    field('footer_contact').value='Escribinos';
    field('faq_1').value='Ayuda de prueba';
    const config=model.capture(host,{});
    model.validate(config);
    const read=model.values(JSON.parse(JSON.stringify(config)));
    model.apply(config,document);
    return {
     defaultInstitution:saved,blank:read.footer_1,
     institutionHidden:document.querySelector('[data-landing-text="footer_1"]').hidden,
     instagram:document.querySelector('[data-landing-optional-link="footer_instagram_url"]:not([hidden])')?.href,
     noFakeLinks:document.querySelectorAll('.cinema-footer-social a[href]').length,
     copyright:document.querySelector('.cinema-footer-copyright').textContent,
     contact:document.querySelector('[data-landing-text="footer_contact"]').textContent,
     heading:read.faq_1
    };
   });
   assert.ok(editing.defaultInstitution);
   assert.deepEqual({...editing,defaultInstitution:undefined},{defaultInstitution:undefined,blank:'',institutionHidden:true,instagram:'https://www.instagram.com/example/',noFakeLinks:1,copyright:'© UADAV Stream',contact:'Escribinos',heading:'Ayuda de prueba'});
   console.log('editable footer fixture passed '+JSON.stringify(editing));
   flags={live:true,cartelera:true,media:true,radios:false,podcasts:true,artists:false};
   pages={guia:{enabled:false}};
   await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
   await page.locator('#landingTitle').waitFor({state:'visible'});
   await page.getByRole('button',{name:'Abrir menú'}).click();
   const drawer=page.getByRole('dialog');
   const named=name=>drawer.getByRole('link',{name,exact:true,includeHidden:true});
   await page.locator('html[data-landing-visibility-known]').waitFor({state:'attached',timeout:4000});
   await drawer.locator('#drawerDiscover').click();
   for(const route of ['en-vivo','cartelera','peliculas-series','podcasts']){
    const link=drawer.locator('a[href="/app.html?view=%2F'+route+'.html"]');
    assert.ok(await link.isVisible(),'enabled route: '+route);
   }
   for(const key of ['Radio','Artistas','Para artistas','Guía de uso'])assert.equal(await named(key).isVisible(),false);
   assert.equal(await named('Cartelera').getAttribute('href'),'/app.html?view=%2Fcartelera.html');
   const inner=drawer.locator('.revista-drawer-nav');
   await drawer.locator('#drawerSupport').click();
   await named('Dispositivos').focus();
   assert.ok(await inner.evaluate(e=>{const link=e.querySelector('a[href="#dispositivos"]'),r=link.getBoundingClientRect(),n=e.getBoundingClientRect();return r.top>=n.top&&r.bottom<=n.bottom+1;}));
   assert.ok(await named('Entrar a mi cuenta').evaluate(a=>a.getBoundingClientRect().bottom<=innerHeight));
   assert.equal(await page.locator('#scenePerformers').isVisible(),false);
   assert.equal(await page.locator('footer [data-landing-link="footer_4_url"]').isVisible(),false);
   config={landing_page:{values:{...landing.landing_page.values,footer_4:'Manual',footer_4_url:'/contacto.html#form'},blocks:[{id:'faq',enabled:false}]}};
   await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
   await page.locator('#landingTitle').waitFor({state:'visible'});
   await page.getByRole('button',{name:'Abrir menú'}).click();
   await drawer.locator('#drawerSupport').click();
   assert.ok(await named('Manual').isVisible());
   assert.equal(await named('Manual').getAttribute('href'),'/contacto.html#form');
   assert.equal(await named('Preguntas frecuentes').isVisible(),false);
   console.log('drawer module toggles, guide page flags and custom targets passed');
   config=landing;pages={};flags={live:false,cartelera:false,media:false,radios:true,podcasts:false};
   holdVisibility=true;
   await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
   await page.locator('#landingTitle').waitFor({state:'visible'});
   assert.equal(await page.locator('html').getAttribute('data-landing-visibility-known'),null);
   await page.getByRole('button',{name:'Abrir menú'}).click();
   await drawer.locator('#drawerSupport').click();
   assert.ok(await named('Guía de uso').isVisible());
   await drawer.locator('#drawerDiscover').click();
   assert.ok(await named('Artistas').isVisible());
   for(const route of ['radio','en-vivo','cartelera','podcasts','peliculas-series'])assert.equal(await drawer.locator('a[href="/app.html?view=%2F'+route+'.html"]').isVisible(),false);
   assert.equal(await page.locator('#cinemaCollectionsTrack a:visible').count(),6);
   assert.equal(typeof releaseVisibility,'function');
   holdVisibility=false;releaseVisibility();
   await named('Radio').waitFor({state:'visible',timeout:4000});
   assert.equal(await named('Cartelera').isVisible(),false);
   assert.equal(await named('En vivo').isVisible(),false);
   assert.equal(await page.locator('html').getAttribute('data-landing-visibility-known'),'');
   console.log('held staging visibility: core stays visible; optional destinations never flash; independent Radio reveals after deadline');
   config={landing_page:{values:{...landing.landing_page.values,scene_editorial_ids:'QA-MUSIC, QA-HIDDEN, QA-OTHER'}}};
   profiles['QA-MUSIC']={id:'QA-MUSIC',nombre:'Perfil musical de prueba',rubro:'Música',foto:'/assets/visual/show-stage.webp',provincia:'Santa Fe',visible:true,estado:'publicado'};
   profiles['QA-HIDDEN']={...profiles['QA-MUSIC'],id:'QA-HIDDEN',visible:false};
   profiles['QA-OTHER']={...profiles['QA-MUSIC'],id:'QA-OTHER',provincia:''};
   await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
   const editorial=page.locator('#scenePerformerTrack a.scene-performer');
   await editorial.first().waitFor({state:'visible',timeout:4000});
   assert.equal(await editorial.count(),1);
   assert.equal(await editorial.getAttribute('href'),'/app.html?view=%2Fartista.html%3Fid%3DQA-MUSIC');
   assert.ok((await editorial.textContent()).includes('Perfil musical de prueba'));
   assert.equal(await editorial.locator('img').evaluate(x=>getComputedStyle(x).borderRadius),'100%');
   console.log('public profile fixture: only eligible pictured profile linked');
   await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
   await page.locator('#landingTitle').waitFor({state:'visible'});
   assert.ok(await page.locator('body').evaluate(e=>e.classList.contains('cinematic-landing')));
   assert.equal(await page.locator('.landing-hero .landing-btn.primary').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(98, 220, 251)');
   await page.screenshot({path:dir+'/promo-cinematica-393.png',fullPage:true});
  }
  if(width===393||width===1366){
   await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
   await page.locator('#landingTitle').waitFor({state:'visible'});
   const detail=page.getByRole('dialog',{name:'Circo'});
   const trigger=page.getByRole('link',{name:'Circo',exact:true}).first();
   assert.equal(await page.locator('.studio-details').count(),0);
   const direct=page.locator('#cineArtsTrack .studio-tile-link').first();
   await trigger.click();
   await detail.waitFor({state:'visible'});
   assert.ok(await detail.locator('.studio-detail-art').isVisible());
   assert.ok(await detail.locator('.studio-detail-art img').evaluate(async img=>{await img.decode();return img.naturalWidth>320&&img.src.endsWith('/circo.webp');}));
   assert.equal(await detail.locator('.studio-detail-symbol').isVisible(),false);
   assert.equal(await detail.getByRole('link',{name:'Ver propuestas'}).getAttribute('href'),await direct.getAttribute('href'));
   assert.ok(await detail.getByText(/circo, acrobacia y artes/).isVisible());
   await page.screenshot({path:dir+'/sala-details-'+width+'.png'});
   if(mobile)await detail.getByRole('button',{name:'Cerrar detalles'}).click();else await page.keyboard.press('Escape');
   await detail.waitFor({state:'hidden'});
   assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
   await page.evaluate(()=>scrollTo(0,0));
   const search=page.locator('[data-studio-search]');
   await search.click();
   const searchDialog=page.getByRole('dialog',{name:'Buscá en UADAV Stream'});
   await searchDialog.waitFor({state:'visible'});
   assert.equal(await searchDialog.locator('input').evaluate(el=>el===document.activeElement),true);
   await page.keyboard.press('Escape');
   assert.equal(await search.evaluate(el=>el===document.activeElement),true);
   await Promise.all([page.waitForURL(url=>url.pathname==='/app.html'&&url.searchParams.get('view')==='/buscar.html?q=circo'),(async()=>{await direct.click();await detail.getByRole('link',{name:'Ver propuestas'}).click();})()]);
   console.log('sala: whole card opens dialog, returns focus and confirms real route '+width);
  }
  if(width===393||width===1366){
   config={landing_page:{values:{...landing.landing_page.values,faq_1:'Preguntas UADAV de prueba'}}};
   await page.goto(origin+'/guia.html#preguntas-frecuentes');
   const faq=page.locator('#preguntas-frecuentes');
   await faq.getByRole('heading',{name:'Preguntas UADAV de prueba'}).waitFor({state:'visible'});
   assert.equal(await faq.locator('summary').count(),4);
   await faq.getByText('¿Necesito una cuenta?',{exact:true}).click();
   assert.ok(await faq.getByText('Podés explorar sin registrarte.',{exact:false}).isVisible());
   if(width===1366){
    await page.goto(origin+'/promo.html?tv=1');
    await page.locator('#landingTitle').waitFor({state:'visible'});
    const first=page.locator('#cineArtsTrack a').first();
    await first.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#cineArtsTrack a').nth(1).evaluate(a=>document.activeElement===a),true);
    await page.keyboard.press('Enter');
    const theater=page.getByRole('dialog',{name:'Teatro'});
    await theater.waitFor({state:'visible'});
    assert.ok(await theater.locator('#studioDetailLink').evaluate(x=>document.activeElement===x));
    await Promise.all([page.waitForURL(u=>u.pathname==='/app.html'&&u.searchParams.get('tv')==='1'),page.keyboard.press('Enter')]);
    await page.route('**/uadav-landing-studio.js?*',route=>route.abort());
    await page.goto(origin+'/promo.html');
    await Promise.all([page.waitForURL(u=>u.pathname==='/app.html'&&u.searchParams.get('view')==='/buscar.html?q=circo'),page.locator('#cineArtsTrack a').first().click()]);
   }
  }
  if(width===393||width===1366){
   flags={...flags,cartelera:true,profile:true,jobs:true};pages={};config=landing;
   await page.goto(origin+'/promo.html');
   const block=page.getByRole('region',{name:'Un lugar para los artistas'});
   const shows=block.getByRole('link',{name:/^Cartelera/});
   await shows.waitFor({state:'visible'});
   assert.equal(await block.getByRole('link').count(),3);
   assert.equal(await shows.getAttribute('href'),'/app.html?view=%2Fcartelera.html');
   assert.equal(await shows.getAttribute('data-studio-detail'),null);
   await block.screenshot({path:dir+'/lugar-artistas-cartelera-'+width+'.png'});
   await Promise.all([page.waitForURL(u=>u.pathname==='/app.html'&&u.searchParams.get('view')==='/cartelera.html'),shows.click()]);
   assert.equal(await page.locator('#studioDetails[open]').count(),0);
  }
  assert.equal(writes,0);
  await context.close();
  console.log(JSON.stringify({width,height,...layout}));
 }

 const fallback=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
 await fallback.addInitScript(()=>{
  const original=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
   if(this.id==='landingHeroVideo'&&!this.dataset.testAutoplayBlocked){
    this.dataset.testAutoplayBlocked='true';
    return Promise.reject(new DOMException('Test blocked autoplay','NotAllowedError'));
   }
   return original.call(this);
  };
 });
 await fallback.route('**/api/**',route=>route.fulfill({json:route.request().url().endsWith('landing_config')?landing:{},headers:{'access-control-allow-origin':'*'}}));
 const page=await fallback.newPage();
 await page.goto(origin+'/promo.html');
 assert.equal(await page.getByRole('button',{name:'Reproducir video'}).count(),0);
 await page.waitForFunction(()=>document.getElementById('landingHeroVideo').dataset.testAutoplayBlocked==='true');
 assert.equal(await page.locator('#landingHeroVideo').isVisible(),false);
 assert.equal(await page.locator('#landingMotionControl').isVisible(),false);
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 assert.equal(await page.locator('#landingHeroVideo').isVisible(),false);

 for(const viewport of [{width:320,height:470},{width:393,height:650},{width:1366,height:610}]){
  await page.setViewportSize(viewport);
  await page.goto(origin+'/promo.html');
  await page.getByRole('button',{name:'Abrir menú'}).click();
  const d=page.locator('#editorialDrawer');
  for(const group of ['drawerDiscover','drawerParticipate','drawerSupport']){
   await d.locator('#'+group).click();
   const links=d.locator('details[open] .editorial-drawer-links a:visible');
   const geometry=await links.evaluateAll(rows=>rows.map(r=>{
    const b=r.getBoundingClientRect(), left=r.querySelector('svg').getBoundingClientRect().left;
    return {x:b.x,y:b.y,bottom:b.bottom,right:b.right,h:b.height,left,wrapped:r.scrollWidth>r.clientWidth+1};
   }));
   assert.ok(geometry.length>0);
   assert.ok(geometry.every((b,i)=>!b.wrapped&&b.h>=44&&b.right<=viewport.width+1&&
    (!i||(Math.abs(b.x-geometry[i-1].x)<1&&Math.abs(b.left-geometry[i-1].left)<1&&b.y>=geometry[i-1].bottom))),JSON.stringify(geometry));
   if(group==='drawerDiscover'){
    const search=d.getByRole('link',{name:'Buscar contenido',exact:true});
    assert.equal(await search.getAttribute('href'),'/app.html?view=%2Fbuscar.html');
   }
   if(group==='drawerSupport'){
    assert.equal(await d.getByRole('link',{name:'Guía de uso',exact:true}).getAttribute('href'),'/guia.html');
    assert.equal(await d.getByRole('link',{name:'Preguntas frecuentes',exact:true}).getAttribute('href'),'/guia.html#preguntas-frecuentes');
   }
  }
  const fixed=d.getByRole('link',{name:'Entrar a mi cuenta'});
  assert.ok(await fixed.evaluate(a=>a.getBoundingClientRect().bottom<=innerHeight));
  await page.keyboard.press('Escape');
  await d.waitFor({state:'hidden'});
 }

 for(const viewport of [{width:320,height:480},{width:393,height:800},{width:780,height:338},{width:1366,height:768}]){
  await page.setViewportSize(viewport);
  await page.goto(origin+'/promo.html');
  const trigger=page.locator('#cineArtsTrack .studio-tile-link').first();
  await trigger.scrollIntoViewIfNeeded();
  const y=await page.evaluate(()=>scrollY);
  await trigger.click();
  const sheet=page.getByRole('dialog',{name:'Circo'}),close=sheet.getByRole('button',{name:'Cerrar detalles'});
  const geom=await sheet.evaluate(d=>{
   const b=d.getBoundingClientRect(),x=d.querySelector('button').getBoundingClientRect();
   return {left:b.left,right:innerWidth-b.right,top:b.top,bottom:innerHeight-b.bottom,close:x.y,cta:d.querySelector('#studioDetailLink').getBoundingClientRect().bottom};
  });
  assert.ok(geom.left>=11&&geom.right>=11&&geom.top>=11&&geom.bottom>=11&&Math.abs(geom.top-geom.bottom)<=2,JSON.stringify({viewport,geom}));
  assert.ok(geom.cta<=viewport.height-11);
  assert.equal(await sheet.getByRole('link').getAttribute('href'),'/app.html?view=%2Fbuscar.html%3Fq%3Dcirco');
  await page.mouse.click(3,3);await sheet.waitFor({state:'hidden'});
  assert.ok(await trigger.evaluate(a=>document.activeElement===a));
  assert.ok(await page.evaluate(prev=>Math.abs(scrollY-prev)<=2,y));
  if(viewport.height<=480){
   await trigger.evaluate(a=>a.dataset.studioDetail+=' '+('Texto de prueba para forzar el desplazamiento. '.repeat(50)));
   await trigger.click();await sheet.waitFor();
   const scroller=sheet.locator('.studio-detail-scroller');
   const before=(await close.boundingBox()).y;
   assert.ok(await scroller.evaluate(el=>el.scrollHeight>el.clientHeight));
   await scroller.evaluate(el=>el.scrollTop=el.scrollHeight);
   assert.equal((await close.boundingBox()).y,before);
   assert.ok(await sheet.getByRole('link').evaluate(a=>a.getBoundingClientRect().bottom<=innerHeight-11));
   await close.click();await sheet.waitFor({state:'hidden'});
  }
  const target=viewport.width<=640?'/usuario.html?vista=artista':'/bolsa-trabajo.html';
  const route=page.locator('.revista-artists a').nth(viewport.width<=640?0:1);
  await Promise.all([page.waitForURL(u=>u.pathname==='/app.html'&&u.searchParams.get('view')===target),route.click()]);
  assert.equal(await page.locator('#studioDetails[open]').count(),0);
 }
 await fallback.close();
 const interrupted=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
 await interrupted.addInitScript(()=>{
  const original=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
   if(this.id==='landingHeroVideo'){
    this.dataset.testPlayAttempts=String(Number(this.dataset.testPlayAttempts||0)+1);
    if(this.dataset.testPlayAttempts==='1')return Promise.reject(new DOMException('Interrupted media load','AbortError'));
   }
   return original.call(this);
  };
 });
 await interrupted.route('**/api/**',route=>route.fulfill({json:route.request().url().endsWith('landing_config')?landing:{},headers:{'access-control-allow-origin':'*'}}));
 const interruptedPage=await interrupted.newPage();
 await interruptedPage.goto(origin+'/promo.html');
 const recovered=interruptedPage.locator('#landingHeroVideo');
 await recovered.waitFor({state:'visible'});
 assert.equal(await recovered.getAttribute('data-test-play-attempts'),'2');
 assert.ok(await recovered.evaluate(v=>v.muted&&!v.paused));
 assert.equal(await interruptedPage.getByRole('button',{name:'Reproducir video'}).count(),0);
 await interrupted.close();

 for(const recover of [true,false]){
  const ctx=await browser.newContext({viewport:{width:393,height:740},serviceWorkers:'block'});
  let requests=0,markRetry,unblock;
  const retryArrived=new Promise(r=>{markRetry=r;});
  const held=new Promise(r=>{unblock=r;});
  await ctx.route('**/api/**',async route=>{
   if(!new URL(route.request().url()).pathname.endsWith('/web_visibility'))return route.fulfill({json:{},headers:{'access-control-allow-origin':'*'}});
   requests++;
   if(requests===1)return route.abort('timedout');
   if(requests===2){markRetry();await held;}
   if(!recover)return route.abort('failed');
   return route.fulfill({json:{profile:true,jobs:true,cartelera:false,radios:true},headers:{'access-control-allow-origin':'*'}});
  });
  const tab=await ctx.newPage();
  await tab.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
  await tab.locator('#landingTitle').waitFor({state:'visible'});
  const artists=tab.locator('.revista-artists');
  assert.equal(await artists.getByRole('link').count(),0);
  await Promise.race([retryArrived,new Promise((_,reject)=>setTimeout(()=>reject(Error('visibility retry did not arrive')),4000))]);
  await tab.evaluate(()=>{document.dispatchEvent(new Event('visibilitychange'));document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(requests,2,'tab focus must not fork a request during retry');
  unblock();
  if(recover){
   await artists.getByRole('link',{name:/Tu perfil artístico/}).waitFor({state:'visible'});
   assert.equal(await artists.getByRole('link').count(),2);
   assert.equal(await artists.getByRole('link',{name:/^Cartelera/}).count(),0);
  }else{
   // Wait longer than the one permitted retry delay, then check it didn't repeat.
   await new Promise(r=>setTimeout(r,1350));
   assert.equal(await artists.getByRole('link').count(),0);
   assert.equal(await tab.locator('html').getAttribute('data-landing-visibility-known'),null);
  }
  assert.equal(requests,2,'only one automatic visibility retry');
  await ctx.close();
 }
}finally{await browser.close();}

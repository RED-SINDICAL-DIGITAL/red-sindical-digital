// Layout-only fixtures. Never post data or contact staging/production.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin='http://127.0.0.1:8765';
const dir='artifacts/promo-mobile';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const devices=[[320,660],[393,760],[412,890],[1366,610]];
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
  assert.equal(await page.locator('.cinema-official-sources a[data-music-source]').count(),4);
  assert.equal(await page.locator('#cineArtsTrack a[data-music-profile]').count(),0);
  assert.equal(await page.locator('#cineArtsTrack a').first().getAttribute('href'),'/app.html?view=%2Fdescubrir.html%3Fkind%3Dmusica');
  assert.equal(await page.locator('#cineArtsTrack a[data-music-seed]').count(),2);
  assert.deepEqual(await page.locator('#cineArtsTrack > a').evaluateAll(items=>items.slice(1,3).map(a=>a.hasAttribute('data-music-seed'))),[true,true]);
  assert.equal(await page.locator('.cinema-official-sources a[data-music-source]:visible').count(),0);
  assert.equal(await page.locator('[data-landing-link="hero_4_url"]').getAttribute('href'),'/app.html?view=%2Findex-v117.html%23musicGenres');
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
    gridOverflow:grid.scrollWidth-grid.clientWidth,
    collectionBoxes:[...grid.querySelectorAll('a')].filter(a=>a.getClientRects().length).map(a=>({x:a.getBoundingClientRect().x,width:a.getBoundingClientRect().width})),
    collectionWidth:grid.clientWidth, deviceFont:parseFloat(getComputedStyle(q('.cinema-devices h2')).fontSize),
    chapterGap:pos('.cinema-collection-title').top-pos('#cineArtsTrack').bottom,
    titlesFit:heads.every(e=>e.scrollWidth<=e.clientWidth+1),
    posterBorder:parseFloat(getComputedStyle(a).borderLeftWidth),
    ctaBounds:[cta.left,cta.right,cta.bottom,br.top],
    devicesBlue:getComputedStyle(q('.cinema-devices'),'::before').backgroundImage,
    footerCount:document.querySelectorAll('footer').length,
    tracks:document.querySelectorAll('[data-rail-scroll]').length, arrows:document.querySelectorAll('[data-rail-step]').length
   };
  });
  assert.ok(layout.pageOverflow<=2,JSON.stringify(layout));
  if(!mobile)assert.ok(layout.gridOverflow<=2,JSON.stringify(layout));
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
   assert.ok(layout.chapterGap>=20,JSON.stringify(layout));
   assert.ok(layout.ctaBounds[0]>=0&&layout.ctaBounds[1]<=width&&layout.ctaBounds[2]<layout.ctaBounds[3],JSON.stringify(layout));
   assert.ok(layout.devicesBlue.includes('rgb(12, 52, 76)'),layout.devicesBlue);
   assert.ok(layout.gridOverflow>18,JSON.stringify(layout));
   assert.ok(layout.deviceFont>=21&&layout.deviceFont<=25.5,JSON.stringify(layout));
  }else{
   assert.ok(layout.posterAspect>1.7,JSON.stringify(layout));
   assert.equal(layout.collectionBoxes.length,2,JSON.stringify(layout));
   const [first,second]=layout.collectionBoxes;
   assert.ok(first.width<=250&&second.width===first.width&&second.x-first.x-first.width>=8&&second.x-first.x-first.width<=16,JSON.stringify(layout.collectionBoxes));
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
   console.log('headroom '+JSON.stringify({width,top:top.top,hiddenBottom:hidden.bottom,up:revealed.top,railMoved:true,menuEscape:true}));
  }else{
   assert.equal(await page.locator('.editorial-header').getAttribute('data-landing-headroom'),null);
   assert.equal(await page.locator('#cinemaCollectionsTrack').getAttribute('tabindex'),null);
   assert.equal(await page.locator('.editorial-header').evaluate(e=>getComputedStyle(e).position),'absolute');
   assert.ok(await page.locator('.editorial-header').evaluate(e=>e.querySelector('.landing-brand').getBoundingClientRect().right<e.querySelector('#editorialMenu').getBoundingClientRect().left));
  }
  if(width===393||width===1366){
   await page.evaluate(()=>scrollTo(0,0));
   await page.waitForFunction(()=>document.querySelector('.editorial-header').getBoundingClientRect().top===0);
   await page.getByRole('button',{name:'Abrir menú'}).click();
   const drawer=page.getByRole('dialog');
   const expectLink=(name)=>drawer.getByRole('link',{name,exact:true,includeHidden:true});
   for(const title of ['Explorar','Artistas y trabajo','Ayuda'])assert.ok(await drawer.getByRole('heading',{name:title,exact:true}).isVisible());
   assert.ok(await expectLink('Radio').isVisible());
   assert.equal(await expectLink('Radio').getAttribute('href'),'/app.html?view=%2Fradio.html');
   for(const key of ['En vivo','Cartelera','Podcasts'])assert.equal(await expectLink(key).isVisible(),false);
   const guide=drawer.getByRole('link',{name:'Guía de uso',exact:true});
   assert.equal(await guide.getAttribute('href'),'/guia.html');
   assert.equal(await guide.evaluate(a=>a.closest('section').querySelector('h2').textContent),'Ayuda');
   assert.ok(await drawer.locator('nav a:visible').evaluateAll(items=>items.every(a=>{const r=a.getBoundingClientRect();return r.height>=44&&a.scrollWidth<=a.clientWidth+1;})));
   await page.screenshot({path:dir+'/promo-drawer-grouped-'+width+'.png'});
   if(width===1366){
    const collection=page.locator('#descubri');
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
  const faq=footer.locator('#ayuda'),heading=faq.getByRole('heading',{name:'Preguntas frecuentes'});
  assert.ok(await heading.isVisible());
  const question=faq.getByText('¿Necesito una cuenta?',{exact:true});
  await question.click();
  assert.ok(await faq.getByText('Podés explorar sin registrarte.',{exact:false}).isVisible());
  await faq.getByText('¿Qué opciones son pagas?',{exact:true}).click();
  assert.equal(await question.evaluate(e=>e.parentElement.open),false);
  assert.equal(await faq.getByText('¿UADAV STREAM aloja mis archivos?',{exact:true}).isVisible(),false);
  const more=faq.getByText('Más preguntas',{exact:true});
  const indicator=el=>el.evaluate(node=>({symbol:getComputedStyle(node,'::after').content,rotation:getComputedStyle(node,'::after').transform}));
  const closedIndicator=await indicator(more);
  await more.click();
  const openIndicator=await indicator(more);
  assert.equal(closedIndicator.symbol,openIndicator.symbol);
  assert.notEqual(closedIndicator.rotation,openIndicator.rotation);
  const fileQuestion=faq.getByText('¿UADAV STREAM aloja mis archivos?',{exact:true});
  const fileClosed=await indicator(fileQuestion);
  await fileQuestion.click();
  assert.notEqual((await indicator(fileQuestion)).symbol,fileClosed.symbol);
  assert.deepEqual(await indicator(more),openIndicator);
  assert.equal(await faq.getByText('El contenido audiovisual se incorpora mediante enlaces',{exact:false}).isVisible(),true);
  assert.equal(await faq.getByRole('link',{name:'Guía de uso'}).count(),1);
  assert.equal(await footer.locator('.cinema-quiet-link:visible').count(),4);
  assert.equal(await footer.locator('.landing-btn.primary:visible').count(),0);
  assert.equal(await footer.locator('.cinema-quiet-link:visible').evaluateAll(links=>links.every(l=>{
   const s=getComputedStyle(l);
   return l.getBoundingClientRect().height>=44&&s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.borderTopWidth==='0px'&&s.boxShadow==='none';
  })),true);
  const flow=await footer.evaluate(f=>['#ayuda','.cinema-appendix','.cinema-footer-id','.cinema-footer-legal','.cinema-footer-copyright'].map(s=>f.querySelector(s).getBoundingClientRect().top));
  assert.ok(flow.every((y,i)=>!i||y>flow[i-1]),JSON.stringify(flow));
  assert.equal(await footer.locator('.cinema-footer-legal a[href="/terminos.html"]').count(),1);
  assert.equal(await footer.locator('.cinema-footer-social').isVisible(),false);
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
     heading:document.querySelector('#ayuda h2').textContent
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
   for(const route of ['en-vivo','cartelera','peliculas-series','podcasts']){
    const link=drawer.locator('a[href="/app.html?view=%2F'+route+'.html"]');
    assert.ok(await link.isVisible(),'enabled route: '+route);
   }
   for(const key of ['Radio','Artistas','Para artistas','Guía de uso'])assert.equal(await named(key).isVisible(),false);
   assert.equal(await named('Cartelera').getAttribute('href'),'/app.html?view=%2Fcartelera.html');
   assert.equal(await page.locator('#cineArtsTrack [data-music-seed]:visible').count(),0);
   assert.equal(await page.locator('footer [data-landing-link="footer_4_url"]').isVisible(),false);
   config={landing_page:{values:{...landing.landing_page.values,footer_4:'Manual',footer_4_url:'/contacto.html#form'},blocks:[{id:'faq',enabled:false}]}};
   await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
   await page.locator('#landingTitle').waitFor({state:'visible'});
   await page.getByRole('button',{name:'Abrir menú'}).click();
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
   assert.ok(await named('Guía de uso').isVisible());
   assert.ok(await named('Artistas').isVisible());
   for(const route of ['radio','en-vivo','cartelera','podcasts','peliculas-series'])assert.equal(await drawer.locator('a[href="/app.html?view=%2F'+route+'.html"]').isVisible(),false);
   assert.equal(await page.locator('#cinemaCollectionsTrack a:visible').count(),2);
   assert.equal(typeof releaseVisibility,'function');
   holdVisibility=false;releaseVisibility();
   await named('Radio').waitFor({state:'visible',timeout:4000});
   assert.equal(await named('Cartelera').isVisible(),false);
   assert.equal(await named('En vivo').isVisible(),false);
   assert.equal(await page.locator('html').getAttribute('data-landing-visibility-known'),'');
   console.log('held staging visibility: core stays visible; optional destinations never flash; independent Radio reveals after deadline');
   config={landing_page:{values:{...landing.landing_page.values,music_editorial_ids:'QA-MUSIC, QA-HIDDEN, QA-OTHER'}}};
   profiles['QA-MUSIC']={id:'QA-MUSIC',nombre:'Perfil musical de prueba',rubro:'Música',provincia:'Santa Fe',visible:true,estado:'publicado'};
   profiles['QA-HIDDEN']={...profiles['QA-MUSIC'],id:'QA-HIDDEN',visible:false};
   profiles['QA-OTHER']={...profiles['QA-MUSIC'],id:'QA-OTHER',provincia:''};
   await page.goto(origin+'/promo.html',{waitUntil:'domcontentloaded'});
   const editorial=page.locator('#cineArtsTrack a[data-music-profile]');
   await editorial.first().waitFor({state:'visible',timeout:4000});
   assert.equal(await editorial.count(),1);
   assert.equal(await editorial.getAttribute('href'),'/app.html?view=%2Fartista.html%3Fid%3DQA-MUSIC');
   assert.ok((await editorial.textContent()).includes('Perfil musical de prueba'));
   assert.equal(await page.locator('.cinema-official-sources a[data-music-source]').count(),4);
   console.log('curated profile fixture: only exact published Argentine music profile linked; hidden/incomplete records omitted');
  }
  assert.equal(writes,0);
  await context.close();
  console.log(JSON.stringify({width,height,...layout}));
 }
}finally{await browser.close();}

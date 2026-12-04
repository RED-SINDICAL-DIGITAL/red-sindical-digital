const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const model=require('../uadav-landing-content.js');
const html=fs.readFileSync(require('node:path').join(__dirname,'../promo.html'),'utf8');
test('new editorial blocks exist and saved off switches stay off',()=>{
 const old=['hero','discover','creators','work','advertising','devices','faq'].map(id=>({id,enabled:id!=='work'}));
 const sections=model.blockOrder({blocks:old});
 assert.deepEqual(sections.map(x=>x.id),['hero','videos','discover','devices','creators','work','advertising','faq']);
 assert.equal(sections.find(x=>x.id==='work').enabled,false);
 assert.deepEqual(model.blockOrder({blocks:[{id:'devices',enabled:false},{id:'hero'}]}).slice(0,2),[{id:'devices',enabled:false},{id:'hero',enabled:true}]);
 for(const {id} of sections)assert.ok(html.includes('data-landing-block="'+id+'"'));
});
test('exact previous default copy updates but custom editor copy remains',()=>{
 assert.match(model.values({landing_page:{values:{devices_2:'Entrá. Explorá.\nHacela tuya.'}}}).devices_2,/cuando quieras/);
 assert.equal(model.values({landing_page:{values:{devices_2:'Mi título'}}}).devices_2,'Mi título');
 assert.equal(model.values({landing_page:{values:{faq_1:'Antes de entrar'}}}).faq_1,'Preguntas frecuentes');
});
test('public entry and account destinations are distinct; no store badge or imported subscription',()=>{
 assert.match(html,/data-enter href="\/app\.html\?view=%2Fusuario\.html%3Fvista%3Dcuenta"/);
 assert.match(html,/data-enter href="\/app\.html\?view=%2Findex-v117\.html"/);
 assert.match(html,/aria-controls="editorialDrawer"/);
 assert.doesNotMatch(html,/play\.google\.com|suscribite|teatrix\.com/i);
});

test('cinema composition is one cinematic hero, four editorial catalogue shelves, collections, devices and essential footer',()=>{
 const css=fs.readFileSync(require('node:path').join(__dirname,'../uadav-landing-editorial.css'),'utf8');
 const markerOrder=['class="landing-hero"','class="cinema-catalog"','class="cinema-mondo"','class="landing-device cinema-devices"', 'class="revista-footer-links"'];
 assert.deepEqual(markerOrder.map(k=>html.indexOf(k)),markerOrder.map(k=>html.indexOf(k)).sort((a,b)=>a-b));
 for (const s of markerOrder) assert.ok(html.includes(s),s);
 assert.equal((html.match(/class="cinema-strip catalogue-track"/g)||[]).length,4);
 assert.equal((html.match(/class="studio-tile-link"/g)||[]).length,15);
 for (const frame of ['cinema-tv','cinema-laptop','cinema-phone'])assert.ok(html.includes(frame),frame);
 assert.match(html,/cinema-mark-star" aria-hidden="true">★<\/span><span class="cinema-mark-name">UADAV <b>STREAM/);
 assert.match(html,/data-landing-link="hero_5_url"/);
 assert.match(html,/data-deferred-kit/);
 assert.match(css,/clip-path:polygon/);
 assert.match(css,/scroll-snap-type:x proximity/);
 assert.equal(model.values({landing_page:{values:{hero_2:'Mi portada'}}}).hero_2,'Mi portada');
 assert.equal(model.values({landing_page:{values:{hero_2:'El espectáculo\nvive acá.'}}}).hero_2,'La plataforma de los artistas de variedades.');
});

test('startup commits config and visibility before revealing the only rendered landing',async()=>{
 const vm=require('node:vm'),source=fs.readFileSync(require('node:path').join(__dirname,'../uadav-landing-2026.js'),'utf8');
 const turn=()=>new Promise(resolve=>setImmediate(resolve));
 function run(){
  let pending=true,fireDeadline;
  const legal={href:'https://test.invalid/convenios.html',hidden:false};
  const events=[],resolve={},document={documentElement:{hasAttribute:()=>pending,removeAttribute:()=>{pending=false;events.push('reveal')},classList:{remove(){}}},querySelectorAll:selector=>selector==='[data-site-page]'?[legal]:[],addEventListener(){}};
  const window={PLATFORM_API_BASE:'https://test.invalid/',UADAVLandingStartDeadline:1250,addEventListener(){},UADAVLandingContent:{apply(cfg){assert.equal(pending,true);events.push(cfg.hero)}}};
  vm.runInNewContext(source,{window,document,performance:{now:()=>5},URL,AbortController,location:new URL('https://test.invalid/promo'),setTimeout(fn){fireDeadline=fn;return 1;},clearTimeout(){},fetch:key=>new Promise(done=>{resolve[key.split('/').pop()]=data=>done({ok:true,json:async()=>data});})});
  return {resolve,events,legal,deadline:()=>fireDeadline()};
 }
 const expect=run();
 expect.resolve.landing_config({hero:'custom'}); await turn();
 assert.deepEqual(expect.events,[]);
 expect.resolve.web_visibility({}); await turn();
 assert.deepEqual(expect.events,[]);
 expect.resolve.site_pages({convenios:{enabled:false}}); await turn();
 assert.equal(expect.legal.hidden,true);
 assert.deepEqual(expect.events,['custom','reveal']);
 expect.deadline(); assert.deepEqual(expect.events,['custom','reveal']);
 const slow=run(); slow.deadline();
 slow.resolve.landing_config({hero:'late'}); slow.resolve.web_visibility({}); slow.resolve.site_pages({}); await turn();
 assert.deepEqual(slow.events,['reveal']);
});
test('saved previous hero defaults do not replace the current short text or CTA',()=>{
 const v=model.values({landing_page:{values:{
  hero_3:'Teatro, espectáculos, conciertos, DJ sets, cine, series, artistas, radio, cartelera, vivo y oportunidades. Todo conectado en una sola experiencia.',
  hero_4:'Entrar a UADAV STREAM'
 }}});
 assert.equal(v.hero_3,'Mirá, descubrí y escuchá artistas de todo el país');
 assert.equal(v.hero_4,'Explorá gratis');
});

test('the landing presents one footer, one legal nav, and a text wordmark by default',()=>{
 const footer=html.split('<footer class="landing-footer cinema-footer"')[1]?.split('</footer>')[0]||'';
 assert.ok(footer);
 assert.equal((html.match(/<footer /g)||[]).length,1);
 assert.match(footer,/data-landing-link="creators_7_url"/);
 assert.match(footer,/data-landing-link="work_4_url"/);
 assert.match(footer,/data-landing-link="advertising_4_url"/);
 assert.match(footer,/data-landing-text="faq_1">Preguntas frecuentes/);
 assert.doesNotMatch(footer,/data-landing-link="footer_5_url"/);
 assert.doesNotMatch(html,/uadav-public-footer\.js|\/assets\/comercial\/uadav-stream\.webp/);
 assert.match(html,/id="editorialMenu"[\s\S]*?<span>Menú<\/span>/);
 assert.equal(model.values({}).brand_image,'');
 assert.equal(model.values({landing_page:{values:{brand_image:'https://example.test/logo.webp'}}}).brand_image,'https://example.test/logo.webp');
 assert.equal(model.values({landing_page:{values:{creators_7:'Mi texto propio'}}}).creators_7,'Mi texto propio');
});


test('catalog and mobile-only rails use native scrolling without arrows',()=>{
 const {railState,nextScroll,dragIntent}=require('../uadav-landing-editorial.js');
 for(const track of ['cineArtsTrack','concertsTrack','familyTrack','cinematicWatchTrack']){
  assert.match(html,new RegExp('id="'+track+'" tabindex="0" data-rail-scroll'));
  assert.match(html,new RegExp('id="'+track+'Cue">Deslizá para ver más'));
 }
 assert.doesNotMatch(html,/data-rail-step|Siguiente: |Anterior: /);
 assert.match(html,/class="landing-discover-rail cinema-collections-grid" id="cinemaCollectionsTrack" role="group" tabindex="0" data-rail-scroll/);
 assert.deepEqual(railState(0,120,100),{limit:20,x:0,overflow:true});
 assert.deepEqual(railState(20,120,100),{limit:20,x:20,overflow:true});
 assert.equal(railState(5,100,100).overflow,false);
 assert.equal(nextScroll(railState(0,820,400),[0,101,202,303,404],1,310),303);
 assert.equal(nextScroll(railState(303,820,400),[0,101,202,303,404],1,310),420);
 assert.equal(nextScroll(railState(420,820,400),[0,101,202,303,404],-1,310),101);
 assert.equal(dragIntent(3,4),'pending');
 assert.equal(dragIntent(25,4),'horizontal');
 assert.equal(dragIntent(4,25),'vertical');
 assert.equal(dragIntent(-20,0),'horizontal');
});
test('footer accordion remains stacked and unique outside the button row',()=>{
 assert.match(html,/<template><section id="ayuda"/);
 assert.match(html,/<h2 data-landing-text="faq_1">Preguntas frecuentes<\/h2>/);
 assert.match(html,/href="\/guia\.html#preguntas-frecuentes"/);
 assert.ok(html.lastIndexOf('class="cinema-footer-id"')<html.lastIndexOf('class="revista-footer-links"'));
 assert.equal((html.match(/<details name="uadav-landing-faq">/g)||[]).length,4);

 assert.equal((html.match(/<section id="ayuda"/g)||[]).length,1);
 assert.doesNotMatch(html,/cinema-appendix cinema-quick-links|href="\/mediakit\.html"/);
 assert.doesNotMatch(html,/id="cineMediaTrack"|class="cinema-benefits"/);
 assert.ok((html.match(/>Guía de uso</g)||[]).length>=2);
 assert.ok((html.split('<footer ')[1].match(/>Guía de uso</g)||[]).length>=1);
 const drawer=html.split('<dialog')[1].split('</dialog>')[0];
 assert.match(drawer,/id="drawerDiscover">.*<span>Contenido/);
 assert.match(drawer,/id="drawerParticipate">.*<span>Artistas y trabajo/);
 assert.match(drawer,/id="drawerSupport">.*<span>Ayuda/);
 assert.match(drawer,/data-site-page data-landing-link="footer_4_url"/);
 assert.match(drawer,/view=%2Fcartelera.html">.*Cartelera/);
 assert.match(drawer,/view=%2Fradio.html">.*Radio/);
 assert.doesNotMatch(html,/<footer[\s\S]+data-route="\/promo/);
});

test('headroom needs genuine vertical intent, ignores minor noise and stays open under focus or menu',()=>{
 const {advanceHeader}=require('../uadav-landing-editorial.js');
 assert.deepEqual(advanceHeader(100,101,72,true,0),{last:100,shown:true,travel:0});
 assert.equal(advanceHeader(100,119,72,true,0).shown,false);
 const down=advanceHeader(100,108,72,true,0);
 assert.equal(advanceHeader(down.last,117,72,down.shown,down.travel).shown,false);
 assert.equal(advanceHeader(119,110,72,false,0).shown,true);
 assert.equal(advanceHeader(119,112,72,false,0).shown,false);
 assert.equal(advanceHeader(150,190,72,false,0,true).shown,true);
 assert.equal(advanceHeader(20,8,72,false,0).shown,true);
});

test('footer settings have editable defaults, preserve explicit blanks and require HTTPS for social slots',()=>{
 const def=model.values({});
 assert.equal(def.footer_instagram_url,'');
 assert.equal(def.footer_contact_url,'/contacto.html');
 assert.equal(def.footer_2_url,'/terminos.html');
 assert.equal(def.footer_copyright,'© UADAV Stream. Todos los derechos reservados.');
 const setup=values=>({landing_page:{values}});
 assert.equal(model.values(setup({footer_1:''})).footer_1,'');
 assert.throws(()=>model.validate(setup({footer_instagram_url:'/fake.html'})),/HTTPS/);
 assert.throws(()=>model.validate(setup({footer_instagram_url:'https://user@evil.example/'})),/HTTPS/);
 assert.ok(model.validate(setup({footer_instagram_url:'https://www.instagram.com/example/'})));
});


test('editorial performer cards require a deliberately chosen public profile with a real picture',()=>{
 const scene=require('../uadav-landing-scene.js');
 const a={id:'A',nombre:'Prueba',rubro:'Circo',provincia:'Salta',visible:true,foto:'/assets/directorio.webp'};
 const p=row=>row.provincia;
 assert.equal(scene.profile(a,'A','https://preview.example',p).genre,'Circo');
 for(const change of [{visible:false},{foto:''},{foto:'javascript:foo'},{provincia:''},{estado:'oculto'}])assert.equal(scene.profile({...a,...change},'A','https://preview.example',p),null);
 assert.equal(scene.profile(a,'B','https://preview.example',p),null);
 assert.throws(()=>model.validate({landing_page:{values:{scene_editorial_ids:'https://example.invalid'}}}),/identificadores públicos/);
 assert.doesNotMatch(html,/data-music-source|youtube\.com\/channel\//);
});
test('cinematic version keeps real rails, neutral default and compact desktop navigation',()=>{
 assert.match(html,/id="cinematicWatchTrack" tabindex="0" data-rail-scroll/);
 assert.match(html,/class="catalogue-announcement"/);
 assert.match(html,/class="editorial-account catalogue-search" data-studio-search aria-label="Buscar" data-enter href="\/app\.html\?view=%2Fbuscar.html"/);
 assert.match(html,/data-cinematic-header/);
 assert.equal(model.values({}).footer_1,'Una plataforma para el talento argentino.');
 assert.equal(model.values({landing_page:{values:{footer_1:'Una iniciativa de UADAV · Seccional Santa Fe.'}}}).footer_1,'Una plataforma para el talento argentino.');
 assert.equal(model.values({landing_page:{values:{footer_1:'Texto propio'}}}).footer_1,'Texto propio');
});
test('six real collections, independent FAQ and unpublished inventory',()=>{
 const guide=fs.readFileSync(require('node:path').join(__dirname,'../guia.html'),'utf8');
 assert.equal((guide.match(/<summary data-landing-text="faq_[2468]"/g)||[]).length,4);
 assert.equal((html.match(/class="landing-discover revista-collection"/g)||[]).length,6);
 assert.match(html,/<div class="revista-pending-shelves" hidden>/);
 assert.match(html,/id="mas-catalogo"/);
});
const assert=require('node:assert/strict');
const fs=require('node:fs');
const test=require('node:test');
const path=require('node:path');
const root=path.join(__dirname,'..');
const file=name=>fs.readFileSync(path.join(root,name),'utf8');
const app=file('app.html'),css=file('uadav-shell-coherence.css'),runtime=file('platform-brand-runtime.js');
function selector(route,group,id=''){
 const attrs=new Map();
 return {dataset:{route},group,id,hidden:false,current:()=>attrs.get('aria-current'),classList:{toggle(){}},closest:s=>s==='#top .nav'&&group==='desktop',hasAttribute:a=>attrs.has(a),setAttribute:(a,b)=>attrs.set(a,b),removeAttribute:a=>attrs.delete(a)};
}
const HOME='/index-v117.html', location={origin:'https://fixture.invalid'};
const desktop=[selector(HOME,'desktop'),selector('/artistas.html','desktop'),selector('/en-vivo.html','desktop'),selector('/cartelera.html','desktop'),selector('/bolsa-trabajo.html','desktop')];
const mobile=[selector(HOME,'mobile'),selector('/en-vivo.html','mobile'),selector('/cartelera.html','mobile'),selector('/bolsa-trabajo.html','mobile'),selector('/usuario.html','mobile')];
const brand=selector(HOME,'top','shellBrand'), account=selector('/usuario.html','top','userBtn');
const controls=[...desktop,...mobile,brand,account];
const document={querySelector:()=>desktop[1],querySelectorAll:()=>controls};
const run=new Function('HOME','location','document',app.slice(app.indexOf('function clean(h)'),app.indexOf('function syncArtistTab'))+'return markShellCurrent;')(HOME,location,document);
const current=items=>items.filter(x=>x.current()==='page').map(x=>x.dataset.route);
test('only Artistas on desktop; Explorar on mobile artists and artist details',()=>{
 for(const view of ['/artistas.html','/artista.html?q=1','/artistas']){
  run(view);assert.deepEqual(current(desktop),['/artistas.html']);assert.deepEqual(current(mobile),[HOME]);assert.equal(brand.current(),undefined);
 }
 desktop[1].setAttribute('data-nav-off','');
 run('/artistas.html');assert.deepEqual(current(desktop),[HOME]);
 desktop[1].removeAttribute('data-nav-off');
});
test('En vivo stays selected for radio, Cartelera for event, Trabajo for job',()=>{
 for(const [view,expected] of [['/radio?id=demo','/en-vivo.html'],['/evento.html?id=demo','/cartelera.html'],['/publicar-evento.html','/cartelera.html'],['/trabajo.html','/bolsa-trabajo.html']]){
  run(view);assert.deepEqual(current(desktop),[expected]);assert.deepEqual(current(mobile),[expected]);
 }
});
test('account destinations are recognized without making home current',()=>{
 run('/biblioteca.html');assert.deepEqual(current(mobile),['/usuario.html']);assert.equal(account.current(),'page');assert.equal(brand.current(),undefined);
 mobile.at(-1).hidden=true;run('/usuario.html');assert.equal(mobile.at(-1).current(),undefined);assert.equal(account.current(),'page');
 mobile.at(-1).hidden=false;
});
test('profile deduplication is conditional and standalone pages preserve their own header',()=>{
 assert.match(css,/#mobile \[data-route="\/usuario\.html"\]:not\(\[hidden\]\):not\(\[data-nav-off\]\):not\(\[data-platform-disabled\]\)/);
 assert.match(css,/grid-auto-columns: minmax\(0,1fr\)/);
 assert.match(css,/html\.uadav-app-embedded body:is\(\[data-page="bolsa-trabajo"\],\[data-page="radio"\]\) > \.shell > \.top/);
 assert.match(file('radio.html'),/<header class="top">[\s\S]*?href="\/index-v117\.html"/);
 assert.match(file('bolsa-trabajo.html'),/<div class="top">[\s\S]*?href="\/index-v117\.html">Volver/);
 assert.match(app,/id="shellBrand"[\s\S]*?class="shell-brand-stream"/);
 assert.match(runtime,/if\(el\.id==='shellBrand'\)/);
});
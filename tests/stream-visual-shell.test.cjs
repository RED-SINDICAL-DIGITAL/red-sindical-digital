const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const read=p=>readFileSync(p,'utf8');
test('public routes share one versioned visual stylesheet',()=>{
 for(const path of ['app.html','usuario.html','index-v117.html','en-vivo.html','cartelera.html','bolsa-trabajo.html','artistas.html','biblioteca.html','radio.html','radio-studio.html','publicar-evento.html']){
  const html=read(path);
  assert.equal((html.match(/href="\/uadav-stream-2026\.css\?v=[^"]+"/g)||[]).length,1,path);
 }
});
test('desktop and mobile reuse the same navigation routes and accessible SVG icons',()=>{
 const html=read('app.html');
 const desktop=html.split('aria-label="Navegación principal"')[1].split('</nav>')[0];
 const mobile=html.split('<nav id="mobile"')[1].split('</nav>')[0];
 for(const route of ['/index-v117.html','en-vivo.html','cartelera.html','bolsa-trabajo.html']){
  assert.ok(desktop.includes(route),route);assert.ok(mobile.includes(route),route);
 }
 for(const [markup,routes] of [[desktop,['/index-v117.html','/artistas.html','/en-vivo.html','/cartelera.html','/bolsa-trabajo.html']],[mobile,['/index-v117.html','/en-vivo.html','/cartelera.html','/bolsa-trabajo.html','/usuario.html']]]){
  const buttons=[...markup.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
  assert.deepEqual(buttons.map(x=>x[1].match(/data-route="([^"]+)"/)?.[1]),routes);
  for(const button of buttons)assert.match(button[2],/<svg\b[^>]*\baria-hidden="true"|<i aria-hidden="true">\s*<svg\b/);
 }
});
test('retired profile override is absent and the maintained native CSS is embedded once',()=>{
 const html=read('usuario.html'),css=read('design/uadav-profile-native-v3.css');
 assert.ok(!html.includes('beta-profile-visual-20261108'));
 assert.ok(html.includes(css));
 assert.equal((html.match(/id="profileNativeInlineCSS"/g)||[]).length,1);
});

test("commercial inquiry opts into the common visual system",()=>{assert.match(read("consultar-publicidad.html"),/<body data-page="consultar-publicidad">/)});

test('operator workspace and media catalogs opt into the shared theme',()=>{
 for(const name of ['radio-studio','playlists','podcasts'])assert.ok(read(name+'.html').includes('data-page="'+name+'"'),name);
});

test('artist portal is distinct from the personal account and keeps both existing professional workflows',()=>{
 assert.match(read('app.html'),/<button\b(?=[^>]*\bclass="artist")(?=[^>]*\bdata-route="\/para-artistas\.html")(?=[^>]*\bdata-module="artists")[^>]*>/);
 const portal=read('para-artistas.html');
 for(const href of ['/soy-artista.html','/usuario.html?vista=artista','/usuario.html'])assert.ok(portal.includes('href="'+href+'"'),href);
 assert.match(portal,/cuenta personal/);
});

test('mobile navigation keeps the parent section selected on event publishing and email access',()=>{
 const html=read('app.html');
 const start=html.indexOf('function clean('),end=html.indexOf('function syncArtistTab(',start);
 assert.ok(start>=0&&end>start,'Shell route mapping available');
 const vm=require('node:vm');
 const ctx={URL,location:{origin:'https://uadavstream.com.ar'},HOME:'/index-v117.html'};
 vm.runInNewContext(html.slice(start,end),ctx);
 assert.equal(ctx.routeActive('/cartelera.html','/publicar-evento.html'),true);
 assert.equal(ctx.routeActive('/usuario.html','/entrar-correo.html'),true);
 assert.equal(ctx.routeActive('/index-v117.html','/publicar-evento.html'),false);
 assert.equal(ctx.routeActive('/bolsa-trabajo.html','/entrar-correo.html'),false);
 assert.equal(ctx.routeActive('/en-vivo.html','/radio.html'),true);
 const mobile=html.split('<nav id="mobile"')[1].split('</nav>')[0];
 assert.deepEqual([...mobile.matchAll(/data-route="([^"]+)"/g)].map(x=>x[1]),
  ['/index-v117.html','/en-vivo.html','/cartelera.html','/bolsa-trabajo.html','/usuario.html']);
});

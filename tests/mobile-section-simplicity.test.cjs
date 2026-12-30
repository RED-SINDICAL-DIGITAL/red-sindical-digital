const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const files=['index-v117.html','usuario.html','cartelera.html','trabajo.html'];
const src=Object.fromEntries(files.map(f=>[f,fs.readFileSync(f,'utf8')]));
test('all four screens have narrow, page-scoped CSS and preserve responsive controls',()=>{
 for(const file of files){
  if(file==='trabajo.html'){
   assert.match(src[file],/@media\(max-width:640px\)\{body\[data-page="trabajo"\] \.shell/);
   assert.match(src[file],/min-height:44px/);
   assert.match(src[file],/\.work-primary\{grid-template-columns:1fr/);
   continue;
  }
  assert.match(src[file],/id="mobile-simple-(explore|profile|events|work)-2026"/);
  assert.match(src[file],/@media\s*\(max-width:700px\)/);
  assert.match(src[file],/min-height:44px/);
  if(file==='index-v117.html') {
   assert.match(src[file],/<link rel="stylesheet" href="\/uadav-explore-readable-titles\.css\?v=20261202-1">/);
   assert.match(src[file],/<link rel="stylesheet" href="\/uadav-explore-worlds-two-row\.css\?v=20261202-1">/);
   const worlds=fs.readFileSync('uadav-explore-worlds-two-row.css','utf8');
   assert.match(worlds, /body\[data-page="index-v117"\]/);
   assert.match(worlds, /@media \(max-width:700px\)/);
   assert.doesNotMatch(worlds,/display\s*:\s*none/);
   const extra=fs.readFileSync('uadav-explore-readable-titles.css','utf8');
   assert.match(extra,/body\[data-page="index-v117"\]/);
   assert.doesNotMatch(extra,/display\s*:\s*none/);
  } else assert.match(src[file].split('</head>')[0],/<\/style>/);
 }
});
test('work opens with actionable routes and no standalone Press Kit product',()=>{
 const s=src['trabajo.html'];
 for(const route of ['/bolsa-trabajo.html','/marketplace.html','/para-artistas.html','/cartelera.html','/artistas.html'])assert(s.includes(route),route);
 assert.doesNotMatch(s,/class="tag">PRESS KIT<\/span>/);
 assert.match(s,/Mi perfil artístico/i);
 assert.match(s,/\.work-intro\{padding:20px 0 20px/);
});
test('Cartelera keeps all filters, publication and event cards',()=>{
 const s=src['cartelera.html'];
 for(const name of ['id="searchForm"','id="heroSlider"','id="quick"','id="category"','id="grid"'])assert(s.includes(name),name);
 assert.match(s,/\.quick\{display:flex;flex-wrap:nowrap/);
 assert.match(s,/href="\/publicar-evento.html"/);
});
test('Explorar does not remove slider, save, play or discover sections',()=>{
 const s=src['index-v117.html'];
 for(const id of ['id="hero"','id="heroPrimary"','id="heroSecondary"','id="heroPause"'])assert(s.includes(id),id);
 assert.match(s,/id="mobile-simple-explore-2026"/);
 assert.match(s,/\.section\{padding:18px 0!important/);
});
test('Mi Perfil keeps native and legacy restoration routes',()=>{
 const s=src['usuario.html'];
 assert.match(s,/id="profileNativeHome"/);
 assert.match(s,/id="profileLegacyViews"/);
 assert.match(s,/id="profileTasks"/);
 assert.match(s,/id="mobile-simple-profile-2026"/);
 assert.doesNotMatch(s,/display:none!important;\s*\}\s*body\[data-page="usuario"\] #profileNativeHome/);
});

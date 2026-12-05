import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=await readFile(new URL('../cartelera.html',import.meta.url),'utf8');
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new vm.Script(m[1]);
const code=html.slice(html.indexOf('function safeSlideLink('),html.indexOf('function buildHero('));
const ctx=vm.createContext({URL});vm.runInContext(code,ctx);
const paid=[{id:'a',destacado_pagado:true}],custom={title:'Campaña',image:'https://example.com/banner.jpg',link:'/radio.html'};
assert.equal(ctx.chooseHeroSlides([],{} )[0]._generic,true);
assert.equal(ctx.chooseHeroSlides(paid,{mode:'mixed',slides:[custom]}).length,2);
assert.equal(ctx.chooseHeroSlides(paid,{mode:'custom',slides:[custom]})[0].titulo,'Campaña');
assert.equal(ctx.chooseHeroSlides(paid,{mode:'featured',slides:[custom]})[0].id,'a');
assert.equal(ctx.chooseHeroSlides(paid,{mode:'generic'})[0]._generic,true);
assert.equal(ctx.chooseHeroSlides(paid,{mode:'off'}).length,0);
assert.equal(ctx.chooseHeroSlides([],{slides:[{...custom,active:false}]})[0]._generic,true);
assert.equal(ctx.chooseHeroSlides([],{slides:[{...custom,link:'javascript:alert(1)',image:'javascript:alert(1)'}]})[0].hero_href,'');
assert.equal(ctx.safeSlideLink('//evil.example'),'');
const many=Array.from({length:40},(_,i)=>({id:String(i),destacado_pagado:true}));
assert.equal(ctx.chooseHeroSlides(many,{mode:'mixed',slides:[{title:'Campaña'}]}).length,41);
assert.equal(ctx.chooseHeroSlides(many,{mode:'featured'}).length,40);
assert(!html.includes('const picks=list.slice('));
console.log('PASS: slider modes, empty fallback, inactive campaigns and safe URLs');

// The default hero must exist before JavaScript or any API response.
const initialHero=html.slice(html.indexOf('<div id="heroSlider"'),html.indexOf('<form id="searchForm"'));
assert.match(initialHero,/<div class="hero-slide active" data-generic-hero>/);
assert.match(initialHero,/<h1>Encontrá tu próximo espectáculo\.<\/h1>/);
assert.match(initialHero,/href="#grid"/);
assert(!initialHero.includes('<img'), 'initial generic hero must not wait for a remote image');
console.log('PASS: generic hero renders from HTML without API or image dependencies');

const open=[{id:'public',titulo:'Evento abierto',portada:'https://example.test/banner.jpg'},{id:'bad',portada:'javascript:bad'}];
assert.equal(ctx.chooseHeroSlides([],{},open).length,1);
assert.equal(ctx.chooseHeroSlides([],{},open)[0].id,'public');
assert.equal(ctx.chooseHeroSlides([{...open[0],destacado_pagado:true}],{},open).length,1);
assert.equal(ctx.chooseHeroSlides(paid,{},open)[0].id,'a');
console.log('PASS: free public horizontal banners join mixed Hero rotation without duplicate featured events');

assert.equal(ctx.chooseHeroSlides([{...open[0],destacado_pagado:true}],{},open)[0].destacado_pagado,true);

const linked={title:'Fila vinculada',link:'/evento.html?id=EVENTO-UNO'};
const general={title:'Anuncio general',link:'/radio.html'};
assert.deepEqual(Array.from(ctx.chooseHeroSlides([],{mode:'custom',slides:[linked,general]},[],new Set()).map(e=>e.titulo)),['Anuncio general']);
assert.equal(ctx.chooseHeroSlides([],{mode:'custom',slides:[linked,general]},[],new Set(['evento-uno'])).length,2);
assert.equal(ctx.manualEventSlideId('https://uadavstream.com.ar/cartelera.html?id=EVENTO-UNO'),'evento-uno');
assert.equal(ctx.manualEventSlideId('https://otro.example.invalid/evento.html?id=OTRO'),'');
console.log('PASS: a manual event-linked banner only shows with an event confirmed in the public catalog');

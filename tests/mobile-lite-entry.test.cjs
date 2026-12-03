const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const home=fs.readFileSync('index-v117.html','utf8'),promo=fs.readFileSync('promo.html','utf8');
const worlds=home.slice(home.indexOf('<section id="worldsSection"'),home.indexOf('<section id="mediaSection"'));
test('keeps all original sections and puts the six frequent actions first',()=>{
 const keys=[...worlds.matchAll(/data-world="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(keys.slice(0,6),['music','artists','radio','live','events','jobs']);
 assert.deepEqual(keys.slice(6).sort(),['podcasts','cinema','shorts','humor','theater','dance','circus','magic','festivals'].sort());
 assert.equal((worlds.match(/data-world-extra/g)||[]).length,9);
 assert.match(worlds,/data-world="events"[^>]*data-home-nav="\/cartelera.html"[^>]*data-module="events"/);
});
test('more button starts expanded=false and can close after opening',()=>{
 let action;const state={dataset:{},querySelectorAll(){return Array.from({length:6},(_,i)=>({getClientRects:()=>i<4?[{}]:[]}));}};
 const button={hidden:true,attrs:{},addEventListener(_,fn){action=fn},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v;}};
 vm.runInNewContext(home.match(/<script id="home-worlds-disclosure">([\s\S]*?)<\/script>/)[1],{document:{getElementById:id=>id==='worldsSection'?state:button}});
 assert.equal(state.dataset.worldsExpanded,'false');assert.equal(state.dataset.worldsPrimaryCount,'4');assert.equal(button.hidden,false);
 action();assert.equal(button.getAttribute('aria-expanded'),'true');assert.match(button.textContent,/menos/);
 action();assert.equal(state.dataset.worldsExpanded,'false');assert.match(button.textContent,/más/);
});
test('landing retains the configurable CTA, four discovery cards and shared visibility hooks',()=>{
 assert.match(promo,/data-enter href="\/app.html\?view=%2Findex-v117.html" data-landing-link="hero_4_url"/);
 assert.equal((promo.match(/class="landing-discover /g)||[]).length,4);
 assert.match(promo,/uadav-landing-content\.js/);
 const css=fs.readFileSync('uadav-entry-layout.css','utf8');
 assert.match(css,/\.landing-discover-rail\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

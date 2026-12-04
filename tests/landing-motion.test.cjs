const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const {safeSource,mount}=require('../uadav-landing-motion.js'),model=require('../uadav-landing-content.js'),origin='https://uadavstream.com.ar';
test('video permits HTTPS or a site file, rejects unsafe / non-video links',()=>{
 assert.equal(safeSource('/assets/a.mp4',origin),origin+'/assets/a.mp4');
 assert.equal(safeSource('https://video.example/a.webm?v=1',origin),'https://video.example/a.webm?v=1');
 for(const s of ['//evil.test/a.mp4','javascript:a.mp4','https://u:p@evil.test/a.mp4','https://evil.test/embed/a','https://evil.test/','/foo\\a.mp4']) assert.equal(safeSource(s,origin),'');
 assert.throws(()=>model.validate({landing_page:{values:{hero_video:'https://host.example/landing'}}}));
 assert.equal(model.values({}).hero_video,'');
});
function fixture({reduce=false,save=false,staging=false,configured='/clip.mp4',denyFirst=false,webm=false,aborts=0}={}){
 const events={},be={},he={},de={},attributes=new Set();
 let attempts=0;
 const art={closest:()=>null},link={closest:()=>true},outside={};
 const hero={hidden:false,addEventListener:(n,f)=>he[n]=f,toggleAttribute:(n,on=!attributes.has(n))=>on?attributes.add(n):attributes.delete(n),removeAttribute:n=>attributes.delete(n),contains:target=>target!==outside},button={hidden:true,addEventListener:(n,f)=>be[n]=f};
 const video={canPlayType:()=>webm?'probably':'',dataset:{configuredSource:configured},hidden:true,paused:true,attrs:{},closest:()=>hero,addEventListener:(n,f)=>events[n]=f,pause(){this.paused=true;events.pause?.()},load(){},getAttribute(k){return this.attrs[k]},removeAttribute(k){delete this.attrs[k]},set src(v){this.attrs.src=v},play(){attempts++;if(aborts-->0)return Promise.reject(Object.assign(new Error('interrupted'),{name:'AbortError'}));if(denyFirst){denyFirst=false;return Promise.reject(Object.assign(new Error('blocked'),{name:'NotAllowedError'}));}this.paused=false;events.playing();return Promise.resolve()}};
 const drawer={open:false};
 const doc={hidden:false,getElementById:id=>id==='landingHeroVideo'?video:id==='editorialDrawer'?drawer:button,addEventListener:(n,f)=>de[n]=f};
 const hostname=staging?'test.uadav-stream-staging.pages.dev':'uadavstream.com.ar';
 mount({location:{hostname,origin:'https://'+hostname},navigator:{connection:{saveData:save}},matchMedia:()=>({matches:reduce}),MutationObserver:class{constructor(cb){de.mutate=cb}observe(){}},IntersectionObserver:class{constructor(cb){de.intersect=cb}observe(){}}},doc);
 return {video,button,be,events,he,de,art,link,outside,attributes,drawer,doc,attempts:()=>attempts};
}
test('poster stays until motion plays; explicit pause never exposes play',()=>{const x=fixture();assert.equal(x.video.hidden,false);assert.equal(x.button.textContent,'Pausar video');x.be.click();assert.equal(x.video.paused,true);assert.equal(x.video.hidden,true);assert.equal(x.button.hidden,true);x.de.visibilitychange();assert.equal(x.video.paused,true);});
test('motion or data preferences neither fetch a clip nor expose a manual play action',()=>{for(const flags of [{reduce:true},{save:true}]){const x=fixture(flags);assert.equal(x.video.attrs.src,undefined);assert.equal(x.video.hidden,true);assert.equal(x.button.hidden,true);}});
test('demonstration video is explicit in staging only',()=>{const p=fixture({configured:''});assert.equal(p.video.attrs.src,undefined);assert.equal(p.button.hidden,true);const s=fixture({configured:'',staging:true});assert.match(s.video.attrs.src,/portada-danza-real\.mp4$/);s.events.error();assert.equal(s.button.hidden,true);assert.equal(s.video.hidden,true);});

test('explicit configured video is kept separate from the real staging clip',()=>{
 const x=fixture({staging:true,configured:'/clip.mp4'});assert.match(x.video.attrs.src,/clip\.mp4$/);
 assert.equal(x.attributes.has('data-landing-performer-motion'),false);
 const s=fixture({staging:true,configured:''});assert.equal(s.attributes.has('data-landing-performer-motion'),true);
 s.drawer.open=true;s.de.mutate();assert.equal(s.video.paused,true);
 s.drawer.open=false;s.de.mutate();assert.equal(s.video.paused,false);
 s.de.intersect([{isIntersecting:false}]);assert.equal(s.video.paused,true);
 s.de.intersect([{isIntersecting:true}]);assert.equal(s.video.paused,false);
 s.doc.hidden=true;s.de.visibilitychange();assert.equal(s.video.paused,true);
});
test('background tap reveals motion setting without interrupting playback or hijacking links',()=>{
 const x=fixture(), open=()=>x.attributes.has('data-motion-control-open');
 x.he.click({target:x.link});assert.equal(open(),false);
 x.he.click({target:x.art});assert.equal(open(),true);assert.equal(x.video.paused,false);
 x.he.keydown({key:'Escape'});assert.equal(open(),false);
 x.he.click({target:x.art});x.de.click({target:x.outside});assert.equal(open(),false);
});

test('the landing keeps commercial contact but defers Media Kit promotion without dropping editable fields',()=>{
 const html=fs.readFileSync('promo.html','utf8'),css=fs.readFileSync('uadav-landing-motion.css','utf8');
 assert.match(html,/href="\/consultar-publicidad\.html"/);
 assert.match(html,/<span hidden data-deferred-kit data-landing-text="advertising_5">/);
 assert.doesNotMatch(html,/href="\/mediakit\.html"/);
 assert.equal(model.values({}).advertising_5_url,"/mediakit.html");
 assert.match(css,/#publicSiteFooter a\[href="\/mediakit\.html"\]\{display:none!important\}/);
 assert.match(model.values({}).advertising_3,/en UADAV Stream\./);
});

test('blocked autoplay stays on poster and never offers a manual start',async()=>{
 const x=fixture({denyFirst:true});await Promise.resolve();
 assert.equal(x.video.hidden,true);assert.equal(x.button.hidden,true);
 x.de.visibilitychange();assert.equal(x.video.hidden,true);assert.equal(x.video.paused,true);assert.equal(x.attempts(),1);
});
test('staging prefers playable VP9, then MP4 only for that unresolved default',()=>{
 const x=fixture({staging:true,configured:'',webm:true});
 assert.match(x.video.attrs.src,/portada-danza-real\.webm$/);x.events.error();
 assert.match(x.video.attrs.src,/portada-danza-real\.mp4$/);x.events['uadav:hero-video-config']();
 assert.match(x.video.attrs.src,/portada-danza-real\.mp4$/);
 const explicit=fixture({staging:true,configured:'/custom.webm',webm:true});
 assert.match(explicit.video.attrs.src,/custom\.webm$/);explicit.events.error();assert.equal(explicit.video.hidden,true);
});

test('interrupted start retries once per source only if motion is still eligible',async()=>{
 const recover=fixture({aborts:1}),staysStopped=fixture({aborts:4}),hidden=fixture({aborts:1});
 await Promise.resolve(); hidden.doc.hidden=true;hidden.de.visibilitychange();
 recover.de.visibilitychange();staysStopped.de.visibilitychange();
 await new Promise(r=>setTimeout(r,450));
 assert.equal(recover.attempts(),2);assert.equal(recover.video.hidden,false);
 assert.equal(staysStopped.attempts(),2);assert.equal(staysStopped.button.hidden,true);assert.equal(staysStopped.video.hidden,true);
 assert.equal(hidden.attempts(),1);assert.equal(hidden.button.hidden,true);
});
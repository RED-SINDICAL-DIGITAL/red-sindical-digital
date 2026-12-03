const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const {safeSource,mount}=require('../uadav-landing-motion.js'),model=require('../uadav-landing-content.js'),origin='https://uadavstream.com.ar';
test('video permits HTTPS or a site file, rejects unsafe / non-video links',()=>{
 assert.equal(safeSource('/assets/a.mp4',origin),origin+'/assets/a.mp4');
 assert.equal(safeSource('https://video.example/a.webm?v=1',origin),'https://video.example/a.webm?v=1');
 for(const s of ['//evil.test/a.mp4','javascript:a.mp4','https://u:p@evil.test/a.mp4','https://evil.test/embed/a','https://evil.test/','/foo\\a.mp4']) assert.equal(safeSource(s,origin),'');
 assert.throws(()=>model.validate({landing_page:{values:{hero_video:'https://host.example/landing'}}}));
 assert.equal(model.values({}).hero_video,'');
});
function fixture({reduce=false,save=false,staging=false,configured='/clip.mp4'}={}){
 const events={},be={},hero={hidden:false},button={hidden:true,addEventListener:(n,f)=>be[n]=f};
 const video={dataset:{configuredSource:configured},hidden:true,paused:true,attrs:{},closest:()=>hero,addEventListener:(n,f)=>events[n]=f,pause(){this.paused=true;events.pause?.()},load(){},getAttribute(k){return this.attrs[k]},removeAttribute(k){delete this.attrs[k]},set src(v){this.attrs.src=v},play(){this.paused=false;events.playing();return Promise.resolve()}};
 const doc={hidden:false,getElementById:id=>id==='landingHeroVideo'?video:button,addEventListener(){}};
 const hostname=staging?'test.uadav-stream-staging.pages.dev':'uadavstream.com.ar';
 mount({location:{hostname,origin:'https://'+hostname},navigator:{connection:{saveData:save}},matchMedia:()=>({matches:reduce})},doc);
 return {video,button,be,events};
}
test('poster stays until playback; pause and play work',()=>{const x=fixture();assert.equal(x.video.hidden,false);assert.equal(x.button.textContent,'Pausar fondo');x.be.click();assert.equal(x.video.paused,true);x.be.click();assert.equal(x.video.paused,false)});
test('motion or data preferences do not fetch the video unless requested',()=>{for(const flags of [{reduce:true},{save:true}]){const x=fixture(flags);assert.equal(x.video.attrs.src,undefined);assert.equal(x.video.hidden,true);assert.equal(x.button.hidden,false);x.be.click();assert.match(x.video.attrs.src,/clip.mp4/) }});
test('demonstration video is explicit in staging only',()=>{const p=fixture({configured:''});assert.equal(p.video.attrs.src,undefined);assert.equal(p.button.hidden,true);const s=fixture({configured:'',staging:true});assert.match(s.video.attrs.src,/uadav-portada-demo\.mp4$/);s.events.error();assert.equal(s.button.hidden,true);assert.equal(s.video.hidden,true);});

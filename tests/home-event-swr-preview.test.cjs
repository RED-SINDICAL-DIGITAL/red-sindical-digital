const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index-v117.html','utf8');
const source=html.slice(html.indexOf('function homeEventPreview('),html.indexOf('async function loadMedia()'));
function setup(cfg){
 const requested=[],wire=[];
 const rail={inert:false,innerHTML:''},section={hidden:false,querySelector:()=>null};
 const c={window:{UADAVEventView:{upcoming:x=>String(x.fecha||'2099-01-01')>='2026-12-05'},
   UADAVPublicCache:{observePublic:()=>{throw Error('Event surfaces must not render saved copies')}}},
  arr:x=>Array.isArray(x)?x:x?.items||[],$:id=>id==='eventRail'?rail:section,linkCard:x=>'<article>'+x.id+'</article>',
  wireLinks:()=>wire.push(true),encodeURIComponent,cfg:(path,opt)=>{requested.push([path,opt.fresh]);return cfg(path)}};
 vm.runInNewContext(source,c);
 return{c,rail,section,requested,wire};
}
test('clears old cards immediately and only renders events freshly confirmed by the server',async()=>{
 let release;const h=setup(()=>new Promise(r=>release=r));h.rail.innerHTML='OLD';
 const task=h.c.loadEvents();assert.equal(h.rail.innerHTML,'');assert.equal(h.section.hidden,true);assert.equal(h.rail.inert,true);
 release({items:[{id:'FRESH'}]});await task;
 assert.match(h.rail.innerHTML,/FRESH/);assert.equal(h.rail.inert,false);assert.equal(h.section.hidden,false);
 assert.deepEqual(h.requested,[['public/federated-feed?kind=event&limit=20',true]]);
});
test('if both sources fail, a saved event stays out of Home',async()=>{
 const h=setup(async()=>null);h.rail.innerHTML='OLD';
 await h.c.loadEvents();assert.equal(h.rail.innerHTML,'');assert(h.section.hidden);assert.deepEqual(h.wire,[]);
 assert.deepEqual(h.requested,[['public/federated-feed?kind=event&limit=20',true],['cartelera',true]]);
});
test('a confirmed empty feed is not replaced by another source',async()=>{
 const h=setup(async()=>({items:[]}));await h.c.loadEvents();assert(h.section.hidden);assert.equal(h.requested.length,1);
});
test('filters hidden, canceled and past cards from a fresh result',async()=>{
 const h=setup(async()=>({items:[{id:'HIDE',estado:'hidden'},{id:'CANCEL',estado:'cancelado'},{id:'PAST',fecha:'2020-01-01'},{id:'GOOD'}]}));
 await h.c.loadEvents();assert.equal(h.rail.innerHTML,'<article>GOOD</article>');
});
test('an older request cannot reintroduce an event after a newer check',async()=>{
 const pending=[],h=setup(()=>new Promise(r=>pending.push(r)));
 const older=h.c.loadEvents(),newer=h.c.loadEvents();
 pending[1]({items:[]});await newer;pending[0]({items:[{id:'OLD'}]});await older;
 assert(h.section.hidden);assert.equal(h.rail.innerHTML,'');
});

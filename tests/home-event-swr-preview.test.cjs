const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index-v117.html','utf8');
const start=html.indexOf('function homeEventPreview('),end=html.indexOf('async function loadMedia()',start);
if(start<0||end<0)throw Error('Home event preview source not found');
const source=html.slice(start,end);
function setup({cached,feed,fallback,feedDelay=false,realCache=false}={}){
 let freshResolve,fetchResolve,requested=[],wired=0;
 const rail={inert:false,style:{},innerHTML:'',before(el){section.note=el},replaceChildren(){this.innerHTML=''}};
 const section={hidden:false,note:null,querySelector(){return this.note}};
 const values={'public/federated-feed?kind=event&limit=20':feed,cartelera:fallback};
 const sandbox={window:{UADAVEventView:{upcoming:x=>String(x.fecha||'2099-01-01')>='2026-12-02'}},API:'https://uadav-api.uadavstream.workers.dev/api/',
  arr:x=>Array.isArray(x)?x:Array.isArray(x?.items)?x.items:Array.isArray(x?.data)?x.data:Array.isArray(x?.events)?x.events:Array.isArray(x?.results)?x.results:[],
  $:id=>id==='eventRail'?rail:section,linkCard:x=>'<article>'+x.id+'</article>',wireLinks:()=>wired++,
  encodeURIComponent,document:{createElement:()=>({dataset:{},className:'',setAttribute(){},textContent:'',remove(){if(section.note===this)section.note=null}})},
  cfg:async path=>{requested.push(path);if(feedDelay&&path.startsWith('public/'))return new Promise(resolve=>fetchResolve=resolve);return values[path]===undefined?null:values[path]},
 };
 if(cached){
  sandbox.window.UADAVPublicCache={observePublic:(key,loader,onData)=>{
   onData(cached,{cached:true});
   const fresh=loader().then(data=>{onData(data,{cached:false});return data});
   return {cached:true,fresh};
  }};
 }
 vm.createContext(sandbox);
 if(realCache){
  const key=sandbox.API+'public/federated-feed?kind=event&limit=20';
  sandbox.URL=URL;sandbox.location={origin:'https://uadavstream.com.ar'};
  sandbox.sessionStorage={getItem:()=>JSON.stringify(cached?{[key]:{time:Date.now(),data:cached}}:{}),setItem(){}};
  vm.runInContext(fs.readFileSync('uadav-public-cache-v123.js','utf8'),sandbox);
 }
 vm.runInContext(source,sandbox);
 return {sandbox,rail,section,requested,wireCount:()=>wired,release:data=>{if(!fetchResolve)throw Error('fetch unresolved');fetchResolve(data)}};
}
test('cached events are shown immediately and inert before network',async()=>{
 const h=setup({cached:[{id:'OLD',fecha:'2099-01-01'}],feedDelay:true});
 const task=h.sandbox.loadEvents();
 assert.match(h.rail.innerHTML,/OLD/);
 assert.equal(h.rail.inert,true);assert.equal(h.wireCount(),0);
 assert.match(h.section.note.textContent,/verificando/);
 h.release([{id:'NEW',fecha:'2099-01-01'}]);await task;
 assert.doesNotMatch(h.rail.innerHTML,/OLD/);
 assert.match(h.rail.innerHTML,/NEW/);
 assert.equal(h.rail.inert,false);assert.equal(h.wireCount(),1);
 assert.equal(h.section.note,null);
});
test('cached events never enable links when both sources fail',async()=>{
 const h=setup({cached:[{id:'OLD',fecha:'2099-01-01'}],feed:null,fallback:null});
 await h.sandbox.loadEvents();
 assert.match(h.rail.innerHTML,/OLD/);
 assert.equal(h.rail.inert,true);assert.equal(h.wireCount(),0);
 assert.match(h.section.note.textContent,/Sin conexión/);
});
test('verified empty feed hides old events and skips fallback',async()=>{
 const h=setup({cached:[{id:'OLD'}],feed:[],fallback:[{id:'SHOULD_NOT_SHOW'}]});
 await h.sandbox.loadEvents();
 assert.equal(h.section.hidden,true);
 assert.doesNotMatch(h.rail.innerHTML,/OLD|SHOULD_NOT_SHOW/);
 assert.equal(h.requested.filter(x=>x==='cartelera').length,0);
});
test('failed feed uses confirmed fallback and restores actions',async()=>{
 const h=setup({cached:[{id:'OLD'}],feed:null,fallback:[{id:'FALLBACK',fecha:'2099-01-01'}]});
 await h.sandbox.loadEvents();
 assert.equal(h.rail.inert,false);assert.match(h.rail.innerHTML,/FALLBACK/);
 assert.equal(h.wireCount(),1);
});
test('withdrawn, canceled and past preview items remain hidden',()=>{
 const h=setup({});
 h.sandbox.homeEventPreview([{id:'PAST',fecha:'2020-01-01'},{id:'CANCEL',cancelado:true},{id:'HIDDEN',visible:false},{id:'GOOD',fecha:'2099-01-01'}],{verified:false});
 assert.equal(h.rail.innerHTML,'<article>GOOD</article>');
 assert.equal(h.rail.inert,true);
});

test('invalid network data cannot activate cached links; confirmed fallback replaces them',async()=>{
 const h=setup({realCache:true,cached:[{id:'OLD'}],feed:{message:'Unavailable'},fallback:{events:[{id:'LIVE'}]}});
 await h.sandbox.loadEvents();
 assert.deepEqual(h.requested,['public/federated-feed?kind=event&limit=20','cartelera']);
 assert.equal(h.rail.innerHTML,'<article>LIVE</article>');
 assert.equal(h.rail.inert,false);assert.equal(h.wireCount(),1);
});
test('unvalidated responses keep the preview inactive when both routes fail',async()=>{
 const h=setup({realCache:true,cached:[{id:'OLD'}],feed:{error:'Unavailable',items:[]},fallback:{message:'Unavailable'}});
 await h.sandbox.loadEvents();
 assert.equal(h.rail.innerHTML,'<article>OLD</article>');
 assert.equal(h.rail.inert,true);assert.equal(h.wireCount(),0);
});
test('without a cache, malformed input still tries the confirmed fallback',async()=>{
 const h=setup({feed:{message:'Unavailable'},fallback:{items:[{id:'LIVE'}]}});
 await h.sandbox.loadEvents();
 assert.equal(h.rail.innerHTML,'<article>LIVE</article>');assert.equal(h.wireCount(),1);
});
test('identical valid cached and network events are confirmed by the real cache',async()=>{
 const data=[{id:'GOOD'}],h=setup({realCache:true,cached:data,feed:data});
 await h.sandbox.loadEvents();
 assert.equal(h.rail.inert,false);assert.equal(h.wireCount(),1);
 assert.equal(h.requested.includes('cartelera'),false);
});

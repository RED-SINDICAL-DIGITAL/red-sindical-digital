const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('index-v117.html','utf8');
const start=html.indexOf('async function loadArtists()'),end=html.indexOf('async function loadMedia()',start);
if(start<0||end<0)throw Error('Home functions not found');
const source=html.slice(start,end);
function setup(values){
 const requests=[];
 const nodes={artistsSection:{hidden:false},eventsSection:{hidden:false},artistRail:{innerHTML:''},eventRail:{innerHTML:''}};
 const sandbox={
  cfg:async path=>{requests.push(path);return values[path]??null},
  arr:x=>Array.isArray(x)?x:Array.isArray(x?.items)?x.items:Array.isArray(x?.data)?x.data:Array.isArray(x?.events)?x.events:[],
  UADAVArtistDiscovery:{merge:x=>x,profileHref:x=>'/artista.html?id='+x.id},
  homeArtistCatalog:null,homePopularConfig:null,
  window:{},$:id=>nodes[id],
  linkCard:x=>'<article>'+x.id+'</article>',
  wireLinks:()=>{},encodeURIComponent,Date
 };
 vm.createContext(sandbox);vm.runInContext(source,sandbox);
 return {sandbox,nodes,requests};
}
test('valid empty artist directory does not request obsolete source',async()=>{
 const h=setup({'public/artistas':[],'artistas':[{id:'LEGACY'}]});
 await h.sandbox.loadArtists();
 assert.deepEqual(h.requests,['public/artistas']);assert.equal(h.nodes.artistsSection.hidden,true);
});
test('failed public artist source may fall back to legacy availability',async()=>{
 const h=setup({'public/artistas':null,'artistas':[{id:'A'}]});
 await h.sandbox.loadArtists();
 assert.deepEqual(h.requests,['public/artistas','artistas']);assert.match(h.nodes.artistRail.innerHTML,/A/);
});
test('valid empty event feed does not resurrect obsolete events',async()=>{
 const h=setup({'public/federated-feed?kind=event&limit=20':[],'cartelera':[{id:'OLD'}]});
 await h.sandbox.loadEvents();
 assert.deepEqual(h.requests,['public/federated-feed?kind=event&limit=20']);assert.equal(h.nodes.eventsSection.hidden,true);
});
test('unavailable public event feed retains compatibility fallback',async()=>{
 const h=setup({'public/federated-feed?kind=event&limit=20':null,'cartelera':[{id:'EV'}]});
 await h.sandbox.loadEvents();
 assert.deepEqual(h.requests,['public/federated-feed?kind=event&limit=20','cartelera']);
 assert.match(h.nodes.eventRail.innerHTML,/EV/);
});

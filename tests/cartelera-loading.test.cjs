const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('cartelera.html','utf8'),code=html.slice(html.indexOf('function eventRows('),html.indexOf("$('searchForm').onsubmit"));
function setup(handler){const nodes=Object.fromEntries(['count','premiumHeading','premiumRail','grid','retryCartelera'].map(id=>[id,{textContent:'',innerHTML:'',disabled:false}]));const c={commercialStop:null,campaignLoadVersion:0,commercialCampaigns:[],Promise,Map,Array,encodeURIComponent,$:id=>nodes[id],localStorage:{getItem:()=>''},api:handler,current:[],sliderConfig:{},render:()=>{c.rendered=true;nodes.count.textContent=c.current.length+' eventos'}};vm.runInNewContext(code,c);return{c,nodes}}
test('both unavailable sources show recovery instead of zero events',async()=>{const h=setup(async()=>{throw Error('Network')});await h.c.load();assert(!h.c.rendered);assert.equal(h.nodes.count.textContent,'Agenda sin cargar');assert.match(h.nodes.grid.innerHTML,/Reintentar carga/);assert.equal(h.nodes.premiumHeading.hidden,true);assert.equal(h.nodes.premiumRail.hidden,true);assert.match(h.nodes.grid.innerHTML,/No pudimos cargar la cartelera/);assert.match(h.nodes.grid.innerHTML,/no significa que la agenda esté vacía/i)});
test('a valid empty catalog remains a legitimate empty agenda',async()=>{const h=setup(async p=>{if(p==='cartelera')return [];throw Error('Network')});await h.c.load();assert(h.c.rendered);assert.equal(h.nodes.count.textContent,'0 eventos')});
test('malformed successful responses cannot masquerade as an empty catalog',async()=>{const h=setup(async()=>({error:'Unavailable'}));await h.c.load();assert(!h.c.rendered);assert.equal(h.nodes.count.textContent,'Agenda sin cargar')});
test('available source survives another failing source and optional slider failure',async()=>{const h=setup(async p=>{if(p.startsWith('public/'))return{items:[{id:'EV-A',titulo:'Prueba'}]};throw Error('Network')});await h.c.load();assert(h.c.rendered);assert.equal(h.c.current[0].id,'EV-A')});
test('retry reloads sources and replaces failure with confirmed results',async()=>{let offline=true;const h=setup(async p=>{if(offline)throw Error('Network');return p==='cartelera'?[{id:'EV-RECOVERED'}]:{items:[]}});await h.c.load();offline=false;await h.nodes.retryCartelera.onclick();assert(h.c.rendered);assert.equal(h.nodes.count.textContent,'1 eventos');assert.equal(h.c.current[0].id,'EV-RECOVERED')});
test('both catalogs merge identities while preserving territorial ranking',async()=>{const h=setup(async p=>p.startsWith('public/')?{items:[{id:'EV-A',_territorial_score:10,titulo:'Previo'}]}:p==='cartelera'?[{id:'EV-A',titulo:'Actual'}]:{});await h.c.load();assert.equal(h.c.current.length,1);assert.equal(h.c.current[0].titulo,'Actual');assert.equal(h.c.current[0]._territorial_score,10)});

test('malformed event rows cannot confirm an empty agenda',async()=>{const h=setup(async p=>p==='cartelera'?[null,{titulo:'Missing identity'}]:{items:[[]]});await h.c.load();assert(!h.c.rendered);assert.equal(h.nodes.count.textContent,'Agenda sin cargar')});
test('a saved or previously rendered event stays hidden while the new check fails',async()=>{
 const h=setup(async()=>{throw Error('Sin conexión')});h.nodes.grid.innerHTML='FICHA ANTERIOR';h.c.current=[{id:'EV-RETIRADO'}];
 h.c.window={UADAVPublicCache:{observePublic:()=>{throw Error('No corresponde servir copia guardada')}}};
 await h.c.load();assert(!h.c.rendered);assert.doesNotMatch(h.nodes.grid.innerHTML,/FICHA ANTERIOR/);assert.match(h.nodes.grid.innerHTML,/Reintentar carga/);
});
test('a slower old load cannot overwrite the confirmed empty result of a newer load',async()=>{
 const pending=[],h=setup(path=>path==='cartelera_slider'?Promise.resolve({}):new Promise(r=>pending.push(r)));
 const first=h.c.load(),second=h.c.load();pending[2]({items:[]});pending[3]([]);await second;
 pending[0]({items:[{id:'EV-RETIRADO'}]});pending[1]([{id:'EV-RETIRADO'}]);await first;
 assert.equal(h.c.current.length,0);assert.equal(h.nodes.count.textContent,'0 eventos');
});

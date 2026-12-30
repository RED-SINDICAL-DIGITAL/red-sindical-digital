const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync('index-v117.html','utf8');
const start=html.indexOf('async function loadVisits()');
const end=html.indexOf("document.addEventListener('error'",start);
assert.ok(start>=0&&end>start);
for(const [hostname,expected] of [
 ['uadav-stream-staging.pages.dev',0],
 ['integration-staging-preserve.uadav-stream-staging.pages.dev',0],
 ['abc.uadav-stream-staging.pages.dev',0],
 ['uadavstream.com.ar',1],['www.uadavstream.com.ar',1]
]){
 test('visits · '+hostname,async()=>{
   const calls=[],nodes={visitCount:{},visitCounter:{style:{}}};
   const ctx={location:{hostname},API:'/api/',$:id=>nodes[id],timedFetch:async(url,opts)=>{
     calls.push([url,opts.method]);
     return {ok:true,json:async()=>({mostrar_visitas:true,visitas_totales:12345})};
   }};
   vm.runInNewContext(html.slice(start,end),ctx);
   await ctx.loadVisits();
   assert.deepEqual(calls,expected?[['/api/visits','POST']]:[]);
   assert.equal(nodes.visitCounter.style.display,expected?'block':undefined);
   if(expected)assert.equal(nodes.visitCount.textContent,new Intl.NumberFormat('es-AR').format(12345));
 });
}

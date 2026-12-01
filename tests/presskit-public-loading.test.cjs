const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('presskit.html','utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function visit(search){
 let destination='',reads=0,called=0,created=0,rendered=null;
 const notice={replaceChildren(node){rendered=node}};
 const document={getElementById(id){reads++;assert.equal(id,'notice');return notice},createElement(tag){created++;assert.equal(tag,'a');return {href:'',textContent:''}}};
 const location={search,replace(url){called++;destination=url}};
 const ctx={URLSearchParams,encodeURIComponent,location,document};
 vm.runInNewContext(source,ctx);
 return {destination,called,reads,created,rendered};
}
test('historical artist link opens the same public channel without a second kit page',()=>{
 const r=visit('?artist_id=ART-TEST_123');
 assert.equal(r.destination,'/artista.html?id=ART-TEST_123');
 assert.equal(r.called,1);
 assert.equal(r.rendered.href,r.destination);
 assert.match(r.rendered.textContent,/perfil artístico/i);
});
test('legacy id query also works and URI encoding stays safe',()=>{
 const r=visit('?id=ART-ABC123');
 assert.equal(r.destination,'/artista.html?id=ART-ABC123');
});
test('missing and unsafe artist IDs navigate only to directory',()=>{
 for(const search of ['', '?artist_id=javascript:alert(1)', '?artist_id=https%3A%2F%2Fexample.org','?artist_id=OTHER', '?artist_id=ART-%3Cscript%3E']){
  const r=visit(search);
  assert.equal(r.destination,'/artistas.html',search);
  assert.equal(r.called,1);
 }
});
test('legacy route does not load private data or remote kit endpoints',()=>{
 assert.doesNotMatch(source,/fetch\s*\(/);
 assert.doesNotMatch(source,/public\/presskit/);
 assert.doesNotMatch(source,/innerHTML\s*=/);
});

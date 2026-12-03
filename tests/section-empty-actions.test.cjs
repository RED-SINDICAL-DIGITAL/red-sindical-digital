const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function load(file,start,end){
 const html=fs.readFileSync(file,'utf8');
 const a=html.indexOf('function '+start+'('), b=html.indexOf('function '+end+'(',a);
 assert.ok(a>=0&&b>a);
 const ctx=vm.createContext({});
 vm.runInContext(html.slice(a,b),ctx);
 return {ctx,html};
}
const e=load('cartelera.html','eventEmptyMarkup','render');
const j=load('bolsa-trabajo.html','emptyJobsMessage','renderJobs');
test('empty Cartelera links to the existing public form',()=>{
 assert.match(e.ctx.eventEmptyMarkup(false,false),/href="\/publicar-evento.html"/);
});
test('filtered Cartelera offers reset, not an invitation to publish',()=>{
 const s=e.ctx.eventEmptyMarkup(true,false);
 assert.match(s,/emptyEventReset/);assert.doesNotMatch(s,/publicar-evento/);
});
test('unverified Cartelera does not offer empty-state actions',()=>{
 assert.doesNotMatch(e.ctx.eventEmptyMarkup(false,true),/button|href/);
});
test('empty Bolsa links to the existing free form, and render opens it',()=>{
 assert.match(j.ctx.jobEmptyMarkup(false,false,false),/href="#publicar-oportunidad"/);
 assert.match(j.html,/emptyJobPublish[^\n]*addEventListener\('click',[\s\S]{0,200}details.open=true/);
});
test('filtered Bolsa offers reset; cached and failed loads offer no empty-state action',()=>{
 const s=j.ctx.jobEmptyMarkup(true,false,false);
 assert.match(s,/emptyJobReset/);assert.doesNotMatch(s,/publicar-oportunidad/);
 for(const state of [[false,true,false],[false,false,true],[true,true,false],[true,false,true]])
  assert.doesNotMatch(j.ctx.jobEmptyMarkup(...state),/button|href/);
});
test('old events do not count as filterable upcoming results',()=>{
 assert.match(e.html,/eventEmptyMarkup\(current\.some\(event=>UADAVEventView\.upcoming\(event\)\),catalogPreview\)/);
});

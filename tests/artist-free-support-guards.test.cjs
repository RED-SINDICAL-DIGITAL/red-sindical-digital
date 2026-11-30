const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const worker=fs.readFileSync('worker.js','utf8');
const editor=fs.readFileSync('gestionar-artista.html','utf8');
const begin=worker.indexOf('function publicArtistFromItem(a){');
const end=worker.indexOf('function privateArtistFromItem(a)',begin);
assert.ok(begin>=0&&end>begin,'public artist formatter found');
const publicArtistFromItem=vm.runInNewContext('('+worker.slice(begin,end).trim()+')',{uadavProfileDisplay:x=>x||{},uadavArtistPublicVisible:()=>true,Date,Set,URL});
const approved={id:'artist-A',claimed:true,claim_status:'approved',support_enabled:true,pro_active:false,donation_url:'https://cafecito.app/artist',support_links:[{provider:'fanclub',url:'https://example.com/membership'},{provider:'kofi',url:'https://ko-fi.com/artist'},{provider:'paypal',url:'http://paypal.invalid/pay'}],audience_chat_enabled:true,presskit_enabled:true};
test('approved artist gets free support even without PRO',()=>{const a=publicArtistFromItem(approved);assert.equal(a.support_enabled,true);assert.equal(a.donation_url,'https://cafecito.app/artist');assert.equal(a.support_links.length,1);assert.equal(a.support_links[0].provider,'kofi');assert.equal(a.audience_chat_enabled,true);assert.equal(a.presskit_enabled,true)});
test('unapproved or unclaimed artist never exposes donation or interaction controls',()=>{for(const patch of [{claimed:false},{claim_status:'pending'},{support_enabled:false}]){const a=publicArtistFromItem({...approved,...patch});assert.equal(a.support_enabled,false);assert.equal(a.donation_url,'');assert.equal(a.support_links.length,0)}});
test('HTTPS only and retired fanclub or merchandise not exposed as donations',()=>{const a=publicArtistFromItem({...approved,donation_url:'javascript:alert(1)',support_links:[{provider:'merch',url:'https://example.com/store'},{provider:'fanclub',url:'https://example.com/membership'}]});assert.equal(a.donation_url,'');assert.equal(a.support_enabled,false);assert.equal(a.support_links.length,0)});
test('payment provider must match destination domain and cannot impersonate a payment host',()=>{
 const bad=[
 {provider:'paypal',url:'https://paypal.me.evil.example/pay'},
 {provider:'kofi',url:'https://cafecito.app/artist'},
 {provider:'mercadopago',url:'https://example.org/artist'},
 {provider:'paypal',url:'https://paypal.me@attacker.example/pay'},
 {provider:'kofi',url:'http://ko-fi.com/artist'},
 {url:'https://ko-fi.com/artist'},
 {provider:'',url:'https://ko-fi.com/artist'},
 {provider:null,url:'https://ko-fi.com/artist'},
 {provider:'unknown',url:'https://ko-fi.com/artist'},
 {provider:'__proto__',url:'https://ko-fi.com/artist'}
 ];
 for(const link of bad){const a=publicArtistFromItem({...approved,donation_url:'',support_links:[link]});assert.equal(a.support_enabled,false,link.url);assert.equal(a.support_links.length,0,link.url)}
 const a=publicArtistFromItem({...approved,donation_url:'https://bad.example/artist',support_links:[]});assert.equal(a.donation_url,'');assert.equal(a.support_enabled,false);
});
test('public Press Kit and authenticated workspace do not demand paid PRO status',()=>{
 assert.ok(!worker.includes("if(!pro)return reply({error:'Las herramientas de edición requieren Artista PRO vigente."));
 assert.match(worker,/if\(publicArtistFromItem\(artist\)\.presskit_enabled!==true\)return reply/);
 assert.match(worker,/if\(artist\.presskit_enabled!==true\)return json/);
});
test('draft access retains revocation, ownership, review and conflict guards',()=>{assert.match(worker,/if\(access\.claim_id\?String\(owner\?\.claim_id\)!==String\(access\.claim_id\):!!owner\)return json\(\{error:'Acceso revocado'\},403\)/);assert.match(worker,/DRAFT_REVISION_CONFLICT/);assert.match(worker,/uadavModerateText\(env,'artist_profile'/);assert.match(worker,/const proFields=new Set\(\['ticketing_enabled'\]\)/);assert.ok(!editor.includes("else if(tab==='comunidad'){if(!pro)"));assert.match(editor,/post\('artista\/access',data\)/)});

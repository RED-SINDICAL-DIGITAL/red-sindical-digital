const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const html=readFileSync('artista.html','utf8');
const begin=html.indexOf('function supportUrl(a){');
const end=html.indexOf('function artistLocale()',begin);
assert.ok(begin>=0&&end>begin,'Support URL function exists');
const supportUrl=vm.runInNewContext('('+html.slice(begin,end)+')');
test('public artist support recognizes the configured donation URL',()=>{
 assert.equal(supportUrl({donation_url:'https://link.mercadopago.com.ar/artista'}),'https://link.mercadopago.com.ar/artista');
});
test('support links are accepted only for payment providers and active HTTPS URLs',()=>{
 const links=[{provider:'fanclub',url:'https://example.com/subscription'},{provider:'merch',url:'https://example.com/store'},{provider:'kofi',url:'https://ko-fi.com/creator',active:true}];
 assert.equal(supportUrl({support_links:links}),'https://ko-fi.com/creator');
 assert.equal(supportUrl({support_links:[{provider:'paypal',url:'http://example.com/pay'}]}),'');
 assert.equal(supportUrl({support_links:[{provider:'paypal',url:'https://paypal.me/artist',active:false}]}),'');
});
test('legacy links remain compatible and external support is not shown without original ownership checks',()=>{
 assert.equal(supportUrl({apoyar_url:'https://cafecito.app/artista'}),'https://cafecito.app/artista');
 assert.equal(supportUrl({donation_url:'javascript:alert(1)'}),'');
 assert.match(html,/a\.support_enabled===true&&window\.UADAVArtistActions\.managed\(a\)/);
 assert.match(html,/window\.open\(su,'_blank','noopener'\)/);
});

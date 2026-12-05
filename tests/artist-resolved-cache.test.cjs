const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const dirmark=fs.readFileSync('artistas.html','utf8'),script=fs.readFileSync('uadav-artist-discovery-v133.js','utf8');
const UC='UCabcdefghijklmnopqrstuv',UC2='UCABCDEFGHIJKLMNOPQRSTUV',day=86400000;
function setup(value='@Ejemplo',opts={}){
 let now=Date.UTC(2026,11,5);const store=new Map(),calls=[],shown=[];
 const context={URL,Event,dispatchEvent(){},Date:{now:()=>now},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},requestVersion:0,all:[],api:async endpoint=>{calls.push(endpoint);return {channelId:opts.returns||UC,title:'Artista ficticio'}},render:x=>shown.push(x),$:(name)=>({value}),directoryState(){},catalogReady:true};
 vm.runInNewContext(script,context);
 vm.runInNewContext(dirmark.slice(dirmark.indexOf('async function search()'),dirmark.indexOf('const provinceSelect=')),context);
 return {context,d:context.UADAVArtistDiscovery,calls,shown,tick:amount=>now+=amount};
}
test('el mismo @usuario genera una sola consulta y vuelve a mostrar el canal externo',async()=>{
 const x=setup();await x.context.search();await x.context.search();
 assert.equal(x.calls.length,1);assert.equal(x.shown.length,2);
 assert.equal(x.shown[1][0].discovered,true);assert.equal(x.shown[1][0].afiliado_verificado,undefined);
});
test('enlace y @usuario con distinta capitalización comparten resultado, los IDs conservan mayúsculas',()=>{
 const x=setup();const a=x.d.fromChannelInfo({channelId:UC,title:'Artista ficticio'});
 x.d.rememberResolved('@Ejemplo',a);assert.equal(x.d.recallResolved('https://www.youtube.com/@EJEMPLO').canal,UC);
 assert.equal(x.d.recallResolved('https://other.example/@Ejemplo'),null);
 assert.equal(x.d.recallResolved('https://www.youtube.com/channel/'+UC).canal,UC);
 x.d.rememberResolved(UC2,a);assert.equal(x.d.recallResolved(UC2),null);
});
test('el perfil administrado tiene prioridad sin duplicar el canal externo',()=>{
 const x=setup();const own={id:'ART-REAL',canal:UC,visible:true,self_managed:true,afiliado_verificado:true};
 x.d.rememberResolved('@Ejemplo',x.d.fromChannelInfo({channelId:UC}));
 assert.equal(x.d.recallResolved('@ejemplo',[own]),own);
});
test('reutilizar el resultado no renueva el vencimiento de un día',async()=>{
 const x=setup();await x.context.search();x.tick(day-2000);await x.context.search();assert.equal(x.calls.length,1);
 x.tick(2000);await x.context.search();assert.equal(x.calls.length,2);
});
test('IDs que no coinciden con la respuesta no generan alias ni tarjeta',async()=>{
 const x=setup(UC2);await x.context.search();assert.equal(x.d.recallResolved(UC2),null);assert.equal(x.shown.length,0);
});
test('leer un descubrimiento durante la búsqueda no prolonga el caché de siete días',()=>{
 const x=setup();x.d.rememberResolved('@ejemplo',x.d.fromChannelInfo({channelId:UC,title:'Artista ficticio'}));
 x.tick(6*day);x.d.rememberMatches('Artista ficticio',x.d.read());assert.equal(x.d.read().length,1);
 x.tick(day);assert.equal(x.d.read().length,0);
});

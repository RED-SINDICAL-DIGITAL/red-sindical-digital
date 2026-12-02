'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('artista.html','utf8');
test('first three featured thumbnails are prioritized and the rest remain lazy',()=>{
 const part=source.slice(source.indexOf('function tile('),source.indexOf('function shell()'));
 const context={playerItems:[],normalizeMedia:x=>x,esc:x=>String(x)};
 vm.createContext(context);vm.runInContext(part,context);
 const videos=Array.from({length:6},(_,i)=>({id:'qa-'+i,titulo:'Video '+i,thumbnail:'/media-fallback.svg'}));
 const html=context.section('Contenido destacado','Videos, música y presentaciones',videos);
 assert.equal((html.match(/loading="eager"/g)||[]).length,3);
 assert.equal((html.match(/fetchpriority="high"/g)||[]).length,3);
 assert.equal((html.match(/loading="lazy"/g)||[]).length,3);
 assert.equal((html.match(/data-play-index="/g)||[]).length,6);
 const more=context.section('Más videos','Contenido',videos);
 assert.equal((more.match(/loading="eager"/g)||[]).length,0);
 assert.equal((more.match(/loading="lazy"/g)||[]).length,6);
});
test('empty content hydration no longer resets UI or causes redundant requests',()=>{
 assert.match(source,/const before=merged\.length;addUnique\(merged,content\);addUnique\(merged,arr\);if\(merged\.length===before\)return/);
 assert.match(source,/window\.UADAVArtistLibrary\?\.mount/);
 assert.match(source,/UADAVArtistDiscovery\.channelRef\(channelQuery\)/);
 assert.match(source,/role="status"/);
});

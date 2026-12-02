'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('artistas.html','utf8');
test('unknown photos use initials instead of misleading generic star image',()=>{
 assert.match(html,/artist-directory-avatar/);
 assert.match(html,/artist-directory-initials/);
 assert.match(html,/photo&&photo!=='\/media-fallback\.svg'/);
 assert.match(html,/onerror="this\.onerror=null;this\.hidden=true"/);
 assert.match(html,/artist-directory-avatar img\[hidden\]\{display:none!important\}/);
});
test('directory excludes unmanaged Topic only with no text query',()=>{
 assert.match(html,/function isUnmanagedTopic\(a\)/);
 assert.match(html,/const listed=query\?candidates:candidates\.filter\(artist=>!isUnmanagedTopic\(artist\)\)/);
 assert.match(html,/UADAVArtistDiscovery\.directoryCards\(listed\)/);
 assert.match(html,/UADAVArtistRegions\.matches\(artist,activeProvince\)/);
 assert.match(html,/youtube\/channel_library/);
 assert.match(html,/public\/discover-artist/);
});

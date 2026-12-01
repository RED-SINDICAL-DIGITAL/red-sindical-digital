'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

test('legacy presskit browser route redirects to public artist channel',()=>{
  const src=fs.readFileSync('presskit.html','utf8');
  assert.match(src,/location\.replace\(destination\)/);
  assert.match(src,/\/artista\.html\?id=/);
  assert.match(src,/\/artistas\.html/);
  assert.match(src,/\^ART-/);
});
test('public artist channel no longer exposes a standalone Press Kit action',()=>{
  const src=fs.readFileSync('artista.html','utf8');
  assert.doesNotMatch(src,/id="artistPresskit"/);
  assert.doesNotMatch(src,/UADAVArtistLinks\.showKit\(/);
  assert.match(src,/id="shareArtist"/);
});
test('public share dialog canonicalizes all historical kit sharing to the artist channel',()=>{
  const src=fs.readFileSync('uadav-share-v136.js','utf8');
  assert.match(src,/function canonical\(kind,data=\{\}\)\{kind='artist'/);
  assert.match(src,/function prepare\(kind,data\)\{kind='artist'/);
  assert.match(src,/function open\(kind,data=\{\}\)\{kind='artist'/);
});
test('management shows channel and retains legacy kit flag without its UI',()=>{
  const src=fs.readFileSync('gestionar-artista.html','utf8');
  assert.match(src,/>Ver mi canal<\/a>/);
  assert.doesNotMatch(src,/id="presskitEnabled"/);
  assert.match(src,/presskit_enabled:artist\.presskit_enabled!==false/);
});

test('old workspace navigation is archived while private history remains reachable',()=>{
 const workspace=fs.readFileSync('mi-espacio-artista.html','utf8');
 const manage=fs.readFileSync('gestionar-artista.html','utf8');
 assert.match(workspace,/let state,tab='shows'/);
 assert.doesNotMatch(workspace,/\['kit','Mi presentación'\]/);
 assert.match(workspace,/quotes:\{title:'Propuestas y presupuestos'/);
 assert.match(workspace,/agenda:\{title:'Mi agenda'/);
 assert.match(manage,/Mis registros privados anteriores/);
});
test('account shows administer artist and hides old Press Kit entry',()=>{
 const src=fs.readFileSync('uadav-artist-links-v128.js','utf8');
 assert.match(src,/tools\.textContent='Administrar mi artista'/);
 assert.match(src,/kitLink\.hidden=true/);
});

test('artist channel shows only public social links over HTTPS',()=>{
 const src=fs.readFileSync('artista.html','utf8');
 assert.match(src,/function publicSocialLinks\(a\)/);
 assert.match(src,/a\.redes/);
 assert.match(src,/u\.protocol!=='https:'/);
 assert.match(src,/u\.username\|\|u\.password/);
 assert.match(src,/rel="noopener noreferrer nofollow"/);
 assert.match(src,/Redes y canales oficiales/);
 assert.match(src,/!socialsHtml/);
});

test('private workspace edits require approved ownership, never a PRO purchase',()=>{
 const src=fs.readFileSync('mi-espacio-artista.html','utf8');
 assert.match(src,/function canEditWorkspace\(\)/);
 assert.match(src,/profileForKit\?\.claimed===true/);
 assert.match(src,/profileForKit\?\.claim_status==='approved'/);
 assert.match(src,/state\?\.artist_id===profileForKit\?\.id/);
 assert.doesNotMatch(src,/state\.pro(?:\b|[?!])/);
 assert.match(src,/if\(!canEditWorkspace\(\)\)return/);
 assert.match(src,/artist\/workspace/);
 assert.match(src,/body:JSON\.stringify\(\{revision,data\}\)/);
});

test('legacy artist link helpers never query or show a second Press Kit',()=>{
 const src=fs.readFileSync('uadav-artist-links-v128.js','utf8');
 assert.doesNotMatch(src,/public\/presskit\?/);
 assert.match(src,/async function published\(\)\{return null\}/);
 assert.match(src,/async function showKit\(el\)/);
});

test('social labels require the matching provider host, not just any HTTPS URL',()=>{
 const src=fs.readFileSync('artista.html','utf8');
 assert.match(src,/const domains=\{youtube:/);
 assert.match(src,/u\.hostname===host\|\|u\.hostname\.endsWith/);
 assert.match(src,/if\(hosts\.length&&/);
});

test('private archive cannot publish a removed Press Kit and preserves revisions',()=>{
 const src=fs.readFileSync('mi-espacio-artista.html','utf8');
 assert.doesNotMatch(src,/function previewKit\(/);
 assert.doesNotMatch(src,/UADAVPressKit\.render/);
 assert.doesNotMatch(src,/function kitPublicActionsAvailable\(/);
 assert.doesNotMatch(src,/UADAVProBenefits\.mount/);
 assert.doesNotMatch(src,/pendingPublication/);
 assert.doesNotMatch(src,/function collectKit\(/);
 assert.match(src,/body:JSON\.stringify\(\{revision,data\}\)/);
 assert.doesNotMatch(src,/body:JSON\.stringify\(\{revision,data,publication\}\)/);
 assert.match(src,/r\.revision!==revision\+1/);
});

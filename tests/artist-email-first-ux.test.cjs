const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const artist=readFileSync(join(__dirname,'..','uadav-artist-account-v142.js'),'utf8');
test('artist onboarding starts with the existing account email, not another profile',()=>{
 assert.match(artist,/Primero entrá con tu correo/);
 assert.match(artist,/correo verificado de esa cuenta/);
 assert.match(artist,/access\.href='\/entrar-correo\.html'/);
 assert.match(artist,/access\.textContent='Entrar con mi correo'/);
 assert.match(artist,/Si ya tenías un artista, comprobá que entraste con el correo de su cuenta original/);
});
test('legacy private artist token remains optional, while account-bound server identity remains required',()=>{
 assert.match(artist,/title\.textContent='Tengo un enlace privado de artista'/);
 assert.match(artist,/details\.open=false/);
 assert.match(artist,/account\/artist-session/);
 assert.match(artist,/account\/artists/);
 assert.match(artist,/ART-\[A-Za-z0-9_-/);
 assert.match(artist,/artist_token:token/);
 assert.match(artist,/r\.status===429/);
});
test('artist account client syntax parses',()=>new vm.Script(artist));

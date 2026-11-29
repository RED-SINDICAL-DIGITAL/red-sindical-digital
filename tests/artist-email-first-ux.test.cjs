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
test('server account errors keep their status and code but explain recovery without QR or duplicate artist',async()=>{
 const credential='UAC-'+'a'.repeat(64),storage=new Map([['uadav_account_access_v1',credential]]);
 let serverCode='ARTIST_ACCOUNT_MISMATCH';
 const sandbox={document:{readyState:'loading',addEventListener(){}},addEventListener(){},localStorage:{getItem:k=>storage.get(k)||'',setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{origin:'https://isolated.example',search:''},PLATFORM_API_BASE:'https://isolated.example/api/',AbortController,setTimeout,clearTimeout,URL,URLSearchParams,fetch:async()=>({ok:false,status:403,json:async()=>({code:serverCode,error:'Vinculá este dispositivo con QR'})})};
 vm.runInNewContext(artist,sandbox);
 await assert.rejects(sandbox.UADAVArtistAccount.link('ART-VALIDPRIVATE'),error=>error.status===403&&error.code==='ARTIST_ACCOUNT_MISMATCH'&&/correo verificado/.test(error.message)&&!/QR/.test(error.message));
 serverCode='ARTIST_NOT_LINKED';
 await assert.rejects(sandbox.UADAVArtistAccount.session('QA-ARTIST'),error=>error.status===403&&error.code==='ARTIST_NOT_LINKED'&&/No hace falta crear otro perfil/.test(error.message));
});
test('artist account client syntax parses',()=>new vm.Script(artist));

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const html=readFileSync('usuario.html','utf8');
test('Mi Perfil keeps four primary tasks and professional/account shortcuts',()=>{
 const tasks=html.split('id="profileTasks"')[1]?.split('</section>')[0];
 assert.ok(tasks,'primary task section exists');
 assert.match(tasks,/id="profileTasksTitle">¿Qué querés hacer\?/);
 assert.equal((tasks.match(/class="profile-task"/g)||[]).length,4);
 for(const href of ['/usuario.html?vista=artista','/usuario.html?vista=trabajos','/usuario.html?vista=eventos','/biblioteca.html','/radio-studio.html','/usuario.html?vista=cuenta'])assert.ok(tasks.includes('href="'+href+'"'),href);
 assert.match(tasks,/<summary>Otras acciones<\/summary>/);
});
test('secondary library links keep collections but remove repetitive entry',()=>{
 assert.equal((html.match(/href="\/biblioteca\.html"/g)||[]).length,1);
 for(const tab of ['favorites','playlists','following','radios'])assert.ok(html.includes('href="/biblioteca.html?tab='+tab+'"'),tab);
 assert.doesNotMatch(html,/Abrir toda mi biblioteca/);
 assert.doesNotMatch(html,/href="\/podcasts\.html"/);
});
test('history wording is accurate without removing its controls',()=>{
 assert.match(html,/id="continueTitle">Tu historial reciente/);
 for(const id of ['recent','recentStatus','profileSettings','accountDevices','radioStudioEntry','linkedArtists'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(html,/href="\/biblioteca\.html\?tab=recent"/);
 assert.match(html,/uadav-profile-email\.js/);
});
